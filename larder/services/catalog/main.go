// catalog owns what Larder sells: categories, products, prices and stock.
// Search is Postgres full-text; product images live in S3.
package main

import (
	"errors"
	"fmt"
	"net/http"
	"os"
	"strings"
	"unicode"

	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/doze-dev/doze-examples/larder/platform"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type server struct {
	db     *pgxpool.Pool
	images *s3.Client
	bucket string
}

type product struct {
	SKU         string `json:"sku"`
	Name        string `json:"name"`
	Description string `json:"description"`
	Category    string `json:"category"`
	Unit        string `json:"unit"`
	PricePence  int64  `json:"price_pence"`
	Stock       int    `json:"stock"`
}

const productColumns = `sku, name, description, category, unit, price_pence, stock`

func main() {
	log := platform.Logger("catalog")
	ctx, stop := platform.Context()
	defer stop()

	db, err := platform.Postgres(ctx)
	if err != nil {
		log.Error("postgres", "err", err)
		os.Exit(1)
	}
	defer db.Close()

	s := &server{
		db:     db,
		images: s3.NewFromConfig(platform.AWS(), func(o *s3.Options) { o.UsePathStyle = true }),
		bucket: platform.MustEnv("IMAGES_BUCKET"),
	}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /categories", s.categories)
	mux.HandleFunc("GET /products", s.products)
	mux.HandleFunc("GET /products/{sku}", s.product)
	mux.HandleFunc("GET /products/{sku}/image", s.image)
	mux.HandleFunc("POST /stock/reserve", s.adjustStock(-1))
	mux.HandleFunc("POST /stock/release", s.adjustStock(+1))

	if err := platform.Serve(ctx, log, mux); err != nil {
		log.Error("serve", "err", err)
		os.Exit(1)
	}
}

func (s *server) categories(w http.ResponseWriter, r *http.Request) {
	rows, err := s.db.Query(r.Context(), `SELECT slug, name FROM categories ORDER BY position`)
	if err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	type category struct{ Slug, Name string }
	cats, err := pgx.CollectRows(rows, pgx.RowToStructByPos[category])
	if err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	out := make([]map[string]string, len(cats))
	for i, c := range cats {
		out[i] = map[string]string{"slug": c.Slug, "name": c.Name}
	}
	platform.WriteJSON(w, http.StatusOK, out)
}

// products lists the catalogue, filtered by ?category= and searched by ?q=,
// best match first.
func (s *server) products(w http.ResponseWriter, r *http.Request) {
	query := `SELECT ` + productColumns + ` FROM products WHERE ($1 = '' OR category = $1)`
	args := []any{r.URL.Query().Get("category")}
	if q := prefixQuery(r.URL.Query().Get("q")); q != "" {
		query += ` AND search @@ to_tsquery('english', $2) ORDER BY ts_rank(search, to_tsquery('english', $2)) DESC, name`
		args = append(args, q)
	} else {
		query += ` ORDER BY category, name`
	}
	rows, err := s.db.Query(r.Context(), query, args...)
	if err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[product])
	if err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	platform.WriteJSON(w, http.StatusOK, list)
}

// prefixQuery turns what someone typed into a tsquery where every word is a
// prefix, so "free eg" finds "Free-range eggs" while it is being typed.
func prefixQuery(typed string) string {
	words := strings.FieldsFunc(strings.ToLower(typed), func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsDigit(r)
	})
	for i, w := range words {
		words[i] = w + ":*"
	}
	return strings.Join(words, " & ")
}

func (s *server) product(w http.ResponseWriter, r *http.Request) {
	rows, _ := s.db.Query(r.Context(), `SELECT `+productColumns+` FROM products WHERE sku = $1`, r.PathValue("sku"))
	p, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByPos[product])
	if errors.Is(err, pgx.ErrNoRows) {
		platform.Error(w, http.StatusNotFound, "no such product")
		return
	}
	if err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	platform.WriteJSON(w, http.StatusOK, p)
}

type stockLine struct {
	SKU string `json:"sku"`
	Qty int    `json:"qty"`
}

// adjustStock takes or gives back stock for a whole basket in one
// transaction: either every line is reserved or none is.
func (s *server) adjustStock(sign int) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var in struct{ Items []stockLine }
		if err := platform.ReadJSON(r, &in); err != nil {
			platform.Error(w, http.StatusBadRequest, err.Error())
			return
		}
		var short string
		err := pgx.BeginFunc(r.Context(), s.db, func(tx pgx.Tx) error {
			for _, l := range in.Items {
				tag, err := tx.Exec(r.Context(),
					`UPDATE products SET stock = stock + $2 WHERE sku = $1 AND stock + $2 >= 0`, l.SKU, sign*l.Qty)
				if err != nil {
					return err
				}
				if tag.RowsAffected() == 0 {
					short = l.SKU
					return errors.New("out of stock")
				}
			}
			return nil
		})
		if short != "" {
			platform.Error(w, http.StatusConflict, fmt.Sprintf("not enough %s in stock", short))
			return
		}
		if err != nil {
			platform.Error(w, http.StatusInternalServerError, err.Error())
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}

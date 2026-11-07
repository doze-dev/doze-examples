package main

import (
	"errors"
	"net/http"

	"github.com/doze-dev/doze-examples/larder/platform"
	"github.com/jackc/pgx/v5"
)

type item struct {
	SKU        string `json:"sku"`
	Name       string `json:"name"`
	Unit       string `json:"unit"`
	PricePence int64  `json:"price_pence"`
	Qty        int    `json:"qty"`
}

type basket struct {
	Items      []item `json:"items"`
	TotalPence int64  `json:"total_pence"`
}

func (s *server) loadBasket(r *http.Request, userID string) (basket, error) {
	rows, _ := s.db.Query(r.Context(),
		`SELECT sku, name, unit, price_pence, qty FROM basket_items WHERE user_id = $1 ORDER BY added_at`, userID)
	items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[item])
	b := basket{Items: items}
	for _, it := range items {
		b.TotalPence += it.PricePence * int64(it.Qty)
	}
	return b, err
}

func (s *server) basket(w http.ResponseWriter, r *http.Request, c customer) {
	b, err := s.loadBasket(r, c.ID)
	if err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	platform.WriteJSON(w, http.StatusOK, b)
}

// setBasketItem sets how many of a product are in the basket; 0 removes it.
// The price is taken from catalog now and held until checkout.
func (s *server) setBasketItem(w http.ResponseWriter, r *http.Request, c customer) {
	var in struct{ Qty int }
	if err := platform.ReadJSON(r, &in); err != nil {
		platform.Error(w, http.StatusBadRequest, err.Error())
		return
	}
	sku := r.PathValue("sku")
	var err error
	if in.Qty <= 0 {
		_, err = s.db.Exec(r.Context(), `DELETE FROM basket_items WHERE user_id = $1 AND sku = $2`, c.ID, sku)
	} else {
		var p product
		p, err = s.catalog.product(r.Context(), sku)
		if err == nil {
			_, err = s.db.Exec(r.Context(),
				`INSERT INTO basket_items (user_id, sku, name, unit, price_pence, qty) VALUES ($1, $2, $3, $4, $5, $6)
				 ON CONFLICT (user_id, sku) DO UPDATE SET qty = EXCLUDED.qty, price_pence = EXCLUDED.price_pence`,
				c.ID, p.SKU, p.Name, p.Unit, p.PricePence, in.Qty)
		}
	}
	if fail(w, err) {
		return
	}
	s.basket(w, r, c)
}

// fail writes err as a response, passing catalog's own refusals through.
func fail(w http.ResponseWriter, err error) bool {
	if err == nil {
		return false
	}
	var ce *catalogError
	if errors.As(err, &ce) {
		platform.Error(w, ce.Status, ce.Msg)
	} else {
		platform.Error(w, http.StatusInternalServerError, err.Error())
	}
	return true
}

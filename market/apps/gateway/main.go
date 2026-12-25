// gateway is Market's one public door. The storefront calls /api/...; the
// gateway checks the session cookie with identity, rate-limits each client in
// Redis, and forwards to the service that owns the answer. Services never
// see the cookie, only who it belongs to.
package main

import (
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/doze-dev/doze-examples/market/platform"
	"github.com/redis/go-redis/v9"
)

const cookieName = "market_session"

type gateway struct {
	// One reverse proxy per service behind the gateway.
	identity, catalog, orders   *httputil.ReverseProxy
	fulfilment, recommendations *httputil.ReverseProxy
	identityURL                 string
	cache                       *redis.Client
	client                      *http.Client
}

func main() {
	log := platform.Logger("gateway")
	ctx, stop := platform.Context()
	defer stop()

	cache, err := redis.ParseURL(platform.MustEnv("REDIS_URL"))
	if err != nil {
		log.Error("redis", "err", err)
		os.Exit(1)
	}

	g := &gateway{
		identity:        upstream(platform.MustEnv("IDENTITY_URL")),
		catalog:         upstream(platform.MustEnv("CATALOG_URL")),
		orders:          upstream(platform.MustEnv("ORDERS_URL")),
		fulfilment:      upstream(platform.MustEnv("FULFILMENT_URL")),
		recommendations: upstream(platform.MustEnv("RECOMMENDATIONS_URL")),
		identityURL:     platform.MustEnv("IDENTITY_URL"),
		cache:           redis.NewClient(cache),
		client:          &http.Client{Timeout: 10 * time.Second},
	}

	mux := http.NewServeMux()
	// Anyone may browse.
	mux.Handle("GET /api/categories", g.catalog)
	mux.Handle("GET /api/products", g.catalog)
	mux.Handle("GET /api/products/{sku}", g.catalog)
	mux.Handle("GET /api/products/{sku}/image", g.catalog)
	mux.Handle("GET /api/products/{sku}/recommendations", g.recommendations)
	// Accounts.
	mux.Handle("POST /api/users", g.identity)
	mux.HandleFunc("POST /api/sessions", g.signIn)
	mux.HandleFunc("DELETE /api/sessions", g.signOut)
	mux.HandleFunc("GET /api/me", g.signedIn(g.me))
	// Shopping needs a signed-in customer.
	mux.Handle("GET /api/basket", g.signedIn(g.orders.ServeHTTP))
	mux.Handle("PUT /api/basket/items/{sku}", g.signedIn(g.orders.ServeHTTP))
	mux.Handle("POST /api/checkout", g.signedIn(g.orders.ServeHTTP))
	mux.Handle("GET /api/orders", g.signedIn(g.orders.ServeHTTP))
	mux.Handle("GET /api/orders/{id}", g.signedIn(g.orders.ServeHTTP))
	mux.Handle("GET /api/orders/{id}/receipt", g.signedIn(g.receipt))

	if err := platform.Serve(ctx, log, g.rateLimit(mux)); err != nil {
		log.Error("serve", "err", err)
		os.Exit(1)
	}
}

// upstream forwards /api/x to <base>/x.
func upstream(base string) *httputil.ReverseProxy {
	target, err := url.Parse(base)
	if err != nil {
		panic(err)
	}
	return &httputil.ReverseProxy{Rewrite: func(r *httputil.ProxyRequest) {
		r.SetURL(target)
		r.Out.URL.Path = strings.TrimPrefix(r.In.URL.Path, "/api")
		r.Out.URL.RawPath = ""
		r.SetXForwarded()
	}}
}

// receipt checks the order is the customer's before fetching its receipt
// from fulfilment, which does not know who owns what.
func (g *gateway) receipt(w http.ResponseWriter, r *http.Request) {
	check := r.Clone(r.Context())
	check.URL.Path = "/api/orders/" + r.PathValue("id")
	rec := &statusOnly{header: http.Header{}}
	g.orders.ServeHTTP(rec, check)
	if rec.status != http.StatusOK {
		platform.Error(w, http.StatusNotFound, "no such order")
		return
	}
	r.URL.Path = "/api/receipts/" + r.PathValue("id")
	g.fulfilment.ServeHTTP(w, r)
}

// statusOnly is a ResponseWriter that keeps the status and drops the body.
type statusOnly struct {
	header http.Header
	status int
}

func (s *statusOnly) Header() http.Header         { return s.header }
func (s *statusOnly) Write(b []byte) (int, error) { return len(b), nil }
func (s *statusOnly) WriteHeader(code int)        { s.status = code }

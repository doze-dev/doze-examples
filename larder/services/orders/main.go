// orders owns the basket and an order's life: placed at checkout, paid or
// failed when payments says so, then packed and sent out by fulfilment.
package main

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/doze-dev/doze-examples/larder/platform"
	"github.com/doze-dev/doze-examples/larder/platform/events"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/twmb/franz-go/pkg/kgo"
)

// Order statuses, in the order they happen.
const (
	Placed         = "placed"
	Paid           = "paid"
	PaymentFailed  = "payment-failed"
	Packed         = "packed"
	OutForDelivery = "out-for-delivery"
)

// next is every move an order may make. Anything else is refused, which also
// makes a replayed event harmless.
var next = map[string][]string{
	Placed: {Paid, PaymentFailed},
	Paid:   {Packed},
	Packed: {OutForDelivery},
}

type server struct {
	db      *pgxpool.Pool
	events  *kgo.Client
	catalog *catalogClient
	log     *slog.Logger
}

func main() {
	log := platform.Logger("orders")
	ctx, stop := platform.Context()
	defer stop()

	db, err := platform.Postgres(ctx)
	if err != nil {
		log.Error("postgres", "err", err)
		os.Exit(1)
	}
	defer db.Close()
	producer, err := platform.Producer()
	if err != nil {
		log.Error("kafka", "err", err)
		os.Exit(1)
	}
	defer producer.Close()
	consumer, err := platform.Consumer("orders", events.PaymentsSettled, events.PaymentsFailed)
	if err != nil {
		log.Error("kafka", "err", err)
		os.Exit(1)
	}
	defer consumer.Close()

	s := &server{
		db:      db,
		events:  producer,
		catalog: &catalogClient{base: platform.MustEnv("CATALOG_URL"), http: &http.Client{Timeout: 10 * time.Second}},
		log:     log,
	}
	go platform.Consume(ctx, log, consumer, s.onPayment)

	mux := http.NewServeMux()
	// Called by the gateway on a signed-in customer's behalf.
	mux.HandleFunc("GET /basket", s.customer(s.basket))
	mux.HandleFunc("PUT /basket/items/{sku}", s.customer(s.setBasketItem))
	mux.HandleFunc("POST /checkout", s.customer(s.checkout))
	mux.HandleFunc("GET /orders", s.customer(s.listOrders))
	mux.HandleFunc("GET /orders/{id}", s.customer(s.getOrder))
	// Called by other services; the gateway never routes here.
	mux.HandleFunc("GET /internal/orders/{id}", s.internalOrder)
	mux.HandleFunc("POST /internal/orders/{id}/status", s.setStatus)

	if err := platform.Serve(ctx, log, mux); err != nil {
		log.Error("serve", "err", err)
		os.Exit(1)
	}
}

type customer struct{ ID, Email string }

// customer reads who is asking from the headers the gateway sets after it
// has checked the session cookie.
func (s *server) customer(h func(http.ResponseWriter, *http.Request, customer)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		c := customer{ID: r.Header.Get("X-User-Id"), Email: r.Header.Get("X-User-Email")}
		if c.ID == "" {
			platform.Error(w, http.StatusUnauthorized, "sign in first")
			return
		}
		h(w, r, c)
	}
}

// onPayment moves an order on when payments has settled or declined it.
func (s *server) onPayment(ctx context.Context, rec *kgo.Record) error {
	var p events.PaymentResult
	if err := json.Unmarshal(rec.Value, &p); err != nil {
		return err
	}
	switch rec.Topic {
	case events.PaymentsSettled:
		_, err := s.advance(ctx, p.OrderID, Paid, "payment "+p.PaymentID)
		return err
	case events.PaymentsFailed:
		moved, err := s.advance(ctx, p.OrderID, PaymentFailed, p.Reason)
		if err != nil || !moved {
			return err
		}
		// Put the stock back for the next customer.
		items, err := s.items(ctx, p.OrderID)
		if err != nil {
			return err
		}
		return s.catalog.adjust(ctx, "release", items)
	}
	return nil
}

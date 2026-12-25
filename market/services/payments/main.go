// payments charges cards when an order is placed, refunds them on request,
// and keeps a double-entry ledger of both. The card processor is simulated,
// deterministically: a card ending 0002 is declined, every other one settles.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/doze-dev/doze-examples/market/platform"
	"github.com/doze-dev/doze-examples/market/platform/events"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
	"github.com/twmb/franz-go/pkg/kgo"
)

// Ledger accounts. A charge moves money from the customer's card into
// sales; a refund moves it back.
const (
	cardClearing = "card-clearing" // what the processor owes us
	sales        = "sales"
	refunds      = "refunds"
)

type server struct {
	db     *pgxpool.Pool
	cache  *redis.Client
	events *kgo.Client
	log    *slog.Logger
}

type payment struct {
	ID          string    `json:"id"`
	OrderID     string    `json:"order_id"`
	AmountPence int64     `json:"amount_pence"`
	CardLast4   string    `json:"card_last4"`
	Status      string    `json:"status"`
	Reason      string    `json:"reason,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
}

func main() {
	log := platform.Logger("payments")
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
	consumer, err := platform.Consumer("payments", events.OrdersPlaced)
	if err != nil {
		log.Error("kafka", "err", err)
		os.Exit(1)
	}
	defer consumer.Close()

	cache, err := redis.ParseURL(platform.MustEnv("REDIS_URL"))
	if err != nil {
		log.Error("redis", "err", err)
		os.Exit(1)
	}

	s := &server{
		db:     db,
		cache:  redis.NewClient(cache),
		events: producer,
		log:    log,
	}
	go platform.Consume(ctx, log, consumer, s.onOrderPlaced)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /payments/{order}", s.getPayment)
	mux.HandleFunc("POST /payments/{order}/refund", s.refund)
	mux.HandleFunc("GET /ledger", s.ledger)

	if err := platform.Serve(ctx, log, mux); err != nil {
		log.Error("serve", "err", err)
		os.Exit(1)
	}
}

// onOrderPlaced charges the card for a new order. Kafka delivers at least
// once, so the charge runs under an idempotency key: a redelivered event
// finds the key and charges nobody twice.
func (s *server) onOrderPlaced(ctx context.Context, rec *kgo.Record) error {
	var o events.OrderPlaced
	if err := json.Unmarshal(rec.Value, &o); err != nil {
		return err
	}
	_, replayed, err := s.once(ctx, "charge:"+o.OrderID, func() (any, error) {
		return s.charge(ctx, o)
	})
	if replayed {
		s.log.Info("duplicate orders.placed ignored", "order", o.OrderID)
	}
	return err
}

func (s *server) charge(ctx context.Context, o events.OrderPlaced) (payment, error) {
	time.Sleep(400 * time.Millisecond) // the processor takes a moment

	p := payment{OrderID: o.OrderID, AmountPence: o.TotalPence, CardLast4: o.CardLast4, Status: "settled"}
	if o.CardLast4 == "0002" {
		p.Status, p.Reason = "declined", "card declined by the issuer"
	}
	err := pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		err := tx.QueryRow(ctx,
			`INSERT INTO payments (order_id, amount_pence, card_last4, status, reason) VALUES ($1, $2, $3, $4, $5)
			 ON CONFLICT (order_id) DO NOTHING
			 RETURNING id, created_at`, p.OrderID, p.AmountPence, p.CardLast4, p.Status, p.Reason,
		).Scan(&p.ID, &p.CreatedAt)
		if errors.Is(err, pgx.ErrNoRows) {
			// Charged before, but the event never went out: send it again.
			p, err = s.load(ctx, o.OrderID)
			return err
		}
		if err != nil || p.Status != "settled" {
			return err
		}
		return post(ctx, tx, p.ID, "charge for order "+p.OrderID, p.AmountPence, cardClearing, sales)
	})
	if err != nil {
		return p, err
	}

	result := events.PaymentResult{PaymentID: p.ID, OrderID: p.OrderID, Email: o.Email, AmountPence: p.AmountPence, Reason: p.Reason, At: p.CreatedAt}
	topic := events.PaymentsSettled
	if p.Status == "declined" {
		topic = events.PaymentsFailed
	}
	s.log.Info("charged", "order", p.OrderID, "status", p.Status, "amount_pence", p.AmountPence)
	return p, platform.Publish(ctx, s.events, topic, p.OrderID, result)
}

// post writes one balanced pair of ledger lines: amount debited from one
// account and credited to another.
func post(ctx context.Context, tx pgx.Tx, paymentID, memo string, amount int64, debit, credit string) error {
	_, err := tx.Exec(ctx,
		`INSERT INTO ledger_entries (payment_id, account, debit_pence, credit_pence, memo)
		 VALUES ($1, $2, $3, 0, $5), ($1, $4, 0, $3, $5)`, paymentID, debit, amount, credit, memo)
	return err
}

func (s *server) getPayment(w http.ResponseWriter, r *http.Request) {
	p, err := s.load(r.Context(), r.PathValue("order"))
	if errors.Is(err, pgx.ErrNoRows) {
		platform.Error(w, http.StatusNotFound, "no payment for that order yet")
		return
	}
	if err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	platform.WriteJSON(w, http.StatusOK, p)
}

func (s *server) load(ctx context.Context, orderID string) (payment, error) {
	var p payment
	err := s.db.QueryRow(ctx,
		`SELECT id, order_id, amount_pence, card_last4, status, reason, created_at FROM payments WHERE order_id::text = $1`, orderID,
	).Scan(&p.ID, &p.OrderID, &p.AmountPence, &p.CardLast4, &p.Status, &p.Reason, &p.CreatedAt)
	return p, err
}

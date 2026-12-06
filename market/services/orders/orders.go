package main

import (
	"context"
	"errors"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/doze-dev/doze-examples/market/platform"
	"github.com/doze-dev/doze-examples/market/platform/events"
	"github.com/jackc/pgx/v5"
)

type order struct {
	ID         string    `json:"id"`
	UserID     string    `json:"-"`
	Email      string    `json:"email"`
	Status     string    `json:"status"`
	TotalPence int64     `json:"total_pence"`
	CardLast4  string    `json:"card_last4"`
	CreatedAt  time.Time `json:"created_at"`
	Items      []item    `json:"items,omitempty"`
	History    []step    `json:"history,omitempty"`
}

type step struct {
	Status string    `json:"status"`
	Note   string    `json:"note"`
	At     time.Time `json:"at"`
}

// checkout turns the basket into an order: stock is reserved at catalog, the
// order is written, and orders.placed tells payments to charge the card.
func (s *server) checkout(w http.ResponseWriter, r *http.Request, c customer) {
	var in struct {
		CardNumber string `json:"card_number"`
	}
	if err := platform.ReadJSON(r, &in); err != nil {
		platform.Error(w, http.StatusBadRequest, err.Error())
		return
	}
	card := strings.ReplaceAll(in.CardNumber, " ", "")
	if !luhn(card) {
		platform.Error(w, http.StatusBadRequest, "that card number is not valid")
		return
	}
	b, err := s.loadBasket(r, c.ID)
	if fail(w, err) {
		return
	}
	if len(b.Items) == 0 {
		platform.Error(w, http.StatusBadRequest, "the basket is empty")
		return
	}
	if fail(w, s.catalog.adjust(r.Context(), "reserve", b.Items)) {
		return
	}

	o := order{UserID: c.ID, Email: c.Email, Status: Placed, TotalPence: b.TotalPence, CardLast4: card[len(card)-4:], Items: b.Items}
	err = pgx.BeginFunc(r.Context(), s.db, func(tx pgx.Tx) error {
		err := tx.QueryRow(r.Context(),
			`INSERT INTO orders (user_id, email, status, total_pence, card_last4) VALUES ($1, $2, $3, $4, $5)
			 RETURNING id, created_at`, o.UserID, o.Email, o.Status, o.TotalPence, o.CardLast4,
		).Scan(&o.ID, &o.CreatedAt)
		if err != nil {
			return err
		}
		for _, it := range b.Items {
			if _, err := tx.Exec(r.Context(),
				`INSERT INTO order_items (order_id, sku, name, unit, price_pence, qty) VALUES ($1, $2, $3, $4, $5, $6)`,
				o.ID, it.SKU, it.Name, it.Unit, it.PricePence, it.Qty); err != nil {
				return err
			}
		}
		if _, err := tx.Exec(r.Context(), `INSERT INTO order_history (order_id, status) VALUES ($1, $2)`, o.ID, Placed); err != nil {
			return err
		}
		if _, err := tx.Exec(r.Context(), `DELETE FROM basket_items WHERE user_id = $1`, c.ID); err != nil {
			return err
		}
		// Publish before commit: an order that payments never hears about is
		// worse than a checkout that fails. (A transactional outbox is the
		// grown-up version of this.)
		evItems := make([]events.Item, len(b.Items))
		for i, it := range b.Items {
			evItems[i] = events.Item{SKU: it.SKU, Name: it.Name, PricePence: it.PricePence, Qty: it.Qty}
		}
		return platform.Publish(r.Context(), s.events, events.OrdersPlaced, o.ID, events.OrderPlaced{
			OrderID: o.ID, UserID: o.UserID, Email: o.Email, TotalPence: o.TotalPence,
			CardLast4: o.CardLast4, Items: evItems, At: o.CreatedAt,
		})
	})
	if err != nil {
		if rerr := s.catalog.adjust(context.WithoutCancel(r.Context()), "release", b.Items); rerr != nil {
			s.log.Error("release stock after failed checkout", "err", rerr)
		}
		platform.Error(w, http.StatusServiceUnavailable, "checkout failed, nothing was charged: "+err.Error())
		return
	}
	s.log.Info("order placed", "order", o.ID, "total_pence", o.TotalPence)
	platform.WriteJSON(w, http.StatusCreated, o)
}

func (s *server) listOrders(w http.ResponseWriter, r *http.Request, c customer) {
	rows, _ := s.db.Query(r.Context(),
		`SELECT id, user_id, email, status, total_pence, card_last4, created_at FROM orders
		 WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`, c.ID)
	list, err := pgx.CollectRows(rows, scanOrder)
	if fail(w, err) {
		return
	}
	platform.WriteJSON(w, http.StatusOK, list)
}

func (s *server) getOrder(w http.ResponseWriter, r *http.Request, c customer) {
	s.writeOrder(w, r, c.ID)
}

func (s *server) internalOrder(w http.ResponseWriter, r *http.Request) {
	s.writeOrder(w, r, "")
}

// writeOrder answers with the order, its items and its history. A customer
// asking about someone else's order gets the same 404 as a missing one.
func (s *server) writeOrder(w http.ResponseWriter, r *http.Request, userID string) {
	ctx := r.Context()
	rows, _ := s.db.Query(ctx,
		`SELECT id, user_id, email, status, total_pence, card_last4, created_at FROM orders WHERE id::text = $1`, r.PathValue("id"))
	o, err := pgx.CollectExactlyOneRow(rows, scanOrder)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && userID != "" && o.UserID != userID) {
		platform.Error(w, http.StatusNotFound, "no such order")
		return
	}
	if fail(w, err) {
		return
	}
	if o.Items, err = s.items(ctx, o.ID); fail(w, err) {
		return
	}
	rows, _ = s.db.Query(ctx, `SELECT status, note, at FROM order_history WHERE order_id = $1 ORDER BY at`, o.ID)
	if o.History, err = pgx.CollectRows(rows, pgx.RowToStructByPos[step]); fail(w, err) {
		return
	}
	platform.WriteJSON(w, http.StatusOK, o)
}

// setStatus is how fulfilment reports progress: {"status": "packed"}.
func (s *server) setStatus(w http.ResponseWriter, r *http.Request) {
	var in struct{ Status, Note string }
	if err := platform.ReadJSON(r, &in); err != nil {
		platform.Error(w, http.StatusBadRequest, err.Error())
		return
	}
	moved, err := s.advance(r.Context(), r.PathValue("id"), in.Status, in.Note)
	if fail(w, err) {
		return
	}
	if !moved {
		platform.Error(w, http.StatusConflict, "the order cannot move to "+in.Status+" from where it is")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// advance moves an order to status if that is a legal next step, and
// reports whether it moved. Moving to where it already is reports false
// without an error, so redelivered events are no-ops.
func (s *server) advance(ctx context.Context, id, status, note string) (bool, error) {
	var from []string
	for f, tos := range next {
		if slices.Contains(tos, status) {
			from = append(from, f)
		}
	}
	moved := false
	err := pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx,
			`UPDATE orders SET status = $2, updated_at = now() WHERE id::text = $1 AND status = ANY($3)`, id, status, from)
		if err != nil || tag.RowsAffected() == 0 {
			return err
		}
		moved = true
		_, err = tx.Exec(ctx, `INSERT INTO order_history (order_id, status, note) VALUES ($1, $2, $3)`, id, status, note)
		return err
	})
	if moved {
		s.log.Info("order moved", "order", id, "status", status)
	}
	return moved, err
}

func (s *server) items(ctx context.Context, orderID string) ([]item, error) {
	rows, _ := s.db.Query(ctx, `SELECT sku, name, unit, price_pence, qty FROM order_items WHERE order_id = $1 ORDER BY name`, orderID)
	return pgx.CollectRows(rows, pgx.RowToStructByPos[item])
}

func scanOrder(row pgx.CollectableRow) (order, error) {
	var o order
	err := row.Scan(&o.ID, &o.UserID, &o.Email, &o.Status, &o.TotalPence, &o.CardLast4, &o.CreatedAt)
	return o, err
}

// luhn checks a card number's check digit, the way every payment form does
// before bothering the processor.
func luhn(number string) bool {
	if len(number) < 12 || len(number) > 19 {
		return false
	}
	sum := 0
	for i := range number {
		d := int(number[len(number)-1-i] - '0')
		if d < 0 || d > 9 {
			return false
		}
		if i%2 == 1 {
			if d *= 2; d > 9 {
				d -= 9
			}
		}
		sum += d
	}
	return sum%10 == 0
}

package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/doze-dev/doze-examples/larder/platform"
	"github.com/jackc/pgx/v5"
	"github.com/redis/go-redis/v9"
)

// refund gives a settled payment's money back. Clients send an
// Idempotency-Key header, so retrying a request that timed out returns the
// first answer instead of refunding twice.
func (s *server) refund(w http.ResponseWriter, r *http.Request) {
	key := r.Header.Get("Idempotency-Key")
	if key == "" {
		platform.Error(w, http.StatusBadRequest, "send an Idempotency-Key header")
		return
	}
	orderID := r.PathValue("order")
	out, _, err := s.once(r.Context(), "refund:"+key, func() (any, error) {
		var p payment
		err := pgx.BeginFunc(r.Context(), s.db, func(tx pgx.Tx) error {
			tag, err := tx.Exec(r.Context(),
				`UPDATE payments SET status = 'refunded' WHERE order_id::text = $1 AND status = 'settled'`, orderID)
			if err != nil {
				return err
			}
			if tag.RowsAffected() == 0 {
				return errNotRefundable
			}
			if p, err = s.load(r.Context(), orderID); err != nil {
				return err
			}
			return post(r.Context(), tx, p.ID, "refund for order "+orderID, p.AmountPence, refunds, cardClearing)
		})
		p.Status = "refunded"
		return p, err
	})
	if errors.Is(err, errNotRefundable) {
		platform.Error(w, http.StatusConflict, err.Error())
		return
	}
	if err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Write(out)
}

var (
	errNotRefundable = errors.New("only a settled payment can be refunded")
	errInFlight      = errors.New("a request with this idempotency key is still running")
)

const idempotencyTTL = 24 * time.Hour

// once runs do at most once per key, remembering its JSON result in Valkey
// for a day. A repeat gets the remembered result and replayed = true. If do
// fails the key is let go, so the caller can try again.
func (s *server) once(ctx context.Context, key string, do func() (any, error)) (result []byte, replayed bool, err error) {
	key = "payments:idempotency:" + key
	claimed, err := s.cache.SetNX(ctx, key, "", idempotencyTTL).Result()
	if err != nil {
		return nil, false, err
	}
	if !claimed {
		prev, err := s.cache.Get(ctx, key).Result()
		if errors.Is(err, redis.Nil) || prev == "" {
			return nil, true, errInFlight
		}
		return []byte(prev), true, err
	}

	v, err := do()
	if err != nil {
		s.cache.Del(context.WithoutCancel(ctx), key)
		return nil, false, err
	}
	result, err = json.Marshal(v)
	if err != nil {
		return nil, false, err
	}
	return result, false, s.cache.Set(ctx, key, result, idempotencyTTL).Err()
}

// ledger shows each account's balance and proves the books balance.
func (s *server) ledger(w http.ResponseWriter, r *http.Request) {
	rows, _ := s.db.Query(r.Context(),
		`SELECT account, sum(debit_pence)::bigint, sum(credit_pence)::bigint FROM ledger_entries GROUP BY account ORDER BY account`)
	type account struct {
		Account      string `json:"account"`
		DebitsPence  int64  `json:"debits_pence"`
		CreditsPence int64  `json:"credits_pence"`
	}
	accounts, err := pgx.CollectRows(rows, pgx.RowToStructByPos[account])
	if err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	var debits, credits int64
	for _, a := range accounts {
		debits += a.DebitsPence
		credits += a.CreditsPence
	}
	platform.WriteJSON(w, http.StatusOK, map[string]any{
		"accounts": accounts, "debits_pence": debits, "credits_pence": credits, "balanced": debits == credits,
	})
}

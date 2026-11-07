package main

import (
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"strconv"
	"time"

	"github.com/doze-dev/doze-examples/larder/platform"
)

// requestsPerMinute is per session, or per address for anyone signed out.
// Generous for a person browsing, tight for a script hammering checkout.
const requestsPerMinute = 600

// rateLimit counts requests per client per minute in Valkey, so the limit
// holds across however many gateways run. If Valkey is unreachable the
// request goes through: a cache outage should not close the shop.
func (g *gateway) rateLimit(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		client, _, _ := net.SplitHostPort(r.RemoteAddr)
		if c, err := r.Cookie(cookieName); err == nil && len(c.Value) >= 16 {
			client = "session:" + c.Value[:16]
		}
		window := time.Now().Unix() / 60
		key := fmt.Sprintf("gateway:ratelimit:%s:%d", client, window)

		pipe := g.cache.TxPipeline()
		count := pipe.Incr(r.Context(), key)
		pipe.Expire(r.Context(), key, time.Minute)
		if _, err := pipe.Exec(r.Context()); err != nil {
			slog.Warn("rate limit unavailable", "err", err)
			next.ServeHTTP(w, r)
			return
		}
		remaining := max(requestsPerMinute-count.Val(), 0)
		w.Header().Set("RateLimit-Limit", strconv.Itoa(requestsPerMinute))
		w.Header().Set("RateLimit-Remaining", strconv.FormatInt(remaining, 10))
		if count.Val() > requestsPerMinute {
			w.Header().Set("Retry-After", strconv.FormatInt(60-time.Now().Unix()%60, 10))
			platform.Error(w, http.StatusTooManyRequests, "slow down a little")
			return
		}
		next.ServeHTTP(w, r)
	})
}

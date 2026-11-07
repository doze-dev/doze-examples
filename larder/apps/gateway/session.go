package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"time"

	"github.com/doze-dev/doze-examples/larder/platform"
)

type user struct {
	ID    string `json:"id"`
	Email string `json:"email"`
	Name  string `json:"name"`
}

// signedIn lets a request through only with a live session, telling the
// service behind who the customer is. Any X-User-* header the client sent
// is replaced, never trusted.
func (g *gateway) signedIn(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		c, err := r.Cookie(cookieName)
		if err != nil {
			platform.Error(w, http.StatusUnauthorized, "sign in first")
			return
		}
		resp, err := g.client.Get(g.identityURL + "/sessions/" + url.PathEscape(c.Value))
		if err != nil {
			platform.Error(w, http.StatusBadGateway, "identity: "+err.Error())
			return
		}
		defer resp.Body.Close()
		var u user
		if resp.StatusCode != http.StatusOK || json.NewDecoder(resp.Body).Decode(&u) != nil {
			platform.Error(w, http.StatusUnauthorized, "your session has ended, sign in again")
			return
		}
		r.Header.Del("Cookie")
		r.Header.Set("X-User-Id", u.ID)
		r.Header.Set("X-User-Email", u.Email)
		r.Header.Set("X-User-Name", u.Name)
		next(w, r)
	}
}

func (g *gateway) me(w http.ResponseWriter, r *http.Request) {
	platform.WriteJSON(w, http.StatusOK, user{ID: r.Header.Get("X-User-Id"), Email: r.Header.Get("X-User-Email"), Name: r.Header.Get("X-User-Name")})
}

// signIn swaps an email and password for a session, kept in an HttpOnly
// cookie so the storefront's JavaScript never holds the token.
func (g *gateway) signIn(w http.ResponseWriter, r *http.Request) {
	body, _ := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<16))
	resp, err := g.client.Post(g.identityURL+"/sessions", "application/json", bytes.NewReader(body))
	if err != nil {
		platform.Error(w, http.StatusBadGateway, "identity: "+err.Error())
		return
	}
	defer resp.Body.Close()
	var out struct {
		Token     string    `json:"token"`
		ExpiresAt time.Time `json:"expires_at"`
		User      user      `json:"user"`
		Error     string    `json:"error"`
	}
	json.NewDecoder(resp.Body).Decode(&out)
	if resp.StatusCode != http.StatusCreated {
		platform.Error(w, resp.StatusCode, out.Error)
		return
	}
	http.SetCookie(w, &http.Cookie{
		Name: cookieName, Value: out.Token, Path: "/", Expires: out.ExpiresAt,
		HttpOnly: true, SameSite: http.SameSiteLaxMode,
	})
	platform.WriteJSON(w, http.StatusOK, out.User)
}

func (g *gateway) signOut(w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie(cookieName); err == nil {
		req, _ := http.NewRequestWithContext(r.Context(), http.MethodDelete, g.identityURL+"/sessions/"+url.PathEscape(c.Value), nil)
		if resp, err := g.client.Do(req); err == nil {
			resp.Body.Close()
		}
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName, Path: "/", MaxAge: -1})
	w.WriteHeader(http.StatusNoContent)
}

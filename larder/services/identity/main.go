// identity owns Larder's customers: sign-up, sign-in and sessions. The
// gateway asks it who a session cookie belongs to on every signed-in call.
package main

import (
	"context"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"errors"
	"log/slog"
	"net/http"
	"net/mail"
	"os"
	"strings"
	"time"

	"github.com/doze-dev/doze-examples/larder/platform"
	"github.com/doze-dev/doze-examples/larder/platform/events"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/twmb/franz-go/pkg/kgo"
)

const sessionTTL = 30 * 24 * time.Hour

type server struct {
	db     *pgxpool.Pool
	events *kgo.Client
}

type user struct {
	ID        string    `json:"id"`
	Email     string    `json:"email"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
}

func main() {
	log := platform.Logger("identity")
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

	s := &server{db: db, events: producer}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /users", s.signUp)
	mux.HandleFunc("POST /sessions", s.signIn)
	mux.HandleFunc("GET /sessions/{token}", s.session)
	mux.HandleFunc("DELETE /sessions/{token}", s.signOut)

	if err := platform.Serve(ctx, log, mux); err != nil {
		log.Error("serve", "err", err)
		os.Exit(1)
	}
}

func (s *server) signUp(w http.ResponseWriter, r *http.Request) {
	var in struct{ Email, Name, Password string }
	if err := platform.ReadJSON(r, &in); err != nil {
		platform.Error(w, http.StatusBadRequest, err.Error())
		return
	}
	in.Email = strings.ToLower(strings.TrimSpace(in.Email))
	if _, err := mail.ParseAddress(in.Email); err != nil {
		platform.Error(w, http.StatusBadRequest, "that email address does not look right")
		return
	}
	if len(in.Password) < 8 {
		platform.Error(w, http.StatusBadRequest, "passwords need at least 8 characters")
		return
	}
	if strings.TrimSpace(in.Name) == "" {
		platform.Error(w, http.StatusBadRequest, "name is required")
		return
	}

	salt := make([]byte, 16)
	rand.Read(salt)
	hash := hashPassword(in.Password, salt)

	var u user
	err := s.db.QueryRow(r.Context(),
		`INSERT INTO users (email, name, password_hash, password_salt) VALUES ($1, $2, $3, $4)
		 RETURNING id, email, name, created_at`,
		in.Email, strings.TrimSpace(in.Name), hash, salt,
	).Scan(&u.ID, &u.Email, &u.Name, &u.CreatedAt)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		platform.Error(w, http.StatusConflict, "an account with that email already exists")
		return
	}
	if err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}

	// The account exists whether or not the event goes out; a missed welcome
	// email is not worth failing the sign-up over.
	if err := platform.Publish(r.Context(), s.events, events.UsersSignedUp, u.ID, events.UserSignedUp{
		UserID: u.ID, Email: u.Email, Name: u.Name, At: u.CreatedAt,
	}); err != nil {
		slog.Warn("publish signed-up", "user", u.ID, "err", err)
	}
	platform.WriteJSON(w, http.StatusCreated, u)
}

func (s *server) signIn(w http.ResponseWriter, r *http.Request) {
	var in struct{ Email, Password string }
	if err := platform.ReadJSON(r, &in); err != nil {
		platform.Error(w, http.StatusBadRequest, err.Error())
		return
	}
	var u user
	var hash, salt []byte
	err := s.db.QueryRow(r.Context(),
		`SELECT id, email, name, created_at, password_hash, password_salt FROM users WHERE email = $1`,
		strings.ToLower(strings.TrimSpace(in.Email)),
	).Scan(&u.ID, &u.Email, &u.Name, &u.CreatedAt, &hash, &salt)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && subtle.ConstantTimeCompare(hash, hashPassword(in.Password, salt)) != 1) {
		platform.Error(w, http.StatusUnauthorized, "wrong email or password")
		return
	}
	if err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}

	token := rand.Text()
	expires := time.Now().Add(sessionTTL)
	if _, err := s.db.Exec(r.Context(),
		`INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)`, token, u.ID, expires); err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	platform.WriteJSON(w, http.StatusCreated, map[string]any{"token": token, "expires_at": expires, "user": u})
}

func (s *server) session(w http.ResponseWriter, r *http.Request) {
	u, err := s.userFor(r.Context(), r.PathValue("token"))
	if errors.Is(err, pgx.ErrNoRows) {
		platform.Error(w, http.StatusNotFound, "no such session")
		return
	}
	if err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	platform.WriteJSON(w, http.StatusOK, u)
}

func (s *server) signOut(w http.ResponseWriter, r *http.Request) {
	if _, err := s.db.Exec(r.Context(), `DELETE FROM sessions WHERE token = $1`, r.PathValue("token")); err != nil {
		platform.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *server) userFor(ctx context.Context, token string) (user, error) {
	var u user
	err := s.db.QueryRow(ctx,
		`SELECT u.id, u.email, u.name, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id
		 WHERE s.token = $1 AND s.expires_at > now()`, token,
	).Scan(&u.ID, &u.Email, &u.Name, &u.CreatedAt)
	return u, err
}

// hashPassword derives a key with PBKDF2-SHA256 from the standard library.
// Production would tune the cost (or use argon2); this is enough to never
// store a password.
func hashPassword(password string, salt []byte) []byte {
	key, err := pbkdf2.Key(sha256.New, password, salt, 100_000, 32)
	if err != nil {
		panic(err) // only for out-of-range lengths, which these are not
	}
	return key
}

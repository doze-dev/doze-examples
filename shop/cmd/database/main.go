// database makes shop's user and database in the Postgres it shares with other
// projects. It runs before the migrations, as the server's superuser
// (ADMIN_URL), and may run any number of times: what is there stays as it is.
package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	if err := run(ctx); err != nil {
		fmt.Fprintln(os.Stderr, "database:", err)
		os.Exit(1)
	}
	fmt.Println("the user shop and the database shop are there")
}

func run(ctx context.Context) error {
	db, err := pgx.Connect(ctx, os.Getenv("ADMIN_URL"))
	if err != nil {
		return err
	}
	defer db.Close(ctx)
	for _, make := range []string{
		`CREATE ROLE shop LOGIN PASSWORD 'shop'`,
		`CREATE DATABASE shop OWNER shop`,
	} {
		if _, err := db.Exec(ctx, make); err != nil && !isThere(err) {
			return fmt.Errorf("%s: %w", make[:11], err)
		}
	}
	return nil
}

// isThere says whether Postgres refused to make something because it has it:
// duplicate_object (a role) or duplicate_database.
func isThere(err error) bool {
	var pg *pgconn.PgError
	return errors.As(err, &pg) && (pg.Code == "42710" || pg.Code == "42P04")
}

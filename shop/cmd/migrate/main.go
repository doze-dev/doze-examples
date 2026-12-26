// migrate runs the .sql files of migrations/ in DATABASE_URL, in the order of
// their names. Each runs once: the table schema_migrations has the names of
// those that did.
package main

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"github.com/jackc/pgx/v5"
)

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	if err := run(ctx); err != nil {
		fmt.Fprintln(os.Stderr, "migrate:", err)
		os.Exit(1)
	}
}

func run(ctx context.Context) error {
	files, err := filepath.Glob("migrations/*.sql") // sorted by name
	if err != nil {
		return err
	}
	db, err := pgx.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		return err
	}
	defer db.Close(ctx)
	if _, err := db.Exec(ctx, `CREATE TABLE IF NOT EXISTS schema_migrations (file text PRIMARY KEY)`); err != nil {
		return err
	}
	for _, file := range files {
		if err := apply(ctx, db, file); err != nil {
			return fmt.Errorf("%s: %w", file, err)
		}
	}
	return nil
}

// apply runs one file and writes its name down in the same transaction, so a
// file that fails has changed nothing.
func apply(ctx context.Context, db *pgx.Conn, file string) error {
	sql, err := os.ReadFile(file)
	if err != nil {
		return err
	}
	return pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		done, err := tx.Exec(ctx, `INSERT INTO schema_migrations VALUES ($1) ON CONFLICT DO NOTHING`, filepath.Base(file))
		if err != nil {
			return err
		}
		if done.RowsAffected() == 0 {
			fmt.Println(file, "has run before")
			return nil
		}
		if _, err := tx.Exec(ctx, string(sql)); err != nil {
			return err
		}
		fmt.Println(file, "ran")
		return nil
	})
}

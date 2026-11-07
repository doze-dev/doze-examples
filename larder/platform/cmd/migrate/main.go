// migrate applies a directory of numbered .sql files to DATABASE_URL, each
// once, in name order, each in its own transaction. Applied files are
// recorded in schema_migrations, which lands in the service's own schema.
//
//	go run ./platform/cmd/migrate services/orders/migrations
package main

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"sort"

	"github.com/doze-dev/doze-examples/larder/platform"
	"github.com/jackc/pgx/v5"
)

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "usage: migrate <dir>")
		os.Exit(2)
	}
	if err := run(context.Background(), os.Args[1]); err != nil {
		fmt.Fprintln(os.Stderr, "migrate:", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, dir string) error {
	files, err := filepath.Glob(filepath.Join(dir, "*.sql"))
	if err != nil {
		return err
	}
	sort.Strings(files)

	db, err := platform.Postgres(ctx)
	if err != nil {
		return err
	}
	defer db.Close()

	if _, err := db.Exec(ctx, `CREATE TABLE IF NOT EXISTS schema_migrations (
		file       text PRIMARY KEY,
		applied_at timestamptz NOT NULL DEFAULT now())`); err != nil {
		return err
	}

	applied := 0
	for _, f := range files {
		name := filepath.Join(filepath.Base(dir), filepath.Base(f))
		sql, err := os.ReadFile(f)
		if err != nil {
			return err
		}
		err = pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
			tag, err := tx.Exec(ctx, `INSERT INTO schema_migrations (file) VALUES ($1) ON CONFLICT DO NOTHING`, name)
			if err != nil || tag.RowsAffected() == 0 {
				return err // already applied
			}
			if _, err := tx.Exec(ctx, string(sql)); err != nil {
				return fmt.Errorf("%s: %w", name, err)
			}
			fmt.Println("applied", name)
			applied++
			return nil
		})
		if err != nil {
			return err
		}
	}
	fmt.Printf("%s: %d applied, %d up to date\n", dir, applied, len(files)-applied)
	return nil
}

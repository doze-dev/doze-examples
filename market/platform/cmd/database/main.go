// database makes a database in a Postgres that other projects use too, and
// then runs a file of SQL in it, as the server's superuser (ADMIN_URL). It may
// run any number of times: a database that is there stays as it is, and the
// file is written to be run again.
//
//	go run ./platform/cmd/database market postgres/roles.sql
package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"time"

	"github.com/doze-dev/doze-examples/market/platform"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

func main() {
	if len(os.Args) != 3 {
		fmt.Fprintln(os.Stderr, "usage: database <name> <file.sql>")
		os.Exit(2)
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	if err := run(ctx, os.Args[1], os.Args[2]); err != nil {
		fmt.Fprintln(os.Stderr, "database:", err)
		os.Exit(1)
	}
	fmt.Printf("the database %s is there, and %s was run in it\n", os.Args[1], os.Args[2])
}

func run(ctx context.Context, name, file string) error {
	sql, err := os.ReadFile(file)
	if err != nil {
		return err
	}
	admin, err := pgx.ParseConfig(platform.MustEnv("ADMIN_URL"))
	if err != nil {
		return err
	}
	server, err := pgx.ConnectConfig(ctx, admin)
	if err != nil {
		return err
	}
	defer server.Close(ctx)
	_, err = server.Exec(ctx, "CREATE DATABASE "+pgx.Identifier{name}.Sanitize())
	var pg *pgconn.PgError
	if err != nil && (!errors.As(err, &pg) || pg.Code != "42P04") { // duplicate_database
		return err
	}

	admin.Database = name
	db, err := pgx.ConnectConfig(ctx, admin)
	if err != nil {
		return err
	}
	defer db.Close(ctx)
	_, err = db.Exec(ctx, string(sql))
	return err
}

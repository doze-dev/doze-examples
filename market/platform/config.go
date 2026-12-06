// Package platform is what every Market Go service shares: configuration,
// logging, the HTTP server, and clients for Postgres, Kafka and AWS. Each
// service stays a small main package on top of it.
package platform

import (
	"fmt"
	"os"
	"strings"
)

// Env returns the variable, or def when it is unset or empty.
func Env(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

// MustEnv returns the variable or exits: a service started without its
// wiring should say so at once, not fail on the first request.
func MustEnv(key string) string {
	v := os.Getenv(key)
	if v == "" {
		fmt.Fprintf(os.Stderr, "%s is not set (doze.hcl passes it in env)\n", key)
		os.Exit(2)
	}
	return v
}

// Brokers splits a comma-separated KAFKA_BROKERS value.
func Brokers() []string {
	return strings.Split(MustEnv("KAFKA_BROKERS"), ",")
}

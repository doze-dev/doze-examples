package platform

import (
	"log/slog"
	"os"
)

// Logger returns a structured logger tagged with the service's name. Text
// by default, for reading in `doze logs`; LOG_FORMAT=json for machines.
func Logger(service string) *slog.Logger {
	var h slog.Handler
	if Env("LOG_FORMAT", "text") == "json" {
		h = slog.NewJSONHandler(os.Stdout, nil)
	} else {
		h = slog.NewTextHandler(os.Stdout, nil)
	}
	log := slog.New(h).With("service", service)
	slog.SetDefault(log)
	return log
}

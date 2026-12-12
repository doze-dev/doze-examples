// echo is the shop fixture's UDP service: it sends every datagram back to
// whoever sent it. It exists so that the stack has a port that carries UDP,
// which doze's checks reach by name from the Mac and from a container
// (echo.shop.doze:9000).
package main

import (
	"log/slog"
	"net"
	"os"
)

func main() {
	log := slog.New(slog.NewTextHandler(os.Stdout, nil))
	addr := net.JoinHostPort(os.Getenv("HOST"), os.Getenv("PORT"))
	conn, err := net.ListenPacket("udp", addr)
	if err != nil {
		log.Error("listen", "addr", addr, "err", err)
		os.Exit(1)
	}
	log.Info("echoing UDP", "addr", conn.LocalAddr().String())
	buf := make([]byte, 65535)
	for {
		n, from, err := conn.ReadFrom(buf)
		if err != nil {
			log.Error("read", "err", err)
			os.Exit(1)
		}
		if _, err := conn.WriteTo(buf[:n], from); err != nil {
			log.Warn("write", "to", from.String(), "err", err)
		}
	}
}

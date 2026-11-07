package main

import (
	"bytes"
	"errors"
	"fmt"
	"html"
	"io"
	"log/slog"
	"net/http"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/s3/types"
)

// image serves a product's picture from the product-images bucket. The demo
// data has no photography, so the first request for a product draws a
// placeholder and stores it: later requests are plain S3 reads, and a real
// image uploaded under the same key simply replaces it.
func (s *server) image(w http.ResponseWriter, r *http.Request) {
	sku := r.PathValue("sku")
	key := "products/" + sku + ".svg"

	obj, err := s.images.GetObject(r.Context(), &s3.GetObjectInput{Bucket: &s.bucket, Key: &key})
	var missing *types.NoSuchKey
	if errors.As(err, &missing) {
		var name, category string
		if err := s.db.QueryRow(r.Context(), `SELECT name, category FROM products WHERE sku = $1`, sku).Scan(&name, &category); err != nil {
			http.NotFound(w, r)
			return
		}
		svg := placeholder(name, category)
		if _, err := s.images.PutObject(r.Context(), &s3.PutObjectInput{
			Bucket: &s.bucket, Key: &key, Body: bytes.NewReader(svg), ContentType: aws.String("image/svg+xml"),
		}); err != nil {
			slog.Warn("store placeholder", "key", key, "err", err)
		}
		w.Header().Set("Content-Type", "image/svg+xml")
		w.Write(svg)
		return
	}
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadGateway)
		return
	}
	defer obj.Body.Close()
	w.Header().Set("Content-Type", aws.ToString(obj.ContentType))
	w.Header().Set("Cache-Control", "max-age=300")
	io.Copy(w, obj.Body)
}

var shelfColours = map[string]string{
	"fruit-veg": "#7cb342", "bakery": "#d4a056", "dairy": "#90caf9", "pantry": "#e57373", "drinks": "#4db6ac",
}

func placeholder(name, category string) []byte {
	colour := shelfColours[category]
	if colour == "" {
		colour = "#bdbdbd"
	}
	return fmt.Appendf(nil, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240">`+
		`<rect width="320" height="240" fill="%s"/>`+
		`<text x="160" y="128" font-family="system-ui, sans-serif" font-size="26" font-weight="600" fill="#fff" text-anchor="middle">%s</text>`+
		`</svg>`, colour, html.EscapeString(name))
}

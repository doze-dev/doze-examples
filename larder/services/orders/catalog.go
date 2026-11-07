package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
)

// catalogClient is orders' view of the catalog service: prices for the
// basket, and stock reserved at checkout.
type catalogClient struct {
	base string
	http *http.Client
}

type product struct {
	SKU        string `json:"sku"`
	Name       string `json:"name"`
	Unit       string `json:"unit"`
	PricePence int64  `json:"price_pence"`
	Stock      int    `json:"stock"`
}

// catalogError is catalog's refusal, passed back to the customer as it came.
type catalogError struct {
	Status int
	Msg    string
}

func (e *catalogError) Error() string { return e.Msg }

func (c *catalogClient) product(ctx context.Context, sku string) (product, error) {
	var p product
	err := c.do(ctx, http.MethodGet, "/products/"+sku, nil, &p)
	return p, err
}

// adjust reserves ("reserve") or gives back ("release") stock for items.
func (c *catalogClient) adjust(ctx context.Context, how string, items []item) error {
	lines := make([]map[string]any, len(items))
	for i, it := range items {
		lines[i] = map[string]any{"sku": it.SKU, "qty": it.Qty}
	}
	return c.do(ctx, http.MethodPost, "/stock/"+how, map[string]any{"items": lines}, nil)
}

func (c *catalogClient) do(ctx context.Context, method, path string, body, out any) error {
	var buf bytes.Buffer
	if body != nil {
		json.NewEncoder(&buf).Encode(body)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.base+path, &buf)
	if err != nil {
		return err
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("catalog: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 400 {
		var e struct{ Error string }
		json.NewDecoder(resp.Body).Decode(&e)
		return &catalogError{Status: resp.StatusCode, Msg: e.Error}
	}
	if out != nil {
		return json.NewDecoder(resp.Body).Decode(out)
	}
	return nil
}

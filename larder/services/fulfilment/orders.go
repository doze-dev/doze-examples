package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

// ordersClient talks to the orders service's internal API.
type ordersClient struct {
	base string
	http *http.Client
}

type item struct {
	SKU        string `json:"sku"`
	Name       string `json:"name"`
	Unit       string `json:"unit"`
	PricePence int64  `json:"price_pence"`
	Qty        int    `json:"qty"`
}

type order struct {
	ID         string    `json:"id"`
	Email      string    `json:"email"`
	Status     string    `json:"status"`
	TotalPence int64     `json:"total_pence"`
	CardLast4  string    `json:"card_last4"`
	CreatedAt  time.Time `json:"created_at"`
	Items      []item    `json:"items"`
}

func (c *ordersClient) get(ctx context.Context, id string) (order, error) {
	var o order
	req, _ := http.NewRequestWithContext(ctx, http.MethodGet, c.base+"/internal/orders/"+id, nil)
	resp, err := c.http.Do(req)
	if err != nil {
		return o, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return o, fmt.Errorf("orders: get %s: %s", id, resp.Status)
	}
	return o, json.NewDecoder(resp.Body).Decode(&o)
}

// setStatus moves the order on. A 409 means it is already there (this pick
// list was redelivered), which is not an error.
func (c *ordersClient) setStatus(ctx context.Context, id, status, note string) error {
	body, _ := json.Marshal(map[string]string{"status": status, "note": note})
	req, _ := http.NewRequestWithContext(ctx, http.MethodPost, c.base+"/internal/orders/"+id+"/status", bytes.NewReader(body))
	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusNoContent && resp.StatusCode != http.StatusConflict {
		return fmt.Errorf("orders: %s → %s: %s", id, status, resp.Status)
	}
	return nil
}

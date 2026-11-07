// Package events holds the contracts between Larder's services: the Kafka
// topics and the JSON each one carries. notifications (TypeScript) mirrors
// these in services/notifications/src/events.ts.
package events

import "time"

const (
	UsersSignedUp   = "users.signed-up"
	OrdersPlaced    = "orders.placed"
	PaymentsSettled = "payments.settled"
	PaymentsFailed  = "payments.failed"
)

// UserSignedUp is published by identity, keyed by user ID.
type UserSignedUp struct {
	UserID string    `json:"user_id"`
	Email  string    `json:"email"`
	Name   string    `json:"name"`
	At     time.Time `json:"at"`
}

// OrderPlaced is published by orders at checkout, keyed by order ID. It
// carries the card's last four digits, never the number.
type OrderPlaced struct {
	OrderID    string    `json:"order_id"`
	UserID     string    `json:"user_id"`
	Email      string    `json:"email"`
	TotalPence int64     `json:"total_pence"`
	CardLast4  string    `json:"card_last4"`
	Items      []Item    `json:"items"`
	At         time.Time `json:"at"`
}

type Item struct {
	SKU        string `json:"sku"`
	Name       string `json:"name"`
	PricePence int64  `json:"price_pence"`
	Qty        int    `json:"qty"`
}

// PaymentResult is published by payments on payments.settled or
// payments.failed, keyed by order ID.
type PaymentResult struct {
	PaymentID   string    `json:"payment_id"`
	OrderID     string    `json:"order_id"`
	Email       string    `json:"email"`
	AmountPence int64     `json:"amount_pence"`
	Reason      string    `json:"reason,omitempty"`
	At          time.Time `json:"at"`
}

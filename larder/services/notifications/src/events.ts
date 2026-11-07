// The events notifications reads, mirroring platform/events/events.go.

export const topics = {
  usersSignedUp: "users.signed-up",
  ordersPlaced: "orders.placed",
  paymentsFailed: "payments.failed",
} as const;

export interface UserSignedUp {
  user_id: string;
  email: string;
  name: string;
  at: string;
}

export interface OrderPlaced {
  order_id: string;
  user_id: string;
  email: string;
  total_pence: number;
  card_last4: string;
  items: { sku: string; name: string; price_pence: number; qty: number }[];
  at: string;
}

export interface PaymentResult {
  payment_id: string;
  order_id: string;
  email: string;
  amount_pence: number;
  reason?: string;
  at: string;
}

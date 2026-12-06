CREATE TABLE payments (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id     uuid NOT NULL UNIQUE,
    amount_pence bigint NOT NULL,
    card_last4   text NOT NULL,
    status       text NOT NULL,          -- settled, declined, refunded
    reason       text NOT NULL DEFAULT '',
    created_at   timestamptz NOT NULL DEFAULT now()
);

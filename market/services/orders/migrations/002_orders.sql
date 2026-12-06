-- user_id is identity's ID, not a foreign key: each service owns its own
-- data, so orders keeps what it needs (the email) rather than joining.
CREATE TABLE orders (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     uuid NOT NULL,
    email       text NOT NULL,
    status      text NOT NULL,
    total_pence bigint NOT NULL,
    card_last4  text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX orders_user ON orders (user_id, created_at DESC);

CREATE TABLE order_items (
    order_id    uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    sku         text NOT NULL,
    name        text NOT NULL,
    unit        text NOT NULL,
    price_pence int  NOT NULL,
    qty         int  NOT NULL,
    PRIMARY KEY (order_id, sku)
);

-- Every status an order passed through, for the tracking page.
CREATE TABLE order_history (
    order_id uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    status   text NOT NULL,
    note     text NOT NULL DEFAULT '',
    at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX order_history_order ON order_history (order_id, at);

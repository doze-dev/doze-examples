-- How often two products were bought in the same order, both ways round, so
-- "what goes with X" is one indexed read.
CREATE TABLE co_purchases (
    sku       text NOT NULL,
    other_sku text NOT NULL,
    orders    int  NOT NULL DEFAULT 0,
    PRIMARY KEY (sku, other_sku)
);

-- Orders already counted: Kafka delivers at least once.
CREATE TABLE counted_orders (
    order_id   uuid PRIMARY KEY,
    counted_at timestamptz NOT NULL DEFAULT now()
);

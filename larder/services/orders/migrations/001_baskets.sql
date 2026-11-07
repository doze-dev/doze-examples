CREATE TABLE basket_items (
    user_id     uuid NOT NULL,
    sku         text NOT NULL,
    name        text NOT NULL,
    unit        text NOT NULL,
    price_pence int  NOT NULL,
    qty         int  NOT NULL CHECK (qty > 0),
    added_at    timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, sku)
);

CREATE TABLE categories (
    slug     text PRIMARY KEY,
    name     text NOT NULL,
    position int  NOT NULL
);

CREATE TABLE products (
    sku         text PRIMARY KEY,
    name        text NOT NULL,
    description text NOT NULL DEFAULT '',
    category    text NOT NULL REFERENCES categories (slug),
    unit        text NOT NULL,
    price_pence int  NOT NULL CHECK (price_pence > 0),
    stock       int  NOT NULL DEFAULT 0 CHECK (stock >= 0),
    -- Search with plain Postgres: names weigh more than descriptions.
    search      tsvector GENERATED ALWAYS AS (
                    setweight(to_tsvector('english', name), 'A') ||
                    setweight(to_tsvector('english', description), 'B')
                ) STORED
);

CREATE INDEX products_search ON products USING gin (search);
CREATE INDEX products_category ON products (category);

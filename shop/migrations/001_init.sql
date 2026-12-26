-- The products, and an order for one of them. IF NOT EXISTS, because api used
-- to make these tables itself, and a database from then has them.
CREATE TABLE IF NOT EXISTS products (
	id    text PRIMARY KEY,
	name  text NOT NULL,
	price integer NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
	id         bigserial PRIMARY KEY,
	product_id text NOT NULL REFERENCES products(id),
	created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO products (id, name, price) VALUES
	('mug', 'Sleepy mug', 1200),
	('cap', 'Night cap', 1850),
	('sock', 'Bed socks', 990)
ON CONFLICT (id) DO NOTHING;

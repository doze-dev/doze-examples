"""recommendations answers "what goes well with this?".

It counts which products are bought together from orders.placed, in its own
Postgres schema, and caches each product's answer in Redis. A product with no
history yet gets others from the same aisle, so a fresh shop still suggests
something.
"""

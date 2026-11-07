"""Co-purchase counting and the "goes well with" answer."""

import json
import logging
from itertools import permutations

import redis
from psycopg_pool import ConnectionPool

from .catalog import CatalogClient

log = logging.getLogger("recommendations")

KEEP = 8  # suggestions worked out and cached per product
CACHE_TTL = 600  # seconds; a new order with the product clears it sooner


class NotFound(Exception):
    pass


class Recommender:
    def __init__(self, db: ConnectionPool, cache: redis.Redis, catalog: CatalogClient):
        self.db = db
        self.cache = cache
        self.catalog = catalog

    def count_order(self, order_id: str, skus: list[str]) -> None:
        """Add one to every pair of products in the order, once per order."""
        skus = sorted(set(skus))
        with self.db.connection() as conn, conn.transaction():
            first_time = conn.execute(
                "INSERT INTO counted_orders (order_id) VALUES (%s) ON CONFLICT DO NOTHING",
                (order_id,),
            ).rowcount
            if not first_time:
                return
            conn.cursor().executemany(
                """INSERT INTO co_purchases (sku, other_sku, orders) VALUES (%s, %s, 1)
                   ON CONFLICT (sku, other_sku) DO UPDATE SET orders = co_purchases.orders + 1""",
                list(permutations(skus, 2)),
            )
        self._forget(*skus)
        log.info("counted order=%s products=%d", order_id, len(skus))

    def for_product(self, sku: str, limit: int) -> list[dict]:
        if cached := self._cached(sku):
            return cached[:limit]

        picks = []
        with self.db.connection() as conn:
            rows = conn.execute(
                "SELECT other_sku, orders FROM co_purchases WHERE sku = %s"
                " ORDER BY orders DESC, other_sku LIMIT %s",
                (sku, KEEP),
            ).fetchall()
        for other, orders in rows:
            if (p := self.catalog.product(other)) and p["stock"] > 0:
                picks.append(p | {"reason": "bought together", "orders": orders})

        # Not enough history yet: fill up from the same aisle.
        if len(picks) < KEEP:
            product = self.catalog.product(sku)
            if product is None:
                raise NotFound(sku)
            chosen = {sku} | {p["sku"] for p in picks}
            for p in self.catalog.category(product["category"]):
                if len(picks) == KEEP:
                    break
                if p["sku"] not in chosen and p["stock"] > 0:
                    picks.append(p | {"reason": "same aisle"})

        self._remember(sku, picks)
        return picks[:limit]

    # The cache is an optimisation: if Redis is down, work it out every time.

    def _cached(self, sku: str) -> list[dict] | None:
        try:
            raw = self.cache.get(f"recommendations:{sku}")
        except redis.RedisError as e:
            log.warning("cache read: %s", e)
            return None
        return json.loads(raw) if raw else None

    def _remember(self, sku: str, picks: list[dict]) -> None:
        try:
            self.cache.set(f"recommendations:{sku}", json.dumps(picks), ex=CACHE_TTL)
        except redis.RedisError as e:
            log.warning("cache write: %s", e)

    def _forget(self, *skus: str) -> None:
        try:
            self.cache.delete(*(f"recommendations:{s}" for s in skus))
        except redis.RedisError as e:
            log.warning("cache clear: %s", e)

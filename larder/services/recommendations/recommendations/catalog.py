"""recommendations' view of the catalog service."""

import json
import urllib.error
import urllib.parse
import urllib.request

FIELDS = ("sku", "name", "unit", "category", "price_pence", "stock")


class CatalogClient:
    def __init__(self, base_url: str) -> None:
        self.base = base_url.rstrip("/")

    def product(self, sku: str) -> dict | None:
        try:
            return self._get(f"/products/{urllib.parse.quote(sku)}")
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            raise

    def category(self, slug: str) -> list[dict]:
        return self._get(f"/products?category={urllib.parse.quote(slug)}")

    def _get(self, path: str):
        with urllib.request.urlopen(self.base + path, timeout=10) as r:
            body = json.load(r)
        if isinstance(body, list):
            return [{k: p[k] for k in FIELDS} for p in body]
        return {k: body[k] for k in FIELDS}

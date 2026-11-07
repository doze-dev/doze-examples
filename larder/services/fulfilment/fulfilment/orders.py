"""fulfilment's view of the orders service's internal API."""

import json
import urllib.error
import urllib.request


class OrdersClient:
    def __init__(self, base_url: str) -> None:
        self.base = base_url.rstrip("/")

    def get(self, order_id: str) -> dict:
        with urllib.request.urlopen(f"{self.base}/internal/orders/{order_id}", timeout=10) as r:
            return json.load(r)

    def set_status(self, order_id: str, status: str, note: str) -> None:
        """Move the order on. A 409 means it is already there (the pick list
        was redelivered), which is not an error."""
        req = urllib.request.Request(
            f"{self.base}/internal/orders/{order_id}/status",
            data=json.dumps({"status": status, "note": note}).encode(),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            urllib.request.urlopen(req, timeout=10).close()
        except urllib.error.HTTPError as e:
            if e.code != 409:
                raise

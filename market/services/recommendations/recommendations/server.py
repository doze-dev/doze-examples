"""GET /healthz and GET /products/<sku>/recommendations?limit=4."""

import json
import logging
import os
import re
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlsplit

from .recommender import KEEP, NotFound, Recommender

log = logging.getLogger("recommendations")
ROUTE = re.compile(r"^/products/([^/]+)/recommendations$")


def serve(recommender: Recommender, stop: threading.Event) -> None:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            url = urlsplit(self.path)
            if url.path == "/healthz":
                return self.reply(200, "ok")
            m = ROUTE.match(url.path)
            if not m:
                return self.reply(404, {"error": "not found"})
            try:
                limit = min(int(parse_qs(url.query).get("limit", ["4"])[0]), KEEP)
                self.reply(200, recommender.for_product(unquote(m.group(1)), limit))
            except NotFound:
                self.reply(404, {"error": "no such product"})
            except ValueError:
                self.reply(400, {"error": "limit must be a number"})
            except Exception as e:
                log.exception("recommendations")
                self.reply(500, {"error": str(e)})

        def reply(self, status: int, body) -> None:
            data = json.dumps(body).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, fmt: str, *args) -> None:
            if not self.path.startswith("/healthz"):
                log.info("request %s", fmt % args)

    # doze holds the public port and starts us on a private $PORT.
    server = ThreadingHTTPServer((os.environ["HOST"], int(os.environ["PORT"])), Handler)
    threading.Thread(target=lambda: (stop.wait(), server.shutdown()), daemon=True).start()
    log.info("listening addr=%s:%s", *server.server_address[:2])
    server.serve_forever()
    log.info("stopped")

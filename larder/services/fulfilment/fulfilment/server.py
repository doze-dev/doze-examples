"""GET /healthz for doze's ready probe and GET /receipts/<order> for the gateway."""

import logging
import os
import re
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from .warehouse import Warehouse

log = logging.getLogger("fulfilment")
RECEIPT = re.compile(r"^/receipts/([0-9a-f-]+)$")


def serve(warehouse: Warehouse, stop: threading.Event) -> None:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            if self.path == "/healthz":
                return self.reply(200, b"ok\n", "text/plain")
            if m := RECEIPT.match(self.path):
                body = warehouse.receipt(m.group(1))
                if body is not None:
                    return self.reply(200, body, "text/plain; charset=utf-8")
                return self.reply(404, b'{"error":"no receipt yet"}', "application/json")
            self.reply(404, b'{"error":"not found"}', "application/json")

        def reply(self, status: int, body: bytes, content_type: str) -> None:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, fmt: str, *args) -> None:
            if not self.path.startswith("/healthz"):
                log.info("request %s", fmt % args)

    # doze holds the public port and starts us on a private $PORT.
    server = ThreadingHTTPServer((os.environ["HOST"], int(os.environ["PORT"])), Handler)
    threading.Thread(target=lambda: (stop.wait(), server.shutdown()), daemon=True).start()
    log.info("listening addr=%s:%s", *server.server_address[:2])
    server.serve_forever()
    log.info("stopped")

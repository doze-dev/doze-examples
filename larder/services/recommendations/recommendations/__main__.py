"""Run recommendations: a Kafka consumer and a small HTTP API."""

import json
import logging
import os
import signal
import sys
import threading

import redis
from confluent_kafka import Consumer
from psycopg_pool import ConnectionPool

from .catalog import CatalogClient
from .recommender import Recommender
from .server import serve

log = logging.getLogger("recommendations")


def main() -> None:
    logging.basicConfig(
        stream=sys.stdout,
        level=logging.INFO,
        format="time=%(asctime)s level=%(levelname)s service=recommendations msg=%(message)s",
    )
    stop = threading.Event()
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: stop.set())

    host, port = os.environ["REDIS_ADDR"].rsplit(":", 1)
    with ConnectionPool(os.environ["DATABASE_URL"], min_size=1, max_size=4) as db:
        recommender = Recommender(
            db=db,
            cache=redis.Redis(host=host, port=int(port), socket_timeout=2),
            catalog=CatalogClient(os.environ["CATALOG_URL"]),
        )
        threading.Thread(target=consume, args=(recommender, stop), daemon=True).start()
        serve(recommender, stop)


def consume(recommender: Recommender, stop: threading.Event) -> None:
    """Count every placed order. Offsets are committed after each one, and
    counting is idempotent, so a replay after a crash changes nothing."""
    consumer = Consumer(
        {
            "bootstrap.servers": os.environ["KAFKA_BROKERS"],
            "group.id": "recommendations",
            "auto.offset.reset": "earliest",
            "enable.auto.commit": False,
        }
    )
    consumer.subscribe(["orders.placed"])
    try:
        while not stop.is_set():
            msg = consumer.poll(1.0)
            if msg is None:
                continue
            if msg.error():
                log.warning("kafka: %s", msg.error())
                continue
            try:
                order = json.loads(msg.value())
                recommender.count_order(order["order_id"], [i["sku"] for i in order["items"]])
            except Exception:
                log.exception("count order")
                continue
            consumer.commit(message=msg, asynchronous=False)
    finally:
        consumer.close()


if __name__ == "__main__":
    main()

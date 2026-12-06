"""Run fulfilment: a Kafka consumer, the warehouse loop and a small HTTP API."""

import json
import logging
import os
import signal
import sys
import threading

import boto3
from confluent_kafka import Consumer

from .orders import OrdersClient
from .server import serve
from .warehouse import Warehouse

log = logging.getLogger("fulfilment")


def main() -> None:
    logging.basicConfig(
        stream=sys.stdout,
        level=logging.INFO,
        format="time=%(asctime)s level=%(levelname)s service=fulfilment msg=%(message)s",
    )
    logging.getLogger("botocore").setLevel(logging.WARNING)
    stop = threading.Event()
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: stop.set())

    # boto3 reads AWS_ENDPOINT_URL itself, so the same code talks to doze's
    # AWS locally and the real one in production.
    sqs, s3 = boto3.client("sqs"), boto3.client("s3")
    queue_url = sqs.get_queue_url(QueueName=os.environ["PICK_LISTS_QUEUE"])["QueueUrl"]
    warehouse = Warehouse(
        orders=OrdersClient(os.environ["ORDERS_URL"]),
        sqs=sqs,
        s3=s3,
        queue_url=queue_url,
        receipts_bucket=os.environ["RECEIPTS_BUCKET"],
    )

    threading.Thread(target=consume, args=(warehouse, stop), daemon=True).start()
    threading.Thread(target=warehouse.run, args=(stop,), daemon=True).start()
    serve(warehouse, stop)


def consume(warehouse: Warehouse, stop: threading.Event) -> None:
    """Queue a pick list for every settled payment.

    Offsets are committed after each event is handled, so a crash replays
    rather than loses one; the warehouse tolerates the repeat.
    """
    consumer = Consumer(
        {
            "bootstrap.servers": os.environ["KAFKA_BROKERS"],
            "group.id": "fulfilment",
            "auto.offset.reset": "earliest",
            "enable.auto.commit": False,
        }
    )
    consumer.subscribe(["payments.settled"])
    try:
        while not stop.is_set():
            msg = consumer.poll(1.0)
            if msg is None:
                continue
            if msg.error():
                log.warning("kafka: %s", msg.error())
                continue
            try:
                warehouse.queue_pick_list(json.loads(msg.value())["order_id"])
            except Exception:
                log.exception("queue pick list")
                continue  # not committed: retried after a restart
            consumer.commit(message=msg, asynchronous=False)
    finally:
        consumer.close()


if __name__ == "__main__":
    main()

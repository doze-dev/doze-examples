"""Pick lists in, packed orders and receipts out."""

import json
import logging
import threading
import time

from .orders import OrdersClient
from .receipt import receipt_key, render

log = logging.getLogger("fulfilment")


class Warehouse:
    def __init__(self, orders: OrdersClient, sqs, s3, queue_url: str, receipts_bucket: str):
        self.orders = orders
        self.sqs = sqs
        self.s3 = s3
        self.queue_url = queue_url
        self.receipts_bucket = receipts_bucket

    def queue_pick_list(self, order_id: str) -> None:
        order = self.orders.get(order_id)
        pick_list = {"order_id": order["id"], "lines": order["items"]}
        self.sqs.send_message(QueueUrl=self.queue_url, MessageBody=json.dumps(pick_list))
        log.info("pick list queued order=%s lines=%d", order_id, len(order["items"]))

    def run(self, stop: threading.Event) -> None:
        """Drain the pick-lists queue. A message is deleted only once its order
        is out for delivery; if anything fails it reappears after the
        visibility timeout and is tried again (five times, then the DLQ)."""
        while not stop.is_set():
            try:
                # Long poll: an idle warehouse makes one call every ten seconds.
                resp = self.sqs.receive_message(
                    QueueUrl=self.queue_url, MaxNumberOfMessages=5, WaitTimeSeconds=10
                )
            except Exception:
                log.exception("receive pick lists")
                stop.wait(2)
                continue
            for msg in resp.get("Messages", []):
                order_id = json.loads(msg["Body"])["order_id"]
                try:
                    self.fulfil(order_id)
                except Exception:
                    log.exception("fulfil order=%s", order_id)
                    continue
                self.sqs.delete_message(QueueUrl=self.queue_url, ReceiptHandle=msg["ReceiptHandle"])

    def fulfil(self, order_id: str) -> None:
        time.sleep(1)  # someone walks the aisles
        self.orders.set_status(order_id, "packed", "picked by the warehouse")
        order = self.orders.get(order_id)
        self.s3.put_object(
            Bucket=self.receipts_bucket,
            Key=receipt_key(order_id),
            Body=render(order).encode(),
            ContentType="text/plain; charset=utf-8",
        )
        log.info("receipt stored order=%s key=%s", order_id, receipt_key(order_id))
        self.orders.set_status(order_id, "out-for-delivery", "with the driver")

    def receipt(self, order_id: str) -> bytes | None:
        try:
            obj = self.s3.get_object(Bucket=self.receipts_bucket, Key=receipt_key(order_id))
        except self.s3.exceptions.NoSuchKey:
            return None
        return obj["Body"].read()

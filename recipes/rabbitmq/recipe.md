---
title: RabbitMQ
line: A message broker, for handing work from one program to another.
category: caches and queues
homepage: https://www.rabbitmq.com/
docs: https://www.rabbitmq.com/docs
also: [amqp, queue, broker, messages, celery]
ports:
  5672: the broker, where your programs connect
  15672: the web page to manage it
login: app / app
picture: RabbitMQ's page of queues, with invoices, parcels, receipts and stock updates waiting.
goes_well_with: [postgres, mailpit]
ways:
  - way: container
    connect:
      AMQP_URL: container.rabbitmq.url
    page:
      block: rabbitmq
      at: container.rabbitmq.ports.web.url
---
## Connect

`AMQP_URL` is `amqp://app:app@…:5672`, which AMQP 0-9-1 libraries take as it is: amqplib for Node, Pika and Celery for Python, and others.

## Page

Sign in as `app`, with the password `app`. You can see every queue and what waits in it, take a message out to read it, and send one yourself.

The page is only in images with `management` in their tag, such as `rabbitmq:4-management`. Plain `rabbitmq:4` is the broker alone.

In a terminal, this lists the queues and how many messages wait in each. In a project called `shop`:

```sh
doze containers exec shop-rabbitmq rabbitmqctl list_queues
```

## Good to know

- **Messages survive a sleep** if the queue is durable and the message is persistent, as in production.
- **Leave the line `RABBITMQ_NODENAME` in.** RabbitMQ files its data under that name. Without it, a container that's made again starts with empty queues.
- **A worker keeps it awake.** It holds a connection to wait for messages, so both stay up while it runs. `doze off worker` stops yours for now, and RabbitMQ can sleep. [Queues and sleep](https://doze-dev.com/docs/guides/caches-queues-search/#queues-and-sleep)
- **User and password are read once**, at the first start. To begin again: `doze reset rabbitmq`.

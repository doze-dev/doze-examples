---
title: NATS
line: Small and quick messaging between programs, with JetStream for messages that have to be kept.
category: caches and queues
homepage: https://nats.io/
docs: https://docs.nats.io/
also: [jetstream, messages, queue, pubsub, broker]
ports:
  4222: where your programs connect
login: none
goes_well_with: [postgres, grafana]
ways:
  - way: container
    why: Nothing to install, and the same version for everybody on the project.
    connect:
      NATS_URL: container.nats.url
  - way: installed
    why: It's one small program, so this works well too and needs no container engine.
    install: |
      On a Mac with Homebrew: `brew install nats-server`. For everything else, see [the NATS instructions](https://nats.io/download/). Then `nats-server --version` should answer in a terminal.
    connect:
      NATS_URL: service.nats.url
---
## Connect

Every NATS library takes `NATS_URL` as its server.

## Good to know

- **`-js` turns JetStream on**, which keeps messages, and `-sd` says where. Without JetStream, NATS hands a message to whoever is connected and forgets it.
- **What JetStream keeps stays** when NATS sleeps and when you stop the project. `doze reset nats` deletes it.
- **A program that listens keeps it awake.** It holds a connection to wait for messages, so both stay up while it runs. `doze off worker` stops a worker of that name for now, and NATS can sleep. [Queues and sleep](https://doze-dev.com/docs/guides/caches-queues-search/#queues-and-sleep)

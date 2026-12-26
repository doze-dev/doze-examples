---
title: Temporal
line: Runs work that takes many steps, and carries on where it was after a crash. This is its development server.
category: workflows
homepage: https://temporal.io/
docs: https://docs.temporal.io/
also: [workflow, jobs, durable, scheduler]
ports:
  7233: the server, for your workers and clients
  8233: the web page
login: none
picture: Temporal's list of workflows for a small shop, with orders, refunds and a stock count running, and one order terminated.
goes_well_with: [postgres, grafana]
ways:
  - way: container
    why: Nothing to install, and the same version for everybody on the project.
    connect:
      TEMPORAL_ADDRESS: container.temporal.address
    page:
      block: temporal
      at: container.temporal.ports.web.url
  - way: installed
    why: Choose this if you use the `temporal` command anyway. The server is a part of it.
    install: |
      On a Mac with Homebrew: `brew install temporal`. For Linux and Windows, see [Temporal's own instructions](https://docs.temporal.io/cli/setup-cli). Then `temporal --version` should answer in a terminal.
    connect:
      TEMPORAL_ADDRESS: service.temporal.address
    page:
      block: temporal
---
## Connect

Workers and clients both use this address, with the namespace `default` and no TLS. In TypeScript:

```js
const connection = await Connection.connect({
  address: process.env.TEMPORAL_ADDRESS,
});
```

## Page

It lists your workflows, and shows each one's steps, inputs and errors.

## Good to know

- **Your workflows stay.** They're in one file, on the volume `data` or in the folder doze keeps for the service.
- **A worker keeps it awake.** It asks for work all the time, so Temporal and the worker both stay up while the worker runs. `doze off worker` stops yours for now, and Temporal can sleep.
- **Timers and schedules don't fire while it sleeps.** They catch up when it wakes. If yours must be on time, write `sleep = "never"` in the block.
- **It's for development**: one process, with no login. Temporal has other ways for production.

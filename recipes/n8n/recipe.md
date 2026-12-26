---
title: n8n
line: Automations you put together on a page, such as "when an order comes in, write to the team".
category: workflows
homepage: https://n8n.io/
docs: https://docs.n8n.io/
also: [automation, zapier, workflow, webhook, schedule]
ports:
  5678: the web page, and the address for webhooks
login: you make your own the first time you open it
picture: n8n's editor with a workflow that takes an order, checks the stock and sends a message.
goes_well_with: [mailpit, postgres]
ways:
  - way: container
    connect:
      N8N_URL: container.n8n.url
    page:
      block: n8n
      at: container.n8n.url
---
## Connect

When a workflow begins with a webhook, your app calls it at `N8N_URL` with the webhook's path at the end, such as `/webhook/order-placed`. While you're still building the workflow, it's `/webhook-test/order-placed`.

## Page

The first time, it asks you to make an account. That account is only in this n8n, on your computer.

## Good to know

- **It doesn't sleep**, because of `sleep = "never"`. A workflow that starts by the clock would otherwise miss its time. If all of yours start with a webhook or a click, take the line out: a call to the webhook wakes n8n.
- **`N8N_SECURE_COOKIE = "false"`** allows signing in without https, which is how you reach it here.
- **Workflows and saved passwords** are in the volume `data`, along with the key that protects the passwords. `doze reset n8n` deletes all of it.
- **Its licence** lets you use it for your own work, with some limits on selling it to others. [n8n explains them](https://docs.n8n.io/n8n-community-license).
- **To reach your own app from a workflow**, use its address with the port, such as `http://api.shop.doze:3000`. Inside a container, `localhost` is the container itself.

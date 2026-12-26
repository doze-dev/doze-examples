---
title: ntfy
line: Sends short messages from your code to a web page. One HTTP request is one notification.
category: caches and queues
homepage: https://ntfy.sh/
docs: https://docs.ntfy.sh/
also: [notifications, push, alerts, pubsub, messages, topics, gotify]
ports:
  80: the web page, and the address your app sends to
login: none
picture: The orders topic on ntfy's page, with messages about new orders, a delivery and olive oil running low.
goes_well_with: [mailpit, postgres]
ways:
  - way: container
    connect:
      NTFY_URL: container.ntfy.url
    page:
      block: ntfy
      at: container.ntfy.url
---
## Connect

A message goes to a *topic*, which is any name you like. A topic doesn't have to be made first. From a terminal:

```sh
curl -d "The oven is ready" "$(doze url ntfy)/kitchen"
```

From Node, with a title and a priority:

```js
await fetch(process.env.NTFY_URL, {
  method: "POST",
  body: JSON.stringify({
    topic: "orders",
    title: "Order 1042",
    message: "Two loaves, paid",
    priority: 4,
  }),
});
```

It needs no library, so any language that can make a web request will do. [ntfy's own page](https://docs.ntfy.sh/publish/) has tags, buttons, links and the rest.

## Page

Add `/orders` to the address to see the topic `orders`, or press **Subscribe to topic** and type its name. New messages appear as they are sent.

A test can read them too: `/orders/json?poll=1` answers with one message on each line, in JSON.

## Good to know

- **A phone can't reach it.** doze's addresses work only on your own computer, so ntfy's phone app doesn't see these messages. To try a real phone, set `NTFY_URL` to a server the phone can reach, such as `https://ntfy.sh`. Anyone who knows a topic's name can read it there, so choose one nobody would guess.
- **For notifications on your desktop**, open the page with https, at `https://ntfy.shop.doze` in a project called `shop`. A browser allows them for https and for `localhost` only. The https address needs [names](https://doze-dev.com/docs/idea/names/) to be set up.
- **Messages stay for 12 hours**, also when ntfy sleeps and when the container is made again. Set `NTFY_CACHE_DURATION = "72h"` in `env` for longer. `doze reset ntfy` deletes them.
- **Leave `NTFY_CACHE_FILE` in.** Without it, ntfy keeps messages in memory only, and each sleep would lose them.
- **An open page keeps it awake**, because it waits for new messages. Close it, and ntfy sleeps. The next message wakes it.

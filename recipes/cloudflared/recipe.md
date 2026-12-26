---
title: Cloudflare Tunnel
line: Gives your app a public address for a while, to show it to somebody or to receive a webhook.
category: webhooks
homepage: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/
docs: https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/
also: [cloudflared, tunnel, ngrok, public, share, webhook]
ports: {}
login: none for a quick tunnel
goes_well_with: [stripe, mailpit]
held: Trying it would open this computer to the internet.
ways:
  - way: installed
    install: |
      On a Mac with Homebrew: `brew install cloudflared`. For everything else, see [Cloudflare's own instructions](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/). Then `cloudflared --version` should answer in a terminal.
---
## Connect

Put your app's block in place of `web`. After `doze up`, `doze logs tunnel` shows the address, which ends in `trycloudflare.com`.

## Good to know

- **Anybody with the address can open your app.** Turn it off when you're done: `doze off tunnel`. It stays off until `doze on tunnel`.
- **The address is a new one** each time it starts. A fixed one needs a Cloudflare account and a domain.
- **It keeps your app awake**, since its block reads the app's address.

---
title: Stripe webhooks
line: Hands the events of your Stripe test account to your app, so that you can try payments from start to end.
category: webhooks
homepage: https://stripe.com/
docs: https://docs.stripe.com/cli
also: [payments, webhook, events]
ports: {}
login: your own Stripe account, in test mode
goes_well_with: [postgres, mailpit]
held: It needs a Stripe account, so the runner cannot try it.
ways:
  - way: installed
    install: |
      On a Mac with Homebrew: `brew install stripe/stripe-cli/stripe`. For everything else, see [Stripe's own instructions](https://docs.stripe.com/cli/install). Then `stripe version` should answer in a terminal.
---
## Connect

Put your app's block in place of `api`, and the path where it takes the events in place of `/webhooks/stripe`. Keep your key out of the file: give it with `doze up --var stripe_key=sk_test_…`.

Your code checks each event with a secret. `stripe listen --print-secret` prints it. Then `stripe trigger payment_intent.succeeded` sends a first event.

## Good to know

- **It keeps your app awake**, since its block reads the app's address, and it has no port, so it never sleeps. `doze off stripe` stops it until `doze on stripe`.
- **Use a test key only.** With a live one your app would get the events of real payments.

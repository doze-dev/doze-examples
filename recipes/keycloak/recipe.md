---
title: Keycloak
line: Sign-in for your apps, with users, roles and login pages, over OpenID Connect and SAML.
category: sign-in
homepage: https://www.keycloak.org/
docs: https://www.keycloak.org/documentation
also: [auth, login, oidc, oauth, saml, sso, identity]
ports:
  8080: Keycloak, its login pages and its admin page
  5432: its own Postgres, which nothing else needs
login: app / app, for the admin page
picture: Keycloak's admin page with the users of a small shop.
goes_well_with: [mailpit, postgres]
ways:
  - way: container
    connect:
      OIDC_ISSUER: '"${container.keycloak.url}/realms/master"'
    page:
      block: keycloak
      at: container.keycloak.url
---
## Connect

Make a realm for your project on the admin page, and in it a client for your app. Then write the realm's name in place of `master`. An OpenID Connect library finds everything else from this one address.

Your browser and your app have to use the same address for Keycloak, because it's written into every token. `container.keycloak.url` has the port in it, so send people to that one too, and not to the shorter name without a port.

## Page

Sign in as `app`, with the password `app`. A new realm is under **Manage realms**.

## Good to know

- **It has a Postgres of its own**, so your realms and users don't mix with your app's data. They stay when both sleep and when the containers are made again.
- **To begin again**, run `doze reset keycloak-db`. The next start makes an empty Keycloak.
- **It takes a while to start**, the first time most of all. If you wait for it too often, give it a longer `sleep`, such as `"15m"`.
- **The first admin is made once**, on an empty database. Changing `KC_BOOTSTRAP_ADMIN_PASSWORD` later does nothing.
- **To share a realm with your team**, export it to a file, mount that at `/opt/keycloak/data/import`, and add `"--import-realm"` to `command`. [Keycloak's page on it](https://www.keycloak.org/server/importExport)
- **Its emails**, such as “forgot my password”, can go to [Mailpit](https://doze-dev.com/recipes/mailpit/). Set the address on the realm's Email tab.

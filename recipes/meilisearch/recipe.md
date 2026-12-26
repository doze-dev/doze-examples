---
title: Meilisearch
line: Search for your app that forgives typing mistakes and answers while people type.
category: search
homepage: https://www.meilisearch.com/
docs: https://www.meilisearch.com/docs/getting_started/overview
also: [full text, typo, algolia, search engine]
ports:
  7700: the API, and a page to try searches
login: none
picture: Meilisearch's page with a shop's products, searched for tomat.
goes_well_with: [postgres, qdrant]
ways:
  - way: container
    why: Nothing to install, and the same version for everybody on the project.
    connect:
      MEILISEARCH_URL: container.meilisearch.url
    page:
      block: meilisearch
      at: container.meilisearch.url
  - way: installed
    why: It's a single program, so this works well too and needs no container engine.
    install: |
      On a Mac with Homebrew: `brew install meilisearch`. For everything else, see [Meilisearch's own instructions](https://www.meilisearch.com/docs/resources/self_hosting/getting_started/install_locally). Then `meilisearch --version` should answer in a terminal.
    connect:
      MEILISEARCH_URL: service.meilisearch.url
    page:
      block: meilisearch
      at: service.meilisearch.url
---
## Connect

Give the address to a Meilisearch library as its host. There's no key to give, unless you set one.

```js
const search = new MeiliSearch({ host: process.env.MEILISEARCH_URL });
```

## Page

Choose an index and type. It's an easy way to see what your app's users would get.

## Good to know

- **To use a key**, as in production, add `env = { MEILI_MASTER_KEY = "a-long-dev-key-1234" }`. It needs 16 characters or more.
- **Your documents stay** when it sleeps and when you stop the project. `doze reset meilisearch` deletes them.
- **A newer Meilisearch may not open an older one's data.** After changing the version, reset it and add your documents again, or follow [their way to update](https://www.meilisearch.com/docs/resources/migration/updating).
- **Adding documents takes a moment.** Meilisearch answers at once and indexes afterwards. If a test looks for them straight away, let it wait for the task.

---
title: OpenSearch
line: A search engine for documents and logs, with a query language for nearly everything.
category: search
homepage: https://opensearch.org/
docs: https://docs.opensearch.org/latest/
also: [elasticsearch, full text, logs, search engine, vector]
ports:
  9200: the API, over HTTP
login: none
goes_well_with: [postgres, meilisearch]
ways:
  - way: container
    connect:
      OPENSEARCH_URL: container.opensearch.url
---
## Connect

Give `OPENSEARCH_URL` to an OpenSearch library as its node. It's plain `http`, with no user and no certificate.

`curl "$(doze url opensearch)/_cat/indices?v"` lists what's in it.

## Good to know

- **It's a large program.** It takes a while to start and uses over a gigabyte of memory while it's awake, so sleeping helps. `sleep = "15m"` saves you from waiting for it too often.
- **`OPENSEARCH_JAVA_OPTS`** sets how much its Java part may take. Raise both numbers together if it runs out.
- **Its security is off**, which is fine on your own computer. In production it asks for a user and speaks `https`, so let your code read both from its settings.
- **Your documents** are in the volume `data`. They stay when it sleeps and when the container is made again. `doze reset opensearch` deletes them.
- **For search in an app or a shop**, [Meilisearch](https://doze-dev.com/recipes/meilisearch/) is much smaller.

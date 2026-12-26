---
title: Qdrant
line: Finds what is alike, for search by meaning and for giving a language model the right text.
category: databases
homepage: https://qdrant.tech/
docs: https://qdrant.tech/documentation/
also: [ai, vector, embeddings, rag, similarity, semantic search]
ports:
  6333: the API over HTTP, and the web page
  6334: the API over gRPC
login: none
picture: Qdrant's page with a collection of a shop's products.
goes_well_with: [ollama, postgres]
ways:
  - way: container
    connect:
      QDRANT_URL: container.qdrant.url
    page:
      block: qdrant
      at: '"${container.qdrant.url}/dashboard"'
      path: /dashboard
---
## Connect

Give `QDRANT_URL` to a Qdrant library as its `url`. There's no key to give. For gRPC, which some libraries can use to go faster, there's `container.qdrant.ports.grpc.port`.

Qdrant stores and compares lists of numbers. What turns your text into numbers is a model, for example one in [Ollama](https://doze-dev.com/recipes/ollama/).

## Page

It shows your collections and the points in them, and has a console to try requests.

## Good to know

- **Your collections** are in the volume `data`. They stay when Qdrant sleeps and when the container is made again. `doze reset qdrant` deletes them.
- **It sleeps** when nobody is asking anything. The next request wakes it.
- **To use a key**, as in production, add `env = { QDRANT__SERVICE__API_KEY = "app" }` and give it to the library too.

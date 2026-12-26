---
title: Ollama
line: Runs open language models on your own computer, with an API your app can call.
category: ai
homepage: https://ollama.com/
docs: https://docs.ollama.com/
also: [llm, model, chat, embeddings, openai, llama, gemma, qwen]
ports:
  11434: the API
login: none
goes_well_with: [qdrant, postgres]
ways:
  - way: installed
    why: On a Mac this is the better one. Ollama then uses the graphics part of the processor, which a container can't reach, and answers much faster.
    install: |
      Get it from [Ollama's download page](https://ollama.com/download), or on a Mac with Homebrew: `brew install ollama`. Then `ollama --version` should answer in a terminal. If the Ollama app is running, quit it, as it holds the same port.
    connect:
      OLLAMA_HOST: service.ollama.url
      OPENAI_BASE_URL: '"${service.ollama.url}/v1"'
  - way: container
    why: Nothing to install, and the same version for everybody. It uses the processor only, which is fine for a small model. The image is large, so the first start takes a while.
    connect:
      OLLAMA_HOST: container.ollama.url
      OPENAI_BASE_URL: '"${container.ollama.url}/v1"'
---
## Connect

First fetch a model. It's a download of its own, from a few hundred megabytes upwards, and it's kept:

```sh
$ curl "$(doze url ollama)/api/pull" -d '{"model": "llama3.2"}'
```

`OLLAMA_HOST` is for Ollama's own libraries. `OPENAI_BASE_URL` is for a library made for OpenAI, which can talk to Ollama too; it also wants a key, and any text will do.

## Good to know

- **Sleeping gives the memory back.** A model takes about as much memory as its file is large. When nobody has asked for two minutes, Ollama stops and all of that is free.
- **After a sleep the first answer is slower**, because the model is read into memory again. If that disturbs you, write `sleep = "30m"` in the block.
- **Your models stay.** Installed, they're in the folder `.ollama` in your home folder, the same one the `ollama` command uses in every project. In a container they're on its volume, and `doze reset ollama` deletes them.
- **How large a model?** It has to fit in memory beside everything else you run. [Ollama's list](https://ollama.com/library) says how large each one is.

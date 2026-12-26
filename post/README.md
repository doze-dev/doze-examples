# Post

Two containers and nothing else: [Mailpit](https://mailpit.axllent.org), a mailbox for the mail of a program you are
writing, and [ntfy](https://ntfy.sh), which shows notifications in your browser. It is the smallest example here, with
no code and no languages to install. The whole project is one short [`doze.hcl`](doze.hcl).

## Start it

You need doze ([Install](https://doze-dev.com/docs/start/install/)).

```sh
cd post
doze up
```

| | With [names](https://doze-dev.com/docs/idea/names/) | Without |
|---|---|---|
| `mail`, the mailbox | `http://mail.post.doze` | `http://localhost:8025` |
| `push`, the notifications | `http://push.post.doze` | `http://localhost:8080` |

Without names `push` is not at the port in the file, 80, because your system keeps that one for itself.

## Try it

Open the page of `push`, subscribe to a topic called `news`, and send it something:

```sh
push=http://push.post.doze   # without names: http://localhost:8080
curl -d "The oven is ready" $push/news
```

This file gives doze only the port of Mailpit's web page, so a program can't send mail to it by SMTP. Mailpit also takes
a message over http:

```sh
mail=http://mail.post.doze   # without names: http://localhost:8025
curl $mail/api/v1/send -H 'Content-Type: application/json' \
  -d '{"From":{"Email":"shop@example.com"},"To":[{"Email":"ada@example.com"}],"Subject":"Hello","Text":"It works."}'
```

For a mailbox in your own project, take the [Mailpit recipe](../recipes/mailpit/recipe.md), which has both ports.

## See it sleep and wake

Close both pages. After two minutes both containers are asleep, and `doze status` says so. Open one of the addresses
again and that one wakes.

## Stop it, or remove it

`doze down` stops both and keeps the messages. To delete those too, run `doze reset mail push` first.

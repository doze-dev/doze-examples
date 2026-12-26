---
title: Mailpit
line: Catches every email your project sends and shows it on a web page. Nobody gets a real message.
category: email
homepage: https://mailpit.axllent.org/
docs: https://mailpit.axllent.org/docs/
also: [smtp, mail, mailhog, mailcatcher]
ports:
  1025: SMTP, where your app sends its mail
  8025: the web page, and an API for your tests
login: none
picture: Mailpit's inbox with the mail a small grocery shop has sent, and one order confirmation open.
goes_well_with: [postgres, keycloak]
ways:
  - way: container
    why: Nothing to install, and the same version for everybody on the project.
    connect:
      SMTP_HOST: container.mailpit.host
      SMTP_PORT: container.mailpit.port
    page:
      block: mailpit
      at: container.mailpit.ports.web.url
  - way: installed
    why: One small program on your own computer. It wakes a little sooner, and needs no container engine.
    install: |
      On a Mac with Homebrew: `brew install mailpit`. For Linux and everything else, see [Mailpit's own instructions](https://mailpit.axllent.org/docs/install/). Then `mailpit version` should answer in a terminal.
    connect:
      SMTP_HOST: service.mailpit.host
      SMTP_PORT: service.mailpit.port
    page:
      block: mailpit
---
## Connect

Mailpit wants no user, no password and no TLS. In Node, with Nodemailer:

```js
const mail = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: false,
});
```

The same two values go into any other library. [The email guide](https://doze-dev.com/docs/guides/email/) has Django, Rails, Laravel, Spring Boot and Go.

## Page

Each message is shown as its reader would see it, with the plain text and the source beside it.

Your tests can ask the same address whether a message was sent: `/api/v1/search?query=to:ann@example.net` answers in JSON. Use a new address in each test, such as `ann+${Date.now()}@example.net`, and no test finds another's mail.

## Good to know

- **Your mail stays** when Mailpit sleeps and when you stop the project. `doze reset mailpit` empties the inbox.
- **It keeps the last 500 messages** and removes older ones. Set `MP_MAX_MESSAGES` for another number.
- **It sleeps** when no mail arrives and nobody has its page open. The next message wakes it, and so does opening the page.
- **Do you send with AWS SES?** Then you don't need Mailpit: the [aws module](https://doze-dev.com/docs/aws/email/) takes those calls and has an inbox of its own.

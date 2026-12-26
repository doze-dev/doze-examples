# post — mail and notifications, in two containers and nothing else.
#
# Mailpit is a mailbox for a program you are writing, ntfy shows notifications
# in the browser. Both sleep when idle and wake on the first connection.
#
#   doze up                     from this directory
#   http://mail.post.doze       Mailpit's inbox
#   http://push.post.doze       ntfy's web app
#
# `port` is Mailpit's web page. It takes mail by SMTP on 1025, which has no
# block here, so doze does not lead there. A container can have more ports, each
# in a block of its own, as in ../recipes/mailpit: port "web" { port = 8025 }.

stack = "post"

defaults {
  sleep = "2m"
  names = true
}

container "mail" {
  image = "axllent/mailpit:v1.34.1"
  port  = 8025
  env   = { MP_DATABASE = "/data/mailpit.db" }
  volume "inbox" { path = "/data" }
}

container "push" {
  image   = "binwiederhier/ntfy:v2.38.3"
  port    = 80
  command = ["serve", "--cache-file", "/var/cache/ntfy/cache.db"]
  volume "cache" { path = "/var/cache/ntfy" }
}

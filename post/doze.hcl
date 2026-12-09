# post — mail and notifications for local development, with no module at all.
#
# Two containers run by doze's containers engine: Mailpit catches the mail
# your app sends, ntfy delivers push notifications to your phone or browser.
# Both sleep when idle and wake on the first connection, like everything else
# in a stack.
#
#   doze up            from this directory
#   open http://mail.post.doze     Mailpit's inbox
#   open http://push.post.doze     ntfy's web app
#
# A stack container has one `port` (its web port here). Mailpit's SMTP port
# (1025) is reached from other containers by its name; from the Mac, by a
# published port (`host_port`), when that comes.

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

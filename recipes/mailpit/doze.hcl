container "mailpit" {
  image = "axllent/mailpit:v1.35"
  port  = 1025
  ready = tcp()
  url   = "smtp://$HOST:$PORT"

  port "web" {
    port = 8025
  }

  env = {
    MP_DATABASE = "/data/mailpit.db"
  }

  volume "data" {
    path = "/data"
  }
}

container "n8n" {
  image         = "n8nio/n8n:3.7.6"
  port          = 5678
  ready         = http("/healthz/readiness")
  ready_timeout = "3m"
  sleep         = "never"

  env = {
    # Without https its sign-in is refused, unless it is told that this is fine.
    N8N_SECURE_COOKIE       = "false"
    N8N_DIAGNOSTICS_ENABLED = "false"
  }

  volume "data" {
    path = "/home/node/.n8n"
  }
}

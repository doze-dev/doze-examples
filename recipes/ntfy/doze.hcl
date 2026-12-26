container "ntfy" {
  image   = "binwiederhier/ntfy:v2.39.0"
  command = ["serve"]
  port    = 80
  ready   = http("/v1/health")

  env = {
    NTFY_CACHE_FILE = "/var/cache/ntfy/cache.db"
  }

  volume "cache" {
    path = "/var/cache/ntfy"
  }
}

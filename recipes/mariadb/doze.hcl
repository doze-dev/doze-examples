container "sql" {
  image = "mariadb:11.8"
  port  = 3306
  ready = tcp()
  url   = "mysql://app:app@$HOST:$PORT/app"

  env = {
    MARIADB_USER          = "app"
    MARIADB_PASSWORD      = "app"
    MARIADB_DATABASE      = "app"
    MARIADB_ROOT_PASSWORD = "app"
  }

  volume "data" {
    path = "/var/lib/mysql"
  }
}

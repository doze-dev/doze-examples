container "sql" {
  image = "mysql:8.4"
  port  = 3306
  ready = exec("mysqladmin ping -h 127.0.0.1 -uapp -papp --silent")
  url   = "mysql://app:app@$HOST:$PORT/app"

  env = {
    MYSQL_USER          = "app"
    MYSQL_PASSWORD      = "app"
    MYSQL_DATABASE      = "app"
    MYSQL_ROOT_PASSWORD = "app"
  }

  volume "data" {
    path = "/var/lib/mysql"
  }
}

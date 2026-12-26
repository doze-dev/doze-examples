container "keycloak" {
  image         = "quay.io/keycloak/keycloak:26.8"
  port          = 8080
  ready         = http("/realms/master")
  ready_timeout = "3m"
  command       = ["start-dev"]

  env = {
    KC_BOOTSTRAP_ADMIN_USERNAME = "app"
    KC_BOOTSTRAP_ADMIN_PASSWORD = "app"

    KC_DB              = "postgres"
    KC_DB_URL_HOST     = container.keycloak-db.host
    KC_DB_URL_PORT     = container.keycloak-db.port
    KC_DB_URL_DATABASE = "keycloak"
    KC_DB_USERNAME     = "keycloak"
    KC_DB_PASSWORD     = "keycloak"
  }
}

container "keycloak-db" {
  image = "postgres:18"
  port  = 5432
  ready = exec("pg_isready -h 127.0.0.1 -U keycloak")
  url   = "postgres://keycloak:keycloak@$HOST:$PORT/keycloak"

  env = {
    POSTGRES_USER     = "keycloak"
    POSTGRES_PASSWORD = "keycloak"
    POSTGRES_DB       = "keycloak"
  }

  volume "data" {
    path = "/var/lib/postgresql"
  }
}

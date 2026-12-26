container "opensearch" {
  image         = "opensearchproject/opensearch:3"
  port          = 9200
  ready_timeout = "2m"
  sleep         = "15m"

  ready = http("/_cluster/health?wait_for_status=yellow&timeout=1s")

  env = {
    "discovery.type"        = "single-node"
    DISABLE_SECURITY_PLUGIN = "true"
    OPENSEARCH_JAVA_OPTS    = "-Xms512m -Xmx512m"
  }

  volume "data" {
    path = "/usr/share/opensearch/data"
  }
}

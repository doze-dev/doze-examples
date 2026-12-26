container "ollama" {
  image = "ollama/ollama:0.40.26"
  port  = 11434
  ready = http("/api/version")

  volume "data" {
    path = "/root/.ollama"
  }
}

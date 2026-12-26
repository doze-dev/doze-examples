service "ollama" {
  run   = "OLLAMA_HOST=$HOST:$PORT ollama serve"
  port  = 11434
  ready = http("/api/version")
  url   = "http://$HOST:$PORT"
}

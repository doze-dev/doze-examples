service "tunnel" {
  run = "cloudflared tunnel --url http://${app.web.address}"
}

app "web" {
  run  = "npm run dev"
  port = 3000
}

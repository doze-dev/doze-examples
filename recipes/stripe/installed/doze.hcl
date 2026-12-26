variable "stripe_key" {
  type        = string
  default     = ""
  sensitive   = true
  description = "A test key of your Stripe account: sk_test_…"
}

service "stripe" {
  run = "stripe listen --forward-to ${app.api.address}/webhooks/stripe"

  env = {
    STRIPE_API_KEY = var.stripe_key
  }
}

app "api" {
  run  = "npm run dev"
  port = 3000
}

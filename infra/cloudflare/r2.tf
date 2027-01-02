locals {
  bucket_name = "loomix-assets"
  domain      = "assets.loomix.fun"
}

resource "cloudflare_r2_bucket_cors" "assets" {
  account_id  = var.account_id
  bucket_name = cloudflare_r2_bucket.assets.name

  rules = [for origin in ["https://loomix.fun", "https://*.preview.loomix.fun", "https://staging.loomix.fun"] : {
    allowed = {
      origins = [origin]
      methods = ["GET", "HEAD"]
      headers = ["*"]
    }
  }]

  lifecycle {
    prevent_destroy = true
  }
}

resource "cloudflare_r2_managed_domain" "assets" {
  account_id  = var.account_id
  bucket_name = cloudflare_r2_bucket.assets.name
  enabled     = false
}

resource "cloudflare_r2_bucket" "assets" {
  account_id    = var.account_id
  name          = local.bucket_name
  jurisdiction  = "default"
  storage_class = "Standard"

  lifecycle {
    prevent_destroy = true
  }
}

resource "cloudflare_r2_custom_domain" "assets" {
  account_id  = var.account_id
  zone_id     = var.zone_id
  bucket_name = cloudflare_r2_bucket.assets.name
  domain      = local.domain
  enabled     = true
  min_tls     = "1.3"

  lifecycle {
    prevent_destroy = true
  }
}

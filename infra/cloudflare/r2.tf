locals {
  bucket_name = "loomix-assets"
  domain      = "assets.loomix.fun"
}

resource "cloudflare_r2_bucket_cors" "assets" {
  account_id  = var.account_id
  bucket_name = cloudflare_r2_bucket.assets.name

  rules = [for origin in ["https://loomix.fun", "https://*.preview.loomix.fun"] : {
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

data "external" "managed_domain" {
  program    = ["node", "${path.module}/read-managed-domain.mjs", var.account_id, local.bucket_name]
  depends_on = [cloudflare_r2_managed_domain.assets]

  lifecycle {
    postcondition {
      condition     = self.result.enabled == tostring(cloudflare_r2_managed_domain.assets.enabled)
      error_message = "资源桶的 r2.dev 公开访问与声明不符，请核对并恢复托管域名设置。"
    }
  }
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

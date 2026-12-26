resource "cloudflare_ruleset" "request_cache" {
  zone_id = var.zone_id
  name    = "Zone Cache Rules"
  kind    = "zone"
  phase   = "http_request_cache_settings"

  rules = [{
    ref         = "528b27da9b6040dc9227652ce04b0d82"
    description = "Loomix versioned JSON"
    enabled     = true
    expression  = "(http.host eq \"${local.domain}\" and starts_with(http.request.uri.path, \"/releases/\") and ends_with(http.request.uri.path, \".json\") and not ends_with(http.request.uri.path, \"/_complete.json\"))"
    action      = "set_cache_settings"
    action_parameters = {
      cache       = true
      browser_ttl = { mode = "respect_origin" }
      edge_ttl    = { mode = "bypass_by_default" }
    }
  }]

  lifecycle {
    prevent_destroy = true
  }
}

resource "cloudflare_ruleset" "response_cache" {
  zone_id = var.zone_id
  name    = "Loomix 资源缓存响应规则"
  kind    = "zone"
  phase   = "http_response_cache_settings"

  rules = [{
    ref         = "loomix_shared_webp_404_no_store"
    description = "共享 WebP 图片和 MP4 视频的 404 不缓存"
    enabled     = true
    expression = chomp(<<-EOT
      (http.host eq "${local.domain}" and http.response.code eq 404 and (
        (starts_with(http.request.uri.path, "/images/") and ends_with(http.request.uri.path, ".webp")) or
        (starts_with(http.request.uri.path, "/videos/") and ends_with(http.request.uri.path, ".mp4"))
      ))
    EOT
    )
    action = "set_cache_control"
    action_parameters = {
      no_store = { operation = "set", cloudflare_only = false }
    }
  }]

  lifecycle {
    prevent_destroy = true
  }
}

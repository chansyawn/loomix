resource "cloudflare_ruleset" "headers" {
  zone_id = var.zone_id
  name    = "default"
  kind    = "zone"
  phase   = "http_response_headers_transform"

  rules = [
    {
      ref         = "123a10623ef7498fbc71913eaae85920"
      description = "Loomix public resource timing"
      enabled     = true
      expression = chomp(<<-EOT
        (http.host eq "${local.domain}" and http.request.method in {"GET" "HEAD"} and (
          (starts_with(http.request.uri.path, "/releases/") and ends_with(http.request.uri.path, ".json")) or
          (starts_with(http.request.uri.path, "/images/") and ends_with(http.request.uri.path, ".webp")) or
          (starts_with(http.request.uri.path, "/videos/") and ends_with(http.request.uri.path, ".mp4"))
        ))
      EOT
      )
      action = "rewrite"
      action_parameters = {
        headers = {
          "Timing-Allow-Origin" = { operation = "add", value = "*" }
        }
      }
    },
    {
      ref         = "d3666fc491ee44ad84151f0c8e33d06e"
      description = "Loomix JSON response Ray ID"
      enabled     = true
      expression  = "(http.host eq \"${local.domain}\" and http.request.method in {\"GET\" \"HEAD\"} and starts_with(http.request.uri.path, \"/releases/\") and ends_with(http.request.uri.path, \".json\"))"
      action      = "rewrite"
      action_parameters = {
        headers = {
          "Access-Control-Expose-Headers" = { operation = "add", value = "CF-Ray" }
        }
      }
    }
  ]

  lifecycle {
    prevent_destroy = true
  }
}

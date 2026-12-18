locals {
  zone_settings = {
    always_use_https = "on"
    ipv6             = "on"
  }
}

resource "cloudflare_zone_setting" "site" {
  for_each   = local.zone_settings
  zone_id    = var.zone_id
  setting_id = each.key
  value      = each.value
}

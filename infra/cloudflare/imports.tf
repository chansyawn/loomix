import {
  for_each = local.zone_settings
  to       = cloudflare_zone_setting.site[each.key]
  id       = "${var.zone_id}/${each.key}"
}

import {
  to = cloudflare_dns_record.google_verification
  id = "${var.zone_id}/2fa8fa580d3f7c2f292b5cedd7bd2301"
}

import {
  to = cloudflare_ruleset.request_cache
  id = "zones/${var.zone_id}/5e8712dcd2594d66879f22047f51a7b7"
}

import {
  to = cloudflare_ruleset.response_cache
  id = "zones/${var.zone_id}/3329fe706f154119a8d29e915732b044"
}

import {
  to = cloudflare_ruleset.headers
  id = "zones/${var.zone_id}/55ad393583f843268173d38261e14fd9"
}

import {
  to = cloudflare_r2_bucket.assets
  id = "${var.account_id}/${local.bucket_name}/default"
}

import {
  to = cloudflare_r2_custom_domain.assets
  id = "${var.account_id}/${local.bucket_name}/${local.domain}"
}

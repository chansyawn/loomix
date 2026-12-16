resource "cloudflare_dns_record" "google_verification" {
  zone_id = var.zone_id
  name    = "loomix.fun"
  type    = "TXT"
  content = "\"google-site-verification=e8hIAEurlPg_vl1c4DcO14yPKoufLdLJ27WtQjbkb_k\""
  ttl     = 3600
  proxied = false

  lifecycle {
    prevent_destroy = true
  }
}

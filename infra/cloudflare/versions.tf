terraform {
  required_version = "= 1.17.3"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "= 5.30.0"
    }
    external = {
      source  = "hashicorp/external"
      version = "= 2.4.2"
    }
  }
}

variable "account_id" {
  type = string
}

variable "zone_id" {
  type = string
}

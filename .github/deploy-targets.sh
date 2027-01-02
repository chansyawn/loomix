#!/usr/bin/env bash
set -euo pipefail

# 网站打包市集网关和预览样例，服务端的商品索引依赖网站资料。
website=false
services=false
while IFS= read -r -d '' file; do
  case "$file" in
    infra/cloudflare/*|.github/workflows/cloudflare.yml) ;;
    apps/services/src/market/catalog.ts|apps/services/src/market/demo.ts|apps/services/src/market/offers.ts|apps/services/src/market/request.ts|apps/services/src/market/serve.ts|apps/services/src/market/snapshot.ts|\
    apps/services/package.json|packages/schema/*|pnpm-lock.yaml|pnpm-workspace.yaml|package.json|.github/deploy-*.sh|.github/workflows/deploy-website.yml|\
    apps/website/resource-address.json|apps/website/scripts/index-source.ts|apps/website/scripts/resource-*.ts|apps/website/src/features/market/selection.ts|apps/website/src/features/shops/location.ts|tools/resources/*)
      website=true
      services=true
      ;;
    apps/services/*) services=true ;;
    *) website=true ;;
  esac
done
printf 'website=%s\nservices=%s\n' "$website" "$services"

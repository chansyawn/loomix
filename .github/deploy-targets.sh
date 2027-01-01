#!/usr/bin/env bash
set -euo pipefail

# 从 git diff --name-only -z 读取路径。网站网关和预览样例也会打包部分市集模块。
website=false
market=false
admin=false
while IFS= read -r -d '' file; do
  case "$file" in
    infra/cloudflare/*|.github/workflows/cloudflare.yml) ;;
    apps/admin/*) admin=true ;;
    apps/market/src/admin.ts) admin=true; market=true ;;
    apps/market/src/catalog.ts|apps/market/src/demo.ts|apps/market/src/offers.ts|apps/market/src/request.ts|apps/market/src/serve.ts|apps/market/src/snapshot.ts) website=true; market=true ;;
    apps/market/package.json|packages/schema/*|pnpm-lock.yaml|pnpm-workspace.yaml|package.json|.github/deploy-*.sh|.github/workflows/deploy-website.yml)
      website=true
      market=true
      admin=true
      ;;
    apps/website/resource-address.json|apps/website/scripts/index-source.ts|apps/website/scripts/resource-*.ts|apps/website/src/features/market/selection.ts|apps/website/src/features/shops/location.ts|tools/resources/*)
      website=true
      market=true
      ;;
    apps/market/*) market=true ;;
    *) website=true ;;
  esac
done
printf 'website=%s\nmarket=%s\nadmin=%s\n' "$website" "$market" "$admin"

#!/bin/sh
set -eu

vp install --frozen-lockfile --prefer-offline

source_mode=$(vp exec node scripts/t3-setup.ts)
if [ "$source_mode" = published ]; then
  exit 0
fi

if [ ! -f resources/website/active.json ] && [ ! -f resources/website/resource-manifest.json ]; then
  printf '%s\n' '正在准备当前 worktree 的网站资源。'
  vp run --no-cache @loomix/extraction#refresh -- --install
fi
vp run --no-cache resources verify --local

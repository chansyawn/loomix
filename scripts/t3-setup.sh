#!/bin/sh
set -eu

source_env="${T3CODE_PROJECT_ROOT:-.}/.env"
if [ -f "$source_env" ] && [ ! -e .env ] && [ ! -L .env ]; then
  (umask 077; cp -n "$source_env" .env)
fi

vp install --frozen-lockfile --prefer-offline

if [ -f resources/website/resource-manifest.json ] &&
  vp run --no-cache resources verify --local; then
  exit 0
fi

printf '%s\n' '正在准备当前 worktree 的网站资源。'
vp run --no-cache @loomix/extraction#refresh -- --install
vp run --no-cache resources verify --local

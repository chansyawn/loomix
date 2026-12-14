#!/bin/sh
set -eu

source_env="${T3CODE_PROJECT_ROOT:-.}/.env"
if [ -f "$source_env" ] && [ ! -L "$source_env" ] && [ ! -e .env ] && [ ! -L .env ]; then
  (umask 077; cp -n "$source_env" .env)
fi

vp install --frozen-lockfile --prefer-offline

source_mode=$(vp exec node --input-type=module -e 'import { developmentResources } from "./tools/resources/src/environment.ts"; console.log(developmentResources())')
if [ "$source_mode" = published ]; then
  exit 0
fi

if [ ! -f resources/website/active.json ] && [ ! -f resources/website/resource-manifest.json ]; then
  printf '%s\n' '正在准备当前 worktree 的网站资源。'
  vp run --no-cache @loomix/extraction#refresh -- --install
fi
vp run --no-cache resources verify --local

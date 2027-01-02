#!/usr/bin/env bash
set -euo pipefail

assert_targets() {
  local expected=$1 actual
  shift
  actual=$(printf '%s\0' "$@" | bash .github/deploy-targets.sh)
  if [[ "$actual" != "$expected" ]]; then
    printf '发布目标错误 %s\n%s\n' "$*" "$actual" >&2
    exit 1
  fi
}

all=$'website=true\nservices=true'
services=$'website=false\nservices=true'
assert_targets "$all" .github/workflows/deploy-website.yml
assert_targets "$all" packages/schema/src/market/index.ts
assert_targets "$all" apps/services/src/market/serve.ts
assert_targets "$all" apps/website/resource-address.json
assert_targets "$all" apps/website/src/features/market/selection.ts
assert_targets "$all" apps/website/src/features/shops/location.ts
assert_targets $'website=false\nservices=false' infra/cloudflare/main.tf
assert_targets $'website=true\nservices=false' apps/website/src/server.ts
assert_targets "$services" apps/services/src/market/tasks.ts
assert_targets "$services" apps/services/src/admin/api.ts
assert_targets "$services" apps/services/admin/app.tsx
assert_targets "$services" apps/services/wrangler.jsonc
assert_targets "$all" apps/services/src/admin/api.ts apps/website/src/server.ts

# 用连续两次提交重现上次网站失败、本次仅改市集时仍需补发网站的情况。
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
mkdir "$dir/.github"
cp .github/deploy-{plan,targets}.sh "$dir/.github/"
cd "$dir"
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
git init -q
git config user.name fixture
git config user.email fixture@example.invalid
commit_fixture() {
  mkdir -p "$(dirname "$1")"
  echo fixture > "$1"
  git add "$1"
  git -c commit.gpgsign=false commit -qm fixture
}
commit_fixture initial
commit_fixture apps/website/src/server.ts
commit_fixture apps/services/src/market/tasks.ts

export GITHUB_SHA=head GITHUB_REPOSITORY=fixture GITHUB_EVENT_NAME=push MARKET_READY=false
gh() {
  case "$2" in
    */commits/master) echo head ;;
    */deployments\?environment=web-*) printf '2\tHEAD~1\n1\tHEAD~2\n' ;;
    */deployments\?environment=services-production-publisher*) printf '3\tHEAD~1\n' ;;
    */deployments/2/statuses*) echo failure ;;
    */statuses*) echo success ;;
    *) return 1 ;;
  esac
}
export -f gh
plan() { bash .github/deploy-plan.sh "$@" 2>/dev/null; }
[[ -z "$(plan)" ]]
export MARKET_READY=true
[[ "$(plan)" == $'services=true\nwebsite=true' ]]
[[ -z "$(GITHUB_SHA=stale plan)" ]]
if GITHUB_SHA=stale plan --check-current; then exit 1; fi
export GITHUB_EVENT_NAME=workflow_dispatch MARKET_READY=false
if TARGET=website plan; then exit 1; fi
[[ "$(TARGET=services plan)" == services=true ]]
if TARGET=unknown plan; then exit 1; fi
[[ "$(TARGET=website MARKET_READY=true plan)" == website=true ]]
export GITHUB_EVENT_NAME=push MARKET_READY=true
gh() {
  case "$2" in
    */commits/master) echo head ;;
    */deployments\?environment=services-*) echo '1 missing' ;;
    */deployments\?environment=*) ;;
    */statuses*) echo success ;;
    *) return 1 ;;
  esac
}
export -f gh
[[ "$(plan)" == $'services=true\nwebsite=true' ]]
echo "发布路径、首发门禁和连续推送检查通过"

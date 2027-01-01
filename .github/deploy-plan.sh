#!/usr/bin/env bash
set -euo pipefail

# 生产工作流串行运行。积压的 push 只需处理最新一次，旧任务重跑不能回退已发布版本。
current=$(gh api "repos/$GITHUB_REPOSITORY/commits/master" --jq .sha)
if [[ "$current" != "$GITHUB_SHA" ]]; then
  if [[ ${1:-} == --check-current || "$GITHUB_EVENT_NAME" == workflow_dispatch ]]; then
    echo "::error::请从最新 master 重新发起发布。" >&2
    exit 1
  fi
  echo "::notice::已有更新的 master 提交。" >&2
  exit 0
fi
if [[ ${1:-} == --check-current ]]; then exit 0; fi

if [[ "$GITHUB_EVENT_NAME" == workflow_dispatch ]]; then
  case "$TARGET" in
    market|admin) ;;
    website) [[ "$MARKET_READY" == true ]] || { echo "::error::请先验收市集并设置 MARKET_READY=true。" >&2; exit 1; } ;;
    *) exit 1 ;;
  esac
  echo "$TARGET=true"
  exit 0
fi
if [[ "$MARKET_READY" != true ]]; then
  echo "::notice::等待市集首发验收，已暂停自动发布。" >&2
  exit 0
fi

# 上一次 push 可能只发了部分 Worker。各端只认自己最后一次成功部署。
for target in market admin website; do
  environment=${target/website/web}-production-publisher
  endpoint="repos/$GITHUB_REPOSITORY/deployments"
  records=$(gh api "$endpoint?environment=$environment&ref=master&per_page=20" --jq '.[] | [.id, .sha] | @tsv')
  base=
  while read -r id sha; do
    if [[ -z "$id" ]]; then break; fi
    state=$(gh api "$endpoint/$id/statuses?per_page=1" --jq '.[0].state')
    if [[ "$state" == success ]]; then base=$sha; break; fi
  done <<< "$records"
  if [[ -n "$base" ]] && git merge-base --is-ancestor "$base" HEAD 2>/dev/null; then
    changes=$(git diff --no-renames --name-only -z "$base" HEAD | bash .github/deploy-targets.sh)
    grep "^$target=" <<< "$changes"
  else
    echo "$target=true"
  fi
done

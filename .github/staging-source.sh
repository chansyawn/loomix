#!/usr/bin/env bash
set -euo pipefail

# 只解析一次，后续所有构建共享同一提交。拒绝 fork、已关闭 PR 和任意提交表达式。
if [[ "$SOURCE" =~ ^#?([1-9][0-9]*)$ ]]; then
  info=$(gh api "repos/$GITHUB_REPOSITORY/pulls/${BASH_REMATCH[1]}" --jq '[.state, .head.repo.full_name, .head.sha] | @tsv')
  read -r state repo sha <<< "$info"
  if [[ "$state" != open || "$repo" != "$GITHUB_REPOSITORY" ]]; then
    echo "::error::请使用同仓库的开放 PR。" >&2
    exit 1
  fi
else
  git check-ref-format "refs/heads/$SOURCE"
  branch=$(node -p 'encodeURIComponent(process.env.SOURCE)')
  info=$(gh api "repos/$GITHUB_REPOSITORY/branches/$branch" --jq '[.name, .commit.sha] | @tsv')
  read -r name sha <<< "$info"
  [[ "$name" == "$SOURCE" ]] || exit 1
fi
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || exit 1
echo "sha=$sha"

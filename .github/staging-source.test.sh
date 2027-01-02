#!/usr/bin/env bash
set -euo pipefail
export GITHUB_REPOSITORY=team/repo
export head_sha=1234567890123456789012345678901234567890

# 模拟 GitHub CLI 经过 --jq 筛选后的输出，不访问外部仓库。
gh() {
  case "$2" in
    */branches/feature%2Fmarket) printf 'feature/market\t%s\n' "$head_sha" ;;
    */branches/renamed) printf 'other\t%s\n' "$head_sha" ;;
    */pulls/1) printf 'open\tteam/repo\t%s\n' "$head_sha" ;;
    */pulls/2) printf 'open\tfork/repo\t%s\n' "$head_sha" ;;
    */pulls/3) printf 'closed\tteam/repo\t%s\n' "$head_sha" ;;
    */pulls/4) printf 'open\tteam/repo\tbad\n' ;;
    *) return 1 ;;
  esac
}
export -f gh
resolve_source() { SOURCE="$1" bash .github/staging-source.sh 2>/dev/null; }
for source in feature/market 1 '#1'; do
  [[ "$(resolve_source "$source")" == "sha=$head_sha" ]] || exit 1
done
for source in 2 3 4 5 HEAD~1 ../master renamed; do
  if resolve_source "$source"; then exit 1; fi
done
echo "预发布来源校验通过"

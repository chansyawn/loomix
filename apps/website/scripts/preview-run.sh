set -euo pipefail

repo="repos/$GITHUB_REPOSITORY"
run=$(gh api "$repo/actions/runs/$BUILD_RUN")
workflow=$(gh api "$repo/actions/workflows/preview-website.yml" --jq .id)
jq -e --argjson workflow "$workflow" --argjson attempt "$BUILD_ATTEMPT" \
  --arg repository "$GITHUB_REPOSITORY" \
  '.workflow_id == $workflow and .run_attempt == $attempt and .event == "pull_request"
   and .head_repository.full_name == $repository and .conclusion == "success"' <<<"$run" >/dev/null
head=$(jq -r .head_sha <<<"$run")
branch=$(jq -r .head_branch <<<"$run")
owner=${GITHUB_REPOSITORY%/*}
pr=$(gh api -X GET "$repo/pulls" -f state=open -f base=master -f "head=$owner:$branch" |
  jq -er --arg head "$head" --arg repository "$GITHUB_REPOSITORY" \
    '[.[] | select(.head.sha == $head and .head.repo.full_name == $repository)] | select(length == 1) | .[0].number')
if [[ ${1:-} != recheck && "$R2_WEB_PREVIEW" != true && "$R2_WEB_PREVIEW" != "$pr" ]]; then exit 0; fi
build_sha=$(gh api "$repo/pulls/$pr" --jq .merge_commit_sha)
gh api "$repo/git/commits/$build_sha" | jq -e --arg head "$head" '.parents[1].sha == $head' >/dev/null
latest=$(gh api -X GET "$repo/actions/workflows/preview-website.yml/runs" \
  -f event=pull_request -f branch="$branch" -f head_sha="$head" -F per_page=1 --jq '.workflow_runs[0].id')
[[ "$latest" == "$BUILD_RUN" ]]
if [[ ${1:-} == recheck ]]; then
  [[ "$pr" == "$PR_NUMBER" && "$head" == "$PR_HEAD_SHA" && "$build_sha" == "$BUILD_SHA" ]]
  exit
fi
printf 'PR_NUMBER=%s\nPR_HEAD_SHA=%s\nBUILD_SHA=%s\n' "$pr" "$head" "$build_sha" >> "$GITHUB_ENV"

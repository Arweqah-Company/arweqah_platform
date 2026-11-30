#!/usr/bin/env bash
# Prints "true" when the code of this CI run already passed the whole CI as a push to `dev`, otherwise "false" (decision 587).
#
#   pull request into main   -> true when the pull request head commit passed CI as a push to dev
#   push to main             -> true when a parent of the new commit (the dev side of a merge commit) has the very same tree
#                               and passed CI as a push to dev
#   anything else            -> false
#
# Any error (API down, unknown event, squash or rebase merge) prints "false": the full CI runs. It never fails.
# Needs: gh, GH_TOKEN (actions: read), GITHUB_REPOSITORY, EVENT_NAME, SHA, and for a pull request BASE_REF + PR_HEAD_SHA.
set -uo pipefail

repo="${GITHUB_REPOSITORY:-}"

passed_on_dev() {
  local n
  n=$(gh api "repos/$repo/actions/workflows/ci.yml/runs?head_sha=$1&event=push&branch=dev&status=success" --jq .total_count 2>/dev/null) || return 1
  [ "${n:-0}" -gt 0 ]
}

tree_of() {
  gh api "repos/$repo/commits/$1" --jq .commit.tree.sha 2>/dev/null
}

push_to_main_is_tested() {
  local own parent
  own=$(tree_of "$SHA") || return 1
  [ -n "$own" ] || return 1
  for parent in $(gh api "repos/$repo/commits/$SHA" --jq '.parents[].sha' 2>/dev/null); do
    if [ "$(tree_of "$parent")" = "$own" ] && passed_on_dev "$parent"; then
      return 0
    fi
  done
  return 1
}

decide() {
  [ -n "$repo" ] || return 1
  case "${EVENT_NAME:-}:${BASE_REF:-}" in
    pull_request:main) passed_on_dev "${PR_HEAD_SHA:-}" ;;
    push:*) [ "${GITHUB_REF_NAME:-}" = "main" ] && push_to_main_is_tested ;;
    *) return 1 ;;
  esac
}

if decide; then echo true; else echo false; fi

#!/usr/bin/env bash
# Creates or updates the GitHub ruleset of `main` from .github/rulesets/main.json.
# Needs `gh auth login` with admin rights on the repository; run it once after
# merging the ci-required-checks task, and again whenever the file changes.
set -euo pipefail

cd "$(dirname "$0")/.."
file=".github/rulesets/main.json"

# The first "name" key of the file is the ruleset's name.
name=$(sed -n 's/.*"name": *"\([^"]*\)".*/\1/p' "$file" | head -n 1)

id=$(gh api "repos/{owner}/{repo}/rulesets" --jq ".[] | select(.name == \"$name\") | .id")

if [ -z "$id" ]; then
  gh api --method POST "repos/{owner}/{repo}/rulesets" --input "$file" >/dev/null
  echo "created ruleset $name"
else
  gh api --method PUT "repos/{owner}/{repo}/rulesets/$id" --input "$file" >/dev/null
  echo "updated ruleset $name (id $id)"
fi

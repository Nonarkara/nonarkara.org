#!/bin/sh
# The design gate for this repository: the scan of what SHIPS, against the backlog.
# It stages the tree exactly as ship.sh does (.deployignore), so tests, tools and
# unshipped originals are not findings about the site. Fails on anything new at
# P0/P1. The backlog in non-slop-baseline.json is a work queue, not a clearance.
set -e
cd "$(dirname "$0")"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
rsync -a --exclude-from=.deployignore ./ "$T/site/"
# The staged copy is outside any repository on purpose (so the whole of it is
# read); the scanner's git probe says so on stderr. Drop that line, keep the rest.
set +e
node .non-slop/bin/non-slop.mjs scan "$T/site" --style="$PWD/STYLE.md" \
  --baseline="$PWD/non-slop-baseline.json" --fail-on=P1 "$@" 2>"$T/err"
status=$?
grep -v 'not a git repository' "$T/err" >&2
exit $status

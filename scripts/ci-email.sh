#!/usr/bin/env bash
# Called only by the serialized GitHub job. Persist an intent before SMTP so
# a crash between SMTP acceptance and recording success never causes a resend.
set -euo pipefail
date_key="${1:?report date required}"
site="$(mktemp -d)"
trap 'git worktree remove --force "$site" >/dev/null 2>&1 || true; rmdir "$site" 2>/dev/null || true' EXIT
git fetch --no-tags origin refs/heads/gh-pages
git worktree add --detach "$site" FETCH_HEAD
state_path="$date_key/email-status.txt"

persist_state() {
  node scripts/ci-report-state.mjs transition "$site" "$date_key" "$1" "$2"
  git -C "$site" add -- "$state_path"
  git -C "$site" -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit -qm "daily: email $date_key $2"
  git -C "$site" push origin HEAD:refs/heads/gh-pages
}

persist_state ready sending
if REPORT_ROOT="$site" npm run notify -- "$date_key" --ci-email; then
  persist_state sending sent
else
  status=$?
  if [[ "$status" == 3 ]]; then
    persist_state sending ready
    echo "::error::SMTP did not accept the report. Retry this date from the already published files."
  else
    echo "::error::SMTP result uncertain. Verify the original send before resetting the marker; no automatic resend."
  fi
  exit "$status"
fi

#!/usr/bin/env bash
# Integrity check of an opened backup directory (from open.sh) without restoring it:
# checksums, the archive's table of contents, and that it was test-restored when made.
#
#   scripts/backup/verify.sh BACKUP_DIR
set -euo pipefail
dir=${1:?usage: verify.sh BACKUP_DIR}
(cd "$dir" && sha256sum -c SHA256SUMS > /dev/null)
toc=$(pg_restore --list "$dir/db.dump")
for t in profiles projects project_members project_invitations diagrams terms_acceptances; do
  grep -q "TABLE DATA public $t " <<< "$toc" || { echo "verify.sh: public.$t is missing from the archive" >&2; exit 1; }
done
grep -q 'TABLE DATA auth users ' <<< "$toc" || { echo "verify.sh: auth.users data is missing" >&2; exit 1; }
if grep -qE 'TABLE DATA auth (sessions|refresh_tokens) ' <<< "$toc"; then echo "verify.sh: the archive contains session data; it should not" >&2; exit 1; fi
grep -q '^verified=restored' "$dir/manifest.txt" || { echo "verify.sh: this backup was not test-restored when it was made" >&2; exit 1; }
[ -s "$dir/counts.txt" ] || { echo "verify.sh: counts.txt is empty" >&2; exit 1; }
echo "verify.sh: OK ($(grep '^created_utc=' "$dir/manifest.txt" | cut -d= -f2); $(grep '^diagrams=' "$dir/counts.txt"))"

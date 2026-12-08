#!/usr/bin/env bash
# Restores a backup into an EMPTY database. It never overwrites data: if the target already
# has draw-as-code tables or users, it stops.
#
#   TARGET_URL=postgres://... scripts/backup/restore.sh BACKUP_DIR --target supabase|bare [--no-compare]
#
# BACKUP_DIR: a directory made by dump.sh, or by open.sh from an encrypted backup.
# --target supabase: a NEW, empty Supabase project (auth tables already exist there; only
#                    their rows are restored). Do not apply the repo migration first.
# --target bare:     a plain, empty PostgreSQL (restore tests); Supabase roles, the auth
#                    schema and the users/identities tables are created first.
# Afterwards, row counts and a content checksum are compared with counts.txt (if present).
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
dir=${1:?usage: restore.sh BACKUP_DIR --target supabase|bare [--no-compare]}
shift
target=''; compare=1
while [ $# -gt 0 ]; do
  case "$1" in
    --target) target=${2:-}; shift 2 ;;
    --no-compare) compare=0; shift ;;
    *) echo "restore.sh: unknown option $1" >&2; exit 2 ;;
  esac
done
case "$target" in supabase|bare) ;; *) echo "restore.sh: --target supabase|bare is required" >&2; exit 2 ;; esac
: "${TARGET_URL:?set TARGET_URL (the database to restore into)}"
[ -f "$dir/db.dump" ] || { echo "restore.sh: $dir/db.dump not found" >&2; exit 1; }
if [ -f "$dir/SHA256SUMS" ]; then (cd "$dir" && sha256sum -c SHA256SUMS > /dev/null); fi

q() { psql "$TARGET_URL" -X -A -t -v ON_ERROR_STOP=1 -c "$1"; }
if [ "$(q "select to_regclass('public.projects') is not null or to_regclass('public.diagrams') is not null")" = t ]; then
  echo "restore.sh: the target already has draw-as-code tables; restore only into an empty project/database" >&2; exit 1
fi
if [ "$(q "select to_regclass('auth.users') is not null")" = t ] && [ "$(q 'select count(*) from auth.users')" != 0 ]; then
  echo "restore.sh: the target already has users; restore only into an empty project/database" >&2; exit 1
fi

if [ "$target" = bare ]; then psql "$TARGET_URL" -X -q -v ON_ERROR_STOP=1 -f "$here/bare-prereqs.sql"; fi

# Choose what to restore from the archive: everything in public (with its grants and row
# level security), the rows of auth.users/auth.identities, and the trigger that creates a
# profile for new users. For a bare target, also the two auth tables themselves.
list=$(mktemp); trap 'rm -f "$list"' EXIT
pg_restore --list "$dir/db.dump" | awk -v target="$target" '
  /^;/ || NF == 0 { next }
  {
    s = $0; sub(/^[0-9]+; [0-9]+ [0-9]+ /, "", s)
    if (s ~ /^(SCHEMA|COMMENT) - (SCHEMA )?public /) next
    if (s ~ /^ACL - (SCHEMA )?public /) next
    if (s ~ /^[A-Z ]+ public /) { print; next }
    if (s ~ /^TABLE DATA auth (users|identities) /) { print; next }
    if (s ~ /^TRIGGER auth users on_auth_user_created /) { print; next }
    if (target == "bare" && s ~ /^(TABLE|CONSTRAINT|FK CONSTRAINT) auth (users|identities) /) { print; next }
  }' > "$list"
grep -q 'TABLE DATA public diagrams ' "$list" || { echo "restore.sh: the archive has no public.diagrams data" >&2; exit 1; }

# Data is loaded before triggers and foreign keys are created (pg_restore post-data), so
# restored rows keep their versions, timestamps and ids exactly.
pg_restore --no-owner --single-transaction --exit-on-error --use-list="$list" --dbname="$TARGET_URL" "$dir/db.dump"
echo "restore.sh: restored $(grep -c . "$list") archive entries into the $target target"

if [ "$compare" = 1 ]; then
  [ -f "$dir/counts.txt" ] || { echo "restore.sh: no counts.txt in the backup, cannot validate" >&2; exit 1; }
  got=$(mktemp)
  psql "$TARGET_URL" -X -A -t -v ON_ERROR_STOP=1 -f "$here/counts.sql" > "$got"
  if diff -u "$dir/counts.txt" "$got"; then echo "restore.sh: validation OK (row counts and diagram checksum match the backup)"; rm -f "$got"
  else echo "restore.sh: VALIDATION FAILED: the restored data differs from the backup" >&2; rm -f "$got"; exit 1; fi
fi

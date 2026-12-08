#!/usr/bin/env bash
# Dumps the draw-as-code database (public schema + auth users/identities) into OUT_DIR,
# then proves the dump restores by restoring it into a throwaway database (CHECK_URL) and
# recording row counts and a content checksum (counts.txt) from that restored copy.
#
#   DATABASE_URL=postgres://...  CHECK_URL=postgres://...  scripts/backup/dump.sh OUT_DIR
#
# DATABASE_URL: the Supabase *session pooler* connection string (IPv4; see docs/BACKUPS.md).
# CHECK_URL:    an empty, disposable PostgreSQL of the same major version (CI service container).
#               Without it the dump is NOT verified and the script says so.
# Needs pg_dump/pg_restore/psql with a major version >= the server's.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
: "${DATABASE_URL:?set DATABASE_URL}"
out=${1:?usage: dump.sh OUT_DIR}
mkdir -p "$out"
[ -z "$(ls -A "$out")" ] || { echo "dump.sh: $out is not empty" >&2; exit 1; }

# One consistent snapshot. Auth: only the users and identities tables keep their data
# (sessions, refresh tokens, audit logs and one-time codes are never backed up).
excl=()
while IFS= read -r t; do [ -n "$t" ] && excl+=("--exclude-table-data=$t"); done < <(
  psql "$DATABASE_URL" -X -A -t -v ON_ERROR_STOP=1 -c \
    "select format('%I.%I', schemaname, tablename) from pg_tables where schemaname = 'auth' and tablename not in ('users', 'identities') order by 1")
pg_dump "$DATABASE_URL" --format=custom --no-owner --schema=public --schema=auth ${excl[@]+"${excl[@]}"} --file="$out/db.dump"

{
  echo "created_utc=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "pg_dump=$(pg_dump --version)"
  echo "server_version=$(psql "$DATABASE_URL" -X -A -t -c 'show server_version')"
  if [ -d "$here/../../supabase/migrations" ]; then
    for m in "$here"/../../supabase/migrations/*.sql; do echo "migration=$(basename "$m")"; done
  fi
} > "$out/manifest.txt"

if [ -n "${CHECK_URL:-}" ]; then
  TARGET_URL="$CHECK_URL" "$here/restore.sh" "$out" --target bare --no-compare
  psql "$CHECK_URL" -X -A -t -v ON_ERROR_STOP=1 -f "$here/counts.sql" > "$out/counts.txt"
  echo "verified=restored into a scratch database; counts.txt taken from the restored copy" >> "$out/manifest.txt"
else
  echo "dump.sh: WARNING: CHECK_URL not set, this dump was not test-restored" >&2
  echo "verified=no" >> "$out/manifest.txt"
fi

(cd "$out" && sha256sum * > SHA256SUMS)
echo "dump.sh: wrote $(du -h "$out/db.dump" | cut -f1) dump to $out"

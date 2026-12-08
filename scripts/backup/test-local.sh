#!/usr/bin/env bash
# End-to-end test of the backup scripts with Docker, nothing outside this machine:
# seeds a database built from the repo migration, dumps it (with a test-restore), encrypts,
# decrypts, verifies, restores into a fresh database and compares, then checks the refusals
# (non-empty target, tampered file, wrong passphrase). Needs docker, bash and gpg.
#
#   npm run test:backup      (or: bash scripts/backup/test-local.sh)
set -euo pipefail
export MSYS_NO_PATHCONV=1
root=$(cd "$(dirname "$0")/../.." && pwd)
image=${DB_TEST_IMAGE:-postgres:16-alpine}
id=dacbk$$
net=$id-net
pw=$(od -An -N12 -tx1 /dev/urandom | tr -d ' \n')
work=$(mktemp -d)
cleanup() { docker rm -f "$id-src" "$id-chk" "$id-dst" > /dev/null 2>&1 || true; docker network rm "$net" > /dev/null 2>&1 || true; rm -rf "$work"; }
trap cleanup EXIT
hostpath() { if command -v cygpath > /dev/null; then cygpath -w "$1"; else echo "$1"; fi; }

docker network create "$net" > /dev/null
for db in src chk dst; do docker run -d --rm --name "$id-$db" --network "$net" -e POSTGRES_PASSWORD="$pw" "$image" > /dev/null; done
for db in src chk dst; do
  for _ in $(seq 60); do docker exec "$id-$db" pg_isready -U postgres -h 127.0.0.1 > /dev/null 2>&1 && break; sleep 1; done
done
url() { echo "postgres://postgres:$pw@$id-$1:5432/postgres"; }
# Runs a command in a throwaway container on the same network, with the repo and work dir mounted.
run() { docker run --rm -i --network "$net" -v "$(hostpath "$root"):/repo" -v "$(hostpath "$work"):/work" -w /repo "$image" "$@"; }

echo "== seed the source database (repo migration + sample data)"
{ cat "$root/supabase/tests/auth-stub.sql" "$root"/supabase/migrations/*.sql; cat <<'SQL'
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('11111111-1111-4111-8111-111111111111', 'ana@example.test', now(), '{"full_name":"Ana Example"}'),
  ('22222222-2222-4222-8222-222222222222', 'ben@example.test', now(), '{"name":"Ben"}');
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', false);
insert into public.terms_acceptances (user_id, terms_version) values ('11111111-1111-4111-8111-111111111111', 'test');
insert into public.projects (owner_id, name, visibility) values ('11111111-1111-4111-8111-111111111111', 'Private work', 'private');
select public.create_diagram('44444444-4444-4444-8444-444444444444', (select id from public.projects where is_default and owner_id = auth.uid()),
  'Ünïcode ✓ diagram', '{"version":1,"name":"Ünïcode ✓ diagram","direction":"LR","nodes":[{"id":"a","kind":"box","label":"日本語 ✓","x":1,"y":2,"w":3,"h":4}],"groups":[],"edges":[],"flows":[]}');
select public.create_diagram('55555555-5555-4555-8555-555555555555', (select id from public.projects where name = 'Private work'), 'Secret', '{"version":1,"name":"Secret","direction":"TB","nodes":[],"groups":[],"edges":[],"flows":[]}');
select public.save_diagram('55555555-5555-4555-8555-555555555555', 1, '66666666-6666-4666-8666-666666666666', 'Secret v2', '{"version":1,"name":"Secret v2","direction":"TB","nodes":[],"groups":[],"edges":[],"flows":[]}');
reset role;
insert into public.project_members (project_id, user_id, role) select id, '22222222-2222-4222-8222-222222222222', 'editor' from public.projects where name = 'Private work';
SQL
} | docker exec -i "$id-src" psql -U postgres -X -q -v ON_ERROR_STOP=1 > /dev/null

echo "== dump (with test-restore into a scratch database)"
run env DATABASE_URL="$(url src)" CHECK_URL="$(url chk)" bash scripts/backup/dump.sh /work/dump
cat "$work/dump/counts.txt"
grep -q '^diagrams=2$' "$work/dump/counts.txt"
grep -q '^auth.users=2$' "$work/dump/counts.txt"

echo "== encrypt, then decrypt and verify"
export BACKUP_PASSPHRASE="local-test-passphrase-$pw"
sealed=$(bash "$root/scripts/backup/seal.sh" "$work/dump" "$work/sealed")
if tar -tzf "$sealed" > /dev/null 2>&1 || grep -aq 'PGDMP' "$sealed"; then echo "FAIL: the sealed file is readable without the passphrase"; exit 1; fi
bash "$root/scripts/backup/open.sh" "$sealed" "$work/opened"
run bash scripts/backup/verify.sh /work/opened

echo "== restore into a fresh database and compare"
run env TARGET_URL="$(url dst)" bash scripts/backup/restore.sh /work/opened --target bare
# The restored database still enforces the rules (triggers, limits, RLS) after the restore.
docker exec -i "$id-dst" psql -U postgres -X -A -t -v ON_ERROR_STOP=1 <<'SQL' | tee "$work/after.txt"
select 'version=' || version from public.diagrams where id = '55555555-5555-4555-8555-555555555555';
insert into auth.users (email) values ('new@example.test');
select 'new_user_default=' || count(*) from public.projects p join auth.users u on u.id = p.owner_id where u.email = 'new@example.test' and p.is_default;
set role anon;
select set_config('request.jwt.claims', '', false);
select 'anon_sees=' || count(*) from public.diagrams;
SQL
grep -q '^version=2$' "$work/after.txt"
grep -q '^anon_sees=1$' "$work/after.txt"
grep -q '^new_user_default=1$' "$work/after.txt"

echo "== refusals"
if run env TARGET_URL="$(url dst)" bash scripts/backup/restore.sh /work/opened --target bare 2> "$work/err"; then echo "FAIL: restored over existing data"; exit 1; fi
grep -q 'already has draw-as-code tables' "$work/err" && echo "ok: refuses a non-empty target"
if BACKUP_PASSPHRASE="wrong-passphrase-wrong-passphrase" bash "$root/scripts/backup/open.sh" "$sealed" "$work/wrong" 2> /dev/null; then echo "FAIL: opened with a wrong passphrase"; exit 1; fi
echo "ok: wrong passphrase is rejected"
cp "$sealed" "$work/tampered.gpg"; cp "$sealed.sha256" "$work/tampered.gpg.sha256"
sed -i "s/$(basename "$sealed")/tampered.gpg/" "$work/tampered.gpg.sha256"
printf 'x' | dd of="$work/tampered.gpg" bs=1 seek=200 conv=notrunc 2> /dev/null
if bash "$root/scripts/backup/open.sh" "$work/tampered.gpg" "$work/tampered" 2> /dev/null; then echo "FAIL: opened a tampered file"; exit 1; fi
echo "ok: tampered file is rejected"
echo "ALL BACKUP CHECKS PASSED"

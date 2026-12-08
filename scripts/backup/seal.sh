#!/usr/bin/env bash
# Encrypts a backup directory (from dump.sh) into DEST/dac-db-<UTC time>.tar.gz.gpg with
# AES-256 (gpg symmetric, passphrase from BACKUP_PASSPHRASE), plus a .sha256 file.
#
#   BACKUP_PASSPHRASE=... scripts/backup/seal.sh BACKUP_DIR DEST_DIR
#
# The passphrase is passed to gpg through a pipe, never on the command line.
set -euo pipefail
dir=${1:?usage: seal.sh BACKUP_DIR DEST_DIR}
dest=${2:?usage: seal.sh BACKUP_DIR DEST_DIR}
: "${BACKUP_PASSPHRASE:?set BACKUP_PASSPHRASE}"
[ ${#BACKUP_PASSPHRASE} -ge 20 ] || { echo "seal.sh: use a passphrase of at least 20 characters" >&2; exit 1; }
[ -f "$dir/db.dump" ] && [ -f "$dir/SHA256SUMS" ] || { echo "seal.sh: $dir is not a dump.sh directory" >&2; exit 1; }
mkdir -p "$dest"
name="dac-db-$(date -u +%Y%m%dT%H%M%SZ).tar.gz.gpg"
tar -C "$dir" -czf - . | gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 \
  --symmetric --cipher-algo AES256 --s2k-digest-algo SHA512 --s2k-count 65011712 \
  --output "$dest/$name" 3< <(printf '%s' "$BACKUP_PASSPHRASE")
(cd "$dest" && sha256sum "$name" > "$name.sha256")
echo "$dest/$name"

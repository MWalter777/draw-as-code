#!/usr/bin/env bash
# Checks and decrypts an encrypted backup into an empty directory, then checks every file
# against the checksums recorded when it was made.
#
#   BACKUP_PASSPHRASE=... scripts/backup/open.sh dac-db-....tar.gz.gpg DEST_DIR
set -euo pipefail
file=${1:?usage: open.sh BACKUP.tar.gz.gpg DEST_DIR}
dest=${2:?usage: open.sh BACKUP.tar.gz.gpg DEST_DIR}
: "${BACKUP_PASSPHRASE:?set BACKUP_PASSPHRASE}"
[ -f "$file.sha256" ] || { echo "open.sh: $file.sha256 is missing" >&2; exit 1; }
(cd "$(dirname "$file")" && sha256sum -c "$(basename "$file").sha256" > /dev/null)
mkdir -p "$dest"
[ -z "$(ls -A "$dest")" ] || { echo "open.sh: $dest is not empty" >&2; exit 1; }
gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt "$file" 3< <(printf '%s' "$BACKUP_PASSPHRASE") | tar -xzf - -C "$dest"
(cd "$dest" && sha256sum -c SHA256SUMS > /dev/null)
echo "open.sh: $file is intact; files in $dest match their checksums"

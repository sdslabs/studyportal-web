#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
if [[ ! -f .env.local ]]; then
  python3 - <<'PY'
from pathlib import Path
import secrets
p = Path('.env.local')
p.write_text('UMAMI_DB_PASSWORD=' + secrets.token_hex(24) + '\nUMAMI_APP_SECRET=' + secrets.token_hex(32) + '\n')
p.chmod(0o600)
PY
fi
docker compose --env-file .env.local -f compose.yml up -d --wait
echo "Umami is ready at http://localhost:3002 (or your configured UMAMI_PORT)."

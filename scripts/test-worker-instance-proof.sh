#!/usr/bin/env bash
set -euo pipefail

: "${POSTGRES_CONTAINER_ID:?POSTGRES_CONTAINER_ID must identify the PostgreSQL service container}"

PSQL=(docker exec -i "$POSTGRES_CONTAINER_ID" psql -X -v ON_ERROR_STOP=1 -U postgres -d ai_company_os)

"${PSQL[@]}" < db/proof/worker-instance/001-worker-instance-model.sql
"${PSQL[@]}" < db/proof/worker-instance/002-seed.sql
"${PSQL[@]}" < db/proof/worker-instance/003-assertions.sql

echo "PostgreSQL WorkerInstance alternative-model proof passed."

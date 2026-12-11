#!/usr/bin/env bash
# Actualiza la app a la última versión del repositorio sin perder datos.
set -euo pipefail
cd "$(dirname "$0")/.."
./scripts/backup.sh
git pull
docker compose up -d --build
docker image prune -f
echo "Actualizado ✓"

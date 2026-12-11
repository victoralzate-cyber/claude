#!/usr/bin/env bash
# Respaldo diario: copia consistente de la base de datos + documentos (ya cifrados).
# Uso: ./scripts/backup.sh      (programado con cron, ver DEPLOY.md)
set -euo pipefail
cd "$(dirname "$0")/.."
STAMP=$(date +%Y-%m-%d_%H%M)
DEST=backups/$STAMP
mkdir -p "$DEST"
docker compose exec -T app node -e "
const D=require('better-sqlite3');const db=new D('/data/crm.db',{readonly:true});
db.backup('/data/backup-tmp.db').then(()=>{db.close();console.log('db ok')});"
mv data/backup-tmp.db "$DEST/crm.db"
tar -czf "$DEST/files.tar.gz" -C data files
tar -czf "backups/tvl-$STAMP.tar.gz" -C backups "$STAMP" && rm -rf "$DEST"
# conservar 30 días
find backups -name 'tvl-*.tar.gz' -mtime +30 -delete
echo "Respaldo listo: backups/tvl-$STAMP.tar.gz"

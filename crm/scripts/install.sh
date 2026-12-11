#!/usr/bin/env bash
# Instalador del CRM Tony Valdes Loans para una VPS Ubuntu/Debian nueva.
# Uso (como root):
#   bash <(curl -fsSL https://raw.githubusercontent.com/victoralzate-cyber/claude/claude/tender-archimedes-vs8m4f/crm/scripts/install.sh)
set -euo pipefail

REPO="https://github.com/victoralzate-cyber/claude.git"
BRANCH="claude/tender-archimedes-vs8m4f"
DIR="/opt/tvl"
APP="$DIR/crm"

say() { printf '\n\033[1;33m==> %s\033[0m\n' "$*"; }
[ "$(id -u)" -eq 0 ] || { echo "Ejecuta este script como root (o con sudo)."; exit 1; }

say "1/7 Actualizando el sistema e instalando herramientas"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y git curl openssl ufw fail2ban unattended-upgrades ca-certificates

say "2/7 Instalando Docker"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker

say "3/7 Firewall (solo SSH, HTTP y HTTPS)"
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable
systemctl enable --now fail2ban

say "4/7 Descargando el CRM"
if [ -d "$DIR/.git" ]; then
  git -C "$DIR" fetch origin "$BRANCH"
  git -C "$DIR" checkout "$BRANCH"
  git -C "$DIR" pull --ff-only origin "$BRANCH"
else
  git clone -b "$BRANCH" "$REPO" "$DIR"
fi
cd "$APP"
mkdir -p data backups
chown -R 1000:1000 data
chmod +x scripts/*.sh

say "5/7 Configuración"
if [ -f .env ]; then
  echo "Ya existe $APP/.env — se conserva (no se toca la clave de cifrado)."
else
  read -rp "Dominio del CRM (ej. crm.tonyvaldesloans.com): " DOMAIN </dev/tty
  DOMAIN="${DOMAIN#https://}"; DOMAIN="${DOMAIN#http://}"; DOMAIN="${DOMAIN%/}"
  [ -n "$DOMAIN" ] || { echo "El dominio es obligatorio."; exit 1; }
  KEY="$(openssl rand -hex 32)"
  cp .env.example .env
  sed -i "s|^DOMAIN=.*|DOMAIN=$DOMAIN|; s|^PUBLIC_URL=.*|PUBLIC_URL=https://$DOMAIN|; s|^ENCRYPTION_KEY=.*|ENCRYPTION_KEY=$KEY|" .env
  chmod 600 .env
  cp .env /root/tvl-env-RESPALDO.txt && chmod 600 /root/tvl-env-RESPALDO.txt
  echo
  echo "  Clave de cifrado generada y guardada en $APP/.env"
  echo "  Copia de seguridad: /root/tvl-env-RESPALDO.txt"
  echo "  >>> Guarda esa clave fuera del servidor (gestor de contraseñas). Sin ella"
  echo "  >>> no se pueden abrir los documentos ni restaurar respaldos."
fi
DOMAIN="$(grep '^DOMAIN=' .env | cut -d= -f2)"

IP="$(curl -fsS4 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')"
DNS="$(getent ahostsv4 "$DOMAIN" | awk 'NR==1{print $1}' || true)"
if [ "$DNS" != "$IP" ]; then
  echo
  echo "  AVISO: $DOMAIN apunta a '${DNS:-nada}' y esta VPS es $IP."
  echo "  Crea/corrige el registro A en tu proveedor de dominio. El CRM arrancará igual"
  echo "  y Caddy obtendrá el certificado HTTPS solo cuando el DNS apunte bien."
fi

say "6/7 Construyendo e iniciando (tarda 3-6 minutos la primera vez)"
docker compose up -d --build
for i in $(seq 1 30); do
  docker compose exec -T app node -e "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null && break
  sleep 2
done

say "7/7 Respaldo automático diario (2:15 am)"
CRON="15 2 * * * $APP/scripts/backup.sh >> $APP/backups/backup.log 2>&1"
( crontab -l 2>/dev/null | grep -v 'scripts/backup.sh' ; echo "$CRON" ) | crontab -

say "Crea tu usuario administrador"
docker compose exec app node src/cli/create-admin.js </dev/tty

say "¡Listo! Abre https://$DOMAIN"
echo "  Primer paso dentro del CRM: Configuración → Seguridad → activa 2FA."
echo "  Actualizar en el futuro:  $APP/scripts/update.sh"
echo "  Ver logs:                 cd $APP && docker compose logs -f app"

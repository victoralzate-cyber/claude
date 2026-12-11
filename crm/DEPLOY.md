# Cómo subir el CRM a tu VPS

Tiempo estimado: 30–45 minutos. Al final tendrás el CRM en `https://crm.tudominio.com` con HTTPS automático, respaldos diarios y reinicio automático si el servidor se reinicia.

## Lo que necesitas

1. **Una VPS con Ubuntu 24.04**, mínimo 2 GB de RAM y 40 GB de disco. Opciones probadas: DigitalOcean (Droplet de $12/mes), Hetzner (CPX11, ~$5/mes), Vultr o Linode. Elige un datacenter en EE. UU.
2. **Un dominio o subdominio**, por ejemplo `crm.tonyvaldesloans.com`.
3. **Acceso SSH** a la VPS (el proveedor te da la IP y la contraseña o llave).

---

## Paso 1 · Apunta el dominio a la VPS

En el panel de tu dominio (GoDaddy, Namecheap, Cloudflare…) crea un registro:

| Tipo | Nombre | Valor |
|------|--------|-------|
| A | `crm` | IP de tu VPS |

Si usas Cloudflare, deja la nube **gris** (solo DNS) para que Caddy pueda sacar el certificado.

## ⚡ Instalación rápida (recomendada)

Después del Paso 1 (DNS), conéctate a la VPS y pega **un solo comando**. Hace todo: actualiza el sistema, instala Docker y el firewall, descarga el CRM, genera la clave de cifrado, lo arranca con HTTPS, programa los respaldos y te pide crear tu usuario administrador.

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/victoralzate-cyber/claude/claude/tender-archimedes-vs8m4f/crm/scripts/install.sh)
```

Si prefieres hacerlo a mano, sigue los pasos 2 a 6.

## Paso 2 · Prepara la VPS

Conéctate por SSH desde tu computadora:

```bash
ssh root@IP_DE_TU_VPS
```

Instala Docker, el firewall y las actualizaciones automáticas de seguridad:

```bash
apt update && apt upgrade -y && apt install -y ca-certificates curl git ufw unattended-upgrades fail2ban
```

```bash
curl -fsSL https://get.docker.com | sh
```

```bash
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

## Paso 3 · Descarga el CRM

```bash
cd /opt && git clone -b claude/tender-archimedes-vs8m4f https://github.com/victoralzate-cyber/claude.git tvl && cd tvl/crm
```

Si el repositorio es privado, GitHub te pedirá usuario y un *Personal Access Token* como contraseña.

## Paso 4 · Configura

Crea la carpeta de datos con los permisos correctos:

```bash
mkdir -p data backups && chown -R 1000:1000 data
```

Copia la plantilla de configuración:

```bash
cp .env.example .env
```

Genera tu clave de cifrado:

```bash
openssl rand -hex 32
```

Abre el archivo y llena `DOMAIN`, `PUBLIC_URL` y `ENCRYPTION_KEY` (pega la clave que generaste):

```bash
nano .env
```

> ⚠️ **Guarda la `ENCRYPTION_KEY` en un lugar seguro** (por ejemplo tu gestor de contraseñas). Todos los documentos y datos sensibles se cifran con ella. Si la pierdes, no se pueden recuperar, ni siquiera desde los respaldos.

Para salir de nano: `Ctrl+O`, `Enter`, `Ctrl+X`.

## Paso 5 · Arranca

```bash
docker compose up -d --build
```

La primera vez tarda 3–5 minutos. Revisa que esté corriendo:

```bash
docker compose ps
```

## Paso 6 · Crea tu usuario administrador

```bash
docker compose exec app node src/cli/create-admin.js
```

Te pedirá email, nombre y contraseña (mínimo 10 caracteres, letras y números).

Abre `https://crm.tudominio.com`, entra, y de inmediato:

1. **Ajustes → Seguridad → Activar 2FA** (verificación en 2 pasos con Google Authenticator).
2. **Ajustes → Empresa**: nombre, teléfono, NMLS y aviso legal.
3. **Ajustes → Mi perfil**: tu teléfono y NMLS (aparecen en el portal del cliente).
4. **Ajustes → Usuarios**: crea a tu processor y asistente, cada uno con su propio acceso.

## Paso 7 · Respaldos automáticos diarios

```bash
crontab -e
```

Agrega esta línea al final (respaldo todos los días a las 2:15 a.m.):

```
15 2 * * * /opt/tvl/crm/scripts/backup.sh >> /opt/tvl/crm/backups/backup.log 2>&1
```

Los respaldos quedan en `/opt/tvl/crm/backups` y se conservan 30 días. **Recomendado:** copia también los respaldos fuera de la VPS (activa los *snapshots* semanales de tu proveedor, o súbelos a Backblaze B2 / AWS S3).

---

## Uso diario

**Actualizar a una versión nueva** (hace respaldo primero):

```bash
cd /opt/tvl/crm && ./scripts/update.sh
```

**Ver los registros si algo falla:**

```bash
cd /opt/tvl/crm && docker compose logs -f app
```

**Reiniciar:**

```bash
cd /opt/tvl/crm && docker compose restart
```

**Restaurar un respaldo:**

```bash
cd /opt/tvl/crm && docker compose stop app && tar -xzf backups/tvl-FECHA.tar.gz -C /tmp && cp /tmp/FECHA/crm.db data/crm.db && rm -f data/crm.db-wal data/crm.db-shm && tar -xzf /tmp/FECHA/files.tar.gz -C data && chown -R 1000:1000 data && docker compose start app
```

(Reemplaza `FECHA` por el nombre del respaldo, por ejemplo `2026-12-11_0215`.)

**Si alguien olvidó su contraseña:** un administrador la restablece en Ajustes → Usuarios. Si eres tú, usa el Paso 6 de nuevo con tu mismo email: actualiza la contraseña.

---

## Activar emails y SMS (opcional)

Sin esto, la app funciona completa y los mensajes se envían por WhatsApp. Para que también salgan emails automáticos (bienvenida, pre-aprobación, Clear to Close…):

- **Google Workspace:** `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER=tu@dominio.com`, `SMTP_PASS=` una *contraseña de aplicación* (Cuenta de Google → Seguridad → Contraseñas de aplicaciones).
- **Microsoft 365:** `SMTP_HOST=smtp.office365.com`, `SMTP_PORT=587`.
- **SMS:** crea una cuenta en Twilio, registra tu número para A2P 10DLC y llena `TWILIO_SID`, `TWILIO_TOKEN`, `TWILIO_FROM`.

Después de editar `.env`:

```bash
docker compose up -d
```

---

## Conversaciones: recibir respuestas de clientes (opcional)

La bandeja **Conversaciones** junta portal, WhatsApp, SMS y email en un hilo por cliente.

- **Portal:** funciona sin configurar nada.
- **SMS y WhatsApp (Twilio):** en la consola de Twilio, en tu número y en tu remitente de WhatsApp, pon en *A message comes in* (método POST): `https://TU-DOMINIO/api/webhooks/twilio`. `PUBLIC_URL` debe ser exactamente ese dominio, porque se verifica la firma de Twilio.
- **Email:** agrega `IMAP_HOST` (y `IMAP_USER` / `IMAP_PASS` si es un buzón distinto al de SMTP). Se leen los correos nuevos cada 2 minutos y solo se guardan los de clientes registrados.

## Redes sociales: Messenger, Instagram, WhatsApp Business y Lead Ads (opcional)

1. Conecta tu Instagram profesional a tu página de Facebook y verifica el negocio en Meta Business.
2. En developers.facebook.com crea una app tipo Business con Messenger, Instagram, WhatsApp y Webhooks.
3. Webhook: `https://TU-DOMINIO/api/webhooks/meta` y un Verify Token que tú inventes. Suscribe Page (`messages`, `leadgen`), Instagram (`messages`) y WhatsApp (`messages`).
4. En el entorno agrega `META_APP_SECRET`, `META_VERIFY_TOKEN`, `META_PAGE_TOKEN`, `META_PAGE_ID` y, para WhatsApp, `WHATSAPP_CLOUD_TOKEN` y `WHATSAPP_PHONE_ID`.
5. Pide en App Review `pages_messaging`, `instagram_manage_messages`, `leads_retrieval`, `whatsapp_business_messaging` y Human Agent.

Reglas de Meta: respuestas libres solo 24 h después del último mensaje del cliente (7 días con Human Agent en Messenger/Instagram). Cada webhook se verifica con la firma `X-Hub-Signature-256`.

## Seguridad y cumplimiento (FTC Safeguards Rule / GLBA)

El sistema ya incluye:

- HTTPS obligatorio con certificado automático.
- Documentos y datos sensibles (SSN, ITIN, ID) cifrados con AES-256-GCM.
- Verificación en 2 pasos (TOTP).
- Bloqueo temporal después de 5 intentos fallidos y límite de intentos por IP.
- Roles con permisos mínimos (Administrador, Loan Officer, Processor, Asistente).
- Registro de auditoría: inicios de sesión, vistas de expedientes, descargas, vistas de datos sensibles y exportaciones.
- Sesiones que expiran y se pueden cerrar a distancia.

Lo que te toca a ti como empresa (no lo resuelve el software):

- Designar a la persona responsable del programa de seguridad.
- Hacer y documentar una evaluación de riesgos por escrito.
- Exigir 2FA a todo el equipo y desactivar usuarios el mismo día que alguien se va.
- Revisar la auditoría periódicamente.
- Confirmar con el compliance de Loan Factory qué sistemas están autorizados para guardar documentos de clientes, y si debes subir los archivos a su LOS.
- Revisar con un abogado o consultor de compliance los textos legales (disclaimer, consentimiento del formulario, TCPA para SMS).

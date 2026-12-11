# Tony Valdes Loans · CRM

Centro de operaciones para un Loan Officer: pipeline de préstamos, documentos cifrados, portal del cliente, portal de Realtors, formulario de pre-calificación, automatizaciones, reportes y calculadoras.

**Para instalarlo en una VPS, sigue [DEPLOY.md](DEPLOY.md).**

## Qué incluye

| Módulo | Qué hace |
|---|---|
| **Dashboard** | Volumen en proceso, cierres del mes y del año, comisión estimada, leads. Alertas: rate locks por vencer, cierres próximos, leads sin contactar, préstamos estancados, avalúos. Tareas del día y actividad reciente. |
| **Pipeline** | Tablero de 11 etapas (de Nuevo lead a Cerrado) con arrastrar y soltar, y vista de lista ordenable. Filtros por estado, programa y Loan Officer. Exportación a CSV. |
| **Expediente del préstamo** | Barra de etapas, cifras clave (LTV, pago, DTI o DSCR, lock, cierre), historial de actividad, edición completa (préstamo, fechas clave, propiedad, finanzas, equipo), documentos y condiciones con estados, archivos cifrados, tareas y mensajes con plantillas. |
| **13 programas** | Convencional, FHA, VA, Refinanciamiento, Bank Statement, 1099, ITIN, DSCR, Short Term Rental, Fix & Flip, Nueva construcción, Multifamily y Comercial. Cada uno trae su checklist de documentos. |
| **Automatizaciones** | Al cambiar de etapa se crean tareas y se envían emails (bienvenida, pre-aprobación, updates al Realtor, Clear to Close, cierre con pedido de review y seguimiento a 6 meses). Se pueden editar en Ajustes. |
| **Portal del cliente** | Link privado y bilingüe (ES/EN) con el avance del préstamo, los documentos pendientes y subida de archivos desde el teléfono. |
| **Portal de aliados** | El Realtor ve en tiempo real la etapa y la fecha de cierre de sus clientes, sin datos sensibles. |
| **Formulario de pre-calificación** | `/apply` en 4 pasos, bilingüe, con origen por campaña y código para incrustar en tu web. Cada envío crea el lead, el checklist y la tarea de contacto inmediato. |
| **Clientes y aliados** | Perfiles con historial de préstamos (ideal para inversionistas recurrentes), etiquetas, cumpleaños y ranking de Realtors. |
| **Reportes** | Embudo de conversión, días promedio por etapa, resultados por origen del lead, programa, Realtor y Loan Officer, y motivos de pérdida. Se puede imprimir o guardar en PDF. |
| **Calculadoras** | Pago mensual (PITI), cuánto califico (DTI), DSCR, Fix & Flip (regla del 70%, ROI) y refinanciamiento (punto de equilibrio). Copian un resumen listo para mandar al cliente. |
| **Seguridad** | 2FA, roles, cifrado AES-256, auditoría, bloqueo por intentos fallidos, sesiones revocables y HTTPS. |

## Tecnología

- **Servidor:** Node.js 22, Fastify y SQLite (modo WAL), en `server/`.
- **Web:** React 19, TypeScript, Tailwind CSS 4, TanStack Query, Recharts y dnd-kit, en `web/`.
- **Producción:** Docker Compose con Caddy (HTTPS automático).

Para una sola oficina, SQLite es rápido, confiable y fácil de respaldar: es un solo archivo.

## Desarrollo local

```bash
cd server && npm install && npm run seed && npm run dev
```

```bash
cd web && npm install && npm run dev
```

Abre http://localhost:5173. Usuario demo: `demo@tvl.local` / `DemoTVL2026!`. Todos los registros demo dicen "(Demo)"; no ejecutes `npm run seed` en producción.

## Personalizar el negocio

Las etapas, los programas, los checklists de documentos, las fuentes de leads, las automatizaciones y las plantillas iniciales están en `server/src/domain.js`. Las plantillas y las automatizaciones también se editan desde la app, en Ajustes.

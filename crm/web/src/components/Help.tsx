import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, ArrowRight, HelpCircle } from 'lucide-react';

export type HelpTopic = { id: string; title: string; where: string; to?: string; steps: string[]; tags: string };

export const HELP: HelpTopic[] = [
  { id: 'carta', title: 'Carta de pre-aprobación', where: 'Pipeline → abre el préstamo → botón dorado "Carta pre-aprobación"', to: '/pipeline',
    steps: ['Abre el préstamo del cliente (desde Pipeline, Clientes o el buscador).', 'Arriba a la derecha presiona el botón dorado "Carta pre-aprobación".', 'Ajusta nombres, precio, monto, programa y fecha de vencimiento. Elige español o inglés.', 'Presiona Imprimir / Guardar PDF. Queda anotado en el historial del préstamo.'],
    tags: 'carta preaprobacion pre-aprobacion letter pdf imprimir realtor oferta' },
  { id: 'buscar', title: 'Buscador', where: 'Barra superior · atajo Ctrl K o la tecla /', steps: ['Escribe nombre, teléfono, correo, # de préstamo, dirección o LLC.', 'También encuentra funciones del CRM: escribe "carta", "guías", "alarmas"…', 'Usa ↑ ↓ y Enter para abrir.'], tags: 'buscar search encontrar cliente' },
  { id: 'nuevo', title: 'Crear un préstamo / lead nuevo', where: 'Botón dorado "Nuevo préstamo" (menú izquierdo)', to: '/pipeline',
    steps: ['Presiona "Nuevo préstamo".', 'Llena el cliente, programa, propósito y monto.', 'Entra en la etapa Nuevo lead y se activan sus automatizaciones y seguimiento.'], tags: 'nuevo lead prestamo crear cliente agregar' },
  { id: 'dashboard', title: 'Dashboard', where: 'Menú → Dashboard', to: '/', steps: ['Resumen del día: préstamos activos, volumen, tareas vencidas, próximos cierres y actividad reciente.'], tags: 'inicio resumen metricas' },
  { id: 'pipeline', title: 'Pipeline (etapas del préstamo)', where: 'Menú → Pipeline', to: '/pipeline',
    steps: ['Arrastra cada préstamo de etapa: Nuevo lead → Contactado → Pre-calificación → Aplicación → Pre-aprobado → Bajo contrato → Processing → Underwriting → Aprobación condicional → Clear to Close → Cerrado.', 'Cada cambio de etapa dispara tareas, mensajes y avisos al Realtor.', 'Puedes crear pipelines propios (Realtors, inversionistas, etc.) desde "Crear y configurar" en el Pipeline.'], tags: 'etapas kanban tablero mover arrastrar' },
  { id: 'etapas', title: 'Editar etapas de Hipotecas y otros pipelines', where: 'Pipeline → "Crear y configurar" → 🏠 Hipotecas', to: '/pipelines/ajustes',
    steps: ['Renombra, reordena, oculta o agrega etapas propias.', 'Las etapas base no se borran; las propias sí (mueves sus préstamos a otra).', 'Cada etapa tiene sus propias automatizaciones.'], tags: 'pipeline modificar eliminar etapa ajustes automatizaciones' },
  { id: 'prestamo', title: 'Ficha del préstamo', where: 'Abre cualquier préstamo', to: '/pipeline',
    steps: ['Llamar, WhatsApp, link del portal del cliente, carta de pre-aprobación, revisión con IA y export MISMO.', 'Pestañas: actividad, documentos, condiciones, costos, fechas TRID, firma digital y comisiones.'], tags: 'detalle documentos condiciones portal firma mismo' },
  { id: 'portal', title: 'Portal del cliente', where: 'Préstamo → "Link del portal"', steps: ['Copia el link y envíalo al cliente.', 'El cliente ve su etapa, sube documentos y firma.'], tags: 'portal cliente documentos subir firmar link' },
  { id: 'inbox', title: 'Conversaciones (SMS, WhatsApp, email)', where: 'Menú → Conversaciones', to: '/inbox',
    steps: ['Todos los mensajes en una bandeja.', 'Escribe / para usar plantillas, programa mensajes y usa "Sugerir respuesta" con IA.', 'Respuestas automáticas en Ajustes → Respuestas automáticas.'], tags: 'mensajes whatsapp sms correo chat bandeja plantillas programar' },
  { id: 'tareas', title: 'Tareas', where: 'Menú → Tareas', to: '/tasks', steps: ['Tareas del día y vencidas (el número en el menú).', 'Muchas se crean solas al mover etapas o por los embudos.'], tags: 'pendientes to do vencidas' },
  { id: 'agenda', title: 'Agenda y citas', where: 'Menú → Agenda', to: '/agenda', steps: ['Citas y llamadas programadas.', 'Las citas de /agendar entran aquí.'], tags: 'citas calendario llamadas reuniones' },
  { id: 'alarmas', title: 'Alarmas y notificaciones', where: 'Campana arriba a la derecha', steps: ['Avisa citas, llamadas, tareas vencidas, mensajes sin responder, vencimientos de pre-aprobación, rate lock y fechas de cierre.', 'Activa las notificaciones del celular desde la campana.'], tags: 'alarma alerta campana notificacion recordatorio celular push' },
  { id: 'clientes', title: 'Clientes', where: 'Menú → Clientes', to: '/contacts', steps: ['Lista de todos los clientes con sus préstamos, historial y fechas especiales.'], tags: 'contactos borrowers base de datos' },
  { id: 'embudos', title: 'Embudos y seguimiento automático', where: 'Menú → Embudos', to: '/funnels',
    steps: ['Mapa del lead: cómo avanza desde que entra hasta el cierre.', 'Seguimiento automático: secuencias de SMS, email y tareas.', 'Páginas de captación con link para anuncios.'], tags: 'funnel secuencias nutricion landing captacion' },
  { id: 'crecimiento', title: 'Crecimiento (refi, referidos, guías, reseñas)', where: 'Menú → Crecimiento', to: '/crecimiento',
    steps: ['Refinanciamiento: clientes a los que les conviene refinanciar.', 'Referidos: link para que tus clientes te recomienden.', 'Guías: 27 guías gratis que capturan leads; botón "Copiar post para redes".', 'Reseñas, fechas especiales y newsletter.'], tags: 'guias referidos resenas refinanciar newsletter cumpleanos leads' },
  { id: 'aliados', title: 'Aliados (Realtors)', where: 'Menú → Aliados', to: '/partners', steps: ['Cada Realtor tiene su portal, reporte en PDF y flyer con tu marca.', 'Solo ve el primer nombre e inicial del cliente.'], tags: 'realtor agentes partners flyer reporte' },
  { id: 'control', title: 'Control', where: 'Menú → Control', to: '/control', steps: ['Reparto de leads y avisos, duplicados, vencimientos, condiciones, comisiones, encuestas y costo por fuente.'], tags: 'comisiones duplicados vencimientos encuestas nps costo' },
  { id: 'reportes', title: 'Reportes', where: 'Menú → Reportes', to: '/reports', steps: ['Volumen, cierres, conversión por fuente y por etapa.'], tags: 'graficas estadisticas produccion' },
  { id: 'calc', title: 'Calculadoras', where: 'Menú → Calculadoras', to: '/calculators', steps: ['Pago mensual, ¿cuánto califico?, refinanciamiento, DSCR, Fix & Flip y comparar programas.', 'La calculadora pública para clientes está en /calculadora.'], tags: 'calcular pago dscr flip refi comparar' },
  { id: 'ajustes', title: 'Ajustes', where: 'Menú → Ajustes', to: '/settings',
    steps: ['Mi perfil, empresa, usuarios, seguridad (2FA), plantillas, respuestas automáticas, automatizaciones, formulario web, IA y respaldos, auditoría.'], tags: 'configuracion usuarios seguridad plantillas perfil' },
  { id: 'links', title: 'Links públicos para clientes', where: 'Compártelos en anuncios, bio y videos',
    steps: ['/apply: aplicación.', '/calculadora: calculadora.', '/agendar: agendar cita.', '/guia: guías gratis.', '/alerta-tasa: alerta de tasa.', '/web: sitio web (admin en /web/panel).'], tags: 'links publicos apply calculadora agendar guia web pagina' },
];

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function searchHelp(q: string) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return HELP.filter((t) => { const hay = norm(`${t.title} ${t.where} ${t.tags}`); return words.every((w) => hay.includes(w)); });
}

export default function HelpPanel({ onClose, initial }: { onClose: () => void; initial?: string }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(initial ?? null);
  const nav = useNavigate();
  const list = useMemo(() => (q.trim() ? searchHelp(q) : HELP), [q]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink-950/50 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="anim-slide flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <div className="flex items-center gap-2"><HelpCircle className="size-5 text-gold-600" /><h2 className="font-display text-lg font-extrabold">Ayuda del CRM</h2></div>
          <button onClick={onClose} className="rounded p-1 text-stone-400 hover:bg-stone-100" aria-label="Cerrar"><X className="size-5" /></button>
        </div>
        <div className="border-b border-stone-200 p-4">
          <div className="flex h-10 items-center gap-2 rounded-lg border border-stone-300 px-3">
            <Search className="size-4 text-stone-400" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="¿Qué necesitas? Ej: carta, guías, alarmas…" className="flex-1 bg-transparent text-[15px] outline-none" />
          </div>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {!list.length && <p className="py-6 text-center text-sm text-stone-500">Sin resultados. Prueba otra palabra.</p>}
          {list.map((t) => {
            const isOpen = open === t.id || (q.trim() !== '' && list.length <= 3);
            return (
              <div key={t.id} className="rounded-xl border border-stone-200">
                <button onClick={() => setOpen(open === t.id ? null : t.id)} className="w-full px-4 py-3 text-left">
                  <span className="block font-semibold text-ink-900">{t.title}</span>
                  <span className="block text-xs text-stone-500">📍 {t.where}</span>
                </button>
                {isOpen && (
                  <div className="border-t border-stone-100 px-4 pt-2 pb-3">
                    <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-700">{t.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
                    {t.to && <button onClick={() => { nav(t.to!); onClose(); }} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-gold-700 hover:underline">Ir ahora <ArrowRight className="size-4" /></button>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="border-t border-stone-200 px-5 py-3 text-xs text-stone-500">Consejo: el buscador de arriba (Ctrl K) también encuentra estas funciones.</p>
      </div>
    </div>
  );
}

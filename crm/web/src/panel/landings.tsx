// Website panel: landing funnels (on/off, pages, results) and webinar setup (date, Zoom, replay, group, registrations).
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CalendarClock, Copy, ExternalLink, PlayCircle, Save, Users, Video } from 'lucide-react';
import { api } from '../lib/api';
import { fdatetime } from '../lib/format';
import { Badge, Button, Card, CardHeader, Empty, Field, Input, PageLoader, Select, Switch, copyText, useConfirm, useToast } from '../components/ui';
import { Hint } from './extras';

type LPage = { page: string; label: string; url: string; visits30: number; leads30: number };
type Landing = { key: string; name: string; desc: string; webinar?: string; on: boolean; pages: LPage[] };
type WConfig = { start: string; tz: string; minutes: number; zoom: string; replay: string; whatsapp_group: string };
type Webinar = {
  key: string; name: string; pages: { registro: string; confirmado: string; sala: string }; config: WConfig; start_iso: string; past_date: boolean;
  registered: number; joined: number; with_sms: number; people: { id: number; name: string; at: string; joined: boolean; reminders: string }[];
  past: { event_start: string; regs: number; joined: number }[];
};
type Data = { landings: Landing[]; webinars: Webinar[]; tz: Record<string, string> };

export function LandingsPage() {
  const { data, refetch } = useQuery({ queryKey: ['site-landings'], queryFn: () => api.get<Data>('/api/site/landings') });
  const toast = useToast(); const confirm = useConfirm();
  if (!data) return <PageLoader />;
  async function toggle(l: Landing, on: boolean) {
    if (!on && !(await confirm({ title: `¿Apagar "${l.name}"?`, text: 'Sus páginas llevarán a la página de inicio y sus formularios dejarán de recibir registros. Puedes volver a encenderla cuando quieras.', confirm: 'Apagar', danger: true }))) return;
    try { await api.put(`/api/site/landings/${l.key}`, { on }); toast(on ? 'Landing encendida ✓' : 'Landing apagada'); refetch(); } catch (e: any) { toast(e.message, 'error'); }
  }
  const origin = window.location.origin;
  return (
    <div className="space-y-5">
      <Hint>Estas son tus landings de GHL, ahora dentro de tu web. Cada formulario entra solo al Pipeline del CRM con su embudo, su puntaje y sus respuestas. Los botones “Agendar” abren tu calendario del CRM y, al agendar, llevan a la página de cita confirmada.</Hint>
      <div className="grid gap-4 lg:grid-cols-2">
        {data.landings.map((l) => (
          <Card key={l.key} className={l.on ? '' : 'opacity-75'}>
            <CardHeader title={l.name} subtitle={l.desc} action={<Switch on={l.on} onChange={(v) => toggle(l, v)} />} />
            <div className="divide-y divide-stone-100 border-t border-stone-100">
              {l.pages.map((p, i) => (
                <div key={p.page} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-[11px] font-bold text-stone-600">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-ink-900">{p.label}</div>
                    <div className="truncate text-xs text-stone-500">{p.url}</div>
                  </div>
                  <div className="hidden text-right text-xs text-stone-500 sm:block"><div className="tabular">{p.visits30} visitas</div>{p.leads30 > 0 && <div className="font-semibold text-emerald-700 tabular">{p.leads30} leads</div>}</div>
                  <button className="rounded-md p-1.5 text-stone-500 hover:bg-stone-100" title="Copiar enlace" aria-label={`Copiar enlace de ${p.label}`} onClick={() => copyText(origin + p.url, toast)}><Copy className="size-4" /></button>
                  <a className="rounded-md p-1.5 text-stone-500 hover:bg-stone-100" href={p.url} target="_blank" rel="noopener" title="Abrir" aria-label={`Abrir ${p.label}`}><ExternalLink className="size-4" /></a>
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
      <h2 className="pt-2 font-display text-lg font-bold text-ink-950">Webinars</h2>
      {data.webinars.map((w) => <WebinarCard key={w.key} w={w} tz={data.tz} onSaved={refetch} />)}
      <p className="text-xs text-stone-500">Los textos, imágenes y secciones de estas páginas se editan igual que el resto del sitio, en “Textos y SEO”, “Imágenes” y “Secciones”.</p>
    </div>
  );
}

function WebinarCard({ w, tz, onSaved }: { w: Webinar; tz: Record<string, string>; onSaved: () => void }) {
  const toast = useToast();
  const [c, setC] = useState<WConfig>(w.config);
  const [busy, setBusy] = useState(false);
  useEffect(() => setC(w.config), [w.config]);
  const dirty = JSON.stringify(c) !== JSON.stringify(w.config);
  async function save() {
    setBusy(true);
    try { await api.put(`/api/site/webinars/${w.key}`, c); toast('Webinar actualizado en las 3 páginas ✓'); onSaved(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <Card>
      <CardHeader title={w.name} subtitle={w.start_iso ? `Próxima edición: ${new Date(w.start_iso).toLocaleString('es-US', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: c.tz })} (${tz[c.tz] || c.tz})` : 'Sin fecha'}
        action={<a href={`/web/${w.pages.registro}`} target="_blank" rel="noopener"><Button size="sm" icon={<ExternalLink className="size-4" />}>Ver registro</Button></a>} />
      <div className="grid gap-5 px-5 pb-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {w.past_date && <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900"><AlertTriangle className="mt-0.5 size-4 shrink-0" />La fecha ya pasó: las páginas muestran el modo “repetición”. Pon la fecha de la próxima edición para abrir el registro de nuevo.</div>}
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Fecha y hora"><Input type="datetime-local" value={c.start} onChange={(e) => setC({ ...c, start: e.target.value })} /></Field>
            <Field label="Zona horaria"><Select value={c.tz} onChange={(e) => setC({ ...c, tz: e.target.value })}>{Object.entries(tz).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Duración (minutos)"><Input type="number" min={15} max={240} value={c.minutes} onChange={(e) => setC({ ...c, minutes: Number(e.target.value) })} /></Field>
          </div>
          <Field label="🔒 Enlace de Zoom (privado)" hint="No aparece en la página: cada registrado lo recibe con su enlace personal y la sala lo muestra solo 15 minutos antes y durante el evento.">
            <Input value={c.zoom} onChange={(e) => setC({ ...c, zoom: e.target.value })} placeholder="https://us06web.zoom.us/j/…" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Repetición (YouTube, Vimeo o .mp4)" hint="Se muestra en la sala al terminar y se envía a quien no asistió."><Input value={c.replay} onChange={(e) => setC({ ...c, replay: e.target.value })} placeholder="https://youtu.be/…" /></Field>
            <Field label="Grupo de WhatsApp de avisos (opcional)"><Input value={c.whatsapp_group} onChange={(e) => setC({ ...c, whatsapp_group: e.target.value })} placeholder="https://chat.whatsapp.com/…" /></Field>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3">
            {dirty && <span className="text-xs text-amber-700">Cambios sin guardar</span>}
            <Button variant="primary" icon={<Save className="size-4" />} loading={busy} disabled={!dirty} onClick={save}>Guardar</Button>
          </div>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {[['Registrados', w.registered, Users], ['Asistieron', w.joined, Video], ['Con SMS', w.with_sms, CalendarClock]].map(([l, v, I]: any) => (
              <div key={l} className="rounded-xl bg-stone-50 p-2.5 ring-1 ring-stone-200"><I className="size-4 text-gold-600" /><div className="mt-1 font-display text-xl font-bold text-ink-950 tabular">{v}</div><div className="text-[11px] text-stone-500">{l}</div></div>
            ))}
          </div>
          <div className="max-h-56 overflow-y-auto rounded-xl ring-1 ring-stone-200">
            {w.people.length ? w.people.map((p) => (
              <div key={p.id} className="flex items-center gap-2 border-b border-stone-100 px-3 py-2 text-sm last:border-0">
                <span className="min-w-0 flex-1 truncate font-medium">{p.name || '—'}</span>
                {p.joined ? <Badge tone="green">Asistió</Badge> : p.reminders ? <Badge tone="gray">{p.reminders.split(',').length} recordatorio(s)</Badge> : null}
                <span className="text-[11px] text-stone-400">{fdatetime(p.at)}</span>
              </div>
            )) : <Empty title="Aún no hay registrados" text="Comparte el enlace de registro." />}
          </div>
          {w.past.length > 0 && <div className="text-xs text-stone-500"><PlayCircle className="mr-1 inline size-3.5" />Ediciones anteriores: {w.past.map((p) => `${new Date(p.event_start).toLocaleDateString('es-US', { day: 'numeric', month: 'short' })} (${p.regs} reg., ${p.joined} asist.)`).join(' · ')}</div>}
          <p className="text-[11px] leading-relaxed text-stone-500">Recordatorios automáticos 1 día, 1 hora y 10 minutos antes: por correo, y por SMS solo a quien aceptó recibir mensajes (con opción STOP). Después del evento: tarea para llamar a cada registrado, agradecimiento a quien asistió y repetición a quien no. Los datos completos de cada persona están en el CRM.</p>
        </div>
      </div>
    </Card>
  );
}

// /redes — Redes sociales: content calendar that publishes to Facebook and Instagram (Meta),
// AI drafts and monthly ideas (a person approves), and the comments inbox (reply in public, by DM, or hide).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus, Sparkles, Upload, X, Send, Clock, Copy, Trash2, Pause, RefreshCw, EyeOff, Eye, Check, ExternalLink, Info, Image as ImageIcon, Film, Link2, MessageSquare, AlertTriangle, PlugZap } from 'lucide-react';
import clsx from 'clsx';
import { api } from '../lib/api';
import { fdatetime, relTime } from '../lib/format';
import { useSession } from '../lib/session';
import { Badge, Button, Card, CardHeader, Empty, Field, Input, Modal, PageLoader, Select, Switch, Tabs, Textarea, useConfirm, useToast } from '../components/ui';
import { PageHeader } from '../components/bits';
import { InstagramIcon } from '../components/Conversation';

export function FacebookIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>;
}
type Plat = 'facebook' | 'instagram';
const PLAT: Record<Plat, { label: string; icon: React.ComponentType<{ className?: string }>; cls: string }> = {
  facebook: { label: 'Facebook', icon: FacebookIcon, cls: 'text-blue-600' },
  instagram: { label: 'Instagram', icon: InstagramIcon, cls: 'text-pink-600' },
};
type Media = { id: number; url: string; path: string; kind: 'image' | 'video'; mime: string; name?: string; size: number };
type Post = {
  id: number; title?: string; caption: string; platforms: Plat[]; link?: string; media: Media[]; add_footer: number; status: 'draft' | 'scheduled' | 'publishing' | 'published' | 'partial' | 'failed';
  scheduled_at?: string; published_at?: string; results: Partial<Record<Plat, { id?: string; url?: string; error?: string }>>; error?: string; notes?: string; ai: number; final_text: string; created_by_name?: string;
};
type Status = { configured: boolean; webhook: boolean; page: { id: string; name: string } | null; instagram: { id: string; username?: string } | null; error?: string; webhookUrl: string; publicUrl: string; ai: boolean; footer: string;
  settings: { social_footer: string; social_hashtags: string; social_default_time: string }; newComments: number };
const ST: Record<Post['status'], { label: string; tone: any; chip: string }> = {
  draft: { label: 'Borrador', tone: 'gray', chip: 'bg-stone-100 text-stone-700 ring-stone-200' },
  scheduled: { label: 'Programada', tone: 'blue', chip: 'bg-blue-50 text-blue-800 ring-blue-200' },
  publishing: { label: 'Publicando…', tone: 'violet', chip: 'bg-violet-50 text-violet-800 ring-violet-200' },
  published: { label: 'Publicada', tone: 'green', chip: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  partial: { label: 'Salió a medias', tone: 'amber', chip: 'bg-amber-50 text-amber-900 ring-amber-300' },
  failed: { label: 'No salió', tone: 'red', chip: 'bg-red-50 text-red-800 ring-red-200' },
};
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toLocal = (s?: string | null) => (s ? new Date(s.replace(' ', 'T') + 'Z') : null);
const localInput = (d: Date | null) => (d ? `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}` : '');
const hm = (d: Date) => d.toLocaleTimeString('es-US', { hour: 'numeric', minute: '2-digit' });
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const WEEK = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const Note = ({ children, tone = 'gold' }: { children: React.ReactNode; tone?: 'gold' | 'amber' }) => (
  <div className={clsx('flex gap-2.5 rounded-xl px-4 py-3 text-sm ring-1', tone === 'gold' ? 'bg-gold-50 text-gold-900 ring-gold-200' : 'bg-amber-50 text-amber-900 ring-amber-200')}><Info className="mt-0.5 size-4 shrink-0" /><div>{children}</div></div>
);

export default function Social() {
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get('tab') as 'calendario' | 'comentarios' | 'conexion') || 'calendario';
  const { data: status, refetch: refetchStatus } = useQuery({ queryKey: ['social-status'], queryFn: () => api.get<Status>('/api/social/status') });
  const { data: badge } = useQuery({ queryKey: ['social-badge'], queryFn: () => api.get<{ comments: number; failed: number }>('/api/social/badge'), refetchInterval: 60e3 });
  const ready = !!status?.page;
  return (
    <div>
      <PageHeader title="Redes sociales" subtitle="Planea, aprueba y publica en Facebook e Instagram; responde los comentarios desde aquí."
        actions={status && (ready
          ? <span className="flex items-center gap-2 text-sm text-stone-600"><span className="size-2 rounded-full bg-emerald-500" />{status.page!.name}{status.instagram?.username && <> · @{status.instagram.username}</>}</span>
          : <Button size="sm" icon={<PlugZap className="size-4" />} onClick={() => setSp({ tab: 'conexion' })}>Conectar con Meta</Button>)} />
      <Tabs className="mb-5" value={tab} onChange={(k) => setSp({ tab: k })}
        tabs={[{ key: 'calendario', label: 'Calendario de contenido', count: badge?.failed || undefined }, { key: 'comentarios', label: 'Comentarios', count: badge?.comments ?? undefined }, { key: 'conexion', label: 'Conexión y ajustes' }]} />
      {!status ? <PageLoader /> : tab === 'calendario' ? <CalendarTab status={status} /> : tab === 'comentarios' ? <CommentsTab status={status} /> : <ConnectTab status={status} refetch={refetchStatus} />}
    </div>
  );
}

// ===================================================================== calendar
function CalendarTab({ status }: { status: Status }) {
  const [sp, setSp] = useSearchParams();
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [edit, setEdit] = useState<Partial<Post> | null>(null);
  const [ideas, setIdeas] = useState(false);
  const start = new Date(month.getFullYear(), month.getMonth(), 1 - month.getDay());
  const end = new Date(start); end.setDate(end.getDate() + 42);
  const { data, refetch } = useQuery({ queryKey: ['social-posts', ymd(month)], queryFn: () => api.get<{ posts: Post[] }>(`/api/social/posts?from=${start.toISOString()}&to=${end.toISOString()}`), refetchInterval: 30e3 });
  const posts = data?.posts || [];
  useEffect(() => {
    const id = Number(sp.get('post'));
    if (id && data) { const p = posts.find((x) => x.id === id); if (p) setEdit(p); else api.get<{ posts: Post[] }>('/api/social/posts').then((r) => { const q = r.posts.find((x) => x.id === id); if (q) setEdit(q); }); }
  }, [sp.get('post'), !!data]); // eslint-disable-line react-hooks/exhaustive-deps
  const byDay = useMemo(() => {
    const m: Record<string, Post[]> = {};
    for (const p of posts) { const d = toLocal(p.published_at || p.scheduled_at); if (d) (m[ymd(d)] ||= []).push(p); }
    for (const k in m) m[k].sort((a, b) => (a.scheduled_at || '').localeCompare(b.scheduled_at || ''));
    return m;
  }, [posts]);
  const undated = posts.filter((p) => !p.scheduled_at && !p.published_at);
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return d; });
  const today = ymd(new Date());
  const monthLabel = cap(month.toLocaleDateString('es-US', { month: 'long', year: 'numeric' }));
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const newOn = (d?: Date) => {
    const [h, m] = (status.settings.social_default_time || '10:00').split(':').map(Number);
    const at = d ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m) : null;
    setEdit({ platforms: ['facebook', 'instagram'], caption: '', media: [], add_footer: 1, status: 'draft', scheduled_at: at ? at.toISOString() : undefined } as any);
  };
  const close = () => { setEdit(null); if (sp.get('post')) { sp.delete('post'); setSp(sp, { replace: true }); } refetch(); };
  const counts = { scheduled: posts.filter((p) => p.status === 'scheduled').length, published: posts.filter((p) => p.status === 'published').length, draft: posts.filter((p) => p.status === 'draft').length };
  const Chip = ({ p }: { p: Post }) => {
    const d = toLocal(p.published_at || p.scheduled_at);
    return (
      <button onClick={(e) => { e.stopPropagation(); setEdit(p); }} className={clsx('flex w-full items-center gap-1 truncate rounded-md px-1.5 py-1 text-left text-[11px] leading-tight ring-1', ST[p.status].chip)} title={`${ST[p.status].label}: ${p.title || p.caption.slice(0, 60)}`}>
        {p.platforms.map((x) => { const I = PLAT[x].icon; return <I key={x} className={clsx('size-3 shrink-0', PLAT[x].cls)} />; })}
        {d && <span className="shrink-0 font-semibold tabular">{hm(d).replace(' ', '')}</span>}
        <span className="truncate">{p.title || p.caption.slice(0, 40) || 'Sin texto'}</span>
      </button>
    );
  };
  return (
    <div className="space-y-4">
      {!status.page && <Note tone="amber">Puedes planear y aprobar desde ya. Para que las publicaciones salgan solas, conecta la página en <button className="font-semibold underline" onClick={() => setSp({ tab: 'conexion' })}>Conexión y ajustes</button>.</Note>}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => shift(-1)} aria-label="Mes anterior"><ChevronLeft className="size-4" /></Button>
          <h2 className="min-w-40 text-center text-lg font-bold">{monthLabel}</h2>
          <Button size="sm" variant="ghost" onClick={() => shift(1)} aria-label="Mes siguiente"><ChevronRight className="size-4" /></Button>
          <Button size="sm" variant="ghost" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Hoy</Button>
        </div>
        <div className="hidden gap-2 text-xs text-stone-500 md:flex">
          <Badge tone="blue">{counts.scheduled} programadas</Badge><Badge tone="green">{counts.published} publicadas</Badge><Badge>{counts.draft} borradores</Badge>
        </div>
        <div className="ml-auto flex gap-2">
          <Button size="sm" icon={<Sparkles className="size-4" />} onClick={() => setIdeas(true)} disabled={!status.ai} title={status.ai ? '' : 'Activa la IA en Easypanel → Entorno'}>Ideas del mes con IA</Button>
          <Button size="sm" variant="primary" icon={<Plus className="size-4" />} onClick={() => newOn(new Date(Date.now() + 864e5))}>Nueva publicación</Button>
        </div>
      </div>

      {/* month grid (tablet / desktop) */}
      <Card className="hidden overflow-hidden md:block">
        <div className="grid grid-cols-7 border-b border-stone-200 bg-stone-50 text-center text-xs font-semibold text-stone-500">{WEEK.map((w) => <div key={w} className="py-2">{w}</div>)}</div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const k = ymd(d), list = byDay[k] || [], other = d.getMonth() !== month.getMonth(), past = k < today;
            return (
              <div key={k} onClick={() => !past && newOn(d)} className={clsx('group min-h-28 border-r border-b border-stone-100 p-1.5 [&:nth-child(7n)]:border-r-0', other && 'bg-stone-50/60', !past && 'cursor-pointer hover:bg-gold-50/40')}>
                <div className="mb-1 flex items-center justify-between">
                  <span className={clsx('flex size-6 items-center justify-center rounded-full text-xs tabular', k === today ? 'bg-ink-900 font-bold text-white' : other ? 'text-stone-300' : 'text-stone-600')}>{d.getDate()}</span>
                  {!past && <Plus className="size-3.5 text-stone-300 opacity-0 group-hover:opacity-100" />}
                </div>
                <div className="space-y-1">{list.slice(0, 4).map((p) => <Chip key={p.id} p={p} />)}{list.length > 4 && <p className="px-1 text-[11px] text-stone-500">+{list.length - 4} más</p>}</div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* agenda list (phone) */}
      <div className="space-y-3 md:hidden">
        {days.filter((d) => d.getMonth() === month.getMonth() && byDay[ymd(d)]?.length).map((d) => (
          <Card key={ymd(d)} className="p-3">
            <p className="mb-2 text-sm font-semibold">{cap(d.toLocaleDateString('es-US', { weekday: 'long', day: 'numeric', month: 'short' }))}</p>
            <div className="space-y-1.5">{byDay[ymd(d)].map((p) => <Chip key={p.id} p={p} />)}</div>
          </Card>
        ))}
        {!days.some((d) => d.getMonth() === month.getMonth() && byDay[ymd(d)]?.length) && <Empty icon={<ImageIcon className="size-6" />} title="Nada planeado este mes" text="Crea una publicación o pide ideas del mes a la IA." />}
      </div>

      {undated.length > 0 && (
        <Card className="p-4">
          <p className="mb-2 text-sm font-semibold">Borradores sin fecha ({undated.length})</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{undated.map((p) => <Chip key={p.id} p={p} />)}</div>
        </Card>
      )}
      <p className="text-xs text-stone-500">Toca un día para crear una publicación. Los borradores no salen hasta que el Loan Officer los aprueba con "Programar" o "Publicar ahora". La hora es la de tu dispositivo.</p>
      {edit && <PostEditor post={edit} status={status} onClose={close} />}
      {ideas && <IdeasModal month={month} status={status} onClose={() => { setIdeas(false); refetch(); }} />}
    </div>
  );
}

// ===================================================================== editor
function PostEditor({ post, status, onClose }: { post: Partial<Post>; status: Status; onClose: () => void }) {
  const { user } = useSession();
  const toast = useToast();
  const confirm = useConfirm();
  const canApprove = ['admin', 'lo'].includes(user!.role);
  const [p, setP] = useState<Partial<Post>>(post);
  const [at, setAt] = useState(localInput(!post.scheduled_at ? null : post.scheduled_at.includes('T') ? new Date(post.scheduled_at) : toLocal(post.scheduled_at)));
  const [busy, setBusy] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [ai, setAi] = useState({ topic: '', format: 'imagen', lang: 'es' });
  const [idea, setIdea] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const locked = p.status === 'published' || p.status === 'publishing';
  const plats = (p.platforms || []) as Plat[];
  const media = (p.media || []) as Media[];
  const footer = p.add_footer ? status.footer : '';
  const text = [String(p.caption || '').trim(), footer].filter(Boolean).join('\n\n');
  const problems: string[] = [];
  if (!plats.length) problems.push('Elige al menos una red.');
  if (plats.includes('instagram') && !media.length) problems.push('Instagram necesita una foto o un video.');
  if (plats.includes('instagram') && media.some((m) => m.kind === 'image' && m.mime !== 'image/jpeg')) problems.push('Instagram solo acepta fotos JPG.');
  if (media.some((m) => m.kind === 'video') && media.length > 1) problems.push('Un video va solo, sin fotos.');
  if (plats.includes('instagram') && text.length > 2200) problems.push(`Instagram permite 2,200 caracteres (tienes ${text.length}).`);
  if (!String(p.caption || '').trim() && !media.length) problems.push('Escribe el texto o agrega una foto.');

  const body = () => ({ title: p.title || '', caption: p.caption || '', platforms: plats, media: media.map((m) => m.id), link: p.link || '', add_footer: !!p.add_footer, notes: p.notes || '', scheduled_at: at ? new Date(at).toISOString() : null, ai: !!p.ai });
  async function save(quiet = false): Promise<Post | null> {
    setBusy('save');
    try {
      const r = p.id ? await api.patch<Post>(`/api/social/posts/${p.id}`, body()) : await api.post<Post>('/api/social/posts', body());
      setP(r); if (!quiet) toast(r.status === 'draft' ? 'Borrador guardado' : 'Cambios guardados'); return r;
    } catch (e: any) { toast(e.message, 'error'); return null; } finally { setBusy(null); }
  }
  async function schedule(now: boolean) {
    if (!now && !at) return toast('Elige fecha y hora', 'error');
    if (now && !(await confirm({ title: '¿Publicar ahora?', text: `Sale de inmediato en ${plats.map((x) => PLAT[x].label).join(' e ')}.`, confirm: 'Publicar ahora' }))) return;
    const saved = await save(true); if (!saved) return;
    setBusy(now ? 'now' : 'schedule');
    try {
      const r = await api.post<Post>(`/api/social/posts/${saved.id}/schedule`, now ? { now: true } : { scheduled_at: new Date(at).toISOString() });
      setP(r);
      if (now) toast(r.status === 'published' ? '¡Publicada!' : r.status === 'partial' ? 'Salió solo en una red: revisa el error' : r.error || 'No se pudo publicar', r.status === 'published' ? 'success' : 'error');
      else { toast(`Programada para ${new Date(at).toLocaleString('es-US', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`); onClose(); }
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); }
  }
  async function act(path: string, msg: string) { setBusy(path); try { const r = await api.post<Post>(`/api/social/posts/${p.id}/${path}`, {}); setP(r); toast(msg); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); } }
  async function remove() {
    if (!p.id) return onClose();
    if (!(await confirm({ title: '¿Borrar esta publicación del calendario?', text: p.status === 'published' ? 'En Facebook/Instagram sigue publicada; bórrala allá si hace falta.' : 'Se borra el borrador y sus archivos.', confirm: 'Borrar', danger: true } as any))) return;
    try { await api.del(`/api/social/posts/${p.id}`); toast('Borrada'); onClose(); } catch (e: any) { toast(e.message, 'error'); }
  }
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy('upload');
    const added: Media[] = [];
    for (const f of Array.from(files).slice(0, 10 - media.length)) {
      const fd = new FormData(); fd.append('file', f);
      try { added.push(await api.post<Media>('/api/social/media', fd)); } catch (e: any) { toast(`${f.name}: ${e.message}`, 'error'); }
    }
    setP((x) => ({ ...x, media: [...((x.media || []) as Media[]), ...added] }));
    setBusy(null); if (fileRef.current) fileRef.current.value = '';
  }
  async function writeAi() {
    if (!ai.topic.trim()) return toast('Escribe el tema', 'error');
    setBusy('ai');
    try {
      const r = await api.post<{ title: string; caption: string; image_idea: string }>('/api/social/ai/post', { ...ai, platforms: plats });
      setP((x) => ({ ...x, title: x.title || r.title, caption: r.caption, ai: 1 })); setIdea(r.image_idea); setAiOpen(false);
      toast('Borrador listo: revísalo antes de aprobar');
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); }
  }
  const togglePlat = (x: Plat) => setP({ ...p, platforms: plats.includes(x) ? plats.filter((y) => y !== x) : [...plats, x] });
  const move = (i: number, dir: -1 | 1) => { const m = [...media]; const j = i + dir; if (j < 0 || j >= m.length) return; [m[i], m[j]] = [m[j], m[i]]; setP({ ...p, media: m }); };
  const results = Object.entries(p.results || {}) as [Plat, { id?: string; url?: string; error?: string }][];

  return (
    <Modal open size="xl" onClose={onClose} title={<span className="flex items-center gap-2">{p.id ? (locked ? 'Publicación' : 'Editar publicación') : 'Nueva publicación'}{p.status && <Badge tone={ST[p.status].tone}>{ST[p.status].label}</Badge>}{!!p.ai && <Badge tone="violet">IA</Badge>}</span>}
      footer={locked ? <Button onClick={onClose}>Cerrar</Button> : <>
        {p.id && <Button variant="ghost" icon={<Trash2 className="size-4" />} onClick={remove} className="mr-auto text-red-600">Borrar</Button>}
        {p.id && <Button variant="ghost" icon={<Copy className="size-4" />} onClick={() => act('duplicate', 'Copia creada como borrador (sin fecha)')}>Duplicar</Button>}
        {p.status === 'scheduled' && canApprove && <Button icon={<Pause className="size-4" />} loading={busy === 'unschedule'} onClick={() => act('unschedule', 'Pausada: quedó como borrador')}>Pausar</Button>}
        <Button loading={busy === 'save'} onClick={() => save()}>{p.status === 'scheduled' ? 'Guardar cambios' : 'Guardar borrador'}</Button>
        {canApprove && <Button icon={<Send className="size-4" />} loading={busy === 'now'} disabled={!!problems.length || !status.page} onClick={() => schedule(true)}>Publicar ahora</Button>}
        {canApprove && <Button variant="primary" icon={<Clock className="size-4" />} loading={busy === 'schedule'} disabled={!!problems.length || !at} onClick={() => schedule(false)}>{p.status === 'scheduled' ? 'Reprogramar' : p.status === 'failed' || p.status === 'partial' ? 'Reintentar a esa hora' : 'Aprobar y programar'}</Button>}
      </>}>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {(p.error || results.some(([, r]) => r.error)) && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200"><p className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4" />No salió completa</p><p className="mt-1">{p.error}</p>{p.status === 'partial' && <p className="mt-1 text-xs">Al reintentar solo se publica en la red que falló.</p>}</div>}
          {results.some(([, r]) => r.url || r.id) && (
            <div className="flex flex-wrap gap-2">{results.filter(([, r]) => r.id).map(([k, r]) => { const I = PLAT[k].icon; return r.url
              ? <a key={k} href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-sm text-emerald-800 ring-1 ring-emerald-200"><I className="size-4" />Ver en {PLAT[k].label}<ExternalLink className="size-3.5" /></a>
              : <span key={k} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-sm text-emerald-800"><I className="size-4" />Publicada en {PLAT[k].label}</span>; })}</div>
          )}
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <Field label="Título interno (solo para el calendario)"><Input value={p.title || ''} disabled={locked} placeholder="Ej. Mito: necesitas 20% de enganche" onChange={(e) => setP({ ...p, title: e.target.value })} /></Field>
            <Field label="Publicar en">
              <div className="flex gap-2">{(['facebook', 'instagram'] as Plat[]).map((x) => { const I = PLAT[x].icon; const on = plats.includes(x); return (
                <button key={x} type="button" disabled={locked} onClick={() => togglePlat(x)} className={clsx('flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium ring-1 transition', on ? 'bg-ink-900 text-white ring-ink-900' : 'bg-white text-stone-600 ring-stone-300 hover:ring-stone-400')}>
                  <I className={clsx('size-4', !on && PLAT[x].cls)} />{PLAT[x].label}{on && <Check className="size-3.5" />}
                </button>); })}</div>
            </Field>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between"><span className="text-sm font-medium">Texto</span>
              {!locked && <Button size="sm" variant="ghost" icon={<Sparkles className="size-4" />} disabled={!status.ai} onClick={() => setAiOpen((v) => !v)}>Escribir con IA</Button>}</div>
            {aiOpen && (
              <div className="mb-3 space-y-2 rounded-xl bg-violet-50 p-3 ring-1 ring-violet-200">
                <Textarea rows={2} autoFocus placeholder="Tema. Ej.: cómo comprar casa con ITIN; 3 errores al pedir pre-aprobación; DSCR para inversionistas" value={ai.topic} onChange={(e) => setAi({ ...ai, topic: e.target.value })} />
                <div className="flex flex-wrap gap-2">
                  <Select className="w-auto" value={ai.format} onChange={(e) => setAi({ ...ai, format: e.target.value })}><option value="imagen">Foto</option><option value="carrusel">Carrusel</option><option value="reel">Reel / video</option></Select>
                  <Select className="w-auto" value={ai.lang} onChange={(e) => setAi({ ...ai, lang: e.target.value })}><option value="es">Español</option><option value="en">Inglés</option><option value="bi">Bilingüe</option></Select>
                  <Button size="sm" variant="primary" loading={busy === 'ai'} onClick={writeAi}>Escribir</Button>
                </div>
                <p className="text-xs text-violet-800">La IA no promete tasas ni aprobaciones. Revisa el texto antes de aprobarlo.</p>
              </div>
            )}
            <Textarea rows={9} value={p.caption || ''} disabled={locked} placeholder="Gancho en la primera línea, valor, llamado a la acción y hashtags…" onChange={(e) => setP({ ...p, caption: e.target.value })} />
            <div className="mt-1 flex justify-between text-xs text-stone-500"><span>{idea && <>💡 Imagen sugerida: {idea}</>}</span><span className={clsx('tabular', plats.includes('instagram') && text.length > 2200 && 'font-semibold text-red-600')}>{text.length.toLocaleString('en-US')}{plats.includes('instagram') && ' / 2,200'}</span></div>
          </div>

          <div>
            <p className="mb-1.5 text-sm font-medium">Fotos o video <span className="font-normal text-stone-500">(hasta 10 fotos para carrusel, o 1 video como Reel)</span></p>
            <div className="flex flex-wrap gap-2">
              {media.map((m, i) => (
                <div key={m.id} className="group relative size-24 overflow-hidden rounded-xl bg-stone-100 ring-1 ring-stone-200">
                  {m.kind === 'image' ? <img src={m.path} alt="" className="size-full object-cover" /> : <div className="flex size-full flex-col items-center justify-center text-stone-500"><Film className="size-6" /><span className="text-[10px]">Video</span></div>}
                  {media.length > 1 && <span className="absolute top-1 left-1 rounded bg-ink-950/70 px-1 text-[10px] text-white">{i + 1}</span>}
                  {m.kind === 'image' && m.mime !== 'image/jpeg' && plats.includes('instagram') && <span className="absolute inset-x-0 bottom-0 bg-red-600/90 py-0.5 text-center text-[10px] text-white">No es JPG</span>}
                  {!locked && <div className="absolute inset-0 flex items-center justify-center gap-1 bg-ink-950/50 opacity-0 transition group-hover:opacity-100">
                    {i > 0 && <button type="button" className="rounded bg-white/90 p-1" onClick={() => move(i, -1)} aria-label="Mover antes"><ChevronLeft className="size-3.5" /></button>}
                    <button type="button" className="rounded bg-white/90 p-1 text-red-600" onClick={() => setP({ ...p, media: media.filter((x) => x.id !== m.id) })} aria-label="Quitar"><X className="size-3.5" /></button>
                    {i < media.length - 1 && <button type="button" className="rounded bg-white/90 p-1" onClick={() => move(i, 1)} aria-label="Mover después"><ChevronRight className="size-3.5" /></button>}
                  </div>}
                </div>
              ))}
              {!locked && media.length < 10 && !media.some((m) => m.kind === 'video') && (
                <button type="button" onClick={() => fileRef.current?.click()} className="flex size-24 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-300 text-xs text-stone-500 hover:border-gold-400 hover:text-gold-700">
                  {busy === 'upload' ? <RefreshCw className="size-5 animate-spin" /> : <Upload className="size-5" />}Subir
                </button>
              )}
              <input ref={fileRef} type="file" hidden multiple accept="image/jpeg,image/png,video/mp4,video/quicktime" onChange={(e) => upload(e.target.files)} />
            </div>
            <p className="mt-1.5 text-xs text-stone-500">Fotos JPG (máx. 8 MB) en formato cuadrado 1:1 o vertical 4:5. Video MP4 vertical 9:16, de 3 a 90 segundos.</p>
          </div>

          {plats.includes('facebook') && !media.length && <Field label="Enlace (solo Facebook, opcional)" hint="Ej. tu calculadora o /agendar. En Instagram los enlaces no son clicables: usa 'link en la bio'."><Input value={p.link || ''} disabled={locked} placeholder="https://" onChange={(e) => setP({ ...p, link: e.target.value })} /></Field>}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Fecha y hora de publicación"><Input type="datetime-local" value={at} disabled={locked} onChange={(e) => setAt(e.target.value)} /></Field>
            <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2 ring-1 ring-stone-200">
              <div className="min-w-0"><p className="text-sm font-semibold">Pie legal</p><p className="truncate text-xs text-stone-500">{status.footer || 'Configúralo en Conexión y ajustes'}</p></div>
              <Switch on={!!p.add_footer} disabled={locked} onChange={(v) => setP({ ...p, add_footer: v ? 1 : 0 })} label={false} />
            </div>
          </div>
          <Field label="Notas internas (no se publican)"><Input value={p.notes || ''} disabled={locked} placeholder="Ej. usar foto del cierre de los García (con permiso)" onChange={(e) => setP({ ...p, notes: e.target.value })} /></Field>
          {!!problems.length && !locked && <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200"><p className="font-semibold">Antes de aprobar:</p><ul className="mt-1 list-disc pl-4">{problems.map((x) => <li key={x}>{x}</li>)}</ul></div>}
          {!canApprove && !locked && <p className="text-xs text-stone-500">Tú preparas el borrador; el Loan Officer lo aprueba y programa.</p>}
        </div>

        {/* preview */}
        <div>
          <p className="mb-2 text-sm font-medium">Vista previa</p>
          <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
            <div className="flex items-center gap-2 px-3 py-2.5"><div className="flex size-8 items-center justify-center rounded-full bg-ink-900 text-xs font-bold text-gold-300">TV</div><div className="text-sm"><p className="font-semibold leading-tight">{status.instagram?.username && plats[0] === 'instagram' ? status.instagram.username : status.page?.name || 'Tu página'}</p><p className="text-[11px] text-stone-500">{at ? new Date(at).toLocaleString('es-US', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Sin fecha'}</p></div></div>
            {media[0] ? (media[0].kind === 'image' ? <div className="relative"><img src={media[0].path} alt="" className="aspect-[4/5] w-full bg-stone-100 object-cover" />{media.length > 1 && <span className="absolute top-2 right-2 rounded-full bg-ink-950/70 px-2 py-0.5 text-xs text-white">1/{media.length}</span>}</div>
              : <video src={media[0].path} className="aspect-[9/16] max-h-96 w-full bg-black object-contain" controls muted />) : <div className="flex aspect-[4/5] items-center justify-center bg-stone-50 text-stone-300"><ImageIcon className="size-10" /></div>}
            <p className="max-h-72 overflow-y-auto px-3 py-3 text-[13px] leading-relaxed whitespace-pre-wrap">{text || <span className="text-stone-400">El texto aparece aquí.</span>}</p>
          </div>
        </div>
      </div>
    </Modal>
  );
}

// ===================================================================== AI ideas for the month
type Idea = { day: number; time: string; format: string; pillar: string; title: string; caption: string; image_idea: string };
function IdeasModal({ month, status, onClose }: { month: Date; status: Status; onClose: () => void }) {
  const toast = useToast();
  const [m, setM] = useState(`${month.getFullYear()}-${pad(month.getMonth() + 1)}`);
  const [count, setCount] = useState('12');
  const [focus, setFocus] = useState('');
  const [lang, setLang] = useState('es');
  const [list, setList] = useState<(Idea & { on: boolean })[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [plats, setPlats] = useState<Plat[]>(['facebook', 'instagram']);
  async function gen() {
    setBusy(true);
    try { const r = await api.post<{ posts: Idea[] }>('/api/social/ai/ideas', { month: m, count: Number(count), focus, lang }); setList(r.posts.sort((a, b) => a.day - b.day).map((x) => ({ ...x, on: true }))); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  async function add() {
    const pick = list!.filter((x) => x.on); if (!pick.length) return;
    setBusy(true);
    const [y, mo] = m.split('-').map(Number); let n = 0;
    for (const x of pick) {
      const [h, mi] = x.time.split(':').map(Number);
      const d = new Date(y, mo - 1, x.day, h, mi);
      try { await api.post('/api/social/posts', { title: x.title, caption: x.caption, platforms: plats, media: [], add_footer: true, notes: `Formato: ${x.format} · ${x.pillar}\nImagen sugerida: ${x.image_idea}`, scheduled_at: d.toISOString(), ai: true }); n++; } catch (e: any) { toast(e.message, 'error'); }
    }
    setBusy(false); toast(`${n} borradores agregados al calendario. Agrega la foto y apruébalos.`); onClose();
  }
  return (
    <Modal open size="lg" onClose={onClose} title={<span className="flex items-center gap-2"><Sparkles className="size-5 text-violet-600" />Ideas del mes con IA</span>}
      footer={list ? <><Button variant="ghost" onClick={() => setList(null)}>Volver</Button><Button variant="primary" loading={busy} onClick={add}>Agregar {list.filter((x) => x.on).length} como borradores</Button></> : <Button variant="primary" loading={busy} icon={<Sparkles className="size-4" />} onClick={gen}>Generar ideas</Button>}>
      {!list ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Mes"><Input type="month" value={m} onChange={(e) => setM(e.target.value)} /></Field>
            <Field label="Cuántas publicaciones"><Select value={count} onChange={(e) => setCount(e.target.value)}>{[8, 12, 16, 20].map((n) => <option key={n} value={n}>{n} ({Math.round(n / 4)} por semana)</option>)}</Select></Field>
            <Field label="Idioma"><Select value={lang} onChange={(e) => setLang(e.target.value)}><option value="es">Español</option><option value="en">Inglés</option></Select></Field>
          </div>
          <Field label="Enfoque del mes (opcional)" hint="Ej. primeros compradores con ITIN; inversionistas DSCR; temporada de impuestos; reclutar Realtors."><Textarea rows={3} value={focus} onChange={(e) => setFocus(e.target.value)} /></Field>
          <Note>Se crean como <b>borradores</b> con fecha y hora sugeridas. Nada se publica hasta que lo apruebas. Los textos no prometen tasas ni aprobaciones; el pie legal se agrega solo.</Note>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm"><span className="text-stone-500">Publicar en:</span>{(['facebook', 'instagram'] as Plat[]).map((x) => (
            <label key={x} className="flex items-center gap-1.5"><input type="checkbox" checked={plats.includes(x)} onChange={() => setPlats(plats.includes(x) ? plats.filter((y) => y !== x) : [...plats, x])} />{PLAT[x].label}</label>))}</div>
          {list.map((x, i) => (
            <div key={i} className="rounded-xl ring-1 ring-stone-200">
              <div className="flex items-start gap-3 p-3">
                <input type="checkbox" className="mt-1" checked={x.on} onChange={() => setList(list.map((y, j) => (j === i ? { ...y, on: !y.on } : y)))} />
                <div className="min-w-0 flex-1 cursor-pointer" onClick={() => setOpen(open === i ? null : i)}>
                  <p className="text-sm font-semibold">{x.title}</p>
                  <p className="text-xs text-stone-500">Día {x.day} · {x.time} · {x.format} · {x.pillar}</p>
                </div>
                <button className="text-xs font-medium text-gold-700" onClick={() => setOpen(open === i ? null : i)}>{open === i ? 'Cerrar' : 'Ver texto'}</button>
              </div>
              {open === i && <div className="border-t border-stone-100 p-3"><Textarea rows={7} value={x.caption} onChange={(e) => setList(list.map((y, j) => (j === i ? { ...y, caption: e.target.value } : y)))} /><p className="mt-1 text-xs text-stone-500">💡 {x.image_idea}</p></div>}
            </div>
          ))}
        </div>
      )}
      {!status.ai && <p className="mt-3 text-sm text-red-600">La IA no está activada (ANTHROPIC_API_KEY en Easypanel → Entorno).</p>}
    </Modal>
  );
}

// ===================================================================== comments
type Comment = { id: number; platform: Plat; ext_id: string; post_caption?: string; post_link?: string; author_name?: string; text: string; status: 'new' | 'replied' | 'hidden' | 'ignored'; reply_text?: string; private_text?: string; replied_by_name?: string; replied_at?: string; commented_at: string; parent_ext_id?: string };
function CommentsTab({ status }: { status: Status }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
      <CommentsList connected={!!status.page} ai={status.ai} />
      <div className="space-y-4">
        <Card className="p-4 text-sm text-stone-600">
          <p className="font-semibold text-ink-950">Buenas prácticas</p>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>Responde en menos de 1 hora: el algoritmo premia la conversación.</li>
            <li>En público, nunca pidas ni comentes crédito, ingresos o datos personales. Lleva el caso a privado.</li>
            <li>El <b>mensaje privado</b> se manda una sola vez por comentario y hasta 7 días después. Si la persona contesta, entra como lead a Conversaciones.</li>
            <li>Oculta el spam y las ofensas: la persona no se entera.</li>
          </ul>
        </Card>
        <Card className="p-4 text-sm text-stone-600"><p className="font-semibold text-ink-950">¿Y los mensajes directos?</p><p className="mt-1">Los DM de Instagram y Messenger llegan a <Link to="/inbox" className="font-semibold text-gold-700">Conversaciones</Link>, crean el lead solo y se responden desde ahí (con sugerencia de IA).</p></Card>
      </div>
    </div>
  );
}

/** The comments inbox (also shown inside Conversaciones). */
export function CommentsList({ connected, ai }: { connected: boolean; ai: boolean }) {
  const toast = useToast();
  const [filter, setFilter] = useState<'new' | 'replied' | 'hidden' | 'ignored' | 'all'>('new');
  const { data, refetch } = useQuery({ queryKey: ['social-comments', filter], queryFn: () => api.get<{ comments: Comment[]; counts: Record<string, number> }>(`/api/social/comments?status=${filter}`), refetchInterval: 45e3 });
  const [syncing, setSyncing] = useState(false);
  async function sync() {
    setSyncing(true);
    try { const r = await api.post<{ added: number; errors: string[] }>('/api/social/comments/sync', {}); toast(r.errors.length ? r.errors.join(' · ') : r.added ? `${r.added} comentario(s) nuevo(s)` : 'No hay comentarios nuevos', r.errors.length ? 'error' : 'success'); refetch(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setSyncing(false); }
  }
  const c = data?.counts || {};
  return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {([['new', 'Sin responder'], ['replied', 'Respondidos'], ['hidden', 'Ocultos'], ['ignored', 'Ignorados'], ['all', 'Todos']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} className={clsx('rounded-full px-3 py-1.5 text-sm font-medium ring-1', filter === k ? 'bg-ink-900 text-white ring-ink-900' : 'bg-white text-stone-600 ring-stone-200 hover:ring-stone-300')}>{l}{k !== 'all' && c[k] ? ` (${c[k]})` : ''}</button>
          ))}
          <Button size="sm" className="ml-auto" icon={<RefreshCw className={clsx('size-4', syncing && 'animate-spin')} />} disabled={!connected || syncing} onClick={sync}>Traer comentarios</Button>
        </div>
        {!data ? <PageLoader /> : !data.comments.length ? <Empty icon={<MessageSquare className="size-6" />} title={filter === 'new' ? 'Todo respondido 🎉' : 'Nada por aquí'} text={connected ? 'Los comentarios nuevos llegan solos. Pulsa "Traer comentarios" para revisar tus últimas publicaciones.' : 'Conecta la página en Conexión y ajustes.'} />
          : data.comments.map((x) => <CommentCard key={x.id} c={x} ai={ai} onDone={refetch} />)}
      </div>
  );
}
function CommentCard({ c, ai, onDone }: { c: Comment; ai: boolean; onDone: () => void }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [priv, setPriv] = useState('');
  const [usePriv, setUsePriv] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [kind, setKind] = useState('');
  const I = PLAT[c.platform].icon;
  async function suggest() {
    setBusy('ai');
    try { const r = await api.post<{ kind: string; public_reply: string; private_message: string }>(`/api/social/comments/${c.id}/suggest`, {}); setText(r.public_reply); setPriv(r.private_message); setUsePriv(!!r.private_message && !c.private_text); setKind(r.kind); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); }
  }
  async function send() {
    setBusy('send');
    try { await api.post(`/api/social/comments/${c.id}/reply`, { text, private_text: usePriv ? priv : '' }); toast('Respuesta enviada'); onDone(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); }
  }
  async function post(path: string, body: any, msg: string) { setBusy(path); try { await api.post(`/api/social/comments/${c.id}/${path}`, body); toast(msg); onDone(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); } }
  const age = (Date.now() - new Date(c.commented_at.replace(' ', 'T') + 'Z').getTime()) / 864e5;
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <span className={clsx('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-stone-100', PLAT[c.platform].cls)}><I className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm"><b>{c.author_name || 'Alguien'}</b> <span className="text-stone-500">· {relTime(c.commented_at)}{c.parent_ext_id ? ' · respuesta en un hilo' : ''}</span>{kind && <Badge className="ml-2" tone={kind === 'spam' || kind === 'queja' ? 'red' : kind === 'interesado' ? 'green' : 'gray'}>{kind}</Badge>}</p>
          <p className="mt-1 whitespace-pre-wrap">{c.text || <i className="text-stone-400">(sin texto: foto o sticker)</i>}</p>
          {(c.post_caption || c.post_link) && <p className="mt-2 flex items-center gap-1.5 truncate text-xs text-stone-500"><Link2 className="size-3 shrink-0" />En: {c.post_link ? <a href={c.post_link} target="_blank" rel="noreferrer" className="truncate underline">{(c.post_caption || 'ver publicación').slice(0, 90)}</a> : <span className="truncate">{c.post_caption?.slice(0, 90)}</span>}</p>}
          {c.reply_text && <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">↳ {c.reply_text}<span className="block text-xs text-emerald-700">{c.replied_by_name || ''} · {fdatetime(c.replied_at)}</span></p>}
          {c.private_text && <p className="mt-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900">🔒 Privado: {c.private_text}</p>}
          {c.status !== 'hidden' && (
            <div className="mt-3 space-y-2">
              <Textarea rows={2} placeholder="Responder en público…" value={text} onChange={(e) => setText(e.target.value)} />
              {!c.private_text && age <= 7 && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={usePriv} onChange={(e) => setUsePriv(e.target.checked)} />También enviarle un mensaje privado</label>}
              {usePriv && <Textarea rows={3} placeholder="Mensaje privado (una sola vez)…" value={priv} onChange={(e) => setPriv(e.target.value)} />}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="primary" icon={<Send className="size-4" />} loading={busy === 'send'} disabled={!text.trim() && !(usePriv && priv.trim())} onClick={send}>Responder</Button>
                {ai && <Button size="sm" icon={<Sparkles className="size-4" />} loading={busy === 'ai'} onClick={suggest}>Sugerir con IA</Button>}
                <Button size="sm" variant="ghost" icon={<EyeOff className="size-4" />} loading={busy === 'hide'} onClick={() => post('hide', { hide: true }, 'Comentario oculto')}>Ocultar</Button>
                {c.status === 'new' ? <Button size="sm" variant="ghost" loading={busy === 'status'} onClick={() => post('status', { status: 'ignored' }, 'Marcado como ignorado')}>Ignorar</Button>
                  : c.status === 'ignored' && <Button size="sm" variant="ghost" onClick={() => post('status', { status: 'new' }, 'Volvió a sin responder')}>Marcar sin responder</Button>}
              </div>
            </div>
          )}
          {c.status === 'hidden' && <Button size="sm" className="mt-3" variant="ghost" icon={<Eye className="size-4" />} loading={busy === 'hide'} onClick={() => post('hide', { hide: false }, 'Comentario visible otra vez')}>Mostrar de nuevo</Button>}
        </div>
      </div>
    </Card>
  );
}

// ===================================================================== connection & settings
function ConnectTab({ status, refetch }: { status: Status; refetch: () => void }) {
  const { user } = useSession();
  const toast = useToast();
  const canEdit = ['admin', 'lo'].includes(user!.role);
  const [s, setS] = useState(status.settings);
  const [busy, setBusy] = useState<string | null>(null);
  async function save() { setBusy('save'); try { await api.put('/api/social/settings', s); toast('Guardado'); refetch(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); } }
  async function subscribe() { setBusy('sub'); try { await api.post('/api/social/subscribe', {}); toast('Página suscrita: los comentarios y mensajes llegarán solos'); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); } }
  const Row = ({ ok, label, value }: { ok: boolean; label: string; value?: React.ReactNode }) => (
    <div className="flex items-center justify-between gap-3 py-2 text-sm"><span>{label}</span><span className={clsx('flex items-center gap-1.5 font-medium', ok ? 'text-emerald-700' : 'text-stone-400')}>{ok ? <Check className="size-4" /> : <X className="size-4" />}{value || (ok ? 'Conectado' : 'Falta')}</span></div>
  );
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-5">
        <Card className="p-5">
          <CardHeader title="Estado de la conexión con Meta" className="mb-2 p-0" />
          <div className="divide-y divide-stone-100">
            <Row ok={!!status.page} label="Página de Facebook" value={status.page?.name} />
            <Row ok={!!status.instagram} label="Instagram profesional" value={status.instagram ? '@' + (status.instagram.username || status.instagram.id) : undefined} />
            <Row ok={status.webhook} label="Webhook (comentarios y mensajes en tiempo real)" />
            <Row ok={/^https:/.test(status.publicUrl)} label="Dirección pública https (para fotos y videos)" value={status.publicUrl.replace(/^https?:\/\//, '')} />
          </div>
          {status.error && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{status.error}</p>}
          {canEdit && status.page && <Button className="mt-3" size="sm" loading={busy === 'sub'} icon={<PlugZap className="size-4" />} onClick={subscribe}>Suscribir la página a comentarios y mensajes</Button>}
        </Card>
        <Card className="p-5">
          <CardHeader title="Ajustes de publicación" className="mb-3 p-0" />
          <div className="space-y-3">
            <Field label="Pie legal" hint="Se agrega al final de cada publicación con el interruptor encendido. {empresa} y {nmls} se llenan con Ajustes → Empresa."><Input value={s.social_footer} disabled={!canEdit} onChange={(e) => setS({ ...s, social_footer: e.target.value })} /></Field>
            <p className="-mt-1 text-xs text-stone-500">Así se ve hoy: <b>{status.footer || '(vacío)'}</b></p>
            <Field label="Hashtags de marca (la IA los incluye siempre)"><Input value={s.social_hashtags} disabled={!canEdit} onChange={(e) => setS({ ...s, social_hashtags: e.target.value })} /></Field>
            <Field label="Hora por defecto al crear en un día"><Input type="time" value={s.social_default_time} disabled={!canEdit} onChange={(e) => setS({ ...s, social_default_time: e.target.value })} /></Field>
            {canEdit && <Button variant="primary" loading={busy === 'save'} onClick={save}>Guardar</Button>}
          </div>
        </Card>
      </div>
      <Card className="p-5 text-sm text-stone-700">
        <CardHeader title="Cómo conectar (una sola vez)" className="mb-3 p-0" />
        <ol className="list-decimal space-y-2 pl-5">
          <li>Instagram debe ser cuenta <b>profesional</b> (empresa o creador) y estar <b>vinculada a tu página de Facebook</b> (Instagram → Configuración → Centro de cuentas).</li>
          <li>En <b>developers.facebook.com</b>, en tu app de Meta (la misma de Messenger y Lead Ads), pide los permisos: <i>pages_manage_posts, pages_read_engagement, pages_manage_engagement, pages_manage_metadata, pages_messaging, instagram_basic, instagram_content_publish, instagram_manage_comments, instagram_manage_messages</i>.</li>
          <li>Genera un <b>token de página de larga duración</b> con esos permisos.</li>
          <li>En <b>Easypanel → tvl-crm → Entorno</b> pon <code>META_PAGE_TOKEN</code>, <code>META_PAGE_ID</code>, <code>META_APP_SECRET</code> y <code>META_VERIFY_TOKEN</code>. <code>META_IG_ID</code> es opcional: el CRM lo encuentra solo. Luego pulsa <b>Implementar</b>.</li>
          <li>En la app de Meta → Webhooks: URL <code className="break-all">{status.webhookUrl}</code> con tu token de verificación. Suscribe <b>Page</b>: <i>feed, messages, leadgen</i> e <b>Instagram</b>: <i>comments, messages</i>.</li>
          <li>Vuelve aquí y pulsa <b>"Suscribir la página a comentarios y mensajes"</b>.</li>
        </ol>
        <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-amber-900">🔒 Los tokens van solo en Easypanel → Entorno. Nunca los pegues en un chat, correo o captura.</p>
      </Card>
    </div>
  );
}

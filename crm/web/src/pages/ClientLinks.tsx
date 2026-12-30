import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Copy, ExternalLink, QrCode, Search, MessageCircle, Mail, Info, UserRound } from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { useBrand } from '../lib/brand';
import { Badge, Card, Input, copyText, useToast } from '../components/ui';
import { PageHeader } from '../components/bits';

type L = { path: string; title: string; when: string; msg: string; tag?: string };
type G = { key: string; title: string; sub: string; items: L[] };
type Ov = { funnels: { slug: string; name: string; active: boolean; partner: boolean; builtin: boolean; title: string }[] };

/** Every public page the team can send, grouped by the kind of client, with when to use it and a ready message. */
const GROUPS: G[] = [
  { key: 'all', title: 'Para cualquier cliente', sub: 'Los que más vas a usar en el día a día.', items: [
    { path: '/apply', title: 'Aplicación para préstamo', when: 'Cuando el cliente ya quiere empezar: llena su aplicación completa y entra al CRM con todos sus datos.', msg: 'Aquí puedes llenar tu aplicación de forma segura (toma unos 10 minutos):' },
    { path: '/agendar', title: 'Agendar una cita', when: 'Para que el cliente escoja día y hora para hablar contigo.', msg: 'Escoge el día y la hora que mejor te funcionen para hablar:' },
    { path: '/calculadora', title: 'Calculadora de pago mensual', when: 'Cuando pregunta “¿cuánto pagaría al mes?”. Él mismo juega con precio e inicial.', msg: 'Con esta calculadora puedes ver un estimado de tu pago mensual:' },
    { path: '/web', title: 'Sitio web', when: 'Para presentarte: servicios, programas, casas en venta y contacto.', msg: 'Te comparto nuestra página para que conozcas cómo te podemos ayudar:' },
    { path: '/tarjeta', title: 'Tarjeta digital', when: 'Tu tarjeta de presentación: llamar, WhatsApp, agendar y guardar tu contacto. Ideal en eventos con el QR.', msg: 'Te dejo mi tarjeta digital, guárdala para cuando la necesites:', tag: 'Nuevo' },
    { path: '/documentos', title: 'Checklist de documentos', when: 'Cuando va a aplicar: escoge su situación y ve la lista exacta de papeles para tener listos.', msg: 'Esta es la lista de documentos que vas a necesitar. Márcalos a medida que los tengas:', tag: 'Nuevo' },
    { path: '/costos-cierre', title: 'Costos de cierre', when: 'Ya tiene una casa en la mira: estimado del efectivo para cerrar, desglosado.', msg: 'Aquí puedes ver cuánto dinero necesitarías aprox. para cerrar tu casa:', tag: 'Nuevo' },
    { path: '/herramientas', title: 'Todas las calculadoras', when: 'Para la bio de Instagram o tu firma de correo: una página con todas las herramientas.', msg: 'Te comparto nuestras calculadoras gratis para comprar con confianza:', tag: 'Nuevo' },
  ] },
  { key: 'first', title: 'Compradores de primera casa', sub: 'Del “¿califico?” al reporte de compra.', items: [
    { path: '/rentar-o-comprar', title: '¿Rentar o comprar?', when: 'Para inquilinos: compara su renta con el pago de una casa y el patrimonio que acumularía.', msg: '¿Te has preguntado si te conviene más comprar que seguir rentando? Mira tus números aquí:', tag: 'Nuevo' },
    { path: '/ayudas-inicial', title: 'Ayudas para el pago inicial', when: 'Cuando dice “no tengo para el inicial”: ve qué programas y ayudas podrían aplicarle.', msg: 'Hay programas que te ayudan con el pago inicial. Mira cuáles podrían aplicarte:', tag: 'Nuevo' },
    { path: '/credito', title: 'Calculadora de crédito', when: 'Crédito bajo o justo: cuánto ahorraría al mes subiendo su puntaje y qué hacer.', msg: 'Mira cuánto te ahorrarías al mes subiendo tu crédito, y cómo hacerlo:', tag: 'Nuevo' },
    { path: '/self-employed', title: 'Negocio propio / 1099', when: 'Emprendedores cuyos impuestos no muestran todo: califica con estados de cuenta.', msg: 'Si tienes negocio propio, puedes calificar con tus estados de cuenta. Calcula para cuánto te alcanza:', tag: 'Nuevo' },
    { path: '/analizador?tipo=home', title: 'Analizador: Casa para vivir', when: 'Ya vio una casa: le dice cuánto pagaría, cuánto necesita para cerrar y el precio máximo según su ingreso.', msg: 'Pon aquí el precio de la casa que te gusta y tu ingreso, y te dice si te queda cómoda:', tag: 'Analizador' },
    { path: '/analizador?tipo=hack', title: 'Analizador: Vive y renta (2-4 unidades)', when: 'Quiere comprar un dúplex o fourplex, vivir en una unidad y rentar las otras.', msg: 'Mira cuánto te ayudaría la renta de las otras unidades a pagar tu casa:', tag: 'Analizador' },
    { path: '/analizador?tipo=livein', title: 'Analizador: Remodela donde vives', when: 'Quiere comprar una casa para arreglar, vivir ahí y venderla con ganancia.', msg: 'Calcula cuánto podrías ganar arreglando la casa donde vas a vivir:', tag: 'Analizador' },
    { path: '/guia', title: 'Guías gratis', when: 'Cliente que todavía está investigando: descarga la guía y entra como lead.', msg: 'Te comparto estas guías gratis para que tomes la mejor decisión:' },
  ] },
  { key: 'inv', title: 'Inversionistas', sub: 'Números de la propiedad antes de hacer la oferta.', items: [
    { path: '/analizador?tipo=dscr', title: 'Analizador: Renta larga (DSCR)', when: 'Va a comprar para rentar todo el año: calcula el DSCR, el flujo mensual y el retorno.', msg: 'Pon los números de la propiedad y te digo si califica con DSCR:', tag: 'Analizador' },
    { path: '/analizador?tipo=str', title: 'Analizador: Airbnb / renta corta', when: 'Renta por noche: ocupación, gastos de limpieza y plataforma, y el flujo real.', msg: 'Calcula los números de tu propiedad para Airbnb:', tag: 'Analizador' },
    { path: '/analizador?tipo=flip', title: 'Analizador: Fix & Flip', when: 'Compra, remodela y vende: ganancia, retorno y cuánto efectivo necesita.', msg: 'Mira la ganancia estimada de tu flip antes de ofertar:', tag: 'Analizador' },
  ] },
  { key: 'owners', title: 'Clientes que ya tienen casa', sub: 'Para refinanciar y mantener la relación.', items: [
    { path: '/equity', title: 'Equity de tu casa', when: 'Dueños de casa: cuánto patrimonio tienen y cuánto podrían sacar con cash-out o HELOC.', msg: 'Calcula cuánto vale tu patrimonio y cuánto dinero podrías sacar de tu casa:', tag: 'Nuevo' },
    { path: '/alerta-tasa', title: 'Alerta de tasa', when: 'Le avisamos cuando la tasa baje lo suficiente para que le convenga refinanciar.', msg: 'Déjame tus datos y te aviso cuando la tasa baje lo suficiente para que te convenga refinanciar:' },
  ] },
];

const PERSONAL = [
  { title: 'Portal del cliente (documentos, firma y avance)', where: 'Pipeline o Clientes → abre el préstamo → botón “Link del portal”.' },
  { title: 'Link de referidos del cliente', where: 'Crecimiento → Referidos: cada cliente tiene su link para recomendarte.' },
  { title: 'Portal del Realtor', where: 'Aliados → botón “Copiar link de su portal” en la tarjeta del Realtor.' },
  { title: 'Promocionar una casa en venta', where: 'Panel de la web → Homes → botón “Promocionar” en la tarjeta de la casa.' },
  { title: 'Analizador ya lleno con los números del cliente', where: 'Calculadoras → Analizador de propiedades → “Copiar link con estos números”.' },
];

export default function ClientLinks() {
  const toast = useToast();
  const brand = useBrand();
  const { user } = useSession();
  const [q, setQ] = useState('');
  const { data: ov } = useQuery<Ov>({ queryKey: ['funnels'], queryFn: () => api.get('/api/funnels') });
  const { data: info } = useQuery<{ origin: string }>({ queryKey: ['links-origin'], queryFn: () => api.get('/api/links') });
  const origin = (info?.origin || location.origin).replace(/\/$/, '');
  const groups = useMemo(() => {
    const funnels: G = { key: 'funnels', title: 'Embudos (para anuncios y redes)', sub: 'Páginas con formulario: el lead entra solo al CRM con su seguimiento automático. Se editan en Embudos.',
      items: (ov?.funnels || []).filter((f) => f.active && !f.partner).map((f) => ({ path: `/f/${f.slug}`, title: f.name, when: f.title, msg: 'Descubre en 2 minutos para cuánto calificas:', tag: f.builtin ? undefined : 'Propio' })) };
    const realtor: L[] = (ov?.funnels || []).filter((f) => f.active && f.partner).map((f) => ({ path: `/f/${f.slug}`, title: f.name, when: 'Para Realtors y aliados que quieren trabajar contigo.', msg: 'Si te interesa que trabajemos juntos con tus clientes, regístrate aquí:' }));
    const all: G[] = [...GROUPS.slice(0, 3), funnels, GROUPS[3], ...(realtor.length ? [{ key: 'partners', title: 'Realtors y aliados', sub: 'Para crecer tu red de referidos.', items: realtor }] : [])];
    const s = q.trim().toLowerCase();
    return all.map((g) => ({ ...g, items: g.items.filter((i) => !s || `${i.title} ${i.when} ${i.path}`.toLowerCase().includes(s)) })).filter((g) => g.items.length);
  }, [ov, q]);
  const first = (user?.name || '').split(' ')[0];
  const text = (l: L) => `${l.msg}\n${origin}${l.path}\n\n${first ? `${first} · ` : ''}${brand.company}`;
  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader title="Links para clientes" subtitle="Todos los links que puedes mandar, cuándo usar cada uno y un mensaje listo para WhatsApp, email o redes." />
      <div className="mb-6 grid gap-3 md:grid-cols-[1fr_auto]">
        <div className="relative"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" /><Input className="pl-9" placeholder="Buscar: airbnb, refinanciar, cita, aplicación…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="flex items-center gap-2 rounded-xl bg-sky-50 px-4 py-2 text-sm text-sky-900"><Info className="size-4 shrink-0" />Todo lo que el cliente llena entra solo al CRM como lead.</div>
      </div>
      <div className="space-y-8">
        {groups.map((g) => (
          <section key={g.key}>
            <h2 className="font-display text-lg font-bold text-ink-950">{g.title}</h2>
            <p className="mb-3 text-sm text-stone-500">{g.sub}</p>
            <div className="grid gap-3 md:grid-cols-2">
              {g.items.map((l) => {
                const url = `${origin}${l.path}`;
                return (
                  <Card key={l.path} className="flex flex-col p-4">
                    <div className="flex flex-wrap items-center gap-2 font-bold text-ink-950">{l.title}{l.tag && <Badge tone="gold">{l.tag}</Badge>}</div>
                    <p className="mt-1 flex-1 text-sm text-stone-600">{l.when}</p>
                    <div className="mt-3 flex items-center gap-1 rounded-lg bg-stone-50 py-1 pr-1 pl-3 text-xs text-stone-600 ring-1 ring-stone-200">
                      <span className="min-w-0 flex-1 truncate">{url}</span>
                      <button onClick={() => copyText(url, toast)} className="rounded-md p-1.5 hover:bg-white" aria-label={`Copiar link de ${l.title}`}><Copy className="size-4" /></button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-sm">
                      <a href={`https://wa.me/?text=${encodeURIComponent(text(l))}`} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1f9e55] px-3 font-semibold text-white hover:brightness-110"><MessageCircle className="size-4" />WhatsApp</a>
                      <button onClick={() => copyText(text(l), toast)} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-semibold ring-1 ring-stone-200 hover:bg-stone-50"><Copy className="size-4" />Mensaje</button>
                      <a href={`mailto:?subject=${encodeURIComponent(l.title)}&body=${encodeURIComponent(text(l))}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-semibold ring-1 ring-stone-200 hover:bg-stone-50"><Mail className="size-4" />Email</a>
                      <a href={`/api/links/qr?path=${encodeURIComponent(l.path)}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-semibold ring-1 ring-stone-200 hover:bg-stone-50"><QrCode className="size-4" />QR</a>
                      <a href={l.path} target="_blank" rel="noreferrer" title="Ver la página" aria-label={`Ver ${l.title}`} className="inline-flex size-8 items-center justify-center rounded-lg text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"><ExternalLink className="size-4" /></a>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        ))}
        {!q && <section>
          <h2 className="font-display text-lg font-bold text-ink-950">Links personales de cada cliente</h2>
          <p className="mb-3 text-sm text-stone-500">Estos son únicos para cada persona, por eso se copian desde su ficha:</p>
          <Card className="divide-y divide-stone-100">{PERSONAL.map((p) => (
            <div key={p.title} className="flex gap-3 p-4"><UserRound className="mt-0.5 size-5 shrink-0 text-gold-600" /><div><div className="font-semibold text-ink-950">{p.title}</div><div className="text-sm text-stone-600">{p.where}</div></div></div>
          ))}</Card>
        </section>}
      </div>
    </div>
  );
}

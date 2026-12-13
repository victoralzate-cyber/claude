import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowDown, ArrowUp, Eye, EyeOff, Lock, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { Badge, Button, Card, Field, Input, Modal, PageLoader, Select, useToast } from './ui';
import { Automations } from '../pages/Settings';

type LS = { key: string; name: string; hidden?: boolean; base?: boolean; loans: number; automations: number; original: string | null };

// Editor for the mortgage ("Hipotecas") pipeline: rename, hide, reorder and add own stages.
// The 11 base stages can't be deleted (portal, TRID, reports and messages rely on them), only hidden.
export default function LoanStagesEditor() {
  const qc = useQueryClient(); const toast = useToast();
  const { data, refetch } = useQuery<{ stages: LS[] }>({ queryKey: ['loan-stages'], queryFn: () => api.get('/api/loan-stages') });
  const [list, setList] = useState<LS[] | null>(null);
  const [newName, setNewName] = useState('');
  const [del, setDel] = useState<{ s: LS; to: string } | null>(null);
  useEffect(() => { if (data) setList(null); }, [data]);
  if (!data) return <PageLoader />;
  const rows = list ?? data.stages;
  const dirty = !!list;
  const after = () => { qc.invalidateQueries({ queryKey: ['meta'] }); qc.invalidateQueries({ queryKey: ['loans'] }); qc.invalidateQueries({ queryKey: ['automations'] }); refetch(); };
  const save = async (stages = rows, msg = 'Etapas guardadas') => {
    try { await api.put('/api/loan-stages', { stages: stages.map(({ key, name, hidden }) => ({ key, name, hidden })) }); toast(msg); after(); }
    catch (e: any) { toast(e.message, 'error'); }
  };
  const upd = (i: number, patch: Partial<LS>) => setList(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const fixed = (k: string) => k === 'lead' || k === 'closed';
  const move = (i: number, d: -1 | 1) => { const j = i + d; if (fixed(rows[i].key) || j <= 0 || j >= rows.length - 1) return; const n = [...rows]; [n[i], n[j]] = [n[j], n[i]]; setList(n); };
  const add = () => { if (!newName.trim()) return; const n = [...rows]; n.splice(n.length - 1, 0, { key: 'new', name: newName.trim(), loans: 0, automations: 0, original: null, base: false }); setNewName(''); save(n, 'Etapa agregada'); };
  return (
    <div className="min-w-0 space-y-4">
      <Card className="p-4">
        <div className="font-semibold">🏠 Pipeline de Hipotecas</div>
        <p className="mt-1 text-sm text-stone-500">Cambia nombres, ordena, oculta etapas que no uses o agrega etapas propias (ej. “Esperando avalúo”, “Docs de la LLC”). Las 11 etapas originales no se borran porque el portal del cliente, TRID, los reportes y los mensajes dependen de ellas: si no las usas, ocúltalas.</p>
      </Card>
      <Card>
        <ul className="divide-y divide-stone-100">
          {rows.map((s, i) => (
            <li key={s.key + i} className={clsx('flex flex-wrap items-center gap-2 px-4 py-2.5', s.hidden && 'bg-stone-50')}>
              <span className="w-5 text-xs font-semibold text-stone-400">{i + 1}</span>
              <Input value={s.name} onChange={(e) => upd(i, { name: e.target.value })} className={clsx('h-9 max-w-[260px] font-semibold', s.hidden && 'text-stone-400 line-through')} aria-label="Nombre de la etapa" />
              {s.base === false ? <Badge tone="gold">Propia</Badge> : s.original && s.original !== s.name ? <span className="text-xs text-stone-400">(original: {s.original})</span> : null}
              {s.hidden && <Badge tone="gray">Oculta</Badge>}
              <span className="text-xs text-stone-500">{s.loans ? `${s.loans} préstamo(s)` : ''}{s.automations ? ` · ⚡${s.automations}` : ''}</span>
              <div className="flex-1" />
              {fixed(s.key) ? <span className="flex items-center gap-1 text-xs text-stone-400"><Lock className="size-3.5" />{s.key === 'lead' ? 'Siempre primera' : 'Siempre última'}</span> : <>
                <button className="rounded p-1.5 text-stone-400 hover:bg-stone-100 disabled:opacity-30" disabled={i <= 1} onClick={() => move(i, -1)} aria-label="Subir"><ArrowUp className="size-4" /></button>
                <button className="rounded p-1.5 text-stone-400 hover:bg-stone-100 disabled:opacity-30" disabled={i >= rows.length - 2} onClick={() => move(i, 1)} aria-label="Bajar"><ArrowDown className="size-4" /></button>
                <button className="rounded p-1.5 text-stone-400 hover:bg-stone-100" title={s.hidden ? 'Mostrar' : 'Ocultar'} aria-label={s.hidden ? 'Mostrar' : 'Ocultar'} onClick={() => upd(i, { hidden: !s.hidden })}>{s.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
                {s.base === false && <button className="rounded p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600" aria-label="Borrar etapa" onClick={() => setDel({ s, to: rows[i - 1]?.key || 'lead' })}><Trash2 className="size-4" /></button>}
              </>}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 px-4 py-3">
          <Input placeholder="Nombre de la nueva etapa" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} className="max-w-xs" />
          <Button icon={<Plus className="size-4" />} onClick={add} disabled={dirty}>Agregar etapa</Button>
          <div className="flex-1" />
          {dirty && <><Button icon={<RotateCcw className="size-4" />} onClick={() => setList(null)}>Deshacer</Button><Button variant="primary" onClick={() => save()}>Guardar cambios</Button></>}
        </div>
        <p className="border-t border-stone-100 px-4 py-2 text-xs text-stone-500">La etapa nueva se agrega antes de “Cerrado”; luego súbela con las flechas. En el portal, el cliente ve el mismo paso que la etapa anterior.</p>
      </Card>
      <Automations canEdit />
      <Modal open={!!del} onClose={() => setDel(null)} title={`Borrar la etapa “${del?.s.name}”`} size="sm" footer={<><Button onClick={() => setDel(null)}>Cancelar</Button><Button variant="danger" onClick={async () => {
        try { await api.post(`/api/loan-stages/${del!.s.key}/delete`, { move_to: del!.to }); toast('Etapa borrada'); setDel(null); after(); } catch (e: any) { toast(e.message, 'error'); }
      }}>Borrar</Button></>}>
        {del && <div className="space-y-3 text-sm">
          <p>Se borran también sus automatizaciones.{del.s.loans ? ` Tiene ${del.s.loans} préstamo(s) activo(s).` : ''}</p>
          <Field label="Sus préstamos pasan a"><Select value={del.to} onChange={(e) => setDel({ ...del, to: e.target.value })}>{rows.filter((r) => r.key !== del.s.key && r.key !== 'new').map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}</Select></Field>
        </div>}
      </Modal>
    </div>
  );
}

export const money = (n?: number | null, compact = false) => {
  if (n === null || n === undefined || isNaN(Number(n))) return '—';
  if (compact && Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(n >= 1e7 ? 0 : 2).replace(/\.?0+$/, '') + 'M';
  if (compact && Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
  return '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
};
export const pct = (n?: number | null, d = 1) => (n === null || n === undefined || isNaN(n) ? '—' : n.toFixed(d) + '%');
export const num = (n?: number | null) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('en-US'));

/** Local date as YYYY-MM-DD (never toISOString, which is UTC). */
export const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const addDaysStr = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export const fdate = (s?: string | null, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  if (!s) return '—';
  const d = s.length === 10 ? new Date(s + 'T12:00:00') : new Date(s.replace(' ', 'T') + (s.includes('Z') || s.includes('+') ? '' : 'Z'));
  return isNaN(d.getTime()) ? s : d.toLocaleDateString('es-US', opts);
};
export const fdatetime = (s?: string | null) => {
  if (!s) return '—';
  const d = new Date(s.replace(' ', 'T') + (s.includes('Z') || s.includes('+') ? '' : 'Z'));
  return d.toLocaleString('es-US', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};
export const relTime = (s?: string | null) => {
  if (!s) return '';
  const d = new Date(s.replace(' ', 'T') + (s.includes('Z') || s.includes('+') ? '' : 'Z'));
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'ahora';
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  if (diff < 86400 * 30) return `hace ${Math.floor(diff / 86400)} d`;
  return fdate(s);
};
export const daysUntil = (s?: string | null) => {
  if (!s) return null;
  const t = new Date(s + 'T12:00:00').getTime(), n = new Date(todayStr() + 'T12:00:00').getTime();
  return Math.round((t - n) / 864e5);
};
export const fullName = (o: { first_name?: string; last_name?: string } | null | undefined) => `${o?.first_name ?? ''} ${o?.last_name ?? ''}`.trim();
export const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const fileSize = (b: number) => (b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');
export const phoneDigits = (p?: string | null) => (p || '').replace(/\D/g, '');
export const waLink = (p?: string | null, text = '') => {
  const d = phoneDigits(p);
  if (!d) return null;
  return `https://wa.me/${d.length === 10 ? '1' + d : d}${text ? '?text=' + encodeURIComponent(text) : ''}`;
};
export const formatPhone = (p?: string | null) => {
  const d = phoneDigits(p);
  if (d.length === 10) return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  if (d.length === 11 && d[0] === '1') return `+1 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}`;
  return p || '';
};
export const fmtTime = (hm?: string | null) => {
  if (!hm) return '';
  const [h, m] = hm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

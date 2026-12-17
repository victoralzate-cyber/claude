import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';

/** White label: the brand set in Ajustes → Marca (public subset, also used on public pages). */
export type Brand = {
  company: string; advisor: string; short: string; advisorNmls: string; partner: string; partnerNmls: string;
  tagline: string; phone: string; email: string; website: string; address: string; theme: string;
  modules: { realestate: boolean; social: boolean; web: boolean; investor: boolean }; v?: string;
};
const FALLBACK: Brand = {
  company: '', advisor: '', short: '', advisorNmls: '', partner: '', partnerNmls: '', tagline: '', phone: '', email: '', website: '', address: '', theme: 'gold',
  modules: { realestate: true, social: true, web: true, investor: true },
};

export function useBrand(): Brand {
  const q = useQuery<Brand>({ queryKey: ['brand'], queryFn: () => api.get('/api/public/brand'), staleTime: 5 * 60e3 });
  return q.data || FALLBACK;
}

/** "Empresa · NMLS #… · Socio NMLS #… · Equal Housing Opportunity" (compliance footer). */
export function brandLine(b: Brand, ehl = true) {
  const parts = [b.company + (b.advisorNmls ? ` · NMLS #${b.advisorNmls}` : '')];
  if (b.partner) parts.push(`${b.partner}${b.partnerNmls ? ` NMLS #${b.partnerNmls}` : ''}`);
  if (ehl) parts.push('Equal Housing Opportunity');
  return parts.filter(Boolean).join(' · ');
}

/** Applies the brand color to the whole app (the server also sets it on first paint). */
export function BrandTheme() {
  const b = useBrand();
  useEffect(() => { if (b.company) document.documentElement.dataset.theme = b.theme || 'gold'; }, [b.company, b.theme]);
  return null;
}

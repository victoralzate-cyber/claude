import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { idleFor, api } from './api';
import type { Meta, User } from './types';

type Ctx = { user: User | null; setUser: (u: User | null) => void; loading: boolean; logout: () => Promise<void> };
const SessionCtx = createContext<Ctx>({ user: null, setUser: () => {}, loading: true, logout: async () => {} });
export const useSession = () => useContext(SessionCtx);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [idle, setIdle] = useState(0);
  const qc = useQueryClient();
  // Closes the session after the minutes set in Ajustes → Seguridad without using the CRM (the server enforces it too).
  useEffect(() => { if (user?.id) api.get('/api/auth/me').then((r) => setIdle(r.idle_minutes || 0)).catch(() => {}); }, [user?.id]);
  useEffect(() => {
    if (!user || !idle) return;
    const t = setInterval(() => {
      if (idleFor() > idle * 60e3) { sessionStorage.setItem('tvl_idle', '1'); api.post('/api/auth/logout').catch(() => {}).finally(() => { qc.clear(); setUser(null); }); }
    }, 20e3);
    return () => clearInterval(t);
  }, [user, idle, qc]);
  useEffect(() => {
    api.get('/api/auth/me').then((r) => setUser(r.user)).catch(() => setUser(null)).finally(() => setLoading(false));
    const h = () => { setUser(null); qc.clear(); };
    window.addEventListener('tvl:unauthorized', h);
    return () => window.removeEventListener('tvl:unauthorized', h);
  }, [qc]);
  const logout = async () => { await api.post('/api/auth/logout').catch(() => {}); qc.clear(); setUser(null); };
  return <SessionCtx.Provider value={{ user, setUser, loading, logout }}>{children}</SessionCtx.Provider>;
}

export function useMeta() {
  const q = useQuery<Meta>({ queryKey: ['meta'], queryFn: () => api.get('/api/meta'), staleTime: 5 * 60e3 });
  return q.data;
}
export const stageName = (meta: Meta | undefined, key: string) => meta?.stages.find((s) => s.key === key)?.name ?? key;
export const programName = (meta: Meta | undefined, key: string) => meta?.programs[key]?.name ?? key;

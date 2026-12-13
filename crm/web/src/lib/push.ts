import { api } from './api';

// Web push for the CRM (the service worker lives in /sw.js). Works in Chrome / Edge / Firefox / Android,
// and on iPhone (iOS 16.4+) once the CRM is added to the home screen.
export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const pushState = (): NotificationPermission | 'unsupported' => (pushSupported() ? Notification.permission : 'unsupported');

const b64ToBytes = (b64: string) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

export async function registerSw() {
  if (!('serviceWorker' in navigator)) return null;
  try { return await navigator.serviceWorker.register('/sw.js', { scope: '/' }); } catch { return null; }
}

export async function enablePush() {
  if (!pushSupported()) throw new Error('Este navegador no permite notificaciones');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('No diste permiso para las notificaciones');
  const reg = (await registerSw()) || (await navigator.serviceWorker.ready);
  const { key } = await api.get<{ key: string }>('/api/push/key');
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
  await api.post('/api/push/subscribe', sub.toJSON());
  return true;
}

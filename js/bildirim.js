// Telefon bildirimleri (Web Push): abonelik Firebase'de uyg/push/<id> altında durur, bildirimi kombi ünitesi gönderir.
import { yaz, sil, kombiyeGonder } from './db.js';

const ACIK = 'BJ4Plr8EJDB3KuQtSte1VZzSchUAm67d_idIXRqC9RjlcfihW3SwcQBd_HNmTGpci4moVt5nv1qfJsh5BNYrnn0';
const bayt = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const kimlik = async (u) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(u)))].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('');
const kaydet = async (a) => yaz(`uyg/push/${await kimlik(a.endpoint)}`, { u: a.endpoint, p: b64u(a.getKey('p256dh')), a: b64u(a.getKey('auth')), ts: Date.now() });

export const destek = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const abone = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();
export const bildirimAcik = async () => destek() && Notification.permission === 'granted' && !!(await abone());

async function aboneOl() {
  const pm = (await navigator.serviceWorker.ready).pushManager;
  let a = await pm.getSubscription();
  if (a && b64u(a.options.applicationServerKey) !== ACIK) { await a.unsubscribe(); a = null; }
  a ||= await pm.subscribe({ userVisibleOnly: true, applicationServerKey: bayt(ACIK) });
  await kaydet(a);
}
export async function bildirimAc() {
  if (!destek()) throw new Error('Bu tarayıcı bildirimi desteklemiyor');
  if (await Notification.requestPermission() !== 'granted') throw new Error('Bildirim izni verilmedi');
  await aboneOl();
  await kombiyeGonder('ayar', { bildirim: '1' });            // ünite onay bildirimi gönderir
}
export async function bildirimKapat() {
  const a = await abone(); if (!a) return;
  await sil(`uyg/push/${await kimlik(a.endpoint)}`).catch(() => {});
  await a.unsubscribe();
}
// Açılışta: tarayıcı aboneliği yenilediyse kaydı tazele
export async function bildirimTazele() { try { if (await bildirimAcik()) await aboneOl(); } catch { /* sonraki açılışta */ } }

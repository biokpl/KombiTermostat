// Firebase Realtime Database: REST + canlı akış (EventSource). Kimlik jetonu her isteğe eklenir.
import { firebaseConfig } from './firebase-config.js';
import { jeton } from './auth.js';

const DB = firebaseConfig.databaseURL.replace(/\/$/, '');
const url = (yol, t, q = '') => `${DB}/${yol}.json?auth=${encodeURIComponent(t || '')}${q}`;

export class YetkiYok extends Error {}

async function istekAt(yontem, yol, veri, q = '') {
  const t = await jeton();
  const r = await fetch(url(yol, t, q), {
    method: yontem,
    headers: veri !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: veri !== undefined ? JSON.stringify(veri) : undefined,
  });
  if (r.status === 401 || r.status === 403) throw new YetkiYok('Yetki yok');
  if (!r.ok) throw new Error(`Veritabanı hatası (${r.status})`);
  return r.json();
}

export const oku = (yol, q) => istekAt('GET', yol, undefined, q);
export const yaz = (yol, veri) => istekAt('PUT', yol, veri);
export const sil = (yol) => istekAt('DELETE', yol);

// Kombi ünitesine istek: 'istek' altına eklenir, ünite ~10 sn içinde uygular ve siler
export const kombiyeGonder = (t, veri = {}) => istekAt('POST', 'istek', { ...veri, t, ts: { '.sv': 'timestamp' } });

// Canlı dinleme: yol değişince cb(tümVeri). Jeton süresi dolunca kendini yeniler.
export function dinle(yol, cb, onHata) {
  let es = null, veri = null, kapali = false, bekle = 1000, sira = 0;
  const uygula = (p, d) => {
    const parca = p.split('/').filter(Boolean);
    if (!parca.length) { veri = d; return; }
    veri = veri && typeof veri === 'object' ? structuredClone(veri) : {};
    let o = veri;
    parca.slice(0, -1).forEach((k) => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; });
    if (d === null) delete o[parca.at(-1)]; else o[parca.at(-1)] = d;
  };
  const ac = async () => {
    if (kapali) return;
    const ben = ++sira, t = await jeton();
    if (kapali || ben !== sira) return;                      // beklerken kapandı ya da yeniden istendi
    es = new EventSource(url(yol, t));
    es.addEventListener('put', (e) => { try { const { path, data } = JSON.parse(e.data); uygula(path, data); bekle = 1000; cb(veri); } catch {} });
    es.addEventListener('patch', (e) => {
      try { const { path, data } = JSON.parse(e.data); for (const [k, v] of Object.entries(data || {})) uygula(`${path.replace(/\/$/, '')}/${k}`, v); cb(veri); } catch {}
    });
    const yeniden = () => { es?.close(); if (!kapali) setTimeout(ac, bekle); bekle = Math.min(bekle * 2, 30000); };
    es.addEventListener('auth_revoked', yeniden);
    es.addEventListener('cancel', () => { onHata?.(new YetkiYok('Yetki yok')); es.close(); });
    es.onerror = () => { onHata?.(new Error('Bağlantı koptu')); yeniden(); };
  };
  ac();
  return { kapat() { kapali = true; es?.close(); }, yenile() { es?.close(); ac(); } };
}

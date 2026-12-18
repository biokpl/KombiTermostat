// Ortak arayüz yardımcıları
export const $ = (s, k = document) => k.querySelector(s);
export const $$ = (s, k = document) => [...k.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sayiTR = (v, n = 1) => v == null || !Number.isFinite(v) ? '–' : v.toLocaleString('tr-TR', { minimumFractionDigits: n, maximumFractionDigits: n });
export const derece = (v) => v == null ? '–' : sayiTR(v / 100, 1);   // 0,01 °C → "21,5"
export const sure = (sn) => sn == null ? '–' : sn < 90 ? `${Math.round(sn)} sn` : sn < 5400 ? `${Math.round(sn / 60)} dk` : sn < 172800 ? `${Math.round(sn / 3600)} sa` : `${Math.round(sn / 86400)} gün`;
export const dakika = (m) => m == null ? '–' : m < 60 ? `${m} dk` : `${Math.floor(m / 60)} sa ${m % 60} dk`;

export function toast(t, ms = 2400) {
  const e = $('#toast'); e.textContent = t; e.classList.add('on');
  clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), ms);
}

export function sayfaAc(html, kurulum) {
  sayfaKapat();
  const p = document.createElement('div');
  p.className = 'perde'; p.id = 'perde';
  p.innerHTML = `<div class="sayfa">${html}</div>`;
  p.addEventListener('click', (e) => { if (e.target === p) sayfaKapat(); });
  document.body.append(p);
  kurulum?.(p.firstElementChild);
  return p.firstElementChild;
}
export const sayfaKapat = () => $('#perde')?.remove();

const IK = {
  pano: '<path d="M12 3a9 9 0 1 0 9 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 12l5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
  program: '<rect x="3.5" y="5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  gaz: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.4 1.3-3.9 2.4-5 .2 1.6.9 2.6 2 3 .3-3-.5-5.4.6-8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  ayarlar: '<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  kamera: '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/>',
  arti: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  sil: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  alev: '<path d="M12 2c1.2 4 6 6 6 11.5a6 6 0 0 1-12 0c0-2.8 1.5-4.6 2.8-5.8.2 1.9 1 3 2.3 3.5.4-3.6-.6-6.4.9-9.2z" fill="currentColor"/>',
};
export const ikon = (ad, boy = 20) => `<svg viewBox="0 0 24 24" width="${boy}" height="${boy}" aria-hidden="true">${IK[ad] || ''}</svg>`;

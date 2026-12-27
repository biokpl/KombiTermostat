// Ortak arayüz yardımcıları ve simge takımı
// Kaydırma sürüyor mu? Sürerken sayfa baştan çizilmez ve kadranın arkasındaki sahne durur; bitince bekleyen işler yapılır.
let parmak = false, kaydi = 0, kSayac = 0; const kBekleyen = new Map();
export const kayiyor = () => parmak || performance.now() - kaydi < 160;
export function kayincaYap(ad, is) { kBekleyen.set(ad, is); kBak(); }
function kBak() {
  clearTimeout(kSayac); if (!kBekleyen.size) return;
  if (kayiyor()) { kSayac = setTimeout(kBak, 170); return; }
  const l = [...kBekleyen.values()]; kBekleyen.clear(); l.forEach((f) => f());
}
addEventListener('scroll', () => { kaydi = performance.now(); }, { passive: true });
addEventListener('touchmove', () => { parmak = true; }, { passive: true });
for (const o of ['touchend', 'touchcancel']) addEventListener(o, (e) => { if (!e.touches.length) { if (parmak) kaydi = performance.now(); parmak = false; } }, { passive: true });

export const $ = (s, k = document) => k.querySelector(s);
export const $$ = (s, k = document) => [...k.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sayiTR = (v, n = 1) => v == null || !Number.isFinite(v) ? '–' : v.toLocaleString('tr-TR', { minimumFractionDigits: n, maximumFractionDigits: n });
export const derece = (v) => v == null ? '–' : sayiTR(v / 100, 1);   // 0,01 °C → "21,5"
export const sure = (sn) => sn == null ? '–' : sn < 90 ? `${Math.round(sn)} sn` : sn < 5400 ? `${Math.round(sn / 60)} dk` : sn < 172800 ? `${Math.round(sn / 3600)} sa` : `${Math.round(sn / 86400)} gün`;
export const dakika = (m) => m == null ? '–' : m < 60 ? `${Math.round(m)} dk` : `${Math.floor(m / 60)} sa${m % 60 ? ` ${Math.round(m % 60)} dk` : ''}`;
export const saatDk = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

export function toast(t, ms = 2400) {
  const e = $('#toast'); if (!e) return;
  e.textContent = t; e.classList.add('on');
  clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), ms);
}

// Alt sayfa: × düğmesi, aşağı çekme, dışına dokunma, telefonun geri tuşu ve Esc ile kapanır
let geriBekle = false;
export function sayfaAc(html, kurulum) {
  $('#perde')?.remove();
  const p = document.createElement('div');
  p.className = 'perde'; p.id = 'perde';
  p.innerHTML = `<div class="sayfa" role="dialog" aria-modal="true"><div class="sayfa-ust"><i class="tutamak"></i><button class="sayfa-x" aria-label="Kapat">${ikon('kapat', 20)}</button></div>${html}</div>`;
  const s = p.firstElementChild, ust = s.firstElementChild;
  p.addEventListener('click', (e) => { if (e.target === p) sayfaKapat(); });
  ust.lastElementChild.onclick = sayfaKapat;
  let y0 = null, dy = 0;
  ust.onpointerdown = (e) => { if (e.pointerType === 'touch' || e.target.closest('.sayfa-x')) return; y0 = e.clientY; dy = 0; ust.setPointerCapture(e.pointerId); s.style.transition = 'none'; };
  ust.onpointermove = (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); s.style.transform = `translateY(${dy}px)`; };
  const birak = (hizli) => {
    if (y0 == null) return;
    y0 = null; s.style.transition = '';
    if (dy > 80 || (hizli === true && dy > 25)) { s.style.transform = 'translateY(100%)'; setTimeout(() => { if ($('#perde') === p) sayfaKapat(); }, 180); }
    else s.style.transform = '';
  };
  ust.onpointerup = birak; ust.onpointercancel = birak;
  // Parmakla: sayfa en üstteyken herhangi bir yerinden aşağı çekilince iner (sürgü ve yazı kutuları hariç)
  let dok = null;                                                  // { x, y, t, cek: karar verilmedi null | çekiyor true | kaydırma false }
  s.addEventListener('touchstart', (e) => {
    const engel = e.touches.length > 1 || e.target.closest('input,select,textarea,.sayfa-x');
    if (dok?.cek) birak();
    dok = engel ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), cek: null };
  }, { passive: true });
  s.addEventListener('touchmove', (e) => {
    if (!dok || dok.cek === false) return;
    const ay = e.touches[0].clientY - dok.y, ax = Math.abs(e.touches[0].clientX - dok.x);
    if (dok.cek == null) {
      if (!ay && !ax) return;
      dok.cek = ay > ax && (s.scrollTop <= 0 || !!e.target.closest('.sayfa-ust'));
      if (!dok.cek) return;
      y0 = dok.y; s.style.transition = 'none';
    }
    if (e.cancelable) e.preventDefault();
    dy = Math.max(0, ay); s.style.transform = `translateY(${dy}px)`;
  }, { passive: false });
  const dokBitti = () => { if (dok?.cek) birak(Date.now() - dok.t < 250); dok = null; };
  s.addEventListener('touchend', dokBitti); s.addEventListener('touchcancel', dokBitti);
  document.body.append(p);
  document.documentElement.classList.add('kilit');                 // arkadaki ekran kaymasın
  if (!history.state?.sayfa) history.pushState({ sayfa: 1 }, '');
  requestAnimationFrame(() => p.classList.add('ac'));
  kurulum?.(s);
  return s;
}
export function sayfaKapat() {
  const p = $('#perde'); if (!p) return;
  p.remove(); document.documentElement.classList.remove('kilit');
  setTimeout(() => { if (!$('#perde') && history.state?.sayfa && !geriBekle) { geriBekle = true; history.back(); } });   // yerine yeni sayfa açıldıysa geçmişe dokunma
}
addEventListener('popstate', () => {
  if (geriBekle) { geriBekle = false; if ($('#perde')) history.pushState({ sayfa: 1 }, ''); return; }
  sayfaKapat();
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') sayfaKapat(); });

// Simgeler: 24×24, 1,8 çizgi, yuvarlak uçlar (tek elden, aynı dil)
const C = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const IK = {
  pano: `<path ${C} d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>`,
  program: `<rect ${C} x="3.5" y="5" width="17" height="15" rx="3"/><path ${C} d="M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>`,
  rapor: `<path ${C} d="M4 20h16M7 16v-5M12 16V7M17 16v-8"/>`,
  gaz: `<path ${C} d="M12 3c.8 3.2 5 5.3 5 10a5 5 0 0 1-10 0c0-2.3 1.2-3.8 2.3-4.9.3 1.5 1 2.4 2 2.8.4-2.9-.4-5.3.7-7.9z"/>`,
  ayarlar: `<path ${C} d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle ${C} cx="16" cy="7" r="2"/><circle ${C} cx="10" cy="17" r="2"/>`,
  alev: '<path fill="currentColor" d="M12 2c1.2 4 6 6 6 11.5a6 6 0 0 1-12 0c0-2.8 1.5-4.6 2.8-5.8.2 1.9 1 3 2.3 3.5.4-3.6-.6-6.4.9-9.2z"/>',
  alevC: `<path ${C} d="M12 3c1 3.5 5.5 5.5 5.5 10.3a5.5 5.5 0 0 1-11 0c0-2.6 1.4-4.2 2.6-5.3.2 1.7.9 2.8 2.1 3.2.4-3.3-.5-5.9.8-8.2z"/>`,
  takvim: `<rect ${C} x="4" y="5.5" width="16" height="14" rx="3"/><path ${C} d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><path ${C} d="m9.5 14.5 1.8 1.8 3.4-3.6"/>`,
  termometre: `<path ${C} d="M10 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0z"/><path ${C} d="M12 9v6"/>`,
  bavul: `<rect ${C} x="4" y="7.5" width="16" height="12" rx="2.5"/><path ${C} d="M9 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5v2M9 11v5M15 11v5"/>`,
  guc: `<path ${C} d="M12 3.5v8M7.2 6.6a7 7 0 1 0 9.6 0"/>`,
  yaprak: `<path ${C} d="M5 19c0-8 5-13 14-14-.5 9-5.5 14-13 14z"/><path ${C} d="M5 19c3-4 6-6.5 9-8"/>`,
  ay: `<path ${C} d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>`,
  gunes: `<circle ${C} cx="12" cy="12" r="4"/><path ${C} d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>`,
  parcali: `<path ${C} d="M8 5.5v-1M3.8 9.5h-1M4.8 6.3l-.7-.7M11.2 6.3l.7-.7"/><path ${C} d="M5.6 11.3A3.5 3.5 0 0 1 11.6 8"/><path ${C} d="M8.5 19.5h9a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.3A2.9 2.9 0 0 0 8.5 19.5z"/>`,
  bulut: `<path ${C} d="M7.5 18.5h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.4 1.6A3.3 3.3 0 0 0 7.5 18.5z"/>`,
  yagmur: `<path ${C} d="M7.5 15h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.4 1.6A3.3 3.3 0 0 0 7.5 15z"/><path ${C} d="m9 18-1 2.5M13 18l-1 2.5M17 18l-1 2.5"/>`,
  kar: `<path ${C} d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path ${C} d="m9.5 4.5 2.5 2 2.5-2M9.5 19.5l2.5-2 2.5 2"/>`,
  sis: `<path ${C} d="M4 9h16M6 13h12M4 17h16"/>`,
  simsek: `<path ${C} d="M7.5 14h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.4 1.6A3.3 3.3 0 0 0 7.5 14z"/><path ${C} d="m12.5 14-2 3.5h3l-2 3.5"/>`,
  pencere: `<rect ${C} x="4.5" y="3.5" width="15" height="17" rx="1.5"/><path ${C} d="M12 3.5v17M4.5 12h15"/>`,
  saat: `<circle ${C} cx="12" cy="12" r="8.5"/><path ${C} d="M12 7.5V12l3 2"/>`,
  pil: `<rect ${C} x="3" y="7.5" width="16" height="9" rx="2.5"/><path ${C} d="M21 10.5v3"/>`,
  kapi: `<path ${C} d="M4 20.5h16M6.5 20.5V5l8-1.5v17M14.5 5.5h3v15M11.5 11.5v1.5"/>`,
  arti: `<path ${C} stroke-width="2.2" d="M12 6v12M6 12h12"/>`,
  eksi: `<path ${C} stroke-width="2.2" d="M6 12h12"/>`,
  kapat: `<path ${C} d="M7 7l10 10M17 7 7 17"/>`,
  sol: `<path ${C} d="m14.5 6-6 6 6 6"/>`,
  sag: `<path ${C} d="m9.5 6 6 6-6 6"/>`,
  kopya: `<rect ${C} x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path ${C} d="M15.5 5.5a2 2 0 0 0-2-2h-7a3 3 0 0 0-3 3v7a2 2 0 0 0 2 2"/>`,
  ampul: `<path ${C} d="M9 17.5h6M10 20.5h4M12 3.5a6 6 0 0 0-3.7 10.7c.6.5.9 1.1.9 1.8h5.6c0-.7.3-1.3.9-1.8A6 6 0 0 0 12 3.5z"/>`,
  wifi: `<path ${C} d="M3.5 9.5a12.5 12.5 0 0 1 17 0M6.5 13a8 8 0 0 1 11 0M9.5 16.3a3.7 3.7 0 0 1 5 0"/><path ${C} d="M12 19.3v.1"/>`,
  fatura: `<path ${C} d="M6 3.5h12v17l-2.4-1.6-1.8 1.6-1.8-1.6-1.8 1.6-1.8-1.6L6 20.5z"/><path ${C} d="M9 8.5h6M9 12h6"/>`,
  onay: `<path ${C} d="m5 12.5 4.5 4.5L19 7.5"/>`,
  bilgi: `<circle ${C} cx="12" cy="12" r="8.5"/><path ${C} d="M12 11v5.5M12 7.8v.2"/>`,
  uyari: `<path ${C} d="M12 4 2.8 19.5h18.4z"/><path ${C} d="M12 10v4.5M12 17.3v.2"/>`,
  roket: `<path ${C} d="M13.5 18.5 10 15l-3.5-1.5L9 10c3-4.5 7-6.5 11-6.5 0 4-2 8-6.5 11z"/><path ${C} d="M6.5 13.5 4 16l4 4 2.5-2.5M15 9.2h.1"/>`,
  kamera: `<path ${C} d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle ${C} cx="12" cy="13" r="3.5"/>`,
  sil: `<path ${C} d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>`,
  zil: `<path ${C} d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path ${C} d="M10 20.5a2 2 0 0 0 4 0"/>`,
  kalkan: `<path ${C} d="M12 3.5 5 6v5.5c0 4.3 3 7.6 7 9 4-1.4 7-4.7 7-9V6z"/>`,
  sinyal: `<path ${C} d="M5 18.5v-2M9.5 18.5v-5M14 18.5v-8M18.5 18.5V6"/>`,
  kullanici: `<circle ${C} cx="12" cy="8.5" r="3.5"/><path ${C} d="M5 20c.8-3.8 3.6-5.5 7-5.5s6.2 1.7 7 5.5"/>`,
  islem: `<rect ${C} x="6" y="6" width="12" height="12" rx="2"/><path ${C} d="M9.5 2.5V6M14.5 2.5V6M9.5 18v3.5M14.5 18v3.5M2.5 9.5H6M2.5 14.5H6M18 9.5h3.5M18 14.5h3.5"/>`,
};
export const ikon = (ad, boy = 20, ek = '') => `<svg viewBox="0 0 24 24" width="${boy}" height="${boy}" aria-hidden="true" ${ek}>${IK[ad] || ''}</svg>`;

// Pil simgesi: doluluğa göre iç çubuk
export function pilIkon(y, boy = 18) {
  const g = Math.max(0, Math.min(100, y ?? 0)), w = 12 * g / 100;
  const renk = g <= 15 ? 'var(--kir)' : g <= 30 ? 'var(--sar)' : 'currentColor';
  return `<svg viewBox="0 0 24 24" width="${boy}" height="${boy}" aria-hidden="true"><rect x="3" y="7.5" width="16" height="9" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M21 10.5v3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><rect x="5" y="9.5" width="${w.toFixed(1)}" height="5" rx="1.2" fill="${renk}"/></svg>`;
}
// Sinyal: −60 ve üstü 4 çubuk … −85 altı 1 çubuk
export function sinyalIkon(rssi, boy = 16) {
  const n = !rssi ? 0 : rssi >= -60 ? 4 : rssi >= -70 ? 3 : rssi >= -80 ? 2 : 1;
  return `<svg viewBox="0 0 24 24" width="${boy}" height="${boy}" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<rect x="${3 + i * 5}" y="${17 - i * 4}" width="3" height="${4 + i * 4}" rx="1" fill="currentColor" opacity="${i < n ? 1 : .25}"/>`).join('')}</svg>`;
}

// Yumuşak eğri (monoton kübik): [[x,y],...] → SVG yolu
export function egri(n) {
  if (n.length < 2) return n.length ? `M${n[0][0]} ${n[0][1]}` : '';
  if (n.length === 2) return `M${n[0][0]} ${n[0][1]}L${n[1][0]} ${n[1][1]}`;
  const d = [], m = [];
  for (let i = 0; i < n.length - 1; i++) d.push((n[i + 1][1] - n[i][1]) / ((n[i + 1][0] - n[i][0]) || 1));
  m.push(d[0]);
  for (let i = 1; i < n.length - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d.at(-1));
  let p = `M${n[0][0].toFixed(1)} ${n[0][1].toFixed(1)}`;
  for (let i = 0; i < n.length - 1; i++) {
    const h = (n[i + 1][0] - n[i][0]) / 3;
    p += `C${(n[i][0] + h).toFixed(1)} ${(n[i][1] + m[i] * h).toFixed(1)} ${(n[i + 1][0] - h).toFixed(1)} ${(n[i + 1][1] - m[i + 1] * h).toFixed(1)} ${n[i + 1][0].toFixed(1)} ${n[i + 1][1].toFixed(1)}`;
  }
  return p;
}

// Küçük çizgi grafik (oda kartları)
export function kivrim(degerler, renk = 'var(--tur)', W = 120, H = 34) {
  const v = degerler.filter((x) => x != null);
  if (v.length < 2) return `<svg class="kivrim" viewBox="0 0 ${W} ${H}"></svg>`;
  let lo = Math.min(...v), hi = Math.max(...v); if (hi - lo < 50) { const o = (hi + lo) / 2; lo = o - 25; hi = o + 25; }
  const n = degerler.length, x = (i) => i / (n - 1) * W, y = (a) => 3 + (H - 6) * (1 - (a - lo) / (hi - lo));
  const parcalar = []; let p = [];
  degerler.forEach((a, i) => { if (a == null) { if (p.length) parcalar.push(p); p = []; } else p.push([x(i), y(a)]); });
  if (p.length) parcalar.push(p);
  const id = `kv${Math.random().toString(36).slice(2, 8)}`;
  return `<svg class="kivrim" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${renk}" stop-opacity=".35"/><stop offset="1" stop-color="${renk}" stop-opacity="0"/></linearGradient></defs>
    ${parcalar.map((q) => q.length > 1 ? `<path d="${egri(q)}L${q.at(-1)[0]} ${H}L${q[0][0]} ${H}Z" fill="url(#${id})"/><path d="${egri(q)}" fill="none" stroke="${renk}" stroke-width="1.8" vector-effect="non-scaling-stroke"/>` : '').join('')}</svg>`;
}

// Açma/kapama düğmesi
export const anahtar = (id, acik) => `<button class="anahtar ${acik ? 'acik' : ''}" id="${id}" role="switch" aria-checked="${!!acik}"><i></i></button>`;

// Değer seçme sayfası: büyük sayı, −/+ ve sürgü
export function degerSec(o, kaydet) {
  const yaz = (v) => `${sayiTR(v, o.ondalik || 0)}<small>${o.birim || ''}</small>`;
  let v = Math.max(o.min, Math.min(o.max, o.deger ?? o.min));
  sayfaAc(`<h3>${esc(o.baslik)}</h3><div class="not" style="margin-top:0">${esc(o.aciklama || '')}</div>
    <div class="deger-sec" style="--t:${o.renk || 'var(--tur)'}"><button class="yuvarlak" id="dsE" aria-label="Azalt">${ikon('eksi', 22)}</button><output id="dsV"></output><button class="yuvarlak" id="dsA" aria-label="Artır">${ikon('arti', 22)}</button></div>
    <input type="range" id="dsR" min="${o.min}" max="${o.max}" step="${o.adim}" value="${v}" aria-label="${esc(o.baslik)}" style="--t:${o.renk || 'var(--tur)'}">
    <div class="ds-sinir"><span>${sayiTR(o.min, o.ondalik || 0)}</span><span>${sayiTR(o.max, o.ondalik || 0)}</span></div>
    <div class="uyari" id="dsU" hidden></div>
    <div class="satir"><button class="btn" id="dsVaz">Vazgeç</button><button class="btn ana" id="dsKay">Kaydet</button></div>`, (k) => {
    const ayarla = (x) => {
      v = Math.max(o.min, Math.min(o.max, +(+x).toFixed(2)));
      $('#dsV', k).innerHTML = yaz(v); const r = $('#dsR', k); r.value = v; r.style.setProperty('--d', `${(v - o.min) / (o.max - o.min) * 100}%`);
      const u = o.uyari?.(v) || ''; $('#dsU', k).hidden = !u; $('#dsU', k).textContent = u;
    };
    ayarla(v);
    $('#dsE', k).onclick = () => ayarla(v - o.adim); $('#dsA', k).onclick = () => ayarla(v + o.adim);
    $('#dsR', k).oninput = (e) => ayarla(e.target.value);
    $('#dsVaz', k).onclick = sayfaKapat;
    $('#dsKay', k).onclick = () => { sayfaKapat(); kaydet(v); };
  });
}

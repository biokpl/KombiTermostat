// Haftalık program: 24 saatlik gün halkası (geçiş noktaları sürüklenir) ve altında günün akışı (yerinde düzenlenir).
// Ünitedeki biçim: 7 gün × 48 yarım saat (0 Eko, 1 Konfor, 2 Gece)
import { $, $$, toast, derece, ikon, degerSec } from '../ui.js';
import { gonder, MOD } from './pano.js';
import { disariHtml, disariBagla } from './disari.js';

const GUN = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const GUN_AD = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const TUR = {
  1: { ad: 'Konfor', k: 'konfor', ik: 'gunes', renk: '#ff8a3d', h: '#ff9d3f', isik: 'rgb(255,140,44)', ac: 'Evdeyken', sinir: [10, 28] },
  0: { ad: 'Eko', k: 'eko', ik: 'yaprak', renk: '#4fb3ff', h: '#86b3ab', isik: 'rgb(58,96,90)', ac: 'Tasarruf', sinir: [8, 25] },
  2: { ad: 'Gece', k: 'gece', ik: 'ay', renk: '#9b7bff', h: '#9aaac4', isik: 'rgb(66,80,106)', ac: 'Uyurken', sinir: [8, 25] },
};                                                                    // h: kadran ve akıştaki tonu (tek canlı renk Konfor), isik: kadran oluğundaki ışığı
const SIRA = [1, 0, 2], GRUP = ['Her gün', 'Hafta içi / sonu', 'Gün gün'];
let P = null, kirli = false, G = null, grup = null, acik = -1, dakika = 0;

const bugunG = () => (new Date().getDay() + 6) % 7;
const simdiS = () => { const n = new Date(); return n.getHours() * 2 + n.getMinutes() / 30; };
const saat = (s) => `${String(Math.floor(s / 2) % 24).padStart(2, '0')}:${s % 2 ? '30' : '00'}`;
export const programKirli = () => kirli;

// ---------- program verisi ----------
const ayni = (l) => l.every((g) => P[g].join() === P[l[0]].join());
const gruptaki = () => grup === 0 ? [0, 1, 2, 3, 4, 5, 6] : grup === 1 ? (G < 5 ? [0, 1, 2, 3, 4] : [5, 6]) : [G];
const yay = () => { const k = P[G].slice(); gruptaki().forEach((g) => { P[g] = k.slice(); }); };
// Geçişler gün sonundan başına dolanır: "22:30 Gece" ertesi sabaha kadar sürer
const gecisler = () => { const d = P[G], l = []; for (let i = 0; i < 48; i++) if (d[i] !== d[(i + 47) % 48]) l.push({ b: i, t: d[i] }); return l; };
const bitis = (l, i) => l[(i + 1) % l.length].b;
const doldur = (b, s, t) => { let i = b; do { P[G][i] = t; i = (i + 1) % 48; } while (i !== s); };
// i. geçişi yeni saate taşır (komşu geçişleri aşmaz); taşınan geçişin yeni sırasını verir
function tasi(i, yeni) {
  const l = gecisler(), n = l.length; if (n < 2) return i;
  yeni = (yeni + 48) % 48;
  const o = l[(i + n - 1) % n], s = bitis(l, i), once = (yeni - o.b + 48) % 48, top = (s - o.b + 48) % 48 || 48;
  if (once < 1 || once >= top || yeni === l[i].b) return i;
  doldur(o.b, yeni, o.t); doldur(yeni, s, l[i].t); yay();
  return gecisler().findIndex((x) => x.b === yeni);
}
const olayAd = (x, l) => x.t === 2 ? 'Uyku' : x.t === 0 ? 'Ev boş' : x.b < 24 && l.find((y) => y.t === 1) === x ? 'Uyanış' : 'Eve dönüş';

// ---------- kadran ----------
// Metal gövde ve oluktaki ışık 3B'de hesaplanmış iki görüntü (img/kadran*.webp); ışık katmanı dilimlerin rengiyle çarpılıp üstüne eklenir
const O = 180, R = 130.4, DUGME = new URL('../../img/kadran_dugme.webp', import.meta.url).href;
const aci = (s) => (s - 24) / 24 * Math.PI;                           // öğlen tepede, gece yarısı altta
const nok = (s, r) => [+(O + r * Math.sin(aci(s))).toFixed(1), +(O - r * Math.cos(aci(s))).toFixed(1)];
function isikRengi() {
  const l = gecisler(), D = 7.5, y = .32;                             // yarım saat = 7,5°; y: iki renk arasındaki yumuşak geçiş
  if (!l.length) return `linear-gradient(${TUR[P[G][0]].isik} 0 100%)`;
  const b0 = l[0].b, d = l.flatMap((x, i) => { const b = x.b - b0 + (i ? y : 0), e = i === l.length - 1 ? 48 : bitis(l, i) - b0, c = TUR[x.t].isik; return [`${c} ${b * D}deg`, `${c} ${(e - y) * D}deg`]; });
  return `conic-gradient(from ${180 + b0 * D}deg,${d.join()},${TUR[l[0].t].isik} 360deg)`;
}
function kadran(a, bugunMu) {
  const l = gecisler(), n = simdiS();
  let s = '<defs><filter id="hkG" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5"/></filter></defs>';
  for (let k = 0; k < 96; k++) { const b = k % 8 === 0, [x, y] = nok(k / 2, 113), [u, v] = nok(k / 2, b ? 107 : 110); s += `<path d="M${x} ${y}L${u} ${v}" class="hk-c${b ? ' b' : ''}"/>`; }
  for (const k of [0, 12, 24, 36]) { if (l.some((x) => Math.abs((x.b - k + 72) % 48 - 24) < 3.2)) continue; const [x, y] = nok(k, 96); s += `<text x="${x}" y="${y + 4}" class="hk-s">${String(k / 2).padStart(2, '0')}</text>`; }
  if (bugunMu) { const [x, y] = nok(n, 120.5), [u, v] = nok(n, 137.5); s += `<path d="M${x} ${y}L${u} ${v}" class="hk-n"/>`; }
  l.forEach((x, i) => {
    const yakin = l.length > 2 && i % 2 && (x.b - l[i - 1].b < 4 || (bitis(l, i) - x.b + 48) % 48 < 4);   // yan yana iki saat çakışmasın: biri dışarı yazılır
    const [u, v] = nok(x.b, R), [c, d] = nok(x.b, yakin ? 167 : 93);
    s += `<g class="hk-t" data-i="${i}"><circle cx="${u}" cy="${v}" r="24" fill="transparent"/><circle cx="${u + 1}" cy="${v + 3}" r="13" fill="#000" opacity=".55" filter="url(#hkG)"/><image href="${DUGME}" x="${u - 13}" y="${v - 13}" width="26" height="26"/><circle cx="${u}" cy="${v}" r="3" fill="${TUR[x.t].h}"/><text x="${c}" y="${d + 4.5}">${saat(x.b)}</text></g>`;
  });
  return s;
}
function halkaCiz(st, kok) {
  const a = st.durum?.a || {}, bugunMu = gruptaki().includes(bugunG()), l = gecisler(), n = simdiS();
  $('#hk', kok).style.setProperty('--isik', isikRengi());
  $('#hkSvg', kok).innerHTML = kadran(a, bugunMu);
  const T = TUR[bugunMu ? P[G][Math.floor(n)] : 1], sn = l.find((x) => x.b > n) || l[0];
  $('#hkOrta', kok).innerHTML = bugunMu
    ? `<small style="color:${T.h}">${T.ad}</small><b>${derece(a[T.k])}°</b>${sn ? `<em>${saat(sn.b)}’${sn.b % 2 ? 'da' : saatEki(sn.b / 2)} ${derece(a[TUR[sn.t].k])}°</em>` : ''}`
    : `<small>${grup === 1 ? (G < 5 ? 'Hafta içi' : 'Hafta sonu') : GUN_AD[G]}</small><b>${derece(P[G].filter((x) => x === 1).length * 50)}<i>sa</i></b><em>Konfor</em>`;
}
// 07:00'de, 09:00'da, 23:00'te
const saatEki = (h) => h === 20 ? 'de' : ['da', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da'][h % 10];

// ---------- akış ----------
function akisCiz(st, kok) {
  const a = st.durum?.a || {}, l = gecisler(), el = $('#pAkis', kok), degis = () => { kirli = true; $('#pKayit', kok).hidden = false; halkaCiz(st, kok); akisCiz(st, kok); };
  el.innerHTML = (l.length ? l : [{ b: 0, t: P[G][0], tek: 1 }]).map((x, i) => {
    const T = TUR[x.t];
    return `<div class="ak ${i === acik ? 'acik' : ''}" style="--t:${T.h}"><button data-i="${i}" aria-expanded="${i === acik}"><i></i><span>${saat(x.b)}</span><div><b>${x.tek ? 'Bütün gün' : olayAd(x, l)}</b><small>${T.ad}${x.tek ? '' : ` · ${saat(bitis(l, i))} saatine kadar`}</small></div><strong>${derece(a[T.k])}°</strong></button>
      ${i === acik ? `<div class="ak-d">${x.tek ? '' : `<div><p><button data-k="-1" aria-label="Yarım saat erken">${ikon('eksi', 20)}</button><b>${saat(x.b)}</b><button data-k="1" aria-label="Yarım saat geç">${ikon('arti', 20)}</button></p><button class="ak-sil" aria-label="Kaldır">${ikon('sil', 19)} Kaldır</button></div>`}<div>${SIRA.map((t) => `<button data-t="${t}" class="${t === x.t ? 's' : ''}" style="--t:${TUR[t].h}">${ikon(TUR[t].ik, 17)} ${TUR[t].ad}</button>`).join('')}</div></div>` : ''}</div>`;
  }).join('') + `<button class="ak-ekle" id="pEkle">${ikon('arti', 17)} Evin boş olduğu saatleri ekle</button>`;
  $$('.ak>button', el).forEach((b) => b.onclick = () => { acik = acik === +b.dataset.i ? -1 : +b.dataset.i; akisCiz(st, kok); });
  $$('[data-k]', el).forEach((b) => b.onclick = () => { const o = gecisler()[acik].b; acik = tasi(acik, o + +b.dataset.k); if (gecisler()[acik].b === o) return toast('Komşu dilime dayandı'); degis(); });
  $$('.ak-d [data-t]', el).forEach((b) => b.onclick = () => {
    const x = l[acik], t = +b.dataset.t; if (t === (x ? x.t : P[G][0])) return;
    if (x) doldur(x.b, bitis(l, acik), t); else P[G].fill(t);
    yay(); acik = x ? gecisler().findIndex((y) => y.b === x.b) : 0; degis();
  });
  const sl = $('.ak-sil', el); if (sl) sl.onclick = () => { doldur(l[acik].b, bitis(l, acik), l[(acik + l.length - 1) % l.length].t); yay(); acik = -1; degis(); };   // yerini önceki dilim doldurur
  $('#pEkle', el).onclick = () => {
    // en uzun Konfor dilimine: sığıyorsa 09:00–17:00, sığmıyorsa ortasına
    const k = (l.length ? l.map((x, i) => ({ ...x, u: (bitis(l, i) - x.b + 48) % 48 })) : [{ b: 0, t: P[G][0], u: 48 }]).filter((x) => x.t === 1).sort((x, y) => y.u - x.u)[0];
    if (!k || k.u < 6) return toast('Önce uzun bir Konfor dilimi gerekli');
    const icinde = (s) => (s - k.b + 48) % 48 > 0 && (s - k.b + 48) % 48 < k.u;
    const [b, s] = icinde(18) && icinde(34) && (34 - k.b + 48) % 48 > (18 - k.b + 48) % 48 ? [18, 34] : [(k.b + Math.floor(k.u / 3)) % 48, (k.b + Math.floor(k.u * 2 / 3)) % 48];
    doldur(b, s, 0); yay(); acik = gecisler().findIndex((x) => x.b === b); degis();
  };
}

function surukle(st, kok) {
  const el = $('#hkSvg', kok); let tut = null;
  const slot = (e) => { const r = el.getBoundingClientRect(); return (Math.round(24 + Math.atan2(e.clientX - r.left - r.width / 2, r.height / 2 - (e.clientY - r.top)) / Math.PI * 24) + 48) % 48; };
  el.onpointerdown = (e) => { const t = e.target.closest('.hk-t'); if (!t) return; tut = +t.dataset.i; acik = -1; el.setPointerCapture(e.pointerId); };
  el.onpointermove = (e) => {
    if (tut == null) return;
    const y = slot(e); if (gecisler()[tut].b === y) return;
    const once = P[G].join(); tut = tasi(tut, y); if (P[G].join() === once) return;
    kirli = true; $('#pKayit', kok).hidden = false; halkaCiz(st, kok); akisCiz(st, kok);
  };
  el.onpointerup = el.onpointercancel = () => { tut = null; };
}

// ---------- sayfa ----------
function disariCiz(st, kok) { const e = $('#pDisari', kok); if (!e) return; e.innerHTML = disariHtml(st.durum); disariBagla(st, e, () => disariCiz(st, kok)); }
let sonDisari = '';
// Yeni durum gelince yalnız "Evden çıkıyoruz" kartını tazele (düzenlenen program bozulmasın)
export function programDurum(st, kok) {
  const d = st.durum, i = [d?.disari, d?.donus, d?.donus_isin, d?.mod].join();
  if (i !== sonDisari) { sonDisari = i; disariCiz(st, kok); }
}

export function program(st, kok) {
  if (!st.program?.p) { kok.innerHTML = '<div class="yukleniyor"><div class="donen"></div>Program bekleniyor…</div>'; return; }
  if (!kirli) P = st.program.p.map((x) => [...x].map(Number));
  G ??= bugunG();
  if (grup == null) grup = ayni([0, 1, 2, 3, 4, 5, 6]) ? 0 : ayni([0, 1, 2, 3, 4]) && ayni([5, 6]) ? 1 : 2;
  const a = st.durum?.a || {}, d = st.durum, mod = d?.mod;
  sonDisari = [d?.disari, d?.donus, d?.donus_isin, mod].join();
  kok.innerHTML = `
    ${mod != null && mod !== 1 ? `<div class="uyari">${ikon('bilgi', 18)}<div>Şu an <b>${MOD[mod]}</b> modu seçili. Program yalnız <b>Otomatik</b> modda uygulanır.</div></div>` : ''}
    <div id="pDisari"></div>
    <div class="p-grup" role="tablist">${GRUP.map((g, i) => `<button role="tab" data-grup="${i}" aria-selected="${i === grup}" class="${i === grup ? 's' : ''}">${g}</button>`).join('')}</div>
    ${grup === 1 ? `<div class="p-gun">${[[0, 'Hafta içi'], [5, 'Hafta sonu']].map(([g, ad]) => `<button data-gun="${g}" class="${(G < 5) === (g < 5) ? 's' : ''}">${ad}</button>`).join('')}</div>`
    : grup === 2 ? `<div class="p-gun">${GUN.map((g, i) => `<button data-gun="${i}" class="${i === G ? 's' : ''}">${g}</button>`).join('')}</div>` : ''}
    <section class="k halka" id="hk"><div class="hk-isik uzak"></div><div class="hk-isik yakin"></div><div class="hk-isik"></div><svg id="hkSvg" viewBox="0 0 360 360" role="img" aria-label="24 saatlik program halkası"></svg><div class="hk-orta" id="hkOrta"></div></section>
    <section class="k akis"><h2>Günün akışı</h2><div id="pAkis"></div></section>
    <section class="k"><h2>Sıcaklık seviyeleri</h2>
      <div class="seviyeler">${SIRA.map((t) => `<button data-sev="${t}" style="--t:${TUR[t].renk}">${ikon(TUR[t].ik, 20)}<b>${derece(a[TUR[t].k])}°</b><span>${TUR[t].ad}</span><small>${TUR[t].ac}</small></button>`).join('')}</div>
    </section>
    <div class="kayit-cubugu" id="pKayit" ${kirli ? '' : 'hidden'}><span>Kaydedilmedi</span><button class="btn" id="pGeri">Vazgeç</button><button class="btn ana" id="pKaydet">Kaydet</button></div>`;
  disariCiz(st, kok); halkaCiz(st, kok); akisCiz(st, kok); surukle(st, kok);

  $$('[data-grup]', kok).forEach((b) => b.onclick = () => {
    const g = +b.dataset.grup; if (g === grup) return;
    const once = P.map((x) => x.join('')).join(); grup = g; acik = -1;
    if (g === 0) yay(); else if (g === 1) { const o = G; for (G of [o < 5 ? o : 0, o < 5 ? 5 : o]) yay(); G = o; }
    if (P.map((x) => x.join('')).join() !== once) { kirli = true; toast(g ? 'Hafta içi ve hafta sonu günleri birleştirildi' : `${GUN_AD[G]} programı bütün günlere uygulandı`); }
    program(st, kok);
  });
  $$('[data-gun]', kok).forEach((b) => b.onclick = () => { const g = +b.dataset.gun, bg = bugunG(); G = grup === 1 && (bg < 5) === (g < 5) ? bg : g; acik = -1; program(st, kok); });
  $$('[data-sev]', kok).forEach((b) => b.onclick = () => seviyeAc(st, kok, +b.dataset.sev));
  $('#pGeri', kok).onclick = () => { kirli = false; grup = null; acik = -1; program(st, kok); };
  $('#pKaydet', kok).onclick = async (e) => {
    e.currentTarget.disabled = true;
    const v = {}, yeni = P.map((x) => x.join('')); yeni.forEach((x, g) => { v[`g${g}`] = x; });
    if (await gonder(st, 'program', v, 'Program kaydedildi')) { st.program = { ...st.program, p: yeni }; kirli = false; acik = -1; }
    if (st.sekme === 'program') program(st, kok);
  };
  clearInterval(dakika);
  dakika = setInterval(() => { const e = $('#hk'); if (!e) return clearInterval(dakika); if (acik < 0 && !document.hidden) halkaCiz(st, kok); }, 60000);
}

function seviyeAc(st, kok, t) {
  const T = TUR[t], a = st.durum?.a; if (!a) return toast('Kombi ünitesinden veri bekleniyor');
  degerSec({
    baslik: `${T.ad} sıcaklığı`, aciklama: `Programdaki bütün ${T.ad} dilimlerinde geçerlidir.`, deger: a[T.k] / 100, min: T.sinir[0], max: T.sinir[1], adim: 0.5, ondalik: 1, birim: '°', renk: T.renk,
    uyari: (v) => v * 100 + (a.hist || 30) > a.ust ? `Oda üst sınırı ${derece(a.ust)}°. Herhangi bir oda bu sınıra ulaşınca kombi durur, hedefe varılamayabilir.` : '',
  }, async (v) => {
    if (await gonder(st, 'ayar', { [T.k]: String(v).replace('.', ',') }, `${T.ad} ${derece(v * 100)} °C`)) a[T.k] = Math.round(v * 100);
    if (st.sekme === 'program') program(st, kok);
  });
}

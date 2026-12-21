// Haftalık program: gün seçilir, günün dilimleri çizelgede sürüklenerek ya da listeden düzenlenir.
// Ünitedeki biçim: 7 gün × 48 yarım saat (0 Eko, 1 Konfor, 2 Gece)
import { $, $$, esc, toast, derece, ikon, sayfaAc, sayfaKapat, degerSec } from '../ui.js';
import { gonder, MOD } from './pano.js';

const GUN = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const GUN_AD = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const TUR = {
  1: { ad: 'Konfor', k: 'konfor', ik: 'gunes', renk: '#ff8a3d', ac: 'Evdeyken', sinir: [10, 28] },
  0: { ad: 'Eko', k: 'eko', ik: 'yaprak', renk: '#4fb3ff', ac: 'Tasarruf', sinir: [8, 25] },
  2: { ad: 'Gece', k: 'gece', ik: 'ay', renk: '#9b7bff', ac: 'Uyurken', sinir: [8, 25] },
};
const SIRA = [1, 0, 2];
let P = null, kirli = false, G = null;

const bugunG = () => (new Date().getDay() + 6) % 7;
const simdiS = () => { const n = new Date(); return n.getHours() * 2 + n.getMinutes() / 30; };
const saat = (s) => `${String(Math.floor(s / 2)).padStart(2, '0')}:${s % 2 ? '30' : '00'}`;
const sureYaz = (n) => `${Math.floor(n / 2) ? `${Math.floor(n / 2)} sa` : ''}${n % 2 ? `${n > 1 ? ' ' : ''}30 dk` : ''}`;
export const programKirli = () => kirli;

function bloklar(d) {
  const l = [];
  d.forEach((t, i) => { const son = l.at(-1); if (son && son.t === t) son.s = i + 1; else l.push({ b: i, s: i + 1, t }); });
  return l;
}

// Bu dilimde kararı hangi oda verir (ünitedeki sırayla aynı)
function kararOdasi(st, t) {
  const o = (st.durum?.s || []).filter((x) => x.taze);
  for (const r of t === 2 ? [3, 2, 1] : [1]) { const x = o.find((y) => y.rol === r); if (x) return x.ad; }
  return o.length > 1 ? 'odaların ortalaması' : o[0]?.ad || 'oda sensörü yok';
}

// ---------- gün çizelgesi ----------
const W = 360, H = 168, UST = 14, ALT = 22;
function cizelge(d, a, bugunMu) {
  const t = [a.eko ?? 1800, a.konfor ?? 2100, a.gece ?? 1900], lo = Math.min(...t), hi = Math.max(...t);
  const x = (s) => s / 48 * W, y = (tur) => UST + (hi === lo ? 24 : (1 - (t[tur] - lo) / (hi - lo)) * 62), taban = H - ALT;
  const bl = bloklar(d);
  let s = `<defs>${SIRA.map((k) => `<linearGradient id="pg${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TUR[k].renk}" stop-opacity=".5"/><stop offset="1" stop-color="${TUR[k].renk}" stop-opacity=".07"/></linearGradient>`).join('')}</defs>`;
  for (let k = 0; k <= 48; k += 12) s += `<text x="${Math.min(W - 13, Math.max(13, x(k)))}" y="${H - 5}" class="pc-et" text-anchor="middle">${saat(k)}</text>`;
  bl.forEach((b) => {
    const x0 = x(b.b) + 1, w = x(b.s) - x(b.b) - 2, yy = y(b.t), c = TUR[b.t].renk;
    s += `<path d="M${x0} ${taban}V${yy + 7}q0 -7 7 -7H${x0 + w - 7}q7 0 7 7V${taban}z" fill="url(#pg${b.t})"/><path d="M${x0 + 5} ${yy}H${x0 + w - 5}" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`;
    if (w > 34) s += `<text x="${x0 + w / 2}" y="${yy + 23}" class="pc-t" text-anchor="middle">${derece(t[b.t])}°</text>`;
    if (w > 52) s += `<text x="${x0 + w / 2}" y="${yy + 37}" class="pc-a" fill="${c}" text-anchor="middle">${TUR[b.t].ad}</text>`;
  });
  if (bugunMu) { const n = x(simdiS()); s += `<line x1="${n}" x2="${n}" y1="6" y2="${taban}" class="pc-simdi"/><circle cx="${n}" cy="6" r="3.2" fill="#fff"/>`; }
  bl.slice(1).forEach((b) => { const n = x(b.b); s += `<line x1="${n}" x2="${n}" y1="${UST + 30}" y2="${taban}" class="pc-sinir"/><rect x="${n - 5}" y="${taban - 34}" width="10" height="22" rx="5" class="pc-tut"/><path d="M${n - 1.5} ${taban - 27}v8M${n + 1.5} ${taban - 27}v8" class="pc-tut-c"/>`; });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Günün sıcaklık çizelgesi">${s}</svg>`;
}

const serit = (d) => bloklar(d).map((b) => `<i style="flex:${b.s - b.b};--t:${TUR[b.t].renk}"></i>`).join('');

export function program(st, kok) {
  if (!st.program?.p) { kok.innerHTML = '<div class="yukleniyor"><div class="donen"></div>Program bekleniyor…</div>'; return; }
  if (!kirli) P = st.program.p.map((x) => [...x].map(Number));
  G ??= bugunG();
  const a = st.durum?.a || {}, mod = st.durum?.mod;
  kok.innerHTML = `
    ${mod != null && mod !== 1 ? `<div class="uyari">${ikon('bilgi', 18)}<div>Şu an <b>${MOD[mod]}</b> modu seçili. Program yalnız <b>Otomatik</b> modda uygulanır.</div></div>` : ''}
    <div class="gunler" role="tablist">${GUN.map((g, i) => `<button role="tab" data-gun="${i}" aria-selected="${i === G}" class="${i === G ? 's' : ''}"><span>${g}</span><em>${serit(P[i])}</em></button>`).join('')}</div>
    <section class="k prog"><div class="prog-bas"><div><h2>${GUN_AD[G]}</h2><p id="pOzet"></p></div><button class="btn kucuk" id="pKopya">${ikon('kopya', 17)} Kopyala</button></div>
      <div id="pCiz" class="p-cizelge"></div>
      <div id="pListe" class="dilimler"></div>
      <button class="btn tam bos-btn" id="pEkle">${ikon('arti', 18)} Dilim ekle</button>
    </section>
    <section class="k"><h2>Sıcaklık seviyeleri</h2>
      <div class="seviyeler">${SIRA.map((t) => `<button data-sev="${t}" style="--t:${TUR[t].renk}">${ikon(TUR[t].ik, 20)}<b>${derece(a[TUR[t].k])}°</b><span>${TUR[t].ad}</span><small>${TUR[t].ac}</small></button>`).join('')}</div>
    </section>
    <div class="kayit-cubugu" id="pKayit" ${kirli ? '' : 'hidden'}><span>Kaydedilmedi</span><button class="btn" id="pGeri">Vazgeç</button><button class="btn ana" id="pKaydet">Kaydet</button></div>`;
  gunCiz(st, kok);

  $$('.gunler button', kok).forEach((b) => b.onclick = () => { G = +b.dataset.gun; program(st, kok); });
  $('#pEkle', kok).onclick = () => dilimAc(st, kok, null);
  $('#pKopya', kok).onclick = () => kopyaAc(st, kok);
  $$('[data-sev]', kok).forEach((b) => b.onclick = () => seviyeAc(st, kok, +b.dataset.sev));
  $('#pGeri', kok).onclick = () => { kirli = false; program(st, kok); };
  $('#pKaydet', kok).onclick = async (e) => {
    e.currentTarget.disabled = true;
    const v = {}, yeni = P.map((d) => d.join('')); yeni.forEach((d, g) => { v[`g${g}`] = d; });
    if (await gonder(st, 'program', v, 'Program kaydedildi')) { st.program = { ...st.program, p: yeni }; kirli = false; }
    if (st.sekme === 'program') program(st, kok);
  };
  surukle(st, kok);
}

function degisti(st, kok) { kirli = true; program(st, kok); }

function gunCiz(st, kok) {
  const d = P[G], a = st.durum?.a || {}, bugunMu = G === bugunG(), s = simdiS(), bl = bloklar(d);
  $('#pCiz', kok).innerHTML = cizelge(d, a, bugunMu);
  $('#pOzet', kok).textContent = `${bugunMu ? 'Bugün · ' : ''}${bl.length} dilim`;
  $('#pListe', kok).innerHTML = bl.map((b, i) => {
    const t = TUR[b.t], simdi = bugunMu && s >= b.b && s < b.s;
    return `<button class="dilim ${simdi ? 'simdi' : ''}" data-b="${i}" style="--t:${t.renk}"><span class="dilim-ik">${ikon(t.ik, 20)}</span>
      <span class="dilim-y"><b>${saat(b.b)} – ${saat(b.s)}${simdi ? '<em>şimdi</em>' : ''}</b><small>${t.ad} · ${esc(kararOdasi(st, b.t))}</small></span>
      <strong>${derece(a[t.k])}°</strong>${ikon('sag', 18)}</button>`;
  }).join('');
  $$('.dilim', kok).forEach((b) => b.onclick = () => dilimAc(st, kok, bl[+b.dataset.b]));
}

// Dilim sınırını çizelgede sürükleme (yarım saat adımla); bloğa dokunmak düzenlemeyi açar
function surukle(st, kok) {
  const el = $('#pCiz', kok);
  const slot = (e) => { const r = el.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 48; };
  let tut = null;
  el.onpointerdown = (e) => {
    const s = slot(e), gen = 20 / el.clientWidth * 48;
    let en = null; bloklar(P[G]).slice(1).forEach((b) => { const u = Math.abs(b.b - s); if (u < gen && (!en || u < en.u)) en = { u, b: b.b }; });
    tut = en && { b: en.b, tasindi: false };
    if (tut) { el.setPointerCapture(e.pointerId); el.classList.add('tutuyor'); }
  };
  el.onpointermove = (e) => {
    if (!tut) return;
    const bl = bloklar(P[G]), i = bl.findIndex((b) => b.b === tut.b); if (i < 1) return;
    const yeni = Math.max(bl[i - 1].b + 1, Math.min(bl[i].s - 1, Math.round(slot(e))));
    if (yeni === tut.b) return;
    if (yeni < tut.b) P[G].fill(bl[i].t, yeni, tut.b); else P[G].fill(bl[i - 1].t, tut.b, yeni);
    tut.b = yeni; tut.tasindi = true; kirli = true; $('#pKayit', kok).hidden = false;
    gunCiz(st, kok); $('#pOzet', kok).textContent = `Geçiş saati ${saat(yeni)}`;
  };
  const birak = () => { if (!tut) return; const t = tut.tasindi; tut = null; el.classList.remove('tutuyor'); if (t) program(st, kok); };
  el.onpointerup = birak; el.onpointercancel = birak;
  el.onclick = (e) => { const s = slot(e); if (bloklar(P[G]).slice(1).some((b) => Math.abs(b.b - s) < 20 / el.clientWidth * 48)) return; const b = bloklar(P[G]).find((x) => s >= x.b && s < x.s); if (b) dilimAc(st, kok, b); };
}

// ---------- alt sayfalar ----------
function dilimAc(st, kok, blok) {
  const gun = G, yeni = !blok, a = st.durum?.a || {}; let t = blok ? blok.t : 0;
  const b0 = blok ? blok.b : 24, s0 = blok ? blok.s : 28;
  const sec = (id, lo, hi, v, kilit) => `<select id="${id}" ${kilit ? 'disabled' : ''}>${Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((s) => `<option value="${s}" ${s === v ? 'selected' : ''}>${saat(s)}</option>`).join('')}</select>`;
  sayfaAc(`<h3>${yeni ? 'Yeni dilim' : 'Dilimi düzenle'}</h3><div class="not" style="margin-top:0">${GUN_AD[gun]}</div>
    <div class="sec ikonlu" id="dTur" style="margin:16px 0">${SIRA.map((k) => `<button data-t="${k}" class="${k === t ? 's' : ''}" style="--r:${TUR[k].renk}">${ikon(TUR[k].ik, 21)}<span>${TUR[k].ad} ${derece(a[TUR[k].k])}°</span></button>`).join('')}</div>
    <div class="ikili"><label>Başlangıç${sec('dB', 0, 47, b0, blok?.b === 0)}</label><label>Bitiş${sec('dS', 1, 48, s0, blok?.s === 48)}</label></div>
    <div class="not" id="dNot"></div>
    <div class="satir">${!yeni && !(blok.b === 0 && blok.s === 48) ? `<button class="btn kir" id="dSil">${ikon('sil', 18)} Kaldır</button>` : ''}<button class="btn ana" id="dTamam">Tamam</button></div>`, (k) => {
    const b = () => +$('#dB', k).value, s = () => +$('#dS', k).value;
    const denet = () => { const iyi = s() > b(); $('#dTamam', k).disabled = !iyi; $('#dNot', k).textContent = iyi ? `${sureYaz(s() - b())} · kararı ${kararOdasi(st, t)} verir` : 'Bitiş, başlangıçtan sonra olmalı.'; };
    $$('#dTur button', k).forEach((x) => x.onclick = () => { t = +x.dataset.t; $$('#dTur button', k).forEach((y) => y.classList.toggle('s', y === x)); denet(); });
    $('#dB', k).onchange = denet; $('#dS', k).onchange = denet; denet();
    const komsu = () => blok.b > 0 ? P[gun][blok.b - 1] : P[gun][blok.s];
    $('#dTamam', k).onclick = () => {
      const d = P[gun];
      if (blok) {                                                     // boşalan yeri komşu dilim doldurur
        if (b() > blok.b) d.fill(d[blok.b - 1], blok.b, Math.min(b(), blok.s));
        if (s() < blok.s) d.fill(d[blok.s], Math.max(s(), blok.b), blok.s);
      }
      d.fill(t, b(), s()); sayfaKapat(); degisti(st, kok);
    };
    const sl = $('#dSil', k); if (sl) sl.onclick = () => { P[gun].fill(komsu(), blok.b, blok.s); sayfaKapat(); degisti(st, kok); };
  });
}

function kopyaAc(st, kok) {
  const kay = G, sec = new Set();
  sayfaAc(`<h3>${GUN_AD[kay]} programını kopyala</h3><div class="not" style="margin-top:0">Seçtiğin günlerin programı bununla değişir.</div>
    <div class="cipler" style="margin:16px 0 10px"><button data-h="0,1,2,3,4">Hafta içi</button><button data-h="5,6">Hafta sonu</button><button data-h="0,1,2,3,4,5,6">Her gün</button></div>
    <div class="gun-sec">${GUN.map((g, i) => `<button data-g="${i}" ${i === kay ? 'disabled' : ''}>${g}</button>`).join('')}</div>
    <div class="satir"><button class="btn" id="kVaz">Vazgeç</button><button class="btn ana" id="kTamam" disabled>Kopyala</button></div>`, (k) => {
    const ciz = () => { $$('.gun-sec button', k).forEach((b) => b.classList.toggle('s', sec.has(+b.dataset.g))); $('#kTamam', k).disabled = !sec.size; };
    $$('[data-h]', k).forEach((b) => b.onclick = () => { sec.clear(); b.dataset.h.split(',').map(Number).filter((g) => g !== kay).forEach((g) => sec.add(g)); ciz(); });
    $$('.gun-sec button', k).forEach((b) => b.onclick = () => { const g = +b.dataset.g; if (!sec.delete(g)) sec.add(g); ciz(); });
    $('#kVaz', k).onclick = sayfaKapat;
    $('#kTamam', k).onclick = () => { sec.forEach((g) => { P[g] = P[kay].slice(); }); sayfaKapat(); degisti(st, kok); toast(`${sec.size} güne kopyalandı`); };
  });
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

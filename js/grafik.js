// Zaman grafiği: oda sıcaklıkları (yumuşak eğri + dolgu), hedef (basamak), dış hava, kombinin yandığı dilimler.
// Parmakla üzerinde gezinince o anın değerleri görünür.
import { egri, sayiTR, saatDk, esc } from './ui.js';

const kayit = new Map();
let sayac = 0;

// secenek: { bas, bit, kayitlar:[{t,h,y,...}], seriler:[{ad, renk, al:(k)=>0,01°C|null, kalin}], hava:[[t,°C]], hedef, yanma, H }
export function zamanGrafik(o) {
  const W = 360, H = o.H || 190, ust = 12, alt = 22, yanmaH = o.yanma ? 16 : 0;
  const { bas, bit } = o, x = (t) => (t - bas) / (bit - bas) * W;
  const ks = (o.kayitlar || []).filter((k) => k.t >= bas && k.t <= bit).sort((a, b) => a.t - b.t);
  const hava = (o.hava || []).filter(([t]) => t >= bas - 36e5 && t <= bit + 36e5);
  const tum = [];
  o.seriler.forEach((s) => ks.forEach((k) => { const v = s.al(k); if (v != null) tum.push(v / 100); }));
  if (o.hedef) ks.forEach((k) => { if (k.h != null) tum.push(k.h / 100); });
  hava.forEach(([, v]) => v != null && tum.push(v));
  const id = `g${++sayac}`;
  if (!tum.length) return `<div class="grafik-bos">Bu aralıkta kayıt yok. Kombi ünitesi 10 dakikada bir kayıt yazar.</div>`;
  let lo = Math.floor(Math.min(...tum) - 0.5), hi = Math.ceil(Math.max(...tum) + 0.5);
  if (hi - lo < 4) { const m = (hi + lo) / 2; lo = Math.floor(m - 2); hi = Math.ceil(m + 2); }
  let adim = hi - lo > 16 ? 4 : hi - lo > 8 ? 2 : 1;
  if (o.yakin) {                                                    // tek oda: ölçek odanın kendi aralığına göre
    lo = Math.min(...tum) - 0.2; hi = Math.max(...tum) + 0.2;
    if (hi - lo < 1) { const m = (hi + lo) / 2; lo = m - 0.5; hi = m + 0.5; }
    adim = hi - lo > 5 ? 2 : hi - lo > 2.5 ? 1 : 0.5;
  }
  const cizH = H - ust - alt - yanmaH;
  const y = (v) => ust + cizH * (1 - (v - lo) / (hi - lo));
  let s = '';
  // ızgara
  for (let v = Math.ceil(lo / adim) * adim; v <= hi; v += adim) s += `<line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="iz"/><text x="${W - 2}" y="${y(v) - 4}" class="eks" text-anchor="end">${sayiTR(v, adim < 1 ? 1 : 0)}°</text>`;
  const sure = bit - bas, aral = sure > 2 * 864e5 ? 864e5 : sure > 864e5 / 2 ? 6 * 36e5 : 3 * 36e5;
  const d0 = new Date(bas); d0.setHours(0, 0, 0, 0);
  for (let tt = d0.getTime(); tt <= bit; tt += aral) {
    if (tt < bas) continue;
    const d = new Date(tt);
    const et = aral >= 864e5 ? `${d.getDate()}` : saatDk(tt);
    const xx = x(tt); if (xx < 10 || xx > W - 10) continue;
    s += `<line x1="${xx}" x2="${xx}" y1="${ust}" y2="${H - alt}" class="iz dikey"/><text x="${xx}" y="${H - 8}" class="eks" text-anchor="middle">${et}</text>`;
  }
  // yanma bandı
  if (o.yanma) {
    const yb = H - alt - yanmaH + 4, bw = Math.max(1.2, W * 6e5 / sure);
    s += `<rect x="0" y="${yb}" width="${W}" height="${yanmaH - 6}" rx="3" class="yanma-zemin"/>`;
    ks.forEach((k) => { if (k.y) { const w = bw * Math.min(1, k.y / 10); s += `<rect x="${x(k.t - 6e5)}" y="${yb}" width="${Math.max(1.2, w)}" height="${yanmaH - 6}" rx="1.5" class="yanma" opacity="${0.45 + 0.55 * Math.min(1, k.y / 10)}"/>`; } });
  }
  // parçalara böl (25 dk'dan uzun boşluk = kesinti)
  const parcala = (al) => {
    const p = []; let q = [], son = null;
    ks.forEach((k) => { const v = al(k); if (v == null || (son && k.t - son > 25 * 6e4)) { if (q.length) p.push(q); q = []; } if (v != null) { q.push([x(k.t), y(v / 100)]); son = k.t; } });
    if (q.length) p.push(q);
    return p;
  };
  // hedef: basamak
  if (o.hedef) {
    parcala((k) => k.h).forEach((q) => { let p = `M${q[0][0]} ${q[0][1]}`; for (let i = 1; i < q.length; i++) p += `H${q[i][0]}V${q[i][1]}`; s += `<path d="${p}" class="hedef-cizgi"/>`; });
  }
  // dış hava
  if (hava.length > 1) s += `<path d="${egri(hava.filter(([, v]) => v != null).map(([t, v]) => [x(t), y(v)]))}" class="hava-cizgi"/>`;
  // oda serileri: ilki dolgulu
  o.seriler.forEach((sr, i) => {
    const gid = `${id}d${i}`;
    if (i === 0) s += `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sr.renk}" stop-opacity=".32"/><stop offset="1" stop-color="${sr.renk}" stop-opacity="0"/></linearGradient></defs>`;
    parcala(sr.al).forEach((q) => {
      if (q.length < 2) { s += `<circle cx="${q[0][0]}" cy="${q[0][1]}" r="2.5" fill="${sr.renk}"/>`; return; }
      const p = egri(q);
      if (i === 0) s += `<path d="${p}L${q.at(-1)[0]} ${H - alt - yanmaH}L${q[0][0]} ${H - alt - yanmaH}Z" fill="url(#${gid})"/>`;
      s += `<path d="${p}" fill="none" stroke="${sr.renk}" stroke-width="${sr.kalin || (i === 0 ? 2.6 : 1.8)}" stroke-linecap="round"/>`;
    });
  });
  // şimdi çizgisi
  const n = Date.now(); if (n > bas && n < bit) s += `<line x1="${x(n)}" x2="${x(n)}" y1="${ust}" y2="${H - alt}" class="simdi"/>`;
  kayit.set(id, { o, ks, hava, x, y, W, H, ust, alt, bas, bit });
  return `<div class="grafik" id="${id}"><svg viewBox="0 0 ${W} ${H}">${s}<g class="imlec" style="display:none"><line y1="${ust}" y2="${H - alt}"/></g></svg><div class="ipucu" style="display:none"></div></div>`;
}

// Gezinme: grafik çizildikten sonra çağrılır
export function grafikBagla(kok) {
  kok.querySelectorAll('.grafik[id]').forEach((el) => {
    const v = kayit.get(el.id); if (!v) return;
    const svg = el.querySelector('svg'), im = el.querySelector('.imlec'), ip = el.querySelector('.ipucu'), ln = im.querySelector('line');
    const goster = (cx) => {
      const r = svg.getBoundingClientRect(); if (!r.width) return;
      const t = v.bas + (cx - r.left) / r.width * (v.bit - v.bas);
      let en = null; v.ks.forEach((k) => { if (!en || Math.abs(k.t - t) < Math.abs(en.t - t)) en = k; });
      if (!en || Math.abs(en.t - t) > 30 * 6e4) { im.style.display = 'none'; ip.style.display = 'none'; return; }
      const xx = v.x(en.t); ln.setAttribute('x1', xx); ln.setAttribute('x2', xx); im.style.display = '';
      let hv = null; v.hava.forEach(([ht, d]) => { if (hv == null || Math.abs(ht - en.t) < Math.abs(hv[0] - en.t)) hv = [ht, d]; });
      const satir = v.o.seriler.map((sr) => { const a = sr.al(en); return a == null ? '' : `<div><i style="background:${sr.renk}"></i>${esc(sr.ad)}<b>${sayiTR(a / 100, 1)}°</b></div>`; }).join('');
      ip.innerHTML = `<div class="ip-saat">${saatDk(en.t)}${en.y ? ` · <span class="ip-yan">${en.y} dk yandı</span>` : ''}</div>${satir}${v.o.hedef && en.h != null ? `<div><i class="ip-hedef"></i>Hedef<b>${sayiTR(en.h / 100, 1)}°</b></div>` : ''}${hv && hv[1] != null ? `<div><i style="background:var(--mav)"></i>Dışarı<b>${sayiTR(hv[1], 1)}°</b></div>` : ''}`;
      ip.style.display = '';
      const oran = xx / v.W, gen = ip.offsetWidth, kap = el.clientWidth;
      ip.style.left = `${Math.max(0, Math.min(kap - gen, oran * kap - gen / 2))}px`;
    };
    const kapat = () => { im.style.display = 'none'; ip.style.display = 'none'; };
    el.onpointerdown = (e) => { el.setPointerCapture(e.pointerId); goster(e.clientX); };
    el.onpointermove = (e) => { if (e.buttons || e.pointerType === 'mouse') goster(e.clientX); };
    el.onpointerup = el.onpointercancel = () => setTimeout(kapat, 1800);
    el.onpointerleave = (e) => { if (e.pointerType === 'mouse') kapat(); };
  });
}

// Çubuk grafik (günlük yanma): [{et, v, ek, vurgu}] + isteğe bağlı çizgi (dış sıcaklık)
export function cubukGrafik(veri, { birim = '', cizgi = null, H = 170, renk = 'var(--tur)' } = {}) {
  const W = 360, ust = 14, alt = 22, n = veri.length;
  const max = Math.max(1, ...veri.map((d) => d.v || 0));
  const bw = W / n, y = (v) => ust + (H - ust - alt) * (1 - v / max);
  let s = '';
  [0.5, 1].forEach((f) => { s += `<line x1="0" x2="${W}" y1="${y(max * f)}" y2="${y(max * f)}" class="iz"/><text x="2" y="${y(max * f) - 3}" class="eks">${sayiTR(max * f, max * f < 3 ? 1 : 0)}${birim}</text>`; });
  veri.forEach((d, i) => {
    const h = (H - ust - alt) * (d.v || 0) / max, xx = i * bw + bw * 0.18, w = bw * 0.64;
    s += `<rect x="${xx}" y="${H - alt - h}" width="${w}" height="${Math.max(d.v ? 2 : 0, h)}" rx="${Math.min(5, w / 2)}" fill="${d.vurgu ? renk : renk}" opacity="${d.vurgu ? 1 : d.tahmin ? .35 : .72}"/>`;
    if (n <= 14 || i % Math.ceil(n / 10) === 0 || i === n - 1) s += `<text x="${i * bw + bw / 2}" y="${H - 7}" class="eks" text-anchor="middle">${esc(d.et)}</text>`;
  });
  if (cizgi) {
    const v = cizgi.filter((a) => a != null); if (v.length > 1) {
      const lo = Math.min(...v) - 2, hi = Math.max(...v) + 2, yc = (a) => ust + (H - ust - alt) * (1 - (a - lo) / (hi - lo));
      const nok = []; cizgi.forEach((a, i) => { if (a != null) nok.push([i * bw + bw / 2, yc(a)]); });
      s += `<path d="${egri(nok)}" class="hava-cizgi"/>`;
      nok.forEach(([a, b]) => { s += `<circle cx="${a}" cy="${b}" r="2.6" class="hava-nokta"/>`; });
    }
  }
  return `<div class="cubuk"><svg viewBox="0 0 ${W} ${H}">${s}</svg></div>`;
}

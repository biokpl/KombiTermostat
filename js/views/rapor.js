// Rapor: gün gün ısıtma zaman çizelgesi (odalar, hedef, dış hava, yanma) ve haftalık/aylık yanma, gaz, tutar
import { $, $$, esc, sayiTR, dakika, ikon, derece } from '../ui.js';
import { oku } from '../db.js';
import { zamanGrafik, grafikBagla, cubukGrafik } from '../grafik.js';
import { hava, havaAralik } from '../hava.js';
import { hesapla, bugun, ekle, AYLAR } from '../dogalgaz.js';
import { ODA_RENK } from './pano.js';

let gorunum = 'gun', secili = null;
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const tarihAd = (g) => { const d = new Date(+g.slice(0, 4), +g.slice(5, 7) - 1, +g.slice(8, 10)); return `${+g.slice(8, 10)} ${AYLAR[d.getMonth()]} ${GUNLER[d.getDay()]}`; };
const kisaG = (g) => `${+g.slice(8, 10)}`;

// bir günün 10 dakikalık kayıtları (Firebase gecmis/YYYY-AA-GG), bellekte saklanır
async function gunYukle(st, g) {
  st.gecmisGun ||= {};
  if (st.gecmisGun[g] && g !== bugun()) return st.gecmisGun[g];
  const v = await oku(`gecmis/${g}`).catch(() => null) || {};
  const liste = Object.entries(v).map(([hhmm, k]) => ({ t: new Date(+g.slice(0, 4), +g.slice(5, 7) - 1, +g.slice(8, 10), +hhmm.slice(0, 2), +hhmm.slice(2, 4)).getTime(), r: k.r ?? null, h: k.h ?? null, y: k.y || 0, o: k.o || null }))
    .sort((a, b) => a.t - b.t);
  st.gecmisGun[g] = liste;
  return liste;
}

function model(st) {
  try {
    const r = hesapla({ faturalar: Object.values(st.faturalar || {}), gunluk: st.gunluk || {}, sayac: st.sayac || {} });
    return { gaz: (dk) => r.model.taban + r.model.oran * dk / 60, tl: (sm3) => sm3 * r.uid * r.fiyat * 1.2 };
  } catch { return null; }
}

export function rapor(st, kok, neden) {
  secili ||= bugun();
  const eski = neden && $('#rIc', kok);                          // yenilemede eskisi yeni veri gelene kadar ekranda kalır
  if (eski) { if (gorunum === 'gun') gunCiz(st, eski); else donemCiz(st, eski, gorunum === 'hafta' ? 7 : 30); return; }
  kok.innerHTML = `
    <section class="k ust-sec">
      <div class="sec" id="rGor">${[['gun', 'Gün'], ['hafta', 'Hafta'], ['ay', '30 gün']].map(([k, ad]) => `<button data-g="${k}" class="${gorunum === k ? 's' : ''}" style="--r:var(--tur)">${ad}</button>`).join('')}</div>
    </section>
    <div id="rIc"><div class="yukleniyor"><div class="donen"></div></div></div>`;
  $$('#rGor button', kok).forEach((b) => b.onclick = () => { gorunum = b.dataset.g; rapor(st, kok); });
  const ic = $('#rIc', kok);
  if (gorunum === 'gun') gunCiz(st, ic); else donemCiz(st, ic, gorunum === 'hafta' ? 7 : 30);
}

async function gunCiz(st, ic) {
  const g = secili, liste = await gunYukle(st, g);
  if (g !== secili || !ic.isConnected) return;
  const bas = new Date(+g.slice(0, 4), +g.slice(5, 7) - 1, +g.slice(8, 10)).getTime(), bit = bas + 864e5;
  const odalar = st.durum?.s || [];
  const seriler = [];
  const odaVar = liste.some((k) => k.o);
  if (odaVar) odalar.forEach((s) => { if (liste.some((k) => k.o?.[s.i] != null)) seriler.push({ ad: s.ad, renk: ODA_RENK[s.rol] || ODA_RENK[0], al: (k) => k.o?.[s.i] ?? null }); });
  if (!seriler.length) seriler.push({ ad: 'Karar veren oda', renk: '#ff8a3d', al: (k) => k.r });
  const yanDk = liste.reduce((t, k) => t + (k.y || 0), 0);
  const gn = st.gunluk?.[g];
  const dk = gn?.dk ?? yanDk, cevrim = gn?.cevrim;
  const m = model(st), hv = hava.gunluk[g];
  const sicaklar = seriler.flatMap((s) => liste.map((k) => s.al(k)).filter((v) => v != null));
  ic.innerHTML = `
    <section class="k">
      <div class="gun-nav"><button class="ikon-btn" id="gGeri" aria-label="Önceki gün">${ikon('sol', 22)}</button>
        <div><b>${g === bugun() ? 'Bugün' : g === ekle(bugun(), -1) ? 'Dün' : esc(tarihAd(g))}</b><small>${esc(tarihAd(g))}</small></div>
        <button class="ikon-btn" id="gIleri" aria-label="Sonraki gün" ${g >= bugun() ? 'disabled' : ''}>${ikon('sag', 22)}</button></div>
      ${zamanGrafik({ bas, bit, kayitlar: liste, hava: havaAralik(bas, bit), hedef: true, yanma: true, seriler, H: 210 })}
      <div class="lejant">${seriler.map((s) => `<span><i style="background:${s.renk}"></i>${esc(s.ad)}</span>`).join('')}<span><i class="kesikli"></i>hedef</span><span><i style="background:var(--mav)"></i>dışarı</span><span><i style="background:var(--kir);height:8px;width:8px;border-radius:2px"></i>yandı</span></div>
    </section>
    <section class="k"><h2>Günün özeti</h2>
      <div class="ist">
        <div><span>Kombi yandı</span><b>${dakika(dk)}</b><em>${cevrim != null ? `${cevrim} kez` : ''}</em></div>
        ${m ? `<div><span>Tahmini gaz</span><b>${sayiTR(m.gaz(dk), 1)} <small>sm³</small></b><em>~${sayiTR(m.tl(m.gaz(dk)), 0)} ₺</em></div>` : ''}
        <div><span>Dışarı</span><b>${hv ? `${sayiTR(hv.ort, 1)}°` : '–'}</b><em>${hv ? `en düşük ${sayiTR(hv.min, 0)}° · en yüksek ${sayiTR(hv.max, 0)}°` : 'hava verisi yok'}</em></div>
        <div><span>Odalar</span><b>${sicaklar.length ? `${derece(Math.min(...sicaklar))}–${derece(Math.max(...sicaklar))}°` : '–'}</b><em>günün en düşük – en yükseği</em></div>
      </div>
      ${!liste.length ? '<div class="not">Bu gün için kayıt yok (kombi ünitesi kayıtları 32 gün saklar).</div>' : !odaVar ? '<div class="not">Odaların ayrı eğrileri 21 Aralık 2026\'dan sonraki kayıtlarda var.</div>' : ''}
    </section>`;
  grafikBagla(ic);
  $('#gGeri', ic).onclick = () => { secili = ekle(secili, -1); gunCiz(st, ic); };
  $('#gIleri', ic).onclick = () => { if (secili < bugun()) { secili = ekle(secili, 1); gunCiz(st, ic); } };
}

function donemCiz(st, ic, n) {
  const m = model(st), b = bugun();
  const gunler = []; for (let i = n - 1; i >= 0; i--) gunler.push(ekle(b, -i));
  const veri = gunler.map((g) => ({ g, dk: st.gunluk?.[g]?.dk ?? null, cevrim: st.gunluk?.[g]?.cevrim ?? null }));
  const onceki = []; for (let i = 2 * n - 1; i >= n; i--) onceki.push(st.gunluk?.[ekle(b, -i)]?.dk ?? null);
  const top = veri.reduce((t, x) => t + (x.dk || 0), 0), topOnce = onceki.reduce((t, x) => t + (x || 0), 0);
  const olcGun = veri.filter((x) => x.dk != null).length, onceGun = onceki.filter((x) => x != null).length;
  const gaz = m ? veri.reduce((t, x) => t + (x.dk != null ? m.gaz(x.dk) : 0), 0) : null;
  const fark = onceGun >= n * 0.6 && olcGun >= n * 0.6 && topOnce ? (top / olcGun - topOnce / onceGun) / (topOnce / onceGun) * 100 : null;
  const ort = olcGun ? top / olcGun : 0;
  const disOrt = veri.map((x) => hava.gunluk[x.g]?.ort ?? null);
  const enCok = veri.reduce((e, x) => (x.dk ?? -1) > (e?.dk ?? -1) ? x : e, null);
  ic.innerHTML = `
    <section class="k"><h2>Günlük yanma süresi <small>${n === 7 ? 'son 7 gün' : 'son 30 gün'}</small></h2>
      ${cubukGrafik(veri.map((x) => ({ et: n === 7 ? ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'][new Date(+x.g.slice(0, 4), +x.g.slice(5, 7) - 1, +x.g.slice(8, 10)).getDay()] : kisaG(x.g), v: (x.dk || 0) / 60, vurgu: x.g === b, tahmin: x.g === b })), { cizgi: disOrt, birim: ' sa' })}
      <div class="lejant"><span><i style="background:var(--tur)"></i>yanma (saat)</span><span><i style="background:var(--mav)"></i>dış ortalama °C</span></div>
    </section>
    <section class="k"><h2>Dönem özeti</h2>
      <div class="ist">
        <div><span>Toplam yanma</span><b>${dakika(top)}</b><em>günde ort. ${dakika(Math.round(ort))}</em></div>
        ${m ? `<div><span>Tahmini gaz</span><b>${sayiTR(gaz, 0)} <small>sm³</small></b><em>~${sayiTR(m.tl(gaz), 0)} ₺ (sıcak su dahil)</em></div>` : ''}
        <div><span>Önceki döneme göre</span><b class="${fark == null ? '' : fark > 0 ? 'kirmizi' : 'yesil'}">${fark == null ? '–' : `${fark > 0 ? '+' : ''}${sayiTR(fark, 0)}%`}</b><em>${fark == null ? 'karşılaştırmak için veri az' : 'günlük ortalama yanma'}</em></div>
        <div><span>En çok yanan gün</span><b>${enCok?.dk ? dakika(enCok.dk) : '–'}</b><em>${enCok?.dk ? esc(tarihAd(enCok.g)) : ''}</em></div>
      </div>
      ${olcGun < n ? `<div class="not">${n - olcGun} günün yanma kaydı yok (kombi ünitesi o günlerde ölçmüyordu ya da kapalıydı).</div>` : ''}
    </section>`;
}

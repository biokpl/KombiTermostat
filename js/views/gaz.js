// Doğalgaz: bu ayın kademe durumu, aylık tüketim, faturalar
import { $, esc, sayiTR, ikon, sayfaAc } from '../ui.js';
import { hesapla, ayAdi, bugun, AYLAR, K2_ORAN, ekle } from '../dogalgaz.js';
import { faturaBolumu, faturaBagla } from './faturalar.js';

const tarihK = (g) => `${+g.slice(8, 10)} ${AYLAR[+g.slice(5, 7) - 1].slice(0, 3)}`;
const durumRenk = (a) => a.asar ? '#ff5d5d' : a.oranYuzde >= 85 ? '#f2c94c' : '#3ecf8e';
const durumEtiketi = (a) => a.asar ? '<span class="etiket k2">2. kademe</span>' : a.oranYuzde >= 85 ? '<span class="etiket risk">sınıra yakın</span>' : '<span class="etiket k1">1. kademe</span>';

// Yarım daire gösterge: dolu kısım bugüne kadar, soluk kısım ay sonu tahmini
function gosterge(a) {
  const R = 120, L = Math.PI * R, renk = durumRenk(a), oran = (v) => Math.max(0, Math.min(1, v / a.limit));
  const yay = (o, op) => o <= 0.004 ? '' : `<path d="M30 146A${R} ${R} 0 0 1 270 146" stroke="${renk}" stroke-opacity="${op}" stroke-dasharray="${o * L} ${L * 2}" class="gs"/>`;
  return `<div class="gosterge"><svg viewBox="0 0 300 160" role="img" aria-label="Sınırın yüzde ${sayiTR(a.oranYuzde, 0)} kadarı"><path d="M30 146A${R} ${R} 0 0 1 270 146" class="gs gs-z"/>${yay(oran(a.toplam), .32)}${yay(oran(a.kesin + a.tahmin0), 1)}</svg>
    <div><span>Ay sonu tahmini</span><b>${sayiTR(a.toplam, 0)}<small> sm³</small></b><em>sınır ${sayiTR(a.limit, 0)} sm³</em></div></div>`;
}

// Aylık sütunlar: sütun tüketim, kısa çizgi o ayın sınırı; dokununca ayrıntı
function ayGrafik(l) {
  const W = 360, H = 176, ust = 20, alt = 22, bw = W / l.length, max = Math.max(1, ...l.map((x) => Math.max(x.toplam, x.limit))) * 1.04;
  const y = (v) => ust + (H - ust - alt) * (1 - v / max);
  return `<div class="cubuk"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Aylık doğalgaz tüketimi ve sınırlar">${l.map((x, i) => {
    const w = Math.min(26, bw * .58), cx = i * bw + bw / 2, yy = y(x.toplam), h = Math.max(2, H - alt - yy), c = durumRenk(x), ys = y(x.limit), yv = ys < yy + 3 && ys > yy - 18 ? ys - 5 : yy - 5;   // sayı sınır çizgisine binmesin
    return `<g data-ay="${x.ay}" style="cursor:pointer"><rect x="${i * bw}" y="0" width="${bw}" height="${H}" fill="transparent"/>
      <rect x="${cx - w / 2}" y="${H - alt - h}" width="${w}" height="${h}" rx="${Math.min(6, h / 2)}" fill="${c}" opacity="${x.tamKesin ? .9 : .38}"/>
      <path d="M${cx - w / 2 - 3} ${y(x.limit)}h${w + 6}" class="ay-sinir"/>
      <text x="${cx}" y="${yv}" class="ay-v" text-anchor="middle">${sayiTR(x.toplam, 0)}</text>
      <text x="${cx}" y="${H - 6}" class="eks" text-anchor="middle">${AYLAR[+x.ay.slice(5, 7) - 1].slice(0, 3)}</text></g>`;
  }).join('')}</svg></div>`;
}

export function gaz(st, kok) {
  const r = hesapla({ faturalar: Object.values(st.faturalar || {}), gunluk: st.gunluk || {}, sayac: st.sayac || {} });
  const a = r.buAy, m = r.model, b = bugun();
  const acik = r.donemler.find((d) => !d.kesin && d.ilk <= b && b < d.son);
  if (!a) { kok.innerHTML = faturaBolumu(st); return faturaBagla(st, kok); }

  const mesaj = a.butce == null ? '' : a.butce <= 0
    ? `<div class="uyari kir">${ikon('uyari', 18)}<div>Bu ayın sınırı tahminen <b>aşıldı</b>. Ayın tüketiminin tamamı 2. kademeden faturalanır.</div></div>`
    : `<div class="uyari ${a.asar ? 'kir' : a.oranYuzde >= 85 ? '' : 'yes'}">${ikon(a.asar || a.oranYuzde >= 85 ? 'uyari' : 'onay', 18)}<div>1. kademede kalmak için günde en çok <b>${sayiTR(a.butce, 1)} sm³</b> kullanabilirsin. Şu anki gidiş günde <b>${sayiTR(m.gunlukTahmin, 1)} sm³</b>.</div></div>`;
  const aylar = r.aylar.filter((x) => x.ay <= ekle(b, 31).slice(0, 7)).slice(-7);
  const gf = r.gelecekFatura, gfAd = gf && AYLAR[+gf.son.slice(5, 7) - 1];
  const gelecek = !gf ? '' : `<section class="k"><h2>${gfAd} faturası <small>${tarihK(gf.ilk)} – ~${tarihK(gf.son)}</small></h2>${gf.belirsiz
    ? `<div class="uyari mav">${ikon('bilgi', 18)}<div>Bu dönemin çoğu ölçülmedi, tutarı tahmin edilemiyor. Faturan geldiyse aşağıdan <b>Ekle</b>, bir sonraki faturanın tahmini başlar.</div></div>`
    : `<div class="uclu"><div><span>${gf.bitti ? 'Tahmini tutar' : 'Beklenen tutar'}</span><b>~${sayiTR(Math.round(gf.tl / 10) * 10, 0)} ₺</b><em>KDV dahil</em></div><div><span>Tüketim</span><b>~${sayiTR(gf.sm3, 0)}</b><em>sm³</em></div><div><span>Günde</span><b>~${sayiTR(gf.sm3 / Math.max(1, (Date.parse(gf.son) - Date.parse(gf.ilk)) / 864e5), 1)}</b><em>sm³</em></div></div><div class="not">Güvence bedeli taksidi ve gecikme gibi ek kalemler dahil değil.</div>`}</section>`;
  const eksik = acik && !acik.okuma && acik.tabanGun;

  kok.innerHTML = `
    <section class="k gaz-ana"><h2>${ayAdi(a.ay)} ${durumEtiketi(a)}</h2>
      ${gosterge(a)}
      <div class="uclu"><div><span>Bugüne kadar</span><b>${sayiTR(a.kesin + a.tahmin0, 1)}</b><em>sm³</em></div><div><span>Tahmini tutar</span><b>${sayiTR(a.tl, 0)} ₺</b><em>KDV dahil</em></div><div><span>${a.asar ? '1. kademede' : '2. kademede'}</span><b>${sayiTR(a.asar ? a.tlK1 : a.tlK1 * K2_ORAN, 0)} ₺</b><em>olurdu</em></div></div>
      ${mesaj}
    </section>
    ${gelecek}
    <section class="k"><h2>Aylık tüketim <small>sm³</small></h2>
      ${ayGrafik(aylar)}
      <div class="lejant"><span><i style="background:#eef2f7"></i>1. kademe sınırı</span><span><i style="background:rgba(62,207,142,.38);height:9px;width:9px;border-radius:3px"></i>soluk: tahmin</span></div>
    </section>
    ${faturaBolumu(st)}
    <section class="ag"><div class="ag-ic"><button class="as" id="gNasil"><span class="as-ik" style="--t:#5aa9ff">${ikon('bilgi', 19)}</span><span class="as-y"><b>Tahmin nasıl yapılıyor</b><small>${eksik ? `${acik.tabanGun} gün ölçülmeden hesaplandı` : 'Kademe sınırları ve hesap yöntemi'}</small></span>${ikon('sag', 17, 'class="as-ok"')}</button></div></section>`;

  kok.querySelectorAll('[data-ay]').forEach((g) => g.addEventListener('click', () => {
    const x = r.aylar.find((y) => y.ay === g.dataset.ay);
    sayfaAc(`<h3>${ayAdi(x.ay)}</h3><dl class="bilgi"><div><dt>Tüketim</dt><dd>${sayiTR(x.toplam, 1)} sm³</dd></div><div><dt>1. kademe sınırı</dt><dd>${sayiTR(x.limit, 1)} sm³</dd></div><div><dt>Sınıra oranı</dt><dd>%${sayiTR(x.oranYuzde, 0)}</dd></div><div><dt>Kademe</dt><dd>${durumEtiketi(x)}</dd></div></dl>
      <div class="not">${x.tamKesin ? 'Faturadan geldi. Dönem tüketimi aylara gün sayısıyla bölünür.' : 'Bu ayın tamamı ya da bir kısmı tahmindir.'}</div>`);
  }));
  $('#gNasil', kok).onclick = () => sayfaAc(`<h3>Tahmin nasıl yapılıyor</h3>
    <dl class="bilgi"><div><dt>Sıcak su ve ocak</dt><dd>günde ${sayiTR(m.taban, 2)} sm³</dd></div><div><dt>Kombi ısıtırken</dt><dd>saatte ${sayiTR(m.oran, 2)} sm³</dd></div><div><dt>Önümüzdeki günler</dt><dd>günde ${sayiTR(m.gunlukTahmin, 1)} sm³</dd></div><div><dt>Birim fiyat</dt><dd>${sayiTR(r.fiyat, 4)} TL/kWh + KDV</dd></div>
      ${acik ? `<div><dt>Açık okuma dönemi</dt><dd>${tarihK(acik.ilk)} – ~${tarihK(acik.son)}</dd></div><div><dt>Dönem sonuna tahmin</dt><dd>${sayiTR(acik.bilinen + acik.gelecekGunSayisi * m.gunlukTahmin, 1)} sm³</dd></div>` : ''}</dl>
    ${eksik ? `<div class="uyari mav">${ikon('bilgi', 18)}<div>Bu dönemin ${acik.tabanGun} günü kombi ünitesi ölçmeye başlamadan önceydi. O günler son faturadaki ortalamayla hesaplandı, ısıtma yaptıysan tahmin düşük kalır. Sayaç okuması eklersen düzelir.</div></div>` : ''}
    <div class="not">Önümüzdeki günler, ısıtma içeren son faturandan mevsime göre hesaplanır; ölçülen günler arttıkça kombinin gerçek yanma süresi ağır basar. Taban tüketim: ${esc(m.tabanKaynak)}. Isıtma tüketimi: ${esc(m.kaynak)}. Sınırlar BOTAŞ'ın İstanbul konut aylık limitleridir; 2. kademe birim fiyatı yaklaşık 1,53 katıdır.</div>`);
  faturaBagla(st, kok);
}

// Doğalgaz: bu ayın kademe durumu, ay ay tüketim ve limit, tahminin dayanağı
import { $, esc, sayiTR, ikon } from '../ui.js';
import { hesapla, ayAdi, bugun, AYLAR, K2_ORAN, ekle } from '../dogalgaz.js';
import { faturaListesi, faturaDugmeleri, faturaBagla, sayacFormu } from './faturalar.js';

const tarihK = (g) => `${+g.slice(8, 10)} ${AYLAR[+g.slice(5, 7) - 1].slice(0, 3)}`;

function durumEtiketi(a) {
  if (a.asar) return '<span class="etiket k2">2. kademe</span>';
  if (a.oranYuzde >= 85) return '<span class="etiket risk">sınıra yakın</span>';
  return '<span class="etiket k1">1. kademe</span>';
}

export function gaz(st, kok) {
  const gunluk = st.gunluk || {}, faturalar = Object.values(st.faturalar || {});
  const r = hesapla({ faturalar, gunluk, sayac: st.sayac || {} });
  const a = r.buAy, m = r.model;
  const acik = r.donemler.find((d) => !d.kesin && d.ilk <= bugun() && bugun() < d.son);
  const bugunG = bugun();
  let ana = '<div class="not">Hesap için en az bir fatura gerekli.</div>';
  if (a) {
    const kesinY = Math.min(100, (a.kesin + a.tahmin0) / a.limit * 100), topY = Math.min(100, a.oranYuzde);
    const renk = a.asar ? 'var(--kir)' : a.oranYuzde >= 85 ? 'var(--sar)' : 'var(--yes)';
    const butceMetin = a.butce == null ? ''
      : a.butce <= 0 ? `<div class="uyari kir">Bu ayın sınırı tahminen <b>aşıldı</b>: ${AYLAR[+a.ay.slice(5, 7) - 1]} tüketiminin tamamı 2. kademeden faturalanır.</div>`
      : `<div class="uyari ${a.asar ? 'kir' : a.oranYuzde >= 85 ? '' : 'yes'}">1. kademede kalmak için kalan günlerde <b>günde en çok ${sayiTR(a.butce, 2)} sm³</b> kullanılabilir. Şu anki tahmin günde <b>${sayiTR(m.gunlukTahmin, 2)} sm³</b>.</div>`;
    ana = `
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:10px">
        <div><div class="not" style="margin:0">${ayAdi(a.ay)} · tahmini tüketim</div>
          <div class="buyuk">${sayiTR(a.toplam, 1)}<small> / ${sayiTR(a.limit, 2)} sm³</small></div></div>
        <div style="text-align:right">${durumEtiketi(a)}<div class="not" style="margin-top:6px">%${sayiTR(a.oranYuzde, 0)}</div></div>
      </div>
      <div class="olcer"><i style="width:${topY}%;background:${renk};opacity:.35"></i><i class="tah" style="width:${topY}%"></i><i style="width:${kesinY}%;background:${renk}"></i></div>
      <div class="lejant"><span><i style="background:${renk}"></i>bugüne kadar</span><span><i style="background:${renk};opacity:.35"></i>ay sonuna tahmin</span><span>sınır: günde ${sayiTR(a.limit / new Date(+a.ay.slice(0, 4), +a.ay.slice(5, 7), 0).getDate(), 2)} sm³</span></div>
      ${butceMetin}
      <div class="ist">
        <div><span>Tahmini tutar</span><b>${sayiTR(a.tl, 0)} ₺</b><em> KDV dahil</em></div>
        <div><span>${a.asar ? '1. kademede kalsaydı' : '2. kademeye geçseydi'}</span><b>${sayiTR(a.asar ? a.tlK1 : a.tlK1 * K2_ORAN, 0)} ₺</b></div>
      </div>`;
  }

  const gelecekAy = ekle(bugunG, 31).slice(0, 7);
  const satirlar = r.aylar.filter((x) => x.ay <= gelecekAy).slice(-14).reverse().map((x) => `
    <tr class="${x.tamKesin ? '' : 'tahmin'}"><td>${ayAdi(x.ay)}${x.tamKesin ? '' : ' *'}</td><td>${sayiTR(x.toplam, 1)}</td><td>${sayiTR(x.limit, 0)}</td><td>%${sayiTR(x.oranYuzde, 0)}</td><td>${durumEtiketi(x)}</td></tr>`).join('');

  kok.innerHTML = `
    <div class="k"><h2>Bu ay</h2>${ana}</div>
    ${acik ? `<div class="k"><h2>Açık okuma dönemi</h2>
      <div class="not" style="margin-top:0">${tarihK(acik.ilk)} – ~${tarihK(acik.son)} (sonraki okuma tahmini). Bu dönemin tüketimi BOTAŞ kuralına göre aylara gün sayısıyla bölünür.</div>
      <div class="ist" style="margin-top:10px">
        <div><span>Bugüne kadar</span><b>${sayiTR(acik.bilinen, 1)}</b><em> sm³</em></div>
        <div><span>Dönem sonuna tahmin</span><b>${sayiTR(acik.bilinen + acik.gelecekGunSayisi * m.gunlukTahmin, 1)}</b><em> sm³</em></div>
      </div>
      <div class="satir"><button class="btn" id="sayacBtn">Sayaç okuması ekle (isteğe bağlı)</button></div>
      ${acik.okuma ? `<div class="not">${tarihK(acik.okuma)} sayaç okuması hesaba katıldı.</div>`
        : acik.tabanGun ? `<div class="uyari mav">Bu dönemin ${acik.tabanGun} günü kombi ünitesi ölçmeye başlamadan önce; o günler son faturadaki ortalamayla (günde ${sayiTR(m.taban, 2)} sm³) hesaplandı. O günlerde ısıtma yaptıysan tahmin düşük kalır: sayaç okumasını girersen kesinleşir.</div>` : ''}
    </div>` : ''}
    <div class="k"><h2>Aylar <small>sm³</small></h2>
      <table><thead><tr><th>Ay</th><th>Tüketim</th><th>Sınır</th><th>Oran</th><th></th></tr></thead><tbody>${satirlar}</tbody></table>
      <div class="not">* tahmin. Faturalı aylar kesin (dönem tüketimi aylara gün sayısıyla bölünerek).</div>
    </div>
    <div class="k"><h2>Tahmin nasıl yapılıyor</h2>
      <div class="not" style="margin-top:0">Günlük tüketim = <b>${sayiTR(m.taban, 2)} sm³</b> (sıcak su + ocak, ${esc(m.tabanKaynak)}) + <b>${sayiTR(m.oran, 2)} sm³</b> × kombinin ısıtmada yandığı saat (${esc(m.kaynak)}${m.olculenSayisi ? '' : '; kombi ünitesinin ölçtüğü bir fatura dönemi tamamlanınca kendiliğinden ayarlanır'}).
      Son ${m.gunSayisiVeri || 0} günün ortalama yanma süresi <b>${sayiTR(m.ortSaat, 1)} saat</b>.</div>
      <div class="not">Sınırlar: BOTAŞ İstanbul konut aylık limitleri. Fiyat: son faturadaki birim fiyat ${sayiTR(r.fiyat, 4)} TL/kWh + %20 KDV; 2. kademe ≈ 1,53 katı.</div>
    </div>
    <div class="k"><h2>Faturalar</h2>${faturaDugmeleri()}<div style="margin-top:12px">${faturaListesi(st)}</div></div>`;
  $('#sayacBtn', kok)?.addEventListener('click', () => sayacFormu(st));
  faturaBagla(st, kok);
}

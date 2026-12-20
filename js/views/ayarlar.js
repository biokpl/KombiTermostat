// Ayarlar: sıcaklıklar ve koruma, odalar, faturalar, hesap, bağlantı bilgisi
import { $, $$, esc, derece, sure, toast, sayfaAc, sayfaKapat, ikon, sayiTR, pilIkon, sinyalIkon, anahtar } from '../ui.js';
import { gonder, ODA_RENK } from './pano.js';
import { zamanGrafik, grafikBagla } from '../grafik.js';
import { havaAralik } from '../hava.js';
import { faturaListesi, faturaDugmeleri, faturaBagla } from './faturalar.js';
import { oturum, cikisYap } from '../auth.js';
import { destek, bildirimAcik, bildirimAc, bildirimKapat } from '../bildirim.js';

const SICAK = [['konfor', 'Konfor'], ['eko', 'Eko'], ['gece', 'Gece'], ['sabit', 'Sabit mod'], ['tatil', 'Tatil'], ['donma', 'Donma koruması'], ['ust', 'Oda üst sınırı'], ['hist', 'Histerezis ±']];
const TAM = [['min_yanma', 'En az yanma (dk)'], ['min_bekleme', 'En az bekleme (dk)'], ['saat_max', 'Saatte en çok çevrim'], ['max_surekli', 'Aralıksız en çok (dk)'], ['mola', 'Mola (dk)'], ['hizli_dk', 'Hızlı ısıt (dk)'], ['led', 'LED parlaklığı %'], ['sensor_dk', 'Sensör zaman aşımı (dk)']];
const ROL = ['', 'Salon (gündüz kararı)', 'Yatak odası', 'Çocuk odası (gece kararı)', 'Diğer'];
let formDolu = false;

export function ayarlar(st, kok) {
  const d = st.durum || {}, a = d.a || {}, a2 = d.a2;
  kok.innerHTML = `
    <div class="k"><h2>Akıllı özellikler</h2>
      ${a2 ? `<div class="liste akilli">
        <div class="el"><span class="el-ik mav">${ikon('pencere', 20)}</span><div class="bos"><b>Açık pencere algılama</b><small>Karar veren odada sıcaklık 12 dk içinde ${derece(a2.pencere_dusus)} °C düşerse ısıtma ${a2.pencere_dk} dk durur ve haber verir. Başka odadaysa yalnız haber verir.</small></div>${anahtar('swPencere', a2.pencere)}</div>
        <div class="el"><span class="el-ik tur">${ikon('roket', 20)}</span><div class="bos"><b>Erken ısıtma</b><small>Daha sıcak bir program dilimi yaklaşınca (en çok ${a2.erken_max} dk önce) ev o saatte hazır olsun diye erken yakar.</small></div>${anahtar('swErken', a2.erken)}</div>
      </div>
      <div class="alanlar" id="akilliAlan" style="margin-top:12px">
        <label>Pencere: düşüş (°C)<input name="pencere_dusus" inputmode="decimal" value="${derece(a2.pencere_dusus)}"></label>
        <label>Pencere: bekleme (dk)<input name="pencere_dk" inputmode="numeric" value="${a2.pencere_dk}"></label>
        <label>Erken ısıtma: en çok (dk)<input name="erken_max" inputmode="numeric" value="${a2.erken_max}"></label>
      </div>
      <div class="not">${a2.hiz_n ? `Öğrenilen ısınma hızı: ev saatte yaklaşık <b>${sayiTR(a2.hiz / 100, 1)} °C</b> ısınıyor (${a2.hiz_n} yanmadan). Erken ısıtma ve "hedefte" tahmini bununla hesaplanır.` : `Isınma hızı henüz öğrenilmedi; şimdilik saatte ${sayiTR(a2.hiz / 100, 1)} °C varsayılıyor. Kombi hedefe ulaşarak birkaç kez yandıktan sonra kendisi öğrenir.`}</div>
      <div class="satir"><button class="btn yes" id="akilliKaydet">Kaydet</button></div>`
      : '<div class="not">Kombi ünitesi yazılımı 1.5.0 ve üstünde görünür.</div>'}
    </div>
    <div class="k"><h2>Sıcaklıklar <small>°C</small></h2>
      <div class="alanlar" id="sicak">${SICAK.map(([k, ad]) => `<label>${ad}<input name="${k}" inputmode="decimal" value="${a[k] != null ? derece(a[k]) : ''}"></label>`).join('')}</div>
    </div>
    <div class="k"><h2>Koruma</h2>
      <div class="alanlar" id="tam">${TAM.map(([k, ad]) => `<label>${ad}<input name="${k}" inputmode="numeric" value="${a[k] ?? ''}"></label>`).join('')}</div>
      <div class="not">Kısa çevrim koruması kombiyi gereksiz aç-kapadan korur. Donma tehlikesinde bekleme sınırları uygulanmaz.</div>
      <div class="satir"><button class="btn yes" id="ayarKaydet" ${d.a ? '' : 'disabled'}>Ayarları kaydet</button></div>
    </div>
    <div class="k"><h2>Odalar</h2>
      ${(d.s || []).length ? `<div class="liste">${d.s.map((s) => `<div class="el" data-i="${s.i}"><div class="bos"><b>${esc(s.ad)}</b><small>${ROL[s.rol] || ''} · ${derece(s.t)} °C · ${sure(s.yas)} önce${s.ofset ? ` · düzeltme ${derece(s.ofset)}` : ''}</small></div><span class="not" style="margin:0">›</span></div>`).join('')}</div>`
        : '<div class="not">Henüz oda sensörü yok.</div>'}
    </div>
    <div class="k"><h2>Bildirimler</h2>
      <div class="not" style="margin-top:0">Pil azalınca ya da bir odadan 30 dakika veri gelmeyince bu telefona haber verir.</div>
      <div class="satir"><button class="btn yes" id="bild" disabled>…</button></div>
    </div>
    <div class="k"><h2>Doğalgaz faturaları</h2>${faturaDugmeleri()}<div style="margin-top:12px">${faturaListesi(st)}</div></div>
    <div class="k"><h2>Hesap</h2>
      <div class="liste"><div class="el"><div class="bos"><b>${esc(oturum.user?.displayName || 'Google hesabı')}</b><small>${esc(oturum.user?.email || '')}</small></div><button class="btn" id="cikis">Çıkış</button></div></div>
    </div>
    <div class="k"><h2>Kombi ünitesi</h2>
      <div class="not" style="margin-top:0">Yazılım <b>${esc(d.surum || '–')}</b> · WiFi ${d.wifi ?? '–'} dBm · yerel adres ${esc(d.ip || '–')} · açık kalma ${sure(d.calisma)} · son veri ${sure((Date.now() - (d.ts || 0)) / 1000)} önce</div>
      <div class="not">Evdeyken ünitenin kendi sayfası: <b>http://kombi.local</b> (internet gerekmez).</div>
      <div class="not">Uygulama sürümü ${esc(st.surum)}</div>
    </div>`;

  $('#ayarKaydet', kok).onclick = () => {
    const v = {};
    $$('#sicak input, #tam input', kok).forEach((i) => { const x = i.value.trim(); if (x !== '') v[i.name] = x.replace('.', ','); });
    gonder(st, 'ayar', v, 'Ayarlar gönderildi');
  };
  $$('.el[data-i]', kok).forEach((e) => e.onclick = () => st.odaDuzenle(+e.dataset.i));
  if (a2) {
    $$('.anahtar', kok).forEach((b) => b.onclick = () => { b.classList.toggle('acik'); b.setAttribute('aria-checked', b.classList.contains('acik')); });
    $('#akilliKaydet', kok).onclick = () => {
      const v = { pencere: $('#swPencere', kok).classList.contains('acik') ? '1' : '0', erken: $('#swErken', kok).classList.contains('acik') ? '1' : '0' };
      $$('#akilliAlan input', kok).forEach((i) => { const x = i.value.trim(); if (x !== '') v[i.name] = x.replace('.', ','); });
      gonder(st, 'ayar', v, 'Akıllı özellikler gönderildi');
    };
  }
  const bd = $('#bild', kok);
  const bildCiz = async () => {
    const ac = await bildirimAcik();
    bd.disabled = !destek(); bd.textContent = !destek() ? 'Bu tarayıcıda yok' : ac ? 'Bildirimleri kapat' : 'Bildirimleri aç'; bd.className = `btn ${ac ? '' : 'yes'}`;
    bd.onclick = async () => {
      bd.disabled = true;
      try { if (ac) { await bildirimKapat(); toast('Bildirimler kapatıldı'); } else { await bildirimAc(); toast('Açıldı, birazdan deneme bildirimi gelecek', 4000); } }
      catch (e) { toast(e.message || 'Olmadı', 4000); }
      bildCiz();
    };
  };
  bildCiz();
  $('#cikis', kok).onclick = async () => { if (confirm('Çıkış yapılsın mı?')) { await cikisYap(); location.reload(); } };
  faturaBagla(st, kok);
}

export function odaDuzenle(st, i) {
  const d = st.durum || {}, s = (d.s || []).find((x) => x.i === i);
  if (!s) return;
  const renk = ODA_RENK[s.rol] || ODA_RENK[0];
  const liste = st.gecmis24 || [], simdi = Date.now(), bas = simdi - 864e5;
  const deg = liste.map((k) => k.o?.[i]).filter((v) => v != null);
  const karar = d.ref_ad === s.ad;
  sayfaAc(`
    <div class="oda-bas" style="--oda:${renk}"><div><h3>${esc(s.ad)}</h3><div class="not" style="margin:2px 0 0">${ROL[s.rol] || ''}${karar ? ' · şu an kararı veren oda' : ''}</div></div>
      <div class="oda-bas-t">${derece(s.t)}<sup>°</sup></div></div>
    ${zamanGrafik({ bas, bit: simdi, kayitlar: liste, hava: havaAralik(bas, simdi), hedef: karar, yanma: true, seriler: [{ ad: s.ad, renk, al: (k) => k.o?.[i] ?? null }], H: 180 })}
    <div class="ist" style="margin-top:10px">
      <div><span>24 saat</span><b>${deg.length ? `${derece(Math.min(...deg))}–${derece(Math.max(...deg))}°` : '–'}</b><em>en düşük – en yüksek</em></div>
      <div><span>Pil</span><b class="ikonlu-b">${s.pil && s.pily >= 0 ? `${pilIkon(s.pily, 20)} %${s.pily}` : '–'}</b><em>${s.pil ? `${sayiTR(s.pil / 1000, 2)} V` : ''}</em></div>
      <div><span>Sinyal</span><b class="ikonlu-b">${sinyalIkon(s.rssi, 18)} ${s.rssi || '–'}</b><em>dBm · ${sure(s.yas)} önce</em></div>
    </div>
    <h4>Ayarlar</h4>
    <div class="not" style="margin-top:0">Cihaz ${esc(s.mac)} · ${['Deneme', 'Salon ünitesi', 'Oda sensörü'][s.cihaz] || ''}</div>
    <div class="alanlar" style="margin-top:10px">
      <label>Ad<input id="oAd" maxlength="15" value="${esc(s.ad)}"></label>
      <label>Görev<select id="oRol">${[1, 2, 3, 4].map((r) => `<option value="${r}" ${r === s.rol ? 'selected' : ''}>${ROL[r]}</option>`).join('')}</select></label>
      <label>Sıcaklık düzeltme (°C)<input id="oOf" inputmode="decimal" value="${derece(s.ofset)}"></label>
      <label>Pil düzeltme (V)<input id="oPk" inputmode="decimal" value="${s.pilk != null ? sayiTR(s.pilk / 1000, 2) : ''}"></label>
    </div>
    <div class="not">Sıcaklık: sensör gerçeğe göre fazla gösteriyorsa eksi yaz (ör. −0,5). Pil: multimetreyle ölçtüğün değer ile sensörün ham okuması arasındaki fark (ör. 0,05).</div>
    <div class="satir"><button class="btn kir" id="oSil">${ikon('sil', 18)} Sil</button><button class="btn" id="oVaz">Vazgeç</button><button class="btn yes" id="oKay">Kaydet</button></div>`, (k) => {
    grafikBagla(k);
    $('#oVaz', k).onclick = sayfaKapat;
    $('#oKay', k).onclick = () => {
      const v = { i: String(i), ad: $('#oAd', k).value.trim(), rol: $('#oRol', k).value, ofset: $('#oOf', k).value.replace('−', '-').replace('.', ',') };
      const pk = $('#oPk', k).value.trim().replace('−', '-').replace(',', '.');
      if (pk !== '' && Number.isFinite(+pk)) v.pilk = String(Math.round(+pk * 1000));
      sayfaKapat(); gonder(st, 'sensor', v, 'Oda ayarı gönderildi');
    };
    $('#oSil', k).onclick = () => { if (confirm('Bu oda sensörü silinsin mi? Açık kalırsa bir sonraki ölçümde yeniden eklenir.')) { sayfaKapat(); gonder(st, 'sensor', { i: String(i), sil: '1' }, 'Silme gönderildi'); } };
  });
}

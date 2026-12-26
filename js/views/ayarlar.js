// Ayarlar: gruplanmış satırlar; her satır kendi sayfasında değiştirilir ve hemen kaydedilir
import { $, $$, esc, derece, sure, toast, sayfaAc, sayfaKapat, ikon, sayiTR, pilIkon, sinyalIkon, anahtar, degerSec } from '../ui.js';
import { gonder, ODA_RENK, MOD, MOD_IK, MOD_RENK } from './pano.js';
import { zamanGrafik, grafikBagla } from '../grafik.js';
import { oturum, cikisYap } from '../auth.js';
import { destek, bildirimAcik, bildirimAc, bildirimKapat } from '../bildirim.js';

const ROL = ['', 'Salon (gündüz kararı)', 'Yatak odası', 'Çocuk odası (gece kararı)', 'Diğer'];

// anahtar: ad, açıklama, simge, renk, en az, en çok, adım, birim (°C değerleri 0,01 °C olarak gelir)
const D = {
  konfor: ['Konfor', 'Evdeyken. Programdaki Konfor dilimlerinde geçerli.', 'gunes', '#ff8a3d', 10, 28, .5, '°'],
  eko: ['Eko', 'Tasarruf. Programdaki Eko dilimlerinde geçerli.', 'yaprak', '#4fb3ff', 8, 25, .5, '°'],
  gece: ['Gece', 'Uyurken. Kararı çocuk odası verir.', 'ay', '#9b7bff', 8, 25, .5, '°'],
  sabit: ['Sabit mod', 'Sabit modda gün boyu tutulan sıcaklık.', 'termometre', '#ff8a3d', 8, 28, .5, '°'],
  tatil: ['Tatil modu', 'Evde kimse yokken en soğuk oda bunun altına inmez.', 'bavul', '#5aa9ff', 5, 20, .5, '°'],
  ust: ['Oda üst sınırı', 'Herhangi bir oda bu sıcaklığa ulaşınca kombi durur.', 'uyari', '#ff5d5d', 18, 30, .5, '°'],
  donma: ['Donma koruması', 'Kapalı modda bile oda bunun altına inerse kombi yanar.', 'kar', '#5aa9ff', 4, 12, .5, '°'],
  hist: ['Hassasiyet', 'Hedefin bu kadar altında yanar, bu kadar üstünde durur. Küçük değer kombiyi daha sık yakar.', 'ayarlar', '#8f9bab', .1, 1, .1, '°'],
  min_yanma: ['En az yanma', 'Kombi yandıktan sonra en az bu kadar çalışır.', 'alevC', '#ff8a3d', 0, 30, 1, ' dk'],
  min_bekleme: ['En az bekleme', 'Kombi durduktan sonra en az bu kadar bekler.', 'saat', '#8f9bab', 0, 30, 1, ' dk'],
  saat_max: ['Saatte en çok yanma', 'Bir saat içinde en çok kaç kez yanabileceği.', 'rapor', '#f2c94c', 1, 10, 1, ' kez'],
  max_surekli: ['Aralıksız en çok', 'Bu süre hiç durmadan yanarsa kombi mola verir.', 'kalkan', '#3ecf8e', 30, 720, 10, ' dk'],
  mola: ['Mola süresi', 'Aralıksız çalışma sınırına ulaşınca verilen mola.', 'saat', '#3ecf8e', 5, 60, 5, ' dk'],
  hizli_dk: ['Hızlı ısıt süresi', 'Hızlı ısıt düğmesi kombiyi bu kadar çalıştırır.', 'alevC', '#ff5f45', 5, 180, 5, ' dk'],
  sensor_dk: ['Sensör bekleme süresi', 'Odadan bu kadar süre veri gelmezse o oda hesaba katılmaz.', 'wifi', '#8f9bab', 3, 60, 1, ' dk'],
  led: ['Işık parlaklığı', 'Kombi ünitesinin üstündeki ışık. 0 yaparsan ışık yanmaz.', 'ampul', '#f2c94c', 0, 100, 5, ' %'],
  pencere_dusus: ['Algılama eşiği', '12 dakika içinde sıcaklık bu kadar düşerse pencere açık sayılır.', 'pencere', '#5aa9ff', .3, 2, .1, '°'],
  pencere_dk: ['Isıtmayı durdurma', 'Pencere algılanınca kombinin duracağı süre.', 'saat', '#5aa9ff', 5, 60, 5, ' dk'],
  erken_max: ['En erken başlama', 'Erken ısıtma, dilimden en çok bu kadar önce başlayabilir.', 'roket', '#ff8a3d', 30, 240, 15, ' dk'],
};
const okuD = (a, k) => a?.[k] == null ? null : D[k][7] === '°' ? a[k] / 100 : a[k];
const yazD = (a, k) => { const v = okuD(a, k); return v == null ? '–' : `${sayiTR(v, D[k][7] === '°' ? 1 : 0)}${D[k][7]}`; };

const satir = ({ id, ik, renk, ad, alt = '', deger = '', ok = true, sag = '' }) => `<${sag ? 'div' : 'button'} class="as" ${id}><span class="as-ik" style="--t:${renk}">${ikon(ik, 19)}</span><span class="as-y"><b>${ad}</b>${alt ? `<small>${alt}</small>` : ''}</span>${deger ? `<span class="as-d">${deger}</span>` : ''}${sag || (ok ? ikon('sag', 17, 'class="as-ok"') : '')}</${sag ? 'div' : 'button'}>`;
const dSatir = (a, k) => satir({ id: `data-d="${k}"`, ik: D[k][2], renk: D[k][3], ad: D[k][0], deger: yazD(a, k) });
const grup = (ad, ic, not = '') => `<section class="ag"><h2>${ad}</h2><div class="ag-ic">${ic}</div>${not ? `<p>${not}</p>` : ''}</section>`;

// Sayfada görünen değerler: arkadan gelen veri bunları değiştirdiyse sayfa yeniden çizilir
let cizilen = '', bildAcik = false;
const imza = (st) => { const d = st.durum || {}; return JSON.stringify([d.a, d.a2, (d.s || []).map((s) => ({ ...s, yas: 0 })), oturum.user?.email]); };
export const ayarlarDegisti = (st) => imza(st) !== cizilen;

export function ayarlar(st, kok) {
  cizilen = imza(st);
  const d = st.durum || {}, a = d.a || {}, a2 = d.a2;
  const ad = oturum.user?.displayName || 'Google hesabı';
  kok.innerHTML = `
    ${grup('Sıcaklıklar', ['konfor', 'eko', 'gece', 'sabit', 'tatil'].map((k) => dSatir(a, k)).join(''))}
    ${grup('Odalar', (d.s || []).map((s) => satir({ id: `data-i="${s.i}"`, ik: 'termometre', renk: ODA_RENK[s.rol] || ODA_RENK[0], ad: esc(s.ad), alt: [s.rol === 3 ? 'Gece kararını verir' : s.rol === 1 ? 'Gündüz kararını verir' : '', s.pily >= 0 && s.pil ? `Pil %${s.pily}` : ''].filter(Boolean).join(' · '), deger: `${derece(s.t)}°` })).join('') || '<div class="as"><span class="as-y"><small>Henüz oda sensörü yok.</small></span></div>')}
    ${a2 ? grup('Akıllı özellikler', `
      ${satir({ id: '', ik: 'pencere', renk: '#5aa9ff', ad: 'Açık pencere algılama', alt: 'Sıcaklık hızla düşerse ısıtmayı durdurur', sag: anahtar('swPencere', a2.pencere) })}
      ${a2.pencere ? dSatir(a2, 'pencere_dusus') + dSatir(a2, 'pencere_dk') : ''}
      ${satir({ id: '', ik: 'roket', renk: '#ff8a3d', ad: 'Erken ısıtma', alt: 'Ev, program saatinde ısınmış olur', sag: anahtar('swErken', a2.erken) })}
      ${a2.erken ? dSatir(a2, 'erken_max') : ''}`,
    a2.hiz_n ? `Öğrenilen ısınma hızı: saatte yaklaşık ${sayiTR(a2.hiz / 100, 1)} °C.` : 'Evin ısınma hızı, kombi birkaç kez hedefe ulaşınca öğrenilir.') : ''}
    ${grup('Koruma ve sınırlar', ['ust', 'donma'].map((k) => dSatir(a, k)).join('') + satir({ id: 'id="gelismis"', ik: 'ayarlar', renk: '#8f9bab', ad: 'Kombi çalışma ayarları', alt: 'Hassasiyet, yanma, bekleme ve mola süreleri' }))}
    ${grup('Kombi ünitesi', satir({ id: 'id="isik"', ik: 'ampul', renk: '#3ecf8e', ad: 'Işık renkleri ve düğme', alt: 'Ünitenin üstündeki ışık ne anlatıyor' }) + dSatir(a, 'led') + dSatir(a, 'hizli_dk') + satir({ id: 'id="cihaz"', ik: 'islem', renk: '#8f9bab', ad: 'Cihaz bilgisi', deger: d.surum ? esc(d.surum) : '–' }))}
    ${grup('Uygulama', satir({ id: '', ik: 'zil', renk: '#f2c94c', ad: 'Bildirimler', alt: 'Pil azalınca, sensör susunca, pencere açık kalınca', sag: anahtar('swBild', bildAcik) }) + satir({ id: 'id="modlar"', ik: 'bilgi', renk: '#5aa9ff', ad: 'Modlar nasıl çalışır' }))}
    ${grup('Hesap', satir({ id: '', ik: 'kullanici', renk: '#b07cff', ad: esc(ad), alt: esc(oturum.user?.email || ''), sag: '<button class="btn kucuk" id="cikis">Çıkış</button>' }))}
    <div class="surum">Kombi Termostat ${esc(st.surum)}</div>`;
  degerBagla(st, kok, () => { if (st.sekme === 'ayarlar') ayarlar(st, kok); });

  $$('[data-i]', kok).forEach((e) => e.onclick = () => st.odaDuzenle(+e.dataset.i));
  $('#gelismis', kok).onclick = () => gelismisAc(st, kok);
  $('#isik', kok).onclick = isikAc;
  $('#modlar', kok).onclick = () => modAc(st);
  $('#cihaz', kok).onclick = () => cihazAc(st);
  for (const [id, k] of [['swPencere', 'pencere'], ['swErken', 'erken']]) {
    const b = $(`#${id}`, kok); if (!b) continue;
    b.setAttribute('aria-label', k === 'pencere' ? 'Açık pencere algılama' : 'Erken ısıtma');
    b.onclick = async () => {
      const yeni = a2[k] ? 0 : 1; b.disabled = true;
      if (await gonder(st, 'ayar', { [k]: String(yeni) }, yeni ? 'Açıldı' : 'Kapatıldı')) a2[k] = yeni;
      if (st.sekme === 'ayarlar') ayarlar(st, kok);
    };
  }
  const bd = $('#swBild', kok); bd.setAttribute('aria-label', 'Bildirimler'); bd.disabled = true;
  const bildCiz = async () => {
    const ac = await bildirimAcik().catch(() => false);
    bildAcik = ac; bd.disabled = !destek(); bd.classList.toggle('acik', ac); bd.setAttribute('aria-checked', ac);
    bd.onclick = async () => {
      bd.disabled = true;
      try { if (ac) { await bildirimKapat(); toast('Bildirimler kapatıldı'); } else { await bildirimAc(); toast('Açıldı, birazdan deneme bildirimi gelecek', 4000); } }
      catch (e) { toast(e.message || 'Olmadı', 4000); }
      bildCiz();
    };
  };
  bildCiz();
  $('#cikis', kok).onclick = async () => { if (confirm('Çıkış yapılsın mı?')) { await cikisYap(); location.reload(); } };
}

// data-d satırları: değer sayfasını aç, kaydet
function degerBagla(st, kok, sonra) {
  $$('[data-d]', kok).forEach((e) => e.onclick = () => {
    const k = e.dataset.d, x = D[k], d = st.durum, kay = k in (d?.a2 || {}) ? d.a2 : d?.a, c = x[7] === '°';
    if (!kay) return toast('Kombi ünitesinden veri bekleniyor');
    degerSec({
      baslik: x[0], aciklama: x[1], renk: x[3], min: x[4], max: x[5], adim: x[6], birim: x[7], ondalik: c ? 1 : 0, deger: okuD(kay, k),
      uyari: (v) => ['konfor', 'eko', 'gece', 'sabit'].includes(k) && v * 100 + (d.a.hist || 30) > d.a.ust ? `Oda üst sınırı ${derece(d.a.ust)}°. Herhangi bir oda bu sınıra ulaşınca kombi durur, hedefe varılamayabilir.`
        : k === 'ust' && v * 100 < d.a.konfor + (d.a.hist || 30) ? `Konfor sıcaklığı ${derece(d.a.konfor)}°. Sınır bu kadar düşükken hedefe varılamayabilir.` : '',
    }, async (v) => {
      if (await gonder(st, 'ayar', { [k]: String(v).replace('.', ',') }, `${x[0]}: ${sayiTR(v, c ? 1 : 0)}${x[7]}`)) kay[k] = c ? Math.round(v * 100) : v;
      sonra();
    });
  });
}

function gelismisAc(st, kok) {
  const a = st.durum?.a || {};
  sayfaAc(`<h3>Kombi çalışma ayarları</h3><div class="not" style="margin-top:0">Bu değerler kombiyi sık yanıp sönmekten korur. Çoğu ev için olduğu gibi kalmaları uygundur.</div>
    <div class="ag-ic" style="margin-top:14px">${['hist', 'min_yanma', 'min_bekleme', 'saat_max', 'max_surekli', 'mola', 'sensor_dk'].map((k) => dSatir(a, k)).join('')}</div>`,
  (k) => degerBagla(st, k, () => { if (st.sekme === 'ayarlar') { ayarlar(st, kok); gelismisAc(st, kok); } }));
}

const ISIK = [
  ['#34d77f', 'Yeşil', 'Kombi yanmıyor, sistem hazır. Oda yeterince sıcak ya da bekleme süresi doluyor.'],
  ['#ff4b4b', 'Kırmızı', 'Ünite kombiye "yan" diyor, ısıtma açık.'],
  ['#b45cff', 'Mor', 'Kapalı mod seçili. Yalnız donma koruması çalışır.'],
  ['#ffb52e', 'Sarı', 'Oda sensörlerinden veri gelmiyor. Güvenlik için kombi yakılmaz.'],
  ['#3f7bff', 'Mavi, yanıp sönüyor', 'WiFi bağlantısı yok. Program çalışmaya devam eder.', 'yan'],
  ['#3f7bff', 'Mavi, sürekli', 'Yazılım güncelleniyor, elektriğini kesme.'],
];
function isikAc() {
  sayfaAc(`<h3>Işık renkleri</h3><div class="not" style="margin-top:0">Işık seçili modu değil, kombinin <b>o anki durumunu</b> gösterir. Otomatik, Sabit ve Tatil modlarında renkler aynıdır.</div>
    <div class="isiklar">${ISIK.map(([r, ad, ac, y]) => `<div><i class="${y || ''}" style="--t:${r}"></i><span><b>${ad}</b><small>${ac}</small></span></div>`).join('')}</div>
    <h4>Ünitedeki düğme</h4>
    <div class="isiklar"><div><em>1×</em><span><b>Kısa bas</b><small>Hızlı ısıtmayı başlatır, bir daha basınca durdurur.</small></span></div><div><em>3 sn</em><span><b>Basılı tut</b><small>Kapalı ve Otomatik arasında geçirir.</small></span></div></div>`);
}

function modAc(st) {
  const a = st.durum?.a || {}, h = a.hist || 30, ar = (v) => v == null ? '–' : `<b>${derece(v - h)}°</b> altında yanar, <b>${derece(v + h)}°</b> olunca durur`;
  const L = [[1, `Haftalık programa uyar.<br>Konfor: ${ar(a.konfor)}<br>Eko: ${ar(a.eko)}<br>Gece: ${ar(a.gece)}`], [2, `Program çalışmaz, gün boyu tek sıcaklık tutulur.<br>${ar(a.sabit)}`], [3, `Evde kimse yokken. En soğuk odaya bakar.<br>${ar(a.tatil)}`], [0, `Isıtma kapalı. Yalnız donma koruması çalışır.<br>${ar(a.donma)}`]];
  sayfaAc(`<h3>Modlar nasıl çalışır</h3><div class="not" style="margin-top:0">Modu Ev ekranından seçersin.</div>
    <div class="isiklar">${L.map(([m, t]) => `<div><u style="--t:${MOD_RENK[m]}">${ikon(MOD_IK[m], 20)}</u><span><b>${MOD[m]}${st.durum?.mod === m ? ' <mark>seçili</mark>' : ''}</b><small>${t}</small></span></div>`).join('')}</div>
    <div class="not">Hangi modda olursa olsun bir oda ${derece(a.ust)}° olunca kombi durur.</div>`);
}

function cihazAc(st) {
  const d = st.durum || {}, s = [['Yazılım', d.surum], ['WiFi sinyali', d.wifi != null ? `${d.wifi} dBm` : null], ['Yerel adres', d.ip], ['Açık kalma', sure(d.calisma)], ['Son veri', d.ts ? `${sure((Date.now() - d.ts) / 1000)} önce` : null], ['Uygulama', st.surum]];
  sayfaAc(`<h3>Cihaz bilgisi</h3><dl class="bilgi">${s.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v ?? '–')}</dd></div>`).join('')}</dl>
    <div class="not">Evdeyken internet olmasa da <b>http://kombi.local</b> adresinden yönetebilirsin.</div>`);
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
    ${zamanGrafik({ bas, bit: simdi, kayitlar: liste, yakin: true, yanma: true, seriler: [{ ad: s.ad, renk, al: (k) => k.o?.[i] ?? null }], H: 180 })}
    <div class="lejant"><span><i style="background:${renk}"></i>son 24 saat</span><span><i style="background:var(--kir);height:8px;width:8px;border-radius:2px"></i>kombi yandı</span></div>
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

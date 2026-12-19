// Ayarlar: sıcaklıklar ve koruma, odalar, faturalar, hesap, bağlantı bilgisi
import { $, $$, esc, derece, sure, toast, sayfaAc, sayfaKapat, ikon } from '../ui.js';
import { gonder } from './pano.js';
import { faturaListesi, faturaDugmeleri, faturaBagla } from './faturalar.js';
import { oturum, cikisYap } from '../auth.js';
import { destek, bildirimAcik, bildirimAc, bildirimKapat } from '../bildirim.js';

const SICAK = [['konfor', 'Konfor'], ['eko', 'Eko'], ['gece', 'Gece'], ['sabit', 'Sabit mod'], ['tatil', 'Tatil'], ['donma', 'Donma koruması'], ['ust', 'Oda üst sınırı'], ['hist', 'Histerezis ±']];
const TAM = [['min_yanma', 'En az yanma (dk)'], ['min_bekleme', 'En az bekleme (dk)'], ['saat_max', 'Saatte en çok çevrim'], ['max_surekli', 'Aralıksız en çok (dk)'], ['mola', 'Mola (dk)'], ['hizli_dk', 'Hızlı ısıt (dk)'], ['led', 'LED parlaklığı %'], ['sensor_dk', 'Sensör zaman aşımı (dk)']];
const ROL = ['', 'Salon (gündüz kararı)', 'Yatak odası', 'Çocuk odası (gece kararı)', 'Diğer'];
let formDolu = false;

export function ayarlar(st, kok) {
  const d = st.durum || {}, a = d.a || {};
  kok.innerHTML = `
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
  const s = (st.durum?.s || []).find((x) => x.i === i);
  if (!s) return;
  sayfaAc(`<h3>${esc(s.ad)}</h3><div class="not">Cihaz ${esc(s.mac)} · ${['Deneme', 'Salon ünitesi', 'Oda sensörü'][s.cihaz] || ''}</div>
    <div class="alanlar" style="margin-top:12px">
      <label>Ad<input id="oAd" maxlength="15" value="${esc(s.ad)}"></label>
      <label>Görev<select id="oRol">${[1, 2, 3, 4].map((r) => `<option value="${r}" ${r === s.rol ? 'selected' : ''}>${ROL[r]}</option>`).join('')}</select></label>
      <label>Düzeltme (°C)<input id="oOf" inputmode="decimal" value="${derece(s.ofset)}"></label>
    </div>
    <div class="not">Düzeltme: sensör gerçeğe göre fazla gösteriyorsa eksi yaz (ör. −0,5).</div>
    <div class="satir"><button class="btn kir" id="oSil">${ikon('sil', 18)} Sil</button><button class="btn" id="oVaz">Vazgeç</button><button class="btn yes" id="oKay">Kaydet</button></div>`, (k) => {
    $('#oVaz', k).onclick = sayfaKapat;
    $('#oKay', k).onclick = () => { sayfaKapat(); gonder(st, 'sensor', { i: String(i), ad: $('#oAd', k).value.trim(), rol: $('#oRol', k).value, ofset: $('#oOf', k).value.replace('−', '-').replace('.', ',') }, 'Oda ayarı gönderildi'); };
    $('#oSil', k).onclick = () => { if (confirm('Bu oda sensörü silinsin mi? Açık kalırsa bir sonraki ölçümde yeniden eklenir.')) { sayfaKapat(); gonder(st, 'sensor', { i: String(i), sil: '1' }, 'Silme gönderildi'); } };
  });
}

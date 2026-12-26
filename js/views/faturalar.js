// Doğalgaz faturaları (yalnız Doğalgaz sekmesinde): liste, fotoğraftan okuma, elle ekleme/düzeltme, sayaç okuması
import { $, esc, sayiTR, toast, sayfaAc, sayfaKapat, ikon } from '../ui.js';
import { yaz, sil } from '../db.js';
import { faturaKontrol, fark, bugun } from '../dogalgaz.js';

const tarihTR = (g) => g ? `${g.slice(8, 10)}.${g.slice(5, 7)}.${g.slice(0, 4)}` : '–';

// Doğalgaz sekmesindeki fatura bölümü: tek "Ekle" düğmesi, son 3 fatura, gerisi "tümü"
export function faturaBolumu(st) {
  const fs = Object.values(st.faturalar || {}).sort((a, b) => b.son.localeCompare(a.son));
  return `<section class="k"><h2>Faturalar <button class="btn kucuk tur" id="fEkle">${ikon('arti', 16)} Ekle</button></h2>
    ${fs.length ? `<div class="ag-ic duz">${fs.slice(0, 3).map(faturaSatir).join('')}</div>` : '<div class="not" style="margin-top:0">İlk faturanı ekleyince kademe takibi ve tutar tahmini başlar.</div>'}
    ${fs.length > 3 ? `<button class="btn tam bos-btn" id="fTum">Tüm faturalar (${fs.length})</button>` : ''}
  </section>`;
}
const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const kisaT = (g) => `${+g.slice(8, 10)} ${AY[+g.slice(5, 7) - 1]}`;
const faturaSatir = (f) => `<button class="as" data-fatura="${f.son}"><span class="as-ik" style="--t:#3ecf8e">${ikon('fatura', 19)}</span><span class="as-y"><b>${kisaT(f.ilk)} – ${kisaT(f.son)} ${f.son.slice(0, 4)}</b><small>${sayiTR(f.m3 * (f.k || 1), 1)} sm³</small></span><span class="as-d">${f.fatura_tl != null ? `${sayiTR(f.fatura_tl, 0)} ₺` : ''}</span>${ikon('sag', 17, 'class="as-ok"')}</button>`;

export function faturaBagla(st, kok) {
  const ac = (k) => k.querySelectorAll('[data-fatura]').forEach((e) => e.onclick = () => formAc(st, st.faturalar[e.dataset.fatura], true));
  ac(kok);
  $('#fEkle', kok).onclick = () => ekleAc(st);
  const t = $('#fTum', kok);
  if (t) t.onclick = () => sayfaAc(`<h3>Tüm faturalar</h3><div class="ag-ic duz" style="margin-top:14px">${Object.values(st.faturalar).sort((a, b) => b.son.localeCompare(a.son)).map(faturaSatir).join('')}</div>`, ac);
}

function ekleAc(st) {
  const sat = (id, ik, renk, ad, alt) => `<button class="as" id="${id}"><span class="as-ik" style="--t:${renk}">${ikon(ik, 20)}</span><span class="as-y"><b>${ad}</b><small>${alt}</small></span>${ikon('sag', 17, 'class="as-ok"')}</button>`;
  sayfaAc(`<h3>Doğalgaz ekle</h3><div class="ag-ic" style="margin-top:14px">
      ${sat('fFoto', 'kamera', '#ff8a3d', 'Faturanın fotoğrafı', 'Değerler kendiliğinden okunur')}
      ${sat('fElle', 'fatura', '#3ecf8e', 'Faturayı elle yaz', 'Tarih, m³ ve tutar')}
      ${sat('fSayac', 'gaz', '#5aa9ff', 'Sayaç okuması', 'İsteğe bağlı, tahmini kesinleştirir')}
    </div><input type="file" accept="image/*" id="fDosya" hidden>
    <div class="not">Fotoğraf telefonda okunur, hiçbir yere gönderilmez.</div>`, (k) => {
    const d = $('#fDosya', k);
    $('#fFoto', k).onclick = () => d.click();
    d.onchange = (e) => { const f = e.target.files?.[0]; if (f) fotodanOku(st, f); };
    $('#fElle', k).onclick = () => formAc(st, {});
    $('#fSayac', k).onclick = () => sayacFormu(st);
  });
}

async function fotodanOku(st, dosya) {
  const s = sayfaAc(`<h3>Fatura okunuyor</h3><div class="not" id="fDur">Hazırlanıyor…</div>
    <div class="olcer"><i id="fBar" style="width:0;background:var(--tur)"></i></div>`);
  try {
    const { faturaOku } = await import('../fatura.js');
    const r = await faturaOku(dosya, (t, p) => { const x = $('#fDur', s), b = $('#fBar', s); if (x) x.textContent = t; if (b) b.style.width = `${Math.round(p * 100)}%`; });
    const bulunan = ['ilk', 'son', 'm3', 'kwh'].filter((k) => r[k] != null).length;
    if (bulunan < 2) {
      sayfaAc(`<h3>Fatura okunamadı</h3><div class="not">Okuma tarihleri ve tüketim bulunamadı. Faturanın "Tüketim Bilgileri" bölümünün göründüğü, kırpılmamış ve net bir görüntü dene ya da elle ekle.</div>
        <div class="satir"><button class="btn" id="kapat">Kapat</button><button class="btn yes" id="elle">Elle ekle</button></div>`, (k) => {
        $('#kapat', k).onclick = sayfaKapat; $('#elle', k).onclick = () => formAc(st, r);
      });
      return;
    }
    formAc(st, r, false, true);
  } catch (e) {
    sayfaKapat(); toast(e?.message || 'Fatura okunamadı', 4000);
  }
}

const ALAN = [
  ['ilk', 'İlk okuma', 'date'], ['son', 'Son okuma', 'date'],
  ['e0', 'İlk endeks (m³)', 'sayi'], ['e1', 'Son endeks (m³)', 'sayi'],
  ['m3', 'Ölçülen hacim (m³)', 'sayi'], ['k', 'Düzeltme katsayısı', 'sayi'],
  ['uid', 'Ort. üst ısıl değer (kWh/sm³)', 'sayi'], ['kwh', 'Tüketilen enerji (kWh)', 'sayi'],
  ['tl_kwh', 'Birim fiyat (TL/kWh, KDV hariç)', 'sayi'], ['tuketim_tl', 'Toplam tüketim bedeli (₺)', 'sayi'],
  ['kdv', 'KDV (₺)', 'sayi'], ['fatura_tl', 'Fatura tutarı (₺, güvence hariç)', 'sayi'],
  ['donem_bedeli', 'Gerçek dönem bedeli (₺)', 'sayi'], ['destek', 'Devlet desteği (₺)', 'sayi'],
];

function formAc(st, f = {}, mevcut = false, okundu = false) {
  const v = { ...f, e0: f.endeks?.[0], e1: f.endeks?.[1] };
  const deger = (k) => v[k] == null ? '' : String(v[k]).replace('.', ',');
  sayfaAc(`<h3>${mevcut ? 'Fatura' : okundu ? 'Okunan fatura' : 'Fatura ekle'}</h3>
    ${okundu ? '<div class="not">Değerleri faturayla karşılaştır, yanlış okunanı düzelt. Boş kalanları biliyorsan doldur.</div>' : ''}
    ${okundu && f.hesap?.length ? `<div class="not">Net okunamadığı için diğer değerlerden hesaplananlar: <b>${f.hesap.map((h) => esc(ALAN.find(([a]) => a === h)[1])).join(', ')}</b></div>` : ''}
    <div class="alanlar" style="margin-top:12px">${ALAN.map(([k, ad, tip]) => `<label>${ad}<input id="f_${k}" ${tip === 'date' ? 'type="date"' : 'inputmode="decimal"'} value="${esc(tip === 'date' ? v[k] || '' : deger(k))}"></label>`).join('')}</div>
    <div id="fKontrol"></div>
    <div class="satir">${mevcut ? `<button class="btn kir" id="fSil">${ikon('sil', 18)} Sil</button>` : ''}<button class="btn" id="fVaz">Vazgeç</button><button class="btn yes" id="fKay">Kaydet</button></div>`, (k) => {
    const oku = () => {
      const r = {};
      for (const [a, , tip] of ALAN) {
        const x = $(`#f_${a}`, k).value.trim();
        if (tip === 'date') r[a] = x || null;
        else { const n = x === '' ? null : Number(x.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '')); r[a] = Number.isFinite(n) ? n : null; }
      }
      if (r.e0 != null && r.e1 != null) r.endeks = [r.e0, r.e1];
      delete r.e0; delete r.e1;
      if (r.m3 == null && r.endeks) r.m3 = r.endeks[1] - r.endeks[0];
      if (r.ilk && r.son) r.gun = fark(r.ilk, r.son);
      return r;
    };
    const kontrol = () => {
      const r = oku(), s = faturaKontrol(r);
      $('#fKontrol', k).innerHTML = !r.ilk || !r.son || r.m3 == null ? '<div class="uyari">En az okuma tarihleri ve m³ (ya da endeksler) gerekli.</div>'
        : s.length ? `<div class="uyari">${s.map(esc).join('<br>')}</div>` : '<div class="uyari yes">Değerler birbiriyle tutuyor.</div>';
      return r;
    };
    k.addEventListener('input', kontrol); if (mevcut || okundu) kontrol();
    $('#fVaz', k).onclick = sayfaKapat;
    $('#fKay', k).onclick = async () => {
      const r = kontrol();
      if (!r.ilk || !r.son || r.m3 == null) return toast('Okuma tarihleri ve m³ gerekli');
      if (r.son > bugun()) return toast('Son okuma tarihi ileride olamaz');
      const temiz = Object.fromEntries(Object.entries(r).filter(([, x]) => x != null));
      try {
        if (mevcut && f.son && f.son !== r.son) await sil(`faturalar/${f.son}`);
        await yaz(`faturalar/${r.son}`, temiz);
        st.faturalar = { ...(st.faturalar || {}), [r.son]: temiz };
        if (mevcut && f.son !== r.son) delete st.faturalar[f.son];
        sayfaKapat(); toast('Fatura kaydedildi'); st.ciz();
      } catch (e) { toast(e.message || 'Kaydedilemedi', 3500); }
    };
    if (mevcut) $('#fSil', k).onclick = async () => {
      if (!confirm('Bu fatura silinsin mi?')) return;
      try { await sil(`faturalar/${f.son}`); delete st.faturalar[f.son]; sayfaKapat(); toast('Silindi'); st.ciz(); }
      catch (e) { toast(e.message || 'Silinemedi', 3500); }
    };
  });
}

// Sayaç okuması (isteğe bağlı): açık dönemin tahmini düzeltilir
export function sayacFormu(st) {
  const sonF = Object.values(st.faturalar || {}).sort((a, b) => a.son.localeCompare(b.son)).at(-1);
  sayfaAc(`<h3>Sayaç okuması</h3>
    <div class="not">Sayacın siyah rakamlarını (m³, virgülden önceki kısım) yaz. ${sonF?.endeks ? `Son faturada endeks <b>${sonF.endeks[1]}</b> (${tarihTR(sonF.son)}).` : ''} İstersen hiç girme: tahmin kombinin yanma süresinden yapılır.</div>
    <div class="alanlar" style="margin-top:12px"><label>Tarih<input type="date" id="sT" value="${bugun()}"></label><label>Endeks (m³)<input id="sE" inputmode="numeric"></label></div>
    <div class="satir"><button class="btn" id="sV">Vazgeç</button><button class="btn yes" id="sK">Kaydet</button></div>`, (k) => {
    $('#sV', k).onclick = sayfaKapat;
    $('#sK', k).onclick = async () => {
      const t = $('#sT', k).value, e = Number($('#sE', k).value.replace(',', '.'));
      if (!t || !Number.isFinite(e) || e <= 0) return toast('Tarih ve endeks gerekli');
      if (sonF?.endeks && e < sonF.endeks[1]) return toast(`Endeks son faturadakinden (${sonF.endeks[1]}) küçük olamaz`);
      try { await yaz(`sayac/${t}`, e); st.sayac = { ...(st.sayac || {}), [t]: e }; sayfaKapat(); toast('Okuma kaydedildi'); st.ciz(); }
      catch (x) { toast(x.message || 'Kaydedilemedi', 3500); }
    };
  });
}

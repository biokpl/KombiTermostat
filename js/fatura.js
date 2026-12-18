// İGDAŞ doğalgaz faturası fotoğrafından okuma. Yazı tanıma telefonda çalışır (Tesseract.js, Türkçe);
// görüntü hiçbir yere gönderilmez. Okunanlar kaydetmeden önce gösterilir ve düzeltilebilir.

const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
let yukleniyor = null;
const tessYukle = () => yukleniyor ||= new Promise((ok, hata) => {
  if (window.Tesseract) return ok(window.Tesseract);
  const s = document.createElement('script');
  s.src = TESS; s.async = true;
  s.onload = () => ok(window.Tesseract);
  s.onerror = () => { yukleniyor = null; hata(new Error('Yazı tanıma indirilemedi (bağlantı?)')); };
  document.head.appendChild(s);
});

// Büyüt + gri + kontrast: küçük yazılı ekran görüntülerinde tanımayı iyileştirir
async function hazirla(dosya) {
  const bmp = await createImageBitmap(dosya);
  const k = Math.min(3, Math.max(1, 2400 / bmp.width));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d');
  g.filter = 'grayscale(1) contrast(1.3)';
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

export async function faturaOku(dosya, ilerleme = () => {}) {
  const T = await tessYukle();
  ilerleme('Yazı tanıma hazırlanıyor…', 0);
  const w = await T.createWorker('tur', 1, {
    logger: (m) => { if (m.status === 'recognizing text') ilerleme('Fatura okunuyor…', m.progress); },
  });
  try {
    const { data } = await w.recognize(await hazirla(dosya));
    return { ...faturaAyristir(data.text), metin: data.text };
  } finally { await w.terminate(); }
}

// "1.234,56" / "1234.56" / "0,999147" → sayı
export const sayi = (s) => {
  let t = String(s).replace(/[^\d.,]/g, '');
  if (!t) return null;
  if (/,\d+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');      // Türkçe: binlik nokta, ondalık virgül
  else if (/\.\d{3}$/.test(t) && (t.match(/\./g) || []).length === 1 && !/^0\./.test(t)) t = t.replace('.', '');   // "1.506" endeks
  const x = Number(t);
  return Number.isFinite(x) ? x : null;
};
const sayilar = (satir) => (satir.match(/\d[\d.,]*\d|\d/g) || []).map(sayi).filter((x) => x != null);
const kucuk = (s) => s.toLocaleLowerCase('tr-TR').replace(/[ıi̇]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
const tarih = (s) => { const m = s.match(/(\d{2})[-./](\d{2})[-./](\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
const tumTarihler = (s) => (s.match(/\d{2}[-./]\d{2}[-./]\d{4}/g) || []).map(tarih);
const gunFark = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export function faturaAyristir(metin) {
  const satirlar = metin.split(/\n/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const bul = (re, kosul = () => true) => {
    for (let i = 0; i < satirlar.length; i++) {
      if (!re.test(kucuk(satirlar[i]))) continue;
      // değer aynı satırda yoksa bir alttakine bak (tablo düzeni)
      for (const s of [satirlar[i], satirlar[i + 1] || '']) {
        const v = sayilar(s.replace(/\d{2}[-./]\d{2}[-./]\d{4}/g, ' ').replace(/\([^)]*\)/g, ' ').replace(/m3|m³|sm3|sm³|%\s?\d+/gi, ' ')).filter(kosul);
        if (v.length) return v;
      }
    }
    return null;
  };
  const r = {};
  // okuma tarihleri: "okuma" geçen satırda iki tarih; yoksa metindeki 20–40 gün arayla ilk tarih çifti
  for (const s of satirlar) {
    if (!/okuma/.test(kucuk(s))) continue;
    const t = tumTarihler(s);
    if (t.length >= 2 && gunFark(t[0], t[1]) >= 20 && gunFark(t[0], t[1]) <= 40) { r.ilk = t[0]; r.son = t[1]; break; }
  }
  if (!r.ilk) {
    const t = [...new Set(tumTarihler(metin))].sort();
    for (let i = 0; i < t.length && !r.ilk; i++) for (let j = i + 1; j < t.length; j++) {
      const f = gunFark(t[i], t[j]); if (f >= 25 && f <= 35) { r.ilk = t[i]; r.son = t[j]; break; }
    }
  }
  const tam = (x) => Number.isInteger(x) && x >= 0;
  const ilkE = bul(/ilk\s*endeks|onceki\s*endeks/, tam), sonE = bul(/son\s*endeks|simdiki\s*endeks/, tam);
  if (ilkE && sonE) r.endeks = [ilkE[0], sonE[0]];
  else { const e = bul(/endeks/, tam); if (e && e.length >= 2 && e[1] >= e[0]) r.endeks = [e[0], e[1]]; }
  r.m3 = bul(/olculen\s*hacim|sayactan|hacim/, (x) => x >= 0 && x < 5000)?.at(-1) ?? null;
  r.k = bul(/duzeltme\s*kat/, (x) => x > 0.8 && x < 1.2)?.[0] ?? null;
  r.uid = bul(/ust\s*isil|isil\s*deger/, (x) => x > 9 && x < 13)?.[0] ?? null;
  r.kwh = bul(/enerji\s*miktar|tuketilen\s*enerji/, (x) => x > 0 && x < 60000)?.at(-1) ?? null;
  r.tl_kwh = bul(/birim\s*fiy|sts\.?\s*fiy|per\.?\s*sts|tl\s*\/\s*kwh/, (x) => x > 0.3 && x < 10)?.[0] ?? null;
  r.tuketim_tl = bul(/tuketim\s*bedel/, (x) => x > 0)?.at(-1) ?? null;
  r.kdv = bul(/k\.?\s*d\.?\s*v/, (x) => x > 0 && x !== 20 && x !== 18)?.at(-1) ?? null;
  r.fatura_tl = bul(/fatura\s*tutar/, (x) => x > 1)?.at(-1) ?? null;
  const destek = satirlar.find((s) => /devlet|destek|sübvans|subvans/.test(kucuk(s)));
  if (destek) {
    const v = sayilar(destek).filter((x) => x > 1);
    if (v.length >= 2) { r.donem_bedeli = Math.max(...v); r.destek = Math.min(...v); }
  }
  // eksikleri tamamla
  if (r.m3 == null && r.endeks) r.m3 = r.endeks[1] - r.endeks[0];
  if (r.kwh == null && r.m3 != null && r.k && r.uid) r.kwh = +(r.m3 * r.k * r.uid).toFixed(2);
  if (r.tl_kwh == null && r.kwh && r.tuketim_tl) r.tl_kwh = +(r.tuketim_tl / r.kwh).toFixed(8);
  if (r.tuketim_tl == null && r.kwh && r.tl_kwh) r.tuketim_tl = +(r.kwh * r.tl_kwh).toFixed(2);
  if (r.ilk && r.son) r.gun = gunFark(r.ilk, r.son);
  return r;
}

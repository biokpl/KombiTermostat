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

// Gri tona çevir, filigranı sil, tablo çizgilerini kaldır (çizgiler rakamlara yapışıp okumayı bozuyor), büyüt
async function hazirla(dosya) {
  const bmp = await createImageBitmap(dosya);
  const on = Math.min(1, 1600 / bmp.width);                              // çok büyük fotoğrafı önce küçült
  const W = Math.round(bmp.width * on), H = Math.round(bmp.height * on);
  const a = document.createElement('canvas'); a.width = W; a.height = H;
  const ga = a.getContext('2d', { willReadFrequently: true });
  ga.drawImage(bmp, 0, 0, W, H);
  const im = ga.getImageData(0, 0, W, H), d = im.data, L = new Uint8Array(W * H), sil = new Uint8Array(W * H);
  for (let i = 0; i < L.length; i++) L[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
  const KOYU = 185, yatay = W * 0.12, dikey = W * 0.05;                  // harflerden uzun kesintisiz koyu çizgi
  const tara = (n, m, ad, enAz) => {
    for (let r = 0; r < n; r++) for (let c = 0, b = 0; c <= m; c++) {
      if (c < m && L[ad(r, c)] < KOYU) continue;
      if (c - b >= enAz) for (let q = b; q < c; q++) for (const k of [-1, 0, 1]) if (r + k >= 0 && r + k < n) sil[ad(r + k, q)] = 1;
      b = c + 1;
    }
  };
  tara(H, W, (r, c) => r * W + c, yatay);
  tara(W, H, (r, c) => c * W + r, dikey);
  for (let i = 0; i < L.length; i++) {
    const v = sil[i] ? 255 : Math.max(0, Math.min(255, (L[i] - 40) * 255 / 170));   // açık renkli filigran beyaza gider
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v;
  }
  ga.putImageData(im, 0, 0);
  const k = Math.min(3, Math.max(1, 2400 / W));
  const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, c.width, c.height);
  return c;
}

export async function faturaOku(dosya, ilerleme = () => {}) {
  const T = await tessYukle();
  ilerleme('Yazı tanıma hazırlanıyor…', 0);
  let tur = 0;
  const w = await T.createWorker('tur', 1, {
    logger: (m) => { if (m.status === 'recognizing text') ilerleme('Fatura okunuyor…', tur ? 0.7 + 0.15 * (tur - 1 + m.progress) : 0.7 * m.progress); },
  });
  try {
    const c = await hazirla(dosya);
    const { data } = await w.recognize(c);
    // ikinci tur: okuma tablosu ve sağdaki sayı sütunu ayrı okunur (sayılar etiketlerle aynı hizada değil)
    let tablo = '', sutun = '';
    const bas = (data.lines || []).find((l) => /fatura\s*tarih/.test(kucuk(l.text)));
    if (bas) {
      const y = bas.bbox.y0, bosluk = Math.round(c.width * 0.01);
      const oku = async (left, top, width, height) => {
        const x = await w.recognize(c, { rectangle: { left: Math.round(left), top: Math.round(top), width: Math.round(width), height: Math.round(height) } });
        tur++; return x.data.text;
      };
      tur = 1;
      await w.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: '0123456789.,-F ' });
      const son = (data.lines || []).find((l) => /yuvarlama/.test(kucuk(l.text)))?.bbox.y1 ?? y + c.width * 0.85;
      sutun = await oku(c.width * 0.6, y - bosluk, c.width * 0.395, Math.min(c.height - y, son - y + 2 * bosluk));
      const ust = Math.max(0, y - c.width * 0.27);
      tablo = await oku(c.width * 0.15, ust, c.width * 0.68, y - ust - bosluk);
    }
    return { ...faturaAyristir(data.text, tablo, sutun), metin: data.text, tablo, sutun };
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

const yakin = (a, b, oran = 0.005) => a != null && b != null && Math.abs(a - b) <= Math.max(0.06, Math.abs(b) * oran);
const gunEkle = (g, n) => new Date(Date.parse(g) + n * 864e5).toISOString().slice(0, 10);

// Okuma tablosu: tarih + endeks taşıyan iki satır
function tabloAyristir(t) {
  const s = t.split(/\n/).map((x) => ({ g: tarih(x), e: sayilar(x.replace(/\d{2}[-./]\d{2}[-./]\d{4}/, ' ')).find((v) => Number.isInteger(v) && v < 100000) })).filter((x) => x.g);
  if (s.length < 2) return {};
  const [a, b] = s, f = gunFark(a.g, b.g), r = {};
  if (f >= 15 && f <= 75) { r.ilk = a.g; r.son = b.g; }
  if (a.e != null && b.e != null && b.e >= a.e) r.endeks = [a.e, b.e];
  return r;
}
// Sağdaki sayı sütunu: sıra faturada hep aynı (tarih, no, gün, m³, katsayı, ısıl değer, kWh, fiyat, bedel, diğer, KDV, tutar)
function sutunAyristir(t) {
  const s = t.split(/\n/).map((x) => x.trim()).filter((x) => /\d/.test(x));
  const i = s.findIndex((x) => { const v = sayi(x); return v > 9 && v < 13 && /[.,]\d{4,}/.test(x); });       // ısıl değer: en belirgin satır
  if (i < 0) return {};
  const n = (k) => (s[i + k] == null ? null : sayi(s[i + k]));
  const r = { k: n(-1), m3: n(-2), gun: n(-3), uid: n(0), kwh: n(1), tl_kwh: n(2), tuketim_tl: n(3), kdv: n(5), fatura_tl: n(6) };
  if (r.k >= 800000 && r.k < 1200000) r.k /= 1e6;                          // virgülü okunmamış katsayı
  const g = s.slice(0, Math.max(0, i - 3)).map(tarih).find(Boolean); if (g) r.faturaTarihi = g;
  const uygun = { k: (x) => x > 0.8 && x < 1.2, m3: (x) => Number.isInteger(x) && x < 5000, gun: (x) => Number.isInteger(x) && x >= 15 && x <= 75, tl_kwh: (x) => x > 0.3 && x < 10 };
  for (const k in uygun) if (r[k] != null && !uygun[k](r[k])) r[k] = null;
  return r;
}

export function faturaAyristir(metin, tablo = '', sutun = '') {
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
  const cumle = kucuk(satirlar.join(' '));                                // "…tüketim bedeli X TL olup, Y TL'lik devlet desteği…" (satırlara bölünebilir)
  const db = cumle.match(/donem\s*tuketim\s*bedeli\s*([\d.,]*\d)/), ds = cumle.match(/([\d.,]*\d)\s*tl\S*\s*devlet/);
  if (db) r.donem_bedeli = sayi(db[1]);
  if (ds) r.destek = sayi(ds[1]);

  // ayrı okunan tablo ve sütun daha güvenilir: varsa onlar geçerli
  const t = tabloAyristir(tablo), c = sutunAyristir(sutun);
  for (const k of ['m3', 'k', 'uid', 'kwh', 'tl_kwh', 'tuketim_tl', 'kdv', 'fatura_tl']) if (c[k] != null) r[k] = c[k];
  Object.assign(r, t);
  if (!t.ilk && c.faturaTarihi && c.gun) { r.son = c.faturaTarihi; r.ilk = gunEkle(r.son, -c.gun); }   // son okuma = fatura tarihi

  // sayılar birbirini doğrular: tutmayanı diğerlerinden hesapla
  const hesap = [], koy = (k, v) => { r[k] = v; hesap.push(k); };
  if (r.endeks && r.m3 != null && Math.abs(r.endeks[1] - r.endeks[0] - r.m3) > 1) delete r.endeks;
  if (r.tuketim_tl && r.kdv && yakin(r.kdv, r.tuketim_tl * 0.2) && !yakin(r.fatura_tl, r.tuketim_tl + r.kdv)) koy('fatura_tl', +(r.tuketim_tl + r.kdv).toFixed(2));
  if (r.fatura_tl && r.kdv && yakin(r.kdv, r.fatura_tl / 6, 0.01) && !yakin(r.tuketim_tl, r.fatura_tl - r.kdv)) koy('tuketim_tl', +(r.fatura_tl - r.kdv).toFixed(2));
  if (r.m3 && r.k && r.uid && !yakin(r.kwh, r.m3 * r.k * r.uid)) koy('kwh', +(r.m3 * r.k * r.uid).toFixed(2));
  if (r.kwh && r.tuketim_tl && !yakin(r.kwh * (r.tl_kwh || 0), r.tuketim_tl)) { const p = r.tuketim_tl / r.kwh; if (p > 0.3 && p < 10) koy('tl_kwh', +p.toFixed(8)); else r.tl_kwh = null; }
  if (r.donem_bedeli && r.fatura_tl && !yakin(r.destek, r.donem_bedeli - r.fatura_tl)) { if (r.donem_bedeli > r.fatura_tl) koy('destek', +(r.donem_bedeli - r.fatura_tl).toFixed(2)); else r.donem_bedeli = null; }
  r.hesap = hesap;
  // eksikleri tamamla
  if (r.m3 == null && r.endeks) r.m3 = r.endeks[1] - r.endeks[0];
  if (r.kwh == null && r.m3 != null && r.k && r.uid) r.kwh = +(r.m3 * r.k * r.uid).toFixed(2);
  if (r.tl_kwh == null && r.kwh && r.tuketim_tl) r.tl_kwh = +(r.tuketim_tl / r.kwh).toFixed(8);
  if (r.tuketim_tl == null && r.kwh && r.tl_kwh) r.tuketim_tl = +(r.kwh * r.tl_kwh).toFixed(2);
  if (r.ilk && r.son) r.gun = gunFark(r.ilk, r.son);
  return r;
}

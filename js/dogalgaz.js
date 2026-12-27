// Doğalgaz kademe hesabı (BOTAŞ Kademeli Fiyat Uygulaması esasları, İstanbul konut).
//  - Her takvim ayının limiti: günlük limit (aylık ÷ gün, 2 haneye yuvarlanmış) × gün.
//  - Okuma dönemi tüketimi aylara GÜN SAYISIYLA eşit dağıtılır (Md. 9.2).
//  - Bir ayın tüketimi o ayın limitini aşarsa o ayın TAMAMI 2. kademeden faturalanır (Md. 9.3–9.4).
// Tüketim tahmini (sayaca sensör takılmadı): günlük = taban (sıcak su + ocak) + oran × kombinin yanma saati.
// Taban ve oran faturalarla ayarlanır; sayaç okuması girilirse açık dönem onunla düzeltilir.

// İstanbul aylık limitleri (sm³). Eki–Ara 2026 İGDAŞ/BOTAŞ resmi tablosu; diğer aylar ikincil kaynak.
export const LIMIT = { 1: 260.54, 2: 286.77, 3: 278.29, 4: 192.55, 5: 119.96, 6: 45.45, 7: 31.10, 8: 26.72, 9: 29.23, 10: 43.73, 11: 136.01, 12: 259.35 };
export const K2_ORAN = 21.318545 / 13.943545;   // İGDAŞ Aralık 2026: 2. kademe / 1. kademe birim fiyatı
export const KDV = 0.20;
const VARSAYILAN_ORAN = 0.65;                   // sm³ / yanma saati: 25–27 Aralık 2026 sayaç farkından (0,5–0,8); ilk ölçümlü faturayla ayarlanır
// Tasarruf karşılaştırması: bu sistemden önce ev ~26° idi, şimdi ~22°. Eski düzenin tüketimi, sistemden önceki son ısıtmalı faturadan gelir.
const SISTEM = '2026-12-21', ESKI_IC = 26, ILK_BEKLENTI = 0.7;   // ILK_BEKLENTI: ölçüm birikene kadar yeni düzenin eskiye oranı

// --- tarih yardımcıları ('YYYY-AA-GG', UTC gün aritmetiği) ---
export const g2t = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
export const t2g = (t) => new Date(t).toISOString().slice(0, 10);
export const ekle = (s, n) => t2g(g2t(s) + n * 864e5);
export const fark = (a, b) => Math.round((g2t(b) - g2t(a)) / 864e5);   // b − a gün
export const bugun = () => { const d = new Date(); return t2g(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); };
export const ayGun = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const ayAnahtar = (s) => s.slice(0, 7);
export const gunlukLimit = (y, m) => Math.round(LIMIT[m] / ayGun(y, m) * 100) / 100;
export const ayLimit = (y, m) => +(gunlukLimit(y, m) * ayGun(y, m)).toFixed(2);
export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const kisa = (g) => `${+g.slice(8, 10)} ${AYLAR[+g.slice(5, 7) - 1].slice(0, 3)}`;
export const ayAdi = (a) => `${AYLAR[+a.slice(5, 7) - 1]} ${a.slice(0, 4)}`;

const sm3 = (f) => f.m3 * (f.k || 1);
const saat = (gunluk, g) => (gunluk[g]?.dk ?? null) == null ? null : gunluk[g].dk / 60;

// Faturalardan taban ve oranı çıkar
export function ayarla(faturalar, gunluk) {
  const fs = faturalar.slice().sort((a, b) => a.son.localeCompare(b.son));
  const kapsam = (f) => {
    let n = 0, h = 0;
    for (let g = f.ilk; g < f.son; g = ekle(g, 1)) { const x = saat(gunluk, g); if (x != null) { n++; h += x; } }
    const gun = fark(f.ilk, f.son);
    return { oran: gun ? n / gun : 0, saat: h, gun };
  };
  const veriYok = fs.filter((f) => kapsam(f).oran < 0.5);
  const gunluk1 = (f) => sm3(f) / fark(f.ilk, f.son);
  // taban = sıcak su + ocak: ısıtmanın karıştığı (günlük tüketimi belirgin yüksek) faturalar sayılmaz
  const enAz = Math.min(...veriYok.map(gunluk1));
  const sonVeriYok = veriYok.filter((f) => gunluk1(f) <= Math.max(1, enAz * 2)).at(-1) || veriYok.find((f) => gunluk1(f) === enAz);
  const taban = sonVeriYok ? gunluk1(sonVeriYok) : 0.5;
  const eskiGun = veriYok.length ? gunluk1(veriYok.at(-1)) : taban;      // ölçüm başlamadan önceki açık günler: son faturanın ortalaması (ısıtma dahil)
  const olculen = fs.map((f) => ({ f, ...kapsam(f) })).filter((x) => x.oran >= 0.8 && x.saat >= 10);
  let oran = VARSAYILAN_ORAN, kaynak = 'varsayılan';
  if (olculen.length) {
    // ağırlıklı: Σ(tüketim − taban×gün) / Σ saat; son 3 fatura
    const son = olculen.slice(-3);
    const pay = son.reduce((t, x) => t + sm3(x.f) - taban * x.gun, 0), payda = son.reduce((t, x) => t + x.saat, 0);
    const o = pay / payda;
    if (o > 0.3 && o < 3) { oran = o; kaynak = `${son.length} faturadan`; }
  }
  return { taban, eskiGun, oran, kaynak, tabanKaynak: sonVeriYok ? `${kisa(sonVeriYok.ilk)} – ${kisa(sonVeriYok.son)} faturası` : 'varsayılan', olculenSayisi: olculen.length };
}

// Ana hesap: dönemler, aylar, bu ayın durumu
export function hesapla({ faturalar = [], gunluk = {}, sayac = {} }, bugunG = bugun(), dis = {}) {
  const fs = faturalar.filter((f) => f.ilk && f.son && f.m3 >= 0).sort((a, b) => a.son.localeCompare(b.son));
  const model = ayarla(fs, gunluk);
  const { taban, eskiGun, oran } = model;

  // son 7 günün ortalama yanma saati (tahmin için); veri yoksa 0
  const sonGunler = [];
  for (let i = 1; i <= 14 && sonGunler.length < 7; i++) { const x = saat(gunluk, ekle(bugunG, -i)); if (x != null) sonGunler.push(x); }
  const ortSaat = sonGunler.length ? sonGunler.reduce((a, b) => a + b, 0) / sonGunler.length : 0;
  // kombi ünitesinin ölçmeye başlamasından önceki günler: yalnız taban (son faturadaki günlük ortalama zaten
  // o dönemdeki ısınmayı içeriyor); ölçüm başladıktan sonraki boşluklar (kesinti): son günlerin ortalaması
  const ilkVeri = Object.keys(gunluk).filter((g) => gunluk[g]?.dk != null).sort()[0] || null;
  // önümüzdeki günlerin günlük tüketimi: ısıtma içeren son fatura (mevsime göre ölçekli) + o faturadan beri ölçülen günler.
  // Ölçülen gün arttıkça ölçümün ağırlığı artar; ısıtmalı yakın fatura yoksa yalnız son günlerin ortalaması.
  let u = taban + oran * ortSaat;
  const sf = fs.at(-1), sfIsi = sf ? sm3(sf) / fark(sf.ilk, sf.son) - taban : 0;
  if (sf && sfIsi > 0.5 && fark(sf.son, bugunG) <= 70) {
    const mevsim = (g) => Math.max(0, LIMIT[+g.slice(5, 7)] / ayGun(+g.slice(0, 4), +g.slice(5, 7)) - 0.9);   // aylık limitler mevsimin ısı ihtiyacını izler
    let t = 0; for (let g = sf.ilk; g < sf.son; g = ekle(g, 1)) t += mevsim(g);
    const kat = t > 0 ? Math.min(2, mevsim(bugunG) / (t / fark(sf.ilk, sf.son))) : 1;
    const olc = [];
    for (let i = 1; i <= 14; i++) { const g = ekle(bugunG, -i), x = saat(gunluk, g); if (g >= sf.son && x != null) olc.push(x); }
    const eskiDuzen = sf.ilk < SISTEM;                          // bu fatura sistemden önceki alışkanlığı gösterir: payı küçük, ölçüm çabuk ağır basar
    const w = olc.length / (olc.length + (eskiDuzen ? 3 : 7)), olcIsi = olc.length ? oran * olc.reduce((a, b) => a + b, 0) / olc.length : 0;
    u = taban + (1 - w) * sfIsi * kat * (eskiDuzen ? ILK_BEKLENTI : 1) + w * olcIsi;
  }
  // eski düzende bir gün ne yakardı? (dış hava biliniyorsa ona, yoksa mevsime göre)
  const ef = fs.filter((f) => f.ilk < SISTEM && sm3(f) / fark(f.ilk, f.son) - taban > 0.5).at(-1);
  let eskiGunu = null;
  if (ef) {
    const isi = sm3(ef) / fark(ef.ilk, ef.son) - taban, gs = [];
    for (let g = ef.ilk; g < ef.son; g = ekle(g, 1)) gs.push(g);
    const ms = (g) => Math.max(0, LIMIT[+g.slice(5, 7)] / ayGun(+g.slice(0, 4), +g.slice(5, 7)) - 0.9), mOrt = gs.reduce((t, g) => t + ms(g), 0) / gs.length;
    const hs = gs.map((g) => dis[g]?.ort).filter((x) => x != null), hOrt = hs.length >= gs.length * 0.7 ? hs.reduce((a, b) => a + b, 0) / hs.length : 7.9;
    eskiGunu = (g) => taban + isi * (dis[g]?.ort != null && g <= bugunG ? Math.max(0, ESKI_IC - dis[g].ort) / (ESKI_IC - hOrt) : Math.min(2, ms(g) / mOrt));
  }
  let tabanGun = 0;
  const gecmisGun = (g) => {
    const x = saat(gunluk, g);
    if (x == null && (!ilkVeri || g < ilkVeri)) { tabanGun++; return eskiGun; }
    return x == null ? u : taban + oran * x;
  };

  // dönemler: faturalı (kesin) + açık dönem(ler) (tahmin)
  const donemler = fs.map((f) => ({ ilk: f.ilk, son: f.son, gun: fark(f.ilk, f.son), bilinen: sm3(f), gelecekGunSayisi: 0, kesin: true, fatura: f }));
  const uzunluk = fs.length ? Math.round(fs.slice(-3).reduce((t, f) => t + fark(f.ilk, f.son), 0) / Math.min(3, fs.length)) : 30;
  let bas = fs.length ? fs.at(-1).son : ekle(bugunG, -15);
  const sonEndeks = fs.length ? fs.at(-1).endeks?.[1] : null, sonK = fs.length ? fs.at(-1).k || 1 : 1;
  const hedefSon = ekle(`${ayAnahtar(ekle(bugunG, 40))}-01`, 0);   // gelecek ayın sonuna kadar
  const okumalar = Object.entries(sayac).filter(([g, v]) => typeof v === 'number').sort();
  while (bas < hedefSon) {
    const son = ekle(bas, uzunluk), gun = uzunluk;
    // bu dönemdeki son sayaç okuması: o güne kadarki tüketim kesin
    let kesinSon = bas, kesinSm3 = 0;
    if (sonEndeks != null) {
      const ok = okumalar.filter(([g]) => g > bas && g <= son && g <= bugunG).at(-1);
      if (ok && ok[1] >= sonEndeks) { kesinSon = ok[0]; kesinSm3 = (ok[1] - sonEndeks) * sonK; }
    }
    let bilinen = kesinSm3, gelecek = 0;
    for (let g = kesinSon; g < son; g = ekle(g, 1)) {
      if (g < bugunG) bilinen += gecmisGun(g);
      else if (g === bugunG) { const x = saat(gunluk, g) ?? 0; bilinen += Math.max(0, taban + oran * x - u); gelecek++; }   // bugün: tahmin + tahmini aşan yanma
      else gelecek++;
    }
    donemler.push({ ilk: bas, son, gun, bilinen, gelecekGunSayisi: gelecek, kesin: false, okuma: kesinSon !== bas ? kesinSon : null, tabanGun });
    tabanGun = 0;
    bas = son;
  }

  // aylar: her dönem → aylara gün oranıyla
  const aylar = {};
  for (const d of donemler) {
    for (let g = d.ilk; g < d.son; g = ekle(g, 1)) {
      const a = ayAnahtar(g);
      const x = aylar[a] ||= { ay: a, kesin: 0, tahmin0: 0, egim: 0, tamKesin: true };
      const pay = 1 / d.gun;
      if (d.kesin) x.kesin += d.bilinen * pay;
      else { x.tahmin0 += d.bilinen * pay; x.egim += d.gelecekGunSayisi * pay; x.tamKesin = false; }
    }
  }
  const liste = Object.values(aylar).sort((a, b) => a.ay.localeCompare(b.ay)).map((x) => {
    const y = +x.ay.slice(0, 4), m = +x.ay.slice(5, 7);
    const limit = ayLimit(y, m);
    const toplam = x.kesin + x.tahmin0 + x.egim * u;
    // bu ay sınırda kalmak için kalan günlerde günlük en çok
    const butce = x.egim > 0 ? (limit - x.kesin - x.tahmin0) / x.egim : null;
    return { ...x, limit, toplam, oranYuzde: limit ? toplam / limit * 100 : 0, asar: toplam > limit, butce };
  });
  const sonFatura = fs.at(-1);
  const fiyat = sonFatura?.tl_kwh || 1.31048355, uid = sonFatura?.uid || 11.0;
  const tutar = (ay) => {
    const kwh = ay.toplam * uid, b = ay.asar ? fiyat * K2_ORAN : fiyat;
    return { kwh, tl: kwh * b * (1 + KDV), tlK1: kwh * fiyat * (1 + KDV) };
  };
  liste.forEach((a) => Object.assign(a, tutar(a)));
  // gelecek fatura: okuma dönemi bitip faturası henüz eklenmemiş dönem (10 gün beklenir), yoksa içinde bulunulan dönem
  const aciklar = donemler.filter((d) => !d.kesin);
  const fd = aciklar.find((d) => fark(d.son, bugunG) < 10);
  let gelecekFatura = null;
  if (fs.length && fd) {
    const top = fd.bilinen + fd.gelecekGunSayisi * u; let tl = 0;
    for (let g = fd.ilk; g < fd.son; g = ekle(g, 1)) tl += top / fd.gun * uid * fiyat * (liste.find((a) => a.ay === ayAnahtar(g))?.asar ? K2_ORAN : 1) * (1 + KDV);
    // dönemin çoğu ölçülmediyse tutar söylenmez: faturanın kendisi beklenir
    // şimdiye kadar biriken: sayaç okuması varsa ondan, sonrası yanma süresinden
    const bir = fiyat * uid * (1 + KDV), gunKesri = Math.max(0, Math.min(1, (Date.now() - new Date(`${bugunG}T00:00`).getTime()) / 864e5));
    const o = okumalar.filter(([g]) => g > fd.ilk && g <= bugunG && g <= fd.son).at(-1);
    let birikmis = o && sonEndeks != null && o[1] >= sonEndeks ? (o[1] - sonEndeks) * sonK : 0, eskiBirikmis = 0, eskiTop = 0;
    for (let g = o && birikmis ? o[0] : fd.ilk; g < fd.son && g <= bugunG; g = ekle(g, 1)) birikmis += g < bugunG ? gecmisGun(g) : taban * gunKesri + oran * (saat(gunluk, g) ?? 0);
    if (eskiGunu) for (let g = fd.ilk; g < fd.son; g = ekle(g, 1)) { const x = eskiGunu(g); eskiTop += x; if (g <= bugunG) eskiBirikmis += g < bugunG ? x : x * gunKesri; }
    const eski = eskiGunu && fd.ilk >= ekle(SISTEM, -3) ? { tl: eskiTop * bir, tasarruf: Math.max(0, eskiTop - top) * bir, simdiye: Math.max(0, eskiBirikmis - birikmis) * bir, yuzde: Math.max(0, 1 - top / eskiTop) * 100 } : null;
    gelecekFatura = { birikmis, birikmisTl: birikmis * bir, eski, gun: fd.gun, gecen: Math.min(fd.gun, fark(fd.ilk, bugunG) + 1), ilk: fd.ilk, son: fd.son, sm3: top, tl, bitti: fd.son <= bugunG, belirsiz: fd.tabanGun > fd.gun * 0.3 };
  }
  return { model: { ...model, ortSaat, gunlukTahmin: u, gunSayisiVeri: sonGunler.length, ilkVeri }, donemler, aylar: liste, buAy: liste.find((a) => a.ay === ayAnahtar(bugunG)), fiyat, uid, gelecekFatura };
}

// İGDAŞ faturası tutarlılık kontrolü: m³ × k × ÜID ≈ kWh, kWh × fiyat ≈ tüketim bedeli
export function faturaKontrol(f) {
  const s = [];
  if (f.endeks?.length === 2 && f.m3 != null && Math.abs(f.endeks[1] - f.endeks[0] - f.m3) > 0.5) s.push('Endeks farkı m³ ile tutmuyor');
  if (f.m3 && f.k && f.uid && f.kwh && Math.abs(f.m3 * f.k * f.uid - f.kwh) > Math.max(0.6, f.kwh * 0.005)) s.push('m³ × katsayı × ısıl değer ≠ kWh');
  if (f.kwh && f.tl_kwh && f.tuketim_tl && Math.abs(f.kwh * f.tl_kwh - f.tuketim_tl) > Math.max(0.6, f.tuketim_tl * 0.005)) s.push('kWh × birim fiyat ≠ tüketim bedeli');
  if (f.tuketim_tl && f.kdv != null && f.fatura_tl && Math.abs(f.tuketim_tl + f.kdv - f.fatura_tl) > Math.max(0.6, f.fatura_tl * 0.005)) s.push('Tüketim bedeli + KDV ≠ fatura tutarı');
  if (f.ilk && f.son && !(fark(f.ilk, f.son) >= 20 && fark(f.ilk, f.son) <= 40)) s.push('Okuma tarihleri arası 20–40 gün değil');
  return s;
}

// Kombi Termostat — uygulama kabuğu: giriş, veri akışları, sekmeler
import { authBaslat, oturum, girisYap, googleDugmesi } from './auth.js';
import { oku, yaz, dinle, YetkiYok } from './db.js';
import { $, $$, esc, toast, ikon, sure, sayiTR, kayiyor, kayincaYap } from './ui.js';
import { pano, yasHesap } from './views/pano.js';
import { program, programKirli, programDurum } from './views/program.js';
import { gaz } from './views/gaz.js';
import { rapor } from './views/rapor.js';
import { hava, havaYukle, havaAd } from './hava.js';
import { ayarlar, ayarlarDegisti, odaDuzenle } from './views/ayarlar.js';
import { bugun, ekle } from './dogalgaz.js';
import { bildirimTazele } from './bildirim.js';

const SURUM = '1.10.11';
const SEKMELER = [['pano', 'Ev', 'pano', 'var(--tur)'], ['program', 'Program', 'program', 'var(--mav)'], ['rapor', 'Rapor', 'rapor', 'var(--sar)'], ['gaz', 'Doğalgaz', 'gaz', 'var(--yes)'], ['ayarlar', 'Ayarlar', 'ayarlar', 'var(--mor)']];
const GORUNUM = { pano, program, rapor, gaz, ayarlar };

const st = {
  surum: SURUM, sekme: new URLSearchParams(location.search).get('sekme') || localStorage.getItem('sekme') || 'pano',
  durum: null, program: null, faturalar: {}, gunluk: {}, sayac: {}, gecmis24: [], bekleyenIstek: 0,
  canli: false,                                                   // bu açılışta (ya da ekrana dönüşte) taze durum geldi mi
};
if (!GORUNUM[st.sekme]) st.sekme = 'pano';
st.ciz = (neden) => ciz(neden);
// Taze veri gelene kadar "görülmedi" uyarısı bekler; 12 sn içinde gelmezse eldeki kayda göre gösterilir
let canliSayac;
function canliBekle() {
  st.canli = false; clearTimeout(canliSayac);
  canliSayac = setTimeout(() => { if (st.canli) return; st.canli = true; if ($('#view')) ciz('durum'); }, 12000);
}
st.odaDuzenle = (i) => odaDuzenle(st, i);
const akislar = [];

// Son görülen veri telefonda saklanır: uygulama açılır açılmaz onunla çizilir, taze veri gelince yenilenir.
const ONBELLEK = 'kombiOnbellek';
function onbellekYaz() {
  try { localStorage.setItem(ONBELLEK, JSON.stringify({ durum: st.durum, program: st.program, faturalar: st.faturalar, gunluk: st.gunluk, sayac: st.sayac, gecmis24: st.gecmis24, yanma: st.yanma })); } catch { /* yer yoksa geç */ }
}
function onbellekOku() {
  try { const o = JSON.parse(localStorage.getItem(ONBELLEK) || 'null'); if (o) Object.assign(st, o); return !!o; } catch { return false; }
}

let ilkCizim = true;                                              // açılışta giriş hareketi yok: ekran bir kez belirir
function ciz(neden) {
  if (neden && kayiyor()) { kayincaYap('ciz', () => ciz(neden === 'durum' ? 'durum' : 'veri')); return; }   // parmak kaydırırken ekranı yeniden kurma
  const v = $('#view');
  // kullanıcı form doldururken / program boyarken arkadan gelen veri ekranı bozmasın
  if (neden && st.sekme === 'program' && (neden !== 'program' || programKirli())) { programDurum(st, v); ust(); return; }
  if (neden && st.sekme === 'rapor' && neden !== 'veri') { ust(); return; }                  // rapor kendi verisini çeker; yalnız tam yenilemede baştan
  if (neden && st.sekme === 'ayarlar' && !ayarlarDegisti(st)) { ust(); return; }             // değişen değer yoksa dokunma
  if (neden && $('#perde')) { ust(); return; }                                               // açık alt sayfa varken alttakini yeniden çizme
  if (!neden && !ilkCizim) { v.classList.add('anim'); clearTimeout(v._anim); v._anim = setTimeout(() => v.classList.remove('anim'), 600); }
  const y = window.scrollY;
  ilkCizim = false;
  GORUNUM[st.sekme]?.(st, v, neden);
  if (neden && window.scrollY !== y) window.scrollTo(0, y);                                  // yenilemede kaydırma yerinde kalsın
  ust();
}

function ust() {
  const d = st.durum, n = $('#durumNokta'), t = $('#durumYazi');
  if (!n) return;
  const yas = yasHesap(d);
  if (d && !st.canli && yas >= 180) { n.className = 'nokta'; t.textContent = 'güncelleniyor…'; } else {
  n.className = `nokta ${!d ? '' : yas < 180 ? 'on' : yas < 900 ? 'uy' : 'off'}`;
  t.textContent = !d ? 'bağlanıyor…' : yas < 180 ? (st.bekleyenIstek ? 'uygulanıyor…' : d.role ? 'kombi yanıyor' : 'çevrimiçi') : `${sure(yas)} önce görüldü`;
  }
  const h = $('#hava');
  if (h) {
    const [ik, ad] = havaAd(hava.kod, hava.gunduz);
    h.innerHTML = hava.simdi == null ? '' : `${ikon(ik, 22)}<div><b>${sayiTR(hava.simdi, 0)}°</b><small>${esc(ad)}</small></div>`;
  }
}
const SELAM = () => { const s = new Date().getHours(); return s < 6 ? 'İyi geceler' : s < 12 ? 'Günaydın' : s < 18 ? 'İyi günler' : 'İyi akşamlar'; };

function kabuk() {
  document.body.innerHTML = `
    <div class="app">
      <header>
        <div class="bas-yazi"><div class="selam">${SELAM()}</div><h1>Kombi Termostat</h1><div class="alt"><span class="nokta" id="durumNokta"></span><span id="durumYazi">bağlanıyor…</span></div></div>
        <div class="bos"></div><div class="hava-cip" id="hava"></div></header>
      <main id="view"></main>
    </div>
    <nav><div class="sec">${SEKMELER.map(([k, ad, ik, r]) => `<button data-sekme="${k}" style="--r:${r}" class="${st.sekme === k ? 's' : ''}">${ikon(ik, 22)}${ad}</button>`).join('')}</div></nav>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>`;
  $$('nav button').forEach((b) => b.onclick = () => {
    st.sekme = b.dataset.sekme; localStorage.setItem('sekme', st.sekme);
    $$('nav button').forEach((x) => x.classList.toggle('s', x === b));
    window.scrollTo(0, 0); ciz();
  });
}

function girisEkrani(hata = '') {
  document.body.innerHTML = `<div class="giris">
    <img class="logo" src="icons/icon-192.png" alt="">
    <h1 style="margin:0">Kombi Termostat</h1>
    <p>Kombiyi uzaktan izlemek ve yönetmek için Google hesabınla giriş yap.</p>
    <div id="gDugme" style="min-height:44px"></div>
    <p id="gHata" style="color:var(--kir)">${esc(hata)}</p>
    <button class="btn" id="giris" style="font-size:12.5px;padding:8px 12px">Düğme görünmüyorsa: açılır pencereyle giriş</button>
  </div><div class="toast" id="toast"></div>`;
  const hataYaz = (m) => { $('#gHata').textContent = m; };
  googleDugmesi($('#gDugme'), hataYaz).catch((e) => hataYaz(e.message));
  $('#giris').onclick = async () => { try { await girisYap(); } catch (e) { hataYaz(e.message || String(e)); } };
}

async function erisimBekle() {
  const uid = oturum.user.uid;
  try { await yaz(`bekleyen/${uid}`, Date.now()); } catch { /* yazılamasa da ekran kalsın */ }
  document.body.innerHTML = `<div class="giris">
    <img class="logo" src="icons/icon-192.png" alt="">
    <h1 style="margin:0">Onay bekleniyor</h1>
    <p>Bu Google hesabının kombiye erişimi henüz açılmadı. Kurulumu yapan kişi onayladığında bu ekran kendiliğinden açılır.</p>
    <p style="font-size:12px">Kimlik: <code>${esc(uid)}</code></p>
    <button class="btn" id="cikis">Başka hesapla giriş</button>
  </div><div class="toast" id="toast"></div>`;
  $('#cikis').onclick = async () => { const { cikisYap } = await import('./auth.js'); await cikisYap(); location.reload(); };
  const dene = setInterval(async () => { try { await oku('faturalar', '&shallow=true'); clearInterval(dene); location.reload(); } catch {} }, 15000);
}

const yalnizYanma = (g) => Object.fromEntries(Object.entries(g || {}).filter(([, v]) => v?.y).map(([k, v]) => [k, { y: v.y }]));
async function gecmisYukle() {
  const b = bugun(), d = ekle(b, -1);
  const [g1, g2] = await Promise.all([oku(`gecmis/${d}`).catch(() => null), oku(`gecmis/${b}`).catch(() => null)]);
  const liste = [], sinir = Date.now() - 864e5;
  for (const [gun, kayit] of [[d, g1], [b, g2]]) {
    for (const [hhmm, v] of Object.entries(kayit || {})) {
      const t = new Date(+gun.slice(0, 4), +gun.slice(5, 7) - 1, +gun.slice(8, 10), +hhmm.slice(0, 2), +hhmm.slice(2, 4)).getTime();
      if (t >= sinir) liste.push({ t, r: v.r ?? null, h: v.h ?? null, y: v.y || 0, o: v.o || null });
    }
  }
  st.gecmis24 = liste.sort((a, b2) => a.t - b2.t);
  st.yanma = { [d]: yalnizYanma(g1), [b]: yalnizYanma(g2) };
}

async function veriYukle() {
  const q = (bas) => `&orderBy=${encodeURIComponent('"$key"')}&startAt=${encodeURIComponent(`"${bas}"`)}`;
  const [faturalar, gunluk, sayac] = await Promise.all([oku('faturalar'), oku('gunluk', q(ekle(bugun(), -400))), oku('sayac')]);
  Object.assign(st, { faturalar: faturalar || {}, gunluk: gunluk || {}, sayac: sayac || {}, gecmisGun: {} });   // rapor günleri de baştan okunur
  await gecmisYukle();
}

// Yeni sürüm inince uygulama kendini bir kez yeniler; açık form, kaydedilmemiş program ya da hedef seçimi varsa bitmesini bekler
let swKayit = null, yeniSurum = false;
function surumTakip() {
  if (!('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  if (sw.controller) sw.addEventListener('controllerchange', () => { if (yeniSurum) return; yeniSurum = true; surumGec(); setInterval(surumGec, 3000); });
  sw.register('sw.js').then((r) => { swKayit = r; }).catch(() => {});
}
function surumGec() {
  if (!$('#view') || $('#perde') || $('#ayarUygula') || programKirli()) return;
  location.reload();
}

// Aşağı çekince yenileme: uygulama yeniden açılmaz, ekran yerinde kalır, yalnız veriler tazelenir
let yenileniyor = false;
async function tumYenile() {
  swKayit?.update().catch(() => {});
  const [durum] = await Promise.all([oku('durum'), veriYukle(), havaYukle(true).catch(() => {}), new Promise((r) => setTimeout(r, 500))]);
  if (durum) { st.durum = durum; st.canli = true; clearTimeout(canliSayac); }
  akislar.forEach((a) => a.yenile());
  onbellekYaz(); ciz('veri');
}
function cekYenile() {
  const ESIK = 64, g = document.createElement('div');
  g.className = 'cek'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = '<div class="donen"></div>'; document.body.append(g);
  const konum = (y, o) => { g.style.transform = `translate(-50%,${y}px)`; g.style.opacity = o; };
  let x0 = 0, y0 = 0, dy = 0, cekiyor = false;
  const oynat = (e) => {
    const t = e.touches[0], ax = Math.abs(t.clientX - x0), ay = t.clientY - y0;
    if (!cekiyor) {
      if (e.touches.length > 1 || ay < -4 || ax > 10 && ax > ay) return birak();
      if (ay < 10) return;
      cekiyor = true; g.classList.add('tut');
    }
    if (e.cancelable) e.preventDefault();
    dy = Math.min(96, Math.max(0, ay - 10) * .5);
    konum(dy, Math.min(1, dy / 40)); g.firstChild.style.transform = `rotate(${dy * 4}deg)`; g.classList.toggle('hazir', dy >= ESIK);
  };
  const birak = async () => {
    document.removeEventListener('touchmove', oynat); document.removeEventListener('touchend', birak); document.removeEventListener('touchcancel', birak);
    if (!cekiyor) return;
    const tamam = dy >= ESIK; cekiyor = false; dy = 0; g.classList.remove('tut', 'hazir'); g.firstChild.style.transform = '';
    if (!tamam) return konum(0, 0);
    yenileniyor = true; g.classList.add('doner'); konum(56, 1);
    try { await tumYenile(); } catch { toast('Yenilenemedi, internet bağlantını kontrol et', 3000); }
    yenileniyor = false; konum(0, 0); g.classList.remove('doner');
  };
  document.addEventListener('touchstart', (e) => {
    if (yenileniyor || window.scrollY > 0 || $('#perde') || !$('#view') || e.touches.length > 1 || e.target.closest('nav')) return;
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dy = 0; cekiyor = false;
    document.addEventListener('touchmove', oynat, { passive: false }); document.addEventListener('touchend', birak); document.addEventListener('touchcancel', birak);
  }, { passive: true });
}

// Canlı akışlar: bildiği oturum varsa giriş doğrulamasını beklemeden başlar; faturalar/geçmiş arkadan gelir
function akisBaslat() {
  if (akislar.length) return;
  akislar.push(dinle('durum', (d) => {
    st.durum = d; st.canli = true; clearTimeout(canliSayac);
    if (st.bekleyenIstek && d?.ts > st.bekleyenIstek) st.bekleyenIstek = 0;
    ciz('durum'); onbellekYaz();
  }, (e) => { if (e instanceof YetkiYok) toast('Yetki yok', 4000); ust(); }));
  akislar.push(dinle('program', (p) => { st.program = p; ciz('program'); onbellekYaz(); }));
}

async function basla() {
  surumTakip();
  const onceden = onbellekOku();
  canliBekle();
  if (onceden) { kabuk(); ciz(); akisBaslat(); }                 // giriş doğrulanırken son bilinen ekran
  let girisli = null;
  await authBaslat(() => {
    if (!!oturum.user !== girisli) location.reload();          // giriş / çıkış
    else akislar.forEach((a) => a.yenile());                      // jeton yenilendi
  });
  girisli = !!oturum.user;
  if (!oturum.user) { akislar.forEach((a) => a.kapat()); localStorage.removeItem(ONBELLEK); return girisEkrani(oturum.hata); }
  if (!onceden) { kabuk(); $('#view').innerHTML = '<div class="yukleniyor">Yükleniyor…</div>'; }
  akisBaslat();
  try { await veriYukle(); onbellekYaz(); }
  catch (e) {
    if (e instanceof YetkiYok) { akislar.forEach((a) => a.kapat()); localStorage.removeItem(ONBELLEK); return erisimBekle(); }
    toast(e.message || 'Veri alınamadı', 4000);
  }
  bildirimTazele(); cekYenile();
  ciz(onceden ? 'veri' : undefined);
  const havaTazele = () => havaYukle().then(() => { ust(); if (st.sekme === 'pano' || st.sekme === 'rapor') ciz('veri'); }).catch(() => {});
  havaTazele(); setInterval(havaTazele, 30 * 6e4);
  setInterval(async () => { await gecmisYukle().catch(() => {}); try { st.gunluk = { ...st.gunluk, ...(await oku('gunluk', `&orderBy=${encodeURIComponent('"$key"')}&startAt=${encodeURIComponent(`"${ekle(bugun(), -2)}"`)}`) || {}) }; } catch {} if (st.sekme === 'pano' || st.sekme === 'gaz') ciz('gecmis'); }, 600000);
  setInterval(ust, 30000);
  let gizlendi = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { gizlendi = Date.now(); return; }
    canliBekle(); akislar.forEach((a) => a.yenile());
    if (Date.now() - gizlendi < 60000) { gecmisYukle().then(() => ciz('gecmis')).catch(() => {}); return; }
    // bir dakikadan uzun kapalı kaldıysa bütün sayfaların verisi tazelenir
    swKayit?.update().catch(() => {});
    veriYukle().then(() => { onbellekYaz(); ciz('veri'); }).catch(() => {}); havaTazele();
  });
}

basla();

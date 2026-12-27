// Pano: kadran (şu anki sıcaklık, hedef, +/− ile geçici hedef), durum, mod, odalar, son 24 saat
import { $, $$, esc, derece, sure, dakika, toast, ikon, sayiTR, pilIkon, sinyalIkon, kivrim, saatDk } from '../ui.js';
import { kombiyeGonder } from '../db.js';
import { zamanGrafik, grafikBagla } from '../grafik.js';
import { hava, havaAralik } from '../hava.js';
import { hesapla, AYLAR } from '../dogalgaz.js';
import { sahne } from '../sahne.js';
import { disariHtml, disariBagla } from './disari.js';

export const MOD = ['Kapalı', 'Otomatik', 'Sabit', 'Tatil'];
export const MOD_IK = ['guc', 'takvim', 'termometre', 'bavul'];
export const MOD_RENK = ['var(--mor)', 'var(--yes)', 'var(--tur)', 'var(--mav)'];
const SLOT = ['Eko', 'Konfor', 'Gece'];
const SLOT_IK = ['yaprak', 'gunes', 'ay'];
export const ODA_RENK = ['#9aa7b8', '#ff8a3d', '#c08bff', '#4fd6b0', '#9aa7b8'];
const SURELER = [[0, 'Program değişene kadar'], [60, '1 saat'], [120, '2 saat'], [240, '4 saat']];

let ayar = null;            // kullanıcı +/− ile yeni hedef seçerken: { h, dk }
let ayarZaman = 0;

export function yasHesap(d) {
  if (!d?.ts) return Infinity;
  return (Date.now() - d.ts) / 1000;
}

// ---------- kadran ----------
const LO = 12, HI = 30;
const aci = (v) => 135 + Math.max(0, Math.min(1, (v / 100 - LO) / (HI - LO))) * 270;
// durum etiketi: zemini, ikonu ve yazısı halkanın altındaki boşlukta aynı kavisi izler
let olcer = null;
function durumEtiketi(db, nabiz) {
  olcer ??= document.createElement('canvas').getContext('2d');
  olcer.font = `650 13px ${getComputedStyle(document.body).fontFamily}`;
  const R = 107, IK = 14, ARA = 6, w = olcer.measureText(db.y).width + db.y.length * .2, L = IK + ARA + w + (nabiz ? 13 : 0);
  const aci = (s) => 90 + (L / 2 - s) / R * 180 / Math.PI;       // s: etiketin solundan uzaklık
  const n = (s, r) => { const x = aci(s) * Math.PI / 180; return `${(150 + r * Math.cos(x)).toFixed(2)} ${(150 + r * Math.sin(x)).toFixed(2)}`; };
  const yay = (a, z, r) => `M${n(a, r)}A${r} ${r} 0 0 0 ${n(z, r)}`, [ix, iy] = n(IK / 2, R).split(' ');
  return `<g class="kd-durum ${db.s}"><path d="${yay(0, L, R)}" class="kd-dz"/>
    <g transform="translate(${ix} ${iy}) rotate(${(aci(IK / 2) - 90).toFixed(2)}) translate(${-IK / 2} ${-IK / 2})">${ikon(db.ik, IK)}</g>
    <path id="kdYol" d="${yay(IK + ARA - 6, IK + ARA + w + 6, R + 4.6)}" fill="none"/><text><textPath href="#kdYol" startOffset="50%">${db.y}</textPath></text>
    ${nabiz ? `<circle cx="${n(L - 3, R).split(' ')[0]}" cy="${n(L - 3, R).split(' ')[1]}" r="3.2" class="kd-nabiz"/>` : ''}</g>`;
}

// Halka: sıcaklığın olduğu yerde uzayıp parlayan ince çizgiler; beyaz = şu anki sıcaklığa kadar, turuncu = hedefe kalan
function kadran(d, hedefGoster, renk, db) {
  const R = 109, n = (a, r) => { const x = a * Math.PI / 180; return [(150 + r * Math.cos(x)).toFixed(2), (150 + r * Math.sin(x)).toFixed(2)]; };
  const aRef = d.ref == null ? null : aci(d.ref), aHed = hedefGoster == null ? null : aci(hedefGoster), isi = aRef != null && aHed != null && aHed > aRef + 1;
  let s = '';
  for (let a = 135; a <= 405; a += 2) {
    const hal = aRef == null ? 'bos' : a <= aRef ? 'dolu' : isi && a <= aHed ? 'sicak' : 'bos';
    const t = aRef == null ? 0 : Math.exp(-(((a - aRef) / 13) ** 2)), u = 4 + 6.5 * t;      // t: şu anki sıcaklığa yakınlık
    const o = hal === 'sicak' ? 1 : hal === 'dolu' ? .30 + .70 * ((a - 135) / Math.max(1, aRef - 135)) ** 2 : .26 + .3 * t;
    s += `<path d="M${n(a, R - u).join(' ')}L${n(a, R + u).join(' ')}" class="t ${hal}" stroke-width="${(1.25 + .55 * t).toFixed(2)}" opacity="${o.toFixed(2)}"/>`;
  }
  if (aHed != null) {
    const [x, y] = n(aHed, R);
    s += `<circle cx="${x}" cy="${y}" r="12" fill="${renk}" opacity=".5" filter="url(#kdIsik)"/><circle cx="${x}" cy="${y}" r="8.5" fill="url(#kdCam)" stroke="${renk}" stroke-width="2.4"/><circle cx="${x}" cy="${y}" r="2.6" fill="${renk}"/>`;
  }
  return `<svg viewBox="0 0 300 300" class="kadran-svg">
    <defs>
      <radialGradient id="kdZemin" cx="50%" cy="42%" r="60%"><stop offset="0" stop-color="${renk}" stop-opacity=".16"/><stop offset=".55" stop-color="${renk}" stop-opacity=".04"/><stop offset="1" stop-color="${renk}" stop-opacity="0"/></radialGradient>
      <radialGradient id="kdCam" cx="38%" cy="28%" r="80%"><stop offset="0" stop-color="#3a4656"/><stop offset=".6" stop-color="#121820"/><stop offset="1" stop-color="#090c11"/></radialGradient>
      <radialGradient id="kdYansi" gradientUnits="userSpaceOnUse" cx="150" cy="150" r="90"><stop offset="0" stop-color="${renk}" stop-opacity=".12"/><stop offset=".4" stop-color="${renk}" stop-opacity=".17"/><stop offset=".7" stop-color="${renk}" stop-opacity=".26"/><stop offset=".88" stop-color="${renk}" stop-opacity=".34"/><stop offset="1" stop-color="${renk}" stop-opacity=".42"/></radialGradient><linearGradient id="kdVurgu" gradientUnits="userSpaceOnUse" x1="118" y1="0" x2="182" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".4"/><stop offset=".5" stop-color="#fff" stop-opacity=".95"/><stop offset=".7" stop-color="#fff" stop-opacity=".4"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><radialGradient id="kdYansiX" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(150 58) scale(80 84)"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".3" stop-color="#fff" stop-opacity=".86"/><stop offset=".55" stop-color="#fff" stop-opacity=".5"/><stop offset=".8" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="kdYansiM" maskUnits="userSpaceOnUse" x="60" y="58" width="180" height="92"><rect x="60" y="58" width="180" height="92" fill="url(#kdYansiX)"/></mask>
      <filter id="kdIsik" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
    </defs>
    <circle cx="150" cy="150" r="132" fill="url(#kdZemin)" class="kd-zemin"/>
    <circle cx="150" cy="150" r="90" class="kd-ic"/>
    <circle cx="150" cy="150" r="89.5" fill="url(#kdYansi)" mask="url(#kdYansiM)"/>
    <path d="M${n(249, 90).join(' ')}A90 90 0 0 1 ${n(291, 90).join(' ')}" fill="none" stroke="url(#kdVurgu)" stroke-width="1.3"/>
    ${s}
    ${durumEtiketi(db, !!d.role)}
  </svg>`;
}

function durumBilgi(d) {
  if (d.pencere) return { s: 'mav', ik: 'pencere', y: 'Pencere açık', renk: '#5aa9ff' };
  if (d.role) return { s: 'on', ik: 'alev', y: d.erken ? 'Erken ısıtma' : d.hizli ? 'Hızlı ısıtma' : 'Isıtıyor', renk: '#ff8a3d' };
  if (d.mod === 0) return { s: 'ka', ik: 'guc', y: 'Kapalı', renk: '#b07cff' };
  if (d.ref == null) return { s: 'uy', ik: 'uyari', y: 'Veri yok', renk: '#f2c94c' };
  return { s: 'off', ik: 'onay', y: d.ref >= d.hedef ? 'Hedefte' : 'Bekliyor', renk: '#3ecf8e' };
}

// hedefe kalan süre tahmini (öğrenilen ısınma hızıyla)
function varisTahmin(d) {
  if (d.role && !d.hizli && d.ref != null && d.hedef != null && d.ref >= d.hedef) return ` · ${derece(d.hedef + (d.a?.hist ?? 30))}°'de duracak`;   // hedefi biraz geçip durur
  const hiz = d.a2?.hiz; if (!d.role || !hiz || d.ref == null || d.hedef == null || d.ref >= d.hedef) return '';
  const dk = Math.round((d.hedef - d.ref) / hiz * 60);
  return dk > 0 && dk < 600 ? ` · ~${dakika(dk)}'da hedefte` : '';
}

function geciciMetin(d) {
  if (d.gh == null) return '';
  const ne = d.gk > 0 ? `${dakika(d.gk)} kaldı · ${saatDk(Date.now() + d.gk * 6e4)}'e kadar` : 'program değişene kadar';
  return `<div class="gecici-satir">${ikon('saat', 16)}<span>Geçici hedef <b>${derece(d.gh)}°</b> · ${ne}</span><button class="bag" id="geciciIptal">Programa dön</button></div>`;
}

function odaKarti(st, s, d) {
  const renk = ODA_RENK[s.rol] || ODA_RENK[0];
  const dizi = (st.gecmis24 || []).map((g) => g.o?.[s.i] ?? null);
  const karar = d.ref_ad && d.ref_ad === s.ad;
  return `<button class="oda ${s.taze ? '' : 'bayat'}" data-i="${s.i}" style="--oda:${renk}">
    <div class="oda-ust"><span class="oda-ad"><i></i>${esc(s.ad)}${s.deneme ? ' (deneme)' : ''}</span>${karar ? '<span class="rozet">karar</span>' : ''}</div>
    <div class="oda-t">${derece(s.t)}<small>°</small></div>
    ${kivrim(dizi, renk)}
    <div class="oda-alt"><span class="${s.pily != null && s.pily <= 20 ? 'kirmizi' : ''}">${s.pil && s.pily >= 0 ? `${pilIkon(s.pily)} %${s.pily}` : ''}</span><span>${sinyalIkon(s.rssi)}</span><span class="bos"></span><span>${sure(s.yas)}</span></div>
  </button>`;
}

const yuv = (x) => Math.round(x / 10) * 10;
const gunAy = (g) => `${+g.slice(8, 10)} ${AYLAR[+g.slice(5, 7) - 1]}`;
let faturaAcik = false;
// tasarruf satırı; dokununca faturanın ayrıntısı açılır: şimdiye kadar biriken, dönem sonu tahmini, eski düzenle karşılaştırma
function faturaKarti(f) {
  const e = f.eski, buyuk = Math.max(e.tl, f.tl), w = (x) => `${Math.max(2, x / buyuk * 100).toFixed(1)}%`, tl = (x) => `~${sayiTR(yuv(x), 0)} ₺`;
  return `<section class="k fk ${faturaAcik ? 'acik' : ''}" id="fk">
    <button class="fk-t" id="fkAc" aria-expanded="${faturaAcik}" aria-controls="fkIc">${ikon('yaprak', 22)}<span class="fk-y"><b>Bu dönem ${tl(e.tasarruf)} tasarruf</b><small>Termostat olmadan ${tl(e.tl)} gelirdi</small></span><strong>%${sayiTR(e.yuzde, 0)}</strong><svg class="fk-ok" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9.500l6 6 6-6"/></svg></button>
    <div class="fk-ic" id="fkIc"><div>
      <h2>${AYLAR[+f.son.slice(5, 7) - 1]} faturası <small>${gunAy(f.ilk)} – ${gunAy(f.son)}</small></h2>
      <div class="fk-ust"><div><b>${tl(f.birikmisTl)}</b><span>Şimdiye kadar · ${f.gecen}. gün</span></div><div><b>${tl(f.tl)}</b><span>Fatura tahmini</span></div></div>
      <div class="fk-c"><span>Termostat ile</span><i><u style="width:${w(f.tl)}"></u><s style="width:${w(f.birikmisTl)}"></s></i><em>${tl(f.tl)}</em></div>
      <div class="fk-c eski"><span>Termostat olmadan</span><i><u style="width:${w(e.tl)}"></u></i><em>${tl(e.tl)}</em></div>
      <div class="fk-n">Şimdiden ${tl(e.simdiye)} tasarruf ettin</div>
    </div></div>
  </section>`;
}

export function pano(st, kok) {
  const d = st.durum;
  if (!d) { kok.innerHTML = '<div class="yukleniyor"><div class="donen"></div>Kombi ünitesinden veri bekleniyor…</div>'; return; }
  if (ayar && Date.now() - ayarZaman > 120000) ayar = null;            // yarıda bırakılan ayar 2 dk sonra düşer
  const a = d.a || {}, yas = yasHesap(d), cevrimdisi = st.canli && yas > 180;   // açılışta eski kayıt gösterilirken uyarma, önce taze veriyi bekle
  const db = durumBilgi(d);
  const hedefGoster = ayar ? ayar.h : d.hedef;
  const renk = ayar ? '#ff8a3d' : db.renk;
  const odalar = (d.s || []).map((s) => odaKarti(st, s, d)).join('');

  // bugün / dün tahmini gaz ve tutar
  let ozet = '', para = '', fatura = '';
  try {
    const r = hesapla({ faturalar: Object.values(st.faturalar || {}), gunluk: st.gunluk || {}, sayac: st.sayac || {} }, undefined, hava.gunluk);
    const f = r.gelecekFatura, m = r.model, tl = (sm3) => sm3 * r.uid * r.fiyat * 1.2;
    const gun = (dk) => m.taban + m.oran * dk / 60;
    para = `<div class="para"><div><span>Bugün gaz</span><b>~${sayiTR(tl(gun(d.bugun_dk)), 0)} ₺</b></div>${f ? `<button id="paraFatura"><span>${AYLAR[+f.son.slice(5, 7) - 1]} faturası</span><b>${f.belirsiz ? '<small>Faturanı ekle ›</small>' : `~${sayiTR(Math.round(f.tl / 10) * 10, 0)} ₺`}</b></button>` : ''}<div><span>Gaz fiyatı</span><b>${sayiTR(tl(1), 2)} ₺<small> / sm³</small></b></div></div>`;
    if (f && !f.belirsiz && f.eski) fatura = faturaKarti(f);
    ozet = `<div class="ist">
      <div><span>Bugün</span><b>${dakika(d.bugun_dk)}</b><em>${d.bugun_cevrim} kez · ~${sayiTR(gun(d.bugun_dk), 1)} sm³ · ~${sayiTR(tl(gun(d.bugun_dk)), 0)} ₺</em></div>
      <div><span>Dün</span><b>${dakika(d.dun_dk)}</b><em>${d.dun_cevrim} kez · ~${sayiTR(gun(d.dun_dk), 1)} sm³ · ~${sayiTR(tl(gun(d.dun_dk)), 0)} ₺</em></div>
    </div>`;
  } catch { /* fatura yoksa özet yok */ }

  const simdi = Date.now(), bas = simdi - 864e5;
  // her oda kendi çizgisiyle: karar veren oda gündüz/gece değişince tek çizgi sıçrıyordu
  const seriler = (d.s || []).map((s) => ({ ad: s.ad, renk: ODA_RENK[s.rol] || ODA_RENK[0], al: (k) => k.o?.[s.i] ?? null, kalin: 2.2 }));
  const grafik = zamanGrafik({ bas, bit: simdi, kayitlar: st.gecmis24 || [], hava: havaAralik(bas, simdi), hedef: true, yanma: true,
    seriler });

  // ünite onaylayana kadar istenen mod seçili görünür, düğme eskisine geri dönmez
  const secMod = st.bekleyenIstek && st.bekleyenMod != null ? st.bekleyenMod : d.mod;
  const modlar = `<div class="sec ikonlu modlar" id="mod">${[1, 2, 3, 0].map((m) => `<button data-m="${m}" class="${secMod === m ? 's' : ''}" style="--r:${MOD_RENK[m]}">${ikon(MOD_IK[m], 19)}<span>${MOD[m]}</span></button>`).join('')}</div>`;
  // kadranda zaten yazan "Bekliyor / Isıtıyor: oda, hedef" tekrarlanmaz; yalnız ek bilgi varsa satır görünür
  const neden = (d.neden || '').replace(/^Kapalı — donma koruması ([\d.,]+ °C).*/, 'Donma koruması $1\'de açık');
  const nedenYazi = `${d.erken ? d.erken : /^(Bekliyor|Isıtıyor|Hızlı ısıtma):/.test(neden) ? '' : neden}${varisTahmin(d)}`.replace(/^ · /, '');
  kok.innerHTML = `
    ${cevrimdisi ? `<div class="uyari kir">${ikon('uyari', 18)}<div>Kombi ünitesi <b>${sure(yas)} önce</b> görüldü. Gösterilenler o anki durum: ünitenin elektriğini ve WiFi bağlantısını kontrol et.</div></div>` : ''}
    ${d.pencere ? `<div class="uyari mav">${ikon('pencere', 18)}<div><b>${esc(d.pencere_ad || 'Bir odada')}</b> sıcaklık hızla düştü: pencere açık olabilir. Isıtma ${d.pencere} dk durduruldu.<button class="bag" id="pencereKapat">Pencereyi kapattım</button></div></div>` : ''}
    ${disariHtml(d, true)}
    <section class="kahraman" style="--vurgu:${renk}">
      ${para}
      <div class="kadran">
        ${kadran(d, hedefGoster, renk, db)}
        <div class="kd-orta">
          <div class="kd-ust">${esc(d.ref_ad || 'oda sensörü yok')}</div>
          <div class="kd-t">${d.ref == null ? '–' : derece(d.ref)}<sup>°</sup></div>
          <div class="kd-hedef ${ayar ? 'yeni' : ''}">${ayar ? 'Yeni hedef' : 'Hedef'} <b>${derece(hedefGoster)}°</b></div>
          <div class="kd-alt">${d.mod === 1 && d.slot >= 0 && !ayar && d.gh == null ? `${ikon(SLOT_IK[d.slot], 14)} ${SLOT[d.slot]}` : d.mod !== 1 ? MOD[d.mod] : ''}</div>
        </div>
        <button class="kd-btn eksi" id="hEksi" aria-label="Hedefi düşür" ${d.mod === 0 ? 'disabled' : ''}>${ikon('eksi', 22)}</button>
        <button class="kd-btn arti" id="hArti" aria-label="Hedefi yükselt" ${d.mod === 0 ? 'disabled' : ''}>${ikon('arti', 22)}</button>
        ${nedenYazi ? `<div class="neden">${esc(nedenYazi)}</div>` : ''}
      </div>
      ${ayar ? `<div class="ayar-panel">
          <div class="ap-baslik">${derece(ayar.h)} °C ne kadar sürsün?</div>
          <div class="cipler">${SURELER.filter(([dk]) => dk || d.mod === 1).map(([dk, ad]) => `<button data-dk="${dk}" class="${ayar.dk === dk ? 's' : ''}">${ad}</button>`).join('')}</div>
          <div class="satir"><button class="btn" id="ayarVaz">Vazgeç</button><button class="btn ana" id="ayarUygula">${ikon('onay', 18)} Uygula</button></div>
        </div>` : geciciMetin(d)}
      <div class="satir"><button class="btn ${d.hizli ? 'kir' : 'ana'} tam" id="hizli">${d.hizli ? `${ikon('kapat', 18)} Hızlı ısıtmayı durdur · ${d.hizli} dk kaldı` : `${ikon('alev', 18)} Hızlı ısıt · ${a.hizli_dk || 30} dk`}</button></div>
      ${modlar}
    </section>

    ${fatura}
    ${odalar ? `<div class="odalar direkt">${odalar}</div>` : '<section class="k"><div class="not">Henüz oda sensörü yok. Sensörler açılınca burada kendiliğinden görünür.</div></section>'}

    <section class="k"><h2>Son 24 saat ${hava.simdi != null ? `<small>dışarı ${sayiTR(hava.simdi, 0)}°</small>` : ''}</h2>
      ${grafik}
      <div class="lejant">${seriler.map((s) => `<span><i style="background:${s.renk}"></i>${esc(s.ad)}</span>`).join('')}<span><i class="kesikli"></i>hedef</span><span><i style="background:var(--mav)"></i>dışarı</span><span><i style="background:var(--kir);height:8px;width:8px;border-radius:2px"></i>kombi yandı</span></div>
      ${ozet}
    </section>`;

  sahne($('.kahraman', kok), d.role && !d.pencere && yas <= 180);   // eski veriyle alev gösterme
  grafikBagla(kok);
  disariBagla(st, kok, () => pano(st, kok));
  const degistir = (f) => {
    if (d.mod === 0) return;
    const h0 = ayar ? ayar.h : d.hedef ?? 2000;
    const h = Math.max(500, Math.min(2800, Math.round((h0 + f * 50) / 50) * 50));
    ayar = { h, dk: ayar ? ayar.dk : d.mod === 1 ? 0 : 120 }; ayarZaman = Date.now();
    pano(st, kok);
  };
  $('#hArti', kok).onclick = () => degistir(1);
  $('#hEksi', kok).onclick = () => degistir(-1);
  if (ayar) {
    $$('.ayar-panel .cipler button', kok).forEach((b) => b.onclick = () => { ayar.dk = +b.dataset.dk; ayarZaman = Date.now(); pano(st, kok); });
    $('#ayarVaz', kok).onclick = () => { ayar = null; pano(st, kok); };
    $('#ayarUygula', kok).onclick = () => { const v = ayar; ayar = null; gonder(st, 'gecici', { h: derece(v.h), dk: String(v.dk) }, `Hedef ${derece(v.h)} °C yapılıyor`); };
  }
  const gi = $('#geciciIptal', kok); if (gi) gi.onclick = () => gonder(st, 'gecici', { h: '0' }, 'Programa dönülüyor');
  const pk = $('#pencereKapat', kok); if (pk) pk.onclick = () => gonder(st, 'pencere', {}, 'Isıtma yeniden açılıyor');
  const fa = $('#fkAc', kok); if (fa) fa.onclick = () => { faturaAcik = !faturaAcik; $('#fk', kok).classList.toggle('acik', faturaAcik); fa.setAttribute('aria-expanded', faturaAcik); };
  const pf = $('#paraFatura', kok); if (pf) pf.onclick = () => document.querySelector('nav [data-sekme="gaz"]')?.click();
  $('#hizli', kok).onclick = () => gonder(st, 'hizli', { dk: String(d.hizli ? 0 : a.hizli_dk || 30) }, d.hizli ? 'Hızlı ısıtma durduruluyor' : 'Hızlı ısıtma başlıyor');
  $$('#mod button', kok).forEach((b) => b.onclick = () => {
    const m = +b.dataset.m; if (m === secMod) return;
    $$('#mod button', kok).forEach((x) => x.classList.toggle('s', x === b));
    gonder(st, 'mod', { m: String(m) }, `${MOD[m]} moduna geçiliyor`);
  });
  $$('.oda', kok).forEach((e) => e.onclick = () => st.odaDuzenle(+e.dataset.i));
}

export const panoAyarda = () => !!ayar;

export async function gonder(st, t, veri, mesaj) {
  try {
    await kombiyeGonder(t, veri);
    st.bekleyenIstek = Date.now(); st.bekleyenMod = t === 'mod' ? +veri.m : null;
    toast(mesaj || 'Gönderildi');
    if (st.sekme === 'pano') st.ciz('istek');
    return true;
  } catch (e) { toast(e.message || 'Gönderilemedi', 3500); return false; }
}

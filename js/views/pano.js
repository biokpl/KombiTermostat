// Pano: oda sıcaklığı, hedef, kombinin durumu, hızlı ısıtma, mod, odalar, son 24 saat
import { $, $$, esc, derece, sure, dakika, toast, ikon, sayiTR } from '../ui.js';
import { kombiyeGonder } from '../db.js';

const MOD = ['Kapalı', 'Otomatik', 'Sabit', 'Tatil'];
const MOD_RENK = ['var(--mor)', 'var(--yes)', 'var(--tur)', 'var(--mav)'];
const MOD_NOT = (a) => [
  `Kombi kapalı; yalnız bir oda ${derece(a.donma)} °C altına inerse donma koruması çalışır.`,
  'Haftalık programa göre çalışır.',
  `Gün boyu ${derece(a.sabit)} °C tutar.`,
  `Evde yokken: en soğuk oda ${derece(a.tatil)} °C altına inmesin diye çalışır.`,
];
const SLOT = ['Eko', 'Konfor', 'Gece'];
const ROL_RENK = ['', 'var(--tur)', 'var(--mav)', 'var(--mor)', 'var(--s2)'];

export function yasHesap(d) {
  if (!d?.ts) return Infinity;
  return (Date.now() - d.ts) / 1000;
}

function gosterge(d) {
  const lo = 10, hi = 30, R = 100;   // 270° yay, 10–30 °C
  const oran = (v) => Math.max(0, Math.min(1, (v / 100 - lo) / (hi - lo)));
  const ref = d.ref, hedef = d.hedef;
  const renk = d.role ? '#ff8a3d' : d.mod === 0 ? '#b07cff' : '#3ecf8e';
  const nok = (aci, r = R) => { const x = aci * Math.PI / 180; return `${(120 + r * Math.cos(x)).toFixed(2)} ${(120 + r * Math.sin(x)).toFixed(2)}`; };
  const yay = (a0, a1) => `M${nok(a0)} A${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${nok(a1)}`;
  const dolu = ref == null ? 0 : oran(ref) * 270;
  const hA = hedef == null ? null : 135 + oran(hedef) * 270;
  const iz = hA == null ? '' : `<path d="M${nok(hA, 86)} L${nok(hA, 114)}" stroke="#e9eef4" stroke-width="3" stroke-linecap="round"/>`;
  return `<div class="gosterge"><svg viewBox="0 0 240 240">
    <defs><linearGradient id="gg" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="220" y2="0"><stop offset="0" stop-color="#4aa8ff"/><stop offset="1" stop-color="${renk}"/></linearGradient></defs>
    <path d="${yay(135, 405)}" fill="none" stroke="#1b222c" stroke-width="14" stroke-linecap="round"/>
    ${dolu > 0.5 ? `<path d="${yay(135, 135 + dolu)}" fill="none" stroke="url(#gg)" stroke-width="14" stroke-linecap="round" style="filter:drop-shadow(0 0 6px ${renk}66)"/>` : ''}
    ${iz}</svg>
    <div class="ic">
      <div class="t">${ref == null ? '–' : derece(ref)}<small> °C</small></div>
      <div class="oa">${esc(d.ref_ad || 'oda sensörü yok')}</div>
      <div class="hd">Hedef <b>${derece(hedef)} °C</b></div>
      <div class="oa">${d.mod === 1 ? (d.slot >= 0 ? `${SLOT[d.slot]} dilimi` : '') : MOD[d.mod] + ' modu'}</div>
    </div></div>`;
}

function grafik(gecmis) {
  // gecmis: [{t: ms, r, h, y}] son 24 saat
  const W = 480, H = 160, simdi = Date.now(), bas = simdi - 864e5;
  const x = (t) => (t - bas) / 864e5 * W;
  const v = gecmis.flatMap((g) => [g.r, g.h]).filter((a) => a != null);
  if (!v.length) return `<svg class="grafik" viewBox="0 0 ${W} 60"><text x="${W / 2}" y="34" fill="#8a97a8" text-anchor="middle" font-size="13">Veri birikince burada görünecek (10 dakikada bir).</text></svg>`;
  let lo = Math.min(...v) / 100 - 0.5, hi = Math.max(...v) / 100 + 0.5;
  if (hi - lo < 3) { const m = (hi + lo) / 2; lo = m - 1.5; hi = m + 1.5; }
  const y = (a) => 8 + (H - 34) * (1 - (a / 100 - lo) / (hi - lo));
  let s = '';
  for (let t = Math.ceil(lo); t <= hi; t++) s += `<line x1="0" x2="${W}" y1="${y(t * 100)}" y2="${y(t * 100)}" stroke="#1b222c"/><text x="2" y="${y(t * 100) - 3}" fill="#5f6b7b" font-size="10">${t}°</text>`;
  for (let i = 0; i <= 24; i += 6) {
    const t = bas + i * 36e5, d = new Date(t);
    s += `<text x="${Math.min(W - 14, Math.max(14, x(t)))}" y="${H - 2}" fill="#5f6b7b" font-size="10" text-anchor="middle">${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</text>`;
  }
  const bw = W / 144;
  gecmis.forEach((g) => { if (g.y) s += `<rect x="${x(g.t)}" y="${H - 18 - g.y * 1.6}" width="${bw}" height="${g.y * 1.6}" fill="#ff5d5d" opacity=".75"/>`; });
  const yol = (k) => { let p = '', m = 'M', son = null; gecmis.forEach((g) => { if (g[k] == null || (son && g.t - son > 25 * 6e4)) m = 'M'; if (g[k] == null) return; p += `${m}${x(g.t).toFixed(1)} ${y(g[k]).toFixed(1)} `; m = 'L'; son = g.t; }); return p; };
  s += `<path d="${yol('h')}" fill="none" stroke="#8a97a8" stroke-dasharray="4 3"/><path d="${yol('r')}" fill="none" stroke="#ff8a3d" stroke-width="2.2" stroke-linejoin="round"/>`;
  return `<svg class="grafik" viewBox="0 0 ${W} ${H}">${s}</svg>`;
}

export function pano(st, kok) {
  const d = st.durum;
  if (!d) { kok.innerHTML = '<div class="yukleniyor">Kombi ünitesinden veri bekleniyor…</div>'; return; }
  const yas = yasHesap(d), cevrimdisi = yas > 180;
  const cip = d.role ? ['on', `${ikon('alev', 16)} Kombi yanıyor`] : d.mod === 0 ? ['ka', 'Kapalı'] : d.ref == null ? ['uy', 'Sensör verisi yok'] : ['off', 'Bekliyor'];
  const a = d.a || {};
  const odalar = (d.s || []).map((s) => `
    <div class="oda ${s.taze ? '' : 'bayat'}" data-i="${s.i}">
      <span class="rol" style="background:${ROL_RENK[s.rol] || 'var(--s2)'}"></span>
      <div class="ad"><span>${esc(s.ad)}${s.deneme ? ' (deneme)' : ''}</span></div>
      <div class="d">${derece(s.t)}<small> °C</small></div>
      <div class="alt">${s.nem != null ? `%${Math.round(s.nem / 100)} nem · ` : ''}${s.pil ? `<span${s.pily != null && s.pily <= 20 ? ' style="color:#ff5d5d;font-weight:600"' : ''}>pil ${s.pily != null ? `%${s.pily} (${sayiTR(s.pil / 1000, 2)} V)` : `${sayiTR(s.pil / 1000, 2)} V`}</span> · ` : ''}${sure(s.yas)} önce</div>
    </div>`).join('');
  kok.innerHTML = `
    ${cevrimdisi ? `<div class="uyari kir">Kombi ünitesi ${sure(yas)} önce görüldü. Gösterilenler o anki durum; ünitenin elektriğini ve WiFi bağlantısını kontrol et.</div>` : ''}
    ${st.bekleyenIstek ? '<div class="uyari mav">İstek gönderildi, kombi ünitesi birkaç saniye içinde uygulayacak…</div>' : ''}
    <div class="k">
      ${gosterge(d)}
      <div class="durum"><span class="cip ${cip[0]}">${cip[1]}</span></div>
      <div class="neden">${esc(d.neden || '')}</div>
      <div class="satir"><button class="btn ${d.hizli ? 'kir' : 'ana'} tam" id="hizli">${d.hizli ? `Hızlı ısıtmayı durdur (${d.hizli} dk kaldı)` : `${ikon('alev', 18)} Hızlı ısıt · ${a.hizli_dk || 30} dk`}</button></div>
    </div>
    <div class="k"><h2>Mod</h2>
      <div class="sec" id="mod">${[1, 2, 3, 0].map((m) => `<button data-m="${m}" class="${d.mod === m ? 's' : ''}" style="--r:${MOD_RENK[m]}">${MOD[m]}</button>`).join('')}</div>
      <div class="not">${MOD_NOT(a)[d.mod] || ''}</div>
    </div>
    <div class="k"><h2>Odalar <small>dokun: ad ve görev</small></h2>
      ${odalar ? `<div class="odalar">${odalar}</div>` : '<div class="not">Henüz oda sensörü yok. Salon, çocuk odası ve yatak odası sensörleri açılınca burada kendiliğinden görünür.</div>'}
    </div>
    <div class="k"><h2>Son 24 saat</h2>
      ${grafik(st.gecmis24 || [])}
      <div class="lejant"><span><i style="background:#ff8a3d"></i>oda</span><span><i style="background:#8a97a8"></i>hedef</span><span><i style="background:#ff5d5d;height:8px;width:6px"></i>kombi yandı</span></div>
      <div class="ist" style="margin-top:12px">
        <div><span>Bugün yandı</span><b>${dakika(d.bugun_dk)}</b><em> · ${d.bugun_cevrim} kez</em></div>
        <div><span>Dün yandı</span><b>${dakika(d.dun_dk)}</b><em> · ${d.dun_cevrim} kez</em></div>
      </div>
    </div>`;

  $('#hizli', kok).onclick = () => gonder(st, 'hizli', { dk: String(d.hizli ? 0 : a.hizli_dk || 30) }, d.hizli ? 'Hızlı ısıtma durduruluyor' : 'Hızlı ısıtma başlıyor');
  $$('#mod button', kok).forEach((b) => b.onclick = () => {
    const m = +b.dataset.m; if (m === d.mod) return;
    $$('#mod button', kok).forEach((x) => x.classList.toggle('s', x === b));
    gonder(st, 'mod', { m: String(m) }, `${MOD[m]} moduna geçiliyor`);
  });
  $$('.oda', kok).forEach((e) => e.onclick = () => st.odaDuzenle(+e.dataset.i));
}

export async function gonder(st, t, veri, mesaj) {
  try {
    await kombiyeGonder(t, veri);
    st.bekleyenIstek = Date.now();
    toast(mesaj || 'Gönderildi');
    st.ciz();
  } catch (e) { toast(e.message || 'Gönderilemedi', 3500); }
}

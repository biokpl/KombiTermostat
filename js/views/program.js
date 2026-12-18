// Haftalık program: yarım saatlik dilimler (Konfor / Eko / Gece), parmakla boyanır
import { $, $$, toast, derece } from '../ui.js';
import { gonder } from './pano.js';

const GUN = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
let P = null, kirli = false, F = 1, boya = false;

export function program(st, kok) {
  if (!st.program?.p) { kok.innerHTML = '<div class="yukleniyor">Program bekleniyor…</div>'; return; }
  if (!kirli) P = st.program.p.map((x) => [...x].map(Number));
  const a = st.durum?.a || {};
  kok.innerHTML = `
    <div class="k"><h2>Haftalık program</h2>
      <div class="sec" id="fir" style="margin-bottom:12px">
        <button data-f="1" style="--r:var(--tur)">Konfor ${derece(a.konfor)}°</button>
        <button data-f="0" style="--r:var(--mav)">Eko ${derece(a.eko)}°</button>
        <button data-f="2" style="--r:var(--mor)">Gece ${derece(a.gece)}°</button>
      </div>
      <div id="izgara"></div>
      <div class="saat"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      <div class="satir"><button class="btn yes" id="kaydet" ${kirli ? '' : 'disabled'}>Programı kaydet</button><button class="btn" id="geri" ${kirli ? '' : 'disabled'}>Vazgeç</button></div>
      <div class="satir"><button class="btn" id="k0">Pazartesi'yi hafta içine</button><button class="btn" id="k5">Cumartesi'yi Pazar'a</button></div>
      <div class="not">Renk seç, kutulara dokunup sürükle. <b>Konfor</b> ve <b>Eko</b> dilimlerinde karar salona, <b>Gece</b> diliminde çocuk odasına göre verilir. Program yalnız <b>Otomatik</b> modda çalışır.</div>
    </div>`;
  $$('#fir button', kok).forEach((b) => { b.classList.toggle('s', +b.dataset.f === F); b.onclick = () => { F = +b.dataset.f; $$('#fir button', kok).forEach((x) => x.classList.toggle('s', x === b)); }; });
  ciz(kok);
  const iz = $('#izgara', kok);
  const hucre = (e) => {
    if (!e || e.tagName !== 'I' || e.dataset.s == null) return;
    const g = +e.dataset.g, s = +e.dataset.s;
    if (P[g][s] === F) return;
    P[g][s] = F; e.className = `c${F}`; isaret(kok);
    if (!kirli) { kirli = true; $('#kaydet', kok).disabled = false; $('#geri', kok).disabled = false; }
  };
  iz.onpointerdown = (e) => { boya = true; hucre(e.target); e.preventDefault(); };
  iz.onpointermove = (e) => { if (boya) hucre(document.elementFromPoint(e.clientX, e.clientY)); };
  window.onpointerup = () => { boya = false; };
  $('#kaydet', kok).onclick = async () => {
    const v = {}; P.forEach((d, g) => { v[`g${g}`] = d.join(''); });
    await gonder(st, 'program', v, 'Program gönderildi');
    kirli = false;
  };
  $('#geri', kok).onclick = () => { kirli = false; program(st, kok); };
  const kopya = (k) => { const son = k === 0 ? 4 : 6; for (let g = k + 1; g <= son; g++) P[g] = P[k].slice(); kirli = true; program(st, kok); toast('Kopyalandı — kaydetmeyi unutma'); };
  $('#k0', kok).onclick = () => kopya(0);
  $('#k5', kok).onclick = () => kopya(5);
}

function ciz(kok) {
  let h = '';
  for (let g = 0; g < 7; g++) {
    h += `<div class="pg"><b>${GUN[g]}</b><div class="hc">`;
    for (let s = 0; s < 48; s++) h += `<i data-g="${g}" data-s="${s}" class="c${P[g][s]}"></i>`;
    h += '</div></div>';
  }
  $('#izgara', kok).innerHTML = h;
  isaret(kok);
}
function isaret(kok) {
  const n = new Date(), g = (n.getDay() + 6) % 7, s = n.getHours() * 2 + (n.getMinutes() >= 30 ? 1 : 0);
  $$('.hc i.su', kok).forEach((e) => e.classList.remove('su'));
  $(`.hc i[data-g="${g}"][data-s="${s}"]`, kok)?.classList.add('su');
}
export const programKirli = () => kirli;

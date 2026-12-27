// "Evden çıkıyoruz": ev Eko sıcaklığında bekler; dönüş saati seçilirse kombi ünitesi evi o saate ısıtır, sonra program sürer.
import { $, $$, derece, ikon, saatDk } from '../ui.js';
import { gonder } from './pano.js';

let acik = false;
const GUN_K = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
export const donusYaz = (ms) => { const d = new Date(ms); return `${d.toDateString() === new Date().toDateString() ? '' : `${GUN_K[d.getDay()]} `}${saatDk(ms)}`; };
export const disaridaMi = (d) => !!d?.disari;

const saatte = (s, dk = 0) => { const d = new Date(); d.setHours(s, dk, 0, 0); if (d <= Date.now() + 5 * 6e4) d.setDate(d.getDate() + 1); return d.getTime(); };
const adi = (ms, ad) => new Date(ms).toDateString() === new Date().toDateString() ? ad : `Yarın ${ad.toLocaleLowerCase('tr')}`;

export function disariHtml(d, kisa) {
  if (disaridaMi(d)) {
    const ms = d.donus * 1000;
    return `<section class="k disari var"><span class="ds-ik">${ikon('kapi', 24)}</span><div><b>Dışarıdasınız</b><small>${d.donus_isin ? `Ev ${donusYaz(ms)} dönüşü için ısıtılıyor` : d.donus ? `Dönüş ${donusYaz(ms)} · ev ısınmış olur` : `Ev ${derece(d.a?.eko)}°'de bekliyor`}</small></div><button class="geldik" id="dsGeldik">Geldik</button></section>`;
  }
  if (kisa || d?.disari == null || (d.mod !== 1 && d.mod !== 2)) return '';       // eski ünite yazılımı ya da Tatil/Kapalı modu
  const sec = [2, 4, 6].map((s) => [Date.now() + s * 36e5, `${s} saat`]);
  const ak = saatte(18), ge = saatte(21); sec.push([ak, adi(ak, 'Akşam')], [ge, adi(ge, 'Gece')]);
  return `<section class="k disari ${acik ? 'acik' : ''}"><button class="ds-bas" id="dsAc" aria-expanded="${acik}"><span class="ds-ik">${ikon('kapi', 24)}</span><div><b>Evden çıkıyoruz</b><small>Siz yokken kombi boşuna yanmasın</small></div>${ikon('sag', 20)}</button>
    <div class="ds-sec"><p>Ne zaman dönersiniz?</p><div>${sec.map(([ms, ad]) => `<button data-d="${Math.round(ms / 1000)}">${ad}<small>${saatDk(ms)}</small></button>`).join('')}<button data-d="0">Belli değil<small>${derece(d.a?.eko)}°'de bekler</small></button></div>
    <label>Başka saat<input type="time" id="dsSaat"><button class="btn" id="dsTamam" disabled>Seç</button></label></div></section>`;
}

export function disariBagla(st, kok, yenile) {
  const yolla = async (v, mesaj) => {
    $$('.disari button', kok).forEach((b) => { b.disabled = true; });
    if (await gonder(st, 'gecici', v, mesaj)) acik = false;
    yenile();
  };
  const ac = $('#dsAc', kok); if (ac) ac.onclick = () => { acik = !acik; yenile(); };
  const cik = (sn) => yolla({ disari: '1', d: String(sn) }, sn ? `Dönüş ${donusYaz(sn * 1000)} olarak ayarlanıyor` : `Ev ${derece(st.durum?.a?.eko)}°'de bekleyecek`);
  $$('[data-d]', kok).forEach((b) => b.onclick = () => cik(+b.dataset.d));
  const s = $('#dsSaat', kok);
  if (s) { s.oninput = () => { $('#dsTamam', kok).disabled = !s.value; }; $('#dsTamam', kok).onclick = () => { const [a, b] = s.value.split(':').map(Number); cik(Math.round(saatte(a, b) / 1000)); }; }
  const g = $('#dsGeldik', kok); if (g) g.onclick = () => yolla({ disari: '0' }, 'Hoş geldiniz, programa dönülüyor');
}

// Yanma saatleri kartı: bugünkü her yanmanın başlangıcı ve süresi, altında dünün özeti
import { dakika, sayiTR } from './ui.js';

const saatYaz = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// Günün yanmaları: [{ b: başlangıç (gün içi dk), dk, kesin }].
// Ünite kesin listeyi gönderirse (durum.yan ve gunluk.l = [[başlangıç, süre], …]) o kullanılır. Yoksa 10 dakikalık kayıtlardan çıkarılır:
// kayıt, damgasından önceki ve sonraki dakikaları birlikte kapsayabildiği için başlangıç 10 dakikaya yuvarlanır.
export function yanmalar(kayit, liste) {
  if (Array.isArray(liste)) return liste.map(([b, dk]) => ({ b, dk, kesin: true }));
  const o = [];
  for (const [k, v] of Object.entries(kayit || {}).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const y = v?.y || 0, t = +k.slice(0, 2) * 60 + +k.slice(2);
    if (!y) continue;
    const s = o.at(-1);
    if (s && t - s.son <= 11 && !s.bitti) { s.dk += y; s.son = t; s.bitti = y < 10; }
    else o.push({ b: Math.max(0, Math.round((t + 5 - y) / 10) * 10), dk: y, son: t, bitti: false });
  }
  return o;
}

// d: ünitenin anlık durumu, k: { bugun, dun } kayıtları, l: { bugun, dun } kesin listeler, tutar(dk) → ₺
export function yanmaKarti(d, k, l, tutar) {
  const simdi = new Date(), dkSimdi = simdi.getHours() * 60 + simdi.getMinutes();
  const kesin = Array.isArray(l.bugun);                   // ünitenin anlık listesi: süren yanma da içinde
  const p = yanmalar(k.bugun, l.bugun), eksik = kesin ? 0 : (d.bugun_dk || 0) - p.reduce((t, x) => t + x.dk, 0);
  // son 10 dakikanın kaydı daha gelmedi: ünitenin toplamından tamamla
  if (!kesin && (eksik > 0 || d.role)) {
    const s = p.at(-1);
    if (s && s.son != null && !s.bitti && dkSimdi - s.son <= 21) s.dk += Math.max(0, eksik);
    else if (d.role || eksik > 1) p.push({ b: Math.max(0, Math.round((dkSimdi - Math.max(0, eksik)) / 10) * 10), dk: Math.max(0, eksik) });
  }
  if (d.role && p.length) p.at(-1).canli = true;
  const yaz = (x) => (x.kesin ? '' : '~') + saatYaz(x.b);
  const dun = yanmalar(k.dun, l.dun);
  const kutu = (x) => `<div class="ys-k${x.canli ? ' canli' : ''}"><i style="height:${Math.max(4, Math.min(24, x.dk * .4))}px"></i><div><b>${yaz(x)}</b><span>${x.canli ? 'yanıyor' : `${x.dk} dk`}</span></div></div>`;
  return `<section class="k ys">
    <div class="ys-u"><span>Bugün</span><b>${dakika(d.bugun_dk)}</b><em>~${sayiTR(tutar(d.bugun_dk), 0)} ₺</em></div>
    ${p.length ? `<div class="ys-l${p.length > 4 ? ' cok' : ''}">${p.map(kutu).join('')}</div>` : '<div class="ys-b">Kombi bugün henüz yanmadı</div>'}
    <div class="ys-d"><span>Dün</span><b>${dakika(d.dun_dk)}</b><small>${dun.slice(0, 4).map(yaz).join('&ensp;')}${dun.length > 4 ? ` +${dun.length - 4}` : ''}</small><em>~${sayiTR(tutar(d.dun_dk), 0)} ₺</em></div>
  </section>`;
}

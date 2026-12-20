// Dış hava (İstanbul): Open-Meteo, anahtar gerektirmez. Kişisel veri gitmez: yalnız şehir merkezinin koordinatı.
// Son 35 günün saatlik dış sıcaklığı raporlar için; 30 dakika telefonda saklanır.
const URL_ = 'https://api.open-meteo.com/v1/forecast?latitude=41.01&longitude=28.98&timezone=Europe%2FIstanbul'
  + '&current=temperature_2m,weather_code,is_day&hourly=temperature_2m&daily=temperature_2m_mean,temperature_2m_min,temperature_2m_max'
  + '&past_days=35&forecast_days=2';
const ANAHTAR = 'kombiHava';

export const hava = { simdi: null, kod: null, gunduz: 1, saatlik: [], gunluk: {}, zaman: 0 };

try { const o = JSON.parse(localStorage.getItem(ANAHTAR) || 'null'); if (o) Object.assign(hava, o); } catch { /* yok say */ }

export async function havaYukle(zorla = false) {
  if (!zorla && Date.now() - hava.zaman < 30 * 6e4 && hava.saatlik.length) return hava;
  const r = await fetch(URL_);
  if (!r.ok) throw new Error('Hava durumu alınamadı');
  const j = await r.json();
  const saatlik = j.hourly.time.map((t, i) => [new Date(t).getTime(), j.hourly.temperature_2m[i]]);
  const gunluk = {};
  j.daily.time.forEach((g, i) => { gunluk[g] = { ort: j.daily.temperature_2m_mean[i], min: j.daily.temperature_2m_min[i], max: j.daily.temperature_2m_max[i] }; });
  Object.assign(hava, { simdi: j.current.temperature_2m, kod: j.current.weather_code, gunduz: j.current.is_day, saatlik, gunluk, zaman: Date.now() });
  try { localStorage.setItem(ANAHTAR, JSON.stringify(hava)); } catch { /* yer yok */ }
  return hava;
}

// [başlangıç, bitiş] ms aralığındaki saatlik değerler
export const havaAralik = (bas, bit) => hava.saatlik.filter(([t]) => t >= bas - 36e5 && t <= bit + 36e5);

// WMO hava kodu → simge ve Türkçe ad
export function havaAd(kod, gunduz = 1) {
  if (kod == null) return ['bulut', '–'];
  if (kod === 0) return [gunduz ? 'gunes' : 'ay', gunduz ? 'Açık' : 'Açık gece'];
  if (kod <= 2) return ['parcali', 'Parçalı bulutlu'];
  if (kod === 3) return ['bulut', 'Bulutlu'];
  if (kod <= 48) return ['sis', 'Sisli'];
  if (kod <= 67 || (kod >= 80 && kod <= 82)) return ['yagmur', kod >= 80 ? 'Sağanak' : 'Yağmurlu'];
  if (kod <= 77 || kod === 85 || kod === 86) return ['kar', 'Karlı'];
  return ['simsek', 'Fırtına'];
}

// Waktu salat (opsional). Dihitung di perangkat dengan library adhan,
// sudut Subuh 20° dan Isya 18° (standar Kemenag RI) plus ihtiyat 2 menit.
import { Coordinates, CalculationMethod, PrayerTimes } from 'adhan';

export const CITIES = [
  ['Jakarta', -6.2088, 106.8456], ['Bogor', -6.5971, 106.806], ['Depok', -6.4025, 106.7942], ['Tangerang', -6.1783, 106.6319],
  ['Bekasi', -6.2383, 106.9756], ['Bandung', -6.9175, 107.6191], ['Semarang', -6.9667, 110.4167], ['Yogyakarta', -7.7956, 110.3695],
  ['Surabaya', -7.2575, 112.7521], ['Malang', -7.9666, 112.6326], ['Denpasar', -8.6705, 115.2126], ['Makassar', -5.1477, 119.4327],
  ['Balikpapan', -1.2379, 116.8529], ['Medan', 3.5952, 98.6722], ['Palembang', -2.9761, 104.7754], ['Pekanbaru', 0.5071, 101.4478],
];

const LABELS = [['fajr', 'Subuh'], ['dhuhr', 'Zuhur'], ['asr', 'Asar'], ['maghrib', 'Magrib'], ['isha', 'Isya']];
const hm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

// Waktu salat untuk tanggal (YYYY-MM-DD) di kota tertentu, dalam jam perangkat.
export function prayerTimes(dateISO, cityName = 'Jakarta') {
  const c = CITIES.find(([n]) => n === cityName) || CITIES[0];
  const [y, m, d] = dateISO.split('-').map(Number);
  const params = CalculationMethod.Singapore();
  params.adjustments = { fajr: 2, sunrise: 0, dhuhr: 2, asr: 2, maghrib: 2, isha: 2 };
  const t = new PrayerTimes(new Coordinates(c[1], c[2]), new Date(y, m - 1, d, 12), params);
  return LABELS.map(([k, label]) => ({ key: k, label, time: hm(t[k]) }));
}

// Blok waktu sekitar salat (default 15 menit) untuk dihindari saat menjadwalkan.
export function prayerBlocks(dateISO, city, minutes = 15) {
  return prayerTimes(dateISO, city).map((p) => {
    const [h, m] = p.time.split(':').map(Number);
    const e = h * 60 + m + minutes;
    return { ...p, start: p.time, end: `${String(Math.floor(e / 60)).padStart(2, '0')}:${String(e % 60).padStart(2, '0')}` };
  });
}

// Salat yang bertabrakan dengan rentang jam.
export function prayerClash(dateISO, city, start, end) {
  return prayerTimes(dateISO, city).filter((p) => p.time >= start && p.time < end);
}

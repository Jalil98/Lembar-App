// Agenda berulang. Satu event simpan aturan ulangnya, kejadian per tanggal dihitung saat dirender.
// repeat: { freq: 'daily' | 'weekdays' | 'weekly' | 'monthly', until?: 'YYYY-MM-DD' }
// doneDates: tanggal-tanggal yang sudah ditandai selesai, exDates: tanggal yang dilewati/dihapus.

export const REPEAT_OPTIONS = [
  ['', 'Tidak berulang'],
  ['daily', 'Setiap hari'],
  ['weekdays', 'Setiap hari kerja (Senin sampai Jumat)'],
  ['weekly', 'Setiap minggu'],
  ['monthly', 'Setiap bulan'],
];
const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const dow = (iso) => new Date(`${iso}T12:00:00`).getDay();
const dom = (iso) => Number(iso.slice(8, 10));

export function occursOn(e, date) {
  if (!e.repeat || !e.repeat.freq) return e.date === date;
  if (date < e.date) return false;
  if (e.repeat.until && date > e.repeat.until) return false;
  if ((e.exDates || []).includes(date)) return false;
  switch (e.repeat.freq) {
    case 'daily': return true;
    case 'weekdays': { const d = dow(date); return d >= 1 && d <= 5; }
    case 'weekly': return dow(date) === dow(e.date);
    case 'monthly': return dom(date) === dom(e.date);
    default: return e.date === date;
  }
}

// salinan event untuk satu tanggal
export function instance(e, date) {
  if (!e.repeat || !e.repeat.freq) return e;
  return { ...e, date, baseDate: e.date, done: (e.doneDates || []).includes(date), occ: true };
}

export function eventsOn(events, date) {
  return events.filter((e) => occursOn(e, date)).map((e) => instance(e, date)).sort((a, b) => a.start.localeCompare(b.start));
}

export function eventsBetween(events, from, to) {
  const out = [];
  for (let d = from; d <= to; d = shift(d, 1)) out.push(...eventsOn(events, d));
  return out;
}

export function hasOn(events, date) { return events.some((e) => occursOn(e, date)); }

export function shift(iso, n) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function repeatLabel(e) {
  const r = e.repeat;
  if (!r || !r.freq) return '';
  const base = { daily: 'Setiap hari', weekdays: 'Hari kerja', weekly: `Setiap ${DAY_NAMES[dow(e.date)]}`, monthly: `Setiap tanggal ${dom(e.date)}` }[r.freq] || '';
  return r.until ? `${base} sampai ${new Date(`${r.until}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}` : base;
}

// Aturan RRULE untuk Google Calendar
export function toRRule(e) {
  const r = e.repeat;
  if (!r || !r.freq) return null;
  const until = r.until ? `;UNTIL=${r.until.replace(/-/g, '')}T235959Z` : '';
  const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  return {
    daily: `RRULE:FREQ=DAILY${until}`,
    weekdays: `RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR${until}`,
    weekly: `RRULE:FREQ=WEEKLY;BYDAY=${BY[dow(e.date)]}${until}`,
    monthly: `RRULE:FREQ=MONTHLY;BYMONTHDAY=${dom(e.date)}${until}`,
  }[r.freq] || null;
}

// Tandai selesai / belum untuk satu kejadian
export function toggleDone(e, date) {
  if (!e.repeat || !e.repeat.freq) { e.done = !e.done; return e.done; }
  const set = new Set(e.doneDates || []);
  const on = !set.has(date);
  if (on) set.add(date); else set.delete(date);
  e.doneDates = [...set].sort().slice(-400);
  return on;
}

export function setDone(e, date, on) {
  if (!e.repeat || !e.repeat.freq) { e.done = on; return; }
  const set = new Set(e.doneDates || []);
  if (on) set.add(date); else set.delete(date);
  e.doneDates = [...set].sort().slice(-400);
}

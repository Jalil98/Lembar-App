// Tinjauan mingguan (Senin sampai Minggu lalu).
import { todayISO, wordCount } from './store.js';
import { eventsBetween, shift } from './recur.js';
import { isOverdue } from './tasks.js';

const DAY = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmt = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

// tanggal Senin di minggu yang sama
export function mondayOf(iso) {
  const d = new Date(`${iso}T12:00:00`).getDay();
  return shift(iso, -((d + 6) % 7));
}

export function buildWeekReview(state, today = todayISO()) {
  const to = shift(mondayOf(today), -1);
  const from = shift(to, -6);
  const fromMs = new Date(`${from}T00:00:00`).getTime();
  const toMs = new Date(`${to}T23:59:59`).getTime();

  const ev = eventsBetween(state.events, from, to).filter((e) => !e.allDay);
  const evDone = ev.filter((e) => e.done);
  const perDay = {};
  ev.forEach((e) => { perDay[e.date] = (perDay[e.date] || 0) + Math.max(0, toMin(e.end) - toMin(e.start)); });
  const busiest = Object.entries(perDay).sort((a, b) => b[1] - a[1])[0];
  const meetingMin = Object.values(perDay).reduce((a, b) => a + b, 0);

  const tDone = state.tasks.filter((t) => t.done && t.doneAt >= fromMs && t.doneAt <= toMs);
  const stale = state.tasks.filter((t) => !t.done && t.created && t.created < fromMs);
  const overdue = state.tasks.filter((t) => isOverdue(t, today));
  const focus = ev.filter((e) => e.taskId || /^Fokus:/.test(e.title));
  const writings = [...state.notes, ...state.stories].filter((x) => x.updated >= fromMs && x.updated <= toMs);
  const words = writings.reduce((a, x) => a + wordCount(x.body), 0);
  const log = new Set((state.settings && state.settings.writeLog) || []);
  let writeDays = 0;
  for (let d = from; d <= to; d = shift(d, 1)) if (log.has(d)) writeDays++;
  const rate = ev.length ? Math.round((evDone.length / ev.length) * 100) : null;

  const tips = [];
  if (overdue.length) tips.push(`Ada ${overdue.length} tugas yang sudah lewat tenggat. Tentukan tanggal baru atau hapus yang sudah tidak relevan, lalu pakai "Isi dengan tugas" di halaman Jadwal.`);
  if (stale.length) tips.push(`${stale.length} tugas sudah menunggu lebih dari seminggu (misalnya "${stale[0].text}"). Pecah menjadi sub-tugas kecil agar lebih mudah dimulai.`);
  if (meetingMin > 25 * 60) tips.push(`Waktu rapat dan agenda minggu lalu sekitar ${Math.round(meetingMin / 60)} jam. Sisihkan blok fokus di pagi hari sebelum agenda dimulai.`);
  if (rate !== null && rate < 60) tips.push(`Baru ${rate}% agenda yang ditandai selesai. Tandai agenda setelah selesai supaya rangkuman lebih akurat.`);
  if (!focus.length && state.tasks.some((t) => !t.done)) tips.push('Minggu lalu belum ada blok fokus. Coba "Isi dengan tugas" di halaman Jadwal untuk menaruh tugas di waktu kosong.');
  if (writeDays < 3) tips.push('Menulis kurang dari 3 hari minggu lalu. Pakai "Rangkum hariku" di sore hari, cukup 5 menit.');
  if (!tips.length) tips.push('Ritme minggu lalu sudah baik. Pertahankan blok fokus dan tutup hari dengan cerita singkat.');

  const stats = [
    ['Agenda', `${evDone.length}/${ev.length}`, 'selesai'],
    ['Tugas beres', String(tDone.length), 'tugas'],
    ['Hari menulis', `${writeDays}/7`, 'hari'],
    ['Kata ditulis', words.toLocaleString('id-ID'), 'kata'],
  ];

  const L = (xs) => xs.map((x) => `- ${x}`).join('\n');
  const body = [
    `Periode ${fmt(from)} sampai ${fmt(to)}.`,
    `Agenda: ${evDone.length} dari ${ev.length} selesai${busiest ? `. Hari tersibuk: ${DAY[new Date(`${busiest[0]}T12:00:00`).getDay()]} (${Math.round(busiest[1] / 60)} jam agenda)` : ''}.`,
    `Tugas selesai (${tDone.length}):\n${tDone.length ? L(tDone.slice(0, 10).map((t) => t.text)) : '- Belum ada'}`,
    stale.length ? `Tugas yang tertunda lebih dari seminggu:\n${L(stale.slice(0, 8).map((t) => t.text))}` : '',
    `Menulis: ${writeDays} dari 7 hari, ${words.toLocaleString('id-ID')} kata.`,
    `Saran untuk minggu ini:\n${L(tips)}`,
    'Tiga hal utama yang ingin saya selesaikan minggu ini:\n1. \n2. \n3. ',
  ].filter(Boolean).join('\n\n');

  const active = ev.length > 0 || tDone.length > 0 || writeDays > 0;
  return { active, from, to, title: `Tinjauan minggu ${fmt(from)} - ${fmt(to)}`, stats, tips, body };
}

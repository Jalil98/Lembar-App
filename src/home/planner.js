// Isi Waktu Kosong: cari celah di jadwal lalu taruh tugas di situ.
import { eventsOn } from './recur.js';
import { sortTasks } from './tasks.js';

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const toHM = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

// durasi dari teks, misal "(30m)", "(1j)", "(2 jam)"
export function taskMinutes(text, fallback = 45) {
  const m = String(text).match(/\((\d+(?:[.,]5)?)\s*(m|mnt|menit|j|jam|h)\)/i);
  if (!m) return fallback;
  const n = Number(m[1].replace(',', '.'));
  return /^(j|jam|h)$/i.test(m[2]) ? Math.round(n * 60) : n;
}
export const cleanTaskTitle = (text) => String(text).replace(/\s*\((\d+(?:[.,]5)?)\s*(m|mnt|menit|j|jam|h)\)\s*/i, ' ').trim();

// celah kosong di satu tanggal. blocks = waktu sibuk tambahan (misal waktu salat)
export function freeSlots(events, date, { workStart = '08:00', workEnd = '17:00', minGap = 30, blocks = [], now = new Date() } = {}) {
  let from = toMin(workStart);
  const to = toMin(workEnd);
  const todayISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (date === todayISO) from = Math.max(from, Math.ceil((now.getHours() * 60 + now.getMinutes()) / 5) * 5);
  if (date < todayISO) return [];
  const busy = [
    ...eventsOn(events, date).filter((e) => !e.allDay).map((e) => [toMin(e.start), toMin(e.end)]),
    ...blocks.map((b) => [toMin(b.start), toMin(b.end)]),
  ].sort((a, b) => a[0] - b[0]);
  const slots = [];
  let cur = from;
  for (const [s, e] of busy) {
    if (e <= cur) continue;
    if (s > cur && s - cur >= minGap) slots.push({ start: toHM(cur), end: toHM(Math.min(s, to)), minutes: Math.min(s, to) - cur });
    cur = Math.max(cur, e);
    if (cur >= to) break;
  }
  if (to - cur >= minGap) slots.push({ start: toHM(cur), end: toHM(to), minutes: to - cur });
  return slots.filter((s) => s.minutes >= minGap);
}

// taruh tugas yang belum selesai ke celah, urut dari yang paling mendesak
export function autoPlan(tasks, slots, { buffer = 10 } = {}) {
  const free = slots.map((s) => ({ cur: toMin(s.start), end: toMin(s.end) }));
  const plan = [];
  sortTasks(tasks.filter((t) => !t.done)).forEach((t) => {
    const need = taskMinutes(t.text);
    const slot = free.find((f) => f.end - f.cur >= need);
    if (!slot) return;
    plan.push({ taskId: t.id, title: cleanTaskTitle(t.text), start: toHM(slot.cur), end: toHM(slot.cur + need), minutes: need });
    slot.cur += need + buffer;
  });
  return plan;
}

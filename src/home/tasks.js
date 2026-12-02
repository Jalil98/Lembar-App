// Helper tugas.
// task: { id, text, done, due?: 'YYYY-MM-DD', prio?: 'tinggi'|'sedang'|'rendah', subs?: [{id,text,done}], created?: ms, doneAt?: ms }
import { todayISO } from './store.js';

export const PRIOS = [['tinggi', 'Tinggi'], ['sedang', 'Sedang'], ['rendah', 'Rendah']];
const PRIO_RANK = { tinggi: 0, sedang: 1, rendah: 2 };

export const isOverdue = (t, today = todayISO()) => !t.done && t.due && t.due < today;
export const isDueToday = (t, today = todayISO()) => !t.done && t.due === today;

// Urutan: belum selesai dulu, lalu lewat tenggat, tenggat terdekat, prioritas, terbaru
export function sortTasks(list, today = todayISO()) {
  const key = (t) => [
    t.done ? 1 : 0,
    isOverdue(t, today) ? 0 : 1,
    t.due || '9999-12-31',
    PRIO_RANK[t.prio] ?? 3,
    -(t.created || 0),
  ];
  return [...list].sort((a, b) => {
    const ka = key(a); const kb = key(b);
    for (let i = 0; i < ka.length; i++) {
      if (ka[i] < kb[i]) return -1;
      if (ka[i] > kb[i]) return 1;
    }
    return 0;
  });
}

export function dueLabel(t, today = todayISO()) {
  if (!t.due) return '';
  const d = new Date(`${t.due}T12:00:00`);
  const n = Math.round((d - new Date(`${today}T12:00:00`)) / 86400000);
  if (n === 0) return 'Hari ini';
  if (n === 1) return 'Besok';
  if (n === -1) return 'Kemarin';
  if (n < 0) return `Lewat ${-n} hari`;
  if (n < 7) return d.toLocaleDateString('id-ID', { weekday: 'long' });
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function setTaskDone(t, on) {
  t.done = on;
  t.doneAt = on ? Date.now() : null;
  if (on) (t.subs || []).forEach((s) => { s.done = true; });
}

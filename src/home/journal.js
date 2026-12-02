// Rangkum hari jadi draf jurnal, plus hitung hari menulis berturut-turut.
import { addDays, todayISO, wordCount } from './store.js';
import { eventsOn } from './recur.js';

export function markWritten(state, date = todayISO()) {
  // ditaruh di settings supaya ikut sinkron
  const st = state.settings;
  st.writeLog = Array.isArray(st.writeLog) ? st.writeLog : [];
  if (!st.writeLog.includes(date)) {
    st.writeLog = [...st.writeLog, date].sort().slice(-400);
    return true;
  }
  return false;
}

export function streak(state) {
  const log = new Set((state.settings && state.settings.writeLog) || []);
  let d = todayISO();
  if (!log.has(d)) d = addDays(d, -1); // hari ini belum menulis: hitung sampai kemarin
  let n = 0;
  while (log.has(d)) { n++; d = addDays(d, -1); }
  return { days: n, today: log.has(todayISO()) };
}

const list = (items) => items.map((x) => `- ${x}`).join('\n');

export function buildDayStory(state, date = todayISO()) {
  const dt = new Date(`${date}T12:00:00`);
  const nice = dt.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const ev = eventsOn(state.events, date);
  const done = ev.filter((e) => e.done);
  const left = ev.filter((e) => !e.done);
  const startMs = new Date(`${date}T00:00:00`).getTime();
  const tasksDone = state.tasks.filter((t) => t.done && t.doneAt >= startMs && t.doneAt < startMs + 86400000);
  const tasksOpen = state.tasks.filter((t) => !t.done);
  const start = new Date(`${date}T00:00:00`).getTime();
  const end = start + 86400000;
  const touched = [...state.notes, ...state.stories].filter((x) => x.updated >= start && x.updated < end && !String(x.title).startsWith('Cerita hari'));
  const words = touched.reduce((a, x) => a + wordCount(x.body), 0);

  const parts = [];
  parts.push(ev.length
    ? `Hari ini ada ${ev.length} agenda. ${done.length ? `${done.length} sudah selesai` : 'Belum ada yang ditandai selesai'}${left.length ? `, ${left.length} masih terbuka` : ''}.`
    : 'Hari ini tidak ada agenda di jadwal.');
  if (done.length) parts.push(`Yang sudah beres:\n${list(done.map((e) => `${e.title} (${e.start})`))}`);
  if (left.length) parts.push(`Yang belum sempat:\n${list(left.map((e) => `${e.title} (${e.start})`))}`);
  if (tasksDone.length || tasksOpen.length) parts.push(`Tugas: ${tasksDone.length} selesai hari ini, ${tasksOpen.length} menunggu.${tasksOpen.length ? `\n${list(tasksOpen.slice(0, 5).map((t) => t.text))}` : ''}`);
  if (touched.length) parts.push(`Tulisan yang disentuh hari ini (${words} kata):\n${list(touched.map((x) => x.title || 'Tanpa judul'))}`);
  parts.push('Satu hal yang paling berkesan hari ini:\n');
  parts.push('Yang ingin saya lakukan lebih baik besok:\n');
  return { title: `Cerita hari ${nice}`, body: parts.join('\n\n') };
}

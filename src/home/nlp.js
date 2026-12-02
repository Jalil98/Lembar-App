// Tulis Cepat. Kalimat biasa diubah jadi jadwal, tugas, atau catatan.
// Contoh:
//   "rapat tim besok jam 3 sore 1 jam ingatkan 30 menit"
//   "ketemu klien jumat depan pukul 10.30 sampai 12 di Pecenongan penting"
//   "tugas kirim laporan ads"
//   "catat ide konten: behind the scene proses jahit"

const DAYS = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
const MONTHS = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
const MONTH_SHORT = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
const EVENT_WORDS = /\b(rapat|meeting|meet|janji|ketemu|bertemu|temu|zoom|call|telepon|kunjungan|kunjungi|presentasi|acara|interview|wawancara|kelas|makan siang|makan malam|fitting|ukur badan)\b/i;
const EMAIL_RE = /[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+/g;

const z = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
const hm = (h, m) => `${z(h)}:${z(m)}`;
const addMin = (t, min) => {
  const [h, m] = t.split(':').map(Number);
  const tot = Math.min(23 * 60 + 59, h * 60 + m + min);
  return hm(Math.floor(tot / 60), tot % 60);
};

function applyPeriod(h, period) {
  if (!period) return h;
  if (period === 'pagi') return h === 12 ? 0 : h;
  if (period === 'siang') return h < 11 ? h + 12 : h;
  if (period === 'sore' || period === 'petang') return h < 12 ? h + 12 : h;
  if (period === 'malam') return h === 12 ? 0 : h < 5 ? h : h < 12 ? h + 12 : h;
  return h;
}

export function parseQuick(input, now = new Date()) {
  let text = ` ${input.trim()} `;
  const parts = []; // buat chip pratinjau
  const take = (re) => { const m = text.match(re); if (m) text = text.replace(m[0], ' '); return m; };

  // Catatan
  const noteM = input.trim().match(/^(catat(an)?|note|ide)\s*:?\s*(.+)$/i);
  if (noteM) {
    const rest = noteM[3].trim();
    const [first, ...more] = rest.split(/:\s*|\n/);
    const t = (more.length ? first : rest).slice(0, 120);
    return { type: 'note', title: t ? t[0].toUpperCase() + t.slice(1) : 'Catatan', body: more.join(': ').trim(), parts: ['Catatan baru'] };
  }

  // Peserta (email)
  const emails = [...new Set((text.match(EMAIL_RE) || []).map((e) => e.toLowerCase()))];
  emails.forEach((e) => { text = text.replace(new RegExp(e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' '); });
  take(/\s(dengan|bersama|ajak|undang)\s*(?=\s|$)/i);

  // Pengingat
  const reminders = [];
  const remM = take(/\s(ingatkan|ingetin|reminder|pengingat)\s*(\d+)?\s*(menit|mnt|jam|hari)?(\s+sebelum(nya)?)?/i);
  if (remM) {
    const n = Number(remM[2] || (remM[3] ? 1 : 10));
    const u = (remM[3] || 'menit').toLowerCase();
    reminders.push(u.startsWith('jam') ? n * 60 : u === 'hari' ? n * 1440 : n);
  }

  // Kategori
  let cat = null;
  if (take(/\s(penting|prioritas|urgent|mendesak)(?=\s)/i)) cat = 'prioritas';
  else if (take(/\s(pribadi|personal)(?=\s)/i)) cat = 'personal';

  // Tenggat tugas
  const deadline = take(/\s(deadline|dateline|tenggat|batas waktu|paling lambat|due|sebelum)(?=\s)/i);

  // Tanggal
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let date = null;
  let m;

  // Agenda berulang: "setiap senin", "tiap hari kerja", "setiap tanggal 1"
  let repeat = null;
  const rep = take(/\s(?:setiap|tiap|tiap-tiap)\s+(hari\s+kerja|hari\s+(senin|selasa|rabu|kamis|jum'?at|sabtu|minggu)|(senin|selasa|rabu|kamis|jum'?at|sabtu)|hari|minggu|pekan|bulan|tanggal\s+(\d{1,2})|tgl\s+(\d{1,2}))(?=\s)/i);
  if (rep) {
    const w = rep[1].toLowerCase();
    const dayName = (rep[2] || rep[3] || '').toLowerCase().replace("'", '');
    const nth = rep[4] || rep[5];
    date = new Date(base);
    if (/^hari\s+kerja/.test(w)) { repeat = { freq: 'weekdays' }; while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1); }
    else if (dayName) { repeat = { freq: 'weekly' }; date.setDate(date.getDate() + ((DAYS.indexOf(dayName) - date.getDay() + 7) % 7)); }
    else if (w === 'hari') repeat = { freq: 'daily' };
    else if (w === 'minggu' || w === 'pekan') repeat = { freq: 'weekly' };
    else if (w === 'bulan') repeat = { freq: 'monthly' };
    else if (nth) { repeat = { freq: 'monthly' }; date = new Date(base.getFullYear(), base.getMonth(), Number(nth)); if (date < base) date.setMonth(date.getMonth() + 1); }
  }

  if (date) { /* sudah ditentukan oleh aturan ulang */ }
  else if ((m = take(/\s(hari ini|nanti|ntar)(?=\s)/i))) date = new Date(base);
  else if ((m = take(/\s(besok|bsk)(?=\s)/i))) { date = new Date(base); date.setDate(date.getDate() + 1); }
  else if ((m = take(/\s(lusa)(?=\s)/i))) { date = new Date(base); date.setDate(date.getDate() + 2); }
  else if ((m = take(/\s(minggu|pekan) depan(?=\s)/i))) { date = new Date(base); date.setDate(date.getDate() + ((8 - date.getDay()) % 7 || 7)); }
  if (!date && (m = take(/\s(hari\s+)?(senin|selasa|rabu|kamis|jum'?at|sabtu|minggu)(\s+(depan|ini))?(?=\s)/i))) {
    const target = DAYS.indexOf(m[2].toLowerCase().replace("'", ''));
    date = new Date(base);
    if (m[4] && m[4].toLowerCase() === 'depan') {
      // "senin depan" = hari itu di minggu berikutnya (Senin sampai Minggu)
      date.setDate(date.getDate() + (((8 - date.getDay()) % 7) || 7) + ((target + 6) % 7));
    } else {
      date.setDate(date.getDate() + ((target - date.getDay() + 7) % 7));
    }
  }
  if (!date && (m = take(new RegExp(`\\s(tgl|tanggal)?\\s*(\\d{1,2})\\s+(${MONTHS.join('|')}|${MONTH_SHORT.join('|')})\\.?(\\s+(\\d{4}))?(?=\\s)`, 'i')))) {
    const mi = MONTHS.indexOf(m[3].toLowerCase()) > -1 ? MONTHS.indexOf(m[3].toLowerCase()) : MONTH_SHORT.indexOf(m[3].toLowerCase().slice(0, 3));
    date = new Date(m[5] ? Number(m[5]) : base.getFullYear(), mi, Number(m[2]));
    if (!m[5] && date < base) date.setFullYear(date.getFullYear() + 1);
  }
  if (!date && (m = take(/\s(tgl|tanggal)?\s*(\d{1,2})\/(\d{1,2})(\/(\d{2,4}))?(?=\s)/i))) {
    let y = m[5] ? Number(m[5]) : base.getFullYear();
    if (y < 100) y += 2000;
    date = new Date(y, Number(m[3]) - 1, Number(m[2]));
    if (!m[5] && date < base) date.setFullYear(date.getFullYear() + 1);
  }
  if (!date && (m = take(/\s(tgl|tanggal)\s*(\d{1,2})(?=\s)/i))) {
    date = new Date(base.getFullYear(), base.getMonth(), Number(m[2]));
    if (date < base) date.setMonth(date.getMonth() + 1);
  }

  // Jam mulai (dan jam selesai bila ada "sampai/-")
  let start = null; let end = null;
  const T = String.raw`(\d{1,2})(?:[.:](\d{2}))?`;
  const P = String.raw`(?:\s+(pagi|siang|sore|petang|malam))?`;
  m = take(new RegExp(String.raw`\s(?:jam|pukul|pk\.?|@)?\s*${T}${P}\s*(?:-|–|sampai|s\/d|sd|hingga)\s*(?:jam|pukul)?\s*${T}${P}(?=\s)`, 'i'));
  if (m && (/(jam|pukul|pk|@)/i.test(m[0]) || m[2] || m[5] || m[3] || m[6])) {
    // m: [1] jam1 [2] menit1 [3] waktu1 [4] jam2 [5] menit2 [6] waktu2
    const h1 = applyPeriod(Number(m[1]), m[3] || m[6]);
    let h2 = applyPeriod(Number(m[4]), m[6] || m[3]);
    if (h2 * 60 + Number(m[5] || 0) <= h1 * 60 + Number(m[2] || 0)) h2 += 12;
    start = hm(h1, Number(m[2] || 0));
    end = hm(Math.min(h2, 23), Number(m[5] || 0));
  } else {
    if (m) text = ` ${input.trim()} `; // batal: bukan rentang jam
    const half = take(new RegExp(String.raw`\s(?:jam|pukul)?\s*setengah\s+(\d{1,2})${P}(?=\s)`, 'i'));
    if (half) {
      const h = applyPeriod(Number(half[1]) - 1, half[2]);
      start = hm(h, 30);
    } else {
      m = take(new RegExp(String.raw`\s(?:jam|pukul|pk\.?|@)\s*${T}${P}(?=\s)`, 'i'))
        || take(new RegExp(String.raw`\s(\d{1,2})[.:](\d{2})${P}(?=\s)`, 'i'))
        || take(new RegExp(String.raw`\s(\d{1,2})\s+(pagi|siang|sore|petang|malam)(?=\s)`, 'i'));
      if (m) {
        const per = m[3] !== undefined ? m[3] : (m[2] && !/^\d+$/.test(m[2]) ? m[2] : undefined);
        const min = m[2] && /^\d+$/.test(m[2]) ? Number(m[2]) : 0;
        let h = applyPeriod(Number(m[1]), per);
        if (!per && h >= 1 && h <= 6) h += 12; // "jam 3" tanpa keterangan biasanya sore
        start = hm(h, min);
      }
    }
    const untilM = take(new RegExp(String.raw`\s(?:sampai|hingga|s\/d|sd)\s*(?:jam|pukul)?\s*${T}${P}(?=\s)`, 'i'));
    if (untilM && start) {
      let h = applyPeriod(Number(untilM[1]), untilM[3]);
      if (h * 60 + Number(untilM[2] || 0) <= Number(start.slice(0, 2)) * 60 + Number(start.slice(3))) h += 12;
      end = hm(h, Number(untilM[2] || 0));
    }
  }

  // Durasi
  const durM = take(/\s(?:selama\s+)?(\d+(?:[.,]5)?|setengah|satu|dua|tiga)\s*(jam|menit|mnt)(?=\s)/i);
  if (durM && start && !end) {
    const words = { setengah: 0.5, satu: 1, dua: 2, tiga: 3 };
    const n = words[durM[1].toLowerCase()] ?? Number(durM[1].replace(',', '.'));
    end = addMin(start, durM[2].toLowerCase().startsWith('jam') ? Math.round(n * 60) : n);
  }

  // Jenis
  const lead = take(/^\s*(tugas|todo|to-do|tambah tugas|kerjakan)\s*:?\s*/i);
  let type = 'task';
  if (start || repeat || EVENT_WORDS.test(input) || (date && !lead)) type = 'event';
  if ((lead || deadline) && !start && !repeat) type = 'task';

  // Judul: sisa kalimat
  let title = text.replace(/\s+(di|pada|jam|pukul|tgl|tanggal)\s*$/i, ' ').replace(/\s{2,}/g, ' ').trim();
  title = title.replace(/^(buat|tambah(kan)?|jadwalkan|ada)\s+(jadwal\s+)?/i, '').replace(/[,.;:\s]+$/, '');
  if (title) title = title[0].toUpperCase() + title.slice(1);

  if (type === 'event') {
    date = date || base;
    if (!start) start = '09:00';
    if (!end) end = addMin(start, 60);
    const d = iso(date);
    parts.push(date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }));
    parts.push(`${start} - ${end}`);
    if (reminders.length) parts.push(`Ingatkan ${reminders[0] >= 60 ? `${reminders[0] / 60} jam` : `${reminders[0]} menit`} sebelumnya`);
    if (repeat) parts.push({ daily: 'Setiap hari', weekdays: 'Setiap hari kerja', weekly: `Setiap ${date.toLocaleDateString('id-ID', { weekday: 'long' })}`, monthly: `Setiap tanggal ${date.getDate()}` }[repeat.freq]);
    if (emails.length) parts.push(`${emails.length} peserta`);
    if (cat) parts.push(cat === 'prioritas' ? 'Prioritas' : 'Personal');
    return { type, title: title || 'Agenda baru', date: d, start, end, reminders, attendees: emails.map((email) => ({ email })), cat: cat || 'kerja', repeat, parts };
  }
  parts.push(cat === 'prioritas' ? 'Tugas prioritas' : 'Tugas');
  const due = date ? iso(date) : null;
  if (due) parts.push(`Tenggat ${date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })}`);
  return { type: 'task', title: title || input.trim(), cat, due, prio: cat === 'prioritas' ? 'tinggi' : null, parts };
}

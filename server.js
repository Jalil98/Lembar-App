// Server kecil untuk scan tulisan tangan, sekaligus menyajikan hasil build.
// Jalankan:  ANTHROPIC_API_KEY=sk-ant-... npm start
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;
const MODEL = process.env.SCAN_MODEL || 'claude-sonnet-5-5';

app.use(express.json({ limit: '12mb' }));

const PROMPT = (today) => `Kamu adalah asisten yang membaca foto tulisan tangan (bahasa Indonesia atau Inggris).
Tugas:
1. Baca seluruh tulisan di gambar.
2. Rapikan: perbaiki ejaan, lengkapi singkatan yang jelas maknanya (misal "mgg dpn" menjadi "minggu depan"), susun menjadi poin yang rapi. Jangan menambah informasi yang tidak ada.
3. Deteksi jadwal (tanggal/jam). Hari ini ${today}. Ubah hari relatif (misal "kamis") menjadi tanggal YYYY-MM-DD terdekat ke depan.

Balas HANYA dengan JSON valid, tanpa teks lain, dengan bentuk:
{
  "title": "judul singkat",
  "summary": "ringkasan satu kalimat",
  "items": [{ "text": "poin rapi", "priority": false }],
  "events": [{ "title": "nama kegiatan", "date": "YYYY-MM-DD atau null", "start": "HH:MM atau null", "end": "HH:MM atau null" }],
  "cleanText": "seluruh isi yang sudah dirapikan, satu poin per baris diawali '- '"
}`;

app.post('/api/scan', async (req, res) => {
  const { image, mediaType = 'image/jpeg', today } = req.body || {};
  if (!image) return res.status(400).json({ error: 'Gambar tidak ditemukan' });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: 'ANTHROPIC_API_KEY belum diatur di server' });

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1500,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
            { type: 'text', text: PROMPT(today || new Date().toISOString().slice(0, 10)) },
          ],
        }],
      }),
    });
    if (!r.ok) {
      const detail = await r.text();
      console.error('AI error', r.status, detail);
      return res.status(502).json({ error: 'Layanan AI gagal merespons' });
    }
    const data = await r.json();
    const text = (data.content || []).map((c) => c.text || '').join('');
    const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    res.json({
      title: json.title || 'Hasil scan',
      summary: json.summary || '',
      items: Array.isArray(json.items) ? json.items : [],
      events: Array.isArray(json.events) ? json.events.filter((e) => e && e.title) : [],
      cleanText: json.cleanText || '',
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Gagal memproses gambar' });
  }
});

// Sajikan hasil build frontend
app.use(express.static(path.join(__dirname, 'dist')));

app.listen(PORT, () => console.log(`Lembar berjalan di http://localhost:${PORT}`));

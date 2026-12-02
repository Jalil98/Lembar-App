// Ambil ulang semua screenshot dokumentasi, urut sesuai DOKUMENTASI.md.
// Jalankan: npm run docs:shots
// Hasil: docs/dokumentasi/01-login.jpg, 02-daftar.jpg, dst. File lama ditimpa.
//
// Aplikasi dibuild ulang ke folder sementara dengan Supabase palsu, lalu dibuka
// dalam mode tamu. Jadi yang terlihat di gambar cuma data contoh, bukan data asli.

import { build, preview } from 'vite';
import { chromium } from 'playwright';
import { mkdir, rm } from 'node:fs/promises';

const OUT = 'docs/dokumentasi';
const TMP = '.shots-build';
const PORT = 4199;
const URL = `http://localhost:${PORT}`;

process.env.VITE_SUPABASE_URL = 'https://demo.supabase.co';
process.env.VITE_SUPABASE_ANON_KEY = 'demo';
process.env.VITE_GOOGLE_CLIENT_ID = 'demo.apps.googleusercontent.com';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;
const file = (name) => `${OUT}/${String(++n).padStart(2, '0')}-${name}.jpg`;
const jpg = { type: 'jpeg', quality: 80 };

async function main() {
  await mkdir(OUT, { recursive: true });
  console.log('Build...');
  await build({ logLevel: 'warn', build: { outDir: TMP, emptyOutDir: true } });
  const server = await preview({ build: { outDir: TMP }, preview: { port: PORT, strictPort: true } });

  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const desk = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5 });
  for (const ctx of [desk, phone]) await ctx.route('https://demo.supabase.co/**', (r) => r.abort());

  const pg = await desk.newPage();
  const hp = await phone.newPage();
  const shot = async (page, name, el) => {
    const path = file(name);
    if (el) await page.locator(el).first().screenshot({ path, ...jpg });
    else await page.screenshot({ path, ...jpg });
    console.log(' ', path);
  };
  const go = async (page, hash) => {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await wait(1300);
    await page.evaluate(() => window.scrollTo(0, 0));
    await wait(300);
  };
  const guest = async (page) => {
    await page.goto(`${URL}/login.html`);
    await wait(1500);
    await page.click('[data-action=guest]');
    await wait(2800);
  };

  // Login
  await pg.goto(`${URL}/login.html`);
  await wait(1500);
  await shot(pg, 'login');
  await pg.click('text=Daftar');
  await wait(700);
  await shot(pg, 'daftar');
  await pg.click('button:has-text("Masuk") >> nth=0');
  await wait(700);

  // HP
  await hp.goto(`${URL}/login.html`);
  await wait(1500);
  await shot(hp, 'hp-login');
  await guest(hp);
  await shot(hp, 'hp-beranda');
  await go(hp, '#jadwal');
  await shot(hp, 'hp-jadwal');

  // Beranda
  await pg.click('[data-action=guest]');
  await wait(2800);
  await shot(pg, 'beranda');
  await pg.evaluate(() => window.scrollTo(0, 700));
  await wait(900);
  await shot(pg, 'beranda-bawah');
  await pg.evaluate(() => window.scrollTo(0, 0));
  await wait(500);

  // Tulis cepat dan cari
  await pg.fill('#quick-input', 'rapat tim besok jam 3 sore 1 jam ingatkan 30 menit penting');
  await wait(400);
  await shot(pg, 'tulis-cepat', '.quick-wrap');
  await pg.fill('#quick-input', '');
  await pg.keyboard.press('Control+k');
  await wait(700);
  await pg.fill('#quick-sheet-input', 'email');
  await wait(400);
  await shot(pg, 'cari');
  await pg.keyboard.press('Escape');
  await wait(600);

  // Jadwal
  await go(pg, '#jadwal');
  await shot(pg, 'jadwal');
  await pg.locator('.event-body').first().click();
  await wait(900);
  await shot(pg, 'form-jadwal');
  await pg.keyboard.press('Escape');
  await wait(600);
  await pg.click('[data-action=plan-make]');
  await wait(600);
  await shot(pg, 'waktu-kosong', '.free-card');
  await pg.click('[data-action=plan-apply]');
  await wait(3000);
  await pg.locator('[data-action=focus-start]').first().click();
  await wait(3000);
  await shot(pg, 'timer-fokus');
  await pg.click('[data-action=focus-stop]');
  await pg.locator('.grid-sched .task-body').first().click();
  await wait(900);
  await shot(pg, 'form-tugas');
  await pg.keyboard.press('Escape');
  await wait(600);

  // Catatan dan cerita
  await go(pg, '#catatan');
  await shot(pg, 'catatan');
  await pg.locator('[data-action=open-note]').first().click();
  await wait(900);
  await shot(pg, 'editor');
  await pg.keyboard.press('Escape');
  await wait(600);
  await go(pg, '#cerita');
  await shot(pg, 'cerita');
  await go(pg, '#beranda');
  await pg.click('.story-card [data-action=week-review]');
  await wait(900);
  await shot(pg, 'tinjauan');
  await pg.keyboard.press('Escape');
  await wait(600);

  // Scan dan multitasking
  await go(pg, '#scan');
  await shot(pg, 'scan');
  await go(pg, '#multitask');
  await pg.click('[data-action=mt-layout][data-value="3"]');
  await wait(900);
  await shot(pg, 'multitasking');

  // Pengaturan
  await go(pg, '#pengaturan');
  await shot(pg, 'pengaturan');
  const sections = [
    ['Akun', 'pengaturan-akun'],
    ['Pengingat & notifikasi', 'pengaturan-notifikasi'],
    ['Google Calendar', 'pengaturan-google-calendar'],
    ['Jam kerja & waktu salat', 'pengaturan-jam-kerja-salat'],
    ['Foto latar', 'pengaturan-foto-latar'],
    ['Liquid Glass', 'pengaturan-liquid-glass'],
  ];
  for (const [title, name] of sections) {
    const el = pg.locator(`section.card:has(h2:text-is("${title}"))`).first();
    await el.scrollIntoViewIfNeeded();
    await wait(500);
    const path = file(name);
    await el.screenshot({ path, ...jpg });
    console.log(' ', path);
  }

  await browser.close();
  server.httpServer.close();
  await rm(TMP, { recursive: true, force: true });
  console.log(`Selesai, ${n} gambar.`);
}

main().catch((e) => { console.error(e); process.exit(1); });

# Lembar

Aplikasi web buat ngatur hari: jadwal, tugas, catatan, cerita, sampai foto tulisan tangan yang diubah jadi teks rapi. Bisa dipakai di laptop dan HP, dan bisa dipasang ke layar utama HP seperti aplikasi biasa.

Dibuat oleh Jali.

Dokumentasi lengkap per fitur ada di [DOKUMENTASI.md](DOKUMENTASI.md).

![Beranda](docs/screenshots/beranda.jpg)

## Isi

- [Fitur](#fitur)
- [Tampilan per halaman](#tampilan-per-halaman)
- [Cara kerja di balik layar](#cara-kerja-di-balik-layar)
- [Menjalankan di laptop](#menjalankan-di-laptop)
- [Setup Supabase](#setup-supabase)
- [Push notification](#push-notification)
- [Undangan email](#undangan-email)
- [Google Calendar](#google-calendar)
- [Deploy ke Netlify](#deploy-ke-netlify)
- [Memperbarui screenshot dokumentasi](#memperbarui-screenshot-dokumentasi)
- [Struktur folder](#struktur-folder)
- [Kalau ada masalah](#kalau-ada-masalah)

## Fitur

**Akun**
- Login pakai email dan password, link lewat email (magic link), atau akun Google.
- Ada mode tamu kalau cuma mau coba. Datanya disimpan di perangkat itu saja.

**Jadwal**
- Timeline per hari, pindah minggu pakai panah.
- Agenda berulang: setiap hari, hari kerja, setiap minggu, setiap bulan, bisa diberi tanggal akhir.
- Pengingat dari "saat mulai" sampai "1 hari sebelumnya", boleh pilih lebih dari satu.
- Tambah peserta lewat email. Mereka dapat undangan lengkap dengan file kalender (.ics).
- Sinkron dua arah dengan Google Calendar.

**Tugas**
- Tenggat, prioritas (tinggi, sedang, rendah), dan sub-tugas.
- Urut otomatis. Yang lewat tenggat ditandai merah dan naik ke atas.

**Yang bikin beda**
- **Tulis Cepat.** Ketik kalimat biasa, misalnya `rapat tim besok jam 3 sore ingatkan 30 menit`, langsung jadi jadwal. Bisa juga lewat suara.
- **Isi Waktu Kosong.** Lembar cari celah di jam kerja lalu menaruh tugas di situ sebagai blok fokus.
- **Timer fokus.** Blok fokus bisa langsung dijalankan timernya.
- **Cerita Hari Ini.** Sekali klik, aktivitas hari ini disusun jadi draf jurnal.
- **Tinjauan mingguan.** Tiap awal minggu ada rangkuman minggu lalu plus saran.
- **Waktu salat** (opsional). Tampil di jadwal dan dihindari saat menaruh tugas.

**Lainnya**
- Catatan dan cerita dengan editor yang tersimpan otomatis.
- Scan tulisan tangan pakai AI. Poin hasil scan bisa langsung dijadikan tugas.
- Multitasking sampai 3 panel berdampingan.
- Pencarian di semua data lewat `Ctrl + K` (atau `Cmd + K` di Mac).
- 7 tema, 5 warna aksen, efek kaca yang bisa diatur, dan foto latar dengan efek kedalaman.
- Tetap bisa dibuka waktu offline.

## Tampilan per halaman

### Login

![Login](docs/screenshots/login.jpg)

Sisi kiri berisi identitas aplikasi, sisi kanan formulir. Pilihannya:

| Pilihan | Keterangan |
|---|---|
| Masuk | Email dan password (minimal 8 karakter) |
| Daftar | Nama, email, password. Supabase kirim email konfirmasi dulu |
| Lanjutkan dengan Google | Login lewat akun Google |
| Masuk lewat link email | Link sekali pakai dikirim ke email |
| Lupa password | Link reset dikirim ke email |
| Coba tanpa akun | Mode tamu, data hanya di perangkat ini |

Kalau alamat Supabase belum diisi waktu build, muncul kotak kuning "Login cloud belum aktif" dan cuma mode tamu yang bisa dipakai.

Di HP tampilannya jadi satu kolom:

<p>
  <img src="docs/screenshots/hp-login.jpg" width="230" alt="Login di HP">
  <img src="docs/screenshots/hp-beranda.jpg" width="230" alt="Beranda di HP">
  <img src="docs/screenshots/hp-jadwal.jpg" width="230" alt="Jadwal di HP">
</p>

### Navigasi

Di laptop menu ada di kiri: Beranda, Jadwal, Catatan, Cerita, Scan Tulisan, Multitasking, dan Pengaturan. Di bawahnya ada nama, status sinkron, dan tombol keluar.

Di HP menu pindah ke bawah. Tombol bulat di tengah buat bikin baru (Tulis cepat, Jadwal, Catatan, Cerita, Scan). Sisanya ada di "Lainnya".

Pintasan:

| Tombol | Fungsi |
|---|---|
| `Ctrl + K` / `Cmd + K` | Tulis cepat dan cari, dari halaman mana pun |
| `Esc` | Tutup form atau editor |
| `Enter` di kolom Tulis Cepat | Simpan |

### Beranda

Urutan dari atas: sapaan dan ringkasan hari ini, kolom Tulis Cepat, kartu tinjauan minggu lalu (muncul di awal minggu), Fokus hari ini, tombol Mulai cepat, agenda hari ini, carousel tulisan terbaru, kartu Cerita hari ini, dan statistik (hari menulis berturut-turut, jumlah tulisan, jumlah kata, agenda 7 hari ke depan).

Kalau foto latar dipasang, sapaan tampil di atas foto dengan jam besar yang posisinya di belakang objek foto, mirip layar kunci iPhone.

![Beranda bagian bawah](docs/screenshots/beranda-bawah.jpg)

### Tulis Cepat

![Tulis Cepat](docs/screenshots/tulis-cepat.jpg)

Sebelum disimpan, pratinjaunya muncul dulu, jadi kelihatan apa yang ditangkap.

| Yang dikenali | Contoh |
|---|---|
| Tanggal | hari ini, besok, lusa, jumat, senin depan, 5 desember, 3/12 |
| Jam | jam 3 sore, pukul 09.30, 15:00, setengah 8 malam |
| Rentang / durasi | 10.30 sampai 12, 15:00-16:30, 1 jam, 45 menit |
| Pengulangan | setiap hari, setiap hari kerja, setiap senin, tiap tanggal 1 |
| Tenggat | deadline jumat, tenggat besok, sebelum 5 desember |
| Pengingat | ingatkan 30 menit, ingatkan 1 jam |
| Peserta | alamat email di dalam kalimat |
| Kategori | "penting" jadi Prioritas, "pribadi" jadi Personal |
| Jenis | diawali `tugas ...` atau `catat ...:` |

Contoh:

| Diketik | Hasilnya |
|---|---|
| `rapat tim besok jam 3 sore 1 jam ingatkan 30 menit penting` | Jadwal besok 15:00-16:00, pengingat 30 menit, Prioritas |
| `meeting mingguan setiap senin jam 9` | Jadwal berulang tiap Senin 09:00 |
| `laporan ads tiap tanggal 1 jam 10` | Jadwal berulang tiap tanggal 1 |
| `tugas kirim proposal deadline jumat penting` | Tugas, tenggat Jumat, prioritas tinggi |
| `catat ide konten: behind the scene proses jahit` | Catatan baru |

Di Chrome dan Edge ada tombol mikrofon, jadi bisa ngomong langsung (bahasa Indonesia).

**Ctrl + K** membuka sheet yang sama, ditambah pencarian. Setelah 2 huruf, hasil dari jadwal, tugas, catatan, dan cerita muncul di bawah. Klik hasilnya buat langsung membuka.

![Cari](docs/screenshots/cari.jpg)

### Jadwal

![Jadwal](docs/screenshots/jadwal.jpg)

- Pita minggu di atas, titik kecil artinya ada agenda di hari itu.
- Tiap baris agenda: jam, judul, kategori (warna garis), label berulang, pengingat, jumlah peserta.
- Lingkaran buat tandai selesai, pensil buat edit, tempat sampah buat hapus.
- Kalau Google Calendar tersambung, ada tombol kecil berisi jam sinkron terakhir di sebelah "Tambah jadwal".

**Form jadwal**

![Form jadwal](docs/screenshots/form-jadwal.jpg)

Isinya judul, tanggal, jam mulai dan selesai, ulangi, sampai kapan, kategori, pengingat, dan peserta. Kalau waktu salat aktif dan agendanya nabrak, muncul peringatan kuning.

**Agenda berulang**
- Centang selesai berlaku per tanggal. Rapat Senin ini selesai, Senin depan tetap belum.
- Tombol hapus di baris cuma menghapus tanggal itu. Buat hapus semuanya, buka agendanya lalu pilih "Hapus semua".
- Edit agenda berulang mengubah seluruh rangkaian.

**Isi Waktu Kosong**

![Waktu kosong](docs/screenshots/waktu-kosong.jpg)

1. Panel Waktu kosong menampilkan celah minimal 30 menit di jam kerja (default 08:00-17:00, bisa diubah).
2. Klik "Isi dengan tugas". Tugas diurutkan dari yang lewat tenggat, tenggat terdekat, lalu prioritas.
3. Durasi dibaca dari nama tugas: `(30m)`, `(1j)`, `(2 jam)`. Tanpa durasi dianggap 45 menit.
4. Cek usulannya, lalu "Masukkan ke jadwal". Hasilnya blok "Fokus: nama tugas" yang tersambung ke tugasnya. Selesai di salah satu, yang lain ikut selesai.

**Timer fokus**

![Timer fokus](docs/screenshots/timer-fokus.jpg)

Blok fokus hari ini punya tombol putar. Timernya mengikuti durasi blok dan melayang di semua halaman. Waktu habis, muncul notifikasi buat tandai selesai atau tunda 10 menit.

### Tugas

![Form tugas](docs/screenshots/form-tugas.jpg)

- Klik nama tugas buat buka form: nama, tenggat, prioritas, sub-tugas.
- Tenggat tampil sebagai "Hari ini", "Besok", nama hari, atau "Lewat 2 hari".
- Kalau semua sub-tugas dicentang, tugasnya otomatis selesai.
- Kolom tambah tugas juga paham kalimat biasa, misalnya `kirim proposal deadline jumat penting (1j)`.

### Catatan dan Cerita

![Catatan](docs/screenshots/catatan.jpg)

Catatan buat yang pendek (ide, notulen), Cerita buat tulisan panjang dengan huruf serif. Keduanya ada pencarian dan tersimpan otomatis tiap mengetik.

![Editor](docs/screenshots/editor.jpg)

**Cerita Hari Ini.** Tombol "Rangkum hariku" di Beranda menyusun draf dari agenda, tugas yang selesai hari ini, dan catatan yang ditulis, ditambah beberapa pertanyaan refleksi.

**Tinjauan mingguan.** Merangkum Senin sampai Minggu lalu: agenda selesai, tugas beres, hari menulis, jumlah kata, tugas yang nyangkut lebih dari seminggu, dan saran. Bisa disimpan jadi cerita lengkap dengan tempat menulis 3 target minggu ini. Senin pagi ada notifikasinya.

![Tinjauan](docs/screenshots/tinjauan.jpg)

### Scan Tulisan

![Scan](docs/screenshots/scan.jpg)

1. Ambil foto atau pilih gambar.
2. Foto dikirim ke `server.js` yang memakai AI buat membaca tulisan.
3. Hasilnya judul, teks rapi, poin penting, dan agenda kalau ada tanggal atau jam.
4. Simpan sebagai catatan, masukkan agendanya ke jadwal, atau klik "Jadikan tugas" per poin (ada juga "Semua jadi tugas").

Kalau server belum jalan, Lembar menampilkan contoh hasil supaya alurnya tetap bisa dicoba.

### Multitasking

![Multitasking](docs/screenshots/multitasking.jpg)

Pilih 1, 2, atau 3 panel. Isi tiap panel bisa diganti: Agenda hari ini, Tugas, Catatan cepat, Editor cerita, atau Timer fokus. Di HP panelnya digeser ke samping.

### Pengaturan

![Pengaturan](docs/screenshots/pengaturan.jpg)

| Bagian | Isi |
|---|---|
| Akun | Nama, email, mode, status sinkron, keluar |
| Pengingat & notifikasi | Aktifkan notifikasi, pengingat default, rangkuman pagi, agenda terlambat, kirim tes |
| Google Calendar | Sambungkan, kirim agenda Lembar ke Google, sinkronkan sekarang, putuskan |
| Jam kerja & waktu salat | Jam kerja buat Waktu Kosong. Waktu salat per kota (16 kota), plus notifikasinya |
| Foto latar | Pilih foto, geser, perbesar, redupkan, efek kedalaman, pakai di semua halaman |
| Latar & tema | Otomatis, Krem (default), Langit, Gelap, Kertas, Senja, Aurora |
| Liquid Glass | Clear atau Tinted, plus slider tingkat kaca |
| Warna aksen | Biru keabuan (default), Langit, Sage, Teal, Dari foto |
| Gerak & animasi | Smooth scroll, kurangi gerakan |
| Profil & data | Nama panggilan, ekspor JSON, salin data, hapus data di perangkat |

Waktu salat dihitung dengan standar Kemenag (Subuh 20°, Isya 18°). Bisa beda 1-2 menit dari jadwal masjid setempat.

## Cara kerja di balik layar

### Teknologi

| Bagian | Dipakai |
|---|---|
| Frontend | HTML, CSS, JavaScript, Vite (dua halaman: `index.html` dan `login.html`) |
| Animasi | GSAP + ScrollTrigger, Motion, Lenis |
| Backend | Supabase: Auth, Postgres (Row Level Security), Storage, Edge Functions, pg_cron |
| Email | Resend |
| Push | Web Push (VAPID) lewat service worker |
| Kalender | Google Calendar API |
| Scan | Claude Vision lewat `server.js` (Express) |
| Efek kedalaman foto | MediaPipe Selfie Segmentation, jalan di browser |
| Waktu salat | library `adhan` |

### Alur data

1. Semua perubahan disimpan dulu di perangkat (`localStorage`, key `lembar:v1`). Makanya terasa cepat dan tetap jalan offline.
2. Kalau login, `src/db/sync.js` membandingkan data sekarang dengan kiriman terakhir lalu hanya mengirim yang berubah ke Supabase.
3. Di perangkat lain, data cloud diambil lalu digabung. Pengaturan ikut tersimpan di tabel `profiles`.
4. Agenda dari Google Calendar tidak masuk database Lembar. Disimpan lokal dan diambil ulang tiap sinkron, jadi tidak dobel.

### Pengingat

Ada dua jalur:

- **Aplikasi terbuka.** Tiap 15 detik dicek. Kalau waktunya tiba, muncul kartu di pojok kanan atas, bunyi kecil, dan notifikasi sistem.
- **Aplikasi tertutup.** `pg_cron` memanggil Edge Function `send-reminders` tiap menit. Fungsi itu cari pengingat yang jatuh tempo (termasuk agenda berulang) lalu kirim push ke semua perangkat yang terdaftar.

Jenisnya: pengingat agenda, tunda 10 menit, agenda terlambat (belum dicentang sampai 60 menit setelah selesai), rangkuman pagi, tinjauan Senin, waktu salat, dan timer fokus selesai.

### Google Calendar

| Arah | Yang terjadi |
|---|---|
| Google ke Lembar | Agenda 2 minggu lalu sampai 3 bulan ke depan muncul dengan label biru "Google" |
| Lembar ke Google | Agenda Lembar dikirim ke Google, termasuk aturan ulang (RRULE). Bisa dimatikan |
| Edit di Lembar | Perubahan judul atau waktu agenda Google langsung dikirim ke Google |
| Hapus | Hapus di Lembar ikut hapus di Google, begitu juga sebaliknya untuk agenda sekali jalan |

Untuk akun cloud, refresh token disimpan di tabel `google_tokens` lewat Edge Function `google-calendar`, jadi sinkron jalan sendiri tiap 5 menit tanpa login ulang. Di mode tamu izinnya cuma sekitar 1 jam.

### Offline

`public/sw.js` menyimpan salinan halaman dan aset setelah dibuka sekali. Waktu offline Lembar tetap bisa dibuka dan dipakai, ada pita "Offline" di atas, lalu sinkron otomatis begitu online lagi.

### Database

| Tabel | Isi |
|---|---|
| `profiles` | Nama, pengaturan (JSON), zona waktu, foto latar |
| `events` | Jadwal, pengingat, peserta, aturan ulang, tanggal selesai/dilewati, tugas terkait, ID Google |
| `tasks` | Tugas, tenggat, prioritas, sub-tugas, waktu selesai |
| `notes`, `stories` | Tulisan |
| `push_subscriptions` | Perangkat yang terdaftar push |
| `reminder_log` | Pengingat yang sudah terkirim, biar tidak dobel |
| `google_tokens` | Refresh token Google, cuma bisa dibaca Edge Function |

Semua tabel pakai Row Level Security, jadi tiap orang hanya bisa membaca datanya sendiri.

## Menjalankan di laptop

Butuh Node.js 18 ke atas.

```bash
npm install
cp .env.example .env    # lalu isi
npm run dev             # buka http://localhost:5173
```

Setiap kali ambil versi baru, jalankan `npm install` lagi sebelum `npm run dev`.

Buat scan tulisan tangan, jalankan server di terminal lain:

```bash
ANTHROPIC_API_KEY=isi_key npm run dev:server
```

Isi `.env`:

| Variabel | Untuk apa | Perlu? |
|---|---|---|
| `VITE_SUPABASE_URL` | URL project Supabase | Untuk login cloud |
| `VITE_SUPABASE_ANON_KEY` | Kunci publik Supabase | Untuk login cloud |
| `VITE_VAPID_PUBLIC_KEY` | Kunci publik push | Untuk push |
| `VITE_GOOGLE_CLIENT_ID` | Client ID OAuth Google | Untuk Google Calendar |
| `ANTHROPIC_API_KEY` | Kunci AI (hanya `server.js`) | Untuk scan |

Tanpa `.env` aplikasinya tetap jalan dalam mode tamu.

## Setup Supabase

1. Bikin project di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, jalankan file di `supabase/migrations/` berurutan: `001` sampai `005`. Untuk `003`, ganti dulu `PROJECT_REF` dan `CRON_SECRET` di bagian bawah file.
3. **Authentication > URL Configuration**
   - Site URL: alamat aplikasi, misalnya `https://nama-situs.netlify.app`
   - Redirect URLs: `https://nama-situs.netlify.app/**` dan `http://localhost:5173/**`
4. **Authentication > Providers**: Email sudah aktif. Untuk Google, isi Client ID dan Secret dari Google Cloud Console.
5. **Project Settings > API**: salin Project URL dan anon key ke `.env`.

Kalau migrasi `005` belum dijalankan, sinkron berhenti dan aplikasi akan menampilkan pesan untuk menjalankannya.

## Push notification

1. Bikin kunci VAPID:
   ```bash
   npx web-push generate-vapid-keys
   ```
   Public key masuk `.env` sebagai `VITE_VAPID_PUBLIC_KEY`.
2. Simpan secret lalu deploy fungsinya:
   ```bash
   npx supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:email@kamu.com CRON_SECRET=...
   npx supabase functions deploy send-reminders --no-verify-jwt
   ```
   `CRON_SECRET` harus sama dengan yang ditulis di `003_reminders.sql`.
3. Di aplikasi: Pengaturan > Aktifkan notifikasi, di tiap perangkat.

Catatan per perangkat:
- **Laptop (Chrome/Edge):** tetap muncul walau tab ditutup, selama browser jalan.
- **Android:** buka di Chrome, izinkan notifikasi. Bisa dipasang lewat menu > Install app.
- **iPhone (iOS 16.4+):** Safari > Share > Add to Home Screen, buka dari ikon itu, baru aktifkan notifikasi.

## Undangan email

Dikirim lewat Edge Function `send-invites` dan [Resend](https://resend.com).

```bash
npx supabase login
npx supabase link --project-ref PROJECT_REF
npx supabase secrets set RESEND_API_KEY=re_xxx "INVITE_FROM=Lembar <undangan@domainkamu.com>"
npx supabase functions deploy send-invites
```

Sebelum domain diverifikasi di Resend, email cuma bisa dikirim ke alamat pemilik akun Resend.

Undangan membawa lampiran `.ics`, jadi Gmail, Outlook, dan Apple Mail menampilkannya sebagai undangan kalender. Ubah waktu agenda mengirim pembaruan, hapus peserta atau agenda mengirim pembatalan.

## Google Calendar

Pakai OAuth client yang sama dengan login Google.

1. Google Cloud Console > APIs & Services > Library, aktifkan **Google Calendar API**.
2. Google Auth Platform > Data Access, tambahkan scope `calendar.events`, `openid`, dan `email`.
3. Google Auth Platform > Audience, klik **Publish app**. Kalau tetap di mode Testing, izinnya kedaluwarsa tiap 7 hari. Peringatan "Google hasn't verified this app" itu normal buat aplikasi pribadi: klik Advanced lalu lanjutkan.
4. Di OAuth client, tambahkan alamat situs dan `http://localhost:5173` ke **Authorized JavaScript origins**.
5. Isi `VITE_GOOGLE_CLIENT_ID` di `.env`.
6. Supabase > Edge Functions > Secrets, tambahkan `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`.
7. Deploy fungsinya:
   ```bash
   npx supabase functions deploy google-calendar
   ```
8. Build ulang, lalu sambungkan dari Pengaturan > Google Calendar.

## Deploy ke Netlify

### Otomatis dari GitHub (disarankan)

1. Push repo ini ke GitHub.
2. Di Netlify: Add new project > Import from Git, atau kalau situsnya sudah ada: Project configuration > Build & deploy > Link repository.
3. Build command dan folder sudah diatur di `netlify.toml` (`npm run build`, folder `dist`).
4. Isi variabel `VITE_*` di Project configuration > Environment variables.
5. Selesai. Tiap push ke GitHub, Netlify build ulang sendiri.

### Manual

```bash
npm run build
```

Lalu seret folder `dist` (bukan folder project) ke halaman Deploys di Netlify. Pastikan `.env` sudah terisi sebelum build, karena nilainya ditanam saat build.

## Memperbarui screenshot dokumentasi

Gambar di `DOKUMENTASI.md` bisa diambil ulang otomatis, langsung bernomor sesuai urutan di dokumen (`01-login.jpg`, `02-daftar.jpg`, dan seterusnya):

```bash
npx playwright install chromium   # cukup sekali
npm run docs:shots
```

Script-nya ada di `scripts/screenshot.mjs`. Aplikasi dibuild ke folder sementara lalu dibuka dalam mode tamu, jadi yang tertangkap hanya data contoh. File lama di `docs/dokumentasi/` ditimpa, nama dan urutannya tetap sama, jadi `DOKUMENTASI.md` tidak perlu diubah.

Kalau mau menambah gambar baru, tambahkan langkahnya di `scripts/screenshot.mjs` di posisi yang sesuai. Nomornya ikut bergeser otomatis, jadi sesuaikan juga nama file di `DOKUMENTASI.md`.

## Struktur folder

```
index.html, login.html     dua halaman utama
src/auth/                  halaman login dan urusan sesi
src/home/                  aplikasi utama
  main.js                  alur dan semua aksi
  views.js                 template HTML
  store.js                 data lokal
  nlp.js                   Tulis Cepat
  planner.js               Isi Waktu Kosong
  recur.js                 agenda berulang
  tasks.js                 helper tugas
  journal.js, review.js    Cerita Hari Ini dan tinjauan mingguan
  prayer.js                waktu salat
  gcal.js                  Google Calendar
  reminders.js             pengingat
  wallpaper.js, media.js   foto latar
src/db/                    koneksi dan sinkron Supabase
src/shared/                tema, animasi, carousel, ikon
public/                    service worker, manifest, ikon, model MediaPipe
supabase/migrations/       SQL 001-005
supabase/functions/        send-invites, send-reminders, google-calendar
server.js                  server untuk scan
netlify.toml               pengaturan Netlify
docs/screenshots/          gambar di README ini
docs/dokumentasi/          gambar di DOKUMENTASI.md (bernomor)
scripts/screenshot.mjs     ambil ulang gambar dokumentasi
```

## Kalau ada masalah

| Gejala | Solusi |
|---|---|
| `Failed to resolve import "adhan"` | Jalankan `npm install` |
| Kotak kuning "Login cloud belum aktif" di Netlify | `.env` tidak ikut saat build. Isi Environment variables di Netlify, atau build ulang dengan `.env` terisi |
| Login Google balik ke localhost | Isi Site URL dan Redirect URLs di Supabase |
| Undangan email tidak sampai | Cek secret Resend, deploy `send-invites`, verifikasi domain |
| Notifikasi tidak muncul di HP | Pasang ke layar utama, aktifkan notifikasi, cek VAPID dan `send-reminders` |
| Muncul "Database perlu diperbarui" | Jalankan `005_recurring_tasks_gcal.sql` |
| Bagian Google Calendar minta `VITE_GOOGLE_CLIENT_ID` | Isi di `.env` lalu build ulang |
| Google minta sambung ulang tiap minggu | Publish app di Google Auth Platform > Audience |
| Tombol mikrofon tidak ada | Pakai Chrome atau Edge |
| Scan cuma menampilkan contoh | Jalankan `server.js` dengan `ANTHROPIC_API_KEY` |

## Catatan keamanan

- Yang tertanam di aplikasi cuma kunci publik. Kunci rahasia (service role, Resend, VAPID private, Google client secret, Anthropic) disimpan di Supabase Secrets atau server.
- `.env` dan file `client_secret*.json` sudah masuk `.gitignore`. Jangan di-commit.
- Kalau kunci rahasia pernah kelihatan di tempat umum, langsung bikin yang baru.

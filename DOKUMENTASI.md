# Dokumentasi Aplikasi Lembar

Jadwal, tugas, catatan, cerita, dan tulisan tangan dalam satu ruang. Dokumen ini menjelaskan Lembar dari halaman login sampai detail sistem, fitur demi fitur.

| | |
|---|---|
| Versi | Desember 2026 |
| Pemilik | Jali |
| Alamat | https://dailly-schedule.netlify.app |
| Tanggal dokumen | 2 Desember 2026 |

## Daftar Isi

- [1. Ringkasan Aplikasi](#1-ringkasan-aplikasi)
- [2. Arsitektur dan Teknologi](#2-arsitektur-dan-teknologi)
- [3. Halaman Login](#3-halaman-login)
- [4. Kerangka Aplikasi dan Navigasi](#4-kerangka-aplikasi-dan-navigasi)
- [5. Beranda](#5-beranda)
- [6. Tulis Cepat dan Pencarian](#6-tulis-cepat-dan-pencarian)
- [7. Jadwal](#7-jadwal)
- [8. Tugas](#8-tugas)
- [9. Catatan dan Cerita](#9-catatan-dan-cerita)
- [10. Jurnal Otomatis](#10-jurnal-otomatis)
- [11. Scan Tulisan Tangan](#11-scan-tulisan-tangan)
- [12. Multitasking](#12-multitasking)
- [13. Pengaturan](#13-pengaturan)
- [14. Sinkron Google Calendar](#14-sinkron-google-calendar)
- [15. Sistem Pengingat dan Notifikasi](#15-sistem-pengingat-dan-notifikasi)
- [16. Offline dan PWA](#16-offline-dan-pwa)
- [17. Database dan Keamanan](#17-database-dan-keamanan)
- [18. Instalasi, Konfigurasi, dan Deploy](#18-instalasi-konfigurasi-dan-deploy)
- [19. Masalah Umum dan Solusinya](#19-masalah-umum-dan-solusinya)

---

## 1. Ringkasan Aplikasi

**Lembar** adalah aplikasi web pribadi untuk mengatur hari: jadwal, tugas, catatan, cerita, dan hasil scan tulisan tangan. Aplikasi ini berbasis website, tampil responsif di laptop dan HP, dan bisa dipasang ke layar utama HP seperti aplikasi biasa (PWA).

Tampilan memakai gaya **Liquid Glass** (kaca bening ala iOS) dengan palet krem, blush, dan biru keabuan. Data tersimpan di perangkat dan, bila login, tersinkron ke database Supabase sehingga sama di laptop dan HP.

### 1.1 Tujuan

- Satu tempat untuk agenda kerja dan pribadi, tanpa perlu berpindah aplikasi.
- Mencatat secepat mengetik pesan: satu kalimat langsung menjadi jadwal, tugas, atau catatan.
- Membantu memakai waktu kosong untuk menyelesaikan tugas, bukan hanya mencatat agenda.
- Menjadi jurnal harian: rangkuman hari dan tinjauan mingguan dibuat otomatis.

### 1.2 Daftar fitur utama

| Kelompok  | Fitur                                                                                                                                              |
|---------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| Akun          | Login email dan password, daftar akun, link masuk lewat email (magic link), lupa password, login Google, mode tamu tanpa akun                          |
| Jadwal        | Timeline harian, minggu bergeser, agenda berulang, kategori, pengingat, peserta lewat email dengan undangan kalender, sinkron Google Calendar dua arah |
| Tugas         | Tenggat, prioritas, sub-tugas, urutan otomatis, tugas lewat tenggat disorot                                                                            |
| Fitur pembeda | Tulis Cepat (bahasa sehari-hari), Isi Waktu Kosong, Cerita Hari Ini, Tinjauan Mingguan, Waktu Salat, Timer Fokus                                       |
| Menulis       | Catatan, cerita dengan editor fokus, hitungan hari menulis berturut-turut                                                                              |
| Scan          | Foto tulisan tangan menjadi teks rapi dengan AI, poin hasil scan bisa langsung menjadi tugas atau jadwal                                               |
| Multitasking  | Hingga 3 panel berdampingan: agenda, tugas, catatan, editor cerita, timer fokus                                                                        |
| Tampilan      | 7 tema, 5 warna aksen, kaca Clear atau Tinted dengan slider, foto latar dengan efek kedalaman, animasi halus                                           |
| Notifikasi    | Pengingat di laptop dan HP (push), rangkuman pagi, agenda terlambat, waktu salat, tinjauan Senin                                                       |
| Lain-lain     | Pencarian menyeluruh (Ctrl/Cmd + K), input suara, bisa dipakai offline, ekspor data                                                                    |

## 2. Arsitektur dan Teknologi

### 2.1 Gambaran sistem

Lembar terdiri dari aplikasi web statis (frontend) yang dihosting di Netlify, layanan backend Supabase (autentikasi, database Postgres, penyimpanan file, Edge Functions, penjadwal), serta beberapa layanan luar.

| Komponen      | Peran                                                                      | Teknologi                                        |
|-------------------|--------------------------------------------------------------------------------|------------------------------------------------------|
| Frontend          | Seluruh tampilan dan logika aplikasi, berjalan di browser                      | HTML, CSS, JavaScript (Vite, multi-halaman)          |
| Hosting           | Menayangkan file hasil build                                                   | Netlify                                              |
| Autentikasi       | Login email, magic link, Google                                                | Supabase Auth                                        |
| Database          | Menyimpan profil, jadwal, tugas, catatan, cerita, langganan push, token Google | Supabase Postgres dengan Row Level Security          |
| Penyimpanan file  | Foto latar pengguna                                                            | Supabase Storage (bucket wallpapers)                 |
| Edge Functions    | Kirim undangan email, kirim push pengingat, kelola izin Google Calendar        | Deno (send-invites, send-reminders, google-calendar) |
| Penjadwal         | Memanggil send-reminders setiap menit                                          | pg_cron + pg_net                                     |
| Email             | Undangan rapat dengan lampiran kalender (.ics)                                 | Resend                                               |
| Push notification | Notifikasi di HP dan laptop meski aplikasi tertutup                            | Web Push (VAPID) + Service Worker                    |
| Kalender          | Sinkron dua arah                                                               | Google Calendar API                                  |
| AI scan           | Membaca foto tulisan tangan                                                    | Claude Vision lewat server.js (Express)              |
| Efek kedalaman    | Memisahkan objek dan latar pada foto                                           | MediaPipe Selfie Segmentation (berjalan di browser)  |

### 2.2 Pustaka animasi dan tampilan

- **GSAP + ScrollTrigger**: animasi muncul saat menggulir, parallax, penghitung angka, animasi kartu.
- **Motion**: transisi antar halaman, lembar (sheet) yang naik dari bawah, efek tekan tombol, toast.
- **Lenis**: gulir halus (smooth scroll), bisa dimatikan di Pengaturan.
- **Liquid Glass**: lapisan backdrop blur, bingkai kilau, sorotan mengikuti kursor, dan refraksi SVG di browser Chromium.
- **adhan**: perhitungan waktu salat di perangkat.

### 2.3 Struktur folder

| Lokasi              | Isi                                                                                                                                                                                                                                  |
|-------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| index.html, login.html  | Dua halaman: aplikasi utama dan halaman login (dipisah sesuai permintaan)                                                                                                                                                                |
| src/auth/               | Halaman login: login.js, login.css, session.js (status sesi, mode tamu, keluar)                                                                                                                                                          |
| src/home/               | Aplikasi utama: main.js (alur dan aksi), views.js (tampilan), store.js (data lokal), home.css                                                                                                                                            |
| src/home/ (modul fitur) | nlp.js (Tulis Cepat), planner.js (Waktu Kosong), journal.js (Cerita Hari Ini), review.js (Tinjauan Mingguan), recur.js (agenda berulang), tasks.js (tugas), prayer.js (waktu salat), gcal.js (Google Calendar), reminders.js (pengingat) |
| src/db/                 | Lapisan database: supabase.js (klien), repo.js (baca tulis tabel), sync.js (sinkron), invites.js (undangan)                                                                                                                              |
| src/shared/             | Dipakai bersama: theme.css dan theme.js (tema), fx.js (animasi), carousel.js, icons.js                                                                                                                                                   |
| public/                 | sw.js (service worker), manifest.webmanifest, ikon, model MediaPipe                                                                                                                                                                      |
| supabase/migrations/    | 001 sampai 005: skema database, peserta, pengingat, blok fokus, agenda berulang dan Google                                                                                                                                               |
| supabase/functions/     | Edge Functions: send-invites, send-reminders, google-calendar                                                                                                                                                                            |
| server.js               | Server kecil untuk scan tulisan tangan dengan AI                                                                                                                                                                                         |
| netlify.toml            | Pengaturan build Netlify untuk deploy otomatis dari GitHub                                                                                                                                                                               |

### 2.4 Alur data

1.  Setiap perubahan (tambah jadwal, centang tugas, menulis catatan) langsung disimpan di perangkat (localStorage dengan kunci lembar:v1), sehingga aplikasi terasa cepat dan tetap jalan saat offline.
2.  Bila pengguna login, modul sinkron membandingkan data lokal dengan salinan terakhir yang dikirim, lalu hanya mengirim yang berubah ke Supabase. Status sinkron tampil di menu samping.
3.  Saat aplikasi dibuka di perangkat lain, data cloud diambil dan digabung. Pengaturan (tema, notifikasi, dan lainnya) ikut tersinkron lewat tabel profiles.
4.  Agenda dari Google Calendar hanya disimpan di perangkat dan diambil ulang dari Google setiap sinkron, sehingga tidak tercatat ganda di database Lembar.

## 3. Halaman Login

Halaman login (login.html) terpisah dari aplikasi utama. Sisi kiri berisi identitas Lembar dengan kartu kaca melayang (contoh agenda, pengingat, dan cerita), sisi kanan berisi formulir. Di HP, tampilan menjadi satu kolom.

![Halaman login versi laptop](docs/dokumentasi/01-login.jpg)

<sub>Gambar 1. Halaman login versi laptop</sub>

### 3.1 Pilihan masuk

| Pilihan                 | Cara kerja                                                                                       |
|-----------------------------|------------------------------------------------------------------------------------------------------|
| Masuk (email dan password)  | Isi email dan password minimal 8 karakter. Tombol mata untuk menampilkan password.                   |
| Daftar                      | Tab Daftar meminta nama, email, dan password. Supabase mengirim email konfirmasi sebelum akun aktif. |
| Lanjutkan dengan Google     | Login dengan akun Google lewat Supabase Auth. Tidak perlu password.                                  |
| Masuk lewat link email      | Lembar mengirim link sekali pakai ke email. Klik link itu untuk langsung masuk.                      |
| Lupa password               | Kirim link reset ke email, lalu buat password baru di halaman reset.                                 |
| Coba tanpa akun (mode tamu) | Masuk tanpa login. Data hanya tersimpan di perangkat itu dan tidak tersinkron.                       |

![Tab Daftar untuk membuat akun baru](docs/dokumentasi/02-daftar.jpg)

<sub>Gambar 2. Tab Daftar untuk membuat akun baru</sub>

### 3.2 Perilaku penting

- Bila alamat Supabase belum diisi saat build, muncul kotak kuning "Login cloud belum aktif" dan hanya mode tamu yang bisa dipakai.
- Setelah berhasil masuk, pengguna diarahkan ke aplikasi utama. Membuka aplikasi tanpa sesi akan diarahkan kembali ke halaman login.
- Data mode tamu tetap ada saat pengguna kemudian login dan dipindahkan ke akun.
- Keluar akun lewat ikon keluar di bawah menu samping (klik dua kali untuk konfirmasi).

<p>
  <img src="docs/dokumentasi/03-hp-login.jpg" width="230" alt="Tampilan HP">
  <img src="docs/dokumentasi/04-hp-beranda.jpg" width="230" alt="Tampilan HP">
  <img src="docs/dokumentasi/05-hp-jadwal.jpg" width="230" alt="Tampilan HP">
</p>
<sub>Gambar 3. Tampilan di HP: login, Beranda, dan Jadwal</sub>

## 4. Kerangka Aplikasi dan Navigasi

Di laptop, menu ada di **sidebar kiri**: Beranda, Jadwal, Catatan, Cerita, Scan Tulisan, Multitasking, dan Pengaturan di bawah. Di bawah menu tampil nama pengguna, status sinkron (Tersinkron, Menyimpan, Offline), dan tombol keluar.

Di HP, menu pindah ke **tab bar bawah** dengan tombol bulat besar di tengah untuk membuat baru (Tulis cepat, Jadwal, Catatan, Cerita, Scan). Menu Cerita, Scan, Multitasking, dan Pengaturan ada di "Lainnya".

| Elemen      | Fungsi                                                                                                                                                   |
|-----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Toast           | Pesan singkat di bawah layar setelah aksi (misal "Tugas ditambahkan")                                                                                        |
| Sheet           | Panel yang naik dari bawah (HP) atau muncul di tengah (laptop) untuk form jadwal, tugas, editor, dan lainnya. Tutup dengan Esc, tombol X, atau klik di luar. |
| Kartu pengingat | Kartu di pojok kanan atas saat pengingat berbunyi, dengan tombol Selesai, Tunda 10 menit, dan Buka                                                           |
| Penanda offline | Pita di atas layar saat tidak ada internet                                                                                                                   |
| Timer fokus     | Pil melayang di bawah layar saat sesi fokus berjalan                                                                                                         |

### 4.1 Pintasan keyboard

| Tombol                            | Aksi                                             |
|---------------------------------------|------------------------------------------------------|
| Ctrl + K (Windows) atau Cmd + K (Mac) | Buka Tulis Cepat dan pencarian dari halaman mana pun |
| Esc                                   | Tutup sheet atau editor yang terbuka                 |
| Enter di kolom Tulis Cepat            | Simpan sebagai jadwal, tugas, atau catatan           |
| Panah kiri dan kanan di carousel      | Geser kartu tulisan atau panel multitasking          |

## 5. Beranda

Beranda adalah ringkasan hari ini. Isinya disusun dari atas ke bawah sebagai berikut.

![Beranda: sapaan, Tulis Cepat, Fokus hari ini, Mulai cepat](docs/dokumentasi/06-beranda.jpg)

<sub>Gambar 4. Beranda: sapaan, Tulis Cepat, Fokus hari ini, Mulai cepat</sub>

| Bagian           | Isi                                                                                                                                                                             |
|----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Sapaan               | Selamat pagi, siang, sore, atau malam beserta nama dan tanggal. Menampilkan jumlah agenda dan tugas hari ini, serta peringatan bila ada tugas lewat tenggat.                        |
| Foto latar           | Bila foto latar dipasang, sapaan tampil di atas foto dengan jam besar dan efek kedalaman (objek foto berada di depan jam). Bila belum, muncul ajakan "Pasang foto latarmu sendiri". |
| Tulis Cepat          | Kolom untuk menulis jadwal, tugas, atau catatan dalam bahasa sehari-hari (lihat Bab 6).                                                                                             |
| Tinjauan minggu lalu | Muncul di awal minggu bila minggu lalu ada aktivitas. Berisi 4 angka ringkas, satu saran, dan tombol tinjauan lengkap (lihat Bab 10.3).                                             |
| Fokus hari ini       | Progres agenda hari ini dan agenda berikutnya.                                                                                                                                      |
| Mulai cepat          | Tombol pintas: Catatan, Cerita, Jadwal, Scan.                                                                                                                                       |
| Agenda hari ini      | Daftar agenda dengan tombol centang selesai.                                                                                                                                        |
| Tulisanmu            | Carousel geser berisi catatan dan cerita terbaru, dengan tombol panah dan bilah progres.                                                                                            |
| Cerita hari ini      | Tombol "Rangkum hariku" dan "Tinjauan minggu".                                                                                                                                      |
| Statistik            | Hari menulis berturut-turut, tulisan tersimpan, kata ditulis, agenda 7 hari ke depan.                                                                                               |

![Beranda bagian bawah: agenda, tulisan, cerita hari ini, dan statistik](docs/dokumentasi/07-beranda-bawah.jpg)

<sub>Gambar 5. Beranda bagian bawah: agenda, tulisan, cerita hari ini, dan statistik</sub>

## 6. Tulis Cepat dan Pencarian

Tulis Cepat adalah fitur pembeda utama Lembar. Pengguna cukup menulis satu kalimat biasa dan Lembar mengenali maksudnya. Sebelum disimpan, pratinjau menunjukkan hasil yang dikenali sehingga bisa diperbaiki dulu.

![Pratinjau Tulis Cepat: jenis, judul, tanggal, jam, pengingat, kategori](docs/dokumentasi/08-tulis-cepat.jpg)

<sub>Gambar 6. Pratinjau Tulis Cepat: jenis, judul, tanggal, jam, pengingat, kategori</sub>

### 6.1 Yang dikenali

| Unsur          | Contoh kata                                                             | Hasil                                         |
|--------------------|-----------------------------------------------------------------------------|---------------------------------------------------|
| Tanggal            | hari ini, besok, lusa, jumat, senin depan, 5 desember, 3/12                 | Tanggal agenda atau tenggat tugas                 |
| Jam                | jam 3 sore, pukul 09.30, 15:00, setengah 8 malam                            | Jam mulai (pagi, siang, sore, malam dikenali)     |
| Rentang dan durasi | 10.30 sampai 12, 15:00-16:30, 1 jam, 45 menit                               | Jam selesai                                       |
| Pengulangan        | setiap hari, setiap hari kerja, setiap senin, setiap minggu, tiap tanggal 1 | Agenda berulang                                   |
| Tenggat            | deadline jumat, tenggat besok, sebelum 5 desember, paling lambat            | Tugas dengan tenggat                              |
| Pengingat          | ingatkan 30 menit, ingatkan 1 jam                                           | Waktu pengingat                                   |
| Peserta            | alamat email di dalam kalimat                                               | Peserta undangan                                  |
| Kategori           | penting (Prioritas), pribadi (Personal)                                     | Kategori agenda atau prioritas Tinggi untuk tugas |
| Jenis              | awalan "tugas ..." atau "catat ...:"                                        | Tugas atau catatan                                |

### 6.2 Contoh kalimat

| Ketik                                                  | Hasil                                                               |
|------------------------------------------------------------|-------------------------------------------------------------------------|
| rapat tim besok jam 3 sore 1 jam ingatkan 30 menit penting | Jadwal besok 15:00 sampai 16:00, pengingat 30 menit, kategori Prioritas |
| meeting mingguan setiap senin jam 9                        | Jadwal berulang setiap Senin 09:00 sampai 10:00                         |
| laporan ads tiap tanggal 1 jam 10                          | Jadwal berulang setiap tanggal 1 pukul 10:00                            |
| ketemu klien jumat depan 10.30 sampai 12 klien@email.com   | Jadwal Jumat minggu depan 10:30 sampai 12:00 dengan 1 peserta           |
| tugas kirim proposal deadline jumat penting                | Tugas "Kirim proposal", tenggat Jumat, prioritas Tinggi                 |
| catat ide konten: behind the scene proses jahit            | Catatan berjudul "Ide konten" berisi teks setelah titik dua             |

### 6.3 Ctrl/Cmd + K: Tulis cepat dan cari

Tekan **Ctrl + K** (atau **Cmd + K** di Mac) di halaman mana pun, atau pilih "Tulis cepat" dari tombol tambah. Sheet yang terbuka punya dua fungsi sekaligus:

- Menulis cepat seperti di Beranda (Enter untuk menyimpan).
- Mencari di semua jadwal, tugas, catatan, dan cerita. Hasil muncul setelah 2 huruf. Klik hasil untuk langsung membuka jadwal, tugas, atau editor tulisannya.

![Sheet Tulis cepat dan cari dengan hasil pencarian](docs/dokumentasi/09-cari.jpg)

<sub>Gambar 7. Sheet Tulis cepat dan cari dengan hasil pencarian</sub>

### 6.4 Input suara

Di browser Chrome dan Edge, kolom Tulis Cepat punya tombol **mikrofon**. Klik, lalu ucapkan kalimat seperti "ingatkan saya telepon klien besok jam 10". Teks muncul langsung di kolom beserta pratinjaunya, lalu tekan Simpan. Bahasa pengenalan: Indonesia. Browser akan meminta izin mikrofon pada pemakaian pertama.

## 7. Jadwal

Halaman Jadwal menampilkan satu hari dalam bentuk timeline, dengan panel Waktu kosong dan Tugas di sampingnya.

![Halaman Jadwal: pita minggu, timeline, Waktu kosong, dan Tugas](docs/dokumentasi/10-jadwal.jpg)

<sub>Gambar 8. Halaman Jadwal: pita minggu, timeline, Waktu kosong, dan Tugas</sub>

### 7.1 Bagian halaman

| Bagian    | Fungsi                                                                                                                                         |
|---------------|----------------------------------------------------------------------------------------------------------------------------------------------------|
| Pita minggu   | Tujuh hari dengan titik penanda bila ada agenda. Panah kiri dan kanan untuk berpindah minggu. Klik tanggal untuk melihat harinya.                  |
| Timeline      | Agenda urut jam. Setiap baris menampilkan jam, judul, rentang waktu, kategori (warna garis), label berulang, jumlah pengingat, dan jumlah peserta. |
| Aksi di baris | Lingkaran untuk tandai selesai, pensil untuk edit, tempat sampah untuk hapus. Blok fokus hari ini punya tombol putar untuk memulai timer fokus.    |
| Waktu salat   | Bila diaktifkan, baris waktu salat ikut tampil di timeline dengan warna hijau toska.                                                               |
| Tombol Google | Muncul bila Google Calendar tersambung, menampilkan jam sinkron terakhir. Klik untuk sinkron sekarang.                                             |

### 7.2 Form tambah dan edit jadwal

Klik "Tambah jadwal" atau klik judul agenda untuk membuka form.

![Form jadwal dengan pilihan Ulangi, kategori, pengingat, dan peserta](docs/dokumentasi/11-form-jadwal.jpg)

<sub>Gambar 9. Form jadwal dengan pilihan Ulangi, kategori, pengingat, dan peserta</sub>

| Isian               | Keterangan                                                                                   |
|-------------------------|--------------------------------------------------------------------------------------------------|
| Judul                   | Nama agenda                                                                                      |
| Tanggal (Mulai tanggal) | Untuk agenda berulang, ini tanggal kejadian pertama                                              |
| Mulai dan Selesai       | Jam selesai harus setelah jam mulai                                                              |
| Peringatan bentrok      | Bila waktu salat aktif dan agenda menabrak waktu salat, muncul peringatan kuning                 |
| Ulangi                  | Tidak berulang, Setiap hari, Setiap hari kerja (Senin sampai Jumat), Setiap minggu, Setiap bulan |
| Sampai (opsional)       | Tanggal terakhir pengulangan. Kosongkan bila tanpa batas                                         |
| Kategori                | Kerja, Prioritas, Personal, Lainnya (menentukan warna)                                           |
| Pengingat               | Saat mulai, 5 menit, 10 menit, 30 menit, 1 jam, 1 hari sebelumnya (boleh lebih dari satu)        |
| Peserta                 | Tambah email peserta. Bisa banyak sekaligus dipisah koma. Opsi kirim undangan email ke peserta   |
| Tombol hapus            | Untuk agenda berulang tersedia "Hapus tanggal ini" dan "Hapus semua"                             |

### 7.3 Agenda berulang

- Satu agenda menyimpan aturan ulang, lalu Lembar menampilkannya di setiap tanggal yang cocok.
- Centang selesai berlaku **per tanggal**. Menyelesaikan rapat Senin ini tidak mengubah rapat Senin depan.
- Tombol hapus di baris agenda berulang hanya menghapus tanggal itu (klik dua kali). Untuk menghapus seluruh rangkaian, buka agendanya lalu pilih "Hapus semua".
- Mengedit agenda berulang mengubah seluruh rangkaian.
- Pengingat dan push notification berlaku untuk setiap kejadian.

### 7.4 Peserta dan undangan email

Bila peserta ditambahkan dan pengguna login, Lembar mengirim email undangan lewat Edge Function send-invites (layanan Resend). Email berisi detail agenda dan lampiran kalender (.ics) sehingga peserta bisa menekan "Tambahkan ke kalender" di Gmail, Outlook, atau Apple Calendar.

- Mengubah waktu agenda mengirim pembaruan ke peserta.
- Menghapus peserta atau agenda mengirim pembatalan.
- Pengirim email bisa ke siapa saja setelah domain diverifikasi di Resend. Sebelum itu, Resend hanya mengirim ke email pemilik akun Resend.

### 7.5 Isi Waktu Kosong

Panel **Waktu kosong** mencari celah minimal 30 menit di jam kerja (bawaan 08:00 sampai 17:00, bisa diubah di Pengaturan). Waktu salat ikut dihindari bila diaktifkan.

1.  Klik **Isi dengan tugas**. Lembar mengambil tugas yang belum selesai, urut dari yang lewat tenggat, tenggat terdekat, lalu prioritas.
2.  Durasi dibaca dari nama tugas, misalnya "(30m)", "(1j)", "(2 jam)". Tanpa durasi dianggap 45 menit. Ada jeda 10 menit antar blok.
3.  Usulan penempatan tampil lebih dulu. Klik **Masukkan ke jadwal** untuk menyimpan, atau **Batal**.
4.  Blok yang dibuat bernama "Fokus: nama tugas" dan terhubung ke tugasnya. Menandai blok selesai otomatis menyelesaikan tugas, dan sebaliknya.

![Usulan penempatan tugas di waktu kosong](docs/dokumentasi/12-waktu-kosong.jpg)

<sub>Gambar 10. Usulan penempatan tugas di waktu kosong</sub>

### 7.6 Timer fokus

Blok fokus hari ini punya tombol **putar**. Timer berjalan sesuai durasi blok dan tampil sebagai pil melayang di semua halaman, lengkap dengan lingkaran progres, tombol jeda, selesai, dan hentikan. Saat waktu habis, muncul notifikasi yang menanyakan apakah agenda ditandai selesai atau ditunda 10 menit.

![Timer fokus melayang di bawah layar](docs/dokumentasi/13-timer-fokus.jpg)

<sub>Gambar 11. Timer fokus melayang di bawah layar</sub>

## 8. Tugas

Daftar tugas ada di halaman Jadwal dan bisa juga dibuka di panel Multitasking. Tugas bisa ditambah dari kolom tugas, dari Tulis Cepat, atau dari hasil scan.

### 8.1 Isi setiap tugas

| Isian  | Keterangan                                                                        |
|------------|---------------------------------------------------------------------------------------|
| Nama tugas | Boleh diberi durasi di akhir, misal "(30m)" atau "(1j)", untuk fitur Isi Waktu Kosong |
| Tenggat    | Tanggal batas. Tampil sebagai "Hari ini", "Besok", nama hari, atau "Lewat 2 hari"     |
| Prioritas  | Tanpa, Tinggi (oranye), Sedang (kuning), Rendah (biru)                                |
| Sub-tugas  | Daftar langkah kecil dengan centang sendiri. Progres tampil sebagai angka, misal 1/3  |

![Form ubah tugas: tenggat, prioritas, dan sub-tugas](docs/dokumentasi/14-form-tugas.jpg)

<sub>Gambar 12. Form ubah tugas: tenggat, prioritas, dan sub-tugas</sub>

### 8.2 Perilaku

- Klik nama tugas untuk membuka form ubah tugas.
- Urutan otomatis: belum selesai di atas, lalu lewat tenggat, tenggat terdekat, prioritas, dan terbaru.
- Tugas lewat tenggat tampil merah, dan Beranda menampilkan jumlahnya.
- Bila semua sub-tugas dicentang, tugas otomatis ditandai selesai.
- Kolom tambah tugas juga memahami bahasa sehari-hari, misal "kirim proposal deadline jumat penting (1j)".

## 9. Catatan dan Cerita

**Catatan** untuk hal singkat (ide, notulen, daftar). **Cerita** untuk tulisan panjang dengan editor bergaya buku (huruf serif). Keduanya punya kolom pencarian dan tersimpan otomatis setiap kali mengetik.

![Halaman Catatan dengan kartu dan pencarian](docs/dokumentasi/15-catatan.jpg)

<sub>Gambar 13. Halaman Catatan dengan kartu dan pencarian</sub>

![Editor layar penuh, tersimpan otomatis](docs/dokumentasi/16-editor.jpg)

<sub>Gambar 14. Editor layar penuh, tersimpan otomatis</sub>

- Editor menampilkan jumlah kata dan status "tersimpan". Tombol Selesai atau Esc untuk menutup.
- Catatan dari hasil scan diberi label "Hasil scan".
- Setiap kali menulis, hari itu tercatat untuk hitungan **hari menulis berturut-turut** di Beranda.

![Halaman Cerita](docs/dokumentasi/17-cerita.jpg)

<sub>Gambar 15. Halaman Cerita</sub>

## 10. Jurnal Otomatis

### 10.1 Cerita Hari Ini

Tombol **Rangkum hariku** di Beranda menyusun draf cerita dari aktivitas hari itu: agenda yang selesai dan belum, tugas yang selesai hari ini, catatan yang ditulis, ditambah pertanyaan refleksi. Draf langsung dibuka di editor cerita untuk dilengkapi. Kartu ini menyarankan dipakai setelah pukul 15:00.

### 10.2 Hari menulis berturut-turut

Statistik di Beranda menghitung berapa hari berturut-turut pengguna menulis catatan atau cerita. Kartu diberi bingkai bila hari ini sudah menulis. Riwayatnya tersinkron antar perangkat.

### 10.3 Tinjauan Mingguan

Tinjauan merangkum minggu lalu (Senin sampai Minggu). Kartunya muncul di Beranda pada awal minggu bila ada aktivitas, dan setiap Senin pagi ada notifikasi "Tinjauan minggu lalu siap". Bisa juga dibuka kapan saja dari tombol "Tinjauan minggu".

![Tinjauan minggu lalu dengan saran untuk minggu ini](docs/dokumentasi/18-tinjauan.jpg)

<sub>Gambar 16. Tinjauan minggu lalu dengan saran untuk minggu ini</sub>

| Isi tinjauan | Keterangan                                                                        |
|------------------|---------------------------------------------------------------------------------------|
| Agenda           | Jumlah selesai dari total, dan hari tersibuk                                          |
| Tugas beres      | Jumlah tugas yang diselesaikan minggu itu                                             |
| Hari menulis     | Berapa hari dari 7 pengguna menulis                                                   |
| Kata ditulis     | Total kata di catatan dan cerita yang diubah minggu itu                               |
| Tugas tertunda   | Tugas yang menunggu lebih dari seminggu                                               |
| Saran            | Saran otomatis, misal tugas lewat tenggat, terlalu banyak rapat, belum ada blok fokus |

Tombol **Simpan sebagai cerita dan tulis rencana** menyimpan tinjauan sebagai cerita, lengkap dengan tempat menulis tiga target minggu ini.

## 11. Scan Tulisan Tangan

Halaman Scan mengubah foto tulisan tangan (catatan rapat, coretan di buku) menjadi teks rapi.

![Halaman Scan Tulisan](docs/dokumentasi/19-scan.jpg)

<sub>Gambar 17. Halaman Scan Tulisan</sub>

1.  Klik **Ambil foto atau pilih gambar**. Di HP, kamera bisa langsung dipakai.
2.  Klik tombol proses. Foto dikirim ke server.js yang memakai AI Claude Vision untuk membaca tulisan.
3.  Hasil berisi judul, teks rapi, poin-poin penting (yang prioritas diberi label), dan agenda yang terdeteksi bila ada tanggal atau jam.
4.  Simpan hasil sebagai catatan, tambahkan agenda yang terdeteksi ke jadwal, atau klik **Jadikan tugas** pada tiap poin. Tombol **Semua jadi tugas** memasukkan semua poin sekaligus.

> **Catatan:** Scan membutuhkan server.js berjalan dengan ANTHROPIC_API_KEY. Bila server tidak tersedia (misalnya versi Netlify tanpa server), Lembar menampilkan contoh hasil (mode demo) agar alurnya tetap bisa dicoba.

## 12. Multitasking

Halaman Multitasking menampilkan 1, 2, atau 3 panel berdampingan. Isi setiap panel dipilih dari daftar: Agenda hari ini, Tugas, Catatan cepat, Editor cerita, dan Timer fokus (Pomodoro). Di HP, panel bisa digeser ke samping dengan tombol panah dan bilah progres.

![Multitasking dengan 3 panel](docs/dokumentasi/20-multitasking.jpg)

<sub>Gambar 18. Multitasking dengan 3 panel</sub>

## 13. Pengaturan

Semua pengaturan tersimpan otomatis dan, bila login, ikut tersinkron ke perangkat lain.

![Halaman Pengaturan](docs/dokumentasi/21-pengaturan.jpg)

<sub>Gambar 19. Halaman Pengaturan</sub>

### 13.1 Akun

Nama tampilan, email, mode (cloud atau tamu), status sinkron, dan tombol keluar.

![Bagian Akun](docs/dokumentasi/22-pengaturan-akun.jpg)

<sub>Gambar 20. Bagian Akun</sub>

### 13.2 Pengingat dan notifikasi

| Pengaturan      | Keterangan                                                        |
|---------------------|-----------------------------------------------------------------------|
| Aktifkan notifikasi | Meminta izin notifikasi browser dan mendaftarkan perangkat untuk push |
| Pengingat bawaan    | Pengingat yang otomatis terpilih saat membuat jadwal baru             |
| Rangkuman pagi      | Notifikasi daftar agenda hari ini pada jam pilihan                    |
| Agenda terlambat    | Mengingatkan bila agenda belum dicentang setelah lewat waktunya       |
| Kirim tes           | Mengirim notifikasi uji coba                                          |

![Bagian Pengingat dan notifikasi](docs/dokumentasi/23-pengaturan-notifikasi.jpg)

<sub>Gambar 21. Bagian Pengingat dan notifikasi</sub>

### 13.3 Google Calendar

Lihat Bab 14 untuk cara kerja lengkap. Bagian ini berisi tombol **Sambungkan Google Calendar**, status terhubung, pilihan "Kirim agenda Lembar ke Google Calendar", tombol **Sinkronkan sekarang**, dan **Putuskan**.

![Bagian Google Calendar sebelum tersambung](docs/dokumentasi/24-pengaturan-google-calendar.jpg)

<sub>Gambar 22. Bagian Google Calendar sebelum tersambung</sub>

### 13.4 Jam kerja dan waktu salat

- Jam mulai dan selesai kerja dipakai fitur Waktu Kosong.
- Tampilkan waktu salat (bawaan mati): pilih kota dari 16 kota besar. Waktu salat tampil di timeline, dihindari saat mengisi waktu kosong, dan memberi peringatan bila agenda bertabrakan.
- Ingatkan saat masuk waktu salat: notifikasi di setiap waktu salat.
- Perhitungan memakai standar Kemenag (Subuh 20 derajat, Isya 18 derajat). Bisa berbeda 1 sampai 2 menit dari jadwal masjid setempat.

![Bagian Jam kerja dan waktu salat](docs/dokumentasi/25-pengaturan-jam-kerja-salat.jpg)

<sub>Gambar 23. Bagian Jam kerja dan waktu salat</sub>

### 13.5 Foto latar dan efek kedalaman

Pengguna bisa memasang foto sendiri sebagai latar. Atur posisi (geser kiri kanan, atas bawah), perbesar, dan redupkan. **Efek kedalaman** memisahkan objek (orang) dari latar memakai MediaPipe di browser, lalu menaruh jam Beranda di antara keduanya seperti layar kunci iPhone. Opsi "Pakai di semua halaman" menjadikan foto latar seluruh aplikasi. Foto tersimpan di perangkat (IndexedDB) dan, bila login, di Supabase Storage.

![Bagian Foto latar](docs/dokumentasi/26-pengaturan-foto-latar.jpg)

<sub>Gambar 24. Bagian Foto latar</sub>

### 13.6 Latar dan tema

| Tema      | Keterangan                          |
|---------------|-----------------------------------------|
| Otomatis      | Mengikuti mode terang atau gelap sistem |
| Krem (bawaan) | Krem, blush, dan biru keabuan           |
| Langit        | Biru langit dan putih                   |
| Gelap         | Nyaman di malam hari                    |
| Kertas        | Hangat untuk menulis                    |
| Senja         | Jingga hangat                           |
| Aurora        | Gelap penuh warna                       |

### 13.7 Liquid Glass

Pilih **Clear** (bening) atau **Tinted** (berwarna) dan atur tingkat opasitas dengan slider. Kotak pratinjau kaca bereaksi terhadap gerakan kursor.

![Bagian Liquid Glass](docs/dokumentasi/27-pengaturan-liquid-glass.jpg)

<sub>Gambar 25. Bagian Liquid Glass</sub>

### 13.8 Warna aksen

Biru keabuan (bawaan), Langit, Sage, Teal, atau Dari foto (warna diambil dari foto latar). Warna ungu sengaja tidak dipakai di seluruh aplikasi.

### 13.9 Gerak dan animasi

- Smooth scroll: gulir halus dengan Lenis.
- Kurangi gerakan: mematikan animasi besar. Otomatis aktif bila sistem operasi meminta gerakan dikurangi.

### 13.10 Profil dan data

Ubah nama panggilan, ekspor seluruh data ke file JSON, salin data, dan hapus data di perangkat ini.

## 14. Sinkron Google Calendar

Lembar tersambung dua arah dengan kalender utama (primary) di Google Calendar akun pengguna.

| Arah         | Yang terjadi                                                                                                                                                                                             |
|------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Google ke Lembar | Agenda dari 2 minggu lalu sampai 3 bulan ke depan tampil di Lembar dengan label biru "Google". Agenda seharian tampil sebagai "Seharian". Agenda ini tidak dihitung saat mencari waktu kosong bila seharian. |
| Lembar ke Google | Agenda yang dibuat di Lembar dikirim ke Google Calendar, termasuk aturan ulang (RRULE) dan tanggal yang dilewati. Bisa dimatikan lewat pilihan "Kirim agenda Lembar ke Google Calendar".                     |
| Edit dari Lembar | Mengubah judul atau waktu agenda Google dari Lembar langsung dikirim ke Google.                                                                                                                              |
| Hapus            | Menghapus agenda Google dari Lembar ikut menghapusnya di Google (konfirmasi dua klik). Menghapus agenda Lembar yang sudah dikirim ikut menghapus salinannya di Google.                                       |
| Edit dari Google | Perubahan judul atau waktu pada agenda Lembar yang dilakukan di Google ikut terbawa ke Lembar (untuk agenda sekali jalan).                                                                                   |

### 14.1 Cara kerja izin

- **Akun cloud**: saat menyambungkan, Google memberi kode izin. Edge Function google-calendar menukarnya dengan refresh token dan menyimpannya di tabel google_tokens yang tidak bisa dibaca browser. Setiap kali perlu, aplikasi meminta access token baru ke fungsi ini. Hasilnya sinkron otomatis tanpa login ulang.
- **Mode tamu**: izin Google berlaku sekitar 1 jam. Setelah itu pengguna perlu klik "Sinkronkan sekarang" lagi.
- Sinkron otomatis berjalan setiap 5 menit selama aplikasi terbuka, saat aplikasi dibuka kembali, saat kembali online, dan sekitar 2,5 detik setelah agenda Lembar diubah.
- Putuskan: mencabut izin di Google, menghapus salinan agenda Google dari Lembar. Agenda milik Lembar tetap ada.

## 15. Sistem Pengingat dan Notifikasi

Lembar memakai dua jalur agar pengingat tetap sampai.

| Jalur | Kapan berjalan                     | Cara kerja                                                                                                                                                                                     |
|-----------|----------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Lokal     | Saat Lembar terbuka di browser         | Setiap 15 detik aplikasi memeriksa agenda hari kemarin sampai lusa. Bila waktunya tiba, muncul kartu pengingat di layar, bunyi singkat, dan notifikasi sistem.                                     |
| Push      | Saat aplikasi tertutup, termasuk di HP | Supabase pg_cron memanggil Edge Function send-reminders setiap menit. Fungsi ini mencari pengingat yang jatuh tempo (termasuk agenda berulang) dan mengirim Web Push ke semua perangkat terdaftar. |

### 15.1 Jenis notifikasi

| Notifikasi      | Pemicu                                                                 |
|---------------------|----------------------------------------------------------------------------|
| Pengingat agenda    | Sesuai pilihan pengingat tiap agenda (saat mulai sampai 1 hari sebelumnya) |
| Tunda               | Tombol Tunda 10 menit di kartu atau notifikasi                             |
| Agenda terlambat    | Agenda belum dicentang hingga 60 menit setelah selesai                     |
| Rangkuman pagi      | Jam rangkuman pagi (bawaan 07:00)                                          |
| Tinjauan mingguan   | Senin, 5 menit setelah jam rangkuman pagi                                  |
| Waktu salat         | Saat masuk waktu salat (bila diaktifkan)                                   |
| Timer fokus selesai | Saat timer blok fokus habis                                                |

### 15.2 Agar notifikasi sampai di HP

- Android: buka Lembar di Chrome, pilih "Tambahkan ke layar utama", lalu aktifkan notifikasi dari Pengaturan Lembar.
- iPhone (iOS 16.4 ke atas): buka di Safari, Bagikan, "Tambah ke Layar Utama", buka Lembar dari ikon itu, lalu aktifkan notifikasi.
- Notifikasi punya tombol Selesai dan Tunda 10 menit yang bekerja langsung dari notifikasi.

## 16. Offline dan PWA

- Service worker (public/sw.js) menyimpan salinan halaman dan file aplikasi setelah dibuka sekali saat online.
- Saat offline, Lembar tetap terbuka dari salinan, dan semua data tetap bisa dibaca dan diubah karena tersimpan di perangkat.
- Pita "Offline. Data tetap tersimpan dan akan disinkronkan saat online." muncul di atas layar. Begitu online, sinkron ke Supabase dan Google berjalan otomatis.
- File manifest membuat Lembar bisa dipasang di layar utama HP dan laptop dengan ikon dan warna sendiri.

## 17. Database dan Keamanan

### 17.1 Tabel

| Tabel          | Isi utama                                                                                                                                            |
|--------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------|
| profiles           | Nama tampilan, pengaturan (JSON), zona waktu, foto latar                                                                                                 |
| events             | Jadwal: judul, tanggal, jam, kategori, selesai, pengingat, peserta, aturan ulang (repeat), tanggal selesai dan dilewati, tunda, tugas terkait, ID Google |
| tasks              | Tugas: teks, selesai, tenggat, prioritas, sub-tugas, waktu selesai                                                                                       |
| notes, stories     | Judul dan isi tulisan                                                                                                                                    |
| push_subscriptions | Perangkat yang terdaftar untuk push notification                                                                                                         |
| reminder_log       | Catatan pengingat yang sudah terkirim agar tidak dobel                                                                                                   |
| google_tokens      | Refresh token Google Calendar, hanya bisa diakses Edge Function                                                                                          |

### 17.2 Migrasi SQL

| File                     | Isi                                                           |
|------------------------------|-------------------------------------------------------------------|
| 001_schema.sql               | Tabel inti, Row Level Security, trigger profil, bucket wallpapers |
| 002_attendees.sql            | Peserta dan nomor urut undangan                                   |
| 003_reminders.sql            | Tunda, push_subscriptions, reminder_log, jadwal pg_cron           |
| 004_focus_blocks.sql         | Kolom task_id untuk blok fokus                                    |
| 005_recurring_tasks_gcal.sql | Agenda berulang, kolom tugas baru, google_tokens                  |

> **Catatan:** Semua file migrasi harus dijalankan berurutan di Supabase > SQL Editor. Bila 005 belum dijalankan, sinkron cloud berhenti dan Lembar menampilkan pesan untuk menjalankannya.

### 17.3 Keamanan

- **Row Level Security** aktif di semua tabel: setiap pengguna hanya bisa membaca dan mengubah datanya sendiri.
- Kunci yang tertanam di aplikasi hanya kunci publik (publishable/anon key). Kunci rahasia (service role, Resend, VAPID private, Google client secret, Anthropic) hanya disimpan di Supabase Secrets atau server.
- File .env dan client_secret\*.json dikecualikan dari Git lewat .gitignore dan tidak boleh diunggah ke Netlify.
- Bila kunci rahasia pernah terlihat publik (misal di screenshot), segera buat yang baru di layanan terkait.

## 18. Instalasi, Konfigurasi, dan Deploy

### 18.1 Variabel lingkungan (.env)

| Variabel           | Fungsi                           | Wajib             |
|------------------------|--------------------------------------|-----------------------|
| VITE_SUPABASE_URL      | Alamat project Supabase              | Ya, untuk login cloud |
| VITE_SUPABASE_ANON_KEY | Kunci publik Supabase                | Ya, untuk login cloud |
| VITE_VAPID_PUBLIC_KEY  | Kunci publik push notification       | Untuk push            |
| VITE_GOOGLE_CLIENT_ID  | Client ID OAuth Google               | Untuk Google Calendar |
| ANTHROPIC_API_KEY      | Kunci AI untuk scan (server.js saja) | Untuk scan            |

### 18.2 Secrets di Supabase (Edge Functions)

| Secret                                                      | Dipakai oleh |
|-----------------------------------------------------------------|------------------|
| RESEND_API_KEY, INVITE_FROM                                     | send-invites     |
| VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET | send-reminders   |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET                          | google-calendar  |

### 18.3 Menjalankan di laptop

1.  Buka terminal (Anaconda Prompt) di folder proyek.
2.  Jalankan npm install (wajib setiap kali mengekstrak versi baru).
3.  Jalankan npm run dev, lalu buka http://localhost:5173.
4.  Untuk scan, jalankan juga node server.js di terminal lain.

### 18.4 Deploy manual ke Netlify

1.  Pastikan file .env terisi.
2.  Jalankan npm run build. Hasilnya folder dist.
3.  Di Netlify, buka Deploys, lalu seret **folder dist saja** ke kotak upload.

### 18.5 Deploy otomatis lewat GitHub (disarankan)

1.  Buat repository Private di GitHub, lalu unggah proyek lewat GitHub Desktop.
2.  Di Netlify: Project configuration > Build & deploy > Continuous deployment > Link repository.
3.  Isi variabel VITE\_\* di Project configuration > Environment variables.
4.  Setiap Push dari GitHub Desktop, Netlify membangun dan menayangkan versi baru otomatis dalam 1 sampai 2 menit.

### 18.6 Pengaturan Supabase Auth

- Authentication > URL Configuration: Site URL https://dailly-schedule.netlify.app, Redirect URLs https://dailly-schedule.netlify.app/\*\* dan http://localhost:5173/\*\*.
- Authentication > Providers > Google: isi Client ID dan Client Secret dari Google Cloud.

### 18.7 Pengaturan Google Cloud untuk Calendar

1.  Aktifkan Google Calendar API di APIs & Services > Library.
2.  Tambahkan scope calendar.events, openid, dan email di Google Auth Platform > Data Access.
3.  Ubah status aplikasi menjadi In production di Audience. Mode Testing membuat izin kedaluwarsa setiap 7 hari.
4.  Tambahkan https://dailly-schedule.netlify.app dan http://localhost:5173 di Authorized JavaScript origins pada OAuth client.
5.  Pasang Edge Function google-calendar dan secrets-nya, lalu sambungkan dari Pengaturan Lembar.

## 19. Masalah Umum dan Solusinya

| Gejala                                           | Penyebab                                           | Solusi                                                                                                                |
|------------------------------------------------------|--------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------|
| Failed to resolve import "adhan" (atau pustaka lain) | Pustaka baru belum terpasang                           | Jalankan npm install, lalu npm run dev lagi                                                                               |
| Kotak kuning "Login cloud belum aktif" di Netlify    | Isi .env tidak ikut saat build                         | Build ulang dengan .env terisi lalu upload folder dist, atau isi Environment variables di Netlify bila deploy dari GitHub |
| Login Google kembali ke localhost                    | Alamat Netlify belum didaftarkan                       | Isi Site URL dan Redirect URLs di Supabase Auth                                                                           |
| Undangan email tidak sampai                          | Secrets Resend atau domain belum siap                  | Set RESEND_API_KEY dan INVITE_FROM, deploy send-invites, verifikasi domain di Resend                                      |
| Notifikasi tidak muncul di HP                        | Izin belum diberikan atau push belum disiapkan         | Pasang Lembar ke layar utama, aktifkan notifikasi, pastikan VAPID dan send-reminders sudah dipasang                       |
| Pesan "Database perlu diperbarui"                    | Migrasi 005 belum dijalankan                           | Jalankan 005_recurring_tasks_gcal.sql di SQL Editor                                                                       |
| Bagian Google Calendar meminta VITE_GOOGLE_CLIENT_ID | Client ID belum diisi saat build                       | Isi VITE_GOOGLE_CLIENT_ID lalu build ulang                                                                                |
| Google meminta sambung ulang setiap minggu           | Aplikasi Google masih mode Testing                     | Ubah ke In production di Google Auth Platform > Audience                                                                 |
| Input suara tidak ada                                | Browser tidak mendukung                                | Pakai Chrome atau Edge                                                                                                    |
| Scan gagal                                           | server.js tidak berjalan atau ANTHROPIC_API_KEY kosong | Jalankan node server.js dengan kunci terisi                                                                               |

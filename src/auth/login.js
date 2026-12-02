// Halaman login: masuk, daftar, magic link, Google, lupa password, mode tamu.
import './login.css';
import gsap from 'gsap';
import { animate } from 'motion';
import { hasSupabase } from '../db/supabase.js';
import { auth, authError, enterGuest, getAuthState, onAuthChange, PAGES } from './session.js';
import { applyTheme, savedSettings } from '../shared/theme.js';
import { icon } from '../shared/icons.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#auth-view');
let mode = new URLSearchParams(location.search).get('mode') === 'reset' ? 'reset' : 'signin';
let sentTo = '';

applyTheme(savedSettings());

const GOOGLE = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

const field = (id, label, type, attrs = '') => `
  <label class="field" for="${id}"><span>${label}</span>
    <div class="input-wrap">
      <input class="input" id="${id}" name="${id}" type="${type}" ${attrs}>
      ${type === 'password' ? `<button type="button" class="pw-toggle" data-toggle-pw="${id}" aria-label="Tampilkan password">${icon('focus', 18)}</button>` : ''}
    </div>
  </label>`;

const notice = hasSupabase ? '' : `
  <div class="notice-box" role="note">
    <b>Login cloud belum aktif</b>
    <span>Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di file <code>.env</code>. Sementara itu, pakai mode tamu (data tersimpan di perangkat ini).</span>
  </div>`;

const off = hasSupabase ? '' : 'disabled';

const VIEWS = {
  signin: () => `
    <div class="auth-head">
      <h2>Selamat datang kembali</h2>
      <p class="muted">Masuk untuk melanjutkan jadwal dan tulisanmu.</p>
    </div>
    <div class="segmented glass auth-tabs" role="tablist" aria-label="Pilih">
      <button class="seg on" role="tab" aria-selected="true" data-go="signin">Masuk</button>
      <button class="seg" role="tab" aria-selected="false" data-go="signup">Daftar</button>
    </div>
    ${notice}
    <form class="auth-form" data-form="signin" novalidate>
      ${field('email', 'Email', 'email', `autocomplete="email" required placeholder="nama@email.com" ${off}`)}
      ${field('password', 'Password', 'password', `autocomplete="current-password" required minlength="8" placeholder="Minimal 8 karakter" ${off}`)}
      <div class="row-between"><span></span><button type="button" class="link" data-go="forgot" ${off}>Lupa password?</button></div>
      <p class="form-msg" role="alert" aria-live="assertive"></p>
      <button class="btn block pressable" type="submit" ${off}>Masuk</button>
    </form>
    <div class="divider"><span>atau</span></div>
    <div class="alt-actions">
      <button class="btn btn-glass block pressable" data-action="google" ${off}>${GOOGLE}Lanjutkan dengan Google</button>
      <button class="btn btn-glass block pressable" data-go="magic" ${off}>${icon('sparkle', 18)}Masuk lewat link email</button>
    </div>
    <button class="guest-link pressable" data-action="guest">Coba tanpa akun <small>Data tersimpan di perangkat ini saja</small></button>`,

  signup: () => `
    <div class="auth-head">
      <h2>Buat akun</h2>
      <p class="muted">Gratis. Data tersinkron di semua perangkatmu.</p>
    </div>
    <div class="segmented glass auth-tabs" role="tablist" aria-label="Pilih">
      <button class="seg" role="tab" aria-selected="false" data-go="signin">Masuk</button>
      <button class="seg on" role="tab" aria-selected="true" data-go="signup">Daftar</button>
    </div>
    ${notice}
    <form class="auth-form" data-form="signup" novalidate>
      ${field('name', 'Nama panggilan', 'text', `autocomplete="nickname" required maxlength="30" placeholder="Contoh: Jali" ${off}`)}
      ${field('email', 'Email', 'email', `autocomplete="email" required placeholder="nama@email.com" ${off}`)}
      ${field('password', 'Password', 'password', `autocomplete="new-password" required minlength="8" placeholder="Minimal 8 karakter" ${off}`)}
      <div class="pw-meter" aria-hidden="true"><span></span></div>
      <p class="form-msg" role="alert" aria-live="assertive"></p>
      <button class="btn block pressable" type="submit" ${off}>Daftar</button>
    </form>
    <div class="divider"><span>atau</span></div>
    <button class="btn btn-glass block pressable" data-action="google" ${off}>${GOOGLE}Daftar dengan Google</button>
    <p class="fine muted">Dengan mendaftar, data jadwal dan tulisanmu disimpan aman dan hanya bisa diakses oleh akunmu.</p>`,

  magic: () => `
    <button class="back pressable" data-go="signin">${icon('back', 18)}Kembali</button>
    <div class="auth-head">
      <h2>Masuk lewat link</h2>
      <p class="muted">Kami kirim link ke email Anda. Klik link itu untuk langsung masuk, tanpa password.</p>
    </div>
    <form class="auth-form" data-form="magic" novalidate>
      ${field('email', 'Email', 'email', 'autocomplete="email" required placeholder="nama@email.com"')}
      <p class="form-msg" role="alert" aria-live="assertive"></p>
      <button class="btn block pressable" type="submit">Kirim link</button>
    </form>`,

  forgot: () => `
    <button class="back pressable" data-go="signin">${icon('back', 18)}Kembali</button>
    <div class="auth-head">
      <h2>Lupa password</h2>
      <p class="muted">Masukkan email akun Anda. Kami kirim link untuk membuat password baru.</p>
    </div>
    <form class="auth-form" data-form="forgot" novalidate>
      ${field('email', 'Email', 'email', 'autocomplete="email" required placeholder="nama@email.com"')}
      <p class="form-msg" role="alert" aria-live="assertive"></p>
      <button class="btn block pressable" type="submit">Kirim link reset</button>
    </form>`,

  reset: () => `
    <div class="auth-head">
      <h2>Buat password baru</h2>
      <p class="muted">Gunakan minimal 8 karakter, gabungan huruf dan angka.</p>
    </div>
    <form class="auth-form" data-form="reset" novalidate>
      ${field('password', 'Password baru', 'password', 'autocomplete="new-password" required minlength="8"')}
      ${field('password2', 'Ulangi password', 'password', 'autocomplete="new-password" required minlength="8"')}
      <p class="form-msg" role="alert" aria-live="assertive"></p>
      <button class="btn block pressable" type="submit">Simpan password</button>
    </form>`,

  sent: () => `
    <div class="sent">
      <span class="bubble-orb big">${icon('check', 30)}</span>
      <h2>Cek email Anda</h2>
      <p class="muted">Kami sudah mengirim link ke <b>${esc(sentTo)}</b>. Buka email itu di perangkat ini, lalu klik linknya.</p>
      <p class="fine muted">Tidak ada di kotak masuk? Cek folder Spam atau Promosi.</p>
      <button class="btn btn-glass pressable" data-go="signin">${icon('back', 18)}Kembali ke halaman masuk</button>
    </div>`,
};

function render(next, animateIn = true) {
  mode = next;
  view.innerHTML = VIEWS[mode]();
  if (animateIn && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    animate(view, { opacity: [0, 1], y: [12, 0] }, { duration: 0.35, ease: [0.22, 1, 0.36, 1] });
  }
  const first = view.querySelector('input:not([disabled])');
  if (first && next !== 'signin') first.focus({ preventScroll: true });
}

const setMsg = (form, text, ok = false) => {
  const m = form.querySelector('.form-msg');
  m.textContent = text;
  m.classList.toggle('ok', ok);
  if (text && !ok) animate(form, { x: [0, -8, 8, -5, 5, 0] }, { duration: 0.4 });
};
const busy = (form, on) => {
  const b = form.querySelector('[type=submit]');
  b.disabled = on;
  b.classList.toggle('loading', on);
};
const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const goHome = () => location.replace(PAGES.home);

async function handle(form) {
  const f = Object.fromEntries(new FormData(form));
  const type = form.dataset.form;
  setMsg(form, '');
  if ('email' in f && !validEmail(f.email.trim())) return setMsg(form, 'Format email belum benar.');
  if ('password' in f && f.password.length < 8) return setMsg(form, 'Password minimal 8 karakter.');
  if (type === 'signup' && !f.name.trim()) return setMsg(form, 'Isi nama panggilan.');
  if (type === 'reset' && f.password !== f.password2) return setMsg(form, 'Kedua password tidak sama.');

  busy(form, true);
  try {
    const email = (f.email || '').trim();
    if (type === 'signin') { await auth.signIn(email, f.password); goHome(); return; }
    if (type === 'signup') {
      const r = await auth.signUp(email, f.password, f.name.trim());
      if (r.needsConfirm) { sentTo = email; render('sent'); } else goHome();
      return;
    }
    if (type === 'magic') { await auth.magicLink(email); sentTo = email; render('sent'); return; }
    if (type === 'forgot') { await auth.resetPassword(email); sentTo = email; render('sent'); return; }
    if (type === 'reset') {
      await auth.updatePassword(f.password);
      setMsg(form, 'Password berhasil diganti. Mengalihkan...', true);
      setTimeout(goHome, 900);
      return;
    }
  } catch (err) {
    setMsg(form, authError(err));
  }
  busy(form, false);
}

document.addEventListener('submit', (e) => {
  const form = e.target.closest('.auth-form');
  if (!form) return;
  e.preventDefault();
  handle(form);
});

document.addEventListener('click', async (e) => {
  const go = e.target.closest('[data-go]');
  if (go && !go.disabled) { e.preventDefault(); render(go.dataset.go); return; }
  const tg = e.target.closest('[data-toggle-pw]');
  if (tg) {
    const inp = document.getElementById(tg.dataset.togglePw);
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    tg.setAttribute('aria-label', show ? 'Sembunyikan password' : 'Tampilkan password');
    tg.classList.toggle('on', show);
    return;
  }
  const act = e.target.closest('[data-action]');
  if (!act || act.disabled) return;
  if (act.dataset.action === 'guest') { enterGuest(); goHome(); }
  if (act.dataset.action === 'google') {
    try { await auth.google(); } catch (err) {
      const form = view.querySelector('.auth-form');
      if (form) setMsg(form, authError(err));
    }
  }
});

// Indikator kekuatan password saat mendaftar
document.addEventListener('input', (e) => {
  if (mode !== 'signup' || e.target.id !== 'password') return;
  const v = e.target.value;
  const score = [v.length >= 8, /[A-Z]/.test(v) && /[a-z]/.test(v), /\d/.test(v), /[^A-Za-z0-9]/.test(v), v.length >= 12].filter(Boolean).length;
  const bar = $('.pw-meter span');
  if (bar) { bar.style.width = `${(score / 5) * 100}%`; bar.dataset.level = score < 2 ? 'weak' : score < 4 ? 'ok' : 'strong'; }
});

// Efek tekan
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.pressable');
  if (!el || el.disabled) return;
  animate(el, { scale: 0.96 }, { type: 'spring', stiffness: 700, damping: 30 });
  const up = () => { animate(el, { scale: 1 }, { type: 'spring', stiffness: 480, damping: 14 }); window.removeEventListener('pointerup', up); };
  window.addEventListener('pointerup', up);
});

// Sorotan kaca mengikuti pointer
document.addEventListener('pointermove', (e) => {
  const g = e.target.closest && e.target.closest('.glass');
  if (!g) return;
  const r = g.getBoundingClientRect();
  g.style.setProperty('--mx', `${e.clientX - r.left}px`);
  g.style.setProperty('--my', `${e.clientY - r.top}px`);
}, { passive: true });

// Animasi masuk (GSAP)
function intro() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.utils.toArray('.blob').forEach((b, i) => gsap.to(b, { x: () => gsap.utils.random(-100, 100), y: () => gsap.utils.random(-80, 80), duration: gsap.utils.random(12, 18), ease: 'sine.inOut', yoyo: true, repeat: -1, repeatRefresh: true, delay: i * 0.5 }));
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from('.auth-intro .brand', { y: -20, opacity: 0, duration: 0.8 })
    .from('.auth-title .w', { yPercent: 110, opacity: 0, duration: 1.1, stagger: 0.08 }, '-=0.5')
    .from('.auth-lead', { y: 20, opacity: 0, duration: 0.9 }, '-=0.8')
    .from('.pv-card', { y: 40, opacity: 0, rotate: (i) => [-6, 4, -3][i], duration: 1.1, stagger: 0.1 }, '-=0.7')
    .from('.auth-panel', { x: 40, opacity: 0, scale: 0.97, duration: 1, clearProps: 'transform,opacity' }, 0.2);
}

(async () => {
  const state = await getAuthState();
  if (state && state.mode === 'cloud' && mode !== 'reset') { goHome(); return; }
  onAuthChange((event) => { if (event === 'PASSWORD_RECOVERY') render('reset'); });
  render(mode, false);
  intro();
})();

// Urusan sesi login, dipakai login.js dan home.
import { supabase, hasSupabase } from '../db/supabase.js';

const GUEST_KEY = 'lembar:guest';
export const PAGES = { login: './login.html', home: './index.html' };
const abs = (p) => new URL(p, location.href).href;

// hasil: { mode: 'cloud', user } atau { mode: 'guest' } atau null
export async function getAuthState() {
  if (hasSupabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session) return { mode: 'cloud', user: data.session.user };
  }
  try { if (localStorage.getItem(GUEST_KEY) === '1') return { mode: 'guest' }; } catch (e) { /* abaikan */ }
  return null;
}

// belum login? lempar ke halaman login
export async function requireAuth() {
  const state = await getAuthState();
  if (!state) { location.replace(PAGES.login); return null; }
  return state;
}

export function enterGuest() {
  try { localStorage.setItem(GUEST_KEY, '1'); } catch (e) { /* abaikan */ }
}

export async function signOut() {
  try { localStorage.removeItem(GUEST_KEY); } catch (e) { /* abaikan */ }
  if (hasSupabase) await supabase.auth.signOut();
}

export function onAuthChange(cb) {
  if (!hasSupabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event, session) => cb(event, session));
  return () => data.subscription.unsubscribe();
}

// terjemahkan pesan error Supabase
export function authError(err) {
  const m = String((err && (err.message || err.error_description)) || err || '').toLowerCase();
  if (m.includes('invalid login credentials')) return 'Email atau password salah.';
  if (m.includes('email not confirmed')) return 'Email belum dikonfirmasi. Cek kotak masuk email Anda.';
  if (m.includes('user already registered')) return 'Email ini sudah terdaftar. Silakan masuk.';
  if (m.includes('password should be at least')) return 'Password minimal 8 karakter.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Terlalu banyak percobaan. Coba lagi beberapa saat.';
  if (m.includes('provider is not enabled')) return 'Login Google belum diaktifkan di Supabase.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'Tidak dapat terhubung ke server. Periksa koneksi internet.';
  if (m.includes('same password')) return 'Password baru harus berbeda dari yang lama.';
  return 'Terjadi kesalahan. Coba lagi.';
}

export const auth = {
  async signIn(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  },
  async signUp(email, password, name) {
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { full_name: name }, emailRedirectTo: abs(PAGES.home) },
    });
    if (error) throw error;
    return { needsConfirm: !data.session };
  },
  async magicLink(email) {
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: abs(PAGES.home) } });
    if (error) throw error;
  },
  async google() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: abs(PAGES.home) } });
    if (error) throw error;
  },
  async resetPassword(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: abs(`${PAGES.login}?mode=reset`) });
    if (error) throw error;
  },
  async updatePassword(password) {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
  },
};

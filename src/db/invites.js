// Panggil Edge Function send-invites.
import { supabase, hasSupabase } from './supabase.js';

// action: 'request' (undangan / update) atau 'cancel'. removed = email yang dikeluarkan.
export async function sendInvites(eventId, action = 'request', removed = []) {
  if (!hasSupabase) throw new Error('Supabase belum dikonfigurasi');
  const { data, error } = await supabase.functions.invoke('send-invites', { body: { eventId, action, removed } });
  if (error) {
    let msg = error.message;
    try { const ctx = await error.context.json(); if (ctx && ctx.error) msg = ctx.error; } catch (e) { /* abaikan */ }
    throw new Error(msg);
  }
  return data;
}

// Tema dan efek kaca, dipakai di login dan home.
const darkMQ = matchMedia('(prefers-color-scheme: dark)');

export function applyTheme(st = {}) {
  const root = document.documentElement;
  const pick = st.theme || 'cream';
  const theme = pick === 'auto' ? (darkMQ.matches ? 'dark' : 'light') : pick;
  const scheme = ['dark', 'aurora'].includes(theme) ? 'dark' : 'light';
  const dark = scheme === 'dark';
  root.dataset.theme = theme;
  root.dataset.scheme = scheme;
  root.dataset.accent = !st.accent || st.accent === 'indigo' ? 'dusty' : st.accent;
  root.dataset.glass = st.glassMode || 'tinted';

  // Tingkat kaca: 0 = sangat bening, 100 = sangat buram
  const l = Math.max(0, Math.min(100, Number(st.glassLevel ?? 68))) / 100;
  root.style.setProperty('--glass-a', (dark ? 0.06 + l * 0.6 : 0.08 + l * 0.62).toFixed(3));
  root.style.setProperty('--glass-blur', `${(3 + l * 27).toFixed(1)}px`);
  root.style.setProperty('--card-a', Math.max(dark ? 0.32 : 0.4, (dark ? 0.06 : 0.08) + l * 0.62).toFixed(3));
  root.style.setProperty('--spec', (0.55 - l * 0.25).toFixed(2));

  // Warna aksen dari foto latar
  ['--accent', '--accent-soft', '--accent-text', '--accent-ink'].forEach((k) => root.style.removeProperty(k));
  const acc = st.accent === 'photo' && st.wall && st.wall.accent;
  if (acc) {
    const { h, s } = acc;
    root.style.setProperty('--accent', `hsl(${h} ${s}% ${dark ? 68 : 42}%)`);
    root.style.setProperty('--accent-soft', `hsl(${h} ${s}% ${dark ? 68 : 42}% / ${dark ? 0.2 : 0.15})`);
    root.style.setProperty('--accent-text', `hsl(${h} ${Math.min(s, 70)}% ${dark ? 80 : 32}%)`);
    root.style.setProperty('--accent-ink', dark ? `hsl(${h} 60% 10%)` : '#FFFFFF');
  }
  if (document.querySelector('.can-refract') === null && /Chrome|Chromium|Edg\//.test(navigator.userAgent) && !/Firefox/.test(navigator.userAgent)) {
    root.classList.add('can-refract');
  }
  return { dark, theme };
}

export function watchSystemTheme(cb) { darkMQ.addEventListener('change', cb); }

// Baca pengaturan tampilan yang tersimpan di perangkat (untuk halaman login)
export function savedSettings() {
  try { return (JSON.parse(localStorage.getItem('lembar:v1')) || {}).settings || {}; } catch (e) { return {}; }
}

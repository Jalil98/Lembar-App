// Olah foto latar: resize, ambil warna aksen, pisahkan objek untuk efek kedalaman.
// Segmentasi pakai MediaPipe di browser, foto tidak dikirim ke mana-mana.

const BASE = `${import.meta.env.BASE_URL}mediapipe/`;
let scriptP = null;

const addScript = (src) => new Promise((resolve, reject) => {
  const s = document.createElement('script');
  s.src = src; s.onload = resolve;
  s.onerror = () => reject(new Error('Model tidak dapat dimuat'));
  document.head.appendChild(s);
});

// File model disajikan dari memori (base64 di mp-models.js), jadi tidak perlu jenis file khusus di server.
const MODEL_SCHEME = 'lembar-model:';
function installModelFetch() {
  if (window.__lembarFetchPatched) return;
  const orig = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input && input.url;
    if (url && url.startsWith(MODEL_SCHEME)) {
      const b64 = (window.__LEMBAR_MP_MODELS || {})[url.slice(MODEL_SCHEME.length)];
      if (!b64) return Promise.reject(new Error('Model tidak ditemukan'));
      const bin = atob(b64); const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return Promise.resolve(new Response(bytes, { headers: { 'Content-Type': 'application/octet-stream' } }));
    }
    return orig(input, init);
  };
  window.__lembarFetchPatched = true;
}
const locate = (f) => (/\.(tflite|binarypb)$/.test(f) ? MODEL_SCHEME + f : BASE + f);

function loadScript() {
  if (window.SelfieSegmentation && window.__LEMBAR_MP_MODELS) return Promise.resolve();
  if (scriptP) return scriptP;
  scriptP = (async () => {
    await addScript(`${BASE}mp-models.js`);
    installModelFetch();
    await addScript(`${BASE}selfie_segmentation.js`);
  })().catch((e) => { scriptP = null; throw e; });
  return scriptP;
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const toBlob = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));

async function decode(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally { URL.revokeObjectURL(url); }
}

// Warna aksen dominan (dipilih dari warna yang cukup jenuh)
export function extractAccent(src) {
  const c = canvas(72, 72);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, 72, 72);
  const d = x.getImageData(0, 0, 72, 72).data;
  const bins = Array.from({ length: 24 }, () => ({ w: 0, s: 0 }));
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dl = mx - mn;
    if (dl < 0.08) continue;
    const s = dl / (1 - Math.abs(2 * l - 1) || 1);
    let h = mx === r ? ((g - b) / dl) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4;
    h = (h * 60 + 360) % 360;
    let w = s * (1 - Math.abs(l - 0.5) * 1.5);
    if (h >= 8 && h <= 42 && s < 0.75) w *= 0.3; // kurangi bobot warna kulit agar aksen diambil dari latar
    if (w <= 0) continue;
    const k = Math.floor(h / 15) % 24;
    bins[k].w += w; bins[k].s += s * w;
  }
  let best = -1, bi = 0;
  bins.forEach((v, i) => { const score = v.w + (bins[(i + 1) % 24].w + bins[(i + 23) % 24].w) * 0.5; if (score > best) { best = score; bi = i; } });
  if (best <= 0) return { h: 230, s: 50 };
  const sat = bins[bi].s / (bins[bi].w || 1);
  return { h: Math.round(bi * 15 + 7), s: Math.round(Math.min(78, Math.max(42, sat * 100))) };
}

// box filter pakai integral image
function boxFilter(src, w, h, r) {
  const ii = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += src[y * w + x];
      ii[(y + 1) * (w + 1) + x + 1] = ii[y * (w + 1) + x + 1] + row;
    }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
      const sum = ii[(y1 + 1) * (w + 1) + x1 + 1] - ii[y0 * (w + 1) + x1 + 1] - ii[(y1 + 1) * (w + 1) + x0] + ii[y0 * (w + 1) + x0];
      out[y * w + x] = sum / ((x1 - x0 + 1) * (y1 - y0 + 1));
    }
  }
  return out;
}

// guided filter, biar tepi masker nempel ke tepi objek
function guidedFilter(I, p, w, h, r, eps) {
  const n = w * h;
  const Ip = new Float32Array(n), II = new Float32Array(n);
  for (let i = 0; i < n; i++) { Ip[i] = I[i] * p[i]; II[i] = I[i] * I[i]; }
  const mI = boxFilter(I, w, h, r), mp = boxFilter(p, w, h, r), mIp = boxFilter(Ip, w, h, r), mII = boxFilter(II, w, h, r);
  const a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = mII[i] - mI[i] * mI[i];
    const cv = mIp[i] - mI[i] * mp[i];
    a[i] = cv / (v + eps); b[i] = mp[i] - a[i] * mI[i];
  }
  const ma = boxFilter(a, w, h, r), mb = boxFilter(b, w, h, r);
  const q = new Float32Array(n);
  for (let i = 0; i < n; i++) q[i] = ma[i] * I[i] + mb[i];
  return q;
}

async function segment(full) {
  await loadScript();
  const seg = new window.SelfieSegmentation({ locateFile: locate });
  seg.setOptions({ modelSelection: 0, selfieMode: false });
  const res = await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Waktu habis')), 30000);
    seg.onResults((r) => { clearTimeout(t); resolve(r); });
    seg.send({ image: full }).catch(reject);
  });
  // Ukuran kerja untuk perapihan tepi
  const k = Math.min(1, 760 / Math.max(full.width, full.height));
  const w = Math.round(full.width * k), h = Math.round(full.height * k);
  const mc = canvas(w, h).getContext('2d', { willReadFrequently: true });
  mc.imageSmoothingQuality = 'high';
  mc.drawImage(res.segmentationMask, 0, 0, w, h);
  const md = mc.getImageData(0, 0, w, h).data;
  const gc = canvas(w, h).getContext('2d', { willReadFrequently: true });
  gc.drawImage(full, 0, 0, w, h);
  const gd = gc.getImageData(0, 0, w, h).data;
  try { seg.close(); } catch (e) { /* abaikan */ }

  const n = w * h;
  const p = new Float32Array(n), I = new Float32Array(n);
  let cover = 0;
  for (let i = 0; i < n; i++) {
    p[i] = Math.max(md[i * 4 + 3], md[i * 4]) / 255 * (md[i * 4 + 3] / 255);
    I[i] = (0.299 * gd[i * 4] + 0.587 * gd[i * 4 + 1] + 0.114 * gd[i * 4 + 2]) / 255;
    cover += p[i];
  }
  cover /= n;
  if (cover < 0.02 || cover > 0.9) return null; // tidak ada objek utama yang jelas

  const q = guidedFilter(I, p, w, h, Math.max(4, Math.round(w / 110)), 0.0012);
  const out = new ImageData(w, h);
  for (let i = 0; i < n; i++) {
    const t = Math.min(1, Math.max(0, (q[i] - 0.32) / 0.36));
    out.data[i * 4 + 3] = Math.round(t * t * (3 - 2 * t) * 255);
  }
  const ac = canvas(w, h);
  ac.getContext('2d').putImageData(out, 0, 0);

  const fg = canvas(full.width, full.height);
  const fx = fg.getContext('2d');
  fx.imageSmoothingQuality = 'high';
  fx.drawImage(full, 0, 0);
  fx.globalCompositeOperation = 'destination-in';
  fx.drawImage(ac, 0, 0, full.width, full.height);
  return toBlob(fg, 'image/png');
}

export async function processPhoto(file) {
  const img = await decode(file);
  const k = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
  const full = canvas(Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k));
  const fctx = full.getContext('2d');
  fctx.imageSmoothingQuality = 'high';
  fctx.drawImage(img, 0, 0, full.width, full.height);
  const bg = await toBlob(full, 'image/jpeg', 0.88);
  const accent = extractAccent(full);
  let fg = null; let error = null;
  try { fg = await segment(full); } catch (e) { error = e.message || 'Segmentasi gagal'; }
  return { bg, fg, accent, error, ratio: full.width / full.height };
}

import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Dua halaman terpisah: index.html (home) dan login.html (login).
// "npm run build:single" membuat versi satu-file per halaman untuk preview.
const pages = { index: resolve(import.meta.dirname, 'index.html'), login: resolve(import.meta.dirname, 'login.html') };

export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  const page = process.env.PAGE || 'index';
  return {
    base: './',
    plugins: single ? [viteSingleFile()] : [],
    server: { proxy: { '/api': 'http://localhost:3001' } },
    build: {
      outDir: single ? 'dist-single' : 'dist',
      emptyOutDir: !single || page === 'index',
      rollupOptions: { input: single ? pages[page] : pages },
    },
  };
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export default defineConfig({
  plugins: [react(), {
    name: 'maple-offline-shell',
    writeBundle() {
      const assets = readdirSync('dist/assets').map(file => '/assets/' + file);
      const id = createHash('sha256').update(assets.join('|')).digest('hex').slice(0, 12);
      const worker = readFileSync('dist/sw.js', 'utf8').replace('__BUILD_ID__', id).replace('__PRECACHE_ASSETS__', JSON.stringify(assets));
      writeFileSync('dist/sw.js', worker);
    },
  }],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    allowedHosts: true,
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          supabase: ['@supabase/supabase-js'],
          icons: ['lucide-react'],
        },
      },
    },
  },
});

import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  publicDir: 'public',
  server: {
    port: 4173,
    open: '/explorer.html',
  },
  build: {
    outDir: 'out/explorer',
    rollupOptions: {
      input: {
        explorer: path.resolve(process.cwd(), 'explorer.html'),
      },
    },
  },
});

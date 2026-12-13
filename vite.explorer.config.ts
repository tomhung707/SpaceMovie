import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { explorerAuditionAssets } from './src/explorer/audio-assets.ts';

function stageExplorerSounds(): Plugin {
  let publicDir: string;
  return {
    name: 'stage-explorer-sounds',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    generateBundle() {
      const missing: string[] = [];
      const files = new Set(explorerAuditionAssets.map((asset) => asset.path));
      const root = existsSync(publicDir) ? realpathSync(publicDir) : path.resolve(publicDir);
      for (const fileName of files) {
        if (path.isAbsolute(fileName) || fileName.includes('\\') || fileName.includes(':')
          || fileName.split('/').some((part) => part === '..' || part === '.')) {
          this.error('Invalid Explorer audio path: ' + fileName);
        }
        const source = path.resolve(root, fileName);
        if (!existsSync(source)) {
          missing.push(fileName);
          continue;
        }
        const resolved = realpathSync(source);
        const relative = path.relative(root, resolved);
        if (relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative)) {
          this.error('Explorer audio resolves outside publicDir: ' + fileName);
        }
        this.emitFile({ type: 'asset', fileName, source: readFileSync(resolved) });
      }
      if (missing.length) this.warn('Explorer audio unavailable in local publicDir: ' + missing.join(', '));
    },
  };
}

export default defineConfig({
  plugins: [react(), stageExplorerSounds()],
  publicDir: 'public',
  server: {
    port: 4173,
    open: '/explorer.html',
  },
  build: {
    outDir: 'out/explorer',
    copyPublicDir: false,
    rollupOptions: {
      input: {
        explorer: path.resolve(process.cwd(), 'explorer.html'),
      },
    },
  },
});

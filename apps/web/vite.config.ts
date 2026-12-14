import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { serviceWorkerSource } from './src/pwa/sw-source';

/** Emits sw.js with every built file (bundle + public/) in its precache list. Build only. */
function serviceWorker(): Plugin {
  let publicDir = '';
  return {
    name: 'dono-da-rua-sw',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    generateBundle(_options, bundle) {
      const publicFiles = publicDir ? readdirSync(publicDir, { recursive: true, withFileTypes: true }) : [];
      const files = [
        ...Object.keys(bundle),
        ...publicFiles
          .filter((entry) => entry.isFile())
          .map((entry) =>
            join(entry.parentPath, entry.name)
              .slice(publicDir.length + 1)
              .replaceAll('\\', '/'),
          ),
      ];
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorkerSource(files) });
    },
  };
}

// The deploy workflow sets BASE_PATH ("/" for the donodarua.github.io repo, served at the domain root).
// Local dev and preview use the root path.
export default defineConfig({
  base: process.env['BASE_PATH'] ?? '/',
  plugins: [react(), tailwindcss(), serviceWorker()],
});

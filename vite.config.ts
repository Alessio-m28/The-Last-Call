import { defineConfig, type Plugin } from 'vite';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

// Relative base keeps the build valid on GitHub Pages project sites
// (https://user.github.io/repo/) and on any static host or local folder.
const previewHost = process.env.PREVIEW_HOST;

function listFiles(dir: string, base = dir): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith('.')) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listFiles(full, base));
    else out.push('./' + relative(base, full).split(sep).join('/'));
  }
  return out;
}

/**
 * v4.6 — writes the real precache list into dist/sw.js after Vite has emitted
 * the hashed JS/CSS and copied public/ (art, icons, manifest). Every game file
 * in dist is listed, so the service worker can install the full game offline
 * on the first online visit.
 */
function offlinePrecache(): Plugin {
  return {
    name: 'tlc-offline-precache',
    apply: 'build',
    closeBundle() {
      const dist = 'dist';
      const files = listFiles(dist).filter((f) => f !== './sw.js');
      const ordered = ['./', ...files.filter((f) => f === './index.html'), ...files.filter((f) => f !== './index.html').sort()];
      const swPath = join(dist, 'sw.js');
      const source = readFileSync(swPath, 'utf8');
      const marker = /const PRECACHE = \/\* __TLC_PRECACHE__ \*\/ \[[^\]]*\];/;
      if (!marker.test(source)) throw new Error('sw.js: precache marker missing');
      const next = source.replace(marker, `const PRECACHE = ${JSON.stringify(ordered)};`);
      writeFileSync(swPath, next);
      if (next.includes('__TLC_PRECACHE__')) throw new Error('sw.js: precache marker was not replaced');
      console.log(`[tlc-precache] ${ordered.length} fichiers précachés dans ${swPath}`);
    },
  };
}

export default defineConfig({
  base: './',
  // The dev server only adds the exact preview hostname given per process.
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: previewHost ? [previewHost] : undefined,
  },
  preview: { host: '0.0.0.0', port: 4173, strictPort: true },
  plugins: [offlinePrecache()],
  build: {
    target: 'es2019',
    assetsInlineLimit: 8192,
    chunkSizeWarningLimit: 1600,
  },
});

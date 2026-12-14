import { defineConfig } from 'vite';

// Relative base keeps the build valid on GitHub Pages project sites
// (https://user.github.io/repo/) and on any static host or local folder.
const previewHost = process.env.PREVIEW_HOST;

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
  build: {
    target: 'es2019',
    assetsInlineLimit: 8192,
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        // Phaser changes rarely: keep it in its own long-lived chunk so a game
        // update only invalidates the small app chunk.
        manualChunks: { phaser: ['phaser'] },
      },
    },
  },
});

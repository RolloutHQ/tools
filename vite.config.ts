import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app is served under /tools on rollout.com. Building into dist/tools makes
// each file's path in the asset directory (dist) match its URL path.
export default defineConfig({
  base: '/tools/',
  plugins: [react()],
  build: {
    outDir: 'dist/tools',
    emptyOutDir: true,
    sourcemap: false,
  },
});

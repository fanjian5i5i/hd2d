import { defineConfig } from 'vite';
import { farmApiPlugin } from './server/farmApiPlugin';

export default defineConfig({
  plugins: [farmApiPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5188,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4188,
    strictPort: true,
  },
  build: {
    sourcemap: true,
    chunkSizeWarningLimit: 900,
  },
});

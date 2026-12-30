import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // The browser keeps the map worker for a year together with the security rules it was served with.
  // A new name for every build makes sure new rules are used. With an old copy the map stays blank.
  worker: {
    format: 'es',
    rollupOptions: { output: { entryFileNames: `assets/map-worker-${Date.now().toString(36)}.js` } },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 1300 },
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
});

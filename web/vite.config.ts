import { defineConfig } from 'vite';

// Local sidecars. The voice service is optional, the app falls back to browser speech without it.
const proxy = {
  '/api': 'http://localhost:8787',
  '/health': 'http://localhost:8787',
  '/tts': { target: 'http://127.0.0.1:8765', rewrite: (p: string) => p.replace(/^\/tts/, '') },
};

export default defineConfig({
  server: { port: 5173, strictPort: true, proxy },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: { environment: 'node' },
});

import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Standalone equipment viewer on its own port, so the 1500 tools can be checked without the classroom.
export default defineConfig({
  root: resolve(__dirname, 'viewer'),
  publicDir: resolve(__dirname, 'public'),
  server: { port: 5174, strictPort: true },
  build: { outDir: resolve(__dirname, 'dist-viewer'), emptyOutDir: true, target: 'es2022' },
});

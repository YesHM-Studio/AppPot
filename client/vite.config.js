import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const to = 'http://localhost:3001';
export default defineConfig({
  plugins: [react()],
  build: { outDir: '../server/public', emptyOutDir: true },
  server: { port: 5173, proxy: { '/api': to, '/uploads': to, '/demo': to, '/socket.io': { target: to, ws: true } } },
});

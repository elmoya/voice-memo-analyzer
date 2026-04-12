import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    watch: {
      // Polling required for file change detection inside Docker on Windows
      usePolling: true,
      interval: 1000,
    },
  },
});

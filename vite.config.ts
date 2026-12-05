import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@insforge/sdk')) return 'insforge';
          if (id.includes('lucide-react')) return 'icons';
        },
      },
    },
  },
});

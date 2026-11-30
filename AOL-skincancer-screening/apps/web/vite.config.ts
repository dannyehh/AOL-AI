import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// envDir '../..' supaya VITE_API_URL / VITE_USE_MOCK dibaca dari .env di root repo.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  envDir: '../..',
  server: { port: 5173 },
});

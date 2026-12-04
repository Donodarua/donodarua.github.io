import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The deploy workflow sets BASE_PATH ("/" for the donodarua.github.io repo, served at the domain root).
// Local dev and preview use the root path.
export default defineConfig({
  base: process.env['BASE_PATH'] ?? '/',
  plugins: [react(), tailwindcss()],
});

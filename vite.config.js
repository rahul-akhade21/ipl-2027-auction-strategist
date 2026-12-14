import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base './' lets the production build be opened from any sub-path or static host.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});

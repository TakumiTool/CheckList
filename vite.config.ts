import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base: './' にすることで GitHub Pages 等のサブパスでもそのまま動く
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});

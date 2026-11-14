import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';

export default defineConfig({
  plugins: [react()],
  cacheDir: '.cache/vite',
  build: {rollupOptions: {input: {editor: fileURLToPath(new URL('./index.html', import.meta.url)), director: fileURLToPath(new URL('./director.html', import.meta.url))}}},
});

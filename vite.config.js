import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build:single` збирає весь магазин в один index.html (для швидкого прев'ю/хостингу)
export default defineConfig(({ mode }) => ({
  base: './', // відносні шляхи: працює і в корені домену, і на GitHub Pages (/repo/)
  plugins: [react(), tailwindcss(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  // Прев'ю бере легкий каталог із локальними фото (preview-public/), справжній сайт — повний каталог (public/)
  publicDir: mode === 'single' ? 'preview-public' : 'public',
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', emptyOutDir: true },
}));

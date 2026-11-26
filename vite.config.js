import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const r = p => path.resolve(root, p);

// Цены проекта (data/prices.js) — только во внутренней версии: файла нет в репозитории (.gitignore),
// и в сборке для заказчика (--mode share) он не подключается, даже если лежит на диске.
export default defineConfig(({ mode }) => {
  const share = mode === 'share';
  const usePrices = !share && fs.existsSync(r('data/prices.js'));
  return {
    base: './',
    plugins: [react(), ...(share ? [viteSingleFile()] : [])],
    resolve: {
      alias: { '@prices': usePrices ? r('data/prices.js') : r('src/lib/no-prices.js') }
    },
    server: { port: 5173, host: true },
    build: share
      ? { outDir: 'share/petroretail-nfc', emptyOutDir: true, assetsInlineLimit: 0 }
      : {
          outDir: 'dist',
          emptyOutDir: true,
          rollupOptions: { input: { main: r('index.html'), guest: r('guest/index.html') } }
        }
  };
});

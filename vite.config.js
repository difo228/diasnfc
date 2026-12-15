import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const r = p => path.resolve(root, p);

// Страница гостя берёт из data/stations.js только номер, сеть и город АЗС (модуль virtual:guest-stations),
// чтобы телефон у таблички не скачивал адреса и координаты всей сети.
function guestStations() {
  const id = 'virtual:guest-stations', rid = '\0' + id, file = r('data/stations.js');
  return {
    name: 'guest-stations',
    resolveId: x => (x === id ? rid : null),
    load(x) {
      if (x !== rid) return null;
      this.addWatchFile(file);
      const ctx = { window: {} };
      vm.runInNewContext(fs.readFileSync(file, 'utf8'), ctx);
      const list = ((ctx.window.STATIONS_DATA || {}).stations || []).map(s => [s.num, s.brand, (s.city || {}).ru || '', (s.city || {}).kk || '']);
      return 'export const STATIONS = ' + JSON.stringify(list) + ';';
    }
  };
}

// Цены проекта (data/prices.js) — только во внутренней версии: файла нет в репозитории (.gitignore),
// и в сборке для заказчика (--mode share) он не подключается, даже если лежит на диске.
export default defineConfig(({ mode }) => {
  const share = mode === 'share';
  const usePrices = !share && fs.existsSync(r('data/prices.js'));
  return {
    base: './',
    plugins: [react(), guestStations(), ...(share ? [viteSingleFile()] : [])],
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

// Компактная карта в «Кабинете»: те же маркеры и кластеры, нажатие — карточка АЗС.
import { useEffect, useRef } from 'react';
import { create } from './stationMap.js';
import { useStore } from '../lib/store.js';
import { openStation } from '../lib/nav.js';

export default function CabMap({ stations, fitKey, dataKey }) {
  const host = useRef(null), inst = useRef(null), key = useRef('');
  const S = useStore();
  useEffect(() => {
    inst.current = create(host.current, { compact: true, onSelect: s => openStation(s) });
    return () => { inst.current.destroy(); inst.current = null };
  }, []);
  useEffect(() => {
    const m = inst.current; if (!m) return;
    m.invalidate();
    m.setStations(stations, { fit: fitKey !== key.current, instant: !key.current });
    key.current = fitKey;
  }, [dataKey]);   // пересобираем маркеры только при смене роли, сети или открытых алертов
  useEffect(() => { inst.current && inst.current.refreshTexts() }, [S.lang]);
  return <div className="cab-map" ref={host} />;
}

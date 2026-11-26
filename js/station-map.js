// Карта АЗС на Leaflet + markercluster: маркеры по оценке, кластеры-«пончики», выбор с перелётом камеры,
// «я здесь» и ближайшие АЗС. Тексты и данные берёт из общих функций сайта: t, esc, loc, brandName, sAgg, openAlerts, f2, ST.
(function () {
  'use strict';
  const CFG = window.MAP_CONFIG || {};
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const canHover = () => !!(window.matchMedia && matchMedia('(hover: hover)').matches);
  const themeNow = () => document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const hasXY = s => s && s.lat != null && s.lng != null;
  // статус маркера = средняя оценка за 7 дней (как в легенде сайта)
  const stKey = a => a == null ? 'none' : a >= 4.4 ? 'good' : a >= 4.0 ? 'warn' : 'bad';
  const RING = { good: 'var(--green)', warn: 'var(--orange)', bad: 'var(--red)', none: 'var(--dot-none)' };

  // иконки (inline SVG, цвет — currentColor)
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
  const ICON = {
    pump: svg('<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16"/><path d="M3 21h12"/><path d="M6 8h6"/><path d="M14 10h2a2 2 0 0 1 2 2v4.5a1.5 1.5 0 0 0 3 0V8l-3-3"/>'),
    pin: svg('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    phone: svg('<path d="M5 3h3l2 5-2.5 1.5a11 11 0 0 0 7 7L16 14l5 2v3a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    store: svg('<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v2a3 3 0 0 1-5.3 2 3 3 0 0 1-5.4 0A3 3 0 0 1 4 11z"/><path d="M5 13v8h14v-8"/>'),
    route: svg('<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>'),
    locate: svg('<circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7.5"/>'),
    chev: svg('<path d="M9 6l6 6-6 6"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>')
  };

  // ---------- общее для всех карт: вид подложки «Схема» / «Спутник» ----------
  const INST = new Set();   // открытые карты: при смене вида перерисовываем все
  // провайдер с requiresHttp (OSM) с диска не берём: без Referer он нарушает правила сервера, — тогда запасной
  const usable = n => { const s = (CFG.tileProviders || {})[n]; return !!s && !(s.requiresHttp && location.protocol === 'file:') };
  let MODE = null;
  try { MODE = localStorage.getItem('pr-map') } catch (e) { }
  if (MODE !== 'sat' && MODE !== 'scheme') MODE = usable(CFG.tileProvider || 'esri') || !(CFG.tileProviders || {})[CFG.satProvider || 'satellite'] ? 'scheme' : 'sat';
  function tileSet() {
    const P = CFG.tileProviders || {}, fb = CFG.fallbackProvider || 'esri';
    let name = MODE === 'sat' && P[CFG.satProvider || 'satellite'] ? (CFG.satProvider || 'satellite') : (CFG.tileProvider || 'esri');
    if (P[name] && !usable(name)) name = fb;
    return { name, set: P[name] || CFG.tiles || {} };   // CFG.tiles — формат старой версии конфига
  }
  function setMode(m) {
    if (m === MODE) return;
    MODE = m;
    try { localStorage.setItem('pr-map', m) } catch (e) { }
    INST.forEach(i => { i.apply(); i.sync() });
  }

  function distKm(a, b) {
    const r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
    return 6371 * 2 * Math.asin(Math.sqrt(h));
  }
  // заголовок АЗС: «АЗС №B-522» / «№B-522 ЖҚС»
  const title = s => t('map.title', { kind: t('kind.' + s.kind), num: s.num });

  function create(el, opts) {
    opts = Object.assign({ compact: false, onSelect: null, onLocate: null, bottomInset: () => 0 }, opts || {});
    const RM = reduced();
    el.classList.add('smap');
    if (opts.compact) el.classList.add('smap-compact');

    const map = L.map(el, {
      zoomControl: false, minZoom: 3, maxZoom: CFG.maxZoom || 18, zoomSnap: 1, wheelPxPerZoomLevel: 100,   // целые масштабы — без швов между тайлами
      fadeAnimation: !RM, zoomAnimation: !RM, markerZoomAnimation: !RM, worldCopyJump: true
    }).setView(CFG.center || [48.3, 67.6], CFG.zoom || 5);
    const zoomCtl = L.control.zoom({ position: 'topright', zoomInText: '+', zoomOutText: '−' }).addTo(map);
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');

    // ---------- подложка: «Схема» / «Спутник», светлая / тёмная ----------
    let tiles = null, tilesKey = '';
    function applyTheme() {
      const { name, set } = tileSet(), c = set[themeNow()] || set.light;
      if (!c) return;
      el.classList.toggle('sm-invert', !!c.invert);
      el.classList.toggle('sm-sat', !!c.sat);
      const key = name + '|' + c.url;
      if (tilesKey === key) return;
      // новый стиль кладём поверх старого и убираем старый, когда новый загрузится — без «вспышки» фона
      const old = tiles, drop = () => { if (old && map.hasLayer(old)) map.removeLayer(old) };
      const o = Object.assign({ maxZoom: 19 }, c.options || {});
      const base = L.tileLayer(c.url, Object.assign({ attribution: c.attribution }, o));
      tiles = L.layerGroup([base].concat((c.layers || []).map(u => L.tileLayer(u, o)))).addTo(map);
      tilesKey = key;
      base.once('load', () => { el.classList.add('sm-ready'); drop() });
      if (old) setTimeout(drop, 3000);
    }
    applyTheme();
    INST.add({ apply: applyTheme, sync: () => syncMode() });
    setTimeout(() => el.classList.add('sm-ready'), 1600);   // тайлы недоступны — всё равно показываем маркеры
    new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    // ---------- доступность: aria-label для маркеров и кластеров ----------
    function labelIcon(n) {
      const src = n && n.querySelector && n.querySelector('[data-aria]');
      if (src) { n.setAttribute('aria-label', src.dataset.aria); n.setAttribute('role', 'button'); n.removeAttribute('title') }
    }
    new MutationObserver(list => list.forEach(r => r.addedNodes.forEach(labelIcon)))
      .observe(map.getPane('markerPane'), { childList: true });

    // ---------- поочерёдное появление при загрузке ----------
    let introUntil = 0, introN = 0;
    const nextDelay = () => (RM || performance.now() > introUntil) ? -1 : Math.min(introN++ * 14, 900);

    // ---------- кластеры: кольцо-«пончик» с долями по оценкам ----------
    function clusterIcon(c) {
      const ms = c.getAllChildMarkers(), n = ms.length, cnt = { good: 0, warn: 0, bad: 0, none: 0 };
      let alert = false;
      ms.forEach(m => { cnt[m.options.stKey || 'none']++; if (m.options.alert) alert = true });
      let acc = 0; const seg = [];
      ['good', 'warn', 'bad', 'none'].forEach(k => {
        if (!cnt[k]) return;
        const a = acc / n * 100; acc += cnt[k];
        seg.push(`${RING[k]} ${a.toFixed(2)}% ${(acc / n * 100).toFixed(2)}%`);
      });
      const sz = n < 10 ? 36 : n < 50 ? 42 : n < 100 ? 48 : 54, d = nextDelay();
      return L.divIcon({
        className: 'sm-cl-wrap', iconSize: [sz, sz],
        html: `<div class="sm-cl${alert ? ' has-alert' : ''}${d >= 0 ? ' sm-pop' : ''}" style="--sz:${sz}px;--ring:conic-gradient(${seg.join(',')});--d:${Math.max(d, 0)}ms" data-aria="${esc(t('map.cluster', { n }))}"><b>${n}</b></div>`
      });
    }
    const group = L.markerClusterGroup({
      showCoverageOnHover: false, spiderfyOnMaxZoom: true, zoomToBoundsOnClick: true, animate: !RM,
      disableClusteringAtZoom: (CFG.cluster && CFG.cluster.disableAtZoom) || 13,
      maxClusterRadius: z => z <= 5 ? 72 : z <= 8 ? 56 : 44,
      spiderLegPolylineOptions: { weight: 1.5, color: '#8E8E93', opacity: 0.6 },
      iconCreateFunction: clusterIcon
    });
    map.addLayer(group);

    // ---------- маркеры АЗС ----------
    const markers = new Map();          // id -> L.marker
    let list = [], selId = null, near = new Set(), ALERTS = new Set();
    const info = s => { const a = sAgg(s, 7); return { avg: a.avg, n: a.n, key: stKey(a.avg) } };
    const aria = (s, k) => `${title(s)}, ${loc(s.city)}. ` + (k.avg ? t('map.ariaRating', { r: f2(k.avg) }) : t('map.tipNone'));
    function iconFor(s, k) {
      const cls = ['sm-pt', 'st-' + k.key];
      if (s.hotel) cls.push('hotel');
      if (ALERTS.has(s.id)) cls.push('alert');
      if (near.has(s.id)) cls.push('near');
      if (s.status !== 'open') cls.push('closed');
      const d = nextDelay(); if (d >= 0) cls.push('sm-pop');
      return L.divIcon({
        className: 'sm-pt-wrap' + (s.id === selId ? ' is-sel' : ''), iconSize: [20, 20], iconAnchor: [10, 10],
        html: `<span class="${cls.join(' ')}" style="--d:${Math.max(d, 0)}ms" data-aria="${esc(aria(s, k))}"></span>`
      });
    }
    function tipHtml(s) {
      const a = sAgg(s, 7);
      return `<b>${esc(brandName(s.brand))} ${esc(s.num)}</b> · ${esc(loc(s.city))}<br>${a.avg ? esc(t('map.tip', { avg: f2(a.avg), n: a.n })) : esc(t('map.tipNone'))}`;
    }
    function markerFor(s) {
      const k = info(s);
      let m = markers.get(s.id);
      if (!m) {
        m = L.marker([s.lat, s.lng], { icon: iconFor(s, k), keyboard: true, riseOnHover: true });
        m.on('click', () => select(s, { from: 'map' }));
        if (canHover()) m.bindTooltip(() => tipHtml(s), { direction: 'top', offset: [0, -10], className: 'sm-tip', opacity: 1 });
        markers.set(s.id, m);
      } else m.setIcon(iconFor(s, k));
      m.options.stKey = k.key; m.options.alert = ALERTS.has(s.id);
      labelIcon(m.getElement());
      return m;
    }
    function setStations(arr, o) {
      o = o || {};
      ALERTS = new Set(openAlerts().map(r => r.z.st.id));
      if (!introUntil) { introUntil = performance.now() + 1400; introN = 0 }
      list = arr.filter(hasXY);
      group.clearLayers();
      group.addLayers(list.map(markerFor));
      if (o.fit) fitTo(list, o.instant);
      updSel();
    }
    function fitTo(arr, instant) {
      const pts = arr.filter(hasXY).map(s => [s.lat, s.lng]);
      if (!pts.length) return;
      const o = { padding: opts.compact ? [24, 24] : [48, 48], maxZoom: pts.length === 1 ? 14 : 12 };
      if (RM || instant) map.fitBounds(L.latLngBounds(pts), Object.assign(o, { animate: false }));
      else map.flyToBounds(L.latLngBounds(pts), Object.assign(o, { duration: 0.8 }));
    }

    // ---------- выбранная АЗС: круг со значком колонки на «ножке» (как на референсе) ----------
    let selMarker = null, selVisible = false;
    function selIcon(s) {
      const k = info(s);
      return L.divIcon({
        className: 'sm-sel-wrap', iconSize: [46, 64], iconAnchor: [23, 58],
        html: `<div class="sm-sel st-${k.key}"><span class="sm-sel-head">${ICON.pump}</span><i class="sm-sel-stem"></i><i class="sm-sel-dot"></i></div>`
      });
    }
    function updSel() {
      if (!selMarker) return;
      const m = markers.get(selId);
      const vis = !!(m && group.hasLayer(m) && group.getVisibleParent(m) === m);
      const e = selMarker.getElement(); if (!e) return;
      e.style.opacity = vis ? '' : '0';
      if (vis && !selVisible && !RM) {      // маркер вышел из кластера — «приземляем» его заново
        const inner = e.firstElementChild; inner.classList.remove('sm-drop'); void inner.offsetWidth; inner.classList.add('sm-drop');
      }
      selVisible = vis;
    }
    map.on('zoomend moveend', updSel);
    group.on('animationend', updSel);

    function flyTo(s) {
      const z = Math.max(map.getZoom(), CFG.selectZoom || 15);
      let ll = L.latLng(s.lat, s.lng);
      const inset = opts.bottomInset();                 // на телефоне снизу выдвинута панель — сдвигаем цель выше
      if (inset) ll = map.unproject(map.project(ll, z).add([0, inset / 2]), z);
      if (RM) map.setView(ll, z, { animate: false });
      else map.flyTo(ll, z, { duration: 0.9, easeLinearity: 0.2 });
    }
    function select(s, o) {
      o = o || {};
      if (opts.compact) { if (s && opts.onSelect) opts.onSelect(s, o.from || 'api'); return }
      const prev = selId; selId = s ? s.id : null;
      [prev, selId].forEach(id => { const st = id != null && ST[id]; if (st && markers.has(id)) markerFor(st) });
      // сначала сообщаем странице (она откроет карточку/панель), затем летим — с учётом панели снизу
      if (s && opts.onSelect && o.notify !== false) opts.onSelect(s, o.from || 'api');
      if (!s || !hasXY(s)) {
        if (selMarker) { map.removeLayer(selMarker); selMarker = null; selVisible = false }
      } else {
        if (!selMarker) selMarker = L.marker([s.lat, s.lng], { icon: selIcon(s), zIndexOffset: 2000, keyboard: false, interactive: false }).addTo(map);
        else { selMarker.setLatLng([s.lat, s.lng]); selMarker.setIcon(selIcon(s)) }
        selVisible = false;
        if (o.fly !== false) flyTo(s);
        updSel();
      }
      drawLine();
    }

    // ---------- «я здесь», ближайшие АЗС, линия до выбранной ----------
    let me = null, accCircle = null, line = null, user = null;
    function setUser(p) {
      user = L.latLng(p.lat, p.lng);
      if (!me) {
        me = L.marker(user, { icon: L.divIcon({ className: 'sm-me-wrap', iconSize: [22, 22], html: `<span class="sm-me" data-aria="${esc(t('map.you'))}"></span>` }), keyboard: false, interactive: false, zIndexOffset: 1500 }).addTo(map);
        accCircle = L.circle(user, { radius: p.acc || 50, className: 'sm-acc', interactive: false }).addTo(map);
      } else { me.setLatLng(user); accCircle.setLatLng(user).setRadius(p.acc || 50) }
      drawLine();
    }
    function setNear(ids) {
      const old = near; near = new Set(ids);
      new Set([...old, ...near]).forEach(id => { if (markers.has(id)) markerFor(ST[id]) });
      group.refreshClusters();
    }
    function showNear(stations) {
      const b = L.latLngBounds([user, ...stations.filter(hasXY).map(s => [s.lat, s.lng])]);
      const o = { padding: [60, 60], maxZoom: 14, paddingBottomRight: [60, 60 + opts.bottomInset()] };
      if (RM) map.fitBounds(b, Object.assign(o, { animate: false })); else map.flyToBounds(b, Object.assign(o, { duration: 1 }));
    }
    function drawLine() {     // анимированная пунктирная линия «по прямой» от пользователя до выбранной АЗС
      if (line) { map.removeLayer(line); line = null }
      const s = selId != null && ST[selId];
      if (!user || !hasXY(s)) return;
      line = L.polyline([user, [s.lat, s.lng]], { className: 'sm-line', interactive: false, weight: 3 }).addTo(map);
    }

    // ---------- элементы управления: легенда и «найти ближайшую» ----------
    let legendEl = null, locBtn = null;
    if (!opts.compact) {
      const lg = L.control({ position: 'bottomleft' });
      lg.onAdd = () => { const d = L.DomUtil.create('div', 'sm-legend'); L.DomEvent.disableClickPropagation(d); return d };
      lg.addTo(map); legendEl = lg.getContainer();
      const lc = L.control({ position: 'topright' });
      lc.onAdd = () => {
        const b = L.DomUtil.create('button', 'sm-locate'); b.type = 'button'; b.innerHTML = ICON.locate;
        L.DomEvent.disableClickPropagation(b); L.DomEvent.on(b, 'click', () => opts.onLocate && opts.onLocate());
        return b;
      };
      lc.addTo(map); locBtn = lc.getContainer();
    }
    let modeEl = null;
    if (!opts.compact) {
      const mc = L.control({ position: 'topleft' });
      mc.onAdd = () => {
        const d = L.DomUtil.create('div', 'sm-mode'); d.setAttribute('role', 'group');
        d.innerHTML = ['scheme', 'sat'].map(m => `<button type="button" data-m="${m}"></button>`).join('');
        L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d);
        d.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) setMode(b.dataset.m) });
        return d;
      };
      mc.addTo(map); modeEl = mc.getContainer();
    }
    function syncMode() {
      if (modeEl) modeEl.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === MODE)));
    }
    function refreshTexts() {
      const zi = el.querySelector('.leaflet-control-zoom-in'), zo = el.querySelector('.leaflet-control-zoom-out');
      if (zi) { zi.title = t('map.zoomIn'); zi.setAttribute('aria-label', t('map.zoomIn')) }
      if (zo) { zo.title = t('map.zoomOut'); zo.setAttribute('aria-label', t('map.zoomOut')) }
      if (modeEl) {
        modeEl.setAttribute('aria-label', t('map.view'));
        modeEl.querySelectorAll('[data-m]').forEach(b => { b.textContent = t('map.mode.' + b.dataset.m) });
        syncMode();
      }
      if (locBtn) { locBtn.title = t('map.nearest'); locBtn.setAttribute('aria-label', t('map.nearest')) }
      if (legendEl) {
        legendEl.setAttribute('aria-label', t('map.legend'));
        legendEl.innerHTML = [['good', 'leg.hi'], ['warn', 'leg.mid'], ['bad', 'leg.lo'], ['none', 'leg.none']]
          .map(([k, key]) => `<span><i style="background:${RING[k]}"></i>${esc(t(key))}</span>`).join('');
      }
      if (me) { const e = me.getElement(); if (e) labelIcon(e) }
    }
    refreshTexts();

    return {
      el, map, setStations, select, fitTo, setUser, setNear, showNear, refreshTexts,
      invalidate: () => map.invalidateSize({ pan: false }),
      hasUser: () => !!user
    };
  }

  window.StationMap = { create, stKey, distKm, title, ICON, hasXY };
})();

import { useEffect, useState, lazy, Suspense } from 'react';
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion';
import { S, set, useStore } from './lib/store.js';
import { t, loc } from './lib/i18n.jsx';
import { fmt } from './lib/format.js';
import { DATA } from './lib/data.js';
import { ST, openAlerts, inScope } from './lib/model.js';
import { startLive } from './lib/live.js';
import { routeFromHash, afterRoute, go, setTheme, setLang, setRole, openExport, closeStation } from './lib/nav.js';
import { Icon } from './ui/Icon.jsx';
import { Segmented, IconButton, Button } from './ui/kit.jsx';
import { Select } from './ui/Select.jsx';
import { Sheet, Toast, useMedia } from './ui/Overlay.jsx';
import { StationSheet, StationHeader } from './components/StationSheet.jsx';
import { ExportDialog } from './components/ExportDialog.jsx';
import Overview from './views/Overview.jsx';
import Rating from './views/Rating.jsx';
import Problems from './views/Problems.jsx';
import Cabinet from './views/Cabinet.jsx';
import Alerts from './views/Alerts.jsx';
import Analytics from './views/Analytics.jsx';
import Guest from './views/Guest.jsx';
import Labels from './views/Labels.jsx';
import About from './views/About.jsx';
const MapView = lazy(() => import('./views/MapView.jsx'));

const NAV = [
  { g: 'nav.g.service', items: [['overview', '#007AFF'], ['rating', '#FF9500'], ['problems', '#FF3B30']] },
  { g: 'nav.g.ops', items: [['cabinet', '#5856D6'], ['alerts', '#FF2D55'], ['map', '#34C759'], ['analytics', '#AF52DE']] },
  { g: 'nav.g.setup', items: [['guest', '#30B0C7'], ['labels', '#FF9500'], ['about', '#8E8E93']] }
];
const COLOR = Object.fromEntries(NAV.flatMap(g => g.items));
const TABS = ['overview', 'rating', 'alerts', 'map'];
const VIEW = { overview: Overview, rating: Rating, problems: Problems, cabinet: Cabinet, alerts: Alerts, map: MapView, analytics: Analytics, guest: Guest, labels: Labels, about: About };

const AppIcon = () => <span className="app-icon" aria-hidden="true"><Icon name="nfc" size={20} stroke={2} /></span>;
const roleOptions = () => [
  { value: 'ceo', label: t('role.ceo'), icon: <Icon name="globe" size={17} /> },
  { value: 'fil', label: t('role.fil'), icon: <Icon name="cabinet" size={17} /> },
  { value: 'mgr', label: t('role.mgr'), icon: <Icon name="person" size={17} /> }
];
const langItems = [{ value: 'ru', label: 'RU', aria: 'Русский' }, { value: 'kk', label: 'KZ', aria: 'Қазақша' }];

function Settings({ compact }) {
  const st = useStore();
  return (
    <>
      <Select value={st.role} onChange={r => { setRole(r) }} options={roleOptions()} label={t('role.label')} icon={<Icon name="person" size={17} />} menuWidth={300} />
      <div className="side-tools">
        <Segmented items={langItems} value={st.lang} onChange={setLang} label={t('lang.aria')} size="sm" stretch />
        <IconButton icon={st.theme === 'dark' ? 'sun' : 'moon'} label={t(st.theme === 'dark' ? 'theme.toLight' : 'theme.toDark')} onClick={() => setTheme(st.theme === 'dark' ? 'light' : 'dark')} size={18} />
      </div>
      {!compact && <Button variant="gray" icon="excel" onClick={() => openExport('all')}>{t('xl.btn')}</Button>}
    </>
  );
}

function Sidebar({ route, badge }) {
  return (
    <aside className="side" aria-label={t('nav.aria')}>
      <a className="side-brand" href="#overview"><AppIcon /><span><b>{t('brand.name')}</b><small>{t('brand.sub')}</small></span></a>
      <nav className="nav">
        <LayoutGroup id="side">
          {NAV.map(g => (
            <div className="nav-g" key={g.g}>
              <div className="nav-gl">{t(g.g)}</div>
              {g.items.map(([k, c]) => (
                <a key={k} href={'#' + k} className={'nav-a' + (route === k ? ' on' : '')} aria-current={route === k ? 'page' : undefined}>
                  {route === k && <motion.span layoutId="nav-hl" className="nav-hl" transition={{ type: 'spring', stiffness: 520, damping: 42 }} />}
                  <span className="nav-ic" style={{ '--c': c }}><Icon name={k} size={17} stroke={2} /></span>
                  <span>{t('nav.' + k)}</span>
                  {k === 'alerts' && badge > 0 && <motion.span key={badge} className="nav-bd" initial={{ scale: .5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 18 }}>{badge}</motion.span>}
                </a>
              ))}
            </div>
          ))}
        </LayoutGroup>
      </nav>
      <div className="side-f"><Settings /></div>
    </aside>
  );
}

function MoreSheet({ open, onClose, route }) {
  const rest = NAV.flatMap(g => g.items).filter(([k]) => !TABS.includes(k));
  return (
    <Sheet open={open} onClose={onClose} label={t('ui.more')} header={<h2 style={{ fontSize: 22 }}>{t('ui.more')}</h2>}>
      <div className="glist">
        {rest.map(([k, c]) => (
          <a key={k} href={'#' + k} className={'glist-i' + (route === k ? ' on' : '')} onClick={onClose}>
            <span className="nav-ic" style={{ '--c': c }}><Icon name={k} size={17} stroke={2} /></span>
            <span className="glist-t">{t('nav.' + k)}</span>
            <Icon name="chevron" size={16} className="glist-chev" />
          </a>
        ))}
        <button type="button" className="glist-i" onClick={() => { onClose(); openExport('all') }}>
          <span className="nav-ic" style={{ '--c': '#1D6F42' }}><Icon name="excel" size={17} stroke={2} /></span>
          <span className="glist-t">{t('xl.btn')}</span>
          <Icon name="chevron" size={16} className="glist-chev" />
        </button>
      </div>
      <div className="glist-h">{t('ui.settings')}</div>
      <div className="more-set"><Settings compact /></div>
    </Sheet>
  );
}

export default function App() {
  const st = useStore();
  const route = st.route;
  const narrow = useMedia('(max-width: 899px)');
  const [more, setMore] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const on = () => { const r = routeFromHash(); if (r !== S.route) { S.station = null; set({ route: r }) } afterRoute() };
    S.route = routeFromHash();
    addEventListener('hashchange', on);
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const sys = e => { if (!S.themeSaved) setTheme(e.matches ? 'dark' : 'light', false) };
    mq.addEventListener('change', sys);
    const sc = () => setScrolled(scrollY > 36);
    addEventListener('scroll', sc, { passive: true });
    document.documentElement.lang = S.lang;
    set({});
    return () => { removeEventListener('hashchange', on); mq.removeEventListener('change', sys); removeEventListener('scroll', sc) };
  }, []);
  useEffect(() => { document.title = t('nav.' + route) + ' · ' + t('brand.name') }, [route, st.lang]);
  useEffect(() => startLive(), []);   // реальные оценки со страницы гостя
  useEffect(() => setMore(false), [route]);   // лист «Ещё» закрывается при любом переходе

  const badge = openAlerts().filter(r => inScope(r.z.st)).length;
  const View = VIEW[route] || Overview;
  return (
    <div className="app">
      <a className="skip" href="#main">{t('nav.skip')}</a>
      {!narrow && <Sidebar route={route} badge={badge} />}
      {narrow && (
        <header className={'navbar' + (scrolled ? ' scrolled' : '')}>
          <AppIcon />
          <AnimatePresence>{scrolled && <motion.span className="navbar-t" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}>{t('nav.' + route)}</motion.span>}</AnimatePresence>
          <span className="sp" />
          <IconButton icon={st.theme === 'dark' ? 'sun' : 'moon'} label={t(st.theme === 'dark' ? 'theme.toLight' : 'theme.toDark')} onClick={() => setTheme(st.theme === 'dark' ? 'light' : 'dark')} size={18} />
        </header>
      )}
      <main className="main" id="main" tabIndex={-1}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={route} className="view" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: .22, ease: [.22, 1, .36, 1] }}>
            <Suspense fallback={<div className="loading-v" />}><View /></Suspense>
          </motion.div>
        </AnimatePresence>
        <div className="foot">{t('foot.note', { n: fmt(DATA.count || ST.filter(s => !s.hotel).length), date: (DATA.updated || '').split('-').reverse().join('.') })}</div>
      </main>
      {narrow && (
        <nav className="tabbar" aria-label={t('nav.aria')}>
          <LayoutGroup id="tabs">
            {TABS.map(k => (
              <a key={k} href={'#' + k} className={'tab' + (route === k ? ' on' : '')} aria-current={route === k ? 'page' : undefined}>
                <motion.span animate={{ scale: route === k ? 1.08 : 1 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }}><Icon name={k} size={25} stroke={route === k ? 2.1 : 1.7} /></motion.span>
                <span>{t('nav.' + k)}</span>
                {k === 'alerts' && badge > 0 && <span className="tab-bd">{badge}</span>}
              </a>
            ))}
            <button type="button" className={'tab' + (!TABS.includes(route) ? ' on' : '')} onClick={() => setMore(true)}>
              <Icon name="more" size={25} stroke={2.2} /><span>{!TABS.includes(route) ? t('nav.' + route) : t('ui.more')}</span>
            </button>
          </LayoutGroup>
        </nav>
      )}
      {narrow && <MoreSheet open={more} onClose={() => setMore(false)} route={route} />}
      <Sheet open={!!st.station} onClose={closeStation} label={st.station ? st.station.num : ''} header={st.station && <StationHeader s={st.station} />}>
        {st.station && <StationSheet s={st.station} />}
      </Sheet>
      <ExportDialog />
      <Toast />
    </div>
  );
}

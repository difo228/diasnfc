import { createRoot } from 'react-dom/client';
import '@fontsource-variable/golos-text';
import 'leaflet/dist/leaflet.css';
import './styles/base.css';
import './styles/sections.css';
import './styles/map.css';
import './lib/i18n-extra.js';
import { setAssetBase } from './lib/assets.js';
import { setUiText } from './ui/text.js';
import { t } from './lib/i18n.jsx';
import App from './App.jsx';

setAssetBase('./');
setUiText(t);
createRoot(document.getElementById('root')).render(<App />);

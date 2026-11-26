// Настройки карты АЗС. Ключи API (если перейдёте на коммерческие тайлы) — только здесь, в коде их нет.
window.MAP_CONFIG = {
  center: [48.3, 67.6],     // центр Казахстана
  zoom: 5,
  maxZoom: 19,
  selectZoom: 15,           // масштаб при выборе АЗС
  nearestCount: 3,          // сколько ближайших АЗС подсвечивать
  cluster: { disableAtZoom: 13 },   // с этого масштаба кластеры распадаются на отдельные маркеры

  keys: { maptiler: '' },   // ключи API — сюда (сейчас не нужны)

  // Подложка. «Схема» — OpenStreetMap: дома, номера домов, АЗС, магазины, остановки (в Esri по Казахстану этого почти нет).
  // «Спутник» — снимки Esri с дорогами и подписями. Переключатель «Схема | Спутник» — слева сверху на карте.
  // OSM по правилам своего бесплатного сервера требует Referer — адрес сайта. При открытии index.html с диска (file://)
  // его нет, и OSM отвечает картинкой «Access blocked». Поэтому OSM работает только на сайте (https): свой домен или GitHub Pages.
  // С диска «Схема» берёт fallbackProvider, а по умолчанию открывается «Спутник» (работает и с диска).
  // Для продакшна без ограничений — провайдер с ключом (MapTiler, 2GIS): см. пример в конце tileProviders.
  tileProvider: 'osm',
  fallbackProvider: 'esri',
  satProvider: 'satellite',
  tileProviders: {
    osm: {
      requiresHttp: true,
      light: {
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
        options: { maxZoom: 19 }
      },
      dark: {   // та же карта, перекрашенная CSS-фильтром
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
        options: { maxZoom: 19 },
        invert: true
      }
    },
    satellite: {   // снимки + слой дорог + подписи городов; одинаково в светлой и тёмной теме
      light: {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        layers: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
          'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'
        ],
        attribution: 'Снимки &copy; <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a>, Maxar, Earthstar Geographics',
        options: { maxZoom: 19, maxNativeZoom: 19 },
        sat: true
      }
    },
    esri: {
      light: {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles &copy; <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> &mdash; Esri, HERE, Garmin, USGS, <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
        options: { maxZoom: 19, maxNativeZoom: 19 }
      },
      dark: {   // та же карта, перекрашенная CSS-фильтром (как на референсе)
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles &copy; <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> &mdash; Esri, HERE, Garmin, USGS, <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
        options: { maxZoom: 19, maxNativeZoom: 19 },
        invert: true
      }
    },
    carto: {   // готовые светлый и тёмный стили; без Referer требует ключ (водяной знак «API KEY REQUIRED»)
      requiresHttp: true,
      light: {
        url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>',
        options: { subdomains: 'abcd', maxZoom: 20 }
      },
      dark: {
        url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>',
        options: { subdomains: 'abcd', maxZoom: 20 }
      }
    }
    // С ключом (MapTiler), для продакшна:
    // maptiler: { light: { url: 'https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key={apiKey}', options: { apiKey: '…' }, attribution: '&copy; MapTiler &copy; OpenStreetMap' },
    //             dark:  { url: 'https://api.maptiler.com/maps/streets-v2-dark/{z}/{x}/{y}.png?key={apiKey}', options: { apiKey: '…' }, attribution: '&copy; MapTiler &copy; OpenStreetMap' } }
  },

  // «Построить маршрут»: основной навигатор и запасные ссылки. {lat},{lng} — координаты АЗС.
  route: {
    provider: 'yandex',
    urls: {
      yandex: 'https://yandex.kz/maps/?rtext=~{lat}%2C{lng}&rtt=auto',
      '2gis': 'https://2gis.kz/geo/{lng}%2C{lat}',
      google: 'https://www.google.com/maps/dir/?api=1&destination={lat}%2C{lng}'
    },
    names: { yandex: 'Яндекс Карты', '2gis': '2GIS', google: 'Google Maps' }
  }
};

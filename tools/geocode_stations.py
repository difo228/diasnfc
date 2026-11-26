#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Геокодинг АЗС в data/stations.js.

    python3 tools/geocode_stations.py data/stations.js            # найти координаты, где lat/lng = null
    python3 tools/geocode_stations.py data/stations.js --verify   # + сверить точки с coordCheck: true (отчёт, без замены)
    python3 tools/geocode_stations.py data/stations.js --verify --apply   # + заменить явно неверные точки

Провайдер выбирается переменной окружения GEOCODER (по умолчанию nominatim):
    GEOCODER=nominatim                      — бесплатно, не чаще 1 запроса в секунду (правило OSM)
    GEOCODER=yandex  YANDEX_GEOCODER_KEY=…   — Яндекс Геокодер
    GEOCODER=2gis    DGIS_API_KEY=…          — 2GIS Catalog API
Ключи берутся только из окружения, в код и в данные не попадают.
Ответы кэшируются в tools/geocode_cache.json, повторный запуск не делает лишних запросов.
"""
import json, math, os, re, sys, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE_FILE = os.path.join(HERE, 'geocode_cache.json')
UA = 'petroretail-nfc-prototype/1.0 (station map geocoding)'   # Nominatim требует понятный User-Agent
PROVIDER = os.environ.get('GEOCODER', 'nominatim')

# ---------- чтение / запись данных ----------
def load(path):
    txt = open(path, encoding='utf-8').read()
    i = txt.index('window.STATIONS_DATA')
    head, body = txt[:i], txt[txt.index('{', i):txt.rindex('}') + 1]
    return head, json.loads(body)


def save(path, head, data):
    st = data.pop('stations')
    lines = [head + 'window.STATIONS_DATA=' + json.dumps(data, ensure_ascii=False)[:-1] + ',"stations":[',
             ',\n'.join(json.dumps(s, ensure_ascii=False) for s in st), ']};']
    open(path, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    data['stations'] = st


def km(a, b):
    """Расстояние по прямой, км."""
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))

# ---------- провайдеры ----------
_last = [0.0]
def _get(url, headers=None):
    wait = 1.1 - (time.time() - _last[0])            # ≤ 1 запроса в секунду
    if wait > 0:
        time.sleep(wait)
    _last[0] = time.time()
    req = urllib.request.Request(url, headers={'User-Agent': UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode('utf-8'))


PREC = {'house': 1, 'building': 1, 'amenity': 1, 'shop': 1, 'road': 2, 'street': 2,
        'village': 3, 'town': 3, 'city': 3, 'hamlet': 3, 'suburb': 3, 'neighbourhood': 3, 'locality': 3,
        'isolated_dwelling': 3, 'county': 4, 'district': 4, 'municipality': 4, 'state': 5, 'region': 5}
PREC_NAME = {1: 'house', 2: 'street', 3: 'settlement', 4: 'district', 5: 'region'}


def geocode(q):
    """-> (lat, lng, precision, label) или None."""
    if PROVIDER == 'yandex':
        key = os.environ.get('YANDEX_GEOCODER_KEY')
        if not key:
            sys.exit('Нужна переменная YANDEX_GEOCODER_KEY')
        u = 'https://geocode-maps.yandex.ru/1.x/?' + urllib.parse.urlencode({'apikey': key, 'geocode': q, 'format': 'json', 'lang': 'ru_RU', 'results': 1})
        fm = _get(u)['response']['GeoObjectCollection']['featureMember']
        if not fm:
            return None
        g = fm[0]['GeoObject']
        lng, lat = map(float, g['Point']['pos'].split())
        kind = g['metaDataProperty']['GeocoderMetaData'].get('kind', '')
        prec = {'house': 1, 'street': 2, 'locality': 3, 'district': 4}.get(kind, 5)
        return lat, lng, prec, g['metaDataProperty']['GeocoderMetaData'].get('text', '')
    if PROVIDER == '2gis':
        key = os.environ.get('DGIS_API_KEY')
        if not key:
            sys.exit('Нужна переменная DGIS_API_KEY')
        u = 'https://catalog.api.2gis.com/3.0/items/geocode?' + urllib.parse.urlencode({'q': q, 'fields': 'items.point', 'key': key})
        items = _get(u).get('result', {}).get('items', [])
        if not items:
            return None
        it = items[0]
        prec = {'building': 1, 'street': 2, 'adm_div': 3}.get(it.get('type'), 4)
        return it['point']['lat'], it['point']['lon'], prec, it.get('full_name', it.get('name', ''))
    u = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode(
        {'q': q, 'format': 'jsonv2', 'countrycodes': 'kz', 'limit': 1, 'accept-language': 'ru'})
    res = _get(u)
    if not res:
        return None
    r = res[0]
    prec = PREC.get(r.get('addresstype') or r.get('type'), 3 if r.get('place_rank', 30) < 26 else 2)
    return float(r['lat']), float(r['lon']), prec, r.get('display_name', '')

# ---------- запросы из адреса ----------
SETTLEMENT = re.compile(r'(?<![\w\-/])(?:город|Город|г\.|село|с\.|поселок|пос\.|п\.|ст\.)\s*([А-ЯЁӘҚҒҢӨҰҮІ][\w\-]+(?:\s[А-ЯЁӘҚҒҢӨҰҮІ][\w\-]+(?![\w\-]*\.))?)')
STREET = re.compile(r'(улица|ул\.|проспект|пр\.|пр-т|шоссе|шос\.|микрорайон|мкр\.)\s*([^,()]+?)(?:,\s*|\s+)(?:д\.|дом|зд\.|здание|ст-е|строение|стр\.)?\s*(\d+[\w/]*)?\s*(?:,|$|\()')
DISTRICT = re.compile(r'([А-ЯЁ][\w\-]+ий)\s+(?:район|р-н)|(?:район|р-н)\s+([А-ЯЁӘ][\w\-]+)')
REGION = re.compile(r'([А-ЯЁ][\w\-]+ая)\s+(?:область|обл)|обл\.\s+([А-ЯЁ][\w\-]+ая)')


def queries(addr):
    a = re.sub(r'\([^)]*\)', '', ' '.join(addr.split()))
    sett = SETTLEMENT.search(a)
    reg = REGION.search(a)
    reg = (reg[1] or reg[2]) + ' область' if reg else ''
    dist = DISTRICT.search(a)
    dist = (dist[1] + ' район') if dist and dist[1] else (dist[2] + ' район' if dist else '')
    out = []
    st = STREET.search(a)
    if st and sett:
        kind = {'ул.': 'улица', 'пр.': 'проспект', 'пр-т': 'проспект', 'шос.': 'шоссе', 'мкр.': 'микрорайон'}.get(st[1], st[1])
        house = st[3] or ''
        for h in dict.fromkeys([house, re.sub(r'[^\d/]+$', '', house)]):   # «89В», затем «89» (соседний дом)
            out.append(', '.join(x for x in [(kind + ' ' + st[2].strip() + ' ' + h).strip(), sett[1]] if x))
    if sett:
        out.append(', '.join(x for x in [sett[1], reg or dist] if x))
    if dist:
        out.append(', '.join(x for x in [dist, reg] if x))
    return list(dict.fromkeys(out))

# ---------- основной код ----------
def main(path, verify=False, apply=False):
    cache = json.load(open(CACHE_FILE, encoding='utf-8')) if os.path.exists(CACHE_FILE) else {}
    head, data = load(path)
    st = data['stations']

    def lookup(q):
        k = PROVIDER + '|' + q
        if k not in cache:
            try:
                cache[k] = geocode(q)
            except Exception as e:  # сеть/лимит — пропускаем, попробуем в следующий раз
                print('  ! ошибка запроса', q, e)
                return None
            json.dump(cache, open(CACHE_FILE, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
        return cache[k]

    def branch_ok(s, p):
        """Защита от однофамильцев: точка не дальше 450 км от других АЗС того же филиала."""
        same = [(x['lat'], x['lng']) for x in st if x is not s and x.get('branch') == s.get('branch') and x.get('lat') is not None]
        return not same or min(km(p, q) for q in same) < 450

    def best(s):
        """Перебираем варианты запроса и берём самый точный результат (дом > улица > нас. пункт > район)."""
        found = None
        for q in queries(s['addr']['ru']):
            r = lookup(q)
            if r and branch_ok(s, r[:2]) and (found is None or r[2] < found[1][2]):
                found = (q, r)
                if r[2] == 1:
                    break
        return found or (None, None)

    failed, found, checked = [], [], []
    for s in st:
        if s.get('lat') is None:
            q, r = best(s)
            if r:
                exact = r[2] == 1 and q == queries(s['addr']['ru'])[0]
                s['lat'], s['lng'] = round(r[0], 6), round(r[1], 6)
                s['coordSrc'] = PROVIDER
                s['geoPrecision'] = PREC_NAME[r[2]] if r[2] > 1 or exact else 'nearby'   # nearby — соседний дом
                s['coordCheck'] = not exact   # не точный дом — уточнить на месте
                found.append((s['num'], PREC_NAME[r[2]], q, r[3][:90]))
            else:
                failed.append(s['num'])
        elif verify and s.get('coordCheck'):
            q, r = best(s)
            if not r:
                checked.append((s['num'], None, None, 'адрес не найден'))
                continue
            d = km((s['lat'], s['lng']), r[:2])
            if r[2] >= 4:   # найден только район или область — по центру района сверять бессмысленно
                checked.append((s['num'], round(d, 1), PREC_NAME[r[2]], 'не проверить: найден только ' + PREC_NAME[r[2]]))
                continue
            limit = {1: 1.5, 2: 5}.get(r[2], 15)
            far = d > limit
            checked.append((s['num'], round(d, 1), PREC_NAME[r[2]], ('ДАЛЕКО ' if far else 'ок ') + q + ' → ' + r[3][:70]))
            if far and apply and r[2] <= 3:
                s['lat'], s['lng'] = round(r[0], 6), round(r[1], 6)
                s['coordSrc'], s['geoPrecision'] = PROVIDER, PREC_NAME[r[2]]
    save(path, head, data)

    print('Найдены координаты:')
    for x in found:
        print('  ', *x)
    print('Не найдены:', failed or 'нет')
    if verify:
        print('Сверка точек с coordCheck (расстояние до найденного по адресу, км):')
        for x in checked:
            print('  ', *x)


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1], '--verify' in sys.argv, '--apply' in sys.argv)

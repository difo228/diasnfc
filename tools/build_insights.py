#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Сборка data/insights.js — цифры для разделов «Рейтинг» и «Проблемы».

    python3 tools/build_insights.py "журнал ОККС 2026.xlsx" "рейтинг локаций ТП.xlsx" data/insights.js

Из журнала обращений берутся ТОЛЬКО агрегаты (количество по месяцам, типам, каналам, филиалам и АЗС).
Имена гостей, телефоны, тексты обращений и ФИО сотрудников в файл не попадают.
Итоги отчёта «Тайный покупатель. Уровень сервиса 2026» (PDF) внесены вручную в MS_REPORT ниже.
"""
import collections, datetime, json, re, sys

try:
    import openpyxl
except ImportError:
    sys.exit('Нужен пакет openpyxl: pip install openpyxl')

MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь']
# филиал в журнале -> id филиала в data/stations.js
FIL = {'АПО': 1, 'АСТАНА': 1, 'ААО': 2, 'АЛМАТЫ': 2, 'АКО': 3, 'АКТОБЕ': 4, 'ЗКО': 5, 'АТЫРАУ': 6,
       'ЖКЮКО': 8, 'КАРАГАНДА': 9, 'КАР. ОБЛ.': 9, 'ВКО': 10, 'СКО': 11}
# тип обращения -> ключ подтипа (порядок важен: первое совпадение)
TYPES = [
    (r'грубост', 'rude'), (r'нехватка персонала', 'staff'), (r'не правильно подсчитали', 'miscount'),
    (r'не выдали чек', 'receipt'), (r'язык обслуживания', 'language'), (r'не рассказали про акцию|^акция', 'promo'),
    (r'точность налива', 'accuracy'), (r'не рабочие пистолеты', 'pistols'), (r'^тех', 'tech'),
    (r'ограничени', 'limits'), (r'качество топлива|^топливо$', 'fuel'),
    (r'закрытый туалет', 'wcClosed'), (r'платный туалет', 'wcPaid'), (r'грязный туалет', 'wcDirty'),
    (r'отсутствие расходников', 'wcSupplies'), (r'туалет', 'wcOther'),
    (r'оплат', 'payment'), (r'простой', 'downtime'),
    (r'сбои программы|не рабочие терминалы|плохая связь|проблемы со связью', 'connection'),
    (r'ценник', 'prices'), (r'просрочен|отравлени', 'expired'), (r'гастро|минимарт|вкус|брак', 'shop'),
    (r'территория', 'territory'), (r'vlife|бесконтакт|яндекс', 'digital'),
    (r'^сервис$', 'service'),
]
GROUP = {'rude': 'service', 'staff': 'service', 'miscount': 'service', 'receipt': 'service', 'language': 'service',
         'promo': 'service', 'service': 'service', 'accuracy': 'tech', 'pistols': 'tech', 'tech': 'tech',
         'fuel': 'fuel', 'limits': 'fuel', 'wcClosed': 'wc', 'wcPaid': 'wc', 'wcDirty': 'wc', 'wcSupplies': 'wc',
         'wcOther': 'wc', 'payment': 'payment', 'downtime': 'downtime', 'connection': 'connection',
         'prices': 'shop', 'expired': 'shop', 'shop': 'shop', 'territory': 'territory', 'digital': 'digital',
         'other': 'other'}
LAT = str.maketrans('АВСЕНКМОРТХ', 'ABCEHKMOPTX')


def subtype(t):
    t = (t or '').strip().lower()
    for rx, k in TYPES:
        if re.search(rx, t):
            return k
    return 'other'


def norm_station(v):
    s = str(v or '').strip().upper().translate(LAT).replace('–', '-')
    m = re.match(r'^([A-Z])\s*-?\s*(\d{3})', s)
    return f'{m[1]}-{m[2]}' if m else None


def complaints(path):
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    rows = []
    for m in MONTHS:
        if m not in wb.sheetnames:
            continue
        data = list(wb[m].iter_rows(values_only=True))
        hdr = [str(h).strip() if h else '' for h in data[0]]
        col = {h: i for i, h in enumerate(hdr)}
        ch_col = next(i for h, i in col.items() if h.startswith('Канал'))
        for r in data[1:]:
            if not any(c not in (None, '') for c in r):
                continue
            rows.append({'m': MONTHS.index(m), 'type': subtype(r[col['Тип обращения']]),
                         'ch': str(r[ch_col] or '').strip(), 'fil': FIL.get(str(r[col['Филиал']] or '').strip().upper()),
                         'st': norm_station(r[col['АЗС']]), 'kind': str(r[col['Категория обращения']] or '').strip()})
    months = sorted({r['m'] for r in rows})
    by_month = [sum(1 for r in rows if r['m'] == m) for m in months]
    ch = collections.Counter(r['ch'] for r in rows)
    main_ch = {'Колл-центр': 'callcenter', 'Otvetkz': 'otvet', 'Инстаграм': 'instagram', 'Vlife': 'vlife', '2ГИС': '2gis', 'Почта': 'mail'}
    channels = {v: ch.get(k, 0) for k, v in main_ch.items()}
    channels['other'] = len(rows) - sum(channels.values())
    types = collections.Counter(r['type'] for r in rows)
    type_month = {k: [sum(1 for r in rows if r['m'] == m and r['type'] == k) for m in months] for k in types}
    fil = collections.defaultdict(collections.Counter)
    st = collections.defaultdict(collections.Counter)
    for r in rows:
        if r['fil']:
            fil[r['fil']][r['type']] += 1
        if r['st']:
            st[r['st']][r['type']] += 1
    return {
        'period': {'from': MONTHS[months[0]], 'to': MONTHS[months[-1]], 'year': 2026, 'months': [MONTHS[m] for m in months]},
        'total': len(rows), 'byMonth': by_month, 'channels': channels,
        'kinds': dict(collections.Counter(r['kind'] for r in rows)),
        'types': dict(types.most_common()), 'typeMonth': type_month, 'groups': GROUP,
        'byBranch': {str(k): dict(v) for k, v in sorted(fil.items())},
        'byStation': {k: dict(v) for k, v in sorted(st.items())},
        'noStation': sum(1 for r in rows if not r['st']),
    }


def ms_rating(path):
    """Рейтинг локаций ТП: строки «Филиал по …» и «X-000 - адрес» с баллом 0–100."""
    ws = openpyxl.load_workbook(path, data_only=True).active
    rows = list(ws.iter_rows(values_only=True))
    period = str(rows[0][1])
    BR = [('Восточно', 10), ('Западно', 5), ('Северо', 11), ('Атырау', 6), ('Шымкент', 8), ('Актюбин', 4),
          ('Акмолин', 3), ('Карагандин', 9), ('Алматы', 2), ('Астана', 1)]
    branches, stations, cur = {}, {}, None
    for name, val in rows[1:]:
        if not name or val is None:
            continue
        name = str(name).replace('​', '').strip()
        if name.startswith('Филиал'):
            cur = next((i for k, i in BR if k in name), None)
            branches[str(cur)] = round(float(val), 2)
        else:
            code = norm_station(name)
            if code:
                stations[code] = {'score': round(float(val), 2), 'branch': cur,
                                  'label': name.split(' - ', 1)[1].strip() if ' - ' in name else ''}
    return {'period': period, 'branches': branches, 'stations': stations}


# Итоги отчёта «Тайный покупатель. Уровень сервиса в 2026» (Служба управления клиентским сервисом), июль 2026.
# Баллы — % выполнения стандарта. nfc: как это ловит NFC-табличка: 'yes' — напрямую, 'part' — частично, 'no' — другой инструмент.
MS_REPORT = {
    'period': '07.2026', 'forms': 160, 'stationsVisited': 80,
    'total': 67.24, 'totalPrev': 80.0, 'subjective': 78.04,
    'index': {'clean': 92.05, 'operator': 52.47, 'cashier': 54.42},
    'branches2025': {'10': 81, '5': 79, '11': 84, '6': 80, '8': 78, '4': 86, '3': 81, '9': 78, '2': 75, '1': 79},
    'wait': {'operator': {'avg': '2:01', 'max': '59:00'}, 'cashier': {'avg': '1:12', 'max': '10:00'}},
    'subjectiveParts': {'speed': 82.25, 'interior': 80.50, 'competence': 79.13, 'politeness': 77.13, 'sales': 71.19},
    # блоки анкеты: ключ, балл, роль (operator | cashier), зона NFC, покрытие, слабые пункты (ключ, балл)
    'blocks': [
        {'k': 'territory', 'role': 'operator', 'score': 95.60, 'zone': 'exit', 'nfc': 'part', 'items': [['bins', 91.25], ['pumpsClean', 92.50]]},
        {'k': 'showcase', 'role': 'operator', 'score': 96.38, 'zone': 'kassa', 'nfc': 'part', 'items': [['pricesOut', 94.38]]},
        {'k': 'opLook', 'role': 'operator', 'score': 86.97, 'zone': 'fuel', 'nfc': 'no', 'items': [['opBadge', 50.00]]},
        {'k': 'opGreet', 'role': 'operator', 'score': 81.44, 'zone': 'fuel', 'nfc': 'yes', 'items': [['op20s', 89.00], ['opHello', 71.57]]},
        {'k': 'opTalk', 'role': 'operator', 'score': 72.50, 'zone': 'fuel', 'nfc': 'yes', 'items': [['opPump', 64.36], ['opFull', 20.79]]},
        {'k': 'opSell', 'role': 'operator', 'score': 10.73, 'zone': 'fuel', 'nfc': 'part', 'items': [['opWasher', 11.65], ['opGlass', 9.80]]},
        {'k': 'opBye', 'role': 'operator', 'score': 51.61, 'zone': 'fuel', 'nfc': 'part', 'items': [['opBye', 51.61]]},
        {'k': 'hall', 'role': 'cashier', 'score': 96.79, 'zone': 'exit', 'nfc': 'yes', 'items': [['grill', 82.22], ['floor', 92.50], ['pricesIn', 93.13]]},
        {'k': 'wcPaid', 'role': 'cashier', 'score': 63.81, 'zone': 'wc', 'nfc': 'yes', 'items': [['wcWhy', 45.71], ['wcRefund', 28.57]]},
        {'k': 'wc', 'role': 'cashier', 'score': 83.24, 'zone': 'wc', 'nfc': 'yes', 'items': [['wcWalls', 73.86], ['wcSmell', 77.12], ['wcPlumb', 82.35]]},
        {'k': 'caLook', 'role': 'cashier', 'score': 86.88, 'zone': 'kassa', 'nfc': 'no', 'items': [['caBadge', 66.88]]},
        {'k': 'caGreet', 'role': 'cashier', 'score': 78.15, 'zone': 'kassa', 'nfc': 'yes', 'items': [['caHello', 68.75]]},
        {'k': 'caTalk', 'role': 'cashier', 'score': 71.17, 'zone': 'kassa', 'nfc': 'yes', 'items': [['caVlife', 18.03], ['caPromo', 21.25]]},
        {'k': 'caSell', 'role': 'cashier', 'score': 27.23, 'zone': 'kassa', 'nfc': 'part', 'items': [['caCross', 21.48]]},
        {'k': 'caBye', 'role': 'cashier', 'score': 65.81, 'zone': 'kassa', 'nfc': 'part', 'items': []},
    ],
    'incidents': {'opChat': 3, 'caChat': 15, 'caRude': 1},
    # отчёт подрядчика «Тайный покупатель», волна 2 — для сравнения методик
    'agency': {'nps': 95.8, 'territory': 100, 'wc': 93, 'activity': 5.6},
}


def main(ok_path, ms_path, out):
    data = {'updated': datetime.date.today().isoformat(), 'complaints': complaints(ok_path),
            'ms': dict(MS_REPORT, rating=ms_rating(ms_path))}
    head = ['// Сводные данные для разделов «Рейтинг» и «Проблемы». Сгенерировано tools/build_insights.py.',
            '// complaints — журнал обращений гостей ОККС (только количества, без персональных данных);',
            '// ms — тайный покупатель: итоги отчёта 07.2026 и рейтинг локаций.']
    open(out, 'w', encoding='utf-8').write('\n'.join(head) + '\nwindow.INSIGHTS=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
    c = data['complaints']
    print(f"Обращений: {c['total']} ({c['period']['from']}–{c['period']['to']}), АЗС с обращениями: {len(c['byStation'])}, без АЗС: {c['noStation']}")
    print(f"ТП: {len(data['ms']['rating']['stations'])} АЗС, {len(data['ms']['rating']['branches'])} филиалов, период {data['ms']['rating']['period']}")
    print('Типы:', c['types'])


if __name__ == '__main__':
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2], sys.argv[3])

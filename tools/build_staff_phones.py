#!/usr/bin/env python3
"""Список сотрудников с кнопочными телефонами (Excel) → data/staff_phones.js.

В сайт попадают ТОЛЬКО количества по АЗС и должностям — без ФИО.
Номера АЗС из файла приводятся к формату базы: «АЗС_M-96» → M-096, «С-40» (кириллица) → C-040,
«СОДО  В-170» → B-170. Строки без номера АЗС (например, «ТС» — водитель) идут в notStation.

Запуск: python3 tools/build_staff_phones.py "кнопочные телефоны.xlsx" data/staff_phones.js
"""
import json
import re
import sys
from collections import Counter, OrderedDict
from datetime import date

import openpyxl

CYR = str.maketrans('АВСЕНКМОРТХ', 'ABCEHKMOPTX')


def norm_num(raw):
    s = str(raw or '').upper().translate(CYR)
    m = re.search(r'([A-Z])\s*-\s*(\d{1,3})\b', s)
    return f'{m.group(1)}-{int(m.group(2)):03d}' if m else None


def main(src, out, stations_js='data/stations.js'):
    ws = openpyxl.load_workbook(src, data_only=True).active
    known = set(re.findall(r'"num":\s*"([A-Z]-\d{3})"', open(stations_js, encoding='utf-8').read()))
    by_st, roles, not_station, unknown = OrderedDict(), Counter(), Counter(), OrderedDict()
    total = 0
    for row in ws.iter_rows(min_row=2, values_only=True):
        if not row or not row[4]:          # нет ФИО — пустая строка
            continue
        if 'кнопоч' not in str(row[5] or '').lower():
            continue
        total += 1
        role = str(row[3] or '').strip()
        roles[role] += 1
        num = norm_num(row[2])
        if not num:
            not_station[role] += 1
            continue
        by_st[num] = by_st.get(num, 0) + 1
        if num not in known:
            unknown[num] = str(row[2]).strip()
    data = {
        'source': {'ru': 'список сотрудников с кнопочными телефонами (Excel)', 'kk': 'түймелі телефоны бар қызметкерлер тізімі (Excel)'},
        'updated': date.today().isoformat(),
        'total': total,
        'roles': dict(roles),
        'byStation': by_st,                      # номер АЗС → сколько сотрудников с кнопочным телефоном
        'notStation': dict(not_station),         # без АЗС (водитель бензовоза и т. п.)
        'unknown': unknown,                      # номера, которых нет в data/stations.js
    }
    with open(out, 'w', encoding='utf-8') as f:
        f.write('// Сотрудники с кнопочными телефонами (без смартфона): только количества, без ФИО.\n')
        f.write('// Сгенерировано tools/build_staff_phones.py — не править вручную.\n')
        f.write('window.STAFF_PHONES = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n')
    print(f'{total} сотрудников, {len(by_st)} АЗС, без АЗС: {dict(not_station)}, нет в базе: {dict(unknown)}')


if __name__ == '__main__':
    main(*sys.argv[1:3])

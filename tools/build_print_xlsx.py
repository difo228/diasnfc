#!/usr/bin/env python3
"""Ссылки для NFC-чипов: manifest.json (из tools/build_print.js) → links.xlsx.
Страница N в production.pdf = строка N на листе «Таблички».
Запуск: python3 tools/build_print_xlsx.py <папка вывода build_print.js>"""
import json
import os
import sys
from collections import Counter

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

out = sys.argv[1]
d = json.load(open(os.path.join(out, 'manifest.json'), encoding='utf-8'))
ZONE = {'kassa': 'Касса', 'fuel': 'Заправщик', 'exit': 'Выход', 'wc': 'Туалет'}
head_fill = PatternFill('solid', fgColor='141518')
head_font = Font(bold=True, color='FFFFFF')

wb = Workbook()
ws = wb.active
ws.title = 'Таблички'
cols = [('Страница PDF\n页码 · Page', 9), ('АЗС\n加油站 · Station', 10), ('Сеть\n品牌 · Brand', 13), ('Шаблон\n版本 · Design', 11),
        ('Зона\n区域 · Zone', 12), ('Ссылка NFC — записать в чип\nNFC链接（写入芯片）· NFC link', 48), ('Ссылка в QR — уже напечатана\n二维码链接 · QR link', 50),
        ('Город', 18), ('Филиал', 40), ('Адрес', 60), ('Туалет в БД ЭХО', 12)]
for i, (h, w) in enumerate(cols, 1):
    c = ws.cell(row=1, column=i, value=h)
    c.fill, c.font = head_fill, head_font
    c.alignment = Alignment(wrap_text=True, vertical='center')
    ws.column_dimensions[get_column_letter(i)].width = w
ws.row_dimensions[1].height = 44
for p in d['pages']:
    wc = '' if p['wcDb'] is None else ('да' if p['wcDb'] else 'нет — уточнить')
    ws.append([p['page'], p['num'], p['brand'], p['template'], ZONE[p['zone']], p['nfc'], p['qr'], p['city'], p['branch'], p['addr'], wc])
ws.freeze_panes = 'C2'
ws.auto_filter.ref = f"A1:{get_column_letter(len(cols))}{len(d['pages']) + 1}"

s2 = wb.create_sheet('Шаблоны')
s2.append(['Шаблон · 版本', 'Сеть', 'Зона', 'Количество · 数量'])
cnt = Counter(p['template'] for p in d['pages'])
for t in d['templates']:
    s2.append([t['id'], t['brand'], t['zone'], cnt.get(t['id'], 0)])
s2.append(['Итого', '', '', sum(cnt.values())])
for c in s2[1]:
    c.fill, c.font = head_fill, head_font
for col, w in zip('ABCD', (14, 14, 12, 16)):
    s2.column_dimensions[col].width = w

s3 = wb.create_sheet('Справка')
wcno = sum(1 for p in d['pages'] if p['wcDb'] is False)
for line in [
    'Страница N в production.pdf = строка N на листе «Таблички» (номер в первой колонке).',
    'Ссылка NFC записывается в чип как URI (NDEF). Ссылка в QR отличается окончанием «-qr» — по нему видно, чем открыли.',
    f"Адрес страницы гостя: {d['base']}",
    f"Всего уникальных табличек: {len(d['pages'])}.",
    f"Туалет: в базе ЭХО отмечен не на всех АЗС — у {wcno} табличек «Туалет» стоит «нет — уточнить». Если туалета нет, эту табличку можно не печатать.",
]:
    s3.append([line])
s3.column_dimensions['A'].width = 120
wb.save(os.path.join(out, 'links.xlsx'))
print('links.xlsx:', len(d['pages']), 'rows')

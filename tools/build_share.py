#!/usr/bin/env python3
"""Версия сайта для заказчика — без цен проекта.

Копирует проект в share/petroretail-nfc и собирает share/petroretail-nfc.zip, НЕ включая:
  data/prices.js — без него сайт скрывает калькулятор, строку «Стоимость» и суммы в «Метках»;
  README.md, tools/, guest/, share/ — внутренние материалы.
Затем проверяет, что в копии нет сумм в тенге.

Запуск из папки проекта: python3 tools/build_share.py
"""
import os
import re
import shutil
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'share')
SITE = os.path.join(OUT, 'petroretail-nfc')
SKIP_DIRS = {'tools', 'guest', 'share', '.git', '__pycache__'}
SKIP_FILES = {'README.md', os.path.join('data', 'prices.js')}

HOWTO = """Petroretail NFC — как открыть

1. Распакуйте архив целиком (не открывайте файлы прямо из окна архива).
2. Откройте папку petroretail-nfc и дважды щёлкните index.html.
   Лучше всего — в Chrome или Edge на компьютере.
3. Нужен интернет: карта, шрифты и QR-коды загружаются из сети.

Как устроено касание NFC и почему оно не запускает оплату — в разделе «О проекте»
(меню слева), блок «Касание NFC». Там же QR-коды рабочей страницы гостя: наведите на них камеру телефона.
"""


def main():
    shutil.rmtree(OUT, ignore_errors=True)
    for dirpath, dirnames, filenames in os.walk(ROOT):
        rel = os.path.relpath(dirpath, ROOT)
        if rel == '.':
            dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in filenames:
            r = os.path.normpath(os.path.join(rel, fn))
            if r in SKIP_FILES or fn.endswith(('.zip', '.pyc')) or fn.startswith('.'):
                continue
            dst = os.path.join(SITE, r)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copy2(os.path.join(dirpath, fn), dst)
    with open(os.path.join(OUT, 'КАК ОТКРЫТЬ.txt'), 'w', encoding='utf-8') as f:
        f.write(HOWTO)

    # проверка: суммы вида «1 234 ₸», «5,6 млн ₸» в копии быть не должно
    money = re.compile(r'\d[\d\s .,]*\s*(?:млн\s*)?₸')
    bad = []
    for dirpath, _, filenames in os.walk(SITE):
        if 'vendor' in dirpath:
            continue
        for fn in filenames:
            if fn.endswith(('.js', '.html', '.css')):
                p = os.path.join(dirpath, fn)
                for i, line in enumerate(open(p, encoding='utf-8'), 1):
                    if money.search(line):
                        bad.append(f'{os.path.relpath(p, OUT)}:{i}: {money.search(line).group(0)}')
    if os.path.exists(os.path.join(SITE, 'data', 'prices.js')):
        bad.append('data/prices.js попал в копию')
    if bad:
        print('Найдены суммы — версия для заказчика НЕ собрана:\n  ' + '\n  '.join(bad))
        sys.exit(1)

    zpath = os.path.join(OUT, 'petroretail-nfc.zip')
    with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED) as z:
        z.write(os.path.join(OUT, 'КАК ОТКРЫТЬ.txt'), 'КАК ОТКРЫТЬ.txt')
        for dirpath, _, filenames in os.walk(SITE):
            for fn in filenames:
                p = os.path.join(dirpath, fn)
                z.write(p, os.path.relpath(p, OUT))
    print(f'Готово: {zpath} ({os.path.getsize(zpath) // 1024} КБ), цен нет')


if __name__ == '__main__':
    main()

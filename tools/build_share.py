#!/usr/bin/env python3
"""Версия сайта для заказчика — без цен проекта.

Собирает `npm run build:share` (Vite, режим share): один файл index.html со всем кодом и стилями
+ папки img/ и vendor/ → share/petroretail-nfc, и упаковывает в share/petroretail-nfc.zip.
В этом режиме data/prices.js не подключается, даже если лежит на диске (см. vite.config.js),
поэтому калькулятор, строка «Стоимость» и суммы в «Метках» скрыты. Затем проверяет, что сумм в тенге нет.
Файл открывается двойным щелчком — без сервера.

Запуск из папки проекта (нужны Node.js и `npm install`): python3 tools/build_share.py
"""
import os
import re
import shutil
import subprocess
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'share')
SITE = os.path.join(OUT, 'petroretail-nfc')

HOWTO = """Petroretail NFC — как открыть

1. Распакуйте архив целиком (не открывайте файлы прямо из окна архива).
2. Откройте папку petroretail-nfc и дважды щёлкните index.html.
   Лучше всего — в Chrome, Edge или Safari на компьютере.
3. Нужен интернет: подложка карты загружается из сети.

Как устроено касание NFC и почему оно не запускает оплату — в разделе «О проекте»
(меню слева), блок «Касание NFC». Там же QR-коды рабочей страницы гостя: наведите на них камеру телефона.
"""


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8')   # кириллица в консоли Windows
    except Exception:
        pass
    shutil.rmtree(OUT, ignore_errors=True)
    npm = 'npm.cmd' if os.name == 'nt' else 'npm'
    r = subprocess.run([npm, 'run', 'build:share'], cwd=ROOT)
    if r.returncode != 0:
        print('Сборка не удалась (npm run build:share). Выполните npm install и повторите.')
        sys.exit(1)
    with open(os.path.join(OUT, 'КАК ОТКРЫТЬ.txt'), 'w', encoding='utf-8') as f:
        f.write(HOWTO)

    # проверка: суммы вида «1 234 ₸», «5,6 млн ₸» в копии быть не должно (библиотеки в vendor/ не проверяем)
    money = re.compile(r'\d[\d\s .,]*\s*(?:млн\s*)?₸')
    bad = []
    for dirpath, _, filenames in os.walk(SITE):
        if 'vendor' in dirpath:
            continue
        for fn in filenames:
            if fn.endswith(('.js', '.html', '.css')):
                p = os.path.join(dirpath, fn)
                with open(p, encoding='utf-8') as fh:
                    for i, line in enumerate(fh, 1):
                        for m in money.finditer(line):
                            bad.append(f'{os.path.relpath(p, OUT)}:{i}: {m.group(0)[:40]}')
    with open(os.path.join(SITE, 'index.html'), encoding='utf-8') as fh:
        if re.search(r'window\.PRICES\s*=', fh.read()):
            bad.append('data/prices.js попал в сборку')
    if bad:
        print('Найдены суммы — версия для заказчика НЕ собрана:\n  ' + '\n  '.join(bad[:20]))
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

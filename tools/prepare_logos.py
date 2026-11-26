"""Логотипы без фона → public/img/brands. Запуск: python3 tools/prepare_logos.py <папка исходников> public/img/brands
   Ожидаемые имена исходников: 1.png (Keruen Inn), 3.webp (GasEnergy), 6.jpg (Меркурий), 7.png (Газпром нефть)."""
import sys
from collections import deque
import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
MAX_H = 160


def white_to_alpha(rgb):
    """«Цвет → прозрачность» для белого (как Color to Alpha в GIMP): мягкие края без белой каймы."""
    c = rgb.astype(np.float64) / 255.0
    a = np.max(1.0 - c, axis=2)
    out = np.zeros(c.shape[:2] + (4,))
    nz = a > 1e-6
    for k in range(3):
        ch = np.ones_like(a)
        ch[nz] = (c[..., k][nz] - (1.0 - a[nz])) / a[nz]
        out[..., k] = np.clip(ch, 0, 1)
    out[..., 3] = a
    return out


def bg_connected(rgb, thr=238):
    """Белые пиксели, связанные с краем картинки (внешний фон), — заливка от краёв."""
    h, w = rgb.shape[:2]
    white = np.all(rgb >= thr, axis=2)
    seen = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if white[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if white[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and white[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    return seen


def dilate(m, r):
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out


def save(arr, name):
    im = Image.fromarray((np.clip(arr, 0, 1) * 255).round().astype(np.uint8), 'RGBA')
    box = im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
    pad = 3
    box = (max(0, box[0] - pad), max(0, box[1] - pad), min(im.width, box[2] + pad), min(im.height, box[3] + pad))
    im = im.crop(box)
    if im.height > MAX_H:
        im = im.resize((round(im.width * MAX_H / im.height), MAX_H), Image.LANCZOS)
    im.save(f'{OUT}/{name}', optimize=True)
    print(name, im.size, round(im.width / im.height, 3))
    return im


# GasEnergy: белый фон → прозрачность
ge = np.array(Image.open(f'{SRC}/3.webp').convert('RGB'))
# цвет знака и надписи — полностью непрозрачный; «белое → прозрачное» только на краях (сглаживание)
white = np.all(ge >= 236, axis=2)
edge = dilate(white, 2) & ~white
out = np.zeros(ge.shape[:2] + (4,)); out[..., :3] = ge / 255.0; out[..., 3] = 1.0
soft = white_to_alpha(ge)
out[edge] = soft[edge]; out[white] = 0.0
save(out, 'gasenergy.png')

# Keruen Inn: внешний фон прозрачный, белые «ki» внутри оранжевого квадрата остаются
ki = np.array(Image.open(f'{SRC}/1.png').convert('RGB'))
orange = (ki[..., 0] > 200) & (ki[..., 1] < 150) & (ki[..., 2] < 90)
ys, xs = np.where(orange)
y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
square = np.zeros(orange.shape, bool); square[y0:y1 + 1, x0:x1 + 1] = True
bg = bg_connected(ki)
out = white_to_alpha(ki)                                 # текст «keruen inn» и края
keep = square & ~dilate(bg, 2)                            # внутренность квадрата — как есть, непрозрачно
out[keep, :3] = ki[keep] / 255.0; out[keep, 3] = 1.0
out[bg] = 0.0
save(out, 'keruen-inn.png')
# вариант для тёмной темы: чёрная надпись → светлая (знак и цвета знака без изменений)
dark = out.copy()
txt = ~square & (out[..., 3] > 0)
dark[txt, 0] = 0.93; dark[txt, 1] = 0.933; dark[txt, 2] = 0.941
save(dark, 'keruen-inn-dark.png')

# Меркурий: в JPG нарисована «шахматка» прозрачности — выделяем красный знак по насыщенности
me = np.array(Image.open(f'{SRC}/6.jpg').convert('RGB')).astype(np.float64)
sat = me[..., 0] - (me[..., 1] + me[..., 2]) / 2.0
strong = sat > 120
red = np.median(me[strong], axis=0) / 255.0
s_full = np.percentile(sat[strong], 60)
a = np.clip((sat - 25) / (s_full - 25), 0, 1)
out = np.zeros(me.shape[:2] + (4,))
out[..., 0], out[..., 1], out[..., 2] = red
out[..., 3] = a
print('Меркурий: цвет', '#%02X%02X%02X' % tuple((red * 255).round().astype(int)))
save(out, 'merkury.png')

# Газпром нефть: исходник уже прозрачный (буквы «НЕФТЬ» — вырез, как в оригинале)
gp = np.array(Image.open(f'{SRC}/7.png').convert('RGBA')).astype(np.float64) / 255.0
save(gp, 'gazprom-neft.png')

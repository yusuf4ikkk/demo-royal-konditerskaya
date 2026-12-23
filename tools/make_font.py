"""Фирменный шрифт заголовков в духе логотипа «Королевский».

Основа: Alumni Sans ExtraBold (SIL Open Font License 1.1). Буквы сужены, на концах штрихов
добавлены маленькие засечки-шипы, у «К» появился хвостик, как на логотипе.

    pip install fonttools brotli
    python tools/make_font.py <папка с alumni-sans-{cyrillic,latin}-800-normal.woff2>
"""
import math
import sys
from pathlib import Path

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

NARROW = .76        # сужение по горизонтали
SPUR, RISE = 17, 50  # насколько шип выступает вбок и как высоко начинается
SIDE = 9            # воздух по бокам, чтобы шипы соседних букв не слипались
OUT = Path(__file__).resolve().parent.parent / "docs/fonts"


def contours(glyph):
    """Контуры как списки сегментов: ("line", точка) или ("curve", точки)."""
    pen = DecomposingRecordingPen(glyph.glyphSet)
    glyph.draw(pen)
    out = []
    for op, args in pen.value:
        pts = [(x * NARROW + SIDE, y) for x, y in args]
        if op == "moveTo":
            out.append([("line", pts)])
        elif op == "lineTo":
            out[-1].append(("line", pts))
        elif op == "qCurveTo":
            out[-1].append(("curve", pts))
    return out


def spur(prev, p, nxt):
    """Точки вместо угла p, если это выпуклый угол вертикального штриха и горизонтального торца."""
    a, b = (p[0] - prev[0], p[1] - prev[1]), (nxt[0] - p[0], nxt[1] - p[1])
    if a[0] * b[1] - a[1] * b[0] >= 0:  # не выпуклый: чернила всегда справа по ходу контура
        return [p]

    def steep(v):
        return abs(v[1]) > 2 * abs(v[0]) and abs(v[1]) > 105

    def flat(v):
        return abs(v[1]) < 4 and abs(v[0]) > 40

    if steep(a) and flat(b):
        k, away = RISE / math.hypot(*a), -math.copysign(SPUR, b[0])
        return [(p[0] - a[0] * k, p[1] - a[1] * k), (p[0] + away, p[1])]
    if flat(a) and steep(b):
        k, away = RISE / math.hypot(*b), math.copysign(SPUR, a[0])
        return [(p[0] + away, p[1]), (p[0] + b[0] * k, p[1] + b[1] * k)]
    return [p]


def redraw(glyph, tail):
    pen = TTGlyphPen(None)
    foot = None
    for segs in contours(glyph):
        ends = [s[1][-1] for s in segs]
        if len(ends) > 1 and ends[0] == ends[-1]:  # замыкающая точка повторяет начальную
            if segs[-1][0] == "line":
                segs, ends = segs[:-1], ends[:-1]
        n = len(segs)
        if tail:
            low = sorted((p for p in ends if p[1] == 0), key=lambda p: p[0])[-2:]
            foot = low
        first = True
        for i, (kind, pts) in enumerate(segs):
            p, follow = pts[-1], segs[(i + 1) % n][0]
            corner = [p]
            if kind == "line" and follow == "line" and not (tail and p in foot):
                corner = spur(ends[i - 1], p, ends[(i + 1) % n])
            if first:
                pen.moveTo(corner[0])
                first = False
            elif kind == "curve":
                pen.qCurveTo(*pts)
            else:
                pen.lineTo(corner[0])
            for q in corner[1:]:
                pen.lineTo(q)
        pen.closePath()
    if tail:
        (x1, _), (x2, _) = foot
        # ножка уходит под строку и загибается вправо
        pen.moveTo((x1 - 6, 24))
        pen.lineTo((x2 - 6, 24))
        pen.qCurveTo((x2 + 8, -48), (x2 + 54, -46))
        pen.lineTo((x2 + 60, -70))
        pen.qCurveTo((x2 + 4, -118), (x1 + 34, -78), (x1 - 6, 24))
        pen.closePath()
    g = pen.glyph()
    return g


for subset in ("cyrillic", "latin"):
    font = TTFont(Path(sys.argv[1]) / f"alumni-sans-{subset}-800-normal.woff2")
    glyphs, names = font.getGlyphSet(), font.getBestCmap()
    tails = {names.get(ord(c)) for c in "КK"}
    done = {n: (redraw(glyphs[n], n in tails), glyphs[n].width) for n in font.getGlyphOrder()}
    for name, (g, width) in done.items():
        font["glyf"][name] = g
        g.recalcBounds(font["glyf"])
        font["hmtx"][name] = (round(width * NARROW + SIDE * 2), getattr(g, "xMin", 0) or 0)
    for table in ("GPOS", "GSUB", "GDEF", "fpgm", "prep", "cvt ", "gasp", "STAT"):
        if table in font:
            del font[table]
    for record in font["name"].names:
        if record.nameID in (1, 4, 16):
            record.string = "Korolevskiy Display"
        elif record.nameID == 6:
            record.string = "KorolevskiyDisplay"
    font.flavor = "woff2"
    path = OUT / f"korolevskiy-{subset}.woff2"
    font.save(path)
    print(path.name, path.stat().st_size)

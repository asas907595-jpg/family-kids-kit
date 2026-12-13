#!/usr/bin/env python3
"""소셜 공유용 og-image (1200x630) 생성 스크립트.

실행: python3 scripts/make_og_image.py
결과: 저장소 루트의 og-image.png (Open Graph / Twitter 카드 공용)
"""
import os

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "og-image.png")

FONT_PATH = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf"
FALLBACK_FONTS = [
    "/usr/share/fonts/truetype/nanum/NanumGothic.ttf",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
    "C:/Windows/Fonts/malgun.ttf",
]

W, H = 1200, 630

CONFIG = dict(
    bg='#3a2e26',
    accent='#d96a4c',
    text='#fffdf8',
    muted='#d3c5b9',
    mark_kind='sprout',
    mark='',
    mark_text='#fffdf8',
    en='FAMILYKIDS KIT',
    title='다둥이육아랩',
    sub=['부모급여·아동수당·다자녀 감면·세액공제까지', '아이 키우는 돈을 한 장에 정리'],
    chips=['부모급여', '다자녀 감면', '신청 체크리스트'],
    footnote='2026년 기준 · 보건복지부·지자체 고시 반영',
    domain='asas907595-jpg.github.io/family-kids-kit',
)


def font_path():
    for path in [FONT_PATH] + FALLBACK_FONTS:
        if os.path.exists(path):
            return path
    raise SystemExit("한글 폰트를 찾지 못했습니다. FONT_PATH를 지정하세요.")


FONT_FILE = font_path()


def font(size):
    return ImageFont.truetype(FONT_FILE, size)


def hex_rgb(value, alpha=None):
    value = value.lstrip("#")
    rgb = tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))
    return rgb + ((alpha,) if alpha is not None else ())


def blend(base, color, alpha):
    """base 위에 color를 alpha(0~1)로 얹은 색."""
    return tuple(round(base[i] * (1 - alpha) + color[i] * alpha) for i in range(3))


def text_w(draw, text, f, spacing=0, stroke=0):
    if not text:
        return 0
    width = sum(draw.textlength(ch, font=f) for ch in text) + spacing * (len(text) - 1)
    return width + stroke * 2


def draw_spaced(draw, xy, text, f, fill, spacing=0, stroke=0):
    x, y = xy
    for ch in text:
        draw.text((x + stroke, y), ch, font=f, fill=fill, stroke_width=stroke, stroke_fill=fill)
        x += draw.textlength(ch, font=f) + spacing


def rounded(draw, box, radius, fill=None, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def leaf(color, w, h, angle):
    """기울인 잎 하나를 RGBA 조각으로 만든다."""
    layer = Image.new("RGBA", (w * 3, h * 3), (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse([w, h, w * 2, h * 2], fill=color)
    return layer.rotate(angle, resample=Image.BICUBIC, center=(w * 1.5, h * 1.5))


def draw_sprout(img, cx, cy, color):
    """다둥이육아랩 마크용 새싹 글리프 (줄기 + 두 잎)."""
    draw = ImageDraw.Draw(img, "RGBA")
    # 줄기
    draw.line([(cx, cy + 28), (cx, cy - 14)], fill=color, width=9)
    # 왼쪽·오른쪽 잎
    for dx, dy, angle, w, h in [(-27, -16, 26, 21, 12), (27, -30, -26, 21, 12)]:
        piece = leaf(color, w, h, angle)
        img.paste(piece, (round(cx + dx - piece.width / 2), round(cy + dy - piece.height / 2)), piece)


def draw_grid_mark(draw, x, y, size, color):
    """데일리툴킷 마크용 2x2 격자 글리프."""
    gap = size * 0.16
    cell = (size - gap) / 2
    for row in range(2):
        for col in range(2):
            strong = (row + col) % 2 == 0
            box = [x + col * (cell + gap), y + row * (cell + gap),
                   x + col * (cell + gap) + cell, y + row * (cell + gap) + cell]
            rounded(draw, box, cell * 0.28, fill=color if strong else None,
                    outline=color, width=max(2, round(cell * 0.16)))


def main():
    bg = hex_rgb(CONFIG["bg"])
    accent = hex_rgb(CONFIG["accent"])
    text = hex_rgb(CONFIG["text"])
    muted = hex_rgb(CONFIG["muted"])

    img = Image.new("RGB", (W, H), bg)
    draw = ImageDraw.Draw(img, "RGBA")

    # 오른쪽 장식: 옅은 원 두 개
    draw.ellipse([1010 - 250, 315 - 250, 1010 + 250, 315 + 250], fill=accent + (26,))
    draw.ellipse([1010 - 330, 315 - 330, 1010 + 330, 315 + 330], outline=accent + (46,), width=3)

    # 왼쪽 가장자리 강조 바
    draw.rectangle([0, 0, 12, H], fill=accent)

    # 마크
    mark_size = 96
    mx, my = 80, 78
    mark_fill = accent
    rounded(draw, [mx, my, mx + mark_size, my + mark_size], 24, fill=mark_fill)
    kind = CONFIG["mark_kind"]
    if kind == "text":
        f_mark = font(58)
        label = CONFIG["mark"]
        tw = draw.textlength(label, font=f_mark)
        draw.text((mx + (mark_size - tw) / 2, my + 12), label, font=f_mark,
                  fill=hex_rgb(CONFIG["mark_text"]), stroke_width=1,
                  stroke_fill=hex_rgb(CONFIG["mark_text"]))
    elif kind == "sprout":
        draw_sprout(img, mx + mark_size / 2, my + mark_size / 2 + 2, hex_rgb(CONFIG["mark_text"]))
    elif kind == "grid":
        draw_grid_mark(draw, mx + 22, my + 22, mark_size - 44, hex_rgb(CONFIG["mark_text"]))

    # 영문 사이트명
    f_en = font(22)
    draw_spaced(draw, (mx + mark_size + 26, my + 34), CONFIG["en"], f_en, accent, spacing=3.4)

    # 제목
    f_title = font(92)
    draw.text((78, 206), CONFIG["title"], font=f_title, fill=text, stroke_width=2, stroke_fill=text)

    # 강조선
    draw.rectangle([82, 342, 82 + 96, 348], fill=accent)

    # 부제 (필요하면 두 줄)
    f_sub = font(31)
    y = 384
    for line in CONFIG["sub"]:
        draw.text((80, y), line, font=f_sub, fill=muted)
        y += 44

    # 하단 키워드 칩
    f_chip = font(23)
    x = 80
    chip_y = 496
    for label in CONFIG["chips"]:
        tw = text_w(draw, label, f_chip)
        box_w = tw + 44
        rounded(draw, [x, chip_y, x + box_w, chip_y + 60], 30,
                fill=blend(bg, (255, 255, 255), 0.06), outline=accent + (90,), width=2)
        draw.text((x + 22, chip_y + 15), label, font=f_chip, fill=text)
        x += box_w + 14

    # 하단 정보
    f_small = font(19)
    draw.text((80, 584), CONFIG["footnote"], font=f_small, fill=blend(bg, muted, 0.8))
    domain = CONFIG["domain"]
    dw = draw.textlength(domain, font=f_small)
    draw.text((W - 80 - dw, 584), domain, font=f_small, fill=blend(bg, muted, 0.8))

    img.save(OUT, "PNG", optimize=True)
    print("saved %s (%dx%d, %d bytes)" % (os.path.relpath(OUT, ROOT), W, H, os.path.getsize(OUT)))


if __name__ == "__main__":
    main()

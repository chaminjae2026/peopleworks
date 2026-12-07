#!/usr/bin/env python3
"""피플담 홈페이지 비주얼용 이미지 합성 (PIL)."""
import os
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
IMG = os.path.join(BASE, "assets", "img")
PB = os.path.abspath(os.path.join(BASE, "..", "..", "peoplebook-site", "assets", "img"))

W, H = 1600, 1000


def grad(w, h, top, bottom):
    im = Image.new("RGB", (w, h), top)
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / max(1, h - 1)
        d.line([(0, y), (w, y)], fill=tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    return im


def glow(im, cx, cy, r, color, alpha=70):
    layer = Image.new("L", im.size, 0)
    ImageDraw.Draw(layer).ellipse([cx - r, cy - r, cx + r, cy + r], fill=alpha)
    layer = layer.filter(ImageFilter.GaussianBlur(r * 0.55))
    im.paste(Image.new("RGB", im.size, color), (0, 0), layer)
    return im


def rounded_mask(size, r):
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], radius=r, fill=255)
    return m


def add_shadow(canvas, box, r=10, blur=30, alpha=90, offset=(0, 18)):
    x, y, w, h = box
    pad = blur * 3
    sh = Image.new("L", (w + pad * 2, h + pad * 2), 0)
    ImageDraw.Draw(sh).rounded_rectangle([pad, pad, pad + w, pad + h], radius=r, fill=alpha)
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    canvas.paste(Image.new("RGB", sh.size, (0, 0, 0)), (int(x - pad + offset[0]), int(y - pad + offset[1])), sh)


def fit(im, w, h, anchor="top"):
    """비율 유지 크롭. anchor: top 이면 위·왼쪽을 살린다."""
    s = max(w / im.width, h / im.height)
    im2 = im.resize((max(1, int(im.width * s + 0.5)), max(1, int(im.height * s + 0.5))), Image.LANCZOS)
    if anchor == "top":
        left, top = 0, 0
    else:
        left, top = (im2.width - w) // 2, (im2.height - h) // 2
    return im2.crop((left, top, left + w, top + h))


def paste_round(canvas, im, xy, r=10, shadow=True, blur=26, alpha=95, offset=(0, 16)):
    w, h = im.size
    if shadow:
        add_shadow(canvas, (xy[0], xy[1], w, h), r=r, blur=blur, alpha=alpha, offset=offset)
    canvas.paste(im, xy, rounded_mask(im.size, r))


def browser_shot(path, width, chrome=42, bg=(255, 255, 255), bar=(240, 241, 243)):
    src = Image.open(path).convert("RGB")
    inner_h = int(width * 10 / 16)
    shot = fit(src, width, inner_h, "top")
    win = Image.new("RGB", (width, inner_h + chrome), bg)
    win.paste(shot, (0, chrome))
    d = ImageDraw.Draw(win)
    d.rectangle([0, 0, width - 1, chrome], fill=bar)
    d.line([0, chrome - 1, width, chrome - 1], fill=(219, 221, 226))
    cy = chrome // 2
    for i, col in enumerate([(255, 95, 86), (255, 189, 46), (39, 201, 63)]):
        cx = 20 + i * 18
        d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], fill=col)
    pw, ph = int(width * 0.40), chrome - 16
    px = (width - pw) // 2
    d.rounded_rectangle([px, (chrome - ph) // 2, px + pw, (chrome - ph) // 2 + ph], radius=ph // 2, fill=(255, 255, 255))
    return win


def phone_shot(path, height, bezel=9, contain=False):
    src = Image.open(path).convert("RGB")
    inner_w = int(height * (9 / 19.5)) - bezel * 2
    inner_h = height - bezel * 2
    if contain:
        s = inner_w / src.width
        tmp = src.resize((inner_w, max(1, int(src.height * s))), Image.LANCZOS)
        shot = Image.new("RGB", (inner_w, inner_h), (0, 0, 0))
        shot.paste(tmp, (0, max(0, (inner_h - tmp.height) // 2)))
    else:
        shot = fit(src, inner_w, inner_h, "top")
    ph = Image.new("RGB", (inner_w + bezel * 2, inner_h + bezel * 2), (12, 13, 15))
    ph.paste(shot, (bezel, bezel))
    return ph, rounded_mask(ph.size, 38)


# ---------------------------------------------------------------- 1. 출판
def biz_publishing():
    c = grad(W, H, (252, 251, 250), (233, 230, 225))
    c = glow(c, 300, 140, 700, (255, 255, 255), 150)
    c = glow(c, 1300, 900, 560, (226, 214, 196), 90)
    names = ["cover-1932.jpg", "cover-phonics.jpg", "cover-maeum1.jpg", "cover-suneung-a.jpg", "cover-aimath1.jpg"]
    heights = [600, 660, 720, 660, 600]
    angles = [-6, -3, 0, 3, 6]
    xs = [300, 545, 800, 1055, 1300]
    order = [0, 4, 1, 3, 2]
    for i in order:
        im = Image.open(os.path.join(PB, names[i])).convert("RGB")
        h = heights[i]
        im = im.resize((int(im.width * h / im.height), h), Image.LANCZOS)
        im = im.rotate(angles[i], expand=True, resample=Image.BICUBIC)
        x = int(xs[i] - im.width / 2)
        y = int((H - im.height) / 2)
        add_shadow(c, (x, y, im.width, im.height), r=4, blur=24, alpha=60, offset=(4, 20))
        c.paste(im, (x, y))
    c.save(os.path.join(IMG, "biz-publishing.jpg"), quality=88, optimize=True)


# ---------------------------------------------------------------- 2. 웹
def biz_web():
    c = grad(W, H, (245, 246, 248), (223, 226, 231))
    c = glow(c, 280, 100, 720, (255, 255, 255), 170)
    w1 = browser_shot(os.path.join(IMG, "shot-jeongjik.jpg"), 1090, chrome=44)
    paste_round(c, w1, (86, 64), r=14, blur=36, alpha=80)
    w2 = browser_shot(os.path.join(IMG, "shot-withsky.jpg"), 780, chrome=38)
    paste_round(c, w2, (752, 462), r=12, blur=32, alpha=90)
    c.save(os.path.join(IMG, "biz-web.jpg"), quality=88, optimize=True)


# ---------------------------------------------------------------- 3. 교육
def biz_edu():
    c = grad(W, H, (18, 32, 56), (9, 17, 32))
    c = glow(c, 340, 120, 700, (46, 78, 132), 150)
    c = glow(c, 1180, 860, 560, (28, 54, 100), 130)
    sheet = Image.open(os.path.join(IMG, "_sheet.png")).convert("RGBA")
    h = 896
    sheet = sheet.resize((int(sheet.width * h / sheet.height), h), Image.LANCZOS)
    sheet = sheet.rotate(-2.0, expand=True, resample=Image.BICUBIC)
    sx, sy = 150, int((H - sheet.height) / 2) - 6
    add_shadow(c, (sx, sy, sheet.width, sheet.height), r=3, blur=30, alpha=170, offset=(14, 26))
    c.paste(sheet, (sx, sy), sheet.split()[3])
    ph, mask = phone_shot(os.path.join(IMG, "shot-letter-m.jpg"), 760)
    px, py = 1090, 130
    add_shadow(c, (px, py, ph.width, ph.height), r=38, blur=32, alpha=150, offset=(10, 22))
    c.paste(ph, (px, py), mask)
    c.save(os.path.join(IMG, "biz-edu.jpg"), quality=88, optimize=True)


# ---------------------------------------------------------------- 4. 커머스
def biz_commerce():
    c = grad(W, H, (250, 248, 244), (232, 227, 219))
    c = glow(c, 1250, 130, 660, (255, 255, 255), 150)
    src = Image.open("/workspace/attachments/2026-12-02/storefront-after-banner-clean-2026-12-02-115016.png").convert("RGB")
    src = src.crop((0, 150, src.width, 900))  # 네이버 GNB + 마우스 커서 제거
    tmp = os.path.join(IMG, "_store_crop.png")
    src.save(tmp)
    w1 = browser_shot(tmp, 1440, chrome=48)
    paste_round(c, w1, (80, 62), r=16, blur=40, alpha=95)
    c.save(os.path.join(IMG, "biz-commerce.jpg"), quality=88, optimize=True)


# ---------------------------------------------------------------- 5. 홍보
def biz_marketing():
    c = grad(W, H, (248, 249, 251), (226, 229, 234))
    c = glow(c, 1180, 760, 620, (255, 255, 255), 150)
    p2, m2 = phone_shot(os.path.join(IMG, "shot-blog-m.jpg"), 800)
    x2, y2 = 660, 110
    add_shadow(c, (x2, y2, p2.width, p2.height), r=38, blur=30, alpha=90, offset=(10, 20))
    c.paste(p2, (x2, y2), m2)

    p1, m1 = phone_shot(os.path.join(IMG, "frame-shorts.jpg"), 880, contain=True)
    x1, y1 = 270, 62
    add_shadow(c, (x1, y1, p1.width, p1.height), r=38, blur=34, alpha=110, offset=(10, 24))
    c.paste(p1, (x1, y1), m1)
    c.save(os.path.join(IMG, "biz-marketing.jpg"), quality=88, optimize=True)


# ---------------------------------------------------------------- 아카이브 표지 콜라주
def archive_covers():
    c = grad(W, H, (252, 252, 251), (235, 234, 230))
    names = ["cover-maeum1.jpg", "cover-maeum2.jpg", "cover-phonics.jpg", "cover-aimath1.jpg",
             "cover-1932.jpg", "cover-nogachi.jpg", "cover-suneung-a.jpg", "cover-guide.jpg"]
    h = 420
    gap = 40
    ims = []
    for n in names:
        im = Image.open(os.path.join(PB, n)).convert("RGB")
        ims.append(im.resize((int(im.width * h / im.height), h), Image.LANCZOS))
    for r, row in enumerate([ims[:4], ims[4:]]):
        total = sum(i.width for i in row) + gap * (len(row) - 1)
        x = (W - total) // 2
        y = 72 if r == 0 else 72 + h + 44
        for im in row:
            add_shadow(c, (x, y, im.width, im.height), r=3, blur=18, alpha=55, offset=(2, 12))
            c.paste(im, (x, y))
            x += im.width + gap
    c.save(os.path.join(IMG, "archive-covers.jpg"), quality=86, optimize=True)


def archive_writer():
    c = grad(W, H, (247, 248, 250), (231, 233, 237))
    w1 = browser_shot(os.path.join(IMG, "shot-writer.jpg"), 1380, chrome=44)
    paste_round(c, w1, (110, 100), r=14, blur=34, alpha=80)
    c.save(os.path.join(IMG, "archive-writer.jpg"), quality=86, optimize=True)


def archive_blog():
    src_path = os.path.join(IMG, "_bloglist.png")
    if not os.path.exists(src_path):
        print("skip archive_blog (source missing)")
        return
    src = Image.open(src_path).convert("RGB")
    fit(src, W, H, "top").save(os.path.join(IMG, "archive-blog.jpg"), quality=86, optimize=True)


def hero_image():
    src_path = os.path.join(IMG, "hero-a.png")
    if not os.path.exists(src_path):
        print("skip hero_image (hero-studio.jpg 유지)")
        return
    src = Image.open(src_path).convert("RGB")
    out = fit(src, 1920, 1080, "center")
    out = ImageEnhance.Color(out).enhance(1.03)
    out.save(os.path.join(IMG, "hero-studio.jpg"), quality=88, optimize=True)


for fn in [biz_publishing, biz_web, biz_edu, biz_commerce, biz_marketing,
           archive_covers, archive_writer, archive_blog, hero_image]:
    fn()
    print("done", fn.__name__)

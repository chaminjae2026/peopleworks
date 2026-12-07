#!/usr/bin/env python3
"""피플담 사이트용 실사 썸네일 캡처 (1280x800 뷰포트, 1.5배 → 1920x1200)."""
import os, sys
from playwright.sync_api import sync_playwright

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "assets", "img"))

TARGETS = [
    ("shot-jeongjik.jpg", "http://127.0.0.1:8792/samples/jeongjik/"),
    ("shot-withsky.jpg",  "http://127.0.0.1:8792/samples/withsky/"),
    ("shot-peoplebook.jpg", "https://chaminjae.or.kr/peoplebook/"),
    ("shot-chaminjae.jpg", "https://chaminjae.or.kr/"),
    ("shot-aimath.jpg",   "https://chaminjae.or.kr/ai-math/"),
    ("shot-letter.jpg",   "https://chaminjae.or.kr/cls-letter/"),
    ("shot-writer.jpg",   "https://chaminjae.or.kr/peoplebook/writer/"),
]

with sync_playwright() as p:
    b = p.chromium.launch()
    for name, url in TARGETS:
        try:
            pg = b.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1.5)
            pg.goto(url, wait_until="networkidle", timeout=45000)
            pg.wait_for_timeout(1600)
            pg.screenshot(path=os.path.join(OUT, name))
            print("OK", name, flush=True)
            pg.close()
        except Exception as e:
            print("FAIL", name, type(e).__name__, str(e)[:120], flush=True)
    b.close()

#!/usr/bin/env python3
"""리뉴얼 화면 검수용 스크린샷."""
import os, sys, subprocess
from playwright.sync_api import sync_playwright

BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.abspath(os.path.join(BASE, "..", "..", "reports", "peopleworks-renewal"))
os.makedirs(OUT, exist_ok=True)
URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8793/"
TAG = sys.argv[2] if len(sys.argv) > 2 else "v1"
THEME = sys.argv[3] if len(sys.argv) > 3 else "light"

with sync_playwright() as p:
    b = p.chromium.launch()
    # desktop
    pg = b.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    if THEME == "dark":
        pg.add_init_script("localStorage.setItem('pw.theme','dark')")
    pg.goto(URL, wait_until="networkidle", timeout=45000)
    pg.wait_for_timeout(1200)
    pg.evaluate("document.querySelectorAll('.reveal').forEach(e=>e.classList.add('is-in'))")
    # lazy 이미지 로딩을 위해 끝까지 스크롤
    pg.evaluate('''async () => {
      const h = document.body.scrollHeight;
      for (let y = 0; y < h; y += 700) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); }
      window.scrollTo(0, 0);
    }''')
    pg.wait_for_timeout(1500)
    pg.screenshot(path=f"{OUT}/d-{TAG}-hero.png")
    pg.screenshot(path=f"{OUT}/d-{TAG}-full.png", full_page=True)
    for name, sel in [("stats", ".stats"), ("about", "#about"), ("message", ".message"),
                      ("business", "#business"), ("plans", "#plans"),
                      ("portfolio", "#portfolio"), ("contact", "#contact")]:
        el = pg.query_selector(sel)
        if el:
            try:
                el.screenshot(path=f"{OUT}/d-{TAG}-{name}.png")
            except Exception as e:
                print("shot fail", name, e)
    pg.close()

    # mobile
    m = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True)
    if THEME == "dark":
        m.add_init_script("localStorage.setItem('pw.theme','dark')")
    m.goto(URL, wait_until="networkidle", timeout=45000)
    m.wait_for_timeout(1200)
    m.evaluate("document.querySelectorAll('.reveal').forEach(e=>e.classList.add('is-in'))")
    m.evaluate('''async () => {
      const h = document.body.scrollHeight;
      for (let y = 0; y < h; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 90)); }
      window.scrollTo(0, 0);
    }''')
    m.wait_for_timeout(1400)
    m.screenshot(path=f"{OUT}/m-{TAG}-hero.png")
    m.screenshot(path=f"{OUT}/m-{TAG}-full.png", full_page=True)
    for name, sel in [("about", "#about"), ("business", "#business"), ("plans", "#plans"),
                      ("portfolio", "#portfolio"), ("contact", "#contact")]:
        el = m.query_selector(sel)
        if el:
            try:
                el.screenshot(path=f"{OUT}/m-{TAG}-{name}.png")
            except Exception as e:
                print("shot fail", name, e)
    m.close()
    b.close()
print("saved to", OUT)

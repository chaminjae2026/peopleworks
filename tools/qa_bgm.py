#!/usr/bin/env python3
"""BGM 기본 켜짐·끄기 버튼 QA (로컬/라이브 공용).

사용: python3 tools/qa_bgm.py [URL] [OUTDIR]
"""
import os, sys, json
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8793/"
OUT = sys.argv[2] if len(sys.argv) > 2 else "/workspace/reports/peopleworks-bgm"
os.makedirs(OUT, exist_ok=True)

STATE = """() => {
  const a = document.getElementById('site-bgm') || document.getElementById('open-bgm');
  const b = document.getElementById('bgmToggle');

  return {
    hasAudio: !!a,
    src: a ? a.currentSrc || a.src : null,
    volume: a ? Math.round(a.volume * 100) / 100 : null,
    paused: a ? a.paused : null,
    currentTime: a ? Math.round(a.currentTime * 100) / 100 : null,
    duration: a && isFinite(a.duration) ? Math.round(a.duration * 10) / 10 : null,
    dataState: b ? b.getAttribute('data-state') : null,
    label: b ? b.textContent.replace(/\\s+/g, ' ').trim() : null,
    ariaLabel: b ? b.getAttribute('aria-label') : null,
    ariaPressed: b ? b.getAttribute('aria-pressed') : null,
    title: b ? b.getAttribute('title') : null,
    box: b ? (() => { const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), right: Math.round(r.right) }; })() : null,
    headerOverflow: (() => { const d = document.documentElement; return { scrollW: d.scrollWidth, clientW: d.clientWidth }; })(),
    stored: (() => { try { return sessionStorage.getItem('peopleone.bgmOff'); } catch (e) { return 'ERR'; } })(),
  };
}"""

results = {}

def run(name, url, viewport, mobile, blocked, shots):
    with sync_playwright() as p:
        args = []
        if blocked:
            args = ["--autoplay-policy=user-gesture-required"]
        b = p.chromium.launch(args=args)
        ctx = b.new_context(viewport=viewport, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile)
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
        pg.goto(url, wait_until="networkidle", timeout=60000)
        pg.wait_for_timeout(900)
        r = {"viewport": viewport, "autoplay_blocked": blocked, "errors": errs}
        r["after_load"] = pg.evaluate(STATE)
        if shots:
            pg.screenshot(path=f"{OUT}/{name}-1-load.png", clip={"x": 0, "y": 0, "width": viewport["width"], "height": 120})
        # 첫 터치/클릭
        if mobile:
            pg.touchscreen.tap(viewport["width"] // 2, viewport["height"] // 2)
        else:
            pg.mouse.click(viewport["width"] // 2, viewport["height"] // 2)
        pg.wait_for_timeout(1200)
        r["after_first_gesture"] = pg.evaluate(STATE)
        if shots:
            pg.screenshot(path=f"{OUT}/{name}-2-playing.png", clip={"x": 0, "y": 0, "width": viewport["width"], "height": 120})
        # 버튼으로 끄기
        pg.click("#bgmToggle")
        pg.wait_for_timeout(600)
        r["after_toggle_off"] = pg.evaluate(STATE)
        if shots:
            pg.screenshot(path=f"{OUT}/{name}-3-off.png", clip={"x": 0, "y": 0, "width": viewport["width"], "height": 120})
        # 꺼 둔 채로 화면 다른 곳 터치 → 다시 켜지면 안 됨
        safe = pg.evaluate("() => { const r = document.querySelector('#bgmToggle').getBoundingClientRect(); return { x: Math.max(6, r.x - 30), y: Math.min(window.innerHeight - 8, r.y + 20) }; }")
        if mobile:
            pg.touchscreen.tap(safe["x"], safe["y"])
        else:
            pg.mouse.click(safe["x"], safe["y"])
        pg.wait_for_timeout(800)
        r["after_touch_while_off"] = pg.evaluate(STATE)
        # 다시 버튼으로 켜기
        pg.click("#bgmToggle")
        pg.wait_for_timeout(900)
        r["after_toggle_on"] = pg.evaluate(STATE)
        if shots:
            pg.screenshot(path=f"{OUT}/{name}-4-on.png", clip={"x": 0, "y": 0, "width": viewport["width"], "height": 120})
        # 꺼진 상태에서 새로고침(sessionStorage 유지)
        pg.click("#bgmToggle")
        pg.wait_for_timeout(500)
        pg.reload(wait_until="networkidle")
        pg.wait_for_timeout(900)
        r["after_reload_off"] = pg.evaluate(STATE)
        if mobile:
            pg.touchscreen.tap(viewport["width"] // 2, viewport["height"] // 2)
        else:
            pg.mouse.click(viewport["width"] // 2, viewport["height"] // 2)
        pg.wait_for_timeout(800)
        r["after_reload_off_then_touch"] = pg.evaluate(STATE)
        if shots:
            pg.screenshot(path=f"{OUT}/{name}-5-reload-off.png", clip={"x": 0, "y": 0, "width": viewport["width"], "height": 120})
            pg.screenshot(path=f"{OUT}/{name}-6-hero.png")
        ctx.close()
        b.close()
        return r

if URL.startswith("http"):
    results["desktop_blocked"] = run("desk", URL, {"width": 1440, "height": 900}, False, True, True)
    results["mobile390_blocked"] = run("m390", URL, {"width": 390, "height": 844}, True, True, True)
    results["mobile360_blocked"] = run("m360", URL, {"width": 360, "height": 800}, True, True, True)
    results["mobile320_blocked"] = run("m320", URL, {"width": 320, "height": 720}, True, True, True)
    results["desktop_allowed"] = run("deskallow", URL, {"width": 1440, "height": 900}, False, False, False)

print(json.dumps(results, ensure_ascii=False, indent=2))

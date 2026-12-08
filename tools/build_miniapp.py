#!/usr/bin/env python3
"""웹사이트 index.html → 미니앱(apps/peopleworks-corp)용 사본 생성.

미니앱 화면은 네트워크가 막혀 있고 한 페이지 안에서만 이동한다.
그래서 웹폰트 링크를 걷어내고(기기 내 Pretendard 사용),
다른 파일로 가는 링크는 prompt: 링크로 바꿔 사용자가 바로 요청할 수 있게 한다.
"""
import os, re, shutil

BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SRC = os.path.join(BASE, "index.html")
DST_DIR = os.path.abspath(os.path.join(BASE, "..", "..", "apps", "peopleworks-corp"))
DST = os.path.join(DST_DIR, "index.html")

s = open(SRC, encoding="utf-8").read()

# 1) 네트워크 의존 제거 (미니앱은 기기 내 Pretendard / 시스템 폰트 사용)
s = re.sub(r'\n<link rel="preconnect" href="https://cdn\.jsdelivr\.net" crossorigin />', "", s)
s = re.sub(r'\n<link rel="stylesheet" href="https://cdn\.jsdelivr\.net[^"]*" />', "", s)

# 2) 다른 파일로 가는 링크 → prompt:
repl = [
    ("./order/?from=calendar", "prompt:피플원 탁상달력 제작 상담을 받고 싶어요"),
    ("./order/?plan=basic", "prompt:피플원 베이직(34만 원) 홈페이지로 견적을 내고 싶어요"),
    ("./order/?plan=standard", "prompt:피플원 스탠다드(80만 원) 홈페이지로 견적을 내고 싶어요"),
    ("./order/?plan=premium", "prompt:피플원 프리미엄(150만 원) 홈페이지로 견적을 내고 싶어요"),
    ("./order/", "prompt:피플원 홈페이지 셀프 견적서를 작성하고 싶어요"),
    ("./samples/jeongjik/", "prompt:부천 정직학원 샘플 홈페이지를 더 보고 싶어요"),
    ("./ppt/", "prompt:피플원 PPT 제작 안내를 더 보고 싶어요"),
    ("./samples/withsky/", "prompt:위드스카이학원 샘플 홈페이지를 더 보고 싶어요"),
    ("mailto:kimchitouch@gmail.com", "prompt:피플원에 프로젝트 문의 메일을 보내고 싶어요"),
]
for a, b in repl:
    s = s.replace('href="%s"' % a, 'href="%s"' % b)

# 3) 폴더의 이미지·오디오도 함께 복사
shutil.copy(SRC.replace("index.html", "index.html"), DST)
img_src = os.path.join(BASE, "assets", "img")
img_dst = os.path.join(DST_DIR, "assets", "img")
os.makedirs(img_dst, exist_ok=True)
for f in os.listdir(img_src):
    if f.lower().endswith((".jpg", ".png", ".webp")):
        shutil.copy(os.path.join(img_src, f), os.path.join(img_dst, f))

audio_src = os.path.join(BASE, "assets", "audio")
audio_dst = os.path.join(DST_DIR, "assets", "audio")
if os.path.isdir(audio_src):
    os.makedirs(audio_dst, exist_ok=True)
    for f in os.listdir(audio_src):
        if f.lower().endswith((".mp3", ".m4a", ".wav")):
            shutil.copy(os.path.join(audio_src, f), os.path.join(audio_dst, f))

open(DST, "w", encoding="utf-8").write(s)
print("built", DST, "| prompt links:", s.count("prompt:"))

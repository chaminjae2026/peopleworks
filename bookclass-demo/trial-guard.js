/* 피플원 북클래스 · 체험 페이지 원격 잠금 가드 (PeopleOne BookClass)
 *
 * - 매번 새로 설정(trial-config.json)을 불러옵니다.
 * - 만료 여부는 방문자 기기의 시계가 아니라 응답의 HTTP Date 헤더(서버 시각)로 판정합니다.
 * - 잠금 상태(enabled:false 또는 만료)에서는 체험 화면을 걷어내고
 *   차분한 안내 화면(제목·메시지·전화·문의 버튼)만 남깁니다.
 * - 설정을 불러오지 못하면 열지 않고(polite fail-closed) 다시 확인 버튼을 보여 줍니다.
 * - 클라이언트 코드에는 어떤 우회 비밀번호/PIN 도 두지 않습니다.
 */
(function () {
  'use strict';

  var CONFIG_URL = 'https://chaminjae.or.kr/peopleworks/bookclass-demo/trial-config.json';
  var OVERLAY_ID = 'bc-trial-guard';
  var STYLE_ID = 'bc-trial-guard-style';
  var TITLE_ID = 'bc-tg-title';
  var RECHECK_MS = 60000;
  var ENFORCE_MS = 500;
  var FETCH_TIMEOUT_MS = 8000;

  var LOCK_CLASS = 'bc-trial-locked';
  var BRAND_NAME = '피플원 북클래스';
  var BRAND_EN = 'PEOPLEONE BOOKCLASS';
  var TAGLINE = '국어 실력? 북클래스로 탑클래스 되세요.';
  var RETRY_TITLE = '잠시만요';
  var RETRY_MSG = '체험 상태 확인 중입니다. 인터넷 연결을 확인한 뒤 다시 열어 주세요.';
  var RETRY_CTA = '다시 확인';
  var DEFAULT_TITLE = '북클래스 체험 기간이 종료되었습니다';
  var DEFAULT_MSG = '많은 관심 감사합니다. 체험 연장이나 정식 도입 문의는 아래로 연락해 주세요.';

  var state = 'checking'; // checking | open | locked | retry
  var currentKey = '';
  var recheckTimer = null;
  var enforceTimer = null;
  var rechecking = false;

  var root = document.documentElement;
  /* 판정이 끝날 때까지 화면을 잠시 가려 둡니다(잠금 화면 깜빡임 방지) */
  try { root.style.visibility = 'hidden'; } catch (e) {}

  var CSS = [
    'html.' + LOCK_CLASS + '{-webkit-text-size-adjust:100%}',
    'html.' + LOCK_CLASS + ',html.' + LOCK_CLASS + ' body{overflow:hidden !important;height:100% !important;max-height:100% !important;overscroll-behavior:none !important;background:#faf6ef !important;transform:none !important;filter:none !important;perspective:none !important;contain:none !important;margin:0 !important;padding:0 !important}',
    'html.' + LOCK_CLASS + ' body > *:not(#' + OVERLAY_ID + '){display:none !important;visibility:hidden !important}',
    '#' + OVERLAY_ID + '{position:fixed !important;inset:0 !important;top:0 !important;left:0 !important;right:0 !important;bottom:0 !important;z-index:2147483647 !important;display:flex !important;align-items:center !important;justify-content:center !important;padding:calc(26px + env(safe-area-inset-top,0px)) 20px calc(26px + env(safe-area-inset-bottom,0px)) !important;overflow-y:auto !important;background:radial-gradient(130% 70% at 50% 0%,#fffdf8 0%,#faf6ef 52%,#f3ebdc 100%) !important;color:#1b2a4a !important;font-family:\'Pretendard\',\'Apple SD Gothic Neo\',\'Noto Sans KR\',\'Noto Sans CJK KR\',\'Malgun Gothic\',sans-serif !important;font-size:16px !important;line-height:1.6 !important;letter-spacing:-.01em !important;word-break:keep-all !important;overflow-wrap:break-word !important;text-align:center !important;-webkit-font-smoothing:antialiased !important;-webkit-tap-highlight-color:transparent !important;box-sizing:border-box !important;visibility:visible !important;opacity:1 !important;margin:0 !important}',
    '#' + OVERLAY_ID + ' *{box-sizing:border-box !important}',
    '#' + OVERLAY_ID + ' .bc-tg-lines{position:absolute !important;inset:0 !important;pointer-events:none !important;background-image:repeating-linear-gradient(115deg,transparent 0 46px,rgba(196,154,58,.06) 46px 47.5px,transparent 47.5px 112px,rgba(27,42,74,.022) 112px 113.5px,transparent 113.5px 190px) !important}',
    '#' + OVERLAY_ID + ' .bc-tg-card{position:relative !important;width:100% !important;max-width:420px !important;margin:auto !important;background:#fffdf8 !important;border:1px solid #eadfc8 !important;border-radius:24px !important;box-shadow:0 18px 48px rgba(27,42,74,.09),inset 0 1px 0 rgba(255,255,255,.8) !important;padding:34px 24px 28px !important;display:flex !important;flex-direction:column !important;align-items:center !important;text-align:center !important}',
    '#' + OVERLAY_ID + ' .bc-tg-card::before{content:\'\' !important;position:absolute !important;left:26px !important;right:26px !important;top:0 !important;height:2px !important;border-radius:2px !important;background:linear-gradient(90deg,transparent,#c49a3a 22%,#e3c88f 50%,#c49a3a 78%,transparent) !important}',
    '#' + OVERLAY_ID + ' .bc-tg-crest{display:block !important;width:68px !important;height:68px !important;padding:3px !important;border-radius:50% !important;background:conic-gradient(from 210deg,#8e6a2b 0deg,#ead3a2 70deg,#c49a45 140deg,#f3e2bc 205deg,#b4883a 270deg,#e1c283 325deg,#8e6a2b 360deg) !important;box-shadow:0 10px 22px rgba(27,42,74,.16),0 0 0 6px rgba(196,154,58,.08) !important;flex:0 0 auto !important}',
    '#' + OVERLAY_ID + ' .bc-tg-crest span{display:grid !important;place-items:center !important;width:100% !important;height:100% !important;border-radius:50% !important;background:radial-gradient(circle at 50% 34%,#263c64 0%,#172a4c 55%,#0f1c30 100%) !important;color:#ecd29a !important;font-family:\'Hahmlet\',\'Noto Serif KR\',\'Noto Serif CJK KR\',\'Nanum Myeongjo\',Georgia,serif !important;font-weight:700 !important;font-size:29px !important;line-height:1 !important;letter-spacing:0 !important}',
    '#' + OVERLAY_ID + ' .bc-tg-brand{margin:16px 0 0 !important;padding:0 !important;font-family:\'Hahmlet\',\'Noto Serif KR\',\'Noto Serif CJK KR\',\'Nanum Myeongjo\',Georgia,serif !important;font-size:15px !important;font-weight:700 !important;line-height:1.3 !important;letter-spacing:.02em !important;color:#1b2a4a !important}',
    '#' + OVERLAY_ID + ' .bc-tg-brand small{display:block !important;margin-top:3px !important;font-family:\'Pretendard\',\'Apple SD Gothic Neo\',\'Noto Sans KR\',\'Noto Sans CJK KR\',\'Malgun Gothic\',sans-serif !important;font-size:9.5px !important;font-weight:700 !important;letter-spacing:.2em !important;color:#9a7a3a !important}',
    '#' + OVERLAY_ID + ' .bc-tg-title{margin:18px 0 0 !important;padding:0 !important;font-family:\'Hahmlet\',\'Noto Serif KR\',\'Noto Serif CJK KR\',\'Nanum Myeongjo\',Georgia,serif !important;font-size:23px !important;font-weight:700 !important;line-height:1.42 !important;letter-spacing:-.02em !important;color:#1b2a4a !important}',
    '#' + OVERLAY_ID + ' .bc-tg-msg{margin:12px 0 0 !important;padding:0 !important;font-size:15px !important;font-weight:400 !important;line-height:1.72 !important;letter-spacing:-.01em !important;color:#4b5670 !important}',
    '#' + OVERLAY_ID + ' .bc-tg-tel{margin-top:22px !important;display:inline-flex !important;align-items:center !important;gap:8px !important;padding:11px 18px !important;border-radius:999px !important;border:1px solid rgba(196,154,58,.55) !important;background:#faf6ef !important;color:#1b2a4a !important;font-size:15px !important;font-weight:700 !important;line-height:1.2 !important;text-decoration:none !important;letter-spacing:.01em !important}',
    '#' + OVERLAY_ID + ' .bc-tg-tel .lbl{font-size:11px !important;font-weight:700 !important;letter-spacing:.08em !important;color:#8a6a2a !important}',
    '#' + OVERLAY_ID + ' .bc-tg-tel b{font-weight:800 !important;letter-spacing:.02em !important;color:#1b2a4a !important}',
    '#' + OVERLAY_ID + ' .bc-tg-cta{margin-top:14px !important;display:flex !important;align-items:center !important;justify-content:center !important;gap:8px !important;width:100% !important;padding:16px 20px !important;border-radius:14px !important;background:#1b2a4a !important;color:#fdf8ec !important;font-family:\'Pretendard\',\'Apple SD Gothic Neo\',\'Noto Sans KR\',\'Noto Sans CJK KR\',\'Malgun Gothic\',sans-serif !important;font-size:15.5px !important;font-weight:700 !important;line-height:1.35 !important;letter-spacing:-.01em !important;text-decoration:none !important;border:1px solid #1b2a4a !important;box-shadow:0 10px 22px rgba(27,42,74,.22) !important;cursor:pointer !important}',
    '#' + OVERLAY_ID + ' .bc-tg-cta .ar{color:#e3c88f !important;font-weight:800 !important}',
    '#' + OVERLAY_ID + ' a:active,#' + OVERLAY_ID + ' button:active{transform:translateY(1px) !important}',
    '#' + OVERLAY_ID + ' a:focus-visible,#' + OVERLAY_ID + ' button:focus-visible{outline:2px solid #c49a3a !important;outline-offset:3px !important}',
    '#' + OVERLAY_ID + ' .bc-tg-foot{margin:16px 0 0 !important;padding:0 !important;font-size:12px !important;line-height:1.6 !important;letter-spacing:.01em !important;color:#8a8172 !important}',
    '#' + OVERLAY_ID + ' .bc-tg-foot a{color:#8a6a2a !important;font-weight:700 !important;text-decoration:none !important}'
  ].join('\n');

  /* ── 유틸 ─────────────────────────────────────────────── */

  function make(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function cleanPhone(v) {
    return String(v == null ? '' : v).replace(/[^0-9+]/g, '');
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var holder = document.head || document.getElementsByTagName('head')[0] || document.documentElement;
    if (!holder) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.type = 'text/css';
    st.textContent = CSS;
    holder.appendChild(st);
  }

  /* ── 설정 불러오기와 판정 ─────────────────────────────── */

  function fetchConfig() {
    if (typeof fetch !== 'function') {
      return Promise.reject(new Error('fetch_unavailable'));
    }
    var ctrl = null;
    try { ctrl = new AbortController(); } catch (e) { ctrl = null; }
    var timer = setTimeout(function () {
      if (ctrl) { try { ctrl.abort(); } catch (e) {} }
    }, FETCH_TIMEOUT_MS);
    var opts = { cache: 'no-store', headers: { 'Accept': 'application/json' } };
    if (ctrl) opts.signal = ctrl.signal;
    var url = CONFIG_URL + '?_=' + Date.now();
    return fetch(url, opts).then(function (res) {
      clearTimeout(timer);
      if (!res || !res.ok) throw new Error('config_http_' + (res ? res.status : 'x'));
      /* 서버 시각: 응답의 HTTP Date 헤더. 없거나 읽을 수 없을 때만 기기 시계로 대체 */
      var hdr = null;
      try { hdr = res.headers.get('date'); } catch (e) { hdr = null; }
      var serverNow = hdr ? Date.parse(hdr) : NaN;
      if (!isFinite(serverNow)) serverNow = Date.now();
      return res.json().then(function (data) {
        if (!data || typeof data !== 'object' || Object.prototype.toString.call(data) === '[object Array]') {
          throw new Error('config_invalid');
        }
        return { data: data, serverNow: serverNow };
      });
    }, function (err) {
      clearTimeout(timer);
      throw err;
    });
  }

  function evaluateConfig(data, serverNow) {
    if (data.enabled === false) return { locked: true, reason: 'disabled' };
    var exp = Date.parse(data.expiresAt);
    if (isFinite(exp) && serverNow > exp) return { locked: true, reason: 'expired' };
    return { locked: false, reason: '' };
  }

  /* ── 잠금 화면 그리기 ─────────────────────────────────── */

  function buildOverlay() {
    var ov = make('div', '');
    ov.id = OVERLAY_ID;
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-labelledby', TITLE_ID);

    var lines = make('div', 'bc-tg-lines');
    lines.setAttribute('aria-hidden', 'true');
    ov.appendChild(lines);

    var card = make('div', 'bc-tg-card');

    var crest = make('div', 'bc-tg-crest');
    crest.setAttribute('aria-hidden', 'true');
    crest.appendChild(make('span', '', '書'));
    card.appendChild(crest);

    var brand = make('p', 'bc-tg-brand', BRAND_NAME);
    brand.appendChild(make('small', '', BRAND_EN));
    card.appendChild(brand);

    if (state === 'retry') {
      var rt = make('h1', 'bc-tg-title', RETRY_TITLE);
      rt.id = TITLE_ID;
      card.appendChild(rt);
      card.appendChild(make('p', 'bc-tg-msg', RETRY_MSG));

      var again = make('button', 'bc-tg-cta', RETRY_CTA);
      again.type = 'button';
      again.addEventListener('click', function () {
        try { location.reload(); } catch (e) {}
      });
      card.appendChild(again);

      var rfoot = make('p', 'bc-tg-foot', '계속 열리지 않으면 ');
      var rtelWrap = make('a', '', currentPhone());
      if (currentPhone()) {
        rtelWrap.href = 'tel:' + cleanPhone(currentPhone());
        rtelWrap.textContent = currentPhone();
        rfoot.appendChild(rtelWrap);
        rfoot.appendChild(document.createTextNode(' 로 연락 주세요.'));
      } else {
        rfoot.textContent = '';
      }
      if (currentPhone()) card.appendChild(rfoot);
    } else {
      var cfg = currentCfg();
      var title = make('h1', 'bc-tg-title', cfg.title || DEFAULT_TITLE);
      title.id = TITLE_ID;
      card.appendChild(title);
      card.appendChild(make('p', 'bc-tg-msg', cfg.message || DEFAULT_MSG));

      var phone = cfg.phone ? String(cfg.phone) : '';
      if (phone) {
        var tel = make('a', 'bc-tg-tel');
        tel.href = 'tel:' + cleanPhone(phone);
        tel.setAttribute('aria-label', '전화 문의 ' + phone);
        tel.appendChild(make('span', 'lbl', '전화 문의'));
        tel.appendChild(make('b', '', phone));
        card.appendChild(tel);
      }

      var ctaLabel = cfg.ctaLabel ? String(cfg.ctaLabel) : '';
      var ctaUrl = cfg.ctaUrl ? String(cfg.ctaUrl) : '';
      if (ctaLabel && ctaUrl) {
        var cta = make('a', 'bc-tg-cta');
        cta.href = ctaUrl;
        cta.appendChild(make('span', '', ctaLabel));
        var ar = make('span', 'ar', '→');
        ar.setAttribute('aria-hidden', 'true');
        cta.appendChild(ar);
        card.appendChild(cta);
      }

      card.appendChild(make('p', 'bc-tg-foot', TAGLINE));
    }

    ov.appendChild(card);
    return ov;
  }

  var lastCfg = null;
  function currentCfg() { return lastCfg || {}; }
  function currentPhone() {
    var c = currentCfg();
    if (c.phone) return String(c.phone);
    return '';
  }

  function silenceMedia(deep) {
    try {
      var list = document.querySelectorAll('audio,video');
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        try { if (!m.paused) m.pause(); } catch (e) {}
        try { if (!m.muted) m.muted = true; } catch (e) {}
        if (deep) {
          try { m.removeAttribute('src'); if (typeof m.load === 'function') m.load(); } catch (e) {}
        }
      }
    } catch (e) {}
    try {
      var ss = window.speechSynthesis;
      if (ss && (ss.speaking || ss.pending)) ss.cancel();
    } catch (e) {}
  }

  /* 잠금 상태를 화면에 강제로 유지: 안내 화면만 남기고 나머지 내용은 몸통에서 걷어냄 */
  function enforceLock() {
    if (state !== 'locked' && state !== 'retry') return;
    try {
      if (!root.classList.contains(LOCK_CLASS)) root.classList.add(LOCK_CLASS);
      if (root.style.visibility) root.style.removeProperty('visibility');
      injectStyle();
      var body = document.body;
      if (!body) return;
      var ov = document.getElementById(OVERLAY_ID);
      if (!ov) {
        ov = buildOverlay();
        body.appendChild(ov);
      } else {
        try { ov.removeAttribute('style'); } catch (e) {}
        try { ov.removeAttribute('hidden'); } catch (e) {}
        if (ov.parentNode !== body) body.appendChild(ov);
      }
      var n = body.firstChild;
      while (n) {
        var next = n.nextSibling;
        if (n !== ov) {
          try { body.removeChild(n); } catch (e) {}
        }
        n = next;
      }
      silenceMedia(false);
    } catch (e) {}
  }

  function startEnforce() {
    if (!enforceTimer) enforceTimer = setInterval(enforceLock, ENFORCE_MS);
  }

  function stopEnforce() {
    if (enforceTimer) { clearInterval(enforceTimer); enforceTimer = null; }
  }

  function setOpen() {
    var was = state;
    state = 'open';
    stopEnforce();
    try { root.classList.remove(LOCK_CLASS); } catch (e) {}
    try { root.style.removeProperty('visibility'); } catch (e) {}
    var ov = document.getElementById(OVERLAY_ID);
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    if (was === 'locked' || was === 'retry') {
      /* 잠금 화면에서 내용을 걷어냈으므로, 다시 열리면 새로 불러옵니다 */
      try { location.reload(); } catch (e) {}
    }
  }

  function setLock(kind, cfg, key) {
    state = kind;
    if (cfg) lastCfg = cfg;
    currentKey = key || '';
    try { root.style.removeProperty('visibility'); } catch (e) {}
    try { root.classList.add(LOCK_CLASS); } catch (e) {}
    var old = document.getElementById(OVERLAY_ID);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    injectStyle();
    startEnforce();
    enforceLock();
    silenceMedia(true);
    if (!document.body) {
      try { document.addEventListener('DOMContentLoaded', function () { enforceLock(); }); } catch (e) {}
    }
  }

  /* ── 확인(최초 1회 + 주기적) ──────────────────────────── */

  function check() {
    if (rechecking) return;
    rechecking = true;
    fetchConfig().then(function (r) {
      rechecking = false;
      var ev = evaluateConfig(r.data, r.serverNow);
      var key = JSON.stringify(r.data);
      if (ev.locked) {
        if (state !== 'locked' || key !== currentKey) setLock('locked', r.data, key);
      } else {
        if (state === 'open') {
          lastCfg = r.data;
          currentKey = key;
        } else if (state === 'locked' || state === 'retry') {
          setOpen();
        } else {
          setOpen();
        }
      }
    }, function () {
      rechecking = false;
      /* 불러오지 못하면 열지 않습니다(polite fail-closed) */
      if (state === 'checking' || state === 'open') setLock('retry', null, '');
    });
  }

  /* 재생 시도가 있으면 잠금 상태에서 즉시 멈춤 */
  try {
    document.addEventListener('play', function (e) {
      if (state === 'locked' || state === 'retry') {
        try { e.target.pause(); } catch (err) {}
      }
    }, true);
  } catch (e) {}

  check();

  if (!recheckTimer) {
    recheckTimer = setInterval(function () {
      try { if (document.hidden) return; } catch (e) {}
      check();
    }, RECHECK_MS);
  }
  try {
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) check();
    });
    window.addEventListener('pageshow', function (ev) {
      if (ev && ev.persisted) check();
    });
  } catch (e) {}
})();

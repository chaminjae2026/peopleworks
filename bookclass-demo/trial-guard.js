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

  /* 선생님 도구 잠금(lockTeacherTools: true) — 무료 체험 중 관리·링크 복사·시험지 인쇄만 잠급니다 */
  var TCH_CLASS = 'bc-teacher-locked';
  var TCH_STYLE_ID = 'bc-teacher-lock-style';
  var TLM_ID = 'bc-teacher-lock-modal';
  var PRINT_NOTICE_ID = 'bc-print-notice';
  var LOCK_TITLE = '정식 도입 시 열리는 기능입니다';
  var LOCK_MSG = '무료 체험 중에는 학습·Q&A·문제 풀기·미리보기를 자유롭게 이용하실 수 있으며, 선생님 관리·링크 복사·시험지 인쇄는 정식 도입 후 열립니다.';
  var LOCK_PHONE = '070-8064-2844';
  var LOCK_CTA_LABEL = '정식 도입 · 체험 신청 안내';
  var LOCK_CTA_URL = 'https://chaminjae.or.kr/peopleworks/bookclass-trial/';
  var PRINT_LOCK_MSG = '무료 체험 중에는 인쇄·PDF 저장이 제한됩니다. · 정식 도입 문의: 070-8064-2844';

  var state = 'checking'; // checking | open | locked | retry
  var currentKey = '';
  var recheckTimer = null;
  var enforceTimer = null;
  var rechecking = false;

  var teacherLocked = false;
  var teacherCfg = null;
  var origPrint = null;
  var printOverridden = false;
  var tlmLastFocus = null;
  var pinHintBackup = null;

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

  /* ── 선생님 도구 잠금(lockTeacherTools) ───────────────── */

  var TCH_CSS = [
    /* 링크 복사 버튼(파트 카드 칩·작품/문법 🔗·주소/공유 링크 복사) 숨김 */
    'html.' + TCH_CLASS + ' .t-copy,html.' + TCH_CLASS + ' .p-copy,html.' + TCH_CLASS + ' [data-url],html.' + TCH_CLASS + ' #btnCopyUrls,html.' + TCH_CLASS + ' #btnCopyShare{display:none !important}',
    /* 선생님 관리(PIN·플랜 설정) 모달은 절대 뜨지 않음 */
    'html.' + TCH_CLASS + ' #pinModal,html.' + TCH_CLASS + ' #adminModal{display:none !important}',
    'html.' + TCH_CLASS + '.bc-tlm-open{overflow:hidden !important}',
    '#bc-print-notice{display:none !important}',
    /* 안내 모달 (크림·남색·골드) */
    '#' + TLM_ID + '{position:fixed !important;inset:0 !important;z-index:2147483646 !important;display:none;align-items:center !important;justify-content:center !important;padding:calc(22px + env(safe-area-inset-top,0px)) 18px calc(22px + env(safe-area-inset-bottom,0px)) !important;overflow-y:auto !important;background:rgba(15,28,48,.55) !important;box-sizing:border-box !important;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","Malgun Gothic",sans-serif !important;-webkit-tap-highlight-color:transparent !important}',
    '#' + TLM_ID + '.bc-tlm-show{display:flex !important}',
    '#' + TLM_ID + ' *{box-sizing:border-box !important}',
    '#' + TLM_ID + ' .bc-tlm-card{position:relative !important;width:100% !important;max-width:400px !important;margin:auto !important;background:#fffdf8 !important;border:1px solid #eadfc8 !important;border-radius:24px !important;box-shadow:0 22px 60px rgba(15,28,48,.28),inset 0 1px 0 rgba(255,255,255,.8) !important;padding:30px 22px 24px !important;display:flex !important;flex-direction:column !important;align-items:center !important;text-align:center !important;color:#1b2a4a !important;font-size:15px !important;line-height:1.6 !important;letter-spacing:-.01em !important;word-break:keep-all !important;overflow-wrap:break-word !important}',
    '#' + TLM_ID + ' .bc-tlm-card::before{content:"" !important;position:absolute !important;left:26px !important;right:26px !important;top:0 !important;height:2px !important;border-radius:2px !important;background:linear-gradient(90deg,transparent,#c49a3a 22%,#e3c88f 50%,#c49a3a 78%,transparent) !important}',
    '#' + TLM_ID + ' .bc-tlm-x{position:absolute !important;top:12px !important;right:12px !important;width:34px !important;height:34px !important;display:flex !important;align-items:center !important;justify-content:center !important;border:0 !important;border-radius:50% !important;background:transparent !important;color:#8a8172 !important;font-size:22px !important;line-height:1 !important;cursor:pointer !important;padding:0 !important}',
    '#' + TLM_ID + ' .bc-tlm-crest{display:block !important;width:62px !important;height:62px !important;padding:3px !important;border-radius:50% !important;background:conic-gradient(from 210deg,#8e6a2b 0deg,#ead3a2 70deg,#c49a45 140deg,#f3e2bc 205deg,#b4883a 270deg,#e1c283 325deg,#8e6a2b 360deg) !important;box-shadow:0 10px 22px rgba(27,42,74,.16),0 0 0 6px rgba(196,154,58,.08) !important;flex:0 0 auto !important}',
    '#' + TLM_ID + ' .bc-tlm-crest span{display:flex !important;align-items:center !important;justify-content:center !important;width:100% !important;height:100% !important;border-radius:50% !important;background:radial-gradient(circle at 50% 34%,#263c64 0%,#172a4c 55%,#0f1c30 100%) !important;color:#ecd29a !important;font-family:"Hahmlet","Noto Serif KR","Noto Serif CJK KR","Nanum Myeongjo",Georgia,serif !important;font-weight:700 !important;font-size:26px !important;line-height:1 !important}',
    '#' + TLM_ID + ' .bc-tlm-brand{margin:12px 0 0 !important;padding:0 !important;font-family:"Hahmlet","Noto Serif KR","Noto Serif CJK KR","Nanum Myeongjo",Georgia,serif !important;font-size:13.5px !important;font-weight:700 !important;line-height:1.3 !important;letter-spacing:.02em !important;color:#1b2a4a !important}',
    '#' + TLM_ID + ' .bc-tlm-brand small{display:block !important;margin-top:2px !important;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif !important;font-size:8.5px !important;font-weight:700 !important;letter-spacing:.2em !important;color:#9a7a3a !important}',
    '#' + TLM_ID + ' .bc-tlm-title{margin:14px 0 0 !important;padding:0 !important;font-family:"Hahmlet","Noto Serif KR","Noto Serif CJK KR","Nanum Myeongjo",Georgia,serif !important;font-size:21px !important;font-weight:700 !important;line-height:1.42 !important;letter-spacing:-.02em !important;color:#1b2a4a !important}',
    '#' + TLM_ID + ' .bc-tlm-msg{margin:10px 0 0 !important;padding:0 !important;font-size:14.5px !important;font-weight:400 !important;line-height:1.72 !important;letter-spacing:-.01em !important;color:#4b5670 !important}',
    '#' + TLM_ID + ' .bc-tlm-tel{margin-top:18px !important;display:inline-flex !important;align-items:center !important;gap:8px !important;padding:10px 16px !important;border-radius:999px !important;border:1px solid rgba(196,154,58,.55) !important;background:#faf6ef !important;color:#1b2a4a !important;font-size:14.5px !important;font-weight:700 !important;line-height:1.2 !important;text-decoration:none !important;letter-spacing:.01em !important}',
    '#' + TLM_ID + ' .bc-tlm-tel .lbl{font-size:11px !important;font-weight:700 !important;letter-spacing:.08em !important;color:#8a6a2a !important}',
    '#' + TLM_ID + ' .bc-tlm-tel b{font-weight:800 !important;letter-spacing:.02em !important;color:#1b2a4a !important}',
    '#' + TLM_ID + ' .bc-tlm-cta{margin-top:12px !important;display:flex !important;align-items:center !important;justify-content:center !important;gap:8px !important;width:100% !important;padding:15px 18px !important;border-radius:14px !important;background:#1b2a4a !important;color:#fdf8ec !important;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif !important;font-size:15px !important;font-weight:700 !important;line-height:1.35 !important;letter-spacing:-.01em !important;text-decoration:none !important;border:1px solid #1b2a4a !important;box-shadow:0 10px 22px rgba(27,42,74,.22) !important;cursor:pointer !important}',
    '#' + TLM_ID + ' .bc-tlm-cta .ar{color:#e3c88f !important;font-weight:800 !important}',
    '#' + TLM_ID + ' .bc-tlm-ok{margin-top:10px !important;display:flex !important;align-items:center !important;justify-content:center !important;width:100% !important;padding:14px 18px !important;border-radius:14px !important;background:#fffdf8 !important;border:1px solid #d8c9a6 !important;color:#1b2a4a !important;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif !important;font-size:15px !important;font-weight:700 !important;line-height:1.35 !important;cursor:pointer !important}',
    '#' + TLM_ID + ' a:active,#' + TLM_ID + ' button:active{transform:translateY(1px) !important}',
    '#' + TLM_ID + ' a:focus-visible,#' + TLM_ID + ' button:focus-visible{outline:2px solid #c49a3a !important;outline-offset:3px !important}',
    '#' + TLM_ID + ' .bc-tlm-foot{margin:14px 0 0 !important;padding:0 !important;font-size:11.5px !important;line-height:1.6 !important;letter-spacing:.01em !important;color:#8a8172 !important}',
    /* 인쇄·PDF 저장 잠금: 어떤 방법으로 인쇄해도 시험지 대신 이 안내문만 나옵니다 */
    '@media print{',
    'html.' + TCH_CLASS + ',html.' + TCH_CLASS + ' body{background:#fff !important;color:#1b2a4a !important;min-height:0 !important;height:auto !important;max-height:none !important;overflow:visible !important;padding:0 !important;margin:0 !important}',
    'html.' + TCH_CLASS + ' body > *:not(#' + PRINT_NOTICE_ID + '){display:none !important;visibility:hidden !important}',
    'html.' + TCH_CLASS + ' #printArea,html.' + TCH_CLASS + ' #printArea *{display:none !important;visibility:hidden !important}',
    'html.' + TCH_CLASS + ' #' + PRINT_NOTICE_ID + '{display:block !important;visibility:visible !important;position:static !important;width:100% !important;margin:0 !important;padding:0 !important;border:0 !important;background:#fff !important;color:#1b2a4a !important;font-family:"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif !important;text-align:center !important;-webkit-print-color-adjust:exact !important;print-color-adjust:exact !important}',
    'html.' + TCH_CLASS + ' #' + PRINT_NOTICE_ID + ' .bc-pn-card{display:block !important;width:92% !important;max-width:150mm !important;box-sizing:border-box !important;margin:64mm auto 0 !important;padding:24px 20px !important;border:1px solid #c9a45c !important;border-radius:16px !important;background:#faf6ef !important;text-align:center !important}',
    'html.' + TCH_CLASS + ' #' + PRINT_NOTICE_ID + ' .bc-pn-brand{margin:0 0 10px !important;padding:0 !important;font-family:"Hahmlet","Noto Serif KR","Nanum Myeongjo",Georgia,serif !important;font-size:11pt !important;font-weight:700 !important;letter-spacing:.02em !important;color:#1b2a4a !important}',
    'html.' + TCH_CLASS + ' #' + PRINT_NOTICE_ID + ' .bc-pn-msg{margin:0 !important;padding:0 !important;font-size:12.5pt !important;font-weight:700 !important;line-height:1.7 !important;color:#1b2a4a !important;word-break:keep-all !important}',
    'html.' + TCH_CLASS + ' #' + PRINT_NOTICE_ID + ' .bc-pn-sub{margin:10px 0 0 !important;padding:0 !important;font-size:9.5pt !important;font-weight:500 !important;line-height:1.6 !important;color:#6b7280 !important;word-break:keep-all !important}',
    '}'
  ].join('\n');

  function injectTeacherStyle() {
    if (document.getElementById(TCH_STYLE_ID)) return;
    var holder = document.head || document.getElementsByTagName('head')[0] || document.documentElement;
    if (!holder) return;
    var st = document.createElement('style');
    st.id = TCH_STYLE_ID;
    st.type = 'text/css';
    st.textContent = TCH_CSS;
    holder.appendChild(st);
  }

  function whenBody(fn) {
    if (document.body) { try { fn(); } catch (e) {} return; }
    try {
      document.addEventListener('DOMContentLoaded', function () { try { fn(); } catch (e) {} });
    } catch (e) {}
  }

  function buildTeacherModal() {
    var m = make('div', '');
    m.id = TLM_ID;
    m.setAttribute('aria-hidden', 'true');

    var card = make('div', 'bc-tlm-card');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', TLM_ID + '-title');
    card.setAttribute('aria-describedby', TLM_ID + '-msg');

    var x = make('button', 'bc-tlm-x', '×');
    x.type = 'button';
    x.setAttribute('aria-label', '닫기');
    x.addEventListener('click', function () { closeTeacherLock(); });
    card.appendChild(x);

    var crest = make('div', 'bc-tlm-crest');
    crest.setAttribute('aria-hidden', 'true');
    crest.appendChild(make('span', '', '書'));
    card.appendChild(crest);

    var brand = make('p', 'bc-tlm-brand', BRAND_NAME);
    brand.appendChild(make('small', '', BRAND_EN));
    card.appendChild(brand);

    var title = make('h2', 'bc-tlm-title', LOCK_TITLE);
    title.id = TLM_ID + '-title';
    card.appendChild(title);

    var msg = make('p', 'bc-tlm-msg', LOCK_MSG);
    msg.id = TLM_ID + '-msg';
    card.appendChild(msg);

    var tel = make('a', 'bc-tlm-tel');
    tel.href = 'tel:' + cleanPhone(LOCK_PHONE);
    tel.setAttribute('aria-label', '전화 문의 ' + LOCK_PHONE);
    tel.appendChild(make('span', 'lbl', '전화 문의'));
    tel.appendChild(make('b', '', LOCK_PHONE));
    card.appendChild(tel);

    var cta = make('a', 'bc-tlm-cta');
    cta.href = LOCK_CTA_URL;
    cta.appendChild(make('span', '', LOCK_CTA_LABEL));
    var ar = make('span', 'ar', '→');
    ar.setAttribute('aria-hidden', 'true');
    cta.appendChild(ar);
    card.appendChild(cta);

    var ok = make('button', 'bc-tlm-ok', '확인');
    ok.type = 'button';
    ok.addEventListener('click', function () { closeTeacherLock(); });
    card.appendChild(ok);

    card.appendChild(make('p', 'bc-tlm-foot', TAGLINE));

    m.appendChild(card);
    m.addEventListener('click', function (e) { if (e.target === m) closeTeacherLock(); });
    return m;
  }

  function showTeacherLock() {
    if (state === 'locked' || state === 'retry') return;
    var cfg = teacherCfg || {};
    var title = cfg.teacherLockTitle ? String(cfg.teacherLockTitle) : LOCK_TITLE;
    var msg = cfg.teacherLockMessage ? String(cfg.teacherLockMessage) : LOCK_MSG;
    var phone = cfg.phone ? String(cfg.phone) : LOCK_PHONE;
    var ctaUrl = cfg.ctaUrl ? String(cfg.ctaUrl) : LOCK_CTA_URL;
    if (!/^https?:\/\//i.test(ctaUrl)) ctaUrl = LOCK_CTA_URL;
    whenBody(function () {
      var m = document.getElementById(TLM_ID);
      if (!m) {
        m = buildTeacherModal();
        document.body.appendChild(m);
      }
      var t = m.querySelector('.bc-tlm-title');
      if (t) t.textContent = title;
      var p = m.querySelector('.bc-tlm-msg');
      if (p) p.textContent = msg;
      var tel = m.querySelector('.bc-tlm-tel');
      if (tel) {
        tel.href = 'tel:' + cleanPhone(phone);
        tel.setAttribute('aria-label', '전화 문의 ' + phone);
        var b = tel.querySelector('b');
        if (b) b.textContent = phone;
      }
      var cta = m.querySelector('.bc-tlm-cta');
      if (cta) cta.href = ctaUrl;
      if (m.classList.contains('bc-tlm-show')) return;
      try { tlmLastFocus = document.activeElement; } catch (e) {}
      m.classList.add('bc-tlm-show');
      m.setAttribute('aria-hidden', 'false');
      try { root.classList.add('bc-tlm-open'); } catch (e) {}
      var f = m.querySelector('.bc-tlm-ok');
      if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} }
    });
  }

  function closeTeacherLock() {
    var m = document.getElementById(TLM_ID);
    if (!m || !m.classList.contains('bc-tlm-show')) return;
    m.classList.remove('bc-tlm-show');
    m.setAttribute('aria-hidden', 'true');
    try { root.classList.remove('bc-tlm-open'); } catch (e) {}
    if (tlmLastFocus && document.contains(tlmLastFocus)) {
      try { tlmLastFocus.focus({ preventScroll: true }); } catch (e) {}
    }
    tlmLastFocus = null;
  }

  function ensurePrintNotice() {
    if (document.getElementById(PRINT_NOTICE_ID)) return;
    if (!document.body) return;
    var box = make('div', '');
    box.id = PRINT_NOTICE_ID;
    box.setAttribute('aria-hidden', 'true');
    var card = make('div', 'bc-pn-card');
    card.appendChild(make('p', 'bc-pn-brand', BRAND_NAME));
    card.appendChild(make('p', 'bc-pn-msg', PRINT_LOCK_MSG));
    card.appendChild(make('p', 'bc-pn-sub', '선생님 관리 · 링크 복사 · 시험지 인쇄는 정식 도입 후 열립니다.'));
    box.appendChild(card);
    document.body.appendChild(box);
  }

  /* #pinModal 숨김 + 화면에 보이던 기본 코드 안내(1234) 문구 제거 */
  function neutralizePin() {
    var pm = document.getElementById('pinModal');
    if (pm) {
      try { pm.hidden = true; pm.setAttribute('hidden', ''); } catch (e) {}
      var all = pm.querySelectorAll('*');
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        if (!/1234/.test(el.textContent || '')) continue;
        var hasChildWithHint = false;
        for (var j = 0; j < el.children.length; j++) {
          if (/1234/.test(el.children[j].textContent || '')) { hasChildWithHint = true; break; }
        }
        if (hasChildWithHint) continue;
        if (pinHintBackup === null) pinHintBackup = { el: el, text: el.textContent };
        el.textContent = '무료 체험 중에는 열리지 않는 기능입니다';
      }
      var pinInput = pm.querySelector('#tePin');
      if (pinInput) { try { pinInput.value = ''; pinInput.disabled = true; } catch (e) {} }
    }
    var am = document.getElementById('adminModal');
    if (am) { try { am.hidden = true; am.setAttribute('hidden', ''); } catch (e) {} }
  }

  function restorePin() {
    if (pinHintBackup && pinHintBackup.el && document.contains(pinHintBackup.el)) {
      try { pinHintBackup.el.textContent = pinHintBackup.text; } catch (e) {}
    }
    pinHintBackup = null;
    var pinInput = document.querySelector('#tePin');
    if (pinInput) { try { pinInput.disabled = false; } catch (e) {} }
  }

  function enableTeacherLock() {
    teacherLocked = true;
    try { root.classList.add(TCH_CLASS); } catch (e) {}
    injectTeacherStyle();
    if (!printOverridden) {
      try {
        origPrint = window.print;
        window.print = function () { showTeacherLock(); };
        printOverridden = true;
      } catch (e) {}
    }
    whenBody(function () {
      if (!teacherLocked) return;
      neutralizePin();
      ensurePrintNotice();
    });
  }

  function disableTeacherLock() {
    teacherLocked = false;
    try { root.classList.remove(TCH_CLASS); root.classList.remove('bc-tlm-open'); } catch (e) {}
    closeTeacherLock();
    if (printOverridden) {
      try { window.print = origPrint; } catch (e) {}
      printOverridden = false;
    }
    var pn = document.getElementById(PRINT_NOTICE_ID);
    if (pn && pn.parentNode) pn.parentNode.removeChild(pn);
    restorePin();
  }

  function applyTeacherConfig(data) {
    teacherCfg = (data && typeof data === 'object') ? data : (teacherCfg || {});
    if (data && data.lockTeacherTools === true) enableTeacherLock();
    else disableTeacherLock();
  }

  function swallowEvent(e) {
    try { e.preventDefault(); } catch (err) {}
    try { e.stopPropagation(); } catch (err) {}
    try { if (e.stopImmediatePropagation) e.stopImmediatePropagation(); } catch (err) {}
  }

  /* 인쇄 버튼 판별 — `PRINT 시험지 생성` 탭(미리보기 열기)은 절대 건드리지 않습니다 */
  function isPrintTrigger(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.disabled) return false;
    if (el.id === 'printBtn' || el.id === 'btnPrint') return true;
    try {
      if (el.closest('.tabs, .tab, [data-tab]')) return false;
    } catch (e) {}
    if (el.classList && (el.classList.contains('tab') || el.classList.contains('cfg-chip'))) return false;
    var txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!txt || txt.length > 40) return false;
    return /(인쇄|출력|PDF)/i.test(txt);
  }

  function onTeacherCaptureClick(e) {
    if (!teacherLocked) return;
    if (state === 'locked' || state === 'retry') return;
    var t = e.target;
    if (t && t.nodeType !== 1) t = t.parentElement;
    if (!t || !t.closest) return;
    if (t.closest('#' + TLM_ID)) return;
    /* 링크 복사 버튼: 눌러도 복사되지 않게 가로채고 안내 모달 */
    var copyBtn = t.closest('.t-copy, .p-copy, [data-url], #btnCopyUrls, #btnCopyShare');
    if (copyBtn) { swallowEvent(e); showTeacherLock(); return; }
    /* 🔒 선생님 관리: PIN 모달이 열리기 전에 가로채 안내 모달 */
    var adminBtn = t.closest('#btnAdmin, .admin-pill');
    if (adminBtn) { swallowEvent(e); showTeacherLock(); return; }
    /* 인쇄·PDF 저장 버튼 */
    var pr = t.closest('button, a, [role="button"], input[type="button"], input[type="submit"]');
    if (pr && isPrintTrigger(pr)) { swallowEvent(e); showTeacherLock(); return; }
  }

  function onTeacherCaptureKey(e) {
    if (!teacherLocked) return;
    if (state === 'locked' || state === 'retry') return;
    var k = e.key || '';
    if (k === 'Escape' || k === 'Esc') {
      var m = document.getElementById(TLM_ID);
      if (m && m.classList.contains('bc-tlm-show')) { swallowEvent(e); closeTeacherLock(); }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (k === 'p' || k === 'P')) {
      swallowEvent(e);
      showTeacherLock();
    }
  }

  try { document.addEventListener('click', onTeacherCaptureClick, true); } catch (e) {}
  try { document.addEventListener('keydown', onTeacherCaptureKey, true); } catch (e) {}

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
    try { disableTeacherLock(); } catch (e) {}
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
        applyTeacherConfig(r.data);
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

/* ============================================================
   피플원 북클래스(BookClass) 라이브 판매 페이지 — 도입 신청 동선 (외부 접수 사이트 0%)
   · 학원명 / 원장님 성함 / 연락처 / 희망 요금제 / 학생 수 구간 → 문구 자동 완성
   · ① 전화 바로 걸기(tel:) ② 이메일 신청 열기(mailto: 제목·본문 자동) ③ 카톡·문자용 문구 복사
   ============================================================ */
(function () {
  'use strict';

  var MAIL_TO = 'kimchitouch@gmail.com';
  var PAGE_URL = 'https://chaminjae.or.kr/peopleworks/kukdok/';

  function $(id) { return document.getElementById(id); }

  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.setAttribute('aria-hidden', 'true');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.left = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return legacyCopy(text); }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  var academy = $('f-academy');
  var name = $('f-name');
  var tel = $('f-tel');
  var plan = $('f-plan');
  var size = $('f-size');
  var preview = $('msg-preview');
  var mailBtn = $('btn-mail');
  var copyMsgBtn = $('btn-copy-msg');
  var copyStatus = $('copyStatus');
  if (!academy || !name || !tel || !plan || !size || !preview || !mailBtn) return;

  var planTouched = false;

  function val(el, fallback) {
    var v = (el.value || '').replace(/\s+/g, ' ').trim();
    return v ? v : fallback;
  }

  function planText() {
    if (!plan.value) return '(미선택)';
    var opt = plan.options[plan.selectedIndex];
    return opt ? opt.text : plan.value;
  }

  function sizeText() {
    if (!size.value) return '(미선택)';
    return size.value;
  }

  function academyLine() { return val(academy, '(학원명을 적어 주세요)'); }
  function nameLine() { return val(name, '(성함을 적어 주세요)'); }
  function telLine() { return val(tel, '(연락처를 적어 주세요)'); }

  function buildMessage() {
    return [
      '[피플원 북클래스(BookClass) 도입 신청]',
      '· 학원명: ' + academyLine(),
      '· 원장님 성함: ' + nameLine(),
      '· 연락처: ' + telLine(),
      '· 희망 요금제: ' + planText(),
      '· 학생 수 구간: ' + sizeText(),
      '· 북클래스 페이지: ' + PAGE_URL
    ].join('\n');
  }

  function buildSubject() {
    var a = (academy && academy.value.trim()) ? academy.value.trim() : '학원명 미입력';
    var p = plan.value ? plan.options[plan.selectedIndex].text.split(' · ')[0] : '요금제 미선택';
    return '[피플원 북클래스 도입 신청] ' + a + ' · ' + p;
  }

  function refresh() {
    var msg = buildMessage();
    preview.textContent = msg;
    mailBtn.href = 'mailto:' + MAIL_TO + '?subject=' + encodeURIComponent(buildSubject()) + '&body=' + encodeURIComponent(msg + '\n\n— 위 내용은 피플원 북클래스 페이지에서 자동으로 작성되었습니다.');
  }

  [academy, name, tel].forEach(function (el) {
    el.addEventListener('input', refresh);
  });
  function resetPickButtons() {
    var btns = document.querySelectorAll('[data-plan-pick]');
    Array.prototype.forEach.call(btns, function (b) {
      b.classList.remove('is-picked');
      b.textContent = b.getAttribute('data-label') || b.textContent;
    });
  }
  plan.addEventListener('change', function () { planTouched = true; resetPickButtons(); refresh(); });
  size.addEventListener('change', function () {
    var map = { '50명 이하': 'starter', '51~150명': 'standard', '151명 이상': 'premium' };
    if (!planTouched && map[size.value]) plan.value = map[size.value];
    refresh();
  });

  /* 요금제 카드의 「이 요금제로 신청하기」 */
  var pickButtons = document.querySelectorAll('[data-plan-pick]');
  Array.prototype.forEach.call(pickButtons, function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-plan-pick');
      plan.value = key;
      planTouched = true;
      var sizeMap = { starter: '50명 이하', standard: '51~150명', premium: '151명 이상' };
      if (sizeMap[key]) size.value = sizeMap[key];
      Array.prototype.forEach.call(pickButtons, function (b) { b.classList.remove('is-picked'); b.textContent = b.getAttribute('data-label') || b.textContent; });
      btn.classList.add('is-picked');
      btn.textContent = '선택됨 ✓ — 아래에서 학원 정보 입력';
      refresh();
      var apply = $('apply');
      if (apply && apply.scrollIntoView) apply.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.setTimeout(function () { if (academy && academy.focus) academy.focus({ preventScroll: true }); }, 350);
    });
  });

  /* 카톡·문자용 신청 문구 복사 */
  if (copyMsgBtn) {
    copyMsgBtn.addEventListener('click', function () {
      var msg = buildMessage();
      copyText(msg).then(function (ok) {
        var t = copyMsgBtn.querySelector('.ac-t');
        if (!t) return;
        if (!t.getAttribute('data-orig')) t.setAttribute('data-orig', t.textContent);
        copyMsgBtn.classList.toggle('is-copied', ok);
        t.textContent = ok ? '복사되었어요 ✓ — 카톡·문자에 붙여넣기' : '복사가 막혔어요 — 아래 문구를 길게 눌러 복사';
        if (copyStatus) {
          copyStatus.textContent = '';
          window.setTimeout(function () { copyStatus.textContent = ok ? '북클래스 도입 신청 문구가 복사되었어요.' : '복사에 실패했어요. 아래 문구를 길게 눌러 복사해 주세요.'; }, 30);
        }
        if (copyMsgBtn._timer) window.clearTimeout(copyMsgBtn._timer);
        copyMsgBtn._timer = window.setTimeout(function () {
          copyMsgBtn.classList.remove('is-copied');
          t.textContent = t.getAttribute('data-orig');
        }, 2600);
      });
    });
  }

  refresh();
})();

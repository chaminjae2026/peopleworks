/* ============================================================
   피플원 사업분야 — '링크 복사' 버튼 (카톡 전용 URL 복사 + "복사되었어요" 피드백)
   쓰는 곳: /peopleworks/ 메인 '사업분야' 카드 · solutions/{church,academy,character,school}/
   버튼: <button type="button" data-copy-url="https://chaminjae.or.kr/peopleworks/solutions/church/">링크 복사</button>
   라벨을 바꿀 부분: 버튼 안의 .cp-txt (없으면 버튼 글자 자체)
   ============================================================ */
(function () {
  'use strict';

  var RESET_MS = 2200;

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

  function announce(text) {
    var live = document.getElementById('copyStatus');
    if (!live) return;
    live.textContent = '';
    window.setTimeout(function () { live.textContent = text; }, 30);
  }

  function labelEl(btn) {
    return btn.querySelector('.cp-txt') || btn;
  }

  function originalHtml(el) {
    if (!el.hasAttribute('data-orig-html')) {
      el.setAttribute('data-orig-html', el.innerHTML);
    }
    return el.getAttribute('data-orig-html');
  }

  function feedback(btn, ok) {
    var el = labelEl(btn);
    var orig = originalHtml(el);
    btn.classList.toggle('is-copied', ok);
    el.innerHTML = ok ? '복사되었어요 ✓' : '복사가 막혔어요';
    if (btn._copyTimer) window.clearTimeout(btn._copyTimer);
    btn._copyTimer = window.setTimeout(function () {
      btn.classList.remove('is-copied');
      el.innerHTML = orig;
    }, RESET_MS);
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    var btn = t && t.closest ? t.closest('[data-copy-url]') : null;
    if (!btn) return;
    e.preventDefault();
    var url = btn.getAttribute('data-copy-url');
    if (!url) return;
    copyText(url).then(function (ok) {
      feedback(btn, ok);
      announce(ok ? '카톡에 보낼 링크가 복사되었어요. ' + url : '링크 복사에 실패했어요. 주소를 길게 눌러 복사해 주세요.');
    });
  });
})();

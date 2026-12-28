/* ============================================================
   피플원 북클래스(BookClass) 라이브 판매 페이지 — v4 (확정 3단 요금제)
   · 5명 단위 요금 계산기
     스탠다드 14,000 + 700×n / 프리미엄 14,000 + 1,400×n / 통합형 MAX 14,000 + 2,100×n
   · 일반학원 수익 시뮬레이션 계산기 (3단 요금제 선택)
   · 도입 신청 동선 (외부 접수 사이트 0%): 학원명 / 성함 / 연락처 / 학생 수 / 희망 요금제
     → ① 전화(tel:) ② 이메일(mailto: 제목·본문 자동) ③ 카톡·문자용 문구 복사
   ============================================================ */
(function () {
  'use strict';

  var MAIL_TO = 'kimchitouch@gmail.com';
  var PAGE_URL = 'https://chaminjae.or.kr/peopleworks/kukdok/';
  var BASE = 14000;
  var STD_PER = 700;
  var PREM_PER = 1400;
  var MAX_PER = 2100;

  var PLAN = {
    standard: { name: '스탠다드', per: STD_PER, step: 3500 },
    premium: { name: '프리미엄', per: PREM_PER, step: 7000 },
    max: { name: '통합형 MAX', per: MAX_PER, step: 10500 }
  };

  function $(id) { return document.getElementById(id); }
  function n2(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function won(n) { return n2(n) + '원'; }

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

  /* ───────────── 1) 5명 단위 요금 계산기 ───────────── */
  var range = $('calc-range');
  var nLabel = $('calc-n-label');
  var stdEl = $('calc-std'), stdPerEl = $('calc-std-per');
  var premEl = $('calc-prem'), premPerEl = $('calc-prem-per');
  var maxEl = $('calc-max'), maxPerEl = $('calc-max-per');
  var calcNote = $('calc-note');
  var calcTrial = $('calc-trial');
  var calcApply = $('calc-apply');
  var quickBtns = document.querySelectorAll('[data-calc-n]');
  var planBtns = document.querySelectorAll('[data-calc-plan]');
  var resEls = document.querySelectorAll('[data-calc-res]');
  var trialMode = false;
  var calcN = 30;
  var calcPlan = 'standard';

  function syncPlanUI() {
    Array.prototype.forEach.call(planBtns, function (b) {
      var on = !trialMode && b.getAttribute('data-calc-plan') === calcPlan;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(resEls, function (el) {
      el.classList.toggle('is-on', !trialMode && el.getAttribute('data-calc-res') === calcPlan);
    });
  }

  function renderCalc() {
    if (!range) return;
    if (trialMode) {
      nLabel.textContent = '7일 · 무료';
      stdEl.textContent = '무료';
      stdPerEl.textContent = '7일 동안 자유롭게 체험';
      premEl.textContent = '—';
      premPerEl.textContent = '체험은 스탠다드 기준';
      if (maxEl) maxEl.textContent = '—';
      if (maxPerEl) maxPerEl.textContent = '체험은 스탠다드 기준';
      if (calcNote) calcNote.textContent = '7일 무료 체험입니다. 신청하시면 7일 전용 체험 링크를 보내 드립니다 (미결제 시 자동 종료 · 부담 0원). 마음에 들면 10명(스탠다드 월 21,000원)부터 정식 구독으로 시작합니다.';
      if (calcApply) calcApply.textContent = '7일 무료 체험으로 신청하기 →';
      range.disabled = true;
      syncPlanUI();
      return;
    }
    range.disabled = false;
    calcN = parseInt(range.value, 10) || 10;
    nLabel.textContent = calcN + '명';
    var s = BASE + STD_PER * calcN;
    var p = BASE + PREM_PER * calcN;
    var x = BASE + MAX_PER * calcN;
    stdEl.textContent = '월 ' + won(s);
    stdPerEl.textContent = '1인당 월 ' + won(s / calcN);
    premEl.textContent = '월 ' + won(p);
    premPerEl.textContent = '1인당 월 ' + won(p / calcN);
    if (maxEl) maxEl.textContent = '월 ' + won(x);
    if (maxPerEl) maxPerEl.textContent = '1인당 월 ' + won(x / calcN);
    if (calcNote) calcNote.textContent = '기본 14,000원 + 1인당 요금 · 5명이 늘 때마다 스탠다드 +3,500원 / 프리미엄 +7,000원 / 통합형 MAX +10,500원 · 부가세(VAT) 별도';
    if (calcApply) {
      var pn = PLAN[calcPlan] ? PLAN[calcPlan].name : '';
      calcApply.textContent = (calcPlan === 'standard' ? '' : pn + ' · ') + calcN + '명 조건으로 신청하기 →';
    }
    syncPlanUI();
  }

  function setTrial(on) {
    trialMode = !!on;
    if (calcTrial) calcTrial.setAttribute('aria-pressed', trialMode ? 'true' : 'false');
    if (calcTrial) calcTrial.classList.toggle('is-on', trialMode);
    renderCalc();
  }
  function clearQuick() {
    Array.prototype.forEach.call(quickBtns, function (b) { b.classList.remove('is-on'); });
  }
  function selectCalcPlan(key) {
    if (!PLAN[key]) return;
    calcPlan = key;
    if (trialMode) {
      trialMode = false;
      if (calcTrial) { calcTrial.setAttribute('aria-pressed', 'false'); calcTrial.classList.remove('is-on'); }
    }
    renderCalc();
  }

  if (range) {
    range.addEventListener('input', function () {
      if (trialMode) setTrial(false);
      clearQuick();
      renderCalc();
    });
    Array.prototype.forEach.call(quickBtns, function (b) {
      b.addEventListener('click', function () {
        var n = parseInt(b.getAttribute('data-calc-n'), 10);
        if (!n) return;
        if (trialMode) { trialMode = false; if (calcTrial) { calcTrial.setAttribute('aria-pressed', 'false'); calcTrial.classList.remove('is-on'); } }
        range.value = String(n);
        clearQuick();
        b.classList.add('is-on');
        renderCalc();
      });
    });
    Array.prototype.forEach.call(planBtns, function (b) {
      b.addEventListener('click', function () {
        selectCalcPlan(b.getAttribute('data-calc-plan'));
      });
    });
    Array.prototype.forEach.call(resEls, function (el) {
      el.addEventListener('click', function () {
        selectCalcPlan(el.getAttribute('data-calc-res'));
      });
    });
    if (calcTrial) {
      calcTrial.addEventListener('click', function () {
        clearQuick();
        setTrial(!trialMode);
      });
    }
    renderCalc();
  }

  /* ───────────── 2) 일반학원 수익 시뮬레이션 계산기 ───────────── */
  var pfN = $('pf-n'), pfFee = $('pf-fee');
  var pfCost = $('pf-cost'), pfProfit = $('pf-profit'), pfBe = $('pf-be');
  var pfCostLabel = $('pf-cost-label');
  var pfPlanBtns = document.querySelectorAll('[data-pf-plan]');
  var pfNQuick = document.querySelectorAll('[data-pf-n]');
  var pfFeeQuick = document.querySelectorAll('[data-pf-fee]');
  var pfPlan = 'standard';

  function renderProfit() {
    if (!pfN || !pfFee || !pfCost) return;
    var n = parseFloat(pfN.value);
    var fee = parseFloat(pfFee.value);
    if (isNaN(n) || n < 0) n = 0;
    if (isNaN(fee) || fee < 0) fee = 0;
    var meta = PLAN[pfPlan] || PLAN.standard;
    var cost;
    if (n <= 0) {
      cost = 0;
    } else {
      var m = Math.ceil(n / 5) * 5;
      if (m < 10) m = 10;
      cost = BASE + meta.per * m;
    }
    var profit = n * fee - cost;
    if (pfCostLabel) pfCostLabel.textContent = '학원 월 원가 (' + meta.name + ')';
    pfCost.textContent = n <= 0 ? '—' : won(cost);
    pfProfit.textContent = (profit < 0 ? '-' : '') + won(Math.abs(profit));
    pfProfit.classList.toggle('is-minus', profit < 0);
    if (fee <= 0 || n <= 0) {
      pfBe.textContent = '—';
    } else {
      pfBe.textContent = Math.ceil(cost / fee) + '명';
    }
    Array.prototype.forEach.call(pfPlanBtns, function (b) {
      var on = b.getAttribute('data-pf-plan') === pfPlan;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(pfNQuick, function (b) {
      b.classList.toggle('is-on', parseFloat(b.getAttribute('data-pf-n')) === n);
    });
    Array.prototype.forEach.call(pfFeeQuick, function (b) {
      b.classList.toggle('is-on', parseFloat(b.getAttribute('data-pf-fee')) === fee);
    });
  }
  if (pfN && pfFee) {
    [pfN, pfFee].forEach(function (el) {
      el.addEventListener('input', renderProfit);
      el.addEventListener('change', renderProfit);
    });
    Array.prototype.forEach.call(pfPlanBtns, function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-pf-plan');
        if (!PLAN[k]) return;
        pfPlan = k;
        renderProfit();
      });
    });
    Array.prototype.forEach.call(pfNQuick, function (b) {
      b.addEventListener('click', function () {
        pfN.value = b.getAttribute('data-pf-n');
        renderProfit();
      });
    });
    Array.prototype.forEach.call(pfFeeQuick, function (b) {
      b.addEventListener('click', function () {
        pfFee.value = b.getAttribute('data-pf-fee');
        renderProfit();
      });
    });
    renderProfit();
  }

  /* ───────────── 3) 도입 신청 폼 ───────────── */
  var academy = $('f-academy');
  var name = $('f-name');
  var tel = $('f-tel');
  var plan = $('f-plan');
  var size = $('f-size');
  var preview = $('msg-preview');
  var mailBtn = $('btn-mail');
  var copyMsgBtn = $('btn-copy-msg');
  var copyStatus = $('copyStatus');
  var feeEstimate = $('fee-estimate');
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

  function parseCount(sizeVal) {
    if (!sizeVal) return null;
    if (sizeVal.indexOf('7일 무료 체험') === 0) return null;
    if (sizeVal.indexOf('이상') !== -1) return null;
    var m = sizeVal.match(/^(\d+)\s*명/);
    return m ? parseInt(m[1], 10) : null;
  }

  function estimate() {
    var p = plan.value;
    var n = parseCount(size.value);
    if (p === 'trial') {
      return { text: '무료 (7일 무료 체험)', kind: 'trial' };
    }
    if (PLAN[p] && n && n >= 5) {
      var m = Math.ceil(n / 5) * 5;
      if (m < 10) m = 10;
      var amt = BASE + PLAN[p].per * m;
      return { text: '월 ' + won(amt) + ' (부가세 별도 · ' + m + '명 기준)', kind: p, amount: amt };
    }
    return null;
  }

  function buildMessage() {
    var lines = [
      '[피플원 북클래스(BookClass) 도입 신청]',
      '· 학원명: ' + academyLine(),
      '· 원장님 성함: ' + nameLine(),
      '· 연락처: ' + telLine(),
      '· 희망 요금제: ' + planText(),
      '· 학생 수: ' + sizeText()
    ];
    var e = estimate();
    if (e) lines.push('· 예상 월 구독료: ' + e.text);
    lines.push('· 북클래스 페이지: ' + PAGE_URL);
    return lines.join('\n');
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
    if (feeEstimate) {
      var e = estimate();
      if (!e) {
        feeEstimate.textContent = '학생 수를 고르면 알맞은 요금제와 예상 월 구독료가 자동으로 계산됩니다. 비워 두고 보내셔도 피플원에서 정리해 회신드립니다.';
      } else if (e.kind === 'trial') {
        feeEstimate.innerHTML = '선택한 조건: <b>7일 무료 체험</b> — 신청하시면 7일 전용 체험 링크를 보내 드립니다 (미결제 시 자동 종료 · 부담 0원).';
      } else {
        var meta = PLAN[e.kind];
        feeEstimate.innerHTML = '선택한 조건: <b>' + meta.name + ' ' + n2(e.amount) + '원/월</b> (부가세 별도) · 5명 단위로 늘어날 때마다 +' + n2(meta.step) + '원';
      }
    }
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

  function setSizeValue(text) {
    var found = false;
    Array.prototype.forEach.call(size.options, function (o) { if (o.value === text) found = true; });
    if (!found) {
      var op = document.createElement('option');
      op.value = text;
      op.textContent = text;
      size.appendChild(op);
    }
    size.value = text;
  }

  size.addEventListener('change', function () {
    var isTrial = size.value.indexOf('7일 무료 체험') === 0;
    if (isTrial) {
      plan.value = 'trial';
      planTouched = false;
      resetPickButtons();
    } else if (!planTouched && size.value && size.value !== '아직 미정' && plan.value !== 'premium' && plan.value !== 'max') {
      plan.value = 'standard';
    }
    refresh();
  });

  /* 요금제 카드의 「이 요금제로 신청하기」 */
  var pickButtons = document.querySelectorAll('[data-plan-pick]');
  Array.prototype.forEach.call(pickButtons, function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-plan-pick');
      plan.value = key;
      planTouched = true;
      if (key === 'trial') {
        setSizeValue('7일 무료 체험');
      } else if (plan.value && !size.value) {
        setSizeValue('10명');
      }
      Array.prototype.forEach.call(pickButtons, function (b) {
        b.classList.remove('is-picked');
        b.textContent = b.getAttribute('data-label') || b.textContent;
      });
      btn.classList.add('is-picked');
      btn.textContent = '선택됨 ✓ — 아래에서 학원 정보 입력';
      refresh();
      var apply = $('apply');
      if (apply && apply.scrollIntoView) apply.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.setTimeout(function () { if (academy && academy.focus) academy.focus({ preventScroll: true }); }, 350);
    });
  });

  /* 계산기 → 신청 폼 연동 */
  if (calcApply) {
    calcApply.addEventListener('click', function () {
      if (trialMode) {
        plan.value = 'trial';
        setSizeValue('7일 무료 체험');
        planTouched = false;
      } else {
        setSizeValue(calcN + '명');
        plan.value = calcPlan;
        planTouched = (calcPlan === 'premium' || calcPlan === 'max');
      }
      resetPickButtons();
      refresh();
      var apply = $('apply');
      if (apply && apply.scrollIntoView) apply.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.setTimeout(function () { if (academy && academy.focus) academy.focus({ preventScroll: true }); }, 350);
    });
  }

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

  /* 1분 동영상 안내문 버튼 → 부드럽게 스크롤 + 바로 재생 */
  var videoJumpBtns = document.querySelectorAll('[data-video-jump]');
  Array.prototype.forEach.call(videoJumpBtns, function (btn) {
    btn.addEventListener('click', function () {
      var vid = $('kd-guide-video');
      var sec = $('video');
      if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (vid && vid.play) {
        try { vid.play(); } catch (e) {}
      }
    });
  });

  refresh();
})();

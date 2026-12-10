/* 2분 이커머스 운영 진단 (check.html).
   흐름: 시작 → 10문항(한 화면에 하나) → 유형 결과 → 유형별 시연 영상 → 신청.
   신청 접수: LEAD_ENDPOINT에 구글 Apps Script 웹 앱 주소를 넣으면 시트로 받는다.
   비어 있으면 응답이 채워진 메일 창을 연다. 접수 스크립트는 ../landing-build/lead-endpoint.gs */
(function(){
  var CONFIG = {
    EMAIL: 'tommytae9697@gmail.com',
    LEAD_ENDPOINT: 'https://script.google.com/macros/s/AKfycbxIdo1kW92IGCW0-Cu-i7iplpwHFHe1uLI-MPJ_3YCDsBIFPSVBKu43o-sfp5YbvNWhyw/exec'
  };

  var stage = document.getElementById('qz-stage');
  var resultBox = document.getElementById('qz-result');
  if (!stage || !resultBox) return;
  var CASES = {};
  try { CASES = JSON.parse(document.getElementById('qz-cases').textContent); } catch (e) {}

  var params = new URLSearchParams(location.search);
  var from = (params.get('from') || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 24);
  if (!from) { try { from = sessionStorage.getItem('from') || ''; } catch (e) {} }
  // 랜딩의 어느 버튼으로 들어왔는지(cta)와 랜딩에서 체크한 항목(pick)
  var cta = (params.get('cta') || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 24);
  var PICK_LABELS = { 1: '일일 플랫폼별 매출 취합·보고', 2: 'ERP · 엑셀 반복 수작업', 3: '직원 대상 실무 AI 교육', 4: '인플루언서 시딩 · 릴스 제작' };
  var picked = (params.get('pick') || '').split(',').filter(function(n, i, a){ return PICK_LABELS[n] && a.indexOf(n) === i; })
    .map(function(n){ return PICK_LABELS[n]; });

  // 문항. opts: [보기, 점수, 결과에 보여 줄 신호(점수가 있을 때만)]
  var QUESTIONS = [
    { id: 'ch', part: '브랜드', q: '지금 상품을 파는 채널은 모두 몇 곳인가요?', hint: '자사몰, 스마트스토어, 쿠팡, 오프라인·B2B까지 모두 세어 주세요.',
      opts: [['1곳', 1], ['2곳', 2], ['3~4곳', 3], ['5곳 이상', 5]] },
    { id: 'rev', part: '브랜드', q: '작년 연 매출은 어느 정도였나요?', hint: '대략이면 충분합니다.',
      opts: [['10억 원 미만', 's'], ['10억~30억 원', 'm'], ['30억~100억 원', 'l'], ['100억 원 이상', 'xl']] },
    { id: 'team', part: '브랜드', q: '운영에 손을 보태는 사람은 모두 몇 명인가요?', hint: '대표님을 포함하고, 외주는 빼고 세어 주세요.',
      opts: [['대표 혼자', 1], ['2~5명', 2], ['6~20명', 3], ['21명 이상', 4]] },
    { id: 'v1', axis: 'v', part: '숫자', q: '어제 채널별 매출은 어떻게 확인하세요?',
      opts: [['아침마다 정리된 보고가 온다', 0], ['대시보드 한 곳에서 바로 본다', 0],
             ['채널마다 관리자 화면에 들어가 본다', 2, '어제 매출을 보려면 채널마다 관리자 화면에 들어가야 합니다'],
             ['주말이나 월말에 몰아서 본다', 2, '매출을 주말이나 월말에 몰아서 확인합니다']] },
    { id: 'v2', axis: 'v', part: '숫자', q: '광고 성과에 잡힌 매출과 실제 주문 매출, 맞나요?',
      opts: [['거의 맞는다', 0], ['가끔 어긋난다', 1, '광고 성과와 실제 주문 매출이 가끔 어긋납니다'],
             ['자주 어긋난다', 2, '광고 성과와 실제 주문 매출이 자주 어긋납니다'],
             ['비교해 본 적이 없다', 2, '광고 성과를 실제 주문 매출과 맞춰 본 적이 없습니다']] },
    { id: 'v3', axis: 'v', part: '숫자', q: '상품별 마진과 재구매는 숫자로 보고 계신가요?',
      opts: [['매주 정해진 표로 본다', 0], ['필요할 때 엑셀로 뽑아 본다', 1, '상품별 마진과 재구매는 필요할 때마다 엑셀로 따로 뽑습니다'],
             ['감으로 안다', 2, '상품별 마진과 재구매를 숫자보다 감으로 판단합니다']] },
    { id: 'h1', axis: 'h', part: '업무', q: '엑셀 취합, 발주, 정산 같은 반복 업무에 하루 얼마나 쓰나요?', hint: '운영하는 사람들의 시간을 모두 합쳐서 생각해 주세요.',
      opts: [['30분이 안 된다', 0], ['1시간 안팎', 1, '반복 업무에 하루 1시간 안팎을 씁니다'],
             ['2시간 이상', 2, '반복 업무에 하루 2시간 이상을 씁니다'],
             ['담당자 한 명이 거의 하루 종일', 2, '반복 업무에 담당자 한 명의 하루가 거의 다 들어갑니다']] },
    { id: 'h2', axis: 'h', part: '업무', q: '그 업무를 맡은 사람이 일주일 쉬면 어떻게 되나요?',
      opts: [['아무 문제 없다', 0], ['조금 밀린다', 1, '담당자가 쉬면 업무가 조금씩 밀립니다'],
             ['대표가 대신 한다', 2, '담당자가 쉬면 대표님이 그 일을 대신합니다'],
             ['멈춘다', 2, '담당자가 쉬면 그 업무가 멈춥니다']] },
    { id: 'h3', axis: 'h', part: '업무', q: '직원들은 AI를 업무에 얼마나 쓰고 있나요?',
      opts: [['매일 업무에 쓴다', 0], ['몇 명만 쓴다', 1, 'AI를 업무에 쓰는 사람이 몇 명뿐입니다'],
             ['계정만 있고 거의 안 쓴다', 2, 'AI 계정은 있지만 업무에는 거의 쓰지 않습니다'],
             ['아직 쓰지 않는다', 2, '아직 AI를 업무에 쓰지 않습니다']] },
    { id: 'next', part: '앞으로', q: '매출이 지금의 두 배가 되면 가장 먼저 터질 일은 무엇인가요?',
      opts: [['매출 집계와 보고', 'report'], ['주문·재고·정산 처리', 'ops'], ['직원 업무와 교육', 'people'], ['시딩·콘텐츠 같은 마케팅', 'mkt']] }
  ];

  var TYPES = {
    overload: { no: '01', name: '수작업 과부하형',
      line: '숫자도 사람 손으로 모으고, 반복 업무도 사람 손으로 돌리고 있습니다. 매출이 늘수록 가장 먼저 지치는 유형입니다.',
      first: '매일 아침 채널별 매출이 자동으로 도착하게 만드는 것부터 시작하세요. 숫자가 보여야 어떤 반복 업무를 먼저 덜어낼지도 정할 수 있습니다.',
      start: '매일 아침 매출 보고 자동화', caseSlug: 'daily-sales-report' },
    dark: { no: '02', name: '숫자 깜깜이형',
      line: '반복 업무는 어느 정도 돌아가는데, 숫자를 믿고 판단하기 어렵습니다. 광고비를 늘릴지 줄일지 감으로 정하게 됩니다.',
      first: '광고 도구와 실제 주문 매출이 어디서 어긋나는지부터 찾고, 같은 기준의 숫자가 매일 보이게 만드세요.',
      start: '매출 데이터 정비와 대시보드', caseSlug: 'growth-dashboard' },
    people: { no: '03', name: '사람 병목형',
      line: '숫자는 보이는데, 그 숫자를 만드는 일과 주문·정산 처리가 몇 사람에게 묶여 있습니다. 그 사람이 쉬면 운영이 멈춥니다.',
      first: '담당자가 매일 반복하는 엑셀·ERP 업무 하나를 골라 자동화하고, 직원들이 AI를 직접 쓰도록 교육하세요.',
      start: '반복 업무 자동화와 직원 AI 교육', caseSlug: 'erp-excel' },
    ready: { no: '04', name: '확장 준비형',
      line: '숫자도 보이고 운영도 어느 정도 시스템으로 돌아갑니다. 이제 사람을 늘리지 않고 마케팅 물량을 키울 차례입니다.',
      first: '인플루언서 시딩 조사와 콘텐츠 제작처럼 매달 반복되는 마케팅 일을 자동으로 돌리세요.',
      start: '시딩 조사·콘텐츠 제작 자동화', caseSlug: 'marketing-ax' }
  };

  var NEXT_LINE = {
    report: '매출 집계와 보고', ops: '주문·재고·정산 처리', people: '직원 업무와 교육', mkt: '시딩·콘텐츠 같은 마케팅'
  };

  var answers = [];   // 문항별 고른 보기 번호
  var idx = 0;

  function track(ev, p){
    try {
      p = p || {};
      if (typeof window.gtag === 'function') window.gtag('event', ev, p);
      (window.dataLayer = window.dataLayer || []).push(Object.assign({ event: ev }, p));
    } catch (e) {}
  }
  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function top(){ window.scrollTo({ top: 0, behavior: 'smooth' }); }

  // ---------- 문항 ----------
  function renderQuestion(){
    var Q = QUESTIONS[idx];
    var total = QUESTIONS.length;
    var html = '<div class="qz-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + idx + '"><i style="width:' + (idx / total * 100) + '%"></i></div>' +
      '<div class="qz-meta"><span class="kick">' + esc(Q.part) + '</span><span class="qz-count">' + (idx + 1) + ' / ' + total + '</span></div>' +
      '<h2 class="qz-q">' + esc(Q.q) + '</h2>' +
      (Q.hint ? '<p class="qz-hint">' + esc(Q.hint) + '</p>' : '') +
      '<div class="qz-opts">';
    Q.opts.forEach(function(o, i){
      var on = answers[idx] === i ? ' aria-pressed="true"' : ' aria-pressed="false"';
      html += '<button type="button" class="qz-opt" data-opt="' + i + '"' + on + '>' + esc(o[0]) + '</button>';
    });
    html += '</div>';
    html += '<div class="qz-nav">' + (idx > 0 ? '<button type="button" class="qz-back" data-back>이전 질문</button>' : '<span></span>') + '</div>';
    stage.innerHTML = html;
    stage.classList.remove('qz-in'); void stage.offsetWidth; stage.classList.add('qz-in');
    var first = stage.querySelector('.qz-opt');
    if (first && idx > 0) first.focus({ preventScroll: true });
  }

  function choose(i){
    answers[idx] = i;
    stage.querySelectorAll('.qz-opt').forEach(function(b, n){ b.setAttribute('aria-pressed', n === i ? 'true' : 'false'); });
    track('quiz_answer', { q: QUESTIONS[idx].id, step: idx + 1 });
    setTimeout(function(){
      if (idx < QUESTIONS.length - 1) { idx++; renderQuestion(); }
      else { analyzing(); }
    }, 220);
  }

  function analyzing(){
    stage.innerHTML = '<div class="qz-wait"><span class="qz-dot"></span><p>응답을 정리하고 있습니다</p></div>';
    setTimeout(function(){ showResult(compute()); }, 900);
  }

  // ---------- 계산 ----------
  function pick(id){
    for (var n = 0; n < QUESTIONS.length; n++) {
      if (QUESTIONS[n].id === id) { var o = QUESTIONS[n].opts[answers[n]]; return o ? { label: o[0], val: o[1], sig: o[2] } : null; }
    }
    return null;
  }
  function compute(){
    var v = 0, h = 0, sigs = [];
    QUESTIONS.forEach(function(Q, n){
      var o = Q.opts[answers[n]];
      if (!o || !Q.axis) return;
      if (Q.axis === 'v') v += o[1]; else h += o[1];
      if (o[2]) sigs.push({ s: o[1], t: o[2] });
    });
    sigs.sort(function(a, b){ return b.s - a.s; });
    var key = v >= 3 ? (h >= 3 ? 'overload' : 'dark') : (h >= 3 ? 'people' : 'ready');
    var ch = pick('ch'), rev = pick('rev'), team = pick('team'), nx = pick('next');
    var fit = !!(ch && rev && ch.val >= 3 && rev.val !== 's');
    return { key: key, v: v, h: h, sigs: sigs.slice(0, 3).map(function(x){ return x.t; }),
             ch: ch, rev: rev, team: team, next: nx, fit: fit, shared: false };
  }

  // ---------- 결과 ----------
  function gauge(label, pct, sub){
    return '<div class="qz-gauge"><div class="qz-glab"><span>' + esc(label) + '</span><b>' + pct + '%</b></div>' +
      '<div class="qz-gbar"><i style="width:' + pct + '%"></i></div><small>' + esc(sub) + '</small></div>';
  }

  function showResult(R){
    var T = TYPES[R.key];
    var C = CASES[T.caseSlug] || null;
    var vis = Math.round((6 - Math.min(R.v, 6)) / 6 * 100);
    var sys = Math.round((6 - Math.min(R.h, 6)) / 6 * 100);
    track('quiz_complete', { type: R.key, shared: R.shared });

    stage.parentNode.hidden = true;
    var html = '<section class="qz-res"><div class="wrap qz-narrow">' +
      '<p class="kick">진단 결과 · 유형 ' + T.no + '</p>' +
      '<h1 class="qz-type">' + esc(T.name) + '</h1>' +
      '<p class="qz-line">' + esc(T.line) + '</p>';
    if (!R.shared) {
      html += '<div class="qz-gauges">' +
        gauge('숫자 가시성', vis, '매출과 광고 성과를 바로, 믿을 수 있게 보는 정도') +
        gauge('업무 시스템화', sys, '반복 업무가 특정 사람 없이 돌아가는 정도') + '</div>';
      if (R.sigs.length) {
        html += '<div class="qz-box"><h2>응답에서 보인 신호</h2><ul class="qz-sigs">';
        R.sigs.forEach(function(s){ html += '<li>' + esc(s) + '</li>'; });
        html += '</ul></div>';
      }
    }
    html += '<div class="qz-box qz-first"><h2>먼저 손댈 곳</h2><p>' + esc(T.first) + '</p>' +
      (R.next ? '<p class="qz-echo">매출이 두 배가 되면 "' + esc(NEXT_LINE[R.next.val]) + '"부터 터진다고 답하셨습니다. 15분 진단에서 이 업무부터 함께 보겠습니다.</p>' : '') +
      '<p class="qz-start-tag">추천 시작점 <b>' + esc(T.start) + '</b></p></div>' +
      '<div class="qz-acts">' +
        '<button type="button" class="pill line" data-share>결과 링크 복사</button>' +
        (R.shared ? '<button type="button" class="pill red" data-retry>나도 진단하기</button>' : '<button type="button" class="qz-back" data-retry>처음부터 다시 하기</button>') +
      '</div>' +
      '<p class="qz-fine">응답만으로 낸 1차 판단입니다. 정확한 진단은 15분 화상에서 실제 화면을 보며 합니다.</p>' +
      '</div></section>';

    if (C) {
      html += '<section class="qz-demo"><div class="wrap qz-narrow">' +
        '<p class="kick">이렇게 바뀝니다</p>' +
        '<h2>' + esc(T.name) + '에 먼저 권하는 자동화: ' + esc(C.title) + '</h2>' +
        '<div class="qz-video"><video src="assets/work/video/' + esc(C.video) + '.mp4" poster="assets/work/video/' + esc(C.video) + '.jpg" ' +
          'muted loop playsinline controls preload="metadata" aria-label="' + esc(C.cap) + '"></video></div>' +
        '<p class="qz-cap">' + esc(C.cap) + '</p>' +
        '<a class="qz-link" href="work/' + esc(T.caseSlug) + '.html">이 자동화를 실제로 만든 사례 보기</a>' +
        '</div></section>';
    }

    if (!R.shared) html += leadForm(R, T);
    resultBox.innerHTML = html;
    resultBox.hidden = false;
    top();
    bindResult(R, T);
  }

  function leadForm(R, T){
    return '<section class="qz-lead-sec" id="lead"><div class="wrap qz-narrow">' +
      '<p class="kick">다음 단계</p>' +
      '<h2>15분 화상 진단과 자사몰 점검 리포트를 무료로 받아 보세요</h2>' +
      '<p class="qz-sub">진단 결과와 함께 신청해 주시면 자사몰을 공개 화면 기준으로 점검한 2쪽 리포트를 먼저 보내 드리고, 15분 화상 일정을 잡습니다. 3영업일 안에 연락드립니다.</p>' +
      '<form class="qz-form" novalidate>' +
        '<label><span class="lab">브랜드 이름<em class="req">필수</em></span><input name="brand" autocomplete="organization" maxlength="60" required></label>' +
        '<label><span class="lab">담당자 이름<em class="req">필수</em></span><input name="name" autocomplete="name" maxlength="30" required></label>' +
        '<label><span class="lab">연락받을 이메일 또는 휴대폰<em class="req">필수</em></span><input name="contact" autocomplete="email" maxlength="80" required></label>' +
        '<label><span class="lab">자사몰 주소<em class="opt">선택</em></span><input name="url" inputmode="url" placeholder="예: mybrand.co.kr" maxlength="120"></label>' +
        '<label><span class="lab">가장 급한 일 한 줄<em class="opt">선택</em></span><input name="memo" maxlength="200"></label>' +
        '<label class="qz-hp" aria-hidden="true">비워 두세요<input name="website" tabindex="-1" autocomplete="off"></label>' +
        '<div class="qz-consent"><label class="qz-check"><input type="checkbox" name="agree" required> <span>[필수] 개인정보 수집·이용에 동의합니다</span></label>' +
          '<details><summary>자세히</summary><p>수집 항목: 브랜드 이름, 담당자 이름, 연락처, 자사몰 주소, 진단 응답<br>이용 목적: 진단 결과 회신과 상담 일정 안내<br>보관 기간: 상담이 끝난 뒤 1년. 요청하시면 바로 지웁니다.<br>동의하지 않으셔도 되지만, 그러면 신청을 받을 수 없습니다.</p></details></div>' +
        '<p class="qz-err" role="alert" hidden></p>' +
        '<button class="pill red qz-submit" type="submit">무료 진단 신청하기</button>' +
      '</form>' +
      '<div class="qz-done" hidden></div>' +
      '</div></section>';
  }

  function payload(R, T, f){
    var all = QUESTIONS.map(function(Q, n){ var o = Q.opts[answers[n]]; return Q.q + ' → ' + (o ? o[0] : '(응답 없음)'); });
    return {
      brand: f.brand.value.trim(), name: f.name.value.trim(), contact: f.contact.value.trim(),
      url: f.url.value.trim(), memo: f.memo.value.trim(),
      type: T.name, visibility: R.v, dependence: R.h,
      channels: R.ch ? R.ch.label : '', revenue: R.rev ? R.rev.label : '', team: R.team ? R.team.label : '',
      next: R.next ? R.next.label : '', fit: R.fit ? '적합' : '확인 필요', from: from || '', cta: cta || '', picks: picked.join(', '), answers: all.join('\n')
    };
  }

  function mailHref(d){
    var body = [
      '[2분 운영 진단 신청]', '',
      '브랜드: ' + d.brand, '담당자: ' + d.name, '연락처: ' + d.contact,
      '자사몰: ' + (d.url || '-'), '급한 일: ' + (d.memo || '-'), '',
      '진단 유형: ' + d.type + ' (숫자 ' + d.visibility + '/6, 업무 ' + d.dependence + '/6)',
      '고객 적합: ' + d.fit, d.picks ? '랜딩에서 체크한 항목: ' + d.picks : '', '', '응답 전체:', d.answers,
      (d.from || d.cta) ? '\n(유입 경로: ' + (d.from || '-') + ' / 진입 버튼: ' + (d.cta || '-') + ')' : ''
    ].join('\n');
    return 'mailto:' + CONFIG.EMAIL + '?subject=' + encodeURIComponent('[2분 진단 신청] ' + d.brand) + '&body=' + encodeURIComponent(body);
  }

  function bindResult(R, T){
    var shareBtn = resultBox.querySelector('[data-share]');
    if (shareBtn) shareBtn.addEventListener('click', function(){
      var url = location.origin + location.pathname + '?r=' + R.key;
      var done = function(){ shareBtn.textContent = '링크를 복사했습니다'; };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function(){ prompt('아래 링크를 복사하세요', url); });
      else prompt('아래 링크를 복사하세요', url);
      track('result_share', { type: R.key });
    });
    var retry = resultBox.querySelector('[data-retry]');
    if (retry) retry.addEventListener('click', function(){
      answers = []; idx = 0; resultBox.hidden = true; resultBox.innerHTML = '';
      stage.parentNode.hidden = false;
      if (params.get('r')) history.replaceState(null, '', location.pathname + (from ? '?from=' + from : ''));
      track('quiz_start', { retry: true }); renderQuestion(); top();
    });
    var video = resultBox.querySelector('video');
    if (video) {
      video.addEventListener('play', function once(){ track('video_play', { type: R.key }); video.removeEventListener('play', once); });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function(es, ob){
          es.forEach(function(e){ if (e.isIntersecting) { video.play().catch(function(){}); ob.disconnect(); } });
        }, { threshold: 0.5 }).observe(video);
      }
    }

    var form = resultBox.querySelector('.qz-form');
    var err = resultBox.querySelector('.qz-err');
    var doneBox = resultBox.querySelector('.qz-done');
    if (!form) return;
    form.addEventListener('submit', function(ev){
      ev.preventDefault();
      if (form.website.value) return;   // 자동 입력 봇
      var miss = [];
      if (!form.brand.value.trim()) miss.push('브랜드 이름');
      if (!form.name.value.trim()) miss.push('담당자 이름');
      if (!form.contact.value.trim()) miss.push('연락처');
      if (miss.length) { err.textContent = '아직 비어 있는 칸이 있습니다: ' + miss.join(', '); err.hidden = false; return; }
      if (!form.agree.checked) { err.textContent = '개인정보 수집·이용에 동의해 주셔야 신청할 수 있습니다.'; err.hidden = false; return; }
      err.hidden = true;
      var d = payload(R, T, form);
      var btn = form.querySelector('.qz-submit');
      btn.disabled = true; btn.textContent = '보내는 중입니다';

      var finish = function(viaMail){
        form.hidden = true;
        doneBox.hidden = false;
        doneBox.innerHTML = viaMail
          ? '<h3>메일 창을 열었습니다</h3><p>응답이 채워진 메일이 열리면 보내기만 눌러 주세요. 메일 앱이 열리지 않으면 아래 주소로 브랜드 이름과 연락처를 보내 주셔도 됩니다.</p><p class="qz-addr"><b>' + esc(CONFIG.EMAIL) + '</b></p><a class="pill line" href="' + mailHref(d) + '">메일 창 다시 열기</a>'
          : '<h3>신청을 받았습니다</h3><p>' + esc(d.brand) + ' 자사몰 점검 리포트를 준비해서 3영업일 안에 ' + esc(d.contact) + '(으)로 연락드리겠습니다.</p>';
        track('lead_submit', { type: R.key, fit: R.fit, via: viaMail ? 'mail' : 'sheet' });
      };

      if (CONFIG.LEAD_ENDPOINT) {
        fetch(CONFIG.LEAD_ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(d) })
          .then(function(){ finish(false); })
          .catch(function(){ location.href = mailHref(d); finish(true); });
      } else {
        location.href = mailHref(d);
        finish(true);
      }
    });
  }

  // ---------- 시작 ----------
  var startBtn = stage.querySelector('[data-start]');
  if (startBtn) startBtn.addEventListener('click', function(){ track('quiz_start', { from: from, cta: cta }); renderQuestion(); });
  stage.addEventListener('click', function(e){
    var o = e.target.closest('[data-opt]');
    if (o) { choose(parseInt(o.getAttribute('data-opt'), 10)); return; }
    if (e.target.closest('[data-back]') && idx > 0) { idx--; renderQuestion(); }
  });

  // 공유 링크(?r=유형)로 들어오면 그 유형 결과를 바로 보여 준다
  var shared = params.get('r');
  if (shared && TYPES[shared]) {
    showResult({ key: shared, v: 0, h: 0, sigs: [], ch: null, rev: null, team: null, next: null, fit: false, shared: true });
  }
})();

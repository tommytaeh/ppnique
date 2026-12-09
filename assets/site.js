/* 쁘니크 사이트 공통 스크립트. 문의는 메일로 받는다. 주소를 바꾸려면 EMAIL 한 곳만 고친다. */
(function(){
  var CONFIG = {
    EMAIL: 'tommytae9697@gmail.com',
    SUBJECT: '[무료 진단 신청] ',
    BODY: [
      '아래 내용을 적어 보내 주세요. 아는 만큼만 적으셔도 됩니다.',
      '',
      '1. 회사 또는 브랜드 이름:',
      '2. 자동화하고 싶은 업무:',
      '3. 지금 쓰는 도구(엑셀, 구글 시트, 판매 플랫폼 등):',
      '4. 얼마나 자주, 한 번에 몇 건쯤 처리하는지:',
      '5. 직원 수(대략):'
    ].join('\n')
  };
  var params = new URLSearchParams(location.search);
  // 주소 뒤에 ?from=littly 처럼 붙이면 신청 메일 끝에 유입 경로가 한 줄 적힌다.
  var from = (params.get('from') || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 24);
  if (from) { try { sessionStorage.setItem('from', from); } catch (e) {} }
  else { try { from = sessionStorage.getItem('from') || ''; } catch (e) {} }

  function picks(){ return [].slice.call(document.querySelectorAll('.pick input')); }
  function buildHref(){
    var picked = picks().filter(function(c){ return c.checked; }).map(function(c){ return '- ' + c.value; });
    var body = (picked.length ? '체크한 항목:\n' + picked.join('\n') + '\n\n' : '') + CONFIG.BODY + (from ? '\n\n(유입 경로: ' + from + ')' : '');
    var href = 'mailto:' + CONFIG.EMAIL + '?subject=' + encodeURIComponent(CONFIG.SUBJECT) + '&body=' + encodeURIComponent(body);
    document.querySelectorAll('[data-mail]').forEach(function(a){ a.href = href; });
    // 자가 진단 버튼: 유입 경로(from)를 이어 붙이고, 진단 섹션 버튼에는 체크한 항목 번호(pick)도 붙인다
    var nums = picks().map(function(c, i){ return c.checked ? i + 1 : 0; }).filter(Boolean).join(',');
    document.querySelectorAll('a[data-check]').forEach(function(a){
      var base = a.getAttribute('data-base') || a.getAttribute('href');
      a.setAttribute('data-base', base);
      var u = new URL(base, location.href);
      if (from) u.searchParams.set('from', from);
      if (a.hasAttribute('data-with-picks')) { if (nums) u.searchParams.set('pick', nums); else u.searchParams.delete('pick'); }
      a.href = u.toString();
    });
  }
  function check(n){
    var box = picks()[n - 1];
    if (!box) return;
    box.checked = true;
    var label = box.closest('.pick');
    label.classList.remove('flash'); void label.offsetWidth; label.classList.add('flash');
  }

  picks().forEach(function(c){ c.addEventListener('change', buildHref); });
  (params.get('pick') || '').split(',').forEach(function(n){ if (n) check(parseInt(n, 10)); });
  document.querySelectorAll('[data-pick]').forEach(function(btn){
    btn.addEventListener('click', function(){
      check(parseInt(btn.getAttribute('data-pick'), 10));
      buildHref();
      var target = document.getElementById('apply');
      if (target) target.scrollIntoView({behavior: 'smooth'});
    });
  });
  buildHref();

  document.querySelectorAll('[data-addr]').forEach(function(el){ el.textContent = CONFIG.EMAIL; });
  document.querySelectorAll('[data-copy]').forEach(function(btn){
    btn.addEventListener('click', function(){
      navigator.clipboard.writeText(CONFIG.EMAIL).then(function(){ btn.textContent = '복사했습니다'; });
    });
  });

  // 포트폴리오 분류 버튼
  var filters = document.querySelectorAll('.filters button');
  filters.forEach(function(btn){
    btn.addEventListener('click', function(){
      var g = btn.getAttribute('data-group');
      filters.forEach(function(b){ b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
      document.querySelectorAll('.grid .card').forEach(function(card){
        card.hidden = !(g === 'all' || card.getAttribute('data-group') === g);
      });
    });
  });

  var top = document.querySelector('.top');
  if (top) {
    var onScroll = function(){ top.classList.toggle('scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, {passive: true}); onScroll();
  }
})();

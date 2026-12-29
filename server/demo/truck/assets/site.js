// 모든 페이지가 함께 쓰는 머리·바닥·하단 탭과 도우미. 가게 정보는 shop.js 에 있다.
// 스플래시: 하루에 한 번, 그날 처음 들어온 화면에서만 뜬다. 주소 끝에 ?splash=1 을 붙이면 다시 볼 수 있다.
// 파란 화면에 흰 로고 그림(트럭)이 먼저 튀어나오고, 이어서 옆으로 상호 글자가 펼쳐진다.
(function () {
  var d = new Date(), day = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  var force = /[?&]splash=1/.test(location.search), seen = null;
  if (/staff\.html/.test(location.pathname)) return;
  try {
    seen = localStorage.getItem('truckSplashDay');
    if (seen === day && !force) return;
    localStorage.setItem('truckSplashDay', day);
  } catch (e) { if (!force) return; }
  if (/[?&]splash=0/.test(location.search)) return;
  var root = document.documentElement, img = new Image();
  root.classList.add('splashing');
  img.src = 'assets/logo-white.svg';
  function start() {
    var sp = document.createElement('div'), began = false, done = false, timer = 0;
    sp.className = 'splash';
    sp.setAttribute('role', 'img');
    sp.setAttribute('aria-label', SHOP.name);
    sp.innerHTML = '<div class="sp-win"><img src="assets/logo-white.svg" alt="" width="1129" height="220"></div>';
    document.body.appendChild(sp);
    function out() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      root.classList.remove('splashing');
      sp.classList.add('out');
      setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 520);
    }
    function go() {
      if (began) return;
      began = true;
      sp.offsetWidth;
      sp.classList.add('go');
      timer = setTimeout(out, 2100);
    }
    if (img.complete) go(); else { img.onload = img.onerror = go; setTimeout(go, 900); }
    sp.addEventListener('click', out);
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

var TEL = SHOP.tel, KAKAO = SHOP.kakao || '#kakao', MAP = SHOP.map || '#map';
// 차종: [이름, 주소에 쓰는 이름, 대수(자동으로 센다)]
var CATS = [["카고", "cargo", 0], ["냉동탑", "cold", 0], ["윙바디", "wing", 0], ["바가지차", "bucket", 0], ["덤프", "dump", 0], ["내장탑", "box", 0], ["홈/탱크로리", "tank", 0], ["익스탑", "express", 0], ["셀프로더", "loader", 0], ["크레인", "crane", 0], ["살수차", "water", 0], ["활어차", "fish", 0], ["집게차", "grapple", 0], ["암롤", "armroll", 0], ["진개차", "garbage", 0], ["음식물차", "food", 0], ["그 밖에", "other", 0]];
CATS.forEach(function (c) { c[2] = TRUCKS.filter(function (t) { return t.cat === c[0]; }).length; });
var TOTAL = TRUCKS.length.toLocaleString();
var MENU = [
  ['내 차 팔기', [['판매·매입 안내', 'sell.html'], ['위탁판매', 'consignment.html'], ['특장차 수출', 'export.html']]],
  ['거래 안내', [['구매 가이드', 'buying-guide.html'], ['자주 받는 질문', 'index.html#guide'], ['트럭 노트', 'notes.html']]],
  ['상담·오시는 길', [['전화 상담', 'tel:' + TEL, TEL], ['카카오톡으로 물어보기', KAKAO, '', 1], ['오시는 길', MAP, '', 1]]]
];

function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
function num(s) { return parseInt(String(s).replace(/[^0-9]/g, ''), 10) || 0; }
// 연락받기 신청은 SHOP.leadsApi 서버로 보낸다. 미리보기에서는 이 브라우저 안에만 적어 두고 직원 화면에서 보여 준다.
var LEADS_API = SHOP.leadsApi;
var DEMO_LEADS = {
  all: function () {
    try { var v = JSON.parse(localStorage.getItem('truckDemoLeads')); if (v) return v; } catch (e) {}
    var t = TRUCKS[0], u = TRUCKS[3], h = 36e5, now = Date.now();
    function car(x) { return { id: x.id, title: x.title, price: x.price + '만원', plate: x.plate }; }
    return [{ id: 1, name: '예시 손님 1', tel: '010-0000-0001', msg: '오후 2시 이후에 전화 주세요. 적재함 길이가 궁금합니다.', truck: car(t), state: 'new', at: new Date(now - h).toISOString() },
      { id: 2, name: '예시 손님 2', tel: '010-0000-0002', msg: '이번 주 토요일에 차를 볼 수 있나요?', truck: car(u), state: 'done', at: new Date(now - 26 * h).toISOString() }];
  },
  save: function (v) { try { localStorage.setItem('truckDemoLeads', JSON.stringify(v.slice(0, 30))); } catch (e) {} },
  api: function (method, path, body) {
    var v = DEMO_LEADS.all(), id = +path.split('/')[2];
    if (path === '/login') return body.password === '1234' ? Promise.resolve({ token: 'demo' }) : Promise.reject(Object.assign(new Error('pw'), { status: 401 }));
    if (method === 'PATCH') v.forEach(function (x) { if (x.id === id) x.state = body.state; });
    if (method === 'DELETE') v = v.filter(function (x) { return x.id !== id; });
    if (method !== 'GET') DEMO_LEADS.save(v);
    return Promise.resolve({ leads: v });
  }
};
var LEADS = {
  send: function (x) {
    if (SHOP.demo) { DEMO_LEADS.save([Object.assign({ id: Date.now(), state: 'new', at: new Date().toISOString() }, x)].concat(DEMO_LEADS.all())); return Promise.resolve(true); }
    if (!LEADS_API) return Promise.reject(new Error('leadsApi'));
    return fetch(LEADS_API + '/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(x) })
      .then(function (r) { if (!r.ok) throw new Error('lead ' + r.status); return true; });
  }
};
// 화면에 적힌 가게 정보 자리를 채운다: data-shop="tel|manager|role|addr|name"
function fillShop() {
  [].forEach.call(document.querySelectorAll('[data-shop]'), function (e) {
    var k = e.getAttribute('data-shop'); e.textContent = SHOP[k];
    if (k === 'tel' && e.tagName === 'A') e.href = 'tel:' + SHOP.tel;
  });
  [].forEach.call(document.querySelectorAll('a[href="#kakao"],a[href="#map"]'), function (a) { a.href = a.getAttribute('href') === '#map' ? MAP : KAKAO; });
}
function toast(m) {
  var t = document.querySelector('.demo-toast') || document.body.appendChild(el('div', 'demo-toast'));
  t.setAttribute('role', 'status'); t.textContent = m; t.classList.add('on');
  clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 2600);
}
// 미리보기: 맨 위에 알림 줄을 붙이고, 예시 번호로 전화가 걸리지 않게 막는다.
function dial() { if (SHOP.demo) toast('여기서 매장으로 전화가 걸려요.'); else location.href = 'tel:' + TEL; }
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
  var h = a.getAttribute('href');
  var m = h === '#kakao' ? '여기서 카카오톡 상담이 열려요.' : h === '#map' ? '여기서 매장 지도가 열려요.' : SHOP.demo && /^tel:/.test(h) && !a.classList.contains('tab-call') ? '여기서 매장으로 전화가 걸려요.' : '';
  if (m) { e.preventDefault(); toast(m); }
}, true);
document.addEventListener('DOMContentLoaded', function () {
  if (SHOP.demo) document.body.insertBefore(el('p', 'demo-bar', '미리보기 화면입니다. 차량, 가격, 연락처는 모두 예시예요.'), document.body.firstChild);
});
function qs(k) { var m = new RegExp('[?&]' + k + '=([^&#]*)').exec(location.search); return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : ''; }
function photo(p) { return 'assets/cars/' + p + '.svg'; }
function thumb(t) { return photo(t.imgs[0]); }
function truckById(id) { for (var i = 0; i < TRUCKS.length; i++) if (TRUCKS[i].id === +id) return TRUCKS[i]; return null; }
function catSlug(name) { for (var i = 0; i < CATS.length; i++) if (CATS[i][0] === name) return CATS[i][1]; return ''; }
function catBySlug(slug) { for (var i = 0; i < CATS.length; i++) if (CATS[i][1] === slug) return CATS[i]; return null; }
function truckUrl(id) { return 'truck.html?id=' + id; }
// 가격: 숫자면 만원, 아니면 '가격 상담', 팔린 차는 '판매완료'
function priceHtml(t) {
  if (t.sold || t.state === '판매완료') return '<b class="txt">판매완료</b>';
  if (!/^[0-9]/.test(t.price)) return '<b class="txt">가격 상담</b>';
  return '<b class="num">' + t.price + '<em>만원</em></b>';
}
function noteUrl(slug) {
  if (typeof NOTES !== 'undefined') for (var i = 0; i < NOTES.length; i++) if (NOTES[i].slug === slug) return 'note.html?slug=' + slug;
  return 'notes.html';
}
function cut(t) { return t.was ? num(t.was) - num(t.price) : 0; }

// 매물 카드 (PC는 카드, 휴대폰은 줄 목록)
function card(t) {
  var a = el('a', 'item',
    '<div class="ph"><img loading="lazy" src="' + thumb(t) + '" alt="">' +
    (t.was ? '<span class="cut">' + cut(t) + '만원 내림</span>' : '') +
    '<span class="cnt num">사진 ' + (t.n || t.imgs.length) + '</span></div>' +
    '<div class="tx"><span class="cat">' + t.cat + '</span>' +
    '<h3>' + esc(t.title) + '</h3>' +
    '<p class="spec num">' + t.year + '년 · ' + t.km + 'km · ' + t.gear + '</p>' +
    '<p class="pr">' + priceHtml(t) + (t.was ? '<del class="num">' + t.was + '만원</del>' : '') + '</p></div>');
  a.href = 'truck.html?id=' + t.id;
  return a;
}

// 차종 아이콘: 같은 차대에 적재함만 바꿔 그린다
var ICON_BODY = {
  all: '<path d="M3 23V9h25v14"/><path d="M3 15h25"/>',
  cargo: '<path d="M3 23v-7h25v7"/><path d="M9.5 16v7M16 16v7M22 16v7"/>',
  cold: '<path d="M3 23V7h25v16"/><path d="M15.5 10.5v9M11.6 12.8l7.8 4.4M11.6 17.2l7.8-4.4"/>',
  wing: '<path d="M3 23V11h25v12"/><path d="M15.5 11 5 4.5M15.5 11 26 4.5"/>',
  bucket: '<path d="M3 23v-5h25v5"/><path d="M22 18 10.5 8.5"/><path d="M5 3.5h7v5H5z"/>',
  dump: '<path d="M6.5 21.5 5 13.5 26.5 7.5l2 7z"/><path d="M20 23l3-7"/>',
  box: '<path d="M3 23V8h25v15"/><path d="M10 8v15"/>',
  tank: '<rect x="3" y="9.5" width="25" height="12" rx="6"/><path d="M13 9.5V6.5h5v3"/>',
  express: '<path d="M7 23V8h21v15"/><path d="M7 20H2.5v-6"/>',
  loader: '<path d="M2 23l6-5h20v5"/><path d="M12 18v-3.5h9l2.5 3.5"/>',
  crane: '<path d="M3 23v-5h20"/><path d="M26.5 23V9L10 5.5"/><path d="M10 5.5V10m-1.8 1.4a1.8 1.8 0 0 0 3.6 0"/>',
  water: '<rect x="3" y="9.5" width="25" height="12" rx="6"/><path d="M15.5 11.8c-1.5 1.9-2.2 2.9-2.2 3.9a2.2 2.2 0 0 0 4.4 0c0-1-.7-2-2.2-3.9z"/>',
  fish: '<path d="M3 23V8h25v15"/><path d="M8 15.5c2.5-3 7.5-3 10 0-2.5 3-7.5 3-10 0zM18 15.5l4-2.6v5.2z"/>',
  grapple: '<path d="M3 23v-5h20"/><path d="M26.5 23V8L13 5"/><path d="M13 5l-3.2 3.6 1 3.2M13 5l2.8 4-1.6 2.8"/>',
  armroll: '<path d="M4 21V10.5h20V21"/><path d="M4 21h20"/><path d="M28 23V8.5h-4"/>',
  garbage: '<path d="M28 23V8H10l-7 6.5V23"/><path d="M10 8v15"/>',
  food: '<path d="M28 23V9H9v14"/><path d="M2.5 16h4v7h-4z"/><path d="M14 13.5h9"/>',
  other: '<path d="M3 23V9h25v14"/><path d="M10 16h.01M15.5 16h.01M21 16h.01" stroke-width="3"/>'
};
function catIcon(slug) {
  return '<svg viewBox="0 0 48 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (ICON_BODY[slug] || ICON_BODY.all) +
    '<path d="M30.5 23V12H38l6.5 6.5V23"/><path d="M38 12v6.5h6.5"/><path d="M1.5 23h5M14.5 23h17M39.5 23H46"/><circle cx="10.5" cy="24.5" r="3.6"/><circle cx="35.5" cy="24.5" r="3.6"/></svg>';
}
function tiles(short) {
  var h = '<a class="tile" href="trucks.html">' + catIcon('all') + '전체<span class="num">' + TOTAL + '</span></a>';
  CATS.forEach(function (c) { h += '<a class="tile" href="trucks.html?cat=' + c[1] + '">' + catIcon(c[1]) + c[0] + '<span class="num">' + c[2] + '</span></a>'; });
  if (short) h += '<button type="button" class="tile more"><svg viewBox="0 0 48 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m17 12 7 7 7-7"/></svg>더 보기<span>&nbsp;</span></button>';
  return h;
}

var IC = {
  chev: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  phone: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.2 15.2 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1L6.6 10.8Z"/></svg>',
  home: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/></svg>',
  truck: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 16V6h11v10M13 9h4l4 4v3h-2M9 16h6M2 16h1"/><circle cx="6" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>',
  note: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M9 12h6M9 16h6M14 3v5h5"/></svg>',
  menu: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'
};

// 머리(PC 한 줄 메뉴 + 휴대폰 파란 상단바), 바닥, 하단 탭을 그린다.
// o = { page: 'home' | 'trucks' | 'sell' | 'guide' | 'notes', title: 휴대폰 상단바 제목, back: 뒤로 갈 주소, cta: true 면 하단에 전화·카톡 }
function shell(o) {
  var head = document.getElementById('head'), home = o.page === 'home';
  fillShop();
  document.title = document.title + ' | ' + SHOP.name;
  function ext(x) { return x[3] ? ' target="_blank" rel="noopener"' : ''; }
  var subs = '';
  MENU.forEach(function (m) {
    subs += '<li class="has-sub"><button type="button" class="menu-top" aria-expanded="false">' + m[0] + IC.chev + '</button><div class="sub"><div class="sub-box">' +
      m[1].map(function (x) { return '<a href="' + x[1] + '"' + ext(x) + '>' + x[0] + (x[2] ? ' <span class="num">' + x[2] + '</span>' : '') + '</a>'; }).join('') + '</div></div></li>';
  });
  var searchForm = function (cls) {
    return '<form class="' + cls + '" action="trucks.html" method="get"><input type="search" name="q" placeholder="차종, 톤수, 번호판" aria-label="매물 검색"><button type="submit" aria-label="검색">' + IC.search + '</button></form>';
  };
  if (home) head.classList.add('home');
  head.innerHTML =
    '<div class="wrap head-row">' +
      '<a class="logo" href="index.html"><img src="assets/logo.svg" alt="' + SHOP.name + '" width="1129" height="220"></a>' +
      '<nav class="menu" aria-label="주요 메뉴"><ul>' +
        '<li class="has-sub"><button type="button" class="menu-top" aria-expanded="false">매물 보기' + IC.chev + '</button><div class="sub sub-wide"><div class="sub-box">' +
          '<a class="all" href="trucks.html">전체 매물 <span class="num">' + TOTAL + '대</span></a><div class="sub-cats">' +
          CATS.map(function (c) { return '<a href="trucks.html?cat=' + c[1] + '">' + c[0] + ' <span class="num">' + c[2] + '</span></a>'; }).join('') +
        '</div></div></div></li>' + subs +
      '</ul></nav>' + searchForm('search') +
      '<a class="btn primary call" href="tel:' + TEL + '">' + IC.phone + '<span class="num">' + TEL + '</span></a>' +
    '</div>' +
    '<div class="appbar">' +
      (home ? '<a class="ab-logo" href="index.html"><img src="assets/logo-white.svg" alt="' + SHOP.name + '" width="1129" height="220"></a><p class="ab-hi">어떤 차를 찾으세요?</p>'
            : '<a class="ab-btn" href="' + (o.back || 'index.html') + '" aria-label="뒤로">' + IC.back + '</a><strong class="ab-title">' + esc(o.title || '') + '</strong>') +
      (home ? '<a class="ab-btn" href="tel:' + TEL + '" aria-label="전화 상담">' + IC.phone.replace(/18/g, '22') + '</a>'
            : '<button type="button" class="ab-btn" id="abSearch" aria-label="검색" aria-expanded="false">' + IC.search + '</button>') +
    '</div>' +
    '<div class="ab-search">' + searchForm('') + '</div>';

  // PC 부메뉴
  var subLis = [].slice.call(head.querySelectorAll('.has-sub'));
  function closeSubs(except) { subLis.forEach(function (li) { if (li !== except) { li.classList.remove('open'); li.firstElementChild.setAttribute('aria-expanded', 'false'); } }); }
  subLis.forEach(function (li) {
    var top = li.firstElementChild;
    top.onclick = function () { var on = !li.classList.contains('open'); closeSubs(li); li.classList.toggle('open', on); top.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    li.addEventListener('mouseleave', function () { li.classList.remove('shut'); });
    li.querySelector('.sub').addEventListener('click', function (e) {
      var a = e.target.closest('a'); if (!a) return;
      closeSubs(); li.classList.add('shut'); a.blur();
      setTimeout(function () { if (!li.matches(':hover')) li.classList.remove('shut'); }, 400);
    });
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.has-sub')) closeSubs(); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    closeSubs(); closeSheet();
    if (document.activeElement && document.activeElement.closest && document.activeElement.closest('.has-sub')) document.activeElement.blur();
  });
  var abSearch = document.getElementById('abSearch');
  if (abSearch) abSearch.onclick = function () {
    var on = !head.classList.contains('search-open');
    head.classList.toggle('search-open', on); abSearch.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) head.querySelector('.ab-search input').focus();
  };

  // 바닥
  var foot = document.getElementById('foot');
  if (foot) foot.innerHTML =
    '<div class="wrap"><div class="foot-top">' +
      '<div class="foot-brand"><img src="assets/logo.svg" alt="' + SHOP.name + '" width="1129" height="220"><p>' + SHOP.about + '</p></div>' +
      '<div><h3>바로가기</h3><ul class="foot-links"><li><a href="trucks.html">전체 매물</a></li><li><a href="sell.html">내 차 팔기·위탁</a></li><li><a href="buying-guide.html">구매 가이드</a></li><li><a href="notes.html">트럭 노트</a></li></ul></div>' +
      '<div><h3>상담</h3><a class="foot-tel num" href="tel:' + TEL + '">' + TEL + '</a><a class="btn mid kakao" href="' + KAKAO + '" target="_blank" rel="noopener">카카오톡 상담</a></div>' +
      '<div><h3>오시는 길</h3><p class="foot-addr">' + SHOP.addr + '</p><a class="btn mid" href="' + MAP + '" target="_blank" rel="noopener">네이버 지도에서 보기</a></div>' +
    '</div><div class="foot-info">' +
      [['매매업체·종사원', SHOP.biz], ['소속 조합', SHOP.union]].map(function (g) { return '<div><h3>' + g[0] + '</h3><ul>' + g[1].map(function (r) { return '<li><b>' + r[0] + '</b><span class="num">' + r[1] + '</span></li>'; }).join('') + '</ul></div>'; }).join('') +
    '</div><div class="fine"><span>판매중 매물도 상담할 때 실제 재고와 차량 상태를 다시 확인합니다.</span><a href="staff.html">직원 전용</a></div></div>';

  // 휴대폰: 전체 메뉴
  var sheet = el('div', 'sheet');
  sheet.id = 'sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', '전체 메뉴');
  sheet.innerHTML =
    '<div class="sheet-h"><i></i><strong>전체 메뉴</strong><button type="button" class="ab-btn" id="sheetClose" aria-label="메뉴 닫기">' + IC.close + '</button></div>' +
    '<div class="sheet-b"><section class="card"><h3>매물 보기</h3><div class="tiles">' + tiles(false) + '</div></section>' +
    MENU.map(function (m) {
      return '<section class="card"><h3>' + m[0] + '</h3><div class="rows">' +
        m[1].map(function (x) { return '<a href="' + x[1] + '"' + ext(x) + '><strong>' + x[0] + '</strong>' + (x[2] ? '<small class="num">' + x[2] + '</small>' : '') + '</a>'; }).join('') + '</div></section>';
    }).join('') + '</div>';
  document.body.appendChild(sheet);
  // 메뉴를 열면 하단바가 살짝 튀었다가 아래로 내려가고, 닫으면 다시 올라온다.
  var root = document.documentElement, shutT;
  function closeSheet() {
    if (!sheet.classList.contains('open') || sheet.classList.contains('closing')) return;
    sheet.classList.add('closing'); root.classList.remove('menu-open'); root.classList.add('menu-shut');
    clearTimeout(shutT);
    shutT = setTimeout(function () { sheet.classList.remove('open', 'closing'); root.style.overflow = ''; }, 200);
    setTimeout(function () { root.classList.remove('menu-shut'); }, 560);
  }
  function openSheet() {
    clearTimeout(shutT);
    sheet.classList.remove('closing'); sheet.classList.add('open'); sheet.scrollTop = 0;
    root.classList.remove('menu-shut'); root.classList.add('menu-open'); root.style.overflow = 'hidden';
  }
  document.getElementById('sheetClose').onclick = closeSheet;
  sheet.addEventListener('click', function (e) { if (e.target.closest('a')) closeSheet(); });

  // 휴대폰: 하단 탭 (상세 화면은 전화·카톡)
  var bar;
  if (o.cta) {
    bar = el('div', 'ctabar',
      '<a class="btn home-btn" href="index.html" aria-label="홈">' + IC.home + '</a>' +
      '<a class="btn primary" href="tel:' + TEL + '">전화 상담</a>' +
      '<a class="btn kakao" href="' + KAKAO + '" target="_blank" rel="noopener">카카오톡</a>');
  } else {
    var on = function (p) { return o.page === p ? ' class="on" aria-current="page"' : ''; };
    bar = el('nav', 'tabbar',
      '<a href="index.html"' + on('home') + '>' + IC.home + '홈</a>' +
      '<a href="trucks.html"' + on('trucks') + '>' + IC.truck + '매물</a>' +
      '<a class="tab-call" href="tel:' + TEL + '"><i>' + IC.phone.replace(/18/g, '24') + '</i>전화</a>' +
      '<a href="notes.html"' + on('notes') + '>' + IC.note + '노트</a>' +
      '<button type="button" id="tabMenu" aria-haspopup="dialog">' + IC.menu + '메뉴</button>');
    bar.setAttribute('aria-label', '하단 메뉴');
  }
  document.body.appendChild(bar);
  var tabMenu = document.getElementById('tabMenu');
  if (tabMenu) tabMenu.onclick = openSheet;

  // 가운데 전화 단추: 파란 원이 화면을 덮으며 커지고, 수화기가 딸랑딸랑 울린 뒤 안내 팝업과 함께 전화 앱으로 넘어간다.
  var tabCall = bar.querySelector('.tab-call');
  if (tabCall) tabCall.addEventListener('click', function (e) {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (document.querySelector('.callfx')) return;
    var r = tabCall.querySelector('i').getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var fx = el('div', 'callfx',
      '<div class="cf-bg"></div>' +
      '<div class="cf-stage"><div class="cf-ring"><span></span><span></span><i>' + IC.phone + '</i></div></div>' +
      '<div class="cf-pop" role="alertdialog" aria-modal="true" aria-labelledby="cfT">' +
      '<h2 id="cfT">전화 앱으로 이동합니다</h2>' +
      '<p class="num">' + SHOP.manager + ' ' + TEL + '</p>' +
      '<div class="cf-btns"><button type="button" class="btn">취소</button><a class="btn primary" href="tel:' + TEL + '">지금 걸기</a></div></div>');
    // 출발 위치(단추 자리)를 먼저 정해 두고 화면에 붙인다. 수화기는 팝업 위 빈 곳의 가운데로 날아간다.
    fx.style.setProperty('--cx', cx + 'px');
    fx.style.setProperty('--cy', cy + 'px');
    fx.style.setProperty('--dx', (cx - window.innerWidth / 2) + 'px');
    fx.style.setProperty('--dy', (cy - (window.innerHeight - 190) / 2) + 'px');
    document.body.appendChild(fx);
    fx.offsetWidth;
    fx.classList.add('go');
    var timer = 0;
    function close() {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      fx.classList.add('out');
      setTimeout(function () { if (fx.parentNode) fx.parentNode.removeChild(fx); tabCall.focus(); }, 280);
    }
    function onKey(ev) { if (ev.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    fx.querySelector('button').onclick = close;
    fx.querySelector('a').onclick = function () { clearTimeout(timer); setTimeout(close, 500); };
    timer = setTimeout(function () { dial(); setTimeout(close, 900); }, 2600);
    fx.querySelector('a').focus({ preventScroll: true });
  });

  // 하단바 종류가 바뀌는 이동(목록 ↔ 상세): 단추가 사라지고, 다음 화면에서 새 단추가 튀어나온다.
  var kind = o.cta ? 'cta' : 'tab', lastKind = null;
  try { lastKind = sessionStorage.getItem('barKind'); sessionStorage.setItem('barKind', kind); } catch (e) {}
  if (lastKind && lastKind !== kind) {
    root.classList.add('bar-enter');
    setTimeout(function () { root.classList.remove('bar-enter'); }, 900);
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!window.matchMedia('(max-width: 900px)').matches) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank') return;
    var href = a.getAttribute('href');
    if (!/^[a-z-]+\.html/.test(href)) return;
    var next = /^truck\.html/.test(href) ? 'cta' : 'tab';
    if (next === kind) return;
    e.preventDefault();
    root.classList.add('bar-leave');
    setTimeout(function () { location.href = a.href; }, 170);
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) root.classList.remove('bar-leave'); });
}

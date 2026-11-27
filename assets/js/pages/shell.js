/* REAL IELTS — authenticated app shell: sidebar, top bar, mobile navigation. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const S = RI.store;
  const SH = (RI.shell = {});
  const NAV = [
    ['dashboard', 'Dashboard', 'home'],
    ['vocab', 'Vocabulary', 'book'],
    ['listening', 'Listening', 'head'],
    ['reading', 'Reading', 'read'],
    ['writing', 'Writing', 'pen'],
    ['speaking', 'Speaking', 'mic'],
    ['mocks', 'Mock Exams', 'target'],
    ['full', 'Full Tests', 'trophy', '#/mocks/F'],
    ['coach', 'AI Coaches', 'chat'],
    ['profile', 'Profile', 'user'],
  ];
  SH.logo = () => '<a class="logo" href="#/"><span class="logo-mark">R</span><span>REAL IELTS<small>BAND 9 LAB</small></span></a>';

  SH.html = (active) => {
    const u = S.user;
    const L = S.level();
    const link = (n) => '<a class="nav-item ' + (n[0] === active ? 'on' : '') + '" data-nav="' + n[0] + '" href="' + (n[3] || '#/' + n[0]) + '">' + U.icon(n[2]) + '<span>' + n[1] + '</span></a>';
    return '<div class="shell">' +
      '<aside class="sidebar" id="sidebar">' + SH.logo() +
      NAV.slice(0, 1).map(link).join('') + '<div class="nav-label">Practice</div>' + NAV.slice(1, 6).map(link).join('') +
      '<div class="nav-label">Exams</div>' + NAV.slice(6, 8).map(link).join('') + '<div class="nav-label">You</div>' + NAV.slice(8).map(link).join('') +
      '<div class="sidebar-foot"><div class="row" style="gap:10px;flex-wrap:nowrap"><div class="uavatar" style="--h:' + u.profile.hue + '">' + U.esc(u.profile.name.trim()[0].toUpperCase()) + '</div><div style="min-width:0"><b style="display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + U.esc(u.profile.name) + '</b><span class="muted mono" style="font-size:11.5px">@' + U.esc(u.profile.userId) + '</span></div></div>' +
      '<div class="mt" style="margin-top:12px"><div class="row between" style="font-size:12px;margin-bottom:6px"><span class="muted">Level ' + L.level + '</span><span class="mono muted">' + L.xp + ' XP</span></div><div class="progress-line"><i style="width:' + Math.round(L.pct * 100) + '%"></i></div></div></div>' +
      '</aside>' +
      '<main class="main"><div class="topbar"><div class="row"><button class="btn btn-icon btn-ghost menu-btn" data-act="menu" aria-label="Menu">' + U.icon('menu') + '</button><span class="crumbs" id="crumbs"></span></div>' +
      '<div class="top-stats"><span class="top-stat" title="Daily streak"><span class="ic">🔥</span><span id="ts-streak">' + u.stats.streak + '</span></span><span class="top-stat hide-m" title="Experience points"><span class="ic">⚡</span><span id="ts-xp">' + L.xp + '</span></span>' +
      '<a class="user-chip" href="#/profile"><span class="uavatar" style="--h:' + u.profile.hue + '">' + U.esc(u.profile.name.trim()[0].toUpperCase()) + '</span><span class="hide-m">' + U.esc(u.profile.name.split(' ')[0]) + '</span></a></div></div>' +
      '<div id="page"></div></main>' +
      '<nav class="mobile-nav">' + [['dashboard', 'Home', 'home'], ['vocab', 'Words', 'book'], ['mocks', 'Mocks', 'target'], ['coach', 'Coach', 'chat']].map((n) => '<a href="#/' + n[0] + '" data-nav="' + n[0] + '" class="' + (n[0] === active ? 'on' : '') + '">' + U.icon(n[2]) + n[1] + '</a>').join('') + '<a href="#" data-act="menu">' + U.icon('menu') + 'More</a></nav>' +
      '</div>';
  };
  SH.setActive = (active, crumb) => {
    U.$$('[data-nav]').forEach((a) => a.classList.toggle('on', a.getAttribute('data-nav') === active));
    const c = U.$('#crumbs');
    if (c) c.textContent = crumb || '';
    const sb = U.$('#sidebar');
    if (sb) sb.classList.remove('open');
    const L = S.level();
    const x = U.$('#ts-xp'); if (x) x.textContent = L.xp;
    const st = U.$('#ts-streak'); if (st) st.textContent = S.user ? S.user.stats.streak : 0;
  };
  document.addEventListener('click', (e) => {
    const m = e.target.closest('[data-act="menu"]');
    if (m) { e.preventDefault(); const sb = U.$('#sidebar'); if (sb) sb.classList.toggle('open'); return; }
    const sb = U.$('#sidebar');
    if (sb && sb.classList.contains('open') && !e.target.closest('#sidebar')) sb.classList.remove('open');
  });
})();

/* Shared hub grid (exercise catalogues with filters, search and progress badges). */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const S = RI.store;
  const H = (RI.hub = {});
  const state = {};
  H.hero = (o) => '<div class="hub-hero" style="--rgb:' + o.rgb + '"><div class="big-num">' + o.big + '</div><div class="eyebrow">' + o.eyebrow + '</div><h1 class="page-title">' + o.title + '</h1><p class="page-sub">' + o.sub + '</p>' + (o.extra || '') + '</div>';
  H.card = (it, n) => {
    const u = S.user;
    const ex = u.ex[it.id];
    const prog = u.inProgress[it.id];
    const best = ex ? (ex.band != null ? 'Band ' + U.band(ex.band) : ex.best + '%') : '';
    return '<a class="ex-card spot ' + (ex ? 'done' : prog ? 'progress' : '') + '" href="' + RI.content.routeOf(it.id) + '" data-id="' + it.id + '"><span class="num">#' + String(n).padStart(3, '0') + ' · ' + U.esc(it.sub || '') + '</span><h4>' + U.esc(it.title) + '</h4><div class="meta"><span>⏱ ' + it.mins + ' min</span><span>' + (prog ? '<span class="badge warn">In progress</span>' : best ? '<span class="badge good">' + best + '</span>' : '') + '</span></div></a>';
  };
  H.grid = (key, list, cats) => {
    const st = (state[key] = state[key] || { cat: '', q: '' });
    return '<div class="filters" data-hub="' + key + '">' + (cats ? '<div class="tabs">' + cats.map((c) => '<button class="tab ' + (st.cat === c[0] ? 'on' : '') + '" data-cat="' + c[0] + '">' + c[1] + ' <span class="muted mono" style="font-size:11px">' + list.filter((x) => !c[0] || x.cat === c[0]).length + '</span></button>').join('') + '</div>' : '') +
      '<div class="search">' + U.icon('search') + '<input class="input" data-hubq placeholder="Search…" value="' + U.esc(st.q) + '"></div></div><div class="ex-grid" data-grid="' + key + '"></div>';
  };
  H.mount = (el, key, list) => {
    const st = (state[key] = state[key] || { cat: '', q: '' });
    const grid = U.$('[data-grid="' + key + '"]', el);
    const draw = () => {
      const q = st.q.trim().toLowerCase();
      const items = list.map((x, i) => [x, i + 1]).filter(([x]) => (!st.cat || x.cat === st.cat) && (!q || (x.title + ' ' + x.sub).toLowerCase().includes(q)));
      grid.innerHTML = items.length ? items.map(([x, n]) => H.card(x, n)).join('') : '<div class="empty" style="grid-column:1/-1">Nothing matches your search.</div>';
      grid.classList.remove('stagger');
      void grid.offsetWidth;
      grid.classList.add('stagger');
      RI.ui.bindSpotlight(grid);
    };
    U.$$('[data-cat]', el).forEach((b) => b.addEventListener('click', () => { st.cat = b.getAttribute('data-cat'); U.$$('[data-cat]', el).forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
    const qi = U.$('[data-hubq]', el);
    if (qi) qi.addEventListener('input', U.debounce(() => { st.q = qi.value; draw(); }, 150));
    draw();
  };
  H.progressChips = (list) => {
    const u = S.user;
    const done = list.filter((x) => u.ex[x.id]).length;
    return '<div class="row mt"><span class="chip">✅ ' + done + ' / ' + list.length + ' completed</span><span class="chip">' + Math.round((done / Math.max(1, list.length)) * 100) + '% of the course</span></div>';
  };
})();

/* REAL IELTS — router & boot. Hash routes keep the app working on any static host and from file://. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const S = RI.store;
  const UI = RI.ui;
  const P = RI.pages;

  const ROUTES = [
    [/^\/?$/, 'home'],
    [/^\/login$/, 'auth', { tab: 'login' }],
    [/^\/register$/, 'auth', { tab: 'register' }],
    [/^\/dashboard$/, 'dashboard'],
    [/^\/vocab(?:\/([a-z]+))?(?:\/([\w-]+))?$/, 'vocab'],
    [/^\/listening$/, 'listening'],
    [/^\/reading$/, 'reading'],
    [/^\/writing$/, 'writing'],
    [/^\/speaking$/, 'speaking'],
    [/^\/mocks(?:\/([LRWSF]))?$/, 'mocks'],
    [/^\/exam\/([\w-]+)$/, 'exam'],
    [/^\/drill\/([\w-]+)$/, 'drill'],
    [/^\/result\/([\w-]+)$/, 'result'],
    [/^\/coach(?:\/([a-z]+))?$/, 'coach'],
    [/^\/profile$/, 'profile'],
  ];
  let current = null;
  let shellMounted = false;

  function parse() {
    const h = decodeURIComponent((location.hash || '#/').slice(1)) || '/';
    for (const [re, name, extra] of ROUTES) { const m = re.exec(h); if (m) return { name, params: m.slice(1), extra: extra || {}, path: h }; }
    return { name: 'notfound', params: [], extra: {}, path: h };
  }

  function route() {
    const r = parse();
    let name = r.name;
    if (name === 'home') name = S.user ? 'dashboard' : 'landing';
    let page = P[name] || P.notfound;
    if (page.auth && !S.user) { location.replace('#/register'); return; }
    if (name === 'auth' && S.user) { location.replace('#/dashboard'); return; }
    // leave current page
    if (current && current.page.unmount) { try { current.page.unmount(); } catch (e) { console.error(e && e.stack ? e.stack : e); } }
    RI.tts.stopAll();
    const ctx = { params: r.params, extra: r.extra, path: r.path };
    const app = document.getElementById('app');
    RI.fx.setMode(page.fx || (page.shell ? 'app' : 'hero'));
    let target;
    try {
      const nav = page.navOf ? page.navOf(ctx) : page.nav || name;
      if (page.shell) {
        if (!shellMounted) { app.innerHTML = RI.shell.html(nav); shellMounted = true; }
        RI.shell.setActive(nav, page.title);
        // fresh container each route so listeners bound by the previous page are discarded
        const old = document.getElementById('page');
        target = document.createElement('div');
        target.id = 'page';
        old.replaceWith(target);
      } else {
        shellMounted = false;
        app.innerHTML = '';
        target = document.createElement('div');
        target.id = 'view';
        app.appendChild(target);
      }
      target.innerHTML = page.render(ctx);
      if (page.mount) page.mount(target, ctx);
      UI.enhance(target);
    } catch (e) {
      console.error(e && e.stack ? e.stack : e);
      target = target || app;
      target.innerHTML = '<div class="page" style="padding:40px"><div class="empty"><div class="big">⚠️</div><h2>Something went wrong</h2><p class="muted">' + U.esc(e.message) + '</p><p><a class="link" href="#/dashboard">Back to dashboard</a></p></div></div>';
    }
    document.title = (page.title ? page.title + ' · ' : '') + 'REAL IELTS — Free Band 9 Training Lab';
    if (page.shell) window.scrollTo(0, 0);
    current = { name, page, ctx };
    if (S.user && page.resume) { const lab = page.resume(ctx); if (lab) S.setResume(location.hash, lab); }
  }
  RI.router = { go: (h) => { if (location.hash === h) route(); else location.hash = h; }, refresh: route, resetShell: () => { shellMounted = false; } };

  P.notfound = { title: 'Not found', render: () => '<div style="min-height:100vh;display:grid;place-items:center;text-align:center;padding:24px"><div><div class="display" style="font-size:120px;line-height:1" >404</div><p class="muted">This page doesn\'t exist.</p><a class="btn btn-lime" href="#/">Go home</a></div></div>' };

  function boot() {
    if (!S.persistent) setTimeout(() => UI.toast('Your browser is blocking storage — progress will only last for this visit. Export a backup from Profile.', 'bad', 6000), 1200);
    S.restore();
    if (S.user && S.user.settings && S.user.settings.motion === false) document.body.classList.add('no-motion');
    RI.fx.start();
    window.addEventListener('hashchange', route);
    window.addEventListener('beforeunload', () => { if (RI.runner && RI.runner.isActive()) RI.runner.save(); S.save(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (RI.runner && RI.runner.isActive()) RI.runner.save(); S.save(); } });
    route();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

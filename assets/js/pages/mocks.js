/* REAL IELTS — Mock exam centre: 50 section mocks per module + 30 full tests. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const S = RI.store;
  const UI = RI.ui;
  RI.pages = RI.pages || {};
  const TABS = [['L', 'Listening'], ['R', 'Reading'], ['W', 'Writing'], ['S', 'Speaking'], ['F', 'Full tests']];
  const INFO = {
    L: '4 parts · ~40 questions · 40 min · audio plays once',
    R: '3 passages · 40 questions · 60 min',
    W: 'Task 1 + Task 2 · 60 min · automatic band estimate',
    S: 'Parts 1–3 · 11–14 min · voice or typed',
    F: 'Listening + Reading + Writing + Speaking · ~2h 45m',
  };
  function render(ctx) {
    const mod = ctx.params[0] || 'L';
    const u = S.user;
    const list = mod === 'F' ? RI.content.fullList() : RI.content.mockList(mod);
    const attempts = u.attempts.filter((a) => (mod === 'F' ? a.mode === 'full' : a.mode === 'mock' && a.modules[0] === mod));
    const best = attempts.length ? Math.max(...attempts.map((a) => (a.overall != null ? a.overall : a.band) || 0)) : null;
    const cards = list.map((it) => {
      const att = u.attempts.filter((a) => a.examId === it.id);
      const prog = u.inProgress[it.id];
      const b = att.length ? Math.max(...att.map((a) => (a.overall != null ? a.overall : a.band) || 0)) : null;
      return '<a class="ex-card spot ' + (att.length ? 'done' : prog ? 'progress' : '') + '" href="#/exam/' + it.id + '"><span class="num">' + (mod === 'F' ? 'FULL TEST' : TABS.find((t) => t[0] === mod)[1].toUpperCase() + ' MOCK') + ' · ' + String(it.n).padStart(2, '0') + '</span><h4>' + U.esc(it.title) + '</h4><div class="muted" style="font-size:13px">' + INFO[mod] + '</div><div class="meta"><span>' + (att.length ? att.length + ' attempt' + (att.length > 1 ? 's' : '') : 'Not attempted') + '</span><span>' + (prog ? '<span class="badge warn">Saved · resume</span>' : b != null ? '<span class="badge good">Best ' + U.band(b) + '</span>' : '<span class="badge">Start →</span>') + '</span></div></a>';
    }).join('');
    return '<div class="page">' + RI.hub.hero({ rgb: mod === 'F' ? '212,255,63' : UI.MOD[mod].rgb, big: list.length, eyebrow: 'Exam centre', title: mod === 'F' ? '30 full-length<br>mock tests' : '50 ' + TABS.find((t) => t[0] === mod)[1] + '<br>mock exams', sub: mod === 'F' ? 'The complete IELTS experience: all four modules back-to-back with section timers, automatic marking, an overall band score and detailed mistake review. Save and resume any time.' : 'Timed, exam-format section tests with automatic grading, band conversion and mistake highlighting. Perfect for measuring progress every week.',
      extra: '<div class="row mt"><span class="chip">🏁 ' + attempts.length + ' completed</span><span class="chip">🏆 Best: ' + (best != null ? U.band(best) : '—') + '</span><span class="chip">⏱ ' + INFO[mod] + '</span></div>' }) +
      '<div class="tabs mb">' + TABS.map((t) => '<a class="tab ' + (t[0] === mod ? 'on' : '') + '" href="#/mocks/' + t[0] + '">' + t[1] + '</a>').join('') + '</div><div class="ex-grid stagger">' + cards + '</div></div>';
  }
  RI.pages.mocks = { title: 'Mock exams', shell: true, auth: true, render, navOf: (ctx) => (ctx.params[0] === 'F' ? 'full' : 'mocks') };
})();

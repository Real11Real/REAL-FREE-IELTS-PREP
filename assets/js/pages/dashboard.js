/* REAL IELTS — dashboard: progress, resume, coach insights, next actions, activity. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const S = RI.store;
  const UI = RI.ui;
  RI.pages = RI.pages || {};
  const MODN = { L: 'Listening', R: 'Reading', W: 'Writing', S: 'Speaking' };

  function render() {
    const u = S.user;
    const first = U.esc(u.profile.name.split(' ')[0]);
    const bands = S.moduleBands();
    const overall = S.overall();
    const L = S.level();
    const learned = Object.values(u.vocab.cards).filter((c) => c.box >= 3).length;
    const exDone = Object.keys(u.ex).length;
    const mocks = u.attempts.filter((a) => a.mode !== 'practice').length;
    const hr = new Date().getHours();
    const greet = hr < 5 ? 'Late night grind' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    const resume = u.resume && u.resume.route && !/dashboard/.test(u.resume.route) ? u.resume : null;
    const inProg = Object.keys(u.inProgress || {});
    const acts = RI.coach.nextActions();
    const ava = RI.coach.byId('ava');
    const tip = RI.data.tipsDaily[(new Date().getDate() + u.stats.xp) % RI.data.tipsDaily.length];
    // heatmap: 18 weeks
    const cells = [];
    const today = new Date();
    const start = new Date(today.getTime() - (18 * 7 - 1) * 864e5);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    for (let d = new Date(start); d <= today; d = new Date(d.getTime() + 864e5)) {
      const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const v = u.stats.days[k] || 0;
      cells.push('<i class="' + (v === 0 ? '' : v < 20 ? 'l1' : v < 60 ? 'l2' : v < 150 ? 'l3' : 'l4') + '" title="' + k + ': ' + v + ' XP"></i>');
    }
    const recent = u.attempts.slice(-6).reverse();
    const daysLeft = u.profile.examDate ? U.dayDiff(U.today(), u.profile.examDate) : null;

    return '<div class="page">' +
      '<div class="dash-hero">' +
      '<div class="card spot welcome"><div class="bgword">' + (overall != null ? U.band(overall) : '9') + '</div><div><div class="eyebrow">' + greet + '</div><h2>' + first + ', let\'s<br>level up today.</h2><p class="muted mt" style="max-width:460px">🔥 ' + u.stats.streak + '-day streak · ⚡ Level ' + L.level + ' · 🎯 Target band ' + u.profile.targetBand.toFixed(1) + (daysLeft != null && daysLeft >= 0 ? ' · ⏳ ' + daysLeft + ' days to exam' : '') + '</p></div>' +
      (resume ? '<a class="continue-card" href="' + U.esc(resume.route) + '"><span class="ic">▶</span><span style="flex:1;min-width:0"><b style="display:block">Continue where you left off</b><span class="muted" style="font-size:13.5px">' + U.esc(resume.label) + ' · ' + U.ago(resume.at) + '</span></span><span class="btn btn-sm btn-lime">Resume</span></a>'
        : '<a class="continue-card" href="' + (acts[0] ? acts[0].route : '#/listening') + '"><span class="ic">🚀</span><span style="flex:1"><b style="display:block">' + (u.attempts.length ? 'Start your next task' : 'Take your first exercise') + '</b><span class="muted" style="font-size:13.5px">' + U.esc(acts[0] ? acts[0].label : 'Listening practice') + '</span></span><span class="btn btn-sm btn-lime">Go</span></a>') +
      '</div>' +
      '<div class="card spot band-panel"><div class="band-ring">' + UI.ring(overall || 0, 9, 168, { w: 9 }) + '<div class="v"><div><b data-count="' + (overall != null ? overall.toFixed(1) : '0.0') + '">0.0</b><small>' + (overall != null ? 'Est. overall' : 'No score yet') + '</small></div></div></div>' +
      '<div class="mod-bars">' + ['L', 'R', 'W', 'S'].map((m) => '<div class="mod-bar"><div class="top"><span>' + MODN[m] + '</span><span style="color:' + UI.bandColor(bands[m]) + '">' + (bands[m] != null ? U.band(bands[m]) : '—') + '</span></div><div class="bar"><i data-w="' + (bands[m] ? ((bands[m] / 9) * 100).toFixed(0) : 0) + '%" style="--c:' + UI.MOD[m].color + '"></i></div></div>').join('') + '<div class="muted" style="font-size:12px">Based on your recent practice & mocks</div></div></div>' +
      '</div>' +
      '<div class="grid g4 mt">' +
      [[L.xp, 'XP earned', '⚡'], [learned, 'words mastered', '📚'], [exDone, 'exercises completed', '✅'], [mocks, 'mock exams taken', '🏆']].map((k) => '<div class="card spot kpi"><span style="font-size:22px">' + k[2] + '</span><b class="mt" data-count="' + k[0] + '" style="margin-top:10px">0</b><span>' + k[1] + '</span></div>').join('') + '</div>' +
      '<div class="grid g3 mt">' +
      '<div class="card spot span2"><div class="card-title"><span>' + ava.name + ' · your head coach</span><a class="link" href="#/coach">Open coach →</a></div><div class="row" style="gap:16px;align-items:flex-start;flex-wrap:nowrap"><div class="avatar-orb sm" style="--c1:' + ava.c1 + ';--c2:' + ava.c2 + ';flex:none">A</div><div style="line-height:1.7">' + RI.coach.summaryHTML() + '</div></div>' +
      '<div class="card-title mt2">Recommended next</div><div class="stack stagger">' + acts.map((a) => '<a class="rec-item" href="' + a.route + '"><span class="ic mod-' + a.mod + '">' + (a.mod === 'F' ? '▶' : a.mod) + '</span><span class="t"><b>' + U.esc(a.label) + '</b><span>' + U.esc(a.why || a.sub || '') + '</span></span><span class="muted">→</span></a>').join('') + '</div></div>' +
      '<div class="stack"><div class="card spot"><div class="card-title">Tip of the day</div><p style="margin:0;font-size:15.5px;line-height:1.6">💡 ' + U.esc(tip) + '</p></div>' +
      '<div class="card spot"><div class="card-title"><span>Activity</span><span class="mono" style="font-size:11px">18 weeks</span></div><div class="heatmap">' + cells.join('') + '</div><div class="row between mt" style="font-size:12px"><span class="muted">Best streak: ' + u.stats.best + ' days</span><span class="muted">' + Object.keys(u.stats.days).filter((k) => u.stats.days[k] > 0).length + ' active days</span></div></div>' +
      (inProg.length ? '<div class="card spot"><div class="card-title">In progress</div><div class="stack">' + inProg.slice(0, 4).map((id) => { const ex = RI.content.get(id); return ex ? '<a class="list-item" href="' + RI.content.routeOf(id) + '"><span class="ic mod-' + RI.content.moduleOf(id) + '">' + RI.content.moduleOf(id) + '</span><span class="t"><b>' + U.esc(ex.title) + '</b><span>Saved ' + U.ago(u.inProgress[id].savedAt || Date.now()) + '</span></span></a>' : ''; }).join('') + '</div></div>' : '') +
      '</div></div>' +
      '<div class="grid g2 mt">' +
      '<div class="card spot"><div class="card-title"><span>Recent results</span><a class="link" href="#/mocks">All exams →</a></div>' + (recent.length ? '<div class="stack">' + recent.map((a) => { const b = a.overall != null ? a.overall : a.band; return '<a class="list-item" href="#/result/' + a.id + '"><span class="ic mod-' + (a.modules.length > 1 ? 'F' : a.modules[0]) + '">' + (a.modules.length > 1 ? 'F' : a.modules[0]) + '</span><span class="t"><b>' + U.esc(a.title) + '</b><span>' + U.ago(a.finishedAt) + (a.raw && (a.raw.L || a.raw.R) ? ' · ' + (a.raw.L || a.raw.R)[0] + '/' + (a.raw.L || a.raw.R)[1] + ' correct' : '') + '</span></span><b style="font-family:var(--font-display);color:' + UI.bandColor(b) + '">' + U.band(b) + '</b></a>'; }).join('') + '</div>' : '<div class="empty"><div class="big">📈</div>Your results will appear here.</div>') + '</div>' +
      '<div class="card spot"><div class="card-title">Badges</div><div class="grid g2" style="gap:10px">' + S.BADGES.map(([id, name, desc]) => { const got = u.badges[id]; return '<div class="list-item" style="opacity:' + (got ? 1 : 0.45) + '"><span class="ic" style="background:' + (got ? 'var(--lime);color:#000' : 'var(--panel-2)') + '">' + (got ? '🏅' : '🔒') + '</span><span class="t"><b>' + name + '</b><span>' + desc + '</span></span></div>'; }).join('') + '</div></div>' +
      '</div></div>';
  }
  function mount(el) { UI.countUp(el); S.checkBadges(); }
  RI.pages.dashboard = { title: 'Dashboard', shell: true, auth: true, render, mount };
})();

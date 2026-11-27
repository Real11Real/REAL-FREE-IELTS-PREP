/* REAL IELTS — personal coaching engine ("staff" of AI coaches).
 * Uses the learner's real data (attempts, mistake patterns, vocabulary, streak, exam date)
 * to produce insights, next actions, weekly plans and chat answers. Runs fully offline. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const S = RI.store;
  const CO = (RI.coach = {});
  const MODN = { L: 'Listening', R: 'Reading', W: 'Writing', S: 'Speaking' };
  const COACH_OF = { L: 'leo', R: 'noor', W: 'mira', S: 'sam', V: 'noor' };
  CO.byId = (id) => RI.data.coaches.find((c) => c.id === id) || RI.data.coaches[0];
  CO.forModule = (m) => CO.byId(COACH_OF[m] || 'ava');

  CO.insights = () => {
    const u = S.user;
    const bands = S.moduleBands();
    const have = Object.keys(bands).filter((k) => bands[k] != null);
    const weakest = have.length ? have.reduce((a, b) => (bands[a] <= bands[b] ? a : b)) : null;
    const strongest = have.length ? have.reduce((a, b) => (bands[a] >= bands[b] ? a : b)) : null;
    const done = { L: 0, R: 0, W: 0, S: 0 };
    for (const id in u.ex) { const m = RI.content.moduleOf(id); if (done[m] != null) done[m]++; }
    const untouched = ['L', 'R', 'W', 'S'].filter((m) => bands[m] == null);
    // recurring mistakes over recent attempts
    const kinds = {}, qtypes = {};
    u.attempts.slice(-12).forEach((a) => {
      for (const k in a.kinds || {}) kinds[k] = (kinds[k] || 0) + a.kinds[k];
      for (const t in a.qtypes || {}) { qtypes[t] = qtypes[t] || [0, 0]; qtypes[t][0] += a.qtypes[t][0]; qtypes[t][1] += a.qtypes[t][1]; }
    });
    const weakQ = Object.entries(qtypes).filter(([, v]) => v[1] >= 4).map(([k, v]) => ({ k, rate: v[0] / v[1], wrong: v[0], total: v[1] })).sort((a, b) => b.rate - a.rate)[0] || null;
    const learned = Object.values(u.vocab.cards).filter((c) => c.box >= 3).length;
    const due = Object.values(u.vocab.cards).filter((c) => c.due && c.due <= Date.now()).length;
    const recent = u.attempts.slice(-8).filter((a) => a.overall != null || a.band != null).map((a) => a.overall != null ? a.overall : a.band);
    const trend = recent.length >= 3 ? recent[recent.length - 1] - recent[0] : null;
    const daysLeft = u.profile.examDate ? U.dayDiff(U.today(), u.profile.examDate) : null;
    const overall = S.overall();
    const gap = overall != null ? Math.max(0, u.profile.targetBand - overall) : null;
    return { bands, weakest, strongest, done, untouched, kinds, weakQ, learned, due, trend, daysLeft, overall, gap, target: u.profile.targetBand, streak: u.stats.streak };
  };

  const QT_NAME = { gap: 'gap-fill / completion', tfng: 'True/False/Not Given', mcq: 'multiple choice', heading: 'matching headings', match: 'matching' };
  const KIND_TIP = { spelling: 'spelling', plural: 'singular/plural endings', limit: 'word limits', number: 'numbers', blank: 'blank answers' };

  function firstUndone(list) { const u = S.user; return list.find((x) => !u.ex[x.id]) || list[0]; }

  CO.nextActions = () => {
    const u = S.user;
    const I = CO.insights();
    const acts = [];
    if (u.resume && u.resume.route && !/dashboard/.test(u.resume.route)) acts.push({ mod: 'F', label: 'Continue: ' + u.resume.label, sub: 'Resume where you left off · ' + U.ago(u.resume.at), route: u.resume.route });
    const pick = (m) => {
      if (m === 'L') { const it = firstUndone(RI.content.listeningList()); return { mod: 'L', label: it.title, sub: it.sub, route: RI.content.routeOf(it.id) }; }
      if (m === 'R') { const it = firstUndone(RI.content.readingList()); return { mod: 'R', label: it.title, sub: it.sub, route: RI.content.routeOf(it.id) }; }
      if (m === 'W') { const l = RI.content.writingList(); const it = firstUndone(Object.keys(u.ex).filter((k) => /^WD/.test(k)).length < 3 ? l : l.filter((x) => /^WT/.test(x.id))); return { mod: 'W', label: it.title, sub: it.sub, route: RI.content.routeOf(it.id) }; }
      const it = firstUndone(RI.content.speakingList()); return { mod: 'S', label: it.title, sub: it.sub, route: RI.content.routeOf(it.id) };
    };
    if (I.untouched.length) I.untouched.slice(0, 2).forEach((m) => acts.push(Object.assign(pick(m), { why: 'Get a first ' + MODN[m] + ' score' })));
    if (I.weakest && !I.untouched.includes(I.weakest)) acts.push(Object.assign(pick(I.weakest), { why: MODN[I.weakest] + ' is your weakest module (' + U.band(I.bands[I.weakest]) + ')' }));
    if (I.due > 0) acts.push({ mod: 'V', label: 'Review ' + I.due + ' vocabulary card' + (I.due > 1 ? 's' : ''), sub: 'Spaced repetition is due now', route: '#/vocab/review' });
    else acts.push({ mod: 'V', label: 'Learn 10 new words', sub: 'Build your lexical resource', route: '#/vocab' });
    const mocks = u.attempts.filter((a) => a.mode === 'mock' || a.mode === 'full').length;
    if (Object.keys(u.ex).length >= 6 && mocks < 1) acts.push({ mod: 'F', label: 'Take your first mock exam', sub: 'Measure your real band under timed conditions', route: '#/mocks' });
    else if (mocks >= 1 && I.weakest) { const m = I.weakest; const lst = RI.content.mockList(m); const it = firstUndone(lst); acts.push({ mod: m, label: it.title, sub: 'Timed section mock', route: '#/exam/' + it.id }); }
    const seen = new Set();
    return acts.filter((a) => (seen.has(a.route) ? false : seen.add(a.route))).slice(0, 4);
  };

  CO.summaryHTML = () => {
    const I = CO.insights();
    const u = S.user;
    const first = u.profile.name.split(' ')[0];
    const parts = [];
    if (!u.attempts.length) {
      parts.push('Welcome, <b>' + U.esc(first) + '</b>! I don\'t have any results for you yet. Start with one short exercise in each module so I can work out your current level — it takes about 25 minutes in total.');
    } else {
      parts.push('Your estimated overall band is <b>' + U.band(I.overall) + '</b>' + (I.gap != null ? (I.gap > 0 ? ', <b>' + I.gap.toFixed(1) + '</b> below your target of ' + I.target + '.' : ' — you\'re at or above your target of ' + I.target + '! 🎯') : '.'));
      if (I.weakest) parts.push('Your weakest module is <b>' + MODN[I.weakest] + '</b> (' + U.band(I.bands[I.weakest]) + '), so ' + CO.forModule(I.weakest).name + ' will focus on that.');
      if (I.weakQ && I.weakQ.rate > 0.3) parts.push('Recurring problem: you miss <b>' + Math.round(I.weakQ.rate * 100) + '%</b> of <b>' + QT_NAME[I.weakQ.k] + '</b> questions (' + I.weakQ.wrong + '/' + I.weakQ.total + ').');
      const topKind = Object.entries(I.kinds).filter(([k]) => KIND_TIP[k]).sort((a, b) => b[1] - a[1])[0];
      if (topKind && topKind[1] >= 2) parts.push('You\'ve lost <b>' + topKind[1] + '</b> marks to <b>' + KIND_TIP[topKind[0]] + '</b> recently — easy points to win back.');
      if (I.trend != null) parts.push(I.trend > 0 ? 'Your scores are trending <b>up</b> (+' + I.trend.toFixed(1) + '). Keep going! 📈' : I.trend < 0 ? 'Your last few scores dipped a little — review the mistakes in your recent results.' : 'Your scores are steady — time to push with harder mocks.');
    }
    if (I.daysLeft != null) parts.push(I.daysLeft >= 0 ? '⏳ <b>' + I.daysLeft + '</b> days until your exam.' : 'Your exam date has passed — update it in your profile.');
    return parts.join(' ');
  };

  // ---------- 7-day plan ----------
  CO.plan = () => {
    const I = CO.insights();
    const u = S.user;
    const order = ['L', 'R', 'W', 'S'].sort((a, b) => (I.bands[a] ?? 0) - (I.bands[b] ?? 0));
    const weak = I.weakest || order[0];
    const second = order.find((m) => m !== weak);
    const days = [];
    const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const start = new Date();
    const intense = I.daysLeft != null && I.daysLeft < 21;
    const lists = { L: RI.content.listeningList(), R: RI.content.readingList(), W: RI.content.writingList(), S: RI.content.speakingList() };
    const ptr = { L: 0, R: 0, W: 0, S: 0 };
    const nextOf = (m) => { const l = lists[m].filter((x) => !u.ex[x.id]); const it = l[ptr[m]++ % Math.max(1, l.length)] || lists[m][0]; return it; };
    for (let d = 0; d < 7; d++) {
      const date = new Date(start.getTime() + d * 864e5);
      const label = names[(date.getDay() + 6) % 7] + ' ' + date.getDate();
      const tasks = [{ mod: 'V', t: (intense ? 25 : 15) + ' new words + review', route: '#/vocab' }];
      if (d === 6) { const ft = RI.content.fullList().find((x) => !u.ex[x.id]) || RI.content.fullList()[0]; tasks.push({ mod: 'F', t: ft.title + ' (2h 45m)', route: '#/exam/' + ft.id }); }
      else if (d === 3) { const m = weak; const mk = RI.content.mockList(m).find((x) => !u.ex[x.id]) || RI.content.mockList(m)[0]; tasks.push({ mod: m, t: mk.title + ' (timed)', route: '#/exam/' + mk.id }); }
      else {
        const a = nextOf(weak); tasks.push({ mod: weak, t: a.title, route: RI.content.routeOf(a.id) });
        const m2 = d % 2 ? second : ['L', 'R', 'W', 'S'][d % 4];
        const b = nextOf(m2); tasks.push({ mod: m2, t: b.title, route: RI.content.routeOf(b.id) });
        if (intense) { const c = nextOf('W'); tasks.push({ mod: 'W', t: c.title, route: RI.content.routeOf(c.id) }); }
      }
      days.push({ label, tasks });
    }
    return { weak, second, days, intense };
  };

  // ---------- chat ----------
  const tokenize = (s) => (String(s).toLowerCase().match(/[a-z0-9]+/g) || []);
  CO.reply = (coachId, text) => {
    const t = String(text || '').trim();
    const lt = t.toLowerCase();
    const u = S.user;
    const I = CO.insights();
    const coach = CO.byId(coachId);
    if (!t) return 'Ask me anything — for example "What should I do today?"';
    if (/^(hi|hello|hey|good (morning|afternoon|evening)|yo)\b/.test(lt)) return 'Hi ' + U.esc(u.profile.name.split(' ')[0]) + '! ' + coach.hello;
    if (/\b(thank|thanks|cheers|great|awesome)\b/.test(lt) && lt.length < 40) return 'You\'re welcome! Keep up the great work — small daily steps add up to Band 9. 💪';
    if (/(how am i doing|my progress|my (band|score|level)|how good|where am i|am i ready|ready for (the )?exam|my results)/.test(lt)) return CO.summaryHTML() + (u.attempts.length ? '<br><br>Module estimates: ' + ['L', 'R', 'W', 'S'].map((m) => MODN[m] + ' <b>' + U.band(I.bands[m]) + '</b>').join(' · ') : '');
    if (/(what should i|what do i|what to) (do|study|practi[cs]e|focus)|recommend|next step|today/.test(lt)) {
      const acts = CO.nextActions();
      return 'Here\'s what I recommend right now:<ul>' + acts.map((a) => '<li><a href="' + a.route + '">' + U.esc(a.label) + '</a>' + (a.why ? ' — ' + U.esc(a.why) : '') + '</li>').join('') + '</ul>';
    }
    if (/(weak|weakness|worst|struggle|problem with|bad at)/.test(lt) && !/(how|tips)/.test(lt.replace(/weak.*/, ''))) {
      if (!I.weakest) return 'I need some results first. Try one exercise in each module and I\'ll pinpoint your weaknesses.';
      return 'Based on your results, your weakest module is <b>' + MODN[I.weakest] + '</b> (' + U.band(I.bands[I.weakest]) + ').' + (I.weakQ ? ' Your most-missed question type is <b>' + QT_NAME[I.weakQ.k] + '</b> (' + Math.round(I.weakQ.rate * 100) + '% wrong).' : '') + ' Ask ' + CO.forModule(I.weakest).name + ' for targeted tips, or open your <b>Study Plan</b> tab.';
    }
    if (/(study plan|plan|schedule|timetable)/.test(lt)) { const p = CO.plan(); return 'I\'ve built your 7-day plan focusing on <b>' + MODN[p.weak] + '</b>' + (p.intense ? ' (intensive mode — your exam is close)' : '') + '. Open the <b>Study Plan</b> tab above to see each day. Today: <ul>' + p.days[0].tasks.map((x) => '<li><a href="' + x.route + '">' + U.esc(x.t) + '</a></li>').join('') + '</ul>'; }
    if (/(streak|xp|level)/.test(lt)) { const L = S.level(); return 'You\'re on a <b>' + u.stats.streak + '-day streak</b> (best ' + u.stats.best + ') and level <b>' + L.level + '</b> with ' + L.xp + ' XP. Study a little every day to keep your streak alive! 🔥'; }
    if (/(vocab|words?)\b.*(learn|know|how many)|how many words/.test(lt)) return 'You have mastered <b>' + I.learned + '</b> words so far' + (I.due ? ' and <b>' + I.due + '</b> are due for review' : '') + '. <a href="#/vocab">Open the word bank</a>.';
    // knowledge base scoring
    const tk = tokenize(t);
    let best = null, bestScore = 0;
    for (const e of RI.data.kb) {
      const keys = e.k.split(' ');
      let s = 0;
      for (const w of tk) { if (keys.includes(w)) s += w.length > 3 ? 1.2 : 0.6; else if (w.length > 4 && keys.some((k) => k.startsWith(w.slice(0, 5)))) s += 0.6; }
      const pair = e.k.split(' ').filter((k) => k.includes(' ') || false);
      void pair;
      if (/(tfng|true false|not given)/.test(lt) && /true false not given/.test(e.k)) s += 3;
      if (/task 1/.test(lt) && /task 1/.test(e.k)) s += 1.5;
      if (/task 2/.test(lt) && /task 2/.test(e.k)) s += 1.5;
      if (/part 2/.test(lt) && /part 2/.test(e.k)) s += 1.5;
      if (/part 3/.test(lt) && /part 3/.test(e.k)) s += 1.5;
      if (e.c === coachId) s += 0.4;
      if (s > bestScore) { bestScore = s; best = e; }
    }
    if (best && bestScore >= 1.2) {
      const who = best.c !== coachId ? '<br><br><i>(' + CO.byId(best.c).name + ', our ' + CO.byId(best.c).role.toLowerCase() + ', is the expert on this.)</i>' : '';
      return best.a + who;
    }
    const sugg = RI.data.kb.filter((e) => e.c === coachId).slice(0, 4).map((e) => '"' + e.q + '"');
    return 'I\'m not sure I understood that. I can help with test strategy, your progress and what to study next. Try asking:<ul>' + sugg.map((s) => '<li>' + U.esc(s) + '</li>').join('') + '<li>"How am I doing?"</li><li>"What should I do today?"</li></ul>';
  };

  // ---------- feedback after an attempt ----------
  CO.feedback = (summary) => {
    const m = summary.modules && summary.modules.length === 1 ? summary.modules[0] : null;
    const coach = m ? CO.forModule(m) : CO.byId('ava');
    const lines = [];
    const band = summary.overall != null ? summary.overall : summary.band;
    if (band != null) {
      if (band >= 8.5) lines.push('Outstanding — band ' + U.band(band) + '! That is expert-level performance. Now make it consistent across every module.');
      else if (band >= 8) lines.push('Excellent — band ' + U.band(band) + ', a very good user. You are close to band 9: eliminate the last careless slips.');
      else if (band >= 7) lines.push('Strong result: band ' + U.band(band) + '. You\'re in the zone universities love. The next half band comes from eliminating small, repeated mistakes.');
      else if (band >= 6) lines.push('Solid work: band ' + U.band(band) + '. You understand the format — now we sharpen accuracy and range.');
      else lines.push('Band ' + U.band(band) + ' is your starting point, not your limit. Let\'s fix the biggest problems first.');
    }
    const k = summary.kinds || {};
    if (k.spelling) lines.push('You lost ' + k.spelling + ' mark' + (k.spelling > 1 ? 's' : '') + ' to spelling. Write each misspelt word 3 times and add it to your flashcards.');
    if (k.plural) lines.push(k.plural + ' singular/plural slip' + (k.plural > 1 ? 's' : '') + ' — always check the grammar around the gap.');
    if (k.limit) lines.push('You broke the word limit ' + k.limit + ' time' + (k.limit > 1 ? 's' : '') + '. Re-read the instructions: "NO MORE THAN TWO WORDS" is strict.');
    if (k.blank) lines.push(k.blank + ' blank answer' + (k.blank > 1 ? 's' : '') + ' — never leave a gap; a guess can only help.');
    const qt = summary.qtypes || {};
    const worst = Object.entries(qt).filter(([, v]) => v[1] >= 3).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1])[0];
    if (worst && worst[1][0] / worst[1][1] >= 0.35) lines.push('Your weakest question type here was <b>' + QT_NAME[worst[0]] + '</b> (' + worst[1][0] + '/' + worst[1][1] + ' wrong). Ask me for a strategy on the Coach page.');
    if (!lines.length) lines.push('Great effort! Review the explanations below and try another exercise.');
    return { coach, lines };
  };
})();

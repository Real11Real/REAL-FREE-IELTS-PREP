/* REAL IELTS — Vocabulary: topic decks, flashcards (Leitner spaced repetition), quizzes, word bank. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const S = RI.store;
  const UI = RI.ui;
  RI.pages = RI.pages || {};
  const V = () => RI.data.vocab;
  const T = () => RI.data.vocabTopics;
  const POS = { n: 'noun', v: 'verb', a: 'adjective', r: 'adverb', conj: 'conjunction', prep: 'preposition', adv: 'adverb' };
  const LVL = { 1: 'Band 5–6', 2: 'Band 6.5–7.5', 3: 'Band 8–9' };
  const INTERVAL = [0, 1, 3, 7, 16, 35]; // days per Leitner box
  const word = (i) => { const e = V()[i]; return { i, w: e[0], pos: e[1], def: e[2], ex: e[3], syn: e[4] ? e[4].split('|') : [], topic: e[5], lvl: e[6] }; };
  const card = (w) => S.user.vocab.cards[w];
  let ses = null; // current session
  let keyHandler = null;

  function hero(sub) {
    const u = S.user;
    const cards = Object.values(u.vocab.cards);
    const learned = cards.filter((c) => c.box >= 3).length;
    const due = cards.filter((c) => c.due <= Date.now()).length;
    return '<div class="hub-hero" style="--rgb:212,255,63"><div class="big-num">' + V().length.toLocaleString() + '</div><div class="eyebrow">Vocabulary lab</div><h1 class="page-title">' + V().length.toLocaleString() + ' IELTS words</h1><p class="page-sub">Learn with flashcards, lock them in with spaced repetition and test yourself with four quiz types. Coach Noor schedules every review for the moment just before you\'d forget.</p>' +
      '<div class="row mt"><span class="chip">📚 ' + learned + ' mastered</span><span class="chip">🧠 ' + cards.length + ' studied</span><span class="chip">⏰ ' + due + ' due for review</span></div>' +
      '<div class="tabs mt">' + [['', 'Topics'], ['review', 'Review' + (due ? ' (' + due + ')' : '')], ['quiz', 'Quiz'], ['bank', 'Word bank']].map((t) => '<a class="tab ' + (sub === t[0] ? 'on' : '') + '" href="#/vocab' + (t[0] ? '/' + t[0] : '') + '">' + t[1] + '</a>').join('') + '</div></div>';
  }

  // ---------------- topics ----------------
  function topicsView() {
    const u = S.user;
    const counts = T().map(() => [0, 0]);
    V().forEach((e) => { counts[e[5]][1]++; const c = u.vocab.cards[e[0]]; if (c && c.box >= 3) counts[e[5]][0]++; });
    const icons = ['🎓', '🌿', '🏫', '💡', '🩺', '💼', '💰', '🌍', '⚖️', '🔬', '📰', '🏙️', '✈️', '👪', '🌾', '🎨', '⚽', '📈', '🗣️', '😊', '🏛️', '🌐'];
    return '<div class="topic-grid stagger">' + T().map((t, i) => '<a class="topic-card spot" href="#/vocab/learn/' + i + '"><span style="font-size:26px">' + (icons[i] || '📘') + '</span><h4>' + U.esc(t) + '</h4><div class="muted" style="font-size:13px">' + counts[i][0] + ' / ' + counts[i][1] + ' mastered</div><div class="progress-line"><i style="width:' + ((counts[i][0] / Math.max(1, counts[i][1])) * 100).toFixed(1) + '%"></i></div></a>').join('') + '</div>';
  }

  // ---------------- flashcards ----------------
  function startLearn(topic) {
    const u = S.user;
    const s = u.vocab.session;
    if (s && s.kind === 'learn' && s.topic === topic && s.idx < s.ids.length) { ses = s; return; }
    const pool = V().map((e, i) => i).filter((i) => V()[i][5] === topic && !card(V()[i][0]));
    const fallback = V().map((e, i) => i).filter((i) => V()[i][5] === topic && card(V()[i][0]) && card(V()[i][0]).box < 3);
    const ids = (pool.length ? pool : fallback).slice(0, 10);
    ses = { kind: 'learn', topic, ids, idx: 0, known: 0 };
    u.vocab.session = ses;
    S.saveSoon();
  }
  function startReview() {
    const u = S.user;
    const due = Object.entries(u.vocab.cards).filter(([, c]) => c.due <= Date.now()).sort((a, b) => a[1].due - b[1].due).slice(0, 20).map(([w]) => V().findIndex((e) => e[0] === w)).filter((i) => i >= 0);
    ses = { kind: 'review', ids: due, idx: 0, known: 0 };
  }
  function flashView() {
    if (!ses.ids.length) return '<div class="empty"><div class="big">' + (ses.kind === 'review' ? '🎉' : '🏁') + '</div><h2>' + (ses.kind === 'review' ? 'No reviews due!' : 'Topic complete!') + '</h2><p class="muted">' + (ses.kind === 'review' ? 'Come back later or learn new words from a topic.' : 'You have studied every word in this topic. Review them or pick another topic.') + '</p><a class="btn btn-lime" href="#/vocab">Choose a topic</a></div>';
    if (ses.idx >= ses.ids.length) return doneView();
    const w = word(ses.ids[ses.idx]);
    return '<div class="steps-dots">' + ses.ids.map((_, j) => '<i class="' + (j < ses.idx ? 'ok' : j === ses.idx ? 'on' : '') + '"></i>').join('') + '</div>' +
      '<div class="flash-wrap"><div class="flash" id="flash" tabindex="0" role="button" aria-label="Flip card"><div class="face front"><div class="muted mono" style="font-size:12px;letter-spacing:.12em">' + (ses.kind === 'review' ? 'REVIEW' : U.esc(T()[w.topic]).toUpperCase()) + ' · ' + LVL[w.lvl] + '</div><div class="word mt">' + U.esc(w.w) + '</div><div class="pos">' + (POS[w.pos] || w.pos) + '</div><button class="btn btn-sm btn-ghost mt" data-act="say" data-w="' + U.esc(w.w) + '">' + U.icon('volume') + ' Pronounce</button><div class="muted mt" style="font-size:13px">Tap the card to reveal the meaning</div></div>' +
      '<div class="face back"><div class="mono lime" style="font-size:12px">' + U.esc(w.w) + ' · ' + (POS[w.pos] || w.pos) + '</div><div class="def mt">' + U.esc(w.def) + '</div>' + (w.ex ? '<div class="ex">“' + U.esc(w.ex) + '”</div>' : '') + (w.syn.length ? '<div class="syn">' + w.syn.slice(0, 4).map((s) => '<span class="chip">' + U.esc(s) + '</span>').join('') + '</div>' : '') + '</div></div>' +
      '<div class="flash-actions"><button class="btn btn-danger" data-act="again">✗ Still learning</button><button class="btn" data-act="flip">↻ Flip</button><button class="btn btn-lime" data-act="know">✓ I know it</button></div><p class="center muted" style="font-size:12.5px;margin-top:12px">Keyboard: Space = flip · 1 = still learning · 2 = I know it</p></div>';
  }
  function grade(known) {
    const w = word(ses.ids[ses.idx]);
    const u = S.user;
    const c = u.vocab.cards[w.w] || { box: 0, seen: 0, ok: 0, bad: 0 };
    c.seen++;
    if (known) { c.box = Math.min(5, (c.box || 0) + (c.box ? 1 : 2)); c.ok++; ses.known++; } else { c.box = 1; c.bad++; }
    c.due = Date.now() + INTERVAL[c.box] * 864e5 - (known ? 0 : 864e5 - 10 * 60e3);
    c.at = Date.now();
    u.vocab.cards[w.w] = c;
    ses.idx++;
    if (ses.kind === 'learn') u.vocab.session = ses;
    S.addXP(known ? 3 : 1);
    if (ses.idx >= ses.ids.length && ses.kind === 'learn') { u.vocab.session = null; S.markExercise('V-' + ses.topic, Math.round((ses.known / ses.ids.length) * 100)); }
    S.saveSoon();
  }
  function doneView() {
    const pct = Math.round((ses.known / Math.max(1, ses.ids.length)) * 100);
    return '<div class="drill center fade-up"><div class="big" style="font-size:64px">' + (pct >= 70 ? '🎉' : '💪') + '</div><h2 class="page-title" style="font-size:34px">Session complete</h2><p class="page-sub" style="margin:10px auto">You knew <b>' + ses.known + '</b> of <b>' + ses.ids.length + '</b> words. Words you\'re still learning will come back for review tomorrow.</p>' +
      '<div class="row mt2" style="justify-content:center">' + (ses.kind === 'learn' ? '<a class="btn" href="#/vocab/learn/' + ses.topic + '" data-act="again-topic">Next 10 words</a>' : '') + '<a class="btn btn-lime" href="#/vocab/quiz">Test yourself (quiz) <span class="arrow">→</span></a><a class="btn btn-ghost" href="#/vocab">All topics</a></div></div>';
  }

  // ---------------- quiz ----------------
  function buildQuiz() {
    const r = U.rng(Date.now());
    const all = V();
    const studied = Object.keys(S.user.vocab.cards).map((w) => all.findIndex((e) => e[0] === w)).filter((i) => i >= 0);
    const base = studied.length >= 12 ? studied : all.map((_, i) => i);
    const picks = r.sample(base, 10);
    const qs = picks.map((i, k) => {
      const w = word(i);
      const same = all.map((_, j) => j).filter((j) => j !== i && all[j][1] === w.pos);
      const distract = r.sample(same.length > 10 ? same : all.map((_, j) => j).filter((j) => j !== i), 3).map(word);
      const types = ['def2word', 'word2def'];
      if (w.syn.length) types.push('syn');
      if (w.ex && new RegExp('\\b' + w.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(w.ex)) types.push('gap');
      if (RI.tts.available() && k % 4 === 3 && !/\s/.test(w.w)) types.push('spell');
      const type = r.pick(types);
      if (type === 'spell') return { type, w, answer: w.w };
      if (type === 'syn') {
        const others = distract.map((d) => d.syn[0] || d.w).filter(Boolean);
        const opts = r.shuffle([w.syn[0]].concat(others).slice(0, 4));
        return { type, w, prompt: 'Which word is closest in meaning to <b>' + U.esc(w.w) + '</b>?', opts, answer: opts.indexOf(w.syn[0]) };
      }
      if (type === 'word2def') { const opts = r.shuffle([w.def].concat(distract.map((d) => d.def))); return { type, w, prompt: 'What does <b>' + U.esc(w.w) + '</b> mean?', opts, answer: opts.indexOf(w.def) }; }
      if (type === 'gap') { const opts = r.shuffle([w.w].concat(distract.map((d) => d.w))); return { type, w, prompt: 'Complete the sentence:<br><i>“' + U.esc(w.ex.replace(new RegExp('\\b' + w.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'), '_____')) + '”</i>', opts, answer: opts.indexOf(w.w) }; }
      const opts = r.shuffle([w.w].concat(distract.map((d) => d.w)));
      return { type: 'def2word', w, prompt: 'Which word matches this definition?<br><i>“' + U.esc(w.def) + '”</i>', opts, answer: opts.indexOf(w.w) };
    });
    return { kind: 'quiz', qs, idx: 0, correct: 0, answered: false };
  }
  function quizView() {
    if (ses.idx >= ses.qs.length) {
      const pct = Math.round((ses.correct / ses.qs.length) * 100);
      return '<div class="drill center fade-up"><div style="font-size:64px">' + (pct >= 80 ? '🏆' : pct >= 50 ? '👏' : '📘') + '</div><h2 class="page-title" style="font-size:34px">' + ses.correct + ' / ' + ses.qs.length + ' correct</h2><p class="page-sub" style="margin:10px auto">' + (pct >= 80 ? 'Excellent lexical resource!' : 'Missed words have been added to your review deck.') + '</p><div class="row mt2" style="justify-content:center"><button class="btn btn-lime" data-act="new-quiz">New quiz</button><a class="btn btn-ghost" href="#/vocab/review">Review deck</a></div></div>';
    }
    const q = ses.qs[ses.idx];
    let body;
    if (q.type === 'spell') body = '<div class="drill-sentence center">🔊 Listen and type the word you hear<div class="row mt" style="justify-content:center"><button class="btn" data-act="say" data-w="' + U.esc(q.w.w) + '">' + U.icon('volume') + ' Play word</button></div><div class="muted mt" style="font-size:14px">Hint: ' + U.esc(q.w.def) + '</div></div><div class="row mt"><input class="input" id="spell-in" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type the word…" style="flex:1"><button class="btn btn-lime" data-act="spell-check">Check</button></div>';
    else body = '<div class="drill-sentence">' + q.prompt + '</div><div class="quiz-opts">' + q.opts.map((o, i) => '<button class="opt" data-act="qopt" data-i="' + i + '"><span class="k">' + 'ABCD'[i] + '</span><span>' + U.esc(o) + '</span></button>').join('') + '</div>';
    return '<div class="drill"><div class="steps-dots">' + ses.qs.map((qq, j) => '<i class="' + (j < ses.idx ? (qq.res ? 'ok' : 'no') : j === ses.idx ? 'on' : '') + '"></i>').join('') + '</div>' + body + '<div id="q-fb"></div></div>';
  }
  function quizAnswer(ok, el) {
    const q = ses.qs[ses.idx];
    if (ses.answered) return;
    ses.answered = true;
    q.res = ok;
    if (ok) { ses.correct++; S.addXP(2); } else { const c = S.user.vocab.cards[q.w.w] || { box: 0, seen: 0, ok: 0, bad: 0 }; c.box = 1; c.bad++; c.due = Date.now(); S.user.vocab.cards[q.w.w] = c; }
    S.user.vocab.quiz.done++; if (ok) S.user.vocab.quiz.correct++;
    S.saveSoon();
    U.$('#q-fb', el).innerHTML = '<div class="feedback ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? '✓ Correct!' : '✗ Not quite.') + '</b> <b>' + U.esc(q.w.w) + '</b> (' + (POS[q.w.pos] || q.w.pos) + '): ' + U.esc(q.w.def) + (q.w.ex ? '<div class="muted" style="margin-top:4px">“' + U.esc(q.w.ex) + '”</div>' : '') + '<div class="row mt"><button class="btn btn-lime btn-sm" data-act="qnext">' + (ses.idx + 1 < ses.qs.length ? 'Next question →' : 'See results →') + '</button></div></div>';
    const nb = U.$('[data-act="qnext"]', el); if (nb) nb.focus();
  }

  // ---------------- word bank ----------------
  let bank = { q: '', topic: '', lvl: '', page: 0 };
  function bankView() {
    return '<div class="filters"><div class="search">' + U.icon('search') + '<input class="input" id="bank-q" placeholder="Search ' + V().length + ' words or definitions…" value="' + U.esc(bank.q) + '"></div>' +
      '<select class="select" id="bank-topic" style="max-width:240px"><option value="">All topics</option>' + T().map((t, i) => '<option value="' + i + '"' + (String(i) === bank.topic ? ' selected' : '') + '>' + U.esc(t) + '</option>').join('') + '</select>' +
      '<select class="select" id="bank-lvl" style="max-width:180px"><option value="">All levels</option>' + [1, 2, 3].map((l) => '<option value="' + l + '"' + (String(l) === bank.lvl ? ' selected' : '') + '>' + LVL[l] + '</option>').join('') + '</select></div><div id="bank-list"></div>';
  }
  function bankList(el) {
    const q = bank.q.trim().toLowerCase();
    const res = V().map((e, i) => i).filter((i) => { const e = V()[i]; return (!q || e[0].toLowerCase().includes(q) || e[2].toLowerCase().includes(q) || e[4].toLowerCase().includes(q)) && (bank.topic === '' || String(e[5]) === bank.topic) && (bank.lvl === '' || String(e[6]) === bank.lvl); });
    const per = 40, pages = Math.ceil(res.length / per);
    bank.page = Math.min(bank.page, Math.max(0, pages - 1));
    const slice = res.slice(bank.page * per, bank.page * per + per);
    U.$('#bank-list', el).innerHTML = '<div class="muted" style="font-size:13px;margin-bottom:8px">' + res.length + ' words</div><div class="card flat" style="padding:0">' + (slice.length ? slice.map((i) => { const w = word(i); const c = card(w.w); return '<div class="word-row"><div><b>' + U.esc(w.w) + '</b> <span class="muted" style="font-size:12px">' + (POS[w.pos] || w.pos) + '</span><div><span class="badge" style="margin-top:4px">' + LVL[w.lvl] + '</span>' + (c && c.box >= 3 ? ' <span class="badge good">mastered</span>' : c ? ' <span class="badge warn">learning</span>' : '') + '</div></div><div class="d">' + U.esc(w.def) + (w.ex ? '<i>“' + U.esc(w.ex) + '”</i>' : '') + (w.syn.length ? '<i>≈ ' + U.esc(w.syn.slice(0, 4).join(', ')) + '</i>' : '') + '</div><div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn btn-icon btn-ghost" data-act="say" data-w="' + U.esc(w.w) + '" title="Pronounce">' + U.icon('volume') + '</button><button class="btn btn-icon btn-ghost" data-act="add" data-w="' + U.esc(w.w) + '" title="Add to review">+</button></div></div>'; }).join('') : '<div class="empty">No words match your search.</div>') + '</div>' +
      (pages > 1 ? '<div class="pager">' + (bank.page > 0 ? '<button class="btn btn-sm" data-act="page" data-i="' + (bank.page - 1) + '">← Prev</button>' : '') + '<span class="chip">Page ' + (bank.page + 1) + ' / ' + pages + '</span>' + (bank.page < pages - 1 ? '<button class="btn btn-sm" data-act="page" data-i="' + (bank.page + 1) + '">Next →</button>' : '') + '</div>' : '');
  }

  // ---------------- page ----------------
  function render(ctx) {
    const [sub, arg] = ctx.params;
    let body;
    if (sub === 'learn' && arg != null && T()[+arg]) { startLearn(+arg); body = '<div id="vbody">' + flashView() + '</div>'; }
    else if (sub === 'review') { startReview(); body = '<div id="vbody">' + flashView() + '</div>'; }
    else if (sub === 'quiz') { ses = buildQuiz(); body = '<div id="vbody">' + quizView() + '</div>'; }
    else if (sub === 'bank') { body = bankView(); }
    else body = topicsView();
    return '<div class="page">' + hero(sub === 'learn' ? '' : sub || '') + body + '</div>';
  }
  function rerender(el) { const b = U.$('#vbody', el); if (!b) return; b.innerHTML = ses.kind === 'quiz' ? quizView() : flashView(); }
  function mount(el, ctx) {
    const sub = ctx.params[0];
    if (sub === 'bank') {
      bankList(el);
      U.$('#bank-q', el).addEventListener('input', U.debounce((e) => { bank.q = e.target.value; bank.page = 0; bankList(el); }, 180));
      U.$('#bank-topic', el).addEventListener('change', (e) => { bank.topic = e.target.value; bank.page = 0; bankList(el); });
      U.$('#bank-lvl', el).addEventListener('change', (e) => { bank.lvl = e.target.value; bank.page = 0; bankList(el); });
    }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      const fl = e.target.closest('#flash');
      if (fl && !b) { fl.classList.toggle('flipped'); return; }
      if (!b) return;
      const act = b.getAttribute('data-act');
      if (act === 'say') { e.stopPropagation(); RI.tts.ready().then(() => { if (!RI.tts.say(b.getAttribute('data-w'))) UI.toast('Speech audio is not available in this browser', 'bad'); }); }
      else if (act === 'flip') U.$('#flash', el).classList.toggle('flipped');
      else if (act === 'know' || act === 'again') { grade(act === 'know'); rerender(el); }
      else if (act === 'again-topic') { e.preventDefault(); startLearn(ses.topic); rerender(el); }
      else if (act === 'qopt') { const i = +b.getAttribute('data-i'); const q = ses.qs[ses.idx]; if (ses.answered) return; U.$$('.opt', el).forEach((o, j) => { o.disabled = true; if (j === q.answer) o.classList.add('right'); else if (j === i) o.classList.add('wrong'); }); quizAnswer(i === q.answer, el); }
      else if (act === 'spell-check') { const v = U.$('#spell-in', el).value.trim().toLowerCase(); const q = ses.qs[ses.idx]; quizAnswer(v === q.answer.toLowerCase(), el); }
      else if (act === 'qnext') { ses.idx++; ses.answered = false; rerender(el); if (ses.idx >= ses.qs.length) { S.markExercise('VQ-' + U.today(), Math.round((ses.correct / ses.qs.length) * 100)); S.addXP(5, 'Quiz complete'); } }
      else if (act === 'new-quiz') { ses = buildQuiz(); rerender(el); }
      else if (act === 'page') { bank.page = +b.getAttribute('data-i'); bankList(el); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      else if (act === 'add') { const w = b.getAttribute('data-w'); const c = S.user.vocab.cards[w] || { box: 1, seen: 0, ok: 0, bad: 0 }; c.due = Date.now(); S.user.vocab.cards[w] = c; S.saveSoon(); UI.toast('"' + w + '" added to your review deck', 'good'); bankList(el); }
    });
    el.addEventListener('keydown', (e) => { if (e.target.id === 'spell-in' && e.key === 'Enter') { const btn = U.$('[data-act="spell-check"]', el); if (btn) btn.click(); } });
    keyHandler = (e) => {
      if (!ses || ses.kind === 'quiz' || !U.$('#flash', el) || /input|textarea|select/i.test(e.target.tagName)) return;
      if (e.key === ' ') { e.preventDefault(); U.$('#flash', el).classList.toggle('flipped'); }
      else if (e.key === '1') { grade(false); rerender(el); }
      else if (e.key === '2') { grade(true); rerender(el); }
    };
    document.addEventListener('keydown', keyHandler);
  }
  function unmount() { if (keyHandler) document.removeEventListener('keydown', keyHandler); keyHandler = null; }
  RI.pages.vocab = {
    title: 'Vocabulary', shell: true, auth: true, render, mount, unmount,
    resume: (ctx) => (ctx.params[0] === 'learn' && T()[+ctx.params[1]] ? 'Vocabulary · ' + T()[+ctx.params[1]] : ctx.params[0] === 'review' ? 'Vocabulary review' : null),
  };
})();

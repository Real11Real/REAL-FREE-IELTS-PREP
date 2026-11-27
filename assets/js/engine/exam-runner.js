/* REAL IELTS — exam runner for practice exercises, section mocks and full tests.
 * Features: countdown timers, save & resume (answers, time, audio position), TTS listening audio,
 * split-view reading, writing editor with live checker (practice), speaking recorder with speech recognition. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const S = RI.store;
  const UI = RI.ui;
  const G = RI.grade;
  const MODN = { L: 'Listening', R: 'Reading', W: 'Writing', S: 'Speaking' };
  let X = null; // runtime context

  const isExam = () => X.exam.mode !== 'practice';
  const sec = () => X.exam.sections[X.st.secIdx];
  // Only persist real work: an unstarted mock or an untouched exercise is not "in progress".
  const hasWork = () => X.st.started && (X.exam.mode !== 'practice' || Object.keys(X.st.answers).length > 0 || Object.values(X.st.essays).some((t) => t && t.trim()) || Object.values(X.st.speak).some((a) => a && (a.text || a.notes)) || Object.keys(X.st.audio).length > 0 || X.st.elapsed > 45);
  const save = () => { if (!X || X.done || !hasWork()) return; X.st.savedAt = Date.now(); S.user.inProgress[X.exam.id] = X.st; S.saveSoon(); };
  const saveNow = () => {
    if (!X || X.done) return;
    if (!hasWork()) { if (S.user.inProgress[X.exam.id] && !S.user.inProgress[X.exam.id].started) delete S.user.inProgress[X.exam.id]; return; }
    X.st.savedAt = Date.now(); S.user.inProgress[X.exam.id] = X.st; S.save();
  };

  function newState(exam) {
    const st = { v: 1, secIdx: 0, answers: {}, essays: {}, speak: {}, timeLeft: {}, elapsed: 0, startedAt: Date.now(), audio: {}, view: { part: 0, passage: 0, task: 0, sp: 0, spq: 0 }, started: exam.mode === 'practice' };
    exam.sections.forEach((s, i) => { if (s.time) st.timeLeft[i] = s.time; });
    return st;
  }

  // ======================================================================
  // shell
  // ======================================================================
  function render(ctx) {
    void ctx;
    return '<div class="exam" id="exam-root"><div class="exam-bar" id="exam-bar"></div><div class="exam-body" id="exam-body"></div><div class="qnav hidden" id="qnav"></div></div>';
  }

  function mount(el, ctx) {
    const id = ctx.params[0];
    const exam = RI.content.get(id);
    if (!exam || exam.drill) { el.innerHTML = '<div class="page" style="padding:40px"><div class="empty"><div class="big">🔍</div><h2>Exercise not found</h2><p><a class="link" href="#/dashboard">Back to dashboard</a></p></div></div>'; return; }
    const saved = S.user.inProgress[id];
    X = { exam, st: saved && saved.v === 1 ? saved : newState(exam), el, timer: null, tts: {}, rec: null, done: false };
    if (saved) setTimeout(() => UI.toast('Resumed where you left off', 'info'), 300);
    S.setResume('#/exam/' + id, exam.title);
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onInput);
    if (!X.st.started) renderIntro(); else start();
  }
  function unmount() {
    if (!X) return;
    clearInterval(X.timer);
    Object.values(X.tts).forEach((c) => c && c.stop && c.stop());
    RI.tts.stopAll();
    stopRec(true);
    if (!X.done) {
      // keep position for listening audio
      Object.keys(X.tts).forEach((k) => { const c = X.tts[k]; if (c && !c.finished && X.st.audio[k] !== 'done') X.st.audio[k] = { pos: c.idx }; });
      saveNow();
    }
    X = null;
  }

  function renderIntro() {
    const ex = X.exam;
    const bar = U.$('#exam-bar', X.el);
    bar.innerHTML = '<div><h3>' + U.esc(ex.title) + '</h3><div class="sub">' + ex.modules.map((m) => MODN[m]).join(' · ') + '</div></div><a class="btn btn-sm btn-ghost" href="#/mocks">Exit</a>';
    const secs = ex.sections.map((s) => '<div class="list-item"><div class="ic mod-' + s.mod + '">' + s.mod + '</div><div class="t"><b>' + MODN[s.mod] + '</b><span>' + (s.mod === 'L' ? s.parts.length + ' parts · ' + s.total + ' questions · ~30–40 min' : s.mod === 'R' ? s.passages.length + ' passages · ' + s.total + ' questions · 60 min' : s.mod === 'W' ? s.tasks.length + ' task' + (s.tasks.length > 1 ? 's' : '') + ' · 60 min' : '3 parts · 11–14 min') + '</span></div></div>').join('');
    U.$('#exam-body', X.el).innerHTML = '<div class="drill fade-up" style="max-width:720px"><div class="eyebrow">' + (ex.mode === 'full' ? 'Full-length mock test' : 'Section mock exam') + '</div><h1 class="page-title">' + U.esc(ex.title) + '</h1><p class="page-sub">Exam conditions: the timer runs, listening audio plays once, and answers are graded automatically when you submit. You can <b>Save & exit</b> at any time and resume later from exactly where you stopped.</p><div class="stack mt2">' + secs + '</div>' +
      '<div class="card mt2"><div class="card-title">Before you start</div><ul style="margin:0;padding-left:20px;color:var(--text-2)"><li>Use headphones for listening and a quiet room for speaking.</li><li>Speaking uses your microphone if your browser supports speech recognition (Chrome/Edge). Otherwise you can type your answers.</li><li>Spelling counts. Read the word limit for every question.</li></ul></div>' +
      '<div class="row mt2"><button class="btn btn-lime btn-lg" data-act="begin">Start ' + (ex.mode === 'full' ? 'full test' : 'mock exam') + ' <span class="arrow">→</span></button></div></div>';
  }

  function start() {
    X.st.started = true;
    renderBar();
    renderSection();
    clearInterval(X.timer);
    X.timer = setInterval(tick, 1000);
    save();
  }

  function tick() {
    if (!X || X.done) return;
    X.st.elapsed++;
    const i = X.st.secIdx;
    if (isExam() && X.st.timeLeft[i] != null) {
      X.st.timeLeft[i]--;
      if (X.st.timeLeft[i] === 300) UI.toast('5 minutes remaining', 'info');
      if (X.st.timeLeft[i] <= 0) { X.st.timeLeft[i] = 0; timeUp(); return; }
    }
    if (X.st.elapsed % 60 === 0) S.logMinutes(1);
    updateTimer();
    if (X.st.elapsed % 5 === 0) save();
  }
  function timeUp() {
    UI.toast("Time's up for " + MODN[sec().mod] + '!', 'bad');
    if (X.st.secIdx < X.exam.sections.length - 1) nextSection(true);
    else submit(true);
  }
  function updateTimer() {
    const t = U.$('#timer', X.el);
    if (!t) return;
    const i = X.st.secIdx;
    if (isExam() && X.st.timeLeft[i] != null) {
      t.textContent = U.fmtTime(X.st.timeLeft[i]);
      t.classList.toggle('low', X.st.timeLeft[i] <= 300);
    } else t.textContent = U.fmtTime(X.st.elapsed);
  }

  function renderBar() {
    const ex = X.exam;
    const steps = ex.sections.length > 1 ? '<div class="sec-steps">' + ex.sections.map((s, i) => '<span class="sec-step ' + (i === X.st.secIdx ? 'on' : i < X.st.secIdx ? 'done' : '') + '">' + s.mod + '</span>').join('') + '</div>' : '';
    const last = X.st.secIdx === ex.sections.length - 1;
    U.$('#exam-bar', X.el).innerHTML = '<div class="row" style="gap:14px"><a class="btn btn-icon btn-ghost" href="' + backRoute() + '" title="Save & exit" data-act="exit">' + U.icon('back') + '</a><div><h3>' + U.esc(ex.title) + '</h3><div class="sub">' + MODN[sec().mod] + (isExam() ? ' · exam mode' : ' · practice mode') + '</div></div></div>' + steps +
      '<div class="row" style="gap:10px"><span class="timer" id="timer" title="' + (isExam() ? 'Time remaining' : 'Time elapsed') + '">' + U.icon('clock') + '</span>' +
      '<button class="btn btn-sm btn-ghost hide-m" data-act="exit">Save & exit</button>' +
      (last ? '<button class="btn btn-sm btn-lime" data-act="submit">Submit</button>' : '<button class="btn btn-sm btn-lime" data-act="next-section">Finish ' + MODN[sec().mod] + ' →</button>') + '</div>';
    const t = U.$('#timer', X.el);
    t.innerHTML = '';
    updateTimer();
  }
  const backRoute = () => {
    const m = X.exam.id;
    if (/^LP/.test(m)) return '#/listening';
    if (/^RP/.test(m)) return '#/reading';
    if (/^WT/.test(m)) return '#/writing';
    if (/^SP/.test(m)) return '#/speaking';
    if (/^FT/.test(m)) return '#/mocks/F';
    return '#/mocks/' + m[0];
  };

  function renderSection() {
    const s = sec();
    const body = U.$('#exam-body', X.el);
    Object.values(X.tts).forEach((c) => c && c.stop && c.stop());
    X.tts = {};
    stopRec(true);
    RI.fx.setMode('exam');
    if (s.mod === 'L') body.innerHTML = renderListening(s);
    else if (s.mod === 'R') body.innerHTML = renderReading(s);
    else if (s.mod === 'W') body.innerHTML = renderWriting(s);
    else body.innerHTML = renderSpeaking(s);
    afterRender();
    window.scrollTo(0, 0);
  }
  function afterRender() {
    const s = sec();
    if (s.mod === 'L' || s.mod === 'R') { renderQnav(); U.$$('[data-q]', X.el).forEach(restoreInput); }
    if (s.mod === 'W') updateWC();
    if (s.mod === 'S') afterSpeakingRender();
  }

  // ======================================================================
  // questions (shared by Listening & Reading)
  // ======================================================================
  function gapInput(q) { return '<input class="gap-input" data-q="' + q.id + '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Answer ' + q.num + '" placeholder="' + q.num + '">'; }
  function withGap(text, q) {
    const t = U.esc(text);
    return t.includes('____') ? t.replace(/_{3,}/, gapInput(q)) : t + ' ' + gapInput(q);
  }
  function formRow(q) {
    // "Price per night: £____ per day" -> label "Price per night", value "£ [input] per day"
    const lab = q.label;
    const ci = lab.indexOf(':');
    const left = ci >= 0 ? lab.slice(0, ci) : (/_{3,}/.test(lab) ? '' : lab);
    let right = ci >= 0 ? lab.slice(ci + 1).trim() : (/_{3,}/.test(lab) ? lab : '');
    const val = /_{3,}/.test(right) ? right.split(/_{3,}/).map(U.esc).join(gapInput(q)) : U.esc(right) + (right ? ' ' : '') + gapInput(q);
    return '<div class="fr" id="q-' + q.id + '" data-qwrap="' + q.id + '"><span class="lab"><span class="qn" style="display:inline-grid;width:24px;height:24px;font-size:11px;margin-right:8px;vertical-align:middle">' + q.num + '</span>' + U.esc(left) + '</span><span>' + val + '</span></div>';
  }
  function qBlock(q, inner) { return '<div class="q" id="q-' + q.id + '" data-qwrap="' + q.id + '"><span class="qn">' + q.num + '</span><div>' + inner + '</div></div>'; }
  function groupHTML(g) {
    const nums = g.qs.length ? g.qs[0].num + (g.qs.length > 1 ? '–' + g.qs[g.qs.length - 1].num : '') : '';
    let h = '<div class="qgroup"><div class="qgroup-head"><b>Questions ' + nums + '</b><span>' + U.esc(g.instr || '') + '</span></div>';
    if ((g.type === 'form' || g.type === 'notes') && g.qs.every((q) => q.label != null)) {
      h += '<div class="form-card">' + (g.title ? '<div class="fh">' + U.esc(g.title) + '</div>' : '') + g.qs.map(formRow).join('') + '</div>';
    } else if (g.type === 'heading') {
      h += '<div class="heading-bank"><b style="color:var(--text);font-family:var(--font)">List of headings</b>' + g.options.map((o, i) => '<div><b>' + g.optionLabels[i] + '</b>' + U.esc(o) + '</div>').join('') + '</div>';
      h += g.qs.map((q) => qBlock(q, '<div class="qt">' + U.esc(q.prompt) + '</div><select class="select q-select" data-q="' + q.id + '"><option value="">Choose a heading…</option>' + q.options.map((o, i) => '<option value="' + i + '">' + q.optionLabels[i] + ' — ' + U.esc(o.length > 60 ? o.slice(0, 58) + '…' : o) + '</option>').join('') + '</select>')).join('');
    } else if (g.type === 'match') {
      h += '<div class="heading-bank">' + g.options.map((o, i) => '<div><b>' + String.fromCharCode(65 + i) + '</b>' + U.esc(o) + '</div>').join('') + '</div>';
      h += g.qs.map((q) => qBlock(q, '<div class="qt">' + U.esc(q.prompt) + '</div><select class="select q-select" data-q="' + q.id + '"><option value="">Choose…</option>' + g.options.map((o, i) => '<option value="' + i + '">' + String.fromCharCode(65 + i) + ' — ' + U.esc(o) + '</option>').join('') + '</select>')).join('');
    } else {
      h += g.qs.map((q) => {
        if (q.type === 'gap') return qBlock(q, '<div class="qt" style="margin:0">' + withGap(q.prompt || q.label, q) + '</div>');
        if (q.type === 'mcq') return qBlock(q, '<div class="qt">' + U.esc(q.prompt) + '</div><div class="q-opts">' + q.options.map((o, i) => '<label class="q-opt"><input type="radio" name="r' + q.id + '" value="' + i + '" data-q="' + q.id + '"><span><b>' + String.fromCharCode(65 + i) + '</b>&nbsp; ' + U.esc(o) + '</span></label>').join('') + '</div>');
        if (q.type === 'tfng') return qBlock(q, '<div class="qt">' + U.esc(q.prompt) + '</div><div class="tf-row">' + ['TRUE', 'FALSE', 'NOT GIVEN'].map((v) => '<button type="button" class="tf-btn" data-act="tf" data-q="' + q.id + '" data-v="' + v + '">' + v + '</button>').join('') + '</div>');
        return '';
      }).join('');
    }
    return h + '</div>';
  }
  function restoreInput(inp) {
    const id = inp.getAttribute('data-q');
    const v = X.st.answers[id];
    if (v == null || v === '') return;
    if (inp.classList.contains('tf-btn')) inp.classList.toggle('on', inp.getAttribute('data-v') === v);
    else if (inp.type === 'radio') { inp.checked = inp.value === String(v); inp.closest('.q-opt').classList.toggle('on', inp.checked); }
    else inp.value = v;
    markAnswered(id);
  }
  function markAnswered(id) {
    const has = X.st.answers[id] != null && String(X.st.answers[id]).trim() !== '';
    const w = U.$('[data-qwrap="' + id + '"]', X.el);
    if (w) w.classList.toggle('answered', has);
    const d = U.$('[data-jump="' + id + '"]', X.el);
    if (d) d.classList.toggle('a', has);
    const c = U.$('#qcount', X.el);
    if (c) { const qs = RI.results.allQs(sec()); c.textContent = qs.filter((q) => X.st.answers[q.id] != null && String(X.st.answers[q.id]).trim() !== '').length + '/' + qs.length; }
  }
  function renderQnav() {
    const qs = RI.results.allQs(sec());
    const nav = U.$('#qnav', X.el);
    nav.classList.remove('hidden');
    nav.innerHTML = '<div class="dots">' + qs.map((q) => '<button data-jump="' + q.id + '" title="Question ' + q.num + '">' + q.num + '</button>').join('') + '</div><span class="mono muted" id="qcount"></span>';
    qs.forEach((q) => markAnswered(q.id));
  }

  // ======================================================================
  // LISTENING
  // ======================================================================
  function renderListening(s) {
    const pi = Math.min(X.st.view.part || 0, s.parts.length - 1);
    const tabs = s.parts.length > 1 ? '<div class="tabs mb">' + s.parts.map((p, i) => '<button class="tab ' + (i === pi ? 'on' : '') + '" data-act="part" data-i="' + i + '">Part ' + (i + 1) + '</button>').join('') + '</div>' : '';
    return tabs + s.parts.map((p, i) => '<div class="lpart ' + (i === pi ? '' : 'hidden') + '" data-part="' + i + '">' + audioConsole(p, i) + p.groups.map(groupHTML).join('') + '</div>').join('');
  }
  function audioConsole(p, i) {
    const state = X.st.audio[i];
    const done = state === 'done';
    const canReplay = !isExam();
    return '<div class="audio-console" id="ac-' + i + '"><div class="row" style="flex-wrap:nowrap">' +
      '<button class="play-btn" data-act="play" data-i="' + i + '" ' + (done && !canReplay ? 'disabled' : '') + ' aria-label="Play recording">' + U.icon(done && canReplay ? 'replay' : 'play') + '</button>' +
      '<div style="flex:1;min-width:0"><b>' + (p.partNo ? 'Part ' + p.partNo + ': ' : '') + U.esc(p.title) + '</b><div class="muted" style="font-size:13.5px">' + U.esc(p.context || '') + '</div><div class="speaker-line" id="sl-' + i + '">' + (done ? 'Recording finished.' : state && state.pos ? 'Paused — press play to continue.' : 'Press play when you are ready. Read the questions first!') + '</div></div>' +
      '<div class="audio-eq hide-m">' + Array.from({ length: 24 }, (_, k) => '<i style="animation-delay:' + (k * 0.07).toFixed(2) + 's"></i>').join('') + '</div></div>' +
      '<div class="prog"><i id="pg-' + i + '" style="width:' + (done ? 100 : 0) + '%"></i></div>' +
      '<div class="audio-note">' + (isExam() ? '🎧 Exam mode: the recording plays <b>once</b>. You may pause and resume.' : '🎧 Practice mode: replay as often as you like.') + ' <button class="link" data-act="transcript" data-i="' + i + '" style="background:none">' + (isExam() ? '' : 'Show transcript') + '</button></div>' +
      '<div class="transcript-wrap hidden" id="tr-' + i + '"></div></div>';
  }
  function play(i) {
    const s = sec();
    const p = s.parts[i];
    const ac = U.$('#ac-' + i, X.el);
    const existing = X.tts[i];
    if (existing && existing.playing) { existing.pause(); ac.classList.remove('playing'); U.$('[data-act="play"][data-i="' + i + '"]', X.el).innerHTML = U.icon('play'); U.$('#sl-' + i, X.el).textContent = 'Paused.'; X.st.audio[i] = { pos: existing.idx }; save(); return; }
    if (existing && !existing.finished && !existing.stopped) { existing.resume(); ac.classList.add('playing'); U.$('[data-act="play"][data-i="' + i + '"]', X.el).innerHTML = U.icon('pause'); return; }
    if (X.st.audio[i] === 'done' && isExam()) return;
    // stop other parts
    Object.keys(X.tts).forEach((k) => { if (+k !== i && X.tts[k]) { X.tts[k].pause(); const a = U.$('#ac-' + k, X.el); if (a) a.classList.remove('playing'); } });
    const btn = U.$('[data-act="play"][data-i="' + i + '"]', X.el);
    btn.innerHTML = U.icon('pause');
    U.$('#sl-' + i, X.el).textContent = 'Loading voices…';
    RI.tts.ready().then(() => {
      if (!X) return;
      const ctl = RI.tts.play(p.lines, p.speakers, {
        onLine: (li) => { const ln = p.lines[li]; const sp = p.speakers[ln.s]; const el = U.$('#sl-' + i, X.el); if (el) el.innerHTML = '🔊 <b>' + U.esc((sp && sp.name) || '') + '</b> is speaking…'; },
        onProgress: (f) => { const el = U.$('#pg-' + i, X.el); if (el) el.style.width = (f * 100).toFixed(1) + '%'; if (X) { X.st.audio[i] = { pos: ctl.idx }; } },
        onEnd: () => { if (!X) return; X.st.audio[i] = 'done'; save(); ac.classList.remove('playing'); const el = U.$('#sl-' + i, X.el); if (el) el.textContent = 'Recording finished. Check your answers.'; btn.innerHTML = U.icon(isExam() ? 'check' : 'replay'); if (isExam()) btn.disabled = true; X.tts[i] = null; },
        onError: (why) => { if (!X) return; ac.classList.remove('playing'); btn.innerHTML = U.icon('play'); noAudio(i, why); X.tts[i] = null; },
      });
      const saved = X.st.audio[i];
      if (saved && saved.pos && saved !== 'done') ctl.idx = Math.min(saved.pos, ctl.total - 1);
      if (X.st.audio[i] === 'done' && !isExam()) ctl.idx = 0;
      X.tts[i] = ctl;
      ctl.start();
      ac.classList.add('playing');
    });
  }
  function noAudio(i, why) {
    const el = U.$('#sl-' + i, X.el);
    if (el) el.innerHTML = '<span style="color:var(--warn)">⚠️ ' + (why === 'unsupported' ? 'This browser does not support speech audio.' : 'No English voice is available on this device, so the recording cannot play.') + '</span> Try Chrome, Edge or Safari, or <button class="link" data-act="transcript" data-i="' + i + '" data-force="1" style="background:none">read the transcript instead</button>.';
  }
  function toggleTranscript(i, force) {
    const box = U.$('#tr-' + i, X.el);
    if (!box) return;
    if (isExam() && !force) return;
    const p = sec().parts[i];
    if (box.classList.contains('hidden')) {
      box.innerHTML = '<div class="card flat mt"><div class="card-title">Transcript' + (isExam() ? ' (audio unavailable fallback)' : '') + '</div><div class="transcript">' + p.lines.map((l) => '<div class="tl"><b>' + U.esc(((p.speakers[l.s] || {}).name || l.s).split(' (')[0]) + ':</b> ' + U.esc(l.t) + '</div>').join('') + '</div></div>';
      box.classList.remove('hidden');
      if (X.st.audio[i] !== 'done' && force) { X.st.audio[i] = 'done'; save(); }
    } else box.classList.add('hidden');
  }

  // ======================================================================
  // READING
  // ======================================================================
  function renderReading(s) {
    const pi = Math.min(X.st.view.passage || 0, s.passages.length - 1);
    const tabs = s.passages.length > 1 ? '<div class="tabs mb">' + s.passages.map((p, i) => '<button class="tab ' + (i === pi ? 'on' : '') + '" data-act="passage" data-i="' + i + '">Passage ' + (i + 1) + '</button>').join('') + '</div>' : '';
    return tabs + s.passages.map((p, i) => '<div class="rpass ' + (i === pi ? '' : 'hidden') + '" data-passage="' + i + '"><div class="split"><div class="pane card flat passage"><div class="eyebrow">' + U.esc(p.topic || 'Reading passage') + '</div><h2>' + U.esc(p.title) + '</h2>' + p.paras.map((pp) => '<p><span class="plabel">' + pp.label + '</span>' + U.esc(pp.text) + '</p>').join('') + '</div><div class="pane qpane">' + p.groups.map(groupHTML).join('') + '</div></div></div>').join('');
  }

  // ======================================================================
  // WRITING
  // ======================================================================
  function renderWriting(s) {
    const si = X.st.secIdx;
    const ti = Math.min(X.st.view.task || 0, s.tasks.length - 1);
    const tabs = s.tasks.length > 1 ? '<div class="tabs mb">' + s.tasks.map((t, i) => '<button class="tab ' + (i === ti ? 'on' : '') + '" data-act="task" data-i="' + i + '">Task ' + t.task + '</button>').join('') + '</div>' : '';
    return tabs + s.tasks.map((t, i) => '<div class="wtask ' + (i === ti ? '' : 'hidden') + '" data-task="' + i + '"><div class="split"><div class="pane"><div class="task-prompt"><div class="eyebrow">' + U.esc(t.title || 'Task ' + t.task) + ' · ' + (t.task === 1 ? '20' : '40') + ' minutes</div><div class="tp-text">' + U.esc(t.prompt) + '</div>' + (t.svg ? '<div class="chart-box">' + t.svg + '</div>' : '') + '</div>' +
      (isExam() ? '' : '<div class="card flat"><div class="card-title">Band 9 blueprint</div>' + blueprint(t) + '</div>') + '</div>' +
      '<div class="pane qpane"><div class="editor-wrap"><textarea class="editor" data-essay="' + si + ':' + i + '" placeholder="Start writing your ' + (t.task === 1 ? 'report' : 'essay') + ' here… (separate paragraphs with a blank line)" spellcheck="false">' + U.esc(X.st.essays[si + ':' + i] || '') + '</textarea></div>' +
      '<div class="wc"><span><b data-wc="' + si + ':' + i + '">0</b> words · minimum ' + t.min + '</span>' + (isExam() ? '<span>Feedback appears after you submit.</span>' : '<button class="btn btn-sm" data-act="check-writing" data-i="' + i + '">' + U.icon('spark') + ' Check my writing</button>') + '</div></div></div><div id="wfb-' + i + '" class="mt2"></div></div>').join('');
  }
  function blueprint(t) {
    if (t.task === 1) return '<ol style="margin:0;padding-left:20px;color:var(--text-2);font-size:14.5px"><li><b>Introduction</b>: paraphrase what the ' + (t.chartType === 'process' ? 'diagram' : 'chart') + ' shows.</li><li><b>Overview</b>: "Overall, …" — 2 key features (essential for 7+).</li><li><b>Body 1</b>: main details with figures.</li><li><b>Body 2</b>: comparisons and remaining details.</li></ol><p class="muted mt" style="font-size:13px">' + (t.chartType === 'process' ? 'Use the passive voice and sequencers: first, next, after that, finally.' : 'Use trend language: rose sharply, declined steadily, peaked at, remained stable.') + '</p>';
    const ty = { opinion: 'State your position clearly in the introduction and keep it consistent.', discuss: 'Discuss BOTH views in separate paragraphs, then give your own opinion.', advdis: 'Cover advantages and disadvantages, then judge which outweighs.', problem: 'One paragraph for causes/problems, one for solutions.', twopart: 'Answer BOTH questions directly, one per body paragraph.' }[t.type] || '';
    return '<ol style="margin:0;padding-left:20px;color:var(--text-2);font-size:14.5px"><li><b>Introduction</b>: paraphrase + thesis.</li><li><b>Body 1</b>: point → explanation → example.</li><li><b>Body 2</b>: point → explanation → example.</li><li><b>Conclusion</b>: restate your position.</li></ol><p class="muted mt" style="font-size:13px">' + ty + ' Aim for 260–300 words.</p>';
  }
  function updateWC() {
    U.$$('[data-essay]', X.el).forEach((ta) => {
      const k = ta.getAttribute('data-essay');
      const n = U.wordCount(ta.value);
      const b = U.$('[data-wc="' + k + '"]', X.el);
      if (b) { b.textContent = n; const ti = +k.split(':')[1]; const min = sec().tasks[ti].min; b.className = n >= min ? 'ok' : ''; }
    });
  }
  function checkWriting(i) {
    const s = sec();
    const t = s.tasks[i];
    const text = X.st.essays[X.st.secIdx + ':' + i] || '';
    const box = U.$('#wfb-' + i, X.el);
    if (U.wordCount(text) < 10) { box.innerHTML = '<div class="feedback no">Write at least a few sentences first — then I\'ll check grammar, vocabulary, structure and task response.</div>'; return; }
    box.innerHTML = '<div class="card flat"><div class="muted">Analysing… loading the spelling dictionary</div></div>';
    RI.wa.ensureDict().then(() => {
      if (!X) return;
      box.innerHTML = '<div class="row between mb"><h2 class="page-title" style="font-size:26px">Instant feedback</h2><span class="muted" style="font-size:13px">Edit your essay and check again as often as you like.</span></div>' + RI.results.writingReview(t, text, i);
      UI.animateRings(box);
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      S.addXP(5, 'Writing check');
    });
  }

  // ======================================================================
  // SPEAKING
  // ======================================================================
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function spKey(pi, qi) { return X.st.secIdx + ':' + pi + ':' + qi; }
  function renderSpeaking(s) {
    const pi = Math.min(X.st.view.sp || 0, s.parts.length - 1);
    const p = s.parts[pi];
    const tabs = '<div class="tabs mb">' + s.parts.map((pp, i) => '<button class="tab ' + (i === pi ? 'on' : '') + '" data-act="sp-part" data-i="' + i + '">Part ' + pp.part + '</button>').join('') + '</div>';
    const support = SR ? '<span class="badge good">🎙 Voice recognition available</span>' : '<span class="badge warn">⌨️ Voice recognition not supported here — type your answers</span>';
    let h = tabs + '<div class="row between mb">' + support + '<span class="muted" style="font-size:13px">Your answers are transcribed and analysed when you submit.</span></div>';
    if (p.part === 2) {
      const k = spKey(pi, 0);
      const a = X.st.speak[k] || {};
      h += '<div class="grid g2"><div><div class="cue-card"><h4>' + U.esc(p.cue.title) + '</h4><div>You should say:</div><ul>' + p.cue.points.map((x) => '<li>' + U.esc(x) + '</li>').join('') + '</ul><div>' + U.esc(p.cue.explain) + '</div></div>' +
        '<div class="card flat"><div class="card-title">Preparation notes (1 minute) <span class="timer" id="prep-t" style="font-size:14px;min-width:80px">01:00</span></div><textarea class="textarea" data-notes="' + k + '" placeholder="Write keywords for each bullet point…">' + U.esc(a.notes || '') + '</textarea><button class="btn btn-sm mt" data-act="prep">' + U.icon('clock') + ' Start 1-minute preparation</button></div></div>' +
        '<div>' + recorder(k, 'Talk for 1–2 minutes', 120) + '</div></div>';
    } else {
      const qi = Math.min(X.st.view.spq || 0, p.qs.length - 1);
      const k = spKey(pi, qi);
      h += '<div class="examiner"><div class="avatar-orb sm" style="--c1:#8b5cf6;--c2:#ff4fa3">E</div><div style="flex:1"><div class="muted" style="font-size:12.5px">Examiner · Part ' + p.part + ' · ' + U.esc(p.topic || '') + ' · question ' + (qi + 1) + ' of ' + p.qs.length + '</div><div class="q-text">' + U.esc(p.qs[qi]) + '</div></div><button class="btn btn-sm btn-ghost" data-act="say-q" title="Hear the question">' + U.icon('volume') + '</button></div>' +
        recorder(k, p.part === 1 ? 'Answer in 2–3 sentences (about 20–30 seconds)' : 'Give a developed answer (about 45–60 seconds)', p.part === 1 ? 45 : 90) +
        '<div class="row between mt"><button class="btn btn-ghost" data-act="sp-prev" ' + (qi === 0 ? 'disabled' : '') + '>' + U.icon('back') + ' Previous</button><div class="steps-dots" style="margin:0">' + p.qs.map((_, j) => '<i class="' + (j === qi ? 'on' : X.st.speak[spKey(pi, j)] && X.st.speak[spKey(pi, j)].text ? 'ok' : '') + '"></i>').join('') + '</div>' +
        (qi < p.qs.length - 1 ? '<button class="btn btn-lime" data-act="sp-next">Next question <span class="arrow">→</span></button>' : pi < sec().parts.length - 1 ? '<button class="btn btn-lime" data-act="sp-part" data-i="' + (pi + 1) + '">Go to Part ' + sec().parts[pi + 1].part + ' →</button>' : '<button class="btn btn-lime" data-act="submit">Finish & get feedback</button>') + '</div>';
    }
    return h;
  }
  function recorder(k, hint, maxS) {
    const a = X.st.speak[k] || {};
    return '<div class="card" data-rec="' + k + '"><div class="row" style="flex-wrap:nowrap;gap:18px"><button class="rec-btn" data-act="rec" data-k="' + k + '" data-max="' + maxS + '" aria-label="Record answer" ' + (SR ? '' : 'disabled style="opacity:.4"') + '>' + U.icon('mic') + '</button><div style="flex:1"><b id="rec-status">' + (SR ? 'Tap the microphone and speak' : 'Type your answer below') + '</b><div class="muted" style="font-size:13px">' + U.esc(hint) + '</div><div class="mono" id="rec-time" style="margin-top:4px">' + (a.seconds ? U.fmtTime(a.seconds) : '00:00') + '</div></div></div>' +
      '<textarea class="textarea transcript-box mt" data-speak="' + k + '" placeholder="' + (SR ? 'Your words appear here as you speak — you can also edit or type.' : 'Type what you would say…') + '">' + U.esc(a.text || '') + '</textarea><div class="muted" style="font-size:12.5px;margin-top:6px"><span data-swc="' + k + '">' + U.wordCount(a.text || '') + '</span> words</div></div>';
  }
  function afterSpeakingRender() {
    const s = sec();
    const p = s.parts[Math.min(X.st.view.sp || 0, s.parts.length - 1)];
    if (p.part !== 2 && !X.saidOnce) { X.saidOnce = {}; }
    if (p.part !== 2) {
      const qi = Math.min(X.st.view.spq || 0, p.qs.length - 1);
      const key = X.st.secIdx + ':' + X.st.view.sp + ':' + qi;
      if (!X.saidOnce[key] && RI.tts.available()) { X.saidOnce[key] = 1; RI.tts.ready().then(() => { if (X) RI.tts.say(p.qs[qi], { rate: 0.95 }); }); }
    }
  }
  function toggleRec(k, maxS) {
    if (X.rec && X.rec.k === k) { stopRec(); return; }
    stopRec();
    if (!SR) return;
    let r;
    try { r = new SR(); } catch (e) { UI.toast('Speech recognition unavailable', 'bad'); return; }
    RI.tts.stopAll();
    r.lang = 'en-GB'; r.continuous = true; r.interimResults = true;
    const ta = U.$('[data-speak="' + k + '"]', X.el);
    const base = ta.value ? ta.value.trim() + ' ' : '';
    const prev = X.st.speak[k] || {};
    const startSec = prev.seconds || 0;
    const t0 = Date.now();
    let finalText = '';
    const confs = prev.confs || [];
    X.rec = { r, k, t0, timer: setInterval(() => { const el = U.$('#rec-time', X.el); const sec2 = startSec + Math.round((Date.now() - t0) / 1000); if (el) el.textContent = U.fmtTime(sec2) + ' / ' + U.fmtTime(maxS); if (sec2 >= maxS) stopRec(); }, 500) };
    r.onresult = (ev) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) { finalText += res[0].transcript + ' '; if (res[0].confidence) confs.push(res[0].confidence); } else interim += res[0].transcript;
      }
      ta.value = (base + finalText + interim).replace(/\s+/g, ' ');
      X.st.speak[k] = Object.assign(X.st.speak[k] || {}, { text: (base + finalText).trim(), mode: 'voice', confs, confidence: confs.length ? U.avg(confs) : 0 });
      const w = U.$('[data-swc="' + k + '"]', X.el); if (w) w.textContent = U.wordCount(ta.value);
    };
    r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') UI.toast('Microphone permission denied — you can type your answer instead.', 'bad'); stopRec(); };
    r.onend = () => { if (X && X.rec && X.rec.r === r) stopRec(); };
    try { r.start(); } catch (e) { UI.toast('Could not start the microphone', 'bad'); X.rec = null; return; }
    const btn = U.$('[data-act="rec"][data-k="' + k + '"]', X.el);
    if (btn) btn.classList.add('on');
    const stEl = U.$('#rec-status', X.el); if (stEl) stEl.textContent = 'Listening… tap again to stop';
    X.rec.finish = () => { X.st.speak[k] = Object.assign(X.st.speak[k] || {}, { text: ta.value.trim(), seconds: startSec + Math.round((Date.now() - t0) / 1000), mode: 'voice', confs, confidence: confs.length ? U.avg(confs) : 0 }); save(); };
  }
  function stopRec(silent) {
    if (!X || !X.rec) return;
    const R = X.rec;
    X.rec = null;
    clearInterval(R.timer);
    try { R.r.stop(); } catch (e) { /* */ }
    if (R.finish) R.finish();
    if (silent) return;
    const btn = U.$('[data-act="rec"][data-k="' + R.k + '"]', X.el);
    if (btn) btn.classList.remove('on');
    const stEl = U.$('#rec-status', X.el); if (stEl) stEl.textContent = 'Recorded — tap to continue recording';
  }
  let prepTimer = null;
  function startPrep() {
    clearInterval(prepTimer);
    let left = 60;
    const el = U.$('#prep-t', X.el);
    prepTimer = setInterval(() => {
      left--;
      const e2 = U.$('#prep-t', X ? X.el : document);
      if (!X || !e2) { clearInterval(prepTimer); return; }
      e2.textContent = U.fmtTime(left);
      if (left <= 0) { clearInterval(prepTimer); UI.toast('Preparation time is over — start speaking!', 'info'); const k = spKey(X.st.view.sp, 0); const rb = U.$('[data-act="rec"]', X.el); if (SR && rb) toggleRec(k, 120); }
    }, 1000);
    if (el) el.textContent = '01:00';
  }

  // ======================================================================
  // events
  // ======================================================================
  function onInput(e) {
    const t = e.target;
    if (t.hasAttribute('data-q')) {
      const id = t.getAttribute('data-q');
      if (t.type === 'radio') { if (!t.checked) return; X.st.answers[id] = t.value; U.$$('[name="' + t.name + '"]', X.el).forEach((r) => r.closest('.q-opt').classList.toggle('on', r.checked)); }
      else X.st.answers[id] = t.value;
      markAnswered(id);
      save();
    } else if (t.hasAttribute('data-essay')) {
      X.st.essays[t.getAttribute('data-essay')] = t.value;
      updateWC();
      save();
    } else if (t.hasAttribute('data-speak')) {
      const k = t.getAttribute('data-speak');
      X.st.speak[k] = Object.assign(X.st.speak[k] || {}, { text: t.value, mode: (X.st.speak[k] && X.st.speak[k].mode === 'voice') ? 'voice' : 'typed' });
      if (!X.st.speak[k].seconds && X.st.speak[k].mode === 'typed') X.st.speak[k].seconds = 0;
      const w = U.$('[data-swc="' + k + '"]', X.el); if (w) w.textContent = U.wordCount(t.value);
      save();
    } else if (t.hasAttribute('data-notes')) {
      const k = t.getAttribute('data-notes');
      X.st.speak[k] = Object.assign(X.st.speak[k] || {}, { notes: t.value });
      save();
    }
  }
  function onClick(e) {
    const b = e.target.closest('[data-act],[data-jump]');
    if (!b || !X) return;
    if (b.hasAttribute('data-jump')) { jumpTo(b.getAttribute('data-jump')); return; }
    const act = b.getAttribute('data-act');
    const i = +b.getAttribute('data-i');
    switch (act) {
      case 'begin': start(); break;
      case 'exit': e.preventDefault(); saveNow(); UI.toast('Progress saved. Resume any time from your dashboard.', 'good'); location.hash = backRoute(); break;
      case 'submit': confirmSubmit(); break;
      case 'next-section': confirmNextSection(); break;
      case 'play': play(i); break;
      case 'transcript': toggleTranscript(i, b.hasAttribute('data-force')); break;
      case 'part': X.st.view.part = i; switchVisible('.lpart', 'data-part', i); setTabs(b); save(); break;
      case 'passage': X.st.view.passage = i; switchVisible('.rpass', 'data-passage', i); setTabs(b); window.scrollTo(0, 0); save(); break;
      case 'task': X.st.view.task = i; switchVisible('.wtask', 'data-task', i); setTabs(b); save(); break;
      case 'tf': { const id = b.getAttribute('data-q'); X.st.answers[id] = b.getAttribute('data-v'); U.$$('.tf-btn[data-q="' + id + '"]', X.el).forEach((x) => x.classList.toggle('on', x === b)); markAnswered(id); save(); break; }
      case 'check-writing': checkWriting(i); break;
      case 'sp-part': stopRec(); X.st.view.sp = i; X.st.view.spq = 0; U.$('#exam-body', X.el).innerHTML = renderSpeaking(sec()); afterRender(); save(); window.scrollTo(0, 0); break;
      case 'sp-next': stopRec(); X.st.view.spq = (X.st.view.spq || 0) + 1; U.$('#exam-body', X.el).innerHTML = renderSpeaking(sec()); afterRender(); save(); break;
      case 'sp-prev': stopRec(); X.st.view.spq = Math.max(0, (X.st.view.spq || 0) - 1); U.$('#exam-body', X.el).innerHTML = renderSpeaking(sec()); afterRender(); save(); break;
      case 'say-q': { const p = sec().parts[X.st.view.sp || 0]; RI.tts.ready().then(() => { if (!RI.tts.say(p.qs[X.st.view.spq || 0])) UI.toast('Speech audio is not available in this browser', 'bad'); }); break; }
      case 'rec': toggleRec(b.getAttribute('data-k'), +b.getAttribute('data-max') || 120); break;
      case 'prep': startPrep(); break;
    }
  }
  function setTabs(b) { U.$$('.tab', b.parentNode).forEach((t) => t.classList.toggle('on', t === b)); }
  function switchVisible(sel, attr, i) { U.$$(sel, X.el).forEach((el) => el.classList.toggle('hidden', +el.getAttribute(attr) !== i)); }
  function jumpTo(id) {
    const s = sec();
    if (s.mod === 'L') { const pi = s.parts.findIndex((p) => p.groups.some((g) => g.qs.some((q) => q.id === id))); if (pi !== (X.st.view.part || 0)) { const tb = U.$('[data-act="part"][data-i="' + pi + '"]', X.el); if (tb) tb.click(); } }
    if (s.mod === 'R') { const pi = s.passages.findIndex((p) => p.groups.some((g) => g.qs.some((q) => q.id === id))); if (pi !== (X.st.view.passage || 0)) { const tb = U.$('[data-act="passage"][data-i="' + pi + '"]', X.el); if (tb) tb.click(); } }
    const el = U.$('#q-' + id, X.el);
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); const inp = U.$('input,select', el); if (inp && inp.type !== 'radio') setTimeout(() => inp.focus({ preventScroll: true }), 350); }
  }

  function unanswered() {
    const s = sec();
    if (s.mod === 'L' || s.mod === 'R') return RI.results.allQs(s).filter((q) => X.st.answers[q.id] == null || String(X.st.answers[q.id]).trim() === '').length;
    if (s.mod === 'W') return s.tasks.filter((t, ti) => U.wordCount(X.st.essays[X.st.secIdx + ':' + ti] || '') < 20).length;
    return 0;
  }
  function confirmNextSection() {
    const n = unanswered();
    const msg = n ? 'You have <b>' + n + '</b> unanswered ' + (sec().mod === 'W' ? 'task(s)' : 'question(s)') + '. You cannot return to this section after moving on.' : 'You cannot return to this section after moving on.';
    UI.confirm('Finish ' + MODN[sec().mod] + '?', msg, 'Next section', 'Stay').then((y) => { if (y) nextSection(); });
  }
  function nextSection(auto) {
    stopRec(true);
    Object.values(X.tts).forEach((c) => c && c.stop && c.stop());
    X.st.secIdx++;
    X.st.view = { part: 0, passage: 0, task: 0, sp: 0, spq: 0 };
    renderBar();
    renderSection();
    save();
    if (!auto) UI.toast(MODN[sec().mod] + ' section started', 'info');
  }
  function confirmSubmit() {
    const n = unanswered();
    const msg = n ? 'You have <b>' + n + '</b> unanswered ' + (sec().mod === 'W' ? 'task(s)' : 'question(s)') + '. Unanswered questions score zero.' : 'Your answers will be graded automatically.';
    UI.confirm('Submit ' + (X.exam.mode === 'practice' ? 'your answers' : 'the exam') + '?', msg, 'Submit & see results', 'Keep working').then((y) => { if (y) submit(); });
  }
  function submit(auto) {
    if (!X || X.done) return;
    stopRec(true);
    clearInterval(X.timer);
    Object.values(X.tts).forEach((c) => c && c.stop && c.stop());
    const needsDict = X.exam.sections.some((s) => s.mod === 'W' || s.mod === 'S');
    const go = () => {
      if (!X) return;
      X.done = true;
      const { summary, detail } = RI.results.grade(X.exam, X.st);
      delete S.user.inProgress[X.exam.id];
      S.addAttempt(summary, detail);
      S.markExercise(X.exam.id, summary.score, { band: summary.band != null ? summary.band : summary.overall });
      const correct = Object.values(summary.raw).reduce((a, r) => a + r[0], 0);
      const xp = Math.min(400, correct * 2 + (X.exam.mode === 'full' ? 120 : X.exam.mode === 'mock' ? 40 : 10) + (summary.raw.L || summary.raw.R ? 0 : 20));
      S.addXP(xp, auto ? 'Time up — auto-submitted' : 'Completed');
      S.user.resume = null;
      S.save();
      location.hash = '#/result/' + summary.id;
    };
    if (needsDict) { U.$('#exam-body', X.el).innerHTML = '<div class="empty"><div class="big">⚙️</div><h2>Grading your answers…</h2><p class="muted">Checking grammar, vocabulary and structure.</p></div>'; RI.wa.ensureDict().then(go); }
    else go();
  }

  RI.runner = { isActive: () => !!X, save: saveNow };
  RI.pages = RI.pages || {};
  RI.pages.exam = { title: 'Exam', shell: false, auth: true, fx: 'exam', render, mount, unmount };
})();

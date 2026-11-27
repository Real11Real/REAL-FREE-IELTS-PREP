/* REAL IELTS — grading of a finished exam + the results page (band scores, mistake review, highlights). */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const S = RI.store;
  const G = RI.grade;
  const UI = RI.ui;
  const RS = (RI.results = {});
  const MODN = { L: 'Listening', R: 'Reading', W: 'Writing', S: 'Speaking' };

  const allQs = (sec) => (sec.mod === 'L' ? sec.parts.flatMap((p) => p.groups.flatMap((g) => g.qs)) : sec.mod === 'R' ? sec.passages.flatMap((p) => p.groups.flatMap((g) => g.qs)) : []);
  RS.allQs = allQs;

  // ---------- grading ----------
  RS.grade = (exam, state) => {
    const bands = {}, raw = {}, kinds = {}, qtypes = {}, detailW = {}, detailS = {};
    exam.sections.forEach((sec, si) => {
      if (sec.mod === 'L' || sec.mod === 'R') {
        let ok = 0;
        const qs = allQs(sec);
        qs.forEach((q) => {
          const r = G.check(q, state.answers[q.id]);
          if (r.ok) ok++;
          else kinds[r.kind] = (kinds[r.kind] || 0) + 1;
          const t = q.type;
          qtypes[t] = qtypes[t] || [0, 0];
          qtypes[t][1]++;
          if (!r.ok) qtypes[t][0]++;
        });
        raw[sec.mod] = [ok, qs.length];
        bands[sec.mod] = G.rawToBand(ok, qs.length, sec.mod);
      } else if (sec.mod === 'W') {
        const tb = {};
        sec.tasks.forEach((t, ti) => {
          const text = (state.essays[si + ':' + ti] || '').trim();
          const a = RI.wa.analyze(text, { task: t.task, prompt: t.question || t.prompt, keywords: t.keywords, min: t.min, process: t.process });
          tb[t.task] = a.band;
          detailW[si + ':' + ti] = { band: a.band, criteria: a.criteria, wc: a.wc };
        });
        bands.W = G.writingOverall(tb[1], tb[2]);
      } else if (sec.mod === 'S') {
        const answers = [];
        sec.parts.forEach((p, pi) => {
          if (p.part === 2) { const a = state.speak[si + ':' + pi + ':0'] || {}; answers.push({ part: 2, q: p.cue.title, text: a.text || '', seconds: a.seconds || 0, mode: a.mode, confidence: a.confidence }); }
          else p.qs.forEach((q, qi) => { const a = state.speak[si + ':' + pi + ':' + qi] || {}; answers.push({ part: p.part, q, text: a.text || '', seconds: a.seconds || 0, mode: a.mode, confidence: a.confidence }); });
        });
        const a = RI.sa.analyze(answers);
        bands.S = a.band;
        detailS[si] = { band: a.band, crit: a.crit };
      }
    });
    const mods = Object.keys(bands);
    const overall = exam.mode === 'full' ? G.overall(['L', 'R', 'W', 'S'].map((m) => bands[m])) : null;
    const band = mods.length === 1 ? bands[mods[0]] : overall;
    let score;
    if (raw.L && mods.length === 1) score = Math.round((raw.L[0] / raw.L[1]) * 100);
    else if (raw.R && mods.length === 1) score = Math.round((raw.R[0] / raw.R[1]) * 100);
    else score = band != null ? band : 0;
    const summary = {
      id: U.uid('a'), examId: exam.id, title: exam.title, mode: exam.mode, modules: exam.modules,
      startedAt: state.startedAt, finishedAt: Date.now(), duration: state.elapsed || 0,
      bands, raw, overall, band, kinds, qtypes, score,
    };
    const detail = { answers: state.answers, essays: state.essays, speak: state.speak, W: detailW, S: detailS };
    return { summary, detail };
  };

  // ---------- results page ----------
  const pct = (b) => U.clamp((b / 9) * 100, 0, 100).toFixed(1) + '%';
  function critBars(crit, names) {
    return Object.keys(crit).map((k) => '<div class="crit"><span class="name">' + names[k] + '</span><span class="val" style="color:' + UI.bandColor(crit[k]) + '">' + U.band(crit[k]) + '</span><div class="bar"><i data-w="' + pct(crit[k]) + '" style="--c:' + UI.bandColor(crit[k]) + '"></i></div></div>').join('');
  }
  function questionReview(q, ans) {
    const r = G.check(q, ans);
    const label = q.label != null ? q.label.replace('____', '___') : q.prompt;
    const ansHtml = r.ok
      ? '<span class="c">✓ ' + U.esc(G.userText(q, ans)) + '</span>'
      : '<span>Your answer: <s>' + U.esc(G.userText(q, ans)) + '</s></span><span class="c">Correct: ' + U.esc(G.answerText(q)) + (q.type === 'gap' && q.answer.length > 1 ? ' <span class="muted">(also: ' + U.esc(q.answer.slice(1, 4).join(', ')) + ')</span>' : '') + '</span>';
    return '<div class="review-q ' + (r.ok ? 'ok' : 'no') + '" id="rq-' + q.id + '"><div class="rq-top"><span class="qn">' + q.num + '</span><div><div>' + U.esc(label) + '</div>' +
      '<div class="ans">' + ansHtml + (r.ok ? '' : '<span class="badge ' + (r.kind === 'blank' ? 'warn' : 'bad') + '">' + G.KIND_LABEL[r.kind] + '</span>') + '</div>' +
      (!r.ok && r.tip ? '<div class="tip">💡 ' + U.esc(r.tip) + '</div>' : '') + '</div></div></div>';
  }
  RS.questionReview = questionReview;

  function markText(text, marks) {
    // marks: [{s, e, cls, tag}]
    marks.sort((a, b) => a.s - b.s);
    let out = '', pos = 0;
    for (const m of marks) {
      if (m.s < pos) continue;
      out += U.esc(text.slice(pos, m.s)) + '<mark class="' + m.cls + '"><mark class="qtag">' + m.tag + '</mark>' + U.esc(text.slice(m.s, m.e)) + '</mark>';
      pos = m.e;
    }
    return out + U.esc(text.slice(pos));
  }
  function findIdx(text, needle) {
    if (!needle) return -1;
    const lt = text.toLowerCase(), ln = String(needle).toLowerCase();
    let i = lt.indexOf(ln);
    if (i >= 0) return i;
    i = lt.indexOf(ln.replace(/^(a|an|the) /, ''));
    return i;
  }
  function transcriptHTML(part, answers) {
    const qs = part.groups.flatMap((g) => g.qs);
    const used = new Set();
    return '<div class="transcript">' + part.lines.map((l) => {
      const marks = [];
      for (const q of qs) {
        if (used.has(q.id)) continue;
        let ev = q.ev;
        if (q.type === 'match' || q.type === 'mcq') ev = q.ev || (q.type === 'match' ? q.prompt : null);
        if (!ev) continue;
        const i = findIdx(l.t, ev);
        if (i >= 0) { const ok = G.check(q, answers[q.id]).ok; marks.push({ s: i, e: i + String(ev).length, cls: ok ? 'ok' : 'no', tag: q.num }); used.add(q.id); }
      }
      const sp = part.speakers[l.s] || { name: l.s };
      return '<div class="tl"><b>' + U.esc(sp.name.split(' (')[0]) + ':</b>' + markText(l.t, marks) + '</div>';
    }).join('') + '</div>';
  }
  RS.transcriptHTML = transcriptHTML;

  function passageHTML(p, answers) {
    const qs = p.groups.flatMap((g) => g.qs);
    return '<div class="passage"><h2>' + U.esc(p.title) + '</h2>' + p.paras.map((para, pi) => {
      const marks = [];
      const tags = [];
      qs.forEach((q) => {
        if (q.para !== pi) return;
        const ok = G.check(q, answers[q.id]).ok;
        if (q.type === 'gap') { const i = findIdx(para.text, q.answer.find((a) => findIdx(para.text, a) >= 0) || q.answer[0]); if (i >= 0) { const a = q.answer.find((x) => findIdx(para.text, x) >= 0) || q.answer[0]; marks.push({ s: i, e: i + a.length, cls: ok ? 'ok' : 'no', tag: q.num }); return; } }
        tags.push('<span class="badge ' + (ok ? 'good' : 'bad') + '" title="Evidence for question ' + q.num + '">Q' + q.num + '</span>');
      });
      return '<p><span class="plabel">' + para.label + '</span>' + markText(para.text, marks) + (tags.length ? ' ' + tags.join(' ') : '') + '</p>';
    }).join('') + '</div>';
  }

  function writingReview(t, text, idx) {
    const a = RI.wa.analyze(text, { task: t.task, prompt: t.question || t.prompt, keywords: t.keywords, min: t.min, process: t.process });
    const issuesList = a.issues.length ? a.issues.slice(0, 60).map((i) => '<div class="issue-item"><div class="it-top"><span class="badge ' + (i.type === 'grammar' ? 'bad' : i.type === 'spelling' ? 'warn' : i.type === 'task' ? 'violet' : 'cyan') + '">' + RI.wa.TYPE_LABEL[i.type] + '</span><b>' + U.esc(i.msg) + '</b></div>' + (i.text ? '<div>“' + U.esc(i.text) + '” → <span class="fix">' + U.esc(i.fix) + '</span></div>' : '<div class="fix">' + U.esc(i.fix) + '</div>') + (i.tip ? '<div class="muted" style="font-size:13px;margin-top:4px">' + U.esc(i.tip) + '</div>' : '') + '</div>').join('') : '<div class="empty"><div class="big">🎉</div>No issues detected.</div>';
    return '<div class="grid g2">' +
      '<div class="card"><div class="card-title">Task ' + t.task + ' · estimated band <span style="color:' + UI.bandColor(a.band) + ';font-size:22px;font-family:var(--font-display)">' + U.band(a.band) + '</span></div>' + critBars(a.criteria, RI.wa.CRIT_NAMES) +
      '<div class="row mt" style="gap:8px"><span class="chip">' + a.wc + ' words</span><span class="chip">' + a.paragraphs + ' paragraphs</span><span class="chip">' + a.linkers.length + ' linkers</span><span class="chip">Lexical diversity ' + Math.round(a.lexDiv * 100) + '%</span><span class="chip">Complex sentences ' + Math.round(a.complexRatio * 100) + '%</span></div></div>' +
      '<div class="card"><div class="card-title">Coach Mira\'s action plan</div><div class="stack">' + a.tips.slice(0, 5).map((tp, i) => '<div class="tip-card"><span class="n">' + (i + 1) + '</span><span>' + U.esc(tp) + '</span></div>').join('') + '</div></div></div>' +
      '<div class="card mt"><div class="card-title">Your essay — mistakes highlighted <span class="legend"><span><i style="background:rgba(255,91,107,.5)"></i>Grammar</span><span><i style="background:rgba(255,154,60,.5)"></i>Spelling</span><span><i style="background:rgba(90,169,255,.5)"></i>Vocabulary/Style</span><span><i style="background:rgba(255,197,61,.5)"></i>Punctuation</span></span></div>' +
      (text ? '<div class="essay-view">' + RI.wa.highlight(text, a.issues) + '</div>' : '<div class="empty">No text was written for this task.</div>') + '</div>' +
      '<details class="acc mt" open><summary>Detected issues (' + a.issues.length + ')</summary><div class="acc-body"><div class="issue-list">' + issuesList + '</div></div></details>' +
      '<details class="acc"><summary>The task</summary><div class="acc-body"><div class="task-prompt"><div class="tp-text">' + U.esc(t.prompt) + '</div>' + (t.svg ? '<div class="chart-box">' + t.svg + '</div>' : '') + '</div></div></details>' + (idx != null ? '' : '');
  }
  RS.writingReview = writingReview;

  function speakingReview(sec, si, speak) {
    const answers = [];
    const blocks = sec.parts.map((p, pi) => {
      if (p.part === 2) {
        const a = speak[si + ':' + pi + ':0'] || {};
        answers.push({ part: 2, q: p.cue.title, text: a.text || '', seconds: a.seconds || 0, mode: a.mode, confidence: a.confidence });
        return '<details class="acc" open><summary>Part 2 · ' + U.esc(p.cue.title) + '</summary><div class="acc-body"><div class="essay-view">' + (a.text ? U.esc(a.text) : '<span class="muted">(no answer)</span>') + '</div><div class="muted mt">' + U.wordCount(a.text || '') + ' words' + (a.seconds ? ' · ' + U.fmtTime(a.seconds) : '') + (a.mode === 'voice' ? ' · 🎙 voice' : ' · ⌨️ typed') + '</div></div></details>';
      }
      return '<details class="acc"' + (pi === 0 ? ' open' : '') + '><summary>Part ' + p.part + ' · ' + U.esc(p.topic || '') + '</summary><div class="acc-body">' + p.qs.map((q, qi) => {
        const a = speak[si + ':' + pi + ':' + qi] || {};
        answers.push({ part: p.part, q, text: a.text || '', seconds: a.seconds || 0, mode: a.mode, confidence: a.confidence });
        return '<div class="review-q"><b>' + U.esc(q) + '</b><div class="mt" style="margin-top:6px">' + (a.text ? U.esc(a.text) : '<span class="muted">(no answer)</span>') + '</div><div class="muted" style="font-size:12.5px;margin-top:4px">' + U.wordCount(a.text || '') + ' words</div></div>';
      }).join('') + '</div></details>';
    });
    const an = RI.sa.analyze(answers);
    return '<div class="grid g2"><div class="card"><div class="card-title">Speaking · estimated band <span style="color:' + UI.bandColor(an.band) + ';font-size:22px;font-family:var(--font-display)">' + U.band(an.band) + '</span></div>' + critBars(an.crit, RI.sa.CRIT_NAMES) +
      '<div class="row mt" style="gap:8px"><span class="chip">' + an.wc + ' words</span>' + (an.wpm ? '<span class="chip">' + an.wpm + ' wpm</span>' : '') + '<span class="chip">' + an.fillers + ' fillers</span><span class="chip">' + an.discourse + ' discourse markers</span></div><p class="muted mt" style="font-size:13px">' + U.esc(an.Pnote) + '</p></div>' +
      '<div class="card"><div class="card-title">Coach Sam\'s action plan</div><div class="stack">' + an.tips.slice(0, 5).map((tp, i) => '<div class="tip-card"><span class="n">' + (i + 1) + '</span><span>' + U.esc(tp) + '</span></div>').join('') + '</div></div></div>' +
      (an.issues.length ? '<div class="card mt"><div class="card-title">Language to fix in your answers</div><div class="issue-list">' + an.issues.slice(0, 20).map((i) => '<div class="issue-item">“' + U.esc(i.text) + '” → <span class="fix">' + U.esc(i.fix) + '</span> <span class="muted">' + U.esc(i.msg) + '</span></div>').join('') + '</div></div>' : '') +
      '<div class="mt">' + blocks.join('') + '</div>';
  }

  RS.render = (ctx) => {
    const id = ctx.params[0];
    const sum = S.getAttempt(id);
    if (!sum) return '<div class="page"><div class="empty"><div class="big">🔍</div><h2>Result not found</h2><p>It may have been removed. <a class="link" href="#/dashboard">Back to dashboard</a></p></div></div>';
    const exam = RI.content.get(sum.examId);
    const det = S.user.attemptData[id] || { answers: {}, essays: {}, speak: {} };
    const band = sum.overall != null ? sum.overall : sum.band;
    const fb = RI.coach.feedback(sum);
    const mods = ['L', 'R', 'W', 'S'].filter((m) => sum.bands[m] != null);
    let html = '<div class="page">';
    html += '<div class="page-head"><div><div class="eyebrow">' + (sum.mode === 'full' ? 'Full mock test' : sum.mode === 'mock' ? 'Mock exam' : 'Practice') + ' · results</div><h1 class="page-title">' + U.esc(sum.title) + '</h1><p class="page-sub">Completed ' + U.fmtDate(sum.finishedAt) + (sum.duration ? ' · time ' + U.fmtTime(sum.duration) : '') + '</p></div>' +
      '<div class="row"><a class="btn btn-ghost" href="' + RI.content.routeOf(sum.examId) + '" data-act="retry">' + U.icon('replay') + ' Try again</a><a class="btn btn-lime" href="#/dashboard">Dashboard <span class="arrow">→</span></a></div></div>';
    html += '<div class="result-hero"><div class="result-band"><span>' + (sum.mode === 'full' ? 'Overall band' : 'Band score') + '</span><b data-count="' + (band != null ? band.toFixed(1) : '0.0') + '" style="color:' + UI.bandColor(band) + '">0.0</b><span>' + RI.grade.bandLabel(band) + '</span></div><div>' +
      '<div class="row" style="gap:14px;align-items:flex-start"><div class="avatar-orb sm" style="--c1:' + fb.coach.c1 + ';--c2:' + fb.coach.c2 + '">' + fb.coach.name[0] + '</div><div><b>' + fb.coach.name + ' · ' + fb.coach.role + '</b><div class="stack" style="gap:6px;margin-top:6px">' + fb.lines.map((l) => '<div>' + l + '</div>').join('') + '</div></div></div>' +
      (mods.length ? '<div class="mod-chips">' + mods.map((m) => '<div class="mod-chip"><b style="color:' + UI.bandColor(sum.bands[m]) + '">' + U.band(sum.bands[m]) + '</b><span>' + MODN[m] + (sum.raw[m] ? ' · ' + sum.raw[m][0] + '/' + sum.raw[m][1] + ' correct' : '') + '</span></div>').join('') + '</div>' : '') +
      '</div></div>';
    if (!exam) return html + '<p class="muted">Exam content unavailable.</p></div>';
    exam.sections.forEach((sec, si) => {
      html += '<h2 class="page-title mt2" style="font-size:28px;margin-bottom:14px">' + MODN[sec.mod] + ' review</h2>';
      if (sec.mod === 'L') {
        sec.parts.forEach((p, pi) => {
          const qs = p.groups.flatMap((g) => g.qs);
          const okN = qs.filter((q) => G.check(q, det.answers[q.id]).ok).length;
          html += '<details class="acc"' + (pi === 0 ? ' open' : '') + '><summary><span>' + (p.partNo ? 'Part ' + p.partNo + ' · ' : '') + U.esc(p.title) + '</span><span class="badge ' + (okN === qs.length ? 'good' : okN >= qs.length * 0.6 ? 'warn' : 'bad') + '">' + okN + '/' + qs.length + '</span></summary><div class="acc-body"><div class="grid g2"><div>' + qs.map((q) => questionReview(q, det.answers[q.id])).join('') + '</div><div class="card flat"><div class="card-title">Transcript · answers highlighted</div>' + transcriptHTML(p, det.answers) + '</div></div></div></details>';
        });
      } else if (sec.mod === 'R') {
        sec.passages.forEach((p, pi) => {
          const qs = p.groups.flatMap((g) => g.qs);
          const okN = qs.filter((q) => G.check(q, det.answers[q.id]).ok).length;
          html += '<details class="acc"' + (pi === 0 ? ' open' : '') + '><summary><span>Passage ' + (pi + 1) + ' · ' + U.esc(p.title) + '</span><span class="badge ' + (okN === qs.length ? 'good' : okN >= qs.length * 0.6 ? 'warn' : 'bad') + '">' + okN + '/' + qs.length + '</span></summary><div class="acc-body"><div class="grid g2"><div class="card flat">' + passageHTML(p, det.answers) + '</div><div>' + qs.map((q) => questionReview(q, det.answers[q.id])).join('') + '</div></div></div></details>';
        });
      } else if (sec.mod === 'W') {
        sec.tasks.forEach((t, ti) => { html += '<h3 class="mt" style="margin-bottom:12px">' + U.esc(t.title || 'Task ' + t.task) + '</h3>' + writingReview(t, (det.essays[si + ':' + ti] || '').trim(), ti); });
      } else if (sec.mod === 'S') html += speakingReview(sec, si, det.speak);
    });
    html += '<div class="row mt2" style="justify-content:center"><a class="btn btn-ghost" href="' + RI.content.routeOf(sum.examId) + '">' + U.icon('replay') + ' Retry</a><a class="btn" href="#/coach">Ask my coach</a><a class="btn btn-lime" href="#/dashboard">Next recommended task <span class="arrow">→</span></a></div>';
    return html + '</div>';
  };
  RS.mount = (el, ctx) => {
    UI.countUp(el);
    UI.animateRings(el);
    const a = U.$('[data-act="retry"]', el);
    if (a) a.addEventListener('click', () => { const sum = S.getAttempt(ctx.params[0]); if (sum) { delete S.user.inProgress[sum.examId]; S.save(); } });
    const sum = S.getAttempt(ctx.params[0]);
    if (sum && (sum.overall != null ? sum.overall : sum.band) >= 7 && RS._celebrated !== sum.id) { RS._celebrated = sum.id; UI.confetti(); }
  };
  RI.pages = RI.pages || {};
  RI.pages.result = { title: 'Results', shell: true, auth: true, nav: 'dashboard', render: RS.render, mount: RS.mount };
})();

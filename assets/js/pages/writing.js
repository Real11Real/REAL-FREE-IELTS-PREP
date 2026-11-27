/* REAL IELTS — Writing hub + interactive drills (Grammar Fix, Linking Words, Academic Style). */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const S = RI.store;
  const UI = RI.ui;
  const G = RI.grade;
  RI.pages = RI.pages || {};

  // ---------------- hub ----------------
  RI.pages.writing = {
    title: 'Writing', shell: true, auth: true,
    render: () => {
      const list = RI.content.writingList();
      return '<div class="page">' + RI.hub.hero({ rgb: '255,79,163', big: list.length, eyebrow: 'Writing studio · Coach Mira', title: 'Write like a<br>band 9 candidate', sub: 'Short drills fix the grammar and vocabulary mistakes that cost most marks. Full Task 1 and Task 2 practice comes with an instant checker that highlights every error and estimates your band for all four criteria.', extra: RI.hub.progressChips(list) }) +
        RI.hub.grid('writing', list, [['', 'All'], ['fix', 'Grammar Fix'], ['link', 'Linking Words'], ['formal', 'Academic Style'], ['t1', 'Task 1'], ['t2', 'Task 2']]) + '</div>';
    },
    mount: (el) => RI.hub.mount(el, 'writing', RI.content.writingList()),
  };

  // ---------------- drill player ----------------
  let D = null;
  function render(ctx) {
    const ex = RI.content.get(ctx.params[0]);
    if (!ex || !ex.drill) return '<div class="page"><div class="empty"><div class="big">🔍</div><h2>Drill not found</h2><a class="link" href="#/writing">Back to Writing</a></div></div>';
    const saved = S.user.inProgress[ex.id];
    D = { ex, idx: saved ? saved.idx : 0, res: saved ? saved.res : [], checked: false };
    return '<div class="page"><div class="page-head"><div><a class="muted" href="#/writing" style="font-size:14px">← Writing</a><h1 class="page-title mt">' + U.esc(ex.title) + '</h1><p class="page-sub">' + ({ fix: 'Each sentence contains one mistake. Edit the sentence to correct it, then check your answer.', link: 'Choose the linking word or phrase that best completes each sentence.', formal: 'Choose the most academic replacement for the highlighted informal phrase.' })[ex.kind] + '</p></div><span class="chip">' + ex.items.length + ' items · Coach Mira</span></div><div id="dbody"></div></div>';
  }
  function itemView() {
    const ex = D.ex;
    if (D.idx >= ex.items.length) return summaryView();
    const it = ex.items[D.idx];
    const dots = '<div class="steps-dots">' + ex.items.map((_, j) => '<i class="' + (j < D.idx ? (D.res[j] ? 'ok' : 'no') : j === D.idx ? 'on' : '') + '"></i>').join('') + '</div>';
    if (it.kind === 'fix') {
      return '<div class="drill">' + dots + '<div class="muted mono" style="font-size:12px;letter-spacing:.1em;margin-bottom:8px">ITEM ' + (D.idx + 1) + ' / ' + ex.items.length + ' · FIND & FIX THE MISTAKE</div><div class="drill-sentence">' + U.esc(it.wrong) + '</div>' +
        '<label class="field mt"><span>Your corrected sentence</span><textarea class="textarea" id="fix-in" style="min-height:90px" spellcheck="false">' + U.esc(it.wrong) + '</textarea></label><div class="row"><button class="btn btn-lime" data-act="check">Check</button><button class="btn btn-ghost" data-act="reveal">Show answer</button></div><div id="fb"></div></div>';
    }
    const sentence = it.kind === 'link' ? U.esc(it.sentence).replace('___', '<span class="badge lime" style="font-size:15px;padding:4px 14px">______</span>') : U.esc(it.sentence).replace(U.esc(it.target), '<mark>' + U.esc(it.target) + '</mark>');
    return '<div class="drill">' + dots + '<div class="muted mono" style="font-size:12px;letter-spacing:.1em;margin-bottom:8px">ITEM ' + (D.idx + 1) + ' / ' + ex.items.length + '</div><div class="drill-sentence">' + sentence + '</div><div class="quiz-opts">' + it.options.map((o, i) => '<button class="opt" data-act="opt" data-i="' + i + '"><span class="k">' + 'ABCD'[i] + '</span><span>' + U.esc(o) + '</span></button>').join('') + '</div><div id="fb"></div></div>';
  }
  function diffHTML(a, b) { return U.diffWords(a, b).map((p) => (p.t === 'same' ? U.esc(p.w) : p.t === 'del' ? '<span class="diff-del">' + U.esc(p.w) + '</span>' : '<span class="diff-ins">' + U.esc(p.w) + '</span>')).join(' '); }
  function feedback(el, ok, html) {
    U.$('#fb', el).innerHTML = '<div class="feedback ' + (ok ? 'ok' : 'no') + '">' + html + '<div class="row mt"><button class="btn btn-lime btn-sm" data-act="next">' + (D.idx + 1 < D.ex.items.length ? 'Next item →' : 'Finish →') + '</button></div></div>';
    const n = U.$('[data-act="next"]', el); if (n) n.focus();
  }
  function record(ok) {
    D.res[D.idx] = ok;
    D.checked = true;
    if (ok) S.addXP(3);
    S.user.inProgress[D.ex.id] = { v: 1, idx: D.idx + 1, res: D.res, savedAt: Date.now() };
    S.saveSoon();
  }
  function summaryView() {
    const ok = D.res.filter(Boolean).length, n = D.ex.items.length;
    const pct = Math.round((ok / n) * 100);
    delete S.user.inProgress[D.ex.id];
    if (!D.finished) { D.finished = true; S.markExercise(D.ex.id, pct); S.addXP(10, 'Drill complete'); S.user.resume = null; S.save(); }
    const list = RI.content.writingList();
    const i = list.findIndex((x) => x.id === D.ex.id);
    const next = list[i + 1];
    const wrong = D.ex.items.map((it, j) => [it, j]).filter(([, j]) => !D.res[j]);
    return '<div class="drill fade-up"><div class="center"><div style="font-size:60px">' + (pct === 100 ? '🏆' : pct >= 60 ? '👏' : '💪') + '</div><h2 class="page-title" style="font-size:36px">' + ok + ' / ' + n + ' correct</h2><p class="page-sub" style="margin:10px auto">' + (pct === 100 ? 'Flawless! These patterns are now part of your toolkit.' : 'Review the items below — these exact patterns appear in IELTS essays all the time.') + '</p></div>' +
      (wrong.length ? '<div class="card mt2"><div class="card-title">Review your mistakes</div>' + wrong.map(([it]) => '<div class="review-q no"><div>' + (it.kind === 'fix' ? '<s style="color:var(--bad)">' + U.esc(it.wrong) + '</s><div class="c" style="color:var(--good);font-weight:700;margin-top:4px">✓ ' + U.esc(it.answers[0]) + '</div>' : U.esc(it.sentence) + '<div style="color:var(--good);font-weight:700;margin-top:4px">✓ ' + U.esc(it.options[it.answer]) + '</div>') + '<div class="tip">💡 ' + U.esc(it.why) + '</div></div></div>').join('') + '</div>' : '') +
      '<div class="row mt2" style="justify-content:center"><button class="btn btn-ghost" data-act="restart">' + U.icon('replay') + ' Retry</button>' + (next ? '<a class="btn btn-lime" href="' + RI.content.routeOf(next.id) + '">Next: ' + U.esc(next.title) + ' <span class="arrow">→</span></a>' : '<a class="btn btn-lime" href="#/writing">Back to Writing</a>') + '</div></div>';
  }
  function mount(el) {
    if (!D) return;
    const body = U.$('#dbody', el);
    const draw = () => { D.checked = false; body.innerHTML = itemView(); const ta = U.$('#fix-in', el); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } };
    draw();
    S.setResume('#/drill/' + D.ex.id, D.ex.title);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || !D) return;
      const act = b.getAttribute('data-act');
      const it = D.ex.items[D.idx];
      if (act === 'check' && !D.checked) {
        const v = U.$('#fix-in', el).value;
        if (G.sameSentence(v, it.wrong)) { UI.toast('Edit the sentence to fix the mistake first', 'info'); return; }
        const ok = it.answers.some((a) => G.sameSentence(v, a));
        const best = it.answers.reduce((p, a) => (U.levenshteinSimilar(G.sentenceKey(a), G.sentenceKey(v)) > U.levenshteinSimilar(G.sentenceKey(p), G.sentenceKey(v)) ? a : p), it.answers[0]);
        record(ok);
        feedback(el, ok, '<b>' + (ok ? '✓ Correct!' : '✗ Not quite.') + '</b> <span class="badge ' + (ok ? 'good' : 'bad') + '">' + U.esc(it.cat) + '</span><div class="mt" style="margin-top:10px">' + (ok ? '' : '<div class="muted" style="font-size:13px">Your version vs. the correct sentence:</div><div style="margin:6px 0 10px">' + diffHTML(v, best) + '</div>') + '<b>Correct:</b> ' + U.esc(it.answers[0]) + (it.answers.length > 1 ? '<div class="muted" style="font-size:13px">Also accepted: ' + U.esc(it.answers.slice(1).join(' / ')) + '</div>' : '') + '</div><div class="tip" style="margin-top:10px">💡 ' + U.esc(it.why) + '</div>');
      } else if (act === 'reveal' && !D.checked) {
        record(false);
        feedback(el, false, '<b>Answer:</b> ' + U.esc(it.answers[0]) + '<div style="margin:8px 0">' + diffHTML(it.wrong, it.answers[0]) + '</div><div class="tip">💡 ' + U.esc(it.why) + '</div>');
      } else if (act === 'opt' && !D.checked) {
        const i = +b.getAttribute('data-i');
        U.$$('.opt', el).forEach((o, j) => { o.disabled = true; if (j === it.answer) o.classList.add('right'); else if (j === i) o.classList.add('wrong'); });
        const ok = i === it.answer;
        record(ok);
        feedback(el, ok, '<b>' + (ok ? '✓ Correct!' : '✗ The answer is "' + U.esc(it.options[it.answer]) + '".') + '</b><div class="tip" style="margin-top:8px">💡 ' + U.esc(it.why) + '</div>');
      } else if (act === 'next') { D.idx++; draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      else if (act === 'restart') { D = { ex: D.ex, idx: 0, res: [], checked: false }; delete S.user.inProgress[D.ex.id]; draw(); }
    });
    el.addEventListener('keydown', (e) => { if (e.target.id === 'fix-in' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); const c = U.$('[data-act="check"]', el); if (c && !D.checked) c.click(); else { const n = U.$('[data-act="next"]', el); if (n) n.click(); } } });
  }
  RI.pages.drill = { title: 'Writing drill', shell: true, auth: true, nav: 'writing', render, mount, unmount: () => { D = null; } };
})();

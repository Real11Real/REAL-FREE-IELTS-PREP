/* REAL IELTS — grading: answer checking with mistake diagnosis, band conversion tables. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const G = (RI.grade = {});

  // Raw score (out of 40) -> band. Typical published conversion tables.
  const LISTENING = [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1]];
  const READING = [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1]];
  G.rawToBand = (raw, total, mod) => {
    if (!total) return null;
    const r40 = Math.round((raw * 40) / total);
    const tbl = mod === 'R' ? READING : LISTENING;
    for (const [min, b] of tbl) if (r40 >= min) return b;
    return 0;
  };
  // IELTS overall: mean of four, rounded to nearest half band (.25 -> .5, .75 -> next whole)
  G.overall = (bands) => {
    const v = bands.filter((b) => b != null && !isNaN(b));
    if (!v.length) return null;
    const avg = U.avg(v);
    const fl = Math.floor(avg), f = avg - fl;
    return f < 0.25 ? fl : f < 0.75 ? fl + 0.5 : fl + 1;
  };
  G.half = (x) => Math.round(x * 2) / 2;
  G.bandLabel = (b) => (b == null ? '' : b >= 9 ? 'Expert user' : b >= 8 ? 'Very good user' : b >= 7 ? 'Good user' : b >= 6 ? 'Competent user' : b >= 5 ? 'Modest user' : b >= 4 ? 'Limited user' : b >= 3 ? 'Extremely limited user' : 'Keep practising');
  G.writingOverall = (t1, t2) => {
    if (t1 == null && t2 == null) return null;
    if (t1 == null) return G.half(t2);
    if (t2 == null) return G.half(t1);
    return G.half((t1 + 2 * t2) / 3);
  };

  const TIPS = {
    blank: 'Never leave a blank — there is no penalty for a wrong guess. Write your best guess before the next section starts.',
    spelling: 'Spelling counts: a misspelt answer scores zero. Keep a list of words you misspell and practise them (e.g. accommodation, environment, government, necessary).',
    plural: 'Check singular vs plural. Look at the words around the gap (e.g. "two ___", "a ___") and listen for the final -s.',
    limit: 'You went over the word limit. With "NO MORE THAN TWO WORDS", three words is marked wrong even if the key word is there.',
    number: 'Numbers are a favourite trap: speakers often correct themselves ("fifteen… sorry, fifty"). Write the final number you hear, and double-check teens vs tens.',
    wrong: 'Underline keywords before the audio/passage and predict the type of answer (a number? a place? a noun?). The answer usually follows a paraphrase of the question words.',
    tfng_false: 'You chose NOT GIVEN/TRUE but the text contradicts the statement → FALSE. Look for opposite meanings (always/never, increase/decrease, more/less).',
    tfng_ng: 'If the passage says nothing about the claim, the answer is NOT GIVEN. Don\'t use your own knowledge — only what the writer states.',
    tfng_true: 'The statement is a paraphrase of the passage, so it is TRUE. Match meaning, not identical words.',
    mcq: 'Distractors often repeat words from the text. Eliminate options one by one and pick the one that matches the meaning of the whole sentence.',
    heading: 'Choose the heading that summarises the main idea of the WHOLE paragraph, not a detail. Read the first and last sentences carefully.',
    match: 'Scan for the names/items first, then read around them carefully. Options can be used once only unless told otherwise.',
  };
  G.TIPS = TIPS;

  // Check a gap-fill answer. accepted: array of strings. limit: max words (number) or 0.
  G.checkGap = (user, accepted, limit) => {
    const raw = String(user == null ? '' : user).trim();
    if (!raw) return { ok: false, kind: 'blank', tip: TIPS.blank };
    const n = U.norm(raw);
    const acc = (Array.isArray(accepted) ? accepted : [accepted]).map((a) => U.norm(a));
    const digits = (s) => s.replace(/[^0-9]/g, '');
    const mostlyDigits = (s) => digits(s).length >= 5 && digits(s).length >= s.replace(/\s/g, '').length * 0.6;
    const noMer = (s) => s.replace(/\s*(am|pm|o'?clock|oclock)$/, '').trim();
    const exact = acc.some((a) => a === n || (mostlyDigits(a) && digits(a) === digits(n)) || a.replace(/\s/g, '') === n.replace(/\s/g, '') || (/\d/.test(a) && noMer(a) === noMer(n) && noMer(n) !== ''));
    const wc = raw.split(/\s+/).filter((t) => /[a-z0-9]/i.test(t)).length;
    if (exact) {
      if (limit && wc > limit) return { ok: false, kind: 'limit', tip: TIPS.limit };
      return { ok: true, kind: 'correct' };
    }
    if (limit && wc > limit && acc.some((a) => n.includes(a))) return { ok: false, kind: 'limit', tip: TIPS.limit };
    for (const a of acc) {
      if (a + 's' === n || a === n + 's' || a + 'es' === n || a === n + 'es' || a.replace(/y$/, 'ies') === n || n.replace(/y$/, 'ies') === a) return { ok: false, kind: 'plural', tip: TIPS.plural };
    }
    const isNum = (s) => /^[\d:%\s]+$/.test(s);
    if (acc.some((a) => isNum(a)) && isNum(n)) return { ok: false, kind: 'number', tip: TIPS.number };
    for (const a of acc) {
      if (a.length >= 4 && !isNum(a)) {
        const d = U.lev(a, n);
        if (d > 0 && d <= Math.max(1, Math.floor(a.length / 4))) return { ok: false, kind: 'spelling', tip: TIPS.spelling };
      }
    }
    return { ok: false, kind: 'wrong', tip: TIPS.wrong };
  };

  // Generic checker for a question object (see content.js for shapes)
  G.check = (q, ans) => {
    switch (q.type) {
      case 'gap':
        return G.checkGap(ans, q.answer, q.limit);
      case 'mcq':
      case 'match':
      case 'heading': {
        if (ans == null || ans === '') return { ok: false, kind: 'blank', tip: TIPS.blank };
        const ok = String(ans) === String(q.answer);
        return ok ? { ok: true, kind: 'correct' } : { ok: false, kind: 'wrong', tip: TIPS[q.type === 'mcq' ? 'mcq' : q.type] };
      }
      case 'tfng': {
        if (!ans) return { ok: false, kind: 'blank', tip: TIPS.blank };
        if (ans === q.answer) return { ok: true, kind: 'correct' };
        const tip = q.answer === 'FALSE' || q.answer === 'NO' ? TIPS.tfng_false : q.answer === 'NOT GIVEN' ? TIPS.tfng_ng : TIPS.tfng_true;
        return { ok: false, kind: 'wrong', tip };
      }
      default:
        return { ok: false, kind: 'wrong', tip: '' };
    }
  };
  // Strict-ish sentence comparison for grammar drills: case- and article-sensitive,
  // ignores spacing, curly quotes and the final full stop.
  G.sentenceKey = (s) => String(s || '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim().replace(/[.!?]+$/, '');
  G.sameSentence = (a, b) => G.sentenceKey(a) === G.sentenceKey(b);
  G.answerText = (q) => {
    if (q.type === 'gap') return (Array.isArray(q.answer) ? q.answer[0] : q.answer);
    if (q.type === 'mcq') return String.fromCharCode(65 + +q.answer) + ' — ' + q.options[+q.answer];
    if (q.type === 'match' || q.type === 'heading') { const o = q.options || []; return (q.optionLabels ? q.optionLabels[+q.answer] + ' — ' : '') + (o[+q.answer] || ''); }
    return q.answer;
  };
  G.userText = (q, ans) => {
    if (ans == null || ans === '') return '(blank)';
    if (q.type === 'mcq') return String.fromCharCode(65 + +ans) + ' — ' + (q.options[+ans] || '');
    if (q.type === 'match' || q.type === 'heading') return (q.optionLabels ? q.optionLabels[+ans] + ' — ' : '') + ((q.options || [])[+ans] || '');
    return String(ans);
  };
  G.KIND_LABEL = { correct: 'Correct', blank: 'Left blank', spelling: 'Spelling error', plural: 'Singular/plural error', limit: 'Word limit exceeded', number: 'Wrong number', wrong: 'Incorrect' };
})();

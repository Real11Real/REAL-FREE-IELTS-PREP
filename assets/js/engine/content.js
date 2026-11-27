/* REAL IELTS — content catalogue & exam builder.
 * Every exercise/exam is addressed by an ID and rebuilt deterministically:
 *   Practice: LP-n (listening), RP-n (reading), WT1-n / WT2-n (writing tasks), WD-fix|link|formal-n (writing drills), SP1-n / SP2-n (speaking)
 *   Mocks:    LM-n, RM-n, WM-n, SM-n  (n = 1..50)      Full tests: FT-n (n = 1..30) */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const D = RI.data;
  const CT = (RI.content = {});
  const cache = new Map();
  const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'];
  const LET = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  CT.MOCKS = 50;
  CT.FULL = 30;

  // ---------------- counts ----------------
  const nLect = () => D.lectures.length, nDisc = () => D.discussions.length;
  const LP = { p1: 48, p2: 24, dict: 12 };
  CT.listeningCount = () => LP.p1 + LP.p2 + nDisc() + nLect() + LP.dict;
  CT.readingCount = () => D.reading.length;
  const setsOf = (arr) => Math.ceil(arr.length / 5);
  CT.writingCounts = () => ({ fix: setsOf(D.writing.fix), link: setsOf(D.writing.link), formal: setsOf(D.writing.formal), t1: 30, t2: 60 });
  CT.writingCount = () => { const c = CT.writingCounts(); return c.fix + c.link + c.formal + c.t1 + c.t2; };
  CT.speakingCount = () => D.speaking.p1.length + D.speaking.p2.length;

  // ---------------- converters ----------------
  function lecturePart(L, r, opts) {
    opts = opts || {};
    let notes = L.n.map((x, i) => ({ x, i }));
    if (opts.notes && opts.notes < notes.length) notes = r.sample(notes, opts.notes).sort((a, b) => a.i - b.i);
    const mcs = (opts.mc == null ? L.mc : r.sample(L.mc, opts.mc)).map((m) => shuffleMcq(m[0], m[1], m[2], r));
    return {
      kind: 'p4', title: L.t, context: 'You will hear part of a lecture by ' + L.name + ' about ' + L.t.toLowerCase() + '.',
      speakers: { A: { name: L.name, g: L.sp } }, lines: L.s.map((t) => ({ s: 'A', t })),
      groups: [
        { type: 'notes', title: L.t, instr: 'Complete the notes below. Write NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer.', qs: notes.map(({ x }) => ({ type: 'gap', prompt: x[0], answer: x[1].split('|'), limit: 2, ev: x[1].split('|')[0] })) },
        { type: 'mcq', instr: 'Choose the correct letter, A, B or C.', qs: mcs },
      ],
    };
  }
  function shuffleMcq(prompt, options, ans, r, ev) {
    const idx = r ? r.shuffle(options.map((_, i) => i)) : options.map((_, i) => i);
    return { type: 'mcq', prompt, options: idx.map((i) => options[i]), answer: idx.indexOf(ans), ev: ev || options[ans] };
  }
  function discussionPart(Dd, r, opts) {
    opts = opts || {};
    const sp = {};
    for (const k in Dd.sp) sp[k] = { name: Dd.sp[k][0], g: Dd.sp[k][1] };
    let mcs = Dd.mc.map((m, i) => ({ m, i }));
    if (opts.mc && opts.mc < mcs.length) mcs = r.sample(mcs, opts.mc).sort((a, b) => a.i - b.i);
    const names = Object.values(sp).map((s) => s.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
    return {
      kind: 'p3', title: Dd.t, context: 'You will hear ' + names + ' discussing: ' + Dd.t.toLowerCase() + '.',
      speakers: sp, lines: Dd.d.map(([s, t]) => ({ s, t })),
      groups: [
        { type: 'mcq', instr: 'Choose the correct letter, A, B or C.', qs: mcs.map(({ m }) => shuffleMcq(m[0], m[1], m[2], r)) },
        { type: 'match', instr: Dd.m.q + ' Choose the correct letter from the box.', options: Dd.m.o, qs: Dd.m.i.map(([item, a]) => ({ type: 'match', prompt: item, answer: a, ev: item })) },
      ],
    };
  }
  function passageBlock(P, r, target) {
    // target: total questions for this passage (undefined = all)
    const heads = r.shuffle(P.h.concat(P.xh || []));
    let tf = P.tf.map((x) => ({ k: 'tf', x })), gp = P.g.map((x) => ({ k: 'g', x })), mc = P.mc.map((x) => ({ k: 'mc', x }));
    if (target) {
      let extra = P.h.length + tf.length + gp.length + mc.length - target;
      while (extra > 0) {
        const pools = [tf, gp, mc].filter((p) => p.length > (p === mc ? 0 : 2));
        const p = r.pick(pools);
        p.splice(r.int(0, p.length - 1), 1);
        extra--;
      }
    }
    const groups = [];
    groups.push({ type: 'heading', instr: 'The passage has ' + P.p.length + ' paragraphs, A–' + LET[P.p.length - 1] + '. Choose the correct heading for each paragraph from the list of headings.', options: heads, optionLabels: ROMAN.slice(0, heads.length),
      qs: P.h.map((h, i) => ({ type: 'heading', prompt: 'Paragraph ' + LET[i], answer: heads.indexOf(h), options: heads, optionLabels: ROMAN.slice(0, heads.length), para: i })) });
    if (tf.length) groups.push({ type: 'tfng', instr: 'Do the following statements agree with the information given in the passage? Choose TRUE, FALSE or NOT GIVEN.', qs: tf.map(({ x }) => ({ type: 'tfng', prompt: x[0], answer: { T: 'TRUE', F: 'FALSE', NG: 'NOT GIVEN' }[x[1]], para: x[2] == null ? -1 : x[2] })) });
    if (gp.length) groups.push({ type: 'gapgroup', instr: 'Complete the sentences below. Choose NO MORE THAN TWO WORDS from the passage for each answer.', qs: gp.map(({ x }) => ({ type: 'gap', prompt: x[0], answer: x[1].split('|'), limit: 2, para: x[2], ev: x[1].split('|')[0] })) });
    if (mc.length) groups.push({ type: 'mcq', instr: 'Choose the correct letter, A, B, C or D.', qs: mc.map(({ x }) => Object.assign(shuffleMcq(x[0], x[1], x[2], r), { para: x[3] })) });
    return { title: P.t, topic: P.topic, paras: P.p.map((t, i) => ({ label: LET[i], text: t })), groups };
  }
  function speakingPart1(topicIdx, n, r) {
    const [topic, qs] = D.speaking.p1[topicIdx % D.speaking.p1.length];
    return { part: 1, topic, qs: (n && n < qs.length ? r.sample(qs, n) : qs).slice() };
  }
  function speakingPart23(idx) {
    const c = D.speaking.p2[idx % D.speaking.p2.length];
    return [{ part: 2, cue: { title: c[0], points: c[1], explain: c[2] }, prep: 60, talk: 120 }, { part: 3, topic: c[0].replace(/^Describe /, '').replace(/\.$/, ''), qs: c[3].slice() }];
  }
  function task2(idx) {
    const [type, prompt] = D.writing.task2[idx % D.writing.task2.length];
    return { task: 2, type, title: 'Task 2 · ' + ({ opinion: 'Opinion essay', discuss: 'Discussion essay', advdis: 'Advantages & disadvantages', problem: 'Problem & solution', twopart: 'Two-part question' })[type], prompt: prompt + '\n\nGive reasons for your answer and include any relevant examples from your own knowledge or experience.\n\nWrite at least 250 words.', question: prompt, min: 250 };
  }

  function number(exam) {
    exam.sections.forEach((sec, si) => {
      let n = 0;
      const each = (groups) => groups.forEach((g) => g.qs.forEach((q) => {
        n++; q.num = n; q.id = si + '-' + n;
        if (q.type === 'match' && !q.options) { q.options = g.options; q.optionLabels = g.options.map((_, i) => LET[i]); }
      }));
      if (sec.parts && sec.mod === 'L') sec.parts.forEach((p) => each(p.groups));
      if (sec.passages) sec.passages.forEach((p) => each(p.groups));
      sec.total = n;
    });
    return exam;
  }

  // ---------------- builders ----------------
  function listeningPractice(n) {
    let i = n - 1;
    let part;
    if (i < LP.p1) part = RI.lgen.part1(i % 12, Math.floor(i / 12));
    else if ((i -= LP.p1) < LP.p2) part = RI.lgen.part2(i % 8, Math.floor(i / 8));
    else if ((i -= LP.p2) < nDisc()) part = discussionPart(D.discussions[i], U.rng('LPd' + i));
    else if ((i -= nDisc()) < nLect()) part = lecturePart(D.lectures[i], U.rng('LPl' + i));
    else part = RI.lgen.dictation((i -= nLect()) + 1);
    return { title: 'Listening ' + n + ': ' + part.title, mode: 'practice', modules: ['L'], sections: [{ mod: 'L', time: 0, parts: [part] }] };
  }
  function listeningSection(k, salt) {
    const r = U.rng('L' + salt + k);
    const off = salt === 'FT' ? 5 : 0;
    const p1 = RI.lgen.part1((k - 1 + off) % 12, 100 + k + (salt === 'FT' ? 500 : 0));
    const p2 = RI.lgen.part2((k - 1 + off * 3) % 8, 200 + k + (salt === 'FT' ? 500 : 0));
    const p3 = discussionPart(D.discussions[(k - 1 + (salt === 'FT' ? 7 : 0)) % nDisc()], r, { mc: D.discussions[(k - 1 + (salt === 'FT' ? 7 : 0)) % nDisc()].m.i.length >= 4 ? 6 : 6 });
    const p4 = lecturePart(D.lectures[((k - 1) * 7 + (salt === 'FT' ? 11 : 3)) % nLect()], r, { notes: 8, mc: 2 });
    return { mod: 'L', time: 40 * 60, parts: [p1, p2, p3, p4].map((p, i) => Object.assign(p, { partNo: i + 1 })) };
  }
  function readingSection(k, salt) {
    const r = U.rng('R' + salt + k);
    const N = D.reading.length;
    const ids = salt === 'FT' ? [(k * 5) % N, (k * 5 + 13) % N, (k * 5 + 26) % N] : [(k - 1) % N, (k - 1 + 12) % N, (k - 1 + 24) % N];
    return { mod: 'R', time: 60 * 60, passages: ids.map((id, i) => passageBlock(D.reading[id], r, [13, 13, 14][i])) };
  }
  function writingSection(k, salt) {
    const t1 = RI.charts.task1(k + (salt === 'FT' ? 2000 : 1000), salt);
    const t2 = task2(salt === 'FT' ? 20 + k - 1 : 60 + k - 1);
    return { mod: 'W', time: 60 * 60, tasks: [Object.assign(t1, { title: 'Task 1 · ' + U.cap(t1.chartType === 'process' ? 'Process diagram' : t1.chartType + (t1.chartType === 'pie' ? ' charts' : t1.chartType === 'table' ? '' : t1.chartType === 'bar' ? ' chart' : ' graph')) }), t2] };
  }
  function speakingSection(k, salt) {
    const r = U.rng('S' + salt + k);
    const a = salt === 'FT' ? (k * 3) % 40 : (k - 1) % 40, b = salt === 'FT' ? (k * 3 + 20) % 40 : (k + 19) % 40;
    const p1a = speakingPart1(a, 4, r), p1b = speakingPart1(b, 3, r);
    const p1 = { part: 1, topic: p1a.topic + ' & ' + p1b.topic, qs: p1a.qs.concat(p1b.qs) };
    return { mod: 'S', parts: [p1].concat(speakingPart23(salt === 'FT' ? k * 2 + 7 : k - 1)) };
  }

  CT.get = (id) => {
    if (cache.has(id)) return cache.get(id);
    let m = /^(LP|RP|WT1|WT2|SP1|SP2|LM|RM|WM|SM|FT)-(\d+)$/.exec(id);
    let exam = null;
    if (m) {
      const k = +m[2];
      switch (m[1]) {
        case 'LP': if (k >= 1 && k <= CT.listeningCount()) exam = listeningPractice(k); break;
        case 'RP': if (k >= 1 && k <= CT.readingCount()) { const P = D.reading[k - 1]; exam = { title: 'Reading ' + k + ': ' + P.t, mode: 'practice', modules: ['R'], sections: [{ mod: 'R', time: 20 * 60, passages: [passageBlock(P, U.rng('RP' + k))] }] }; } break;
        case 'WT1': if (k >= 1 && k <= 30) { const t = RI.charts.task1(k - 1, 'P'); exam = { title: 'Writing Task 1 · ' + t.title, mode: 'practice', modules: ['W'], sections: [{ mod: 'W', time: 20 * 60, tasks: [t] }] }; } break;
        case 'WT2': if (k >= 1 && k <= 60) { const t = task2(k - 1); exam = { title: 'Writing ' + t.title, mode: 'practice', modules: ['W'], sections: [{ mod: 'W', time: 40 * 60, tasks: [t] }] }; } break;
        case 'SP1': if (k >= 1 && k <= D.speaking.p1.length) { const p = speakingPart1(k - 1); exam = { title: 'Speaking Part 1 · ' + p.topic, mode: 'practice', modules: ['S'], sections: [{ mod: 'S', parts: [p] }] }; } break;
        case 'SP2': if (k >= 1 && k <= D.speaking.p2.length) { const ps = speakingPart23(k - 1); exam = { title: 'Speaking Part 2 & 3 · ' + ps[0].cue.title.replace(/^Describe /, '').replace(/\.$/, ''), mode: 'practice', modules: ['S'], sections: [{ mod: 'S', parts: ps }] }; } break;
        case 'LM': if (k >= 1 && k <= CT.MOCKS) exam = { title: 'Listening Mock ' + k, mode: 'mock', modules: ['L'], sections: [listeningSection(k, 'M')] }; break;
        case 'RM': if (k >= 1 && k <= CT.MOCKS) exam = { title: 'Reading Mock ' + k, mode: 'mock', modules: ['R'], sections: [readingSection(k, 'M')] }; break;
        case 'WM': if (k >= 1 && k <= CT.MOCKS) exam = { title: 'Writing Mock ' + k, mode: 'mock', modules: ['W'], sections: [writingSection(k, 'M')] }; break;
        case 'SM': if (k >= 1 && k <= CT.MOCKS) exam = { title: 'Speaking Mock ' + k, mode: 'mock', modules: ['S'], sections: [speakingSection(k, 'M')] }; break;
        case 'FT': if (k >= 1 && k <= CT.FULL) exam = { title: 'Full Mock Test ' + k, mode: 'full', modules: ['L', 'R', 'W', 'S'], sections: [listeningSection(k, 'FT'), readingSection(k, 'FT'), writingSection(k, 'FT'), speakingSection(k, 'FT')] }; break;
      }
    } else if ((m = /^WD-(fix|link|formal)-(\d+)$/.exec(id))) {
      const kind = m[1], k = +m[2];
      const all = D.writing[kind];
      const slice = all.slice((k - 1) * 5, k * 5);
      if (slice.length) {
        const r = U.rng(id);
        const items = slice.map((it, i) => {
          if (kind === 'fix') return { kind, wrong: it[0], answers: it[1].split('|'), cat: it[2], why: it[3], n: (k - 1) * 5 + i + 1 };
          if (kind === 'link') { const order = r.shuffle(it[1].map((_, j) => j)); return { kind, sentence: it[0], options: order.map((j) => it[1][j]), answer: order.indexOf(0), why: it[2] }; }
          const order = r.shuffle(it[2].map((_, j) => j));
          return { kind, sentence: it[0], target: it[1], options: order.map((j) => it[2][j]), answer: order.indexOf(0), why: it[3] };
        });
        const names = { fix: 'Grammar Fix', link: 'Linking Words', formal: 'Academic Style' };
        exam = { title: names[kind] + ' ' + k, mode: 'practice', modules: ['W'], drill: true, kind, items, sections: [] };
      }
    }
    if (!exam) return null;
    exam.id = id;
    number(exam);
    cache.set(id, exam);
    return exam;
  };

  // ---------------- catalogues for hub pages ----------------
  CT.listeningList = () => {
    const out = [];
    let n = 0;
    for (let i = 0; i < LP.p1; i++) out.push({ id: 'LP-' + ++n, cat: 'p1', title: RI.lgen.p1Name(i % 12) + (i >= 12 ? ' ' + (Math.floor(i / 12) + 1) : ''), sub: 'Part 1 · Form completion', mins: 6 });
    for (let i = 0; i < LP.p2; i++) out.push({ id: 'LP-' + ++n, cat: 'p2', title: RI.lgen.p2Name(i % 8) + (i >= 8 ? ' ' + (Math.floor(i / 8) + 1) : ''), sub: 'Part 2 · Monologue', mins: 6 });
    D.discussions.forEach((d) => out.push({ id: 'LP-' + ++n, cat: 'p3', title: d.t, sub: 'Part 3 · Academic discussion', mins: 7 }));
    D.lectures.forEach((l) => out.push({ id: 'LP-' + ++n, cat: 'p4', title: l.t, sub: 'Part 4 · Lecture', mins: 7 }));
    for (let i = 0; i < LP.dict; i++) out.push({ id: 'LP-' + ++n, cat: 'dict', title: 'Dictation drill ' + (i + 1), sub: 'Numbers · names · spelling', mins: 3 });
    return out;
  };
  CT.readingList = () => D.reading.map((p, i) => ({ id: 'RP-' + (i + 1), cat: 'passage', title: p.t, sub: p.topic + ' · ' + (p.h.length + p.tf.length + p.g.length + p.mc.length) + ' questions', mins: 20 }));
  CT.writingList = () => {
    const c = CT.writingCounts();
    const out = [];
    for (let k = 1; k <= c.fix; k++) out.push({ id: 'WD-fix-' + k, cat: 'fix', title: 'Grammar Fix ' + k, sub: D.writing.fix.slice((k - 1) * 5, k * 5).map((x) => x[2]).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3).join(' · '), mins: 4 });
    for (let k = 1; k <= c.link; k++) out.push({ id: 'WD-link-' + k, cat: 'link', title: 'Linking Words ' + k, sub: 'Cohesion · connectors', mins: 3 });
    for (let k = 1; k <= c.formal; k++) out.push({ id: 'WD-formal-' + k, cat: 'formal', title: 'Academic Style ' + k, sub: 'Formal vocabulary', mins: 3 });
    for (let k = 1; k <= c.t1; k++) { const t = RI.charts.task1(k - 1, 'P'); out.push({ id: 'WT1-' + k, cat: 't1', title: U.cap(t.chartType === 'process' ? 'Process' : t.chartType) + ': ' + t.title.replace(/^[^:]+: /, ''), sub: 'Task 1 · 20 min · 150+ words', mins: 20 }); }
    for (let k = 1; k <= c.t2; k++) { const t = task2(k - 1); out.push({ id: 'WT2-' + k, cat: 't2', title: t.question.length > 90 ? t.question.slice(0, 88).replace(/\s\S*$/, '') + '…' : t.question, sub: t.title, mins: 40 }); }
    return out;
  };
  CT.speakingList = () => D.speaking.p1.map((p, i) => ({ id: 'SP1-' + (i + 1), cat: 'p1', title: p[0], sub: 'Part 1 · ' + p[1].length + ' questions', mins: 4 }))
    .concat(D.speaking.p2.map((p, i) => ({ id: 'SP2-' + (i + 1), cat: 'p2', title: p[0].replace(/^Describe /, '').replace(/\.$/, ''), sub: 'Part 2 cue card + Part 3', mins: 8 })));
  CT.mockList = (mod) => Array.from({ length: CT.MOCKS }, (_, i) => ({ id: mod + 'M-' + (i + 1), title: { L: 'Listening', R: 'Reading', W: 'Writing', S: 'Speaking' }[mod] + ' Mock ' + (i + 1), n: i + 1 }));
  CT.fullList = () => Array.from({ length: CT.FULL }, (_, i) => ({ id: 'FT-' + (i + 1), title: 'Full Mock Test ' + (i + 1), n: i + 1 }));
  CT.moduleOf = (id) => {
    if (/^(LP|LM)/.test(id)) return 'L';
    if (/^(RP|RM)/.test(id)) return 'R';
    if (/^(WT|WD|WM)/.test(id)) return 'W';
    if (/^(SP|SM)/.test(id)) return 'S';
    if (/^FT/.test(id)) return 'F';
    return 'V';
  };
  CT.routeOf = (id) => (/^WD-/.test(id) ? '#/drill/' + id : '#/exam/' + id);
})();

#!/usr/bin/env node
/* Validates all REAL IELTS content: counts, answer integrity, determinism, grading sanity.
 * Run: node tests/validate-content.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');

function loadApp() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const ctx = { console, setTimeout, clearTimeout, Math, Date, JSON, performance: { now: () => Date.now() } };
  ctx.window = ctx;
  ctx.document = { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, body: { classList: { contains: () => false } } };
  ctx.navigator = {};
  ctx.localStorage = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } };
  ctx.matchMedia = () => ({ matches: false });
  ctx.addEventListener = () => {};
  vm.createContext(ctx);
  // load only non-page scripts (pages need a real DOM)
  for (const s of scripts) {
    if (/\/pages\/|app\.js|exam-runner|results\.js/.test(s)) continue;
    vm.runInContext(fs.readFileSync(path.join(ROOT, s), 'utf8'), ctx, { filename: s });
  }
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/data/spell-dict.js'), 'utf8'), ctx);
  return ctx.RI;
}

const RI = loadApp();
const U = RI.util;
let errors = 0, warnings = 0;
const err = (m) => { errors++; if (errors < 80) console.log('  ✗ ' + m); };
const warn = (m) => { warnings++; if (warnings < 30) console.log('  ! ' + m); };
const ok = (m) => console.log('  ✓ ' + m);
const contains = (hay, needle) => U.norm(hay).includes(U.norm(needle)) || hay.toLowerCase().includes(String(needle).toLowerCase());

console.log('\n== Counts ==');
const vocab = RI.data.vocab.length;
(vocab >= 1000 ? ok : err)('Vocabulary words: ' + vocab + ' (need 1,000–10,000)');
const wc = RI.content.writingCount();
(wc >= 100 ? ok : err)('Writing practice exercises: ' + wc + ' (need 100+) ' + JSON.stringify(RI.content.writingCounts()));
const lc = RI.content.listeningCount();
(lc >= 100 ? ok : err)('Listening practice exercises: ' + lc + ' (need 100+)');
ok('Reading practice passages: ' + RI.content.readingCount());
ok('Speaking practice sets: ' + RI.content.speakingCount());
ok('Section mocks per module: ' + RI.content.MOCKS + ' × 4 modules; full tests: ' + RI.content.FULL);
if (RI.content.MOCKS < 50) err('need 50 mocks per module');
if (RI.content.FULL < 30) err('need 30 full tests');

function checkListeningPart(p, where) {
  const text = p.lines.map((l) => l.t).join(' \n ');
  if (!p.lines.length) err(where + ' has no lines');
  for (const l of p.lines) if (!p.speakers[l.s]) err(where + ' line speaker ' + l.s + ' not defined');
  for (const g of p.groups) {
    if (!g.qs.length) err(where + ' empty group ' + g.type);
    for (const q of g.qs) {
      if (q.type === 'gap') {
        if (!q.answer || !q.answer.length || q.answer.some((a) => !String(a).trim())) err(where + ' Q' + q.num + ' empty answer');
        const found = q.answer.some((a) => contains(text, a)) || (q.ev && contains(text, q.ev));
        if (!found) err(where + ' Q' + q.num + ' answer "' + q.answer[0] + '" not in transcript');
        // self-check: the first accepted answer must grade as correct
        const res = RI.grade.checkGap(q.answer[0], q.answer, q.limit);
        if (!res.ok) err(where + ' Q' + q.num + ' first answer "' + q.answer[0] + '" graded ' + res.kind);
        if (q.ev && !contains(text, q.ev)) warn(where + ' Q' + q.num + ' evidence "' + q.ev + '" not found for highlight');
      } else if (q.type === 'mcq') {
        if (!(q.answer >= 0 && q.answer < q.options.length)) err(where + ' Q' + q.num + ' bad mcq answer');
        if (new Set(q.options).size !== q.options.length) err(where + ' Q' + q.num + ' duplicate options');
      } else if (q.type === 'match') {
        const opts = g.options;
        if (!(q.answer >= 0 && q.answer < opts.length)) err(where + ' Q' + q.num + ' bad match answer');
      }
    }
  }
}
function checkReadingPassage(p, where) {
  for (const g of p.groups) for (const q of g.qs) {
    if (q.type === 'gap') {
      const para = p.paras[q.para];
      if (!para) { err(where + ' Q' + q.num + ' bad para'); continue; }
      if (!q.answer.some((a) => para.text.toLowerCase().includes(a.toLowerCase()))) err(where + ' "' + q.prompt + '" answer "' + q.answer[0] + '" not in paragraph ' + para.label);
      if (!q.prompt.includes('____')) err(where + ' gap prompt missing ____');
      const res = RI.grade.checkGap(q.answer[0], q.answer, q.limit);
      if (!res.ok) err(where + ' Q' + q.num + ' first answer graded ' + res.kind);
    } else if (q.type === 'tfng') {
      if (!['TRUE', 'FALSE', 'NOT GIVEN'].includes(q.answer)) err(where + ' bad tfng ' + q.answer);
      if (q.answer !== 'NOT GIVEN' && !(q.para >= 0 && q.para < p.paras.length)) err(where + ' tfng missing para for "' + q.prompt + '"');
    } else if (q.type === 'heading' || q.type === 'mcq') {
      if (!(q.answer >= 0 && q.answer < q.options.length)) err(where + ' bad ' + q.type + ' answer');
    }
  }
}

console.log('\n== Raw data integrity ==');
RI.data.reading.forEach((P, i) => {
  if (P.p.length !== P.h.length) err('reading ' + i + ' "' + P.t + '" headings ' + P.h.length + ' vs paragraphs ' + P.p.length);
  const words = U.wordCount(P.p.join(' '));
  if (words < 250) warn('reading ' + P.t + ' short: ' + words + ' words');
  const tfKinds = new Set(P.tf.map((x) => x[1]));
  if (tfKinds.size < 2) warn('reading ' + P.t + ' TFNG not varied');
});
ok('Reading passages: ' + RI.data.reading.length + ' (avg ' + Math.round(U.avg(RI.data.reading.map((P) => U.wordCount(P.p.join(' '))))) + ' words)');
RI.data.lectures.forEach((L) => { const t = L.s.join(' '); L.n.forEach((n) => { if (!n[1].split('|').some((a) => contains(t, a))) err('lecture "' + L.t + '" answer "' + n[1] + '" missing'); if (!n[0].includes('____')) err('lecture note missing ____: ' + n[0]); }); L.mc.forEach((m) => { if (m[2] >= m[1].length) err('lecture mc idx'); }); });
RI.data.discussions.forEach((Dd) => { Dd.mc.forEach((m) => { if (m[2] >= m[1].length) err('disc mc idx ' + Dd.t); }); Dd.m.i.forEach(([it, a]) => { if (a >= Dd.m.o.length) err('disc match idx ' + Dd.t + ' ' + it); }); Dd.d.forEach(([s]) => { if (!Dd.sp[s]) err('disc ' + Dd.t + ' unknown speaker ' + s); }); });
ok('Lectures: ' + RI.data.lectures.length + ', discussions: ' + RI.data.discussions.length);
RI.data.writing.fix.forEach((f, i) => { if (f.length !== 4) err('fix item ' + i + ' malformed'); if (f[1].split('|').some((a) => RI.grade.sameSentence(a, f[0]))) err('fix item ' + i + ' correct equals wrong: ' + f[0]); });
RI.data.writing.link.forEach((f, i) => { if (f[1].length !== 4 || !f[0].includes('___')) err('link item ' + i + ' malformed'); });
RI.data.writing.formal.forEach((f, i) => { if (f[2].length !== 4 || !f[0].includes(f[1])) err('formal item ' + i + ' target not in sentence: ' + f[1]); });
ok('Writing drills: fix ' + RI.data.writing.fix.length + ', link ' + RI.data.writing.link.length + ', formal ' + RI.data.writing.formal.length + ', task2 prompts ' + RI.data.writing.task2.length);

console.log('\n== Build every exercise and exam ==');
let built = 0, qTotal = 0;
const listIds = [].concat(RI.content.listeningList(), RI.content.readingList(), RI.content.writingList(), RI.content.speakingList()).map((x) => x.id);
const mockIds = [].concat(...['L', 'R', 'W', 'S'].map((m) => RI.content.mockList(m).map((x) => x.id)), RI.content.fullList().map((x) => x.id));
const seen = new Set();
for (const id of listIds.concat(mockIds)) {
  if (seen.has(id)) err('duplicate id ' + id);
  seen.add(id);
  let ex;
  try { ex = RI.content.get(id); } catch (e) { err(id + ' threw: ' + e.message); continue; }
  if (!ex) { err(id + ' returned null'); continue; }
  built++;
  if (ex.drill) { if (ex.items.length < 1) err(id + ' empty drill'); ex.items.forEach((it) => { if ((it.kind === 'link' || it.kind === 'formal') && !(it.answer >= 0)) err(id + ' drill answer'); }); continue; }
  ex.sections.forEach((sec, si) => {
    const where = id + ' §' + si;
    if (sec.mod === 'L') { sec.parts.forEach((p, pi) => checkListeningPart(p, where + ' part ' + (pi + 1))); qTotal += sec.total; if (/^(LM|FT)/.test(id) && (sec.total < 36 || sec.total > 40)) err(where + ' listening total ' + sec.total); }
    if (sec.mod === 'R') { sec.passages.forEach((p, pi) => checkReadingPassage(p, where + ' passage ' + (pi + 1))); qTotal += sec.total; if (/^(RM|FT)/.test(id) && sec.total !== 40) err(where + ' reading total ' + sec.total); }
    if (sec.mod === 'W') sec.tasks.forEach((t) => { if (!t.prompt || t.prompt.length < 40) err(where + ' bad writing prompt'); if (t.task === 1 && !/<svg/.test(t.svg)) err(where + ' task1 missing svg'); if (t.task === 1 && /NaN|undefined/.test(t.svg)) err(where + ' task1 svg has NaN/undefined'); });
    if (sec.mod === 'S') sec.parts.forEach((p) => { if (p.part === 2 && (!p.cue || p.cue.points.length < 3)) err(where + ' bad cue card'); if (p.part !== 2 && (!p.qs || !p.qs.length)) err(where + ' speaking part without questions'); });
  });
  // determinism
  const again = JSON.stringify(RI.content.get(id));
  if (again !== JSON.stringify(ex)) err(id + ' not deterministic (cache)');
}
ok('Built ' + built + ' exercises/exams, ' + qTotal + ' auto-graded questions');
// determinism across fresh builds: compare to a new VM
const RI2 = loadApp();
for (const id of ['LP-1', 'LP-30', 'LP-60', 'LM-7', 'RM-12', 'WM-3', 'FT-9', 'WT1-14']) {
  if (JSON.stringify(RI2.content.get(id)) !== JSON.stringify(RI.content.get(id))) err(id + ' differs between fresh builds');
}
ok('Exams are deterministic across reloads');

console.log('\n== Grader sanity ==');
const G = RI.grade;
const cases = [
  ['Thornton', ['Thornton'], 2, true, 'correct'], ['thornton ', ['Thornton'], 2, true, 'correct'], ['Thorton', ['Thornton'], 2, false, 'spelling'],
  ['15 march', ['15 March', 'March 15'], 2, true, 'correct'], ['March 15th', ['15 March', 'March 15'], 2, true, 'correct'], ['£110', ['110', '£110'], 2, true, 'correct'],
  ['07946 512 338', ['07946 512 338', '07946512338'], 0, true, 'correct'], ['07946512338', ['07946 512 338'], 0, true, 'correct'], ['7:30 pm', ['7.30', '7:30'], 2, true, 'correct'],
  ['seventy', ['70'], 2, true, 'correct'], ['corridor', ['corridors'], 2, false, 'plural'], ['the big office building', ['office'], 2, false, 'limit'],
  ['', ['x'], 2, false, 'blank'], ['50', ['15'], 2, false, 'number'], ['banana', ['office'], 2, false, 'wrong'], ['one hundred', ['one hundred', '100', 'a hundred'], 2, true, 'correct'],
];
for (const [u, a, l, eok, ek] of cases) { const r = G.checkGap(u, a, l); if (r.ok !== eok || r.kind !== ek) err('checkGap("' + u + '") => ' + r.kind + ' expected ' + ek); }
const bandCases = [[40, 40, 'L', 9], [30, 40, 'L', 7], [23, 40, 'R', 6], [0, 40, 'L', 0], [36, 38, 'L', 8.5]];
for (const [raw, tot, mod, b] of bandCases) { const got = G.rawToBand(raw, tot, mod); if (got !== b) err('rawToBand ' + raw + '/' + tot + ' ' + mod + ' = ' + got + ' expected ' + b); }
if (G.overall([7.5, 7, 6, 6.5]) !== 7) err('overall rounding 6.75 -> 7');
if (G.overall([6.5, 6.5, 6, 6]) !== 6.5) err('overall rounding 6.25 -> 6.5');
if (G.overall([6, 6, 6, 6.5]) !== 6) err('overall rounding 6.125 -> 6');
ok('Answer checking & band conversion behave as expected');

console.log('\n== Writing analyzer sanity ==');
if (RI.wa) {
  RI.wa.loadDictSync && RI.wa.loadDictSync();
  const bad = 'nowadays many peoples thinks that goverment should spent more money on the education. i am agree with this. Kids is very important and there is many reasons. Because the cost is high so many family cant afford it.';
  const good = 'In recent decades, the question of whether governments should fund university education has become increasingly controversial. While some argue that students should bear the cost themselves, I firmly believe that free tertiary education benefits society as a whole.\n\nOn the one hand, opponents of free education contend that it places an unsustainable burden on taxpayers. Universities require substantial investment in staff, facilities and research, and these costs inevitably rise as enrolment increases. Furthermore, critics suggest that students who pay fees are more motivated to complete their courses, which reduces the waste of public resources.\n\nOn the other hand, the advantages of eliminating tuition fees are considerable. Firstly, free education promotes social mobility, since talented young people from low-income families are no longer deterred by the prospect of debt. In Germany, for example, the abolition of fees led to a measurable increase in applications from disadvantaged groups. Secondly, a highly educated workforce drives innovation and economic growth, which ultimately generates higher tax revenue that can offset the initial expenditure.\n\nIn conclusion, although funding universities is undeniably expensive, I am convinced that the long-term economic and social benefits outweigh the costs. Governments should therefore treat higher education as an investment in the future rather than a luxury for those who can afford it.';
  const a1 = RI.wa.analyze(bad, { task: 2, prompt: 'Some people believe that university education should be free for all students. To what extent do you agree or disagree?' });
  const a2 = RI.wa.analyze(good, { task: 2, prompt: 'Some people believe that university education should be free for all students. To what extent do you agree or disagree?' });
  console.log('    weak essay band ' + a1.band + ' (' + a1.issues.length + ' issues) | strong essay band ' + a2.band + ' (' + a2.issues.length + ' issues)');
  if (!(a1.band <= 5)) err('weak essay scored too high: ' + a1.band);
  if (!(a2.band >= 7)) err('strong essay scored too low: ' + a2.band + ' ' + JSON.stringify(a2.criteria));
  const kinds = new Set(a1.issues.map((i) => i.msg));
  ['goverment', 'peoples', 'i am agree'].forEach((k) => { if (![...a1.issues].some((i) => i.text.toLowerCase().includes(k.split(' ')[0]) || i.text.toLowerCase().includes(k))) err('analyzer missed "' + k + '"'); });
  void kinds;
  if (a2.issues.filter((i) => i.type === 'grammar' || i.type === 'spelling').length > 2) err('false positives on strong essay: ' + a2.issues.filter((i) => i.type === 'grammar' || i.type === 'spelling').map((i) => i.text + ':' + i.msg).join('; '));
  ok('Writing analyzer distinguishes weak and strong essays');
} else err('RI.wa missing');

console.log('\n' + (errors ? '✗ ' + errors + ' error(s)' : '✓ All content checks passed') + (warnings ? ', ' + warnings + ' warning(s)' : '') + '\n');
process.exit(errors ? 1 : 0);

#!/usr/bin/env node
/* End-to-end browser test for REAL IELTS (Playwright + Chromium).
 * Serves the site locally, then exercises every major flow and fails on any page/console error.
 * Run: node tests/e2e.js   (screenshots in tests/output/) */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.error('Playwright is required: npm i -D playwright'); process.exit(1); }

const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'output');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

let pass = 0, fail = 0;
const problems = [];
function check(cond, name, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; problems.push(name + (extra ? ' — ' + extra : '')); console.log('  ✗ ' + name + (extra ? ' — ' + extra : '')); }
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const BASE = 'http://localhost:' + server.address().port + '/index.html';
  // Fonts come from Google Fonts; block external requests so tests are hermetic.
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 }, acceptDownloads: true });
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errors.push('console: ' + m.text() + ' @ ' + page.url().split('#')[1]); });
  const go = async (hash, wait) => { await page.goto(BASE + hash); await page.waitForTimeout(wait || 500); };
  const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
  const text = () => page.evaluate(() => document.body.innerText);
  const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

  // fill all questions of the current exam section (correct = true -> right answers)
  const fillSection = (correct) => page.evaluate((correct) => {
    const RI = window.RI;
    const id = location.hash.split('/').pop();
    const ex = RI.content.get(id);
    const si = RI.store.user.inProgress[id] ? RI.store.user.inProgress[id].secIdx : 0;
    const sec = ex.sections[si];
    const qs = RI.results.allQs(sec);
    let n = 0;
    for (const q of qs) {
      if (q.type === 'gap') {
        const inp = document.querySelector('input[data-q="' + q.id + '"]');
        if (!inp) continue;
        inp.value = correct ? q.answer[0] : 'zzz';
        inp.dispatchEvent(new Event('input', { bubbles: true })); n++;
      } else if (q.type === 'mcq') {
        const v = correct ? q.answer : (q.answer + 1) % q.options.length;
        const r = document.querySelector('input[data-q="' + q.id + '"][value="' + v + '"]');
        if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); n++; }
      } else if (q.type === 'tfng') {
        const v = correct ? q.answer : q.answer === 'TRUE' ? 'FALSE' : 'TRUE';
        const b = document.querySelector('.tf-btn[data-q="' + q.id + '"][data-v="' + v + '"]');
        if (b) { b.click(); n++; }
      } else {
        const s = document.querySelector('select[data-q="' + q.id + '"]');
        if (s) { s.value = String(correct ? q.answer : (q.answer + 1) % q.options.length || 0); s.dispatchEvent(new Event('change', { bubbles: true })); n++; }
      }
    }
    return { n, total: qs.length };
  }, correct);
  const confirmModal = async () => { await page.waitForSelector('.modal [data-v="yes"]', { timeout: 4000 }); await page.click('.modal [data-v="yes"]'); };

  try {
    console.log('\n== Landing ==');
    await go('#/', 2200);
    await shot('01-landing');
    const t0 = await text();
    check(/TRAIN/i.test(t0) && /BAND/i.test(t0), 'landing hero renders');
    const nav = await page.$eval('.l-nav', (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: innerWidth - r.right }; });
    check(Math.abs(nav.l - nav.r) < 4, 'landing nav is centred', JSON.stringify(nav));
    check(await noOverflow(), 'landing has no horizontal overflow');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(1200);
    check((await page.$$('.reveal.in')).length > 5, 'scroll reveal animations trigger');
    check(/2,1\d\d/.test(await page.$eval('.stats-row', (e) => e.innerText)), 'stat counters animate to vocabulary total');

    console.log('\n== Registration & login ==');
    await go('#/register');
    await page.click('button[type=submit]');
    check(/enter your name/i.test(await page.$eval('#f-err', (e) => e.textContent)), 'empty name rejected');
    await page.fill('#f-name', 'Amina Rahman'); await page.fill('#f-id', 'a b');
    await page.click('button[type=submit]');
    check(/3–24 characters/.test(await page.$eval('#f-err', (e) => e.textContent)), 'invalid User ID rejected');
    await page.fill('#f-id', 'amina_2026');
    await page.selectOption('#f-target', '8');
    await page.click('button[type=submit]'); await page.waitForTimeout(1200);
    check(page.url().endsWith('#/dashboard'), 'registration leads to dashboard');
    await shot('02-dashboard-new');
    check(/AMINA/i.test(await text()), 'dashboard greets user by name');
    // duplicate id
    await page.evaluate(() => { RI.store.logout(); RI.router.resetShell(); location.hash = '#/register'; }); await page.waitForTimeout(600);
    await page.fill('#f-name', 'Someone Else'); await page.fill('#f-id', 'AMINA_2026');
    await page.click('button[type=submit]');
    check(/already taken/i.test(await page.$eval('#f-err', (e) => e.textContent)), 'duplicate User ID rejected (case-insensitive)');
    await go('#/login');
    await page.fill('#f-name', 'Wrong Name'); await page.fill('#f-id', 'amina_2026'); await page.click('button[type=submit]');
    check(/do not match/i.test(await page.$eval('#f-err', (e) => e.textContent)), 'login with wrong name rejected');
    await page.fill('#f-name', 'amina rahman'); await page.click('button[type=submit]'); await page.waitForTimeout(900);
    check(page.url().endsWith('#/dashboard'), 'login with correct name + ID works');
    check(await page.evaluate(() => RI.store.user.profile.targetBand === 8), 'target band saved at registration');

    console.log('\n== Vocabulary ==');
    await go('#/vocab', 700);
    check((await page.$$('.topic-card')).length === 22, 'vocabulary shows 22 topics');
    await go('#/vocab/learn/1', 700);
    await shot('03-flashcard');
    await page.click('#flash', { position: { x: 24, y: 24 } }); await page.waitForTimeout(900);
    check(await page.$eval('#flash', (e) => e.classList.contains('flipped')), 'flashcard flips on click');
    await shot('04-flashcard-back');
    for (let i = 0; i < 10; i++) { await page.click(i % 3 ? '[data-act="know"]' : '[data-act="again"]'); await page.waitForTimeout(80); }
    check(/Session complete/i.test(await text()), 'learn session completes after 10 cards');
    check(await page.evaluate(() => Object.keys(RI.store.user.vocab.cards).length >= 10), 'cards stored for spaced repetition');
    await go('#/vocab/review', 600);
    check(/Still learning|No reviews due/i.test(await text()), 'review deck renders');
    await go('#/vocab/quiz', 600);
    for (let i = 0; i < 10; i++) {
      if (await page.$('#spell-in')) { await page.fill('#spell-in', 'test'); await page.click('[data-act="spell-check"]'); }
      else await page.click('.opt >> nth=0');
      await page.waitForTimeout(80);
      await page.click('[data-act="qnext"]'); await page.waitForTimeout(80);
    }
    check(/\d+ \/ 10 correct/i.test(await text()), 'vocabulary quiz completes with a score');
    await go('#/vocab/bank', 600);
    await page.fill('#bank-q', 'mitigate'); await page.waitForTimeout(400);
    check(/Lessen or to try to lessen/i.test(await page.$eval('#bank-list', (e) => e.innerText)), 'word bank search finds "mitigate"');

    console.log('\n== Writing drills ==');
    await go('#/writing', 600);
    check((await page.$$('.ex-card')).length >= 100, 'writing hub lists 100+ exercises');
    await page.click('[data-cat="t2"]'); await page.waitForTimeout(300);
    check((await page.$$('.ex-card')).length === 60, 'Task 2 filter shows 60 prompts');
    await go('#/drill/WD-fix-1', 600);
    const fixItems = await page.evaluate(() => RI.content.get('WD-fix-1').items);
    for (let i = 0; i < fixItems.length; i++) {
      if (i === 1) { await page.click('[data-act="reveal"]'); }
      else { await page.fill('#fix-in', i === 2 ? fixItems[i].wrong.replace(/^\S+/, 'Banana') : fixItems[i].answers[0]); await page.click('[data-act="check"]'); }
      await page.waitForTimeout(120);
      if (i === 0) { check(/Correct!/.test(await page.$eval('#fb', (e) => e.innerText)), 'correct fix accepted'); await shot('05-drill-feedback'); }
      if (i === 2) check(/Not quite/.test(await page.$eval('#fb', (e) => e.innerText)) && (await page.$$('.diff-ins')).length > 0, 'wrong fix rejected with word diff');
      await page.click('[data-act="next"]'); await page.waitForTimeout(100);
    }
    check(/3 \/ 5 correct/i.test(await text()), 'drill summary score is correct (3/5)');
    await go('#/drill/WD-link-2', 500);
    const linkItems = await page.evaluate(() => RI.content.get('WD-link-2').items);
    for (const it of linkItems) { await page.click('.opt >> nth=' + it.answer); await page.waitForTimeout(80); await page.click('[data-act="next"]'); await page.waitForTimeout(80); }
    check(/5 \/ 5 correct/i.test(await text()), 'linking drill all correct');

    console.log('\n== Writing Task 2 with checker ==');
    await go('#/exam/WT2-1', 800);
    const essay = 'Nowadays many peoples thinks that university should be free. i am agree with this opinion because education is very important for the society.\n\nFirstly, free education helps students from poor families. For example, in Germany there are no tuition fees and more young people go to university. Moreover, a educated workforce makes the economy more stronger.\n\nHowever, some people argue that it is too expensive for the goverment. They believe students should pay because they get benefits later.\n\nIn conclusion, I believe university should be free because the benefits for society outweigh the costs.';
    await page.fill('textarea.editor', essay);
    await page.click('[data-act="check-writing"]');
    await page.waitForSelector('#wfb-0 .crit', { timeout: 10000 });
    await shot('06-writing-check');
    const fb = await page.$eval('#wfb-0', (e) => e.innerText);
    check(/Task Response/.test(fb) && /Lexical Resource/.test(fb), 'writing checker shows 4 criteria');
    check((await page.$$('#wfb-0 .issue')).length >= 5, 'writing checker highlights mistakes in the essay', (await page.$$('#wfb-0 .issue')).length + ' highlights');
    check(/goverment/i.test(fb) && /government/i.test(fb), 'spelling mistake "goverment" detected with fix');
    check(/agree/i.test(fb), '"I am agree" detected');
    await page.click('[data-act="submit"]'); await confirmModal();
    await page.waitForURL(/#\/result\//, { timeout: 15000 }); await page.waitForTimeout(1600);
    await shot('07-writing-result');
    check(/Writing review/i.test(await text()), 'writing result page renders');
    const wb = await page.evaluate(() => RI.store.user.attempts.slice(-1)[0].bands.W);
    check(wb >= 4 && wb <= 7.5, 'writing band in plausible range', String(wb));

    console.log('\n== Listening practice (no-voice fallback) ==');
    await go('#/exam/LP-1', 800);
    await page.click('[data-act="play"][data-i="0"]');
    await page.waitForTimeout(5000);
    const sl = await page.$eval('#sl-0', (e) => e.innerText);
    check(/No English voice|does not support|speaking|Loading/i.test(sl), 'audio plays or shows a clear fallback', sl.slice(0, 80));
    await page.click('[data-act="transcript"][data-i="0"]'); await page.waitForTimeout(300);
    check(/Transcript/i.test(await page.$eval('#tr-0', (e) => e.innerText)), 'transcript can be revealed in practice');
    const f1 = await fillSection(true);
    await page.evaluate(() => { const inp = document.querySelector('input.gap-input'); inp.value = inp.value.slice(0, -1) + 'x'; inp.dispatchEvent(new Event('input', { bubbles: true })); });
    await shot('08-listening');
    await page.click('[data-act="submit"]'); await confirmModal();
    await page.waitForURL(/#\/result\//); await page.waitForTimeout(1300);
    await shot('09-listening-result');
    const lres = await page.evaluate(() => RI.store.user.attempts.slice(-1)[0]);
    check(lres.raw.L[0] === f1.total - 1, 'listening graded: all correct except one', JSON.stringify(lres.raw));
    check((await page.$$('.transcript mark.ok')).length >= 5, 'transcript highlights answer locations');
    check((await page.$$('.review-q.no')).length === 1 && /Spelling error|Incorrect/i.test(await page.$eval('.review-q.no', (e) => e.innerText)), 'wrong answer flagged with mistake type & tip');

    console.log('\n== Reading practice ==');
    await go('#/exam/RP-3', 800);
    await fillSection(true);
    await page.click('[data-act="submit"]'); await confirmModal();
    await page.waitForURL(/#\/result\//); await page.waitForTimeout(1300);
    const rres = await page.evaluate(() => RI.store.user.attempts.slice(-1)[0]);
    check(rres.raw.R[0] === rres.raw.R[1] && rres.bands.R === 9, 'reading all correct = band 9', JSON.stringify(rres.raw));
    check((await page.$$('.passage mark.ok')).length >= 3, 'passage evidence highlighted');

    console.log('\n== Speaking practice (typed) ==');
    await go('#/exam/SP1-1', 800);
    const nQ = await page.evaluate(() => RI.content.get('SP1-1').sections[0].parts[0].qs.length);
    for (let i = 0; i < nQ; i++) {
      await page.fill('textarea[data-speak]', 'Well, to be honest, I live in a small apartment in the city centre, which I really enjoy because it is close to my university and there are lots of cafes nearby. Although it is quite noisy, I think the convenience outweighs that.');
      await page.waitForTimeout(80);
      if (i < nQ - 1) await page.click('[data-act="sp-next"]'); else await page.click('.exam-body [data-act="submit"]');
      await page.waitForTimeout(150);
    }
    await confirmModal();
    await page.waitForURL(/#\/result\//, { timeout: 15000 }); await page.waitForTimeout(1300);
    await shot('10-speaking-result');
    check(/Fluency & Coherence/.test(await text()), 'speaking result shows criteria');

    console.log('\n== Section mock: save, resume, submit ==');
    await go('#/exam/RM-5', 800);
    check(/Start mock exam/i.test(await text()), 'mock shows intro screen');
    await page.click('[data-act="begin"]'); await page.waitForTimeout(1500);
    const t1 = await page.$eval('#timer', (e) => e.textContent);
    check(/^(59|60):\d\d$/.test(t1), 'mock timer counts down from 60:00', t1);
    await fillSection(true);
    await page.click('.exam-bar button[data-act="exit"]'); await page.waitForTimeout(800);
    check(await page.evaluate(() => !!RI.store.user.inProgress['RM-5'] && Object.keys(RI.store.user.inProgress['RM-5'].answers).length === 40), 'save & exit keeps all 40 answers');
    await page.reload(); await page.waitForTimeout(1000);
    await go('#/dashboard', 700);
    check(/Continue where you left off|In progress/i.test(await text()), 'dashboard offers resume after reload');
    await go('#/exam/RM-5', 1000);
    check(await page.evaluate(() => document.querySelectorAll('.q.answered').length) === 40 || await page.evaluate(() => document.querySelectorAll('[data-qwrap].answered').length) >= 40, 'answers restored after resume');
    await page.click('[data-act="passage"][data-i="2"]'); await page.waitForTimeout(200);
    await page.click('.exam-bar [data-act="submit"]'); await confirmModal();
    await page.waitForURL(/#\/result\//); await page.waitForTimeout(1300);
    const mres = await page.evaluate(() => RI.store.user.attempts.slice(-1)[0]);
    check(mres.raw.R[1] === 40 && mres.bands.R === 9 && mres.mode === 'mock', 'mock graded out of 40 → band 9');

    console.log('\n== Full mock test ==');
    await go('#/exam/FT-2', 800);
    await page.click('[data-act="begin"]'); await page.waitForTimeout(800);
    await fillSection(true);
    check((await page.$$('.tabs .tab')).length >= 4, 'listening section has 4 part tabs');
    await page.click('[data-act="next-section"]'); await confirmModal(); await page.waitForTimeout(500);
    await fillSection(false);
    await shot('11-full-reading');
    await page.click('[data-act="next-section"]'); await confirmModal(); await page.waitForTimeout(500);
    await page.fill('textarea.editor >> nth=0', 'The chart shows how values changed. Overall, there was an upward trend. In 2000 the figure was 20% and it rose to 45% in 2020, while the other category fell from 30% to 10%.');
    await shot('12-full-writing');
    await page.click('[data-act="next-section"]'); await confirmModal(); await page.waitForTimeout(500);
    await page.fill('textarea[data-speak]', 'I enjoy reading books because they help me relax and learn new things.');
    await page.click('.exam-bar [data-act="submit"]'); await confirmModal();
    await page.waitForURL(/#\/result\//, { timeout: 20000 }); await page.waitForTimeout(1500);
    await shot('13-full-result');
    const fres = await page.evaluate(() => RI.store.user.attempts.slice(-1)[0]);
    check(fres.mode === 'full' && fres.overall != null && ['L', 'R', 'W', 'S'].every((m) => fres.bands[m] != null), 'full test produces 4 module bands + overall', JSON.stringify(fres.bands) + ' overall ' + fres.overall);
    check(fres.bands.L >= 8.5 && fres.bands.R <= 4, 'full test module scores reflect answers', JSON.stringify(fres.bands));

    console.log('\n== Every result page renders ==');
    const ids = await page.evaluate(() => RI.store.user.attempts.map((a) => a.id));
    for (const id of ids) {
      await go('#/result/' + id, 700);
      const t = await text();
      check(!/Something went wrong/i.test(t) && /review/i.test(t), 'result page ' + id.slice(0, 10) + '… renders (' + (await page.evaluate((i) => RI.store.getAttempt(i).title, id)) + ')');
    }

    console.log('\n== Coach ==');
    await go('#/coach', 700);
    await page.fill('#chat-in', 'What should I do today?'); await page.click('#chat-form button');
    await page.waitForTimeout(1300);
    check((await page.$$('.chat-log .msg.ai a')).length >= 2, 'coach answers with actionable links');
    await page.click('[data-coach="noor"]'); await page.waitForTimeout(200);
    await page.fill('#chat-in', 'How do I answer true false not given?'); await page.click('#chat-form button'); await page.waitForTimeout(1300);
    check(/NOT GIVEN/.test(await page.$eval('.chat-log', (e) => e.innerText)), 'reading coach explains TFNG');
    await shot('14-coach');
    await go('#/coach/plan', 600);
    check((await page.$$('.plan-day')).length === 7, 'study plan has 7 days');

    console.log('\n== Hubs, mocks & random exams ==');
    for (const h of ['#/listening', '#/reading', '#/speaking', '#/mocks/L', '#/mocks/R', '#/mocks/W', '#/mocks/S', '#/mocks/F']) {
      await go(h, 400);
      const n = (await page.$$('.ex-card')).length;
      check(n >= (h.includes('/F') ? 30 : h.includes('mocks') ? 50 : 36), h + ' lists ' + n + ' items');
    }
    for (const id of ['LP-5', 'LP-50', 'LP-75', 'LP-95', 'LP-110', 'WT1-3', 'WT1-25', 'SP2-7', 'LM-33', 'WM-12', 'SM-40', 'FT-30']) {
      await go('#/exam/' + id, 500);
      if (await page.$('[data-act="begin"]')) { await page.click('[data-act="begin"]'); await page.waitForTimeout(300); }
      const body = await page.$eval('#exam-body', (e) => e.innerText.length).catch(() => 0);
      check(body > 100, 'exam ' + id + ' renders');
      if (id === 'WT1-3') await shot('15-task1-chart');
      if (id === 'LP-50') await shot('16-listening-p2');
      await page.click('.exam-bar a[data-act="exit"]').catch(() => {});
      await page.waitForTimeout(200);
    }

    await go('#/exam/LM-40', 500);
    await go('#/mocks/L', 400);
    check(await page.evaluate(() => !RI.store.user.inProgress['LM-40']), 'opening a mock intro without starting is not saved as in progress');
    await go('#/exam/LP-100', 500);
    await go('#/listening', 400);
    check(await page.evaluate(() => !RI.store.user.inProgress['LP-100']), 'an untouched practice exercise is not saved as in progress');

    console.log('\n== Profile, backup & import ==');
    await go('#/profile', 600);
    await page.selectOption('#p-target', '8.5');
    await page.fill('#p-date', '2027-03-01');
    await page.click('#p-save'); await page.waitForTimeout(600);
    check(await page.evaluate(() => RI.store.user.profile.targetBand === 8.5 && RI.store.user.profile.examDate === '2027-03-01'), 'profile settings saved');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#p-export')]);
    const backupPath = path.join(OUT, 'backup.json');
    await dl.saveAs(backupPath);
    const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
    check(backup.user && backup.user.profile.userId === 'amina_2026' && backup.user.attempts.length >= 6, 'backup export contains progress');
    // import into a fresh browser context
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx2.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
    const p2 = await ctx2.newPage();
    p2.on('pageerror', (e) => errors.push('pageerror(ctx2): ' + e.message));
    await p2.goto(BASE + '#/login'); await p2.waitForTimeout(600);
    await p2.setInputFiles('#import-file', backupPath); await p2.waitForTimeout(1200);
    check(p2.url().endsWith('#/dashboard') && /AMINA/i.test(await p2.evaluate(() => document.body.innerText)), 'backup import restores account on a new device');
    check(await p2.evaluate(() => RI.store.user.attempts.length) === backup.user.attempts.length, 'imported attempts match');
    await ctx2.close();

    console.log('\n== Mobile ==');
    const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await mctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
    const mp = await mctx.newPage();
    mp.on('pageerror', (e) => errors.push('pageerror(mobile): ' + e.message));
    await mp.goto(BASE + '#/'); await mp.waitForTimeout(1800);
    await mp.screenshot({ path: path.join(OUT, '17-mobile-landing.png') });
    check(await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'mobile landing has no horizontal overflow');
    await mp.goto(BASE + '#/register'); await mp.waitForTimeout(500);
    await mp.fill('#f-name', 'Mobile User'); await mp.fill('#f-id', 'mobile_1'); await mp.click('button[type=submit]'); await mp.waitForTimeout(1200);
    await mp.screenshot({ path: path.join(OUT, '18-mobile-dashboard.png') });
    check(await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'mobile dashboard has no horizontal overflow');
    check(await mp.isVisible('.mobile-nav'), 'mobile bottom navigation visible');
    await mp.click('.mobile-nav [data-act="menu"]'); await mp.waitForTimeout(500);
    check(await mp.evaluate(() => document.getElementById('sidebar').classList.contains('open')), 'mobile menu opens sidebar');
    await mp.goto(BASE + '#/exam/RP-2'); await mp.waitForTimeout(900);
    await mp.screenshot({ path: path.join(OUT, '19-mobile-reading.png') });
    check(await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'mobile reading exam has no horizontal overflow');
    await mp.goto(BASE + '#/exam/LP-2'); await mp.waitForTimeout(900);
    await mp.screenshot({ path: path.join(OUT, '20-mobile-listening.png') });
    check(await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'mobile listening exam has no horizontal overflow');
    await mctx.close();

    console.log('\n== Session persistence ==');
    await page.reload(); await page.waitForTimeout(800);
    check(await page.evaluate(() => !!RI.store.user && RI.store.user.profile.userId === 'amina_2026'), 'user stays logged in after reload');
    await go('#/profile', 500);
    await page.click('#p-logout'); await page.waitForTimeout(600);
    check(await page.evaluate(() => !RI.store.user), 'logout works');
    await go('#/dashboard', 500);
    check(page.url().endsWith('#/register'), 'protected pages redirect when logged out');
  } catch (e) {
    fail++;
    problems.push('Test crashed: ' + e.message);
    console.log('  ✗ CRASH ' + e.stack);
    await shot('zz-crash').catch(() => {});
  }
  check(errors.length === 0, 'no JavaScript errors during the run', errors.slice(0, 5).join(' | '));
  await browser.close();
  server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('Failures:\n - ' + problems.join('\n - ')); process.exit(1); }
})();

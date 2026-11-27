#!/usr/bin/env node
/* Tests the listening audio engine and speaking recorder with simulated browser speech APIs
 * (headless Chromium has no voices or microphone). Run: node tests/audio.js */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
let pass = 0, fail = 0;
const check = (c, n, x) => { if (c) { pass++; console.log('  ✓ ' + n); } else { fail++; console.log('  ✗ ' + n + (x ? ' — ' + x : '')); } };

// Fake speech synthesis: two voices, each utterance "speaks" for 15ms per character (fast-forwarded)
const FAKE = () => {
  window.__spoken = [];
  const voices = [{ name: 'Google UK English Female', lang: 'en-GB' }, { name: 'Google UK English Male', lang: 'en-GB' }, { name: 'Daniel', lang: 'en-GB' }];
  let cur = null, timer = null;
  const synth = {
    getVoices: () => voices, speaking: false,
    addEventListener: () => {},
    speak(u) {
      cur = u; this.speaking = true;
      window.__spoken.push({ text: u.text, voice: u.voice && u.voice.name, pitch: u.pitch, rate: u.rate });
      setTimeout(() => { if (cur !== u) return; u.onstart && u.onstart({}); timer = setTimeout(() => { if (cur !== u) return; cur = null; synth.speaking = false; u.onend && u.onend({}); }, Math.min(40, u.text.length)); }, 5);
    },
    cancel() { if (cur) { const u = cur; cur = null; clearTimeout(timer); u.onerror && u.onerror({ error: 'interrupted' }); } this.speaking = false; },
    pause() {}, resume() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  // Fake speech recognition: emits two final results then ends when stopped
  window.webkitSpeechRecognition = function () {
    const r = this;
    r.start = () => {
      setTimeout(() => r.onresult && r.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'I really enjoy living in my apartment because it is close to the university', confidence: 0.93 }], { isFinal: true })] }), 50);
      setTimeout(() => r.onresult && r.onresult({ resultIndex: 1, results: [null, Object.assign([{ transcript: 'and although it is noisy I think the location is fantastic', confidence: 0.88 }], { isFinal: true })] }), 120);
    };
    r.stop = () => setTimeout(() => r.onend && r.onend(), 10);
  };
  window.SpeechRecognition = window.webkitSpeechRecognition;
};

(async () => {
  await new Promise((r) => server.listen(0, r));
  const BASE = 'http://localhost:' + server.address().port + '/index.html';
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await ctx.addInitScript(FAKE);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + '#/register'); await page.waitForTimeout(500);
  await page.fill('#f-name', 'Audio Tester'); await page.fill('#f-id', 'audio_t'); await page.click('button[type=submit]'); await page.waitForTimeout(800);

  console.log('\n== Listening audio (practice) ==');
  await page.goto(BASE + '#/exam/LP-1'); await page.waitForTimeout(600);
  await page.click('[data-act="play"][data-i="0"]');
  await page.waitForTimeout(300);
  const playing = await page.$eval('#ac-0', (e) => e.classList.contains('playing'));
  check(playing, 'audio console enters playing state');
  check(/is speaking/.test(await page.$eval('#sl-0', (e) => e.innerText)), 'current speaker is shown');
  await page.click('[data-act="play"][data-i="0"]'); // pause
  const nPaused = await page.evaluate(() => window.__spoken.length);
  await page.waitForTimeout(400);
  check(await page.evaluate((n) => window.__spoken.length === n, nPaused), 'pause stops speech');
  await page.click('[data-act="play"][data-i="0"]'); // resume
  await page.waitForFunction(() => /finished/i.test(document.querySelector('#sl-0').innerText), null, { timeout: 30000 });
  const spoken = await page.evaluate(() => window.__spoken);
  const voices = new Set(spoken.map((s) => s.voice));
  check(voices.size >= 2, 'two speakers use different voices', [...voices].join(', '));
  const lines = await page.evaluate(() => RI.content.get('LP-1').sections[0].parts[0].lines.length);
  check(spoken.length >= lines, 'whole script spoken (' + spoken.length + ' chunks for ' + lines + ' lines)');
  check(spoken.some((s) => /double|, [A-Z], [A-Z]/.test(s.text)), 'spelled names use letter-by-letter speech');
  check(await page.$eval('#pg-0', (e) => e.style.width === '100%'), 'progress bar reaches 100%');
  check(!(await page.$eval('[data-act="play"][data-i="0"]', (e) => e.disabled)), 'practice mode allows replay');

  console.log('\n== Listening audio (exam mode plays once, resumes position) ==');
  await page.goto(BASE + '#/exam/LM-3'); await page.waitForTimeout(500);
  await page.click('[data-act="begin"]'); await page.waitForTimeout(400);
  await page.click('[data-act="play"][data-i="0"]'); await page.waitForTimeout(600);
  await page.click('.exam-bar button[data-act="exit"]'); await page.waitForTimeout(500);
  const pos = await page.evaluate(() => RI.store.user.inProgress['LM-3'].audio[0]);
  check(pos && pos.pos > 0, 'audio position saved on exit', JSON.stringify(pos));
  await page.goto(BASE + '#/exam/LM-3'); await page.waitForTimeout(500);
  const before = await page.evaluate(() => window.__spoken.length);
  await page.click('[data-act="play"][data-i="0"]');
  await page.waitForTimeout(150);
  const firstResumed = await page.evaluate((b) => window.__spoken[b] && window.__spoken[b].text, before);
  const firstLine = await page.evaluate(() => RI.content.get('LM-3').sections[0].parts[0].lines[0].t);
  check(firstResumed && !firstLine.startsWith(firstResumed.slice(0, 20)), 'resume continues mid-recording, not from the start');
  await page.waitForFunction(() => /finished/i.test(document.querySelector('#sl-0').innerText), null, { timeout: 30000 });
  check(await page.$eval('[data-act="play"][data-i="0"]', (e) => e.disabled), 'exam mode disables replay after the recording ends');

  console.log('\n== Speaking with voice recognition ==');
  await page.goto(BASE + '#/exam/SP1-2'); await page.waitForTimeout(800);
  check(/Voice recognition available/i.test(await page.evaluate(() => document.body.innerText)), 'voice recognition detected');
  check(await page.evaluate(() => window.__spoken.some((s) => /\?$/.test(s.text))), 'examiner reads the question aloud');
  await page.click('[data-act="rec"]'); await page.waitForTimeout(400);
  check(await page.$eval('[data-act="rec"]', (e) => e.classList.contains('on')), 'recorder shows recording state');
  await page.click('[data-act="rec"]'); await page.waitForTimeout(300);
  const ta = await page.$eval('textarea[data-speak]', (e) => e.value);
  check(/apartment/.test(ta) && /fantastic/.test(ta), 'speech is transcribed into the answer box');
  const st = await page.evaluate(() => { const k = Object.keys(RI.store.user.inProgress['SP1-2'].speak)[0]; return RI.store.user.inProgress['SP1-2'].speak[k]; });
  check(st.mode === 'voice' && st.confidence > 0.8, 'voice answer stored with recognition confidence');
  // answer remaining questions by typing and submit
  const n = await page.evaluate(() => RI.content.get('SP1-2').sections[0].parts[0].qs.length);
  for (let i = 1; i < n; i++) { await page.click('[data-act="sp-next"]'); await page.waitForTimeout(100); await page.fill('textarea[data-speak]', 'Yes, I usually do that at weekends because it helps me relax after a busy week at work.'); }
  await page.click('.exam-body [data-act="submit"]'); await page.click('.modal [data-v="yes"]');
  await page.waitForURL(/#\/result\//, { timeout: 15000 }); await page.waitForTimeout(800);
  check(/Estimated from speech-recognition clarity/.test(await page.evaluate(() => document.body.innerText)), 'pronunciation estimated from recognition confidence');

  check(errors.length === 0, 'no JavaScript errors', errors.join(' | '));
  await browser.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();

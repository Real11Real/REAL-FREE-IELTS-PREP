#!/usr/bin/env node
/*
 * Builds assets/js/data/vocab.js and assets/js/data/spell-dict.js
 *   - vocab: curated IELTS word list (tools/vocab-source.txt) enriched with
 *     definitions, examples and synonyms from Princeton WordNet 3.x (wordnet-db).
 *   - spell dictionary: frequency-graded English word list (wordlist-english, SCOWL).
 * Run: npm install && node tools/build-vocab.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DICT = path.join(path.dirname(require.resolve('wordnet-db/package.json')), 'dict');
const WL = path.dirname(require.resolve('wordlist-english/package.json'));

const POS = { n: 'noun', v: 'verb', a: 'adj', r: 'adv' };
const SS = { 1: 'n', 2: 'v', 3: 'a', 4: 'r', 5: 'a' };

// ---------- load WordNet ----------
const index = {}; // lemma -> {n:[offsets], v:[...]}
for (const p of ['noun', 'verb', 'adj', 'adv']) {
  const key = { noun: 'n', verb: 'v', adj: 'a', adv: 'r' }[p];
  const lines = fs.readFileSync(path.join(DICT, 'index.' + p), 'utf8').split('\n');
  for (const line of lines) {
    if (!line || line[0] === ' ') continue;
    const f = line.trim().split(' ');
    const lemma = f[0];
    const synCnt = +f[2];
    const pCnt = +f[3];
    const offsets = f.slice(4 + pCnt + 2, 4 + pCnt + 2 + synCnt);
    (index[lemma] = index[lemma] || {})[key] = offsets;
  }
}
const data = {};
for (const p of ['noun', 'verb', 'adj', 'adv']) data[{ noun: 'n', verb: 'v', adj: 'a', adv: 'r' }[p]] = fs.readFileSync(path.join(DICT, 'data.' + p));

const tagCounts = {}; // lemma -> {n: count,...}
for (const line of fs.readFileSync(path.join(DICT, 'index.sense'), 'utf8').split('\n')) {
  if (!line) continue;
  const [key, , , tag] = line.split(' ');
  const [lemma, rest] = key.split('%');
  const pos = SS[rest[0]];
  const t = (tagCounts[lemma] = tagCounts[lemma] || {});
  t[pos] = (t[pos] || 0) + (+tag || 0) + 0.01;
}

function readSynset(pos, offset) {
  const buf = data[pos];
  const off = +offset;
  const end = buf.indexOf(10, off);
  const line = buf.slice(off, end).toString('utf8');
  const [head, gloss = ''] = line.split(' | ');
  const f = head.split(' ');
  const wCnt = parseInt(f[3], 16);
  const words = [];
  for (let i = 0; i < wCnt; i++) words.push(f[4 + i * 2].replace(/\(.*\)$/, '').replace(/_/g, ' '));
  let k = 4 + wCnt * 2;
  const pCnt = +f[k++];
  const ptrs = [];
  for (let i = 0; i < pCnt; i++) { ptrs.push({ sym: f[k], off: f[k + 1], pos: f[k + 2] === 's' ? 'a' : f[k + 2] }); k += 4; }
  const def = gloss.split(/;\s*"/)[0].replace(/\s+$/, '').replace(/;\s*$/, '');
  const ex = [];
  const re = /"([^"]+)"/g; let m;
  while ((m = re.exec(gloss))) ex.push(m[1].trim());
  return { words, ptrs, def: def.trim(), ex };
}

function variants(w) {
  const v = [w];
  const add = (x) => { if (!v.includes(x)) v.push(x); };
  add(w.replace(/isation/g, 'ization'));
  add(w.replace(/ise$/, 'ize'));
  add(w.replace(/yse$/, 'yze'));
  add(w.replace(/our(?=$|_|ite|able|hood|ed|ing)/g, 'or'));
  add(w.replace(/tre$/, 'ter'));
  add(w.replace(/ence$/, 'ense'));
  add(w.replace(/ae/g, 'e'));
  add(w.replace(/ageing/, 'aging'));
  add(w.replace(/enrolment/, 'enrollment'));
  add(w.replace(/artefact/, 'artifact'));
  add(w.replace(/sceptic/, 'skeptic'));
  add(w.replace(/fibre/, 'fiber'));
  add(w.replace(/tumour/, 'tumor'));
  add(w.replace(/iser$/, 'izer'));
  add(w.replace(/-/g, '_'));
  add(w.replace(/_/g, '-'));
  add(w.replace(/ll/, 'l'));
  add(w.replace(/isation/g, 'ization').replace(/our/g, 'or'));
  add(w.toLowerCase());
  return v;
}

function stemMatch(sentence, word) {
  const s = sentence.toLowerCase();
  const w = word.toLowerCase().replace(/_/g, ' ');
  if (s.includes(w)) return true;
  const stem = w.length > 5 ? w.slice(0, Math.max(4, w.length - 3)) : w.replace(/e$/, '');
  return new RegExp('\\b' + stem.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')).test(s);
}

// ---------- frequency levels ----------
const level = {};
const groups = [10, 20, 35, 40, 50, 55, 60, 70];
for (const g of groups) {
  for (const dial of ['english', 'british', 'american']) {
    const file = path.join(WL, `${dial}-words-${g}.json`);
    if (!fs.existsSync(file)) continue;
    for (const w of JSON.parse(fs.readFileSync(file, 'utf8'))) if (!(w in level)) level[w] = g;
  }
}
function lvlOf(word) {
  const g = level[word.toLowerCase()];
  if (g === undefined) return word.includes('_') || word.includes('-') ? 2 : 3;
  if (g <= 10) return 1;
  if (g <= 35) return 2;
  return 3;
}

// ---------- topic keyword bags for sense disambiguation ----------
const BAG_SRC = {
  'Environment & Nature': 'environment nature pollution air water land climate weather earth plant animal species forest sea ocean energy waste natural gas atmosphere temperature ecological wildlife soil fuel tree',
  'Education & Learning': 'school student teacher education learning study university college course class knowledge teaching academic exam lesson pupil degree skill instruction mind',
  'Technology & Innovation': 'computer technology machine device electronic digital internet data software system network information program invention engineering electric',
  'Health & Medicine': 'health disease medical body illness doctor patient hospital treatment medicine drug condition physical food blood heart mental pain cure',
  'Work & Business': 'work job business company employee employer money pay worker office trade market service product commercial firm career customer management goods',
  'Economy & Finance': 'money economy financial bank pay price cost income economic market tax business trade goods payment wealth capital fund value amount borrow',
  'Society & Culture': 'people social society community group culture person public population religion belief custom life family country nation',
  'Government, Law & Crime': 'law legal government crime criminal court police political state official authority punishment prison illegal right person act offence judge rule vote',
  'Science & Research': 'science scientific research study experiment matter physical chemical energy theory measurement biology physics particle body earth space data',
  'Media & Communication': 'news media newspaper television radio communication information public publication language speech word written broadcast print journalism report',
  'Cities, Housing & Transport': 'city town urban building house home road street traffic vehicle travel transport area land property rent car train passenger public live',
  'Travel & Tourism': 'travel trip tourist journey visit place holiday vacation hotel country foreign land sea ship flight passenger destination',
  'Family & Relationships': 'family person parent child children relationship marriage friend love feeling relation husband wife mother father home',
  'Food & Agriculture': 'food farm farming crop plant animal grow agriculture eat cooking meal grain land soil produce cattle taste diet',
  'Arts & Entertainment': 'art music film play theatre performance painting artist work story novel book literature entertainment creative audience stage writing',
  'Sport & Leisure': 'sport game team player competition contest athlete match race win physical exercise activity play championship result',
  'Describing Trends & Data': 'increase decrease amount number quantity rate change level value grow rise fall degree size proportion time statistic',
  'Opinion & Argument': 'argument opinion reason belief view statement idea claim evidence discussion debate decision effect result support',
  'Character & Emotions': 'feeling emotion person character behavior behaviour quality personality attitude mood happy sad anger fear showing',
  'History & Heritage': 'history historical past ancient period time century old war country nation government people culture event',
  'Globalisation & Development': 'country world nation international economic development global trade people growth industry society',
};
const BAGS = {};
for (const k in BAG_SRC) BAGS[k] = new Set(BAG_SRC[k].split(' ').map((w) => w.replace(/s$/, '')));
const MANUAL = require('./vocab-manual.js');

// ---------- parse source ----------
const src = fs.readFileSync(path.join(__dirname, 'vocab-source.txt'), 'utf8').split('\n');
const topics = [];
const entries = [];
const seen = new Set();
const misses = [];
let topic = -1;
for (const raw of src) {
  const line = raw.trim();
  if (!line || line.startsWith('# ')) continue;
  if (line.startsWith('## ')) { topics.push(line.slice(3).trim()); topic = topics.length - 1; continue; }
  for (const tok of line.split(/\s+/)) {
    const [wordRaw, hint = ''] = tok.split(':');
    const display = wordRaw.replace(/_/g, ' ');
    const key = display.toLowerCase();
    if (seen.has(key)) continue;
    let found = null;
    for (const cand of variants(wordRaw)) {
      const lc = cand.toLowerCase();
      if (index[lc]) { found = lc; break; }
    }
    if (!found) { misses.push(wordRaw); continue; }
    const entry = index[found];
    let pos = hint ? hint[0] : null;
    const senseN = hint && hint.length > 1 ? +hint.slice(1) - 1 : 0;
    const tc = tagCounts[found] || {};
    const posOrder = ['n', 'v', 'a', 'r'].filter((p) => entry[p]).sort((a, b) => (tc[b] || 0) - (tc[a] || 0));
    let syn, chosenPos, chosenRank;
    if (pos && entry[pos]) {
      chosenPos = pos; chosenRank = Math.min(senseN, entry[pos].length - 1);
      syn = readSynset(pos, entry[pos][chosenRank]);
    } else {
      // Lesk-style sense choice: overlap between gloss and the topic keyword bag, plus frequency priors.
      const bag = BAGS[topics[topic]] || null;
      let best = -1e9;
      posOrder.forEach((p, pi) => {
        entry[p].slice(0, bag ? 6 : 1).forEach((off, rank) => {
          const s = readSynset(p, off);
          let score = (pi === 0 ? 1.2 : 0) + [1.6, 0.9, 0.5, 0.25, 0.1, 0][rank];
          if (bag) {
            const txt = (s.def + ' ' + s.ex.join(' ') + ' ' + s.words.join(' ')).toLowerCase().split(/[^a-z]+/);
            const hits = new Set(txt.filter((t) => t.length > 2 && bag.has(t.replace(/s$/, ''))));
            score += hits.size * 1.5;
            if (/^\(computer|\(mathematics|\(logic|\(biology\)|\(botany|\(anatomy|\(physics|\(linguistics|\(chemistry/.test(s.def) && !/Science/.test(topics[topic])) score -= 1.5;
          }
          if (score > best) { best = score; syn = s; chosenPos = p; chosenRank = rank; }
        });
      });
    }
    pos = chosenPos;
    const offs = entry[pos];
    let ex = syn.ex.find((e) => stemMatch(e, wordRaw)) || '';
    const syns = [];
    for (const w of syn.words) if (w.toLowerCase() !== key && w.toLowerCase() !== found.replace(/_/g, ' ') && !syns.includes(w)) syns.push(w);
    if (pos === 'a' && syns.length < 3) {
      for (const p of syn.ptrs.filter((p) => p.sym === '&').slice(0, 4)) {
        for (const w of readSynset('a', p.off).words) if (w.toLowerCase() !== key && !syns.includes(w) && syns.length < 5) syns.push(w);
      }
    }
    void offs;
    let def = syn.def;
    def = def.charAt(0).toUpperCase() + def.slice(1);
    seen.add(key);
    entries.push([display, pos, def, ex, syns.slice(0, 5).join('|'), topic, lvlOf(wordRaw)]);
  }
}

for (const m of MANUAL) {
  const k = m[0].toLowerCase();
  if (seen.has(k)) continue;
  const ti = topics.indexOf(m[5]);
  if (ti < 0) throw new Error('bad topic ' + m[5]);
  seen.add(k);
  entries.push([m[0], m[1], m[2], m[3], m[4], ti, lvlOf(m[0].replace(/ /g, '_'))]);
}
const out =
  '/* AUTO-GENERATED by tools/build-vocab.js — do not edit by hand.\n' +
  ' * Definitions, examples and synonyms: Princeton WordNet (WordNet 3.x licence: free use with attribution).\n' +
  ' * Entry: [word, pos(n|v|a|r), definition, example, synonyms("|"), topicIndex, level(1=Band 5-6, 2=Band 6.5-7.5, 3=Band 8-9)] */\n' +
  'window.RI=window.RI||{};RI.data=RI.data||{};\n' +
  'RI.data.vocabTopics=' + JSON.stringify(topics) + ';\n' +
  'RI.data.vocab=' + JSON.stringify(entries).replace(/\],\[/g, '],\n[') + ';\n';
fs.writeFileSync(path.join(ROOT, 'assets/js/data/vocab.js'), out);

// ---------- spell dictionary ----------
const dict = {};
for (const g of [10, 20, 35, 40, 50, 55, 60]) {
  const set = new Set();
  for (const dial of ['english', 'british', 'american']) {
    const file = path.join(WL, `${dial}-words-${g}.json`);
    if (!fs.existsSync(file)) continue;
    for (const w of JSON.parse(fs.readFileSync(file, 'utf8'))) {
      if (/^[a-z][a-z']*$/.test(w)) set.add(w);
    }
  }
  dict[g] = set;
}
const all = new Set();
const tiers = [];
for (const g of Object.keys(dict)) {
  const arr = [...dict[g]].filter((w) => !all.has(w));
  arr.forEach((w) => all.add(w));
  tiers.push(arr.sort().join(' '));
}
const extra = [];
for (const e of entries) for (const w of e[0].toLowerCase().split(/[\s-]+/)) if (/^[a-z]+$/.test(w) && !all.has(w)) { all.add(w); extra.push(w); }
['ielts', 'email', 'emails', 'online', 'website', 'websites', 'smartphones', 'internet', 'covid', 'wifi', 'app', 'apps', 'e-commerce', 'ecommerce', 'nowadays', 'percent', 'co', 'etc', 'eg', 'ie', 'vs', 'cv'].forEach((w) => { if (!all.has(w)) { all.add(w); extra.push(w); } });
tiers.push(extra.sort().join(' '));
const spell =
  '/* AUTO-GENERATED by tools/build-vocab.js — English spelling dictionary (SCOWL via wordlist-english, frequency tiers, most common first). */\n' +
  'window.RI=window.RI||{};RI.data=RI.data||{};\nRI.data.spellTiers=' + JSON.stringify(tiers) + ';\n';
fs.writeFileSync(path.join(ROOT, 'assets/js/data/spell-dict.js'), spell);

console.log('topics', topics.length, 'entries', entries.length, 'misses', misses.length);
console.log('per topic', topics.map((t, i) => t + ':' + entries.filter((e) => e[5] === i).length).join(', '));
console.log('levels', [1, 2, 3].map((l) => entries.filter((e) => e[6] === l).length));
console.log('no example', entries.filter((e) => !e[3]).length);
console.log('misses:', misses.join(' '));
console.log('spell words', all.size, 'bytes', spell.length, 'vocab bytes', out.length);

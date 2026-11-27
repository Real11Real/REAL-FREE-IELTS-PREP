/* REAL IELTS — speaking analyzer: fluency, vocabulary, grammar and (when speech recognition
 * provides confidence data) a pronunciation estimate. Automated practice estimate, not an official score. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const SA = (RI.sa = {});
  const FILLERS = /\b(um+|uh+|er+|erm+|hmm+|you know|i mean|like,|sort of|kind of|basically|actually)\b/gi;
  const DISCOURSE = /\b(well|actually|to be honest|for example|for instance|on the other hand|however|because|so|in my opinion|i think|i believe|it depends|as far as i know|what i mean is|the thing is|personally|in fact|moreover|although|whereas)\b/gi;
  const SUBORD = /\b(which|who|that|because|although|though|if|when|while|whereas|since|unless|so that|in order to)\b/gi;

  SA.analyze = (answers) => {
    const all = answers.map((a) => a.text || '').join(' ');
    const wcAll = U.wordCount(all);
    const per = { 1: [], 2: [], 3: [] };
    answers.forEach((a) => per[a.part] && per[a.part].push(a));
    const wa = RI.wa.analyze(all, { speech: true, task: 2 });
    const fillers = (all.match(FILLERS) || []).length;
    const disc = new Set((all.toLowerCase().match(DISCOURSE) || [])).size;
    const sub100 = wcAll ? ((all.match(SUBORD) || []).length * 100) / wcAll : 0;
    const voiced = answers.filter((a) => a.mode === 'voice' && a.seconds > 5 && U.wordCount(a.text) > 3);
    const wpm = voiced.length ? U.sum(voiced.map((a) => U.wordCount(a.text))) / (U.sum(voiced.map((a) => a.seconds)) / 60) : null;
    const avgW = (p) => (per[p].length ? U.avg(per[p].map((a) => U.wordCount(a.text))) : null);
    const p1 = avgW(1), p2 = per[2].length ? U.sum(per[2].map((a) => U.wordCount(a.text))) : null, p3 = avgW(3);
    const issues = wa.issues.filter((i) => i.type === 'grammar' || i.type === 'vocab');
    const tips = [];
    let FC = 5.5;
    if (p1 != null) FC += p1 >= 35 ? 1 : p1 >= 20 ? 0.5 : p1 < 10 ? -1.5 : -0.5;
    if (p2 != null) FC += p2 >= 220 ? 1 : p2 >= 150 ? 0.5 : p2 < 80 ? -1.5 : -0.5;
    if (p3 != null) FC += p3 >= 45 ? 0.5 : p3 < 20 ? -1 : 0;
    if (wpm != null) FC += wpm >= 110 && wpm <= 175 ? 0.5 : wpm < 80 ? -1 : 0;
    const f100 = wcAll ? (fillers * 100) / wcAll : 0;
    FC += f100 > 8 ? -1 : f100 > 4 ? -0.5 : 0.25;
    FC += disc >= 6 ? 0.75 : disc >= 3 ? 0.4 : -0.25;
    let LR = 5.5;
    LR += wa.lexDiv >= 0.74 ? 1 : wa.lexDiv >= 0.68 ? 0.5 : wa.lexDiv < 0.58 ? -1 : 0;
    const adv = (all.toLowerCase().match(/[a-z]+/g) || []).filter((w) => w.length >= 9).length;
    LR += adv >= 12 ? 1.25 : adv >= 6 ? 0.75 : adv >= 3 ? 0.25 : -0.5;
    LR += wa.spellErr === 0 ? 0.25 : 0;
    let GRA = 5.5;
    const g100 = wcAll ? (wa.grammarErr * 100) / wcAll : 0;
    GRA += g100 === 0 ? 1.25 : g100 <= 1 ? 0.5 : g100 <= 2.5 ? -0.5 : -1.5;
    GRA += sub100 >= 6 ? 1.25 : sub100 >= 3.5 ? 0.75 : sub100 < 1.5 ? -0.75 : 0;
    GRA += /\b(had|has|have) been\b|\bwould have\b|\bif i (were|had)\b/i.test(all) ? 0.5 : 0;
    const caps = wcAll < 40 ? 3.5 : wcAll < 100 ? 5 : 9;
    const conf = answers.filter((a) => a.mode === 'voice' && a.confidence > 0).map((a) => a.confidence);
    let P = null, Pnote = '';
    if (conf.length) { const c = U.avg(conf); P = c >= 0.92 ? 8 : c >= 0.85 ? 7 : c >= 0.75 ? 6.5 : c >= 0.6 ? 6 : 5; Pnote = 'Estimated from speech-recognition clarity (' + Math.round(c * 100) + '%).'; }
    const crit = { FC: U.clamp(Math.min(FC, caps), 1, 9), LR: U.clamp(Math.min(LR, caps), 1, 9), GRA: U.clamp(Math.min(GRA, caps), 1, 9) };
    for (const k in crit) crit[k] = Math.round(crit[k] * 2) / 2;
    if (P == null) { P = Math.round(U.avg([crit.FC, crit.LR, crit.GRA]) * 2) / 2; Pnote = 'Pronunciation could not be measured from typed answers — shown as an estimate. Use the microphone for feedback.'; }
    crit.P = Math.min(P, caps);
    const band = wcAll === 0 ? 0 : Math.round(U.avg([crit.FC, crit.LR, crit.GRA, crit.P]) * 2) / 2;
    if (p1 != null && p1 < 25) tips.push('Part 1 answers average only ' + Math.round(p1) + ' words. Use the formula: direct answer + reason + example (aim for 2–3 sentences).');
    if (p2 != null && p2 < 180) tips.push('Your Part 2 talk was ' + p2 + ' words. Aim for 200–260 words: cover every bullet point and add a short story with details and feelings.');
    if (p3 != null && p3 < 40) tips.push('Develop Part 3 answers more: give an opinion, explain why, add an example and consider the other side.');
    if (f100 > 4) tips.push('You used ' + fillers + ' filler words (um, like, you know…). Replace them with thinking phrases such as "That\'s an interesting question…" or "Let me think…".');
    if (disc < 3) tips.push('Use more discourse markers to sound natural: "Well,…", "To be honest,…", "On the other hand,…", "For instance,…".');
    if (sub100 < 3.5) tips.push('Show grammatical range with complex sentences: "which…", "although…", "if I had…", "what I like most is…".');
    if (adv < 6) tips.push('Use more precise, less common vocabulary (e.g. "fascinating", "rewarding", "overwhelming") instead of "good/nice/bad".');
    if (wpm != null && wpm < 100) tips.push('Your speaking pace was ' + Math.round(wpm) + ' words per minute. Natural speech is around 120–160 wpm — practise shadowing short audio clips.');
    if (wa.grammarErr) tips.push('Grammar: ' + wa.grammarErr + ' error(s) detected in your transcript — check the highlighted phrases.');
    if (!tips.length) tips.push('Great answers! Keep practising with new topics and record yourself to monitor intonation and pace.');
    return { crit, band, wc: wcAll, wpm: wpm ? Math.round(wpm) : null, fillers, discourse: disc, issues, tips, Pnote, p1: p1 && Math.round(p1), p2, p3: p3 && Math.round(p3), wa };
  };
  SA.CRIT_NAMES = { FC: 'Fluency & Coherence', LR: 'Lexical Resource', GRA: 'Grammatical Range & Accuracy', P: 'Pronunciation' };
})();

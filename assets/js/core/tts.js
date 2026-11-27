/* REAL IELTS — text-to-speech engine for listening audio (Web Speech API).
 * Multi-speaker scripts, robust pause/resume (restart-at-chunk), watchdogs for browsers
 * that silently fail, and graceful fallback when no voice is available. */
(function () {
  'use strict';
  const RI = window.RI;
  const T = (RI.tts = {});
  const synth = window.speechSynthesis;
  let voices = [];
  const FEMALE = /female|samantha|victoria|karen|moira|tessa|serena|kate|susan|hazel|libby|sonia|natasha|zira|aria|jenny|emma|fiona|veena|amy|joanna|salli|kimberly|ivy|olivia|catherine|martha|ava|allison|nicky|shelley|sandy|flo|grandma|google uk english female|google us english/i;
  const MALE = /male|daniel|alex\b|fred|oliver|george|ryan|thomas|arthur|david|mark|guy|brian|matthew|justin|joey|james|lee|rishi|aaron|gordon|reed|rocko|eddy|grandpa|google uk english male/i;

  T.available = () => !!(synth && window.SpeechSynthesisUtterance);
  function loadVoices() {
    if (!T.available()) return [];
    const all = synth.getVoices() || [];
    const en = all.filter((v) => /^en([-_]|$)/i.test(v.lang));
    const rank = (v) => (/en[-_]GB/i.test(v.lang) ? 0 : /en[-_]AU|en[-_]NZ|en[-_]IE/i.test(v.lang) ? 1 : /en[-_]US/i.test(v.lang) ? 2 : 3) + (/google|natural|neural|premium|enhanced/i.test(v.name) ? -0.5 : 0);
    voices = en.sort((a, b) => rank(a) - rank(b));
    return voices;
  }
  T.ready = () => new Promise((resolve) => {
    if (!T.available()) return resolve([]);
    if (loadVoices().length) return resolve(voices);
    let done = false;
    const fin = () => { if (!done) { done = true; resolve(loadVoices()); } };
    try { synth.addEventListener('voiceschanged', fin, { once: true }); } catch (e) { synth.onvoiceschanged = fin; }
    setTimeout(fin, 1500);
  });
  T.voices = () => voices;

  function pickVoices(speakers) {
    const fem = voices.filter((v) => FEMALE.test(v.name) && !/\bmale\b/i.test(v.name.replace(/female/i, '')));
    const mal = voices.filter((v) => MALE.test(v.name) && !FEMALE.test(v.name));
    const pref = RI.store && RI.store.user && RI.store.user.settings.voice;
    const used = new Set();
    const out = {};
    Object.keys(speakers).forEach((id, i) => {
      const g = speakers[id].g === 'm' ? 'm' : 'f';
      let pool = g === 'f' ? fem : mal;
      if (!pool.length) pool = voices;
      let v = pool.find((x) => !used.has(x.name)) || pool[i % Math.max(1, pool.length)] || null;
      if (i === 0 && pref) { const pv = voices.find((x) => x.name === pref); if (pv) v = pv; }
      if (v) used.add(v.name);
      // if two speakers end up with the same voice, separate them by pitch
      const same = v && Object.values(out).some((o) => o.voice && o.voice.name === v.name);
      out[id] = { voice: v, pitch: same || !v ? (g === 'f' ? 1.2 : 0.8) : 1 };
    });
    return out;
  }

  function chunkText(text) {
    const parts = String(text).match(/[^.!?;]+[.!?;]*\s*/g) || [text];
    const out = [];
    let cur = '';
    for (const p of parts) {
      if ((cur + p).length > 180 && cur) { out.push(cur.trim()); cur = p; } else cur += p;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  /* play a script: lines [{s, t, say}] ; speakers {id:{g,name}} */
  T.play = (lines, speakers, opts) => {
    opts = opts || {};
    const ctl = { playing: false, finished: false, idx: 0, stopped: false };
    const chunks = [];
    lines.forEach((ln, li) => chunkText(ln.say || ln.t).forEach((c) => chunks.push({ li, s: ln.s, text: c })));
    let gen = 0, started = false, watchdog = null, endTimer = null;
    const vmap = pickVoices(speakers || { A: { g: 'f' } });
    const rate = opts.rate || (RI.store && RI.store.user ? RI.store.user.settings.rate : 1) || 1;

    function clearTimers() { clearTimeout(watchdog); clearTimeout(endTimer); }
    function speakChunk() {
      clearTimers();
      if (ctl.stopped || !ctl.playing) return;
      if (ctl.idx >= chunks.length) { ctl.playing = false; ctl.finished = true; opts.onEnd && opts.onEnd(); return; }
      const my = ++gen;
      const ch = chunks[ctl.idx];
      const u = new SpeechSynthesisUtterance(ch.text);
      const vm = vmap[ch.s] || vmap[Object.keys(vmap)[0]] || {};
      if (vm.voice) { u.voice = vm.voice; u.lang = vm.voice.lang; } else u.lang = 'en-GB';
      u.pitch = vm.pitch || 1;
      u.rate = rate;
      let gotStart = false;
      u.onstart = () => { gotStart = true; started = true; };
      const next = () => { if (my !== gen || ctl.stopped) return; clearTimers(); ctl.idx++; opts.onProgress && opts.onProgress(ctl.idx / chunks.length, chunks[Math.min(ctl.idx, chunks.length - 1)]); setTimeout(speakChunk, 60); };
      u.onend = next;
      u.onerror = (e) => {
        if (my !== gen || ctl.stopped) return;
        if (e && (e.error === 'interrupted' || e.error === 'canceled')) return;
        if (!started) { fail('no-audio'); return; }
        next();
      };
      opts.onLine && opts.onLine(ch.li, ch);
      try { synth.speak(u); } catch (e) { fail('no-audio'); return; }
      // first-utterance watchdog: some browsers never start speaking (no voices installed)
      if (!started) watchdog = setTimeout(() => { if (!gotStart && my === gen) fail('no-audio'); }, 3500);
      // per-chunk safety: browsers occasionally never fire onend
      endTimer = setTimeout(() => { if (my === gen && gotStart) { try { synth.cancel(); } catch (e) { /* */ } next(); } }, Math.max(6000, (ch.text.length * 110) / rate + 3000));
    }
    function fail(why) {
      clearTimers(); gen++;
      ctl.playing = false;
      try { synth.cancel(); } catch (e) { /* */ }
      opts.onError && opts.onError(why);
    }
    ctl.total = chunks.length;
    ctl.start = () => {
      if (!T.available()) { opts.onError && opts.onError('unsupported'); return ctl; }
      ctl.playing = true; ctl.stopped = false;
      try { synth.cancel(); } catch (e) { /* */ }
      setTimeout(speakChunk, 120);
      return ctl;
    };
    ctl.pause = () => { if (!ctl.playing) return; ctl.playing = false; gen++; clearTimers(); try { synth.cancel(); } catch (e) { /* */ } };
    ctl.resume = () => { if (ctl.playing || ctl.finished) return; ctl.playing = true; setTimeout(speakChunk, 80); };
    ctl.stop = () => { ctl.stopped = true; ctl.playing = false; gen++; clearTimers(); try { synth.cancel(); } catch (e) { /* */ } };
    ctl.restart = () => { ctl.stop(); ctl.idx = 0; ctl.finished = false; ctl.stopped = false; ctl.start(); };
    return ctl;
  };

  T.say = (text, opts) => {
    if (!T.available()) return false;
    try {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const v = voices[0];
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
      u.rate = (opts && opts.rate) || 0.92;
      synth.speak(u);
      return true;
    } catch (e) { return false; }
  };
  T.stopAll = () => { try { synth && synth.cancel(); } catch (e) { /* */ } };
  if (T.available()) loadVoices();
})();

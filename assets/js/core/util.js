/* REAL IELTS — utilities (no dependencies). Works from file:// and any static host. */
(function () {
  'use strict';
  const RI = (window.RI = window.RI || {});
  RI.data = RI.data || {};
  const U = (RI.util = {});

  U.$ = (s, el) => (el || document).querySelector(s);
  U.$$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  U.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  U.sum = (a) => a.reduce((x, y) => x + y, 0);
  U.avg = (a) => (a.length ? U.sum(a) / a.length : 0);
  U.uid = (p) => (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  U.cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  U.plural = (n, w, pw) => n + ' ' + (n === 1 ? w : pw || w + 's');
  U.debounce = (fn, ms) => { let t; return function () { clearTimeout(t); const a = arguments; t = setTimeout(() => fn.apply(this, a), ms); }; };
  U.today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  U.dayDiff = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
  U.fmtTime = (sec) => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; };
  U.fmtDate = (ts) => { try { return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } };
  U.ago = (ts) => {
    const s = (Date.now() - ts) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    if (s < 86400 * 7) return Math.floor(s / 86400) + ' d ago';
    return U.fmtDate(ts);
  };
  U.band = (b) => (b == null || isNaN(b) ? '–' : (Math.round(b * 2) / 2).toFixed(1));

  // ---------- deterministic random ----------
  U.hash = (str) => { let h = 2166136261 >>> 0; str = String(str); for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  U.rng = (seed) => {
    let a = (typeof seed === 'number' ? seed : U.hash(seed)) >>> 0;
    const f = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const r = {
      next: f,
      int: (lo, hi) => lo + Math.floor(f() * (hi - lo + 1)),
      pick: (arr) => arr[Math.floor(f() * arr.length)],
      shuffle: (arr) => { const a2 = arr.slice(); for (let i = a2.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); const t = a2[i]; a2[i] = a2[j]; a2[j] = t; } return a2; },
      sample: (arr, n) => r.shuffle(arr).slice(0, n),
      chance: (p) => f() < p,
    };
    return r;
  };

  // ---------- text helpers ----------
  const SMALL = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  U.numWord = (n) => {
    if (n < 20) return SMALL[n];
    if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + SMALL[n % 10] : '');
    if (n < 1000) return SMALL[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + U.numWord(n % 100) : '');
    return String(n);
  };
  // convert number words ("twenty-five", "a hundred") inside a normalised string into digits
  U.wordsToDigits = (s) => {
    const map = {};
    SMALL.forEach((w, i) => (map[w] = i));
    TENS.forEach((w, i) => { if (w) map[w] = i * 10; });
    return s.replace(/\b((?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|and)(?:[\s-]+(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|and))*)\b/g, (m) => {
      const parts = m.split(/[\s-]+/).filter((p) => p && p !== 'and');
      if (!parts.length) return m;
      let total = 0, cur = 0;
      for (const p of parts) {
        if (p === 'hundred') cur = (cur || 1) * 100;
        else if (p in map) cur += map[p];
        else return m;
      }
      total += cur;
      return m.trim() === 'and' ? m : String(total);
    });
  };
  // normalise an answer for comparison (IELTS-style: case-insensitive, ignores articles & punctuation)
  U.norm = (s) => {
    let t = String(s == null ? '' : s).toLowerCase().trim();
    t = t.replace(/[‘’ʼ]/g, "'").replace(/[–—]/g, '-');
    t = t.replace(/\bper\s*cent\b/g, '%').replace(/\bpercent\b/g, '%');
    t = t.replace(/\b(a\.m\.|am)\b/g, 'am').replace(/\b(p\.m\.|pm)\b/g, 'pm');
    t = t.replace(/(\d)\s*(st|nd|rd|th)\b/g, '$1');
    t = t.replace(/(\d)[.:](\d\d)\b/g, '$1:$2');
    t = t.replace(/(\d),(\d{3})\b/g, '$1$2');
    t = t.replace(/[£$€]/g, ' ').replace(/\bpounds?\b|\bdollars?\b|\beuros?\b/g, ' ');
    t = t.replace(/[^a-z0-9:%'\s-]/g, ' ').replace(/-/g, ' ').replace(/'/g, '');
    t = U.wordsToDigits(t);
    t = t.replace(/\b(the|a|an)\b/g, ' ');
    return t.replace(/\s+/g, ' ').trim();
  };
  U.words = (s) => (String(s || '').match(/[A-Za-z0-9À-ɏ]+(?:['’-][A-Za-z0-9]+)*/g) || []);
  U.wordCount = (s) => U.words(s).length;
  U.lev = (a, b) => {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  };
  U.spellOut = (word) => {
    // "Thornton" -> display "T-H-O-R-N-T-O-N", speech "T, H, O, R, N, T, O, N"
    const letters = word.toUpperCase().replace(/[^A-Z]/g, '').split('');
    const sp = [];
    for (let i = 0; i < letters.length; i++) {
      if (letters[i] === letters[i + 1]) { sp.push('double ' + letters[i]); i++; } else sp.push(letters[i]);
    }
    return { display: letters.join('-'), speech: sp.join(', ') };
  };
  U.digitsSpeech = (s) => String(s).split('').map((c) => (c === ' ' ? ',' : c === '0' ? 'oh' : c)).join(' ').replace(/ ,/g, ',');
  U.levenshteinSimilar = (a, b) => { const d = U.lev(a, b); return 1 - d / Math.max(a.length, b.length, 1); };
  // simple word diff (LCS) for drill feedback
  U.diffWords = (a, b) => {
    const A = String(a).split(/\s+/).filter(Boolean), B = String(b).split(/\s+/).filter(Boolean);
    const n = A.length, m = B.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    const eq = (x, y) => x.toLowerCase().replace(/[^a-z0-9']/g, '') === y.toLowerCase().replace(/[^a-z0-9']/g, '');
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = eq(A[i], B[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (eq(A[i], B[j])) { out.push({ t: 'same', w: B[j] }); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ t: 'del', w: A[i] }); i++; }
      else { out.push({ t: 'ins', w: B[j] }); j++; }
    }
    while (i < n) out.push({ t: 'del', w: A[i++] });
    while (j < m) out.push({ t: 'ins', w: B[j++] });
    return out;
  };

  // ---------- icons (inline SVG, stroke-based) ----------
  const I = {
    home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    book: '<path d="M4 4h10a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M18 20a2 2 0 0 0 2-2V6"/>',
    pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',
    head: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="5" height="7" rx="2"/><rect x="16" y="14" width="5" height="7" rx="2"/>',
    read: '<path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2z"/><path d="M22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
    pause: '<rect x="6" y="4" width="4" height="16" fill="currentColor"/><rect x="14" y="4" width="4" height="16" fill="currentColor"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
    replay: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    volume: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
    fire: '<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-6 6-6 9-1-1-2-2-2-4-2 2-1 5-1 7 0 4 3 7 7 7z"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    star: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    download: '<path d="M12 3v12M6 11l6 6 6-6M4 21h16"/>',
    upload: '<path d="M12 21V9M6 13l6-6 6 6M4 3h16"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    spark: '<path d="M12 2v6M12 16v6M2 12h6M16 12h6M5 5l4 4M15 15l4 4M19 5l-4 4M9 15l-4 4"/>',
  };
  U.icon = (name, cls) => '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (I[name] || '') + '</svg>';

  U.download = (filename, text, type) => {
    const blob = new Blob([text], { type: type || 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
})();

/* REAL IELTS — persistence: users (Name + User ID), progress, resume state.
 * Data lives in this browser's localStorage. Users can export/import a backup file
 * to move their progress to another device. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const P = 'realielts.v1.';
  const mem = {}; // fallback when localStorage is blocked (private mode etc.)

  const ls = {
    get(k) { try { const v = window.localStorage.getItem(P + k); return v == null ? (k in mem ? mem[k] : null) : v; } catch (e) { return k in mem ? mem[k] : null; } },
    set(k, v) { mem[k] = v; try { window.localStorage.setItem(P + k, v); return true; } catch (e) { return false; } },
    del(k) { delete mem[k]; try { window.localStorage.removeItem(P + k); } catch (e) { /* ignore */ } },
  };
  const readJSON = (k, d) => { try { const v = ls.get(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };

  const S = (RI.store = {});
  S.persistent = (() => { try { const t = '__t'; window.localStorage.setItem(t, '1'); window.localStorage.removeItem(t); return true; } catch (e) { return false; } })();

  const ID_RE = /^[a-zA-Z0-9_.-]{3,24}$/;
  S.validId = (id) => ID_RE.test(String(id || ''));
  S.normId = (id) => String(id || '').trim().toLowerCase();

  S.blankUser = (name, userId) => ({
    v: 1,
    profile: { name: name.trim(), userId: userId.trim(), createdAt: Date.now(), targetBand: 7, examDate: '', hue: U.hash(userId) % 360, dailyGoal: 30 },
    stats: { xp: 0, streak: 0, best: 0, lastDay: '', days: {}, minutes: {} },
    vocab: { cards: {}, quiz: { done: 0, correct: 0 } },
    ex: {}, // exerciseId -> {n, best, last, done, at}
    attempts: [], // summaries
    attemptData: {}, // attemptId -> full answers for review
    inProgress: {}, // examId -> runner state
    resume: null, // {route, label, at}
    coach: { log: [], coachId: 'ava' },
    badges: {},
    settings: { rate: 1, motion: true, voice: '' },
  });

  S.listUsers = () => readJSON('index', []);
  S.userExists = (id) => !!ls.get('u.' + S.normId(id));

  S.register = (name, userId) => {
    name = String(name || '').trim();
    userId = String(userId || '').trim();
    if (name.length < 2 || name.length > 40) return { ok: false, err: 'Please enter your name (2–40 characters).' };
    if (!S.validId(userId)) return { ok: false, err: 'User ID must be 3–24 characters: letters, numbers, dot, dash or underscore.' };
    if (S.userExists(userId)) return { ok: false, err: 'That User ID is already taken on this device. Log in instead, or choose another ID.' };
    const u = S.blankUser(name, userId);
    ls.set('u.' + S.normId(userId), JSON.stringify(u));
    const idx = S.listUsers().filter((x) => x.id !== S.normId(userId));
    idx.unshift({ id: S.normId(userId), name, userId, at: Date.now() });
    ls.set('index', JSON.stringify(idx.slice(0, 30)));
    return S.login(name, userId);
  };

  S.login = (name, userId) => {
    const key = 'u.' + S.normId(userId);
    const raw = ls.get(key);
    if (!raw) return { ok: false, err: 'No account with that User ID on this device. Create one, or import your backup file.' };
    let u;
    try { u = JSON.parse(raw); } catch (e) { return { ok: false, err: 'Saved data is corrupted. Import a backup or create a new account.' }; }
    if (String(u.profile.name).trim().toLowerCase() !== String(name || '').trim().toLowerCase()) return { ok: false, err: 'Name and User ID do not match. Check the spelling of your name.' };
    S.user = S.migrate(u);
    ls.set('session', S.normId(userId));
    const idx = S.listUsers().filter((x) => x.id !== S.normId(userId));
    idx.unshift({ id: S.normId(userId), name: u.profile.name, userId: u.profile.userId, at: Date.now() });
    ls.set('index', JSON.stringify(idx.slice(0, 30)));
    S.touchDay();
    return { ok: true, user: S.user };
  };

  S.migrate = (u) => {
    const b = S.blankUser(u.profile.name, u.profile.userId);
    for (const k in b) if (!(k in u)) u[k] = b[k];
    for (const k in b.profile) if (!(k in u.profile)) u.profile[k] = b.profile[k];
    for (const k in b.stats) if (!(k in u.stats)) u.stats[k] = b.stats[k];
    for (const k in b.settings) if (!(k in u.settings)) u.settings[k] = b.settings[k];
    return u;
  };

  S.restore = () => {
    const id = ls.get('session');
    if (!id) return null;
    const raw = ls.get('u.' + id);
    if (!raw) return null;
    try { S.user = S.migrate(JSON.parse(raw)); S.touchDay(); return S.user; } catch (e) { return null; }
  };

  S.logout = () => { S.save(); S.user = null; ls.del('session'); };

  let saveTimer = null;
  S.save = () => {
    if (!S.user) return;
    clearTimeout(saveTimer);
    // keep payload bounded: trim very old attempt details
    const ids = S.user.attempts.map((a) => a.id);
    const keep = new Set(ids.slice(-120));
    for (const k in S.user.attemptData) if (!keep.has(k)) delete S.user.attemptData[k];
    if (S.user.coach.log.length > 120) S.user.coach.log = S.user.coach.log.slice(-120);
    const ok = ls.set('u.' + S.normId(S.user.profile.userId), JSON.stringify(S.user));
    if (!ok && !S._warned) { S._warned = true; RI.ui && RI.ui.toast('Storage is full or blocked — export a backup from your Profile.', 'bad'); }
  };
  S.saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(S.save, 400); };

  S.deleteUser = () => {
    if (!S.user) return;
    const id = S.normId(S.user.profile.userId);
    ls.del('u.' + id);
    ls.set('index', JSON.stringify(S.listUsers().filter((x) => x.id !== id)));
    ls.del('session');
    S.user = null;
  };

  // ---------- activity / XP / streak ----------
  S.touchDay = () => {
    const u = S.user; if (!u) return;
    const t = U.today();
    if (u.stats.lastDay !== t) {
      if (u.stats.lastDay && U.dayDiff(u.stats.lastDay, t) === 1) u.stats.streak += 1;
      else u.stats.streak = 1;
      u.stats.best = Math.max(u.stats.best, u.stats.streak);
      u.stats.lastDay = t;
    }
    u.stats.days[t] = u.stats.days[t] || 0;
    S.saveSoon();
  };
  S.addXP = (n, why) => {
    const u = S.user; if (!u || !n) return;
    const before = S.level().level;
    u.stats.xp += n;
    const t = U.today();
    u.stats.days[t] = (u.stats.days[t] || 0) + n;
    S.touchDay();
    const after = S.level().level;
    if (RI.ui) {
      RI.ui.toast('+' + n + ' XP' + (why ? ' · ' + why : ''), 'xp');
      if (after > before) { RI.ui.toast('Level up! You reached level ' + after + ' 🚀', 'good'); RI.ui.confetti(); }
    }
    S.checkBadges();
    S.saveSoon();
  };
  S.level = () => {
    const xp = S.user ? S.user.stats.xp : 0;
    const level = Math.floor(Math.sqrt(xp / 60)) + 1;
    const cur = 60 * (level - 1) * (level - 1), next = 60 * level * level;
    return { level, xp, pct: (xp - cur) / (next - cur), next };
  };
  S.logMinutes = (mins) => {
    if (!S.user || !mins) return;
    const t = U.today();
    S.user.stats.minutes[t] = (S.user.stats.minutes[t] || 0) + mins;
    S.saveSoon();
  };

  // ---------- exercises & attempts ----------
  S.markExercise = (id, score, extra) => {
    const u = S.user; if (!u) return;
    const e = u.ex[id] || { n: 0, best: null };
    e.n += 1;
    e.last = score;
    e.best = e.best == null ? score : Math.max(e.best, score);
    e.done = true;
    e.at = Date.now();
    if (extra) Object.assign(e, extra);
    u.ex[id] = e;
    S.saveSoon();
  };
  S.addAttempt = (summary, detail) => {
    const u = S.user; if (!u) return;
    u.attempts.push(summary);
    if (detail) u.attemptData[summary.id] = detail;
    S.save();
  };
  S.getAttempt = (id) => (S.user ? S.user.attempts.find((a) => a.id === id) : null);

  S.setResume = (route, label) => {
    if (!S.user) return;
    S.user.resume = { route, label, at: Date.now() };
    S.saveSoon();
  };

  // ---------- module estimates ----------
  S.moduleBands = () => {
    const out = { L: null, R: null, W: null, S: null };
    if (!S.user) return out;
    const by = { L: [], R: [], W: [], S: [] };
    for (const a of S.user.attempts) {
      if (!a.bands) continue;
      for (const m in a.bands) if (by[m] && a.bands[m] != null) by[m].push({ b: a.bands[m], w: a.mode === 'practice' ? 0.6 : 1 });
    }
    for (const m in by) {
      const recent = by[m].slice(-6);
      if (!recent.length) continue;
      const wsum = U.sum(recent.map((x) => x.w));
      out[m] = Math.round((U.sum(recent.map((x) => x.b * x.w)) / wsum) * 2) / 2;
    }
    return out;
  };
  S.overall = () => {
    const b = S.moduleBands();
    const v = ['L', 'R', 'W', 'S'].map((k) => b[k]).filter((x) => x != null);
    if (!v.length) return null;
    return RI.grade ? RI.grade.overall(v) : U.avg(v);
  };

  // ---------- badges ----------
  const BADGES = [
    ['first-step', 'First Step', 'Complete your first exercise', (u) => Object.keys(u.ex).length >= 1],
    ['word-50', 'Word Collector', 'Learn 50 words', (u) => Object.values(u.vocab.cards).filter((c) => c.box >= 3).length >= 50],
    ['word-250', 'Lexical Legend', 'Learn 250 words', (u) => Object.values(u.vocab.cards).filter((c) => c.box >= 3).length >= 250],
    ['mock-1', 'Under Pressure', 'Finish a mock exam', (u) => u.attempts.some((a) => a.mode === 'mock' || a.mode === 'full')],
    ['full-1', 'Marathon', 'Finish a full-length test', (u) => u.attempts.some((a) => a.mode === 'full')],
    ['streak-3', 'On Fire', '3-day streak', (u) => u.stats.streak >= 3],
    ['streak-7', 'Unstoppable', '7-day streak', (u) => u.stats.streak >= 7],
    ['band-7', 'Band 7 Club', 'Score band 7+ in any module', (u) => u.attempts.some((a) => a.bands && Object.values(a.bands).some((b) => b >= 7))],
    ['band-9', 'Perfect Nine', 'Score band 9 in any module', (u) => u.attempts.some((a) => a.bands && Object.values(a.bands).some((b) => b >= 9))],
    ['ex-25', 'Grinder', 'Complete 25 exercises', (u) => Object.keys(u.ex).length >= 25],
  ];
  S.BADGES = BADGES;
  S.checkBadges = () => {
    const u = S.user; if (!u) return;
    for (const [id, name, , test] of BADGES) {
      if (!u.badges[id] && test(u)) {
        u.badges[id] = Date.now();
        if (RI.ui) { RI.ui.toast('🏅 Badge unlocked: ' + name, 'good'); RI.ui.confetti(); }
      }
    }
  };

  // ---------- backup ----------
  S.exportData = () => JSON.stringify({ app: 'REAL IELTS', v: 1, exportedAt: new Date().toISOString(), user: S.user }, null, 1);
  S.importData = (text) => {
    let obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, err: 'That file is not a valid REAL IELTS backup.' }; }
    const u = obj && obj.user;
    if (!u || !u.profile || !u.profile.userId || !u.profile.name) return { ok: false, err: 'Backup file is missing user information.' };
    ls.set('u.' + S.normId(u.profile.userId), JSON.stringify(S.migrate(u)));
    const idx = S.listUsers().filter((x) => x.id !== S.normId(u.profile.userId));
    idx.unshift({ id: S.normId(u.profile.userId), name: u.profile.name, userId: u.profile.userId, at: Date.now() });
    ls.set('index', JSON.stringify(idx.slice(0, 30)));
    return S.login(u.profile.name, u.profile.userId);
  };
})();

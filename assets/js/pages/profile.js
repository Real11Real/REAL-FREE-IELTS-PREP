/* REAL IELTS — profile, goals, settings, backup/restore, logout. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const S = RI.store;
  const UI = RI.ui;
  RI.pages = RI.pages || {};

  function render() {
    const u = S.user;
    const p = u.profile;
    const L = S.level();
    return '<div class="page"><div class="page-head"><div><div class="eyebrow">Your account</div><h1 class="page-title">Profile & settings</h1></div></div>' +
      '<div class="grid g3"><div class="card spot"><div class="row" style="gap:16px;flex-wrap:nowrap"><div class="uavatar" style="--h:' + p.hue + ';width:64px;height:64px;font-size:24px">' + U.esc(p.name.trim()[0].toUpperCase()) + '</div><div><h3 style="font-size:20px">' + U.esc(p.name) + '</h3><div class="mono muted">@' + U.esc(p.userId) + '</div><div class="muted" style="font-size:13px">Member since ' + U.fmtDate(p.createdAt) + '</div></div></div>' +
      '<div class="stack mt2"><div class="row between"><span class="muted">Level</span><b>' + L.level + ' (' + L.xp + ' XP)</b></div><div class="row between"><span class="muted">Current streak</span><b>🔥 ' + u.stats.streak + ' days</b></div><div class="row between"><span class="muted">Exercises completed</span><b>' + Object.keys(u.ex).length + '</b></div><div class="row between"><span class="muted">Tests taken</span><b>' + u.attempts.length + '</b></div></div>' +
      '<div class="feedback mt2" style="background:rgba(212,255,63,.06);border:1px solid rgba(212,255,63,.25);font-size:13.5px">🔑 To log in again you need your <b>name</b> and User ID <b class="mono">' + U.esc(p.userId) + '</b>. Progress is stored in this browser — export a backup to use another device.</div></div>' +
      '<div class="card spot span2"><div class="card-title">Goals</div><div class="grid g2"><label class="field"><span>Target band</span><select class="select" id="p-target">' + [5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9].map((b) => '<option value="' + b + '"' + (b === p.targetBand ? ' selected' : '') + '>Band ' + b.toFixed(1) + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Exam date</span><input class="input" type="date" id="p-date" value="' + U.esc(p.examDate || '') + '"></label><label class="field"><span>Display name</span><input class="input" id="p-name" value="' + U.esc(p.name) + '" maxlength="40"><div class="hint">Changing your name changes what you type to log in.</div></label>' +
      '<label class="field"><span>Daily study goal</span><select class="select" id="p-goal">' + [15, 30, 45, 60, 90, 120].map((m) => '<option value="' + m + '"' + (m === p.dailyGoal ? ' selected' : '') + '>' + m + ' minutes</option>').join('') + '</select></label></div>' +
      '<div class="card-title mt">Audio & display</div><div class="grid g2"><label class="field"><span>Listening voice speed: <b id="rate-v">' + u.settings.rate.toFixed(2) + '×</b></span><input type="range" id="p-rate" min="0.75" max="1.25" step="0.05" value="' + u.settings.rate + '" style="width:100%;accent-color:var(--lime)"></label>' +
      '<label class="field"><span>Preferred voice</span><select class="select" id="p-voice"><option value="">Automatic (best available)</option></select></label>' +
      '<label class="row" style="gap:10px;cursor:pointer"><input type="checkbox" id="p-motion" ' + (u.settings.motion !== false ? 'checked' : '') + ' style="width:20px;height:20px;accent-color:var(--lime)"> <span>Motion effects & animations</span></label><div><button class="btn btn-sm" id="p-test-voice">' + U.icon('volume') + ' Test voice</button></div></div>' +
      '<div class="row mt2"><button class="btn btn-lime" id="p-save">Save changes</button></div></div></div>' +
      '<div class="grid g2 mt"><div class="card spot"><div class="card-title">Backup & devices</div><p class="muted">Download all your progress as a file, then import it on another device or browser from the login page.</p><div class="row"><button class="btn" id="p-export">' + U.icon('download') + ' Export backup</button><button class="btn btn-ghost" id="p-import">' + U.icon('upload') + ' Import backup</button><input type="file" id="p-file" accept=".json,application/json" class="hidden"></div></div>' +
      '<div class="card spot"><div class="card-title">Account</div><div class="row"><button class="btn" id="p-logout">' + U.icon('logout') + ' Log out</button><button class="btn btn-danger" id="p-delete">Delete account & data</button></div><p class="muted mt" style="font-size:13px">Deleting removes this account from this browser permanently.</p></div></div></div>';
  }
  function mount(el) {
    const u = S.user;
    RI.tts.ready().then((voices) => {
      const sel = U.$('#p-voice', el);
      if (!sel) return;
      voices.forEach((v) => { const o = document.createElement('option'); o.value = v.name; o.textContent = v.name + ' (' + v.lang + ')'; if (v.name === u.settings.voice) o.selected = true; sel.appendChild(o); });
      if (!voices.length) { const o = document.createElement('option'); o.disabled = true; o.textContent = 'No English voices found in this browser'; sel.appendChild(o); }
    });
    U.$('#p-rate', el).addEventListener('input', (e) => { U.$('#rate-v', el).textContent = (+e.target.value).toFixed(2) + '×'; });
    U.$('#p-test-voice', el).addEventListener('click', () => {
      const r = +U.$('#p-rate', el).value;
      RI.tts.ready().then(() => { if (!RI.tts.say('Welcome to REAL IELTS. This is how the listening voice sounds.', { rate: r })) UI.toast('Speech audio is not available in this browser', 'bad'); });
    });
    U.$('#p-save', el).addEventListener('click', () => {
      const name = U.$('#p-name', el).value.trim();
      if (name.length < 2) { UI.toast('Name must be at least 2 characters', 'bad'); return; }
      u.profile.name = name;
      u.profile.targetBand = +U.$('#p-target', el).value;
      u.profile.examDate = U.$('#p-date', el).value;
      u.profile.dailyGoal = +U.$('#p-goal', el).value;
      u.settings.rate = +U.$('#p-rate', el).value;
      u.settings.voice = U.$('#p-voice', el).value;
      u.settings.motion = U.$('#p-motion', el).checked;
      document.body.classList.toggle('no-motion', !u.settings.motion);
      S.save();
      UI.toast('Profile saved', 'good');
      RI.router.resetShell();
      RI.router.refresh();
    });
    U.$('#p-export', el).addEventListener('click', () => { U.download('real-ielts-backup-' + u.profile.userId + '-' + U.today() + '.json', S.exportData()); UI.toast('Backup downloaded', 'good'); });
    const file = U.$('#p-file', el);
    U.$('#p-import', el).addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      const f = file.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => { const res = S.importData(String(rd.result)); if (!res.ok) { UI.toast(res.err, 'bad'); return; } UI.toast('Backup imported', 'good'); RI.router.resetShell(); location.hash = '#/dashboard'; };
      rd.readAsText(f);
    });
    U.$('#p-logout', el).addEventListener('click', () => { S.logout(); RI.router.resetShell(); UI.toast('Logged out. See you soon!', 'good'); location.hash = '#/'; });
    U.$('#p-delete', el).addEventListener('click', () => {
      UI.confirm('Delete your account?', 'This permanently removes <b>@' + U.esc(u.profile.userId) + '</b> and all progress from this browser. Export a backup first if you might need it.', 'Delete everything', 'Cancel').then((y) => { if (!y) return; S.deleteUser(); RI.router.resetShell(); UI.toast('Account deleted', 'good'); location.hash = '#/'; });
    });
  }
  RI.pages.profile = { title: 'Profile', shell: true, auth: true, render, mount };
})();

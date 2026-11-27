/* REAL IELTS — registration & login with Name + User ID. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const S = RI.store;
  const UI = RI.ui;
  RI.pages = RI.pages || {};

  function render(ctx) {
    const reg = ctx.extra.tab !== 'login';
    const recent = S.listUsers().slice(0, 5);
    return '<div class="auth">' +
      '<div class="auth-side"><div>' + RI.shell.logo() + '</div>' +
      '<div><h2>' + UI.splitHeading('Your|band 9|journey', 0.1) + '</h2><p class="quote mt2">"Small daily steps compound. Ten words, one listening section and one paragraph a day will change your score."<br><span class="lime">— Ava, Head Coach</span></p></div>' +
      '<div class="row" style="gap:10px">' + RI.data.coaches.map((c) => '<div class="avatar-orb sm" title="' + c.name + ' · ' + c.role + '" style="--c1:' + c.c1 + ';--c2:' + c.c2 + '">' + c.name[0] + '</div>').join('') + '<span class="muted" style="font-size:13px">Your coaches are ready.</span></div></div>' +
      '<div class="auth-main"><div class="auth-box fade-up">' +
      '<a href="#/" class="muted" style="font-size:14px">← Back to home</a>' +
      '<h1 class="mt">' + (reg ? 'Create your ID' : 'Welcome back') + '</h1><p class="muted">' + (reg ? 'No email or password needed — just your name and a User ID you\'ll remember.' : 'Enter the name and User ID you registered with to continue where you left off.') + '</p>' +
      '<div class="auth-tabs ' + (reg ? '' : 'right') + '"><span class="slider"></span><button class="' + (reg ? 'on' : '') + '" data-tab="register">Register</button><button class="' + (reg ? '' : 'on') + '" data-tab="login">Log in</button></div>' +
      '<form id="auth-form" novalidate>' +
      '<label class="field"><span>Your name</span><input class="input" id="f-name" name="name" autocomplete="name" maxlength="40" placeholder="e.g. Aisha Rahman" required data-focus></label>' +
      '<label class="field"><span>User ID</span><input class="input" id="f-id" name="userid" autocomplete="username" maxlength="24" placeholder="e.g. aisha2026" autocapitalize="off" spellcheck="false" required><div class="hint">' + (reg ? '3–24 characters: letters, numbers, dot, dash or underscore. Write it down — you\'ll need it to log in.' : 'Your User ID is not case-sensitive.') + '</div></label>' +
      (reg ? '<label class="field"><span>Target band</span><select class="select" id="f-target">' + [6, 6.5, 7, 7.5, 8, 8.5, 9].map((b) => '<option value="' + b + '"' + (b === 7 ? ' selected' : '') + '>Band ' + b.toFixed(1) + '</option>').join('') + '</select></label>' : '') +
      '<div class="form-err" id="f-err" role="alert"></div>' +
      '<button class="btn btn-lime btn-lg" style="width:100%" type="submit">' + (reg ? 'Create account & start' : 'Log in') + ' <span class="arrow">→</span></button></form>' +
      (!reg && recent.length ? '<div class="mt2"><div class="muted" style="font-size:13px">Recent IDs on this device</div><div class="recent-users">' + recent.map((r) => '<button class="chip" data-fill="' + U.esc(r.userId) + '">@' + U.esc(r.userId) + '</button>').join('') + '</div></div>' : '') +
      '<div class="mt2 muted" style="font-size:13.5px">Moving from another device? <button class="link" id="import-btn" style="background:none">Import your backup file</button><input type="file" id="import-file" accept=".json,application/json" class="hidden"></div>' +
      (S.persistent ? '' : '<div class="feedback no" style="font-size:13.5px">⚠️ Your browser is blocking local storage (private mode?). Your progress will be lost when you close this tab unless you export a backup.</div>') +
      '</div></div></div>';
  }

  function mount(el, ctx) {
    const reg = ctx.extra.tab !== 'login';
    U.$$('[data-tab]', el).forEach((b) => b.addEventListener('click', () => { location.hash = '#/' + b.getAttribute('data-tab'); }));
    U.$$('[data-fill]', el).forEach((b) => b.addEventListener('click', () => { U.$('#f-id', el).value = b.getAttribute('data-fill'); U.$('#f-name', el).focus(); }));
    const err = U.$('#f-err', el);
    setTimeout(() => { const f = U.$('#f-name', el); if (f) f.focus(); }, 80);
    U.$('#auth-form', el).addEventListener('submit', (e) => {
      e.preventDefault();
      const name = U.$('#f-name', el).value, id = U.$('#f-id', el).value;
      U.$$('.input', el).forEach((i) => i.classList.remove('err'));
      if (!name.trim()) { err.textContent = 'Please enter your name.'; U.$('#f-name', el).classList.add('err'); return; }
      if (!id.trim()) { err.textContent = 'Please enter a User ID.'; U.$('#f-id', el).classList.add('err'); return; }
      const res = reg ? S.register(name, id) : S.login(name, id);
      if (!res.ok) { err.textContent = res.err; (/name/i.test(res.err) && !/ID/.test(res.err) ? U.$('#f-name', el) : U.$('#f-id', el)).classList.add('err'); return; }
      if (reg) { const t = U.$('#f-target', el); if (t) S.user.profile.targetBand = +t.value; S.save(); }
      RI.router.resetShell();
      UI.toast(reg ? 'Welcome aboard, ' + S.user.profile.name.split(' ')[0] + '! 🎉' : 'Welcome back, ' + S.user.profile.name.split(' ')[0] + '!', 'good');
      if (reg) UI.confetti();
      location.hash = '#/dashboard';
    });
    const file = U.$('#import-file', el);
    U.$('#import-btn', el).addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      const f = file.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        const res = S.importData(String(rd.result));
        if (!res.ok) { err.textContent = res.err; return; }
        RI.router.resetShell();
        UI.toast('Backup imported — welcome back, ' + S.user.profile.name.split(' ')[0] + '!', 'good');
        location.hash = '#/dashboard';
      };
      rd.readAsText(f);
    });
  }
  RI.pages.auth = { title: 'Sign in', shell: false, auth: false, fx: 'hero', render, mount };
})();

/* REAL IELTS — AI coaching staff: chat with specialist coaches + personalised 7-day study plan. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const S = RI.store;
  RI.pages = RI.pages || {};
  const MODN = { L: 'Listening', R: 'Reading', W: 'Writing', S: 'Speaking', V: 'Vocabulary', F: 'Full test' };

  function render(ctx) {
    const tab = ctx.params[0] === 'plan' ? 'plan' : 'chat';
    const u = S.user;
    const cid = u.coach.coachId || 'ava';
    const list = RI.data.coaches.map((c) => '<button class="coach-pick ' + (c.id === cid ? 'on' : '') + '" data-coach="' + c.id + '"><div class="avatar-orb sm" style="--c1:' + c.c1 + ';--c2:' + c.c2 + '">' + c.name[0] + '</div><div><b>' + c.name + '</b><span>' + c.role + '</span></div></button>').join('');
    const head = '<div class="page-head"><div><div class="eyebrow">Personal coaching</div><h1 class="page-title">Your coaching staff</h1><p class="page-sub">Five specialist coaches who read every result you produce. Ask questions, get strategy, and follow a plan built from your real data.</p></div><div class="tabs"><a class="tab ' + (tab === 'chat' ? 'on' : '') + '" href="#/coach">Chat</a><a class="tab ' + (tab === 'plan' ? 'on' : '') + '" href="#/coach/plan">Study plan</a></div></div>';
    if (tab === 'plan') return '<div class="page">' + head + planHTML() + '</div>';
    return '<div class="page">' + head + '<div class="coach-layout"><div class="card coach-list">' + list + '</div><div class="card chat"><div class="chat-head" id="chat-head"></div><div class="chat-log" id="chat-log"></div><div class="quick" id="quick"></div><form class="chat-input" id="chat-form"><input class="input" id="chat-in" placeholder="Ask your coach anything…" autocomplete="off"><button class="btn btn-lime" type="submit">Send</button></form></div></div></div>';
  }
  function planHTML() {
    const p = RI.coach.plan();
    const I = RI.coach.insights();
    return '<div class="grid g3"><div class="card spot span2"><div class="card-title">Your 7-day plan · focus: ' + MODN[p.weak] + (p.intense ? ' · intensive mode' : '') + '</div>' + p.days.map((d, i) => '<div class="plan-day"><b>' + (i === 0 ? 'Today' : d.label) + '</b><div class="stack" style="gap:8px">' + d.tasks.map((t) => '<a class="rec-item" href="' + t.route + '"><span class="ic mod-' + t.mod + '">' + (t.mod === 'F' ? '★' : t.mod) + '</span><span class="t"><b>' + U.esc(t.t) + '</b><span>' + MODN[t.mod] + '</span></span><span class="muted">→</span></a>').join('') + '</div></div>').join('') + '</div>' +
      '<div class="stack"><div class="card spot"><div class="card-title">Why this plan?</div><p style="line-height:1.7;margin:0">' + RI.coach.summaryHTML() + '</p></div><div class="card spot"><div class="card-title">Plan rules</div><ul style="margin:0;padding-left:18px;color:var(--text-2);line-height:1.8"><li>Vocabulary every day (spaced repetition).</li><li>Most time goes to your weakest module.</li><li>A timed section mock mid-week.</li><li>A full mock test at the end of the week.</li>' + (I.daysLeft != null && I.daysLeft < 21 ? '<li><b class="lime">Exam soon:</b> extra writing every day.</li>' : '<li>Set your exam date in <a class="link" href="#/profile">Profile</a> for an intensive plan.</li>') + '</ul></div></div></div>';
  }
  let busy = false;
  function mount(el, ctx) {
    if (ctx.params[0] === 'plan') return;
    const u = S.user;
    const log = U.$('#chat-log', el);
    const draw = () => {
      const c = RI.coach.byId(u.coach.coachId || 'ava');
      U.$('#chat-head', el).innerHTML = '<div class="avatar-orb sm" style="--c1:' + c.c1 + ';--c2:' + c.c2 + '">' + c.name[0] + '</div><div><b>' + c.name + '</b><div class="muted" style="font-size:12.5px">' + c.role + ' · <span class="lime">● online</span></div></div>';
      const msgs = u.coach.log.filter((m) => m.c === c.id);
      log.innerHTML = '<div class="msg ai">' + U.esc(c.hello) + '</div>' + (c.id === 'ava' ? '<div class="msg ai">' + RI.coach.summaryHTML() + '</div>' : '') + msgs.map((m) => '<div class="msg ' + m.r + '">' + (m.r === 'me' ? U.esc(m.t) : m.t) + '</div>').join('');
      log.scrollTop = log.scrollHeight;
      const kb = RI.data.kb.filter((e) => e.c === c.id).slice(0, 3).map((e) => e.q);
      U.$('#quick', el).innerHTML = ['What should I do today?', 'How am I doing?'].concat(kb).map((q) => '<button class="chip" data-q="' + U.esc(q) + '">' + U.esc(q) + '</button>').join('');
    };
    const send = (text) => {
      text = String(text || '').trim();
      if (!text || busy) return;
      busy = true;
      const cid = u.coach.coachId || 'ava';
      u.coach.log.push({ c: cid, r: 'me', t: text, at: Date.now() });
      log.insertAdjacentHTML('beforeend', '<div class="msg me">' + U.esc(text) + '</div><div class="msg ai typing" id="typing"><i></i><i></i><i></i></div>');
      log.scrollTop = log.scrollHeight;
      setTimeout(() => {
        busy = false;
        const ans = RI.coach.reply(cid, text);
        u.coach.log.push({ c: cid, r: 'ai', t: ans, at: Date.now() });
        S.saveSoon();
        const t = U.$('#typing', el);
        if (t) t.remove();
        log.insertAdjacentHTML('beforeend', '<div class="msg ai">' + ans + '</div>');
        log.scrollTop = log.scrollHeight;
      }, 450 + Math.random() * 450);
    };
    draw();
    el.addEventListener('click', (e) => {
      const p = e.target.closest('[data-coach]');
      if (p) { u.coach.coachId = p.getAttribute('data-coach'); S.saveSoon(); U.$$('[data-coach]', el).forEach((x) => x.classList.toggle('on', x === p)); draw(); return; }
      const q = e.target.closest('[data-q]');
      if (q) send(q.getAttribute('data-q'));
    });
    U.$('#chat-form', el).addEventListener('submit', (e) => { e.preventDefault(); const i = U.$('#chat-in', el); send(i.value); i.value = ''; });
  }
  RI.pages.coach = { title: 'AI Coaches', shell: true, auth: true, render, mount };
})();

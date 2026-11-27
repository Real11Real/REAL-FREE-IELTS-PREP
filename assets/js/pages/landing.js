/* REAL IELTS — landing page (logged-out). Kinetic type, 3D floating UI stage, marquees, bento grid. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const UI = RI.ui;
  RI.pages = RI.pages || {};
  let timers = [];

  function render() {
    const C = RI.content;
    const nV = RI.data.vocab.length, nW = C.writingCount(), nL = C.listeningCount(), nM = C.MOCKS * 4, nF = C.FULL;
    const words = U.rng('marquee').sample(RI.data.vocab.filter((e) => e[6] >= 2 && e[0].length < 14), 40).map((e) => e[0]);
    const mq = (arr) => '<span>' + arr.map(U.esc).join('</span><span>') + '</span>';
    const coaches = RI.data.coaches;
    return '<div class="landing">' +
      '<nav class="l-nav">' + RI.shell.logo() + '<div class="l-nav-links"><a href="#features" data-scroll="features">Features</a><a href="#coaches" data-scroll="coaches">Coaches</a><a href="#how" data-scroll="how">How it works</a></div><div class="l-nav-cta"><a class="btn btn-sm btn-ghost" href="#/login">Log in</a><a class="btn btn-sm btn-lime" href="#/register">Start free <span class="arrow">→</span></a></div></nav>' +
      // HERO
      '<section class="hero"><div>' +
      '<div class="hero-pill"><b>100% FREE</b><span class="dot"></span> No credit card · No limits · Works offline</div>' +
      '<h1>' + UI.splitHeading('Train for|<span class="row2">Band <span class="grad-text">9</span></span>', 0.15) + '</h1>' +
      '<p class="hero-sub">The IELTS lab that coaches you like a personal tutor — instant mistake detection, real exam simulations and an AI coaching team that knows your weak spots.</p>' +
      '<div class="hero-rot">Master <span class="rotator"><span>Listening</span><span>Reading</span><span>Writing</span><span>Speaking</span><span>Vocabulary</span></span></div>' +
      '<div class="hero-cta"><a class="btn btn-lime btn-lg magnetic" href="#/register">Create free account <span class="arrow">→</span></a><a class="btn btn-lg btn-ghost magnetic" href="#/login">I already have an ID</a></div>' +
      '<div class="hero-meta"><div><b data-count="' + nV + '">0</b>vocabulary words</div><div><b data-count="' + (nM + nF) + '">0</b>mock exams</div><div><b data-count="' + (nW + nL) + '">0</b>smart exercises</div></div>' +
      '</div>' +
      '<div class="stage" id="stage"><div class="stage-inner" id="stage-inner"><div class="orb"></div>' +
      '<div class="float-card fc-band"><div class="fc-label"><span>Overall band</span><span>Mock 07</span></div><div class="ring-wrap">' + UI.ring(8.5, 9, 120, { w: 9 }) + '<div class="ring-val"><div>8.5<small>BAND</small></div></div></div><div class="mini-bars"><div><i style="--h:94%"></i>L 9.0</div><div><i style="--h:89%"></i>R 8.5</div><div><i style="--h:78%"></i>W 7.5</div><div><i style="--h:86%"></i>S 8.0</div></div></div>' +
      '<div class="float-card fc-wave"><div class="fc-label"><span>🎧 Part 4 · Lecture</span><span>02:14</span></div><div class="eq">' + Array.from({ length: 32 }, (_, i) => '<i style="animation-delay:' + (i * 0.06).toFixed(2) + 's"></i>').join('') + '</div><div class="muted" style="font-size:12.5px;margin-top:8px">Q34 · Coral needs warm, shallow ___ <b class="lime">water ✓</b></div></div>' +
      '<div class="float-card fc-essay"><div class="fc-label"><span>✍️ Task 2 checker</span><span class="lime">3 fixes</span></div><div class="essay-lines">Nowadays <u>peoples</u> believe technology <em>has transformed</em> education. <u>I am agree</u> that online learning offers <em>unprecedented</em> flexibility, <u>however</u> it…</div></div>' +
      '<div class="float-card fc-chip"><span style="font-size:20px">⚡</span>+120 XP · Full test complete</div>' +
      '</div></div></section>' +
      // MARQUEES
      '<div class="marquee tilted"><div class="marquee-track">' + mq(words.slice(0, 20)) + mq(words.slice(0, 20)) + '</div></div>' +
      '<div class="marquee tilted alt rev"><div class="marquee-track">' + mq(['Listening', 'Reading', 'Writing', 'Speaking', 'Vocabulary', 'Mock tests', 'AI coaching', 'Band 9']) + mq(['Listening', 'Reading', 'Writing', 'Speaking', 'Vocabulary', 'Mock tests', 'AI coaching', 'Band 9']) + '</div></div>' +
      // STATS
      '<section class="section" id="features"><div class="reveal"><div class="eyebrow">Everything you need</div><h2 class="section-title">A complete coaching<br><span class="outline-text">system</span>, not a quiz app.</h2><p class="section-lead">Every exercise detects your mistakes automatically, explains why, and tells you exactly what to do next.</p></div>' +
      '<div class="stats-row reveal" data-count-on-reveal>' +
      [[nV, 'IELTS vocabulary words'], [nW, 'writing exercises'], [nL, 'listening exercises'], [nM, 'section mock exams'], [nF, 'full-length tests']].map((s) => '<div class="stat spot"><b data-count="' + s[0] + '">0</b><span>' + s[1] + '</span></div>').join('') + '</div>' +
      // BENTO
      '<div class="bento">' +
      '<div class="card spot tilt b-a reveal" data-tilt="4"><div><div class="badge lime">Writing</div><h3 class="mt">Your essays, x-rayed.</h3><p>Grammar, spelling, vocabulary, cohesion and task response are analysed instantly. Every mistake is highlighted with a fix and the reason behind it — plus an estimated band for all four criteria.</p></div><div class="bento-visual"><div class="type-demo" id="type-demo"></div></div></div>' +
      '<div class="card spot tilt b-b reveal" data-tilt="6" style="--d:.1s"><div><div class="badge cyan">Vocabulary</div><h3 class="mt">' + nV.toLocaleString() + ' words</h3><p>Flashcards with spaced repetition, pronunciation and 4 quiz types.</p></div><div class="bento-visual"><div class="flip-demo"><div class="fd"><div class="f1">mitigate</div><div class="f2">to make less severe</div></div><div class="fd"><div class="f1">pivotal</div><div class="f2">of crucial importance</div></div><div class="fd"><div class="f1">surge</div><div class="f2">a sudden increase</div></div></div></div></div>' +
      '<div class="card spot tilt b-c reveal" data-tilt="6"><div><div class="badge violet">Listening</div><h3 class="mt">Real voices, real traps</h3><p>Conversations and lectures with spelled names, numbers and self-corrections — just like the exam.</p></div><div class="bento-visual"><div class="eq">' + Array.from({ length: 26 }, (_, i) => '<i style="animation-delay:' + (i * 0.08).toFixed(2) + 's"></i>').join('') + '</div></div></div>' +
      '<div class="card spot tilt b-d reveal" data-tilt="6" style="--d:.1s"><div><div class="badge warn">Mock exams</div><h3 class="mt">Exam pressure, solved</h3><p>Timed section mocks and full tests with automatic band scores.</p></div><div class="bento-visual timer-demo"><div class="ring-wrap" style="width:84px;height:84px;margin:0">' + UI.ring(42, 60, 84, { c1: '#ffc53d', c2: '#ff4fa3' }) + '</div><div><div class="clock" id="clock-demo">42:00</div><div class="muted" style="font-size:12.5px">Reading · Passage 2</div></div></div></div>' +
      '<div class="card spot tilt b-e reveal" data-tilt="6" style="--d:.2s"><div><div class="badge good">Coaching</div><h3 class="mt">A team of coaches</h3><p>They read your results and plan your week.</p></div><div class="bento-visual chat-demo"><div class="bub me">What should I do today?</div><div class="bub ai">Your weakest area is True/False/Not Given (6/14 wrong). Start with Reading 4 →</div></div></div>' +
      '<div class="card spot tilt b-f reveal" data-tilt="4"><div><div class="badge lime">Progress</div><h3 class="mt">Resume anywhere</h3><p>Log in with your name and User ID and continue exactly where you stopped — mid-essay, mid-mock, mid-flashcard.</p></div><div class="bento-visual line-demo"><svg viewBox="0 0 300 120" preserveAspectRatio="none"><defs><linearGradient id="lg1" x1="0" x2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#d4ff3f"/></linearGradient></defs><path class="l" d="M0,105 C40,100 60,85 90,82 S150,70 170,55 S230,40 260,22 S290,12 300,8" fill="none" stroke="url(#lg1)" stroke-width="4" stroke-linecap="round"/></svg></div></div>' +
      '<div class="card spot tilt b-g reveal" data-tilt="4" style="--d:.1s"><div><div class="badge bad">Mistake review</div><h3 class="mt">See exactly where you went wrong</h3><p>After every test, answers are highlighted in the transcript or passage, mistakes are classified (spelling, plural, word limit, distractor…) and each one comes with an actionable tip.</p></div><div class="bento-visual"><div class="review-q no" style="margin:0"><div class="rq-top"><span class="qn" style="background:var(--bad);color:#200">7</span><div>Spelling: <s style="color:var(--bad)">acommodation</s> → <b style="color:var(--good)">accommodation</b><div class="tip" style="margin-top:6px">💡 Double c, double m. Misspelt answers score zero.</div></div></div></div></div></div>' +
      '</div></section>' +
      // COACHES
      '<section class="section" id="coaches"><div class="reveal"><div class="eyebrow">Your personal staff</div><h2 class="section-title">Meet your<br>coaching team</h2><p class="section-lead">Five specialist AI coaches that analyse every answer you give and adapt your plan — available 24/7, completely free.</p></div>' +
      '<div class="coach-row">' + coaches.map((c, i) => '<div class="card spot coach-card hover-lift reveal" style="--d:' + (i * 0.08).toFixed(2) + 's"><div class="avatar-orb" style="--c1:' + c.c1 + ';--c2:' + c.c2 + '">' + c.name[0] + '</div><h4>' + c.name + '</h4><div class="role">' + c.role + '</div><p>' + c.bio + '</p></div>').join('') + '</div></section>' +
      // HOW
      '<section class="section" id="how"><div class="reveal"><div class="eyebrow">How it works</div><h2 class="section-title">Three steps<br>to band 9</h2></div><div class="steps">' +
      [['01', 'Create your ID', 'Pick a User ID and enter your name. No email, no password, no payment. Your progress saves automatically.'], ['02', 'Find your level', 'Do one short exercise in each module. Your coaches calculate your band and pinpoint weaknesses.'], ['03', 'Follow your plan', 'Daily tasks, spaced-repetition vocabulary and weekly mock tests until you hit your target.']].map((s, i) => '<div class="card spot step reveal" style="--d:' + i * 0.12 + 's"><div class="n grad-text">' + s[0] + '</div><h4>' + s[1] + '</h4><p>' + s[2] + '</p></div>').join('') + '</div></section>' +
      // CTA
      '<section class="big-cta"><div class="halo"></div><div class="reveal"><div class="eyebrow" style="justify-content:center">Your future starts today</div><h2>Ready for<br><span class="grad-text">Band 9?</span></h2><p class="section-lead" style="margin:24px auto 34px">Join for free in 10 seconds. No email needed.</p><a class="btn btn-lime btn-lg magnetic" href="#/register">Start training now <span class="arrow">→</span></a></div></section>' +
      '<footer class="l-footer"><div>' + RI.shell.logo() + '<p style="margin-top:12px;max-width:420px">Free IELTS preparation for everyone. Scores are automated practice estimates.</p></div><div style="max-width:460px;font-size:13px">IELTS is a registered trademark of the British Council, IDP: IELTS Australia and Cambridge University Press & Assessment. REAL IELTS is an independent practice platform and is not affiliated with or endorsed by them. Vocabulary definitions: Princeton WordNet.</div></footer>' +
      '</div>';
  }

  function mount(el) {
    UI.countUp(U.$('.hero-meta', el));
    // smooth anchors
    U.$$('[data-scroll]', el).forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const t = document.getElementById(a.getAttribute('data-scroll')); if (t) t.scrollIntoView({ behavior: 'smooth' }); }));
    // stage parallax
    const stage = U.$('#stage', el), inner = U.$('#stage-inner', el);
    if (stage && !UI.reduced()) {
      const onMove = (e) => { const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5; inner.style.transform = 'rotateY(' + (-16 + x * 14) + 'deg) rotateX(' + (8 - y * 10) + 'deg)'; };
      window.addEventListener('pointermove', onMove);
      timers.push(() => window.removeEventListener('pointermove', onMove));
    }
    // typewriter demo
    const td = U.$('#type-demo', el);
    const parts = [['In my opinion, ', ''], ['peoples', 'u'], [' should invest more ', ''], ['on', 'u'], [' renewable energy because it ', ''], ['significantly reduces', 'em'], [' emissions.', '']];
    let pi = 0, ci = 0, out = '', pause = 0;
    const typeTick = () => {
      if (!td || !td.isConnected) return;
      if (pause > 0) { pause--; if (pause === 0) { pi = 0; ci = 0; out = ''; } return; }
      if (pi >= parts.length) { pause = 45; return; }
      const [txt, tag] = parts[pi];
      ci++;
      const seg = txt.slice(0, ci);
      const html = tag ? '<' + tag + '>' + U.esc(seg) + '</' + tag + '>' : U.esc(seg);
      td.innerHTML = '<span class="essay-lines" style="font-family:var(--mono)">' + out + html + '</span><span class="caret"></span>';
      if (ci >= txt.length) { out += html; pi++; ci = 0; }
    };
    const t1 = setInterval(typeTick, 55);
    timers.push(() => clearInterval(t1));
    // clock demo
    let sec = 42 * 60;
    const cd = U.$('#clock-demo', el);
    const t2 = setInterval(() => { sec = sec > 0 ? sec - 1 : 42 * 60; if (cd) cd.textContent = U.fmtTime(sec); }, 1000);
    timers.push(() => clearInterval(t2));
  }
  function unmount() { timers.forEach((f) => f()); timers = []; }

  RI.pages.landing = { title: '', shell: false, auth: false, fx: 'hero', render, mount, unmount };
})();

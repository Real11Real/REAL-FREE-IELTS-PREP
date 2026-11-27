/* REAL IELTS — UI kit: toasts, modals, confetti, rings, counters, motion helpers. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const UI = (RI.ui = {});

  UI.reduced = () => (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || document.body.classList.contains('no-motion');

  UI.toast = (msg, type, ms) => {
    const root = document.getElementById('toasts');
    if (!root) return;
    const last = root.lastElementChild;
    if (last && last.getAttribute('data-msg') === msg && !last.classList.contains('out')) return;
    const el = document.createElement('div');
    el.setAttribute('data-msg', msg);
    el.className = 'toast ' + (type || '');
    const ic = { good: '✅', bad: '⚠️', xp: '⚡', info: '💡' }[type] || '✨';
    el.innerHTML = '<span>' + ic + '</span><span>' + U.esc(msg) + '</span>';
    root.appendChild(el);
    while (root.children.length > 4) root.firstChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, ms || 2600);
  };

  UI.modal = (html, opts) => new Promise((resolve) => {
    opts = opts || {};
    const root = document.getElementById('modal-root');
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal ' + (opts.wide ? 'wide' : '') + '" role="dialog" aria-modal="true">' + html + '</div>';
    root.appendChild(bg);
    const close = (v) => { bg.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape' && !opts.locked) close(null); };
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', (e) => {
      if (e.target === bg && !opts.locked) return close(null);
      const b = e.target.closest('[data-v]');
      if (b) close(b.getAttribute('data-v'));
    });
    const first = bg.querySelector('[data-focus]') || bg.querySelector('button.btn-lime');
    if (first) setTimeout(() => first.focus(), 30);
    if (opts.onOpen) opts.onOpen(bg, close);
  });
  UI.confirm = (title, body, yes, no) => UI.modal('<h3>' + U.esc(title) + '</h3><p class="muted">' + body + '</p><div class="actions"><button class="btn btn-ghost" data-v="no">' + U.esc(no || 'Cancel') + '</button><button class="btn btn-lime" data-v="yes">' + U.esc(yes || 'Confirm') + '</button></div>').then((v) => v === 'yes');
  UI.alert = (title, body) => UI.modal('<h3>' + U.esc(title) + '</h3><div class="muted">' + body + '</div><div class="actions"><button class="btn btn-lime" data-v="ok">Got it</button></div>');

  // ---------- confetti ----------
  UI.confetti = (count) => {
    if (UI.reduced()) return;
    const c = document.createElement('canvas');
    c.id = 'confetti';
    document.body.appendChild(c);
    const ctx = c.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    ctx.scale(dpr, dpr);
    const colors = ['#d4ff3f', '#22e1ff', '#8b5cf6', '#ff4fa3', '#ffffff', '#ff9a3c'];
    const parts = Array.from({ length: count || 140 }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 200, y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 14 - 4, r: Math.random() * 6 + 3,
      c: colors[Math.floor(Math.random() * colors.length)], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3, shape: Math.random() < 0.5,
    }));
    let frames = 0;
    const tick = () => {
      frames++;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of parts) {
        p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c;
        if (p.shape) ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); else { ctx.beginPath(); ctx.arc(0, 0, p.r / 1.6, 0, 7); ctx.fill(); }
        ctx.restore();
      }
      if (frames < 160) requestAnimationFrame(tick); else c.remove();
    };
    requestAnimationFrame(tick);
  };

  // ---------- SVG ring ----------
  UI.ring = (value, max, size, opts) => {
    opts = opts || {};
    const r = 42, C = 2 * Math.PI * r;
    const pct = max ? U.clamp(value / max, 0, 1) : 0;
    const id = 'g' + Math.random().toString(36).slice(2, 7);
    return '<svg viewBox="0 0 100 100" width="' + (size || 120) + '" height="' + (size || 120) + '"><defs><linearGradient id="' + id + '" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="' + (opts.c1 || '#d4ff3f') + '"/><stop offset="1" stop-color="' + (opts.c2 || '#22e1ff') + '"/></linearGradient></defs>' +
      '<circle cx="50" cy="50" r="' + r + '" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="' + (opts.w || 8) + '"/>' +
      '<circle class="ring-arc" cx="50" cy="50" r="' + r + '" fill="none" stroke="url(#' + id + ')" stroke-width="' + (opts.w || 8) + '" stroke-linecap="round" stroke-dasharray="' + C + '" stroke-dashoffset="' + C + '" data-target="' + C * (1 - pct) + '" style="transition:stroke-dashoffset 1.6s cubic-bezier(.22,1,.36,1)"/></svg>';
  };
  UI.animateRings = (root) => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      U.$$('.ring-arc', root).forEach((el) => el.setAttribute('stroke-dashoffset', el.getAttribute('data-target')));
      U.$$('.bar i[data-w]', root).forEach((el) => (el.style.width = el.getAttribute('data-w')));
    }));
  };

  UI.countUp = (root) => {
    U.$$('[data-count]', root).forEach((el) => {
      const target = parseFloat(el.getAttribute('data-count'));
      const dec = (el.getAttribute('data-count').split('.')[1] || '').length;
      const suffix = el.getAttribute('data-suffix') || '';
      if (UI.reduced()) { el.textContent = target.toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suffix; return; }
      const t0 = performance.now(), dur = 1600;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
        el.textContent = (target * e).toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suffix;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  };

  // ---------- motion helpers ----------
  let io = null;
  UI.reveal = (root) => {
    const els = U.$$('.reveal:not(.in)', root);
    if (!('IntersectionObserver' in window) || UI.reduced()) { els.forEach((e) => e.classList.add('in')); return; }
    if (!io) io = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) {
        en.target.classList.add('in');
        if (en.target.hasAttribute('data-count-on-reveal')) UI.countUp(en.target);
        io.unobserve(en.target);
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach((e) => io.observe(e));
  };

  UI.bindSpotlight = (root) => {
    U.$$('.spot', root).forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--x', e.clientX - r.left + 'px');
        el.style.setProperty('--y', e.clientY - r.top + 'px');
      });
    });
  };
  UI.bindTilt = (root) => {
    if (UI.reduced() || window.matchMedia('(hover: none)').matches) return;
    U.$$('.tilt', root).forEach((el) => {
      const max = parseFloat(el.getAttribute('data-tilt') || '8');
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = 'perspective(900px) rotateY(' + x * max + 'deg) rotateX(' + -y * max + 'deg) translateZ(0)';
      });
      el.addEventListener('pointerleave', () => (el.style.transform = ''));
    });
  };
  UI.bindMagnetic = (root) => {
    if (UI.reduced() || window.matchMedia('(hover: none)').matches) return;
    U.$$('.magnetic', root).forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.transform = 'translate(' + (e.clientX - r.left - r.width / 2) * 0.22 + 'px,' + (e.clientY - r.top - r.height / 2) * 0.3 + 'px)';
      });
      el.addEventListener('pointerleave', () => (el.style.transform = ''));
    });
  };
  UI.enhance = (root) => {
    UI.reveal(root); UI.bindSpotlight(root); UI.bindTilt(root); UI.bindMagnetic(root); UI.animateRings(root);
  };

  // global cursor glow
  let glowRAF = null;
  document.addEventListener('pointermove', (e) => {
    if (glowRAF) return;
    glowRAF = requestAnimationFrame(() => {
      glowRAF = null;
      const g = document.querySelector('.cursor-glow');
      if (g) { g.style.setProperty('--mx', e.clientX + 'px'); g.style.setProperty('--my', e.clientY + 'px'); }
    });
  }, { passive: true });

  UI.splitHeading = (text, delay) => {
    // returns HTML that animates each line upward from a mask
    return text.split('|').map((line, i) => '<span class="split-line"><span style="--d:' + ((delay || 0) + i * 0.12).toFixed(2) + 's">' + line + '</span></span>').join('');
  };

  UI.bandColor = (b) => (b == null ? '#8e8e9c' : b >= 8 ? '#d4ff3f' : b >= 7 ? '#3ddc97' : b >= 6 ? '#22e1ff' : b >= 5 ? '#ffc53d' : '#ff5b6b');
  UI.MOD = {
    L: { name: 'Listening', rgb: '34,225,255', icon: 'head', color: '#22e1ff' },
    R: { name: 'Reading', rgb: '255,154,60', icon: 'read', color: '#ff9a3c' },
    W: { name: 'Writing', rgb: '255,79,163', icon: 'pen', color: '#ff4fa3' },
    S: { name: 'Speaking', rgb: '139,92,246', icon: 'mic', color: '#8b5cf6' },
    V: { name: 'Vocabulary', rgb: '212,255,63', icon: 'book', color: '#d4ff3f' },
    F: { name: 'Full test', rgb: '212,255,63', icon: 'trophy', color: '#d4ff3f' },
  };
})();

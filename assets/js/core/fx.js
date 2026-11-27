/* REAL IELTS — ambient motion background: drifting aurora blobs + reactive particle constellation. */
(function () {
  'use strict';
  const RI = window.RI;
  const FX = (RI.fx = { mode: 'hero' });
  let cvs, ctx, W = 0, H = 0, dpr = 1, raf = null, t = 0;
  let parts = [];
  const mouse = { x: -9999, y: -9999 };
  const blobs = [
    { c: [212, 255, 63], x: 0.2, y: 0.25, r: 0.38, sx: 0.00021, sy: 0.00017, p: 0 },
    { c: [139, 92, 246], x: 0.8, y: 0.3, r: 0.42, sx: 0.00016, sy: 0.00023, p: 2 },
    { c: [34, 225, 255], x: 0.55, y: 0.85, r: 0.36, sx: 0.00019, sy: 0.00014, p: 4 },
    { c: [255, 79, 163], x: 0.1, y: 0.9, r: 0.26, sx: 0.00024, sy: 0.0002, p: 1 },
  ];

  function resize() {
    if (!cvs) return;
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cvs.width = Math.floor(W * dpr); cvs.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(90, (W * H) / 16000));
    parts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35, r: Math.random() * 1.6 + 0.4 }));
  }

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    t = ts || 0;
    const intensity = FX.mode === 'hero' ? 1 : FX.mode === 'app' ? 0.55 : 0.25;
    ctx.clearRect(0, 0, W, H);
    // aurora
    ctx.globalCompositeOperation = 'lighter';
    for (const b of blobs) {
      const x = (b.x + Math.sin(t * b.sx + b.p) * 0.12) * W;
      const y = (b.y + Math.cos(t * b.sy + b.p) * 0.1) * H;
      const r = b.r * Math.max(W, H) * (0.9 + Math.sin(t * 0.0004 + b.p) * 0.1);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(' + b.c.join(',') + ',' + 0.16 * intensity + ')');
      g.addColorStop(1, 'rgba(' + b.c.join(',') + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (FX.mode === 'exam') return;
    // particles
    const linkDist = 130;
    for (const p of parts) {
      const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
      if (d2 < 22000) { const f = (22000 - d2) / 22000; p.vx += (dx / 150) * f * 0.06; p.vy += (dy / 150) * f * 0.06; }
      p.vx *= 0.985; p.vy *= 0.985;
      p.vx += (Math.random() - 0.5) * 0.02; p.vy += (Math.random() - 0.5) * 0.02;
      p.x += p.vx; p.y += p.vy;
      if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10; if (p.y < -10) p.y = H + 10; if (p.y > H + 10) p.y = -10;
    }
    ctx.lineWidth = 0.6;
    for (let i = 0; i < parts.length; i++) {
      const a = parts[i];
      for (let j = i + 1; j < parts.length; j++) {
        const b = parts[j];
        const dx = a.x - b.x, dy = a.y - b.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < linkDist) {
          ctx.strokeStyle = 'rgba(212,255,63,' + (1 - d / linkDist) * 0.16 * intensity + ')';
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(255,255,255,' + 0.55 * intensity + ')';
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.283); ctx.fill();
    }
  }

  FX.start = () => {
    cvs = document.getElementById('fx');
    if (!cvs || !cvs.getContext) return;
    ctx = cvs.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = null; } else if (!raf && !RI.ui.reduced()) raf = requestAnimationFrame(frame);
    });
    if (RI.ui.reduced()) { frame(0); cancelAnimationFrame(raf); raf = null; return; }
    raf = requestAnimationFrame(frame);
  };
  FX.setMode = (m) => { FX.mode = m; };
  FX.stop = () => { cancelAnimationFrame(raf); raf = null; if (ctx) ctx.clearRect(0, 0, W, H); };
  FX.resume = () => { if (!raf && cvs && !RI.ui.reduced()) raf = requestAnimationFrame(frame); };
})();

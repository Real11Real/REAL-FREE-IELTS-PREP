/* REAL IELTS — Writing Task 1 visual generator (deterministic data + SVG rendering). */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const C = (RI.charts = {});
  const PAL = ['#d4ff3f', '#22e1ff', '#ff4fa3', '#8b5cf6', '#ff9a3c', '#3ddc97'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const esc = U.esc;

  function nice(min, max, n) {
    const span = max - min || 1;
    const raw = span / (n || 5);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || 10 * mag;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(+v.toFixed(6));
    return { lo, hi, ticks, step };
  }
  const fmt = (v, dec) => (dec ? (+v).toFixed(dec) : Math.round(v).toLocaleString('en-GB'));
  const unitShort = (u) => (u === '%' || u === '% of total' ? '%' : u === '°C' ? '°C' : '');

  function series(r, n, def, si) {
    const min = def.min, max = def.max, span = max - min;
    let pat = def.trend === 'up' ? r.pick(['up', 'up', 'upsteep', 'peakLate']) : r.pick(['up', 'down', 'peak', 'dip', 'flat', 'fluct', 'upsteep']);
    let v = min + span * (pat === 'down' ? r.next() * 0.3 + 0.6 : pat.startsWith('up') ? r.next() * 0.3 + 0.05 : r.next() * 0.5 + 0.2);
    const out = [];
    const peakAt = r.int(Math.floor(n * 0.3), Math.ceil(n * 0.7));
    for (let i = 0; i < n; i++) {
      out.push(U.clamp(v, min, max));
      const d = span / n;
      if (pat === 'up') v += d * (0.4 + r.next() * 0.8);
      else if (pat === 'upsteep') v += d * (i > n / 2 ? 1.3 + r.next() : 0.2 + r.next() * 0.3);
      else if (pat === 'down') v -= d * (0.4 + r.next() * 0.7);
      else if (pat === 'peak' || pat === 'peakLate') v += (i < (pat === 'peakLate' ? n - 2 : peakAt) ? 1 : -1.1) * d * (0.6 + r.next() * 0.8);
      else if (pat === 'dip') v += (i < peakAt ? -1 : 1.1) * d * (0.5 + r.next() * 0.8);
      else if (pat === 'flat') v += d * (r.next() - 0.5) * 0.4;
      else v += d * (r.next() - 0.5) * 2.2;
    }
    void si;
    return out.map((x) => +x.toFixed(def.dec || 0));
  }

  function lineData(r, def) {
    let xs;
    if (def.span === 'months') xs = MONTHS.slice();
    else if (def.span === 'hours') xs = ['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00', '24:00'];
    else { const step = r.pick([5, 5, 2]); const n = step === 5 ? 6 : 7; const end = r.pick([2015, 2020, 2022, 2025]); const start = end - step * (n - 1); xs = Array.from({ length: n }, (_, i) => String(start + i * step)); }
    const ser = def.series.map((name, si) => {
      let vals;
      if (def.shape === 'seasonal') {
        // realistic profiles: hot desert city, cold northern city, mild southern-hemisphere city
        const base = def.min + (def.max - def.min) * (si === 1 ? 0.27 : si === 0 ? 0.62 : 0.5);
        const amp = (def.max - def.min) * (si === 1 ? 0.27 : si === 0 ? 0.18 : 0.13);
        const ph = si === 2 ? 0 : Math.PI;
        vals = xs.map((_, i) => +(base + amp * Math.cos((i / 12) * 2 * Math.PI + ph) + (r.next() - 0.5) * 2).toFixed(0));
        vals = vals.map((v) => U.clamp(v, def.min, def.max));
      } else if (def.shape === 'daily') {
        const lvl = si === 0 ? 0.55 : 0.35;
        vals = xs.map((_, i) => {
          const h = i * 3;
          const morning = Math.exp(-Math.pow((h - 9) / 3, 2)), evening = Math.exp(-Math.pow((h - (si === 0 ? 18 : 15)) / 3, 2));
          const v = def.min + (def.max - def.min) * (lvl * 0.35 + (si === 0 ? 0.45 * morning + 0.6 * evening : 0.25 * morning + 0.55 * evening)) + (r.next() - 0.5) * 900;
          return Math.round(U.clamp(v, def.min, def.max) / 100) * 100;
        });
      } else vals = series(r, xs.length, def, si);
      return { name, vals };
    });
    return { xs, series: ser };
  }

  function renderLine(d, def) {
    const W = 680, H = 380, L = 62, R = 150, T = 28, B = 50;
    const all = d.series.flatMap((s) => s.vals);
    const sc = nice(Math.min(...all, def.min < 0 ? def.min : 0), Math.max(...all), 5);
    const x = (i) => L + (i * (W - L - R)) / (d.xs.length - 1);
    const y = (v) => T + ((sc.hi - v) * (H - T - B)) / (sc.hi - sc.lo || 1);
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Line graph">';
    sc.ticks.forEach((t) => { s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(t) + '" y2="' + y(t) + '" stroke="rgba(255,255,255,.08)"/><text x="' + (L - 8) + '" y="' + (y(t) + 4) + '" fill="#9b9ba7" font-size="11" text-anchor="end">' + fmt(t, def.dec && sc.step < 1 ? 1 : 0) + '</text>'; });
    d.xs.forEach((lab, i) => { s += '<text x="' + x(i) + '" y="' + (H - B + 18) + '" fill="#9b9ba7" font-size="11" text-anchor="middle">' + esc(lab) + '</text>'; });
    s += '<text x="14" y="' + (T + (H - T - B) / 2) + '" fill="#c9c9d3" font-size="11" transform="rotate(-90 14 ' + (T + (H - T - B) / 2) + ')" text-anchor="middle">' + esc(def.unit) + '</text>';
    d.series.forEach((se, si) => {
      const c = PAL[si % PAL.length];
      s += '<polyline fill="none" stroke="' + c + '" stroke-width="2.6" stroke-linejoin="round" points="' + se.vals.map((v, i) => x(i) + ',' + y(v)).join(' ') + '"/>';
      se.vals.forEach((v, i) => { s += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3.4" fill="' + c + '"><title>' + esc(se.name + ' ' + d.xs[i] + ': ' + fmt(v, def.dec)) + '</title></circle>'; });
      s += '<rect x="' + (W - R + 16) + '" y="' + (T + si * 22) + '" width="12" height="12" rx="3" fill="' + c + '"/><text x="' + (W - R + 34) + '" y="' + (T + si * 22 + 10) + '" fill="#e5e5ec" font-size="12">' + esc(se.name) + '</text>';
    });
    return s + '</svg>';
  }

  function barData(r, def) {
    let groups = def.groups;
    if (groups === 'years') { const end = r.pick([2015, 2020, 2022]); const step = r.pick([5, 10]); groups = [String(end - step), String(end)]; if (r.chance(0.5)) groups.unshift(String(end - 2 * step)); }
    const vals = def.cats.map(() => {
      let base = def.min + (def.max - def.min) * (r.next() * 0.6 + 0.05);
      return groups.map((g, gi) => {
        if (def.trend === 'up') base = base * (gi === 0 ? 1 : 1.1 + r.next() * 0.5);
        else if (gi > 0) base = base * (0.7 + r.next() * 0.7);
        return +U.clamp(base, def.min, def.max).toFixed(def.dec || 0);
      });
    });
    return { cats: def.cats, groups, vals };
  }
  function renderBar(d, def) {
    const W = 680, H = 390, L = 62, R = 20, T = 40, B = 60;
    const all = d.vals.flat();
    const sc = nice(0, Math.max(...all), 5);
    const y = (v) => T + ((sc.hi - v) * (H - T - B)) / (sc.hi - sc.lo || 1);
    const gw = (W - L - R) / d.cats.length;
    const bw = Math.min(26, (gw * 0.75) / d.groups.length);
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Bar chart">';
    sc.ticks.forEach((t) => { s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(t) + '" y2="' + y(t) + '" stroke="rgba(255,255,255,.08)"/><text x="' + (L - 8) + '" y="' + (y(t) + 4) + '" fill="#9b9ba7" font-size="11" text-anchor="end">' + fmt(t, sc.step < 1 ? 1 : 0) + '</text>'; });
    d.cats.forEach((c, ci) => {
      const cx = L + gw * ci + gw / 2;
      d.groups.forEach((g, gi) => {
        const v = d.vals[ci][gi];
        const bx = cx - (bw * d.groups.length) / 2 + gi * bw;
        s += '<rect x="' + bx + '" y="' + y(v) + '" width="' + (bw - 3) + '" height="' + (y(0) - y(v)) + '" rx="3" fill="' + PAL[gi % PAL.length] + '"><title>' + esc(c + ' (' + g + '): ' + fmt(v, def.dec) + ' ' + def.unit) + '</title></rect>';
      });
      s += '<text x="' + cx + '" y="' + (H - B + 18) + '" fill="#c9c9d3" font-size="11" text-anchor="middle">' + esc(c) + '</text>';
    });
    s += '<text x="14" y="' + (T + (H - T - B) / 2) + '" fill="#c9c9d3" font-size="11" transform="rotate(-90 14 ' + (T + (H - T - B) / 2) + ')" text-anchor="middle">' + esc(def.unit) + '</text>';
    d.groups.forEach((g, gi) => { s += '<rect x="' + (L + gi * 110) + '" y="10" width="12" height="12" rx="3" fill="' + PAL[gi % PAL.length] + '"/><text x="' + (L + gi * 110 + 18) + '" y="20" fill="#e5e5ec" font-size="12">' + esc(g) + '</text>'; });
    return s + '</svg>';
  }

  function split100(r, n) {
    const w = Array.from({ length: n }, () => 0.4 + r.next() * 1.6);
    const tot = U.sum(w);
    const p = w.map((x) => Math.max(2, Math.round((x / tot) * 100)));
    let diff = 100 - U.sum(p);
    let i = 0;
    while (diff !== 0) { const k = i % n; if (diff > 0) { p[k]++; diff--; } else if (p[k] > 2) { p[k]--; diff++; } i++; }
    return p;
  }
  function pieData(r, def) {
    const y2 = r.pick([2010, 2015, 2020]);
    const years = [String(y2 - r.pick([20, 25, 30])), String(y2)];
    return { cats: def.cats, years, vals: years.map(() => split100(r, def.cats.length)) };
  }
  function renderPie(d) {
    const W = 680, H = 360;
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Pie charts">';
    d.years.forEach((yr, pi) => {
      const cx = 170 + pi * 300, cy = 160, r = 110;
      let a0 = -Math.PI / 2;
      d.vals[pi].forEach((v, i) => {
        const a1 = a0 + (v / 100) * Math.PI * 2;
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const p = 'M' + cx + ',' + cy + ' L' + (cx + r * Math.cos(a0)) + ',' + (cy + r * Math.sin(a0)) + ' A' + r + ',' + r + ' 0 ' + large + ' 1 ' + (cx + r * Math.cos(a1)) + ',' + (cy + r * Math.sin(a1)) + ' Z';
        s += '<path d="' + p + '" fill="' + PAL[i % PAL.length] + '" stroke="#0f0f17" stroke-width="2"><title>' + esc(d.cats[i] + ': ' + v + '%') + '</title></path>';
        const am = (a0 + a1) / 2;
        if (v >= 5) s += '<text x="' + (cx + r * 0.66 * Math.cos(am)) + '" y="' + (cy + r * 0.66 * Math.sin(am) + 4) + '" fill="#0b0b10" font-size="12" font-weight="700" text-anchor="middle">' + v + '%</text>';
        a0 = a1;
      });
      s += '<text x="' + cx + '" y="' + (cy + r + 26) + '" fill="#f5f5f7" font-size="14" font-weight="700" text-anchor="middle">' + esc(yr) + '</text>';
    });
    d.cats.forEach((c, i) => { const lx = 30 + (i % 3) * 215, ly = 326 + Math.floor(i / 3) * 18; s += '<rect x="' + lx + '" y="' + (ly - 10) + '" width="12" height="12" rx="3" fill="' + PAL[i % PAL.length] + '"/><text x="' + (lx + 18) + '" y="' + ly + '" fill="#e5e5ec" font-size="12">' + esc(c) + '</text>'; });
    return s.replace('viewBox="0 0 680 360"', 'viewBox="0 0 680 ' + (H + (d.cats.length > 3 ? 14 : 0)) + '"') + '</svg>';
  }

  function tableData(r, def) {
    let cols = def.cols;
    if (cols === 'years') { const end = r.pick([2020, 2025]); cols = [String(end - 30), String(end - 20), String(end - 10), String(end)]; }
    const vals = def.rows.map(() => {
      if (def.sum100) return split100(r, cols.length);
      let base = def.min + (def.max - def.min) * (r.next() * 0.5 + 0.05);
      return cols.map((c, ci) => { if (def.trend === 'up') base *= ci === 0 ? 1 : 1.08 + r.next() * 0.35; else if (ci > 0) base = def.min + (def.max - def.min) * r.next(); return +U.clamp(base, def.min, def.max).toFixed(def.dec || 0); });
    });
    return { rows: def.rows, cols, vals };
  }
  function renderTable(d, def) {
    const W = 680, rowH = 38, H = 50 + rowH * (d.rows.length + 1);
    const cw = (W - 170) / d.cols.length;
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Table">';
    s += '<text x="10" y="22" fill="#9b9ba7" font-size="11">Unit: ' + esc(def.unit) + '</text>';
    s += '<rect x="0" y="34" width="' + W + '" height="' + rowH + '" fill="rgba(212,255,63,.12)" rx="6"/>';
    d.cols.forEach((c, i) => { s += '<text x="' + (170 + cw * i + cw / 2) + '" y="' + (34 + 24) + '" fill="#d4ff3f" font-size="13" font-weight="700" text-anchor="middle">' + esc(c) + '</text>'; });
    d.rows.forEach((rw, ri) => {
      const yy = 34 + rowH * (ri + 1);
      if (ri % 2 === 0) s += '<rect x="0" y="' + yy + '" width="' + W + '" height="' + rowH + '" fill="rgba(255,255,255,.03)"/>';
      s += '<text x="12" y="' + (yy + 24) + '" fill="#f5f5f7" font-size="13" font-weight="600">' + esc(rw) + '</text>';
      d.vals[ri].forEach((v, ci) => { s += '<text x="' + (170 + cw * ci + cw / 2) + '" y="' + (yy + 24) + '" fill="#e5e5ec" font-size="13" text-anchor="middle">' + fmt(v, def.dec) + (unitShort(def.unit) === '%' ? '%' : '') + '</text>'; });
    });
    return s + '</svg>';
  }

  function renderProcess(p) {
    const n = p.steps.length, per = 4, bw = 150, bh = 86, gx = 22, gy = 46;
    const rows = Math.ceil(n / per);
    const W = per * bw + (per - 1) * gx + 20, H = rows * bh + (rows - 1) * gy + 20;
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Process diagram"><defs><marker id="ah" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#d4ff3f"/></marker></defs>';
    const pos = (i) => { const row = Math.floor(i / per); let col = i % per; if (row % 2 === 1) col = per - 1 - col; return { x: 10 + col * (bw + gx), y: 10 + row * (bh + gy) }; };
    p.steps.forEach((st, i) => {
      const { x, y } = pos(i);
      s += '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + bh + '" rx="12" fill="rgba(255,255,255,.05)" stroke="rgba(212,255,63,.45)"/>';
      s += '<circle cx="' + (x + 16) + '" cy="' + (y + 16) + '" r="11" fill="#d4ff3f"/><text x="' + (x + 16) + '" y="' + (y + 20) + '" fill="#000" font-size="11" font-weight="800" text-anchor="middle">' + (i + 1) + '</text>';
      const words = st.split(' ');
      const lines = [];
      let cur = '';
      words.forEach((w) => { if ((cur + ' ' + w).trim().length > 21) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; });
      if (cur.trim()) lines.push(cur.trim());
      lines.slice(0, 4).forEach((ln, li) => { s += '<text x="' + (x + bw / 2) + '" y="' + (y + 38 + li * 14) + '" fill="#e5e5ec" font-size="11" text-anchor="middle">' + esc(ln) + '</text>'; });
      if (i < n - 1) {
        const b = pos(i + 1);
        if (b.y === y) { const dir = b.x > x ? 1 : -1; const x1 = dir > 0 ? x + bw : x, x2 = dir > 0 ? b.x : b.x + bw; s += '<line x1="' + x1 + '" y1="' + (y + bh / 2) + '" x2="' + (x2 - dir * 4) + '" y2="' + (y + bh / 2) + '" stroke="#d4ff3f" stroke-width="2" marker-end="url(#ah)"/>'; }
        else s += '<line x1="' + (x + bw / 2) + '" y1="' + (y + bh) + '" x2="' + (x + bw / 2) + '" y2="' + (b.y - 4) + '" stroke="#d4ff3f" stroke-width="2" marker-end="url(#ah)"/>';
      }
    });
    return s + '</svg>';
  }

  const TYPEWORD = { line: 'line graph', bar: 'bar chart', pie: 'pie charts', table: 'table' };
  const INSTR = '\n\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant.\n\nWrite at least 150 words.';

  /* Build a Task 1 prompt. n: index (deterministic) ; returns {type, chartType, prompt, svg, keywords, min} */
  C.task1 = (n, salt) => {
    const W = RI.data.writing;
    const total = W.charts.length + W.processes.length;
    const idx = n % total;
    const r = U.rng('t1:' + n + ':' + (salt || ''));
    if (idx >= W.charts.length) {
      const p = W.processes[idx - W.charts.length];
      return { task: 1, chartType: 'process', title: 'Process: ' + p.s, prompt: 'The diagram below shows ' + p.s + '.' + INSTR, svg: renderProcess(p), keywords: p.steps.join(' ').toLowerCase().split(/\W+/).filter((w) => w.length > 4).slice(0, 14), min: 150, process: true };
    }
    const def = W.charts[idx];
    let svg, extra = '', kw = [];
    if (def.t === 'line') { const d = lineData(r, def); svg = renderLine(d, def); kw = def.series.slice(); extra = def.span === 'years' ? ' between ' + d.xs[0] + ' and ' + d.xs[d.xs.length - 1] : def.span === 'months' ? ' over a year' : ' over a 24-hour period'; }
    else if (def.t === 'bar') { const d = barData(r, def); svg = renderBar(d, def); kw = def.cats.slice(); extra = def.groups === 'years' ? ' in ' + d.groups.slice(0, -1).join(', ') + ' and ' + d.groups[d.groups.length - 1] : ''; }
    else if (def.t === 'pie') { const d = pieData(r, def); svg = renderPie(d); kw = def.cats.slice(); extra = ' in ' + d.years[0] + ' and ' + d.years[1]; }
    else { const d = tableData(r, def); svg = renderTable(d, def); kw = def.rows.slice(); extra = def.cols === 'years' ? ' between ' + d.cols[0] + ' and ' + d.cols[d.cols.length - 1] : ''; }
    const tw = TYPEWORD[def.t];
    return { task: 1, chartType: def.t, title: U.cap(tw) + ': ' + def.s, prompt: 'The ' + tw + ' below ' + (def.t === 'pie' ? 'show ' : 'shows ') + def.s + extra + '.' + INSTR, svg, keywords: kw.map((k) => k.toLowerCase()), min: 150 };
  };
  C.count = () => RI.data.writing.charts.length + RI.data.writing.processes.length;
})();

// Score: the page tells the sound what it draws, exactly (no guessing from pixels).
//
//   <script src="../score.js"></script>          (after the kit and its props)
//   Loaded after the kit scripts, it wraps every kit you make (InkBrush(...), CutPaper(...)) and its
//   props automatically: each piece or primitive drawn with {progress} (or o.p / o.grow) is recorded. By hand:
//   Score.wrap(obj, {only:['stroke','seal'], kind:{seal:'tap'}})
//   function render(t){ Score.frame(t); ...draw... }
//   Score.mark('pill-left', p, {x:.3, y:.5, len:.6});      // anything else you animate with a progress 0..1
//   Score.tap(1.84, {x:.7, y:.8, peak:2});                  // a discrete hit: a stamp, a stitch knot, a snip
//   Score.tap(2.1, {x:.3, y:.6, action:'lay'});              // a piece laid down on the surface (a soft pat in any medium)
//   Score.process(2.5, 3.1, {part:'press'});                // the process pass (part: the kit's step, or the whole cycle)
//   Score.span('motion', 3.4, 5.0);                         // the hold's sway: quiet handling, not marks
//   Score.span('quiet', 5.6, 6.0);                          // nothing may sound here
//
// scripts/foley_score.py finds window.Score, steps the loop through __setT at 100 fps and turns the record into
// the same events stroke_score.py makes (stroke / tap / global / motion), so foley.py voices them on the mark's
// own timing, speed (progress rate x length) and place. Positions are 0..1 of the frame (500-unit space / 500).
(function () {
  const S = window.Score = { on: false, t: 0, rec: {}, taps: [], procs: [], spans: { motion: [], quiet: [], process: [] }, count: {} };
  const TAP = /seal|stamp|stitch|snip/i;   // by name only for true one-hit marks; otherwise by duration (< 60 ms)
  S.frame = t => { S.t = t; S.count = {}; };
  S.mark = (id, p, o = {}) => {
    if (!S.on || p == null) return;
    const r = S.rec[id] || (S.rec[id] = { id, kind: o.kind || (TAP.test(id) ? 'tap' : 'stroke'), len: o.len ?? .2, s: [] });
    r.s.push([S.t, o.x ?? .5, o.y ?? .5, Math.max(0, Math.min(1, p)), o.pressure ?? 1]);
  };
  // taps, process passes and spans describe the timeline, not a frame: kept even when declared at page load (before Score.on)
  S.tap = (t, o = {}) => { if (!S.taps.some(q => Math.abs(q.t - t) < 1e-6 && q.x === o.x)) S.taps.push({ t, x: o.x ?? .5, y: o.y ?? .5, peak: o.peak ?? 1, action: o.action }); };
  S.process = (a, b, o = {}) => { const sign = typeof o === 'number' ? o : (o.sign ?? 1), part = o.part;   // part: the kit's process step, e.g. 'roll' | 'press' | 'peel'
    if (!S.procs.some(q => q[0] === a && q[1] === b)) S.procs.push([a, b, sign, part]); };
  S.span = (k, a, b) => { if (!S.spans[k].some(q => q[0] === a)) S.spans[k].push([a, b]); };
  const where = args => {           // best effort: the first point or x,y pair in the arguments, in 500-unit space
    const pts = [];
    const walk = (v, d) => { if (d > 3 || v == null) return;
      if (Array.isArray(v) && v.length >= 2 && typeof v[0] === 'number' && typeof v[1] === 'number') { pts.push(v); return; }
      if (Array.isArray(v)) v.forEach(u => walk(u, d + 1)); };
    args.forEach(a => walk(a, 0));
    if (!pts.length && typeof args[0] === 'number' && typeof args[1] === 'number') pts.push([args[0], args[1]]);
    if (!pts.length) return { x: .5, y: .5, len: .2 };
    let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const sz = args.find((a, i) => i > 0 && typeof a === 'number' && a > 4) || 40;
    return { x: pts.reduce((a, p) => a + p[0], 0) / pts.length / 500, y: pts.reduce((a, p) => a + p[1], 0) / pts.length / 500, len: (L || sz * 3) / 500 };
  };
  S.wrap = (obj, opt = {}) => {
    if (!obj || obj.__scored) return obj;
    Object.keys(obj).forEach(name => {
      const f = obj[name]; if (typeof f !== 'function' || (opt.only && !opt.only.includes(name))) return;
      obj[name] = function (...args) {
        const o = S.on ? args.find(a => a && typeof a === 'object' && !Array.isArray(a) && ('progress' in a || 'p' in a || 'grow' in a)) : null;
        if (o && !S.depth) {
          {
            // a stable name: the piece's own id or seed, else where it is drawn (call order shifts when a call is skipped)
            const p = o.progress ?? o.p ?? o.grow, w = where(args);
            const key = o.id ?? o.seed ?? `${Math.round(w.x * 50)},${Math.round(w.y * 50)}`;
            const k = S.count[name + key] = (S.count[name + key] || 0) + 1;
            S.mark(`${name}#${key}${k > 1 ? '.' + k : ''}`, p, { ...w, kind: opt.kind?.[name] || (TAP.test(name) ? 'tap' : 'stroke') });
          }
        }
        if (!o) return f.apply(this, args);       // wrappers without progress (trim, clip, begin) don't hide what's inside them
        S.depth = (S.depth || 0) + 1;            // a piece drawing its sub-pieces counts once
        try { return f.apply(this, args); } finally { S.depth--; }
      };
    });
    obj.__scored = true; return obj;
  };
  // Loaded after the kits, it wraps them: every kit made from now on, and its props, is recorded with no page code.
  ['BlockPrint', 'CutPaper', 'Dither', 'Embroidery', 'Engraving', 'InkBrush', 'Pencil'].forEach(name => {
    const F = window[name]; if (typeof F !== 'function' || F.__scored) return;
    const W = function (...a) { const k = F.apply(this, a); if (k && typeof k === 'object') { S.wrap(k); if (k.props && typeof k.props === 'object') S.wrap(k.props); } return k; };
    Object.keys(F).forEach(key => {                 // static helpers that return a props object
      const g = F[key]; W[key] = typeof g === 'function' ? function (...a) { const r = g.apply(this, a); return r && typeof r === 'object' && !Array.isArray(r) ? S.wrap(r) : r; } : g; });
    W.__scored = true; window[name] = W;
  });
  // the record as events (same schema as scripts/stroke_score.py)
  S.events = (T, fps) => {
    const ev = [], dt = 1 / fps;
    Object.values(S.rec).forEach(r => {
      let seg = null; const s = r.s;
      const flush = () => { if (!seg || seg.s.length < 1) { seg = null; return; }
        const a = seg.s[0][0], b = seg.s[seg.s.length - 1][0];
        const kind = r.kind === 'tap' || b - a < .06 ? 'tap' : 'stroke';
        ev.push({ id: r.id, kind, sign: seg.sign, t0: a, t1: Math.max(b, a + dt), length: r.len, peak: Math.max(...seg.s.map(q => q[4])), turns: [], samples: seg.s.map(q => q.slice()) });
        seg = null; };
      // pages drawn on twos or at 8-12 fps hold progress between steps: not a lift
      for (let i = 1; i < s.length; i++) {
        const dp = s[i][3] - s[i - 1][3];
        if (Math.abs(s[i][3] - s[i - 1][3]) < 1e-4) { if (seg && s[i][0] - seg.s[seg.s.length - 1][0] > .2) flush(); continue; }
        const prev = seg ? seg.s[seg.s.length - 1][0] : s[i - 1][0];
        const sign = dp > 0 ? 1 : -1, sp = Math.abs(s[i][3] - s[i - 1][3]) / Math.max(dt, Math.min(.2, s[i][0] - prev)) * r.len;
        if (!seg || seg.sign !== sign) { flush(); seg = { sign, s: [] }; }
        seg.s.push([s[i][0], s[i][1], s[i][2], sp, s[i][4] * (0.4 + 0.6 * Math.min(1, sp / Math.max(r.len, .05)))]);
      }
      flush();
    });
    S.taps.forEach(q => ev.push({ kind: 'tap', sign: 1, t0: q.t, t1: q.t + dt, length: 0, peak: q.peak, action: q.action, turns: [], samples: [[q.t, q.x, q.y, 0, q.peak]] }));
    S.procs.forEach(([a, b, sign, part]) => ev.push({ kind: 'global', sign, t0: a, t1: b, peak: 1, frac: 1, part }));
    S.spans.motion.forEach(([a, b]) => ev.push({ kind: 'motion', sign: 1, t0: a, t1: b, length: 0, peak: .1, turns: [], samples: [[a, .5, .5, 0, .1], [b, .5, .5, 0, .1]] }));
    const quiet = t => S.spans.quiet.some(([a, b]) => t >= a && t <= b);
    return { T, fps, frames: Math.round(T * fps), source: 'page', events: ev.filter(e => !quiet(e.t0)).sort((a, b) => a.t0 - b.t0) };
  };
})();

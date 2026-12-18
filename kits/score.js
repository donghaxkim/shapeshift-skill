// Score: the page tells the sound what it draws, exactly (no guessing from pixels).
//
//   <script src="../score.js"></script>          (after the kit and its props)
//   Score.wrap(K.props);                         // every props piece drawn with {progress} is recorded
//   Score.wrap(K, {only:['stroke','seal']});     // kit primitives too (progress taken from o.progress, o.p or o.grow)
//   function render(t){ Score.frame(t); ...draw... }
//   Score.mark('pill-left', p, {x:.3, y:.5, len:.6});      // anything else you animate with a progress 0..1
//   Score.tap(1.84, {x:.7, y:.8, peak:2});                  // a discrete hit: a stamp, a stitch knot, a snip
//   Score.process(2.5, 3.1);                                // the process pass: press, soak, print, unfold
//   Score.span('motion', 3.4, 5.0);                         // the hold's sway: quiet handling, not marks
//   Score.span('quiet', 5.6, 6.0);                          // nothing may sound here
//
// scripts/foley_score.py finds window.Score, steps the loop through __setT at 100 fps and turns the record into
// the same events stroke_score.py makes (stroke / tap / global / motion), so foley.py voices them on the mark's
// own timing, speed (progress rate x length) and place. Positions are 0..1 of the frame (500-unit space / 500).
(function () {
  const S = window.Score = { on: false, t: 0, rec: {}, taps: [], procs: [], spans: { motion: [], quiet: [], process: [] }, count: {} };
  const TAP = /seal|stamp|dot|berr|stitch|knot|snip|pin|bead|coin|drop|flake|snow|pixel|bulb/i;
  S.frame = t => { S.t = t; S.count = {}; };
  S.mark = (id, p, o = {}) => {
    if (!S.on || p == null) return;
    const r = S.rec[id] || (S.rec[id] = { id, kind: o.kind || (TAP.test(id) ? 'tap' : 'stroke'), len: o.len ?? .2, s: [] });
    r.s.push([S.t, o.x ?? .5, o.y ?? .5, Math.max(0, Math.min(1, p)), o.pressure ?? 1]);
  };
  S.tap = (t, o = {}) => { if (S.on && !S.taps.some(q => Math.abs(q.t - t) < 1e-6 && q.x === o.x)) S.taps.push({ t, x: o.x ?? .5, y: o.y ?? .5, peak: o.peak ?? 1 }); };
  S.process = (a, b, sign = 1) => { if (S.on && !S.procs.some(q => q[0] === a && q[1] === b)) S.procs.push([a, b, sign]); };
  S.span = (k, a, b) => { if (S.on && !S.spans[k].some(q => q[0] === a)) S.spans[k].push([a, b]); };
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
        if (S.on && !S.depth) {
          const o = args.find(a => a && typeof a === 'object' && !Array.isArray(a) && ('progress' in a || 'p' in a || 'grow' in a));
          if (o) {
            const p = o.progress ?? o.p ?? o.grow, k = S.count[name] = (S.count[name] || 0) + 1, w = where(args);
            S.mark(`${name}#${k}`, p, { ...w, kind: opt.kind?.[name] || (TAP.test(name) ? 'tap' : 'stroke') });
          }
        }
        S.depth = (S.depth || 0) + 1;            // a piece drawing its sub-pieces counts once
        try { return f.apply(this, args); } finally { S.depth--; }
      };
    });
    obj.__scored = true; return obj;
  };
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
      let last = 0;                    // pages drawn on twos or at 8-12 fps hold progress between steps: not a lift
      for (let i = 1; i < s.length; i++) {
        const dp = s[i][3] - s[i - last - 1 >= 0 ? last : i - 1][3];
        if (Math.abs(s[i][3] - s[i - 1][3]) < 1e-4) { if (seg && s[i][0] - seg.s[seg.s.length - 1][0] > .2) flush(); continue; }
        const prev = seg ? seg.s[seg.s.length - 1][0] : s[i - 1][0];
        const sign = dp > 0 ? 1 : -1, sp = Math.abs(s[i][3] - s[i - 1][3]) / Math.max(dt, Math.min(.2, s[i][0] - prev)) * r.len;
        if (!seg || seg.sign !== sign) { flush(); seg = { sign, s: [] }; }
        seg.s.push([s[i][0], s[i][1], s[i][2], sp, s[i][4] * (0.4 + 0.6 * Math.min(1, sp / Math.max(r.len, .05)))]);
      }
      flush();
    });
    S.taps.forEach(q => ev.push({ kind: 'tap', sign: 1, t0: q.t, t1: q.t + dt, length: 0, peak: q.peak, turns: [], samples: [[q.t, q.x, q.y, 0, q.peak]] }));
    S.procs.forEach(([a, b, sign]) => ev.push({ kind: 'global', sign, t0: a, t1: b, peak: 1, frac: 1 }));
    S.spans.motion.forEach(([a, b]) => ev.push({ kind: 'motion', sign: 1, t0: a, t1: b, length: 0, peak: .1, turns: [], samples: [[a, .5, .5, 0, .1], [b, .5, .5, 0, .1]] }));
    const quiet = t => S.spans.quiet.some(([a, b]) => t >= a && t <= b);
    return { T, fps, frames: Math.round(T * fps), source: 'page', events: ev.filter(e => !quiet(e.t0)).sort((a, b) => a.t0 - b.t0) };
  };
})();

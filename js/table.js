// 盤の形。物理（sim.js）と見た目（stage.js, toys.js）が同じ数字を使う。x=右、y=おく。
export const T = {
  L: -5, R: 5, LANE: 5.8, laneY: 1.62,
  arc: { x: .4, y: 12.4, rx: 5.4, ry: 5 },
  gate: [5, 13.25, 5.46, 14.22],
  flip: [{ x: -2.52, y: 2.35, s: 1 }, { x: 2.52, y: 2.35, s: -1 }],
  jelly: [{ x: .05, y: 14.05 }, { x: 3.25, y: 13.2 }, { x: 1.95, y: 15.35 }],
  whale: { x0: -3.95, x1: -2.3, y: 9.55 },
  whaleBody: [[-5, 8.5], [-3.95, 9.5], [-3.95, 10.4], [-2.3, 10.4], [-2.3, 9.5], [-1.95, 10.2], [-1.95, 11.65], [-5, 13.05]],
  chest: { x: .8, y: 10.4, hw: 1, mw: .74, back: 11.45, top: 12 },
  vortex: { x: -3.55, y: 13.32, r: .64 },
  shells: { a: [4.72, 6.95], b: [4.1, 10.15], n: 4, off: .3 },
  spin: { x0: -1.95, x1: -.2, y: 11 },
  // クジラから出たあとの レール [x, y, 高さ]
  rail: [[-3.12, 9.4, .3], [-3.12, 10.2, .5], [-3.1, 11.2, 1.5], [-2.6, 12.3, 2.35], [-2.2, 13.4, 2.7], [-2.7, 14.5, 2.85], [-3.8, 14.6, 2.75], [-4.55, 13.6, 2.6], [-4.78, 12, 2.4], [-4.78, 10, 1.95], [-4.72, 8.3, 1.4], [-4.4, 7.2, .85], [-3.85, 6.55, .4], [-3.78, 5.9, .28]],
  turtle: { x: 0, y: .55 },
};
const mir = p => p.map(([x, y]) => [-x, y]);
export const guideL = [[-4.28, 6.35], [-4.28, 3.95], [-2.66, 2.66]];
export const slingL = [[-3.36, 6.15], [-3.36, 4.42], [-2.08, 3.66]];
export const guideR = mir(guideL), slingR = mir(slingL);
export const shellBase = [[5, 6.3], [4.72, 6.6], T.shells.a, T.shells.b, [5, 11.1]];

export function arcPts(n = 48) {
  const a = T.arc, o = [];
  for (let i = 0; i <= n; i++) { const t = Math.PI * i / n; o.push([a.x + a.rx * Math.cos(t), a.y + a.ry * Math.sin(t)]); }
  return o;
}
export function shellSeg(i) {
  const { a, b, n, off } = T.shells, dx = (b[0] - a[0]) / n, dy = (b[1] - a[1]) / n, L = Math.hypot(dx, dy);
  const nx = -dy / L * off, ny = dx / L * off, g = .05;
  return [a[0] + dx * (i + g) + nx, a[1] + dy * (i + g) + ny, a[0] + dx * (i + 1 - g) + nx, a[1] + dy * (i + 1 - g) + ny];
}
export function buildSegs() {
  const S = [], add = (x0, y0, x1, y1, o = {}) => S.push({ x0, y0, x1, y1, e: .42, on: true, kind: 'wall', ...o });
  const line = (P, o) => { for (let i = 1; i < P.length; i++) add(...P[i - 1], ...P[i], o); };
  line(arcPts(), { e: .25, kind: 'arc' });
  add(T.L, 12.4, T.L, -2); add(T.LANE, -2, T.LANE, 12.4, { e: .2 }); add(T.R, -2, T.R, 13.25);
  add(...T.gate, { kind: 'gate', field: true });
  line(guideL, { e: .3 }); line(guideR, { e: .3 });
  for (const [P, side] of [[slingL, 0], [slingR, 1]]) {
    add(...P[0], ...P[1], { e: .4 }); add(...P[1], ...P[2], { e: .4 }); add(...P[2], ...P[0], { e: .5, kind: 'sling', i: side });
  }
  line(T.whaleBody, { e: .4, kind: 'whale' });
  const c = T.chest, l = c.x - c.hw, r = c.x + c.hw;
  add(l, c.y, c.x - c.mw, c.y, { kind: 'chest' }); add(c.x + c.mw, c.y, r, c.y, { kind: 'chest' });
  add(c.x - c.mw, c.y, c.x + c.mw, c.y, { kind: 'chest', door: true, e: .5 });
  add(l, c.y, l, c.back); add(r, c.y, r, c.back); add(l, c.back, c.x, c.top); add(r, c.back, c.x, c.top);
  line(shellBase, { e: .35 });
  for (let i = 0; i < T.shells.n; i++) add(...shellSeg(i), { kind: 'shell', i, e: .4 });
  for (const s of S) { s.dx = s.x1 - s.x0; s.dy = s.y1 - s.y0; s.l2 = s.dx * s.dx + s.dy * s.dy; s.ax = Math.min(s.x0, s.x1); s.bx = Math.max(s.x0, s.x1); s.ay = Math.min(s.y0, s.y1); s.by = Math.max(s.y0, s.y1); }
  return S;
}
// なめらかな曲線（Catmull-Rom）を 等しい長さで区切った点の列にする
export function railPath(n = 160) {
  const P = T.rail, q = (i) => P[Math.max(0, Math.min(P.length - 1, i))], raw = [];
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 24; k++) {
    const t = k / 24, a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2);
    raw.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  raw.push(P[P.length - 1]);
  const D = [0]; for (let i = 1; i < raw.length; i++) D.push(D[i - 1] + Math.hypot(...[0, 1, 2].map(j => raw[i][j] - raw[i - 1][j])));
  const len = D[D.length - 1], pts = []; let k = 0;
  for (let i = 0; i <= n; i++) { const s = len * i / n; while (k < D.length - 2 && D[k + 1] < s) k++; const t = (s - D[k]) / (D[k + 1] - D[k] || 1); pts.push([0, 1, 2].map(j => raw[k][j] + (raw[k + 1][j] - raw[k][j]) * t)); }
  return { pts, len, at(s) { const u = Math.max(0, Math.min(n, s / len * n)), i = Math.min(n - 1, u | 0), t = u - i; return [0, 1, 2].map(j => pts[i][j] + (pts[i + 1][j] - pts[i][j]) * t); } };
}

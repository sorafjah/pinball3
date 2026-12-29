// 球の動きと あそびのルール。画面を使わないので node だけでも動く（test/ で数百回あそばせて調べる）。
import { CFG } from './cfg.js?v=20261229b';
import { T, buildSegs, railPath } from './table.js?v=20261229b';

export const TREASURES = 5;
export class Sim {
  constructor(seed) { this.rnd = seed == null ? Math.random : mulberry(seed); this.segs = buildSegs(); this.rows = []; for (let y = -3; y < 20; y++) this.rows.push(this.segs.filter(s => s.ay - .3 < y + 1 && s.by + .3 > y)); this.rail = railPath(); this.ev = []; this.reset(false); }
  emit(t, o) { this.ev.push({ t, ...o }); }
  reset(easy) {
    this.mode = easy ? CFG.easy : CFG.normal; this.easy = !!easy;
    this.t = 0; this.acc = 0; this.score = 0; this.depth = 0; this.treasures = 0; this.ballNo = 0; this.left = this.mode.balls;
    this.turtle = this.mode.turtle; this.over = false; this.balls = []; this.timers = [];
    this.flips = T.flip.map(f => ({ ...f, a: CFG.flip.rest, w: 0, on: false }));
    this.combo = 0; this.comboT = 0; this.vort = 0; this.multi = false; this.freeT = 0; this.saves = 0; this.stat = { flips: 0 };
    this.puff = { x: 0, y: CFG.puff.y, r: CFG.puff.r[0], n: 0, away: 0, ph: 0, hold: 0 }; this.tx = 0;
    this.newGoals(); this.raise(true);
  }
  start() { this.nextBall(); }
  newGoals() {
    const n = CFG.need, d = this.depth;
    this.goal = { jelly: { n: 0, need: n.jelly + n.jellyUp * Math.min(4, d) }, shell: { n: 0, need: n.shell * (d >= 2 ? 2 : 1) }, whale: { n: 0, need: n.whale + Math.min(2, d) } };
    this.open = false; this.openT = 0; this.door(true);
  }
  door(on) { for (const s of this.segs) if (s.door) s.on = on; }
  raise(all) { for (const s of this.segs) if (s.kind === 'shell') s.on = true; if (!all) this.emit('raise'); }
  later(s, f) { this.timers.push({ s, f }); }
  get mult() { return (this.depth + 1) * (this.multi ? 2 : 1); }
  add(k, x, y, big) { const v = CFG.score[k] * this.mult; this.score += v; this.emit('score', { v, x, y, big: !!big }); return v; }
  mk(o) { const b = { x: 0, y: 0, z: 0, vx: 0, vy: 0, mode: 'free', field: false, still: 0, cool: 0, aim: 0, id: (this.nid = (this.nid || 0) + 1), ...o }; this.balls.push(b); return b; }
  nextBall() {
    this.ballNo++; this.multi = false; if (this.easy) this.turtle = Math.max(this.turtle, 1);
    this.mk({ x: 5.4, y: 2.2, mode: 'free' }); this.charge = 0; this.charging = false; this.emit('ball', { n: this.ballNo, left: this.left });
  }
  laneBall() { return this.balls.find(b => b.mode === 'free' && !b.field && b.x > 5 && b.y < 3 && (this.charging || Math.abs(b.vy) < 1.5)); }
  // ばねの下がりぐあい：はじめに ぐっと下がり、だんだん重くなる
  get draw() { return this.charging ? 1 - Math.pow(1 - this.charge, 1.7) : 0; }
  get waiting() { return !!this.laneBall(); }
  flip(i, on) {
    const f = this.flips[i]; if (f.on === on) return; f.on = on; this.emit(on ? 'flipUp' : 'flipDn', { i }); if (on) this.stat.flips++;
  }
  pull(on) {
    if (on) { if (this.waiting) this.charging = true; return; }
    if (!this.charging) return; const b = this.laneBall(), p = this.charge, dn = this.draw * CFG.launch.pull; this.charging = false; this.charge = 0;
    if (b) { const v = CFG.launch.min + (CFG.launch.max - CFG.launch.min) * p; b.vy = Math.sqrt(v * v + 2 * CFG.gravity * dn); b.y += .02; this.freeT = Math.max(this.freeT, CFG.save.start); this.emit('launch', { p }); }
  }
  step(dt) {
    if (this.over) return; const h = CFG.step; this.acc += Math.min(dt, 1 / 30) * this.mode.speed * (1 + Math.min(4, this.depth) * (this.easy ? .01 : CFG.deeper));
    while (this.acc >= h) { this.acc -= h; this.sub(h); }
  }
  sub(h) {
    this.t += h; const F = CFG.flip;
    if (this.charging) this.charge = Math.min(1, this.charge + h / CFG.launch.time / this.mode.speed);
    if (this.freeT > 0 && !this.waiting) this.freeT -= h;
    if (this.comboT > 0 && (this.comboT -= h) <= 0) this.combo = 0;
    if (this.open) this.openT += h;
    for (const f of this.flips) {
      const to = f.on ? F.up : F.rest, w = f.on ? F.wUp / Math.sqrt(this.mode.speed) : -F.wDown, a = f.a + w * h;
      if (f.on ? a >= to : a <= to) { f.w = 0; f.a = to; } else { f.w = w; f.a = a; }
    }
    for (let i = this.timers.length - 1; i >= 0; i--) { const q = this.timers[i]; if ((q.s -= h) <= 0) { this.timers.splice(i, 1); q.f(); } }
    this.puffer(h); const fall = this.guard && this.balls.find(b => b.mode === 'free' && b.field && b.y < 4 && b.vy < 0); this.tx += ((fall ? Math.max(-.95, Math.min(.95, fall.x)) : this.balls.some(b => b.mode === 'catch') ? this.tx : 0) - this.tx) * Math.min(1, h * (fall ? 16 : 4));
    for (const b of this.balls) this.move(b, h);
    for (let i = 0; i < this.balls.length; i++) for (let j = i + 1; j < this.balls.length; j++) this.pair(this.balls[i], this.balls[j]);
    if (this.balls.some(b => b.dead)) { this.balls = this.balls.filter(b => !b.dead); this.afterDrain(); }
  }
  // カメが見はっているか（球が1つのときだけ）
  get guard() { return this.turtle > 0 && !this.multi && this.balls.length + (this.pending || 0) <= 1; }
  // ハリセンボン：ゆっくり左右に泳ぐ。当たるたびに ふくらみ、3回めで はじける。宝箱があいている間は 道をあける
  puffer(h) {
    const p = this.puff, c = CFG.puff; p.shown = p.away <= 0 && !this.open; if (p.away > 0) { p.away -= h; if (p.away <= 0) { p.n = 0; p.in = 0; } return; }
    p.in = Math.min(1, (p.in || 0) + (this.open ? -4 : 2) * h); if (p.in < 0) p.in = 0; if (p.hold > 0) p.hold -= h; else p.ph += h * 6.283 / c.period; p.x = Math.sin(p.ph) * c.swing; p.r += (c.r[p.n] - p.r) * Math.min(1, h * 14);
  }
  hitPuff(b) {
    const p = this.puff, dx = b.x - p.x, dy = b.y - p.y, R = p.r + CFG.ball.r, d2 = dx * dx + dy * dy; if (!p.shown || p.in < .9 || d2 >= R * R) return;
    const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; b.x = p.x + nx * R; b.y = p.y + ny * R; if (vn >= 0) return;
    if (p.cool > this.t) { b.vx -= nx * vn * 1.4; b.vy -= ny * vn * 1.4; return; } p.cool = this.t + .12; p.n++; p.hold = .5;
    if (p.n > 2) { // はじける：球を 上のほうへ とばす
      const s = b.x > p.x ? 1 : -1; b.vx = s * (3 + this.rnd() * 3); b.vy = 15 + this.rnd() * 3; b.y = p.y + .3; p.n = 2; p.away = CFG.puff.rest; p.shown = false; this.add('burst', p.x, p.y, true); this.emit('burst', { x: p.x, y: p.y }); return;
    }
    const out = Math.max(CFG.puff.kick, -vn * .45); let ox = nx * out, oy = ny * out; if (oy < 0 && Math.abs(ox) < 4.5) ox = (nx < 0 ? -1 : 1) * 4.5; b.vx = ox + b.vx * .2; b.vy = oy; this.add('puff', b.x, b.y); this.emit('puff', { n: p.n, x: p.x, y: p.y });
  }
  pair(a, b) {
    if (a.mode !== 'free' || b.mode !== 'free') return;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), R = CFG.ball.r * 2; if (d >= R || d < 1e-6) return;
    const nx = dx / d, ny = dy / d, p = (R - d) / 2; a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p;
    const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v >= 0) return; const j = -v * .95;
    a.vx -= nx * j; a.vy -= ny * j; b.vx += nx * j; b.vy += ny * j; if (-v > 2) this.emit('hit', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: -v, k: 'ball' });
  }
  move(b, h) {
    if (b.mode === 'rail') return this.onRail(b, h);
    if (b.mode === 'vortex') return this.onVortex(b, h);
    if (b.mode === 'catch') return this.onCatch(b, h);
    if (b.mode !== 'free') return;
    const r = CFG.ball.r;
    b.vy -= CFG.gravity * h; const k = 1 - CFG.drag * h; b.vx *= k; b.vy *= k;
    const sp = Math.hypot(b.vx, b.vy); if (sp > CFG.ball.max) { b.vx *= CFG.ball.max / sp; b.vy *= CFG.ball.max / sp; }
    const py = b.y; b.x += b.vx * h; b.y += b.vy * h; if (b.z > 0) { b.vz = (b.vz || 0) - 30 * h; b.z = Math.max(0, b.z + b.vz * h); if (!b.z) b.vz = 0; }
    if (b.cool > 0) b.cool -= h; if (b.touch > 0) b.touch -= h;
    if (!b.field && b.x < 4.85) b.field = true;
    // 打ち出し口の底（ばね）
    if (b.x > T.R && !b.field) {
      const fl = T.laneY + r - this.draw * CFG.launch.pull;
      if (this.charging && b.y < T.laneY + r + .1) { b.y = fl; b.vy = 0; } else if (b.y < fl && b.vy <= 0) { b.y = fl; if (b.vy < -2) this.emit('hit', { x: b.x, y: b.y, v: -b.vy, k: 'wall' }); b.vy = b.vy < -.8 ? -b.vy * .25 : 0; }
    }
    for (const s of this.rows[Math.max(0, Math.min(22, Math.floor(b.y) + 3))] || []) {
      if (!s.on || (s.field && !b.field) || b.x < s.ax - r || b.x > s.bx + r || b.y < s.ay - r || b.y > s.by + r) continue;
      let t = ((b.x - s.x0) * s.dx + (b.y - s.y0) * s.dy) / s.l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = b.x - s.x0 - s.dx * t, dy = b.y - s.y0 - s.dy * t, d2 = dx * dx + dy * dy; if (d2 >= r * r || d2 < 1e-9) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d; b.x += nx * (r - d); b.y += ny * (r - d);
      const vn = b.vx * nx + b.vy * ny; if (vn >= 0) continue; this.hitSeg(b, s, nx, ny, -vn, t);
    }
    for (let i = 0; i < T.jelly.length; i++) {
      const c = T.jelly[i], dx = b.x - c.x, dy = b.y - c.y, R = CFG.bumper.r + r, d2 = dx * dx + dy * dy; if (d2 >= R * R) continue;
      const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d; b.x = c.x + nx * R; b.y = c.y + ny * R; const vn = b.vx * nx + b.vy * ny; if (vn >= 0) continue;
      const out = Math.max(CFG.bumper.kick, -vn * .6), a = (this.rnd() - .5) * .16; b.vx += nx * (out - vn) - ny * a * out; b.vy += ny * (out - vn) + nx * a * out;
      this.jelly(i, b, nx, ny);
    }
    if (!(b.z > .25)) for (let i = 0; i < 2; i++) this.hitFlip(b, i);
    this.hitPuff(b);
    if (b.field && b.vy < 0 && b.y < 1.15 && b.y > -.3 && Math.abs(b.x) < 1.6 && this.guard) { b.mode = 'catch'; b.ct = 0; b.cx = b.x; b.cy = b.y; this.turtle--; this.catching = true; this.emit('turtleCatch', { left: this.turtle }); return; }
    // クジラの口・宝箱・うずしお・くるくる魚・内がわの道
    if (b.x > T.whale.x0 && b.x < T.whale.x1 && b.y > T.whale.y && b.y < 10.6 && !b.dead) return this.whale(b);
    const c = T.chest; if (this.open && b.x > c.x - c.mw && b.x < c.x + c.mw && b.y > c.y + .15 && b.y < c.y + .9) return this.treasure(b);
    const V = T.vortex, vd = Math.hypot(b.x - V.x, b.y - V.y); if (b.field && b.cool <= 0 && vd < V.r && sp < 17) { b.mode = 'vortex'; b.vt = 0; b.va = Math.atan2(b.y - V.y, b.x - V.x); b.vr = vd; this.emit('vortexIn'); return; }
    if ((py - T.spin.y) * (b.y - T.spin.y) < 0 && b.x > T.spin.x0 && b.x < T.spin.x1) { const n = 1 + Math.min(9, Math.abs(b.vy) * .45 | 0); this.emit('spin', { n, v: b.vy }); this.score += n * CFG.score.spin * this.mult; }
    for (const s of [-1, 1]) if (py > 5 && b.y <= 5) { if (b.x * s > 3.4 && b.x * s < 4.25) { this.add('lane', b.x, b.y); this.emit('lane', { i: s < 0 ? 0 : 1 }); } else if (b.x * s > 4.3 && b.x * s < 5) this.emit('outlane', { i: s < 0 ? 0 : 1 }); }
    if (b.aim > 0 && --b.aim === 0) this.assist(b);
    // 止まってしまったら あわで おしあげる
    const held = b.y < 4.4 && this.flips.some(f => f.on);
    if (b.field && !held && sp < .5) { if ((b.still += h) > 1.6) { b.still = 0; b.vy = 8; b.vx = (b.x > 0 ? -1 : 1) * (2 + this.rnd() * 3); this.emit('bubble', { x: b.x, y: b.y }); this.saves++; } } else b.still = 0;
    if (b.y < -.6 || !(Math.abs(b.x) < 7) || !(b.y < 19)) { if (!b.field) { b.x = 5.4; b.y = 2.4; b.vx = b.vy = 0; } else this.drain(b); }
  }
  hitSeg(b, s, nx, ny, v, t) {
    const e = v < .7 ? 0 : s.e; b.vx += nx * v * (1 + e); b.vy += ny * v * (1 + e);
    const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty, f = Math.min(Math.abs(vt), v * .04) * Math.sign(vt); b.vx -= tx * f; b.vy -= ty * f;
    if (s.kind === 'sling' && v > CFG.sling.min && t > .08 && t < .92) { b.vx += nx * CFG.sling.kick; b.vy += ny * CFG.sling.kick; this.score += CFG.score.sling * this.mult; this.emit('sling', { i: s.i, x: b.x, y: b.y }); return; }
    if (s.kind === 'shell') { s.on = false; this.shell(s.i, b); return; }
    if (s.kind === 'chest' && v > 2 && !(b.cool > 0)) { b.cool = .3; this.add('chest', b.x, b.y); this.emit('knock', { x: b.x, y: b.y, v }); return; }
    if (v > 1.2) this.emit('hit', { x: b.x - nx * .28, y: b.y - ny * .28, v, k: s.kind });
  }
  hitFlip(b, i) {
    const f = this.flips[i], F = CFG.flip, r = CFG.ball.r, L = F.len; if (b.y > 4.6 || Math.abs(b.x - f.x) > 3) return;
    const cx = Math.cos(f.a) * f.s, cy = Math.sin(f.a), px = b.x - f.x, py = b.y - f.y; let t = (px * cx + py * cy) / L; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = px - cx * L * t, dy = py - cy * L * t, R = r + F.r0 + (F.r1 - F.r0) * t, d2 = dx * dx + dy * dy; if (d2 >= R * R || d2 < 1e-9) return;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d; b.x += nx * (R - d); b.y += ny * (R - d);
    const w = f.w * f.s, qx = cx * L * t, qy = cy * L * t, vx = -w * qy, vy = w * qx, rn = (b.vx - vx) * nx + (b.vy - vy) * ny; if (rn >= 0) return;
    const moving = f.w > 0, e = moving ? F.eMove : -rn < 1 ? 0 : F.e; b.vx -= nx * rn * (1 + e); b.vy -= ny * rn * (1 + e);
    b.touch = .5;
    if (moving && -rn > 5) { b.aim = 6; if (!(b.shot > this.t - .15)) { b.shot = this.t; this.emit('smack', { i, x: b.x, y: b.y, v: -rn }); } } else if (!moving && -rn > 1.2) this.emit('hit', { x: b.x, y: b.y, v: -rn, k: 'rubber' });
  }
  targets() {
    const o = [], g = this.goal, W = T.whale, c = T.chest, k = (q) => q.n < q.need;
    o.push({ x: (W.x0 + W.x1) / 2, y: 9.3, lit: k(g.whale) }); o.push({ x: c.x, y: c.y, lit: this.open, chest: this.open });
    for (const s of this.segs) if (s.kind === 'shell' && s.on) o.push({ x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2, lit: k(g.shell) });
    return o;
  }
  assist(b) {
    const v = Math.hypot(b.vx, b.vy); if (v < 13 || b.vy < 6) return; const now = Math.atan2(b.vy, b.vx); let best = null;
    for (const q of this.targets()) {
      const dx = q.x - b.x, dy = q.y - b.y, g = CFG.gravity, tm = Math.hypot(dx, dy) / v; const a = Math.atan2(dy + g * tm * tm / 2, dx); let d = a - now;
      const lim = (q.lit ? CFG.aim.litDeg + (q.chest ? Math.min(8, this.openT / 6) : 0) : CFG.aim.deg) * Math.PI / 180; if (Math.abs(d) < lim && (!best || Math.abs(d) - (q.lit ? .06 : 0) < best.k)) best = { d, k: Math.abs(d) - (q.lit ? .06 : 0) };
    }
    if (best) { const c = Math.cos(best.d), s = Math.sin(best.d), x = b.vx; b.vx = x * c - b.vy * s; b.vy = x * s + b.vy * c; }
  }
  progress(k, n = 1) {
    const g = this.goal[k]; if (g.n >= g.need) return; g.n = Math.min(g.need, g.n + n); const done = g.n >= g.need; this.emit('goal', { k, n: g.n, need: g.need, done });
    if (Object.values(this.goal).every(q => q.n >= q.need) && !this.open) { this.open = true; this.openT = 0; this.door(false); this.emit('open'); }
  }
  jelly(i, b, nx, ny) { this.combo++; this.comboT = 1.6; this.add('jelly', b.x, b.y); this.emit('jelly', { i, combo: this.combo, nx, ny }); this.progress('jelly'); }
  shell(i, b) {
    this.add('shell', b.x, b.y); this.emit('shell', { i }); this.progress('shell');
    if (!this.segs.some(s => s.kind === 'shell' && s.on)) { this.add('bank', b.x, b.y, true); this.emit('bank'); this.later(1.3, () => { if (this.balls.some(q => q.mode === 'free' && Math.hypot(q.x - 4.2, q.y - 8.5) < 2.2)) this.later(.7, () => this.raise()); else this.raise(); }); }
  }
  whale(b) { b.mode = 'rail'; b.s = 0; b.x = -3.12; b.sv = 5; b.vx = b.vy = 0; this.add('whale', -3.1, 10, true); this.emit('whale'); this.progress('whale'); }
  onRail(b, h) {
    const p0 = this.rail.at(b.s), p1 = this.rail.at(b.s + .05), slope = (p1[2] - p0[2]) / .05; b.sv += -slope * 16 * h; b.sv = Math.max(b.s < 2 ? 5 : 6.5, Math.min(13, b.sv)); b.s += b.sv * h;
    const p = this.rail.at(b.s); b.x = p[0]; b.y = p[1]; b.z = p[2] - .28;
    if (b.s >= this.rail.len) { b.mode = 'free'; b.z = 0; b.vx = 0; b.vy = -4; b.field = true; b.cool = .5; this.emit('railOut'); }
  }
  onVortex(b, h) {
    const V = T.vortex; b.vt += h; const u = Math.min(1, b.vt / 1.1); b.va += (7 + 14 * u) * h; b.vr += ((1 - u) * .55 + .04 - b.vr) * 8 * h; b.x = V.x + Math.cos(b.va) * b.vr; b.y = V.y + Math.sin(b.va) * b.vr; b.z = -u * u * .55;
    if (b.vt > 1.45) {
      b.mode = 'free'; b.z = .01; b.vz = 5; b.cool = 1.6; b.x = V.x; b.y = V.y; b.vx = 7 + this.rnd() * 3; b.vy = 4 + this.rnd() * 3; this.vort++; this.add('vortex', V.x, V.y, true); const gift = this.vort % CFG.gift === 0 && this.turtle < CFG.turtleMax; if (gift) this.turtle++; this.emit('vortexOut', { gift });
    }
  }
  treasure(b) {
    const c = T.chest; b.mode = 'hold'; b.x = c.x; b.y = c.y + .6; b.vx = b.vy = 0; this.open = false; this.door(true); const n = this.treasures++;
    this.add('treasure', c.x, c.y, true); this.emit('treasure', { n }); this.freeT = Math.max(this.freeT, 3);
    this.later(3.4, () => {
      b.dead = true; b.moved = true; this.depth++; this.newGoals(); this.multi = true; this.freeT = CFG.save.multi; this.emit('dive', { depth: this.depth });
      for (let i = 0; i < 3; i++) { this.pending = (this.pending || 0) + 1; this.later(.25 + i * .45, () => { this.pending--; const s = i % 2 ? 1 : -1; this.mk({ x: c.x + s * .3, y: c.y - .35, vx: s * (3 + this.rnd()), vy: -2, field: true, cool: .5 }); this.emit('spit', { i }); }); }
    });
  }
  // カメの こうらで うけとめて、はねの上へ なげかえす
  onCatch(b, h) {
    b.ct += h; const u = Math.min(1, b.ct / .16), y = T.turtle.y, top = .6; b.vx = b.vy = 0; b.x = b.cx + (this.tx - b.cx) * u; b.y = b.cy + (y - b.cy) * u; b.z = top * u + Math.sin(u * Math.PI) * .25 + (b.ct > .16 ? Math.abs(Math.sin((b.ct - .16) * 14)) * .1 * Math.max(0, 1 - (b.ct - .16) * 3) : 0);
    if (b.ct > .75) { b.mode = 'free'; const s = this.rnd() < .5 ? -1 : 1; b.vx = s * (1.6 + this.rnd() * 2); b.vy = 19 + this.rnd() * 2; b.vz = 6.5; this.catching = false; this.emit('turtleToss', {}); }
  }
  drain(b) {
    if (b.dead) return;
    const other = this.balls.filter(q => q !== b && !q.dead).length + (this.pending || 0);
    // 打ってすぐ落ちたときは、打ち出し口に もどす
    if (this.freeT > 0) {
      Object.assign(b, { x: 5.4, y: 2.2, z: 0, vx: 0, vy: 0, vz: 0, field: false, still: 0, id: ++this.nid }); if (!other) this.freeT = 0; else b.vy = 22 + this.rnd() * 2; this.emit('again', { auto: !!other }); return;
    }
    b.dead = true; this.emit('drain', { x: b.x, last: !other });
  }
  afterDrain() {
    const n = this.balls.length + (this.pending || 0); if (this.multi && n <= 1) { this.multi = false; this.emit('multiEnd'); }
    if (n || this.timers.some(q => q.next)) return;
    this.left--; const q = { s: 1.1, next: true, f: () => { if (this.left > 0) this.nextBall(); else { this.over = true; this.emit('over'); } } }; this.timers.push(q);
  }
  cont() { this.over = false; this.left = 1; this.turtle = Math.max(1, this.turtle); this.nextBall(); this.emit('cont'); }
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

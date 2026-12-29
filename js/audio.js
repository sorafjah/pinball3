// 音はすべて その場で合成する
const N = [0, 2, 4, 7, 9]; // 五音音階：どの順で鳴っても にごらない
const hz = (st) => 293.66 * Math.pow(2, st / 12);
export class Audio2 {
  constructor() { this.on = true; this.music = true; this.multi = false; this.depth = 0; this.step = 0; this.nx = 0; this.vo = -1; }
  init() {
    if (this.c) { this.c.resume?.(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; this.setup(new A()); this.c.resume?.();
  }
  setup(c) {
    this.c = c; const m = this.m = c.createGain(); m.gain.value = this.on ? .85 : 0; const k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; k.attack.value = .003; k.release.value = .16; m.connect(k); k.connect(c.destination);
    this.fx = c.createGain(); this.fx.gain.value = .9; this.fx.connect(m); this.bg = c.createGain(); this.bg.gain.value = .55; this.bg.connect(m);
    const L = c.sampleRate * 1.9 | 0, b = c.createBuffer(2, L, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2); } const v = c.createConvolver(); v.buffer = b; this.rv = c.createGain(); this.rv.gain.value = .3; this.rv.connect(v); v.connect(m);
    const nb = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const r = c.createBufferSource(); r.buffer = nb; r.loop = true; const f = this.rf = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .9; f.frequency.value = 200; this.rg = c.createGain(); this.rg.gain.value = 0; r.connect(f); f.connect(this.rg); this.rg.connect(m); r.start(); this.nx = c.currentTime + .1;
  }
  mute(on) { this.on = on; if (this.c) this.m.gain.setTargetAtTime(on ? .85 : 0, this.c.currentTime, .03); }
  tone(f0, f1, dur, vol, { type = 'sine', at = 0, to = this.fx, rev = 0, a = .003, abs } = {}) { const c = this.c; if (!c) return; const t = Math.max(c.currentTime, abs ?? c.currentTime + at), o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); if (to === this.fx && dur < .17) vol *= 2.6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + dur); o.connect(g); g.connect(to); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r); r.connect(this.rv); } o.start(t); o.stop(t + dur + .02); }
  noise(dur, vol, freq, { q = 1, type = 'bandpass', at = 0, f1, rev = 0 } = {}) { const c = this.c; if (!c) return; const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; if (dur < .17) vol *= 2.2; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + dur); s.connect(f); f.connect(g); g.connect(this.fx); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r); r.connect(this.rv); } s.start(t, Math.random()); s.stop(t + dur + .02); }
  bell(st, vol = .22, at = 0, dur = .7) { const f = hz(st); this.tone(f, f, dur, vol, { at, rev: .5 }); this.tone(f * 2.76, f * 2.76, dur * .35, vol * .35, { at }); this.tone(f * 5.4, f * 5.4, dur * .12, vol * .2, { at }); }
  roll(sp, h) { if (!this.c) return; const t = this.c.currentTime, k = Math.min(1, sp / 22); this.rg.gain.setTargetAtTime(h ? .045 * k : .16 * k * k + .02 * Math.min(1, sp), t, .04); this.rf.frequency.setTargetAtTime((h ? 1500 : 170) + k * 700, t, .05); }
  flip(up) { this.noise(.035, up ? .5 : .16, up ? 2100 : 1300, { q: .8 }); this.tone(up ? 170 : 120, 60, .07, up ? .5 : .16, { type: 'triangle' }); }
  smack(v) { const k = Math.min(1, v / 26); this.noise(.05, .3 + .4 * k, 1500, { q: .6 }); this.tone(240, 70, .11, .3 + .4 * k, { type: 'triangle' }); this.tone(980, 900, .06, .1 * k); }
  hit(v, k) { const t = this.c?.currentTime || 0; if (t - this.vo < .025) return; this.vo = t; const g = Math.min(1, v / 18); if (k === 'rubber' || k === 'sling') { this.tone(150, 80, .07, .3 * g, { type: 'triangle' }); return; } if (k === 'ball') { this.tone(2600, 2500, .09, .3 * g); this.tone(4100, 4000, .05, .16 * g); return; } this.tone(k === 'whale' ? 420 : 1250 + Math.random() * 200, k === 'whale' ? 300 : 1150, .06, .2 * g); this.noise(.03, .28 * g, 2600, { q: .7 }); this.tone(130, 70, .06, .25 * g, { type: 'triangle' }); }
  jelly(i, n) { const k = Math.min(14, n - 1), st = N[k % 5] + 12 * (k / 5 | 0) + i * 0; this.bell(st, .3); this.tone(150, 420, .13, .32); this.tone(110, 48, .13, .5, { type: 'triangle' }); this.noise(.04, .16, 3000); }
  sling() { this.tone(210, 95, .1, .36, { type: 'triangle' }); this.tone(620, 880, .07, .1, { type: 'square' }); this.noise(.04, .24, 1900); }
  shell(i) { this.noise(.06, .4, 3400, { q: 2 }); this.tone(330, 110, .08, .34, { type: 'triangle' }); this.bell(12 + N[i], .26, .01, .9); }
  bank() { [12, 16, 19, 24].forEach((s, i) => this.bell(s, .24, .08 + i * .08, .9)); }
  spin(n) { for (let i = 0; i < Math.min(9, n); i++) this.tone(1500 + i * 60, 1200, .035, .13, { at: i * .055 * (1 + i * .08), type: 'triangle' }); }
  whale() { this.tone(95, 210, .5, .42, { type: 'triangle', rev: .6 }); this.tone(210, 120, .8, .3, { at: .35, rev: 1 }); this.tone(320, 480, .5, .1, { at: .5, rev: 1 }); this.noise(.3, .3, 300, { f1: 1200 }); this.noise(.9, .26, 2600, { at: .55, f1: 900, q: .5, rev: .3 }); [0, 4, 7, 12].forEach((s, i) => this.bell(s + 12, .13, .55 + i * .07)); }
  vortex() { this.tone(300, 1100, 1.35, .13, { a: .3, rev: .6 }); this.noise(1.35, .2, 400, { f1: 2400, q: 2 }); }
  vortexOut(g) { this.tone(160, 700, .22, .4, { type: 'triangle' }); this.noise(.2, .3, 1600); (g ? [12, 14, 16, 19, 24] : [7, 12]).forEach((s, i) => this.bell(s, .22, .05 + i * .07)); }
  knock() { this.tone(190, 85, .1, .5, { type: 'triangle' }); this.tone(520, 380, .05, .22); this.noise(.05, .3, 900); }
  open() { this.noise(.5, .16, 700, { f1: 1500, q: 5 }); [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => this.bell(s, .2, .15 + i * .075, 1.2)); this.tone(73, 73, .9, .3, { at: .15 }); }
  treasure() { const p = [[0, 0], [.14, 4], [.28, 7], [.42, 12], [.62, 9], [.76, 12], [.9, 16], [1.1, 19], [1.3, 24]]; for (const [t, s] of p) { this.bell(s, .3, t, 1.3); this.tone(hz(s - 12), hz(s - 12), .26, .1, { at: t, type: 'triangle', rev: .3 }); } for (const s of [-12, -5, 0, 4, 7]) this.tone(hz(s), hz(s), 1.7, .09, { at: 1.3, type: 'triangle', rev: .5, a: .05 }); for (let i = 0; i < 18; i++) this.tone(2400 + Math.random() * 2600, 2300, .1, .06, { at: .3 + Math.random() * 1.9 }); }
  dive() { this.tone(520, 90, 1.1, .22, { rev: .8, a: .05 }); this.noise(1.2, .24, 1800, { f1: 220, q: .8, rev: .4 }); }
  turtleCatch() { this.tone(300, 620, .16, .3, { rev: .3 }); this.bell(7, .16, .1); }
  turtleToss() { this.tone(170, 760, .24, .42, { type: 'triangle' }); this.bell(12, .2, .06); this.bell(19, .2, .14); }
  bubble() { for (let i = 0; i < 4; i++) this.tone(400 + i * 130, 900 + i * 150, .08, .16, { at: i * .05 }); }
  puff(n) { this.tone(190 + n * 60, 420 + n * 130, .16, .34, { type: 'triangle' }); this.noise(.14, .2, 900, { f1: 2200 }); this.bell(4 + n * 5, .2, .03); }
  burst() { this.noise(.4, .5, 1800, { f1: 300, q: .6, rev: .5 }); this.tone(620, 90, .4, .4, { rev: .4 }); [12, 16, 19, 24].forEach((s, i) => this.bell(s, .24, .1 + i * .07)); }
  lane() { this.bell(19, .16, 0, .4); }
  goal() { [12, 19, 24].forEach((s, i) => this.bell(s, .26, .06 + i * .09, 1)); }
  drain() { [[0, 4], [.16, 2], [.32, -3]].forEach(([t, s]) => this.tone(hz(s), hz(s) * .97, .4, .22, { at: t, rev: .5, type: 'triangle' })); }
  pull(k) { this.tone(110 + k * 170, 120 + k * 180, .05, .1, { type: 'triangle' }); }
  launch(p) { this.noise(.2, .4, 700, { f1: 2800, q: .7 }); this.tone(130, 60, .14, .6, { type: 'triangle' }); this.tone(300, 900 + p * 500, .34, .14); }
  end() { [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => this.bell(s, .24, i * .14, 1.2)); }
  tap() { this.bell(12, .2, 0, .3); }
  // BGM：ゆったりした木琴。3つの球のときは たいこが入る
  tick(play) {
    const c = this.c; if (!c) return; const T = 60 / (this.multi ? 126 : 100) / 2; if (!play || !this.music) { this.nx = c.currentTime + .08; return; } if (this.nx < c.currentTime - .3) this.nx = c.currentTime + .05;
    while (this.nx < c.currentTime + .22) {
      const s = this.step++, bar = (s / 8 | 0) % 8, q = s % 8, t = this.nx, tr = [0, 0, -2, -4, -5][Math.min(4, this.depth)], ch = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 7], [0, 4, 7, 11], [4, 7, 11, 14], [-7, -3, 0, 4], [-5, 0, 2, 7]][bar].map(x => x + tr), o = { abs: t, to: this.bg };
      const pl = (st, v, d) => { this.tone(hz(st), hz(st), d, v, { ...o, rev: .25 }); this.tone(hz(st) * 4, hz(st) * 4, d * .18, v * .3, o); };
      if (this.multi || q % 2 === 0 || (bar % 2 && q === 5)) pl(ch[[0, 2, 1, 3, 2, 1, 3, 2][(q + bar) % 8]] + (q % 3 === 2 ? 12 : 0), .2, .5);
      if (q === 0 || q === 5 || (this.multi && q % 2 === 0)) this.tone(hz(ch[0] - 24), hz(ch[0] - 24), .42, .42, { ...o, type: 'triangle' });
      if (q === 0) for (const n of ch) this.tone(hz(n), hz(n), T * 8.4, .045, { ...o, a: .4, rev: .3, type: 'triangle' });
      if (bar % 4 === 3 && q > 3) pl([19, 16, 14, 12][q - 4] + tr, .13, .6);
      if (this.multi) { if (q % 2 === 0) this.tone(130, 42, .16, .7, o); if (q % 4 === 2) this.nAt(t, .1, .2, 1900); } this.nAt(t, .03, q % 2 ? .05 : .025, 7000); this.nx += T;
    }
  }
  nAt(t, d, v, f) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = 'highpass'; b.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + d); s.connect(b); b.connect(g); g.connect(this.bg); s.start(t, Math.random()); s.stop(t + d + .02); }
}

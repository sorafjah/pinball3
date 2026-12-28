import { CFG, VERSION } from './cfg.js?v=20261228a';
import { Sim } from './sim.js?v=20261228a';
import { Stage, ZONES } from './stage.js?v=20261228a';
import { Toys, TR } from './toys.js?v=20261228a';
import { Fx } from './fx.js?v=20261228a';
import { Audio2 } from './audio.js?v=20261228a';
import { IC, helpHTML, goalsHTML, lifeHTML, endHTML } from './ui.js?v=20261228a';

const $ = i => document.getElementById(i), sim = new Sim(), st = new Stage($('c')), toys = new Toys(st, sim.rail), fx = new Fx(st, $('pops')), au = new Audio2();
const G = { state: 'title', easy: false, best: 0, shown: 0, t: 0, dim: 1, hintT: 0, taps: [0, 0], playing: false, contT: 0 };
$('ver').textContent = 'v' + VERSION; $('goals').innerHTML = goalsHTML(); if (matchMedia('(prefers-reduced-motion:reduce)').matches) st.calm = true;

// ── 画面 ──
function layout() { const w = innerWidth, h = document.documentElement.clientHeight || innerHeight, wide = w >= h, cs = getComputedStyle(document.documentElement), hud = $('hud').getBoundingClientRect(); st.resize(w, h, wide ? 14 : Math.max(62, hud.bottom + 4), wide ? 10 : 8); st.shadow(); }
addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250));
const showScore = () => { const e = $('score'); e.textContent = G.shown.toLocaleString(); e.dataset.l = e.textContent.length > 8 ? 3 : e.textContent.length > 5 ? 2 : 1; };
function hud() {
  for (const k of ['jelly', 'shell', 'whale']) { const g = sim.goal[k], e = $('g_' + k), ok = g.n >= g.need; e.style.setProperty('--p', g.n / g.need); e.classList.toggle('ok', ok); e.lastChild.textContent = ok ? '✓' : g.need - g.n; }
  $('goals').classList.toggle('open', sim.open); $('life').innerHTML = lifeHTML(sim.left, sim.turtle) + (sim.mult > 1 ? `<b id="mul">×${sim.mult}</b>` : ''); lamps();
}
function lamps() {
  const g = sim.goal, L = (k, i, v) => st.lamp(k, i, v); L('jelly', 0, g.jelly.n >= g.jelly.need ? 1 : .12); L('shellGoal', 0, g.shell.n >= g.shell.need ? 1 : .12); L('whaleGoal', 0, g.whale.n >= g.whale.need ? 1 : .12);
  L('vortex', -1, .12); for (let i = 0; i < sim.vort % 3; i++) L('vortex', i, 1);
}
let msgT = 0, msgP = 0; function msg(a, b, t = 1.5, pri = 1) { if (msgT > 0 && pri < msgP) return; $('msg').innerHTML = a + (b ? `<small>${b}</small>` : ''); $('msg').classList.add('on'); msgT = t; msgP = pri; }
function help() {
  if (G.state === 'help') return; G.back = G.state; G.state = 'help'; release(); const p = $('help'); p.innerHTML = helpHTML(G.easy, G.playing); p.hidden = false; const lt = p.querySelector('[data-l]'), sl = () => lt.firstElementChild.textContent = G.dim === 1 ? 'ふつう' : 'よわめ'; sl();
  p.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { G.easy = b.dataset.e === '1'; p.querySelectorAll('[data-e]').forEach(q => q.classList.toggle('on', q === b)); au.init(); au.tap(); });
  lt.onclick = () => { G.dim = G.dim === 1 ? .4 : 1; st.dim = G.dim; sl(); au.init(); au.tap(); };
  p.querySelector('.go').onclick = () => { au.init(); au.tap(); p.hidden = true; if (G.playing) G.state = G.back === 'end' ? 'end' : 'play'; else begin(); };
}
function begin() { sim.reset(G.easy); sim.start(); G.shown = 0; G.playing = true; G.state = 'play'; G.taps = [0, 0]; G.hintT = 0; st.zone(0); au.depth = 0; au.multi = false; $('end').hidden = true; sim.ev.length = 0; hud(); au.music = true; }
function end() {
  G.state = 'end'; const nb = sim.score > G.best; G.best = Math.max(G.best, sim.score); const e = $('end'); e.innerHTML = endHTML(sim, G.best, nb, ZONES[Math.min(4, sim.depth)].m); e.hidden = false; G.contT = CFG.contTime; au.end(); release();
  $('bCont').onclick = () => { au.tap(); e.hidden = true; G.state = 'play'; sim.cont(); hud(); }; $('bAgain').onclick = () => { au.tap(); begin(); };
}
$('bHelp').onclick = help; const mute = () => { $('bMute').innerHTML = au.on ? IC.on : IC.off; }; $('bMute').onclick = () => { au.init(); au.mute(!au.on); mute(); }; mute();

// ── 操作：画面の左半分・右半分。球が打ち出し口にあるときは どこを押しても ばね ──
const P = new Map(), side = [new Set(), new Set()];
function down(id, i, launch) { if (G.state !== 'play') return; P.set(id, i); if (i < 2) { side[i].add(id); if (!sim.flips[i].on) { sim.flip(i, true); G.taps[i]++; } } if (launch && sim.waiting) { sim.pull(true); G.puller = id; } }
function up(id) { const i = P.get(id); if (i == null) return; P.delete(id); if (i < 2) { side[i].delete(id); if (!side[i].size) sim.flip(i, false); } if (G.puller === id) { sim.pull(false); G.puller = null; } }
function release() { for (const id of [...P.keys()]) up(id); }
const cv = $('c'); cv.addEventListener('pointerdown', e => { e.preventDefault(); au.init(); down('p' + e.pointerId, e.clientX < innerWidth / 2 ? 0 : 1, true); }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => up('p' + e.pointerId));
const KEY = { ArrowLeft: 0, KeyZ: 0, KeyF: 0, ShiftLeft: 0, ArrowRight: 1, Slash: 1, KeyJ: 1, ShiftRight: 1, Space: 2, ArrowDown: 2, Enter: 2 };
addEventListener('keydown', e => { const k = KEY[e.code]; if (k == null || e.repeat) return; if (G.state !== 'play') return; e.preventDefault(); au.init(); down('k' + e.code, k, k === 2); }); addEventListener('keyup', e => up('k' + e.code));
// 拡大・スクロールを止める
for (const k of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick']) document.addEventListener(k, e => e.preventDefault(), { passive: false }); document.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); let lt = 0; document.addEventListener('touchend', e => { const n = Date.now(); if (n - lt < 300 && !e.target.closest('button')) e.preventDefault(); lt = n; }, { passive: false });
document.addEventListener('visibilitychange', () => { if (document.hidden) { release(); au.c?.suspend?.(); } else au.c?.resume?.(); }); addEventListener('blur', release);
const vib = n => { try { au.on && navigator.vibrate?.(n); } catch { } };

// ── できごと → 音・光・動き ──
const JC = [0xff8df0, 0x8fc0ff, 0xffc36b];
const on = {
  flipUp() { au.flip(true); st.shadow(); }, flipDn() { au.flip(false); st.shadow(); },
  smack(e) { au.smack(e.v); st.shake = Math.max(st.shake, Math.min(.75, e.v / 32)); fx.burst(e.x, e.y, .4, 5 + (e.v / 4 | 0), 0xffe9b0, 3 + e.v * .12, .34); fx.ring(e.x, e.y, 0xffe9b0, .5 + e.v * .035, .1, .28); vib(9); },
  hit(e) { au.hit(e.v, e.k); if (e.v > 6 && e.k !== 'rubber') { fx.burst(e.x, e.y, .3, Math.min(7, e.v / 3 | 0), 0xd8f4ff, 2, .24, 1.5); } if (e.v > 14) st.shake = Math.max(st.shake, .4); },
  jelly(e) { au.jelly(e.i, e.combo); toys.j[e.i].hit(e.nx, e.ny); const p = toys.j[e.i].p; fx.ring(p.x, p.y, JC[e.i], 1.6, .08, .5); fx.burst(p.x + e.nx * .8, p.y + e.ny * .8, .5, 9, JC[e.i], 4, .4); fx.bubbles(p.x, p.y, 1, 4); st.shake = Math.max(st.shake, .5); if (e.combo > 0 && e.combo % 5 === 0) msg(e.combo + 'れんぞく！', '', .9, 0); vib(12); },
  sling(e) { au.sling(); st.sl[e.i].k = 1; st.shake = Math.max(st.shake, .45); fx.burst(e.x, e.y, .4, 7, e.i ? 0xff9ac8 : 0xffc27a, 3.4, .36); vib(8); },
  shell(e) { au.shell(e.i); const c = toys.sh.a[e.i].o.position; fx.burst(c.x, -c.z, .6, 14, [0xff8fae, 0xffb870, 0xffe680, 0xc8a8ff][e.i], 4.4, .42); fx.bubbles(c.x, -c.z, .5, 5); st.shake = Math.max(st.shake, .55); st.lamp('shell', e.i, 1); vib(14); },
  bank() { au.bank(); msg('かいがら ぜんぶ！', '', 1.2); }, raise() { st.lamp('shell', -1, 0); au.bubble(); },
  whale() { au.whale(); toys.w.gulp = 1; st.shake = .7; setTimeout(() => fx.spout(-3.12, 11.0, 1.9), 480); msg('ごっくん！', '', 1.1); vib(30); },
  railOut() { fx.bubbles(-3.8, 6, .4, 6); },
  spin(e) { au.spin(e.n); toys.f.w = (e.v > 0 ? 1 : -1) * (6 + e.n * 4); st.lamp('spin', 0, 1); setTimeout(() => st.lamp('spin', 0, 0), 500); },
  vortexIn() { au.vortex(); toys.von = true; }, vortexOut(e) { au.vortexOut(e.gift); toys.von = false; fx.bubbles(-3.55, 13.3, .3, 12, 2); fx.ring(-3.55, 13.3, 0x7df5ff, 1.4); if (e.gift) msg('カメが ふえた！', '', 1.4); lamps(); },
  knock(e) { au.knock(); toys.c.bump = 1; fx.burst(e.x, e.y, .5, 6, 0xffd98a, 3, .3); st.shake = Math.max(st.shake, .5); },
  goal(e) { const g = $('g_' + e.k); g.classList.add('pop'); setTimeout(() => g.classList.remove('pop'), 220); if (e.done) { au.goal(); } },
  open() { au.open(); msg('たからばこが ひらいた！', 'いれてみよう', 2.2, 2); fx.coins(.8, 11, 1, 22); st.scare = 1; },
  treasure(e) { au.treasure(); toys.c.treasure(e.n); msg(TR[e.n % 5] + '！', 'たからを みつけた', 3, 3); fx.coins(.8, 11, 1, 50); st.shake = 1; st.scare = 1.6; vib([30, 40, 60]); },
  dive(e) { au.dive(); st.zone(e.depth); au.depth = Math.min(4, e.depth); au.multi = true; const z = ZONES[Math.min(4, e.depth)]; msg('たまが 3つ！', `ふかさ ${z.m.toLocaleString()}m　${z.name}`, 2.4, 3); st.lamp('shell', -1, 0); for (let i = 0; i < 50; i++) fx.bubbles(-5 + Math.random() * 11, Math.random() * 17, .2, 1, .5, .45); },
  spit() { au.tone(260, 520, .1, .3); fx.bubbles(.8, 10, .5, 5); }, multiEnd() { au.multi = false; },
  turtleCatch() { au.turtleCatch(); msg('カメが たすけた！', '', 1.2); }, turtleToss() { au.turtleToss(); toys.t.toss(); fx.bubbles(0, .8, .5, 12, 2); fx.ring(0, .6, 0x9dffc0, 1.2); vib(18); },
  bubble(e) { au.bubble(); fx.bubbles(e.x, e.y, .2, 12); }, lane(e) { au.lane(); st.lamp('lane', e.i, 1); setTimeout(() => st.lamp('lane', e.i, 0), 700); },
  drain(e) { if (e.last) { au.drain(); fx.bubbles(e.x, -.4, .4, 10); } }, ball() { }, launch(e) { au.launch(e.p); fx.bubbles(5.4, 1.9, .3, 9); fx.burst(5.4, 2, .3, 8, 0xffd98a, 2, .3); vib(15); },
  score(e) { fx.text('+' + e.v.toLocaleString(), e.x, e.y, e.big); }, over() { end(); }, cont() { },
};
function drainEvents() { const E = sim.ev; if (!E.length) return; let h = false; for (const e of E) { on[e.t]?.(e); if (!/^(flip|hit|smack|score)/.test(e.t)) h = true; } E.length = 0; if (h) hud(); }

// ── 1コマ ──
let pk = 0;
function frame(dt) {
  G.t += dt; const play = G.state === 'play'; if (play) { sim.step(dt); drainEvents(); }
  if (G.state === 'end' && G.contT > 0) { G.contT -= dt; const n = $('cn'); if (n) n.textContent = Math.ceil(Math.max(0, G.contT)); if (G.contT <= 0) $('bCont')?.remove(); }
  const t = G.t, fb = sim.balls.find(b => b.mode === 'free' && b.field) || sim.balls[0]; if (msgT > 0 && (msgT -= dt) <= 0) $('msg').classList.remove('on');
  sim.flips.forEach((f, i) => { if (st.fl[i].rotation.y !== f.a * f.s) { st.fl[i].rotation.y = f.a * f.s; st.shadow(); } }); st.pull(sim.charging ? sim.charge : 0);
  toys.balls.update(dt, sim.balls); toys.j.forEach(j => j.update(dt, t, st)); toys.w.update(dt, t, st); const a = toys.sh.update(Math.min(dt, .02), t, sim.segs.filter(s => s.kind === 'shell'), st), b = toys.c.update(dt, t, sim.open, fb); if (a || b) st.shadow(); toys.v.update(dt, t, toys.von && sim.balls.some(b => b.mode === 'vortex'), st); toys.f.update(dt); toys.t.update(dt, t, sim.turtle > 0 || sim.freeT > 0, st);
  // 流れるランプ：つぎに ねらう所へ
  const w = k => .35 + .65 * Math.max(0, Math.sin(t * 4 - k * 1.1)), g = sim.goal; for (let i = 0; i < 3; i++) { st.lamp('whale', i, g.whale.n < g.whale.need ? w(i) : .1); st.lamp('chest', i, sim.open ? w(i) : .06); }
  fx.update(dt, t); if (G.shown < sim.score) { G.shown = Math.min(sim.score, G.shown + Math.max(10, Math.ceil((sim.score - G.shown) * Math.min(1, dt * 9) / 10) * 10)); showScore(); } else if (G.shown > sim.score) { G.shown = sim.score; showScore(); }
  const wait = play && sim.waiting; $('pullHint').hidden = !wait; if (wait) $('pw').firstChild.style.width = (sim.charging ? sim.charge * 100 : 0) + '%'; if (sim.charging && (pk -= dt) < 0) { pk = .06; au.pull(sim.charge); }
  const hot = play && !wait && fb && fb.y < 7 && fb.mode === 'free'; $('hintL').classList.toggle('on', !!(hot && G.taps[0] < 3)); $('hintR').classList.toggle('on', !!(hot && G.taps[1] < 3));
  let sp = 0, rail = false; if (play) for (const b of sim.balls) { if (b.mode === 'rail') { rail = true; sp = Math.max(sp, 12); } else if (b.mode === 'free') sp = Math.max(sp, Math.hypot(b.vx, b.vy)); } au.roll(sp, rail); au.tick(play); st.update(dt, t, play ? fb : null); G.frames++;
}
let last = 0, slow = 0, n = 0, auto = true;
function loop(now) { if (!auto) return; requestAnimationFrame(loop); const d = Math.min(1 / 30, Math.max(0, (now - last) / 1000)), raw = now - last; last = now; frame(d); st.render(); if (raw < 200 && G.state === 'play') { slow = slow * .97 + raw * .03; if (++n > 90 && slow > 23 && (st.maxDpr || 2) > 1) { st.maxDpr = Math.max(1, (Math.min(st.maxDpr || 2, devicePixelRatio)) - .35); n = 0; slow = 16; layout(); } } }
G.frames = 0; G.state = 'boot'; layout(); hud();
// テスト用フック：api.stop() で自動の描画を止め、tick(コマ数, 秒) で進める
window.__game = G; Object.assign(G, { sim, stage: st, toys, fx, audio: au, camera: st.cam, get entities() { return sim.balls; }, api: { tick(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) frame(dt); }, render: () => st.render(), stop() { auto = false; }, flip: (i, v) => sim.flip(i, v), pull: v => sim.pull(v), begin, get: () => ({ state: G.state, score: sim.score, balls: sim.balls.length, open: sim.open, depth: sim.depth }) } });
help(); frame(1 / 60); st.shadow(); st.render(); G.ready = true; $('boot').remove(); requestAnimationFrame(t => { last = t; loop(t); });

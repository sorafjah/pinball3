// 絵はすべてコードで描く（画像ファイルは使わない）
import * as THREE from 'three';
export const FIELD = { x0: -5.2, x1: 6, y0: -1.6, y1: 17.8 };
export const LAMPS = [
  ...[[-2.35, 6.9], [-2.62, 7.75], [-2.88, 8.6]].map(([x, y], i) => ({ k: 'whale', i, x, y, s: 'arrow', r: .4, a: .3, c: 0x5fd0ff })),
  ...[[.62, 7.5], [.68, 8.4], [.74, 9.3]].map(([x, y], i) => ({ k: 'chest', i, x, y, s: 'arrow', r: .44, a: -.05, c: 0xffd35a })),
  ...[[-3.82, 4.75], [3.82, 4.75]].map(([x, y], i) => ({ k: 'lane', i, x, y, s: 'star', r: .3, a: 0, c: 0x9dffd8 })),
  ...[0, 1, 2].map(i => ({ k: 'vortex', i, x: -1.55 + i * .62, y: 12.62 + i * .1 - (i === 2 ? .25 : 0), s: 'dot', r: .16, a: 0, c: 0x7df5ff })),
];
export function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function tex(c, o = {}) { const t = new THREE.CanvasTexture(c); t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8; if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

// くり返しできる水面の光のもよう（ボロノイの さかい目）
export function caustic(n = 256) {
  const R = rng(5), P = Array.from({ length: 26 }, () => [R() * n, R() * n]), c = canvas(n, n), g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const wx = x + Math.sin(y / n * 6.283 * 2) * 5, wy = y + Math.sin(x / n * 6.283 * 2) * 5; let a = 1e9, b = 1e9;
    for (const p of P) { let dx = Math.abs(wx - p[0]) % n, dy = Math.abs(wy - p[1]) % n; if (dx > n / 2) dx = n - dx; if (dy > n / 2) dy = n - dy; const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const e = Math.sqrt(b) - Math.sqrt(a), v = Math.pow(Math.max(0, 1 - e / 15), 2.2) * 255, k = (y * n + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); return tex(c, { linear: true, repeat: true });
}
export function glowTex() { const c = canvas(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(.55, 'rgba(255,255,255,.14)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return tex(c); }
export function bubbleTex() { const c = canvas(64, 64), g = c.getContext('2d'); let r = g.createRadialGradient(32, 32, 18, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,.06)'); r.addColorStop(.8, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(22, 21, 6, 4, -.7, 0, 7); g.fill(); return tex(c); }
export function sparkTex() { const c = canvas(64, 64), g = c.getContext('2d'); g.translate(32, 32); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 7 : 31; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); return tex(c); }

function star(g, x, y, r, n = 5, k = .45, a0 = -Math.PI / 2) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = a0 + i * Math.PI / n, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
export function lampShape(g, s, r) {
  if (s === 'arrow') { g.beginPath(); g.moveTo(0, -r); g.lineTo(r * .85, r * .15); g.lineTo(r * .36, r * .15); g.lineTo(r * .36, r); g.lineTo(-r * .36, r); g.lineTo(-r * .36, r * .15); g.lineTo(-r * .85, r * .15); g.closePath(); }
  else if (s === 'star') star(g, 0, 0, r * 1.05, 5, .5); else { g.beginPath(); g.arc(0, 0, r, 0, 7); }
}
export function lampTex(s) {
  const c = canvas(128, 128), g = c.getContext('2d'); g.translate(64, 64); g.lineJoin = 'round';
  g.shadowColor = '#fff'; g.shadowBlur = 22; g.fillStyle = 'rgba(255,255,255,.95)'; lampShape(g, s, 38); g.fill(); g.shadowBlur = 0; g.globalCompositeOperation = 'source-atop';
  const r = g.createRadialGradient(0, 0, 2, 0, 0, 44); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(1, 'rgba(120,120,120,.55)'); g.fillStyle = r; g.fillRect(-64, -64, 128, 128); return tex(c);
}

// 盤の絵。glow=true なら 深海で光る線だけを描く
export function fieldArt(glow) {
  const S = 128, W = Math.round((FIELD.x1 - FIELD.x0) * S), H = Math.round((FIELD.y1 - FIELD.y0) * S), k = glow ? .5 : 1, c = canvas(W * k, H * k), g = c.getContext('2d'), R = rng(11);
  g.scale(k, k); const X = x => (x - FIELD.x0) * S, Y = y => (FIELD.y1 - y) * S; g.lineCap = g.lineJoin = 'round';
  if (!glow) {
    const b = g.createLinearGradient(0, 0, 0, H); [[0, '#2a94a6'], [.25, '#17708f'], [.55, '#114a78'], [1, '#0f2350']].forEach(q => b.addColorStop(...q)); g.fillStyle = b; g.fillRect(0, 0, W, H);
    // 青海波
    g.save(); g.lineWidth = 3; const r = 62; for (let j = 0, y = -r; y < H + r; j++, y += r * .5) for (let x = (j % 2) * r - r; x < W + r; x += r * 2) { const f = .03 + .05 * Math.pow(Math.max(0, Math.sin(x * .004 + y * .0022)), 2); g.strokeStyle = `rgba(190,245,255,${f})`; for (const q of [1, .7, .4]) { g.beginPath(); g.arc(x, y + r, r * q, Math.PI, 0); g.stroke(); } } g.restore();
    // 上からさす光
    g.save(); g.globalCompositeOperation = 'screen'; for (let i = 0; i < 9; i++) { const x = X(-4 + i * 1.25 + R()), w = 60 + R() * 110, l = H * (.4 + R() * .35), q = g.createLinearGradient(0, 0, 0, l); q.addColorStop(0, 'rgba(190,255,245,.1)'); q.addColorStop(1, 'rgba(190,255,245,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(x, -10); g.lineTo(x + w * .5, -10); g.lineTo(x + w * 1.3 - 180, l); g.lineTo(x - w * .6 - 180, l); g.fill(); } g.restore();
    // もわっとした色のかさなり
    g.save(); g.globalCompositeOperation = 'soft-light'; for (const [x, y, r2, col] of [[-3, 7, 3.4, '#8a5cff'], [3.6, 5.8, 3.6, '#ff5fa8'], [0, 12.5, 3.6, '#7dffd0'], [-2, 2.5, 3, '#ff7a5c'], [3, 14, 3, '#ffd27a']]) { const q = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r2 * S); q.addColorStop(0, col); q.addColorStop(1, col + '00'); g.fillStyle = q; g.fillRect(0, 0, W, H); } g.restore();
  }
  // ハリセンボンの およぐ道
  { const y = Y(7.05), a = X(-1.25), b = X(1.25), r = S * .82; g.strokeStyle = glow ? '#ffe08a' : 'rgba(255,226,150,.5)'; g.lineWidth = 5; g.beginPath(); g.arc(a, y, r, Math.PI / 2, Math.PI * 1.5); g.arc(b, y, r, -Math.PI / 2, Math.PI / 2); g.closePath(); g.stroke(); if (!glow) { g.fillStyle = 'rgba(4,20,56,.28)'; g.fill(); } }
  if (glow) for (let i = 0; i < 170; i++) { g.fillStyle = ['#7ff6ff', '#b69bff', '#8dffcf'][i % 3]; g.globalAlpha = .25 + R() * .5; g.beginPath(); g.arc(R() * W, R() * H, 1 + R() * R() * 4, 0, 7); g.fill(); } g.globalAlpha = 1;
  // クラゲのまわりの波もん
  for (const [x, y, col] of [[.05, 14.05, '#ff8df0'], [3.25, 13.2, '#8fb0ff'], [1.95, 15.35, '#ffc36b']]) for (let i = 0; i < 3; i++) { g.strokeStyle = col; g.globalAlpha = .75 - i * .22; g.lineWidth = glow ? 5 : 9 - i * 2; g.beginPath(); g.arc(X(x), Y(y), S * (.98 + i * .17), 0, 7); g.stroke(); } g.globalAlpha = 1;
  if (!glow) {
    // ランプの台座
    for (const l of LAMPS) { g.save(); g.translate(X(l.x), Y(l.y)); g.rotate(-l.a); const r = l.r * S * .86; g.fillStyle = 'rgba(6,16,48,.72)'; g.strokeStyle = '#ffe9b0'; g.lineWidth = 9; lampShape(g, l.s, r); g.stroke(); g.fill(); g.globalAlpha = .42; g.fillStyle = '#' + new THREE.Color(l.c).getHexString(); lampShape(g, l.s, r * .82); g.fill(); g.globalAlpha = 1; if (l.r === .5) icon(g, l.k, r * .62); g.restore(); }
    // 打ち出しレーン
    g.fillStyle = 'rgba(5,14,44,.5)'; g.fillRect(X(5), Y(13), S * .8, H); for (let i = 0; i < 11; i++) { g.save(); g.translate(X(5.4), Y(3.6 + i * .86)); g.fillStyle = `rgba(255,214,110,${.35 + i * .05})`; g.beginPath(); g.moveTo(0, -20); g.lineTo(22, 12); g.lineTo(0, 0); g.lineTo(-22, 12); g.fill(); g.restore(); }
    // つやのむら
    g.globalAlpha = .05; for (let i = 0; i < 500; i++) { g.fillStyle = R() < .5 ? '#fff' : '#001'; g.beginPath(); g.ellipse(R() * W, R() * H, 20 + R() * 70, 8 + R() * 20, R() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
  return tex(c);
}
export function icon(g, k, r) {
  g.save(); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = r * .16; g.lineCap = 'round';
  if (k === 'jelly') { g.beginPath(); g.arc(0, -r * .1, r * .72, Math.PI, 0); g.quadraticCurveTo(0, r * .25, -r * .72, -r * .1); g.fill(); for (const x of [-.42, 0, .42]) { g.beginPath(); g.moveTo(x * r, r * .2); g.quadraticCurveTo(x * r + r * .22, r * .5, x * r, r * .85); g.stroke(); } }
  else if (k === 'shellGoal') { g.beginPath(); g.moveTo(0, r * .75); for (let i = 0; i <= 6; i++) { const a = Math.PI * (1.08 - i / 6 * 1.16); g.lineTo(Math.cos(a) * r * .9, -Math.sin(a) * r * .8); } g.closePath(); g.fill(); g.strokeStyle = '#1a2a5c'; g.lineWidth = r * .07; for (const a of [-.5, -.25, 0, .25, .5]) { g.beginPath(); g.moveTo(0, r * .6); g.lineTo(Math.sin(a * 1.6) * r * .7, -Math.cos(a * 1.6) * r * .62); g.stroke(); } }
  else { g.beginPath(); g.ellipse(-r * .15, r * .15, r * .75, r * .5, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(r * .4, r * .1); g.quadraticCurveTo(r * .9, r * .1, r * .8, -r * .4); g.lineTo(r * .5, -r * .6); g.lineTo(r * .85, -r * .52); g.lineTo(r * 1.15, -r * .65); g.lineTo(r, -r * .35); g.quadraticCurveTo(r, r * .5, r * .2, r * .5); g.fill(); g.beginPath(); g.moveTo(-r * .3, -r * .45); g.lineTo(-r * .3, -r * .8); g.moveTo(-r * .3, -r * .8); g.quadraticCurveTo(-r * .6, -r, -r * .62, -r * .7); g.moveTo(-r * .3, -r * .8); g.quadraticCurveTo(0, -r, r * .02, -r * .7); g.stroke(); }
  g.restore();
}
export function woodTex() {
  const c = canvas(512, 256), g = c.getContext('2d'), R = rng(3); g.fillStyle = '#6b3418'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 260; i++) { const y = R() * 256; g.strokeStyle = R() < .5 ? `rgba(40,14,4,${R() * .35})` : `rgba(210,130,70,${R() * .22})`; g.lineWidth = .5 + R() * 3; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + (R() - .5) * 18, 340, y + (R() - .5) * 18, 512, y); g.stroke(); }
  return tex(c, { repeat: true });
}
export function turtleTex() {
  const c = canvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#1c6b52'; g.fillRect(0, 0, 256, 256); g.lineJoin = 'round';
  const hex = (x, y, r) => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i * Math.PI / 3) * r, y + Math.sin(i * Math.PI / 3) * r); g.closePath(); const q = g.createRadialGradient(x, y, 2, x, y, r); q.addColorStop(0, '#d4e86a'); q.addColorStop(.7, '#58b84f'); q.addColorStop(1, '#2f8a4c'); g.fillStyle = q; g.fill(); g.strokeStyle = '#0f4a3c'; g.lineWidth = 6; g.stroke(); };
  hex(128, 128, 40); for (let i = 0; i < 6; i++) hex(128 + Math.cos(i * Math.PI / 3 + .52) * 74, 128 + Math.sin(i * Math.PI / 3 + .52) * 74, 40); return tex(c);
}
export function fishPlate() {
  const c = canvas(512, 280), g = c.getContext('2d'); g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#20264a'; g.fillStyle = '#ff8a2a';
  g.beginPath(); g.moveTo(400, 140); g.lineTo(492, 40); g.quadraticCurveTo(460, 140, 492, 240); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(140, 60); g.quadraticCurveTo(230, -20, 320, 60); g.fill(); g.stroke(); g.beginPath(); g.ellipse(220, 142, 200, 104, 0, 0, 7); g.fill(); g.save(); g.clip(); g.fillStyle = '#fff'; for (const x of [140, 268, 372]) { g.beginPath(); g.ellipse(x, 140, x === 140 ? 26 : 20, 130, 0, 0, 7); g.fill(); g.stroke(); } g.restore(); g.beginPath(); g.ellipse(220, 142, 200, 104, 0, 0, 7); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(80, 118, 25, 0, 7); g.fill(); g.lineWidth = 6; g.stroke(); g.fillStyle = '#121732'; g.beginPath(); g.arc(75, 120, 14, 0, 7); g.fill(); g.lineWidth = 7; g.beginPath(); g.arc(62, 165, 22, .2, 1.4); g.stroke(); return tex(c);
}
export function apronTex(font) {
  const c = canvas(1024, 256), g = c.getContext('2d'), b = g.createLinearGradient(0, 0, 0, 256); b.addColorStop(0, '#0e2c5e'); b.addColorStop(1, '#081a3f'); g.fillStyle = b; g.fillRect(0, 0, 1024, 256); g.strokeStyle = '#f0c65a'; g.lineWidth = 6; g.strokeRect(12, 12, 1000, 232);
  g.fillStyle = '#ffe9b0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 92px ${font}`; g.fillText('３Dピンボール３', 512, 132); return tex(c);
}

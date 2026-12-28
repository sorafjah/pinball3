// 光のつぶ・あわ・波もん・点数の表示
import * as THREE from 'three';
import { V } from './stage.js?v=20261228a';
import { bubbleTex, sparkTex } from './art.js?v=20261228a';
class Pts {
  constructor(st, n, map, add) { this.n = n; this.i = 0; const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3).fill(-99); this.c = new Float32Array(n * 3); this.s = new Float32Array(n); this.v = new Float32Array(n * 3); this.l = new Float32Array(n); this.L = new Float32Array(n).fill(1); this.b = new Float32Array(n); this.gr = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 3)); g.setAttribute('sz', new THREE.BufferAttribute(this.s, 1)); this.u = { m: { value: map }, h: { value: 600 } };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: 'attribute vec3 col;attribute float sz;varying vec3 c;uniform float h;void main(){c=col;vec4 q=modelViewMatrix*vec4(position,1.);gl_PointSize=sz*h/-q.z;gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec3 c;uniform sampler2D m;void main(){vec4 t=texture2D(m,gl_PointCoord);if(t.a<.01)discard;gl_FragColor=vec4(c*t.rgb,t.a);}' })); m.frustumCulled = false; m.renderOrder = 6; st.s.add(m); }
  add(x, y, z, vx, vy, vz, size, life, col, gr = 0) { const i = this.i; this.i = (i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([col.r, col.g, col.b], i * 3); this.b[i] = size; this.l[i] = this.L[i] = life; this.gr[i] = gr; }
  update(dt) { for (let i = 0; i < this.n; i++) { if (this.l[i] <= 0) { this.s[i] = 0; continue; } this.l[i] -= dt; const k = i * 3, d = Math.exp(-dt * 1.6); this.v[k] *= d; this.v[k + 2] *= d; this.v[k + 1] = this.v[k + 1] * d + this.gr[i] * dt; this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt; const u = Math.max(0, this.l[i] / this.L[i]); this.s[i] = this.b[i] * Math.min(1, u * 2.2) * Math.min(1, (1 - u) * 12 + .3); } for (const a of ['position', 'col', 'sz']) this.g.attributes[a].needsUpdate = true; }
}
export class Fx {
  constructor(st, pop) {
    this.st = st; this.pop = pop; this.sp = new Pts(st, 260, sparkTex(), true); this.bu = new Pts(st, 260, bubbleTex(), false); this.gl = new Pts(st, 120, st.glow, true); this.c = new THREE.Color(); this.amb = 0;
    this.rings = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.visible = false; m.renderOrder = 4; st.s.add(m); return { m, l: 0 }; }); this.ri = 0;
    this.els = Array.from({ length: 14 }, () => { const e = document.createElement('div'); e.className = 'pp'; pop.appendChild(e); return e; }); this.ei = 0; this.v = new THREE.Vector3();
  }
  burst(x, y, h, n, col, sp = 4, size = .4, up = 3) { const c = this.c.set(col); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = sp * (.4 + Math.random() * .8); this.sp.add(x, h, -y, Math.cos(a) * s, up * Math.random(), Math.sin(a) * s, size * (.5 + Math.random() * .7), .35 + Math.random() * .4, c, -5); } }
  bubbles(x, y, h, n, sp = 1.5, size = .3) { const c = this.c.set(0xffffff); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = sp * Math.random(); this.bu.add(x + Math.cos(a) * .1, h, -y, Math.cos(a) * s, 1 + Math.random() * 3, Math.sin(a) * s, size * (.25 + Math.random() * .6), .8 + Math.random() * 1.1, c, 2.4); } }
  spout(x, y, h) { const c = this.c.set(0xc8f4ff); for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, s = .4 + Math.random() * 1.3; this.bu.add(x, h, -y, Math.cos(a) * s, 6 + Math.random() * 5, Math.sin(a) * s, .22 + Math.random() * .3, .7 + Math.random() * .7, c, -9); } }
  ring(x, y, col, r = 2, h = .05, life = .5) { const q = this.rings[this.ri++ % 10]; q.m.position.copy(V(x, y, h)); q.m.material.color.set(col); q.l = q.L = life; q.r = r; q.m.visible = true; }
  coins(x, y, h, n) { const c = this.c.set(0xffc84a); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = 1 + Math.random() * 4; this.sp.add(x, h, -y, Math.cos(a) * s, 5 + Math.random() * 6, Math.sin(a) * s, .3 + Math.random() * .4, .8 + Math.random() * .8, c, -11); } }
  text(s, x, y, big, h = .9) { const e = this.els[this.ei++ % 14], v = this.v.copy(V(x, y, h)).project(this.st.cam), W = this.st.w; const px = Math.max(34, Math.min(W - 34, (v.x + 1) / 2 * W)); e.textContent = s; e.style.left = px + 'px'; e.style.top = (1 - v.y) / 2 * this.st.h + 'px'; e.className = 'pp'; void e.offsetWidth; e.className = 'pp pgo' + (big ? ' pbig' : ''); }
  update(dt, t) {
    this.amb -= dt; if (this.amb < 0) { this.amb = .16; const s = Math.random() < .5 ? -1 : 1; this.bu.add(.4 + s * (6.4 + Math.random() * 4), -1.5, 3 - Math.random() * 24, 0, .8, 0, .1 + Math.random() * .22, 3.4, this.c.set(0xffffff), 1.1); }
    const H = this.st.h * this.st.r.getPixelRatio() / 2 / Math.tan(this.st.cam.fov * Math.PI / 360); for (const p of [this.sp, this.bu, this.gl]) { p.u.h.value = H; p.update(dt); }
    for (const q of this.rings) if (q.l > 0) { q.l -= dt; const u = 1 - Math.max(0, q.l / q.L), e = 1 - Math.pow(1 - u, 3); q.m.scale.setScalar(.6 + q.r * e); q.m.material.opacity = (1 - u) * .7 * this.st.dim; if (q.l <= 0) q.m.visible = false; }
  }
}

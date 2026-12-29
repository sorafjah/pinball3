// 海の底・台・光・カメラ
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CFG } from './cfg.js?v=20261229b';
import { T, arcPts, guideL, guideR, slingL, slingR, shellBase } from './table.js?v=20261229b';
import { FIELD, LAMPS, fieldArt, caustic, glowTex, lampTex, woodTex, apronTex, canvas, tex, rng } from './art.js?v=20261229b';

export const V = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
export const ZONES = [
  { name: 'あさい うみ', m: 10, tint: 0xffffff, fog: 0x0c5a7c, key: 0xfff0d0, ki: 3.0, amb: 1.0, caus: .3, glow: .05 },
  { name: 'あおい うみ', m: 200, tint: 0xb9d4ff, fog: 0x0e4a86, key: 0xcfe6ff, ki: 2.4, amb: .95, caus: .24, glow: .25 },
  { name: 'よるの うみ', m: 1000, tint: 0x8fa0ee, fog: 0x15246a, key: 0xb9c0ff, ki: 1.8, amb: .8, caus: .16, glow: .5 },
  { name: 'しんかい', m: 4000, tint: 0x7a6bd6, fog: 0x150f42, key: 0xc6a8ff, ki: 1.45, amb: .72, caus: .1, glow: .75 },
  { name: 'ひかる しんかい', m: 8000, tint: 0x5f7fd0, fog: 0x061230, key: 0x9ff0ff, ki: 1.3, amb: .7, caus: .12, glow: 1 },
];
export const U = { // 盤・岩・サンゴが 共通で使う光
  uT: { value: 0 }, uCaus: { value: null }, uCausK: { value: .8 }, uTint: { value: new THREE.Color(1, 1, 1) }, uGlowK: { value: .1 }, uGlowMap: { value: null },
  uL: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 1, 0)) }, uLc: { value: Array.from({ length: 8 }, () => new THREE.Color(1, 1, 1)) },
  uB: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 0, 0)) },
};
// 標準の材質に「ゆらめく水の光・クラゲの照り返し・球の影」を足す
export function wet(m, { floor = false, tint = true, caus = 1 } = {}) {
  m.onBeforeCompile = s => {
    for (const k in U) s.uniforms[k] = U[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq = vec4(transformed,1.);
      #ifdef USE_INSTANCING
      wq = instanceMatrix * wq;
      #endif
      vWp = (modelMatrix * wq).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; uniform float uT,uCausK,uGlowK; uniform sampler2D uCaus,uGlowMap; uniform vec3 uTint; uniform vec4 uL[8]; uniform vec3 uLc[8]; uniform vec4 uB[5];`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      ${floor ? `{ vec2 q=vec2(vWp.x,-vWp.z); if(distance(q,vec2(${T.vortex.x},${T.vortex.y}))<.79) discard; q=(q-vec2(.4,12.4))/vec2(5.62,5.22); if(q.y>0.&&dot(q,q)>1.) discard; }` : ''}
      vec3 raw = diffuseColor.rgb; ${tint ? 'diffuseColor.rgb *= uTint;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 q = vWp.xz + vWp.y*.35; float c1 = texture2D(uCaus, q*.11 + vec2(uT*.018,uT*.011)).r, c2 = texture2D(uCaus, q*.083 - vec2(uT*.013,-uT*.016)+.37).r;
        float cs = min(c1,c2)*1.7; totalEmissiveRadiance += (raw*.75+.06)*uTint*cs*uCausK*${caus.toFixed(2)};
        for(int i=0;i<8;i++){ if(uL[i].w<.004) continue; vec2 d = vWp.xz-uL[i].xy; float f = exp(-dot(d,d)/(uL[i].z*uL[i].z)); totalEmissiveRadiance += (raw*.8+.12)*uLc[i]*f*uL[i].w; }
        ${floor ? 'vec3 gl = texture2D(uGlowMap, vMapUv).rgb; totalEmissiveRadiance += gl*uGlowK*(.75+.25*sin(uT*.9+vWp.x*1.3+vWp.z*.9));' : ''} }`)
      .replace('#include <opaque_fragment>', `${floor ? `for(int i=0;i<5;i++){ if(uB[i].w<.5) continue; float h=uB[i].z; vec2 d = vWp.xz-uB[i].xy-vec2(-.34,.12)*(h+.28); float r=.33+h*.22; outgoingLight *= 1.-.62/(1.+h*1.1)*(1.-smoothstep(r*.35,r*1.25,length(d))); d = vWp.xz-uB[i].xy; if(h<.2) outgoingLight *= 1.-.5*(1.-smoothstep(.02,.3,length(d))); }` : ''}
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'wet' + floor + tint + caus; return m;
}
export const tube = (pts, r, seg, rad = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', .5), seg || pts.length * 4, r, rad, closed);
export function polyTube(pts, r, rad = 8) { // 角をのこした ふとい線
  const G = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), rad, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate(...a.clone().add(b).multiplyScalar(.5).toArray()); G.push(g); }
  for (const p of pts) { const g = new THREE.SphereGeometry(r, rad, 6); g.translate(p.x, p.y, p.z); G.push(g); } return mergeGeometries(G);
}
export const shape = P => { const s = new THREE.Shape(); P.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
export function slab(P, h0, h1, bev = .06) { const g = new THREE.ExtrudeGeometry(shape(P), { depth: h1 - h0 - bev * 2, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, bevelOffset: -bev, curveSegments: 12 }); g.translate(0, 0, h0 + bev); g.rotateX(-Math.PI / 2); return g; }

export class Stage {
  constructor(cv) {
    const r = this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = .92; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    const s = this.s = new THREE.Scene(); s.background = new THREE.Color(0x2fa5bb); s.fog = new THREE.Fog(0x2fa5bb, 30, 62); this.cam = new THREE.PerspectiveCamera(30, 1, 1, 120); this.dim = 1;
    this.env(); s.environment = this.envMap; s.environmentIntensity = .75;
    this.hemi = new THREE.HemisphereLight(0xc4f4ff, 0x2b3f78, 1.1); this.key = new THREE.DirectionalLight(0xfff0d0, 3); this.key.position.copy(V(-7.5, 16, 19)); this.key.target.position.copy(V(.4, 8.4)); this.key.castShadow = true;
    const c = this.key.shadow; c.mapSize.set(2048, 2048); c.camera.left = -11; c.camera.right = 11; c.camera.top = 12; c.camera.bottom = -12; c.camera.near = 4; c.camera.far = 40; c.bias = -.0006; c.normalBias = .03; c.radius = 4; s.add(this.hemi, this.key, this.key.target);
    U.uCaus.value = caustic(); this.glow = glowTex(); this.mats(); this.sea(); this.table(); this.lamps(); this.z = { ...ZONES[0], c: {} }; this.zone(0, true);
  }
  env() {
    const p = new THREE.PMREMGenerator(this.r), s = new THREE.Scene(), box = (w, h, x, y, z, col, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    const d = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.ShaderMaterial({ side: 1, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float h=p.y;vec3 c=mix(vec3(.02,.05,.16),vec3(.05,.32,.46),smoothstep(-.6,.25,h));c=mix(c,vec3(.45,.95,1.),smoothstep(.2,1.,h));gl_FragColor=vec4(c,1.);}' })); s.add(d);
    box(11, 4, -9, 14, -4, 0xfff2d8, 9); box(4, 12, 13, 10, 2, 0xb8f4ff, 5); box(14, 1.6, 0, 7, -16, 0xffffff, 6); box(5, 5, -14, 4, 8, 0xff9ad0, 3); box(6, 2, 8, 6, 14, 0xffc880, 4);
    const t = p.fromScene(s, .02); this.envMap = t.texture; const cr = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); new THREE.CubeCamera(.1, 60, cr).update(this.r, s); this.cube = cr.texture;
  }
  mats() {
    const S = (o) => new THREE.MeshStandardMaterial(o);
    this.M = { brass: S({ color: 0xffbe6a, metalness: 1, roughness: .22, emissive: 0x4a2600, emissiveIntensity: .55 }), steel: S({ color: 0xe8f0ff, metalness: 1, roughness: .14 }), wood: S({ map: woodTex(), roughness: .42 }), navy: S({ color: 0x15316e, roughness: .3, metalness: .25 }), rubber: S({ color: 0xff6f7d, roughness: .5 }), post: S({ color: 0xffffff, roughness: .25 }), rock: wet(S({ color: 0x5b6a96, roughness: .85, vertexColors: true })), cream: S({ color: 0xfff3df, roughness: .28 }) };
  }
  add(g, m, o = {}) { const q = new THREE.Mesh(g, m); q.castShadow = o.cast !== false; q.receiveShadow = o.recv !== false; (o.to || this.s).add(q); return q; }
  table() {
    const M = this.M, W = FIELD.x1 - FIELD.x0, H = FIELD.y1 - FIELD.y0;
    const g = new THREE.PlaneGeometry(W, H); g.rotateX(-Math.PI / 2); g.translate((FIELD.x0 + FIELD.x1) / 2, 0, -(FIELD.y0 + FIELD.y1) / 2);
    const art = fieldArt(false); U.uGlowMap.value = fieldArt(true); this.art = art;
    this.floor = this.add(g, wet(new THREE.MeshStandardMaterial({ map: art, roughness: .3, metalness: .05, envMapIntensity: .75 }), { floor: true }), { cast: false });
    // 外わく：木の箱＋真ちゅうの ふち
    const arc = arcPts(64), inn = [[T.LANE, -1.6], ...arc, [T.L, -1.6]], off = .5, out = [[T.LANE + off, -1.95], ...arc.map(([x, y]) => { const a = T.arc, nx = (x - a.x) / a.rx / a.rx, ny = (y - a.y) / a.ry / a.ry, l = Math.hypot(nx, ny); return [x + nx / l * off, y + ny / l * off]; }), [T.L - off, -1.95]];
    const ring = [...out, ...inn.slice().reverse()], box = slab(ring, -1.7, .86, .07), bu = box.attributes.uv; for (let i = 0; i < bu.count; i++) bu.setXY(i, bu.getX(i) * .16, bu.getY(i) * .16); this.add(box, M.wood);
    this.add(slab([[T.L - off, -2.1], [T.LANE + off, -2.1], [T.LANE + off, -1.55], [T.L - off, -1.55]], -1.7, .5, .07), M.wood);
    this.add(tube(inn.map(([x, y]) => V(x, y, .84)), .075, 260, 8), M.brass); this.add(tube(out.map(([x, y]) => V(x, y, .82)), .07, 260, 8), M.brass); this.add(polyTube([V(T.L - off, -2.1, .46), V(T.LANE + off, -2.1, .46)], .08), M.brass);
    const bot = shape(out); const bg = new THREE.ShapeGeometry(bot, 12); bg.rotateX(-Math.PI / 2); bg.translate(0, -1.2, 0); this.add(bg, M.navy, { cast: false });
    // 内がわの 真ちゅうレールと柱
    const B = [], S = [], rail = (P, hs, r = .055) => { for (const h of hs) B.push(polyTube(P.map(([x, y]) => V(x, y, h)), r)); }, post = (x, y, h = .62, r = .11) => { const a = new THREE.CylinderGeometry(r * .7, r, h, 12); a.translate(x, h / 2, -y); S.push(a); const b = new THREE.SphereGeometry(r * .95, 12, 8); b.translate(x, h, -y); B.push(b); };
    for (const G of [guideL, guideR]) { rail(G, [.2, .44]); G.forEach(p => post(...p, .56, .09)); }
    rail([[5, 1], [5, 13.25]], [.2, .5]); for (let y = 1; y < 13.3; y += 2.04) post(5, y, .62, .08); rail([[5, 13.25], [5.46, 14.22]], [.36], .04);
    this.add(mergeGeometries(B), M.brass); this.add(mergeGeometries(S), M.post);
    // スリングショット
    this.sl = [slingL, slingR].map((P, i) => {
      const cx = (P[0][0] + P[1][0] + P[2][0]) / 3, cy = (P[0][1] + P[1][1] + P[2][1]) / 3, sh = P.map(([x, y]) => [x + (cx - x) * .12, y + (cy - y) * .12]), o = i ? sh.slice().reverse() : sh;
      const pl = this.add(slab(o, .56, .72, .04), new THREE.MeshStandardMaterial({ color: i ? 0xff7fb0 : 0xffa24d, roughness: .15, emissive: i ? 0xff3f90 : 0xff7a1a, emissiveIntensity: .15 }));
      const band = this.add(polyTube([...P, P[0]].map(([x, y]) => V(x + (cx - x) * .06, y + (cy - y) * .06, .32)), .085), M.rubber); P.forEach(([x, y]) => { const q = this.add(new THREE.CylinderGeometry(.1, .12, .74, 12), M.cream); q.position.copy(V(x + (cx - x) * .16, y + (cy - y) * .16, .37)); });
      const st = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? .15 : .33; k ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); } const sg = new THREE.ExtrudeGeometry(st, { depth: .06, bevelSize: .05, bevelThickness: .05, bevelSegments: 3 }); sg.rotateX(-Math.PI / 2); const sf = this.add(sg, new THREE.MeshStandardMaterial({ color: 0xfff0c4, roughness: .4 })); sf.position.copy(V(cx + (i ? .12 : -.12), cy + .02, .74)); return { pl, band, sf, k: 0, c: V(cx, cy) };
    });
    // 岩（クジラの下・貝のうしろ）
    this.add(this.rockSlab([[-5, 8.62], [-3.98, 9.56], [-3.98, 13], [-4.9, 13]].slice(0, 2).concat([[-3.98, 12.5], [-5, 13]]), 0, .5), M.rock); this.add(this.rockSlab([[-2.27, 9.56], [-1.98, 10.2], [-1.98, 11.62], [-2.27, 11.78]], 0, .5), M.rock); this.add(this.rockSlab(shellBase, 0, .36), M.rock);
    // 手前のカバー（両がわ）
    const ap = tex(canvas(4, 4)); this.apron = new THREE.MeshStandardMaterial({ color: 0xffffff, map: ap, roughness: .28, metalness: .3 }); const a1 = [[-5, -1.55], [T.LANE, -1.55], [T.LANE, -.72], [-5, -.72]], ag = slab(a1, .5, .66, .04), au = ag.attributes.uv, ps = ag.attributes.position; for (let i = 0; i < au.count; i++) au.setXY(i, (ps.getX(i) + 5) / 10.8, (-ps.getZ(i) + 1.55) / .83); this.add(ag, this.apron);
    for (const s of [-1, 1]) { const P = [[-5, -.75], [-1.75, -.75], [-1.95, .2], [-5, 1.55]].map(([x, y]) => [x * -s * -1, y]); this.add(slab(s < 0 ? P : P.map(([x, y]) => [-x, y]).reverse().map(([x, y]) => [-x, y]), .46, .62, .04), M.navy); this.add(polyTube([V(s * 5, 1.55, .6), V(s * 1.95, .2, .6), V(s * 1.75, -.75, .6)], .06), M.brass); }
    this.apron.map = apronTex(); this.apron.needsUpdate = true;
    // 左右の おしボタン
    this.btn = [-1, 1].map(k => {
      const g = new THREE.Group(), cap = new THREE.Group(); g.position.copy(V(k * 3.35, -.42, .6)); this.s.add(g); g.add(cap);
      const ring = new THREE.LatheGeometry([[.98, 0], [1.2, 0], [1.2, .14], [1.13, .22], [1.0, .2], [.96, .08]].map(q => new THREE.Vector2(...q)), 56); this.add(ring, this.M.brass, { to: g }); this.add(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2).translate(0, .02, 0), new THREE.MeshBasicMaterial({ color: 0x07122e }), { to: g, cast: false });
      const m = new THREE.MeshStandardMaterial({ color: 0xff5468, roughness: .2, emissive: 0xff2f4a, emissiveIntensity: .25 }), dome = new THREE.LatheGeometry([[.92, -.3], [.92, .3], [.88, .4], [.76, .48], [.5, .54], [0, .57]].map(q => new THREE.Vector2(...q)), 56); this.add(dome, m, { to: cap });
      const s = new THREE.Shape(); s.moveTo(k * .5, 0); s.lineTo(-k * .02, .46); s.lineTo(-k * .02, .18); s.lineTo(-k * .46, .18); s.lineTo(-k * .46, -.18); s.lineTo(-k * .02, -.18); s.lineTo(-k * .02, -.46); s.closePath(); const ag = new THREE.ExtrudeGeometry(s, { depth: .05, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }); ag.rotateX(-Math.PI / 2); ag.translate(0, .5, 0); this.add(ag, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .3, emissive: 0xffffff, emissiveIntensity: .35, side: 2 }), { to: cap }); return { cap, m, k: 0 };
    });
    // 打ち出しのばね
    const h = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2 * 8; h.push(new THREE.Vector3(Math.cos(a) * .2, .3 + Math.sin(a) * .2, -(i / 90))); } this.spring = this.add(tube(h, .035, 260, 6), M.steel); this.spring.position.set(5.4, 0, -.1);
    this.plunge = new THREE.Group(); this.knob = new THREE.Group(); this.s.add(this.knob); const rod = new THREE.CylinderGeometry(.09, .09, 1.6, 12); rod.rotateX(Math.PI / 2); rod.translate(5.4, .1, 1.7); this.add(rod, M.steel, { to: this.knob }); const cap = new THREE.CylinderGeometry(.26, .26, .16, 20); cap.rotateX(Math.PI / 2); cap.translate(0, .3, 0); this.add(cap, M.rubber, { to: this.plunge }); const kn = new THREE.SphereGeometry(.34, 24, 16); kn.translate(5.4, .1, 2.45); this.add(kn, new THREE.MeshStandardMaterial({ color: 0xff4d5e, roughness: .16 }), { to: this.knob }); this.s.add(this.plunge); this.pull(0);
    // フリッパー
    this.fl = T.flip.map((f, i) => { const g = new THREE.Group(), L = 2, mk = (r0, r1) => { const s = new THREE.Shape(), a = Math.acos((r0 - r1) / L); s.absarc(0, 0, r0, a, Math.PI * 2 - a, false); s.absarc(L, 0, r1, -a, a, false); s.closePath(); return s; }, e = (r0, r1, h0, h1, b) => { const q = new THREE.ExtrudeGeometry(mk(r0, r1), { depth: h1 - h0, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 20 }); q.translate(0, 0, h0); q.rotateX(-Math.PI / 2); return q; };
      this.add(e(.25, .15, .14, .4, .02), M.rubber, { to: g }); this.add(e(.17, .08, .1, .5, .04), M.cream, { to: g }); const c = new THREE.CylinderGeometry(.13, .15, .14, 20); c.translate(0, .6, 0); this.add(c, M.brass, { to: g }); g.position.copy(V(f.x, f.y)); if (i) { g.scale.x = -1; g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.side = 2; } }); } this.s.add(g); return g; });
  }
  rockSlab(P, h0, h1) { const g = slab(P, h0, h1, .09), n = g.attributes.position.count, c = new Float32Array(n * 3), p = g.attributes.position; for (let i = 0; i < n; i++) { const k = .75 + .35 * Math.sin(p.getX(i) * 5 + p.getZ(i) * 3.3); c[i * 3] = k * 1.05; c[i * 3 + 1] = k; c[i * 3 + 2] = k * 1.1; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
  pull(k) { const y = T.laneY - k * CFG.launch.pull - .02, L = y - .06 + .95; this.plunge.position.set(5.4, 0, -(y - .06)); this.spring.scale.z = L; this.spring.position.z = .95; this.knob.position.z = k * .62; }
  lamps() {
    this.L = LAMPS.map(l => ({ ...l, v: 0, to: 0, col: new THREE.Color(l.c) })); this.Lm = {};
    for (const s of ['arrow', 'dot', 'star']) { const A = this.L.filter(l => l.s === s), g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: lampTex(s), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), A.length); A.forEach((l, i) => { const o = new THREE.Object3D(); o.position.copy(V(l.x, l.y, .012)); o.rotation.y = l.a; o.scale.setScalar(l.r * 3); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color(0)); l.m = m; l.n = i; }); m.renderOrder = 2; m.frustumCulled = false; this.s.add(m); this.Lm[s] = m; }
  }
  lamp(k, i, v) { for (const l of this.L) if (l.k === k && (i < 0 || l.i === i)) l.to = v; }
  sea() {
    // 海の底
    const R = rng(8), g = new THREE.PlaneGeometry(90, 90, 90, 90); g.rotateX(-Math.PI / 2); const p = g.attributes.position; const hgt = (x, z) => { const d = Math.max(0, Math.hypot((x - .4) / 8, (z + 8) / 12) - 1); return -3.2 + Math.sin(x * .32) * .5 + Math.cos(z * .27 + x * .1) * .6 + d * 1.15; }; for (let i = 0; i < p.count; i++) p.setY(i, hgt(p.getX(i), p.getZ(i))); g.computeVertexNormals();
    const sc = canvas(256, 256), q = sc.getContext('2d'); q.fillStyle = '#cfc09a'; q.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { q.fillStyle = R() < .5 ? 'rgba(255,244,210,.35)' : 'rgba(90,90,110,.25)'; q.fillRect(R() * 256, R() * 256, 1.5, 1.5); } const st = tex(sc, { repeat: true }); st.repeat.set(14, 14); this.add(g, wet(new THREE.MeshStandardMaterial({ map: st, color: 0x2c5f7c, roughness: 1 }), { caus: .4 }), { cast: false, recv: false });
    // 岩
    const rk = (q => { q.deleteAttribute('uv'); q.deleteAttribute('normal'); return mergeVertices(q, .01); })(new THREE.IcosahedronGeometry(1, 4)), rp = rk.attributes.position, rc = new Float32Array(rp.count * 3); for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), n = 1 + .22 * Math.sin(x * 3.1 + y * 2) * Math.cos(z * 2.7) + .1 * Math.sin(x * 8 + z * 7 + y * 6) + .05 * Math.sin(x * 19 + y * 15) * Math.sin(z * 17); rp.setXYZ(i, x * n, y * n * .8, z * n); const k = .8 + .35 * y; rc[i * 3] = k * .95; rc[i * 3 + 1] = k; rc[i * 3 + 2] = k * 1.1; } rk.computeVertexNormals(); rk.setAttribute('color', new THREE.BufferAttribute(rc, 3));
    const spots = []; for (let i = 0; i < 70; i++) { const s = R() < .5 ? -1 : 1, near = i < 34; let x, z; if (R() < .72) { x = .4 + s * (7 + R() * (near ? 2.6 : 12)); z = -(-3 + R() * 25); } else { x = .4 + (R() - .5) * 18; z = -(19.5 + R() * (near ? 2.5 : 10)); } spots.push([x, z, near]); }
    const o = new THREE.Object3D(), im = new THREE.InstancedMesh(rk, wet(new THREE.MeshStandardMaterial({ color: 0x27466f, roughness: .9, vertexColors: true })), spots.length); spots.forEach(([x, z, near], i) => { const s = near ? .7 + R() * .9 : 1 + R() * 2.4; o.position.set(x, hgt(x, z) + s * .25, z); o.scale.set(s, s * (.7 + R() * .6), s); o.rotation.set(R(), R() * 6, R()); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.receiveShadow = false; this.s.add(im);
    // サンゴ（枝・テーブル・つつ）
    const branch = () => { const G = []; const go = (p, d, l, r, n) => { const e = p.clone().addScaledVector(d, l), c = new THREE.CylinderGeometry(r * .75, r, l, 5, 1, true); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); c.translate(...p.clone().add(e).multiplyScalar(.5).toArray()); G.push(c); if (!n) { const b = new THREE.SphereGeometry(r * .95, 5, 4); b.translate(e.x, e.y, e.z); G.push(b); } if (n) for (let i = 0; i < (n > 2 ? 4 : 2); i++) go(e, d.clone().add(new THREE.Vector3((R() - .5) * 1.5, .25 + R() * .3, (R() - .5) * 1.5)).normalize(), l * (.7 + R() * .2), r * .76, n - 1); }; go(new THREE.Vector3(), new THREE.Vector3(0, 1, 0),   .5, .13, 4); return mergeGeometries(G); };
    const pipes = () => { const G = []; for (let i = 0; i < 7; i++) { const h = .6 + R() * 1.1, r = .14 + R() * .1, a = R() * 7, d = R() * .5; const P = [[0, 0], [r, 0], [r * 1.1, h * .6], [r * 1.35, h], [r * 1.1, h + .04], [r * .85, h - .1], [r * .7, h * .4]].map(q => new THREE.Vector2(...q)), c = new THREE.LatheGeometry(P, 10); c.rotateX((R() - .5) * .5); c.rotateZ((R() - .5) * .5); c.translate(Math.cos(a) * d, 0, Math.sin(a) * d); G.push(c); } return mergeGeometries(G); };
    const brain = () => { const g = (q => { q.deleteAttribute('uv'); q.deleteAttribute('normal'); return mergeVertices(q, .005); })(new THREE.IcosahedronGeometry(.8, 7)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + .05 * Math.sin(x * 17 + Math.sin(z * 9) * 2) + .04 * Math.sin(z * 19 + Math.sin(y * 8) * 2); p.setXYZ(i, x * n, y * n * .75, z * n); } g.computeVertexNormals(); return g; };
    const cols = [0xff6f8d, 0xffa04d, 0xff7fc4, 0xc27bff, 0xffd25e, 0x5fe0c0, 0xff5f6a]; this.coralGeo = [branch(), branch(), pipes(), brain()];
    this.coralGeo.forEach((g, k) => { const n = k < 2 ? 8 : 10, m = new THREE.InstancedMesh(g, wet(new THREE.MeshStandardMaterial({ roughness: .6 }), { caus: .8 }), n); for (let i = 0; i < n; i++) { const [x, z, near] = spots[(i * 5 + k * 7) % spots.length], s = (near ? .8 : 1.2) + R() * .9, xx = x + (R() - .5) * 2.2, zz = z + (R() - .5) * 2.2, inT = xx > -6 && xx < 6.9 && zz > -18.6 && zz < 2.6; o.position.set(inT ? xx + (xx > .4 ? 4 : -4) : xx, 0, zz); o.position.y = hgt(o.position.x, zz) + (near ? .5 : .3); o.rotation.set(0, R() * 6, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color(cols[(i + k * 2) % cols.length]).lerp(new THREE.Color(0x24557f), .62)); } this.s.add(m); });
    // 海そう
    const sg = new THREE.PlaneGeometry(.34, 3.2, 1, 12); sg.translate(0, 1.6, 0); const pos = sg.attributes.position; for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) * (1 - Math.pow(pos.getY(i) / 3.2, 3) * .9)); const wm = new THREE.MeshStandardMaterial({ color: 0x3fc98a, side: 2, roughness: .6 }); wm.onBeforeCompile = s => { s.uniforms.uT = U.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*1.3+instanceMatrix[3].z*.7; float hy=position.y; transformed.x+=sin(uT*1.1+hy*1.2+ph)*.16*hy; transformed.z+=cos(uT*.8+hy+ph)*.12*hy;'); };
    const sw = new THREE.InstancedMesh(sg, wm, 90); for (let i = 0; i < 90; i++) { const [x, z] = spots[(i / 4 | 0) * 3 % spots.length], xx = x + (R() - .5) * 1.6, zz = z + (R() - .5) * 1.6; o.position.set(xx, hgt(xx, zz), zz); o.rotation.set(0, R() * 6, 0); o.scale.setScalar(.7 + R() * .9); o.updateMatrix(); sw.setMatrixAt(i, o.matrix); sw.setColorAt(i, new THREE.Color().setHSL(.36 + R() * .12, .6, .35 + R() * .25)); } sw.frustumCulled = false; this.s.add(sw);
    // 魚の群れ
    const F = new THREE.SphereGeometry(.28, 10, 8); F.scale(1.25, .62, .34); const tl = new THREE.ConeGeometry(.2, .34, 4); tl.scale(1, 1, .25); tl.rotateZ(-Math.PI / 2); tl.translate(-.44, 0, 0); const dn = new THREE.ConeGeometry(.14, .26, 4); dn.scale(1, 1, .2); dn.translate(-.03, .22, 0); const fg = mergeGeometries([F, tl, dn].map(q => q.toNonIndexed())), fp = fg.attributes.position, fc = new Float32Array(fp.count * 3); for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), st2 = Math.abs(x - .02) < .06 || x < -.4 ? 1 : 0, e = Math.hypot(x - .24, fp.getY(i) - .03) < .05 ? 0 : 1; const c = st2 ? [1, 1, 1] : [1, .62, .2]; for (let j = 0; j < 3; j++) fc[i * 3 + j] = c[j] * e; } fg.setAttribute('color', new THREE.BufferAttribute(fc, 3)); fg.computeVertexNormals();
    const fm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35 }); fm.onBeforeCompile = s => { s.uniforms.uT = U.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin(uT*9.+position.x*6.+float(gl_InstanceID)*1.7)*.09*(.3-position.x);'); };
    this.fish = new THREE.InstancedMesh(fg, fm, 16); this.fish.frustumCulled = false; const cc = [0x6f8fb0, 0x5f93b8]; this.fd = Array.from({ length: 16 }, (_, i) => { this.fish.setColorAt(i, new THREE.Color(cc[i / 8 | 0])); return { sc: i / 8 | 0, a: R() * .5, r: R() * 1.1, h: R() * 1.1, s: .7 + R() * .5 }; }); this.s.add(this.fish);
    // 光のすじ
    const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: 2, uniforms: { uT: U.uT, k: { value: 1 } }, vertexShader: 'varying vec2 u;varying float s;void main(){u=uv;s=float(gl_InstanceID);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying float s;uniform float uT,k;void main(){float e=smoothstep(0.,.5,u.x)*smoothstep(1.,.5,u.x);float a=e*smoothstep(0.,.5,u.y)*(.5+.5*sin(uT*.35+s*2.1))*.13*k;gl_FragColor=vec4(.75,1.,.95,a);}' }); this.beams = new THREE.InstancedMesh(new THREE.PlaneGeometry(3, 26), bm, 7); for (let i = 0; i < 7; i++) { o.position.set(-13 + i * 4.4, 4, -21 - (i % 3) * 2); o.rotation.set(0, 0, -.35); o.scale.set(1 + (i % 3) * .5, 1, 1); o.updateMatrix(); this.beams.setMatrixAt(i, o.matrix); } this.beams.frustumCulled = false; this.s.add(this.beams);
  }
  zone(i, now) { const z = ZONES[Math.min(i, ZONES.length - 1)]; this.zt = { tint: new THREE.Color(z.tint), fog: new THREE.Color(z.fog), key: new THREE.Color(z.key), ki: z.ki, amb: z.amb, caus: z.caus, glow: z.glow }; if (now) this.zn = { tint: this.zt.tint.clone(), fog: this.zt.fog.clone(), key: this.zt.key.clone(), ki: z.ki, amb: z.amb, caus: z.caus, glow: z.glow }; }
  light(i, x, y, r, c, k) { U.uL.value[i].set(x, -y, r, k * this.dim); if (c != null) U.uLc.value[i].set(c); }
  resize(w, h, top, bot) {
    this.w = w; this.h = h; const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr || 2); this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); const c = this.cam; c.aspect = w / h; const asp = w / (h - top - bot);
    c.fov = 30; const pitch = this.pitch = THREE.MathUtils.clamp(60 + (0.66 - asp) * 42, 54, 68) * Math.PI / 180; const P = []; for (const [x, y, q] of [[-5.55, -2.2, .5], [6.35, -2.2, .5], [-5.5, 12.4, .85], [6.3, 12.4, .85], [.4, 17.95, .9], [-3.4, 16.3, .9], [4.2, 16.3, .9], [-3.6, 14.6, 3.1]]) P.push(V(x, y, q));
    let d = 34, ty = 8, tx = .4; const v = new THREE.Vector3(), t1 = 1 - 2 * top / h, b1 = -1 + 2 * bot / h;
    for (let k = 0; k < 60; k++) { c.position.set(tx, Math.sin(pitch) * d, -ty + Math.cos(pitch) * d); c.lookAt(tx, 0, -ty); c.updateMatrixWorld(); c.updateProjectionMatrix(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of P) { v.copy(p).project(c); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } const s = Math.max((x1 - x0) / 1.97, (y1 - y0) / (t1 - b1)); d *= 1 + (s - 1) * .8; ty += ((y0 + y1) / 2 - (t1 + b1) / 2) * d * .3; tx += (x0 + x1) / 2 * d * .2; }
    this.base = { d, tx, ty, pitch }; this.s.fog.near = d * 1.06; this.s.fog.far = d * 1.6;
  }
  update(dt, t, ball) {
    U.uT.value = t; const n = this.zn, z = this.zt, k = 1 - Math.exp(-dt * .9); for (const q of ['tint', 'fog', 'key']) n[q].lerp(z[q], k); for (const q of ['ki', 'amb', 'caus', 'glow']) n[q] += (z[q] - n[q]) * k;
    U.uTint.value.copy(n.tint); U.uCausK.value = n.caus * (.5 + .5 * this.dim); U.uGlowK.value = n.glow * (.4 + .6 * this.dim); this.s.background.copy(n.fog); this.s.fog.color.copy(n.fog); this.key.color.copy(n.key); this.key.intensity = n.ki; this.hemi.intensity = n.amb; this.beams.material.uniforms.k.value = .3 + n.caus;
    for (const l of this.L) { l.v += (l.to - l.v) * (1 - Math.exp(-dt * (l.to > l.v ? 14 : 4))); l.m.setColorAt(l.n, this._c ? this._c.copy(l.col).multiplyScalar(l.v * (.45 + .55 * this.dim)) : (this._c = new THREE.Color(0))); } for (const m of Object.values(this.Lm)) m.instanceColor.needsUpdate = true;
    this.sl.forEach((s, i) => { s.k = Math.max(0, s.k - dt * 5); s.pl.material.emissiveIntensity = .12 + s.k * .9 * this.dim; s.sf.scale.setScalar(1 + s.k * .25); s.band.position.x = (i ? -1 : 1) * s.k * .16; s.band.position.z = -s.k * .08; });
    const o = this._o || (this._o = new THREE.Object3D()); this.scare = Math.max(0, (this.scare || 0) - dt * .5); this.fa = (this.fa || 0) + dt * (.07 + this.scare * .3); this.fd.forEach((f, i) => { const s = f.sc, a = this.fa * (s % 2 ? -1 : 1) * (1 + s * .13) + s * 1.7 - f.a * (s % 2 ? -1 : 1), rx = 8.2 + f.r + (s % 2), rz = 12.2 + f.r, x = .4 + Math.cos(a) * rx, zz = -8.4 + Math.sin(a) * rz; o.position.set(x, .2 + s * .5 + f.h + Math.sin(t + i) * .15, zz); const dir = (s % 2 ? -1 : 1), vx = -Math.sin(a) * rx * dir, vz = Math.cos(a) * rz * dir; o.rotation.set(0, Math.atan2(-vz, vx), 0); o.scale.setScalar(f.s); o.updateMatrix(); this.fish.setMatrixAt(i, o.matrix); }); this.fish.instanceMatrix.needsUpdate = true;
    const b = this.base; if (b) { this.cam.position.set(b.tx, Math.sin(b.pitch) * b.d, -b.ty + Math.cos(b.pitch) * b.d); this.cam.lookAt(b.tx, 0, -b.ty); }
  }
  // on=押している、hot=いま押してほしい
  buttons(dt, t, on, hot) { this.btn.forEach((b, i) => { b.k += ((on[i] ? 1 : 0) - b.k) * Math.min(1, dt * (on[i] ? 60 : 18)); const p = hot ? .5 + .5 * Math.sin(t * 5) : 0; b.cap.position.y = -.3 * b.k + p * .06 * (1 - b.k); b.m.emissiveIntensity = (.22 + p * .35 + b.k * .75) * (.5 + .5 * this.dim); }); }
  shadow() { this.r.shadowMap.needsUpdate = true; }
  render() { this.r.render(this.s, this.cam); }
}

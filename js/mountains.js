// Draws the small mountains, whole or parted, at any angle. The page uses it live; make_pieces.html uses it for the still drawings the page starts from, so the two match.
// The light stays where it is and the land turns under it, as on the homepage.
import { height, COUNT } from './forms.js';
export const W = 760, TALL = 990, UP = 250;                       // the picture's own units: a 760 by 620 drawing with 250 above it for the parted layers
const H = 620, TILE = 256, HALF = 1.46, TILT = 31 * Math.PI / 180, PX = W / (HALF * 2.52), LOOK = .52, SPAN = 4.4, BASE = .05;
const heights = [], spots = [], started = [];
// the middle of a mountain's footprint, so it turns in place rather than swinging around a point beside it
function middle(i) { if (spots[i]) return spots[i]; let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (let x = -1.7; x <= 1.7; x += .07) for (let z = -1.7; z <= 1.7; z += .07) if (height(i, x, z) > BASE + .02) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return spots[i] = [(x0 + x1) / 2, (z0 + z1) / 2]; }
const grain = (x, z) => { const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(x), j = Math.floor(z); let f = x - i, g = z - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g; };
// works out a few rows of one mountain at a time, so it can be done in the page's idle moments; true when it is finished
export function prepare(i, rows = TILE) {   // rows = 0 only asks
  if (heights[i]) return true; const s = started[i] ??= { data: new Float32Array(TILE * TILE), y: 0 }, [cx, cz] = middle(i);
  for (const end = Math.min(TILE, s.y + rows); s.y < end; s.y++) for (let x = 0; x < TILE; x++) { const X = ((x + .5) / TILE - .5) * SPAN, Z = ((s.y + .5) / TILE - .5) * SPAN; s.data[s.y * TILE + x] = height(i, X + cx, Z + cz) + (grain((X + cx) * 7, (Z + cz) * 7) - .5) * .03; }
  if (s.y < TILE) return false; heights[i] = s.data; crumbs(i); return true; }
// crumbs of land cut off from the rest at any level are planed away, so nothing blinks at the edges as it turns
function crumbs(i) { const h = heights[i]; cuts(i).slice(0, 4).forEach(c => { const seen = new Uint8Array(TILE * TILE); for (let q = 0; q < h.length; q++) { if (seen[q] || h[q] < c) continue; const part = [q]; seen[q] = 1; for (let n = 0; n < part.length; n++) for (const o of [1, -1, TILE, -TILE]) { const j = part[n] + o; if (j >= 0 && j < h.length && !seen[j] && h[j] >= c) { seen[j] = 1; part.push(j); } } if (part.length < 90) for (const j of part) h[j] = c - .012; } }); }
// Compact mountains turn all the way round. Long ranges swing through an arc instead: seen end-on their layers pile up behind each other.
const ARC = .62; const long = []; const isLong = i => { if (long[i] === undefined) { const m = middle(i); let w = 0, d = 0; for (let x = -1.7; x <= 1.7; x += .05) for (let z = -1.7; z <= 1.7; z += .05) if (height(i, x, z) > .3) { w = Math.max(w, Math.abs(x - m[0])); d = Math.max(d, Math.abs(z - m[1])); } long[i] = w > d * 1.45; } return long[i]; };
export const angle = (i, a) => isLong(i) ? ARC * Math.sin(a / ARC) : a;
const cuts = i => { prepare(i); let peak = 0; for (const h of heights[i]) peak = Math.max(peak, h); return [0, 1, 2, 3].map(n => BASE + (peak - BASE) * Math.pow(n / 4, 1.12)).concat(9); };
// the room each layer needs at every angle it will be seen from, in the picture's units
export function reach(i) { prepare(i); const c = cuts(i), out = [0, 1, 2, 3].map(() => ({ l: 9, r: -9, top: -9, bottom: 9 })), S = Math.sin(TILT), C = Math.cos(TILT), turns = [...Array(32)].map((_, n) => angle(i, n / 32 * Math.PI * 2)).map(a => [Math.cos(a), Math.sin(a)]);
  heights[i].forEach((h, n) => { if (h < c[0] || n % 2) return; const X = ((n % TILE + .5) / TILE - .5) * SPAN, Z = ((Math.floor(n / TILE) + .5) / TILE - .5) * SPAN; for (const [co, si] of turns) { const x = X * co + Z * si, z = Z * co - X * si; for (let k = 0; k < 4; k++) if (h >= c[k]) { const y = Math.min(h, c[k + 1]), o = out[k]; o.l = Math.min(o.l, x); o.r = Math.max(o.r, x); o.top = Math.max(o.top, y * C - z * S); o.bottom = Math.min(o.bottom, y * C - z * S); } } });
  const Y = v => H / 2 - (v - LOOK * C) * PX, R = Math.round; let peak = 0; for (const h of heights[i]) peak = Math.max(peak, h); return { long: isLong(i), room: out.map((o, k) => ({ x: R(W / 2 + o.l * PX), w: R((o.r - o.l) * PX), y: R(Y(o.top)), h: R(Y(o.bottom) - Y(o.top)), mid: R(Y((c[k] + Math.min(c[k + 1], peak)) / 2 * C)) })) }; }

// the place on each layer that its label points to: the middle of its largest part, or of the right-hand one when two are alike. [across, towards the viewer, down] in the picture's units, before turning
export function points(i) { prepare(i); const h = heights[i], c = cuts(i); return [0, 1, 2, 3].map(k => { const seen = new Uint8Array(h.length), parts = [];
  for (let q = 0; q < h.length; q++) { if (seen[q] || h[q] < c[k]) continue; const part = [q]; seen[q] = 1; let x = 0, z = 0, y = 0; for (let n = 0; n < part.length; n++) { const v = part[n]; x += v % TILE; z += Math.floor(v / TILE); y += Math.min(h[v], c[k + 1]); for (const o of [1, -1, TILE, -TILE]) { const j = v + o; if (j >= 0 && j < h.length && !seen[j] && h[j] >= c[k]) { seen[j] = 1; part.push(j); } } } const n = part.length; parts.push({ n, x: (x / n / TILE - .5) * SPAN, z: (z / n / TILE - .5) * SPAN, y: y / n }); }
  const most = Math.max(...parts.map(p => p.n)), p = parts.filter(p => p.n > most * .4).sort((a, b) => b.x - a.x)[0]; return [Math.round(p.x * PX), Math.round(p.z * PX), Math.round(H / 2 - (p.y - LOOK) * Math.cos(TILT) * PX)]; }); }
export const DEPTH = Math.sin(TILT);

const GL = `precision highp float; uniform sampler2D tF; uniform float uLo, uHi, uIcon, uId; uniform vec3 uSun;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return vn(p) * 0.55 + vn(p * 2.1 + 3.7) * 0.29 + vn(p * 4.3 + 9.1) * 0.16; }
float H(vec2 p) { return texture2D(tF, clamp(p / ${SPAN.toFixed(1)} + 0.5, 0.004, 0.996)).r; }`;

export function make(THREE, { most = 1, over = 2, grid = 300, canvas } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.setClearColor(0, 0); const floats32 = !!r.getContext().getExtension('OES_texture_float_linear');   // iPhones cannot smooth a 32-bit float texture (it reads as zero), so they get 16-bit floats
  const full = [Math.ceil(W * most), Math.ceil(TALL * most)]; r.setSize(...full, false);
  const rt = new THREE.WebGLRenderTarget(full[0] * over, full[1] * over, { depthTexture: new THREE.DepthTexture(full[0] * over, full[1] * over) }); rt.texture.minFilter = rt.texture.magFilter = THREE.NearestFilter; rt.scissorTest = true;
  const textures = [], sun = new THREE.Vector3(.62, .50, .42).normalize(), scene = new THREE.Scene(), up = new THREE.Vector3(0, 1, 0);
  const sheet = n => new THREE.PlaneGeometry(HALF * 2.5, HALF * 2.5, n, n).rotateX(-Math.PI / 2), fine = sheet(grid), coarse = sheet(110);
  const layers = [0, 1, 2, 3].map(() => { const U = { tF: { value: null }, uId: { value: 0 }, uLo: { value: 0 }, uHi: { value: 9 }, uIcon: { value: 0 }, uSun: { value: sun.clone() } };
    const m = new THREE.Mesh(fine, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
      vertexShader: GL + `varying vec3 vP; void main() { vP = vec3(position.x, clamp(H(position.xz), uLo, uHi), position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0); }`,
      fragmentShader: GL + `varying vec3 vP;
      float strokes(float x, float y, float amount, float w) { x += (vn(vec2(x * 0.35, y * 2.2)) - 0.5) * 0.7; float id = floor(x), r = hash(vec2(id, 7.0)), yy = y * (0.7 + 0.6 * r) + r * 9.0, s = floor(yy), f = fract(yy); float on = step(hash(vec2(id, s)), amount), len = 0.45 + 0.5 * hash(vec2(s, id)), taper = smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(len - 0.15, len, f)), fw = fwidth(x); return (1.0 - smoothstep(w * 0.5 * taper + fw * 0.35, w * 0.5 * taper + fw * 1.1, abs(fract(x) - 0.5))) * on * step(0.01, taper); }
      void main() {
        vec2 p = vP.xz, e = vec2(0.018, 0.0); float h = H(p); if (h < uLo) discard;
        if (h > uHi) { gl_FragColor = vec4(vec3(0.926, 0.897, 0.833) * (0.985 + 0.03 * step(0.5, vn(p * 5.0))), 1.0); return; }   // the cut face: a cream halfway to the homepage land's sand
        vec2 g = vec2(H(p + e) - H(p - e), H(p + e.yx) - H(p - e.yx)) / 0.036; vec3 n = normalize(vec3(-g.x, 1.0, -g.y)); float nl = dot(n, uSun), w = fwidth(nl) + 0.01, s = 1.0;
        for (int i = 1; i < 34; i++) { vec3 q = vec3(p.x, h, p.y) + uSun * (0.02 + float(i) * 0.052); if (q.y > uHi) break; s = min(s, 0.5 + (q.y - H(q.xz)) * 14.0); if (s < 0.3) break; }
        float lit = smoothstep(0.20 - w, 0.20 + w, nl) * smoothstep(0.34, 0.54, s);
        float ra = 0.76 + (vn(p * 9.0) - 0.5) * 0.16 - n.y + smoothstep(0.30, 1.05, h + (vn(p * 3.0) - 0.5) * 0.45) * 0.27 - 0.215; ra = mix(ra, h - 0.52 + (vn(p * 3.2 + uId) - 0.5) * 0.42, uIcon); float rock = smoothstep(-fwidth(ra), fwidth(ra), ra);
        vec3 grassL = mix(mix(vec3(0.60, 0.71, 0.46), vec3(0.52, 0.65, 0.42), step(0.5, fbm(p * 1.8 + 8.0))), vec3(0.57, 0.69, 0.44), uIcon), grassD = vec3(0.25, 0.41, 0.33);
        float odd = mix(step(0.5, fract(h * 1.8 + (vn(p * 0.9) - 0.5) * 0.25)), 1.0, uIcon); vec3 rockL = mix(vec3(0.70, 0.67, 0.50), vec3(0.80, 0.76, 0.58), odd), rockD = mix(vec3(0.33, 0.38, 0.35), vec3(0.40, 0.45, 0.41), odd);
        // parted, the rock cools halfway from tan to grey, so the open mountain sits quietly on its row's color; the grass stays green, open or closed
        { const vec3 PAPER = vec3(0.972, 0.965, 0.945), INK_ = vec3(0.13, 0.17, 0.15); float on = 1.0 - uIcon; rockL = mix(rockL, mix(mix(PAPER, INK_, mix(0.19, 0.13, odd)), rockL, 0.5), on); rockD = mix(rockD, mix(mix(PAPER, INK_, 0.38), rockD, 0.6), on); }
        vec3 c = mix(mix(grassD, grassL, lit), mix(rockD, rockL, lit), rock);
        vec2 fall = normalize(g + 1e-4); float sector = floor(atan(fall.y, fall.x) * 2.2282 + 0.5) / 2.2282; float ink = strokes(dot(p, vec2(sin(sector), -cos(sector))) * 8.0, h * 2.6, 0.28, 0.07) * rock * 0.75 * (1.0 - uIcon);
        gl_FragColor = vec4(mix(c, vec3(0.13, 0.17, 0.15), ink), 1.0);
      }` })); m.frustumCulled = false; scene.add(m); return m; });
  const cam = new THREE.OrthographicCamera(-W / 2 / PX, W / 2 / PX, (H / 2 + UP) / PX, -(TALL - UP - H / 2) / PX, 1, 60); cam.position.set(0, Math.sin(TILT) * 30 + LOOK, Math.cos(TILT) * 30); cam.lookAt(0, LOOK, 0);
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), post = new THREE.Scene(), P = { t: { value: rt.texture }, d: { value: rt.depthTexture }, px: { value: new THREE.Vector2(1 / rt.width, 1 / rt.height) }, part: { value: new THREE.Vector2() }, pen: { value: new THREE.Vector2() } };
  // ink round the outside and along every step in depth, then settled down to the size it is shown at
  post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: P, vertexShader: 'varying vec2 u; uniform vec2 part; void main() { u = uv * part; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 u; uniform sampler2D t, d; uniform vec2 px, part, pen; vec2 in_(vec2 v) { return clamp(v, px, part - px); } float A(vec2 v) { return texture2D(t, in_(v)).a; } float Z(vec2 v) { return texture2D(d, in_(v)).x * 59.0; }
    const vec3 INK = vec3(0.13, 0.17, 0.15);
    vec4 one(vec2 v) { vec4 c = texture2D(t, in_(v)); float o = 0.0, e = 0.0, z = Z(v); for (int i = 0; i < 10; i++) { float a = float(i) * 0.62832; vec2 k = vec2(cos(a), sin(a)) * px; if (c.a < 0.5) o = max(o, A(v + k * pen.x)); else e = max(e, Z(v + k * pen.y) - z); } if (c.a < 0.5) return vec4(INK, step(0.5, o)); return vec4(mix(c.rgb, INK, smoothstep(0.10, 0.18, e) * 0.95), 1.0); }
    void main() { vec4 s = vec4(0.0); ${over === 2 ? 'for (int i = 0; i < 4; i++) { vec4 c = one(u + (vec2(float(i - i / 2 * 2), float(i / 2)) - 0.5) * px); s += vec4(c.rgb * c.a, c.a); } s *= 0.25;' : over === 3 ? 'for (int i = 0; i < 9; i++) { vec4 c = one(u + (vec2(float(i - i / 3 * 3), float(i / 3)) - 1.0) * px); s += vec4(c.rgb * c.a, c.a); } s /= 9.0;' : 'vec4 c = one(u); s = vec4(c.rgb * c.a, c.a);'} gl_FragColor = vec4(s.a > 0.0 ? s.rgb / s.a : INK, s.a); }` })));
  // f: pixels per unit. at: how far each layer is raised, in units (negative is up). turn: each layer's angle. only: draw one layer alone
  function draw(i, f, { at = [0, 0, 0, 0], turn = [0, 0, 0, 0], icon = 0, only = null } = {}) { f = Math.min(f, most);
    prepare(i); if (!textures[i]) { const t = textures[i] = new THREE.DataTexture(floats32 ? heights[i] : Uint16Array.from(heights[i], v => THREE.DataUtils.toHalfFloat(v)), TILE, TILE, THREE.RedFormat, floats32 ? THREE.FloatType : THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; t.cuts = cuts(i); }
    const w = Math.round(W * f), h = Math.round(TALL * f), T = textures[i];
    const shut = only === null && at.every(v => Math.abs(v) < .5);   // closed, it is one mountain with no seams
    layers.forEach((m, k) => { const U = m.material.uniforms; m.visible = shut ? k === 0 : only === null || only === k; m.geometry = f > .4 ? fine : coarse; U.tF.value = T; U.uId.value = i; U.uIcon.value = icon; U.uLo.value = T.cuts[k]; U.uHi.value = shut ? 9 : T.cuts[k + 1]; m.position.y = -at[k] / PX / Math.cos(TILT); m.rotation.y = turn[k]; U.uSun.value.copy(sun).applyAxisAngle(up, -turn[k]); });
    rt.viewport.set(0, 0, w * over, h * over); rt.scissor.set(0, 0, w * over, h * over); r.setRenderTarget(rt); r.clear(); r.render(scene, cam);
    P.part.value.set(w / full[0], h / full[1]); P.pen.value.set((4 + 5 * icon) * f * over / 1, (2.4 + 2.6 * icon) * f * over); P.pen.value.x = Math.max(P.pen.value.x, 1); P.pen.value.y = Math.max(P.pen.value.y, 1);
    r.setRenderTarget(null); r.setViewport(0, 0, w, h); r.clear(); r.render(post, flat); return { image: r.domElement, sx: 0, sy: full[1] - h, w, h }; }
  return { draw, prepare, renderer: r };
}
export { COUNT };

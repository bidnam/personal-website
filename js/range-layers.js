// The mountain range as a drawn world that opens along its beds.
//
// Landform comes from the maps written by
// scripts/build_range.py; this file draws them: flat color, hard shadow
// shapes, rock beds and ink. Heights here and on the GPU read the same map, so
// labels, hover and the visible surface agree.

let N = 768, SMALL = false, LOOK = { glsl: 'vec4 look(vec3 c) { return vec4(c, 1.0); }', uniforms: {} };
const SIZE = 5, H_MIN = -0.5, H_SPAN = 3.1;
let DIR = new URL('../assets/terrain/', import.meta.url);

async function pixels(name) {
  const early = !SMALL && window.landEarly?.[name];   // the homepage asks for its maps as it opens (index.html); each answer can be read once
  if (early) delete window.landEarly[name];
  const res = (early && await early) || await fetch(new URL(name, DIR));
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  // exact bytes matter here: no color management, no alpha
  const img = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, N, N).data;
}

// ---- Moving ground ----
// Sites can scale the land above FLOOR around them. In this version every gain stays
// at zero: crags that rose and sank reached into the mountains' flanks and read as a
// glitch, so the land holds its shape and all the movement is in how it opens.
// height() and the tMoved pass below must stay the same.
const FLOOR = 0.34;
const SITES = [
  { name: 'about', x: -1.5, z: -1.2, r: 0.62 }, { name: 'work', x: 0, z: 0, r: 0.72 },
  { name: 'explorations', x: 1.5, z: -1.0, r: 0.60 }, { name: 'contact', x: -1.2, z: 1.4, r: 0.52 },
  { x: -0.124, z: 1.044, r: 0.30, phase: 0.0 }, { x: 0.525, z: 1.412, r: 0.26, phase: 2.3 },
  { x: -0.747, z: 0.779, r: 0.26, phase: 4.1 }, { x: -0.05, z: 1.90, r: 0.24, phase: 5.4 }
];
const RING = 0.34, RING_H = 0.25;

// ---- Layers ----
// Each mountain is cut at its own heights, chosen so it stands alone as an island
// and keeps a real body; the water all lies below. In SITES order. 9 = no such cut.
const NONE = 9;
const CUTS = [
  [0.92, 1.20, NONE, NONE],    // about
  [0.92, 1.22, 1.54, 1.92],    // work
  [0.92, 1.20, 1.47, NONE],    // explorations
  [0.60, 0.88, NONE, NONE]     // contact
];
// The lower pieces also crack top to bottom and slide apart. Angle of the crack for
// the first and second piece up; null = stays whole.
const CRACKS = [[0.35, null], [-0.50, 0.95], [0.95, null], [-0.20, null]];
const HALF = [0.29, 0.24];                             // how far each half slides
const LEAN = 0.22;                                     // mountains drift outward as they rise
const BASES = [-0.33, -0.55];                          // where the block itself splits
const BLOCK_GAP = 0;                                   // between the block's own slabs
// Space under each piece when fully open, per mountain in SITES order. Work has the
// most layers, so its gaps are tightest: its height decides how far the view must pull back.
const GAPS = [[1.02, 0.80], [0.88, 0.60, 0.52, 0.46], [1.02, 0.76, 0.66], [0.95, 0.78]];
const PEEK = 0.36;                                     // hovering opens one mountain this far toward fully apart
const f2 = (v) => v.toFixed(3);

const GLSL = `
  precision highp float;
  uniform sampler2D tHeight, tNormal, tMat, tShadow;
  uniform vec3 uSun; uniform float uTime, uIntro;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  uniform sampler2D tNoise;
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return texture2D(tNoise, (i + f + 0.5) / 256.0).r; }
  float fbm(vec2 p) { return vnoise(p) * 0.55 + vnoise(p * 2.1 + 3.7) * 0.29 + vnoise(p * 4.3 + 9.1) * 0.16; }
  vec2 toUv(vec2 p) { return p / ${SIZE.toFixed(1)} + 0.5; }
  float H(vec2 p) { return texture2D(tHeight, toUv(p)).r; }
  uniform sampler2D tMoved;              // how far the land has risen or sunk, redrawn each frame
  uniform vec4 uRipple;                  // x, z, radius, strength
  float ring(vec2 p) {
    if (uRipple.w <= 0.0) return 0.0;
    float d = length(p - uRipple.xy) - uRipple.z;
    float a = max(0.0, 1.0 - abs(d) / ${RING.toFixed(2)}), b = max(0.0, 1.0 - abs(d + 0.52) / ${RING.toFixed(2)});
    return (a * a * (3.0 - 2.0 * a) + 0.35 * b * b * (3.0 - 2.0 * b)) * ${RING_H.toFixed(2)} * uRipple.w;
  }
  float lifted(vec2 p, float h) { return h + texture2D(tMoved, toUv(p)).r; }
  // Which mountain a point belongs to, whether it is part of an island, and how far that piece is lifted
  uniform sampler2D tIsle;
  uniform vec4 uLift[4], uTwist;
  uniform vec2 uHalf[4];                 // how far apart each mountain's two cracked pieces are
  uniform float uOpen, uApart;           // the whole land; anything at all
  // x: which mountain. y: 0 ground, else the highest cut this point is joined through
  vec2 isle(vec2 p) { return floor(texture2D(tIsle, toUv(p)).rg * 255.0 + 0.5); }
  vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c + p.y * s, -p.x * s + p.y * c); }
  vec4 liftOf(float site) { return site < 0.5 ? uLift[0] : (site < 1.5 ? uLift[1] : (site < 2.5 ? uLift[2] : uLift[3])); }
  vec2 halfOf(float site) { return site < 0.5 ? uHalf[0] : (site < 1.5 ? uHalf[1] : (site < 2.5 ? uHalf[2] : uHalf[3])); }
  vec4 cutsOf(float site) {
    return site < 0.5 ? vec4(${CUTS[0].map(f2)}) : (site < 1.5 ? vec4(${CUTS[1].map(f2)}) : (site < 2.5 ? vec4(${CUTS[2].map(f2)}) : vec4(${CUTS[3].map(f2)})));
  }
  // the k-th entry counting from the first piece above the ground (slab 2)
  float pickOf(vec4 v, float slab) { return slab < 2.5 ? v.x : (slab < 3.5 ? v.y : (slab < 4.5 ? v.z : v.w)); }
  float slabOf(float h, float site) { vec4 c = cutsOf(site); return h < c.x ? 1.0 : (h < c.y ? 2.0 : (h < c.z ? 3.0 : (h < c.w ? 4.0 : 5.0))); }
  vec2 centerOf(float site) { return site < 0.5 ? vec2(${SITES[0].x}, ${SITES[0].z}) : (site < 1.5 ? vec2(0.0) : (site < 2.5 ? vec2(${SITES[2].x}, ${SITES[2].z.toFixed(1)}) : vec2(${SITES[3].x}, ${SITES[3].z}))); }
  // direction a cracked piece slides, or zero when it stays whole
  vec2 crackOf(float site, float slab) {
    if (slab < 1.5 || slab > 3.5) return vec2(0.0);
    float lower = step(slab, 2.5);
    ${CRACKS.map((c, i) => `if (site ${i < 3 ? `< ${i}.5` : '> 2.5'}) return lower > 0.5 ? ${c[0] === null ? 'vec2(0.0)' : `vec2(${f2(Math.cos(c[0]))}, ${f2(Math.sin(c[0]))})`} : ${c[1] === null ? 'vec2(0.0)' : `vec2(${f2(Math.cos(c[1]))}, ${f2(Math.sin(c[1]))})`};`).join('\n    ')}
    return vec2(0.0);
  }
  float sideOf(vec2 p, float site, float slab) { vec2 n = crackOf(site, slab); return dot(n, n) < 0.5 || dot(p - centerOf(site), n) >= 0.0 ? 1.0 : -1.0; }
  vec2 leanOf(float site, float L) { vec2 c = centerOf(site); return c / max(length(c), 1.0) * L * ${LEAN.toFixed(3)} * uOpen; }
  // where a point of a given piece ends up: x, height added, z
  vec3 place(vec2 p, float site, float slab, float side) {
    if (slab < 1.5) return vec3(p.x, 0.0, p.y);
    float L = pickOf(liftOf(site), slab);
    vec2 q = p + leanOf(site, L) + crackOf(site, slab) * side * (slab < 2.5 ? halfOf(site).x : halfOf(site).y);
    q = turn(q, pickOf(uTwist, slab));
    return vec3(q.x, L, q.y);
  }

`;
const BEDS = `
  // Pen strokes: thin broken lines at x = whole cells, each with its own start and length along y
  float strokes(float x, float y, float amount, float w) {
    x += (vnoise(vec2(x * 0.35, y * 2.2)) - 0.5) * 0.7;
    float id = floor(x), r = hash(vec2(id, 7.0));
    float yy = y * (0.7 + 0.6 * r) + r * 9.0, seg = floor(yy), f = fract(yy);
    float on = step(hash(vec2(id, seg)), amount), len = 0.45 + 0.5 * hash(vec2(seg, id));
    float taper = smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(len - 0.15, len, f));
    float fw = fwidth(x), d = abs(fract(x) - 0.5);
    float line = 1.0 - smoothstep(w * 0.5 * taper + fw * 0.35, w * 0.5 * taper + fw * 1.1, d);
    return line * on * step(0.01, taper) * (1.0 - smoothstep(0.35, 0.8, fw));
  }

  // Rock: one tone per layer, so the closed mountain shows a few broad bands and opens where they meet
  vec3 bedColor(float y, vec2 p, float lit) {
    vec2 who = isle(p);
    float k = y < ${f2(BASES[1])} ? -1.0 : (y < ${f2(BASES[0])} ? 0.0 : min(slabOf(y, who.x), who.y + 1.0));
    float odd = mod(k + 2.0, 2.0);
    vec3 L = k < 0.5 ? mix(vec3(0.74, 0.63, 0.49), vec3(0.65, 0.55, 0.43), odd) : (k < 1.5 ? vec3(0.82, 0.71, 0.54) : mix(vec3(0.67, 0.65, 0.48), vec3(0.79, 0.75, 0.57), odd));
    vec3 D = k < 0.5 ? mix(vec3(0.43, 0.45, 0.40), vec3(0.37, 0.39, 0.35), odd) : (k < 1.5 ? vec3(0.47, 0.51, 0.45) : mix(vec3(0.33, 0.38, 0.35), vec3(0.41, 0.45, 0.41), odd));
    vec3 c = mix(D, L, lit);
    // one faint seam inside each layer
    float mid = k < 1.5 ? 0.36 : pickOf(cutsOf(who.x), k) + 0.16;
    float d = abs(y - mid + (vnoise(p * 1.6) - 0.5) * 0.06), w = fwidth(y) + 0.002;
    return mix(c, c * 0.80, (1.0 - smoothstep(w, w * 2.2, d)) * 0.6);
  }
`;
const INK = 'vec3(0.13, 0.17, 0.15)';

// small: the same drawing at header size, from maps a third as large
export async function loadRange(THREE, small = false) {
  if (small) { SMALL = true; N = small.n || 256; DIR = new URL(small.maps ? `../assets/${small.maps}/` : '../assets/terrain-small/', import.meta.url); LOOK = small.look || LOOK; }
  const [hp, np, mp, outline] = await Promise.all([
    pixels('height.webp'), pixels('normal.webp'), pixels('material.webp'),
    fetch(new URL('outline.json', DIR)).then(r => r.json())
  ]);
  const h = new Float32Array(N * N), edge = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    h[i] = (hp[i * 4] * 256 + hp[i * 4 + 1]) / 65535 * H_SPAN + H_MIN;
    edge[i] = (hp[i * 4 + 2] / 255 - 0.5) * 0.4;
  }
  const at = (arr, x, z, stride = 1, ch = 0) => {
    const u = Math.min(N - 1.001, Math.max(0, (x / SIZE + 0.5) * N - 0.5));
    const v = Math.min(N - 1.001, Math.max(0, (z / SIZE + 0.5) * N - 0.5));
    const i = u | 0, j = v | 0, a = u - i, b = v - j;
    const g = (p, q) => arr[((j + q) * N + i + p) * stride + ch];
    return (g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b;
  };
  const ground = (x, z) => at(h, x, z);

  // Flood out from each summit to find its island, then let every point know its nearest one
  const isleMap = new Uint8Array(N * N * 2), order = new Int32Array(N * N);
  {
    const seen = new Uint8Array(N * N);
    let head = 0, tail = 0;
    SITES.slice(0, 4).forEach((q, k) => {
      const i = Math.floor((q.z / SIZE + 0.5) * N) * N + Math.floor((q.x / SIZE + 0.5) * N);
      seen[i] = 1; isleMap[i * 2] = k; isleMap[i * 2 + 1] = 1; order[tail++] = i;
    });
    const grow = (limit, reach) => {
      while (head < tail) {
        const i = order[head++], x = i % N, z = (i / N) | 0;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const X = x + a, Z = z + b, j = Z * N + X;
          if (X < 0 || Z < 0 || X >= N || Z >= N || seen[j] || (limit && h[j] < CUTS[isleMap[i * 2]][0])) continue;
          seen[j] = 1; isleMap[j * 2] = isleMap[i * 2]; isleMap[j * 2 + 1] = reach; order[tail++] = j;
        }
      }
    };
    grow(true, 0);
    head = 0;            // start again from every island so the ground between them is shared out too
    grow(false, 0);
  }
  // For each cut: find the piece joined to the summit, plane off spurs too thin to
  // cut cleanly, and mark how many cuts each point is joined through.
  [0, 1, 2, 3].forEach(level => {
    CUTS.forEach((cuts, k) => {
      const c = cuts[level];
      if (c === NONE) return;
      const flood = () => {
        const on = new Uint8Array(N * N), q = [Math.floor((SITES[k].z / SIZE + 0.5) * N) * N + Math.floor((SITES[k].x / SIZE + 0.5) * N)];
        on[q[0]] = 1;
        for (let n = 0; n < q.length; n++) for (const j of [q[n] + 1, q[n] - 1, q[n] + N, q[n] - N]) {
          if (!on[j] && isleMap[j * 2] === k && h[j] >= c) { on[j] = 1; q.push(j); }
        }
        return [on, q];
      };
      const R = SMALL ? 2 : 6, near = (i, test) => {
        for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (a * a + b * b <= R * R && test(i + b * N + a)) return true;
        return false;
      };
      let [on, q] = flood();
      const core = new Uint8Array(N * N);
      q.forEach(i => { if (!near(i, j => !on[j])) core[i] = 1; });
      q.forEach(i => { if (!near(i, j => core[j])) h[i] = Math.min(h[i], c - 0.004); });
      [on, q] = flood();
      q.forEach(i => {
        for (let b = SMALL ? -1 : -3; b <= (SMALL ? 1 : 3); b++) for (let a = SMALL ? -1 : -3; a <= (SMALL ? 1 : 3); a++) {
          const j = i + b * N + a;
          if (isleMap[j * 2] === k) isleMap[j * 2 + 1] = level + 1;
        }
      });
    });
  });
  const isleAt = (x, z) => {
    const u = Math.min(N - 1, Math.max(0, Math.floor((x / SIZE + 0.5) * N))), v = Math.min(N - 1, Math.max(0, Math.floor((z / SIZE + 0.5) * N)));
    return [isleMap[(v * N + u) * 2], isleMap[(v * N + u) * 2 + 1]];
  };
  // lifts[site] = how far that mountain's three possible pieces are raised
  const lifts = SITES.slice(0, 4).map(() => [0, 0, 0, 0]);
  const halves = SITES.slice(0, 4).map(() => [0, 0]);
  const slabOf = (y, k) => y < CUTS[k][0] ? 1 : (y < CUTS[k][1] ? 2 : (y < CUTS[k][2] ? 3 : (y < CUTS[k][3] ? 4 : 5)));
  const raise = (x, z, y, set = lifts) => {
    const [k, reach] = isleAt(x, z), s = Math.min(slabOf(y, k), reach + 1);
    return s < 2 ? 0 : set[k][s - 2];
  };
  // the same, without the small hover parting, so hit areas hold still under the pointer
  const still = SITES.slice(0, 4).map(() => [0, 0, 0, 0]);
  const gain = SITES.map(() => 0), hover = SITES.map(() => 0);
  const wave = { x: 0, z: 0, radius: 0, fade: 0 };
  // Height of the land as drawn this frame
  const height = (x, z, set) => {
    const y = ground(x, z);
    let g = 0;
    SITES.forEach((q, i) => { g += gain[i] * Math.exp(-((x - q.x) ** 2 + (z - q.z) ** 2) / (q.r * q.r)); });
    return y + Math.max(y - FLOOR, 0) * Math.max(g, -0.92) + raise(x, z, y, set);
  };
  // Opened summits float above narrow columns, so give each one a generous cone to hover
  const pick = (x, z) => {
    let y = height(x, z, still);
    SITES.slice(0, 4).forEach((q, i) => {
      const lone = state.open <= 0.02;
      if (lone && state.part[i] < 0.02) return;
      const up = lone ? lifts[i][reachOf[i] - 1] : still[i][reachOf[i] - 1];
      const s = summits[i], top = ground(s.x, s.z) + 0.06 + up, c = leaned(q, up); c.x += s.x - q.x; c.z += s.z - q.z;
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < (lone ? 0.5 : 0.7)) y = Math.max(y, top * Math.min(1, 1.16 - d / 0.95));
    });
    return y;
  };
  const tops = SITES.slice(0, 4).map(q => ground(q.x, q.z)), reachOf = SITES.slice(0, 4).map(q => isleAt(q.x, q.z)[1]);
  // where each mountain is really highest, which is a little off the middle of its site
  const summits = SITES.slice(0, 4).map(q => { let best = q, top = -9; for (let a = -0.2; a <= 0.2; a += SIZE / N) for (let c = -0.2; c <= 0.2; c += SIZE / N) { const y = ground(q.x + a, q.z + c); if (y > top) { top = y; best = { x: q.x + a, z: q.z + c }; } } return best; });
  const leaned = (q, L) => { const m = Math.max(1, Math.hypot(q.x, q.z)), k = L * LEAN * state.open * state.fold / m; return { x: q.x * (1 + k), z: q.z * (1 + k) }; };
  // open: 0 closed, 1 fully apart. part[site]: the small hover parting.
  const state = { fold: 1, hold: false, res: 1, open: 0, part: [0, 0, 0, 0], base: 0, show: 0, twist: [0, 0, 0, 0], puff: [0, 0, 0], hovered: null };
  const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  let lastTurn = null;
  // Upper layers arrive a moment late as the land is turned, then line up again
  function follow(turn) {
    const v = lastTurn === null ? 0 : turn - lastTurn, most = 0.07;
    lastTurn = turn;
    state.twist.forEach((a, i) => {
      const held = a - v * (0.55 + 0.35 * i) * ease(state.open * 1.4) * state.fold;
      state.twist[i] = Math.max(-most, Math.min(most, held)) * (0.90 + 0.02 * i);
    });
  }
  const anchor = (q) => {
    const i = isleAt(q.x, q.z)[0], r = reachOf[i] - 1, s = summits[i], p = leaned(q, lifts[i][r]), a = state.twist[r], c = Math.cos(a), n = Math.sin(a), x = p.x + s.x - q.x, z = p.z + s.z - q.z;
    return { x: x * c + z * n, y: height(s.x, s.z), z: -x * n + z * c };
  };
  function pose(time, hovered) {
    if (hovered && hovered !== state.hovered) {
      const q = SITES.find(o => o.name === hovered);
      state.puff = [q.x, q.z, 1];
    }
    state.hovered = hovered;
    const now = performance.now(), beat = Math.min(0.05, (now - (state.at || now)) / 1000);
    state.at = now;
    // the top piece leaves first, so each one clears the next
    const e = [0.32, 0.24, 0.16, 0.08, 0].map(d => ease(state.open * 1.32 - d));
    // once the layers have parted, the lower pieces crack and slide: a second, quieter move
    const crack = Math.min(1, Math.max(0, (state.open - 0.42) / 0.58)), slide = crack * crack * (3 - 2 * crack);
    state.base = BLOCK_GAP * e[0] * state.fold;
    const rest = 1 - ease(state.open * 1.3);
    SITES.forEach((q, i) => {
      if (q.name) {
        const want = q.name === hovered ? 1 : state.show;
        if (!state.hold) state.part[i] += (want - state.part[i]) * (1 - Math.exp(-beat * (state.show && !hovered ? 3 : want > state.part[i] ? 7 : 10)));
        const p = state.part[i], peek = PEEK * p * rest;   // once the land is open, hovering never closes anything
        const drift = (n) => 0.015 * (1 - rest) * Math.sin(time * 1.15 + i * 1.3 + n * 0.9);
        let L = 0, S = 0;
        for (let n = 0; n < 4; n++) {
          const gap = GAPS[i][n] ?? 0, g = gap * e[n + 1];
          S += g; still[i][n] = S;
          L += g;
          L += gap * peek + drift(n);
          lifts[i][n] = L * state.fold;
        }
        halves[i][0] = HALF[0] * slide * (1 + 0.22 * p) + HALF[0] * 0.68 * p * rest; halves[i][1] = HALF[1] * slide * (1 + 0.22 * p) + HALF[1] * 0.68 * p * rest; halves[i][0] *= state.fold; halves[i][1] *= state.fold;
      }
    });
  }

  function build({ renderer, scene, camera, group, touch }) {
    // iPhones cannot smooth a 32-bit float texture: it reads as zero there, and the land lies flat. They get 16-bit floats, which they can smooth.
    const floats32 = renderer.extensions?.has?.('OES_texture_float_linear') ?? true;
    const tex = (data, format, type) => {
      const t = new THREE.DataTexture(data, N, N, format, type);
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.needsUpdate = true;
      return t;
    };
    const grain = new Uint16Array(256 * 256);
    let gs = 11;
    for (let i = 0; i < grain.length; i++) { gs = (gs * 16807) % 2147483647; grain[i] = THREE.DataUtils.toHalfFloat(gs / 2147483647); }
    const noiseTex = new THREE.DataTexture(grain, 256, 256, THREE.RedFormat, THREE.HalfFloatType);
    noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
    noiseTex.minFilter = noiseTex.magFilter = THREE.LinearFilter;
    noiseTex.needsUpdate = true;
    const isleTex = new THREE.DataTexture(isleMap, N, N, THREE.RGFormat, THREE.UnsignedByteType);
    isleTex.unpackAlignment = 1;
    isleTex.needsUpdate = true;
    const he = new Float32Array(N * N * 2);
    for (let i = 0; i < N * N; i++) { he[i * 2] = h[i]; he[i * 2 + 1] = edge[i]; }
    const movedRT = new THREE.WebGLRenderTarget(SMALL ? 64 : 512, SMALL ? 64 : 512, { depthBuffer: false, type: THREE.HalfFloatType });
    const shadowRT = new THREE.WebGLRenderTarget(SMALL ? 200 : 400, SMALL ? 200 : 400, { depthBuffer: false });
    const U = {
      tHeight: { value: floats32 ? tex(he, THREE.RGFormat, THREE.FloatType) : tex(Uint16Array.from(he, v => THREE.DataUtils.toHalfFloat(v)), THREE.RGFormat, THREE.HalfFloatType) },
      tNormal: { value: tex(new Uint8Array(np), THREE.RGBAFormat, THREE.UnsignedByteType) },
      tMat: { value: tex(new Uint8Array(mp), THREE.RGBAFormat, THREE.UnsignedByteType) },
      tShadow: { value: shadowRT.texture },
      tIsle: { value: isleTex }, uOpen: { value: 0 }, uApart: { value: 0 },
      uTwist: { value: new THREE.Vector4() },
      uHalf: { value: halves.map(() => new THREE.Vector2()) },
      uLift: { value: lifts.map(() => new THREE.Vector4()) },
      tMoved: { value: movedRT.texture }, tNoise: { value: noiseTex },
      uSite: { value: SITES.map(q => new THREE.Vector4(q.x, q.z, q.r, 0)) },
      uRipple: { value: new THREE.Vector4() },
      uPuff: { value: new THREE.Vector3() },                  // x, z, strength of the air as a mountain parts
      uPointer: { value: new THREE.Vector3(9, 9, 0) },        // x, z, how fast the pointer is moving
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uTime: { value: 0 }, uIntro: { value: 1 }
    };
    const mat = (vertexShader, fragmentShader, { own = {}, ...extra } = {}) =>
      new THREE.ShaderMaterial({ uniforms: { ...U, ...own }, vertexShader: GLSL + vertexShader, fragmentShader: GLSL + BEDS + fragmentShader, ...extra });
    const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const pass = (material) => {
      const sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
      q.frustumCulled = false; sc.add(q);
      return sc;
    };

    // How far the land has moved, worked out once per frame for everything that reads it
    const movedPass = pass(mat(
      `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      `varying vec2 vUv; uniform vec4 uSite[${SITES.length}];   // x, z, radius, gain
      void main() {
        vec2 p = (vUv - 0.5) * ${SIZE.toFixed(1)};
        float g = 0.0;
        for (int i = 0; i < ${SITES.length}; i++) { vec2 d = (p - uSite[i].xy) / uSite[i].z; g += uSite[i].w * exp(-dot(d, d)); }
        gl_FragColor = vec4(max(H(p) - ${FLOOR.toFixed(2)}, 0.0) * max(g, -0.92), 0.0, 0.0, 1.0);
      }`,
      { depthTest: false }));

    // Cast shadows, drawn into a map. Working one out is the costly part of a frame, so the land turning by itself gets a new one every fourth
    // frame, and what is shown glides from the last to the newest in between: the edges move in every frame, a moment behind the sun
    const shades = [0, 1].map(() => new THREE.WebGLRenderTarget(shadowRT.width, shadowRT.height, { depthBuffer: false })), glide = { tWas: { value: null }, tNow: { value: null }, uMix: { value: 1 } };
    const glidePass = pass(mat(
      `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      `varying vec2 vUv; uniform sampler2D tWas, tNow; uniform float uMix; void main() { gl_FragColor = mix(texture2D(tWas, vUv), texture2D(tNow, vUv), uMix); }`, { depthTest: false, own: glide }));
    const shadowPass = pass(mat(
      `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      `varying vec2 vUv;
      // how far a point is above the nearest solid piece (negative inside one)
      float clear(vec3 r) {
        if (texture2D(tHeight, toUv(r.xz)).g < 0.0) return 9.0;   // beyond the rim there is no land to cast one
        float h = H(r.xz), m = lifted(r.xz, h);
        vec2 k = isle(r.xz);
        float d = r.y - (k.y > 0.5 ? min(m, cutsOf(k.x).x) : m);
        if (uApart < 0.002) return r.y - m;
        // each lifted layer of the nearest mountain, looked up where that layer came from
        vec4 L = liftOf(k.x), c = cutsOf(k.x);
        for (int i = 0; i < 4; i++) {
          float slab = float(i) + 2.0, up = pickOf(L, slab), lo = pickOf(c, slab), hi = i < 3 ? pickOf(c, slab + 1.0) : 9.0;
          if (lo > 5.0) break;
          if (r.y < lo + up - 0.45 || r.y > min(hi, lo + 0.65) + up + 0.45) continue;   // too far above or below to matter
          vec2 q = r.xz - leanOf(k.x, up), n = crackOf(k.x, slab);
          if (dot(n, n) > 0.5) {
            float s = sideOf(q, k.x, slab);
            q -= n * s * (slab < 2.5 ? halfOf(k.x).x : halfOf(k.x).y);
            if (sideOf(q, k.x, slab) != s) continue;          // between the halves
          }
          vec2 o = isle(q);
          float top = H(q);
          if (o.x != k.x || o.y < slab - 1.5 || top < lo) continue;
          if (o.y > slab - 0.5) top = min(top, hi);
          d = min(d, max(lo + up - r.y, r.y - top - up));
        }
        return d;
      }
      void main() {
        vec2 p = (vUv - 0.5) * ${SIZE.toFixed(1)};
        vec2 nn = texture2D(tNormal, vUv).rg * 2.0 - 1.0;
        float h = H(p);
        vec2 who = isle(p);
        float sl = min(slabOf(h, who.x), who.y + 1.0);
        vec3 at = place(p, who.x, sl, sideOf(p, who.x, sl));
        vec3 q = vec3(at.x, lifted(p, h) + at.y, at.z) + vec3(nn.x, sqrt(max(0.02, 1.0 - dot(nn, nn))), nn.y) * 0.035;
        float s = 1.0, t = 0.02;
        for (int i = 0; i < 76; i++) {
          vec3 r = q + uSun * t;
          if (r.y > 2.7 + uApart * 5.9 || max(abs(r.x), abs(r.z)) > 2.5) break;
          s = min(s, 0.5 + clear(r) * 9.0 / (0.25 + t));
          if (s <= 0.0) break;
          t += 0.016 + t * 0.028;
        }
        gl_FragColor = vec4(vec3(clamp(s, 0.0, 1.0)), 1.0);
      }`, { depthTest: false }));

    // Land
    const seg = SMALL ? 180 : touch ? 220 : 420;
    // One mesh per layer, holding only the triangles that reach into it
    const sheet = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg).rotateX(-Math.PI / 2);
    const sp = sheet.attributes.position.array, tri = sheet.index.array;
    const vh = new Float32Array(sp.length / 3);
    for (let i = 0; i < vh.length; i++) vh[i] = ground(sp[i * 3], sp[i * 3 + 2]);
    const part = [1, 2, 3, 4, 5].map(k => {
      const lo = k === 1 ? -9 : Math.min(...CUTS.map(c => c[k - 2])) - 0.04, idx = [];
      for (let i = 0; i < tri.length; i += 3) {
        const a = vh[tri[i]], b = vh[tri[i + 1]], c = vh[tri[i + 2]];
        // scraps above the first cut that belong to no island stay with the ground
        if (Math.max(a, b, c) >= lo) idx.push(tri[i], tri[i + 1], tri[i + 2]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', sheet.attributes.position);
      g.setIndex(idx);
      return g;
    });
    const landMat = (slab, side) => mat(`
      varying vec3 vP; varying vec2 vTilt; uniform float uSlab, uSide;
      void main() {
        vec2 q = position.xz, X = vec2(0.03, 0.0), Z = vec2(0.0, 0.03);
        float h0 = H(q);
        vP = vec3(q.x, h0, q.y);
        float d0 = lifted(q, h0) - h0, hx = H(q + X), hz = H(q + Z);
        // how far the moving ground leans away from the sculpted slope
        vTilt = vec2(lifted(q + X, hx) - hx - d0, lifted(q + Z, hz) - hz - d0) / 0.03;
        vec3 at = place(q, isle(q).x, uSlab, uSide);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at.x, (h0 + d0 + at.y) * uIntro, at.z, 1.0);
      }`, `
      varying vec3 vP; varying vec2 vTilt; uniform float uSlab, uSide;
      void main() {
        vec2 p = vP.xz, uv = toUv(p);
        float rim = texture2D(tHeight, uv).g;
        if (rim < -0.008) discard;            // a hair past the block's side, so no pinholes show along the seam
        // keep only this layer: everything between its cuts
        float hb = H(p);
        vec2 who = isle(p);
        if (min(slabOf(hb, who.x), who.y + 1.0) != uSlab || sideOf(p, who.x, uSlab) != uSide) discard;
        vec3 nt = texture2D(tNormal, uv).rgb, m = texture2D(tMat, uv).rgb;
        vec2 nxz = nt.rg * 2.0 - 1.0;
        vec3 n = normalize(vec3(nxz.x, sqrt(max(0.02, 1.0 - dot(nxz, nxz))), nxz.y));
        vec3 lean = normalize(vec3(n.x / n.y - vTilt.x, 1.0, n.z / n.y - vTilt.y));
        float y = vP.y, curve = (nt.b - 0.5) / 9.0;
        float ndl = dot(lean, uSun), sh = 0.0;
        for (int i = 0; i < 4; i++) sh += texture2D(tShadow, uv + (vec2(mod(float(i), 2.0), floor(float(i) / 2.0)) - 0.5) * 0.0036).r * 0.25;
        float w = fwidth(ndl) + 0.01;
        float lit = smoothstep(0.16 - w, 0.16 + w, ndl) * smoothstep(0.36, 0.52, sh);

        // What the ground is: cliff, scree fan or turf
        float rough = (vnoise(p * 26.0) - 0.5) * 0.10 + (vnoise(p * 9.0) - 0.5) * 0.16;
        float ca = m.r + rough * 0.4 - 0.5, cb = mix(0.52, 0.94, smoothstep(0.30, 1.05, y)) + rough * 0.5 - n.y;
        float cliff = smoothstep(-fwidth(ca), fwidth(ca), ca) * smoothstep(-fwidth(cb), fwidth(cb), cb);
        float fa = 0.44 - n.y - rough * 0.35;
        float fan = (1.0 - cliff) * smoothstep(-fwidth(fa), fwidth(fa), fa);
        // grass climbs the mountains in fingers and settles on the ledge above each cut
        float peakTop = H(centerOf(who.x)), rise = clamp((y - 0.30) / (peakTop - 0.30), 0.0, 1.0);
        float along = p.x * 0.83 + p.y * 0.56, over = p.x * -0.56 + p.y * 0.83;
        float finger = vnoise(vec2(along * 7.0, over * 7.0 + 3.0)) * 0.65 + vnoise(vec2(along * 17.0, over * 17.0)) * 0.35;
        vec2 gorge = p - vec2(0.98, -0.12);
        float bare = exp(-dot(gorge, gorge) * 3.2);          // the cliffs around the waterfall stay rock
        float ga = 0.02 + 0.80 * finger + 0.30 * (n.y - 0.40) + rough * 0.35 - rise - bare * 0.9;
        vec4 below = cutsOf(who.x) - y;
        // ledges come and go, so they never ring a peak
        float shelf = max(0.0, vnoise(vec2(along * 5.0, over * 5.0 + 9.0)) - 0.42) * 0.24 * (1.0 - bare);
        float ledge = 0.0;
        for (int i = 0; i < 4; i++) { float d = i == 0 ? below.x : (i == 1 ? below.y : (i == 2 ? below.z : below.w)); ledge = max(ledge, step(0.0, d) * (1.0 - smoothstep(shelf - 0.006, shelf + 0.006, d)) * step(0.008, shelf)); }
        float grown = max(smoothstep(-fwidth(ga), fwidth(ga), ga), ledge) * step(0.5, who.y + step(0.45, y));
        cliff *= 1.0 - grown; fan *= 1.0 - grown;
        float turf = (1.0 - cliff) * (1.0 - fan);
        vec2 fall = normalize(nxz + 1e-4);
        float across = dot(p, vec2(fall.y, -fall.x));

        vec3 grassL = mix(vec3(0.62, 0.72, 0.47), vec3(0.54, 0.66, 0.43), step(0.5, fbm(p * 1.9 + 8.0) + (0.93 - n.y) * 0.8));
        vec3 grassD = mix(vec3(0.29, 0.43, 0.34), vec3(0.25, 0.39, 0.31), step(0.5, fbm(p * 2.4)));
        vec3 fanC = mix(mix(vec3(0.42, 0.45, 0.41), vec3(0.38, 0.42, 0.38), step(0.55, fbm(p * 5.0))),
                        mix(vec3(0.85, 0.74, 0.58), vec3(0.80, 0.69, 0.53), step(0.55, fbm(p * 5.0))), lit);
        vec3 c = mix(grassD, grassL, lit) * turf + fanC * fan + bedColor(y, p, lit) * cliff;
        // a half tone on faces that only graze the light
        float graze = lit * (1.0 - smoothstep(0.35, 0.44, ndl));
        c = mix(c, c * vec3(0.88, 0.90, 0.88), graze * (cliff + fan));

        // broken rim of bare rock around the block
        float lip = 1.0 - step(0.030 + 0.035 * vnoise(p * 7.0), rim);
        c = mix(c, mix(vec3(0.42, 0.45, 0.40), vec3(0.88, 0.78, 0.60), lit), lip * (1.0 - cliff));

        // ink: cracks down the cliffs, flecks on the fans, ticks in the grass, crest lines
        float ink = 0.0;
        // one stroke direction per rock face, so the lines run down the wall they sit on
        vec2 wide = vec2(0.0);
        for (int i = 0; i < 4; i++) wide += texture2D(tNormal, uv + (vec2(mod(float(i), 2.0), floor(float(i) / 2.0)) - 0.5) * 0.012).rg - 0.5;
        float sector = floor(atan(wide.y, wide.x) * 2.2282 + 0.5) / 2.2282;
        float s = dot(p, vec2(sin(sector), -cos(sector)));
        ink = max(ink, strokes(s * 13.0, y * 3.0, 0.26, 0.045) * cliff * 0.75);
        ink = max(ink, strokes(s * 34.0 + 7.0, y * 6.0, 0.16, 0.065) * cliff * mix(0.65, 0.20, lit));
        ink = max(ink, strokes(s * 30.0 + 3.0, y * 5.0, 0.30, 0.050) * fan * 0.45);
        ink = max(ink, strokes(s * 26.0 + 5.0, y * 9.0, 0.12, 0.060) * turf * (1.0 - lit) * step(n.y, 0.95) * 0.50);
        ink = max(ink, smoothstep(0.010, 0.018, -curve) * (cliff + fan) * 0.60);
        ink = max(ink, smoothstep(0.013, 0.020, curve) * (cliff + fan) * 0.55);
        ink = max(ink, step(0.93, vnoise(vec2(p.x * 70.0, p.y * 26.0))) * turf * step(0.52, fbm(p * 2.1 + 5.0)) * 0.40);

        // edges between materials
        float eg = abs(m.r + rough * 0.4 - 0.5);
        ink = max(ink, (1.0 - smoothstep(0.0, fwidth(m.r) * 0.7 + 0.004, eg)) * step(n.y, 0.86) * 0.5);

        // water: lake, stream and the fall
        float wet = m.g, aw = fwidth(wet) + 0.02;
        float sand = smoothstep(0.45, 0.55, m.b + rough) * (1.0 - cliff);
        c = mix(c, mix(vec3(0.60, 0.50, 0.42), vec3(0.93, 0.80, 0.60), lit), sand);
        float inWater = smoothstep(0.5 - aw, 0.5 + aw, wet);
        float lake = step(y, 0.032);
        vec3 deep = mix(vec3(0.47, 0.67, 0.71), vec3(0.33, 0.52, 0.60), smoothstep(0.012, -0.03, y));
        vec3 run = mix(vec3(0.56, 0.74, 0.77), vec3(0.93, 0.95, 0.93), step(0.60, vnoise(vec2((p.x + p.y) * 30.0, (p.x - p.y) * 9.0 + uTime * 2.0))));
        float falls = step(n.y, 0.60);
        run = mix(run, mix(vec3(0.95, 0.96, 0.95), vec3(0.72, 0.84, 0.86), step(0.62, vnoise(vec2((p.x * 0.94 - p.y * 0.34) * 90.0, y * 4.0 + uTime * 3.0)))), falls);
        ink *= 1.0 - inWater;
        ink = max(ink, (1.0 - smoothstep(0.0, aw * 1.6, abs(wet - 0.5))) * 0.55 * (1.0 - lake * 0.4));
        c = mix(c, mix(run * mix(0.80, 1.0, lit), deep, lake), inWater);

        // the cut edges are inked as the layers part
        float fw = fwidth(hb) + 0.001, near = 9.0;
        vec4 cs = abs(vec4(hb) - cutsOf(who.x));
        near = min(min(cs.x, cs.y), min(cs.z, cs.w));
        vec2 cn = crackOf(who.x, uSlab);
        if (uSlab > 1.5 && dot(cn, cn) > 0.5) {
          float cd = abs(dot(p - centerOf(who.x), cn));
          ink = max(ink, (1.0 - smoothstep(fwidth(cd) * 0.8, fwidth(cd) * 2.0, cd)) * 0.85 * smoothstep(0.0, 0.02, halfOf(who.x).x));
        }
        ink = max(ink, (1.0 - smoothstep(fw * 0.6, fw * 1.8, near)) * step(0.5, who.y) * mix(0.30, 0.85, uOpen));
        gl_FragColor = vec4(mix(c, ${INK}, ink), 1.0);
      }`, { side: THREE.DoubleSide, own: { uSlab: { value: slab }, uSide: { value: side } } });
    const split = (slab) => slab === 2 || slab === 3 ? [1, -1] : [1];
    part.forEach((g, i) => split(i + 1).forEach(side => {
      const m = new THREE.Mesh(g, landMat(i + 1, side));
      m.frustumCulled = false;
      group.add(m);
    }));

    // Cut faces: flat pale stone, one hard shadow from the piece above
    const capGeo = new THREE.PlaneGeometry(SIZE, SIZE, 150, 150).rotateX(-Math.PI / 2);
    const cp = capGeo.attributes.position.array, ct = capGeo.index.array, keep = [];
    for (let i = 0; i < ct.length; i += 3) {
      if ([0, 1, 2].some(n => { const v = ct[i + n] * 3; return ground(cp[v], cp[v + 2]) > 0.5; })) keep.push(ct[i], ct[i + 1], ct[i + 2]);
    }
    capGeo.setIndex(keep);
    [1, 2, 3, 4].forEach(k => split(k).forEach(side => {
      const cap = new THREE.Mesh(capGeo, mat(`
        varying vec2 vQ; uniform float uSlab, uSide;
        void main() {
          vec2 q = position.xz; vQ = q;
          float site = isle(q).x, c0 = pickOf(cutsOf(site), uSlab + 1.0);
          if (c0 > 5.0) c0 = 0.0;
          float h = max(H(q), 0.6), g = (lifted(q, h) - h) / (h - ${FLOOR.toFixed(2)});
          float y = c0 + (c0 - ${FLOOR.toFixed(2)}) * g;
          vec3 at = place(q, site, uSlab, uSide);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(at.x, (y + at.y) * uIntro, at.z, 1.0);
        }`, `
        varying vec2 vQ; uniform float uSlab, uSide;
        void main() {
          float h = H(vQ); vec2 who = isle(vQ);
          vec4 L = liftOf(who.x);
          float gap = pickOf(L, uSlab + 1.0) - (uSlab < 1.5 ? 0.0 : pickOf(L, uSlab));
          float c0 = pickOf(cutsOf(who.x), uSlab + 1.0);
          if (who.y < uSlab - 0.5 || h < c0 || gap < 0.004 || sideOf(vQ, who.x, uSlab) != uSide) discard;
          // the piece above, seen from here along the sun
          float shade = 0.0;
          for (int i = 0; i < 14; i++) {
            float up = gap + float(i) * 0.07;
            vec2 q = vQ + uSun.xz / max(uSun.y, 0.2) * (gap * 0.42 + up - gap);
            vec2 o = isle(q);
            if (o.x == who.x && o.y > uSlab - 0.5 && H(q) > c0 + (up - gap)) shade = 1.0;
          }
          vec3 c = mix(vec3(0.905, 0.852, 0.745), vec3(0.795, 0.755, 0.655), shade);
          c = mix(vec3(0.33, 0.30, 0.25), c, smoothstep(0.03, 0.14, gap));   // a thin gap is a dark seam, a wide one a lit face
          float fw = fwidth(h) + 0.001;
          c = mix(c, ${INK}, (1.0 - smoothstep(fw * 0.8, fw * 2.0, h - c0)) * 0.8);
          gl_FragColor = vec4(c, 1.0);
        }`, { side: THREE.DoubleSide, own: { uSlab: { value: k }, uSide: { value: side } } }));
      cap.frustumCulled = false;
      group.add(cap);
    }));

    // Inside faces where a piece has cracked top to bottom
    CRACKS.forEach((pair, site) => pair.forEach((angle, n) => {
      if (angle === null) return;
      const q = SITES[site], lo = CUTS[site][n], hi = CUTS[site][n + 1];
      [1, -1].forEach(side => {
        const g = new THREE.PlaneGeometry(2.4, hi - lo, 1, 1);
        const face = new THREE.Mesh(g, mat(`
          varying vec2 vQ; varying float vY; uniform float uSlab, uSide, uAt;
          void main() {
            vec2 n = crackOf(uAt, uSlab), q = centerOf(uAt) + vec2(-n.y, n.x) * position.x;
            vQ = q; vY = position.y + ${f2((lo + hi) / 2)};
            vec3 at = place(q, uAt, uSlab, uSide);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(at.x, (vY + at.y) * uIntro, at.z, 1.0);
          }`, `
          varying vec2 vQ; varying float vY; uniform float uSlab, uSide, uAt;
          void main() {
            float h = H(vQ); vec2 who = isle(vQ);
            float wide = uSlab < 2.5 ? halfOf(uAt).x : halfOf(uAt).y;
            if (wide < 0.003 || who.x != uAt || who.y < uSlab - 1.5 || vY > h) discard;
            // each half's inside faces the other half
            vec2 n = -crackOf(uAt, uSlab) * uSide;
            float lit = smoothstep(-0.30, 0.55, dot(n, normalize(uSun.xz)));
            // warmer and layered, so a crack never looks like the pale cut on top
            vec3 c = mix(vec3(0.44, 0.41, 0.35), vec3(0.78, 0.69, 0.55), lit);
            float bed = vY * 7.0 + (vnoise(vQ * 2.2) - 0.5) * 1.1;
            c = mix(c, c * vec3(0.93, 0.93, 0.92), step(0.5, fract(bed)));
            float seam = abs(vY - ${f2((lo + hi) / 2)} + (vnoise(vQ * 3.0) - 0.5) * 0.05), w = fwidth(vY) + 0.002;
            c = mix(c, c * 0.80, (1.0 - smoothstep(w, w * 2.2, seam)) * 0.7);
            float e = min(h - vY, min(vY - ${f2(lo)}, ${f2(hi)} - vY));
            c = mix(c, ${INK}, (1.0 - smoothstep(w * 0.8, w * 2.0, e)) * 0.8);
            gl_FragColor = vec4(c, 1.0);
          }`, { side: THREE.DoubleSide, own: { uSlab: { value: n + 2 }, uSide: { value: side }, uAt: { value: site } } }));
        face.frustumCulled = false;
        group.add(face);
      });
    }));

    // Sides of the block: fracture faces between the outline's corners
    const pos = [], rows = 4;
    let seed = 5;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const cols = outline.map(([x, z]) => {
      const col = [], deep = 0.62 + rnd() * 0.28, jut = (rnd() - 0.5) * 0.05;
      for (let r = 0; r <= rows; r++) {
        const k = r / rows, inset = 1 - 0.10 * k * k + (r ? jut * k + (rnd() - 0.5) * 0.010 : 0);
        col.push([x * inset, -deep * k + (r && r < rows ? (rnd() - 0.5) * 0.04 : 0), z * inset, 0]);
      }
      return col;
    });
    const norms = [];
    let face = [0, 0, 1];
    const put = (v) => { pos.push(...v); norms.push(...face); };
    cols.forEach((a, i) => {
      a = a.map(v => [v[0], v[1], v[2], i]);
      const b = cols[(i + 1) % cols.length].map(v => [v[0], v[1], v[2], i + 1]), cuts = 14;
      // one light direction per fracture face, so a face is never half lit in stripes
      const e = new THREE.Vector3(b[0][0] - a[0][0], 0, b[0][2] - a[0][2]);
      const down = new THREE.Vector3(a[rows][0] - a[0][0], a[rows][1], a[rows][2] - a[0][2]);
      face = e.cross(down).normalize().toArray();
      // top strip follows the land exactly
      for (let q = 0; q < cuts; q++) {
        const mix = (u, v, t) => u.map((n, j) => n + (v[j] - n) * t);
        const t0 = q / cuts, t1 = (q + 1) / cuts;
        const A = mix(a[0], b[0], t0), B = mix(a[0], b[0], t1), C = mix(a[1], b[1], t0), D = mix(a[1], b[1], t1);
        A[1] = ground(A[0], A[2]) + 0.012; B[1] = ground(B[0], B[2]) + 0.012;   // slightly proud of the turf, sealing the seam
        put(A); put(C); put(B); put(B); put(C); put(D);
      }
      for (let r = 1; r < rows; r++) { put(a[r]); put(a[r + 1]); put(b[r]); put(b[r]); put(a[r + 1]); put(b[r + 1]); }
    });
    const wallGeo = new THREE.BufferGeometry();
    wallGeo.setAttribute('aP', new THREE.Float32BufferAttribute(pos, 4));
    wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos.filter((_, i) => i % 4 !== 3), 3));
    wallGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
    const wallMat = (level) => mat(`
      attribute vec4 aP; varying vec3 vP, vN; varying float vU; uniform float uLevel, uBase;
      void main() { vP = position; vN = normal; vU = aP.w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, (position.y - uBase * uLevel) * uIntro, position.z, 1.0); }`, `
      varying vec3 vP, vN; varying float vU; uniform float uLevel;
      void main() {
        float mine = vP.y > ${f2(BASES[0])} ? 0.0 : (vP.y > ${f2(BASES[1])} ? 1.0 : 2.0);
        if (mine != uLevel) discard;
        vec3 n = normalize(vN);
        if (dot(n.xz, vP.xz) < 0.0) n = -n;
        // each face turns through the light gradually as the land drifts; a hard switch here reads as flicker
        float lit = smoothstep(-0.12, 0.46, dot(n, uSun));
        vec3 c = bedColor(vP.y, vP.xz * 0.8, lit);
        // fracture lines: near-vertical, broken where they cross a bed
        float cu = vU * 2.6 + (vnoise(vec2(vU * 3.0, vP.y * 9.0)) - 0.5) * 0.35, ci = floor(cu);
        float crack = 1.0 - smoothstep(0.012, 0.030, abs(fract(cu) - 0.5));
        float reach = step(hash(vec2(ci, floor(vP.y * 7.0 + hash(vec2(ci, 1.0)) * 3.0))), 0.20);
        c = mix(c, ${INK}, crack * reach * 0.6);
        c = mix(c, ${INK}, (1.0 - smoothstep(0.004, 0.012, min(abs(vP.y - (${f2(BASES[0])})), abs(vP.y - (${f2(BASES[1])}))))) * 0.6);
        gl_FragColor = vec4(c, 1.0);
      }`, { side: THREE.DoubleSide, own: { uLevel: { value: level }, uBase } });
    const uBase = { value: 0 };
    [0, 1, 2].forEach(level => {
      const wall = new THREE.Mesh(wallGeo, wallMat(level));
      wall.frustumCulled = false;
      group.add(wall);
    });
    // the top faces of the two lower slabs
    BASES.forEach((BASE, n) => {
    const ringPts = cols.map(col => {
      let r = 0;
      while (r < rows - 1 && col[r + 1][1] > BASE) r++;
      const a = r ? col[r] : [col[0][0], 0, col[0][2]], b = col[r + 1], t = Math.min(1, Math.max(0, (BASE - a[1]) / (b[1] - a[1])));
      return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t];
    });
    const lid = [];
    ringPts.forEach((a, i) => { const b = ringPts[(i + 1) % ringPts.length]; lid.push(0, BASE, 0, a[0], BASE, a[1], b[0], BASE, b[1]); });
    const lidGeo = new THREE.BufferGeometry();
    lidGeo.setAttribute('position', new THREE.Float32BufferAttribute(lid, 3));
    const lidMesh = new THREE.Mesh(lidGeo, mat(`uniform float uBase; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, (position.y - uBase * ${n + 1}.0) * uIntro, position.z, 1.0); }`,
      `uniform float uBase; void main() { if (uBase < 0.004) discard; gl_FragColor = vec4(0.52, 0.46, 0.38, 1.0); }`, { side: THREE.DoubleSide, own: { uBase } }));
    lidMesh.frustumCulled = false;
    group.add(lidMesh);
    });

    // The label stems carry on down through each mountain, seen only in the gaps
    const stems = [];
    SITES.slice(0, 4).forEach((q, i) => {
      const top = ground(q.x, q.z);
      for (let y = CUTS[i][0]; y < top + 6.0; y += 0.055) stems.push(q.x, y, q.z, i, q.x, y + 0.028, q.z, i);
    });
    const stemGeo = new THREE.BufferGeometry();
    stemGeo.setAttribute('aS', new THREE.Float32BufferAttribute(stems, 4));
    stemGeo.setAttribute('position', new THREE.Float32BufferAttribute(stems.filter((_, i) => i % 4 !== 3), 3));
    const stemLines = new THREE.LineSegments(stemGeo, mat(`
      attribute vec4 aS; varying float vHide;
      void main() {
        vec4 L = liftOf(aS.w);
        float top = H(aS.xz), r = isle(aS.xz).y + 1.0, high = pickOf(L, r);
        float end = lifted(aS.xz, top) + high, from = cutsOf(aS.w).x;
        vHide = step(end - 0.05, position.y) + step(L.x, 0.10);
        float t = clamp((position.y - from) / max(end - from, 0.1), 0.0, 1.0);
        vec2 q = turn(aS.xz + leanOf(aS.w, high) * t, pickOf(uTwist, r) * t);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q.x, position.y, q.y, 1.0);
      }`, `varying float vHide; void main() { if (vHide > 0.01) discard; gl_FragColor = vec4(0.30, 0.27, 0.26, 1.0); }`));
    stemLines.frustumCulled = false;
    group.add(stemLines);

    // Pines in groves, kept off cliffs, fans and water
    const prof = [[0, 0.150], [0.022, 0.108], [0.012, 0.108], [0.033, 0.066], [0.016, 0.066], [0.042, 0.022], [0.008, 0.022], [0.008, 0]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    const spots = [];
    const grove = (x, z) => Math.sin(x * 3.1 + 1.0) * Math.cos(z * 2.7 - 0.6) + 0.6 * Math.sin(x * 5.3 - z * 4.1 + 2.0);
    for (let i = 0; i < 9000 && spots.length < (touch ? 420 : 900) * 3; i++) {
      const x = (rnd() - 0.5) * 4.9, z = (rnd() - 0.5) * 4.9;
      const nx = at(np, x, z, 4, 0) / 127.5 - 1, nz = at(np, x, z, 4, 1) / 127.5 - 1;
      const up = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz)), y = ground(x, z);
      if (at(edge, x, z) < 0.07 || up < 0.80 || y > 1.05 || y < 0.06) continue;
      if (at(mp, x, z, 4, 1) > 8 || at(mp, x, z, 4, 2) > 60) continue;
      if (grove(x, z) + (rnd() - 0.5) * 0.22 < 0.80) continue;
      spots.push(x, y - 0.004, z);
    }
    const treeGeo = new THREE.InstancedBufferGeometry().copy(new THREE.LatheGeometry(prof, 7));
    treeGeo.instanceCount = spots.length / 3;
    treeGeo.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spots), 3));
    const trees = new THREE.Mesh(treeGeo, mat(`
      attribute vec3 aSpot; uniform vec3 uPointer, uPuff; varying vec3 vP; varying float vY, vSh;
      void main() {
        float k = hash(aSpot.xz);
        vec3 l = position * (0.62 + 0.62 * k);
        // breeze in passing gusts, the pointer's wake, and the ripple shaking through
        float gust = 0.05 + 0.10 * smoothstep(0.45, 0.75, vnoise(aSpot.xz * 0.9 - vec2(uTime * 0.9, uTime * 0.25)));
        vec2 bendBy = vec2(sin(uTime * 2.6 + aSpot.x * 5.0 + aSpot.z * 3.0) * 0.6 + 0.8, 0.25) * gust;
        vec2 away = aSpot.xz - uPointer.xy;
        bendBy += normalize(away + 1e-4) * uPointer.z * exp(-dot(away, away) * 9.0) * 0.9;
        // a breath of air as the nearest mountain parts
        vec2 off_ = aSpot.xz - uPuff.xy;
        bendBy += normalize(off_ + 1e-4) * uPuff.z * exp(-dot(off_, off_) * 0.9) * 0.55;
        l.xz += bendBy * l.y;
        vec2 who = isle(aSpot.xz);
        float sl = min(slabOf(aSpot.y, who.x), who.y + 1.0);
        vec3 at = place(aSpot.xz, who.x, sl, sideOf(aSpot.xz, who.x, sl));
        vec3 root = vec3(at.x, lifted(aSpot.xz, aSpot.y) + at.y, at.z);
        vY = position.y; vP = root + l;
        vSh = texture2D(tShadow, toUv(aSpot.xz)).r;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x, vP.y * uIntro, vP.z, 1.0);
      }`, `
      varying vec3 vP; varying float vY, vSh;
      void main() {
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
        float lit = smoothstep(0.05, 0.45, dot(n, uSun)) * smoothstep(0.30, 0.55, vSh);
        vec3 c = mix(vec3(0.17, 0.26, 0.24), vec3(0.31, 0.43, 0.30), lit);
        if (vY < 0.021) c = vec3(0.30, 0.21, 0.22);
        gl_FragColor = vec4(c, 1.0);
      }`, { side: THREE.DoubleSide }));
    trees.frustumCulled = false;
    group.add(trees);

    // Clouds
    const clouds = [].map(([x, y, z, w, sd]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.5), new THREE.ShaderMaterial({
        uniforms: { uSeed: { value: sd } }, transparent: true, depthWrite: false,
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          varying vec2 vUv; uniform float uSeed;
          float h1(float n) { return fract(sin(n * 91.7 + uSeed * 13.1) * 43758.5453); }
          void main() {
            vec2 q = (vUv - 0.5) * vec2(2.2, 1.15);
            float d = 1.0;
            for (int i = 0; i < 9; i++) {
              float fi = float(i), t = fi / 8.0 - 0.5;
              vec2 c = vec2(t * 1.35 + (h1(fi) - 0.5) * 0.14, -0.16 + (1.0 - abs(t) * 1.7) * (0.10 + 0.20 * h1(fi + 9.0)));
              d = min(d, length(q - c) - (0.10 + 0.15 * h1(fi + 4.0) * (1.0 - abs(t) * 1.1)));
            }
            d = max(d, -0.20 + 0.025 * sin(q.x * 11.0 + uSeed * 2.0) - q.y);
            float aa = fwidth(d);
            float under = 1.0 - smoothstep(-0.01, 0.01, q.y + 0.03 - 0.07 * sin(q.x * 5.0 + uSeed) - 0.03 * sin(q.x * 13.0));
            vec3 col = mix(vec3(0.995, 0.985, 0.97), vec3(0.90, 0.87, 0.90), under);
            col = mix(col, vec3(0.45, 0.38, 0.45), 1.0 - smoothstep(aa, aa * 2.2, abs(d + aa)));
            gl_FragColor = vec4(col, 1.0 - smoothstep(-aa, 0.0, d));
          }`
      }));
      m.position.set(x, y, z);
      m.userData = { x, y };
      scene.add(m);
      return m;
    });

    // Outline pass: ink wherever depth breaks
    camera.near = 2; camera.far = 80; camera.updateProjectionMatrix();
    const rt = new THREE.WebGLRenderTarget(4, 4, { depthTexture: new THREE.DepthTexture(4, 4) });
    const post = { tColor: { value: rt.texture }, tDepth: { value: rt.depthTexture }, uTexel: { value: new THREE.Vector2() }, uPx: { value: 1 }, uPart: { value: 1 } };
    const inkPass = pass(new THREE.ShaderMaterial({
      uniforms: post, depthTest: false,
      vertexShader: `varying vec2 vUv; uniform float uPart; void main() { vUv = uv * uPart; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform vec2 uTexel; uniform float uPx;
        float lin(vec2 u) { float d = texture2D(tDepth, u).x * 2.0 - 1.0; return 320.0 / (82.0 - d * 78.0); }
        float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec2 u = vUv + (vec2(vn(vUv * 95.0), vn(vUv * 95.0 + 17.3)) - 0.5) * uTexel * 3.0;
          float r = (1.0 + 1.1 * vn(vUv * 30.0 + 4.0)) * uPx, d0 = lin(u);
          vec2 X = vec2(r, 0.0) * uTexel, Y = vec2(0.0, r) * uTexel;
          float sil = max(max(lin(u + X), lin(u - X)), max(lin(u + Y), lin(u - Y))) - d0;
          float edge = smoothstep(0.085, 0.187, sil);
          gl_FragColor = vec4(mix(texture2D(tColor, vUv).rgb, ${INK}, edge * 0.9), 1.0);
        }`
    }));

    // Edge smoothing (FXAA): blends along stair-stepped edges, leaves flat color alone
    const inked = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    const smooth = { tColor: { value: inked.texture }, uTexel: post.uTexel, uPart: post.uPart, ...LOOK.uniforms };
    const smoothPass = pass(new THREE.ShaderMaterial({
      uniforms: smooth, depthTest: false,
      vertexShader: `varying vec2 vUv; uniform float uPart; void main() { vUv = uv * uPart; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D tColor; uniform vec2 uTexel;
        ${LOOK.glsl}
        vec3 at(vec2 o) { return texture2D(tColor, vUv + o * uTexel).rgb; }
        float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
        void main() {
          vec3 m = at(vec2(0.0));
          float nw = lum(at(vec2(-1, -1))), ne = lum(at(vec2(1, -1))), sw = lum(at(vec2(-1, 1))), se = lum(at(vec2(1, 1))), mm = lum(m);
          float lo = min(mm, min(min(nw, ne), min(sw, se))), hi = max(mm, max(max(nw, ne), max(sw, se)));
          if (hi - lo < max(0.03, hi * 0.08)) { gl_FragColor = look(m); return; }
          vec2 dir = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se));
          float k = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((nw + ne + sw + se) * 0.03125, 0.0078));
          dir = clamp(dir * k, -8.0, 8.0);
          vec3 a = 0.5 * (at(dir * -0.16667) + at(dir * 0.16667));
          vec3 b = a * 0.5 + 0.25 * (at(dir * -0.5) + at(dir * 0.5));
          float lb = lum(b);
          gl_FragColor = look(lb < lo || lb > hi ? a : b);
        }`
    }));

    const lastSun = new THREE.Vector3(), priorSun = new THREE.Vector3(), size = new THREE.Vector2();
    let prior = [], shaded = [], scale = 1, last = 0, slow = 0, frames = -90;   // ignore the first moments while the page settles
    const pointer = new THREE.Vector2(9, 9);
    let tick = 99, span = 1, gustT = 0, glintAt = -1, wasActive = false;
    range.scale = () => scale;
    range.pointer = (x, z) => {
      const step = pointer.x < 8 ? Math.hypot(x - pointer.x, z - pointer.y) : 0;
      gustT = Math.min(1, gustT + step * 2.2);
      pointer.set(x, z);
    };
    range.render = (sun, time, intro) => {
      U.uOpen.value = state.open * state.fold; U.uApart.value = Math.max(state.open, ...state.part.map(p => p * 0.4)) * state.fold; U.uTwist.value.set(...state.twist); U.uPuff.value.set(state.puff[0], state.puff[1], state.puff[2] * state.puff[2]);
      state.puff[2] *= 0.95;
      uBase.value = state.base;
      lifts.forEach((L, i) => { U.uLift.value[i].set(...L); U.uHalf.value[i].set(...halves[i]); });
      SITES.forEach((q, i) => { U.uSite.value[i].w = gain[i]; });
      gustT *= 0.94;
      U.uPointer.value.set(pointer.x, pointer.y, gustT);
      U.uTime.value = time; U.uIntro.value = Math.max(intro, 0.001);
      U.uSun.value.copy(sun.dirLocal);
      renderer.setRenderTarget(movedRT);
      renderer.render(movedPass, flatCam);
      tick++;
      // what the shadows follow is the light and the pieces. Moving fast enough to see (under the hand, or while the land opens), every frame gets its own
      const pieces = lifts.flat().concat(halves.flat()), moved = from => pieces.reduce((n, v, i) => Math.max(n, Math.abs(v - (from[i] ?? 9))), 0);
      const quick = !state.hold && (priorSun.distanceToSquared(sun.dirLocal) > 2e-5 || moved(prior) > 0.0015), due = span === 1 || tick > 3;
      priorSun.copy(sun.dirLocal); prior = pieces;
      if (quick || (due && (lastSun.distanceToSquared(sun.dirLocal) > 1e-8 || moved(shaded) > 1e-4))) {
        span = quick ? 1 : 4;
        shaded = pieces;
        tick = 0;
        lastSun.copy(sun.dirLocal);
        shades.reverse();
        renderer.setRenderTarget(shades[1]);
        renderer.render(shadowPass, flatCam);
        glide.tWas.value = shades[0].texture; glide.tNow.value = shades[1].texture;
      }
      if (tick < span) {
        glide.uMix.value = (tick + 1) / span;
        renderer.setRenderTarget(shadowRT);
        renderer.render(glidePass, flatCam);
      }
      renderer.getDrawingBufferSize(size);
      // Draw a little smaller on machines that cannot keep up
      const now = performance.now(), dt = now - last;
      last = now;
      if (!SMALL && intro > 0.99 && dt < 250) { frames++; if (dt > 21) slow++; }
      if (frames >= 45) {
        if (slow > 15 && scale > 0.86) scale *= 0.93;
        frames = slow = 0;
      }
      const k = scale * (touch || SMALL ? 1 : (renderer.getPixelRatio() > 1.5 ? 1 : 2));
      const rw = Math.round(size.x * k), rh = Math.round(size.y * k);
      if (rt.width !== rw || rt.height !== rh) {
        rt.setSize(rw, rh);
        inked.setSize(rw, rh);
        post.uTexel.value.set(1 / rt.width, 1 / rt.height);
        post.uPx.value = SMALL ? 1 : Math.max(1, rh / window.innerHeight / 1.15);   // same line weight at any resolution
      }
      clouds.forEach((m, i) => {
        m.quaternion.copy(camera.quaternion);
        m.position.x = m.userData.x * (1 + 0.22 * ease(state.open)) + Math.sin(time * 0.12 + i * 2.1) * 0.28;
        m.position.y = m.userData.y + Math.sin(time * 0.21 + i) * 0.04 + ease(state.open) * (1.5 - i * 0.35);
      });
      const part = state.res, W = size.x / renderer.getPixelRatio(), H = size.y / renderer.getPixelRatio();
      if (!SMALL && (part !== post.uPart.value || rt.viewport.z !== rw * part)) {
        post.uPart.value = part; post.uPx.value = Math.max(1, rh * part / window.innerHeight / 1.15);
        rt.viewport.set(0, 0, rw * part, rh * part); inked.viewport.set(0, 0, rw * part, rh * part);
        renderer.setClearColor(0xF8F6F1); renderer.setViewport(0, H * (1 - part), W * part, H * part);
      }
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.setRenderTarget(inked);
      renderer.render(inkPass, flatCam);
      renderer.setRenderTarget(null);
      renderer.render(smoothPass, flatCam);
    };
  }

  // Make room above when a hovered mountain lifts apart
  const headroom = () => Math.max(...reachOf.map((r, i) => {
    let up = 0;
    for (let n = 0; n < r; n++) up += GAPS[i][n] ?? 0;
    return Math.max(0, tops[i] + up * PEEK - tops[1]) * state.part[i] * state.fold;
  }));
  // The lens narrows toward parallel and the view rises as the land opens
  const V = { from: null };
  function view(camera, group, THREE_) {
    const o = ease(Math.min(1, state.open / 0.6)) * state.fold, d = camera.position.length();
    const pitch = Math.asin(camera.position.y / d), rad = Math.PI / 180;
    const p = pitch + (Math.max(pitch, 31 * rad) - pitch) * o, fov = 42 + (20 - 42) * o, tall = camera.aspect < 0.8, room = headroom() * (1 - o), size = (tall ? 0.88 : 0.93) * (1 - (tall ? 0.12 : 0.175) * o);
    const far = d * Math.tan(21 * rad) / Math.tan(fov / 2 * rad) / size;
    V.from = camera.position.clone();
    camera.fov = fov; camera.updateProjectionMatrix();
    camera.position.set(0, Math.sin(p) * far, Math.cos(p) * far);
    camera.lookAt(0, 0, 0);
    camera.position.y += 0.20 + 1.22 * o + 0.46 * room;
    if (tall) camera.position.y -= 80 / window.innerHeight * 2 * d * Math.tan(21 * rad) / size;   // use the empty space under the headline
    camera.updateMatrixWorld();
    if (state.leave > 0 && state.meet) toward(camera, d, state.leave, state.meet);
  }
  // Leaving for the Work page: come down level with its peak, until that peak stands where the next page has it
  function toward(camera, d, t, to) {
    const mix = (a, b) => a + (b - a) * t, rad = Math.PI / 180, W = window.innerWidth, H = window.innerHeight;
    const p0 = Math.asin(camera.position.y / camera.position.length()), p = mix(p0, 24 * rad), fov = mix(camera.fov, 20);
    const tall = (tops[1] * Math.cos(p)) / to.h * H / 2;                       // half the view's height, in land units, that gives the peak its size
    const half0 = camera.position.length() * Math.tan(camera.fov / 2 * rad), half = half0 * Math.pow(tall / half0, t), far = half / Math.tan(fov / 2 * rad);
    const top = new THREE.Vector3(0, tops[1], 0), was = top.clone().project(camera);
    camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(0, Math.sin(p) * far, Math.cos(p) * far); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    const at = top.clone().project(camera), depth = -top.clone().applyMatrix4(camera.matrixWorldInverse).z, hh = depth * Math.tan(fov / 2 * rad);
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    camera.position.addScaledVector(right, (at.x - mix(was.x, to.x / W * 2 - 1)) * hh * camera.aspect).addScaledVector(up, (at.y - mix(was.y, 1 - to.y / H * 2)) * hh);
    camera.updateMatrixWorld();
  }
  // Where the middle of the land is on screen, and how many pixels one unit of it takes up there
  function pin(camera, group) {
    const W = window.innerWidth, H = window.innerHeight; group.updateMatrixWorld();
    const o = new THREE.Vector3().setFromMatrixPosition(group.matrixWorld), q = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).add(o); o.project(camera); q.project(camera);
    return { x: (o.x + 1) / 2 * W, y: (1 - o.y) / 2 * H, unit: (q.x - o.x) * W / 2 };
  }
  const dots = []; for (let x = -SIZE / 2; x < SIZE / 2; x += .085) for (let z = -SIZE / 2; z < SIZE / 2; z += .085) { if (at(edge, x, z) < 0) continue; const y = ground(x, z), [k, reach] = isleAt(x, z), s = Math.min(slabOf(y, k), reach + 1); dots.push([x, y, z, k, s]); }
  summits.forEach((q, i) => dots.push([q.x, ground(q.x, q.z), q.z, i, reachOf[i] + 1]));
  const skyline = (group, camera, W, H, bin) => { const tops = new Float32Array(Math.ceil(W / bin) + 1).fill(1e6), far = tops.far = new Float32Array(tops.length), e = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(group.matrixWorld).elements, put = (i, y, w) => { if (i >= 0 && i < tops.length && y < tops[i]) { tops[i] = y; far[i] = w; } };
    for (const [x0, y0, z0, k, s] of dots) { let x = x0, y = y0, z = z0; if (s > 1) { const q = SITES[k], L = lifts[k][s - 2], p = leaned(q, L), a = state.twist[s - 2], c = Math.cos(a), n = Math.sin(a), h = s < 4 ? CRACKS[k][s - 2] : null, m = h === null ? 0 : halves[k][s - 2] * ((x0 - q.x) * Math.cos(h) + (z0 - q.z) * Math.sin(h) >= 0 ? 1 : -1), u = p.x + x0 - q.x + m * Math.cos(h), v = p.z + z0 - q.z + m * Math.sin(h); x = u * c + v * n; y = y0 + L; z = -u * n + v * c; }
      const w = e[3] * x + e[7] * y + e[11] * z + e[15], X = ((e[0] * x + e[4] * y + e[8] * z + e[12]) / w + 1) / 2 * W, Y = (1 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / w) / 2 * H, i = Math.floor(X / bin); put(i, Y, w); put(i - 1, Y, w); put(i + 1, Y, w); }
    return tops; };
  const unview = (camera) => { if (V.from) camera.position.copy(V.from); };
  const range = { skyline, site: name => SITES.find(q => q.name === name), height, pick, anchor, follow, state, move: pose, view, unview, pin, build, render() {}, pointer() {} };
  return range;
}

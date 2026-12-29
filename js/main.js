// Bidnam Lee: the homepage's land, with a mountain for each page
//
// range-layers.js draws the land and knows its shape; this file is the hand on it: the sun, the turning,
// the pointer, the names over the mountains, and opening the land along its layers.
// The sun follows the visitor's local time. For checking: ?sun=13.5 (hours), ?rot=0.85 (radians), ?open=1.

import * as THREE from 'three';

// The land needs WebGL and its height maps. Without either, a still picture stands in and the links are ordinary links (transitions.js).
const lost = e => { window.landLost = true; document.body.classList.add('no-land'); throw e; };
const RANGE = await import('./range-layers.js').then(m => m.loadRange(THREE)).catch(lost);
RANGE.state.open = parseFloat(new URLSearchParams(window.location.search).get('open') || '0');

// Keep legacy (r128-era) color behavior: hex colors pass to the custom
// shader untransformed.
THREE.ColorManagement.enabled = false;

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Touch device detection (also drives quality tier)
const isTouchDevice = 'ontouchstart' in window;

const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xF8F6F1);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 4.0, 7.5);
camera.lookAt(0, 0, 0);

// Responsive camera and terrain positioning (continuous scaling)
let targetCameraY = 4.0;
let targetCameraZ = 7.5;
let targetTerrainOffsetY = 0;
let currentTerrainOffsetY = 0;
let openCameraY = 4.0, openCameraZ = 7.5, openTerrainOffsetY = 0;   // the same three for the land fully opened: they differ only on a short phone

function updateCameraTargetForViewport() {
  const width = window.innerWidth;

  // Define range: 320px (smallest mobile) to 1200px (comfortable desktop)
  const minWidth = 320;
  const maxWidth = 1200;

  // Clamp and normalize to 0-1 (0 = small screen, 1 = large screen)
  const t = Math.max(0, Math.min(1, (width - minWidth) / (maxWidth - minWidth)));

  // Lerp camera position: small screen pulls back, large screen closer
  targetCameraY = 6.0 + (4.0 - 6.0) * t;   // 6.0 → 4.0
  targetCameraZ = 13.0 + (7.5 - 13.0) * t; // 13.0 → 7.5

  // Push terrain down on smaller screens to make room for header
  targetTerrainOffsetY = -2.0 + (0 - (-2.0)) * t;  // -2.0 → 0 (more offset on mobile)

  // A phone. The land is seen from lower than on a desk (21 degrees above level, against about 29), so its summits stand up into open paper where their
  // names can be read, and since a land seen from lower is shallower top to bottom, it can be larger in the same room. Its place is worked out, not fitted
  // by eye: view() in range-layers.js stands the camera `far` from the middle, looking down by its pitch, and a point of the land Y up and Z toward the
  // viewer then falls where fall() says. The land is made as large as the room between the words and the arrows (and the screen's width) allows, and set
  // so the air above its names matches the air under its foot. Opened, its top pieces rise and the lens narrows, so that view is fitted again by itself.
  // The reach of the land in REST and OPEN was measured with work-page-studies/small-screens/camera/measure.mjs; check.mjs there fails if this stops holding.
  if (width < 480) {
    const H = window.innerHeight, box = q => document.querySelector(q)?.getBoundingClientRect();
    const ask = box('.ask'), words = ask && ask.bottom < H / 2 ? ask.bottom : (box('.header .headline')?.bottom || 110) + 6, arrows = box('.peak-nav-container'),   /* the question is at the foot on a phone (css/home.css); were it under the headline, the land's room would start under it */
    foot = (arrows?.height ? arrows.top : box('.hint-mobile')?.top || H - 70) - 6;
    const NAME = 64;   /* a name and its line stand 52px above a summit, and 12px of air */
    const rad = Math.PI / 180, T = Math.tan(21 * rad), T1 = Math.tan(10 * rad), SEEN = Math.tan(21 * rad), SIZE = 0.88, SIZE1 = 0.88 * 0.88;   /* the lens's half angle at rest and opened, the angle the land is seen from, and view()'s own margins */
    const REST = { top: [2.325, -0.35], foot: [-0.875, 2.6], side: [2.975, 0.5, -0.5] }, OPEN = { top: [4.325, -2], foot: [-0.85, 2.6], side: [2.925, 0.25, -0.5] };   /* what falls highest and lowest [Y, Z] and widest [X, Y, Z] over a whole turn */
    const fall = (v, [Y, Z]) => H / 2 - v.K * ((Y + v.o) * v.c - Z * v.s) / (v.far - (Y + v.o) * v.s - Z * v.c), wide = (v, [X, Y, Z]) => 2 * v.K * X / (v.far - (Y + v.o) * v.s - Z * v.c);
    const least = (ok, a, b) => { for (let n = 0; n < 24; n++) { const m = (a + b) / 2; if (ok(m)) b = m; else a = m; } return b; };   /* the least value from a to b that passes, for a test that fails below it */
    const fits = (v, L) => fall(v, L.foot) - fall(v, L.top) <= foot - words - NAME && wide(v, L.side) <= 0.94 * width, high = (v, L) => fall(v, L.top) + fall(v, L.foot) <= words + NAME + foot;   /* high: no lower than the middle of its room */
    // at rest, from d away and looking down by p: the land is set down (o) by whatever keeps it seen from the same angle
    const rest = (d, p) => { const far = d / SIZE, K = H / 2 / T, c = Math.cos(p), s = Math.sin(p); return { K, far, c, s, o: far * (s - c * SEEN), lift: 0.20 - 80 * far / K }; };
    const pitch = d => least(p => high(rest(d, p), REST), 0, 0.7), d = least(d => fits(rest(d, pitch(d)), REST), 9, 19), p = pitch(d), v = rest(d, p);
    // opened: view() turns the camera up to 31 degrees and narrows the lens to 20, so only how far back it stands and how low the land is set are left to choose
    const opened = (d, oy) => { const far = d * T / T1 / SIZE1, K = H / 2 / T1, q = Math.max(p, 31 * rad); return { K, far, c: Math.cos(q), s: Math.sin(q), o: oy - (1.42 - 80 / H * 2 * d * T / SIZE1) }; };
    const set = d => least(oy => high(opened(d, oy), OPEN), -9, 3), d1 = least(d => fits(opened(d, set(d)), OPEN), d, d / 0.62);
    targetCameraY = d * Math.sin(p); targetCameraZ = d * Math.cos(p); targetTerrainOffsetY = v.o + v.lift;
    openCameraY = d1 * Math.sin(p); openCameraZ = d1 * Math.cos(p); openTerrainOffsetY = set(d1);
  } else { openCameraY = targetCameraY; openCameraZ = targetCameraZ; openTerrainOffsetY = targetTerrainOffsetY; }
}

updateCameraTargetForViewport();
camera.position.set(0, targetCameraY, targetCameraZ); currentTerrainOffsetY = targetTerrainOffsetY;   // start where it will rest: easing in from the desktop view, a phone's land arrived too large and shrank
let restCameraY = targetCameraY, restCameraZ = targetCameraZ, restOffsetY = targetTerrainOffsetY, openLead = 0;
document.fonts?.ready.then(updateCameraTargetForViewport);   // the words settle a little once their own letters arrive

let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { lost(e); }
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

// The four mountains - Work in the center, the others around it
const mainPeaks = {
  about: { x: -1.5, z: -1.2, height: 1.4, radius: 0.65 },    // Back-left (larger radius)
  work: { x: 0.0, z: 0.0, height: 2.4, radius: 0.88 },        // Center (tallest)
  explorations: { x: 1.5, z: -1.0, height: 1.3, radius: 0.6 },    // Back-right
  contact: { x: -1.2, z: 1.4, height: 1.1, radius: 0.55 }    // Front-left
};

const peakNames = ['about', 'work', 'explorations', 'contact'];

const terrainSize = 5.0;
// This mesh is never drawn: it is what the pointer finds. The land you see comes from range-layers.js.
const segments = 48;
const geometry = new THREE.PlaneGeometry(terrainSize, terrainSize, segments, segments);
geometry.rotateX(-Math.PI / 2);

const positions = geometry.attributes.position.array;

// Where each point stands, so its height can be worked out again each frame
const baseXZ = new Float32Array(positions.length / 3 * 2);
for (let i = 0; i < positions.length; i += 3) {
  baseXZ[(i / 3) * 2] = positions[i];
  baseXZ[(i / 3) * 2 + 1] = positions[i + 2];
}

// Hover ripple state
const ripple = { active: false, x: 0, z: 0, radius: 0, fade: 0, startTime: 0 };

for (let i = 0; i < positions.length; i += 3) {
  positions[i + 1] = RANGE.height(positions[i], positions[i + 2]);
}

// Store target heights for intro animation, then reset to flat
const targetHeights = [];
for (let i = 0; i < positions.length; i += 3) {
  targetHeights.push(positions[i + 1]);  // Store target Y
  positions[i + 1] = 0;  // Start flat
}
geometry.attributes.position.needsUpdate = true;

// Intro animation state
let introProgress = 0;
const introDuration = prefersReducedMotion ? 0.001 : 1.8;  // seconds
const introStartTime = performance.now();
let introEased = 0, introComplete = false;
let labelsRevealed = false;

// ----- The sun -----
// Anchored to the visitor's local time, clamped to a dawn–dusk band so
// night visitors get long evening light rather than darkness.
// Dev override: ?sun=14.25 (hours).
const sunParams = new URLSearchParams(window.location.search);
const devSunHours = sunParams.has('sun') ? parseFloat(sunParams.get('sun')) : null;
const devRotation = sunParams.has('rot') ? parseFloat(sunParams.get('rot')) : null;

const sunState = {
  dirWorld: new THREE.Vector3(0.5, 1.0, 0.3).normalize(),
  dirLocal: new THREE.Vector3(0.5, 1.0, 0.3).normalize(),
  color: new THREE.Color(1, 1, 1),
  warmth: 0
};

const SUN_WARM = new THREE.Color(1.0, 0.80, 0.60);   // low-angle gold
const SUN_NEUTRAL = new THREE.Color(1.0, 0.985, 0.955);

function updateSun(t) {
  let hours;
  if (devSunHours != null) {
    hours = devSunHours;
  } else {
    const now = new Date();
    hours = now.getHours() + now.getMinutes() / 60;
  }

  // Map 5:30–18:30 onto the arc; clamp so night reads as late dusk
  const dayT = Math.max(0.05, Math.min(0.95, (hours - 5.5) / 13.0));

  // Azimuth sweeps east → west across the back of the scene, with a slow
  // drift so the light never fully stills
  const azimuth = (dayT - 0.5) * Math.PI * 1.15 + Math.sin(t * 0.03) * 0.1;

  // Elevation: low at the band edges, capped below ~47° at midday so
  // the relief never flattens under an overhead sun
  const elevAngle = 0.14 + Math.sin(dayT * Math.PI) * 0.68;  // radians

  const y = Math.sin(elevAngle);
  const r = Math.cos(elevAngle);
  const x = Math.sin(azimuth) * r;
  const z = Math.cos(azimuth) * r * 0.5 + 0.4;  // bias toward camera side

  // The layered land is drawn in light and shade, so around noon keep the sun to one
  // side: overhead light would flatten it. Never quite on the horizon either, where
  // every bump in the meadow throws a blot
  sunState.side ??= x < 0 ? -1 : 1;      // chosen once per visit, so it never hops across at midday
  const side = sunState.side, lean = Math.max(x * side, 0.62);
  sunState.dirWorld.set(side * lean, Math.max(0.30, Math.min(y, 0.56)), Math.min(z, 0.52)).normalize();

  // Warmth rises as the sun drops
  sunState.warmth = 1.0 - THREE.MathUtils.smoothstep(elevAngle, 0.32, 0.78);
  sunState.color.copy(SUN_NEUTRAL).lerp(SUN_WARM, sunState.warmth);
}
updateSun(0);

// Pick surface: raycast target only, never drawn
const terrain = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ visible: false }));

const terrainGroup = new THREE.Group();
terrainGroup.add(terrain);
RANGE.build({ renderer, scene, camera, group: terrainGroup, touch: isTouchDevice });
scene.add(terrainGroup);

const peakData = {};
Object.entries(mainPeaks).forEach(([name, peak]) => { peakData[name] = { ...peak, actualHeight: RANGE.height(peak.x, peak.z) }; });

// Interaction state
const mouse = { x: 0, y: 0 };
const baseRotation = { x: 0, y: devRotation ?? -0.35 };  // Start rotated 20° clockwise (?rot= overrides)
const mouseOffset = { x: 0, y: 0 };       // Subtle parallax from mouse
const currentRotation = { x: 0, y: 0 };
let isDragging = false;
let hasMouseMoved = false;  // Don't check hover until mouse actually moves
let dragStart = { x: 0, y: 0 };
let dragRotationStart = { x: 0, y: 0 };
let lastInteractionTime = Date.now();
let selectedPeakIndex = -1;

// Drag inertia — released momentum settles like mass
let spinVelocity = 0;
let lastDragY = 0;
let lastDragTime = 0;

const dragSensitivityX = isTouchDevice ? 0.009 : 0.0062;  // Looser on mobile
const dragSensitivityY = isTouchDevice ? 0.0055 : 0.0036;

// Initial faster auto-rotate (slows after first interaction)
let initialPhase = true;
const TURN_FRESH = -5.5, TURN_CALM = -3;   // degrees a second
let drift = 0, driftAt = 0;

// Track manual peak selection via arrows (prevents hover clearing)
let manualPeakSelection = false;

function onDragStart(clientX, clientY) {
  isDragging = true;
  dragStart = { x: clientX, y: clientY };
  dragRotationStart = { x: baseRotation.x, y: baseRotation.y };
  document.body.classList.add('dragging');
  lastInteractionTime = Date.now();
  manualPeakSelection = false;  // Clear manual selection when dragging
  spinVelocity = 0;
  lastDragY = baseRotation.y;
  lastDragTime = performance.now();
}

function onDragMove(clientX, clientY) {
  hasMouseMoved = true;
  mouse.x = (clientX / window.innerWidth) * 2 - 1;
  mouse.y = (clientY / window.innerHeight) * 2 - 1;

  if (!isDragging) {
    // Subtle parallax effect on top of base rotation
    mouseOffset.x = mouse.y * 0.06;
    mouseOffset.y = mouse.x * 0.08;
  } else {
    const deltaX = clientX - dragStart.x;
    const deltaY = clientY - dragStart.y;
    baseRotation.y = dragRotationStart.y + deltaX * dragSensitivityX;
    // Vertical rotation with ±20° constraint
    const verticalRotation = dragRotationStart.x + deltaY * dragSensitivityY;
    baseRotation.x = Math.max(-0.35, Math.min(0.35, verticalRotation));
    lastInteractionTime = Date.now();
    initialPhase = false;  // End initial fast rotation after first interaction

    // Track angular velocity for release inertia
    const nowT = performance.now();
    const dt = Math.max(1, nowT - lastDragTime);
    const v = (baseRotation.y - lastDragY) / dt * 16.7;  // per-frame velocity
    spinVelocity = spinVelocity * 0.7 + v * 0.3;
    lastDragY = baseRotation.y;
    lastDragTime = nowT;
  }
}

function onDragEnd() {
  isDragging = false;
  document.body.classList.remove('dragging');
  // Momentum carries only from a genuinely recent movement
  if (performance.now() - lastDragTime > 120) spinVelocity = 0;
}

document.addEventListener('mousedown', (e) => onDragStart(e.clientX, e.clientY));
document.addEventListener('mousemove', (e) => onDragMove(e.clientX, e.clientY));
document.addEventListener('mouseup', onDragEnd);
document.addEventListener('mouseleave', onDragEnd);

document.addEventListener('touchstart', (e) => {
  if (e.touches.length === 1) onDragStart(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (e.touches.length === 1) onDragMove(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: true });
document.addEventListener('touchend', onDragEnd);

const peakLabels = {};
document.querySelectorAll('.peak-label').forEach(el => {
  peakLabels[el.dataset.peak] = el;
});

const peakLines = {};
document.querySelectorAll('.peak-line').forEach(el => {
  peakLines[el.dataset.peak] = el;
});

// Mobile peak navigation arrows
const prevBtn = document.querySelector('.peak-nav-prev');
const nextBtn = document.querySelector('.peak-nav-next');
let mobilePeakIndex = -1;  // -1 = none selected

// Rotate terrain so selected peak faces the viewer
function rotateToPeak(peakName) {
  const peak = mainPeaks[peakName];
  if (!peak) return;

  // Calculate angle to rotate terrain so peak faces viewer (toward +z camera)
  const targetRotationY = -Math.atan2(peak.x, peak.z);
  baseRotation.y = targetRotationY;
}

// Left arrow → rotate counter-clockwise (increment through peaks)
prevBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  mobilePeakIndex = (mobilePeakIndex + 1) % peakNames.length;
  manualPeakSelection = true;
  const selectedPeak = peakNames[mobilePeakIndex];
  setHoveredPeak(selectedPeak);
  rotateToPeak(selectedPeak);
  lastInteractionTime = Date.now();
  initialPhase = false;
});

// Right arrow → rotate clockwise (decrement through peaks)
nextBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  if (mobilePeakIndex === -1) {
    mobilePeakIndex = peakNames.length - 1;  // Start at last
  } else {
    mobilePeakIndex = (mobilePeakIndex - 1 + peakNames.length) % peakNames.length;
  }
  manualPeakSelection = true;
  const selectedPeak = peakNames[mobilePeakIndex];
  setHoveredPeak(selectedPeak);
  rotateToPeak(selectedPeak);
  lastInteractionTime = Date.now();
  initialPhase = false;
});

// Make labels clickable on touch devices
if (isTouchDevice) {
  Object.entries(peakLabels).forEach(([name, el]) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      navigateToPeak(name);
    });
  });
}

const raycaster = new THREE.Raycaster();
let hoveredPeak = null;

function revealLabels() {
  labelsRevealed = true;
  document.querySelectorAll('.peak-label').forEach(el => {
    el.classList.add('visible');
  });
  document.querySelectorAll('.peak-line').forEach(el => {
    el.classList.add('visible');
  });
}

function updateLabelPositions() {
  // Ensure world matrix is up to date after rotation
  terrainGroup.updateMatrixWorld(true);

  // Collect peak screen data for z-sorting
  const peakScreenData = [];

  Object.entries(peakData).forEach(([name, peak]) => {
    const foot = RANGE.anchor(peak);
    const peakPos = new THREE.Vector3(foot.x, (foot.y ?? peak.actualHeight) + 0.05, foot.z);
    peakPos.applyMatrix4(terrainGroup.matrixWorld);

    const peakScreen = peakPos.clone().project(camera);
    const peakX = (peakScreen.x * 0.5 + 0.5) * window.innerWidth;
    const peakY = (-peakScreen.y * 0.5 + 0.5) * window.innerHeight;
    const depth = peakScreen.z;  // Depth for z-sorting (closer = smaller)

    peakScreenData.push({ name, peakX, peakY, depth, depth_: -peakPos.clone().applyMatrix4(camera.matrixWorldInverse).z });
  });

  // Sort by depth (further away = higher z value = lower z-index)
  peakScreenData.sort((a, b) => b.depth - a.depth);

  if (RANGE.state.hold) return;   // on the move, the names have gone
  layNames(peakScreenData).forEach(({ name, el, left, top, from, to, peakX, seen, soft }, index) => { const line = peakLines[name]; el.style.left = left + 'px'; el.style.top = top + 'px'; el.style.zIndex = 20 + index; el.style.setProperty('--soft', soft.toFixed(2)); el.style.filter = seen < 1 ? `opacity(${seen.toFixed(2)})` : ''; el.classList.toggle('out', seen < (1 + FAINT) / 2);
    if (line) { line.setAttribute('x1', peakX); line.setAttribute('y1', from); line.setAttribute('x2', peakX); line.setAttribute('y2', Math.max(from, to)); line.style.strokeOpacity = seen; line.style.setProperty('--soft', soft.toFixed(2)); line.style.filter = soft ? `drop-shadow(0 0 1px rgba(248,246,241,${soft.toFixed(2)})) drop-shadow(0 0 1px rgba(248,246,241,${soft.toFixed(2)}))` : ''; line.style.zIndex = 20 + index; } });
}

// ---- where each mountain's name stands
// A name is fixed straight above its own summit, on a line of one length, and moves only as its mountain moves. It never steps aside, stacks or slides.
// When two collide the one behind fades to a light trace (FAINT) until there is room. So does a name whose summit is hidden, or that would sit on the headline or on another mountain's tip. Pointing at a mountain brings its name back in full.
const FAINT = 0.35, nameTags = {}; let nameClock = 0, headBox = null, headFor = '';
// the words at the top of the page, line by line, which no name may run into
function headWords() { const now = window.innerWidth + '/' + document.fonts.status; if (headFor !== now) { const h = document.querySelector('.headline'); if (h) { const r = document.createRange(); r.selectNodeContents(h); headBox = []; for (const b of r.getClientRects()) { const l = headBox.find(q => Math.abs(q.bottom - b.bottom) < 8); if (l) { l.left = Math.min(l.left, b.left); l.right = Math.max(l.right, b.right); } else headBox.push({ left: b.left, right: b.right, top: b.top, bottom: b.bottom }); } const q = document.querySelector('.ask')?.getBoundingClientRect(); if (q) headBox.push({ left: q.left, right: q.right, top: q.top, bottom: q.bottom }); if (headBox[0]) headBox[0].top -= 40; headFor = now; } } return headBox; }
function layNames(list) {
  const W = window.innerWidth, H = window.innerHeight, HIGH = 28, LINE = 24, BIN = 5, now = performance.now(), dt = Math.min(0.05, (now - nameClock) / 1000), first = now - nameClock > 400; nameClock = now;
  // the top edge of the land as drawn this frame, in columns
  const sky = RANGE.skyline(terrainGroup, camera, W, H, BIN);
  const roof = (x, w) => { if (!sky) return 1e6; let y = 1e6; for (let i = Math.max(0, Math.floor((x - w / 2) / BIN)), e = Math.min(sky.length - 1, Math.floor((x + w / 2) / BIN)); i <= e; i++) if (sky[i] < y) y = sky[i]; return y; };
  const n = list.map(d => { const el = peakLabels[d.name], tag = nameTags[d.name] ??= { out: false, seen: 1, soft: 0 }; if (!tag.w || tag.at !== W) { const lit = el.classList.contains('active'); el.classList.remove('active'); tag.w = el.offsetWidth; if (tag.w && document.fonts.status === 'loaded') tag.at = W; if (lit) el.classList.add('active'); }
    const w = tag.w, half = w / 2 + 8; return { ...d, el, tag, w, x: Math.max(half, Math.min(W - half, d.peakX)), y: Math.max(6, d.peakY - LINE - HIGH), lit: el.classList.contains('active'), out: false }; });
  // it waits for a little more room before it comes back than it needed to stay, so a slow turn cannot flicker
  const more = a => a.tag.out ? 8 : 0, head = land.quiet ? [] : headWords();
  const hidden = a => { const i = Math.floor(a.peakX / BIN); return !!sky && i >= 0 && i < sky.length && sky[i] < a.peakY - (a.tag.gone ? 1 : 4) && sky.far[i] < a.depth_ - .3; };
  const over = (a, b) => a.y < b.peakY + 8 && a.y + HIGH > b.y + HIGH - 4 && Math.abs(a.x - b.peakX) < a.w / 2 + 4 + more(a);
  for (const a of n) a.tag.gone = hidden(a);
  for (const a of n) if (!a.lit) a.out = a.tag.gone || !!head?.some(l => a.x - a.w / 2 < l.right + 14 + more(a) && a.x + a.w / 2 > l.left - 14 && a.y < l.bottom && a.y + HIGH > l.top);
  for (let round = 0; round < 4; round++) { let gone = null; const here = n.filter(a => !a.out);
    for (const a of here) for (const b of here) { if (a === b || gone) continue;
      if (over(a, b)) gone = a.lit ? b : a;   // a sits on the line or the tip of b
      else if (a.depth_ > b.depth_ && Math.abs(a.y - b.y) < HIGH - 5 && Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 8 + Math.max(more(a), more(b))) gone = a.lit ? b : a; }
    if (!gone) break; gone.out = true; }
  for (const a of n) { const g = a.tag, f = first ? 1 : 1 - Math.exp(-dt * 8); g.out = a.out; a.left = a.x; a.top = a.y; a.from = a.y + HIGH; a.to = a.peakY;
    const to = a.out ? FAINT : 1; g.seen += (to - g.seen) * f; if (Math.abs(g.seen - to) < .01) g.seen = to; a.seen = g.seen;
    g.land = roof(a.x, a.w + 6) < a.y + HIGH + (g.land ? 5 : 0); g.soft += ((g.land ? 1 : 0) - g.soft) * f; a.soft = g.soft < .01 ? 0 : g.soft; }
  return n;
}

let named = null;
function nameUnder() {
  if (isTouchDevice) return null;
  const mx = (mouse.x + 1) / 2 * innerWidth, my = (mouse.y + 1) / 2 * innerHeight;
  const over = (el, foot) => { const w = el.offsetWidth / 2 + 8, x = parseFloat(el.style.left), y = parseFloat(el.style.top); return Math.abs(mx - x) <= w && my >= y - 6 && my <= Math.max(y + el.offsetHeight, foot || 0) + 5; };
  if (named && (Math.hypot(mx - named.x, my - named.y) < 5 || over(peakLabels[named.name], named.foot))) { if (over(peakLabels[named.name], named.foot)) { named.x = mx; named.y = my; } return named.name; }
  let best = null;
  Object.entries(peakLabels).forEach(([name, el]) => { if (el.classList.contains('visible') && over(el) && (!best || +el.style.zIndex > +peakLabels[best].style.zIndex)) best = name; });
  named = best && { name: best, foot: parseFloat(peakLabels[best].style.top) + peakLabels[best].offsetHeight, x: mx, y: my };
  return best;
}

function checkPeakHover() {
  // Skip hover check on touch devices with manual peak selection
  if (isDragging || !introComplete || !hasMouseMoved || manualPeakSelection) return;

  const word = nameUnder();
  if (word) { if (hoveredPeak !== word) { setHoveredPeak(word); selectedPeakIndex = peakNames.indexOf(word); } document.body.style.cursor = 'pointer'; return; }

  // Note: mouse.y needs to be negated for Three.js coordinate system
  raycaster.setFromCamera({ x: mouse.x, y: -mouse.y }, camera);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12);   // opened pieces rise well past the resting land
  const intersects = raycaster.intersectObject(terrain);

  if (intersects.length > 0) {
    // Transform intersection point from world space to local space
    const worldPoint = intersects[0].point.clone();
    const localPoint = worldPoint.clone();
    terrainGroup.worldToLocal(localPoint);
    RANGE.pointer(localPoint.x, localPoint.z);

    let closestPeak = null;
    let closestDist = Infinity;

    Object.entries(mainPeaks).forEach(([name, peak]) => {
      const foot = localPoint.y > 1 ? RANGE.anchor(peak) : peak;
      const dx = localPoint.x - foot.x;
      const dz = localPoint.z - foot.z;
      const dist = Math.max(Math.abs(dx), Math.abs(dz));

      // Expanded radius + height check for better detection with jittered geometry
      const expandedRadius = peak.radius * 1.4;
      const isElevated = localPoint.y > 0.3;

      if (dist < expandedRadius && isElevated && dist < closestDist) {
        closestDist = dist;
        closestPeak = name;
      }
    });

    if (closestPeak) {
      if (hoveredPeak !== closestPeak) {
        setHoveredPeak(closestPeak);
        selectedPeakIndex = peakNames.indexOf(closestPeak);
      }
      document.body.style.cursor = 'pointer';
    } else {
      clearHover();
    }
  } else {
    clearHover();
  }
}

function setHoveredPeak(peakName) {
  const isNew = hoveredPeak !== peakName;
  hoveredPeak = peakName;
  const peak = peakData[peakName];

  if (isNew && introComplete) {
    ripple.active = true;
    ripple.x = peak.x;
    ripple.z = peak.z;
    ripple.radius = 0.15;
    ripple.fade = 1.0;
    ripple.startTime = performance.now();
  }

  Object.entries(peakLabels).forEach(([name, el]) => {
    el.classList.toggle('active', name === peakName);
  });
  Object.entries(peakLines).forEach(([name, el]) => {
    el.classList.toggle('active', name === peakName);
  });
  document.querySelectorAll('.nav-label').forEach(el => {
    el.classList.toggle('active', el.dataset.peak === peakName);
  });
}

function clearHover() {
  if (hoveredPeak) {
    hoveredPeak = null;
    Object.values(peakLabels).forEach(el => el.classList.remove('active'));
    Object.values(peakLines).forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-label').forEach(el => el.classList.remove('active'));
  }
  if (!isDragging) document.body.style.cursor = 'grab';
}

document.querySelectorAll('.nav-label').forEach(btn => {
  btn.addEventListener('click', () => {
    const peakName = btn.dataset.peak;
    navigateToPeak(peakName);
  });
  btn.addEventListener('mouseenter', () => {
    const peakName = btn.dataset.peak;
    setHoveredPeak(peakName);
    selectedPeakIndex = peakNames.indexOf(peakName);
  });
  btn.addEventListener('mouseleave', () => {
    clearHover();
  });
});

// Click on peaks for navigation
function onPeakClick(e) {
  if (isDragging || (!isTouchDevice && Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y) > 6)) return;
  if (hoveredPeak && hasMouseMoved && !isTouchDevice && !e.target.closest?.('a, button, #why')) return navigateToPeak(hoveredPeak);

  const clickMouse = {
    x: (e.clientX / window.innerWidth) * 2 - 1,
    y: -(e.clientY / window.innerHeight) * 2 + 1
  };

  raycaster.setFromCamera(clickMouse, camera);
  const intersects = raycaster.intersectObject(terrain);

  if (intersects.length > 0) {
    const worldPoint = intersects[0].point.clone();
    const localPoint = worldPoint.clone();
    terrainGroup.worldToLocal(localPoint);

    let clickedPeak = null;
    let closestDist = Infinity;

    Object.entries(mainPeaks).forEach(([name, peak]) => {
      const dx = localPoint.x - peak.x;
      const dz = localPoint.z - peak.z;
      const dist = Math.max(Math.abs(dx), Math.abs(dz));
      const expandedRadius = peak.radius * 1.4;
      const isElevated = localPoint.y > 0.3;

      if (dist < expandedRadius && isElevated && dist < closestDist) {
        closestDist = dist;
        clickedPeak = name;
      }
    });

    if (clickedPeak) {
      navigateToPeak(clickedPeak);
    }
  }
}

document.addEventListener('click', onPeakClick);

// ---- Opening the land ----
// Scroll down, or swipe up on a phone, to part the layers; the reverse closes
// them. Let go past a third of the way and the move finishes by itself.
const opening = { goal: 0, held: false, dir: 1, timer: 0, last: 0 };
function nudgeOpen(amount) {
  if (!introComplete) return;
  opening.held = true; RANGE.state.show = 0;
  opening.dir = Math.sign(amount) || opening.dir;
  opening.goal = Math.max(0, Math.min(1, opening.goal + amount));
  lastInteractionTime = Date.now();
}
function releaseOpen() {
  if (!opening.held) return;
  opening.held = false;
  opening.goal = opening.dir > 0 ? (opening.goal > 0.35 ? 1 : 0) : (opening.goal < 0.65 ? 0 : 1);
}
function stepOpen() {
  const now = performance.now(), dt = Math.min(50, now - opening.last) / 1000;
  opening.last = now;
  const s = RANGE.state, gap = opening.goal - s.open;
  if (prefersReducedMotion) s.open = opening.held ? s.open : opening.goal;
  else if (opening.held) s.open += gap * 0.22;
  else if (gap) s.open += Math.sign(gap) * Math.min(Math.abs(gap), dt / (gap > 0 ? 1.1 : 0.8));
  opening.hint(opening.goal > 0.5);
}
{
  opening.goal = RANGE.state.open;
  window.addEventListener('wheel', (e) => {
    if (land.quiet || e.ctrlKey) return;
    const px = e.deltaY * (e.deltaMode === 1 ? 18 : 1);
    nudgeOpen(Math.max(-0.16, Math.min(0.16, px / 620)));
    clearTimeout(opening.timer);
    opening.timer = setTimeout(releaseOpen, 140);
  }, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { opening.held = false; opening.goal = 0; }
  });
  let from = null, axis = null, start = 0;
  document.addEventListener('touchstart', (e) => {
    axis = null; start = opening.goal;
    from = e.touches.length === 1 && !land.quiet ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!from) return;
    const dx = e.touches[0].clientX - from.x, dy = from.y - e.touches[0].clientY;
    if (!axis && Math.hypot(dx, dy) > 10) axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
    if (axis === 'y') {
      baseRotation.y = dragRotationStart.y; spinVelocity = 0;
      hasMouseMoved = false; clearHover();   // a swipe is not a hover
      nudgeOpen(Math.max(0, Math.min(1, start + dy / 260)) - opening.goal);
    }
    baseRotation.x = dragRotationStart.x;   // up and down opens the land on touch, so it no longer tilts it
  }, { passive: true });
  document.addEventListener('touchend', releaseOpen);
  const hints = [document.querySelector('.hint-desktop'), document.querySelector('.hint-mobile')];
  let told = null;
  opening.hint = (open) => {
    if (open === told) return;
    const first = told === null; told = open;
    const say = () => { hints[0].textContent = `Click a peak to explore, drag to turn, or scroll ${told ? 'up to close' : 'to open'}`; hints[1].textContent = `Tap a peak to explore, or swipe ${told ? 'down to close' : 'up to open'}`; };
    if (first) return say();
    hints.forEach(h => h.classList.add('changing')); clearTimeout(opening.words); opening.words = setTimeout(() => { say(); hints.forEach(h => h.classList.remove('changing')); }, 240);
  };
  opening.hint(false);
}

let time = prefersReducedMotion ? 3.0 : 0;  // frozen at a good breathing pose
const idleThreshold = 3000;
const invQuat = new THREE.Quaternion();

const land = window.land = { state: RANGE.state, rest() { hasMouseMoved = false; clearHover(); }, opening, level: 0, spin: 0,
  front(name) { const a = RANGE.anchor(peakData[name]); return Math.atan2(-a.x, a.z); },   // the angle that turns a mountain to face you
  summit(name) { const a = RANGE.anchor(peakData[name]), p = new THREE.Vector3(a.x, a.y, a.z).applyMatrix4(terrainGroup.matrixWorld).project(camera); return { x: (p.x + 1) / 2 * window.innerWidth, y: (1 - p.y) / 2 * window.innerHeight }; },
  face(a) { baseRotation.y = a - mouseOffset.y; currentRotation.y = a; spinVelocity = 0; } };
function animate() {
  requestAnimationFrame(animate);
  if (land.away) return;   // nothing to draw while the Work page is up
  if (window.innerWidth < 480 && !(++looked % 30) && !RANGE.state.hold && !/\b(reading|leaving|coming)\b/.test(document.body.className) && roomNow() !== roomFitted) fitScreen();   // see roomNow

  if (!prefersReducedMotion) time += 0.01;

  // Intro animation: terrain grows from flat
  if (!introComplete) {
    const elapsed = (performance.now() - introStartTime) / 1000;
    introProgress = Math.min(elapsed / introDuration, 1);

    // Ease-out curve for natural deceleration
    introEased = 1 - Math.pow(1 - introProgress, 3);

    const positions = geometry.attributes.position.array;
    for (let i = 0; i < positions.length; i += 3) {
      const targetY = targetHeights[i / 3];
      positions[i + 1] = targetY * introEased;
    }
    geometry.attributes.position.needsUpdate = true;

    // Show labels at 80%
    if (introProgress >= 0.8 && !labelsRevealed) {
      revealLabels();
    }

    if (introProgress >= 1) {
      introComplete = true;
    }
  } else if (!prefersReducedMotion) {
    // Post-intro dynamic effects
    if (ripple.active) {
      const dt = (performance.now() - ripple.startTime) / 1000;
      ripple.radius = 0.15 + dt * 0.75;
      ripple.fade = Math.max(0, 1 - dt / 2.2);
      if (ripple.fade <= 0) ripple.active = false;
    }
    RANGE.move(time, hoveredPeak, ripple);
    const pos = geometry.attributes.position.array;
    if (!RANGE.state.hold) for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) {
      const x = baseXZ[j], z = baseXZ[j + 1];
      pos[i] = x; pos[i + 2] = z;
      pos[i + 1] = RANGE.pick(x, z);
    }
    geometry.attributes.position.needsUpdate = true;

    Object.entries(mainPeaks).forEach(([name, peak]) => {
      peakData[name].actualHeight = RANGE.height(peak.x, peak.z);
    });
  }

  // The sun: local-time position, warm at low angles. The terrain
  // rotates under a world-fixed sun, so light and shadows hold their
  // bearing while you drag.
  updateSun(time);
  invQuat.copy(terrainGroup.quaternion).invert();
  sunState.dirLocal.copy(sunState.dirWorld).applyQuaternion(invQuat);
  terrainGroup.updateMatrixWorld();

  // Released drag momentum settles with damping
  if (!isDragging && Math.abs(spinVelocity) > 0.00006) {
    baseRotation.y += spinVelocity;
    spinVelocity *= 0.88;
  }

  const timeSinceInteraction = Date.now() - lastInteractionTime, tick = performance.now(), dt = Math.min(.05, (tick - driftAt) / 1000); driftAt = tick;
  if (isDragging) drift = 0;
  if (!prefersReducedMotion && timeSinceInteraction > idleThreshold && !isDragging) {
    // Observer's drift, not a turntable: speed swells and eases, and the
    // viewpoint breathes vertically a little
    const turn = (initialPhase && !land.quiet ? TURN_FRESH : TURN_CALM) * (1 + 0.2 * Math.sin(time * 0.05));
    drift += (turn - drift) * (1 - Math.exp(-dt / .6)); baseRotation.y += drift * Math.PI / 180 * dt;
    const sway = 0.03 * Math.sin(time * 0.04);
    baseRotation.x += (sway - baseRotation.x) * 0.002;
  }

  // Combine base rotation (from drag) with mouse parallax offset
  const targetX = baseRotation.x + mouseOffset.x;
  const targetY = baseRotation.y + mouseOffset.y;

  // Light in the hand: near-direct tracking under the finger, soft
  // settle once released
  const rotationEase = isDragging ? 0.35 : 0.08;
  currentRotation.x += (targetX - currentRotation.x) * rotationEase;
  currentRotation.y += (targetY - currentRotation.y) * rotationEase;

  // on its way to the header or back it turns as it goes, and comes level
  terrainGroup.rotation.x = currentRotation.x * (1 - land.level) + (land.lean || 0) * land.level;
  terrainGroup.rotation.y = land.angle = land.turn ? land.turn(currentRotation.y) : currentRotation.y + land.spin;

  // Smooth camera position interpolation, with a slow dolly breath
  const dolly = prefersReducedMotion ? 0 : Math.sin(time * 0.045) * 0.18;
  const opened = Math.min(1, (RANGE.state.open || 0) / 0.6);   // view() in range-layers.js has its lens fully opened by 0.6, so the opened framing is there by then too: arriving later, the top name rose into the words on the way
  openLead += (opened * opened * (3 - 2 * opened) - openLead) * 0.2;   // the opened framing keeps close step with the pieces: easing far behind them, the top name ran up into the words first
  const lead = openLead;
  restCameraY += (targetCameraY - restCameraY) * 0.05; camera.position.y = restCameraY + (openCameraY - targetCameraY) * lead;
  restCameraZ += (targetCameraZ + dolly - restCameraZ) * 0.05; camera.position.z = restCameraZ + (openCameraZ - targetCameraZ) * lead;

  // Smooth terrain offset interpolation (pushes terrain down on small screens)
  restOffsetY += (targetTerrainOffsetY - restOffsetY) * 0.05; currentTerrainOffsetY = restOffsetY + (openTerrainOffsetY - targetTerrainOffsetY) * lead;

  // Combine gentle float animation with responsive offset
  const float = prefersReducedMotion ? 0 : Math.sin(time * 0.4) * 0.06;
  terrainGroup.position.y = (float + currentTerrainOffsetY) * (1 - (land.steady || 0));

  if (prefersReducedMotion) {
    RANGE.move(0, hoveredPeak);
    Object.values(peakData).forEach(p => { p.actualHeight = RANGE.height(p.x, p.z); });
    // hit areas have to follow the pieces here too, whenever the land opens or closes
    const pose = RANGE.state.open + ':' + RANGE.state.part.map(v => v.toFixed(2));
    if (introComplete && pose !== opening.picked) {
      opening.picked = pose;
      const pos = geometry.attributes.position.array;
      for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) pos[i + 1] = RANGE.pick(baseXZ[j], baseXZ[j + 1]);
      geometry.attributes.position.needsUpdate = true;
    }
  }
  RANGE.follow(terrainGroup.rotation.y);
  stepOpen();
  RANGE.view(camera);
  land.pin = RANGE.pin(camera, terrainGroup);
  { const a = RANGE.anchor(peakData.explorations), p = new THREE.Vector3(a.x, a.y, a.z).applyMatrix4(terrainGroup.matrixWorld).project(camera); land.tip = { x: (p.x + 1) / 2 * window.innerWidth, y: (1 - p.y) / 2 * window.innerHeight }; }
  land.lens?.(camera);
  land.reading?.(camera);
  updateLabelPositions();
  checkPeakHover();

  RANGE.render(sunState, time, introEased, ripple);
  RANGE.unview(camera);
  land.settle?.();   // put it where it belongs on the page, in step with what was just drawn
}

// What the land's place on a phone was worked out from. A phone's browser can go on moving its bars, and the arrows that sit above the lower one, after it has
// reported the screen's size, with no further word about it (Chrome on an iPhone left the land sitting on the arrows). So the frame loop looks again now and then.
const roomNow = () => window.innerWidth + ' ' + window.innerHeight + ' ' + Math.round(document.querySelector('.header .headline')?.getBoundingClientRect().bottom || 0) + ' ' + Math.round(document.querySelector('.peak-nav-container')?.getBoundingClientRect().top || 0);
let roomFitted = '', looked = 0;
function fitScreen() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateCameraTargetForViewport();
  roomFitted = roomNow();
}
window.addEventListener('resize', fitScreen);
window.visualViewport?.addEventListener('resize', fitScreen);

animate();


// A mountain, or its name, opens its page (transitions.js)
function navigateToPeak(peakName) { window.leaveFor?.(peakName); }

// Reload page when restored from bfcache (back button) to ensure terrain initializes
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    window.location.reload();
  }
});

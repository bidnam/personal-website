// The homepage's land as it looks from up here: the same drawing in the same light, standing at the foot of the stem.
// The Explorations summit is pinned to one spot on the page. The land swings slowly round it, a little each way, so the stem never moves.
import * as THREE from 'three';
import { loadRange } from './range-layers.js';
export const LEAN = .13, ANGLE = -.35, SWING = .30, LAP = 46;   // radians, radians, radians, seconds for there and back
export async function land(canvas, box) {
  THREE.ColorManagement.enabled = false; const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = 'ontouchstart' in window, range = await loadRange(THREE, true);
  const r = new THREE.WebGLRenderer({ canvas, antialias: false }), scene = new THREE.Scene(), group = new THREE.Group(), cam = new THREE.PerspectiveCamera(42, box.w / box.h, .1, 1000), dpr = Math.min(3, devicePixelRatio);
  r.setPixelRatio(dpr * (dpr > 1.5 ? 1.5 : 2)); r.setSize(box.w, box.h, false); scene.background = new THREE.Color(0xF8F6F1); scene.add(group); range.build({ renderer: r, scene, camera: cam, group, touch });
  const sun = { dirWorld: new THREE.Vector3(), dirLocal: new THREE.Vector3() }, back = new THREE.Quaternion(), hour = parseFloat(new URLSearchParams(location.search).get('sun')); let side = 0;
  // the visitor's own time of day, worked out as the homepage does it
  function light() { const now = new Date(), t = Math.max(.05, Math.min(.95, ((hour || now.getHours() + now.getMinutes() / 60) - 5.5) / 13)), az = (t - .5) * Math.PI * 1.15, up = .14 + Math.sin(t * Math.PI) * .68, x = Math.sin(az) * Math.cos(up), z = Math.cos(az) * Math.cos(up) * .5 + .4, len = Math.hypot(x, Math.sin(up), z);
    side ||= x < 0 ? -1 : 1; sun.dirWorld.set(x, Math.sin(up), z).divideScalar(len); const d = sun.dirWorld; d.set(side * Math.max(x * side, .62), Math.max(.30, Math.min(Math.sin(up), .56)), Math.min(z, .52)).normalize(); }
  const wide = () => Math.max(0, Math.min(1, (innerWidth - 320) / 880)), o = new THREE.Vector3(), q = new THREE.Vector3(), tip = new THREE.Vector3(), fit = new THREE.Matrix4();
  const me = { angle: ANGLE, shown: false, draw, pin: null };
  function draw() { light(); group.rotation.set(LEAN, me.angle, 0); group.updateMatrixWorld(); sun.dirLocal.copy(sun.dirWorld).applyQuaternion(back.copy(group.quaternion).invert());
    const t = wide(); cam.position.set(0, 6 - 2 * t, 13 - 5.5 * t); range.move(0, null); range.view(cam);
    // the size comes from the middle of the land, the place from its Explorations summit
    o.set(0, 0, 0).project(cam); q.setFromMatrixColumn(cam.matrixWorld, 0).project(cam); const s = box.unit / ((q.x - o.x) * box.w / 2), a = range.anchor(range.site('explorations')); tip.set(a.x, a.y, a.z).applyMatrix4(group.matrixWorld).project(cam);
    const X = box.x / box.w * 2 - 1 - tip.x * s, sy = s * 1, Y = 1 - box.y / box.h * 2 - tip.y * sy;
    fit.set(s, 0, 0, X, 0, sy, 0, Y, 0, 0, 1, 0, 0, 0, 0, 1); cam.projectionMatrix.premultiply(fit); range.render(sun, 0, 1); range.unview(cam);
    me.pin = { x: (o.x * s + X + 1) / 2 * box.w, y: (1 - o.y * sy - Y) / 2 * box.h, unit: box.unit }; }
  let last = 0, skip = false, turn = 0; me.settle = angle => { angle = ANGLE + Math.atan2(Math.sin(angle - ANGLE), Math.cos(angle - ANGLE));   // the land may have been round many times before it came here
    turn = Math.asin(Math.max(-1, Math.min(1, (angle - ANGLE) / SWING))); me.angle = angle; };
  function tick(t) { requestAnimationFrame(tick); const dt = Math.min(.06, (t - last) / 1000); if (!me.shown || calm.matches || document.hidden) { last = t; me.pace = 0; return; } if (skip = !skip) return; last = t;
    me.pace = Math.min(1, (me.pace || 0) + dt / 3); turn += me.pace * dt * Math.PI * 2 / LAP; me.angle = ANGLE + SWING * Math.sin(turn); draw(); }
  draw(); requestAnimationFrame(tick); return me;
}

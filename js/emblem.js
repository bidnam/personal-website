// The homepage's land, small, in the header of an inner page: the same drawing in the same light, turning slowly.
// PIN (motion.js) says where its middle sits in the 100 by 65 link and how big it is, so the homepage can bring its own land to exactly the same spot.
import * as THREE from 'three';
import { loadRange } from './range-layers.js';
import { ease, PIN } from './motion.js';
const IDLE = -.075;            // radians a second: about a minute and a half for a turn
const BOX = { x: -6, y: -8, w: 112, h: 80 };
export async function emblem(canvas) {
  THREE.ColorManagement.enabled = false; const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = 'ontouchstart' in window, range = await loadRange(THREE, true);
  const r = new THREE.WebGLRenderer({ canvas, antialias: false }), scene = new THREE.Scene(), group = new THREE.Group(), cam = new THREE.PerspectiveCamera(42, BOX.w / BOX.h, .1, 1000), dpr = Math.min(3, devicePixelRatio);
  r.setPixelRatio(dpr * (dpr > 2 ? 1.4 : 2)); r.setSize(BOX.w, BOX.h, false); scene.background = new THREE.Color(0xF8F6F1); scene.add(group); range.build({ renderer: r, scene, camera: cam, group, touch });
  Object.assign(canvas.style, { position: 'absolute', left: BOX.x + 'px', top: BOX.y + 'px', width: BOX.w + 'px', height: BOX.h + 'px' });
  const sun = { dirWorld: new THREE.Vector3(), dirLocal: new THREE.Vector3() }, back = new THREE.Quaternion(), hour = parseFloat(new URLSearchParams(location.search).get('sun')); let side = 0;
  // the visitor's own time of day, worked out as the homepage does it
  function light() { const now = new Date(), t = Math.max(.05, Math.min(.95, ((hour || now.getHours() + now.getMinutes() / 60) - 5.5) / 13)), az = (t - .5) * Math.PI * 1.15, up = .14 + Math.sin(t * Math.PI) * .68, x = Math.sin(az) * Math.cos(up), z = Math.cos(az) * Math.cos(up) * .5 + .4, len = Math.hypot(x, Math.sin(up), z);
    side ||= x < 0 ? -1 : 1; sun.dirWorld.set(x, Math.sin(up), z).divideScalar(len); const d = sun.dirWorld; d.set(side * Math.max(x * side, .62), Math.max(.30, Math.min(Math.sin(up), .56)), Math.min(z, .52)).normalize(); }
  const wide = () => Math.max(0, Math.min(1, (innerWidth - 320) / 880)), o = new THREE.Vector3(), q = new THREE.Vector3(), right = new THREE.Vector3(), fit = new THREE.Matrix4();
  const me = { angle: -.35, speed: 0, shown: false, draw };
  function draw() { light(); group.rotation.y = me.angle; group.updateMatrixWorld(); sun.dirLocal.copy(sun.dirWorld).applyQuaternion(back.copy(group.quaternion).invert());
    const t = wide(); cam.position.set(0, 6 - 2 * t, 13 - 5.5 * t); range.move(0, null); range.view(cam);
    // put the middle of the land on the pin, at the pin's size
    o.set(0, 0, 0).project(cam); right.setFromMatrixColumn(cam.matrixWorld, 0); q.copy(right).project(cam); const s = PIN.unit / ((q.x - o.x) * BOX.w / 2), X = ((PIN.x - BOX.x) / BOX.w) * 2 - 1, Y = 1 - ((PIN.y - BOX.y) / BOX.h) * 2;
    fit.set(s, 0, 0, X - o.x * s, 0, s, 0, Y - o.y * s, 0, 0, 1, 0, 0, 0, 0, 1); cam.projectionMatrix.premultiply(fit); range.render(sun, 0, 1); range.unview(cam); }
  let last = 0, skip = false; function tick(t) { requestAnimationFrame(tick); if (!me.shown || calm.matches || document.hidden) { last = t; return; } if (skip = !skip) return; const dt = Math.min(.06, (t - last) / 1000); last = t; me.speed = ease(me.speed, IDLE, dt, .9); me.angle += me.speed * dt; draw(); }
  draw(); requestAnimationFrame(tick); return me;
}

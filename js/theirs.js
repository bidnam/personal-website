// The other land: drawn by the same hand as the homepage's, from its own maps (build_theirs.py), in its own colors.
// It turns slowly under its highest summit, which stays over one spot. Touched, it parts along its layers as the homepage's mountains do, and `rise` says how far the summit has gone up.
// `known` runs from 0 to 1: pale at first, then its color spreads out from that summit.
import * as THREE from 'three';
import { loadRange } from './range-layers.js';
const TURN = -.05, LEAN = -.04;   // radians a second, radians
const uniforms = { uKnown: { value: 0 }, uTip: { value: new THREE.Vector2(.5, .5) }, uShape: { value: 1 } };
const glsl = `uniform float uKnown, uShape; uniform vec2 uTip;
  vec4 look(vec3 c) {
    const vec3 paper = vec3(${[0xF8, 0xF6, 0xF1].map(v => (v / 255).toFixed(4)).join(', ')});
    float l = dot(c, vec3(.299, .587, .114)), green = smoothstep(.02, .10, c.g - max(c.r, c.b)), wet = smoothstep(.04, .12, c.b - c.r) * (1. - green);
    vec3 t = mix(c * vec3(.95, .965, 1.02), mix(vec3(.18, .26, .35), vec3(.57, .68, .77), smoothstep(.30, .72, l)), green);   // turf goes slate blue, rock only cools a little
    t = mix(t, mix(vec3(.80, .89, .92), vec3(.93, .96, .96), smoothstep(.5, .9, l)), wet * .85);                              // and the lake is pale, or it would be lost in the turf
    vec2 d = (vUv - uTip) * vec2(uShape, 1.); float far = length(d), here = smoothstep(far - .02, far + .16, uKnown * 1.25);
    if (distance(c, paper) < .012) return vec4(0.);
    return vec4(mix(mix(paper, vec3(mix(l, .5, .25)) * vec3(.97, 1., 1.03), .20), t, here), 1.);
  }`;
export async function theirs(canvas, box) {
  THREE.ColorManagement.enabled = false; const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = 'ontouchstart' in window, range = await loadRange(THREE, { maps: 'terrain-theirs', n: 384, look: { glsl, uniforms } });
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true }), scene = new THREE.Scene(), group = new THREE.Group(), cam = new THREE.PerspectiveCamera(42, 1, .1, 1000), dpr = Math.min(3, devicePixelRatio);
  r.setPixelRatio(dpr * (dpr > 1.5 ? 1.5 : 2)); scene.background = new THREE.Color(0xF8F6F1); scene.add(group); range.build({ renderer: r, scene, camera: cam, group, touch });
  const sun = { dirWorld: new THREE.Vector3(), dirLocal: new THREE.Vector3() }, back = new THREE.Quaternion(), hour = parseFloat(new URLSearchParams(location.search).get('sun')); let side = 0;
  // the visitor's own time of day, worked out as the homepage does it
  function light() { const now = new Date(), t = Math.max(.05, Math.min(.95, ((hour || now.getHours() + now.getMinutes() / 60) - 5.5) / 13)), az = (t - .5) * Math.PI * 1.15, up = .14 + Math.sin(t * Math.PI) * .68, x = Math.sin(az) * Math.cos(up), z = Math.cos(az) * Math.cos(up) * .5 + .4, len = Math.hypot(x, Math.sin(up), z);
    side ||= x < 0 ? -1 : 1; sun.dirWorld.set(x, Math.sin(up), z).divideScalar(len); const d = sun.dirWorld; d.set(side * Math.max(x * side, .62), Math.max(.30, Math.min(Math.sin(up), .56)), Math.min(z, .52)).normalize(); }
  const o = new THREE.Vector3(), q = new THREE.Vector3(), tip = new THREE.Vector3(), fit = new THREE.Matrix4(), me = { angle: -.2, known: 0, touched: false, rise: 0, shown: false, draw, size };
  function size(b) { box = b; r.setSize(box.w, box.h, false); cam.aspect = box.w / box.h; uniforms.uTip.value.set(box.x / box.w, 1 - box.y / box.h); uniforms.uShape.value = box.w / box.h; draw(); }
  function draw() { light(); group.rotation.set(LEAN, me.angle, 0); group.updateMatrixWorld(); sun.dirLocal.copy(sun.dirWorld).applyQuaternion(back.copy(group.quaternion).invert()); uniforms.uKnown.value = me.known;
    cam.position.set(0, 4, 7.5); range.move(0, me.touched ? 'work' : null); range.view(cam);
    o.set(0, 0, 0).project(cam); q.setFromMatrixColumn(cam.matrixWorld, 0).project(cam); const s = box.unit / ((q.x - o.x) * box.w / 2), a = range.anchor(range.site('work')), up = a.y; if (!me.touched && range.state.part[1] < .002) me.top = a.y; tip.set(a.x, me.top ?? a.y, a.z).applyMatrix4(group.matrixWorld).project(cam); q.set(a.x, up, a.z).applyMatrix4(group.matrixWorld).project(cam); me.rise = (q.y - tip.y) * s * box.h / 2;
    fit.set(s, 0, 0, box.x / box.w * 2 - 1 - tip.x * s, 0, s, 0, 1 - box.y / box.h * 2 - tip.y * s, 0, 0, 1, 0, 0, 0, 0, 1); cam.projectionMatrix.premultiply(fit); range.render(sun, 0, 1); range.unview(cam); }
  let last = 0, skip = false; function tick(t) { requestAnimationFrame(tick); const dt = Math.min(.06, (t - last) / 1000); if (!me.shown || document.hidden) { last = t; return; } if (skip = !skip) return; last = t; if (!calm.matches) me.angle += TURN * dt; else if (me.drawn === me.known && me.was === me.touched && ++me.still > 30) return; if (me.was !== me.touched) me.still = 0; me.was = me.touched; me.drawn = me.known; draw(); }
  size(box); requestAnimationFrame(tick); return me;
}

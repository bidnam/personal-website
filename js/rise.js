// The lift from the homepage up to Explorations, shared by both pages so their two halves never disagree.
// You go up: the land falls away underneath and the layers come down past you, strung on the stem that stands on the Explorations summit.
import { move } from './motion.js';
export const GO = 1420, BACK = 1080, LAST = 11;
const part = (t, a, b) => move((t - a) / (b - a));
// how far through its own trip layer i is, going up. The lowest layer lands first and the rest stack on top of it.
export const up = (i, t) => part(t, 140 + (LAST - i) * 24, 1040 + (LAST - i) * 30);
// and coming back down: the top layer leaves first
export const down = (i, t) => 1 - part(t, i * 12, 700 + i * 12);
// where layer i is while k of the way in. Before arriving, the layers are above the window, spread wide apart.
export const at = (i, k, home) => home + (1 - k) * (-90 - (LAST - i) * 104 - home);

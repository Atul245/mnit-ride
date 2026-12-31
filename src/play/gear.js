// Things people hold or play with: rackets, bats, balls. The grip is at the origin and the thing points along +y.
import * as THREE from 'three';
import { Geo, M, hex } from '../world/shared.js';
import { textTexture } from '../world/landmarks.js';

export function racketGeo(c = 0x1f7ac2) {
  const g = new Geo(), F = hex(c), D = hex(0x15171a), W = hex(0xe9ece6); g.add(new THREE.CylinderGeometry(0.017, 0.019, 0.24, 8), M(0, 0.03, 0), D); for (const s of [-1, 1]) g.add(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), M(s * 0.03, 0.225, 0, 0, 0, -s * 0.3), F);
  const h = new THREE.TorusGeometry(0.135, 0.011, 6, 28); h.scale(1, 1.24, 1); g.add(h, M(0, 0.46, 0), F); for (let i = -5; i <= 5; i++) { const x = i * 0.023, y = Math.sqrt(Math.max(0, 1 - (x / 0.135) ** 2)) * 0.167, k = i * 0.029, q = Math.sqrt(Math.max(0, 1 - (k / 0.167) ** 2)) * 0.135; g.box(x, 0.46 - y, 0, 0.0022, y * 2, 0.0022, 0, W); g.box(0, 0.46 + k, 0, q * 2, 0.0022, 0.0022, 0, W); } return g.build();
}
export function batGeo() {
  const g = new Geo(), w = hex(0xd9b37a); g.add(new THREE.CylinderGeometry(0.016, 0.017, 0.3, 8), M(0, 0.02, 0), hex(0x1c1d20)); g.box(0, 0.17, 0, 0.1, 0.56, 0.036, 0, w); g.box(0, 0.24, -0.016, 0.06, 0.44, 0.03, 0, hex(0xc79a5e)); g.box(0, 0.42, 0.0195, 0.07, 0.16, 0.002, 0, hex(0xa8332a)); return g.build();
}
export const gearMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
export function gear(kind, c) { const o = new THREE.Mesh(kind === 'bat' ? batGeo() : racketGeo(c), gearMat()); o.castShadow = true; o.userData.rest = kind === 'bat' ? [0.1, -0.75, -0.55] : [0, 0.4, -0.9]; return o; }

const draw = (bg, f) => textTexture(256, 128, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); f(c, w, h); });
export const BALL = { tennis: { r: 0.04, c: '#d7e83a' }, cricket: { r: 0.038, c: '#8c1f1c' }, basket: { r: 0.121, c: '#c4622b' }, volley: { r: 0.105, c: '#f4f1e6' }, foot: { r: 0.11, c: '#f2f2ee' } };
const tex = {}; export function ballMat(k) {
  return (tex[k] ||= new THREE.MeshStandardMaterial({ roughness: 0.6, map: draw(BALL[k].c, (c, w, h) => { if (k === 'foot') { c.fillStyle = '#16181c'; for (let i = 0; i < 5; i++) for (const [j, o] of [[0.28, 0], [0.72, 0.5]]) { c.beginPath(); for (let q = 0; q < 5; q++) { const a = (q / 5) * 6.283 - 1.57; c.lineTo(((i + o + 0.25) / 5) * w + Math.cos(a) * 13, j * h + Math.sin(a) * 13); } c.fill(); } } else if (k === 'basket') { c.strokeStyle = '#1c1410'; c.lineWidth = 3; for (const x of [0, 0.25, 0.5, 0.75, 1]) { c.beginPath(); c.moveTo(x * w, 0); c.lineTo(x * w, h); c.stroke(); } c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); } else if (k === 'volley') { c.fillStyle = '#2b5fb0'; for (let i = 0; i < 6; i += 2) c.fillRect((i / 6) * w, 0, w / 6, h); } else { c.strokeStyle = k === 'tennis' ? '#f6f8e6' : '#e6dccb'; c.lineWidth = 4; c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, h / 2 + Math.sin((x / w) * 12.57) * h * 0.24); c.stroke(); } }) }));
}
export function ball(k, scale = 1) { const o = new THREE.Mesh(new THREE.SphereGeometry(BALL[k].r * scale, 20, 14), ballMat(k)); o.castShadow = true; return o; }

// A mobile phone: the screen looks along +z, the top is +y. The screen glows a little, so it can be seen in the hand at night.
export function phoneGeo() {
  const g = new Geo(), w = 0.079, h = 0.164, d = 0.009, r = 0.011, s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); g.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -d / 2), M(0, 0, 0), hex(0x1d2430));
  g.box(0, -b + 0.005, d / 2 + 0.0016, w - 0.007, h - 0.01, 0.0008, 0, hex(0x9fd0ff)); g.box(0, -b + 0.012, d / 2 + 0.0022, w - 0.02, 0.012, 0.0006, 0, hex(0xe8463a)); g.box(0, 0.018, d / 2 + 0.0022, 0.03, 0.03, 0.0006, 0, hex(0xf6c928)); g.box(-0.018, 0.04, -d / 2 - 0.003, 0.026, 0.028, 0.0035, 0, hex(0x0c0f14)); for (const y of [0.047, 0.061]) g.add(new THREE.CylinderGeometry(0.0052, 0.0052, 0.002, 10), M(-0.018, y, -d / 2 - 0.0052, Math.PI / 2), hex(0x5d7288)); return g.build();
}
let pm = null; export const phoneMat = () => (pm ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.2, emissive: 0x2a3a4c, emissiveIntensity: 0.5 }));
export function phone() { const o = new THREE.Mesh(phoneGeo(), phoneMat()); o.castShadow = true; o.matrixAutoUpdate = false; return o; }

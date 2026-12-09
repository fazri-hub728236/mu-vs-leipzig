// materials.js — the soft "animated feature" material set and small geometry helpers.
// Clay-like skin with a warm sheen, velvety fabric, glossy eyes. Everything rounded.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { rng } from "../anim.js";

const cache = new Map();
const keyOf = (name, color, o) => `${name}:${color}:${JSON.stringify(o, (k, v) => (v && v.isTexture ? v.uuid : v))}`;
function cached(name, color, o, make) {
  const k = keyOf(name, color, o);
  if (!cache.has(k)) cache.set(k, make());
  return cache.get(k);
}

export const MAT = {
  /** Matte clay / painted resin. */
  clay: (color, o = {}) =>
    cached("clay", color, o, () => new THREE.MeshPhysicalMaterial({ color, roughness: o.rough ?? 0.62, metalness: 0, clearcoat: o.coat ?? 0.08, clearcoatRoughness: 0.6, sheen: o.sheen ?? 0.15, sheenRoughness: 0.8, sheenColor: new THREE.Color(o.sheenColor ?? 0xffffff), envMapIntensity: o.env ?? 1, side: o.side ?? THREE.FrontSide })),
  /** Skin: soft, slightly translucent-looking via a warm sheen. */
  skin: (color, o = {}) =>
    cached("skin", color, o, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.52, metalness: 0, sheen: 0.55, sheenRoughness: 0.55, sheenColor: new THREE.Color(o.sheenColor ?? 0xff9a7a), clearcoat: 0.12, clearcoatRoughness: 0.5 })),
  /** Fur: velvety sheen, no gloss. */
  fur: (color, o = {}) =>
    cached("fur", color, o, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.78, metalness: 0, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(o.sheenColor ?? 0xd9a27a), map: o.map ?? null })),
  /** Fabric (jerseys, shorts, coats). */
  cloth: (color, o = {}) =>
    cached("cloth", color, o, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.72, metalness: 0, sheen: 0.9, sheenRoughness: 0.4, sheenColor: new THREE.Color(o.sheenColor ?? 0xffffff).lerp(new THREE.Color(color), 0.4), map: o.map ?? null })),
  /** Glossy (eyes, boots, car paint, horns). */
  glossy: (color, o = {}) =>
    cached("glossy", color, o, () => new THREE.MeshPhysicalMaterial({ color, roughness: o.rough ?? 0.25, metalness: o.metal ?? 0, clearcoat: o.coat ?? 1, clearcoatRoughness: o.coatRough ?? 0.12, map: o.map ?? null })),
  /** Metal (rims, steel, the nose ring). */
  metal: (color, o = {}) =>
    cached("metal", color, o, () => new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.38, metalness: 1, map: o.map ?? null })),
  /** Self-lit (lamps, LED boards, beacons). intensity > 1 feeds the bloom. */
  glow: (color, intensity = 3, o = {}) =>
    cached("glow", color, { intensity, ...o }, () => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 1, map: null, emissiveMap: o.map ?? null, toneMapped: o.toneMapped ?? true })),
  /** Glass (bus windows, facade). */
  glass: (color, o = {}) =>
    cached("glass", color, o, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.08, metalness: 0, transmission: 0, transparent: true, opacity: o.opacity ?? 0.55, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6 })),
};

/** Mesh with shadows on by default. */
export function mesh(geo, mat, o = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = o.cast ?? true;
  m.receiveShadow = o.recv ?? true;
  return m;
}

// ---- geometry, smooth by default (high segment counts: this is not a low-poly film)
const G = new Map();
const g = (k, make) => {
  if (!G.has(k)) G.set(k, make());
  return G.get(k);
};
export const geo = {
  sphere: (seg = 48) => g(`s${seg}`, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.66))),
  capsule: (r, len, seg = 28) => g(`c${r}:${len}:${seg}`, () => new THREE.CapsuleGeometry(r, len, 12, seg)),
  rbox: (w, h, d, r, seg = 5) => g(`b${w}:${h}:${d}:${r}:${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4))),
  cyl: (rt, rb, h, seg = 32) => g(`y${rt}:${rb}:${h}:${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)),
  torus: (r, tube, arc = Math.PI * 2, seg = 48) => g(`t${r}:${tube}:${arc}:${seg}`, () => new THREE.TorusGeometry(r, tube, 16, seg, arc)),
};

/** An ellipsoid: unit sphere scaled. */
export function blob(mat, sx, sy = sx, sz = sx, o = {}) {
  const m = mesh(geo.sphere(o.seg ?? 48), mat, o);
  m.scale.set(sx, sy, sz);
  return m;
}

/** A tube that tapers from r0 to r1 along a curve (horns, tails, feathers). Rounded tips. */
export function taperTube(curve, r0, r1, steps = 40, radial = 18) {
  const geoT = new THREE.TubeGeometry(curve, steps, 1, radial, false);
  const pos = geoT.attributes.position;
  const frames = curve.computeFrenetFrames(steps, false);
  const v = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const r = r0 + (r1 - r0) * u;
    const c = curve.getPointAt(u);
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geoT.computeVertexNormals();
  void frames;
  return geoT;
}

/** Canvas texture helper. draw(ctx, w, h, rand) runs once with a seeded PRNG. */
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  draw(ctx, w, h, rng(o.seed ?? 1));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (o.repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(o.repeat[0], o.repeat[1]);
  }
  return tex;
}

/** Soft round sprite (steam, dust, glows). */
let _puff;
export function puffTexture() {
  if (_puff) return _puff;
  _puff = canvasTex(128, 128, (ctx, w, h) => {
    const gr = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.45, "rgba(255,255,255,0.55)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
  });
  return _puff;
}

export { RoundedBoxGeometry };

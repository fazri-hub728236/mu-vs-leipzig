// face.js — eyes, brows and mouth shared by every character.
// Big glossy eyes: white ball, coloured iris, pupil, two catch-lights that stay put while the eye
// looks around, upper and lower lids with a dark lash line. Thick brows that move. A mouth whose
// lip line bends from frown to smile and opens onto a dark cavity with teeth and a tongue.

import * as THREE from "three";
import { MAT, mesh, geo, blob } from "./materials.js";
import { clamp, lerp } from "../anim.js";

/** Expression presets. Every value is optional; missing values come from `netral`. */
export const EXPR = {
  netral: { browY: 0, browAng: 0, browTilt: 0, lid: 0.12, lower: 0.1, wide: 1, pupil: 1, smile: 0.2, open: 0, mouthW: 1, shift: 0, tongue: 0, teeth: 0.4 },
  senang: { browY: 0.3, browAng: 0.15, lid: 0.05, lower: 0.35, smile: 1, open: 0.45, mouthW: 1.15, teeth: 1 },
  marah: { browY: -0.45, browAng: -1, lid: 0.32, lower: 0.25, wide: 0.96, pupil: 0.85, smile: -0.8, open: 0.25, mouthW: 1.05, teeth: 1 },
  sombong: { browY: 0.15, browAng: -0.35, browTilt: 0.55, lid: 0.45, lower: 0.15, pupil: 0.9, smile: 0.55, open: 0, mouthW: 1.05, shift: 0.35, teeth: 0 },
  bingung: { browY: 0.15, browAng: 0.4, browTilt: 0.85, lid: 0.15, wide: 1.05, smile: -0.25, open: 0.08, mouthW: 0.8, shift: -0.25 },
  takut: { browY: 0.55, browAng: 1, lid: 0, lower: 0, wide: 1.2, pupil: 0.7, smile: -0.7, open: 0.45, mouthW: 0.95, teeth: 1 },
  panik: { browY: 0.85, browAng: 0.9, lid: 0, lower: 0, wide: 1.28, pupil: 0.62, smile: -0.5, open: 0.95, mouthW: 1.1, teeth: 1, tongue: 0.4 },
  kaget: { browY: 1, browAng: 0.3, lid: 0, lower: 0, wide: 1.25, pupil: 0.7, smile: 0, open: 0.85, mouthW: 0.75 },
  sedih: { browY: 0.2, browAng: 0.9, lid: 0.35, lower: 0.2, wide: 0.98, smile: -0.9, open: 0.05, mouthW: 0.85 },
  pingsan: { browY: 0.25, browAng: 0.6, lid: 1, lower: 0.5, smile: -0.2, open: 0.55, mouthW: 0.9, tongue: 1, teeth: 0.3 },
  pesta: { browY: 0.6, browAng: 0.2, lid: 0, lower: 0.3, wide: 1.12, smile: 1, open: 0.85, mouthW: 1.25, teeth: 1, tongue: 0.3 },
  bangga: { browY: 0.55, browAng: 0.1, browTilt: 0.35, lid: 0.3, lower: 0.3, wide: 1.02, smile: 1, open: 0.55, mouthW: 1.3, teeth: 1, tongue: 0.25, shift: 0.2 },
  nangis: { browY: 0.35, browAng: 1, lid: 0.55, lower: 0.35, smile: -1, open: 0.4, mouthW: 1.0, teeth: 0.2 },
  gugup: { browY: 0.5, browAng: 0.95, lid: 0.0, lower: 0.05, wide: 1.18, pupil: 0.62, smile: -0.55, open: 0.0, mouthW: 0.7, shift: 0.15 },
  mendengus: { browY: -0.55, browAng: -1, lid: 0.38, lower: 0.3, wide: 0.95, pupil: 0.8, smile: -0.6, open: 0, mouthW: 1.1 },
  licik: { browY: -0.1, browAng: -0.75, browTilt: 0.7, lid: 0.5, lower: 0.3, pupil: 0.85, smile: 0.7, open: 0, mouthW: 0.95, shift: 0.55, teeth: 0 },
  bersalah: { browY: 0.65, browAng: 1, browTilt: 0.2, lid: 0.08, lower: 0.25, wide: 1.12, pupil: 0.75, smile: -0.35, open: 0.12, mouthW: 0.62, shift: -0.25, teeth: 0.6 },
  tiup: { browY: -0.15, browAng: -0.5, lid: 0.2, lower: 0.2, smile: 0, open: 0.3, mouthW: 0.4, teeth: 0 },
  melongo: { browY: 0.9, browAng: 0.35, lid: 0, lower: 0, wide: 1.3, pupil: 0.55, smile: -0.15, open: 1, mouthW: 0.9, teeth: 0.6, tongue: 0.5 },
};

/** Resolve an expression: a name, an object, or { from, to, k } blend. */
export function resolveExpr(e) {
  const base = EXPR.netral;
  if (!e) return { ...base };
  if (typeof e === "string") return { ...base, ...(EXPR[e] ?? {}) };
  if (e.from !== undefined) {
    const a = resolveExpr(e.from);
    const b = resolveExpr(e.to);
    const k = clamp(e.k ?? 0);
    const out = {};
    for (const key of Object.keys(base)) out[key] = lerp(a[key], b[key], k);
    return out;
  }
  return { ...base, ...e };
}

/**
 * One eye. r = ball radius. Returns { root, set({ lid, lower, look:{x,y}, pupil, wide }) }.
 * lidMat colours the lids (skin / fur / feathers).
 */
export function makeEye({ r, iris = 0x5a3a22, lidMat, lashColor = 0x1a0f0a, side = 1 }) {
  const root = new THREE.Group(); // the socket: catch-lights live here
  const ball = blob(MAT.glossy(0xf8f4ee, { rough: 0.18, coat: 1, coatRough: 0.06 }), r, r, r * 0.92, { cast: false });
  root.add(ball);

  const look = new THREE.Group();
  root.add(look);
  const irisM = blob(MAT.glossy(iris, { rough: 0.3, coat: 1, coatRough: 0.08 }), r * 0.6, r * 0.6, r * 0.32, { cast: false, recv: false });
  irisM.position.z = r * 0.72;
  const ring = mesh(new THREE.TorusGeometry(r * 0.56, r * 0.045, 10, 40), MAT.clay(new THREE.Color(iris).multiplyScalar(0.45).getHex(), { rough: 0.5 }), { cast: false, recv: false });
  ring.position.z = r * 0.8;
  ring.scale.z = 0.4;
  const pupilM = blob(MAT.glossy(0x070505, { rough: 0.15 }), r * 0.33, r * 0.33, r * 0.2, { cast: false, recv: false });
  pupilM.position.z = r * 0.86;
  look.add(irisM, ring, pupilM);

  // two catch-lights, fixed to the socket (the light does not move when the eye does)
  const hi = new THREE.MeshBasicMaterial({ color: 0xe6e6e6 }); // bright, but under the bloom threshold
  const c1 = blob(hi, r * 0.13, r * 0.13, r * 0.06, { cast: false, recv: false });
  c1.position.set(r * 0.28 * side, r * 0.3, r * 0.96);
  const c2 = blob(hi, r * 0.065, r * 0.065, r * 0.04, { cast: false, recv: false });
  c2.position.set(-r * 0.16 * side, -r * 0.2, r * 0.97);
  root.add(c1, c2);

  // lids: thin domes a hair larger than the ball, each with a dark lash line at its rim
  const lidR = r * 1.07;
  const lash = MAT.clay(lashColor, { rough: 0.7 });
  const mkLid = (upper) => {
    const pivot = new THREE.Group();
    const dome = mesh(new THREE.SphereGeometry(lidR, 40, 20, 0, Math.PI * 2, upper ? 0 : Math.PI / 2, Math.PI / 2), lidMat, { cast: false });
    const rim = mesh(new THREE.TorusGeometry(lidR, r * (upper ? 0.075 : 0.04), 10, 48), lash, { cast: false, recv: false });
    rim.rotation.x = Math.PI / 2;
    pivot.add(dome, rim);
    root.add(pivot);
    return pivot;
  };
  const upper = mkLid(true);
  const lower = mkLid(false);
  root.scale.z = 0.92;

  const state = { lid: 0, lower: 0 };
  return {
    root,
    ball,
    look,
    /** lid 0 open → 1 shut; lower 0 → 1 raised; look in -1..1; pupil scale; wide scale */
    set(o) {
      const lid = clamp(o.lid ?? 0);
      const low = clamp(o.lower ?? 0);
      // when the upper lid is fully shut the lower one meets it
      // upper dome: tipped back over the top when open, forward over the front when shut
      upper.rotation.x = lerp(-1.08, 1.5, lid);
      // lower dome: tucked under when relaxed, rising to cover the bottom of the eye
      lower.rotation.x = lerp(1.15, 0.42, low);
      const lx = clamp(o.look?.x ?? 0, -1, 1), ly = clamp(o.look?.y ?? 0, -1, 1);
      look.rotation.set(-ly * 0.45, lx * 0.6, 0);
      const p = o.pupil ?? 1;
      pupilM.scale.set(r * 0.33 * p, r * 0.33 * p, r * 0.2);
      const w = o.wide ?? 1;
      root.scale.set(w, w, 0.92 * w);
      state.lid = lid;
      state.lower = low;
    },
  };
}

/** Lip line geometry for a curvature c (-1 frown … 1 smile), cached in 25 steps. */
const lipCache = new Map();
function lipGeo(c, width, thick, wrap) {
  const q = Math.round(clamp(c, -1, 1) * 12);
  const key = `${q}:${width}:${thick}:${wrap}`;
  if (lipCache.has(key)) return lipCache.get(key);
  const cc = q / 12;
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12 - 0.5; // -0.5 .. 0.5
    const x = u * width;
    const y = cc * width * 0.32 * (4 * u * u - 0.25) + cc * width * 0.06;
    const z = -wrap * x * x;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.TubeGeometry(curve, 36, thick, 10, false);
  lipCache.set(key, tube);
  return tube;
}

/**
 * The mouth: lip line + an opening cavity with upper teeth and a tongue.
 * w = width at rest (m), wrap = how much the line bends back around the face.
 */
export function makeMouth({ w, thick, wrap = 2, lipColor = 0x5a1e1a, cavity = 0x3a0c10 }) {
  const root = new THREE.Group();
  const lipMat = MAT.clay(lipColor, { rough: 0.55 });
  const lip = mesh(lipGeo(0, w, thick, wrap), lipMat, { cast: false });
  root.add(lip);

  const open = new THREE.Group();
  root.add(open);
  const cav = blob(MAT.clay(cavity, { rough: 0.9, coat: 0 }), w * 0.5, w * 0.36, w * 0.2, { cast: false });
  cav.position.set(0, -w * 0.28, -w * 0.06);
  const teeth = mesh(geo.rbox(w * 0.62, w * 0.12, w * 0.12, w * 0.05), MAT.clay(0xfbf6ee, { rough: 0.35 }), { cast: false });
  teeth.position.set(0, -w * 0.02, w * 0.04);
  const tongue = blob(MAT.skin(0xd9566a, { sheenColor: 0xff8a9a }), w * 0.3, w * 0.12, w * 0.22, { cast: false });
  tongue.position.set(0, -w * 0.5, w * 0.04);
  open.add(cav, teeth, tongue);

  let lastKey = "";
  return {
    root,
    set(ex) {
      const c = ex.smile ?? 0;
      const ww = w * (ex.mouthW ?? 1);
      const k = `${Math.round(c * 12)}:${ww.toFixed(3)}`;
      if (k !== lastKey) {
        lip.geometry = lipGeo(c, +ww.toFixed(3), thick, wrap);
        lastKey = k;
      }
      const o = clamp(ex.open ?? 0);
      open.visible = o > 0.02;
      open.scale.set(ex.mouthW ?? 1, Math.max(0.02, o), 1);
      open.position.y = -c * w * 0.04;
      teeth.visible = (ex.teeth ?? 0.4) > 0.3;
      tongue.position.z = w * (0.04 + 0.22 * (ex.tongue ?? 0));
      tongue.position.y = -w * (0.5 + 0.35 * (ex.tongue ?? 0));
      root.position.x = (ex.shift ?? 0) * w * 0.25;
      root.rotation.z = (ex.shift ?? 0) * 0.18;
    },
  };
}

/** A thick rounded brow. len, thick in m. */
export function makeBrow({ len, thick, color }) {
  const pivot = new THREE.Group();
  const b = mesh(geo.capsule(thick, len, 20), MAT.clay(color, { rough: 0.85, sheen: 0.6 }), { cast: false });
  b.rotation.z = Math.PI / 2;
  b.scale.set(1, 1, 0.7);
  pivot.add(b);
  return pivot;
}

/**
 * Put a full face on a head group.
 * cfg: { headR, eyeR, eyeX, eyeY, eyeZ, iris, lidMat, browLen, browThick, browColor, browY,
 *        mouthY, mouthZ, mouthW, lipThick, lipColor, wrap }
 * Returns { eyes:[L,R], brows:[L,R], mouth, set(expr, { look, blink }) }.
 */
export function makeFace(head, cfg) {
  const eyes = [-1, 1].map((s) => {
    const e = makeEye({ r: cfg.eyeR, iris: cfg.iris, lidMat: cfg.lidMat, lashColor: cfg.lash ?? 0x1a0f0a, side: s });
    e.root.position.set(cfg.eyeX * s, cfg.eyeY, cfg.eyeZ);
    e.root.rotation.y = s * (cfg.eyeYaw ?? 0.22);
    head.add(e.root);
    return e;
  });
  const brows = [-1, 1].map((s) => {
    const b = makeBrow({ len: cfg.browLen, thick: cfg.browThick, color: cfg.browColor });
    b.userData.side = s;
    head.add(b);
    return b;
  });
  const mouth = cfg.noMouth ? null : makeMouth({ w: cfg.mouthW, thick: cfg.lipThick, wrap: cfg.wrap ?? 2, lipColor: cfg.lipColor ?? 0x5a1e1a });
  if (mouth) {
    mouth.root.position.set(0, cfg.mouthY, cfg.mouthZ);
    head.add(mouth.root);
  }
  const browBase = new THREE.Vector3(cfg.eyeX, cfg.eyeY + cfg.eyeR * (cfg.browGap ?? 1.25), cfg.eyeZ + cfg.eyeR * 0.55);

  return {
    eyes,
    brows,
    mouth,
    /** expr: name/object/blend; o: { look:{x,y}, blink 0..1, wink:{eye,k} } */
    set(expr, o = {}) {
      const ex = resolveExpr(expr);
      const bl = clamp(o.blink ?? 0);
      eyes.forEach((e, i) => {
        const wk = o.wink && o.wink.eye === i ? o.wink.k : 0;
        // cross > 0 pulls both eyes toward the nose (the proud-but-dim look)
        const cr = (o.cross ?? 0) * (i === 0 ? 1 : -1);
        const lk = { x: (o.look?.x ?? 0) + cr, y: o.look?.y ?? 0 };
        e.set({ lid: Math.max(ex.lid, bl, wk), lower: ex.lower, look: lk, pupil: ex.pupil, wide: ex.wide });
      });
      brows.forEach((b) => {
        const s = b.userData.side;
        const tilt = ex.browTilt * (s > 0 ? 1 : -0.4); // one brow climbs higher (sceptic / smug)
        const lift = (ex.browY + tilt) * cfg.eyeR * 0.55;
        b.position.set(browBase.x * s, browBase.y + lift, browBase.z);
        // browAng > 0: inner ends up (worried); < 0: inner ends down (angry)
        b.rotation.set(-0.15, s * 0.18, -s * ex.browAng * 0.42);
      });
      if (mouth) mouth.set(ex);
      return ex;
    },
  };
}

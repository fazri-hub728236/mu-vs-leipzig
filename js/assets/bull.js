// bull.js — the Leipzig bulls: big, muscular, round and cute.
// Wide head, big glossy eyes with two catch-lights, thick moving brows, curved horns, a brass
// nose ring, a tufted tail and split hooves. Plain white kit with red accents (keeper: yellow,
// big gloves). Steam from the nostrils when snorting.

import * as THREE from "three";
import { MAT, mesh, geo, blob, taperTube, canvasTex, puffTexture } from "./materials.js";
import { makeFace } from "./face.js";
import { makeRig, applyPose, POSE, mixPose } from "./rig.js";
import { blink, saccade, clamp, TAU, noise, ease } from "../anim.js";

export const BULL = {
  fur: 0x8a4226, // warm chestnut
  furDark: 0x4a2014,
  muzzle: 0xe8bf98,
  horn: 0xf3e7cf,
  hoof: 0x2b211d,
  ring: 0xd9a63e,
};

export const BULL_DIMS = { LEG: 0.82, THIGH: 0.42, SHIN: 0.38, TORSO: 0.74, SH_W: 0.37, SH_Y: 0.6, HIP_W: 0.16, UARM: 0.31, FARM: 0.29, NECK: 0.04 };
const HR = 0.34;
export const SNORT_PERIOD = 1.5;

/**
 * The bull's head on its own (also used for the heads poking out of the cattle truck).
 * Returns { root, face, update(t, s) } where s: { expr, look, snort 0..1, seed }.
 */
export function makeBullHead(o = {}) {
  const fur = MAT.fur(o.fur ?? BULL.fur, { sheenColor: 0xf0a878 });
  const furDark = MAT.fur(BULL.furDark, { sheenColor: 0xa06040 });
  const root = new THREE.Group();

  const cranium = blob(fur, HR * 1.22, HR * 1.0, HR * 1.0);
  cranium.position.y = HR * 1.0;
  root.add(cranium);
  for (const s of [-1, 1]) {
    const jowl = blob(fur, HR * 0.62, HR * 0.55, HR * 0.62);
    jowl.position.set(s * HR * 0.62, HR * 0.7, HR * 0.28);
    root.add(jowl);
  }
  const muzzle = blob(MAT.skin(BULL.muzzle, { sheenColor: 0xffc8a8 }), HR * 0.92, HR * 0.6, HR * 0.64);
  muzzle.position.set(0, HR * 0.55, HR * 0.78);
  root.add(muzzle);

  const nostrils = [-1, 1].map((s) => {
    const n = blob(MAT.clay(0x3a1610, { rough: 0.9 }), HR * 0.13, HR * 0.085, HR * 0.07, { cast: false });
    n.position.set(s * HR * 0.32, HR * 0.68, HR * 1.33);
    n.rotation.set(-0.3, s * 0.45, s * 0.35);
    root.add(n);
    return n;
  });

  // brass nose ring through the septum, hangs and swings
  const ring = mesh(new THREE.TorusGeometry(HR * 0.19, HR * 0.035, 14, 40), MAT.metal(BULL.ring, { rough: 0.22 }));
  ring.position.set(0, HR * 0.46, HR * 1.38);
  root.add(ring);

  // horns: thick at the root, curving out, up and a little forward, rounded tips
  const hornMat = MAT.glossy(BULL.horn, { rough: 0.35, coat: 0.6, coatRough: 0.3 });
  for (const s of [-1, 1]) {
    const pts = [[0.8, 1.48, -0.02], [1.3, 1.62, 0.03], [1.68, 1.9, 0.16], [1.76, 2.28, 0.36]].map(([x, y, z]) => new THREE.Vector3(s * x * HR, y * HR, z * HR));
    const curve = new THREE.CatmullRomCurve3(pts);
    const horn = mesh(taperTube(curve, HR * 0.21, HR * 0.06), hornMat);
    const tip = blob(hornMat, HR * 0.06);
    tip.position.copy(pts[3]);
    const base = blob(fur, HR * 0.27, HR * 0.24, HR * 0.27);
    base.position.copy(pts[0]);
    root.add(horn, tip, base);

    const ear = new THREE.Group();
    ear.position.set(s * HR * 1.22, HR * 1.2, -HR * 0.08);
    ear.rotation.set(0, s * 0.3, -s * 0.45);
    const outer = blob(fur, HR * 0.34, HR * 0.15, HR * 0.13);
    outer.position.x = s * HR * 0.2;
    const inner = blob(MAT.skin(0xe9a090), HR * 0.24, HR * 0.09, HR * 0.05, { cast: false });
    inner.position.set(s * HR * 0.22, 0, HR * 0.08);
    ear.add(outer, inner);
    ear.userData.side = s;
    root.add(ear);
    (root.userData.ears ??= []).push(ear);
  }
  // forelock curls between the horns
  for (const [x, y, z, r] of [[-0.3, 1.86, 0.42, 0.22], [0.02, 1.95, 0.4, 0.25], [0.32, 1.86, 0.42, 0.21], [-0.12, 1.96, 0.12, 0.22], [0.18, 1.97, 0.1, 0.22]]) {
    const c = blob(furDark, HR * r, HR * r * 0.8, HR * r);
    c.position.set(x * HR, y * HR, z * HR);
    root.add(c);
  }

  const face = makeFace(root, {
    headR: HR, eyeR: HR * 0.3, eyeX: HR * 0.47, eyeY: HR * 1.2, eyeZ: HR * 0.8, eyeYaw: 0.3,
    iris: o.iris ?? 0x6b3b18, lidMat: fur, lash: 0x1a0a06,
    browLen: HR * 0.44, browThick: HR * 0.105, browColor: BULL.furDark, browGap: 1.18,
    mouthY: HR * 0.32, mouthZ: HR * 1.33, mouthW: HR * 0.56, lipThick: HR * 0.033, wrap: 4.2, lipColor: 0x6a2c1c,
  });

  // steam: two jets of soft puffs, one per nostril
  const steam = new THREE.Group();
  root.add(steam);
  const puffs = [];
  for (const n of nostrils) {
    for (let i = 0; i < 7; i++) {
      const m = new THREE.SpriteMaterial({ map: puffTexture(), color: 0xe6eeff, transparent: true, depthWrite: false, opacity: 0 });
      const sp = new THREE.Sprite(m);
      sp.userData = { from: n.position.clone(), side: Math.sign(n.position.x), i };
      steam.add(sp);
      puffs.push(sp);
    }
  }

  return {
    root,
    face,
    nostrils,
    ring,
    /** s: { expr, look, blink, snort 0..1, seed, earFlick } */
    update(t, s = {}) {
      const seed = s.seed ?? 3;
      const sac = saccade(t, seed, s.look ? 0.35 : 1);
      const look = s.look ? { x: s.look.x + sac.x, y: s.look.y + sac.y } : sac;
      face.set(s.expr ?? "netral", { look, blink: s.blink === false ? 0 : blink(t, seed) });
      ring.rotation.x = 0.25 + 0.12 * Math.sin(TAU * 1.1 * t + seed);
      ring.rotation.y = 0.1 * noise(t * 1.5, seed);
      for (const ear of root.userData.ears) ear.rotation.z = -ear.userData.side * (0.45 + 0.12 * Math.max(0, noise(t * 1.3, seed + ear.userData.side)));

      // snort: a burst every SNORT_PERIOD s, puffs shoot forward-down and fade
      const k = clamp(s.snort ?? 0);
      const tb = (t + 10 * SNORT_PERIOD) % SNORT_PERIOD;
      const flare = k * Math.exp(-tb * 6);
      nostrils.forEach((n) => n.scale.set(HR * 0.13 * (1 + 0.5 * flare), HR * 0.085 * (1 + 0.6 * flare), HR * 0.07));
      for (const sp of puffs) {
        const { from, side, i } = sp.userData;
        const l = (tb - i * 0.035) / 0.85;
        if (k <= 0 || l < 0 || l > 1) {
          sp.visible = false;
          continue;
        }
        sp.visible = true;
        const e = ease.out(l);
        const wob = noise(l * 3 + i, side * 7 + seed) * 0.04;
        sp.position.set(from.x + side * (0.05 + 0.22 * e) + wob, from.y - 0.14 * e - 0.05 * l * l, from.z + 0.06 + 0.55 * e);
        const sc = 0.07 + 0.3 * e + i * 0.01;
        sp.scale.set(sc, sc, sc);
        sp.material.opacity = k * 0.75 * Math.sin(Math.PI * Math.min(1, l * 1.6 + 0.08)) ** 0.8 * (1 - l);
      }
    },
  };
}

function jerseyTexture(base, accent, keeper) {
  return canvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    // u wraps the lathe starting at the front: sides at u = .25 and .75
    ctx.fillStyle = accent;
    for (const u of [0.25, 0.75]) ctx.fillRect((u - 0.045) * w, 0, 0.09 * w, h);
    ctx.fillRect(0, h * 0.93, w, h * 0.07); // hem
    if (keeper) {
      // keeper: a darker yoke over the shoulders
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, w, h * 0.22);
      ctx.globalAlpha = 1;
    }
    // faint knit texture so the white shirt is not a flat white
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = "#000";
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
    ctx.globalAlpha = 1;
  });
}

function clothMat(map, sheen = 0xffffff) {
  return new THREE.MeshPhysicalMaterial({ color: 0xffffff, map, roughness: 0.72, sheen: 0.9, sheenRoughness: 0.4, sheenColor: new THREE.Color(sheen) });
}

/** A bull player. opts: { tipe: 'pemain' | 'kiper', seed } */
export function makeBull(opts = {}) {
  const keeper = opts.tipe === "kiper";
  const seed = opts.seed ?? 3;
  const rig = makeRig(BULL_DIMS);
  const fur = MAT.fur(BULL.fur, { sheenColor: 0xf0a878 });
  const kit = keeper
    ? { shirt: "#f2c40f", accent: "#1c1c22", shorts: 0x1c1c22, socks: 0xf2c40f, band: 0x1c1c22 }
    : { shirt: "#f6f4f0", accent: "#d0102a", shorts: 0xf6f4f0, socks: 0xf6f4f0, band: 0xd0102a };
  const shirt = clothMat(jerseyTexture(kit.shirt, kit.accent, keeper));
  const accent = MAT.cloth(new THREE.Color(kit.accent).getHex());

  // ---- torso: barrel chest, round belly
  const prof = [[0, -0.05], [0.25, -0.04], [0.28, 0.1], [0.31, 0.24], [0.37, 0.42], [0.39, 0.56], [0.36, 0.66], [0.25, 0.73], [0.13, 0.76], [0, 0.765]];
  const tg = new THREE.LatheGeometry(new THREE.SplineCurve(prof.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(40), 56);
  const torso = mesh(tg, shirt);
  torso.scale.z = 0.76;
  rig.torso.add(torso);
  const collar = mesh(geo.torus(0.15, 0.03), accent);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.735;
  collar.scale.set(1, 0.8, 1);
  rig.torso.add(collar);
  // thick fur neck and the hump behind it
  const neck = mesh(geo.cyl(0.17, 0.2, 0.2), fur);
  neck.position.y = 0.76;
  const hump = blob(fur, 0.24, 0.17, 0.18);
  hump.position.set(0, 0.72, -0.12);
  rig.torso.add(neck, hump);

  // ---- head
  const head = makeBullHead({ seed });
  head.root.position.set(0, 0.02, 0.05);
  rig.head.add(head.root);

  // ---- arms: big furry biceps, sleeves with accent cuffs, hoof hands (keeper: huge gloves)
  for (const arm of [rig.armL, rig.armR]) {
    const s = arm === rig.armL ? -1 : 1;
    const delt = blob(shirt, 0.15, 0.14, 0.15);
    const sleeve = mesh(geo.capsule(0.13, 0.08), shirt);
    sleeve.position.y = -0.08;
    const cuff = mesh(geo.torus(0.122, 0.022), accent);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.17;
    const bicep = mesh(geo.capsule(0.105, 0.16), fur);
    bicep.position.y = -0.18;
    const fore = mesh(geo.capsule(0.092, 0.18), fur);
    fore.position.y = -0.14;
    arm.sh.add(delt, sleeve, cuff, bicep);
    arm.el.add(fore);
    if (keeper) {
      const glove = MAT.cloth(0x2ec27e, { sheenColor: 0xc8ffd8 });
      const palm = blob(glove, 0.14, 0.16, 0.1);
      palm.position.y = -0.07;
      const band = mesh(geo.cyl(0.105, 0.105, 0.07), MAT.cloth(0x111116));
      band.position.y = 0.04;
      const thumb = blob(glove, 0.055, 0.08, 0.05);
      thumb.position.set(-s * 0.1, -0.03, 0.05);
      const fingers = blob(glove, 0.135, 0.07, 0.095);
      fingers.position.y = -0.2;
      arm.hand.add(palm, band, thumb, fingers);
    } else {
      const fist = blob(fur, 0.1, 0.105, 0.09);
      fist.position.y = -0.05;
      const hoofL = blob(MAT.glossy(BULL.hoof, { rough: 0.3 }), 0.05, 0.06, 0.06);
      hoofL.position.set(-0.035, -0.12, 0.01);
      const hoofR = hoofL.clone();
      hoofR.position.x = 0.035;
      arm.hand.add(fist, hoofL, hoofR);
    }
  }

  // ---- shorts, legs, socks, hooves
  const shortsMat = MAT.cloth(kit.shorts);
  const shorts = mesh(new THREE.LatheGeometry([[0, 0.08], [0.25, 0.08], [0.29, 0.0], [0.3, -0.13], [0.28, -0.21], [0, -0.22]].map(([a, b]) => new THREE.Vector2(a, b)), 48), shortsMat);
  shorts.scale.z = 0.75;
  rig.hips.add(shorts);
  for (const leg of [rig.legL, rig.legR]) {
    const hem = mesh(geo.capsule(0.135, 0.1), shortsMat);
    hem.position.y = -0.07;
    const stripe = mesh(geo.torus(0.135, 0.016), accent);
    stripe.rotation.x = Math.PI / 2;
    stripe.position.y = -0.17;
    const thigh = mesh(geo.capsule(0.12, 0.2), fur);
    thigh.position.y = -0.24;
    leg.hip.add(hem, stripe, thigh);
    const knee = blob(fur, 0.11);
    const sock = mesh(geo.capsule(0.095, 0.22), MAT.cloth(kit.socks));
    sock.position.y = -0.17;
    const band = mesh(geo.torus(0.098, 0.02), MAT.cloth(kit.band));
    band.rotation.x = Math.PI / 2;
    band.position.y = -0.07;
    leg.knee.add(knee, sock, band);
    const tuft = blob(fur, 0.11, 0.07, 0.11);
    tuft.position.y = 0.03;
    const hm = MAT.glossy(BULL.hoof, { rough: 0.32 });
    const h1 = blob(hm, 0.072, 0.075, 0.13);
    h1.position.set(-0.05, -0.04, 0.05);
    const h2 = h1.clone();
    h2.position.x = 0.05;
    leg.foot.add(tuft, h1, h2);
  }

  // ---- tail: hangs from the back of the shorts, swishes, ends in a dark tuft
  const tail = new THREE.Group();
  tail.position.set(0, -0.06, -0.2);
  const tcurve = new THREE.CatmullRomCurve3([[0, 0, 0], [0, -0.12, -0.12], [0.02, -0.38, -0.16], [0.04, -0.6, -0.1]].map((p) => new THREE.Vector3(...p)));
  tail.add(mesh(taperTube(tcurve, 0.035, 0.022, 24, 10), fur));
  const tuftM = MAT.fur(BULL.furDark, { sheenColor: 0xa06040 });
  for (const [x, y, z, r] of [[0.04, -0.66, -0.1, 0.07], [0.0, -0.7, -0.08, 0.06], [0.08, -0.69, -0.12, 0.055]]) {
    const b = blob(tuftM, r, r * 1.5, r);
    b.position.set(x, y, z);
    tail.add(b);
  }
  rig.hips.add(tail);

  const api = {
    root: rig.root,
    rig,
    head,
    face: head.face,
    seed,
    keeper,
    /** s: { pose, expr, look, snort, blink } */
    update(t, s = {}) {
      applyPose(rig, s.pose ?? BULL_POSE.stand(t, seed));
      head.update(t, { seed, expr: s.expr ?? "sombong", look: s.look, snort: s.snort, blink: s.blink });
      tail.rotation.set(0.75 + 0.15 * Math.sin(TAU * 0.5 * t + seed), 0, 0.45 * Math.sin(TAU * 0.7 * t + seed) + 0.15 * noise(t, seed));
    },
  };
  return api;
}

/** Bull-specific poses: heavier, wider, chest out. */
export const BULL_POSE = {
  stand(t, seed = 0) {
    const br = Math.sin(TAU * 0.33 * t + seed) * 0.5 + 0.5;
    return {
      bob: -0.02 * br,
      lean: -0.04 + 0.02 * br, // chest out
      squash: -0.015 * br,
      head: { x: 0.06 + 0.02 * noise(t * 0.4, seed), y: 0.1 * noise(t * 0.25, seed + 3), z: 0.03 * noise(t * 0.3, seed + 5) },
      armL: { raise: 0.42 + 0.03 * br, fwd: 0.08, bend: 0.35 },
      armR: { raise: 0.42 + 0.03 * br, fwd: 0.08, bend: 0.35 },
      legL: { out: 0.1, bend: 0.06, fwd: 0.03 },
      legR: { out: 0.1, bend: 0.06, fwd: -0.03 },
    };
  },
  /** Snort: chest heaves and the head tosses on every burst (same clock as the steam). */
  snort(t, seed = 0) {
    const tb = (t + 10 * SNORT_PERIOD) % SNORT_PERIOD;
    const j = Math.exp(-tb * 5) * Math.sin(Math.min(Math.PI, tb * 14));
    const p = BULL_POSE.stand(t, seed);
    p.head = { ...p.head, x: p.head.x + 0.18 - 0.28 * j };
    p.lean += 0.05 - 0.06 * j;
    p.squash = -0.05 * j;
    p.armL = { ...p.armL, raise: p.armL.raise + 0.12 * j, bend: 0.6 };
    p.armR = { ...p.armR, raise: p.armR.raise + 0.12 * j, bend: 0.6 };
    return p;
  },
  /** Pawing the ground with the right hoof, head low, horns aimed. */
  paw(t, rate = 1.3, seed = 0) {
    const a = TAU * rate * t + seed;
    const s = Math.sin(a);
    const lift = Math.max(0, s);
    return {
      bob: -0.08 - 0.015 * lift,
      lean: 0.32,
      head: { x: 0.28 - 0.06 * lift, y: 0.05 * noise(t, seed) },
      armL: { raise: 0.5, fwd: 0.35, bend: 0.7 },
      armR: { raise: 0.5, fwd: 0.35, bend: 0.7 },
      legL: { fwd: 0.18, bend: 0.32, out: 0.1 },
      legR: { fwd: 0.05 + 0.4 * s, bend: 0.3 + 0.7 * lift, foot: 0.3 * lift, out: 0.08 },
    };
  },
  /** Charging: low, head down with the horns forward, big strides. */
  charge(t, speed = 2.1, phase = 0) {
    const p = POSE.run(t, speed, phase, 1.15);
    p.lean = 0.55;
    p.bob -= 0.06;
    p.head = { x: 0.2, y: p.head.y * 0.4 };
    p.armL = { ...p.armL, raise: 0.45, bend: 1.0 };
    p.armR = { ...p.armR, raise: 0.45, bend: 1.0 };
    return p;
  },
  run: (t, speed = 1.7, phase = 0) => POSE.run(t, speed, phase, 1),
  kick: (k) => POSE.kick(k),
  /** Smug: arms crossed high on the chest. */
  arms(t, seed = 0) {
    const p = BULL_POSE.stand(t, seed);
    p.armL = { raise: 0.3, fwd: 0.95, bend: 2.1, twist: -0.4 };
    p.armR = { raise: 0.3, fwd: 1.1, bend: 2.0, twist: -0.4 };
    p.lean = -0.08;
    return p;
  },
  mix: mixPose,
};

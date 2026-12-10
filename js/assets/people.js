// people.js — the human cast: MU players, referee, linesman, coach, and the yellow card.
// Big round heads, big eyes, short rounded limbs. Plain kits: no logos, no numbers, no names.

import * as THREE from "three";
import { MAT, mesh, geo, blob, canvasTex } from "./materials.js";
import { makeFace } from "./face.js";
import { makeRig, applyPose, POSE } from "./rig.js";
import { blink, saccade, rng, clamp, TAU, noise } from "../anim.js";

export const SKINS = [0xf1c6a4, 0xe0a982, 0xc98a62, 0x9a6040, 0x6e432c];
export const KIT = {
  mu: { shirt: 0xc8102e, trim: 0xf6f3ee, shorts: 0xf4f3ef, socks: 0x141416, boots: 0x141416 },
  ref: { shirt: 0x16171b, trim: 0xe8e8e8, shorts: 0x16171b, socks: 0x16171b, boots: 0x0e0e10 },
  line: { shirt: 0xd8f03a, trim: 0x16171b, shorts: 0x16171b, socks: 0x16171b, boots: 0x0e0e10 },
};

const DIMS = { LEG: 0.8, THIGH: 0.4, SHIN: 0.37, TORSO: 0.56, SH_W: 0.235, SH_Y: 0.47, HIP_W: 0.1, UARM: 0.27, FARM: 0.25, NECK: 0.07 };
const HR = 0.27; // head radius: big on purpose

/** Smooth torso shell from a lathe profile (waist → chest → shoulders → neck). */
function torsoGeo(scaleChest = 1, belly = 0) {
  const pts = [
    [0.0, -0.04], [0.165, -0.035], [0.175 + belly * 0.5, 0.06], [0.19 + belly, 0.18], [0.215 * scaleChest, 0.3],
    [0.235 * scaleChest, 0.42], [0.225 * scaleChest, 0.5], [0.17, 0.555], [0.1, 0.585], [0.0, 0.59],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(40), 48);
  g.computeVertexNormals();
  return g;
}

function addHair(head, style, color, r) {
  const m = MAT.clay(color, { rough: 0.9, sheen: 0.7, sheenColor: 0x8a6a50 });
  const top = new THREE.Group();
  head.add(top);
  const cap = (sy = 0.55, y = 0.12) => {
    const c = mesh(new THREE.SphereGeometry(HR * 1.045, 48, 24, 0, TAU, 0, Math.PI * sy), m);
    c.position.y = HR * 0.95 + HR * y * 0.1;
    c.rotation.x = -0.32; // the hairline sits higher at the front than at the back
    top.add(c);
    return c;
  };
  if (style === "botak") return;
  if (style === "cepak") cap(0.48);
  if (style === "rapi") {
    cap(0.5);
    const sweep = blob(m, HR * 0.55, HR * 0.22, HR * 0.5);
    sweep.position.set(HR * 0.25, HR * 1.75, HR * 0.35);
    sweep.rotation.z = -0.3;
    top.add(sweep);
  }
  if (style === "jambul") {
    cap(0.5);
    for (let i = 0; i < 4; i++) {
      const b = blob(m, HR * (0.36 - i * 0.04), HR * 0.3, HR * 0.34);
      b.position.set(0, HR * (1.78 + i * 0.05), HR * (0.55 - i * 0.3));
      b.rotation.x = -0.4;
      top.add(b);
    }
  }
  if (style === "keriting") {
    cap(0.5);
    const rr = rng(r);
    for (let i = 0; i < 26; i++) {
      const th = rr() * TAU, ph = rr() * 1.05;
      const b = blob(m, HR * (0.2 + rr() * 0.07));
      b.position.set(Math.sin(ph) * Math.cos(th) * HR * 1.0, HR * 0.95 + Math.cos(ph) * HR * 1.0, Math.sin(ph) * Math.sin(th) * HR * 0.95 - HR * 0.08);
      top.add(b);
    }
  }
  if (style === "uban") {
    // grey, receding: sides and back only
    const c = mesh(new THREE.SphereGeometry(HR * 1.04, 48, 24, 0, TAU, Math.PI * 0.22, Math.PI * 0.4), m);
    c.position.y = HR * 0.95;
    c.rotation.x = -0.55;
    top.add(c);
  }
}

/**
 * Build a person on the shared rig.
 * o: { seed, skin, hair, hairStyle, iris, kit (KIT entry), coat (coach), belly, chest, scale }
 */
function makePerson(o = {}) {
  const r = rng(o.seed ?? 1);
  const skinC = o.skin ?? SKINS[Math.floor(r() * SKINS.length)];
  const skin = MAT.skin(skinC);
  const rig = makeRig(DIMS);
  const kit = o.kit ?? KIT.mu;

  // ---- torso / kit
  const shirtMat = MAT.cloth(o.coat ? o.coat : kit.shirt);
  const chest = mesh(torsoGeo(o.chest ?? 1, o.belly ?? 0), shirtMat);
  chest.scale.z = 0.7;
  rig.torso.add(chest);
  const collar = mesh(geo.torus(0.085, 0.022), MAT.cloth(o.coat ? 0x2b2f38 : kit.trim));
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.565;
  collar.scale.set(1, 0.85, 1);
  rig.torso.add(collar);
  const neckM = mesh(geo.cyl(0.07, 0.078, 0.14), skin);
  neckM.position.y = DIMS.TORSO + 0.01;
  rig.torso.add(neckM);

  // ---- head
  const head = new THREE.Group();
  rig.head.add(head);
  const skull = blob(skin, HR, HR * 1.02, HR * 0.96);
  skull.position.y = HR * 0.95;
  const jaw = blob(skin, HR * 0.86, HR * 0.62, HR * 0.8);
  jaw.position.set(0, HR * 0.6, HR * 0.17);
  const nose = blob(MAT.skin(new THREE.Color(skinC).lerp(new THREE.Color(0xd0705a), 0.18).getHex()), HR * 0.17, HR * 0.14, HR * 0.15);
  nose.position.set(0, HR * 0.82, HR * 0.99);
  head.add(skull, jaw, nose);
  for (const s of [-1, 1]) {
    const ear = blob(skin, HR * 0.15, HR * 0.21, HR * 0.1);
    ear.position.set(s * HR * 0.97, HR * 0.92, -HR * 0.02);
    const cheek = blob(MAT.skin(new THREE.Color(skinC).lerp(new THREE.Color(0xff6a6a), 0.25).getHex()), HR * 0.14, HR * 0.09, HR * 0.06, { cast: false });
    cheek.position.set(s * HR * 0.55, HR * 0.68, HR * 0.86);
    cheek.rotation.y = s * 0.55;
    head.add(ear, cheek);
  }
  const hairColor = o.hair ?? [0x1c130e, 0x2a1d14, 0x4a2e1c, 0x0e0b0a][Math.floor(r() * 4)];
  addHair(head, o.hairStyle ?? ["cepak", "keriting", "jambul", "rapi"][Math.floor(r() * 4)], hairColor, o.seed ?? 1);
  const face = makeFace(head, {
    headR: HR, eyeR: HR * 0.27, eyeX: HR * 0.37, eyeY: HR * 1.04, eyeZ: HR * 0.76, eyeYaw: 0.25,
    iris: o.iris ?? [0x5a3a22, 0x3c2a1a, 0x2e4a6a, 0x3c5a2a][Math.floor(r() * 4)],
    lidMat: skin, browLen: HR * 0.3, browThick: HR * 0.055, browColor: hairColor,
    mouthY: HR * 0.48, mouthZ: HR * 0.94, mouthW: HR * 0.5, lipThick: HR * 0.028, wrap: 3.2,
    lipColor: new THREE.Color(skinC).multiplyScalar(0.55).getHex(),
  });
  // sweat drops for the panicky ones
  const sweat = new THREE.Group();
  const drop = MAT.glossy(0xbfe6ff, { rough: 0.05 });
  for (const [x, y] of [[0.42, 1.62], [-0.5, 1.5], [0.6, 1.3]]) {
    const d = blob(drop, HR * 0.07, HR * 0.1, HR * 0.06, { cast: false });
    d.position.set(x * HR, y * HR, HR * 0.72);
    sweat.add(d);
  }
  sweat.visible = false;
  head.add(sweat);

  // ---- arms (sleeve + skin + mitten hand)
  for (const arm of [rig.armL, rig.armR]) {
    const coat = o.coat ? MAT.cloth(o.coat) : null;
    const up = mesh(geo.capsule(0.058, DIMS.UARM - 0.06), coat ?? skin);
    up.position.y = -DIMS.UARM / 2;
    const sleeve = mesh(geo.capsule(0.078, 0.09), coat ?? shirtMat);
    sleeve.position.y = -0.05;
    const fore = mesh(geo.capsule(0.052, DIMS.FARM - 0.05), coat ?? skin);
    fore.position.y = -DIMS.FARM / 2;
    const cuff = coat ? mesh(geo.cyl(0.066, 0.066, 0.05), coat) : null;
    if (cuff) cuff.position.y = -DIMS.FARM + 0.02;
    const hand = blob(skin, 0.068, 0.078, 0.058);
    hand.position.y = -0.045;
    const thumb = blob(skin, 0.026, 0.036, 0.026);
    thumb.position.set(arm === rig.armL ? 0.05 : -0.05, -0.03, 0.035);
    arm.sh.add(up, sleeve);
    arm.el.add(fore);
    if (cuff) arm.el.add(cuff);
    arm.hand.add(hand, thumb);
  }

  // ---- legs (shorts or trousers, socks, boots)
  const trousers = o.trousers ? MAT.cloth(o.trousers) : null;
  const shortsMat = MAT.cloth(kit.shorts);
  if (!o.coat) {
    const shorts = mesh(new THREE.LatheGeometry([[0.0, 0.06], [0.17, 0.06], [0.2, 0.0], [0.205, -0.12], [0.19, -0.19], [0, -0.2]].map(([a, b]) => new THREE.Vector2(a, b)), 40), shortsMat);
    shorts.scale.z = 0.72;
    rig.hips.add(shorts);
  } else {
    const seat = blob(trousers ?? shortsMat, 0.2, 0.14, 0.15);
    seat.position.y = -0.05;
    rig.hips.add(seat);
  }
  for (const leg of [rig.legL, rig.legR]) {
    const thigh = mesh(geo.capsule(0.075, DIMS.THIGH - 0.1), trousers ?? skin);
    thigh.position.y = -DIMS.THIGH / 2;
    leg.hip.add(thigh);
    if (!o.coat) {
      const hem = mesh(geo.capsule(0.098, 0.1), shortsMat);
      hem.position.y = -0.06;
      leg.hip.add(hem);
    }
    const knee = blob(trousers ?? skin, 0.072);
    leg.knee.add(knee);
    const sock = mesh(geo.capsule(0.066, DIMS.SHIN - 0.1), trousers ?? MAT.cloth(kit.socks));
    sock.position.y = -DIMS.SHIN / 2 + 0.01;
    leg.knee.add(sock);
    const boot = mesh(geo.rbox(0.12, 0.1, 0.27, 0.045), MAT.glossy(o.shoes ?? kit.boots, { rough: 0.35 }));
    boot.position.set(0, -0.02, 0.055);
    leg.foot.add(boot);
  }

  // tears: two streams from the lower lids
  const tears = new THREE.Group();
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const d = blob(drop, HR * 0.06, HR * 0.09, HR * 0.05, { cast: false });
    d.userData = { s, i, base: d.scale.clone() };
    tears.add(d);
  }
  tears.visible = false;
  head.add(tears);

  // the lump that travels down the throat on a gulp
  const lump = blob(skin, 0.032, 0.03, 0.03, { cast: false });
  lump.visible = false;
  rig.torso.add(lump);

  // sunglasses (optional): two rounded dark lenses, a bridge and arms to the ears
  let glasses = null;
  if (o.sunglasses) {
    glasses = new THREE.Group();
    const lensM = MAT.glossy(o.lens ?? 0x0b0d12, { rough: 0.05, coat: 1, coatRough: 0.02 });
    const frameM = MAT.glossy(o.frame ?? 0xd4a63c, { rough: 0.25, metal: 0.6 });
    for (const s of [-1, 1]) {
      const lens = blob(lensM, HR * 0.31, HR * 0.24, HR * 0.07, { cast: false });
      lens.position.set(s * HR * 0.38, 0, 0);
      lens.rotation.y = s * 0.25;
      const rim = mesh(new THREE.TorusGeometry(HR * 0.28, HR * 0.025, 8, 36), frameM, { cast: false });
      rim.scale.set(1.08, 0.84, 1);
      rim.position.set(s * HR * 0.38, 0, HR * 0.02);
      rim.rotation.y = s * 0.25;
      const arm = mesh(geo.capsule(HR * 0.022, HR * 0.8, 8), frameM, { cast: false });
      arm.rotation.x = Math.PI / 2;
      arm.position.set(s * HR * 0.78, HR * 0.03, -HR * 0.42);
      glasses.add(lens, rim, arm);
    }
    const bridge = mesh(geo.capsule(HR * 0.025, HR * 0.14, 8), frameM, { cast: false });
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, HR * 0.06, HR * 0.03);
    glasses.add(bridge);
    glasses.position.set(0, HR * 1.04, HR * 1.06);
    head.add(glasses);
  }

  rig.root.scale.setScalar(o.scale ?? 1);
  const seed = o.seed ?? 1;
  const api = {
    root: rig.root,
    rig,
    face,
    head,
    seed,
    /** o: { pose, expr, look:{x,y}, blink:false to stop auto-blink, sweat } */
    update(t, s = {}) {
      applyPose(rig, s.pose ?? POSE.stand(t, seed));
      const sac = saccade(t, seed, s.look ? 0.4 : 1);
      const look = s.look ? { x: s.look.x + sac.x, y: s.look.y + sac.y } : sac;
      face.set(s.expr ?? "netral", { look, blink: s.blink === false ? 0 : blink(t, seed), wink: s.wink, cross: s.cross });
      tears.visible = (s.tears ?? 0) > 0;
      if (tears.visible) tears.children.forEach((d) => {
        const { s: sd, i } = d.userData;
        const l = (t * 0.6 + i / 3 + (sd > 0 ? 0.17 : 0)) % 1;
        d.position.set(sd * HR * (0.4 + 0.05 * l), HR * (0.86 - 0.55 * l), HR * (0.93 - 0.15 * l));
        d.scale.copy(d.userData.base).multiplyScalar(s.tears * (1 - l * 0.3));
      });
      lump.visible = s.gulp != null && s.gulp > 0 && s.gulp < 1;
      if (lump.visible) lump.position.set(0, DIMS.TORSO + 0.1 - 0.12 * s.gulp, 0.07);
      if (glasses) {
        glasses.visible = s.glasses !== false && (s.glasses?.show ?? true);
        // slide: 0 on the eyes, > 0 pushed down the nose, < 0 up on the forehead
        const sl = s.glasses?.slide ?? 0;
        glasses.position.set(0, HR * (1.04 - 0.28 * sl), HR * (1.06 + (sl < 0 ? -0.25 * sl : 0.08 * sl)));
        glasses.rotation.x = sl < 0 ? 0.5 * sl : 0.15 * sl;
      }
      sweat.visible = (s.sweat ?? 0) > 0;
      if (sweat.visible) sweat.children.forEach((d, i) => (d.position.y = HR * (1.62 - i * 0.16) - ((t * 0.35 + i * 0.37) % 1) * HR * 0.5 * s.sweat));
    },
  };
  return api;
}

/** MU player. opts: { seed, skin, hair, hairStyle, iris } */
export function makePlayer(opts = {}) {
  return makePerson({ ...opts, kit: KIT.mu });
}

/** MU goalkeeper: green jersey, black shorts, big orange gloves. */
export function makeKeeperMU(opts = {}) {
  const p = makePerson({ hairStyle: "cepak", ...opts, kit: { shirt: 0x2e9a52, trim: 0x101012, shorts: 0x141416, socks: 0x2e9a52, boots: 0x141416 } });
  const gloveM = MAT.clay(0xff8a1e, { rough: 0.5 });
  for (const arm of [p.rig.armL, p.rig.armR]) {
    const g = blob(gloveM, 0.07, 0.085, 0.05);
    g.position.set(0, -0.04, 0);
    arm.hand.add(g);
  }
  return p;
}

/** Tow-truck officer: hi-vis yellow shirt, navy trousers, a round navy cap. */
export function makeTowman(opts = {}) {
  const p = makePerson({ hairStyle: "cepak", ...opts, kit: { shirt: 0xf2c21a, trim: 0x2a3550, shorts: 0x2a3550, socks: 0x2a3550, boots: 0x1a1a1e }, trousers: 0x2a3550 });
  const capM = MAT.cloth(0x22304e);
  const crown = blob(capM, 0.2, 0.11, 0.2);
  crown.position.set(0, 0.25, -0.01);
  const peak = mesh(geo.rbox(0.26, 0.025, 0.14, 0.012), capM);
  peak.position.set(0, 0.17, 0.2);
  p.rig.head.add(crown, peak);
  // reflective stripes round the chest
  const stripe = mesh(geo.torus(0.2, 0.018), MAT.glow(0xdfe3e8, 0.6));
  stripe.rotation.x = Math.PI / 2;
  stripe.scale.z = 0.8;
  stripe.position.y = 0.38;
  p.rig.torso.add(stripe);
  return p;
}

/** A home fan: red shirt, jeans, a red-and-white scarf. */
export function makeFan(opts = {}) {
  const p = makePerson({ hairStyle: "rapi", ...opts, kit: { shirt: 0xc8102e, trim: 0xf6f3ee, shorts: 0x2c3e5e, socks: 0x2c3e5e, boots: 0xe8e6e0 }, trousers: 0x2c3e5e });
  const scarfM = MAT.cloth(0xc8102e);
  const roll = mesh(geo.torus(0.1, 0.04), scarfM);
  roll.rotation.x = Math.PI / 2;
  roll.position.y = 0.55;
  p.rig.torso.add(roll);
  for (const [x, len, c] of [[-0.05, 0.32, 0xc8102e], [0.06, 0.26, 0xf4f2ee]]) {
    const tail = mesh(geo.rbox(0.07, len, 0.025, 0.012), MAT.cloth(c));
    tail.position.set(x, 0.52 - len / 2, 0.15);
    p.rig.torso.add(tail);
  }
  return p;
}

/** Yellow (or red) card: a small glossy card, slightly self-lit so it reads under any light. */
export function makeCard(color = "yellow") {
  const c = color === "red" ? 0xe01a2a : 0xffd21a;
  const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, emissive: c, emissiveIntensity: 0.35 });
  const card = mesh(geo.rbox(0.078, 0.11, 0.006, 0.006, 3), m);
  const root = new THREE.Group();
  root.add(card);
  return { root, card };
}

/** Referee: dark kit, whistle on a lanyard, a yellow card in the right hand (card.root.visible). */
export function makeReferee(opts = {}) {
  const p = makePerson({ hairStyle: "cepak", ...opts, kit: KIT.ref });
  const lanyard = mesh(new THREE.TorusGeometry(0.13, 0.006, 6, 40, Math.PI), MAT.cloth(0xe8e8e8));
  lanyard.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI);
  lanyard.position.set(0, 0.5, 0.06);
  const whistle = mesh(geo.capsule(0.016, 0.04, 12), MAT.metal(0xd8d8dc, { rough: 0.25 }));
  whistle.rotation.x = Math.PI / 2;
  whistle.position.set(0, 0.38, 0.17);
  p.rig.torso.add(lanyard, whistle);
  const card = makeCard("yellow");
  card.root.position.set(0, -0.11, 0.03);
  card.root.rotation.x = -0.1;
  p.rig.armR.hand.add(card.root);
  card.root.visible = false;
  p.card = card;
  p.whistle = whistle;
  return p;
}

/** Linesman: bright kit and an offside flag that waves (flag.update is called from update). */
export function makeLinesman(opts = {}) {
  const p = makePerson({ hairStyle: "rapi", ...opts, kit: KIT.line });
  const pole = mesh(geo.cyl(0.011, 0.011, 0.62, 12), MAT.clay(0x2a2a2e, { rough: 0.5 }));
  pole.position.set(0, 0.2, 0.0);
  const flagTex = canvasTex(128, 96, (ctx, w, h) => {
    const n = 4;
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
      ctx.fillStyle = (i + j) % 2 ? "#ffd21a" : "#e01a2a";
      ctx.fillRect((i * w) / n, (j * h) / 3, w / n + 1, h / 3 + 1);
    }
  });
  const cloth = new THREE.PlaneGeometry(0.36, 0.27, 14, 8);
  const base = cloth.attributes.position.array.slice();
  const flag = mesh(cloth, new THREE.MeshPhysicalMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.6, sheen: 0.6, emissive: 0xffffff, emissiveMap: flagTex, emissiveIntensity: 0.25 }), { cast: true, recv: false });
  flag.position.set(0, 0.36, 0.0);
  flag.geometry.translate(0.18, 0, 0);
  const holder = new THREE.Group();
  holder.add(pole, flag);
  holder.rotation.x = Math.PI; // the pole points along the forearm, up out of the fist
  holder.position.set(0, -0.06, 0);
  p.rig.armL.hand.add(holder);
  const baseUpdate = p.update;
  p.update = (t, s = {}) => {
    baseUpdate(t, { ...s, pose: s.pose ?? POSE.stand(t, p.seed) });
    // wave: travelling sine across the cloth, stronger at the free edge
    const pos = flag.geometry.attributes.position;
    const amp = s.flagWave ?? 0.5;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3] + 0.18;
      const y = base[i * 3 + 1];
      const k = x / 0.36;
      pos.setZ(i, Math.sin(TAU * (1.6 * t - k * 1.2)) * 0.045 * k * amp + noise(t * 3 + y * 4, 9) * 0.01 * k);
    }
    pos.needsUpdate = true;
    flag.geometry.computeVertexNormals();
  };
  p.flag = holder;
  return p;
}

/** MU coach: long coat to the knee, red scarf, grey hair, a born worrier. */
export function makeCoach(opts = {}) {
  const coat = 0x23262e;
  const p = makePerson({ hairStyle: "uban", hair: 0xb8b2aa, skin: 0xe8b896, iris: 0x3c5a7a, belly: 0.04, ...opts, coat, trousers: 0x2c2c30, shoes: 0x3a2418 });
  // the coat's skirt hangs from the hips to the knee and follows the legs a little
  const skirt = mesh(new THREE.LatheGeometry([[0.0, 0.08], [0.2, 0.08], [0.215, 0.0], [0.235, -0.25], [0.26, -0.52], [0.0, -0.52]].map(([a, b]) => new THREE.Vector2(a, b)), 48), MAT.cloth(coat), { cast: true });
  skirt.scale.z = 0.78;
  p.rig.hips.add(skirt);
  // open front: a darker placket line and buttons
  const plack = mesh(geo.rbox(0.03, 0.62, 0.02, 0.01), MAT.cloth(0x15171c));
  plack.position.set(0, 0.2, 0.165);
  p.rig.torso.add(plack);
  for (let i = 0; i < 3; i++) {
    const b = blob(MAT.glossy(0x111111), 0.014, 0.014, 0.008);
    b.position.set(0.035, 0.38 - i * 0.12, 0.17);
    p.rig.torso.add(b);
  }
  // scarf: a fat red roll around the neck and two tails
  const scarfM = MAT.cloth(0xb0101e);
  const roll = mesh(geo.torus(0.105, 0.042), scarfM);
  roll.rotation.x = Math.PI / 2;
  roll.position.y = 0.55;
  p.rig.torso.add(roll);
  for (const [x, len] of [[-0.05, 0.3], [0.06, 0.24]]) {
    const tail = mesh(geo.rbox(0.07, len, 0.025, 0.012), scarfM);
    tail.position.set(x, 0.52 - len / 2, 0.15);
    tail.rotation.z = x * 1.2;
    p.rig.torso.add(tail);
  }
  const baseUpdate = p.update;
  p.update = (t, s = {}) => {
    baseUpdate(t, s);
    // the skirt swings with the legs
    const L = p.rig.legL.hip.rotation.x, R = p.rig.legR.hip.rotation.x;
    skirt.rotation.x = clamp((L + R) * 0.35, -0.5, 0.5);
    skirt.scale.x = 1 + Math.abs(L - R) * 0.18;
  };
  return p;
}

// chicken.js — the village chickens (ayam kampung), now spectators.
// Round egg body, golden neck hackles, a glossy dark tail arch, a soft rounded beak, red comb and
// wattle, and big eyes with brows. They sit in the stands and shake their heads.

import * as THREE from "three";
import { MAT, mesh, geo, blob, taperTube } from "./materials.js";
import { makeFace } from "./face.js";
import { blink, saccade, rng, clamp, TAU, noise } from "../anim.js";

const COATS = [
  { body: 0x9a4a1c, neck: 0xd9952e, wing: 0x6a2c12 }, // red-brown rooster colours
  { body: 0xc27a32, neck: 0xe8b25a, wing: 0x8a4a1c }, // orange hen
  { body: 0x3a2a24, neck: 0xb9802e, wing: 0x221814 }, // dark with gold hackles
  { body: 0xe8ddc8, neck: 0xf2e8d6, wing: 0xcfc2a8 }, // pale
  { body: 0x7a5a3a, neck: 0xc8a060, wing: 0x5a3e26 }, // speckled brown
];

/** opts: { seed, coat (index) }. update(t, { expr, shake 0..1, bob, look, sit }) */
export function makeChicken(opts = {}) {
  const seed = opts.seed ?? 1;
  const r = rng(seed * 97 + 5);
  const c = COATS[opts.coat ?? Math.floor(r() * COATS.length)];
  const body = MAT.fur(c.body, { sheenColor: 0xffd0a0 });
  const neckM = MAT.fur(c.neck, { sheenColor: 0xfff0c0 });
  const wingM = MAT.fur(c.wing, { sheenColor: 0xffc090 });
  const red = MAT.skin(0xd8202a, { sheenColor: 0xff7070 });
  const beakM = MAT.glossy(0xf1b52a, { rough: 0.35, coat: 0.5 });

  const root = new THREE.Group();
  const bodyG = new THREE.Group();
  root.add(bodyG);
  const egg = blob(body, 0.23, 0.21, 0.27);
  egg.position.set(0, 0.22, -0.02);
  const breast = blob(neckM, 0.18, 0.17, 0.14);
  breast.position.set(0, 0.25, 0.14);
  bodyG.add(egg, breast);
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group();
    w.position.set(s * 0.19, 0.28, -0.02);
    const m = blob(wingM, 0.07, 0.15, 0.22);
    m.position.set(s * 0.02, -0.04, -0.02);
    m.rotation.x = 0.25;
    w.add(m);
    bodyG.add(w);
    return w;
  });
  // tail: three glossy arching feathers
  const tailM = MAT.glossy(0x14241c, { rough: 0.3, coat: 0.8 });
  for (const [x, h, back] of [[-0.05, 0.36, 0.3], [0, 0.42, 0.34], [0.05, 0.34, 0.28]]) {
    const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0.3, -0.22), new THREE.Vector3(x, 0.3 + h * 0.7, -0.22 - back * 0.4), new THREE.Vector3(x * 1.4, 0.3 + h, -0.22 - back * 0.8), new THREE.Vector3(x * 1.6, 0.3 + h * 0.75, -0.22 - back)]);
    bodyG.add(mesh(taperTube(cv, 0.045, 0.012, 24, 10), tailM));
  }
  // feet tucked under (seated) — visible when standing
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.08, 0.04, 0.04);
    const shin = mesh(geo.capsule(0.022, 0.08, 10), beakM);
    shin.position.y = -0.02;
    const toes = blob(beakM, 0.06, 0.02, 0.07);
    toes.position.set(0, -0.08, 0.04);
    g.add(shin, toes);
    bodyG.add(g);
    return g;
  });

  // head on a neck pivot
  const neck = new THREE.Group();
  neck.position.set(0, 0.38, 0.12);
  bodyG.add(neck);
  const neckBlob = blob(neckM, 0.12, 0.14, 0.12);
  neckBlob.position.set(0, 0.02, 0);
  neck.add(neckBlob);
  const head = new THREE.Group();
  head.position.set(0, 0.12, 0.02);
  neck.add(head);
  const HR = 0.13;
  const skull = blob(body === neckM ? body : neckM, HR, HR * 1.02, HR * 0.98);
  skull.position.y = HR;
  head.add(skull);
  const beakTop = blob(beakM, HR * 0.3, HR * 0.17, HR * 0.4);
  beakTop.position.set(0, HR * 0.86, HR * 1.0);
  beakTop.rotation.x = 0.35;
  const beakLow = blob(beakM, HR * 0.24, HR * 0.1, HR * 0.3);
  beakLow.position.set(0, HR * 0.72, HR * 0.95);
  beakLow.rotation.x = 0.25;
  head.add(beakTop, beakLow);
  const wattle = blob(red, HR * 0.13, HR * 0.22, HR * 0.1);
  wattle.position.set(0, HR * 0.5, HR * 0.86);
  head.add(wattle);
  const comb = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const b = blob(red, HR * 0.1, HR * (0.2 + (i % 2) * 0.05), HR * 0.12);
    b.position.set(0, HR * (1.95 + Math.sin(i * 0.9) * 0.08), HR * (0.45 - i * 0.24));
    comb.add(b);
  }
  head.add(comb);
  const face = makeFace(head, {
    headR: HR, eyeR: HR * 0.36, eyeX: HR * 0.48, eyeY: HR * 1.18, eyeZ: HR * 0.66, eyeYaw: 0.45,
    iris: 0xd8901c, lidMat: neckM, browLen: HR * 0.34, browThick: HR * 0.07, browColor: 0x2a1a10, browGap: 1.25,
    noMouth: true,
  });

  return {
    root,
    face,
    head,
    neck,
    bodyG,
    wings,
    seed,
    update(t, s = {}) {
      const sh = clamp(s.shake ?? 0);
      const sit = s.sit ?? 1;
      legs.forEach((l) => (l.visible = sit < 0.5));
      bodyG.position.y = (1 - sit) * 0.1 + (s.bob ?? 0) * Math.abs(Math.sin(TAU * 1.4 * t + seed));
      bodyG.rotation.z = 0.03 * noise(t * 0.7, seed);
      // disapproving head shake: side to side, slower and wider than a jitter
      neck.rotation.set(0.05 * noise(t * 0.6, seed + 1) + 0.1 * sh, sh * 0.55 * Math.sin(TAU * 2.4 * t + seed) + 0.25 * noise(t * 0.4, seed + 2) * (1 - sh), 0.05 * noise(t * 0.9, seed + 3));
      head.rotation.z = sh * 0.12 * Math.sin(TAU * 2.4 * t + seed + 0.6);
      // nod: proud slow nods; cluck: a giggling "kotek" — quick beak snaps with a head bob
      const ck = s.cluck ?? 0;
      const snap = Math.abs(Math.sin(TAU * 4.2 * t + seed));
      neck.rotation.x += (s.nod ?? 0) * 0.32 * Math.max(0, Math.sin(TAU * 1.1 * t + seed * 0.7)) + ck * 0.1 * snap;
      head.rotation.x = s.tilt ?? 0;
      beakLow.rotation.x = 0.25 + ck * 0.55 * snap;
      bodyG.position.y += ck * 0.025 * snap;
      wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * (0.05 + (s.flap ?? 0) * 0.9 * Math.abs(Math.sin(TAU * 4 * t + i)))));
      const sac = saccade(t, seed, 1);
      const look = s.look ? { x: s.look.x + sac.x * 0.4, y: s.look.y + sac.y * 0.4 } : sac;
      face.set(s.expr ?? (sh > 0.2 ? { from: "sedih", to: "bingung", k: 0.5 } : "netral"), { look, blink: blink(t, seed) });
    },
  };
}

// vehicles.js — chunky cartoon vehicles with soft, rounded bodies.
// Vehicles face +z. update(t, { roll }) spins the wheels by the distance travelled (m).

import * as THREE from "three";
import { MAT, mesh, geo, blob, canvasTex, puffTexture } from "./materials.js";
import { makeBullHead } from "./bull.js";
import { clamp, TAU, noise, rng, ease } from "../anim.js";

export function makeWheel(r = 0.48, w = 0.34, rimColor = 0xc8c8cc) {
  const g = new THREE.Group();
  const tire = mesh(new THREE.TorusGeometry(r - w * 0.35, w * 0.42, 18, 40), MAT.clay(0x1a1a1c, { rough: 0.85 }));
  tire.rotation.y = Math.PI / 2;
  tire.scale.z = 1.0;
  const rim = mesh(geo.cyl(r * 0.55, r * 0.55, w * 0.7, 32), MAT.metal(rimColor, { rough: 0.3 }));
  rim.rotation.z = Math.PI / 2;
  const hub = blob(MAT.metal(0x8a8a90), r * 0.2, r * 0.2, r * 0.2);
  g.add(tire, rim, hub);
  for (let i = 0; i < 5; i++) {
    const nut = blob(MAT.metal(0x55555a), 0.03);
    nut.position.set(w * 0.36, Math.cos((i * TAU) / 5) * r * 0.32, Math.sin((i * TAU) / 5) * r * 0.32);
    g.add(nut);
  }
  g.userData.r = r;
  return g;
}

function spin(wheels, roll) {
  for (const w of wheels) w.rotation.x = roll / w.userData.r;
}

function headlight(color = 0xfff2d0, r = 0.16, intensity = 4) {
  const g = new THREE.Group();
  const bezel = mesh(geo.torus(r, r * 0.22), MAT.metal(0xd0d0d4, { rough: 0.25 }));
  const lamp = blob(MAT.glow(color, intensity), r, r, r * 0.45, { cast: false });
  g.add(bezel, lamp);
  return g;
}

// ------------------------------------------------------------------------------------------------
/** The team bus that gets parked in front of the goal. Dark red, round, a bit too big. */
export function makeBus() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const L = 9.2, W = 2.55, H = 2.7, Y0 = 0.42;
  const paint = MAT.glossy(0x6a0c16, { rough: 0.35, coat: 1, coatRough: 0.15 });
  const shell = mesh(geo.rbox(W, H, L, 0.5, 6), paint);
  shell.position.y = Y0 + H / 2;
  body.add(shell);
  // window band all the way round, dark glass with a soft interior glow
  const glass = mesh(geo.rbox(W + 0.02, 0.95, L - 0.7, 0.3, 4), MAT.glossy(0x101820, { rough: 0.08, coat: 1, coatRough: 0.03 }));
  glass.position.set(0, Y0 + H - 0.78, -0.1);
  body.add(glass);
  const wind = mesh(geo.rbox(W - 0.3, 1.25, 0.12, 0.25, 4), MAT.glossy(0x101820, { rough: 0.06 }));
  wind.position.set(0, Y0 + H - 0.95, L / 2 - 0.02);
  body.add(wind);
  // thin cream stripe and a darker skirt
  const stripe = mesh(geo.rbox(W + 0.03, 0.09, L - 0.4, 0.04, 3), MAT.glossy(0xf0e6d0, { rough: 0.4 }));
  stripe.position.y = Y0 + H - 1.42;
  const skirt = mesh(geo.rbox(W + 0.03, 0.35, L - 0.3, 0.15, 4), MAT.glossy(0x2a0a0e, { rough: 0.5 }));
  skirt.position.y = Y0 + 0.2;
  body.add(stripe, skirt);
  // bumpers
  for (const z of [L / 2, -L / 2]) {
    const b = mesh(geo.rbox(W - 0.1, 0.32, 0.3, 0.14), MAT.clay(0x1c1c20, { rough: 0.6 }));
    b.position.set(0, Y0 + 0.2, z);
    body.add(b);
  }
  // made-up destination sign (no real names): "PARKIR"
  const signTex = canvasTex(512, 96, (ctx, w, h) => {
    ctx.fillStyle = "#120a04";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ffae2a";
    ctx.font = "bold 72px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PARKIR", w / 2, h / 2 + 4);
  });
  const sign = mesh(new THREE.PlaneGeometry(1.7, 0.32), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 1.6 }), { cast: false });
  sign.position.set(0, Y0 + H - 0.2, L / 2 + 0.08);
  body.add(sign);
  for (const s of [-1, 1]) {
    const hl = headlight();
    hl.position.set(s * 0.85, Y0 + 0.62, L / 2 + 0.05);
    const tl = blob(MAT.glow(0xff2020, 2.5), 0.13, 0.2, 0.06, { cast: false });
    tl.position.set(s * 1.0, Y0 + 0.75, -L / 2 - 0.02);
    const mirror = blob(MAT.glossy(0x1a1a1c), 0.08, 0.16, 0.06);
    mirror.position.set(s * (W / 2 + 0.22), Y0 + H - 0.6, L / 2 - 0.25);
    const arm = mesh(geo.capsule(0.025, 0.2, 8), MAT.glossy(0x1a1a1c));
    arm.rotation.z = Math.PI / 2;
    arm.position.set(s * (W / 2 + 0.1), Y0 + H - 0.5, L / 2 - 0.25);
    body.add(hl, tl, mirror, arm);
    // passenger door outline on the right side
  }
  const door = mesh(geo.rbox(0.04, 1.9, 1.05, 0.02), MAT.glossy(0x101820, { rough: 0.1 }));
  door.position.set(W / 2 + 0.005, Y0 + 1.15, L / 2 - 1.0);
  body.add(door);
  const wheels = [];
  for (const z of [L / 2 - 1.6, -L / 2 + 1.8]) for (const s of [-1, 1]) {
    const w = makeWheel(0.5, 0.36);
    w.position.set(s * (W / 2 - 0.12), 0.5, z);
    if (s < 0) w.rotation.y = Math.PI;
    root.add(w);
    wheels.push(w);
    const arch = mesh(geo.torus(0.6, 0.06, Math.PI), MAT.clay(0x1c1c20));
    arch.rotation.y = Math.PI / 2;
    arch.position.set(s * (W / 2 + 0.01), 0.5, z);
    body.add(arch);
  }
  return {
    root,
    body,
    wheels,
    length: L,
    update(t, s = {}) {
      spin(wheels, s.roll ?? 0);
      // idling engine shiver + a squat when it parks hard
      body.position.y = 0.006 * Math.sin(TAU * 11 * t) + (s.squat ?? 0) * -0.08;
      body.rotation.x = (s.pitch ?? 0) * 0.05;
    },
  };
}

// ------------------------------------------------------------------------------------------------
/** Yellow tow truck: rounded cab, boom with cable and hook, two blinking orange beacons. */
export function makeTowTruck() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const yellow = MAT.glossy(0xf2b705, { rough: 0.32, coat: 1, coatRough: 0.15 });
  const dark = MAT.clay(0x1e1e22, { rough: 0.6 });
  const chassis = mesh(geo.rbox(2.2, 0.45, 6.4, 0.18), dark);
  chassis.position.set(0, 0.7, 0);
  const cab = mesh(geo.rbox(2.3, 1.75, 2.3, 0.55, 6), yellow);
  cab.position.set(0, 1.75, 1.9);
  const hood = mesh(geo.rbox(2.2, 0.95, 1.4, 0.4, 6), yellow);
  hood.position.set(0, 1.25, 3.25);
  const grille = mesh(geo.rbox(1.5, 0.6, 0.08, 0.12), MAT.metal(0x9a9aa0, { rough: 0.35 }));
  grille.position.set(0, 1.15, 3.97);
  const wind = mesh(geo.rbox(2.0, 0.75, 0.08, 0.2), MAT.glossy(0x101820, { rough: 0.06 }));
  wind.position.set(0, 2.2, 3.03);
  body.add(chassis, cab, hood, grille, wind);
  for (const s of [-1, 1]) {
    const side = mesh(geo.rbox(0.06, 0.7, 1.4, 0.2), MAT.glossy(0x101820, { rough: 0.06 }));
    side.position.set(s * 1.16, 2.15, 1.95);
    const hl = headlight(0xfff2d0, 0.17);
    hl.position.set(s * 0.8, 1.3, 3.96);
    body.add(side, hl);
  }
  // black-yellow chevrons on the back deck
  const chevTex = canvasTex(256, 64, (ctx, w, h) => {
    ctx.fillStyle = "#f2b705";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#16161a";
    for (let x = -h; x < w + h; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x + 24 + h, h);
      ctx.lineTo(x + h, h);
      ctx.fill();
    }
  });
  const deck = mesh(geo.rbox(2.2, 0.5, 3.6, 0.15), yellow);
  deck.position.set(0, 1.15, -1.25);
  const chev = mesh(new THREE.PlaneGeometry(2.0, 0.42), new THREE.MeshStandardMaterial({ map: chevTex, roughness: 0.5 }));
  chev.position.set(0, 1.15, -3.06);
  chev.rotation.y = Math.PI;
  body.add(deck, chev);
  // boom, cable and hook
  const boom = new THREE.Group();
  boom.position.set(0, 1.45, -0.8);
  boom.rotation.x = 0.62;
  const arm = mesh(geo.rbox(0.36, 0.36, 3.2, 0.12), yellow);
  arm.position.z = -1.6;
  const tip = mesh(geo.cyl(0.24, 0.24, 0.42, 24), MAT.metal(0x7a7a80));
  tip.rotation.z = Math.PI / 2;
  tip.position.z = -3.2;
  boom.add(arm, tip);
  body.add(boom);
  const hookG = new THREE.Group();
  body.add(hookG);
  const cable = mesh(geo.cyl(0.025, 0.025, 1, 8), MAT.metal(0x2a2a2e, { rough: 0.6 }));
  const hookM = MAT.metal(0x3a3a40, { rough: 0.35 });
  const hook = mesh(new THREE.TorusGeometry(0.17, 0.05, 12, 32, Math.PI * 1.35), hookM);
  const hookBall = blob(hookM, 0.065);
  const shank = mesh(geo.capsule(0.05, 0.2, 10), hookM);
  hookG.add(cable, shank, hook, hookBall);
  // beacons: two domes on the cab roof, alternating, with a real orange light
  const beacons = [-1, 1].map((s) => {
    const base = mesh(geo.cyl(0.13, 0.15, 0.08, 20), dark);
    base.position.set(s * 0.6, 2.67, 1.9);
    const domeMat = new THREE.MeshStandardMaterial({ color: 0x331a00, emissive: 0xff7a00, emissiveIntensity: 0.2, roughness: 0.3, transparent: true, opacity: 0.95 });
    const dome = mesh(new THREE.SphereGeometry(0.15, 24, 12, 0, TAU, 0, Math.PI / 2), domeMat, { cast: false });
    dome.position.set(s * 0.6, 2.71, 1.9);
    dome.scale.y = 1.4;
    body.add(base, dome);
    return dome;
  });
  const beam = new THREE.PointLight(0xff8a1a, 0, 14, 1.6);
  beam.position.set(0, 3.1, 1.9);
  body.add(beam);
  const wheels = [];
  for (const z of [2.9, -1.0, -2.2]) for (const s of [-1, 1]) {
    const w = makeWheel(0.52, 0.38, 0xb0b0b4);
    w.position.set(s * 1.06, 0.52, z);
    if (s < 0) w.rotation.y = Math.PI;
    root.add(w);
    wheels.push(w);
  }
  const tipWorld = new THREE.Vector3();
  return {
    root,
    body,
    wheels,
    hook: hookG,
    update(t, s = {}) {
      spin(wheels, s.roll ?? 0);
      body.position.y = 0.005 * Math.sin(TAU * 12 * t);
      boom.rotation.x = s.boom ?? 0.62;
      // cable hangs from the boom tip; the hook swings like a pendulum
      boom.updateMatrix();
      tipWorld.set(0, 0, -3.2).applyMatrix4(boom.matrix);
      const len = s.cable ?? 1.1;
      const sw = (s.swing ?? 1) * 0.18 * Math.sin(TAU * 0.7 * t);
      cable.scale.y = len;
      cable.position.set(tipWorld.x + Math.sin(sw) * len * 0.5, tipWorld.y - len / 2, tipWorld.z);
      cable.rotation.z = sw;
      const end = new THREE.Vector3(tipWorld.x + Math.sin(sw) * len, tipWorld.y - Math.cos(sw) * len, tipWorld.z);
      shank.position.set(end.x, end.y - 0.12, end.z);
      hook.position.set(end.x, end.y - 0.36, end.z);
      hook.rotation.set(0, Math.PI / 2, -Math.PI * 0.18);
      hookBall.position.set(end.x, end.y - 0.36 - 0.17 * Math.cos(Math.PI * 0.18), end.z + 0.0);
      hookBall.position.set(end.x + 0.0, end.y - 0.36 + Math.sin(-Math.PI * 0.18 + Math.PI * 1.35) * 0.17, end.z + Math.cos(-Math.PI * 0.18 + Math.PI * 1.35) * 0.17);
      // alternating flashes: 2.5 Hz, soft-edged so it never looks like a broken frame
      const ph = (t * 2.5) % 1;
      const on = (x) => Math.pow(Math.max(0, Math.sin(Math.PI * x)), 0.6);
      const a = (s.beacons ?? 1) * on(ph < 0.5 ? ph * 2 : 0);
      const b = (s.beacons ?? 1) * on(ph >= 0.5 ? (ph - 0.5) * 2 : 0);
      beacons[0].material.emissiveIntensity = 0.2 + 7 * a;
      beacons[1].material.emissiveIntensity = 0.2 + 7 * b;
      beam.intensity = 9 * Math.max(a, b);
    },
  };
}

// ------------------------------------------------------------------------------------------------
function rustTexture(seed, base) {
  return canvasTex(512, 512, (ctx, w, h, r) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = r() * w, y = r() * h, rad = 6 + r() * 38;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(${120 + r() * 40},${50 + r() * 20},20,0.85)`);
      g.addColorStop(0.6, "rgba(110,52,24,0.45)");
      g.addColorStop(1, "rgba(110,52,24,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, rad, rad * (0.5 + r()), r() * 3, 0, TAU);
      ctx.fill();
    }
    // streaks running down
    ctx.globalAlpha = 0.25;
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = "#6a3418";
      ctx.fillRect(r() * w, r() * h * 0.6, 2 + r() * 3, 30 + r() * 90);
    }
    ctx.globalAlpha = 1;
  }, { seed });
}

function plankTexture(seed) {
  return canvasTex(512, 64, (ctx, w, h, r) => {
    ctx.fillStyle = "#8a5a32";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = `rgba(${50 + r() * 30},${28 + r() * 16},12,${0.25 + r() * 0.35})`;
      ctx.lineWidth = 1 + r() * 2;
      ctx.beginPath();
      const y = r() * h;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 12, w * 0.7, y + (r() - 0.5) * 12, w, y + (r() - 0.5) * 6);
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = "rgba(40,22,10,0.6)";
      ctx.beginPath();
      ctx.ellipse(r() * w, r() * h, 6, 3, 0, 0, TAU);
      ctx.fill();
    }
  }, { seed });
}

/** The old cattle truck: rusty round cab, wooden slat cargo box, three bull heads poking out. */
export function makeCattleTruck() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const paintTex = rustTexture(7, "#4f7f74");
  const paint = new THREE.MeshPhysicalMaterial({ map: paintTex, roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.6 });
  const dark = MAT.clay(0x242024, { rough: 0.7 });
  const chassis = mesh(geo.rbox(2.0, 0.4, 7.2, 0.15), dark);
  chassis.position.set(0, 0.72, -0.3);
  // rounded 1950s cab with bulbous fenders
  const cab = mesh(geo.rbox(2.1, 1.55, 1.9, 0.6, 6), paint);
  cab.position.set(0, 1.85, 2.2);
  const nose = mesh(geo.rbox(1.6, 1.0, 1.6, 0.48, 6), paint);
  nose.position.set(0, 1.35, 3.5);
  const grille = mesh(geo.rbox(1.1, 0.7, 0.1, 0.2), MAT.metal(0xb0a890, { rough: 0.45 }));
  grille.position.set(0, 1.3, 4.3);
  body.add(chassis, cab, nose, grille);
  for (let i = 0; i < 6; i++) {
    const bar = mesh(geo.capsule(0.025, 0.5, 8), MAT.metal(0x7a7060));
    bar.position.set(-0.4 + i * 0.16, 1.3, 4.36);
    body.add(bar);
  }
  const wind = mesh(geo.rbox(1.8, 0.62, 0.08, 0.2), MAT.glossy(0x14202a, { rough: 0.1 }));
  wind.position.set(0, 2.25, 3.1);
  wind.rotation.x = -0.25;
  body.add(wind);
  // a crack across the windscreen
  const crack = mesh(geo.capsule(0.008, 0.5, 4), MAT.clay(0xd8e4ea));
  crack.position.set(0.35, 2.28, 3.16);
  crack.rotation.set(-0.25, 0, 0.9);
  body.add(crack);
  const fenders = [];
  for (const s of [-1, 1]) {
    const f = blob(paint, 0.38, 0.42, 0.75);
    f.position.set(s * 0.98, 1.05, 3.2);
    body.add(f);
    fenders.push(f);
    const side = mesh(geo.rbox(0.06, 0.6, 1.0, 0.2), MAT.glossy(0x14202a, { rough: 0.1 }));
    side.position.set(s * 1.05, 2.1, 2.25);
    body.add(side);
  }
  // headlights: one droops, one dead
  const hlL = headlight(0xfff0c8, 0.17, 1.6);
  hlL.position.set(-0.98, 1.45, 3.92);
  const hlR = headlight(0x2a2a24, 0.17, 0.05);
  hlR.position.set(0.98, 1.38, 3.9);
  hlR.rotation.set(0.35, 0.2, 0);
  body.add(hlL, hlR);
  const bumper = mesh(geo.rbox(2.1, 0.22, 0.25, 0.1), MAT.metal(0x8a8478, { rough: 0.5 }));
  bumper.position.set(0, 0.85, 4.35);
  bumper.rotation.z = 0.06; // bent
  body.add(bumper);

  // cargo box: posts and horizontal planks with gaps
  const box = new THREE.Group();
  box.position.set(0, 1.0, -1.6);
  body.add(box);
  const floor = mesh(geo.rbox(2.3, 0.15, 4.4, 0.05), MAT.clay(0x5a3a22));
  box.add(floor);
  const postM = MAT.clay(0x5e3a1e, { rough: 0.85 });
  const planks = [];
  const pr = rng(33);
  for (let i = 0; i < 6; i++) {
    const pt = plankTexture(40 + i);
    const pm = new THREE.MeshPhysicalMaterial({ map: pt, roughness: 0.85, sheen: 0.2 });
    const y = 0.32 + i * 0.33;
    for (const s of [-1, 1]) {
      const p = mesh(geo.rbox(0.07, 0.22, 4.4, 0.035), pm);
      p.position.set(s * 1.15, y, 0);
      p.rotation.x = (pr() - 0.5) * 0.04;
      p.rotation.z = (pr() - 0.5) * 0.04;
      box.add(p);
      planks.push(p);
    }
    for (const z of [-2.2, 2.2]) {
      const p = mesh(geo.rbox(2.3, 0.22, 0.07, 0.035), pm);
      p.position.set(0, y, z);
      box.add(p);
    }
  }
  for (const x of [-1.15, 1.15]) for (const z of [-2.2, -0.73, 0.73, 2.2]) {
    const p = mesh(geo.rbox(0.13, 2.25, 0.13, 0.05), postM);
    p.position.set(x, 1.1, z);
    box.add(p);
  }
  // one plank hanging loose on the left
  const loose = planks[4];
  loose.position.y -= 0.08;
  loose.rotation.x = 0.0;

  // bull heads: two over the top rail, one squeezed out through a gap at the side
  const heads = [
    { pos: [-0.45, 2.15, 0.9], rot: [0.0, 0.95, 0.1], scale: 0.72, expr: "sombong", seed: 21 },
    { pos: [0.55, 2.2, -0.5], rot: [0.0, 0.7, -0.12], scale: 0.7, expr: "mendengus", seed: 22 },
    { pos: [1.28, 1.05, 1.4], rot: [0.0, 1.45, 0.0], scale: 0.6, expr: "senang", seed: 23 },
  ].map((h) => {
    const b = makeBullHead({ seed: h.seed });
    b.root.position.set(...h.pos);
    b.root.rotation.set(...h.rot);
    b.root.scale.setScalar(h.scale);
    box.add(b.root);
    return { ...h, api: b };
  });

  // exhaust stack with puffs of sooty smoke
  const stack = mesh(geo.cyl(0.07, 0.08, 1.6, 16), MAT.metal(0x4a4038, { rough: 0.6 }));
  stack.position.set(-1.1, 2.4, 1.2);
  body.add(stack);
  const smoke = [];
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), color: 0x55504c, transparent: true, depthWrite: false, opacity: 0 }));
    body.add(sp);
    smoke.push(sp);
  }

  const wheels = [];
  for (const z of [3.1, -1.9, -3.0]) for (const s of [-1, 1]) {
    const w = makeWheel(0.5, 0.36, 0x8a7a5a);
    w.position.set(s * 0.98, 0.5, z);
    if (s < 0) w.rotation.y = Math.PI;
    root.add(w);
    wheels.push(w);
  }
  // spare tyre strapped to the back
  const spare = makeWheel(0.45, 0.3, 0x8a7a5a);
  spare.position.set(-0.55, 1.5, -3.95);
  // a faded, peeling star sticker on the tailboard (the truck's only trophy)
  const stickerTex = canvasTex(256, 256, (ctx, w, h, r) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#2b3550";
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.46, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#cfd2c8";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? w * 0.15 : w * 0.36;
      ctx.lineTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr);
    }
    ctx.fill();
    // sun-bleached and scratched
    ctx.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 70; i++) {
      ctx.globalAlpha = 0.25 + r() * 0.5;
      ctx.fillRect(r() * w, r() * h, 2 + r() * 10, 1 + r() * 3);
    }
    ctx.globalAlpha = 1;
    ctx.beginPath(); // peeled corner
    ctx.moveTo(w * 0.72, h * 0.06); ctx.lineTo(w, 0); ctx.lineTo(w, h * 0.3); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }, { seed: 61 });
  const sticker = mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshStandardMaterial({ map: stickerTex, transparent: true, alphaTest: 0.05, roughness: 0.8, color: 0xd8d4c8 }), { cast: false });
  sticker.position.set(0.55, 1.62, -3.85);
  sticker.rotation.set(0, Math.PI, 0.08);
  body.add(sticker);
  // the curl of the peeled corner
  const curl = mesh(geo.capsule(0.02, 0.12, 6), MAT.clay(0xcfd2c8));
  curl.position.set(0.32, 1.88, -3.87);
  curl.rotation.z = 0.8;
  body.add(curl);

  // horn blast: rings pushed out from the grille
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const rg = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0, depthWrite: false }));
    rg.userData.fx = true;
    rg.position.set(0, 1.35, 4.5);
    body.add(rg);
    rings.push(rg);
  }
  spare.rotation.y = Math.PI / 2;
  body.add(spare);

  return {
    root,
    body,
    wheels,
    heads,
    sticker,
    update(t, s = {}) {
      spin(wheels, s.roll ?? 0);
      // horn: s.horn = seconds since the horn started (null = silent), lasts 0.8 s
      const hz = s.horn;
      rings.forEach((rg, i) => {
        const l = hz == null ? -1 : (hz - i * 0.12) / 0.6;
        rg.visible = l > 0 && l < 1;
        if (!rg.visible) return;
        rg.position.z = 4.5 + 1.6 * l;
        rg.scale.setScalar(0.6 + 1.6 * l);
        rg.material.opacity = 0.75 * (1 - l);
      });
      const blast = hz == null ? 0 : Math.max(0, 1 - Math.abs(hz - 0.2) / 0.5);
      hlL.children[1].material.emissiveIntensity = 1.6 + 2.2 * blast;
      // rattling old truck: the body jitters, the box wobbles, the loose plank swings
      const rat = s.rattle ?? 1;
      body.position.y = rat * (0.02 * noise(t * 9, 1) + 0.012 * Math.sin(TAU * 7.5 * t)) + 0.03 * blast * Math.sin(TAU * 18 * t);
      body.rotation.z = rat * 0.012 * noise(t * 5, 2);
      box.rotation.z = rat * 0.015 * noise(t * 6, 3);
      loose.rotation.x = 0.12 + 0.1 * Math.sin(TAU * 1.3 * t);
      hlR.rotation.x = 0.35 + 0.06 * Math.sin(TAU * 3 * t);
      heads.forEach((h, i) => {
        h.api.root.position.y = h.pos[1] + 0.03 * Math.sin(TAU * 1.8 * t + i * 2) * rat;
        h.api.root.rotation.z = h.rot[2] + 0.06 * Math.sin(TAU * 0.9 * t + i);
        h.api.update(t, { seed: h.seed, expr: s.exprs?.[i] ?? h.expr, snort: i === 1 ? 0.8 : 0, look: s.look });
      });
      smoke.forEach((sp, i) => {
        const l = (t * 0.9 + i / smoke.length) % 1;
        sp.position.set(-1.1 - 0.1 * l, 3.25 + l * 1.4, 1.2 - l * 0.9 * (s.speed ?? 0.5));
        const sc = 0.25 + l * 0.9;
        sp.scale.set(sc, sc, sc);
        sp.material.opacity = 0.55 * Math.sin(Math.PI * l) * (s.smoke ?? 1);
      });
    },
  };
}

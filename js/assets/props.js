// props.js — scene props: the luxury sports car, the "MIMPI" grave, and the players' tunnel.

import * as THREE from "three";
import { MAT, mesh, geo, blob, taperTube, canvasTex } from "./materials.js";
import { makeWheel } from "./vehicles.js";
import { TAU, clamp, ease, rng } from "../anim.js";

/** Low, wide, absurdly shiny supercar. Faces +z. update(t, { door 0..1 (left scissor door), roll }). */
export function makeSportsCar(o = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const paint = MAT.glossy(o.color ?? 0x0c0c10, { rough: 0.18, coat: 1, coatRough: 0.04 });
  const gold = MAT.glossy(0xd8a83a, { rough: 0.22, metal: 0.8 });
  const glass = MAT.glossy(0x0a1018, { rough: 0.04, coat: 1, coatRough: 0.02 });
  const lower = mesh(geo.rbox(2.05, 0.5, 4.7, 0.24, 6), paint);
  lower.position.y = 0.5;
  const nose = blob(paint, 1.0, 0.3, 1.1);
  nose.position.set(0, 0.62, 1.35);
  const tail = blob(paint, 1.02, 0.34, 1.0);
  tail.position.set(0, 0.68, -1.4);
  const cabin = blob(glass, 0.82, 0.4, 1.25);
  cabin.position.set(0, 0.86, -0.15);
  body.add(lower, nose, tail, cabin);
  // gold pin-stripe and a rear wing
  const stripe = mesh(geo.rbox(0.18, 0.02, 4.4, 0.01), gold);
  stripe.position.set(0, 0.76, 0.0);
  stripe.scale.y = 1;
  const wing = mesh(geo.rbox(1.9, 0.06, 0.38, 0.03), paint);
  wing.position.set(0, 1.12, -2.1);
  body.add(stripe, wing);
  for (const s of [-1, 1]) {
    const post = mesh(geo.capsule(0.035, 0.2, 8), paint);
    post.position.set(s * 0.6, 0.98, -2.05);
    const hl = mesh(geo.capsule(0.06, 0.42, 10), MAT.glow(0xf0f6ff, 5), { cast: false });
    hl.rotation.z = Math.PI / 2;
    hl.rotation.y = s * 0.3;
    hl.position.set(s * 0.68, 0.66, 2.3);
    const tl = mesh(geo.capsule(0.04, 0.5, 8), MAT.glow(0xff1a1a, 4), { cast: false });
    tl.rotation.z = Math.PI / 2;
    tl.position.set(s * 0.65, 0.78, -2.36);
    const intake = mesh(geo.rbox(0.05, 0.2, 0.7, 0.04), MAT.clay(0x050506));
    intake.position.set(s * 1.03, 0.55, -0.6);
    body.add(post, hl, tl, intake);
  }
  // left scissor door, hinged at its front edge
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-1.02, 0.62, 0.75);
  const door = new THREE.Group();
  const panel = mesh(geo.rbox(0.08, 0.5, 1.45, 0.06), paint);
  panel.position.set(0, 0, -0.72);
  const win = blob(glass, 0.04, 0.22, 0.6);
  win.position.set(-0.02, 0.33, -0.7);
  door.add(panel, win);
  doorPivot.add(door);
  body.add(doorPivot);
  const wheels = [];
  for (const z of [1.45, -1.5]) for (const s of [-1, 1]) {
    const w = makeWheel(0.4, 0.32, 0xd8a83a);
    w.position.set(s * 0.95, 0.4, z);
    if (s < 0) w.rotation.y = Math.PI;
    root.add(w);
    wheels.push(w);
  }
  return {
    root,
    body,
    update(t, s = {}) {
      for (const w of wheels) w.rotation.x = (s.roll ?? 0) / w.userData.r;
      doorPivot.rotation.x = ease.out(clamp(s.door ?? 0)) * 1.15;
      body.position.y = (s.bounce ?? 0) * 0.04 * Math.sin(TAU * 3 * t);
    },
  };
}

/** A little grave with "MIMPI" carved in it, a dirt mound and a few wilted flowers. */
export function makeGrave() {
  const root = new THREE.Group();
  const stoneM = new THREE.MeshPhysicalMaterial({ color: 0x8a8c90, roughness: 0.85, sheen: 0.2 });
  const stone = mesh(geo.rbox(0.74, 0.98, 0.18, 0.16, 6), stoneM);
  stone.position.y = 0.52;
  stone.rotation.z = -0.06; // a little crooked
  root.add(stone);
  const textTex = canvasTex(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // carved: dark fill with a light lower edge
    ctx.font = "900 150px Arial";
    ctx.fillStyle = "rgba(230,230,230,0.55)";
    ctx.fillText("MIMPI", w / 2 + 3, h * 0.44 + 4);
    ctx.fillStyle = "#2a2b2e";
    ctx.fillText("MIMPI", w / 2, h * 0.44);
    ctx.fillStyle = "#3a3b3e";
    ctx.fillRect(w * 0.42, h * 0.62, w * 0.16, 10);
    ctx.fillRect(w * 0.484, h * 0.58, 10, 70);
  });
  const text = mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshStandardMaterial({ map: textTex, transparent: true, roughness: 0.9 }), { cast: false });
  text.position.set(0, 0.56, 0.093);
  stone.add(text);
  text.position.set(0, 0.04, 0.093);
  const base = mesh(geo.rbox(0.95, 0.12, 0.42, 0.05), stoneM);
  base.position.y = 0.06;
  const mound = blob(MAT.clay(0x3e2c1e, { rough: 1 }), 0.5, 0.13, 0.85);
  mound.position.set(0, 0.0, 0.85);
  root.add(base, mound);
  // moss tufts
  for (const [x, z] of [[-0.4, 0.12], [0.38, 0.2], [0.2, 1.3]]) {
    const m = blob(MAT.fur(0x3f5a2a), 0.09, 0.05, 0.09);
    m.position.set(x, 0.06, z);
    root.add(m);
  }
  // wilted flowers lying on the mound: drooping stems, grey-brown petals
  const r = rng(5);
  const stemM = MAT.clay(0x5e6a38);
  for (let i = 0; i < 4; i++) {
    const x0 = -0.15 + i * 0.1, z0 = 0.55 + r() * 0.15;
    const droop = 0.25 + r() * 0.15;
    const pts = [
      new THREE.Vector3(x0, 0.12, z0 + 0.4),
      new THREE.Vector3(x0 + 0.02, 0.32, z0 + 0.15),
      new THREE.Vector3(x0 + 0.04, 0.4, z0 - 0.08),
      new THREE.Vector3(x0 + 0.06, 0.4 - droop, z0 - 0.2),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    root.add(mesh(taperTube(curve, 0.012, 0.008, 20, 8), stemM));
    const head = new THREE.Group();
    head.position.copy(pts[3]);
    const petalM = MAT.fur([0x7a5a62, 0x8a6a4a, 0x6a5470, 0x8a5a4a][i]);
    for (let k = 0; k < 5; k++) {
      const p = blob(petalM, 0.035, 0.012, 0.055);
      const a = (k / 5) * TAU;
      p.position.set(Math.cos(a) * 0.04, -0.01 - 0.02 * Math.abs(Math.sin(a)), Math.sin(a) * 0.04);
      p.rotation.set(0.9, a, 0);
      head.add(p);
    }
    head.add(blob(MAT.clay(0x4a3a20), 0.022));
    root.add(head);
  }
  // one fallen petal on the stone base
  const fallen = blob(MAT.fur(0x7a5a62), 0.035, 0.01, 0.05);
  fallen.position.set(0.3, 0.13, 0.15);
  root.add(fallen);
  return { root, stone };
}

/** The players' tunnel: a 34 m corridor toward the bright pitch. Origin at the near end, runs to +z. */
export function makeTunnelSet() {
  const root = new THREE.Group();
  const L = 34, W = 5.4, H = 3.5;
  const tileTex = canvasTex(256, 256, (ctx, w, h, r) => {
    ctx.fillStyle = "#cfd3d8";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#9aa0a8";
    ctx.lineWidth = 4;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo((i * w) / 4, 0); ctx.lineTo((i * w) / 4, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, (i * h) / 4); ctx.lineTo(w, (i * h) / 4); ctx.stroke();
    }
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = `rgba(0,0,0,${r() * 0.05})`;
      ctx.fillRect(r() * w, r() * h, 6, 6);
    }
  }, { seed: 3 });
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  tileTex.repeat.set(L / 1.2, 1);
  const floorM = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.55, metalness: 0.1 });
  const floor = mesh(new THREE.PlaneGeometry(W, L + 6), floorM, { cast: false });
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = L / 2;
  root.add(floor);
  // a long red runner down the middle
  const runner = mesh(geo.rbox(1.6, 0.02, L, 0.01), MAT.cloth(0x9a0e1c));
  runner.position.set(0, 0.01, L / 2);
  root.add(runner);
  const redM = MAT.glossy(0x8e0e1c, { rough: 0.35, coat: 0.6 });
  const tileM = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.4 });
  for (const s of [-1, 1]) {
    const dado = mesh(geo.rbox(0.25, 1.3, L, 0.1), redM, { cast: false });
    dado.position.set(s * W / 2, 0.65, L / 2);
    const upper = mesh(new THREE.PlaneGeometry(L, H - 1.3), tileM, { cast: false });
    upper.position.set(s * (W / 2 + 0.1), 1.3 + (H - 1.3) / 2, L / 2);
    upper.rotation.y = -s * Math.PI / 2;
    const rail = mesh(geo.capsule(0.04, L, 10), MAT.metal(0xc8ccd2, { rough: 0.3 }), { cast: false });
    rail.rotation.x = Math.PI / 2;
    rail.position.set(s * (W / 2 - 0.12), 1.4, L / 2);
    root.add(dado, upper, rail);
  }
  const ceil = mesh(new THREE.PlaneGeometry(W + 0.4, L + 6), new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.8, side: THREE.DoubleSide }), { cast: false, recv: false });
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, H, L / 2);
  root.add(ceil);
  // light strips every 3 m
  const stripM = MAT.glow(0xfff1d8, 4.5);
  for (let z = 1.5; z < L; z += 3) {
    const st = mesh(geo.rbox(2.2, 0.06, 0.26, 0.03), stripM, { cast: false });
    st.position.set(0, H - 0.04, z);
    root.add(st);
  }
  // the mouth of the tunnel: blinding floodlit pitch
  const mouth = mesh(new THREE.PlaneGeometry(W, H), MAT.glow(0xdfe8ff, 3.2), { cast: false });
  mouth.position.set(0, H / 2, L + 0.5);
  mouth.rotation.y = Math.PI;
  root.add(mouth);
  // lit by the world's key/fill (warm strips above) and the glow of the pitch: no point lights,
  // they cost every pixel of every character on a small GPU
  return { root, L, W, H };
}

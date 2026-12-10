// finale.js — props for scenes 13–15: popcorn, a generic trophy, a spraying bottle, confetti,
// a small plain flag, the kerbside gutter set, and the ball's imprint on a face.

import * as THREE from "three";
import { MAT, mesh, geo, blob, canvasTex } from "./materials.js";
import { TAU, clamp, ease, rng, hash } from "../anim.js";

/** Striped popcorn bucket with a heap of puffy kernels. ~0.22 m tall. Faces +z. */
export function makePopcorn() {
  const root = new THREE.Group();
  const tex = canvasTex(256, 64, (ctx, w, h) => {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? "#f7f3ea" : "#e11d2e";
      ctx.fillRect((i * w) / 8, 0, w / 8 + 1, h);
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  const cup = mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.2, 32, 1, true), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide }));
  cup.position.y = 0.1;
  root.add(cup);
  const kernelM = MAT.clay(0xfff1c8, { rough: 0.85 });
  const r = rng(77);
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 0.085;
    const k = blob(kernelM, 0.028 + r() * 0.012, 0.024 + r() * 0.01, 0.028 + r() * 0.01, { cast: false });
    k.position.set(Math.cos(a) * d, 0.2 + (0.085 - d) * 0.55 + r() * 0.02, Math.sin(a) * d);
    root.add(k);
  }
  return { root };
}

/** One kernel to hold between the fingers. */
export function makeKernel() {
  return { root: blob(MAT.clay(0xfff1c8, { rough: 0.85 }), 0.03, 0.026, 0.03, { cast: false }) };
}

/** A plain gold cup on a dark plinth, two loop handles. No marks, no likeness of any real trophy. */
export function makeTrophy() {
  const root = new THREE.Group();
  const gold = MAT.metal(0xe8b23a, { rough: 0.22 });
  const profile = [[0, 0], [0.12, 0], [0.12, 0.05], [0.05, 0.08], [0.035, 0.2], [0.05, 0.24], [0.16, 0.34], [0.2, 0.52], [0.19, 0.55], [0.17, 0.53], [0, 0.5]];
  const cup = mesh(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 48), gold);
  const plinth = mesh(geo.rbox(0.26, 0.1, 0.26, 0.03), MAT.clay(0x1a1a1e, { rough: 0.4 }));
  plinth.position.y = -0.05;
  root.add(cup, plinth);
  for (const s of [-1, 1]) {
    const h = mesh(geo.torus(0.07, 0.018, Math.PI * 1.2), gold);
    h.position.set(s * 0.2, 0.42, 0);
    h.rotation.z = s > 0 ? -Math.PI * 0.6 : Math.PI * 1.6;
    root.add(h);
  }
  return { root };
}

/** Sports drink bottle with a spray of droplets out of the cap. update(t, k 0..1 spray strength). */
export function makeSprayBottle(color = 0x2f7de1) {
  const root = new THREE.Group();
  const body = mesh(geo.rbox(0.075, 0.2, 0.075, 0.03), MAT.glossy(color, { rough: 0.2, coat: 1 }));
  body.position.y = 0.1;
  const cap = mesh(geo.cyl(0.022, 0.03, 0.05, 16), MAT.clay(0xf4f4f0));
  cap.position.y = 0.225;
  root.add(body, cap);
  // droplets: a fountain shooting along +y out of the cap
  const dropM = new THREE.MeshStandardMaterial({ color: 0xcfe8ff, emissive: 0x6aa8ff, emissiveIntensity: 0.6, roughness: 0.1, transparent: true, opacity: 0.85 });
  const drops = [];
  for (let i = 0; i < 22; i++) {
    const d = new THREE.Mesh(geo.sphere(12), dropM);
    d.userData.fx = true;
    d.userData.h = [hash(i, 1), hash(i, 2), hash(i, 3)];
    root.add(d);
    drops.push(d);
  }
  return {
    root,
    update(t, k) {
      drops.forEach((d, i) => {
        const [a, b, c] = d.userData.h;
        const age = (t * 1.6 + a) % 1; // each drop loops every 0.6 s
        const v = 3.2 + b * 1.2;
        d.visible = k > 0.05;
        const spread = (c - 0.5) * 0.9;
        d.position.set(spread * age * v * 0.25, 0.25 + v * age * 0.55 - 2.4 * age * age, (b - 0.5) * age * 0.6);
        d.scale.setScalar((0.012 + 0.012 * a) * k * (1 - age * 0.4));
      });
    },
  };
}

/** Confetti: flat paper squares raining and tumbling over a box (w × h × d) above the origin. */
export function makeConfetti(n = 260, box = [8, 6, 6]) {
  const g = new THREE.PlaneGeometry(0.07, 0.045);
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.15, vertexColors: false });
  const mesh = new THREE.InstancedMesh(g, m, n);
  mesh.userData.fx = true;
  mesh.frustumCulled = false;
  const cols = [0xe11d2e, 0xffffff, 0xf2c230, 0xe11d2e, 0xffd23a, 0xf6f3ee];
  const c = new THREE.Color();
  const P = [];
  for (let i = 0; i < n; i++) {
    mesh.setColorAt(i, c.setHex(cols[i % cols.length]));
    P.push([hash(i, 11), hash(i, 12), hash(i, 13), hash(i, 14), hash(i, 15)]);
  }
  const o = new THREE.Object3D();
  return {
    root: mesh,
    /** since: seconds since the burst (negative = hidden). */
    update(t, since) {
      mesh.visible = since >= 0;
      if (!mesh.visible) return;
      P.forEach(([a, b, cc, d, e], i) => {
        const fall = 0.9 + 0.5 * d;
        const y = box[1] * (1 - ((since * fall / box[1] + a) % 1));
        const sw = Math.sin(TAU * (0.6 + e) * since + i) * 0.25;
        o.position.set((b - 0.5) * box[0] + sw, y, (cc - 0.5) * box[2] + 0.2 * Math.cos(TAU * 0.5 * since + i));
        o.rotation.set(TAU * (since * (1 + d) + a), TAU * (since * (0.7 + e) + b), TAU * cc);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** A small plain red flag on a white stick (no logo). Faces +z; the stick runs along +y. */
export function makeHandFlag() {
  const root = new THREE.Group();
  const stick = mesh(geo.capsule(0.008, 0.36, 8), MAT.clay(0xf4f2ee));
  stick.position.y = 0.18;
  const cloth = new THREE.PlaneGeometry(0.22, 0.15, 12, 4);
  cloth.translate(0.11, 0, 0);
  const flag = mesh(cloth, new THREE.MeshStandardMaterial({ color: 0xd0101e, roughness: 0.75, side: THREE.DoubleSide }), { cast: true });
  flag.position.set(0.008, 0.29, 0);
  root.add(stick, flag);
  const base = cloth.attributes.position.array.slice();
  return {
    root,
    update(t, amp = 1) {
      const pos = cloth.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3];
        pos.setZ(i, Math.sin(TAU * (1.3 * t - x * 4)) * 0.025 * (x / 0.22) * amp);
      }
      pos.needsUpdate = true;
      cloth.computeVertexNormals();
    },
  };
}

/**
 * Kerbside: a strip of asphalt, a concrete kerb and pavement, and an open drain in the kerb face
 * with dark water inside. The drain mouth is centred at the origin, opening toward +z (the road).
 * Returns { root, splash: update(t, since) }.
 */
export function makeGutterSet() {
  const root = new THREE.Group();
  const asphalt = mesh(new THREE.PlaneGeometry(14, 8), MAT.clay(0x2b2c30, { rough: 0.92 }), { cast: false, recv: true });
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.position.set(0, 0, 4.2);
  // kerb stones with a gap for the drain
  const kerbM = MAT.clay(0x6a6762, { rough: 0.95 });
  for (const [x, w] of [[-3.95, 7.1], [3.95, 7.1]]) {
    const k = mesh(geo.rbox(w, 0.2, 0.3, 0.03), kerbM, { cast: true, recv: true });
    k.position.set(x, 0.1, 0.0);
    root.add(k);
  }
  const lintel = mesh(geo.rbox(0.8, 0.07, 0.3, 0.02), kerbM, { cast: true, recv: true });
  lintel.position.set(0, 0.165, 0.0);
  root.add(lintel);
  const pave = mesh(geo.rbox(14, 0.18, 3, 0.02), MAT.clay(0x45433f, { rough: 0.95 }), { cast: false, recv: true });
  pave.position.set(0, 0.09, -1.65);
  root.add(asphalt, pave);
  // the drain: a dark box sunk under the road edge, a sloping lip, a grate on the road side
  const pitM = MAT.clay(0x0b0c0e, { rough: 1 });
  const pit = mesh(geo.rbox(0.82, 0.5, 0.75, 0.04), pitM, { cast: false });
  pit.position.set(0, -0.26, 0.12);
  root.add(pit);
  const hole = mesh(new THREE.PlaneGeometry(0.76, 0.42), pitM, { cast: false });
  hole.rotation.x = -Math.PI / 2;
  hole.position.set(0, 0.002, 0.38);
  root.add(hole);
  // the grate is missing: just a worn concrete frame round an open black hole
  hole.position.y = 0.006;
  for (const [x, z, w, d] of [[0, 0.62, 0.9, 0.06], [-0.42, 0.38, 0.06, 0.5], [0.42, 0.38, 0.06, 0.5]]) {
    const rim = mesh(geo.rbox(w, 0.03, d, 0.01), kerbM, { cast: false, recv: true });
    rim.position.set(x, 0.012, z);
    root.add(rim);
  }
  // water deep in the drain, a little shine
  const water = mesh(new THREE.PlaneGeometry(0.74, 0.6), new THREE.MeshStandardMaterial({ color: 0x0f1a14, roughness: 0.05, metalness: 0.2 }), { cast: false });
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.32, 0.12);
  root.add(water);
  // splash: a ring and droplets that jump up out of the drain
  const splashM = new THREE.MeshStandardMaterial({ color: 0xd8e6ee, emissive: 0x8aa8b8, emissiveIntensity: 0.08, roughness: 0.1, transparent: true });
  const ring = mesh(geo.torus(0.13, 0.007), splashM, { cast: false });
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.012, 0.38);
  ring.userData.fx = true;
  root.add(ring);
  const drops = [];
  for (let i = 0; i < 14; i++) {
    const d = new THREE.Mesh(geo.sphere(10), splashM);
    d.userData.fx = true;
    d.userData.h = [hash(i, 21), hash(i, 22), hash(i, 23)];
    root.add(d);
    drops.push(d);
  }
  return {
    root,
    splash(t, since) {
      const on = since >= 0 && since < 0.9;
      ring.visible = on;
      drops.forEach((d) => (d.visible = on));
      if (!on) return;
      const e = ease.out(clamp(since / 0.5));
      ring.scale.setScalar(0.35 + 1.15 * e);
      splashM.opacity = 1 - clamp(since / 0.9);
      drops.forEach((d) => {
        const [a, b, c] = d.userData.h;
        const ang = a * TAU, v = 2.4 + b * 1.4, s = since;
        d.position.set(Math.cos(ang) * 0.35 * s * (0.5 + c), 0.01 + v * s - 4.9 * s * s, 0.38 + Math.sin(ang) * 0.3 * s * (0.5 + c));
        d.scale.setScalar(0.02 + 0.015 * c);
      });
    },
  };
}

/** The ball's print on a face: a faint red round mark with a pentagon pattern. Faces +z. */
export function makeBallMark() {
  const tex = canvasTex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w * 0.5);
    g.addColorStop(0, "rgba(225,60,60,0.75)");
    g.addColorStop(1, "rgba(225,60,60,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(150,20,30,0.55)";
    ctx.lineWidth = 7;
    const pent = (cx, cy, r) => {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU - Math.PI / 2;
        i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.stroke();
    };
    pent(w / 2, h / 2, 30);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      pent(w / 2 + Math.cos(a) * 72, h / 2 + Math.sin(a) * 72, 24);
    }
  });
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4 });
  const root = mesh(new THREE.PlaneGeometry(0.2, 0.2), m, { cast: false });
  root.userData.fx = true;
  return { root, material: m };
}

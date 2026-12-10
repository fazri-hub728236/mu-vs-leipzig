// match.js — match props for scenes 4–6: the ball, the chickens' framed photo and scarves,
// comic speed lines, dust behind runners and whistle rings.

import * as THREE from "three";
import { MAT, mesh, geo, canvasTex, puffTexture } from "./materials.js";
import { TAU, hash } from "../anim.js";

/** Football: white with dark patches. Radius 0.11 m, centre at the origin. */
export function makeBall() {
  const tex = canvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = "#f6f5f1";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#1d1e22";
    for (let row = 0; row < 4; row++) {
      const polar = row === 0 || row === 3;
      for (let i = 0; i < 6; i++) {
        const x = ((i + (row % 2) * 0.5) / 6) * w, y = ((row + 0.5) / 4) * h;
        const rr = polar ? 16 : 26;
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * TAU - Math.PI / 2;
          ctx.lineTo(x + Math.cos(a) * rr * (polar ? 2.2 : 1), y + Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  });
  const m = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const ball = mesh(new THREE.SphereGeometry(0.11, 32, 20), m);
  const root = new THREE.Group();
  root.add(ball);
  return { root, ball };
}

/** A framed photo of an old scoreboard: "MU 0 – 1 AYM". Faces +z, about 0.42 × 0.32 m. */
export function makeFramedPhoto() {
  const root = new THREE.Group();
  const frame = mesh(geo.rbox(0.42, 0.32, 0.035, 0.012, 3), MAT.glossy(0x8a5a2e, { rough: 0.4, coat: 0.6 }));
  root.add(frame);
  const tex = canvasTex(
    512,
    384,
    (ctx, w, h, r) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#1a2233");
      g.addColorStop(1, "#0d1018");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#08090c";
      ctx.fillRect(30, 80, w - 60, 210);
      ctx.strokeStyle = "#3a3f4a";
      ctx.lineWidth = 8;
      ctx.strokeRect(30, 80, w - 60, 210);
      // fit the line inside the board whatever font actually loaded
      let size = 110;
      do ctx.font = `${size}px 'Bebas Neue', Oswald, sans-serif`;
      while (ctx.measureText("MU 0 – 1 AYM").width > w - 110 && (size -= 4) > 40);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "#ffb020";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#ffc23a";
      ctx.fillText("MU 0 – 1 AYM", w / 2, 190);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255,220,170,0.12)"; // an old print: warm fade and specks
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.05 + r() * 0.08})`;
        ctx.fillRect(r() * w, r() * h, 2, 2);
      }
    },
    { seed: 33 },
  );
  const photo = mesh(new THREE.PlaneGeometry(0.36, 0.26), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3 }), { cast: false });
  photo.position.z = 0.019;
  root.add(photo);
  return { root };
}

/** A small knitted scarf for a chicken: a ring round the neck and two hanging ends. */
export function makeMiniScarf(c1 = 0xf2c230, c2 = 0x2a6a3a) {
  const root = new THREE.Group();
  const ring = mesh(geo.torus(0.11, 0.035), MAT.cloth(c1));
  ring.rotation.x = Math.PI / 2;
  root.add(ring);
  [[-0.04, 0.16, c1, c2], [0.045, 0.13, c2, c1]].forEach(([x, len, c, cs], i) => {
    const end = mesh(geo.rbox(0.05, len, 0.022, 0.01), MAT.cloth(c));
    end.position.set(x, -len / 2 + 0.01, 0.115);
    end.rotation.z = i ? -0.12 : 0.1;
    const stripe = mesh(geo.rbox(0.052, 0.022, 0.024, 0.008), MAT.cloth(cs));
    stripe.position.y = -len / 2 + 0.03;
    end.add(stripe);
    root.add(end);
  });
  return { root };
}

/**
 * Comic speed lines behind a runner: thin white streaks (marked fx, so AO/DOF skip them).
 * Parent to the runner's root (character faces +z, streaks trail along -z). update(t, k 0..1).
 */
export function makeSpeedLines(seed = 1, n = 7) {
  const root = new THREE.Group();
  const lines = [];
  for (let i = 0; i < n; i++) {
    const len = 1.2 + hash(i, seed) * 1.6;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide });
    const geom = new THREE.PlaneGeometry(0.035, len);
    const l = new THREE.Mesh(geom, mat);
    l.rotation.x = Math.PI / 2;
    l.userData = { fx: true, len, y: 0.25 + hash(i, seed + 1) * 1.45, x: (hash(i, seed + 2) - 0.5) * 0.9, ph: hash(i, seed + 3) };
    const l2 = new THREE.Mesh(geom, mat); // crossed streak, so it reads from the side too
    l2.rotation.y = Math.PI / 2;
    l2.userData.fx = true;
    l.add(l2);
    root.add(l);
    lines.push(l);
  }
  return {
    root,
    update(t, k = 1) {
      root.visible = k > 0.01;
      for (const l of lines) {
        const u = l.userData;
        const flick = 0.5 + 0.5 * Math.sin(TAU * (3.1 + u.ph * 2) * t + u.ph * 20);
        l.position.set(u.x, u.y, -0.55 - u.len / 2 - 0.4 * flick);
        l.material.opacity = k * (0.25 + 0.55 * flick);
      }
    },
  };
}

/**
 * Dust kicked up behind a runner, in world space (add to the scene group, not to the runner):
 * update(t, pathAt, k) where pathAt(time) → [x, z] is the runner's ground position at that time.
 */
export function makeDust(seed = 1, n = 6) {
  const root = new THREE.Group();
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), color: 0xd8c8a8, transparent: true, depthWrite: false, opacity: 0.6 }));
    root.add(s);
    puffs.push(s);
  }
  return {
    root,
    update(t, pathAt, k = 1) {
      root.visible = k > 0.01;
      puffs.forEach((s, i) => {
        const age = (t * 1.8 + i / n + hash(i, seed) * 0.1) % 1;
        const [x, z] = pathAt(t - age * 0.55);
        const sz = 0.35 + 1.1 * age;
        s.position.set(x + (hash(i, seed + 4) - 0.5) * 0.4, 0.15 + 0.45 * age, z + (hash(i, seed + 5) - 0.5) * 0.4);
        s.scale.set(sz, sz * 0.8, 1);
        s.material.opacity = k * 0.55 * (1 - age) * Math.min(1, age * 6);
      });
    },
  };
}

/** Short sound rings (a whistle blast): add at the mouth, facing +z. update(t, since seconds). */
export function makeBlastRings(color = 0xffffff, n = 3) {
  const root = new THREE.Group();
  const rings = [];
  for (let i = 0; i < n; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 8, 40), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
    r.userData.fx = true;
    root.add(r);
    rings.push(r);
  }
  return {
    root,
    update(t, since) {
      root.visible = since != null && since >= 0 && since < 1.2;
      if (!root.visible) return;
      rings.forEach((r, i) => {
        const l = (since * 1.6 + i / n) % 1;
        r.position.z = 0.05 + 0.45 * l;
        r.scale.setScalar(0.4 + 2.2 * l);
        r.material.opacity = 0.85 * (1 - l) * Math.min(1, (1.2 - since) * 3);
      });
    },
  };
}

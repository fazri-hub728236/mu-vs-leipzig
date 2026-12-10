// gags.js — comic props for scenes 7–9: the coach's light bulb idea and the judges' score paddles.

import * as THREE from "three";
import { MAT, mesh, geo, canvasTex } from "./materials.js";
import { TAU, clamp, ease } from "../anim.js";

/** An idea bulb that pops on above a head. update(t, k 0..1): pops in, then glows and pulses. */
export function makeLightBulb() {
  const root = new THREE.Group();
  const pop = new THREE.Group();
  root.add(pop);
  const glassM = new THREE.MeshStandardMaterial({ color: 0xfff4c8, emissive: 0xffd45a, emissiveIntensity: 0, roughness: 0.25, transparent: true, opacity: 0.92 });
  const glass = mesh(new THREE.SphereGeometry(0.11, 32, 20), glassM, { cast: false });
  glass.scale.set(1, 1.08, 1);
  glass.position.y = 0.11;
  const neck = mesh(geo.cyl(0.045, 0.06, 0.07, 24), glassM, { cast: false });
  neck.position.y = 0.0;
  const screw = mesh(geo.cyl(0.042, 0.042, 0.06, 24), MAT.metal(0xb8b4aa, { rough: 0.3 }), { cast: false });
  screw.position.y = -0.06;
  pop.add(glass, neck, screw);
  // rays: short rounded bars around the bulb, screen-only (fx)
  const rayM = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, depthWrite: false });
  const rays = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const r = new THREE.Mesh(geo.capsule(0.012, 0.07, 8), rayM);
    r.userData.fx = true;
    r.userData.a = a;
    r.rotation.z = a - Math.PI / 2;
    pop.add(r);
    rays.push(r);
  }
  return {
    root,
    update(t, k) {
      root.visible = k > 0.001;
      if (!root.visible) return;
      const s = ease.back(clamp(k / 0.35));
      pop.scale.setScalar(Math.max(0.001, s));
      const on = clamp((k - 0.2) / 0.3);
      const pulse = 0.85 + 0.15 * Math.sin(TAU * 2.2 * t);
      glassM.emissiveIntensity = 3.2 * on * pulse;
      rays.forEach((r) => {
        const d = 0.21 + 0.03 * Math.sin(TAU * 2.2 * t + r.userData.a);
        r.position.set(Math.cos(r.userData.a) * d, 0.11 + Math.sin(r.userData.a) * d, 0);
      });
      rayM.opacity = on * pulse;
    },
  };
}

/** A parking ticket: a slip of paper with "TILANG" in red. Faces +z, 0.21 × 0.3 m. */
export function makeTicket() {
  const tex = canvasTex(256, 360, (ctx, w, h) => {
    ctx.fillStyle = "#f7f3e6";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#e11d2e";
    ctx.fillRect(0, 0, w, 96);
    ctx.fillStyle = "#ffffff";
    ctx.font = "84px 'Bebas Neue', Oswald, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("TILANG", w / 2, 54);
    ctx.fillStyle = "#3a3a40";
    for (let i = 0; i < 7; i++) ctx.fillRect(28, 130 + i * 30, i % 3 === 2 ? 120 : 200, 9);
  });
  const root = new THREE.Group();
  const paper = mesh(new THREE.PlaneGeometry(0.21, 0.3), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide }), { cast: false });
  root.add(paper);
  return { root };
}

/** Little cartoon stars circling above a dizzy head. update(t, k 0..1). */
export function makeDizzyStars(n = 4) {
  const root = new THREE.Group();
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + Math.PI / 2;
    const r = i % 2 ? 0.045 : 0.1;
    i ? shape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 3 });
  g.center();
  const m = new THREE.MeshStandardMaterial({ color: 0xffd23a, emissive: 0xffb300, emissiveIntensity: 1.2, roughness: 0.4 });
  const stars = [];
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(g, m);
    s.userData.fx = true;
    root.add(s);
    stars.push(s);
  }
  return {
    root,
    update(t, k) {
      root.visible = k > 0.01;
      if (!root.visible) return;
      const sc = ease.out(clamp(k / 0.3)) * (1 - clamp((k - 0.85) / 0.15));
      stars.forEach((s, i) => {
        const a = TAU * (0.9 * t + i / n);
        s.position.set(Math.cos(a) * 0.32, 0.04 * Math.sin(a * 2), Math.sin(a) * 0.32);
        s.rotation.set(0, -a, TAU * 1.5 * t);
        s.scale.setScalar(Math.max(0.001, sc));
      });
    },
  };
}

/** A judge's score paddle: white rounded board with a big number on a short handle. Faces +z. */
export function makeScorePaddle(text = "10") {
  const root = new THREE.Group();
  const tex = canvasTex(256, 192, (ctx, w, h) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#e11d2e";
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = "#0a0a0b";
    ctx.font = "150px 'Bebas Neue', Oswald, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, w / 2, h / 2 + 8);
  });
  const board = mesh(geo.rbox(0.34, 0.26, 0.02, 0.02, 3), MAT.clay(0xf6f4ee));
  const face = mesh(new THREE.PlaneGeometry(0.31, 0.23), new THREE.MeshStandardMaterial({ map: tex, color: 0xb8b4ac, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 }), { cast: false });
  face.position.z = 0.011;
  const handle = mesh(geo.capsule(0.014, 0.2, 8), MAT.clay(0x8a5a2e));
  handle.position.y = -0.22;
  root.add(board, face, handle);
  return { root };
}

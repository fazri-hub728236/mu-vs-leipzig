// Scene 11 — "Pelatih panik! Tidak ada bus? Pemain MU berbaris jadi bus. Akhirnya mereka berguna...
// sebagai kendaraan."
// 11A the MU coach runs along the touchline in a panic, hands on his head · 11B the players form a
//     "bus": two crouch as front wheels, two as rear wheels, three stand shoulder to shoulder as the
//     body, one at the front steers an invisible wheel, one presses the "horn" · 11C the bulls stop
//     and tilt their heads, baffled.

import * as THREE from "three";
import { POSE, BULL_POSE, SKINS, makePlayer, makeCoach, makeBull, makeBlastRings } from "../assets.js";
import { ramp, ease, clamp, lerp, hash, noise, TAU } from "../anim.js";
import { cameraAt, shotAt } from "../film.js";

const HAIR = ["cepak", "keriting", "jambul", "rapi"];

/** Crouched as a wheel: knees deep, arms forming a round rim, a little roll. */
function wheel(t, seed) {
  const r = Math.sin(TAU * 1.6 * t + seed);
  return {
    bob: -0.42,
    lean: 0.35,
    head: { x: -0.1, z: 0.05 * r },
    armL: { raise: 1.2, fwd: 1.0, bend: 1.5 + 0.1 * r },
    armR: { raise: 1.2, fwd: 1.0, bend: 1.5 - 0.1 * r },
    legL: { fwd: 1.25, bend: 2.1, out: 0.2 },
    legR: { fwd: 1.25, bend: 2.1, out: 0.2 },
  };
}

/** Hands on the head while running in a panic. */
function panicRun(t) {
  const p = POSE.scaredRun(t, 2.4);
  p.armL = { raise: 2.6, fwd: 0.45, bend: 2.0 };
  p.armR = { raise: 2.6, fwd: 0.45, bend: 2.0 };
  p.lean = -0.05;
  return p;
}

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();

    // 11A coach on the south touchline
    const coach = makeCoach({ seed: 1101 });
    group.add(coach.root);
    const CZ = 35.0;
    const coachX = (tl) => -14 + 5.4 * tl;

    // 11B the human bus, pointing -z (its front toward the camera side), centred at BXZ
    const BXZ = new THREE.Vector3(-45, 0, 0);
    const parts = [];
    const add = (role, dx, dz, i) => {
      const p = makePlayer({ seed: 1110 + i, skin: SKINS[(i * 5 + 1) % SKINS.length], hairStyle: HAIR[i % 4] });
      p.root.position.set(BXZ.x + dx, 0, BXZ.z + dz);
      p.root.rotation.y = Math.PI; // everyone faces -z, the way the "bus" drives
      group.add(p.root);
      parts.push({ p, role, i });
      return p;
    };
    add("wheel", -0.62, -1.35, 0);
    add("wheel", 0.62, -1.35, 1);
    add("wheel", -0.62, 1.75, 2);
    add("wheel", 0.62, 1.75, 3);
    add("body", 0, -0.45, 4);
    add("body", 0, 0.35, 5);
    add("body", 0, 1.15, 6);
    const driver = add("driver", -0.32, -2.3, 7);
    add("horn", 0.36, -2.3, 8);
    const rings = makeBlastRings(0xffffff, 3);
    rings.root.position.set(BXZ.x + 0.36, 1.25, BXZ.z - 2.8);
    rings.root.rotation.y = Math.PI;
    group.add(rings.root);
    const HONKS = [L(99.35), L(100.55), L(101.75), L(102.6)];

    // 11C bulls that stop dead and tilt their heads
    const bulls = [];
    [[-37.4, -0.2], [-36.8, 1.4], [-38.2, 2.8]].forEach(([x, z], i) => {
      const b = makeBull({ seed: 1130 + i });
      group.add(b.root);
      b.home = new THREE.Vector3(x, 0, z);
      bulls.push(b);
    });
    const STOP = L(101.25);

    const shots = [
      // 11A tracking the coach, 3/4 front, he runs toward the lens
      { t0: 0, t1: L(98.0), a: { pos: [-9.6, 1.6, 31.6], target: [-13.6, 1.45, 35], mm: 40, aperture: 0.0012 }, b: { pos: [-1.2, 1.6, 31.9], target: [-1.8, 1.5, 35], mm: 40, aperture: 0.0012 } },
      // 11B the human bus, 3/4 from the front
      { t0: L(98.0), t1: L(101.2), a: { pos: [BXZ.x + 3.4, 1.55, BXZ.z - 6.6], target: [BXZ.x - 0.1, 0.85, BXZ.z - 0.4], mm: 35, aperture: 0.0008 }, b: { pos: [BXZ.x + 2.8, 1.45, BXZ.z - 6.0], target: [BXZ.x - 0.1, 0.85, BXZ.z - 0.4], mm: 35, aperture: 0.0008 } },
      // 11C the bulls, past the bus
      { t0: L(101.2), t1: sc.end - sc.start, a: { pos: [-45.2, 1.9, 1.2], target: [-37.4, 1.55, 1.2], mm: 35, aperture: 0.0008 }, b: { pos: [-44.6, 1.9, 1.2], target: [-37.4, 1.6, 1.2], mm: 35, aperture: 0.0008 } },
    ];

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        stage.setShot(cameraAt(shot, tl));
        if (shot === shots[0]) stage.setShadowFocus(new THREE.Vector3(coachX(tl), 0, CZ), 6);
        else stage.setShadowFocus(new THREE.Vector3(-41.5, 0, 0.8), 9);
        stadium.update(t, { crowd: { excite: 0.1, leave: { t0: sc.start - 17, t1: sc.start - 1.5, frac: 0.72 } } });
        ctx.ui.bug = { show: 1, score: [1, 1], clock: 66 * 60 + 10 + tl * 8 };

        // coach
        coach.root.position.set(coachX(tl), 0, CZ);
        coach.root.rotation.y = Math.PI / 2; // running +x
        coach.update(t, { pose: panicRun(t), expr: "panik", look: { x: -0.4, y: 0.1 }, sweat: 1 });

        // the bus: a slow "drive" sway, driver steers, horn honks
        const sway = 0.05 * Math.sin(TAU * 0.6 * t);
        let honk = 0;
        HONKS.forEach((h) => (honk = Math.max(honk, ramp(tl, h - 0.12, h) * (1 - ramp(tl, h + 0.18, h + 0.35)))));
        const lastHonk = HONKS.filter((h) => tl >= h).pop();
        rings.update(t, lastHonk !== undefined ? tl - lastHonk : -1);
        for (const { p, role, i } of parts) {
          let pose;
          if (role === "wheel") pose = wheel(t, i);
          else if (role === "body") pose = POSE.busLine(t, 1110 + i);
          else if (role === "driver") {
            const st = 0.45 * Math.sin(TAU * 0.5 * t);
            pose = POSE.stand(t, 1117);
            pose.armL = { raise: 1.3 + 0.3 * st, fwd: 1.25, bend: 0.9 };
            pose.armR = { raise: 1.3 - 0.3 * st, fwd: 1.25, bend: 0.9 };
            pose.twist = 0.12 * st;
          } else {
            pose = POSE.stand(t, 1118);
            pose.armR = { raise: 1.1 + 0.25 * honk, fwd: 1.4, bend: 0.25 - 0.2 * honk };
            pose.lean = 0.08 * honk;
          }
          pose.twist = (pose.twist ?? 0) + sway;
          const expr = role === "driver" ? "bangga" : role === "horn" ? (honk > 0.3 ? "pesta" : "senang") : role === "wheel" ? "gugup" : "netral";
          p.update(t + i * 0.2, { pose, expr, look: { x: 0, y: 0 } });
        }

        // bulls: trotting in, then stop dead and tilt their heads
        bulls.forEach((b, i) => {
          const stop = ease.out(ramp(tl, STOP + i * 0.08, STOP + 0.5 + i * 0.08));
          const run = (1 - stop) * 2.2;
          b.root.position.set(b.home.x + 5.5 - 5.5 * stop - (tl - STOP < 0 ? 0 : 0), 0, b.home.z);
          b.root.rotation.y = -Math.PI / 2 + (i - 1) * 0.12;
          const pose = stop < 0.5 ? BULL_POSE.charge(t, 2.1, i * 0.3) : BULL_POSE.stand(t, 1130 + i);
          const tilt = ease.back(ramp(tl, STOP + 0.55 + i * 0.12, STOP + 1.0 + i * 0.12));
          pose.head = { ...(pose.head ?? {}), z: (i % 2 ? -0.42 : 0.42) * tilt, x: -0.05 * tilt };
          b.update(t + i, { pose, expr: tilt > 0.3 ? "bingung" : "marah", look: { x: 0.2 * (i - 1), y: 0.05 }, snort: run > 0.5 ? 0.6 : 0 });
        });
      },
    };
  },
};

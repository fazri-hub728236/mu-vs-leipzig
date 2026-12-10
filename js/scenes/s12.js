// Scene 12 — "Dua puluh empat tembakan! Bek MU memblok pakai muka, perut, sampai pantat. Karena pakai
// kaki... mereka memang tidak pernah bisa."
// 12A a bull fires shot after shot while "TEMBAKAN LEI" counts up fast from 1 to 24 · then a quick
//     slow-motion montage: 12B a defender blocks with his FACE (his cheeks dent like rubber) · 12C with
//     his BELLY (the ball bounces off) · 12D with his BACKSIDE (he is launched forward and lands
//     flat). After every block little stars circle his head.
//
// MU's goal is -x. Defenders stand at x = -47.5 facing +x (the shooters).

import * as THREE from "three";
import { POSE, SKINS, makePlayer, makeBull, makeBall, makeDizzyStars } from "../assets.js";
import { ramp, ease, clamp, lerp, TAU } from "../anim.js";
import { cameraAt, shotAt } from "../film.js";

const SLOW = 0.3; // slow-motion factor inside the block shots

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();

    // 12A the shooter and a stream of balls
    const shooter = makeBull({ seed: 1201 });
    const SP = new THREE.Vector3(-34, 0, 0.5);
    shooter.root.position.copy(SP);
    shooter.root.rotation.y = -Math.PI / 2;
    group.add(shooter.root);
    const volley = [0, 1, 2, 3, 4].map(() => {
      const b = makeBall();
      group.add(b.root);
      return b;
    });
    const PERIOD = 0.38;

    // three defenders, one per block, each with his own stars
    const mk = (seed, skin, hair, z) => {
      const p = makePlayer({ seed, skin, hairStyle: hair });
      p.root.position.set(-47.5, 0, z);
      p.root.rotation.y = Math.PI / 2;
      group.add(p.root);
      const stars = makeDizzyStars(4);
      group.add(stars.root);
      return { p, stars };
    };
    const D = [mk(1210, SKINS[1], "keriting", -6), mk(1211, SKINS[3], "cepak", 0), mk(1212, SKINS[0], "jambul", 6)];
    D[2].p.root.rotation.y = -Math.PI / 2; // the third shows his backside to the shot
    const blockBall = makeBall();
    group.add(blockBall.root);

    // shot windows (real time) and impact times (real time)
    const W = [
      { t0: L(105.3), t1: L(106.95), hit: L(106.4) }, // face
      { t0: L(106.95), t1: L(107.72), hit: L(107.28) }, // belly
      { t0: L(107.72), t1: sc.end - sc.start, hit: L(107.98) }, // butt
    ];
    // slow time inside a block window: seconds of action since its start
    const slow = (w, tl) => (tl - w.t0) * SLOW;
    const sHit = (w) => (w.hit - w.t0) * SLOW;

    const head = new THREE.Vector3();
    const shots = [
      // 12A the barrage, from beside the goal looking at the shooter
      { t0: 0, t1: W[0].t0, a: { pos: [-42.2, 1.05, 2.6], target: [-34, 1.35, 0.4], mm: 40, aperture: 0.0012 }, b: { pos: [-41.3, 1.0, 2.4], target: [-34, 1.35, 0.4], mm: 40, aperture: 0.0012 }, shake: 0.05 },
      // 12B face
      { t0: W[0].t0, t1: W[0].t1, a: { pos: [-45.6, 1.62, -4.65], target: [-47.5, 1.55, -6], mm: 50, aperture: 0.0018 }, b: { pos: [-45.8, 1.6, -4.8], target: [-47.5, 1.55, -6], mm: 50, aperture: 0.0018 } },
      // 12C belly
      { t0: W[1].t0, t1: W[1].t1, a: { pos: [-44.9, 1.15, 1.75], target: [-47.4, 1.0, 0], mm: 45, aperture: 0.0015 }, b: { pos: [-45.1, 1.15, 1.6], target: [-47.4, 1.0, 0], mm: 45, aperture: 0.0015 } },
      // 12D backside: wider, so the launch and landing fit
      { t0: W[2].t0, t1: W[2].t1, a: { pos: [-47.0, 1.5, 11.6], target: [-48.8, 0.8, 6], mm: 35, aperture: 0.0008 }, b: { pos: [-48.0, 1.3, 10.9], target: [-50.6, 0.45, 6], mm: 35, aperture: 0.0008 } },
    ];

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        const si = shots.indexOf(shot);
        stage.setShot(cameraAt(shot, tl));
        stage.setShadowFocus(si === 0 ? SP.clone() : new THREE.Vector3(-47.8, 0, D[Math.max(0, si - 1)].p.root.position.z), si === 0 ? 8 : 5);
        stadium.update(t, { crowd: { excite: 0.1, leave: { t0: sc.start - 25, t1: sc.start - 9, frac: 0.72 } } });

        // counter: 1 → 24 fast during the barrage, then holds; smaller once the montage starts
        const n = Math.max(1, Math.min(24, Math.floor(1 + 23 * ease.inOut(ramp(tl, 0.1, L(105.1))))));
        const vis = ramp(tl, 0.05, 0.3);
        ctx.ui.big = { text: `TEMBAKAN LEI  ${n}`, k: ease.out(vis), size: si === 0 ? 104 : 72 };
        ctx.ui.bug = { show: 0, score: [1, 1], clock: 70 * 60 };

        // 12A: the shooter kicks every PERIOD, balls streak past the lens
        const ph = (tl % PERIOD) / PERIOD;
        shooter.update(t, { pose: POSE.kick(ph), expr: "marah", snort: 0.5, look: { x: 0, y: -0.1 } });
        volley.forEach((b, i) => {
          const k0 = Math.floor(tl / PERIOD) - i;
          const age = tl - k0 * PERIOD - PERIOD * 0.6;
          const on = si === 0 && age > 0 && age < 0.8;
          b.root.visible = on;
          if (!on) return;
          const side = ((k0 * 7) % 5) - 2;
          b.root.position.set(SP.x - 0.6 - age * 24, 0.2 + age * 2.2 - age * age * 1.5, SP.z + side * 0.35 * age * 3);
          b.ball.rotation.z = age * 40;
        });

        // the defenders
        D.forEach(({ p, stars }, i) => {
          const w = W[i];
          const s = tl < w.t0 ? 0 : slow(w, tl); // action seconds
          const h = sHit(w);
          const after = s - h; // > 0 after the impact
          const hit = ease.out(clamp(after / 0.12));
          let pose = POSE.stand(t, 1210 + i);
          let expr = "gugup";
          p.root.position.set(-47.5, 0, p.root.position.z);
          p.root.rotation.x = 0;
          p.rig.head.scale.set(1, 1, 1);
          p.rig.torso.scale.set(1, 1, 1);
          if (i === 0) {
            pose = after > 0 ? POSE.blockFace(Math.min(1, after / 0.2), t) : POSE.stand(t, 1210);
            // rubber cheek dent: squashed front to back, bulging sideways, springs back with a wobble
            // the ball sinks in and HOLDS (face pancaked flat), then the head springs back like jelly
            const HOLD = 0.14;
            const d = after <= 0 ? 0 : after < HOLD ? ease.out(clamp(after / 0.04)) : Math.exp(-(after - HOLD) * 3.2) * Math.cos((after - HOLD) * 19);
            p.rig.head.scale.set(1 + 0.5 * d, 1 - 0.16 * d, 1 - 0.62 * d);
            expr = after > 0 ? "pingsan" : "takut";
          } else if (i === 1) {
            pose = after > 0 ? POSE.blockBelly(Math.min(1, after / 0.15) * Math.max(0.4, 1 - after * 0.6)) : POSE.stand(t, 1211);
            const d = after > 0 ? Math.exp(-after * 6) * Math.cos(after * 20) : 0;
            p.rig.torso.scale.set(1 + 0.12 * d, 1 - 0.05 * d, 1 - 0.22 * d);
            expr = after > 0 ? { from: "kaget", to: "pingsan", k: clamp(after * 2) } : "takut";
          } else {
            // bent over before the hit; then launched forward (-x) in an arc, flat on landing
            const fly = ease.out(clamp(after / 0.55));
            pose = POSE.blockButt(clamp(s / 0.12));
            if (after > 0) {
              // flying superman-style, then flat on his front
              pose = POSE.stand(t, 1212);
              pose.armL = { raise: 2.8, fwd: 0.3, bend: 0.2 };
              pose.armR = { raise: 2.8, fwd: 0.3, bend: 0.2 };
              pose.legL = { fwd: -0.2 * (1 - fly), bend: 0.3 };
              pose.legR = { fwd: 0.1, bend: 0.4 };
            }
            if (after > 0) {
              const air = clamp(after / 0.55);
              p.root.position.set(-47.5 - 2.6 * fly, 1.0 * Math.sin(Math.PI * air) + 0.2 * air, p.root.position.z);
              p.root.rotation.set(0, -Math.PI / 2, 0);
              p.root.rotateX(1.42 * ease.out(clamp(after / 0.3))); // tips forward, face-down, as he flies
            }
            expr = after > 0 ? "pingsan" : "gugup";
          }
          p.update(t + i, { pose, expr, look: { x: 0, y: 0 }, blink: after <= 0 });

          // stars over his head after the block
          p.rig.head.updateWorldMatrix(true, false);
          p.rig.head.getWorldPosition(head);
          stars.root.position.set(head.x, head.y + (i === 2 ? 0.25 : 0.42), head.z);
          stars.update(t, tl < w.t0 || tl > w.t1 + 0.01 ? 0 : clamp((after - 0.12) / 0.5) * 0.85);
        });

        // the block ball, per window
        const wi = si - 1;
        blockBall.root.visible = wi >= 0;
        if (wi >= 0) {
          const w = W[wi];
          const s = slow(w, tl), h = sHit(w);
          const z = D[wi].p.root.position.z;
          const contact = [new THREE.Vector3(-47.25, 1.58, z), new THREE.Vector3(-47.18, 1.02, z), new THREE.Vector3(-47.85, 0.95, z)][wi];
          const v = 18 * SLOW / SLOW; // real ball speed (m per action second)
          if (s < h) {
            const back = (h - s) * v;
            blockBall.root.position.set(contact.x + back, contact.y + back * 0.02, contact.z);
          } else {
            const a = wi === 0 ? Math.max(0, s - h - 0.14) : s - h; // the face holds the ball a beat
            if (wi === 0 && a === 0) contact.x -= 0.12 * ease.out(clamp((s - h) / 0.04)); // pressed into the cheek
            const out = [new THREE.Vector3(4, 5, 2.5), new THREE.Vector3(9, 2.2, -1), new THREE.Vector3(5, 2.6, 1.5)][wi];
            blockBall.root.position.set(contact.x + out.x * a, contact.y + out.y * a - 4.9 * a * a, contact.z + out.z * a);
          }
          blockBall.ball.rotation.z = s * 25;
          // squash at the contact
          const sq = Math.exp(-Math.abs(s - h) * 25);
          blockBall.ball.scale.set(1 - 0.3 * sq, 1 + 0.12 * sq, 1 + 0.12 * sq);
        }
      },
    };
  },
};

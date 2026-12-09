// Scene 3 — "Di lorong, pemain MU gemetar. Kasihan... mereka belum pernah lihat lawan yang serius."
// 3A the tunnel: MU players lined up, knees knocking, sweating, one hiding behind a teammate;
//    beside them eleven bulls standing tall, snorting steam · 3B close-up: the lead bull slowly
//    turns his head to the MU players · 3C close-up: the MU player swallows hard.

import * as THREE from "three";
import { POSE, BULL_POSE, SKINS, makePlayer, makeBull, makeTunnelSet } from "../assets.js";
import { ramp, ease, clamp, hash } from "../anim.js";
import { cameraAt, shotAt } from "../film.js";

export default {
  build(ctx, sc) {
    const { stage, worlds } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();
    const set = makeTunnelSet();
    group.add(set.root);

    // both lines face the pitch (+z); MU on the left wall, the bulls on the right
    const HAIR = ["cepak", "keriting", "jambul", "rapi"];
    const mu = [];
    for (let i = 0; i < 10; i++) {
      const p = makePlayer({ seed: 101 + i, skin: SKINS[(i * 3) % SKINS.length], hairStyle: HAIR[i % 4] });
      p.root.position.set(-1.25 + (hash(i, 4) - 0.5) * 0.12, 0, 18.4 - i * 1.2);
      p.root.rotation.y = 0.05;
      group.add(p.root);
      mu.push(p);
    }
    // the eleventh hides behind the first, peeking out
    const hider = makePlayer({ seed: 131, skin: 0xc98a62, hairStyle: "keriting" });
    hider.root.position.set(-1.55, 0, 17.75);
    hider.root.rotation.y = 0.35;
    group.add(hider.root);

    const bulls = [];
    for (let i = 0; i < 11; i++) {
      const b = makeBull({ tipe: i === 10 ? "kiper" : "pemain", seed: 201 + i });
      b.root.position.set(1.2, 0, 18.6 - i * 1.25);
      group.add(b.root);
      bulls.push(b);
    }
    const lead = bulls[0], scared = mu[0];
    const keyDir = new THREE.Vector3(-0.25, 1, 0.55);

    const shots = [
      // 3A wide down the tunnel from the pitch end, slow dolly back
      { t0: 0, t1: L(26.55), a: { pos: [0.1, 1.75, 24.2], target: [0.0, 1.35, 11.5], mm: 35, aperture: 0.0008 }, b: { pos: [0.1, 1.8, 25.0], target: [0.0, 1.35, 11.5], mm: 35, aperture: 0.0008 } },
      // 3B the lead bull turns his head
      { t0: L(26.55), t1: L(28.35), a: { pos: [0.15, 1.95, 21.2], target: [1.2, 1.9, 18.6], mm: 50, aperture: 0.0022 }, b: { pos: [0.25, 1.95, 20.85], target: [1.15, 1.9, 18.6], mm: 50, aperture: 0.0022 } },
      // 3C the MU player gulps
      { t0: L(28.35), t1: sc.end - sc.start, a: { pos: [-0.35, 1.72, 20.0], target: [-1.25, 1.66, 18.4], mm: 50, aperture: 0.0024 }, b: { pos: [-0.45, 1.71, 19.75], target: [-1.25, 1.67, 18.4], mm: 50, aperture: 0.0024 } },
    ];

    return {
      group,
      world: worlds.tunnel,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        stage.setShot(cameraAt(shot, tl));
        stage.setShadowFocus(new THREE.Vector3(0, 0, 15), 8, keyDir);

        mu.forEach((p, i) => {
          if (p === scared) return;
          p.update(t, { pose: POSE.tremble(t, 0.9, 101 + i), expr: i % 3 ? "takut" : "gugup", sweat: 1, look: { x: 0.4, y: 0.1 } });
        });
        // the hider leans out from behind his teammate, then ducks back
        const peek = Math.max(0, Math.sin(Math.PI * clamp((tl - 0.6) / 1.6)));
        const hp = POSE.tremble(t, 1, 131);
        hp.side = -0.25 * peek;
        hp.head = { ...hp.head, z: -0.3 * peek, y: 0.3 * peek };
        hp.armR = { raise: 0.4, fwd: 1.1, bend: 0.9 }; // hands on the teammate's back
        hp.armL = { raise: 0.3, fwd: 1.2, bend: 0.9 };
        hider.root.position.x = -1.55 + 0.15 * peek;
        hider.update(t, { pose: hp, expr: "takut", sweat: 1, look: { x: 0.6, y: 0.1 } });

        bulls.forEach((b, i) => {
          if (b === lead) return;
          b.update(t + i * 0.37, { pose: BULL_POSE.snort(t + i * 0.37, 201 + i), expr: i % 2 ? "mendengus" : "sombong", snort: 1, look: { x: 0, y: 0 } });
        });

        // lead bull: snorts, then on 3B turns his head slowly toward the MU line (-x)
        const turn = ease.inOut(ramp(tl, L(26.75), L(27.85)));
        const lp = BULL_POSE.snort(t, 201);
        lp.head = { ...lp.head, y: -0.85 * turn, x: lp.head.x + 0.08 * turn };
        lead.update(t, { pose: lp, expr: { from: "mendengus", to: "marah", k: turn }, snort: tl > L(27.9) ? 1 : 0.5, look: { x: -0.9 * turn, y: 0.05 } });

        // the MU player: trembling, then a big gulp on 3C, eyes darting to the bull
        const g = clamp((tl - L(28.85)) / 0.6);
        scared.update(t, {
          pose: tl > L(28.35) ? POSE.gulp(g, t) : POSE.tremble(t, 1, 101),
          expr: tl > L(28.35) ? "gugup" : "takut",
          sweat: 1,
          gulp: tl > L(28.85) ? g : null,
          look: { x: 0.75, y: 0.05 },
        });
      },
    };
  },
};

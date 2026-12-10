// Scene 8 — "Turun minum. Pelatih MU berpikir keras... dan menemukan taktik paling canggih di klub
// ini: parkir bus. Karena main bola... sudah terlalu sulit buat mereka."
// 8A "HT  MU 1 – 0 LEI"; the MU coach on the touchline scratches his head, brow knotted, then an
//    idea bulb pops on above him · 8B the old dark-red bus reverses slowly and parks right across
//    MU's goal · 8C the MU players in front of it wave, relieved.
//
// MU's goal is -x (line at x = -52.5). The coach stands on the south touchline (z ≈ 35).

import * as THREE from "three";
import { POSE, SKINS, makePlayer, makeCoach, makeBus, makeLightBulb } from "../assets.js";
import { ramp, ease, clamp, lerp, hash, TAU } from "../anim.js";
import { cameraAt, shotAt } from "../film.js";

const HAIR = ["cepak", "keriting", "jambul", "rapi"];

function wave(t, seed, k = 1) {
  const p = POSE.stand(t, seed);
  const s = Math.sin(TAU * 2.2 * t + seed);
  p.armR = { raise: 0.2 + 2.5 * k, fwd: 0.25, bend: 0.35 + 0.35 * s * k, twist: 0.2 };
  p.lean = -0.04 * k;
  p.head = { ...p.head, z: 0.06 * s * k };
  return p;
}

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();

    const coach = makeCoach({ seed: 801 });
    const CP = new THREE.Vector3(-9, 0, 35.2);
    coach.root.position.copy(CP);
    coach.root.rotation.y = Math.PI; // faces the pitch (-z)
    group.add(coach.root);
    const bulb = makeLightBulb();
    bulb.root.position.set(0, 2.25, 0);
    bulb.root.scale.setScalar(1.6);
    coach.root.add(bulb.root);

    // the bus: broadside across MU's goal mouth, reversing in along -z
    const bus = makeBus();
    const BX = -50.6, Z0 = 24, Z1 = 0;
    bus.root.position.set(BX, 0, Z0);
    group.add(bus.root);
    const T0 = L(67.45), T1 = L(70.25);
    const busZ = (tl) => lerp(Z0, Z1, ease.inOut(ramp(tl, T0, T1)));

    // MU players lined up in front of the bus
    const mu = [];
    for (let i = 0; i < 5; i++) {
      const p = makePlayer({ seed: 810 + i, skin: SKINS[(i * 2 + 3) % SKINS.length], hairStyle: HAIR[i % 4] });
      p.root.position.set(-47.6 + hash(i, 3) * 0.5, 0, -3.2 + i * 1.6);
      p.root.rotation.y = Math.PI / 2 + (hash(i, 4) - 0.5) * 0.4; // facing up the pitch (+x)
      group.add(p.root);
      mu.push(p);
    }

    const shots = [
      // 8A the coach thinking, then the bulb
      { t0: 0, t1: L(67.4), a: { pos: [CP.x + 0.35, 1.68, CP.z - 3.3], target: [CP.x, 1.75, CP.z], mm: 45, aperture: 0.0018 }, b: { pos: [CP.x + 0.3, 1.7, CP.z - 2.85], target: [CP.x, 1.9, CP.z], mm: 45, aperture: 0.0018 } },
      // 8B the bus backs in across the goal
      { t0: L(67.4), t1: L(71.1), a: { pos: [-38.5, 2.1, 9.5], target: [-50.5, 1.4, 3.0], mm: 32, aperture: 0.0005 }, b: { pos: [-39.5, 2.0, 8.4], target: [-50.6, 1.4, 1.2], mm: 32, aperture: 0.0005 } },
      // 8C relieved waves in front of the bus
      { t0: L(71.1), t1: sc.end - sc.start, a: { pos: [-42.6, 1.45, 1.5], target: [-47.6, 1.3, 0.1], mm: 35, aperture: 0.0012 }, b: { pos: [-43.2, 1.45, 1.2], target: [-47.6, 1.3, 0.1], mm: 35, aperture: 0.0012 } },
    ];

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        stage.setShot(cameraAt(shot, tl));
        if (shot === shots[0]) stage.setShadowFocus(CP.clone(), 4);
        else stage.setShadowFocus(new THREE.Vector3(-49, 0, 2), 10);
        stadium.update(t, { crowd: { excite: 0.15 } });

        // HT card + the bug
        const ht = ramp(tl, 0.05, 0.4) * (1 - ramp(tl, 1.55, 1.85));
        ctx.ui.big = ht > 0 ? { text: "HT  MU 1 – 0 LEI", k: ease.out(ht), size: 104 } : null;
        ctx.ui.bug = { show: 1 - ht, score: [1, 0], clock: 45 * 60 };

        // coach: scratching, frowning; the idea lands on "menemukan"
        const idea = ramp(tl, L(66.25), L(66.75));
        const scratch = POSE.scratchHead(t, 801);
        const pose = idea > 0.5 ? POSE.point(t, 2.2, 801) : scratch;
        if (idea > 0.5) pose.armR = { raise: 2.6, fwd: 0.3, bend: 0.25 }; // finger up: eureka
        coach.update(t, {
          pose,
          expr: idea > 0.5 ? { from: "kaget", to: "bangga", k: ramp(tl, L(66.6), L(67.1)) } : { from: "bingung", to: "marah", k: 0.35 },
          look: idea > 0.5 ? { x: 0, y: 0.55 } : { x: 0.2, y: 0.25 },
        });
        bulb.update(t, idea > 0 ? clamp((tl - L(66.25)) / 0.8) : 0);

        // bus: reverse, little squat as it stops
        const z = busZ(tl);
        bus.root.position.z = z;
        const stopKick = Math.exp(-Math.max(0, tl - T1) * 6) * (tl > T1 ? 1 : 0);
        bus.update(t, { roll: Z0 - z, squat: 0.6 * stopKick * Math.cos((tl - T1) * 16), pitch: -0.4 * stopKick });

        // players: worried while it backs in, then waving, relieved
        const relief = ramp(tl, T1 + 0.2, T1 + 0.6);
        mu.forEach((p, i) =>
          p.update(t + i * 0.27, {
            pose: relief > 0 ? wave(t + i * 0.2, 810 + i, relief) : POSE.stand(t, 810 + i),
            expr: relief > 0.4 ? (i % 2 ? "senang" : "pesta") : "gugup",
            look: { x: 0, y: 0 },
            sweat: 1 - relief,
          }),
        );
      },
    };
  },
};

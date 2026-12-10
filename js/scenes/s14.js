// Scene 14 — "Peluit panjang! Satu-satu! Dan MU... berpesta. Kasihan sekali. Seri di kandang sendiri
// dirayakan seperti juara. Itu namanya bukan semangat... itu namanya standar yang sudah jatuh ke got."
// 14A the referee blows the long final whistle; "FT  MU 1 – 1 LEI" · 14B MU party like champions:
//     confetti, two spray drinks at each other, one lifts a generic gold cup; the camera drifts across
//     to the bulls, who just stare, blank · 14C on "jatuh ke got": close-up of a small plain red MU flag
//     dropping into a kerbside drain, plop.

import * as THREE from "three";
import { POSE, BULL_POSE, SKINS, makePlayer, makeReferee, makeBull, makeBlastRings, makeTrophy, makeSprayBottle, makeConfetti, makeHandFlag, makeGutterSet } from "../assets.js";
import { ramp, ease, clamp, lerp, TAU } from "../anim.js";
import { cameraAt, shotAt } from "../film.js";

const HAIR = ["cepak", "keriting", "jambul", "rapi"];

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();

    // 14A the referee
    const RP = new THREE.Vector3(2, 0, -4);
    const ref = makeReferee({ seed: 1401 });
    ref.root.position.copy(RP);
    ref.root.rotation.y = 0.55;
    group.add(ref.root);
    const rings = makeBlastRings();
    rings.root.position.set(0.12, 1.62, 0.15);
    rings.root.rotation.set(-0.35, 1.15, 0);
    ref.root.add(rings.root);
    const WH = [L(121.45), L(122.3)];

    // 14B the party
    const C = new THREE.Vector3(-8, 0, 0);
    const party = [];
    const spots = [[0, 0], [-1.3, 0.7], [1.3, 0.6], [-0.7, -1.1], [0.9, -1.2], [-2.1, -0.4]];
    spots.forEach(([dx, dz], i) => {
      const p = makePlayer({ seed: 1410 + i, skin: SKINS[(i * 3 + 1) % SKINS.length], hairStyle: HAIR[i % 4] });
      p.root.position.set(C.x + dx, 0, C.z + dz);
      p.root.rotation.y = Math.atan2(-dx, -dz + 4) * 0.6; // loosely toward the lens
      group.add(p.root);
      party.push(p);
    });
    const trophy = makeTrophy();
    trophy.root.scale.setScalar(1.15);
    trophy.root.position.set(-0.1, 0.05, 0.08);
    party[0].rig.armR.hand.add(trophy.root);
    const bottles = [makeSprayBottle(0x2f7de1), makeSprayBottle(0xf2a218)];
    [party[1], party[2]].forEach((p, i) => {
      bottles[i].root.position.set(0, -0.06, 0.05);
      bottles[i].root.rotation.x = Math.PI; // cap out of the fist, pointing along the forearm
      p.rig.armR.hand.add(bottles[i].root);
    });
    const confetti = makeConfetti(320, [9, 6.5, 7]);
    confetti.root.position.set(C.x, 0, C.z);
    group.add(confetti.root);
    const PARTY = L(124.3);

    // the bulls, blank
    const bulls = [];
    [[-3.6, -2.4], [-2.9, -0.3], [-3.4, 1.8]].forEach(([x, z], i) => {
      const b = makeBull({ seed: 1430 + i });
      b.root.position.set(x, 0, z);
      b.root.rotation.y = -Math.PI / 2 + 0.25;
      group.add(b.root);
      bulls.push(b);
    });

    // 14C the drain, far outside the bowl
    const G = new THREE.Vector3(0, 0, -150);
    const gutter = makeGutterSet();
    gutter.root.position.copy(G);
    group.add(gutter.root);
    const flag = makeHandFlag();
    group.add(flag.root);
    const PLOP = L(133.72);
    // a street lamp's warm pool on the kerb
    const lamp = new THREE.SpotLight(0xffd8a0, 5, 12, 0.7, 0.6, 1.6);
    lamp.position.set(G.x + 1.5, 4.5, G.z - 0.8);
    lamp.target.position.set(G.x, 0, G.z + 0.3);
    lamp.castShadow = false;
    group.add(lamp, lamp.target);

    const shots = [
      // 14A referee: long blast
      { t0: 0, t1: L(124.1), a: { pos: [RP.x + 1.2, 1.7, RP.z + 3.1], target: [RP.x, 1.68, RP.z], mm: 45, aperture: 0.0016 }, b: { pos: [RP.x + 1.05, 1.7, RP.z + 2.8], target: [RP.x, 1.68, RP.z], mm: 45, aperture: 0.0016 } },
      // 14B party, drifting right until the bulls fill the right of frame
      { t0: L(124.1), t1: L(133.05), a: { pos: [C.x - 0.4, 1.8, C.z + 5.8], target: [C.x, 1.6, C.z], mm: 35, aperture: 0.0008 }, b: { pos: [C.x + 2.6, 1.85, C.z + 6.2], target: [-4.6, 1.55, 0.0], mm: 35, aperture: 0.0008 } },
      // 14C the gutter
      { t0: L(133.05), t1: sc.end - sc.start, a: { pos: [G.x + 0.95, 1.15, G.z + 2.3], target: [G.x + 0.05, 0.25, G.z + 0.4], mm: 45, aperture: 0.0012 }, b: { pos: [G.x + 0.85, 1.05, G.z + 2.1], target: [G.x + 0.05, 0.15, G.z + 0.4], mm: 45, aperture: 0.0012 } },
    ];

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        const si = shots.indexOf(shot);
        stage.setShot(cameraAt(shot, tl));
        stage.setShadowFocus(si === 0 ? RP.clone() : si === 1 ? new THREE.Vector3(-6, 0, 0) : G.clone(), si === 1 ? 9 : 4);
        stadium.update(t, { hidden: si === 2, crowd: { hidden: si === 2, excite: 0.2, leave: { t0: sc.start - 43, t1: sc.start - 27, frac: 0.72 } } });
        lamp.visible = si === 2;

        // FT card on "Satu-satu!"
        const ft = ramp(tl, L(122.35), L(122.7)) * (1 - ramp(tl, L(123.85), L(124.1)));
        ctx.ui.big = ft > 0 ? { text: "FT  MU 1 – 1 LEI", k: ease.out(ft), size: 104 } : null;
        ctx.ui.bug = { show: si === 1 ? 1 - ft : 0, score: [1, 1], clock: 94 * 60 };

        // referee: whistle up, long blast, arm raised to end it
        const k = ramp(tl, 0, 0.25);
        const rp = POSE.whistle(t, k);
        rp.armL = { raise: 0.2 + 2.6 * ramp(tl, L(122.2), L(122.6)), fwd: 0.3, bend: 0.15 };
        ref.update(t, { pose: rp, expr: "tiup", look: { x: 0, y: 0.1 } });
        rings.update(t, tl < WH[0] ? -1 : ((tl - WH[0]) % 0.9));

        // party
        const since = tl - PARTY;
        confetti.update(t, si === 1 ? since + 3 : -1); // already raining when we cut in
        party.forEach((p, i) => {
          let pose = POSE.party(t, 1.5 + 0.1 * i, i * 0.27);
          let expr = "pesta";
          if (i === 0) {
            // trophy held high, pumping
            pose = POSE.stand(t, 1410);
            const pump = Math.max(0, Math.sin(TAU * 1.1 * t));
            pose.armR = { raise: 2.85, fwd: 0.15, bend: 0.25 - 0.2 * pump };
            pose.armL = { raise: 2.7, fwd: 0.3, bend: 0.6 };
            pose.head = { x: -0.3, y: 0, z: 0 };
            pose.bob = 0.04 * pump;
            expr = "bangga";
          } else if (i === 1 || i === 2) {
            // spraying each other
            pose = POSE.stand(t, 1410 + i);
            pose.armR = { raise: 1.5, fwd: 1.1, bend: 0.25 };
            pose.twist = (i === 1 ? -0.5 : 0.5) + 0.08 * Math.sin(TAU * 2 * t);
            pose.lean = -0.08;
            bottles[i - 1].update(t + i * 0.3, 1);
          }
          p.update(t + i * 0.2, { pose, expr, look: { x: 0, y: 0.2 } });
        });

        // bulls: flat, blank stare
        bulls.forEach((b, i) => b.update(t + i * 0.5, { pose: BULL_POSE.stand(t, 1430 + i), expr: { from: "netral", to: "sombong", k: 0.15 }, look: { x: -0.5, y: 0 }, snort: 0, blink: true }));

        // the flag drops into the drain: tumbling, then gone with a plop
        const f = ramp(tl, L(133.05), PLOP, (x) => x); // linear time; gravity below
        const fe = f * f;
        flag.root.position.set(lerp(G.x + 0.28, G.x + 0.02, fe), lerp(0.95, -0.28, fe), lerp(G.z + 0.75, G.z + 0.25, fe));
        flag.root.rotation.set(0.6 * f, 0.4, 2.2 * fe + 0.3);
        flag.root.visible = si === 2 && tl < PLOP + 0.02;
        flag.update(t, 1);
        gutter.splash(t, tl - PLOP);
      },
    };
  },
};

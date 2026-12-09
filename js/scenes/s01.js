// Scene 1 — "Hari ini kita akan menyaksikan... bagaimana tim kaya raya dengan pemain mahal...
// kalah kelas dari sekelompok sapi. Ya. MU."
// 1A aerial of the stadium at night · 1B MU stars climb out of a supercar in shades, posing ·
// 1C close-up on "Ya. MU.": one of them lowers his shades, proud and not very bright.

import * as THREE from "three";
import { POSE, mixPose, makePlayer, makeSportsCar } from "../assets.js";
import { ramp, ease, clamp, TAU } from "../anim.js";
import { cameraAt, shotAt } from "../film.js";

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start; // narration time → scene time
    const group = new THREE.Group();

    // outside the high north stand: plaza in front of the brick-and-glass facade (z ≈ -84)
    const car = makeSportsCar({ color: 0x0c0c10 });
    car.root.position.set(2.2, 0, -94.6);
    car.root.rotation.y = -Math.PI / 2; // nose to -x, its left (scissor) door faces the camera
    const car2 = makeSportsCar({ color: 0xd8d4cc });
    car2.root.position.set(8.6, 0, -92.4);
    car2.root.rotation.y = -Math.PI / 2 + 0.35;
    group.add(car.root, car2.root);

    const out = makePlayer({ seed: 21, sunglasses: true, hairStyle: "jambul", skin: 0xe0a982 }); // climbs out
    const hero = makePlayer({ seed: 22, sunglasses: true, hairStyle: "rapi", skin: 0xf1c6a4, iris: 0x3c2a1a }); // the close-up
    const third = makePlayer({ seed: 23, sunglasses: true, hairStyle: "keriting", skin: 0x9a6040, frame: 0xe8e8ea });
    out.root.position.set(2.3, 0, -96.05);
    out.root.rotation.y = Math.PI + 0.15;
    hero.root.position.set(0.55, 0, -96.6);
    hero.root.rotation.y = Math.PI - 0.25;
    third.root.position.set(4.0, 0, -96.35);
    third.root.rotation.y = Math.PI + 0.4;
    group.add(out.root, hero.root, third.root);

    const keyOut = new THREE.Vector3(0.35, 0.75, -0.55); // light from the plaza side for the facade shots

    const shots = [
      // 1A aerial: a slow descending orbit, lights blazing, crowd buzzing
      { t0: 0, t1: L(3.4), aerial: true, ease: (x) => x },
      // 1B the arrival: low dolly in on the car and the posers
      { t0: L(3.4), t1: L(8.2), a: { pos: [2.9, 1.0, -100.4], target: [2.2, 1.2, -95.8], mm: 40, aperture: 0.0014 }, b: { pos: [2.6, 1.1, -99.6], target: [2.1, 1.28, -95.9], mm: 40, aperture: 0.0014 } },
      // 1C close-up: "Ya. MU."
      { t0: L(8.2), t1: sc.end - sc.start, a: { pos: [0.95, 1.72, -98.35], target: [0.55, 1.68, -96.6], mm: 50, aperture: 0.0026 }, b: { pos: [0.85, 1.7, -98.0], target: [0.55, 1.69, -96.6], mm: 50, aperture: 0.0026 } },
    ];

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        if (shot.aerial) {
          const k = ease.out(clamp(tl / shot.t1));
          const a = -2.05 + 0.32 * k;
          const R = 175 - 30 * k;
          stage.setShot({ pos: [Math.cos(a) * R, 95 - 28 * k, Math.sin(a) * R], target: [0, 2, -6], mm: 35, aperture: 0.00005, maxblur: 0.002 });
          stage.setShadowFocus(new THREE.Vector3(0, 0, 0), 60, new THREE.Vector3(-30, 46, 34));
          stage.world.scene.fog.density = 0.0026;
        } else {
          stage.setShot(cameraAt(shot, tl));
          stage.setShadowFocus(new THREE.Vector3(2, 0, -95.5), 7, keyOut);
        }
        stadium.update(t, { crowd: { excite: 0.35, hidden: !shot.aerial } });

        // the arrival: door swings up, he rises out of the seat, fixes his shades
        const door = ramp(tl, L(3.7), L(4.4), ease.out);
        car.update(t, { door });
        car2.update(t, {});
        const up = ramp(tl, L(4.3), L(5.5));
        out.root.position.z = -95.55 - 0.5 * up;
        out.update(t, { pose: mixPose(POSE.stepOut(up, t), POSE.cool(t, 1, 21), ramp(tl, L(5.5), L(6.0))), expr: "sombong", look: { x: 0.1, y: 0.1 } });
        out.root.visible = tl > L(4.2);
        third.update(t, { pose: POSE.cool(t, 2, 23), expr: "sombong", look: { x: -0.2, y: 0.05 } });

        // hero: cool pose; on "Ya." the shades slide down the nose, on "MU." the big proud grin
        const slide = ramp(tl, L(8.5), L(9.3), ease.inOut);
        const grin = ramp(tl, L(9.65), L(9.95), ease.out);
        const cross = 0.38 * ramp(tl, L(9.2), L(9.6));
        const nod = Math.sin(Math.PI * ramp(tl, L(9.75), L(10.25))) * 0.12;
        const pose = POSE.cool(t, 0, 22);
        pose.head = { ...pose.head, x: pose.head.x + nod - 0.05 * grin, z: 0.1 + 0.08 * grin };
        hero.update(t, {
          pose,
          expr: { from: "sombong", to: "bangga", k: grin },
          glasses: { slide },
          cross,
          look: { x: 0, y: 0.05 },
          blink: tl < L(9.5), // he stops blinking once he is that proud
        });
      },
    };
  },
};

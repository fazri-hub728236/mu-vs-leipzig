// Scene 2 — "Selamat datang di Teater Impian! Tempat di mana mimpi fans MU... dikubur setiap
// minggu. Leipzig datang naik truk sapi. Dan jujur... truknya lebih layak main di Liga Champions!"
// 2A crane down the lit facade to a little grave · 2B the fan kneeling and crying at "MIMPI" ·
// 2C the rusty cattle truck rattles in, honking, bull heads out of the slats · 2D its tailboard:
// one faded star sticker.

import * as THREE from "three";
import { POSE, makeFan, makeGrave, makeCattleTruck } from "../assets.js";
import { ramp, ease, clamp, lerp } from "../anim.js";
import { cameraAt, shotAt } from "../film.js";

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();

    const GX = -20, GZ = -93.2;
    const grave = makeGrave();
    grave.root.position.set(GX, 0, GZ);
    grave.root.rotation.y = Math.PI; // the carved face looks out to the plaza
    group.add(grave.root);

    const fan = makeFan({ seed: 41, skin: 0xe0a982, hairStyle: "jambul" });
    fan.root.position.set(GX + 0.95, 0, GZ - 0.85);
    fan.root.rotation.y = -0.85; // half-turned to the grave, face to camera
    group.add(fan.root);

    // the truck drives along the facade (+x) and stops beside the grave
    const truck = makeCattleTruck();
    truck.root.rotation.y = Math.PI / 2;
    const TZ = -97.6;
    truck.root.position.set(-60, 0, TZ);
    group.add(truck.root);
    const X_END = GX - 6.4; // front bumper ~1.8 m short of the grave
    const arrive = (tl) => {
      // decelerating drive-in from L(18.2) to L(20.3)
      const k = ease.out(clamp((tl - L(18.15)) / (L(20.3) - L(18.15))));
      return lerp(-46, X_END, k);
    };

    const keyOut = new THREE.Vector3(0.45, 0.8, -0.5);
    const shots = [
      // 2A crane down from the facade to the grave
      { t0: 0, t1: L(15.85), a: { pos: [GX - 3.2, 9.5, GZ - 10.5], target: [GX + 1, 11, GZ + 12], mm: 35, aperture: 0.0004 }, b: { pos: [GX - 2.2, 1.35, GZ - 6.2], target: [GX + 0.2, 1.4, GZ + 2], mm: 35, aperture: 0.0012 } },
      // 2B the mourner
      { t0: L(15.85), t1: L(18.2), a: { pos: [GX - 1.35, 0.9, GZ - 2.75], target: [GX + 0.55, 0.78, GZ - 0.75], mm: 45, aperture: 0.0018 }, b: { pos: [GX - 1.15, 0.88, GZ - 2.45], target: [GX + 0.55, 0.78, GZ - 0.75], mm: 45, aperture: 0.0018 } },
      // 2C the truck arrives, honking (low angle, panning with it)
      { t0: L(18.2), t1: L(21.45), truckCam: true },
      // 2D the star sticker on the tailboard
      { t0: L(21.45), t1: sc.end - sc.start, a: { pos: [X_END - 7.4, 1.85, TZ - 1.6], target: [X_END - 3.85, 1.7, TZ - 0.45], mm: 45, aperture: 0.002 }, b: { pos: [X_END - 6.5, 1.8, TZ - 1.25], target: [X_END - 3.85, 1.68, TZ - 0.5], mm: 45, aperture: 0.002 } },
    ];

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        const tx = arrive(tl);
        truck.root.position.x = tx;
        if (shot.truckCam) {
          const k = clamp((tl - shot.t0) / (shot.t1 - shot.t0));
          stage.setShot({ pos: [GX - 1.5 + 0.6 * k, 0.9, GZ - 12.5], target: [tx - 1.0, 1.6, TZ], mm: 35, aperture: 0.0009 });
        } else {
          stage.setShot(cameraAt(shot, tl));
        }
        stage.setShadowFocus(new THREE.Vector3(GX - 3, 0, GZ - 2), 9, keyOut);
        stadium.update(t, { crowd: { hidden: true } }); // outside: the facade hides the stands

        grave.root.visible = true;
        // horn: a short toot on "Leipzig datang", a long blast on "Dan jujur..."
        const horn = tl > L(18.45) && tl < L(19.3) ? tl - L(18.45) : tl > L(20.4) && tl < L(21.4) ? tl - L(20.4) : null;
        const speed = tx < X_END - 0.01 ? 1 : 0;
        truck.update(t, {
          roll: tx + 60,
          rattle: 0.6 + 0.6 * speed,
          horn,
          speed: speed * 0.8 + 0.2,
          look: { x: shot.truckCam ? -0.4 : 0.6, y: 0 },
          exprs: tl > L(20.3) ? ["sombong", "senang", "sombong"] : undefined,
        });

        // the fan: sobbing; when the truck arrives he looks up, startled
        const startle = ramp(tl, L(18.6), L(19.0));
        const pose = POSE.kneel(t, 1 - 0.7 * startle, 41);
        pose.head = { ...pose.head, x: pose.head.x - 0.55 * startle, y: -0.6 * startle };
        fan.update(t, {
          pose,
          expr: startle > 0.5 ? "kaget" : "nangis",
          tears: 1 - 0.4 * startle,
          look: { x: -0.4 * startle, y: -0.3 + 0.4 * startle },
        });
      },
    };
  },
};

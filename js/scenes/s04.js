// Scene 4 — "Sebelas ayam kampung ikut nonton. Mereka datang bukan untuk mendukung... tapi untuk
// nostalgia. Mereka juga pernah membantai tim ini!"
// 4A eleven village chickens in a row in the stands, little scarves on · 4B the rooster lifts a
//    framed photo of an old scoreboard "MU 0 – 1 AYM"; the others nod proudly and cluck-laugh ·
// 4C close-up: the rooster stares at the pitch with a sly smirk.

import * as THREE from "three";
import { makeChicken, makeFramedPhoto, makeMiniScarf } from "../assets.js";
import { ramp, ease, clamp } from "../anim.js";
import { cameraAt, shotAt } from "../film.js";

const SCARVES = [
  [0xf2c230, 0x2a6a3a],
  [0x2a6a3a, 0xf2c230],
];

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();

    // front rows of the south stand, east of the tunnel; they face the pitch (-z)
    const s0 = stadium.seat("south", 14, 1);
    const base = s0.pos.clone();
    const N = 11, GAP = 0.82, J = 5; // J = the rooster, in the middle
    const hens = [];
    for (let i = 0; i < N; i++) {
      const jago = i === J;
      const c = makeChicken({ seed: 300 + i, coat: jago ? 0 : [1, 2, 3, 4][i % 4] });
      const x = base.x + (i - J) * GAP;
      const seat = stadium.seat("south", x, 1);
      c.root.position.copy(seat.pos);
      c.root.position.y += 0.4;
      c.root.rotation.y = seat.yaw;
      c.root.scale.setScalar(jago ? 1.95 : 1.6);
      const [c1, c2] = SCARVES[i % 2];
      const scarf = makeMiniScarf(c1, c2);
      scarf.root.position.set(0, 0.36, 0.1);
      scarf.root.rotation.x = 0.35;
      c.bodyG.add(scarf.root);
      // empty seats around them: their own, and the one in front (it would hide them)
      for (const row of [0, 1]) {
        const sp = stadium.seat("south", x, row).pos;
        stadium.crowd?.clearAround(sp.x, sp.y, sp.z, 0.75);
      }
      group.add(c.root);
      hens.push(c);
    }
    const jago = hens[J];
    const photo = makeFramedPhoto();
    photo.root.scale.setScalar(0.62); // in chicken space (the rooster is scaled 1.95)
    photo.root.position.set(0, 0.36, 0.3);
    jago.bodyG.add(photo.root);

    const JP = jago.root.position; // world position of the rooster
    const up = 0.5; // head height above the root, roughly, in world metres for a 1.6-scale hen
    const keyDir = new THREE.Vector3(0.3, 0.8, -0.5); // floodlights from the pitch side

    const shots = [
      // 4A: down the row from its west end, slight dolly in
      { t0: 0, t1: L(33.0), a: { pos: [JP.x - 5.3, JP.y + 1.3, JP.z - 1.55], target: [JP.x - 0.4, JP.y + up + 0.3, JP.z], mm: 35, aperture: 0.0016 }, b: { pos: [JP.x - 4.9, JP.y + 1.25, JP.z - 1.45], target: [JP.x - 0.2, JP.y + up + 0.3, JP.z], mm: 35, aperture: 0.0016 } },
      // 4B: the rooster and the photo, his neighbours either side
      { t0: L(33.0), t1: L(36.9), a: { pos: [JP.x + 0.15, JP.y + 1.3, JP.z - 3.2], target: [JP.x, JP.y + 0.92, JP.z], mm: 40, aperture: 0.0018 }, b: { pos: [JP.x + 0.1, JP.y + 1.28, JP.z - 2.9], target: [JP.x, JP.y + 0.94, JP.z], mm: 40, aperture: 0.0018 } },
      // 4C: close-up, he looks past the lens to the pitch with a sly smirk
      { t0: L(36.9), t1: sc.end - sc.start, a: { pos: [JP.x + 0.75, JP.y + 1.42, JP.z - 2.05], target: [JP.x, JP.y + 1.28, JP.z], mm: 50, aperture: 0.0026 }, b: { pos: [JP.x + 0.66, JP.y + 1.41, JP.z - 1.85], target: [JP.x, JP.y + 1.28, JP.z], mm: 50, aperture: 0.0026 } },
    ];

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        stage.setShot(cameraAt(shot, tl));
        stage.setShadowFocus(JP.clone(), 6, keyDir);
        stadium.update(t, { crowd: { excite: 0.25 } });

        const lift = ease.out(ramp(tl, L(33.9), L(34.6))); // photo up on "nostalgia"
        const nod = ramp(tl, L(34.9), L(35.4)); // proud nods
        const laugh = ramp(tl, L(36.3), L(36.6)) * (1 - ramp(tl, L(37.6), L(38.0))); // "membantai"
        hens.forEach((c, i) => {
          if (c === jago) return;
          const toJago = i < J ? 0.5 : -0.5; // they glance at the photo, then to the pitch
          const glance = ramp(tl, L(34.6), L(35.0)) * (1 - ramp(tl, L(36.2), L(36.6)));
          c.update(t + i * 0.31, {
            expr: laugh > 0.3 ? "senang" : nod > 0.3 ? "sombong" : "netral",
            look: { x: toJago * glance, y: 0.05 },
            nod: nod * (1 - laugh),
            cluck: laugh,
            flap: 0.25 * laugh,
          });
        });

        // the rooster: holds the photo up with both wings, then lowers it and smirks at the pitch
        const hold = lift * (1 - ramp(tl, L(36.7), L(37.0)));
        photo.root.visible = hold > 0.02;
        photo.root.position.set(0, 0.32 + 0.16 * hold, 0.24 + 0.06 * hold);
        photo.root.rotation.set(-0.15, 0, 0.04 * Math.sin(t * 2.1));
        jago.update(t, {
          expr: tl > L(36.9) ? "licik" : hold > 0.5 ? "bangga" : "sombong",
          look: tl > L(36.9) ? { x: -0.55, y: -0.12 } : { x: 0, y: 0.05 },
          nod: 0.4 * nod * (1 - ramp(tl, L(36.7), L(36.9))),
          tilt: tl > L(36.9) ? -0.12 : 0,
        });
        jago.wings.forEach((w, i) => {
          w.rotation.x = -1.1 * hold;
          w.rotation.y = (i ? -1 : 1) * 0.5 * hold;
        });
      },
    };
  },
};

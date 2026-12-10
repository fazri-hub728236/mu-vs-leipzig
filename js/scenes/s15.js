// Scene 15 — "Tapi wajar. Baru dibantai empat-nol oleh Brentford di rumah sendiri. Kalah empat-satu
// dari Como! Jadi buat MU... seri itu prestasi! Di tribun, sebelas ayam kampung geleng-geleng.
// 'Kami saja bisa menang... dan kami cuma ayam.'"
// 15A TV graphic "HASIL TERAKHIR": "MU 0 – 4 BRE", then "COM 4 – 1 MU", over the near-empty bowl ·
// 15B the eleven village chickens in a row in an almost empty stand, slowly shaking their heads
//     together · 15C close-up: the rooster turns to the lens, flat and cynical; fade to black.

import * as THREE from "three";
import { makeChicken, makeMiniScarf } from "../assets.js";
import { ramp, ease, clamp, TAU } from "../anim.js";
import { cameraAt, shotAt } from "../film.js";

const SCARVES = [
  [0xf2c230, 0x2a6a3a],
  [0x2a6a3a, 0xf2c230],
];
const row = (home, score, away) => `<span class="team">${home}</span><span class="score">${score}</span><span class="team away">${away}</span>`;

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();

    // the same eleven seats as scene 4 (already cleared of crowd there)
    const s0 = stadium.seat("south", 14, 1);
    const N = 11, GAP = 0.82, J = 5;
    const hens = [];
    for (let i = 0; i < N; i++) {
      const jago = i === J;
      const c = makeChicken({ seed: 300 + i, coat: jago ? 0 : [1, 2, 3, 4][i % 4] });
      const seat = stadium.seat("south", s0.pos.x + (i - J) * GAP, 1);
      c.root.position.copy(seat.pos);
      c.root.position.y += 0.4;
      c.root.rotation.y = seat.yaw;
      c.root.scale.setScalar(jago ? 1.95 : 1.6);
      const [c1, c2] = SCARVES[i % 2];
      const scarf = makeMiniScarf(c1, c2);
      scarf.root.position.set(0, 0.36, 0.1);
      scarf.root.rotation.x = 0.35;
      c.bodyG.add(scarf.root);
      group.add(c.root);
      hens.push(c);
    }
    const JP = hens[J].root.position;
    const keyDir = new THREE.Vector3(0.3, 0.8, -0.5);
    const SHAKE = L(145.35), TURN = L(147.05), FADE = [L(150.75), L(151.9)];

    const shots = [
      // 15A high, slow push over the near-empty bowl behind the TV graphic
      { t0: 0, t1: L(143.0), a: { pos: [0, 15, 30], target: [0, 4, -20], mm: 30, aperture: 0.0002 }, b: { pos: [0, 13.5, 24], target: [0, 4, -20], mm: 30, aperture: 0.0002 } },
      // 15B the row of chickens, receding along the stand
      { t0: L(143.0), t1: TURN, a: { pos: [JP.x + 5.6, JP.y + 1.3, JP.z - 4.4], target: [JP.x - 0.6, JP.y + 0.55, JP.z], mm: 35, aperture: 0.0008 }, b: { pos: [JP.x + 5.1, JP.y + 1.25, JP.z - 4.0], target: [JP.x - 0.6, JP.y + 0.55, JP.z], mm: 35, aperture: 0.0008 } },
      // 15C close-up of the rooster, from his right; he turns to the lens
      { t0: TURN, t1: sc.end - sc.start, a: { pos: [JP.x + 0.6, JP.y + 1.0, JP.z - 1.9], target: [JP.x, JP.y + 0.85, JP.z], mm: 50, aperture: 0.0024 }, b: { pos: [JP.x + 0.52, JP.y + 0.98, JP.z - 1.7], target: [JP.x, JP.y + 0.86, JP.z], mm: 50, aperture: 0.0024 } },
    ];

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        const si = shots.indexOf(shot);
        stage.setShot(cameraAt(shot, tl));
        stage.setShadowFocus(si === 0 ? new THREE.Vector3(0, 0, 0) : JP.clone(), si === 0 ? 60 : si === 1 ? 7 : 3, si === 0 ? null : keyDir);
        // nearly everyone has gone home now
        stadium.update(t, { crowd: { excite: 0, leave: { t0: sc.start - 60, t1: sc.start - 40, frac: 0.94 } } });
        ctx.ui.bug = { show: 0 };

        // results panel
        const p = ramp(tl, L(135.05), L(135.45)) * (1 - ramp(tl, L(142.55), L(142.95)));
        ctx.ui.results = p > 0 ? {
          k: ease.out(p),
          rows: [
            { html: row("MU", "0 – 4", "BRE"), k: ease.out(ramp(tl, L(136.3), L(136.65))) },
            { html: row("COM", "4 – 1", "MU"), k: ease.out(ramp(tl, L(138.6), L(138.95))) },
          ],
        } : null;
        ctx.ui.fade = ease.inOut(ramp(tl, FADE[0], FADE[1]));

        // chickens: slow, synchronised head shakes; the rooster turns to camera at the end
        const sh = ramp(tl, SHAKE - 0.3, SHAKE + 0.2);
        hens.forEach((c, i) => {
          const jago = i === J;
          c.update(t, { sit: 1, expr: jago && tl >= TURN ? { from: "netral", to: "licik", k: 0.55 } : sh > 0 ? { from: "sedih", to: "bingung", k: 0.4 } : "netral", look: jago && tl >= TURN ? { x: 0, y: 0 } : { x: 0, y: -0.1 } });
          // one shared phase, so all eleven shake as one
          const together = 0.5 * sh * Math.sin(TAU * 0.9 * (tl - SHAKE));
          if (!(jago && tl >= TURN)) c.neck.rotation.y = together;
          if (jago && tl >= TURN) {
            const turn = ease.inOut(ramp(tl, TURN + 0.25, TURN + 0.85));
            c.neck.rotation.y = 0.95 - 1.25 * turn; // from looking away (his left) round to the lens
            c.neck.rotation.x = 0.05;
          }
        });
      },
    };
  },
};

// Scene 10 — "Busnya diderek! Ternyata parkir pun MU tidak becus. Menit enam puluh tiga... satu-satu.
// Tidak ada yang kaget. Bahkan fans MU sudah pulang duluan."
// 10A the yellow tow truck backs up to the bus, beacons flashing; the officer slaps a ticket on the
//     windscreen · 10B "63'": the bus is towed away, a bull rolls the ball into the empty goal, the bug
//     flips to 1–1, the MU players do not even turn round · 10C the stands: red seats empty everywhere,
//     a few fans walk out along a row, scarves round their necks.
//
// MU's goal is -x (line x = -52.5). The bus sits across it as scene 8 left it, facing +z.

import * as THREE from "three";
import { POSE, BULL_POSE, SKINS, makePlayer, makeFan, makeTowman, makeBull, makeBus, makeTowTruck, makeBall, makeTicket, MAT, mesh, geo } from "../assets.js";
import { ramp, ease, clamp, lerp, hash, TAU } from "../anim.js";
import { cameraAt, shotAt } from "../film.js";

const HAIR = ["cepak", "keriting", "jambul", "rapi"];

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();

    // bus + tow truck; the truck faces +z with its boom over the bus nose
    const BX = -50.6;
    const bus = makeBus();
    bus.root.position.set(BX, 0, 0);
    group.add(bus.root);
    const ticket = makeTicket();
    ticket.root.position.set(0.55, 2.05, 4.64);
    bus.root.add(ticket.root);
    const truck = makeTowTruck();
    truck.root.position.set(BX, 0, 30);
    group.add(truck.root);
    const HOOKED_Z = 8.35;
    const TR0 = L(86.9), TR1 = L(88.35); // reverse in
    const TOW0 = L(88.95), TOW1 = L(90.25); // drive off with the bus
    const towZ = (tl) => ease.in(ramp(tl, TOW0, TOW1)) * 26;

    // the officer: walks from the cab to the windscreen, slaps the ticket on, walks off
    const man = makeTowman({ seed: 1001, skin: 0xc98e64 });
    group.add(man.root);
    const SLAP = L(86.6);
    const manAt = (tl) => {
      const a = new THREE.Vector3(BX + 3.6, 0, 6.2), b = new THREE.Vector3(BX + 0.6, 0, 5.35);
      return a.lerp(b, ease.inOut(ramp(tl, L(85.2), L(86.2))));
    };

    // the ball, the bull and five MU players who do not care
    const ball = makeBall();
    group.add(ball.root);
    const bull = makeBull({ seed: 1010 });
    const BP = new THREE.Vector3(-41.2, 0, -1.4);
    bull.root.position.copy(BP);
    bull.root.rotation.y = -Math.PI / 2 - 0.12;
    group.add(bull.root);
    const KICK = L(90.4), IN = L(91.0);
    const mu = [];
    [[-44.6, 3.6], [-45.8, -4.8], [-43.4, 6.6], [-46.6, 1.8]].forEach(([x, z], i) => {
      const p = makePlayer({ seed: 1020 + i, skin: SKINS[(i * 3 + 2) % SKINS.length], hairStyle: HAIR[i % 4] });
      p.root.position.set(x, 0, z);
      p.root.rotation.y = Math.PI / 2 + (hash(i, 7) - 0.5) * 0.9; // facing up the pitch, away from the goal
      group.add(p.root);
      mu.push(p);
    });

    // fans walking out along row 4 of the south stand
    const fans = [];
    for (let i = 0; i < 3; i++) {
      const f = makeFan({ seed: 1040 + i, skin: SKINS[(i * 2 + 1) % SKINS.length], hairStyle: HAIR[(i + 1) % 4] });
      group.add(f.root);
      fans.push(f);
      // a long red-and-white scarf, held in the hand and trailing down
      const scarf = new THREE.Group();
      for (let k = 0; k < 6; k++) {
        const seg = mesh(geo.rbox(0.11, 0.13, 0.025, 0.012), MAT.cloth(k % 2 ? 0xf4f2ee : 0xc8102e));
        seg.position.y = -0.07 - k * 0.125;
        scarf.add(seg);
      }
      scarf.position.set(0, -0.06, 0.02);
      f.rig.armR.hand.add(scarf);
      f.scarf = scarf;
    }
    const ROW = 4;
    const fanU = (i, tl) => -9.5 + i * 1.25 + (tl - L(92.6)) * 0.9;
    for (let u = -10; u <= -4; u += 0.5) {
      for (const r of [ROW - 1, ROW, ROW + 1]) {
        const sp = stadium.seat("south", u, r).pos;
        stadium.crowd?.clearAround(sp.x, sp.y, sp.z, 0.6);
      }
    }
    const FP = stadium.seat("south", -6.5, ROW).pos;

    const shots = [
      // 10A low on the pitch at the bus nose: truck backs in, officer, ticket
      { t0: 0, t1: L(88.95), a: { pos: [BX + 4.6, 1.6, 9.6], target: [BX + 0.6, 1.65, 5.4], mm: 35, aperture: 0.0008 }, b: { pos: [BX + 4.4, 1.9, 10.6], target: [BX + 0.4, 1.7, 5.6], mm: 35, aperture: 0.0008 } },
      // 10B behind the bull: the bus leaves, the goal is empty, 1–1
      { t0: L(88.95), t1: L(92.6), a: { pos: [-35.6, 1.7, -3.2], target: [-50.5, 1.1, 0.6], mm: 32, aperture: 0.0004 }, b: { pos: [-36.4, 1.6, -3.0], target: [-50.5, 1.1, 0.4], mm: 32, aperture: 0.0004 } },
      // 10C the stands: empty seats, a few fans walking out
      { t0: L(92.6), t1: sc.end - sc.start, a: { pos: [FP.x - 0.2, FP.y + 0.6, FP.z - 6.2], target: [FP.x + 0.5, FP.y + 1.35, FP.z], mm: 35, aperture: 0.0009 }, b: { pos: [FP.x + 0.8, FP.y + 0.65, FP.z - 5.8], target: [FP.x + 1.4, FP.y + 1.4, FP.z], mm: 35, aperture: 0.0009 } },
    ];

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        stage.setShot(cameraAt(shot, tl));
        if (shot === shots[2]) stage.setShadowFocus(FP.clone(), 6);
        else if (shot === shots[1]) stage.setShadowFocus(new THREE.Vector3(-46, 0, 0), 12);
        else stage.setShadowFocus(new THREE.Vector3(BX + 0.5, 0, 6.5), 7);
        // most fans gone already; the last ones still trickling out
        stadium.update(t, { crowd: { excite: 0, leave: { t0: sc.start - 6, t1: sc.start + 9.5, frac: 0.72 } } });

        // graphics: 63' card on "Menit enam puluh tiga", score flips once the ball is in
        const card = ramp(tl, L(89.0), L(89.35)) * (1 - ramp(tl, L(90.45), L(90.75)));
        ctx.ui.big = card > 0 ? { text: "63'", k: ease.out(card) } : null;
        ctx.ui.bug = { show: 1 - card, score: [1, tl >= L(91.05) ? 1 : 0], clock: 62 * 60 + 40 + tl * 6 };

        // tow truck: backs in, beacons, then pulls the bus away (bus nose lifted on the hook)
        const back = ease.out(ramp(tl, TR0, TR1));
        const tz = lerp(30, HOOKED_Z, back) + towZ(tl);
        truck.root.position.z = tz;
        const lift = ramp(tl, L(88.4), L(88.9));
        truck.update(t, { roll: tz - 30, boom: 0.62 - 0.12 * lift, cable: 1.1 - 0.35 * lift, swing: 1 - lift, beacons: 1 });
        bus.root.position.z = towZ(tl);
        bus.update(t, { roll: towZ(tl), pitch: -2.4 * lift });
        bus.root.rotation.x = -0.035 * lift;

        // officer
        const mp = manAt(tl);
        const away = ramp(tl, L(87.1), L(88.0));
        man.root.position.set(mp.x + 1.4 * away, 0, mp.z + 2.4 * away);
        const walking = (tl > L(85.2) && tl < L(86.2)) || away > 0;
        man.root.rotation.y = away > 0 ? 0.5 : tl < L(86.2) ? Math.PI + 0.9 : Math.PI;
        const slap = ramp(tl, SLAP - 0.25, SLAP) * (1 - ramp(tl, SLAP + 0.35, SLAP + 0.6));
        const mpose = walking ? POSE.run(t, 1.6, 0, 0.35) : POSE.stand(t, 1001);
        if (slap > 0) mpose.armR = { raise: 1.4 + 0.5 * slap, fwd: 1.3 * slap, bend: 0.3 };
        man.update(t, { pose: mpose, expr: tl > SLAP ? "sombong" : "netral", look: { x: 0, y: 0.15 } });
        ticket.root.visible = tl >= SLAP;

        // the goal: the bull rolls it in, easy
        const kk = clamp((tl - (KICK - 0.45)) / 0.75);
        bull.update(t, { pose: tl < KICK - 0.45 ? BULL_POSE.stand(t, 1010) : POSE.kick(kk), expr: tl > IN ? "sombong" : "licik", snort: 0.2, look: { x: 0, y: -0.1 } });
        const bs = new THREE.Vector3(BP.x - 0.55, 0.11, BP.z + 0.05), be = new THREE.Vector3(-53.4, 0.11, 0.3);
        const f = ease.out(ramp(tl, KICK, IN + 0.25));
        ball.root.position.lerpVectors(bs, be, f);
        ball.ball.rotation.z = f * 30;

        // MU: stand around, completely unbothered
        mu.forEach((p, i) => p.update(t + i * 0.4, { pose: POSE.stand(t, 1020 + i), expr: "netral", look: { x: 0, y: 0 } }));

        // fans: walking along the row toward the stairs, heads down
        fans.forEach((fn, i) => {
          const u = fanU(i, tl);
          const s = stadium.seat("south", u, ROW);
          fn.root.position.set(s.pos.x, s.pos.y + 0.18, s.pos.z + 0.45);
          fn.root.rotation.y = Math.PI / 2 + 0.25; // walking +x, a touch toward the lens
          const pose = POSE.run(t, 1.4, i * 0.3, 0.3);
          pose.head = { x: 0.25, y: -0.1 };
          pose.armR = { raise: 0.35, fwd: 0.35, bend: 0.5 }; // scarf hanging from the hand
          fn.scarf.rotation.x = -0.25 + 0.08 * Math.sin(TAU * 1.4 * t + i);
          fn.update(t + i, { pose, expr: "sedih", look: { x: 0, y: -0.3 } });
        });
      },
    };
  },
};

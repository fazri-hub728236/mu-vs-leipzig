// Scene 9 — "Dua kartu kuning dalam empat menit! Satu pemain pura-pura pingsan. Akhirnya... ada pemain
// MU yang berlatih dengan sungguh-sungguh. Latihan akting."
// 9A the referee shows a yellow card, twice in a row · 9B an MU player fakes a faint: a pirouette,
//    a slow fall, a roll, then he peeks with one eye; the bulls behind him roll their eyes ·
// 9C three village chickens in the stands raise score paddles: "10", "10", "10".

import * as THREE from "three";
import { POSE, BULL_POSE, makePlayer, makeBull, makeReferee, makeChicken, makeScorePaddle, makeMiniScarf } from "../assets.js";
import { ramp, ease, clamp, lerp, TAU } from "../anim.js";
import { cameraAt, shotAt } from "../film.js";

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();

    const RP = new THREE.Vector3(4, 0, 6);
    const ref = makeReferee({ seed: 901 });
    ref.root.position.copy(RP);
    ref.root.rotation.y = -Math.PI / 2 - 0.35; // facing the lens on the -x side
    group.add(ref.root);

    // the diver: yaw → roll pivot → body, so he can roll along the ground about his own long axis
    const DP = new THREE.Vector3(6.6, 0, 8.6);
    const yawG = new THREE.Group();
    yawG.position.copy(DP);
    const rollG = new THREE.Group();
    const R = 0.2; // body radius when lying
    rollG.position.y = R;
    const diver = makePlayer({ seed: 911, skin: 0xd9a07a, hairStyle: "rapi" });
    diver.root.position.y = -R;
    rollG.add(diver.root);
    yawG.add(rollG);
    group.add(yawG);

    const bulls = [makeBull({ seed: 920 }), makeBull({ seed: 921 })];
    bulls[0].root.position.set(DP.x + 2.6, 0, DP.z - 1.5);
    bulls[1].root.position.set(DP.x + 2.9, 0, DP.z + 1.3);
    bulls.forEach((b, i) => {
      b.root.rotation.y = -Math.PI / 2 + (i ? 0.25 : -0.25);
      group.add(b.root);
    });

    // three judges in the south stand
    const judges = [];
    const scores = [];
    for (let i = 0; i < 3; i++) {
      const c = makeChicken({ seed: 940 + i, coat: [2, 0, 4][i] });
      const x = -14 + (i - 1) * 0.9;
      const seat = stadium.seat("south", x, 1);
      c.root.position.copy(seat.pos);
      c.root.position.y += 0.4;
      c.root.rotation.y = seat.yaw;
      c.root.scale.setScalar(1.7);
      for (const row of [0, 1]) {
        const sp = stadium.seat("south", x, row).pos;
        stadium.crowd?.clearAround(sp.x, sp.y, sp.z, 0.75);
      }
      const scarf = makeMiniScarf(i === 1 ? 0x2a6a3a : 0xf2c230, i === 1 ? 0xf2c230 : 0x2a6a3a);
      scarf.root.position.set(0, 0.36, 0.1);
      scarf.root.rotation.x = 0.35;
      c.bodyG.add(scarf.root);
      const paddle = makeScorePaddle("10");
      paddle.root.scale.setScalar(0.7);
      c.bodyG.add(paddle.root);
      group.add(c.root);
      judges.push(c);
      scores.push(paddle);
    }
    const JP = judges[1].root.position;

    // timing
    const CARD1 = [L(75.0), L(75.8)], CARD2 = [L(76.1), L(77.0)];
    const SPIN = [L(77.35), L(78.05)], FALL = [L(78.05), L(78.95)], ROLL = [L(79.05), L(79.85)], PEEK = L(80.45);

    const shots = [
      // 9A the referee and his yellow card, twice
      { t0: 0, t1: L(77.1), a: { pos: [RP.x - 3.3, 1.75, RP.z + 0.9], target: [RP.x, 1.95, RP.z], mm: 40, aperture: 0.0016 }, b: { pos: [RP.x - 3.0, 1.72, RP.z + 0.8], target: [RP.x, 2.0, RP.z], mm: 40, aperture: 0.0016 } },
      // 9B the dive, low, bulls behind
      { t0: L(77.1), t1: L(79.0), a: { pos: [DP.x - 4.4, 1.25, DP.z - 1.0], target: [DP.x + 0.4, 1.0, DP.z], mm: 40, aperture: 0.0007 }, b: { pos: [DP.x - 4.2, 1.05, DP.z - 0.9], target: [DP.x + 0.5, 0.6, DP.z + 0.2], mm: 40, aperture: 0.0007 } },
      // 9B' same take, the camera drifts round to his side for the roll and the one-eyed peek
      { t0: L(79.0), t1: L(81.6), a: { pos: [DP.x - 1.6, 1.15, DP.z - 3.4], target: [DP.x + 0.9, 0.35, DP.z + 0.5], mm: 40, aperture: 0.0008 }, b: { pos: [DP.x - 0.9, 0.9, DP.z - 2.7], target: [DP.x + 1.1, 0.3, DP.z + 0.6], mm: 40, aperture: 0.0008 } },
      // 9B'' cut to the bulls: a big slow eye roll
      { t0: L(81.6), t1: L(82.85), a: { pos: [DP.x + 0.2, 1.75, DP.z - 0.9], target: [DP.x + 2.6, 1.7, DP.z - 1.5], mm: 40, aperture: 0.0014 }, b: { pos: [DP.x + 0.45, 1.75, DP.z - 0.95], target: [DP.x + 2.6, 1.72, DP.z - 1.5], mm: 40, aperture: 0.0014 } },
      // 9C the judges
      { t0: L(82.85), t1: sc.end - sc.start, a: { pos: [JP.x + 0.1, JP.y + 1.75, JP.z - 4.7], target: [JP.x, JP.y + 1.2, JP.z], mm: 35, aperture: 0.0006 }, b: { pos: [JP.x + 0.1, JP.y + 1.72, JP.z - 4.4], target: [JP.x, JP.y + 1.22, JP.z], mm: 35, aperture: 0.0006 } },
    ];

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        stage.setShot(cameraAt(shot, tl));
        if (shot === shots[4]) stage.setShadowFocus(JP.clone(), 4, new THREE.Vector3(0.3, 0.8, -0.5));
        else stage.setShadowFocus(new THREE.Vector3(6, 0, 7.5), 7);
        stadium.update(t, { crowd: { excite: 0.4 } });
        ctx.ui.bug = { show: shot === shots[4] ? 0 : 1, score: [1, 0], clock: 58 * 60 + 40 + tl * 25 };

        // referee: card up, down, up again
        const up = Math.max(ramp(tl, CARD1[0], CARD1[0] + 0.3) * (1 - ramp(tl, CARD1[1], CARD1[1] + 0.2)), ramp(tl, CARD2[0], CARD2[0] + 0.3) * (1 - ramp(tl, CARD2[1], CARD2[1] + 0.25)));
        ref.card.root.visible = up > 0.25;
        ref.update(t, { pose: POSE.cardUp(up), expr: up > 0.3 ? "marah" : "netral", look: { x: 0.35, y: 0.2 } });

        // the diver
        const spin = ramp(tl, SPIN[0], SPIN[1]);
        const fall = ease.inOut(ramp(tl, FALL[0], FALL[1]));
        const roll = ease.inOut(ramp(tl, ROLL[0], ROLL[1]));
        yawG.rotation.y = -Math.PI / 2 + 0.6 + TAU * 1.5 * ease.inOut(spin); // one and a half pirouettes
        rollG.rotation.z = -TAU * roll;
        rollG.position.x = R * TAU * roll; // rolls along the grass, not on the spot
        const k = tl < SPIN[0] ? 0 : tl < FALL[0] ? 0.45 * spin : 0.45 + 0.55 * fall;
        const pose = tl < SPIN[0] ? POSE.stand(t, 911) : POSE.faint(k, t);
        if (tl < SPIN[0]) pose.armL = { raise: 0.5, fwd: 0.4, bend: 1.2 }; // "who, me?"
        if (tl >= SPIN[0] && tl < FALL[0]) pose.armL = { raise: 1.6, fwd: 0.1, bend: 0.2 }; // arms out, twirling
        const peek = tl >= PEEK;
        diver.update(t, {
          pose,
          expr: peek ? { from: "pingsan", to: "netral", k: 0.85 } : tl > SPIN[0] ? "pingsan" : "bingung",
          wink: peek ? { eye: 0, k: 1 } : undefined,
          look: peek ? { x: -0.55, y: 0.35 } : { x: 0, y: 0 },
          blink: !peek,
        });
        // 9B': follow his face as he rolls, so the one-eyed peek is in frame
        if (shot === shots[2]) {
          diver.rig.head.updateWorldMatrix(true, false);
          const h = diver.rig.head.getWorldPosition(new THREE.Vector3());
          const c = diver.rig.hips.getWorldPosition(new THREE.Vector3());
          const body = c.sub(h).setY(0).normalize(); // head → hips, along the ground
          const cam = cameraAt(shot, tl);
          const k = clamp((tl - shot.t0) / (shot.t1 - shot.t0));
          const d = 1.0 - 0.15 * k; // slow push in on the face
          const sx = -body.z, sz = body.x; // to his side
          cam.target = [h.x, h.y, h.z];
          cam.pos = [h.x + body.x * 1.5 * d + sx * 0.35, h.y + 1.7 * d, h.z + body.z * 1.5 * d + sz * 0.35];
          stage.setShot(cam);
        }

        // bulls: unimpressed, a big slow eye roll while he lies there
        const er = ramp(tl, L(81.75), L(82.65));
        bulls.forEach((b, i) => {
          const a = Math.PI * (1.15 + 0.7 * er) + i * 0.2;
          b.update(t + i, {
            pose: BULL_POSE.arms(t, 920 + i),
            expr: "sombong",
            look: er > 0 && er < 1 ? { x: Math.cos(a) * 0.9, y: 0.35 + Math.abs(Math.sin(a)) * 0.6 } : { x: -0.5, y: -0.15 },
            snort: 0.2,
            blink: false,
          });
        });

        // judges: paddles up one after another
        judges.forEach((c, i) => {
          const lift = ease.back(ramp(tl, L(83.0) + i * 0.22, L(83.35) + i * 0.22));
          scores[i].root.position.set(0.12, 0.35 + 0.7 * lift, 0.2); // up beside the head, not over the face
          scores[i].root.rotation.set(-0.1, 0, 0.06 * Math.sin(t * 2 + i));
          scores[i].root.visible = lift > 0.02;
          c.update(t + i * 0.3, { expr: lift > 0.5 ? "sombong" : "netral", look: { x: 0.3 * (i - 1), y: 0.05 }, nod: 0.3 * lift });
          c.wings.forEach((w, j) => {
            w.rotation.x = -1.1 * clamp(lift);
            w.rotation.y = (j ? -1 : 1) * 0.5 * clamp(lift);
          });
        });
      },
    };
  },
};

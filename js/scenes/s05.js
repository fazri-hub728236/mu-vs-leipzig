// Scene 5 — "Kick-off! Banteng menyeruduk! Pemain MU lari ketakutan. Lihat itu... larinya kencang
// sekali! Sayang, ke arah yang salah."
// 5A the referee blows the whistle (clock 00:00), the bulls paw the turf behind him, then charge
//    together, steam from their noses · 5B the MU players flee towards the lens at absurd speed:
//    speed lines and dust · 5C the wrong way: away from Leipzig's goal, half of them slam into the
//    advertising boards, the rest skid to a stop, lost.
//
// Pitch: length along x. MU defend the -x goal, Leipzig the +x goal. MU flee towards -x.

import * as THREE from "three";
import { POSE, BULL_POSE, SKINS, makePlayer, makeBull, makeReferee, makeBall, makeSpeedLines, makeDust, makeBlastRings } from "../assets.js";
import { ramp, ease, clamp, lerp, hash, noise } from "../anim.js";
import { shotAt } from "../film.js";

const HAIR = ["cepak", "keriting", "jambul", "rapi"];
const BOARD_X = -56.5; // advertising boards behind MU's own goal line
const PACK_Z = 9.5; // they flee along a line beside their own goal (posts at z ±3.66)

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();

    const ball = makeBall();
    ball.root.position.set(0, 0.11, 0);
    group.add(ball.root);

    const ref = makeReferee({ seed: 501 });
    ref.root.position.set(-2.1, 0, 2.4);
    ref.root.rotation.y = -Math.PI / 2 + 0.35; // faces the lens on the -x side
    group.add(ref.root);
    const rings = makeBlastRings();
    rings.root.position.set(0.12, 1.62, 0.15);
    rings.root.rotation.set(-0.35, 1.15, 0); // the blast travels up and off to his left, clear of the face
    ref.root.add(rings.root);

    // eleven bulls in their half, facing -x
    const bulls = [];
    for (let i = 0; i < 11; i++) {
      const b = makeBull({ seed: 520 + i });
      const row = i < 6 ? 0 : 1, col = row ? i - 6 : i;
      b.root.userData.x0 = 2.2 + row * 2.4 + hash(i, 3) * 0.6;
      b.root.userData.z0 = 4 + (col - (row ? 2 : 2.5)) * 2.1;
      b.root.position.set(b.root.userData.x0, 0, b.root.userData.z0);
      b.root.rotation.y = -Math.PI / 2;
      group.add(b.root);
      bulls.push(b);
    }
    // MU: ten players fleeing (the keeper stays home, out of the story)
    const T_CHARGE = L(39.9);
    const runners = [];
    for (let i = 0; i < 10; i++) {
      const p = makePlayer({ seed: 540 + i, skin: SKINS[(i * 5) % SKINS.length], hairStyle: HAIR[i % 4] });
      const x0 = -1.6 - (i % 5) * 1.5 - Math.floor(i / 5) * 2.2;
      const z = PACK_Z + ((i % 5) - 2) * 1.35 + (i >= 5 ? 0.6 : 0); // beside their goal, not into it
      const crash = i % 2 === 0; // half of them hit the boards
      const xEnd = crash ? BOARD_X + 0.5 : -49.5 - hash(i, 9) * 2;
      const arrive = L(44.75) + 0.14 * i; // reach the end in turn
      const v = 11.5;
      // S(dt) = v (dt - τ(1 - e^{-dt/τ})): a quick launch, then flat out. Solve the start time.
      const tau = 0.3;
      const S = (dt) => (dt <= 0 ? 0 : v * (dt - tau * (1 - Math.exp(-dt / tau))));
      let lo = 0, hi = 10;
      for (let k = 0; k < 40; k++) {
        const mid = (lo + hi) / 2;
        if (S(mid) < x0 - xEnd) lo = mid;
        else hi = mid;
      }
      const ts = arrive - hi;
      p.root.position.set(x0, 0, z);
      p.root.rotation.y = Math.PI / 2; // facing the bulls before the whistle
      const lines = makeSpeedLines(560 + i);
      p.root.add(lines.root);
      const dust = makeDust(570 + i);
      group.add(p.root, dust.root);
      const xAt = (time) => Math.max(xEnd, x0 - S(time - ts));
      runners.push({ p, i, x0, z, xEnd, crash, ts, arrive, xAt, lines, dust, seed: 540 + i });
    }
    const packX = (tl) => runners.reduce((a, r) => a + r.xAt(tl), 0) / runners.length;
    const bullX = (b, tl) => {
      const dt = tl - T_CHARGE;
      return b.root.userData.x0 - (dt <= 0 ? 0 : 6 * (dt - 0.35 * (1 - Math.exp(-dt / 0.35))));
    };

    const shots = [
      { t0: 0, t1: L(40.7), id: "whistle" },
      { t0: L(40.7), t1: L(44.45), id: "flee" },
      { t0: L(44.45), t1: sc.end - sc.start, id: "boards" },
    ];

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        if (shot.id === "whistle") {
          // close on the referee, bulls soft in the background; tiny push in
          const k = ease.inOut(clamp(tl / shot.t1));
          stage.setShot({ pos: [-5.4 + 0.35 * k, 1.62, 3.55 - 0.15 * k], target: [-1.6, 1.5, 2.0], mm: 45, aperture: 0.0016, focus: 3.6 });
          stage.setShadowFocus(new THREE.Vector3(2, 0, 1), 14);
        } else if (shot.id === "flee") {
          // tracking backwards in front of the fleeing pack, low and wide
          const px = packX(tl);
          stage.setShot({ pos: [px - 7.0, 1.05, PACK_Z + 2.2], target: [px + 1.5, 1.05, PACK_Z - 0.2], mm: 35, aperture: 0.0009 });
          stage.setShadowFocus(new THREE.Vector3(px, 0, PACK_Z), 14);
        } else {
          // corner view of the boards beside MU's own goal: they arrive and slam in
          const k = ease.inOut(clamp((tl - shot.t0) / (shot.t1 - shot.t0)));
          stage.setShot({ pos: [-45.5 - 1.2 * k, 2.6, PACK_Z + 8.5], target: [-55.0, 0.8, PACK_Z - 0.6], mm: 35, aperture: 0.0007 });
          stage.setShadowFocus(new THREE.Vector3(-53, 0, PACK_Z), 12);
        }
        stadium.update(t, { crowd: { excite: 0.6 + 0.4 * ramp(tl, L(39.9), L(40.5)) } });

        // score bug: 00:00 until the whistle, then the clock runs
        ctx.ui.bug = { show: ease.out(ramp(tl, 0, 0.4)), score: [0, 0], clock: Math.max(0, tl - 0.6) };

        // referee: whistle up on "Kick-off!", blast rings
        const blow = ramp(tl, 0.05, 0.35) * (1 - ramp(tl, 1.4, 1.8));
        ref.update(t, { pose: POSE.whistle(t, blow), expr: blow > 0.5 ? "tiup" : "netral", look: { x: 0.1, y: 0 } });
        rings.update(t, blow > 0.6 ? tl - 0.35 : null);

        // bulls: paw the ground, then all charge at once
        bulls.forEach((b, i) => {
          const x = bullX(b, tl);
          b.root.position.x = x;
          const charging = tl > T_CHARGE;
          b.update(t + i * 0.23, {
            pose: charging ? BULL_POSE.charge(t, 2.6, hash(i, 2)) : BULL_POSE.paw(t, 1.3, i),
            expr: charging ? "marah" : "mendengus",
            snort: 1,
            look: { x: 0, y: -0.1 },
          });
        });

        // MU: turn and flee (the turn starts as the bulls launch)
        for (const r of runners) {
          const { p } = r;
          const x = r.xAt(tl);
          const moving = tl > r.ts && x > r.xEnd + 0.01;
          const turned = ramp(tl, r.ts - 0.25, r.ts);
          p.root.position.set(x, 0, r.z);
          p.root.rotation.y = lerp(Math.PI / 2, -Math.PI / 2, ease.inOut(turned));
          const sinceArrive = tl - r.arrive;
          let pose, expr = turned > 0.5 ? "panik" : "takut";
          if (moving) pose = POSE.scaredRun(t, 4.6, hash(r.i, 7));
          else if (tl < r.ts) pose = POSE.tremble(t, 0.8, r.seed);
          else if (r.crash) {
            // smack into the board: head snaps back, then a stiff topple backwards
            pose = sinceArrive < 0.35 ? POSE.blockFace(ramp(sinceArrive, 0, 0.12), t) : POSE.faint(0.45 + 0.55 * ramp(sinceArrive, 0.35, 0.95), t);
            expr = "pingsan";
          } else {
            pose = POSE.scratchHead(t, r.seed);
            expr = "bingung";
          }
          p.update(t + r.i * 0.17, { pose, expr, sweat: moving ? 1 : 0.5, look: { x: 0, y: 0 } });
          const speed = moving ? clamp((tl - r.ts) / 0.4) : 0;
          r.lines.update(t, speed);
          r.dust.update(tl, (time) => [r.xAt(time), r.z], moving ? 1 : clamp(1 - (tl - r.arrive) / 0.5));
        }
        // the ball sits on the centre spot, forgotten
        ball.root.position.set(0, 0.11, 0);
      },
    };
  },
};

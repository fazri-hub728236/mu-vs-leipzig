// Scene 6 — "Menit tiga puluh tiga... MU mencetak gol! Ini bukan rencana. Ini kecelakaan. Bahkan
// pencetaknya minta maaf ke bolanya."
// 6A big "33'" card; an MU player trips over his own foot, lands bum-up, a pass from behind bounces
//    off his backside and loops over the bull keeper into the net; the bug flips to MU 1 – 0 LEI ·
// 6B close-up: the bull keeper, jaw on the floor · 6C the scorer kneels and keeps bowing to the
//    ball to say sorry, guilty face.
//
// Leipzig's goal is the +x goal (line at x = 52.5).

import * as THREE from "three";
import { POSE, BULL_POSE, makePlayer, makeBull, makeBall } from "../assets.js";
import { ramp, ease, clamp, lerp } from "../anim.js";
import { shotAt } from "../film.js";

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();

    const scorer = makePlayer({ seed: 611, skin: 0xe0a982, hairStyle: "jambul" });
    group.add(scorer.root);
    const keeper = makeBull({ tipe: "kiper", seed: 620 });
    group.add(keeper.root);
    const defs = [makeBull({ seed: 621 }), makeBull({ seed: 622 })];
    defs[0].root.position.set(48.6, 0, 3.9);
    defs[1].root.position.set(49.4, 0, -3.6);
    defs.forEach((d) => {
      d.root.rotation.y = -Math.PI / 2 + (d === defs[0] ? 0.5 : -0.4);
      group.add(d.root);
    });
    const ball = makeBall();
    group.add(ball.root);

    // timing (scene-local)
    const T_TRIP = L(47.55), T_LAND = L(48.05), T_HIT = L(48.12), T_IN = L(49.2), T_GOAL = L(49.15);
    const T_NET = T_IN + 0.15, T_REST = T_NET + 0.45;
    const playerX = (tl) => {
      const run = 41.0 + 5.2 * (Math.min(tl, T_TRIP) - 0);
      return run + 1.0 * ease.out(ramp(tl, T_TRIP, T_LAND));
    };
    const P0 = new THREE.Vector3(45.45, 0.45, 0.3), P1 = new THREE.Vector3(53.2, 1.3, 0.1);
    const NET = new THREE.Vector3(54.3, 0.9, 0.1), REST = new THREE.Vector3(53.45, 0.11, 0.85);
    const H = 2.4;
    const ballAt = (tl) => {
      if (tl < T_HIT) return new THREE.Vector3(34 + 9 * (tl + 0) , 0.11, 0.3);
      if (tl < T_IN) {
        const u = (tl - T_HIT) / (T_IN - T_HIT);
        const p = P0.clone().lerp(P1, u);
        p.y += 4 * H * u * (1 - u);
        return p;
      }
      if (tl < T_NET) return P1.clone().lerp(NET, (tl - T_IN) / (T_NET - T_IN));
      if (tl < T_REST) {
        const u = (tl - T_NET) / (T_REST - T_NET);
        const p = NET.clone().lerp(REST, u);
        p.y = lerp(NET.y, REST.y, ease.in(u)) + 0.12 * Math.sin(Math.PI * u);
        return p;
      }
      return REST.clone();
    };

    const shots = [
      { t0: 0, t1: L(49.95), id: "goal" },
      { t0: L(49.95), t1: L(53.1), id: "keeper" },
      { t0: L(53.1), t1: sc.end - sc.start, id: "sorry" },
    ];
    const keeperHome = new THREE.Vector3(51.6, 0, -0.35);

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        const bp = ballAt(tl);
        ball.root.position.copy(bp);
        ball.root.rotation.z = -bp.x / 0.11;
        ball.root.rotation.x = tl > T_HIT ? tl * 9 : 0;

        // --- camera
        if (shot.id === "goal") {
          // behind the scorer looking at the goal; after the bounce, pan up with the ball
          const px = Math.min(playerX(tl), 45.2);
          const w = ease.inOut(ramp(tl, T_HIT - 0.05, T_HIT + 0.5));
          const tgt = new THREE.Vector3(px + 3.6, 1.0, 0.1).lerp(new THREE.Vector3(51.2, 1.5, 0), w);
          stage.setShot({ pos: [px - 5.0, 1.3 + 0.2 * w, 1.9], target: tgt.toArray(), mm: 38, aperture: 0.0009 });
          stage.setShadowFocus(new THREE.Vector3(48, 0, 0), 9);
        } else if (shot.id === "keeper") {
          const k = ease.inOut(clamp((tl - shot.t0) / (shot.t1 - shot.t0)));
          stage.setShot({ pos: [48.55 + 0.25 * k, 1.68, 0.95 - 0.1 * k], target: [51.6, 1.45, -0.3], mm: 45, aperture: 0.0022 });
          stage.setShadowFocus(keeperHome.clone(), 5);
        } else {
          const k = ease.inOut(clamp((tl - shot.t0) / (shot.t1 - shot.t0)));
          // from behind the ball, inside the goal, looking back at his guilty face
          stage.setShot({ pos: [54.55 - 0.15 * k, 0.95, 2.05 - 0.1 * k], target: [52.5, 0.55, -0.1], mm: 38, aperture: 0.0018, focus: 2.9 });
          stage.setShadowFocus(new THREE.Vector3(52.8, 0, 0.3), 5);
        }
        stadium.update(t, { crowd: { excite: 0.35 + 0.65 * ramp(tl, T_GOAL, T_GOAL + 0.3) } });

        // --- TV graphics: "33'" card, then the bug flips to 1 – 0
        const card = ramp(tl, 0.0, 0.35) * (1 - ramp(tl, 1.15, 1.45));
        ctx.ui.big = card > 0 ? { text: "33'", k: ease.out(card) } : null;
        const scored = tl >= T_GOAL;
        ctx.ui.bug = { show: 1, score: [scored ? 1 : 0, 0], clock: 33 * 60 + tl, since: scored ? tl - T_GOAL : null, scorer: "home" };

        // --- the scorer
        if (shot.id !== "sorry") {
          scorer.root.position.set(playerX(tl), 0, 0.3);
          scorer.root.rotation.y = Math.PI / 2;
          let pose, expr = "netral";
          if (tl < T_TRIP) pose = POSE.run(t, 2.4, 0, 1);
          else {
            pose = POSE.trip(ramp(tl, T_TRIP, T_LAND), t);
            expr = tl < T_LAND ? "kaget" : "pingsan";
            // the ball hits the backside: a little squash and the legs kick
            const bump = Math.exp(-Math.max(0, tl - T_HIT) * 8) * (tl > T_HIT ? 1 : 0);
            pose.squash = -0.08 * bump;
            pose.hipPitch += 0.15 * bump;
            if (tl > T_GOAL + 0.3) expr = "bingung";
          }
          scorer.update(t, { pose, expr, look: { x: 0, y: 0 } });
        } else {
          scorer.root.position.set(52.35, 0, -0.25);
          scorer.root.rotation.y = Math.atan2(REST.x - 52.35, REST.z + 0.25);
          scorer.update(t, { pose: POSE.apologize(tl, 611), expr: "bersalah", look: { x: 0, y: -0.25 }, sweat: 0.6 });
        }

        // --- the bull keeper: ready, follows the ball over his head, then gapes
        const gape = ramp(tl, T_HIT + 0.35, T_HIT + 0.7);
        const kp = shot.id === "sorry" ? new THREE.Vector3(49.2, 0, -2.8) : keeperHome;
        keeper.root.position.copy(kp);
        keeper.root.rotation.y = -Math.PI / 2 + (shot.id === "sorry" ? 0.6 : 0);
        const kpose = BULL_POSE.stand(t, 620);
        kpose.lean = 0.12 * (1 - gape);
        kpose.bob = -0.08 * (1 - gape);
        kpose.armL = { raise: 0.7 + 0.5 * gape, fwd: 0.5, bend: 0.4 };
        kpose.armR = { raise: 0.7 + 0.5 * gape, fwd: 0.5, bend: 0.4 };
        kpose.head = { x: -0.35 * gape * (shot.id === "goal" ? 1 : 0.3), y: 0, z: 0 };
        keeper.update(t, { pose: kpose, expr: gape > 0.4 ? "melongo" : "mendengus", look: { x: 0, y: gape > 0.4 ? 0.5 : 0 }, snort: gape > 0.4 ? 0 : 0.6 });

        defs.forEach((d, i) => {
          const p = BULL_POSE.stand(t, 621 + i);
          d.update(t + i, { pose: p, expr: tl > T_GOAL ? "melongo" : "bingung", look: { x: 0, y: 0.2 }, snort: 0 });
        });
      },
    };
  },
};

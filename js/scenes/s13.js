// Scene 13 — "Tendangan bebas terakhir Leipzig... kena muka kiper! Dia satu-satunya pemain MU yang
// kerja malam ini. Sisanya? Penonton berseragam merah."
// 13A a bull steps back, runs up and hammers the free kick · 13B slow motion: the ball smacks the MU
//     keeper full in the face (his face pancakes like rubber), bounces out; he staggers, dizzy, the
//     ball's print on his cheek · 13C cut to two MU players sitting on the grass eating popcorn, like
//     spectators.
//
// MU's goal is -x (line x = -52.5).

import * as THREE from "three";
import { POSE, BULL_POSE, SKINS, makeBull, makePlayer, makeKeeperMU, makeBall, makeDizzyStars, makeBallMark, makePopcorn, makeKernel } from "../assets.js";
import { ramp, ease, clamp, lerp, noise, TAU } from "../anim.js";
import { cameraAt, shotAt } from "../film.js";

const SLOW = 0.3;

/** Sitting on the grass, legs out, leaning back on one hand; the other free. */
function sitGrass(t, seed = 0) {
  const br = Math.sin(t * 1.7 + seed) * 0.5 + 0.5;
  return {
    bob: -0.7,
    lean: -0.22 - 0.02 * br,
    head: { x: 0.05, y: 0, z: 0.04 },
    armL: { raise: 0.45, fwd: -0.75, bend: 0.05 },
    armR: { raise: 0.3, fwd: 0.6, bend: 0.9 },
    legL: { fwd: 1.5, bend: 0.12 },
    legR: { fwd: 1.35, bend: 0.4, out: 0.1 },
  };
}

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();

    // 13A the kicker
    const bull = makeBull({ seed: 1301 });
    const BALL0 = new THREE.Vector3(-33.5, 0.11, 2.0);
    group.add(bull.root);
    const RUN0 = L(112.9), KICK = L(113.75);
    const bullAt = (tl) => {
      const back = ease.inOut(ramp(tl, 0.05, L(112.6))); // steps back
      const run = ease.in(ramp(tl, RUN0, KICK));
      const x = BALL0.x + 0.9 + 2.6 * back - 3.0 * run;
      return new THREE.Vector3(Math.max(BALL0.x + 0.75, x), 0, BALL0.z + 0.25);
    };
    const ball = makeBall();
    group.add(ball.root);

    // 13B the keeper
    const KP = new THREE.Vector3(-51.2, 0, 1.6);
    const keeper = makeKeeperMU({ seed: 1310, skin: SKINS[2] });
    keeper.root.position.copy(KP);
    keeper.root.rotation.y = Math.PI / 2; // facing the kick (+x)
    group.add(keeper.root);
    const mark = makeBallMark();
    mark.root.position.set(0.11, 0.22, 0.25);
    mark.root.rotation.y = 0.4;
    keeper.rig.head.add(mark.root);
    const stars = makeDizzyStars(5);
    group.add(stars.root);
    const W = { t0: L(113.95), hit: L(114.2), norm: L(115.0) };
    // action seconds: slow-motion up to `norm`, then real time
    const act = (tl) => (tl < W.norm ? (tl - W.t0) * SLOW : (W.norm - W.t0) * SLOW + (tl - W.norm));
    const H = (W.hit - W.t0) * SLOW;
    const HOLD = 0.14;

    // 13C the "spectators"
    const fans = [];
    [[-44.2, 9.4, 0.5], [-43.0, 10.3, 0.2]].forEach(([x, z, yaw], i) => {
      const p = makePlayer({ seed: 1320 + i, skin: SKINS[(i * 3 + 4) % SKINS.length], hairStyle: i ? "keriting" : "rapi" });
      p.root.position.set(x, 0, z);
      p.root.rotation.y = Math.PI + yaw; // facing -z, watching the goalmouth
      group.add(p.root);
      const pop = makePopcorn();
      pop.root.position.set(0.05, 0.12, 0.42);
      p.root.add(pop.root);
      const kernel = makeKernel();
      kernel.root.position.set(0, -0.05, 0.04);
      p.rig.armR.hand.add(kernel.root);
      fans.push({ p, kernel });
    });
    const F0 = fans[0].p.root.position;

    const head = new THREE.Vector3();
    const shots = [
      // 13A low, side-on: the step back, the run-up, the strike
      { t0: 0, t1: W.t0, a: { pos: [-31.2, 0.75, 6.8], target: [-31.9, 0.95, 2.2], mm: 40, aperture: 0.0012 }, b: { pos: [-32.2, 0.7, 6.4], target: [-33.2, 0.9, 2.2], mm: 40, aperture: 0.0012 } },
      // 13B the keeper's face, slow motion, then the stagger
      { t0: W.t0, t1: L(117.5), a: { pos: [KP.x + 2.2, 1.68, KP.z + 1.5], target: [KP.x + 0.05, 1.62, KP.z], mm: 50, aperture: 0.0018 }, b: { pos: [KP.x + 2.9, 1.6, KP.z + 1.9], target: [KP.x, 1.45, KP.z], mm: 50, aperture: 0.0018 } },
      // 13C the popcorn eaters
      { t0: L(117.5), t1: sc.end - sc.start, a: { pos: [F0.x + 0.2, 0.95, F0.z - 2.7], target: [F0.x + 0.55, 0.62, F0.z + 0.3], mm: 40, aperture: 0.0014 }, b: { pos: [F0.x + 0.35, 0.92, F0.z - 2.45], target: [F0.x + 0.55, 0.62, F0.z + 0.3], mm: 40, aperture: 0.0014 } },
    ];

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        const si = shots.indexOf(shot);
        const cam = cameraAt(shot, tl);
        if (si === 0) {
          // low behind the ball: the bull steps back, then charges straight at the lens
          const bx = bullAt(tl).x;
          const k = clamp(tl / W.t0);
          cam.target = [bx, 1.15, BALL0.z + 0.25];
          cam.pos = [BALL0.x - 3.4 - 0.3 * k, 0.75, BALL0.z - 0.6];
        }
        stage.setShot(cam);
        stage.setShadowFocus(si === 0 ? BALL0.clone() : si === 1 ? KP.clone() : F0.clone(), si === 0 ? 6 : 4);
        stadium.update(t, { crowd: { excite: 0.05, leave: { t0: sc.start - 33, t1: sc.start - 17, frac: 0.72 } } });
        ctx.ui.bug = { show: si === 1 ? 0 : 1, score: [1, 1], clock: 90 * 60 + 3 * 60 + 10 + tl * 2 };

        // kicker
        const bp = bullAt(tl);
        bull.root.position.copy(bp);
        bull.root.rotation.y = -Math.PI / 2;
        const kk = clamp((tl - (KICK - 0.45)) / 0.7);
        const running = tl > RUN0 && tl < KICK - 0.45;
        bull.update(t, {
          pose: tl < RUN0 ? BULL_POSE.paw(t, 1.3, 1301) : running ? BULL_POSE.charge(t, 2.4) : POSE.kick(kk),
          expr: tl < RUN0 ? "licik" : "marah",
          snort: tl < RUN0 ? 0.8 : 0.3,
          look: { x: 0, y: -0.25 },
        });

        // keeper: ready crouch → the face hit (held, pancaked) → jelly wobble → dizzy stagger
        const a = tl < W.t0 ? -1 : act(tl);
        const after = a - H;
        const d = after <= 0 ? 0 : after < HOLD ? ease.out(clamp(after / 0.04)) : Math.exp(-(after - HOLD) * 3.2) * Math.cos((after - HOLD) * 19);
        let kpose;
        if (after <= 0) {
          kpose = POSE.stand(t, 1310);
          kpose.bob = -0.12;
          kpose.armL = { raise: 0.7, fwd: 0.5, bend: 0.5 };
          kpose.armR = { raise: 0.7, fwd: 0.5, bend: 0.5 };
          kpose.legL = { fwd: 0.15, bend: 0.4, out: 0.15 };
          kpose.legR = { fwd: 0.15, bend: 0.4, out: 0.15 };
        } else if (after < 0.9) {
          kpose = POSE.blockFace(Math.min(1, after / 0.2), t);
        } else {
          // dizzy: knees wobbly, swaying circles, arms loose
          const w = after - 0.9;
          kpose = POSE.stand(t, 1310);
          kpose.lean = 0.12 * Math.sin(TAU * 0.8 * w);
          kpose.twist = 0.25 * Math.sin(TAU * 0.55 * w);
          kpose.head = { x: 0.1 + 0.12 * Math.sin(TAU * 0.8 * w + 1), y: 0.2 * Math.sin(TAU * 0.6 * w), z: 0.25 * Math.sin(TAU * 0.8 * w) };
          kpose.armL = { raise: 0.6 + 0.3 * Math.sin(TAU * 0.8 * w), fwd: 0.2, bend: 0.4 };
          kpose.armR = { raise: 0.6 - 0.3 * Math.sin(TAU * 0.8 * w), fwd: 0.2, bend: 0.4 };
          kpose.legL = { fwd: 0.1, bend: 0.35 + 0.2 * Math.sin(TAU * 0.8 * w) };
          kpose.legR = { fwd: -0.1, bend: 0.35 - 0.2 * Math.sin(TAU * 0.8 * w) };
          keeper.root.position.set(KP.x + 0.25 * Math.sin(TAU * 0.4 * w), 0, KP.z + 0.3 * Math.sin(TAU * 0.27 * w));
        }
        if (after < 0.9) keeper.root.position.copy(KP);
        keeper.rig.head.scale.set(1 + 0.5 * d, 1 - 0.16 * d, 1 - 0.62 * d);
        keeper.update(t, {
          pose: kpose,
          expr: after <= 0 ? "takut" : after < 0.9 ? "pingsan" : { from: "pingsan", to: "bingung", k: 0.5 },
          look: after > 0.9 ? { x: Math.sin(TAU * 1.1 * t) * 0.8, y: Math.cos(TAU * 1.1 * t) * 0.6 } : { x: 0, y: 0 },
          blink: after <= 0,
        });
        mark.root.visible = after > HOLD;
        mark.material.opacity = 0.9;
        keeper.rig.head.updateWorldMatrix(true, false);
        keeper.rig.head.getWorldPosition(head);
        stars.root.position.set(head.x, head.y + 0.68, head.z);
        stars.update(t, si === 1 ? clamp((after - 0.5) / 0.6) * 0.85 : 0);

        // the ball: on the spot → struck → (slow) into his face → held → pinged out and up
        if (tl < KICK) {
          ball.root.position.copy(BALL0);
          ball.root.visible = true;
        } else if (tl < W.t0) {
          const f = (tl - KICK) / (W.t0 - KICK) * 0.62; // the first part of the flight at full speed
          ball.root.position.set(lerp(BALL0.x, KP.x + 0.35, f), lerp(0.11, 1.84, f) + Math.sin(Math.PI * f) * 0.9, lerp(BALL0.z, KP.z, f));
        } else {
          const contact = new THREE.Vector3(KP.x + 0.38, 1.84, KP.z);
          if (a < H) {
            const back = (H - a) * 24;
            ball.root.position.set(contact.x + back, contact.y + back * 0.04, contact.z + back * 0.02);
          } else {
            const o = Math.max(0, a - H - HOLD);
            if (o === 0) contact.x -= 0.12 * ease.out(clamp((a - H) / 0.04));
            ball.root.position.set(contact.x + 7 * o, contact.y + 6 * o - 4.9 * o * o, contact.z + 2 * o);
          }
        }
        const sq = tl >= W.t0 ? Math.exp(-Math.abs(a - H) * 25) : 0;
        ball.ball.scale.set(1 - 0.3 * sq, 1 + 0.12 * sq, 1 + 0.12 * sq);
        ball.ball.rotation.z = tl * 9;

        // popcorn: a handful to the mouth every couple of seconds, chewing
        fans.forEach(({ p, kernel }, i) => {
          const cyc = (tl * 0.55 + i * 0.45) % 1;
          const up = Math.sin(Math.PI * clamp(cyc / 0.45));
          const pose = sitGrass(t, 1320 + i);
          pose.armR = { raise: 0.35 + 1.15 * up, fwd: 0.55 + 0.6 * up, bend: 0.9 + 1.4 * up };
          pose.head = { x: 0.05 - 0.08 * up, y: 0.12 * Math.sin(t * 0.4 + i), z: 0.04 };
          kernel.root.visible = cyc < 0.42;
          const chew = cyc > 0.4 ? 0.5 + 0.5 * Math.sin(TAU * 3.2 * t) : 0;
          p.update(t + i, { pose, expr: { from: "senang", to: "tiup", k: 0.45 * chew }, look: { x: 0.15, y: 0.15 } });
        });
      },
    };
  },
};

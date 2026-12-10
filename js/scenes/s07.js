// Scene 7 — "Empat kali offside! Dari tadi cuma itu yang konsisten dari MU... konsisten salah posisi!"
// 7A the linesman raises his flag again and again, more bored each time; the counter graphic
//    climbs OFFSIDE ×1 … ×4 · 7B the reveal: the bulls hold a neat line, every MU player stands
//    far beyond it, one even sits on the grass beside the bull keeper · 7C close-up: the sigh.
//
// Leipzig's goal is +x (line at x = 52.5). The linesman runs the far touchline (z = -34).

import * as THREE from "three";
import { POSE, BULL_POSE, SKINS, makePlayer, makeBull, makeLinesman } from "../assets.js";
import { ramp, ease, clamp, hash } from "../anim.js";
import { cameraAt, shotAt } from "../film.js";

const HAIR = ["cepak", "keriting", "jambul", "rapi"];
const LINE_X = 36; // the bulls' back line

/** Sitting on the grass, legs out, leaning back on the hands. */
function sitGrass(t, seed = 0) {
  const br = Math.sin(t * 1.7 + seed) * 0.5 + 0.5;
  return {
    bob: -0.7,
    lean: -0.32 - 0.02 * br,
    head: { x: 0.05, y: 0.25, z: 0.06 },
    armL: { raise: 0.45, fwd: -0.75, bend: 0.05 },
    armR: { raise: 0.45, fwd: -0.75, bend: 0.05 },
    legL: { fwd: 1.5, bend: 0.12 },
    legR: { fwd: 1.35, bend: 0.4, out: 0.1 },
  };
}

export default {
  build(ctx, sc) {
    const { stage, stadium } = ctx;
    const L = (abs) => abs - sc.start;
    const group = new THREE.Group();

    const lino = makeLinesman({ seed: 701 });
    const LP = new THREE.Vector3(LINE_X, 0, -34.3);
    lino.root.position.copy(LP);
    lino.root.rotation.y = 0.25; // faces the pitch, a touch toward the lens
    group.add(lino.root);

    // the bulls' line, arms crossed, smug
    const bulls = [];
    for (let i = 0; i < 6; i++) {
      const b = makeBull({ seed: 710 + i });
      b.root.position.set(LINE_X + hash(i, 1) * 0.6, 0, -12 + i * 4.2);
      b.root.rotation.y = -Math.PI / 2 + (hash(i, 2) - 0.5) * 0.4;
      group.add(b.root);
      bulls.push(b);
    }
    const keeper = makeBull({ tipe: "kiper", seed: 720 });
    keeper.root.position.set(51.6, 0, -0.4);
    keeper.root.rotation.y = -Math.PI / 2;
    group.add(keeper.root);

    // MU: all way past the line, waiting by the goal like it is a bus stop
    const mu = [];
    const spots = [[44.5, -6.5], [46.2, 4.8], [43.2, 1.2], [47.8, -2.6], [45.4, 8.8]];
    spots.forEach(([x, z], i) => {
      const p = makePlayer({ seed: 730 + i, skin: SKINS[(i * 3 + 1) % SKINS.length], hairStyle: HAIR[i % 4] });
      p.root.position.set(x, 0, z);
      p.root.rotation.y = -Math.PI / 2 + (hash(i, 5) - 0.5) * 0.8; // looking back up the pitch, waiting
      group.add(p.root);
      mu.push(p);
    });
    const sitter = makePlayer({ seed: 740, skin: 0xe0a982, hairStyle: "jambul" });
    sitter.root.position.set(51.2, 0, 1.25);
    sitter.root.rotation.y = -Math.PI / 2 - 0.3;
    group.add(sitter.root);

    // offside calls: flag up at each beat of the counter
    const CALLS = [L(56.25), L(57.05), L(57.85), L(58.65)];

    const shots = [
      // 7A: the linesman, medium, from the pitch
      { t0: 0, t1: L(59.3), a: { pos: [LINE_X - 1.1, 1.5, -30.6], target: [LINE_X + 0.1, 1.42, -34.3], mm: 40, aperture: 0.0016 }, b: { pos: [LINE_X - 1.0, 1.5, -31.0], target: [LINE_X + 0.1, 1.45, -34.3], mm: 40, aperture: 0.0016 } },
      // 7B: from behind the bulls' line: they hold it, MU wait beyond it, one sits by the keeper
      { t0: L(59.3), t1: L(61.35), a: { pos: [33.6, 2.0, -5.2], target: [48.5, 0.85, 1.0], mm: 45, aperture: 0.0004 }, b: { pos: [34.4, 1.9, -4.7], target: [49.0, 0.8, 1.0], mm: 45, aperture: 0.0004 } },
      // 7C: close-up, the long sigh
      { t0: L(61.35), t1: sc.end - sc.start, a: { pos: [LINE_X - 0.25, 1.64, -32.45], target: [LINE_X + 0.05, 1.62, -34.3], mm: 50, aperture: 0.0024 }, b: { pos: [LINE_X - 0.22, 1.63, -32.6], target: [LINE_X + 0.05, 1.6, -34.3], mm: 50, aperture: 0.0024 } },
    ];

    return {
      group,
      shots,
      render(tl, t) {
        const shot = shotAt(shots, tl);
        stage.setShot(cameraAt(shot, tl));
        if (shot === shots[1]) stage.setShadowFocus(new THREE.Vector3(43, 0, 0), 14);
        else stage.setShadowFocus(LP.clone(), 5);
        stadium.update(t, { crowd: { excite: 0.3 } });
        ctx.ui.bug = { show: 1, score: [1, 0], clock: 38 * 60 + 12 + tl * 9 }; // the clock races: a montage

        // counter graphic: OFFSIDE ×n, bumps in on each call, gone before the sigh
        const n = CALLS.filter((c) => tl >= c).length;
        const since = n ? tl - CALLS[n - 1] : 0;
        const vis = n ? ramp(tl, CALLS[0], CALLS[0] + 0.25) * (1 - ramp(tl, L(61.0), L(61.3))) : 0;
        ctx.ui.big = vis > 0 ? { text: `OFFSIDE ×${n}`, k: ease.out(vis) * (since < 0.12 ? 0.85 + since : 1), size: 132 } : null;

        // linesman: flag up on each call, down between; each time a little more bored
        let up = 0;
        CALLS.forEach((c) => (up = Math.max(up, ramp(tl, c, c + 0.18) * (1 - ramp(tl, c + 0.5, c + 0.72)))));
        const bored = clamp(n / 4);
        const sigh = ramp(tl, L(61.5), L(62.3)) * (1 - 0.6 * ramp(tl, L(62.5), L(62.95)));
        const pose = tl > L(61.35) ? POSE.stand(t, 701) : POSE.flagUp(up * (1 - 0.25 * bored), t);
        pose.bob = (pose.bob ?? 0) - 0.03 * sigh;
        pose.head = { ...(pose.head ?? {}), x: (pose.head?.x ?? 0) + 0.25 * sigh, z: 0.06 * bored };
        pose.armL = { ...(pose.armL ?? {}), raise: (pose.armL?.raise ?? 0.1) - 0.05 * sigh };
        pose.squash = 0.05 * sigh;
        lino.update(t, {
          pose,
          expr: tl > L(61.35) ? { from: "sedih", to: "pingsan", k: 0.35 * sigh } : { from: "netral", to: "sedih", k: 0.25 + 0.55 * bored },
          look: tl > L(61.35) ? { x: 0, y: -0.25 * sigh } : { x: 0.6, y: 0.05 },
          blink: tl < L(61.35),
          flagWave: 0.3 + 0.6 * up,
        });

        bulls.forEach((b, i) => b.update(t + i * 0.4, { pose: BULL_POSE.arms(t, 710 + i), expr: "sombong", snort: 0.3, look: { x: 0, y: 0 } }));
        keeper.update(t, { pose: BULL_POSE.stand(t, 720), expr: "bingung", look: { x: 0.7, y: -0.3 }, snort: 0 });
        mu.forEach((p, i) => p.update(t + i * 0.3, { pose: POSE.stand(t, 730 + i), expr: i % 2 ? "senang" : "netral", look: { x: 0, y: 0 } }));
        sitter.update(t, { pose: sitGrass(t, 740), expr: "senang", look: { x: -0.5, y: 0.2 } });
      },
    };
  },
};

// film.js — builds the whole film once, then draws any frame from HyperFrames time alone.
// Scene times come from scenes.json; each scene module (js/scenes/sNN.js) owns its actors and a
// list of shots. Hard cuts between shots; inside a shot the camera dollies or orbits smoothly.

import * as THREE from "three";
import { createStage, warmUp } from "./setup.js";
import * as A from "./assets.js";
import { rng, ease, clamp, lerp, TAU, noise } from "./anim.js";
import SCENES from "../scenes.json" with { type: "json" };
import s01 from "./scenes/s01.js";
import s02 from "./scenes/s02.js";
import s03 from "./scenes/s03.js";
import s04 from "./scenes/s04.js";
import s05 from "./scenes/s05.js";
import s06 from "./scenes/s06.js";
import s07 from "./scenes/s07.js";
import s08 from "./scenes/s08.js";
import s09 from "./scenes/s09.js";
import s10 from "./scenes/s10.js";
import s11 from "./scenes/s11.js";
import s12 from "./scenes/s12.js";
import s13 from "./scenes/s13.js";
import s14 from "./scenes/s14.js";
import s15 from "./scenes/s15.js";
import { createScorebug } from "./scorebug.js";

const MODULES = { 1: s01, 2: s02, 3: s03, 4: s04, 5: s05, 6: s06, 7: s07, 8: s08, 9: s09, 10: s10, 11: s11, 12: s12, 13: s13, 14: s14, 15: s15 };

const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/**
 * A shot: { t0, t1 } in scene-local seconds, camera keys a → b ({ pos, target, mm, aperture,
 * maxblur, focus }), optional ease and a tiny handheld drift (shake, metres).
 */
export function cameraAt(shot, tl) {
  const k = (shot.ease ?? ease.inOut)(clamp((tl - shot.t0) / (shot.t1 - shot.t0)));
  const a = shot.a, b = shot.b ?? shot.a;
  const pos = lerp3(a.pos, b.pos, k);
  const target = lerp3(a.target, b.target, k);
  if (shot.shake) {
    pos[0] += noise(tl * 0.7, 11) * shot.shake;
    pos[1] += noise(tl * 0.6, 12) * shot.shake * 0.6;
    target[0] += noise(tl * 0.5, 13) * shot.shake * 0.5;
  }
  return {
    pos,
    target,
    mm: lerp(a.mm ?? 35, b.mm ?? a.mm ?? 35, k),
    aperture: a.aperture ?? 0.0012,
    maxblur: a.maxblur ?? 0.008,
    focus: a.focus,
    roll: a.roll,
  };
}

export async function startFilm({ canvas, hud }) {
  const realRandom = Math.random;
  Math.random = rng(42); // three's uuids only; keeps every page load identical
  // canvas textures (the chickens' photo) draw text at build time: load the brand font first
  await document.fonts.load("96px 'Bebas Neue'");
  const stage = createStage(canvas, { exposure: 1.05 });
  const worlds = {
    stadium: stage.main,
    tunnel: stage.makeWorld({ sky: false, background: 0x0b0c10, fog: 0.012, fogColor: 0x14161c, key: 1.5, fill: 0.5, rim: 0.6, hemi: 0.45, env: 0.35 }),
  };
  const stadium = A.makeStadium();
  worlds.stadium.scene.add(stadium.root);

  // TV graphics over the film: the score bug and a big clock card ("33'"); scenes fill ctx.ui
  const bug = createScorebug(hud);
  const big = document.createElement("div");
  big.className = "bigclock";
  hud.appendChild(big);
  // results panel ("HASIL TERAKHIR", rows pop in one by one) and the closing fade to black
  const results = document.createElement("div");
  results.className = "results";
  results.innerHTML = `<div class="rhead">HASIL TERAKHIR</div><div class="rows"></div>`;
  hud.appendChild(results);
  const rowsEl = results.querySelector(".rows");
  const fade = document.createElement("div");
  fade.className = "fadeblack";
  hud.appendChild(fade);
  const ctx = { THREE, A, stage, worlds, stadium, hud, cameraAt, ui: {} };
  const scenes = SCENES.scenes.map((s) => {
    const mod = MODULES[s.id];
    const inst = mod ? mod.build(ctx, s) : null;
    if (inst?.group) {
      (inst.world ?? worlds.stadium).scene.add(inst.group);
      inst.group.visible = false;
    }
    return { ...s, inst };
  });

  // scenes that are not built yet: a slow aerial orbit of the stadium under the placeholder card
  const placeholder = {
    world: worlds.stadium,
    render(tl, t) {
      const a = 0.6 + t * 0.01;
      stage.setShot({ pos: [Math.cos(a) * 150, 85, Math.sin(a) * 150], target: [0, 4, 0], mm: 35, aperture: 0.0001 });
      stage.setShadowFocus(new THREE.Vector3(), 60);
      stadium.update(t, { crowd: { excite: 0.2 } });
    },
  };

  let active = null;
  function renderAt(t) {
    const sc = scenes.find((s) => t < s.end) ?? scenes[scenes.length - 1];
    const inst = sc.inst ?? placeholder;
    if (active !== inst) {
      if (active?.group) active.group.visible = false;
      if (inst.group) inst.group.visible = true;
      active = inst;
    }
    stage.setWorld(inst.world ?? worlds.stadium);
    // per-scene atmosphere defaults; a scene may override inside render()
    stage.world.scene.fog.density = inst.fog ?? (inst.world === worlds.tunnel ? 0.012 : 0.0042);
    ctx.ui = { bug: { show: 0 }, big: null, results: null, fade: 0 };
    inst.render(t - sc.start, t);
    stage.render(t);
    bug.update(t, ctx.ui.bug);
    // big card: { text, k 0..1 } — slides up 30 px and fades in
    const b = ctx.ui.big;
    big.style.opacity = b ? String(clamp(b.k)) : "0";
    if (b) {
      if (big.textContent !== b.text) big.textContent = b.text;
      big.style.fontSize = `${b.size ?? 168}px`;
      big.style.transform = `translate(-50%, ${((1 - clamp(b.k)) * 30).toFixed(1)}px)`;
    }
    // results: { k, rows: [{ html, k }] }
    const r = ctx.ui.results;
    results.style.opacity = r ? String(clamp(r.k)) : "0";
    if (r) {
      results.style.transform = `translate(-50%, ${((1 - clamp(r.k)) * 30).toFixed(1)}px)`;
      const html = r.rows.map((x) => `<div class="row" style="opacity:${clamp(x.k).toFixed(3)};transform:translateX(${((1 - clamp(x.k)) * -40).toFixed(1)}px)">${x.html}</div>`).join("");
      if (rowsEl.innerHTML !== html) rowsEl.innerHTML = html;
    }
    fade.style.opacity = String(clamp(ctx.ui.fade ?? 0));
  }

  Math.random = realRandom;
  await document.fonts.ready;
  // compile both worlds with every scene's actors visible, so no shader compiles mid-render
  for (const s of scenes) if (s.inst?.group) s.inst.group.visible = true;
  await warmUp(stage, [worlds.stadium, worlds.tunnel], {
    beforeFrame: () => {
      for (const s of scenes) if (s.inst?.group) s.inst.group.visible = false;
      stadium.crowd?.update(0, { hidden: true });
    },
  });
  renderAt(0);
  const gl = stage.renderer.getContext();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  return { stage, renderAt, scenes, stadium, worlds };
}

/** Pick the shot for scene-local time tl. */
export const shotAt = (shots, tl) => shots.find((s) => tl < s.t1) ?? shots[shots.length - 1];

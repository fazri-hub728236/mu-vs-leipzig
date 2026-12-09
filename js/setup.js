// setup.js — shared renderer, night lighting and post-processing.
// Cinematic look: ACES Filmic tone mapping, sRGB output, soft PCF shadows, RoomEnvironment fill,
// ambient occlusion (GTAO), depth of field (Bokeh), bloom on the floodlights, a cool night grade
// with vignette and fine grain. Nothing runs on its own: stage.render(t) draws the frame for
// HyperFrames time t, called from the hf-seek listener.

import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { rng } from "./anim.js";

export { THREE };

// Night palette (sRGB hex), shared by scenes and assets.
export const NIGHT = {
  skyTop: 0x050b1f,
  skyMid: 0x0c1a3d,
  skyLow: 0x1d3160, // light pollution near the horizon
  fog: 0x0e1a33,
  flood: 0xf4f6ff, // metal-halide floodlight, near white with a hair of blue
  warm: 0xffd9a8, // tunnel / concourse tungsten
  moon: 0x8fb0ff,
  hemiSky: 0x3a4f8a,
  hemiGround: 0x1b2a18,
};

/** Vertical field of view (degrees) for a lens in mm on a 9:16 frame (36 mm tall gate). */
export const lensFov = (mm) => THREE.MathUtils.radToDeg(2 * Math.atan(18 / mm));

/** Night sky dome: deep blue gradient, a soft glow over the stands, a few fixed stars. */
function makeSky() {
  const geo = new THREE.SphereGeometry(700, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(NIGHT.skyTop) },
      uMid: { value: new THREE.Color(NIGHT.skyMid) },
      uLow: { value: new THREE.Color(NIGHT.skyLow) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z = gl_Position.w; // always at the far plane
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uMid, uLow;
      varying vec3 vDir;
      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float y = clamp(vDir.y, -0.2, 1.0);
        vec3 c = mix(uLow, uMid, smoothstep(-0.02, 0.22, y));
        c = mix(c, uTop, smoothstep(0.2, 0.85, y));
        // stars: fixed cells on the dome, only high in the sky (light pollution hides the rest)
        vec2 cell = vec2(atan(vDir.z, vDir.x) * 180.0, asin(clamp(vDir.y, -1.0, 1.0)) * 180.0);
        vec2 id = floor(cell);
        float r = h21(id);
        vec2 f = fract(cell) - 0.5 - (vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5) * 0.6;
        float star = step(0.985, r) * smoothstep(0.09, 0.0, length(f)) * smoothstep(0.25, 0.6, y);
        c += vec3(0.75, 0.82, 1.0) * star * 0.9;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}

// Grade after tone mapping (display space): gentle S-curve, cool shadows / neutral highlights,
// vignette and fine grain whose pattern changes per frame from the frame number (deterministic).
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uFrame: { value: 0 },
    uVignette: { value: 0.32 },
    uGrain: { value: 0.022 },
    uLift: { value: new THREE.Vector3(0.006, 0.012, 0.03) },
    uSat: { value: 1.06 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uFrame, uVignette, uGrain, uSat;
    uniform vec3 uLift;
    varying vec2 vUv;
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c = c + uLift * (1.0 - smoothstep(0.0, 0.45, l));      // blue in the shadows
      c = c * c * (3.0 - 2.0 * c) * 0.35 + c * 0.65;          // soft S-curve
      vec2 q = vUv - 0.5;
      q.x *= 0.5625;
      c *= 1.0 - uVignette * smoothstep(0.18, 0.62, length(q));
      float g = h(vUv * vec2(1080.0, 1920.0) + uFrame * 17.31) - 0.5;
      c += g * uGrain;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

/**
 * Build the stage on a canvas.
 * opts: { width, height, shadowMap (px), msaa, ao, dof, bloom }
 * Returns { renderer, scene, camera, composer, passes, lights, setShot, setShadowFocus, render }.
 */
export function createStage(canvas, opts = {}) {
  const W = opts.width ?? 1080;
  const H = opts.height ?? 1920;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure ?? 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // r184: soft via shadow.radius

  // soft image-based fill so the rounded clay materials read, kept low for the night
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const sm = opts.shadowMap ?? 2048;

  /**
   * A world: its own scene, sky, fog and light rig (cool floodlight key with soft shadows, a fill,
   * a blue moon rim, hemisphere ambience). Sets that never share a frame live in separate worlds,
   * so hiding one never changes the light count of the other (no shader recompiles mid-film).
   */
  function makeWorld(o = {}) {
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(o.fogColor ?? NIGHT.fog, o.fog ?? opts.fog ?? 0.0042);
    if (o.sky !== false) scene.add(makeSky());
    else scene.background = new THREE.Color(o.background ?? 0x050608);
    scene.environment = envTex;
    scene.environmentIntensity = o.env ?? 0.28;
    const hemi = new THREE.HemisphereLight(NIGHT.hemiSky, NIGHT.hemiGround, o.hemi ?? 0.55);
    const key = new THREE.DirectionalLight(o.keyColor ?? NIGHT.flood, o.key ?? 2.6);
    key.position.set(-30, 46, 34);
    key.castShadow = true;
    key.shadow.mapSize.set(sm, sm);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 4;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 160;
    const fill = new THREE.DirectionalLight(NIGHT.flood, o.fill ?? 0.9);
    fill.position.set(36, 30, -26);
    const rim = new THREE.DirectionalLight(NIGHT.moon, o.rim ?? 1.1);
    rim.position.set(10, 18, -40);
    scene.add(hemi, key, key.target, fill, fill.target, rim, rim.target);
    return { scene, hemi, key, fill, rim, keyDir: new THREE.Vector3(-30, 46, 34).normalize() };
  }
  const main = makeWorld();
  let world = main;
  const scene = main.scene;
  const { hemi, key, fill, rim } = main;

  const camera = new THREE.PerspectiveCamera(lensFov(35), W / H, 0.1, 1500);
  camera.position.set(0, 1.6, 8);

  /** Fit the key's shadow box around a region of interest (centre, radius in m); dir optional. */
  function setShadowFocus(center = new THREE.Vector3(), radius = 12, dir = null) {
    const w = world;
    if (dir) w.keyDir.copy(dir).normalize();
    w.key.target.position.copy(center);
    w.key.position.copy(center).addScaledVector(w.keyDir, 60);
    const c = w.key.shadow.camera;
    c.left = -radius;
    c.right = radius;
    c.top = radius;
    c.bottom = -radius;
    c.updateProjectionMatrix();
    w.fill.target.position.copy(center);
    w.rim.target.position.copy(center);
  }
  setShadowFocus(new THREE.Vector3(0, 0, 0), 12);

  // ---- post: render → AO → DOF → bloom → output (tone map + sRGB) → grade
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: opts.msaa ?? 0 }));
  composer.setPixelRatio(1);
  composer.setSize(W, H);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // GTAOPass seeds its noise with Math.random at build time: give it a fixed seed instead
  const realRandom = Math.random;
  Math.random = rng(1234);
  const ao = new GTAOPass(scene, camera, Math.round(W / 2), Math.round(H / 2));
  Math.random = realRandom;
  ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.0, samples: 8 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
  ao.blendIntensity = 0.85;
  ao.enabled = opts.ao ?? true;
  composer.addPass(ao);
  ao.setSize(Math.round(W / 2), Math.round(H / 2)); // AO at half resolution: soft anyway, half the cost

  const dof = new BokehPass(scene, camera, { focus: 8, aperture: 0.0012, maxblur: 0.008 });
  dof.enabled = opts.dof ?? true;
  composer.addPass(dof);

  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.55, 0.55, 0.92);
  bloom.enabled = opts.bloom ?? true;
  composer.addPass(bloom);

  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  // edge anti-aliasing on the graded image: MSAA on two HDR targets does not fit a 512 MB iGPU
  const smaa = new SMAAPass();
  smaa.enabled = opts.smaa ?? true;
  composer.addPass(smaa);

  // soft FX (steam, smoke, light halos) must not reach the AO normal buffer or the DOF depth:
  // they are see-through puffs, not surfaces
  const withoutFx = (fn) =>
    function (...args) {
      const hidden = [];
      world.scene.traverse((o) => {
        if ((o.isSprite || o.userData.fx) && o.visible) {
          o.visible = false;
          hidden.push(o);
        }
      });
      fn.apply(this, args);
      for (const o of hidden) o.visible = true;
    };
  ao.render = withoutFx(ao.render);
  dof.render = withoutFx(dof.render);

  const target = new THREE.Vector3();

  /**
   * Place the camera. shot: { pos:[x,y,z], target:[x,y,z], mm, fov, focus (m or 'target'),
   * aperture, maxblur, roll }
   */
  function setShot(shot) {
    camera.position.fromArray(shot.pos);
    target.fromArray(shot.target);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    if (shot.roll) camera.rotateZ(shot.roll);
    camera.fov = shot.fov ?? lensFov(shot.mm ?? 35);
    camera.updateProjectionMatrix();
    const focus = shot.focus === undefined || shot.focus === "target" ? camera.position.distanceTo(target) : shot.focus;
    dof.uniforms.focus.value = focus;
    dof.uniforms.aperture.value = shot.aperture ?? 0.0012;
    dof.uniforms.maxblur.value = shot.maxblur ?? 0.008;
  }

  // Submit each pass on its own: an integrated GPU resets the device when one batch of work runs
  // past ~2 s (Windows TDR). Flushing between passes keeps every batch short.
  const gl = renderer.getContext();
  for (const p of composer.passes) {
    const r = p.render;
    p.render = function (...args) {
      r.apply(this, args);
      gl.flush();
    };
  }

  function render(t) {
    grade.uniforms.uFrame.value = Math.round(t * 30);
    composer.render();
  }

  /** Switch the world that is drawn (stadium, tunnel, ...). */
  function setWorld(w) {
    world = w;
    renderPass.scene = w.scene;
    ao.scene = w.scene;
    dof.scene = w.scene;
  }

  return {
    renderer,
    scene,
    main,
    makeWorld,
    setWorld,
    get world() {
      return world;
    },
    camera,
    composer,
    passes: { renderPass, ao, dof, bloom, grade, smaa },
    lights: { hemi, key, fill, rim },
    setShot,
    setShadowFocus,
    render,
  };
}

/** Compile every shader once, so the first sought frame is not a cold one. */
export async function warmUp(stage, worlds = [stage.main], { beforeFrame } = {}) {
  const { renderer, camera } = stage;
  for (const w of worlds) {
    stage.setWorld(w);
    // one material at a time, synchronously, with a breath between: compiling a world's programs
    // in a burst resets a small iGPU (context lost -> every frame blank)
    const gl = renderer.getContext();
    const seen = new Set();
    const texSeen = new Set();
    const queue = [];
    w.scene.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      if (mats.some((m) => !seen.has(m))) {
        mats.forEach((m) => seen.add(m));
        queue.push(o);
      }
    });
    for (const o of queue) {
      const before = renderer.info.programs?.length ?? 0;
      const kids = o.children.map((c) => [c, c.visible]);
      kids.forEach(([c]) => (c.visible = false)); // compile this object's own material only
      if (window.__warmLog) console.info(`warm ${queue.indexOf(o)}/${queue.length} ${o.type} ${o.material?.type} ${o.name}`);
      renderer.compile(o, camera, w.scene);
      kids.forEach(([c, v]) => (c.visible = v));
      // upload this material's textures now, one by one, instead of all inside the first frame
      let uploaded = false;
      for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) {
        for (const v of Object.values(m)) {
          if (v && v.isTexture && !v.isRenderTargetTexture && !texSeen.has(v)) {
            texSeen.add(v);
            renderer.initTexture(v);
            uploaded = true;
          }
        }
      }
      if (uploaded || (renderer.info.programs?.length ?? 0) > before) {
        gl.finish();
        await new Promise((r) => setTimeout(r, 0));
      }
      if (gl.isContextLost()) throw new Error("WebGL context lost while compiling shaders");
    }
  }
  // everything is compiled: the caller can hide what the first frame does not need
  beforeFrame?.();
  const gl = renderer.getContext();
  for (const w of worlds) {
    stage.setWorld(w);
    // first frame in steps: shadows + plain scene, then the full post chain
    for (const bg of [w.scene.background, w.scene.environment]) if (bg?.isTexture) renderer.initTexture(bg);
    renderer.render(w.scene, camera);
    gl.finish();
    await new Promise((r) => setTimeout(r, 0));
    stage.render(0);
    gl.finish();
    await new Promise((r) => setTimeout(r, 0));
    if (gl.isContextLost()) throw new Error("WebGL context lost on the first frame");
  }
  stage.setWorld(stage.main);
}

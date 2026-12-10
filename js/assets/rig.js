// rig.js — a two-legged character skeleton made of pivot groups, and the pose library.
// Every pose is a plain object computed from time; applyPose() writes it onto the pivots.
// Character faces +z, up is +y. Left side is -x.

import * as THREE from "three";
import { TAU, clamp, lerp, ease, noise, hash } from "../anim.js";

/**
 * dims: { LEG (hip height), THIGH, SHIN, TORSO, SH_W, SH_Y, HIP_W, UARM, FARM, NECK }
 * Returns the pivot tree; meshes are added by the character builders.
 */
export function makeRig(d) {
  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = d.LEG;
  root.add(hips);
  const torso = new THREE.Group();
  hips.add(torso);
  const neck = new THREE.Group();
  neck.position.y = d.TORSO;
  torso.add(neck);
  const head = new THREE.Group();
  head.position.y = d.NECK;
  neck.add(head);

  const arm = (s) => {
    const sh = new THREE.Group();
    sh.position.set(s * d.SH_W, d.SH_Y, 0);
    torso.add(sh);
    const el = new THREE.Group();
    el.position.y = -d.UARM;
    sh.add(el);
    const hand = new THREE.Group();
    hand.position.y = -d.FARM;
    el.add(hand);
    return { sh, el, hand };
  };
  const leg = (s) => {
    const hip = new THREE.Group();
    hip.position.set(s * d.HIP_W, 0, 0);
    hips.add(hip);
    const knee = new THREE.Group();
    knee.position.y = -d.THIGH;
    hip.add(knee);
    const foot = new THREE.Group();
    foot.position.y = -d.SHIN;
    knee.add(foot);
    return { hip, knee, foot };
  };
  return { root, hips, torso, neck, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1), d };
}

const Z = { raise: 0.08, fwd: 0, bend: 0.12, twist: 0 };
const ZL = { fwd: 0, bend: 0, out: 0, foot: 0 };

/** Write a pose onto a rig. Missing parts fall back to a relaxed stand. */
export function applyPose(rig, p = {}) {
  const d = rig.d;
  rig.hips.position.set(p.x ?? 0, d.LEG + (p.bob ?? 0), p.z ?? 0);
  rig.hips.rotation.set(p.hipPitch ?? 0, p.hipYaw ?? 0, p.hipRoll ?? 0);
  rig.torso.rotation.set(p.lean ?? 0, p.twist ?? 0, p.side ?? 0);
  const sq = p.squash ?? 0;
  rig.torso.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  const h = p.head ?? {};
  rig.neck.rotation.set(h.x ?? 0, h.y ?? 0, h.z ?? 0);

  for (const [arm, s, a] of [[rig.armL, -1, p.armL], [rig.armR, 1, p.armR]]) {
    const q = { ...Z, ...(a ?? {}) };
    arm.sh.rotation.set(-q.fwd, q.twist * s, s * q.raise);
    arm.el.rotation.set(-q.bend, 0, 0);
    arm.hand.rotation.set(q.wrist ?? 0, 0, 0);
  }
  for (const [leg, s, l] of [[rig.legL, -1, p.legL], [rig.legR, 1, p.legR]]) {
    const q = { ...ZL, ...(l ?? {}) };
    leg.hip.rotation.set(-q.fwd, 0, s * q.out);
    leg.knee.rotation.set(q.bend, 0, 0);
    leg.foot.rotation.set(q.foot ?? 0, 0, 0);
  }
}

/** Blend two poses (numbers and nested { } only). */
export function mixPose(a, b, k) {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const out = {};
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  for (const key of keys) {
    const va = a?.[key], vb = b?.[key];
    if (typeof va === "object" || typeof vb === "object") out[key] = mixPose(va ?? {}, vb ?? {}, k);
    else out[key] = lerp(va ?? 0, vb ?? 0, k);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------
// Pose library. Each takes time t (s) and returns a pose; k arguments are 0..1 progress.
// ------------------------------------------------------------------------------------------------
export const POSE = {
  stand(t, seed = 0) {
    const br = Math.sin(TAU * 0.28 * t + seed) * 0.5 + 0.5; // breathing
    return {
      bob: -0.005 * br,
      lean: 0.02 + 0.01 * br,
      head: { x: 0.02 * noise(t * 0.4, seed), y: 0.08 * noise(t * 0.25, seed + 3), z: 0.03 * noise(t * 0.3, seed + 5) },
      armL: { raise: 0.1 + 0.02 * br, fwd: 0.04, bend: 0.18 },
      armR: { raise: 0.1 + 0.02 * br, fwd: 0.04, bend: 0.18 },
    };
  },

  /** Athletic run. speed ~ strides per second. */
  run(t, speed = 1.6, phase = 0, power = 1) {
    const a = TAU * (t * speed + phase);
    const s = Math.sin(a), c = Math.cos(a);
    return {
      bob: 0.05 * Math.abs(Math.sin(a)) * power - 0.03,
      lean: 0.22 * power,
      twist: 0.12 * s * power,
      head: { x: -0.12 * power, y: -0.08 * s },
      armL: { raise: 0.18, fwd: -0.85 * s * power, bend: 1.3 },
      armR: { raise: 0.18, fwd: 0.85 * s * power, bend: 1.3 },
      legL: { fwd: 0.75 * s * power, bend: 0.3 + 0.9 * Math.max(0, -c) * power, foot: 0.2 * s },
      legR: { fwd: -0.75 * s * power, bend: 0.3 + 0.9 * Math.max(0, c) * power, foot: -0.2 * s },
    };
  },

  /** Comic panic run: leaning back, arms flapping above the head, knees high. */
  scaredRun(t, speed = 2.6, phase = 0) {
    const a = TAU * (t * speed + phase);
    const s = Math.sin(a), c = Math.cos(a);
    const flap = Math.sin(a * 2);
    return {
      bob: 0.07 * Math.abs(s) - 0.02,
      lean: -0.22,
      twist: 0.1 * s,
      head: { x: -0.25, y: 0.15 * Math.sin(a * 0.5), z: 0.08 * s },
      armL: { raise: 2.5 + 0.35 * flap, fwd: 0.2, bend: 0.5 + 0.3 * flap },
      armR: { raise: 2.5 - 0.35 * flap, fwd: 0.2, bend: 0.5 - 0.3 * flap },
      legL: { fwd: 1.05 * s, bend: 0.4 + 1.3 * Math.max(0, -c), foot: 0.2 * s },
      legR: { fwd: -1.05 * s, bend: 0.4 + 1.3 * Math.max(0, c), foot: -0.2 * s },
    };
  },

  /** Knees knocking, hands clasped at the chest, everything shaking. k = 0..1 strength. */
  tremble(t, k = 1, seed = 0) {
    const sh = (f, o) => noise(t * f, seed + o) * k;
    return {
      bob: -0.05 * k + 0.012 * sh(30, 1),
      lean: 0.12 * k + 0.02 * sh(24, 2),
      side: 0.025 * sh(26, 3),
      squash: 0.04 * k,
      head: { x: 0.18 * k + 0.05 * sh(28, 4), y: 0.06 * sh(20, 5), z: 0.06 * sh(25, 6) },
      armL: { raise: 0.25, fwd: 1.05 * k, bend: 1.9 * k, twist: 0.4 * k },
      armR: { raise: 0.25, fwd: 1.05 * k, bend: 1.9 * k, twist: 0.4 * k },
      legL: { fwd: 0.18 * k, bend: 0.3 * k + 0.05 * sh(32, 7), out: -0.08 * k },
      legR: { fwd: 0.18 * k, bend: 0.3 * k + 0.05 * sh(31, 8), out: -0.08 * k },
    };
  },

  /** Theatrical fake faint: hand to forehead, a wobble, then a stiff topple backwards. k 0..1. */
  faint(k, t = 0) {
    const swoon = clamp(k / 0.45);
    const fall = ease.in(clamp((k - 0.45) / 0.4));
    const lie = clamp((k - 0.85) / 0.15);
    return {
      bob: -0.62 * fall + 0.05 * lie,
      hipPitch: -1.48 * fall,
      lean: -0.15 * swoon * (1 - fall) + 0.04 * Math.sin(t * 9) * swoon * (1 - fall),
      side: 0.1 * swoon * (1 - fall),
      head: { x: -0.35 * swoon, z: 0.25 * swoon },
      armR: { raise: 0.5 + 1.6 * swoon, fwd: 0.9 * swoon, bend: 2.3 * swoon * (1 - lie) + 0.3 * lie },
      armL: { raise: 0.2 + 1.1 * fall, fwd: 0.2, bend: 0.2 },
      legL: { fwd: 0.25 * fall, bend: 0.1 },
      legR: { fwd: 0.55 * fall + 0.2 * lie, bend: 0.25 * fall },
    };
  },

  /** Ball in the face: head snapped back, arms flung wide. k 0..1 impact. */
  blockFace(k, t = 0) {
    const hit = ease.out(clamp(k));
    return {
      lean: -0.32 * hit,
      bob: -0.04 * hit,
      head: { x: -0.75 * hit, z: 0.1 * Math.sin(t * 18) * hit * (1 - hit * 0.5) },
      armL: { raise: 1.6 * hit, fwd: 0.4, bend: 0.3 },
      armR: { raise: 1.6 * hit, fwd: 0.4, bend: 0.3 },
      legL: { fwd: 0.35 * hit, bend: 0.2 },
      legR: { fwd: -0.15 * hit, bend: 0.25 },
      squash: -0.06 * hit,
    };
  },

  /** Ball in the belly: folded forward, cheeks puffed. */
  blockBelly(k) {
    const hit = ease.out(clamp(k));
    return {
      lean: 0.75 * hit,
      bob: -0.12 * hit,
      squash: 0.12 * hit,
      head: { x: 0.3 * hit },
      armL: { raise: 0.3, fwd: 0.9 * hit, bend: 1.4 * hit },
      armR: { raise: 0.3, fwd: 0.9 * hit, bend: 1.4 * hit },
      legL: { fwd: 0.35 * hit, bend: 0.6 * hit },
      legR: { fwd: 0.35 * hit, bend: 0.6 * hit },
    };
  },

  /** Ball on the backside: bent over, bum out to the shot, looking back between the legs. */
  blockButt(k) {
    const b = ease.inOut(clamp(k));
    return {
      hipPitch: 1.1 * b,
      bob: -0.12 * b,
      lean: 0.35 * b,
      head: { x: 0.45 * b, y: 0.3 * b },
      armL: { raise: 0.5 * b, fwd: 0.8 * b, bend: 0.3 },
      armR: { raise: 0.5 * b, fwd: 0.8 * b, bend: 0.3 },
      legL: { fwd: -1.0 * b, bend: 0.25 * b, out: 0.15 * b },
      legR: { fwd: -1.0 * b, bend: 0.25 * b, out: 0.15 * b },
    };
  },

  /** Standing shoulder to shoulder in the "bus": arms over the neighbours' shoulders, braced. */
  busLine(t, seed = 0) {
    const w = 0.03 * noise(t * 2, seed);
    return {
      bob: -0.06,
      lean: 0.1 + w,
      head: { x: 0.05, y: 0.05 * noise(t * 0.8, seed + 2) },
      armL: { raise: 1.45, fwd: 0.25, bend: 0.35 },
      armR: { raise: 1.45, fwd: 0.25, bend: 0.35 },
      legL: { fwd: 0.12, bend: 0.25, out: 0.12 },
      legR: { fwd: -0.12, bend: 0.25, out: 0.12 },
    };
  },

  /** Over-the-top celebration: jumping with fists pumping. */
  party(t, rate = 1.6, phase = 0) {
    const a = TAU * (t * rate + phase);
    const up = Math.max(0, Math.sin(a));
    const pump = Math.sin(a * 2);
    return {
      bob: 0.38 * up - 0.06 * (1 - up),
      lean: -0.08 + 0.06 * pump,
      twist: 0.15 * Math.sin(a * 0.5),
      squash: -0.06 * up + 0.08 * Math.max(0, -Math.sin(a)),
      head: { x: -0.25, y: 0.12 * Math.sin(a * 0.5) },
      armL: { raise: 2.6 + 0.25 * pump, fwd: 0.2, bend: 0.5 + 0.5 * Math.max(0, pump) },
      armR: { raise: 2.6 - 0.25 * pump, fwd: 0.2, bend: 0.5 + 0.5 * Math.max(0, -pump) },
      legL: { fwd: 0.2 * up, bend: 0.9 * up + 0.3 * (1 - up), out: 0.12 },
      legR: { fwd: 0.2 * up, bend: 0.9 * up + 0.3 * (1 - up), out: 0.12 },
    };
  },

  /** Scratching the back of the head with the right hand, the other hand on the hip. */
  scratchHead(t, seed = 0) {
    const sc = Math.sin(TAU * 3.2 * t + seed);
    return {
      lean: 0.05,
      head: { x: 0.12, y: -0.1, z: 0.18 + 0.03 * sc },
      armR: { raise: 2.3, fwd: 0.55, bend: 2.0 + 0.18 * sc, twist: 0.3 },
      armL: { raise: 0.55, fwd: -0.35, bend: 1.6 },
    };
  },

  /** Jabbing a finger at something, again and again. */
  point(t, rate = 2.2, seed = 0) {
    const jab = Math.max(0, Math.sin(TAU * rate * t + seed));
    return {
      lean: 0.12 + 0.06 * jab,
      twist: -0.2,
      head: { x: -0.05, y: -0.15 },
      armR: { raise: 0.25, fwd: 1.45 + 0.1 * jab, bend: 0.15 * (1 - jab) },
      armL: { raise: 0.45, fwd: 0.6, bend: 1.4 },
    };
  },

  /** Posing "cool": chin up, leaning back. v 0 arms crossed, 1 fixing the shades, 2 hands on hips. */
  cool(t, v = 0, seed = 0) {
    const sway = Math.sin(TAU * 0.35 * t + seed);
    const p = {
      bob: -0.01,
      lean: -0.1 + 0.015 * sway,
      side: 0.05 * sway,
      hipRoll: -0.04,
      head: { x: -0.14, y: 0.12 * noise(t * 0.3, seed), z: 0.1 },
      legL: { fwd: 0.12, out: 0.12, bend: 0.05 },
      legR: { fwd: -0.08, out: 0.05, bend: 0.12 },
    };
    if (v === 0) {
      p.armL = { raise: 0.3, fwd: 0.95, bend: 2.1, twist: -0.4 };
      p.armR = { raise: 0.3, fwd: 1.1, bend: 2.0, twist: -0.4 };
    } else if (v === 1) {
      p.armR = { raise: 0.35, fwd: 1.55, bend: 2.55 };
      p.armL = { raise: 0.12, fwd: -0.2, bend: 0.4 };
    } else {
      p.armL = { raise: 0.75, fwd: -0.35, bend: 1.7, twist: 0.3 };
      p.armR = { raise: 0.75, fwd: -0.35, bend: 1.7, twist: 0.3 };
    }
    return p;
  },

  /** Kneeling on one knee, slumped, hands to the face, sobbing. */
  kneel(t, sob = 1, seed = 0) {
    const s = Math.sin(TAU * 2.6 * t + seed) * sob;
    return {
      bob: -0.42 + 0.012 * s,
      lean: 0.42 + 0.03 * s,
      head: { x: 0.4 + 0.06 * s, y: 0.05 * noise(t * 0.5, seed) },
      armL: { raise: 0.25, fwd: 1.25, bend: 2.25 },
      armR: { raise: 0.25, fwd: 1.25, bend: 2.25 },
      legL: { fwd: 1.45, bend: 1.5 },
      legR: { fwd: 0.05, bend: 1.55, foot: 0.6 },
    };
  },

  /**
   * Tripping over his own foot while running: stumble, dive, face-plant with the backside up.
   * k 0..1 through the fall.
   */
  trip(k, t = 0) {
    const stumble = clamp(k / 0.3), dive = ease.in(clamp((k - 0.25) / 0.45)), land = clamp((k - 0.7) / 0.3);
    return {
      bob: -0.48 * dive + 0.06 * stumble * (1 - dive),
      hipPitch: 1.45 * dive,
      lean: 0.25 + 0.35 * stumble * (1 - dive),
      head: { x: -0.6 * dive, y: 0.15 * land, z: 0.1 * land },
      armL: { raise: 0.4 + 1.9 * stumble, fwd: 1.2 * stumble, bend: 0.3 },
      armR: { raise: 0.4 + 2.1 * stumble, fwd: 1.0 * stumble, bend: 0.3 },
      legL: { fwd: 0.5 * (1 - stumble) - 0.4 * dive, bend: 1.2 * dive + 0.3 * (1 - dive) },
      legR: { fwd: 0.9 * stumble * (1 - dive) - 0.4 * dive, bend: 1.3 * dive, foot: 0.4 * stumble },
    };
  },

  /** Kneeling on both knees, hands pressed together, bowing again and again to say sorry. */
  apologize(t, seed = 0) {
    const ph = (t * 0.85 + seed * 0.13) % 1;
    const bow = Math.sin(Math.PI * clamp(ph / 0.7)) ** 2;
    return {
      bob: -0.44,
      hipPitch: 0.25 + 0.75 * bow,
      lean: 0.1 + 0.2 * bow,
      head: { x: 0.25 + 0.3 * bow, y: 0.04 * noise(t * 0.5, seed) },
      armL: { raise: 0.32, fwd: 1.05 + 0.25 * bow, bend: 1.75, twist: -0.3 },
      armR: { raise: 0.32, fwd: 1.05 + 0.25 * bow, bend: 1.75, twist: -0.3 },
      legL: { fwd: 0.05, bend: 1.6, foot: 0.6 },
      legR: { fwd: 0.05, bend: 1.6, foot: 0.6 },
    };
  },

  /** Blowing a whistle: right hand at the mouth, left arm pointing ahead. k 0..1 into the blow. */
  whistle(t, k = 1) {
    const u = ease.out(clamp(k));
    const p = POSE.stand(t);
    p.lean = -0.06 * u;
    p.head = { x: -0.12 * u, y: 0, z: 0 };
    p.armR = { raise: 0.3 + 0.9 * u, fwd: 0.4 + 1.0 * u, bend: 0.4 + 1.9 * u, twist: 0.3 };
    p.armL = { raise: 0.2 + 1.3 * u, fwd: 0.6 * u, bend: 0.15 };
    return p;
  },

  /** Climbing out of a low car: crouched → standing. k 0..1. */
  stepOut(k, t = 0) {
    const u = ease.inOut(clamp(k));
    return {
      bob: -0.55 * (1 - u),
      lean: 0.55 * (1 - u) - 0.06 * u,
      head: { x: -0.1 * u, y: 0.2 * (1 - u) },
      armL: { raise: 0.3, fwd: 0.5 * (1 - u), bend: 0.6 },
      armR: { raise: 0.5 + 0.4 * (1 - u), fwd: 0.6, bend: 0.4 },
      legL: { fwd: 0.9 * (1 - u), bend: 1.4 * (1 - u) },
      legR: { fwd: 0.4 * (1 - u), bend: 1.2 * (1 - u) },
    };
  },

  /** A big nervous gulp: the head dips and the shoulders rise. k 0..1. */
  gulp(k, t = 0) {
    const g = Math.sin(Math.PI * clamp(k));
    const p = POSE.tremble(t, 0.6);
    p.head = { ...p.head, x: p.head.x + 0.18 * g };
    p.squash = -0.05 * g;
    p.armL = { ...p.armL, raise: p.armL.raise + 0.15 * g };
    p.armR = { ...p.armR, raise: p.armR.raise + 0.15 * g };
    return p;
  },

  /** Referee: card arm straight up. k 0..1. */
  cardUp(k) {
    const u = ease.out(clamp(k));
    return {
      lean: -0.04 * u,
      head: { x: -0.1 * u },
      armR: { raise: 0.1 + 3.0 * u, fwd: 0.15 * u, bend: 0.15 },
      armL: { raise: 0.15, fwd: 0.1, bend: 0.25 },
    };
  },

  /** Linesman: flag raised high. k 0..1. */
  flagUp(k, t = 0) {
    const u = ease.out(clamp(k));
    return {
      head: { y: -0.2 * u },
      armL: { raise: 0.1 + 2.9 * u, fwd: 0.1, bend: 0.1 + 0.05 * Math.sin(t * 8) * u },
      armR: { raise: 0.15, bend: 0.3 },
    };
  },

  /** Big kick with the right leg. k 0..1 through the swing. */
  kick(k) {
    const back = clamp(k / 0.4);
    const swing = ease.out(clamp((k - 0.4) / 0.35));
    const follow = clamp((k - 0.75) / 0.25);
    const fwd = -0.9 * back * (1 - swing) + 1.5 * swing - 0.3 * follow;
    return {
      lean: -0.1 * swing + 0.15 * back * (1 - swing),
      twist: 0.25 * back * (1 - swing) - 0.25 * swing,
      bob: -0.04,
      armL: { raise: 1.0, fwd: 0.4 * swing, bend: 0.5 },
      armR: { raise: 0.7, fwd: -0.5 * swing, bend: 0.5 },
      legL: { fwd: 0.1, bend: 0.25 },
      legR: { fwd, bend: 1.4 * back * (1 - swing) + 0.15, foot: -0.3 * swing },
    };
  },
};

/** Per-instance variation: a stable offset so a crowd of the same pose never moves in sync. */
export const vary = (seed, salt, amt = 1) => (hash(seed, salt) - 0.5) * amt;

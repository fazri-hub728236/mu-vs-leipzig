// stadium.js — the "Theatre" at night. A square bowl with closed corners and all-red seats.
// Three high sides with two tiers and a band of glass boxes between them; the main stand (+z)
// lower, one tier, with the players' tunnel in the middle. A cantilever roof all the way round,
// light grey underneath on white steel trusses, floodlight panels (a 4x6 grid of lamps each)
// along its front edge. LED boards with made-up adverts. Red brick and glass outside.
// No real names, logos or stand names anywhere.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { MAT, mesh, geo, canvasTex, puffTexture } from "./materials.js";
import { SKINS } from "./people.js";
import { rng, hash, clamp, lerp, smooth, TAU, noise, ease } from "../anim.js";

export const PITCH = { L: 105, W: 68 };
const A = 59.5; // stand front, behind the goals (x)
const B = 42; // stand front, along the touchlines (z)
const RC = 10; // corner radius: small, so the bowl reads square

// Profiles (d = metres outward from the stand front, h = height). Same point count, so the
// low main stand and the high sides blend through the corners.
//            front wall   lower rake    walkway      boxes        lip          upper rake   back
const HIGH = [[0, 0], [0, 1.3], [16, 9.6], [16.6, 9.6], [16.6, 13.2], [19, 13.8], [40, 31.2], [41.5, 35.6]];
const LOW = [[0, 0], [0, 1.3], [12, 7.9], [12.3, 8.1], [12.6, 8.6], [13, 8.9], [22, 15.2], [23.5, 19.6]];
// roof: back, front (underside heights)
const ROOF_HIGH = { back: [42, 35.6], front: [4, 36.6] };
const ROOF_LOW = { back: [24, 19.6], front: [3, 20.6] };
const SEAT_SEGS = [1, 5]; // profile segments that carry seats (i → i+1)

/** Uniformly spaced samples round the rounded rectangle: { x, z, nx, nz, s, w (0 high … 1 low) }. */
export function bowlPath(step = 1, a = A, b = B, rc = RC) {
  const sa = a - rc, sb = b - rc;
  const segs = [
    { len: 2 * sb, at: (u) => [a, -sb + 2 * sb * u, 1, 0] },
    { len: (Math.PI * rc) / 2, at: (u) => { const t = (u * Math.PI) / 2; return [sa + rc * Math.cos(t), sb + rc * Math.sin(t), Math.cos(t), Math.sin(t)]; } },
    { len: 2 * sa, at: (u) => [sa - 2 * sa * u, b, 0, 1] },
    { len: (Math.PI * rc) / 2, at: (u) => { const t = Math.PI / 2 + (u * Math.PI) / 2; return [-sa + rc * Math.cos(t), sb + rc * Math.sin(t), Math.cos(t), Math.sin(t)]; } },
    { len: 2 * sb, at: (u) => [-a, sb - 2 * sb * u, -1, 0] },
    { len: (Math.PI * rc) / 2, at: (u) => { const t = Math.PI + (u * Math.PI) / 2; return [-sa + rc * Math.cos(t), -sb + rc * Math.sin(t), Math.cos(t), Math.sin(t)]; } },
    { len: 2 * sa, at: (u) => [-sa + 2 * sa * u, -b, 0, -1] },
    { len: (Math.PI * rc) / 2, at: (u) => { const t = 1.5 * Math.PI + (u * Math.PI) / 2; return [sa + rc * Math.cos(t), -sb + rc * Math.sin(t), Math.cos(t), Math.sin(t)]; } },
  ];
  const total = segs.reduce((s, g) => s + g.len, 0);
  const n = Math.round(total / step);
  const out = [];
  for (let i = 0; i <= n; i++) {
    let s = (i / n) * total;
    const s0 = s;
    let g = segs[0];
    for (const sg of segs) {
      g = sg;
      if (s <= sg.len) break;
      s -= sg.len;
    }
    const [x, z, nx, nz] = g.at(clamp(s / g.len));
    out.push({ x, z, nx, nz, s: s0, w: smooth(clamp((nz - 0.25) / 0.7)) });
  }
  return out;
}

const prof = (w, i) => [lerp(HIGH[i][0], LOW[i][0], w), lerp(HIGH[i][1], LOW[i][1], w)];
const roofAt = (w) => ({
  back: [lerp(ROOF_HIGH.back[0], ROOF_LOW.back[0], w), lerp(ROOF_HIGH.back[1], ROOF_LOW.back[1], w)],
  front: [lerp(ROOF_HIGH.front[0], ROOF_LOW.front[0], w), lerp(ROOF_HIGH.front[1], ROOF_LOW.front[1], w)],
});

/** A strip swept round the path between two profile points given per sample. UVs in metres. */
function sweep(path, pa, pb) {
  const pos = [], uv = [], idx = [];
  path.forEach((p, k) => {
    const [da, ha] = pa(p);
    const [db, hb] = pb(p);
    pos.push(p.x + p.nx * da, ha, p.z + p.nz * da, p.x + p.nx * db, hb, p.z + p.nz * db);
    const len = Math.hypot(db - da, hb - ha);
    uv.push(p.s, 0, p.s, len);
    if (k > 0) {
      const a = (k - 1) * 2, b = k * 2;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function tex(w, h, draw, repeatU, repeatV, o = {}) {
  const t = canvasTex(w, h, draw, o);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / repeatU, 1 / repeatV);
  return t;
}

// ---- textures ---------------------------------------------------------------------------------
const seatTex = () =>
  tex(64, 64, (ctx, w, h) => {
    ctx.fillStyle = "#24060a";
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#e0233a");
    g.addColorStop(1, "#8e0b1c");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(5, 6, w - 10, h * 0.62, 10);
    ctx.fill();
    ctx.fillStyle = "#6a0814";
    ctx.beginPath();
    ctx.roundRect(5, h * 0.7, w - 10, h * 0.2, 6);
    ctx.fill();
  }, 0.55, 0.85);

const concreteTex = () =>
  tex(256, 256, (ctx, w, h, r) => {
    ctx.fillStyle = "#6b6e74";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(${r() < 0.5 ? 0 : 255},${r() < 0.5 ? 0 : 255},${r() < 0.5 ? 0 : 255},0.04)`;
      ctx.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 6);
    }
  }, 6, 6, { seed: 4 });

/** Brick below, a band of glass with warm lit windows above; 8 m wide, 12 m tall tile. */
function facadeTextures() {
  const draw = (emissive) => (ctx, w, h, r) => {
    ctx.fillStyle = emissive ? "#000" : "#7a2a1c";
    ctx.fillRect(0, 0, w, h);
    const glassTop = h * 0.0, glassBot = h * 0.42;
    if (!emissive) {
      // bricks (lower 58 %)
      const bh = 10, bw = 26;
      for (let y = glassBot; y < h; y += bh) {
        const off = ((y - glassBot) / bh) % 2 ? bw / 2 : 0;
        for (let x = -bw; x < w + bw; x += bw) {
          const v = 0.8 + r() * 0.35;
          ctx.fillStyle = `rgb(${Math.round(150 * v)},${Math.round(52 * v)},${Math.round(36 * v)})`;
          ctx.fillRect(x + off + 1, y + 1, bw - 2, bh - 2);
        }
      }
      // glass band
      ctx.fillStyle = "#1b2a3e";
      ctx.fillRect(0, glassTop, w, glassBot - glassTop);
    }
    // mullions + lit panes
    const cols = 8, rows = 4;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = (i / cols) * w, y = glassTop + (j / rows) * (glassBot - glassTop);
      const lit = r();
      if (emissive) {
        ctx.fillStyle = lit < 0.65 ? `rgba(255,${200 + Math.round(r() * 40)},${140 + Math.round(r() * 50)},${0.5 + r() * 0.5})` : "rgba(80,110,160,0.25)";
        ctx.fillRect(x + 3, y + 3, w / cols - 6, (glassBot - glassTop) / rows - 6);
      } else {
        ctx.strokeStyle = "#c9ccd2";
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 1.5, y + 1.5, w / cols - 3, (glassBot - glassTop) / rows - 3);
      }
    }
    if (emissive) {
      // a row of bright entrance lights at the foot of the glass
      for (let i = 0; i < cols; i++) {
        ctx.fillStyle = "rgba(255,240,210,1)";
        ctx.beginPath();
        ctx.arc(((i + 0.5) / cols) * w, glassBot + 10, 5, 0, TAU);
        ctx.fill();
      }
    }
  };
  const map = tex(256, 384, draw(false), 8, 12, { seed: 9 });
  const em = tex(256, 384, draw(true), 8, 12, { seed: 9 });
  return { map, em };
}

/** Made-up LED adverts: bright colour fields, chunky shapes, invented words only. */
function ledTexture() {
  const ads = [
    { bg: "#d0102a", fg: "#ffffff", txt: "SUSU SEGAR" },
    { bg: "#0d0d10", fg: "#ffd21a", txt: "TELUR KAMPUNG" },
    { bg: "#ffffff", fg: "#d0102a", txt: "SATE MADURA" },
    { bg: "#1440a0", fg: "#ffffff", txt: "DEREK 24 JAM" },
    { bg: "#ffd21a", fg: "#16161a", txt: "MIE GORENG" },
    { bg: "#0d0d10", fg: "#ff4040", txt: "GOOOL!" },
  ];
  return canvasTex(3072, 96, (ctx, w, h) => {
    const n = ads.length;
    ads.forEach((a, i) => {
      const x = (i * w) / n, ww = w / n;
      ctx.fillStyle = a.bg;
      ctx.fillRect(x, 0, ww, h);
      // pattern accents
      ctx.fillStyle = a.fg;
      ctx.globalAlpha = 0.25;
      for (let k = 0; k < 6; k++) {
        ctx.beginPath();
        ctx.moveTo(x + k * 24, h);
        ctx.lineTo(x + k * 24 + 12, h);
        ctx.lineTo(x + k * 24 + 40, 0);
        ctx.lineTo(x + k * 24 + 28, 0);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.font = "900 62px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(a.txt, x + ww / 2 + 40, h / 2 + 3);
    });
  });
}

function grassTexture() {
  return canvasTex(1024, 512, (ctx, w, h, r) => {
    const stripes = 14;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 ? "#2f6e2a" : "#3a8233";
      ctx.fillRect((i * w) / stripes, 0, w / stripes + 1, h);
    }
    for (let i = 0; i < 26000; i++) {
      const v = r();
      ctx.fillStyle = v < 0.5 ? "rgba(20,50,16,0.18)" : "rgba(120,170,90,0.12)";
      ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 3);
    }
  }, { seed: 12 });
}

function netTexture() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 3;
    for (let i = 0; i <= 8; i++) {
      ctx.beginPath(); ctx.moveTo((i * w) / 8, 0); ctx.lineTo((i * w) / 8, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, (i * h) / 8); ctx.lineTo(w, (i * h) / 8); ctx.stroke();
    }
  });
}

// ---- pitch ------------------------------------------------------------------------------------
function makePitch(root) {
  const grass = grassTexture();
  const ground = mesh(new THREE.PlaneGeometry(2 * A + 2, 2 * B + 2), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95, color: 0x9fb89a }), { cast: false });
  ground.rotation.x = -Math.PI / 2;
  grass.repeat.set(1, 1);
  root.add(ground);
  const lineM = new THREE.MeshStandardMaterial({ color: 0xb8bcb6, roughness: 0.95 });
  const LW = 0.12;
  const line = (x, z, lx, lz) => {
    const m = mesh(new THREE.PlaneGeometry(lx, lz), lineM, { cast: false });
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.012, z);
    root.add(m);
  };
  const ring = (x, z, r, a0 = 0, a1 = TAU) => {
    const m = mesh(new THREE.RingGeometry(r - LW / 2, r + LW / 2, 96, 1, a0, a1 - a0), lineM, { cast: false });
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.012, z);
    root.add(m);
  };
  const L2 = PITCH.L / 2, W2 = PITCH.W / 2;
  line(0, -W2, PITCH.L, LW);
  line(0, W2, PITCH.L, LW);
  line(-L2, 0, LW, PITCH.W);
  line(L2, 0, LW, PITCH.W);
  line(0, 0, LW, PITCH.W);
  ring(0, 0, 9.15);
  ring(0, 0, 0.18, 0, TAU);
  for (const s of [-1, 1]) {
    const gx = s * L2;
    // penalty box 16.5 x 40.32, goal area 5.5 x 18.32
    line(gx - s * 16.5, 0, LW, 40.32);
    line(gx - s * 8.25, -20.16, 16.5, LW);
    line(gx - s * 8.25, 20.16, 16.5, LW);
    line(gx - s * 5.5, 0, LW, 18.32);
    line(gx - s * 2.75, -9.16, 5.5, LW);
    line(gx - s * 2.75, 9.16, 5.5, LW);
    ring(gx - s * 11, 0, 0.18);
    // the arc outside the box (9.15 m from the spot)
    const half = Math.acos(5.5 / 9.15);
    // RingGeometry angles are in the plane before the -90° x-rotation: theta measured from +x toward -z
    ring(gx - s * 11, 0, 9.15, s < 0 ? -half : Math.PI - half, s < 0 ? half : Math.PI + half);
  }
}

/** Goal at x = side * 52.5, mouth facing the pitch centre. Rounded white posts, soft net. */
export function makeGoal(side = 1) {
  const g = new THREE.Group();
  const post = MAT.glossy(0xf8f8f6, { rough: 0.3 });
  const r = 0.07, w = 7.32, h = 2.44, depth = 2.2;
  for (const z of [-w / 2, w / 2]) {
    const p = mesh(geo.cyl(r, r, h, 24), post);
    p.position.set(0, h / 2, z);
    g.add(p);
  }
  const bar = mesh(geo.capsule(r, w, 24), post);
  bar.rotation.x = Math.PI / 2;
  bar.position.y = h;
  g.add(bar);
  const netT = netTexture();
  netT.wrapS = netT.wrapT = THREE.RepeatWrapping;
  const netM = new THREE.MeshStandardMaterial({ map: netT, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.9, color: 0xe8e8e8 });
  const back = mesh(new THREE.PlaneGeometry(w, h, 1, 1), netM.clone(), { cast: false });
  back.material.map = netT.clone();
  back.material.map.repeat.set(w / 1.0, h / 1.0);
  back.material.map.needsUpdate = true;
  back.position.set(side * depth, h / 2, 0);
  back.rotation.y = Math.PI / 2;
  const top = mesh(new THREE.PlaneGeometry(depth, w), netM.clone(), { cast: false });
  top.material.map = netT.clone();
  top.material.map.repeat.set(depth, w);
  top.material.map.needsUpdate = true;
  top.rotation.x = -Math.PI / 2;
  top.position.set((side * depth) / 2, h, 0);
  g.add(back, top);
  for (const z of [-w / 2, w / 2]) {
    const sideN = mesh(new THREE.PlaneGeometry(depth, h), netM.clone(), { cast: false });
    sideN.material.map = netT.clone();
    sideN.material.map.repeat.set(depth, h);
    sideN.material.map.needsUpdate = true;
    sideN.position.set((side * depth) / 2, h / 2, z);
    g.add(sideN);
    const stay = mesh(geo.cyl(0.03, 0.03, Math.hypot(depth, h), 10), post);
    stay.position.set((side * depth) / 2, h / 2, z);
    stay.rotation.z = side * Math.atan2(depth, h);
    g.add(stay);
  }
  g.position.x = side * PITCH.L / 2;
  return g;
}

// ---- crowd ------------------------------------------------------------------------------------
function makeCrowd(root, path) {
  const r = rng(2024);
  const seats = [];
  for (const p of path) {
    // aisles every ~14 m
    if (p.s % 14 < 1.3) continue;
    for (const seg of SEAT_SEGS) {
      const [da, ha] = prof(p.w, seg);
      const [db, hb] = prof(p.w, seg + 1);
      const len = Math.hypot(db - da, hb - ha);
      const rows = Math.floor(len / 0.85);
      for (let j = 0; j < rows; j++) {
        const k = (j + 0.5) / rows;
        if (r() > 0.9) continue; // a few empty seats
        const d = lerp(da, db, k), h = lerp(ha, hb, k);
        seats.push({
          x: p.x + p.nx * d + (r() - 0.5) * 0.08,
          y: h,
          z: p.z + p.nz * d,
          yaw: Math.atan2(-p.nx, -p.nz) + (r() - 0.5) * 0.5,
          nx: p.nx,
          nz: p.nz,
          slope: (hb - ha) / (db - da),
          arc: p.s,
          h1: r(),
          h2: r(),
          gone: false,
        });
      }
    }
  }
  const N = seats.length;
  // low-poly is fine here: they are small, far and behind the depth of field
  const bodyG = new THREE.CapsuleGeometry(0.22, 0.32, 1, 6);
  bodyG.translate(0, 0.44, 0);
  const headG = new THREE.SphereGeometry(0.135, 6, 4);
  headG.translate(0, 0.9, 0.02);
  const bodyM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const headM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const shirtC = [0xc8102e, 0xb00d24, 0xd81e36, 0xc8102e, 0xa50c22, 0x8e0a1e, 0x16161a, 0xc8102e, 0x2a2a30, 0xc8102e, 0xe8e4dc, 0xb00d24];
  const col = new THREE.Color();

  // chunks of ~24 m of stand each, so the frustum culls the sides the camera is not looking at
  const byChunk = new Map();
  seats.forEach((s, i) => {
    const c = Math.floor(s.arc / 24);
    if (!byChunk.has(c)) byChunk.set(c, []);
    byChunk.get(c).push(i);
  });
  const chunks = [];
  for (const ids of byChunk.values()) {
    const bodies = new THREE.InstancedMesh(bodyG, bodyM, ids.length);
    const heads = new THREE.InstancedMesh(headG, headM, ids.length);
    ids.forEach((id, j) => {
      const s = seats[id];
      col.setHex(shirtC[Math.floor(s.h1 * shirtC.length)]);
      col.multiplyScalar(0.85 + 0.3 * s.h2);
      bodies.setColorAt(j, col);
      col.setHex(SKINS[Math.floor(s.h2 * SKINS.length)]);
      heads.setColorAt(j, col);
    });
    bodies.castShadow = heads.castShadow = false;
    bodies.receiveShadow = heads.receiveShadow = false;
    root.add(bodies, heads);
    chunks.push({ ids, bodies, heads, bounded: false });
  }

  const m = new THREE.Matrix4();
  const te = m.elements;
  return {
    seats,
    chunks,
    count: N,
    /** Hide spectators near a point (a hero character sits there instead). */
    clearAround(x, y, z, rad = 0.7) {
      for (const s of seats) if (Math.hypot(s.x - x, s.y - y, s.z - z) < rad) s.gone = true;
    },
    /**
     * s: { excite 0..1 (bouncing), leave: { t0, t1, frac } (fans get up and walk out) }
     */
    update(t, o = {}) {
      // hidden: shots outside the bowl (the facade hides the stands) skip 23k instances entirely
      for (const ch of chunks) ch.bodies.visible = ch.heads.visible = !o.hidden;
      if (o.hidden) return;
      const ex = o.excite ?? 0.15;
      const lv = o.leave;
      for (const ch of chunks) {
        ch.ids.forEach((id, j) => {
          const s = seats[id];
          let x = s.x, y = s.y, z = s.z, k = 1;
          if (s.gone) k = 0;
          else {
            y += ex * 0.22 * Math.max(0, Math.sin(TAU * (1.8 + s.h1) * t + s.h2 * 40)) ** 2;
            if (lv && s.h1 < lv.frac) {
              const tl = lv.t0 + s.h2 * (lv.t1 - lv.t0);
              const e = t - tl;
              if (e > 0) {
                const up = ease.out(clamp(e / 0.45)) * 0.32; // stands up
                const walk = Math.min(4.5, Math.max(0, e - 0.45) * 1.4); // then climbs the steps outward
                y += up + walk * s.slope;
                x += s.nx * walk;
                z += s.nz * walk;
                k = 1 - clamp((walk - 3.5) / 1.0); // and is gone through the vomitory
              }
            }
          }
          const c = Math.cos(s.yaw) * k, sn = Math.sin(s.yaw) * k;
          te[0] = c; te[1] = 0; te[2] = -sn; te[3] = 0;
          te[4] = 0; te[5] = k; te[6] = 0; te[7] = 0;
          te[8] = sn; te[9] = 0; te[10] = c; te[11] = 0;
          te[12] = x; te[13] = y; te[14] = z; te[15] = 1;
          ch.bodies.setMatrixAt(j, m);
          ch.heads.setMatrixAt(j, m);
        });
        ch.bodies.instanceMatrix.needsUpdate = true;
        ch.heads.instanceMatrix.needsUpdate = true;
        if (!ch.bounded) {
          // bounds from the seated positions, padded for standing up and walking out
          ch.bodies.computeBoundingSphere();
          ch.bodies.boundingSphere.radius += 6;
          ch.heads.boundingSphere = ch.bodies.boundingSphere.clone();
          ch.bounded = true;
        }
      }
    },
  };
}

// ---- roof, trusses and floodlights ------------------------------------------------------------
function cylBetween(a, b, r, seg = 8) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
  return g;
}

function makeRoof(root, path) {
  const under = new THREE.MeshStandardMaterial({ color: 0xc4c8d0, roughness: 0.7, side: THREE.DoubleSide });
  const top = new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.6, side: THREE.DoubleSide });
  const fascia = new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 0.5, side: THREE.DoubleSide });
  const T = 1.3;
  root.add(mesh(sweep(path, (p) => roofAt(p.w).back, (p) => roofAt(p.w).front), under, { cast: false }));
  root.add(mesh(sweep(path, (p) => [roofAt(p.w).back[0], roofAt(p.w).back[1] + T], (p) => [roofAt(p.w).front[0], roofAt(p.w).front[1] + T]), top, { cast: false }));
  root.add(mesh(sweep(path, (p) => roofAt(p.w).front, (p) => [roofAt(p.w).front[0], roofAt(p.w).front[1] + T]), fascia, { cast: false }));

  // white steel trusses hanging under the roof, one every ~7.5 m, plus a front edge girder
  const gs = [];
  const P = (p, d, h) => new THREE.Vector3(p.x + p.nx * d, h, p.z + p.nz * d);
  for (const p of bowlPath(7.5)) {
    const rf = roofAt(p.w);
    const [bd, bh] = rf.back, [fd, fh] = rf.front;
    const depth = 2.6;
    const n = 6;
    let prevTop = null, prevBot = null;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const d = lerp(bd - 0.5, fd + 0.6, k);
      const hTop = lerp(bh, fh, k) - 0.1;
      const hBot = hTop - lerp(depth, 0.5, k);
      const tp = P(p, d, hTop), bt = P(p, d, hBot);
      gs.push(cylBetween(tp, bt, 0.07));
      if (prevTop) {
        gs.push(cylBetween(prevBot, bt, 0.11));
        gs.push(cylBetween(i % 2 ? prevTop : prevBot, i % 2 ? bt : tp, 0.06));
      }
      prevTop = tp;
      prevBot = bt;
    }
  }
  const edge = path.map((p) => P(p, roofAt(p.w).front[0] + 0.6, roofAt(p.w).front[1] - 0.6));
  for (let i = 1; i < edge.length; i++) gs.push(cylBetween(edge[i - 1], edge[i], 0.16, 10));
  const truss = mesh(mergeGeometries(gs), MAT.clay(0xf2f3f5, { rough: 0.45, coat: 0.2 }), { cast: false });
  root.add(truss);
}

/** Floodlight panels on the roof's front edge: each a 4 x 6 grid of lamps, aimed at the pitch. */
function makeFloodlights(root) {
  const spots = [];
  const sideSpots = (fixed, axis, n, span, nx, nz, w) => {
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : -span + (2 * span * i) / (n - 1);
      const rf = roofAt(w);
      const x = axis === "x" ? u : fixed + nx * (rf.front[0] + 0.4);
      const z = axis === "z" ? u : fixed + nz * (rf.front[0] + 0.4);
      spots.push({ pos: new THREE.Vector3(x, rf.front[1] - 1.2, z), aim: new THREE.Vector3(x * 0.15, 0, z * 0.15) });
    }
  };
  sideSpots(-B, "x", 6, 42, 0, -1, 0);
  sideSpots(B, "x", 6, 42, 0, 1, 1);
  sideSpots(A, "z", 4, 24, 1, 0, 0);
  sideSpots(-A, "z", 4, 24, -1, 0, 0);

  const COLS = 6, ROWS = 4, DX = 0.78, DY = 0.78;
  const panelG = new THREE.InstancedMesh(geo.rbox(COLS * DX + 0.5, ROWS * DY + 0.5, 0.5, 0.18), MAT.clay(0x2a2d33, { rough: 0.5 }), spots.length);
  const lampG = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 28);
  lampG.rotateX(Math.PI / 2);
  const lamps = new THREE.InstancedMesh(lampG, MAT.glow(0xf6f8ff, 14), spots.length * COLS * ROWS);
  const halos = new THREE.Group();
  const haloM = new THREE.SpriteMaterial({ map: puffTexture(), color: 0xcfdcff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false });
  const o = new THREE.Object3D();
  const l = new THREE.Object3D();
  spots.forEach((s, i) => {
    o.position.copy(s.pos);
    o.lookAt(s.aim);
    o.updateMatrix();
    panelG.setMatrixAt(i, o.matrix);
    for (let c = 0; c < COLS; c++) for (let rr = 0; rr < ROWS; rr++) {
      l.position.set((c - (COLS - 1) / 2) * DX, (rr - (ROWS - 1) / 2) * DY, 0.27);
      l.updateMatrix();
      const mm = o.matrix.clone().multiply(l.matrix);
      lamps.setMatrixAt(i * COLS * ROWS + c * ROWS + rr, mm);
    }
    const h = new THREE.Sprite(haloM);
    h.position.copy(s.pos).add(s.aim.clone().sub(s.pos).normalize().multiplyScalar(1.2));
    h.scale.setScalar(16);
    halos.add(h);
  });
  panelG.castShadow = lamps.castShadow = false;
  root.add(panelG, lamps, halos);
  return { spots, lamps, halos };
}

// ---- tunnel, dugouts, LED boards, outside -----------------------------------------------------
function makeTunnel(root) {
  const g = new THREE.Group();
  g.position.set(0, 0, B);
  const shell = MAT.clay(0x2b2e35, { rough: 0.55 });
  const red = MAT.glossy(0xb20d22, { rough: 0.35 });
  // a covered walkway that telescopes out of the stand
  for (const s of [-1, 1]) {
    const wall = mesh(geo.rbox(0.35, 3.0, 5, 0.15), shell);
    wall.position.set(s * 2.6, 1.5, -1.5);
    g.add(wall);
  }
  const roofT = mesh(geo.rbox(5.6, 0.4, 5.2, 0.18), red);
  roofT.position.set(0, 3.15, -1.5);
  const glow = mesh(new THREE.PlaneGeometry(4.8, 2.9), MAT.glow(0xffc98a, 1.4), { cast: false });
  glow.position.set(0, 1.45, 0.6);
  glow.rotation.y = Math.PI;
  const dark = mesh(new THREE.PlaneGeometry(4.9, 3), MAT.clay(0x0a0a0c), { cast: false });
  dark.position.set(0, 1.5, 0.75);
  dark.rotation.y = Math.PI;
  g.add(roofT, dark, glow);
  const lamp = new THREE.PointLight(0xffb870, 6, 10, 1.6);
  lamp.position.set(0, 2.4, -3.5);
  g.add(lamp);
  root.add(g);

  // dugouts either side: low benches under curved clear roofs
  for (const s of [-1, 1]) {
    const d = new THREE.Group();
    d.position.set(s * 11, 0, B - 2.2);
    const base = mesh(geo.rbox(7, 0.5, 1.8, 0.2), shell);
    base.position.y = 0.25;
    const bench = mesh(geo.rbox(6.6, 0.45, 0.7, 0.2), red);
    bench.position.set(0, 0.75, 0.3);
    const back = mesh(geo.rbox(7, 1.6, 0.15, 0.07), shell);
    back.position.set(0, 1.1, 0.9);
    const canopy = mesh(new THREE.CylinderGeometry(1.6, 1.6, 7, 32, 1, true, -Math.PI / 2, Math.PI / 2), MAT.glass(0xaad0ff, { opacity: 0.25 }), { cast: false });
    canopy.rotation.z = Math.PI / 2;
    canopy.position.set(0, 0.5, 0.9);
    d.add(base, bench, back, canopy);
    root.add(d);
  }
}

function makeBoards(root) {
  const t = ledTexture();
  t.wrapS = THREE.RepeatWrapping;
  const boards = [];
  const add = (x, z, len, rotY) => {
    const tt = t.clone();
    tt.wrapS = THREE.RepeatWrapping;
    tt.repeat.set(len / 36, 1);
    tt.needsUpdate = true;
    const g = new THREE.Group();
    const frame = mesh(geo.rbox(len, 1.0, 0.3, 0.1), MAT.clay(0x16161a, { rough: 0.5 }));
    frame.position.y = 0.5;
    const face = mesh(new THREE.PlaneGeometry(len - 0.1, 0.86), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tt, emissiveIntensity: 1.25, roughness: 0.4 }), { cast: false });
    face.position.set(0, 0.5, 0.16);
    g.add(frame, face);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    root.add(g);
    boards.push({ tex: tt, len });
  };
  add(0, -37.5, 106, 0); // far side, facing the pitch (+z)
  add(-26.5, 37.5, 47, Math.PI);
  add(26.5, 37.5, 47, Math.PI);
  add(-56.5, 0, 66, Math.PI / 2);
  add(56.5, 0, 66, -Math.PI / 2);
  return boards;
}

function makeOutside(root) {
  const g = mesh(new THREE.CircleGeometry(520, 64), new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.95 }), { cast: false });
  g.rotation.x = -Math.PI / 2;
  g.position.y = -0.03;
  root.add(g);
  // a ring of street lamps on the plaza
  const poleM = MAT.clay(0x2a2c30);
  const lampM = MAT.glow(0xffd6a0, 6);
  const r = rng(77);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU + r() * 0.05;
    const R = 95 + r() * 6;
    const x = Math.cos(a) * R * 1.2, z = Math.sin(a) * R * 0.95;
    const pole = mesh(geo.cyl(0.12, 0.16, 8, 10), poleM, { cast: false });
    pole.position.set(x, 4, z);
    const lamp = mesh(geo.sphere(16), lampM, { cast: false });
    lamp.scale.setScalar(0.45);
    lamp.position.set(x, 8.2, z);
    root.add(pole, lamp);
  }
}

/** Build the whole stadium. Returns { root, crowd, goals, floods, seat(), update(t, s) }. */
export function makeStadium(opts = {}) {
  const root = new THREE.Group();
  const path = bowlPath(1);

  // stand surfaces, one material per profile segment
  const seatM = new THREE.MeshStandardMaterial({ map: seatTex(), roughness: 0.55, side: THREE.DoubleSide });
  const conc = new THREE.MeshStandardMaterial({ map: concreteTex(), roughness: 0.9, side: THREE.DoubleSide });
  const wallM = new THREE.MeshStandardMaterial({ color: 0x3a1418, roughness: 0.7, side: THREE.DoubleSide });
  const boxEm = tex(256, 64, (ctx, w, h, r) => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      const lit = r();
      ctx.fillStyle = lit < 0.7 ? `rgba(255,${190 + Math.round(r() * 50)},${130 + Math.round(r() * 60)},${0.35 + r() * 0.5})` : "rgba(60,80,120,0.3)";
      ctx.fillRect((i * w) / 8 + 3, 6, w / 8 - 6, h - 12);
    }
  }, 16, 3.6, { seed: 31 });
  const boxes = new THREE.MeshStandardMaterial({ color: 0x0e1622, emissive: 0xffffff, emissiveMap: boxEm, emissiveIntensity: 1.1, roughness: 0.15, metalness: 0.2, side: THREE.DoubleSide });
  const mats = [wallM, seatM, conc, boxes, conc, seatM, conc];
  for (let i = 0; i < HIGH.length - 1; i++) {
    const g = sweep(path, (p) => prof(p.w, i), (p) => prof(p.w, i + 1));
    root.add(mesh(g, mats[i], { cast: false, recv: i === 1 || i === 5 }));
  }
  // outside: brick and glass, from the back of the top tier down to the plaza
  const fac = facadeTextures();
  const facM = new THREE.MeshStandardMaterial({ map: fac.map, emissive: 0xffffff, emissiveMap: fac.em, emissiveIntensity: 2.2, roughness: 0.75, side: THREE.DoubleSide });
  const last = HIGH.length - 1;
  root.add(mesh(sweep(path, (p) => [prof(p.w, last)[0] + 0.5, prof(p.w, last)[1] + 1.3], (p) => [prof(p.w, last)[0] + 0.5, 0]), facM, { cast: false }));

  makePitch(root);
  const goals = [makeGoal(-1), makeGoal(1)];
  root.add(...goals);
  makeRoof(root, path);
  const floods = makeFloodlights(root);
  makeTunnel(root);
  const boards = makeBoards(root);
  makeOutside(root);
  const crowd = opts.crowd === false ? null : makeCrowd(root, bowlPath(0.62));

  /**
   * A seat in the lower tier: side 'north' | 'south' | 'east' | 'west', u = metres along the side
   * (x for north/south, z for east/west), row from the front. Returns { pos, yaw }.
   */
  function seat(side, u, row) {
    const S = { north: [u, -B, 0, -1, 0], south: [u, B, 0, 1, 1], east: [A, u, 1, 0, 0], west: [-A, u, -1, 0, 0] }[side];
    const [x, z, nx, nz, w] = S;
    const [da, ha] = prof(w, 1), [db, hb] = prof(w, 2);
    const rows = Math.floor(Math.hypot(db - da, hb - ha) / 0.85);
    const k = (row + 0.5) / rows;
    const d = lerp(da, db, k), h = lerp(ha, hb, k);
    return { pos: new THREE.Vector3(x + nx * d, h, z + nz * d), yaw: Math.atan2(-nx, -nz) };
  }

  return {
    root,
    crowd,
    goals,
    floods,
    boards,
    seat,
    A,
    B,
    update(t, s = {}) {
      for (const b of boards) b.tex.offset.x = (t * 0.05 * (36 / b.len) * (b.len / 36)) % 1;
      if (crowd) crowd.update(t, s.crowd ?? {});
    },
  };
}

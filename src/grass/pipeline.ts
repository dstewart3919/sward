import type { StudyId } from "@/grass/field-store";

/** Feature mask for the fused blade pipeline. 0/1 so the shader can branch. */
export type PipeMask = {
  pipe: number;
  sim: number;
  clump: number;
  lod: number;
  fold: number;
  infinite: number;
  layers: number;
  thin: number;
  sss: number;
  coast: number;
  slope: number;
  face: number;
};

const OFF: PipeMask = {
  pipe: 0, sim: 0, clump: 0, lod: 0, fold: 0, infinite: 0,
  layers: 0, thin: 0, sss: 0, coast: 0, slope: 0, face: 0,
};

function on(partial: Partial<PipeMask>): PipeMask {
  return { ...OFF, pipe: 1, sim: 1, lod: 1, slope: 1, ...partial };
}

/** Which real stages each example turns on. Sward keeps the old hybrid path. */
export function maskFor(study: StudyId): PipeMask {
  switch (study) {
    case "optimal":
      return on({
        clump: 1, fold: 1, infinite: 1, layers: 1, sss: 1, coast: 1, face: 1,
      });
    case "bezier":
      return on({ sss: 1 });
    case "fbm":
      return on({ clump: 1 });
    case "coast":
      return on({ coast: 1, thin: 1, lod: 0 });
    case "tsushima":
      return on({ clump: 1, fold: 1, face: 1 });
    case "infinite":
      return on({ infinite: 1 });
    case "euler":
      return on({});
    case "layers":
      return on({ layers: 1, clump: 1 });
    case "geo":
      return on({ thin: 1 });
    default:
      return OFF;
  }
}

export const PIPE_SPAN = 9;

export function wrapAxis(v: number, center: number, span: number) {
  const span2 = span * 2;
  let d = v - center;
  d = ((d + span) % span2 + span2) % span2 - span;
  return d + center;
}

/** Gravity buckles a blade along its current lean. Upright blades fall into the wind. */
function gravityX(px: number, pz: number, wind: number) {
  const glen = Math.hypot(px, pz);
  return glen > 0.015 ? (px / glen) * 1.35 : wind * 0.45;
}
function gravityZ(px: number, pz: number, wind: number) {
  const glen = Math.hypot(px, pz);
  return glen > 0.015 ? (pz / glen) * 1.35 : wind * 0.45;
}

/**
 * Euler step on the Bezier guide point, per clump.
 * guide: xyzw = offset x, offset z, velocity x, velocity z
 * rest / roots: pairs of xz
 * This is the GLGrass / Vulkan force loop, on the CPU so it runs without compute shaders.
 */
export function stepGuides(opts: {
  guide: Float32Array;
  rest: Float32Array;
  roots: Float32Array;
  dt: number;
  time: number;
  windX: number;
  windZ: number;
  strength: number;
  speed: number;
  gust: number;
  coast: boolean;
  infinite: boolean;
  span: number;
  camX: number;
  camZ: number;
  touchX: number;
  touchZ: number;
  touch: number;
}) {
  const {
    guide, rest, roots, time, windX, windZ, strength, speed, gust, coast,
    infinite, span, camX, camZ, touchX, touchZ, touch,
  } = opts;
  const dt = Math.min(Math.max(opts.dt, 0), 0.05);
  const n = roots.length / 2;
  const spring = 7.5;
  const damp = 4.2;
  const tile = Math.max(span, 1);
  for (let i = 0; i < n; i++) {
    let x = roots[i * 2];
    let z = roots[i * 2 + 1];
    if (infinite) {
      x = wrapAxis(x, camX, tile);
      z = wrapAxis(z, camZ, tile);
    }
    const phase = (i * 0.37) % 6.28318;
    const along = x * windX + z * windZ;
    const across = -x * windZ + z * windX;
    const sway = Math.sin(time * speed * 0.37 + phase);
    const roll = Math.sin(along * 0.08 - time * speed * 0.9);
    const turb = Math.sin(time * 2.7 + x * 1.4 + phase * 3);
    let amp = 0.34 * sway + 0.46 * roll + 0.22 * turb;
    amp = 0.42 + 0.58 * amp;
    if (coast) {
      amp += 0.22 * Math.sin(along * 0.55 - time * speed * 1.7 + phase);
      amp += 0.12 * Math.sin(across * 0.9 + time * speed * 2.2);
    }
    amp += gust * 0.15 * Math.sin(time * speed * 0.7 + across * 0.23);
    const push = strength * (amp * 5.5 + 1.1);
    let fx = windX * push;
    let fz = windZ * push;
    if (touch > 0.02) {
      const dx = x - touchX;
      const dz = z - touchZ;
      const dist = Math.hypot(dx, dz);
      if (dist < 3.4 && dist > 0.0001) {
        const hand = (1 - dist / 3.4) * touch * 14;
        fx += (dx / dist) * hand;
        fz += (dz / dist) * hand;
      }
    }
    const o = i * 4;
    const px = guide[o];
    const pz = guide[o + 1];
    let vx = guide[o + 2];
    let vz = guide[o + 3];
    const rx = rest[i * 2];
    const rz = rest[i * 2 + 1];
    const ax = (rx - px) * spring + fx + gravityX(px, pz, windX) - vx * damp;
    const az = (rz - pz) * spring + fz + gravityZ(px, pz, windZ) - vz * damp;
    vx += ax * dt;
    vz += az * dt;
    let nx = px + vx * dt;
    let nz = pz + vz * dt;
    const maxLen = 0.78;
    const len = Math.hypot(nx, nz);
    if (len > maxLen) {
      const s = maxLen / len;
      nx *= s;
      nz *= s;
      vx *= 0.35;
      vz *= 0.35;
    }
    guide[o] = nx;
    guide[o + 1] = nz;
    guide[o + 2] = vx;
    guide[o + 3] = vz;
  }
}

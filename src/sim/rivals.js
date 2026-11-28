// Festival Pack Rivals (inspired by Riders Republic Mass Race & SSX Tricky rivalries).

import { GRAVITY } from './constants.js';
import { createRng } from './rng.js';

const RIVAL_DEFS = [
  { name: 'Kael', jacketHex: 0xf97316, boardHex: 0x38bdf8, pace: 1.035, weaveFreq: 0.55 },
  { name: 'Nyx', jacketHex: 0x06d6a0, boardHex: 0xffb703, pace: 1.022, weaveFreq: 0.68 },
  { name: 'Toren', jacketHex: 0x0ea5e9, boardHex: 0xfbbf24, pace: 1.010, weaveFreq: 0.47 },
  { name: 'Sora', jacketHex: 0xeab308, boardHex: 0x2dd4bf, pace: 0.998, weaveFreq: 0.72 },
  { name: 'Vex', jacketHex: 0x14b8a6, boardHex: 0xf97316, pace: 0.985, weaveFreq: 0.61 },
  { name: 'Zeph', jacketHex: 0x3b82f6, boardHex: 0xfde047, pace: 0.972, weaveFreq: 0.52 },
  { name: 'Lyra', jacketHex: 0x10b981, boardHex: 0x38bdf8, pace: 0.958, weaveFreq: 0.64 },
  { name: 'Roko', jacketHex: 0xf59e0b, boardHex: 0x60a5fa, pace: 0.942, weaveFreq: 0.44 },
];

export function createRivals(seed = 1337, course) {
  const rng = createRng(seed ^ 0xa5a5a5a5);
  return RIVAL_DEFS.map((def, i) => {
    const s = 14 + (RIVAL_DEFS.length - 1 - i) * 7.5 + rng.range(-2, 2);
    const u = ((i % 2 === 0 ? -1 : 1) * (3.0 + (i % 4) * 2.4));
    const surf = course.surface(s, u, true);
    return {
      id: i + 1,
      name: def.name,
      jacketHex: def.jacketHex,
      boardHex: def.boardHex,
      pace: def.pace,
      weaveFreq: def.weaveFreq,
      phase: rng.range(0, Math.PI * 2),
      s,
      u,
      y: surf.y,
      vs: 38.0 * def.pace,
      vu: 0,
      vy: 0,
      grounded: true,
      spinYaw: 0,
      roll: 0,
      bumpCooldown: 0,
      stunTimer: 0,
    };
  });
}

export function stepRivals(rivals, dt, player, course, onEvent) {
  let rank = 1;
  let draftingRival = null;

  for (let i = 0; i < rivals.length; i++) {
    const rv = rivals[i];
    if (rv.bumpCooldown > 0) rv.bumpCooldown -= dt;
    if (rv.stunTimer > 0) rv.stunTimer -= dt;

    course.ensureAhead(rv.s + 120);

    // Competitive rubber-band within [-75m, +95m] of player so the pack always feels alive!
    const relS = rv.s - player.s;
    let targetVs = 40.2 * rv.pace;
    if (relS < -65) targetVs += Math.min(14, (-65 - relS) * 0.22);
    else if (relS > 85) targetVs -= Math.min(8.5, (relS - 85) * 0.14);
    if (rv.stunTimer > 0) targetVs *= 0.68;

    rv.vs += (targetVs - rv.vs) * Math.min(1, dt * 2.6);
    rv.s += rv.vs * dt;

    const surf = course.surface(rv.s, rv.u);
    const maxLane = Math.max(5, surf.halfWidth - 3.2);
    const desiredU = Math.sin(rv.s * 0.018 * rv.weaveFreq + rv.phase) * (maxLane * 0.68);
    const prevU = rv.u;
    rv.u += (desiredU - rv.u) * Math.min(1, dt * 2.2);
    if (surf.onSpine) {
      rv.u += (rv.u >= 0 ? 1 : -1) * 8.0 * dt;
    }
    rv.vu = (rv.u - prevU) / dt;
    rv.roll += (Math.max(-0.55, Math.min(0.55, -rv.vu * 0.045)) - rv.roll) * Math.min(1, dt * 8);

    if (rv.grounded) {
      if (surf.isGap) {
        rv.grounded = false;
        rv.vy = 12.5;
      } else if (surf.activeLip) {
        rv.grounded = false;
        rv.vy = Math.max(9.5, surf.activeLip.popVy * 0.88);
      } else {
        rv.y = surf.y;
        rv.vy = 0;
        rv.spinYaw *= Math.max(0, 1 - dt * 10);
      }
    } else {
      rv.vy -= GRAVITY * dt;
      rv.y += rv.vy * dt;
      rv.spinYaw += 5.4 * dt; // Stylish rival spin in air!
      if (!surf.isGap && rv.y <= surf.y) {
        rv.y = surf.y;
        rv.vy = 0;
        rv.grounded = true;
        rv.spinYaw = 0;
      }
    }

    if (rv.s > player.s) {
      rank += 1;
    }

    // Check Slipstream Draft (player 2.5m..16m behind rival, aligned within 2.3m laterally)
    const ds = rv.s - player.s;
    const du = Math.abs(rv.u - player.u);
    const dy = Math.abs(rv.y - player.y);
    if (ds > 2.2 && ds < 16.5 && du < 2.35 && dy < 3.5) {
      draftingRival = rv;
    }

    // Check Board-Bump / Shoulder Check!
    if (rv.bumpCooldown <= 0 && Math.abs(ds) < 2.1 && du < 1.65 && dy < 2.2 && player.state !== 'bail') {
      rv.bumpCooldown = 2.4;
      rv.stunTimer = 1.1;
      const pushDir = rv.u >= player.u ? 1 : -1;
      rv.u += pushDir * 2.2;
      if (onEvent) onEvent({ type: 'rivalBump', rival: rv });
    }
  }

  return { rank, totalPack: rivals.length + 1, draftingRival };
}

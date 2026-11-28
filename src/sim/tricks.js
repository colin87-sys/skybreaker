// Trick recognition, freshness tracking (NEW! vs REPEAT), combo chain & BREAKER Overdrive engine.

import { BREAKER_TRICKS, BREAKER_WORD, GRABS, GRIND_TYPES, PHYSICS } from './constants.js';

export function createTrickState() {
  return {
    comboPoints: 0,
    comboMult: 1,
    comboTimer: 0,
    comboTrickCount: 0,
    bestCombo: 0,
    bestSingleTrick: 0,
    bestSingleTrickName: 'None',

    // Freshness ledger (trick key -> count in current run)
    seenTricks: new Map(),

    // Adrenaline & BREAKER letters
    adrenaline: 0.25, // Endowed progress (25% on drop-in, Nunes & Drèze)
    lettersLit: 0,    // 0..7 for B-R-E-A-K-E-R
    frenzyTimer: 0,

    // Live air accumulator
    airSpinRad: 0,
    airFlipRad: 0,
    airCorkRad: 0,
    airGrabId: null,
    airGrabHoldSec: 0,
    airGrabTweaked: false,
    airGrabsUsed: [],
    airBreakerId: null,
    airBreakerProgress: 0,
    airBreakerLandedCount: 0,
    airUsedWings: false,
    airHoopsHit: 0,
    airPeakHeight: 0,
    airTime: 0,
    lastInputActiveSec: 0,

    // Ground / rail live accumulators
    railGrindIdx: 0,
    railDist: 0,
    railTransfers: 0,
    butterTime: 0,
    butterSpinRad: 0,

    // UI Stacking Trick Pills (Riders Republic style)
    feedPills: [], // { id, title, pts, isNew, isRepeat, tag, color, ttl }
    nextPillId: 1,

    // Run totals
    totalTricksLanded: 0,
    totalSpins180: 0,
    totalFlips: 0,
    totalRails: 0,
    totalBreakers: 0,
    totalHoops: 0,
    biggestAirSec: 0,
  };
}

export function resetAirTrick(ts) {
  ts.airSpinRad = 0;
  ts.airFlipRad = 0;
  ts.airCorkRad = 0;
  ts.airGrabId = null;
  ts.airGrabHoldSec = 0;
  ts.airGrabTweaked = false;
  ts.airGrabsUsed = [];
  ts.airBreakerId = null;
  ts.airBreakerProgress = 0;
  ts.airBreakerLandedCount = 0;
  ts.airUsedWings = false;
  ts.airHoopsHit = 0;
  ts.airPeakHeight = 0;
  ts.airTime = 0;
  ts.lastInputActiveSec = -1;
}

export function pushTrickPill(ts, { title, pts, isNew = false, isRepeat = false, tag = '', color = '#ffb703' }) {
  ts.feedPills.unshift({
    id: ts.nextPillId++,
    title,
    pts: Math.round(pts),
    isNew,
    isRepeat,
    tag,
    color,
    ttl: 3.2,
  });
  if (ts.feedPills.length > 5) ts.feedPills.length = 5;
}

export function applyFreshness(ts, key, rawPts) {
  const prev = ts.seenTricks.get(key) || 0;
  ts.seenTricks.set(key, prev + 1);
  if (prev === 0) {
    return { pts: Math.round(rawPts * 1.35), isNew: true, isRepeat: false };
  }
  if (prev >= 3) {
    const mult = Math.max(0.45, 1.0 - (prev - 2) * 0.18);
    return { pts: Math.round(rawPts * mult), isNew: false, isRepeat: true };
  }
  return { pts: Math.round(rawPts), isNew: false, isRepeat: false };
}

export function addComboAction(ts, { key, title, rawPts, tag = '', color = '#ffb703', addMult = 1 }, gameRef = null) {
  const { pts, isNew, isRepeat } = applyFreshness(ts, key, rawPts);
  const frenzyMult = ts.frenzyTimer > 0 ? 2 : 1;
  const finalBase = pts * frenzyMult;

  ts.comboPoints += finalBase;
  ts.comboTrickCount += 1;
  ts.comboMult = Math.min(20, ts.comboMult + addMult);
  ts.comboTimer = PHYSICS.comboTimeoutSec;

  // Immediate partial adrenaline charge so long combos keep fueling thrusters!
  const instantGain = Math.min(0.32, finalBase / PHYSICS.trickMeterDivisor);
  ts.adrenaline = Math.min(1.0, ts.adrenaline + instantGain);

  pushTrickPill(ts, { title, pts: finalBase, isNew, isRepeat, tag, color });

  if (gameRef && ts.comboMult >= 20 && ts.comboTrickCount >= 8) {
    ts.comboPoints += 2500;
    const cashed = bankCombo(ts, gameRef);
    pushTrickPill(ts, { title: 'MAX CHAIN ×20 CASH-IN!', pts: cashed, tag: 'BANKED!', color: '#06d6a0' });
  }
  return finalBase;
}

export function buildAirTrickSummary(ts) {
  const halfTurns = Math.round(Math.abs(ts.airSpinRad) / Math.PI);
  const spinDeg = halfTurns * 180;
  const fullFlips = Math.round(Math.abs(ts.airFlipRad) / (Math.PI * 2));
  const corkCount = Math.round(Math.abs(ts.airCorkRad) / (Math.PI * 1.4));

  const parts = [];
  let rawPts = 0;

  // Cork / Off-axis rotation
  if (corkCount >= 1 && (spinDeg >= 360 || fullFlips >= 1)) {
    const prefix = corkCount >= 3 ? 'Triple Cork' : corkCount === 2 ? 'Double Cork' : 'Cork';
    const deg = Math.max(540, spinDeg + fullFlips * 360);
    parts.push(`${prefix} ${deg}`);
    rawPts += deg * 1.9 + corkCount * 420;
  } else {
    if (fullFlips >= 1) {
      const dir = ts.airFlipRad > 0 ? 'Backflip' : 'Frontflip';
      const prefix = fullFlips >= 3 ? 'Triple ' : fullFlips === 2 ? 'Double ' : '';
      parts.push(`${prefix}${dir}`);
      rawPts += fullFlips * 780;
    }
    if (spinDeg >= 180) {
      const dir = ts.airSpinRad >= 0 ? 'FS' : 'BS';
      parts.push(`${dir} ${spinDeg}`);
      rawPts += spinDeg * 1.45;
    }
  }

  // Grab / Tweak
  if (ts.airGrabsUsed.length > 0) {
    const lastId = ts.airGrabsUsed[ts.airGrabsUsed.length - 1];
    const g = GRABS.find((x) => x.id === lastId) || GRABS[0];
    const gName = ts.airGrabTweaked ? g.tweakName : g.name;
    parts.push(gName);
    rawPts += g.basePts * (ts.airGrabTweaked ? 1.65 : 1.0);
    if (ts.airGrabsUsed.length >= 2) {
      parts.push(`×${ts.airGrabsUsed.length} Chain`);
      rawPts += (ts.airGrabsUsed.length - 1) * 350;
    }
  }

  // Breaker Stunt (both completed AND live in-progress!)
  let breakerDef = null;
  if (ts.airBreakerLandedCount > 0 && ts.airBreakerId) {
    breakerDef = BREAKER_TRICKS.find((b) => b.id === ts.airBreakerId) || BREAKER_TRICKS[0];
    parts.unshift(breakerDef.name);
    rawPts += breakerDef.pts * ts.airBreakerLandedCount;
  } else if (ts.airBreakerId && ts.airBreakerProgress > 0) {
    breakerDef = BREAKER_TRICKS.find((b) => b.id === ts.airBreakerId) || BREAKER_TRICKS[0];
    parts.unshift(breakerDef.name);
    rawPts += Math.max(400, Math.round(breakerDef.pts * ts.airBreakerProgress));
  }

  // Big air height bonus
  if (ts.airTime >= 2.2) {
    rawPts += Math.round((ts.airTime - 1.5) * 380);
  }

  if (parts.length === 0) {
    if (ts.airUsedWings && ts.airTime >= 0.8) {
      parts.push('Aether Glide');
      rawPts = 420 + Math.round(ts.airTime * 180);
    } else if (ts.airTime >= 1.1) {
      parts.push('Straight Air');
      rawPts = Math.round(ts.airTime * 220);
    }
  }

  return {
    hasTrick: parts.length > 0,
    title: parts.join(' + '),
    key: parts.join('|') || 'straight',
    rawPts: Math.round(rawPts),
    halfTurns,
    fullFlips,
    corkCount,
    breakerDef,
  };
}

export function triggerBreakerLetter(ts) {
  ts.totalBreakers += 1;
  if (ts.frenzyTimer > 0) {
    // Extend frenzy slightly on repeated Breakers!
    ts.frenzyTimer = Math.min(PHYSICS.frenzyDurationSec, ts.frenzyTimer + 3.0);
    return { litIndex: BREAKER_WORD.length - 1, startedFrenzy: false };
  }
  const idx = ts.lettersLit;
  ts.lettersLit = Math.min(BREAKER_WORD.length, ts.lettersLit + 1);
  if (ts.lettersLit >= BREAKER_WORD.length) {
    ts.frenzyTimer = PHYSICS.frenzyDurationSec;
    ts.adrenaline = 1.0;
    return { litIndex: idx, startedFrenzy: true };
  }
  return { litIndex: idx, startedFrenzy: false };
}

export function bankCombo(ts, gameRef) {
  if (ts.comboPoints <= 0) return 0;
  const total = Math.round(ts.comboPoints * ts.comboMult);
  gameRef.score += total;
  if (total > ts.bestCombo) {
    ts.bestCombo = total;
  }
  const bonusMeter = Math.min(PHYSICS.maxMeterPerCombo, total / (PHYSICS.trickMeterDivisor * 3.5));
  ts.adrenaline = Math.min(1.0, ts.adrenaline + bonusMeter);

  ts.comboPoints = 0;
  ts.comboMult = 1;
  ts.comboTimer = 0;
  ts.comboTrickCount = 0;
  return total;
}

export function dropComboOnBail(ts) {
  const lost = Math.round(ts.comboPoints * ts.comboMult);
  ts.comboPoints = 0;
  ts.comboMult = 1;
  ts.comboTimer = 0;
  ts.comboTrickCount = 0;
  resetAirTrick(ts);
  return lost;
}

export function stepTrickTimers(ts, dt, onSnowIdle, gameRef) {
  for (let i = ts.feedPills.length - 1; i >= 0; i--) {
    ts.feedPills[i].ttl -= dt;
    if (ts.feedPills[i].ttl <= 0) ts.feedPills.splice(i, 1);
  }

  if (ts.frenzyTimer > 0) {
    ts.frenzyTimer -= dt;
    ts.adrenaline = 1.0;
    if (ts.frenzyTimer <= 0) {
      ts.frenzyTimer = 0;
      ts.lettersLit = 0;
      ts.adrenaline = 0.65;
    }
  }

  if (onSnowIdle && ts.comboPoints > 0) {
    ts.comboTimer -= dt;
    if (ts.comboTimer <= 0) {
      return bankCombo(ts, gameRef);
    }
  }
  return 0;
}

export function liveAirLabel(ts) {
  if (ts.airBreakerId && ts.airBreakerProgress < 1.0) {
    const b = BREAKER_TRICKS.find((x) => x.id === ts.airBreakerId);
    return b ? `★ ${b.name}!` : '★ BREAKER!';
  }
  const s = buildAirTrickSummary(ts);
  return s.hasTrick ? s.title : '';
}

export function currentGrindDef(ts) {
  return GRIND_TYPES[ts.railGrindIdx % GRIND_TYPES.length];
}

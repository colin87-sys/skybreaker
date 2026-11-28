// Deterministic 60 Hz simulation for SKYBREAKER.
// Pure ES module: zero Three.js or DOM dependencies so Node tests & bots run at 10,000+ ticks/sec.

import {
  BREAKER_TRICKS,
  DT,
  GRABS,
  GRAVITY,
  GRIND_TYPES,
  PHYSICS,
  RIDER_LOADOUTS,
} from './constants.js';
import { Course } from './course.js';
import { createRivals, stepRivals } from './rivals.js';
import {
  addComboAction,
  bankCombo,
  buildAirTrickSummary,
  createTrickState,
  currentGrindDef,
  dropComboOnBail,
  liveAirLabel,
  pushTrickPill,
  resetAirTrick,
  stepTrickTimers,
  triggerBreakerLetter,
} from './tricks.js';

function wrapAnglePi(a) {
  let x = (a + Math.PI) % (Math.PI * 2);
  if (x < 0) x += Math.PI * 2;
  return x - Math.PI;
}

function nearestHalfTurnError(yaw) {
  // Snowboard can land clean in Regular (0) OR Switch (PI) stance!
  const mod = ((yaw % Math.PI) + Math.PI) % Math.PI;
  return Math.min(mod, Math.PI - mod);
}

export class SkybreakerGame {
  constructor({ seed = 1337, loadoutId = 'sol_valkyrie', mode = 'endless' } = {}) {
    this.seed = seed >>> 0;
    this.mode = mode; // 'endless' | 'zen'
    this.loadout = RIDER_LOADOUTS.find((l) => l.id === loadoutId) || RIDER_LOADOUTS[0];
    this.reset(this.seed, this.loadout.id);
  }

  reset(seed = this.seed, loadoutId = this.loadout.id) {
    this.seed = seed >>> 0;
    this.loadout = RIDER_LOADOUTS.find((l) => l.id === loadoutId) || RIDER_LOADOUTS[0];
    this.course = new Course(this.seed);
    this.tricks = createTrickState();
    this.rivals = createRivals(this.seed, this.course);

    const surf0 = this.course.surface(8, 0, true);
    this.rider = {
      s: 8.0,
      u: 0.0,
      y: surf0.y,
      vs: 34.0,
      vu: 0.0,
      vy: 0.0,
      state: 'ground', // 'ground' | 'air' | 'rail' | 'bail'

      // Orientation relative to track tangent
      yaw: 0,
      pitch: 0,
      roll: 0,
      carveLean: 0,
      crouch: 0,
      switchStance: false,

      // Buffers & timers
      popBuffer: 0,
      crouchCharge: 0,
      invulnTimer: 1.5,
      bailTimer: 0,
      canReshred: false,

      // Butter state
      butterActive: false,

      // Rail state
      activeRail: null,
      railCooldownId: -1,
      railCooldownTimer: 0,

      // Aether-Wings state
      wingsOpen: false,
      wingFuel: PHYSICS.wingMaxSecPerAir,

      // Boost & draft
      boosting: false,
      drafting: false,
      heightAboveSnow: 0,
      groundShadowY: surf0.y,
    };

    this.eclipseS = this.rider.s - PHYSICS.eclipseStartGap;
    this.eclipseGap = PHYSICS.eclipseStartGap;

    this.tick = 0;
    this.time = 0;
    this.score = 0;
    this.distance = 0;
    this.packRank = 5;
    this.packTotal = this.rivals.length + 1;
    this.gameOver = false;
    this.gameOverReason = '';
    this.currentRealmId = 'sunforge';
    this.events = []; // Transient per-tick events consumed by UI & audio

    // Slow-mo & camera hints
    this.recommendedTimeScale = 1.0;
    this.slowMoTimer = 0;

    // Best-Trick Replay recorder
    this._ring = [];
    this._takeoffRingIdx = 0;
    this.bestReplay = null;
  }

  // Normalized input structure:
  // { steerX (-1..1), flipY (-1..1), crouch (bool), jumpPressed (bool), butter (bool),
  //   grabId (string|null), breakerPressed (bool), wingsHeld (bool), boostHeld (bool), railHopDir (-1|0|1) }
  step(rawInput = {}) {
    if (this.gameOver) return this.events;
    this.events.length = 0;

    const input = {
      steerX: Math.max(-1, Math.min(1, rawInput.steerX || 0)),
      flipY: Math.max(-1, Math.min(1, rawInput.flipY || 0)),
      crouch: !!rawInput.crouch,
      jumpPressed: !!rawInput.jumpPressed,
      butter: !!rawInput.butter,
      grabId: rawInput.grabId || null,
      breakerPressed: !!rawInput.breakerPressed,
      wingsHeld: !!rawInput.wingsHeld,
      boostHeld: !!rawInput.boostHeld,
      railHopDir: rawInput.railHopDir || 0,
    };

    const dt = DT;
    this.tick += 1;
    this.time += dt;

    const r = this.rider;
    const ts = this.tricks;
    const prevS = r.s;

    if (r.invulnTimer > 0) r.invulnTimer = Math.max(0, r.invulnTimer - dt);
    if (r.popBuffer > 0) r.popBuffer = Math.max(0, r.popBuffer - dt);
    if (r.railCooldownTimer > 0) {
      r.railCooldownTimer -= dt;
      if (r.railCooldownTimer <= 0) r.railCooldownId = -1;
    }
    if (input.jumpPressed && r.state === 'ground') {
      r.popBuffer = 0.24;
    }

    // Ensure course ahead & prune safely behind
    this.course.ensureAhead(r.s + 560);
    const keepBehindS = this.bestReplay
      ? Math.min(r.s, this.eclipseS, this.bestReplay.minS)
      : Math.min(r.s, this.eclipseS);
    if (this.tick % 60 === 0) {
      this.course.pruneBehind(keepBehindS);
    }

    // Realm transition check
    const realmInfo = this.course.realmAt(r.s);
    if (realmInfo.current.id !== this.currentRealmId) {
      this.currentRealmId = realmInfo.current.id;
      this.events.push({ type: 'realmEnter', realm: realmInfo.current });
    }

    // Boost logic
    const inFrenzy = ts.frenzyTimer > 0;
    if (r.state !== 'bail' && (inFrenzy || (input.boostHeld && ts.adrenaline > 0.02))) {
      r.boosting = true;
      if (!inFrenzy) {
        ts.adrenaline = Math.max(0, ts.adrenaline - PHYSICS.boostDrainPerSec * dt);
      }
    } else {
      r.boosting = false;
    }

    // Step Rivals & check slipstream / bumps
    const rivalStatus = stepRivals(this.rivals, dt, r, this.course, (ev) => {
      if (ev.type === 'rivalBump') {
        addComboAction(ts, {
          key: 'rival_check',
          title: `RIVAL CHECK (${ev.rival.name})`,
          rawPts: 1100,
          tag: 'BUMP',
          color: '#38bdf8',
          addMult: 1,
        }, this);
        r.vs = Math.min(PHYSICS.maxSpeed, r.vs + 2.8);
        this.events.push({ type: 'rivalBump', name: ev.rival.name });
      }
    });
    this.packRank = rivalStatus.rank;
    this.packTotal = rivalStatus.totalPack;
    r.drafting = !!rivalStatus.draftingRival && r.state !== 'bail';
    if (r.drafting) {
      ts.adrenaline = Math.min(1.0, ts.adrenaline + PHYSICS.draftMeterPerSec * dt);
    }

    // State-specific physics step
    if (r.state === 'ground') {
      this._stepGround(dt, input, prevS);
    } else if (r.state === 'air') {
      this._stepAir(dt, input);
    } else if (r.state === 'rail') {
      this._stepRail(dt, input);
    } else if (r.state === 'bail') {
      this._stepBail(dt, input);
    }

    // Pickups, Boost Pads, Geysers, Sky-Hoops, Obstacles
    this._checkWorldInteractions(dt);

    // Step combo & frenzy timers
    const onSnowIdle = r.state === 'ground' && !r.butterActive;
    const banked = stepTrickTimers(ts, dt, onSnowIdle, this);
    if (banked > 0) {
      this.events.push({ type: 'comboBanked', points: banked });
    }

    // Distance score trickle + Eclipse Surge pursuit
    this.distance = Math.max(this.distance, r.s - 8.0);
    if (this.mode !== 'zen') {
      const surgeSpeed =
        PHYSICS.eclipseBaseSpeed +
        PHYSICS.eclipseRampGain * (1 - Math.exp(-this.distance / PHYSICS.eclipseRampDist)) +
        PHYSICS.eclipseLinearSlope * this.distance;
      this.eclipseS += surgeSpeed * dt;
      if (r.s - this.eclipseS > PHYSICS.eclipseMaxGap) {
        this.eclipseS = r.s - PHYSICS.eclipseMaxGap;
      }
      this.eclipseGap = r.s - this.eclipseS;
      if (this.eclipseGap <= 0) {
        bankCombo(ts, this);
        this.gameOver = true;
        this.gameOverReason = 'Swallowed by the Eclipse Surge!';
        this.events.push({ type: 'gameOver', reason: this.gameOverReason });
      }
    } else {
      this.eclipseS = r.s - 120;
      this.eclipseGap = 120;
    }

    // Update shadow & height above snow
    const surfNow = this.course.surface(r.s, r.u, true);
    r.groundShadowY = surfNow.y;
    r.heightAboveSnow = Math.max(0, r.y - surfNow.y);

    // Apex / Breaker subtle arcade slow-mo hint
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      this.recommendedTimeScale = 0.52;
    } else {
      this.recommendedTimeScale = 1.0;
    }

    // Record frame into replay ring buffer
    this._recordReplaySnap();

    return this.events;
  }

  _stepGround(dt, input, prevS) {
    const r = this.rider;
    const ts = this.tricks;

    // Target forward speed
    let targetVs = PHYSICS.cruiseSpeed;
    if (input.crouch) {
      r.crouch = Math.min(1, r.crouch + dt * 7.5);
      r.crouchCharge = Math.min(1, r.crouchCharge + dt * 2.2);
      targetVs += PHYSICS.tuckBonusSpeed;
    } else {
      r.crouch = Math.max(0, r.crouch - dt * 8.5);
      r.crouchCharge = Math.max(0, r.crouchCharge - dt * 1.8);
    }

    if (r.boosting) {
      targetVs +=
        (ts.frenzyTimer > 0 ? PHYSICS.frenzyBonusSpeed : PHYSICS.boostBonusSpeed) *
        this.loadout.boostBonus;
    }
    if (r.drafting) targetVs += 4.2;
    if (input.butter) targetVs -= PHYSICS.butterSpeedCost;

    // Carve slight speed scrub only on extreme hard turns
    targetVs -= Math.abs(input.steerX) * 1.6;
    targetVs = Math.max(PHYSICS.baseMinSpeed, Math.min(PHYSICS.maxSpeed, targetVs));
    r.vs += (targetVs - r.vs) * Math.min(1, dt * 3.4);

    // Lateral carving (World 1 linear stick feel, crisp response)
    const targetVu = input.steerX * PHYSICS.lateralSpeed * this.loadout.spinBonus;
    r.vu += (targetVu - r.vu) * Math.min(1, dt * PHYSICS.lateralAccel);

    // Advance along course
    const nextS = r.s + r.vs * dt;
    r.u += r.vu * dt;

    const surf = this.course.surface(nextS, r.u);
    // Keep within mountain walls (banked wall bounce rather than getting stuck!)
    const wallLimit = surf.halfWidth + 0.6;
    if (Math.abs(r.u) > wallLimit) {
      r.u = Math.sign(r.u) * wallLimit;
      r.vu *= -0.35;
    }
    if (surf.onSpine) {
      const push = r.u >= 0 ? 1 : -1;
      r.u += push * 2.4;
      r.vu = push * 6.0;
    }

    r.s = nextS;
    r.carveLean += (Math.max(-0.78, Math.min(0.78, -r.vu * 0.032)) - r.carveLean) * Math.min(1, dt * 11);
    r.roll = r.carveLean;

    // Snow Butter / Nose-Tail Press to bridge combos!
    if (input.butter && !input.crouch) {
      r.butterActive = true;
      ts.butterTime += dt;
      ts.comboTimer = Math.max(ts.comboTimer, 1.4);
      r.pitch += (-0.28 - r.pitch) * Math.min(1, dt * 10);
      const bSpin = (input.steerX !== 0 ? Math.sign(input.steerX) : 1) * PHYSICS.butterSpinRate * dt;
      r.yaw += bSpin;
      ts.butterSpinRad += Math.abs(bSpin);
      if (ts.butterSpinRad >= Math.PI * 2) {
        ts.butterSpinRad -= Math.PI * 2;
        addComboAction(ts, {
          key: 'butter_360',
          title: 'Butter 360',
          rawPts: 550,
          tag: 'FLOW',
          color: '#38bdf8',
          addMult: 1,
        }, this);
        this.events.push({ type: 'butter360' });
      } else if (ts.butterTime > 0.35 && ts.comboPoints === 0) {
        addComboAction(ts, {
          key: 'nose_butter',
          title: 'Solar Nose Press',
          rawPts: 280,
          tag: 'PRESS',
          color: '#38bdf8',
          addMult: 1,
        }, this);
      }
    } else {
      if (r.butterActive) {
        r.butterActive = false;
        ts.butterTime = 0;
        ts.butterSpinRad = 0;
      }
      // Align board cleanly with forward or switch stance
      const targetYaw = r.switchStance ? Math.PI : 0;
      r.yaw += wrapAnglePi(targetYaw - r.yaw) * Math.min(1, dt * 12);
      r.pitch += (Math.atan(surf.slopeS) * 0.55 - r.pitch) * Math.min(1, dt * 12);
    }

    // 1) Check exact Kicker / Hero Lip plane crossing!
    for (let i = 0; i < this.course.lips.length; i++) {
      const lip = this.course.lips[i];
      if (prevS < lip.sLip && r.s >= lip.sLip) {
        if (Math.abs(r.u - lip.uCenter) <= lip.halfW + 1.2) {
          r.vs = Math.max(r.vs, lip.minVs);
          const perfected = r.popBuffer > 0 || r.crouchCharge > 0.35;
          const popAdd = perfected ? PHYSICS.lipPopBonus * (0.6 + 0.4 * r.crouchCharge) : 1.2;
          const vyLaunch = (lip.popVy + popAdd) * this.loadout.popBonus;
          this._enterAir(surf.y + 0.25, vyLaunch, perfected ? 'PERFECT POP!' : lip.kind === 'mega' ? 'MEGA LAUNCH!' : '');
          return;
        }
      }
    }

    // 2) Check Chasm Abyss drop-off
    if (surf.isGap) {
      this._enterAir(r.y, Math.max(9.5, r.vs * 0.24), 'CLIFF DROP!');
      return;
    }

    // 3) Check Halfpipe Coping Launch if riding high up a superpipe wall and jumping!
    if (surf.piece && surf.piece.isPipe && Math.abs(r.u) > surf.halfWidth * 0.78 && r.popBuffer > 0) {
      r.vu = -Math.sign(r.u) * 6.5; // Re-enter pipe channel cleanly
      this._enterAir(surf.y + 0.3, 14.8 * this.loadout.popBonus, 'PIPE LAUNCH!');
      return;
    }

    // 4) Manual Ollie / Pop anywhere on snow
    if (r.popBuffer > 0) {
      const ollieVy =
        (PHYSICS.baseOllieVel + r.crouchCharge * (PHYSICS.chargedPopVel - PHYSICS.baseOllieVel)) *
        this.loadout.popBonus;
      // Check immediate nearby rail snap on hop
      this._enterAir(surf.y + 0.2, ollieVy, r.crouchCharge > 0.5 ? 'CHARGED OLLIE' : '');
      return;
    }

    // Follow snow surface
    r.y = surf.y;
    r.vy = 0;

    // Magnetic ride-on rail check for low entry rails
    this._trySnapRail(0.95);
  }

  _enterAir(startY, vy, callout = '') {
    const r = this.rider;
    const ts = this.tricks;
    r.state = 'air';
    r.y = startY;
    r.vy = vy;
    r.popBuffer = 0;
    r.crouch = 0;
    r.butterActive = false;
    r.wingsOpen = false;
    r.wingFuel = PHYSICS.wingMaxSecPerAir * (this.loadout.id === 'emerald_storm' ? 1.18 : 1.0);
    resetAirTrick(ts);
    this._takeoffRingIdx = Math.max(0, this._ring.length - 18);

    if (callout) {
      this.events.push({ type: 'launch', label: callout, vy });
      if (callout === 'PERFECT POP!' || callout === 'PIPE LAUNCH!') {
        ts.adrenaline = Math.min(1.0, ts.adrenaline + 0.06);
      }
    }
  }

  _stepAir(dt, input) {
    const r = this.rider;
    const ts = this.tricks;
    ts.airTime += dt;

    const surfBelow = this.course.surface(r.s, r.u);
    const curHeight = r.y - (surfBelow.isGap ? this.course.spineY(r.s) - 18 : surfBelow.y);
    if (curHeight > ts.airPeakHeight) ts.airPeakHeight = curHeight;

    // Solar Aether-Wings activation & flight (Riders Republic / Steep mid-air switch!)
    const canWing =
      input.wingsHeld &&
      r.wingFuel > 0.05 &&
      !ts.airBreakerId &&
      (r.wingsOpen || curHeight >= PHYSICS.wingMinAirHeight);

    if (canWing) {
      if (!r.wingsOpen) {
        r.wingsOpen = true;
        ts.airUsedWings = true;
        this.events.push({ type: 'wingsOpen' });
      }
      r.wingFuel = Math.max(0, r.wingFuel - dt);
      // Level board & glide fast!
      const targetVs = Math.min(PHYSICS.maxSpeed, Math.max(r.vs, PHYSICS.cruiseSpeed + PHYSICS.wingForwardBoost));
      r.vs += (targetVs - r.vs) * Math.min(1, dt * 3.0);
      r.vu += (input.steerX * (PHYSICS.lateralSpeed * 1.15) - r.vu) * Math.min(1, dt * 6.5);

      // Gentle glide descent + pitch lift control
      const lift = -input.flipY * PHYSICS.wingLiftAccel;
      r.vy += (-GRAVITY * PHYSICS.wingGravityScale + lift) * dt;
      r.vy = Math.max(-16.0, Math.min(14.0, r.vy));

      // Smooth wing attitude
      const targetYaw = r.switchStance ? Math.PI : 0;
      r.yaw += wrapAnglePi(targetYaw - r.yaw) * Math.min(1, dt * 8);
      r.pitch += (Math.max(-0.35, Math.min(0.35, r.vy * 0.025)) - r.pitch) * Math.min(1, dt * 8);
      r.roll += (Math.max(-0.65, Math.min(0.65, -input.steerX * 0.58)) - r.roll) * Math.min(1, dt * 8);
    } else {
      if (r.wingsOpen) {
        r.wingsOpen = false;
        this.events.push({ type: 'wingsClose' });
      }
      // Sky-Slam fast dive if pressing crouch mid-air after wings
      if (input.crouch && ts.airUsedWings && curHeight > 4.0) {
        r.vy = Math.min(r.vy, PHYSICS.wingSlamVel);
      }

      // Ballistic air control
      r.vu += (input.steerX * PHYSICS.airLateralControl - r.vu) * Math.min(1, dt * 2.2);
      r.vy -= GRAVITY * dt;

      // Signature Board-Off BREAKER Stunt!
      const canStartBreaker =
        input.breakerPressed &&
        !ts.airBreakerId &&
        curHeight >= 3.0 &&
        (ts.frenzyTimer > 0 || ts.adrenaline >= PHYSICS.breakerMinMeter);

      if (canStartBreaker) {
        const pickIdx = (ts.totalBreakers + ts.airBreakerLandedCount) % BREAKER_TRICKS.length;
        const bDef = BREAKER_TRICKS[pickIdx];
        ts.airBreakerId = bDef.id;
        ts.airBreakerProgress = 0;
        ts.lastInputActiveSec = ts.airTime;
        this.slowMoTimer = 0.42; // Brief cinematic apex slow-mo!
        this.events.push({ type: 'breakerStart', trick: bDef });
      }

      if (ts.airBreakerId) {
        ts.airBreakerProgress += dt / PHYSICS.breakerHoldSec;
        ts.lastInputActiveSec = ts.airTime;
        if (ts.airBreakerProgress >= 1.0) {
          ts.airBreakerLandedCount += 1;
          // Allow chaining another Breaker on huge mega-airs if tapped again!
          ts.airBreakerProgress = 1.0;
          if (!input.breakerPressed) {
            // Keep id for summary, clear active lock so rider levels out cleanly
            ts._completedBreakerId = ts.airBreakerId;
            ts.airBreakerId = null;
          }
        }
      } else {
        // Spins, Flips & Off-Axis Corks
        const spinning = Math.abs(input.steerX) > 0.12;
        const flipping = Math.abs(input.flipY) > 0.12;
        const rateBoost = (1.0 + 0.22 * r.crouchCharge) * this.loadout.spinBonus;

        if (spinning || flipping) {
          ts.lastInputActiveSec = ts.airTime;
          if (spinning) {
            const dSpin = input.steerX * PHYSICS.spinChargedRate * rateBoost * dt;
            r.yaw += dSpin;
            ts.airSpinRad += dSpin;
          }
          if (flipping) {
            const dFlip = -input.flipY * PHYSICS.flipRate * rateBoost * dt;
            r.pitch += dFlip;
            ts.airFlipRad += dFlip;
          }
          // Diagonal input = stylish off-axis Cork / Rodeo!
          if (spinning && flipping) {
            const dCork = input.steerX * PHYSICS.corkRollRate * dt;
            r.roll += dCork;
            ts.airCorkRad += dCork;
          } else {
            r.roll *= Math.max(0, 1 - dt * 5.0);
          }
        } else {
          // Forgiving SSX Auto-Level when sticks/keys released before landing!
          const snapHalfTurns = Math.round(r.yaw / Math.PI);
          const targetYaw = snapHalfTurns * Math.PI;
          r.yaw += wrapAnglePi(targetYaw - r.yaw) * Math.min(1, dt * PHYSICS.autoLevelRate);

          const snapFullFlips = Math.round(r.pitch / (Math.PI * 2));
          const targetPitch = snapFullFlips * Math.PI * 2 + Math.atan(surfBelow.slopeS) * 0.45;
          r.pitch += (targetPitch - r.pitch) * Math.min(1, dt * PHYSICS.autoLevelRate);
          r.roll *= Math.max(0, 1 - dt * PHYSICS.autoLevelRate);
        }

        // Grabs & Tweaks
        if (input.grabId) {
          ts.lastInputActiveSec = ts.airTime;
          if (ts.airGrabId !== input.grabId) {
            ts.airGrabId = input.grabId;
            ts.airGrabHoldSec = 0;
            if (!ts.airGrabsUsed.includes(input.grabId)) {
              ts.airGrabsUsed.push(input.grabId);
            }
          } else {
            ts.airGrabHoldSec += dt;
            if (ts.airGrabHoldSec >= 0.45 && !ts.airGrabTweaked) {
              ts.airGrabTweaked = true;
              this.events.push({ type: 'tweak' });
            }
          }
        } else {
          ts.airGrabId = null;
          ts.airGrabHoldSec = 0;
        }
      }
    }

    // Integrate air position
    r.s += r.vs * dt;
    r.u += r.vu * dt;
    r.y += r.vy * dt;

    const surf = this.course.surface(r.s, r.u);
    const maxAirU = surf.halfWidth + 2.5;
    if (Math.abs(r.u) > maxAirU) {
      r.u = Math.sign(r.u) * maxAirU;
      r.vu *= -0.3;
    }

    // Check magnetic sky-rail catch while descending!
    if (r.vy <= 2.5 && this._trySnapRail(PHYSICS.railSnapDist)) {
      return;
    }

    // Check snow landing (or chasm void rescue)
    if (!surf.isGap && r.y <= surf.y) {
      this._resolveLanding(surf);
    } else if (surf.isGap && r.y < this.course.spineY(r.s) - 24.0) {
      // Fell deep into chasm void -> quick drone/spirit lift onto far edge with bail penalty
      const piece = surf.piece;
      r.s = (piece && piece.sGap1 ? piece.sGap1 : r.s) + 4.0;
      r.u = 0;
      const safeSurf = this.course.surface(r.s, r.u, true);
      r.y = safeSurf.y;
      this._triggerBail('CHASM WIPEOUT!');
    }
  }

  _resolveLanding(surf) {
    const r = this.rider;
    const ts = this.tricks;
    r.y = surf.y;
    r.vy = 0;
    r.wingsOpen = false;

    if (surf.onSpine) {
      r.u += (r.u >= 0 ? 1 : -1) * 2.5;
    }

    // Restore completed breaker ID for scoring summary if rider released early
    if (!ts.airBreakerId && ts._completedBreakerId && ts.airBreakerLandedCount > 0) {
      ts.airBreakerId = ts._completedBreakerId;
    }
    const midBreaker = ts.airBreakerId && ts.airBreakerProgress < 0.88;
    ts._completedBreakerId = null;

    const yawErr = nearestHalfTurnError(r.yaw);
    const slopePitch = Math.atan(surf.slopeS) * 0.45;
    const pitchErr = Math.abs(wrapAnglePi(r.pitch - slopePitch));
    const rollErr = Math.abs(wrapAnglePi(r.roll));
    const worstErr = Math.max(yawErr, pitchErr, rollErr * 0.8);

    if (ts.airTime > ts.biggestAirSec) ts.biggestAirSec = ts.airTime;

    // Forgiving short-hop rule: tiny hops (<0.36s) never crash and don't spam score
    if (ts.airTime < PHYSICS.minScoreAirSec) {
      r.state = 'ground';
      r.yaw = 0;
      r.pitch = slopePitch;
      r.roll = 0;
      resetAirTrick(ts);
      return;
    }

    // Crash only on genuinely un-leveled flip/sideways landing or unfinished Breaker
    if (midBreaker || worstErr > PHYSICS.cleanAngleRad) {
      this._triggerBail(midBreaker ? 'UNFINISHED BREAKER!' : 'BAD LANDING!');
      return;
    }

    // Determine Regular vs Switch landing
    const halfTurnsLanded = Math.round(r.yaw / Math.PI);
    r.switchStance = Math.abs(halfTurnsLanded) % 2 === 1;
    r.state = 'ground';
    r.yaw = r.switchStance ? Math.PI : 0;
    r.pitch = slopePitch;
    r.roll = r.carveLean;

    // Grade landing: STOMPED! vs CLEAN
    const releasedEarly =
      ts.lastInputActiveSec < 0 || ts.airTime - ts.lastInputActiveSec >= PHYSICS.stompEarlySec;
    const isStomped = worstErr <= PHYSICS.stompAngleRad && releasedEarly;

    const summary = buildAirTrickSummary(ts);
    if (summary.hasTrick) {
      const gradeMult = isStomped ? 1.25 : 1.0;
      const ptsEarned = addComboAction(ts, {
        key: summary.key,
        title: summary.title,
        rawPts: Math.round(summary.rawPts * gradeMult),
        tag: isStomped ? 'STOMPED!' : 'CLEAN',
        color: summary.breakerDef ? summary.breakerDef.color : isStomped ? '#ffb703' : '#7dd3fc',
        addMult: 1 + (summary.breakerDef ? 2 : 0) + (isStomped ? 1 : 0),
      });

      ts.totalTricksLanded += 1;
      ts.totalSpins180 += summary.halfTurns;
      ts.totalFlips += summary.fullFlips;

      if (summary.breakerDef) {
        const bRes = triggerBreakerLetter(ts);
        this.events.push({
          type: 'breakerLetter',
          letterIndex: bRes.litIndex,
          startedFrenzy: bRes.startedFrenzy,
        });
      }

      if (ptsEarned > ts.bestSingleTrick) {
        ts.bestSingleTrick = ptsEarned;
        ts.bestSingleTrickName = summary.title;
        this._captureBestReplay();
      }

      if (isStomped) {
        r.vs = Math.min(PHYSICS.maxSpeed, r.vs + 3.6);
        ts.adrenaline = Math.min(1.0, ts.adrenaline + 0.08);
      }
      this.events.push({
        type: 'land',
        grade: isStomped ? 'STOMPED!' : 'CLEAN',
        points: ptsEarned,
        title: summary.title,
      });
    } else {
      this.events.push({ type: 'land', grade: 'TOUCHDOWN', points: 0, title: '' });
    }

    resetAirTrick(ts);
  }

  _trySnapRail(snapRadius) {
    const r = this.rider;
    const ts = this.tricks;
    for (let i = 0; i < this.course.rails.length; i++) {
      const rail = this.course.rails[i];
      if (rail.id === r.railCooldownId) continue;
      if (r.s < rail.s0 || r.s > rail.s1 - 4.0) continue;

      const rp = this.course.railPos(rail, r.s);
      const du = Math.abs(r.u - rp.u);
      const dy = r.y - rp.y;
      if (du <= snapRadius && dy >= -1.2 && dy <= PHYSICS.railSnapHeight) {
        // Bank any pending air trick right into the rail combo!
        if (r.state === 'air' && ts.airTime >= PHYSICS.minScoreAirSec) {
          const summary = buildAirTrickSummary(ts);
          if (summary.hasTrick) {
            addComboAction(ts, {
              key: summary.key,
              title: summary.title,
              rawPts: summary.rawPts,
              tag: 'TO RAIL',
              color: '#ffb703',
              addMult: 1,
            });
          }
          resetAirTrick(ts);
        }

        const wasTransfer = ts.railTransfers > 0 || r.railCooldownTimer > 0;
        r.state = 'rail';
        r.activeRail = rail;
        r.u = rp.u;
        r.y = rp.y;
        r.vy = 0;
        r.vu = 0;
        r.wingsOpen = false;
        r.vs = Math.max(r.vs, PHYSICS.railMinSpeed) + PHYSICS.railSpeedBoost;
        ts.railDist = 0;
        ts.totalRails += 1;

        const gDef = currentGrindDef(ts);
        addComboAction(ts, {
          key: `rail_${gDef.id}`,
          title: wasTransfer ? `RAIL GAP -> ${gDef.name}` : gDef.name,
          rawPts: wasTransfer ? 1150 : 620,
          tag: wasTransfer ? 'GAP!' : 'GRIND',
          color: rail.color || '#38bdf8',
          addMult: wasTransfer ? 2 : 1,
        });
        this.events.push({ type: 'railLock', transfer: wasTransfer, grind: gDef.name });
        return true;
      }
    }
    return false;
  }

  _stepRail(dt, input) {
    const r = this.rider;
    const ts = this.tricks;
    const rail = r.activeRail;
    if (!rail || r.s >= rail.s1) {
      // Launch cleanly off end of rail!
      r.railCooldownId = rail ? rail.id : -1;
      r.railCooldownTimer = 0.35;
      r.activeRail = null;
      this._enterAir(r.y + 0.15, 9.2, 'RAIL DISMOUNT');
      return;
    }

    // Tap grab on rail switches grind style (50-50 -> Boardslide -> Crooked -> Nosegrind)!
    if (input.grabId && !r._railGrabHeld) {
      r._railGrabHeld = true;
      ts.railGrindIdx = (ts.railGrindIdx + 1) % GRIND_TYPES.length;
      const gDef = currentGrindDef(ts);
      addComboAction(ts, {
        key: `switch_${gDef.id}`,
        title: gDef.name,
        rawPts: 520,
        tag: 'SWITCH',
        color: '#ffb703',
        addMult: 1,
      });
      this.events.push({ type: 'grindSwitch', grind: gDef.name });
    } else if (!input.grabId) {
      r._railGrabHeld = false;
    }

    // Sideways Rail-Gap Transfer or Jump Off!
    const hopDir = input.railHopDir || (input.jumpPressed && Math.abs(input.steerX) > 0.25 ? Math.sign(input.steerX) : 0);
    if (hopDir !== 0 || input.jumpPressed) {
      r.railCooldownId = rail.id;
      r.railCooldownTimer = 0.45;
      r.activeRail = null;
      r.vu = hopDir * PHYSICS.railHopLateralVel;
      if (hopDir !== 0) ts.railTransfers += 1;
      this._enterAir(r.y + 0.25, PHYSICS.railHopUpVel, hopDir !== 0 ? 'RAIL TRANSFER!' : '');
      return;
    }

    // Ride rail spline
    const targetVs = Math.max(r.vs, PHYSICS.cruiseSpeed + (r.boosting ? 12.0 : 3.0));
    r.vs += (targetVs - r.vs) * Math.min(1, dt * 4.0);
    r.s += r.vs * dt;
    ts.railDist += r.vs * dt;
    ts.comboTimer = PHYSICS.comboTimeoutSec;
    ts.comboPoints += Math.round(currentGrindDef(ts).ratePts * dt);
    ts.adrenaline = Math.min(1.0, ts.adrenaline + 0.11 * dt);

    const rp = this.course.railPos(rail, r.s);
    r.u = rp.u;
    r.y = rp.y + 0.19;

    const gDef = currentGrindDef(ts);
    r.yaw += wrapAnglePi(gDef.yawOffset - r.yaw) * Math.min(1, dt * 14);
    r.pitch += (gDef.pitchOffset - r.pitch) * Math.min(1, dt * 14);
    r.roll = Math.sin(this.time * 9.0) * 0.08;
  }

  _triggerBail(reason = 'WIPEOUT!') {
    const r = this.rider;
    const ts = this.tricks;
    dropComboOnBail(ts);
    r.state = 'bail';
    r.bailTimer = 0;
    r.canReshred = false;
    r.activeRail = null;
    r.wingsOpen = false;
    r.vs = Math.max(16.0, r.vs * PHYSICS.bailSpeedKeep);
    r.vu *= 0.25;
    pushTrickPill(ts, {
      title: reason,
      pts: 0,
      tag: 'TAP JUMP TO RESHRED!',
      color: '#ff2b6a',
    });
    this.events.push({ type: 'bail', reason });
  }

  _stepBail(dt, input) {
    const r = this.rider;
    r.bailTimer += dt;
    if (r.bailTimer >= PHYSICS.reshredMinSec) {
      r.canReshred = true;
    }

    // Instant "RESHRED SNAP!" recovery on Jump/Space/Touch tap!
    if (r.canReshred && input.jumpPressed) {
      r.state = 'ground';
      r.vs = Math.max(PHYSICS.cruiseSpeed * PHYSICS.reshredSpeedKeep, r.vs * 1.35);
      r.yaw = 0;
      r.pitch = 0;
      r.roll = 0;
      r.invulnTimer = 1.4;
      pushTrickPill(this.tricks, {
        title: 'RESHRED SNAP!',
        pts: 250,
        tag: 'RECOVERED',
        color: '#06d6a0',
      });
      this.score += 250;
      this.events.push({ type: 'reshred' });
      return;
    }

    r.s += r.vs * dt;
    const surf = this.course.surface(r.s, r.u, true);
    r.y = surf.y;
    r.pitch += 9.5 * dt;
    r.roll += 6.2 * dt;

    if (r.bailTimer >= PHYSICS.bailDurationSec) {
      r.state = 'ground';
      r.vs = Math.max(PHYSICS.baseMinSpeed + 4, r.vs);
      r.yaw = 0;
      r.pitch = 0;
      r.roll = 0;
      r.invulnTimer = 1.2;
    }
  }

  _checkWorldInteractions() {
    const r = this.rider;
    const ts = this.tricks;

    // 1. Solar Shards
    for (let i = 0; i < this.course.shards.length; i++) {
      const sh = this.course.shards[i];
      if (sh.taken) continue;
      if (Math.abs(sh.s - r.s) > 2.8) continue;
      if (Math.abs(sh.u - r.u) > 2.6) continue;
      const surf = this.course.surface(sh.s, sh.u, true);
      const sy = surf.y + sh.hOffset;
      if (Math.abs(sy - r.y) <= 3.0) {
        sh.taken = true;
        this.score += 150;
        ts.adrenaline = Math.min(1.0, ts.adrenaline + PHYSICS.shardMeterGain);
        if (ts.comboPoints > 0) ts.comboTimer = Math.min(PHYSICS.comboTimeoutSec, ts.comboTimer + 0.35);
        this.events.push({ type: 'shard' });
      }
    }

    // 2. Boost Chevron Pads
    for (let i = 0; i < this.course.pads.length; i++) {
      const pad = this.course.pads[i];
      if (pad._hitTick && this.tick - pad._hitTick < 45) continue;
      if (Math.abs(pad.s - r.s) < 3.2 && Math.abs(pad.u - r.u) < pad.width * 0.65 && r.heightAboveSnow < 2.2) {
        pad._hitTick = this.tick;
        r.vs = Math.min(PHYSICS.maxSpeed, Math.max(r.vs + 7.5, 48.0));
        ts.adrenaline = Math.min(1.0, ts.adrenaline + 0.12);
        this.events.push({ type: 'boostPad' });
      }
    }

    // 3. Thermal Geyser Vents (blast rider skyward!)
    for (let i = 0; i < this.course.geysers.length; i++) {
      const g = this.course.geysers[i];
      if (g._hitTick && this.tick - g._hitTick < 60) continue;
      if (Math.abs(g.s - r.s) < g.radius && Math.abs(g.u - r.u) < g.radius && r.heightAboveSnow < 4.5) {
        g._hitTick = this.tick;
        this._enterAir(r.y + 0.5, g.boostVy, 'THERMAL GEYSER!');
        addComboAction(ts, {
          key: 'thermal_geyser',
          title: 'Thermal Geyser Boost',
          rawPts: 800,
          tag: 'UPDRAFT',
          color: '#fb8500',
          addMult: 1,
        });
      }
    }

    // 4. Celestial Sky-Hoops (high-altitude rings!)
    for (let i = 0; i < this.course.hoops.length; i++) {
      const hp = this.course.hoops[i];
      if (hp.triggered) continue;
      if (Math.abs(hp.s - r.s) > 3.6) continue;
      const surf = this.course.surface(hp.s, hp.u, true);
      const hy = this.course.spineY(hp.s) + hp.hOffset;
      const dist2D = Math.hypot(hp.u - r.u, hy - r.y);
      if (dist2D <= hp.radius + 1.4) {
        hp.triggered = true;
        ts.airHoopsHit += 1;
        ts.totalHoops += 1;
        r.vs = Math.min(PHYSICS.maxSpeed, r.vs + 5.5);
        r.vy = Math.max(r.vy + 4.5, 6.5);
        r.wingFuel = PHYSICS.wingMaxSecPerAir;
        ts.adrenaline = Math.min(1.0, ts.adrenaline + 0.25);
        addComboAction(ts, {
          key: 'sky_hoop',
          title: 'Celestial Sky-Hoop',
          rawPts: 1850,
          tag: 'RING BURST!',
          color: '#ffb703',
          addMult: 2,
        });
        this.events.push({ type: 'skyHoop', s: hp.s, u: hp.u, y: hy });
      }
    }

    // 5. Hazard Crimson Spires (Danger #ff2b6a)
    if (r.state !== 'bail' && r.invulnTimer <= 0) {
      for (let i = 0; i < this.course.obstacles.length; i++) {
        const ob = this.course.obstacles[i];
        if (Math.abs(ob.s - r.s) > ob.radius + 0.9) continue;
        if (Math.abs(ob.u - r.u) > ob.radius + 0.75) continue;
        const surf = this.course.surface(ob.s, ob.u, true);
        if (r.y < surf.y + ob.height - 0.35) {
          this._triggerBail('SHATTERED ON HAZARD SPIRE!');
          break;
        }
      }
    }
  }

  _recordReplaySnap() {
    const r = this.rider;
    const ts = this.tricks;
    this._ring.push({
      s: r.s,
      u: r.u,
      y: r.y,
      yaw: r.yaw,
      pitch: r.pitch,
      roll: r.roll,
      state: r.state,
      grabId: ts.airGrabId,
      tweaked: ts.airGrabTweaked,
      breakerId: ts.airBreakerId,
      breakerProg: ts.airBreakerProgress,
      wingsOpen: r.wingsOpen,
      boosting: r.boosting,
    });
    if (this._ring.length > 420) {
      this._ring.shift();
      this._takeoffRingIdx = Math.max(0, this._takeoffRingIdx - 1);
    }
  }

  _captureBestReplay() {
    const frames = this._ring.slice(this._takeoffRingIdx);
    if (frames.length < 12) return;
    this.bestReplay = {
      trickName: this.tricks.bestSingleTrickName,
      points: this.tricks.bestSingleTrick,
      minS: frames[0].s,
      maxS: frames[frames.length - 1].s,
      frames: frames.map((f) => ({ ...f })),
    };
  }

  // Convenience HUD snapshot getter
  hudState() {
    const r = this.rider;
    const ts = this.tricks;
    const realmInfo = this.course.realmAt(r.s);
    const airSum = r.state === 'air' ? buildAirTrickSummary(ts) : null;
    const liveAirPts = airSum && airSum.hasTrick ? airSum.rawPts : 0;
    return {
      score: this.score,
      comboPoints: ts.comboPoints,
      liveAirPts,
      comboMult: ts.comboMult,
      comboTimerRatio: Math.max(0, ts.comboTimer / PHYSICS.comboTimeoutSec),
      liveTrick: liveAirLabel(ts),
      speedKmh: Math.round(r.vs * PHYSICS.kmhScale),
      distanceM: Math.round(this.distance),
      adrenaline: ts.adrenaline,
      coilsFilled: Math.floor(ts.adrenaline * PHYSICS.coilCount + 1e-5),
      lettersLit: ts.lettersLit,
      frenzyTimer: ts.frenzyTimer,
      eclipseGap: Math.max(0, Math.round(this.eclipseGap)),
      eclipseDanger: this.eclipseGap < 42,
      packRank: this.packRank,
      packTotal: this.packTotal,
      drafting: r.drafting,
      wingsOpen: r.wingsOpen,
      canOpenWings:
        r.state === 'air' &&
        !ts.airBreakerId &&
        r.wingFuel > 0.1 &&
        r.heightAboveSnow >= PHYSICS.wingMinAirHeight,
      canBreaker:
        r.state === 'air' &&
        !ts.airBreakerId &&
        r.heightAboveSnow >= 3.0 &&
        (ts.frenzyTimer > 0 || ts.adrenaline >= PHYSICS.breakerMinMeter),
      inBail: r.state === 'bail',
      canReshred: r.state === 'bail' && r.canReshred,
      realmName: realmInfo.current.name,
      realmSubtitle: realmInfo.current.subtitle,
      realmAccent: realmInfo.current.accentHex,
      feedPills: ts.feedPills,
    };
  }
}

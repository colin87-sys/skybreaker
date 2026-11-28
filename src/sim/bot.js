// Multi-skill autonomous bot rider driving the exact same input struct as human players.
// Used for automated balance verification, jump-landing audits, and staging screenshots.

import { GRABS, PHYSICS } from './constants.js';

export function createBot(skill = 2) {
  // skill: 0 = passive coaster, 1 = casual, 2 = skilled, 3 = pro skybreaker
  let grabCycle = 0;
  return {
    skill,
    nextInput(game) {
      const r = game.rider;
      const ts = game.tricks;
      const inp = {
        steerX: 0,
        flipY: 0,
        crouch: false,
        jumpPressed: false,
        butter: false,
        grabId: null,
        breakerPressed: false,
        wingsHeld: false,
        boostHeld: false,
        railHopDir: 0,
      };

      if (skill === 0) return inp;

      // Instant Reshred recovery if bailed!
      if (r.state === 'bail') {
        if (r.canReshred && skill >= 1) inp.jumpPressed = true;
        return inp;
      }

      // Predict snow / obstacles / lips / hoops ahead
      const lookS = r.s + Math.max(18, r.vs * 0.55);
      const surfNow = game.course.surface(r.s, r.u);

      // Avoid obstacles ahead
      let targetU = 0;
      const piece = surfNow.piece;
      if (piece && piece.fork) {
        // Skill 3 takes Left High Trick Line; Skill 2 alternates
        targetU = skill >= 3 ? -10.0 : 9.8;
      }

      // Aim toward upcoming lip or rail or hoop
      for (let i = 0; i < game.course.lips.length; i++) {
        const l = game.course.lips[i];
        if (l.sLip > r.s + 2 && l.sLip < r.s + 36) {
          targetU = l.uCenter;
          if (l.sLip - r.s < 16) inp.crouch = true;
          if (l.sLip - r.s < 4.5 && r.popBuffer <= 0) inp.jumpPressed = true;
          break;
        }
      }

      // Dodge crimson obstacles
      for (let i = 0; i < game.course.obstacles.length; i++) {
        const ob = game.course.obstacles[i];
        const ds = ob.s - r.s;
        if (ds > 0 && ds < 28 && Math.abs(ob.u - r.u) < ob.radius + 2.6) {
          targetU = ob.u >= 0 ? ob.u - 5.5 : ob.u + 5.5;
        }
      }

      if (r.state === 'ground') {
        const errU = targetU - r.u;
        inp.steerX = Math.max(-1, Math.min(1, errU * 0.16));

        // Use boost when adrenaline is healthy or Eclipse Surge closes in
        if (skill >= 2 && (ts.adrenaline > 0.55 || game.eclipseGap < 58 || ts.frenzyTimer > 0)) {
          inp.boostHeld = true;
        }

        // Bridge combos with snow butter when safe & no immediate lip
        if (skill >= 3 && ts.comboPoints > 0 && ts.comboTimer < 1.1 && !inp.crouch) {
          inp.butter = true;
          inp.steerX = 0.85;
        }
      } else if (r.state === 'air') {
        // Check if there is a Celestial Sky-Hoop ahead to fly through with Aether-Wings!
        let hoopAhead = null;
        if (skill >= 2) {
          for (let i = 0; i < game.course.hoops.length; i++) {
            const hp = game.course.hoops[i];
            if (!hp.triggered && hp.s > r.s - 1 && hp.s < r.s + 42) {
              hoopAhead = hp;
              break;
            }
          }
        }

        if (hoopAhead && r.heightAboveSnow >= PHYSICS.wingMinAirHeight && !ts.airBreakerId) {
          inp.wingsHeld = true;
          inp.steerX = Math.max(-1, Math.min(1, (hoopAhead.u - r.u) * 0.18));
          const hy = game.course.spineY(hoopAhead.s) + hoopAhead.hOffset;
          inp.flipY = hy > r.y + 1.0 ? -0.75 : hy < r.y - 1.5 ? 0.45 : -0.15;
          return inp;
        }

        // Estimate remaining flight time to landing so we stop spinning cleanly for STOMPED!
        const estGroundY = surfNow.isGap ? game.course.spineY(r.s + 25) - 8 : surfNow.y;
        const hRem = Math.max(0, r.y - estGroundY);
        // Solve 0.5*g*t^2 - vy*t - hRem = 0
        const disc = r.vy * r.vy + 2 * 24.5 * hRem;
        const tLeft = (r.vy + Math.sqrt(Math.max(0, disc))) / 24.5;

        // Trigger Signature BREAKER Stunt on big airs when charged!
        if (
          skill >= 2 &&
          tLeft > 1.25 &&
          !ts.airBreakerId &&
          ts.airBreakerLandedCount === 0 &&
          (ts.frenzyTimer > 0 || ts.adrenaline >= PHYSICS.breakerMinMeter)
        ) {
          inp.breakerPressed = true;
          return inp;
        }

        const safeMargin = skill >= 3 ? 0.34 : 0.46;
        if (tLeft > safeMargin && !ts.airBreakerId) {
          inp.steerX = skill >= 2 ? 1.0 : 0.75;
          if (skill >= 2 && tLeft > 0.78) {
            inp.flipY = skill >= 3 ? 0.85 : 1.0; // Cork for skill 3, clean backflip for skill 2
          }
          const gIdx = (grabCycle + Math.floor(game.distance * 0.03)) % GRABS.length;
          inp.grabId = GRABS[gIdx].id;
        } else {
          // Release sticks to let SSX Auto-Level lock in STOMPED!
          grabCycle += 1;
        }
      } else if (r.state === 'rail') {
        if (skill >= 2 && ts.frenzyTimer > 0) inp.boostHeld = true;
        // Periodically hop-transfer to parallel rails in skill 3!
        if (skill >= 3 && r.activeRail && r.s - r.activeRail.s0 > 26 && r.activeRail.s1 - r.s > 28 && ts.railTransfers < 1) {
          const dir = r.u <= 0 ? 1 : -1;
          inp.railHopDir = dir;
          inp.jumpPressed = true;
        }
      }

      return inp;
    },
  };
}

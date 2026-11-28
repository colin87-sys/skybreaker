import assert from 'node:assert/strict';
import test from 'node:test';
import { createBot } from '../src/sim/bot.js';
import { BREAKER_WORD, PHYSICS } from '../src/sim/constants.js';
import { SkybreakerGame } from '../src/sim/game.js';

test('1. Deterministic 60 Hz simulation reproduces bit-identical runs', () => {
  const runOnce = () => {
    const g = new SkybreakerGame({ seed: 2026 });
    const bot = createBot(3);
    for (let i = 0; i < 60 * 45; i++) {
      g.step(bot.nextInput(g));
    }
    return {
      s: g.rider.s,
      u: g.rider.u,
      y: g.rider.y,
      score: g.score,
      totalScore: g.score + g.tricks.comboPoints * g.tricks.comboMult,
      adrenaline: g.tricks.adrenaline,
      bestTrick: g.tricks.bestSingleTrick,
    };
  };

  const a = runOnce();
  const b = runOnce();
  assert.deepEqual(a, b);
  assert.ok(a.s > 1500, `Expected rider to cover >1500m in 45s, got ${a.s}`);
  assert.ok(a.totalScore > 25000, `Expected pro bot total score >25k in 45s, got ${a.totalScore}`);
});

test('2. Every chasm mega-launch clears the abyss cleanly even without wings or pop', () => {
  for (const seed of [101, 202, 303, 404]) {
    const g = new SkybreakerGame({ seed, mode: 'zen' });
    g.course.ensureAhead(3600);
    const chasms = g.course.pieces.filter((p) => p.type === 'chasm_wings');
    assert.ok(chasms.length >= 2, 'Expected multiple chasm_wings pieces across 3600m');

    for (const ch of chasms) {
      g.reset(seed);
      g.mode = 'zen';
      g.course.ensureAhead(ch.s1 + 100);
      g.rider.s = ch.s0 + 5;
      g.rider.u = 0;
      g.rider.y = g.course.surface(g.rider.s, 0, true).y;
      g.rider.vs = PHYSICS.cruiseSpeed;
      g.rider.state = 'ground';

      let launched = false;
      let landedClean = false;
      for (let t = 0; t < 360; t++) {
        g.step({}); // Zero player input: passive coast over mega-lip!
        if (g.rider.state === 'air') launched = true;
        if (launched && g.rider.state === 'ground' && g.rider.s > ch.sGap1) {
          landedClean = true;
          break;
        }
        assert.notEqual(
          g.rider.state,
          'bail',
          `Passive chasm jump bailed on seed ${seed} at s=${g.rider.s.toFixed(1)}`
        );
      }
      assert.ok(launched && landedClean, `Chasm at s=${ch.s0} must launch and land cleanly past sGap1=${ch.sGap1}`);
    }
  }
});

test('3. Tricks: Spins, Corks, Tweaked Grabs, Freshness bonus, and BREAKER Frenzy work', () => {
  const g = new SkybreakerGame({ seed: 777, mode: 'zen' });
  // Place rider high in air with full adrenaline
  g.rider.state = 'air';
  g.rider.s = 95;
  g.rider.u = 0;
  g.rider.y = g.course.surface(95, 0, true).y + 26;
  g.rider.vy = 8.0;
  g.tricks.adrenaline = 1.0;

  // Trigger a BREAKER signature stunt!
  g.step({ breakerPressed: true });
  assert.ok(g.tricks.airBreakerId, 'Expected BREAKER stunt to start');

  // Hold until stunt finishes, then release so auto-level stomps the landing!
  let landed = false;
  for (let i = 0; i < 240; i++) {
    const holdBreaker = i < 60;
    const evs = g.step({ breakerPressed: holdBreaker });
    if (evs.some((e) => e.type === 'land')) {
      landed = true;
      break;
    }
  }
  assert.ok(landed, 'Expected rider to land from big air');
  assert.equal(g.tricks.lettersLit, 1, 'Expected 1 B-R-E-A-K-E-R letter lit after landing Breaker stunt');
  assert.ok(g.tricks.bestSingleTrick >= 3000, `Expected high Breaker score, got ${g.tricks.bestSingleTrick}`);
  assert.ok(g.bestReplay && g.bestReplay.frames.length >= 12, 'Expected Best-Trick replay to be recorded');

  // Lighting remaining letters triggers SOLAR SKYBREAKER FRENZY!
  g.tricks.lettersLit = BREAKER_WORD.length - 1;
  g.rider.state = 'air';
  g.rider.y = g.course.surface(g.rider.s, 0, true).y + 26;
  g.rider.vy = 8.0;
  g.step({ breakerPressed: true });
  for (let i = 0; i < 240; i++) {
    const evs = g.step({ breakerPressed: false });
    if (evs.some((e) => e.type === 'land')) break;
  }
  assert.ok(g.tricks.frenzyTimer > 10, 'Expected SOLAR SKYBREAKER FRENZY timer to activate');
});

test('4. Solar Aether-Wings deploy in high air and collect Celestial Sky-Hoops', () => {
  const g = new SkybreakerGame({ seed: 101, mode: 'zen' });
  g.course.ensureAhead(2400);
  const ch = g.course.pieces.find((p) => p.type === 'chasm_wings');
  assert.ok(ch, 'Found chasm_wings piece');

  const bot = createBot(3);
  g.rider.s = ch.s0 + 8;
  g.rider.u = 0;
  g.rider.y = g.course.surface(g.rider.s, 0, true).y;
  g.rider.vs = 44;

  let usedWings = false;
  let hoopsHit = 0;
  for (let i = 0; i < 300; i++) {
    const evs = g.step(bot.nextInput(g));
    if (g.rider.wingsOpen) usedWings = true;
    for (const e of evs) {
      if (e.type === 'skyHoop') hoopsHit += 1;
    }
  }
  assert.ok(usedWings, 'Expected bot to deploy Aether-Wings over chasm');
  assert.ok(hoopsHit >= 1, `Expected bot to thread at least 1 Celestial Sky-Hoop, hit ${hoopsHit}`);
});

test('5. Bail & instant Reshred Snap recovery work cleanly', () => {
  const g = new SkybreakerGame({ seed: 42, mode: 'zen' });
  // Force upside-down landing
  g.rider.state = 'air';
  g.tricks.airTime = 1.2;
  g.rider.y = g.course.surface(g.rider.s, 0, true).y + 0.2;
  g.rider.vy = -12;
  g.rider.pitch = Math.PI; // Upside down!

  for (let k = 0; k < 20 && g.rider.state === 'air'; k++) {
    g.step({ flipY: 1 });
  }
  assert.equal(g.rider.state, 'bail', 'Expected upside-down landing to trigger bail');

  for (let i = 0; i < 18; i++) g.step({});
  assert.ok(g.rider.canReshred, 'Expected Reshred window to open after 0.22s');

  const evs = g.step({ jumpPressed: true });
  assert.equal(g.rider.state, 'ground', 'Expected Reshred tap to snap rider back onto board');
  assert.ok(evs.some((e) => e.type === 'reshred'), 'Expected reshred event');
});

test('6. Skill separation: Pro bot decisively outscores and outruns Passive & Casual bots', () => {
  const simulate = (skill) => {
    const g = new SkybreakerGame({ seed: 909 });
    const bot = createBot(skill);
    for (let t = 0; t < 60 * 90 && !g.gameOver; t++) {
      g.step(bot.nextInput(g));
    }
    return { score: g.score + g.tricks.comboPoints * g.tricks.comboMult, dist: g.distance, time: g.time };
  };

  const passive = simulate(0);
  const casual = simulate(1);
  const pro = simulate(3);

  assert.ok(passive.time < 55, `Passive rider should be caught by Eclipse Surge (<55s), lasted ${passive.time.toFixed(1)}s`);
  assert.ok(pro.dist > passive.dist * 1.4, `Pro distance (${pro.dist.toFixed(0)}m) should beat passive (${passive.dist.toFixed(0)}m)`);
  assert.ok(pro.score > casual.score * 2.5, `Pro score (${pro.score}) should beat casual (${casual.score}) by >2.5x`);
});

// SKYBREAKER — Main 60 Hz Loop, Three.js Scene Orchestrator, Rivals & Live Best-Trick Orbit Replay.

import * as THREE from '../vendor/three.module.min.js';
import { createBot } from './sim/bot.js';
import { DT, RIDER_LOADOUTS } from './sim/constants.js';
import { SkybreakerGame } from './sim/game.js';
import { ChaseCamera } from './render/camera.js';
import { FxRenderer } from './render/fx.js';
import { createRiderActor, updateRiderActor } from './render/riderMesh.js';
import { WorldRenderer } from './render/world.js';
import { ProceduralAudio } from './ui/audio.js';
import { HudController } from './ui/hud.js';
import { InputController } from './ui/input.js';

const params = new URLSearchParams(window.location.search);
const initialSeed = Number(params.get('seed')) || 2026;
const autoBotSkill = params.has('bot') ? Number(params.get('bot')) : null;

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / Math.max(1, window.innerHeight), 0.35, 1200);
const chaseCam = new ChaseCamera(camera);

const world = new WorldRenderer(scene, 'high');
const fx = new FxRenderer(scene);
const audio = new ProceduralAudio();

let game = new SkybreakerGame({ seed: initialSeed, loadoutId: 'sol_valkyrie', mode: 'endless' });
let appState = 'title'; // 'title' | 'playing' | 'results'
let botDriver = autoBotSkill !== null ? createBot(autoBotSkill) : null;

// Player Actor + Rival Actors
let playerActor = null;
let rivalActors = [];

function rebuildActors() {
  if (playerActor) {
    scene.remove(playerActor.root);
    scene.remove(playerActor.shadowGroup);
  }
  for (const ra of rivalActors) {
    scene.remove(ra.root);
    scene.remove(ra.shadowGroup);
  }
  rivalActors = [];

  playerActor = createRiderActor(game.loadout, false);
  scene.add(playerActor.root);
  scene.add(playerActor.shadowGroup);

  for (const rv of game.rivals) {
    const rActor = createRiderActor(
      {
        jacketHex: rv.jacketHex,
        pantsHex: 0x0f172a,
        boardTopHex: rv.boardHex,
        boardGlowHex: rv.jacketHex,
      },
      true
    );
    scene.add(rActor.root);
    scene.add(rActor.shadowGroup);
    rivalActors.push(rActor);
  }
}

rebuildActors();

const input = new InputController(canvas, () => audio.unlock());

function setRendererPixelRatio(quality) {
  const maxDpr = quality === 'fast' ? 1.0 : 1.75;
  renderer.setPixelRatio(Math.min(maxDpr, window.devicePixelRatio || 1));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
}
setRendererPixelRatio('high');

const hud = new HudController({
  inputCtrl: input,
  onStartRun: (mode, loadoutId) => startRun(mode, loadoutId),
  onSelectLoadout: (loadoutId) => {
    game.loadout = RIDER_LOADOUTS.find((l) => l.id === loadoutId) || RIDER_LOADOUTS[0];
    rebuildActors();
  },
  onToggleAudio: (muted) => audio.setMuted(muted),
  onChangeQuality: (q) => {
    world.setQuality(q);
    setRendererPixelRatio(q);
  },
});

window.addEventListener('resize', () => {
  setRendererPixelRatio(hud.quality);
});

// Quick Space / Enter start on Title or Results screen
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Space' || e.code === 'Enter') && document.getElementById('guide-modal').classList.contains('hidden')) {
    if (appState === 'title' || appState === 'results') {
      e.preventDefault();
      startRun(hud.selectedMode, hud.selectedLoadoutId);
    }
  }
});

let runCounter = 0;
function startRun(mode = 'endless', loadoutId = 'sol_valkyrie', forcedSeed = null) {
  audio.unlock();
  const nextSeed = forcedSeed !== null ? forcedSeed : initialSeed + runCounter * 7919;
  runCounter += 1;

  game.mode = mode;
  game.reset(nextSeed, loadoutId);
  world.reset();
  fx.reset();
  rebuildActors();

  appState = 'playing';
  hud.showInRun();
}

// Auto-start if ?autostart=1 or ?bot= is passed
if (params.get('autostart') === '1' || autoBotSkill !== null) {
  startRun(params.get('mode') || 'endless', params.get('loadout') || 'sol_valkyrie', initialSeed);
} else {
  hud.showTitle();
}

// Sync 3D scene actors to current simulation state (zero per-frame allocations!)
const _riderW = { x: 0, y: 0, z: 0 };
const _shadowW = { x: 0, y: 0, z: 0 };
const _rivalW = { x: 0, y: 0, z: 0 };

function syncSceneFromGame(timeSec, dt) {
  world.update(game, timeSec);

  const course = game.course;

  if (appState === 'results' && game.bestReplay && game.bestReplay.frames.length > 2) {
    // Play continuous looping 3D Best-Trick Orbit Replay behind Results!
    const frames = game.bestReplay.frames;
    const fIdx = Math.floor((timeSec * 36) % frames.length);
    const f = frames[fIdx];

    course.toWorld(f.s, f.u, f.y, _riderW);
    playerActor.root.position.set(_riderW.x, _riderW.y, _riderW.z);

    const gSurf = course.surface(f.s, f.u, true);
    course.toWorld(f.s, f.u, gSurf.y + 0.08, _shadowW);
    playerActor.shadowGroup.position.set(_shadowW.x, _shadowW.y, _shadowW.z);

    const heading = Math.atan(course.centerSlopeX(f.s));
    updateRiderActor(
      playerActor,
      f,
      { grabId: f.grabId, tweaked: f.tweaked, breakerId: f.breakerId, breakerProg: f.breakerProg },
      timeSec,
      heading
    );
    chaseCam.updateReplayOrbit(course, f, timeSec);
    return;
  }

  // Standard Play or Title Vista
  const r = game.rider;
  course.toWorld(r.s, r.u, r.y, _riderW);
  playerActor.root.position.set(_riderW.x, _riderW.y, _riderW.z);

  // Soft Shredders-style Ground Shadow + Stomp Alignment Ring!
  course.toWorld(r.s, r.u, r.groundShadowY + 0.06, _shadowW);
  playerActor.shadowGroup.position.set(_shadowW.x, _shadowW.y, _shadowW.z);
  const hScale = Math.max(0.35, 1 - r.heightAboveSnow * 0.045);
  playerActor.shadowDisc.scale.setScalar(hScale);
  playerActor.shadowDisc.material.opacity = Math.max(0.10, 0.72 - r.heightAboveSnow * 0.09);

  if (playerActor.stompRing) {
    if (r.state === 'air' && r.heightAboveSnow > 1.2) {
      playerActor.stompRing.material.opacity = 0.55;
      const pulse = 1.0 + Math.sin(timeSec * 12) * 0.08;
      playerActor.stompRing.scale.setScalar(pulse);
    } else {
      playerActor.stompRing.material.opacity = 0.0;
    }
  }

  const heading = Math.atan(course.centerSlopeX(r.s));
  updateRiderActor(
    playerActor,
    r,
    {
      grabId: game.tricks.airGrabId,
      tweaked: game.tricks.airGrabTweaked,
      breakerId: game.tricks.airBreakerId,
      breakerProg: game.tricks.airBreakerProgress,
    },
    timeSec,
    heading
  );

  // Sync 8 Festival Pack Rivals
  for (let i = 0; i < game.rivals.length; i++) {
    const rv = game.rivals[i];
    const ra = rivalActors[i];
    if (!ra) continue;
    const vis = Math.abs(rv.s - r.s) < 160;
    ra.root.visible = vis;
    ra.shadowGroup.visible = vis;
    if (!vis) continue;

    course.toWorld(rv.s, rv.u, rv.y, _rivalW);
    ra.root.position.set(_rivalW.x, _rivalW.y, _rivalW.z);
    const rvSurf = course.surface(rv.s, rv.u, true);
    course.toWorld(rv.s, rv.u, rvSurf.y + 0.08, _shadowW);
    ra.shadowGroup.position.set(_shadowW.x, _shadowW.y, _shadowW.z);

    const rvHead = Math.atan(course.centerSlopeX(rv.s));
    updateRiderActor(
      ra,
      {
        yaw: rv.spinYaw,
        pitch: 0,
        roll: rv.roll,
        crouch: rv.grounded ? 0.12 : 0.25,
        state: rv.grounded ? 'ground' : 'air',
      },
      null,
      timeSec + i,
      rvHead
    );
  }

  if (appState === 'title') {
    chaseCam.updateTitleFlyover(game, timeSec);
  } else {
    const isPortrait = window.innerHeight > window.innerWidth * 1.05;
    chaseCam.update(game, dt, isPortrait);
    fx.update(game, _riderW, dt, timeSec);
  }
}

// Fixed 60 Hz accumulator + FPS / Draw-Call telemetry
let lastNow = performance.now();
let accumulator = 0;
let fpsFrames = 0;
let fpsTimer = 0;
const perfStats = { fps: 60, draws: 0 };

function handleSimEvents(evs) {
  for (let i = 0; i < evs.length; i++) {
    const ev = evs[i];
    audio.playEvent(ev, game.tricks.comboMult);
    if (ev.type === 'land' && ev.grade === 'STOMPED!') {
      chaseCam.triggerImpactShake(0.28);
      fx.triggerStompBurst(_riderW.x, _riderW.y, _riderW.z, true);
    } else if (ev.type === 'skyHoop') {
      const hw = game.course.toWorld(ev.s, ev.u, ev.y, { x: 0, y: 0, z: 0 });
      fx.triggerStompBurst(hw.x, hw.y, hw.z, false);
    } else if (ev.type === 'bail') {
      chaseCam.triggerImpactShake(0.45);
    } else if (ev.type === 'gameOver') {
      appState = 'results';
      hud.showResults(game);
    }
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  if (window.__freezeLoop) return;

  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  const timeSec = now / 1000;

  fpsFrames += 1;
  fpsTimer += rawDt;
  if (fpsTimer >= 0.5) {
    perfStats.fps = Math.round(fpsFrames / fpsTimer);
    fpsFrames = 0;
    fpsTimer = 0;
  }

  if (appState === 'playing' && !game.gameOver) {
    const timeScale = game.recommendedTimeScale || 1.0;
    accumulator += rawDt * timeScale;
    let maxSubSteps = 4;
    while (accumulator >= DT && maxSubSteps-- > 0) {
      accumulator -= DT;
      const stepInput = botDriver ? botDriver.nextInput(game) : input.sample(game.rider.state);
      const evs = game.step(stepInput);
      handleSimEvents(evs);
      if (game.gameOver) break;
    }
    hud.update(game, perfStats, timeSec);
  }

  audio.update(game, rawDt, appState === 'playing');
  syncSceneFromGame(timeSec, rawDt);

  renderer.render(scene, camera);
  perfStats.draws = renderer.info.render.calls;
}

requestAnimationFrame(animate);

// Expose deterministic staging / telemetry API for automated Playwright verification
window.__skybreaker = {
  get game() {
    return game;
  },
  get appState() {
    return appState;
  },
  get renderer() {
    return renderer;
  },
  get perfStats() {
    return perfStats;
  },
  startRun,
  setBot(skill) {
    botDriver = skill === null ? null : createBot(skill);
  },
  stepTicks(n, customInputFn = null, renderEach = false) {
    for (let i = 0; i < n && !game.gameOver; i++) {
      const inp = customInputFn
        ? customInputFn(game, i)
        : botDriver
          ? botDriver.nextInput(game)
          : {};
      const evs = game.step(inp);
      handleSimEvents(evs);
      if (renderEach) {
        syncSceneFromGame(game.time, DT);
      }
    }
    const fakeTime = game.time;
    if (appState === 'playing') hud.update(game, perfStats, fakeTime);
    syncSceneFromGame(fakeTime, 0.16);
    renderer.render(scene, camera);
    perfStats.draws = renderer.info.render.calls;
  },
  renderFrame() {
    const fakeTime = game.time;
    if (appState === 'playing') hud.update(game, perfStats, fakeTime);
    syncSceneFromGame(fakeTime, 0.16);
    renderer.render(scene, camera);
    perfStats.draws = renderer.info.render.calls;
  },
};

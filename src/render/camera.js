// Punchy Rider-Space Chase Camera (Shredders / SSX Tricky / Riders Republic framing).
// - Close Hero Showcase on Title Hub so selected character & rune-board shine up close!
// - Low, punchy Big-Air framing (~4.9m back, ~1.45m up) so grabs, spins & Breaker stunts read at 22%+ height!
// - Subtle side-offset on Rail Grinds & Carves so board-on-rail contact & spray read clearly!
// - Strict snow-clearance clamp under the lens itself.

import * as THREE from '../../vendor/three.module.min.js';

export class ChaseCamera {
  constructor(camera) {
    this.camera = camera;
    this.offsetBack = 5.4;
    this.offsetUp = 2.05;
    this.offsetSide = 0.0;
    this.currentRoll = 0;
    this.currentFov = 62;
    this.shakeAmp = 0;

    this._tmpRiderW = { x: 0, y: 0, z: 0 };
    this._tmpCamW = { x: 0, y: 0, z: 0 };
    this._tmpLookW = { x: 0, y: 0, z: 0 };
    this._upVec = new THREE.Vector3(0, 1, 0);
  }

  triggerImpactShake(amp = 0.30) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
  }

  updateTitleFlyover(game, timeSec) {
    // Hero foreground showcase of the selected Rider & Rune-Board overlooking Sunforge Summit!
    const course = game.course;
    const r = game.rider;
    const sway = Math.sin(timeSec * 0.65) * 0.45;

    // Position lens 3.2m behind-right of hero rider at waist/shoulder height looking past them down the peak!
    const camS = r.s - 3.25;
    const camU = r.u + 1.45 + sway * 0.35;
    const surf = course.surface(camS, camU, true);
    const camY = Math.max(surf.y + 1.25, r.y + 1.48);

    course.toWorld(camS, camU, camY, this._tmpCamW);
    course.toWorld(r.s + 26.0, r.u - 3.2, r.y - 4.8, this._tmpLookW);

    this.camera.position.set(this._tmpCamW.x, this._tmpCamW.y, this._tmpCamW.z);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this._tmpLookW.x, this._tmpLookW.y, this._tmpLookW.z);
    if (Math.abs(this.camera.fov - 56) > 0.1) {
      this.camera.fov = 56;
      this.camera.updateProjectionMatrix();
    }
  }

  updateReplayOrbit(course, frameSnap, timeSec) {
    course.toWorld(frameSnap.s, frameSnap.u, frameSnap.y, this._tmpRiderW);
    const angle = timeSec * 0.85;
    const radius = 4.6;
    const cx = this._tmpRiderW.x + Math.sin(angle) * radius;
    const cz = this._tmpRiderW.z + Math.cos(angle) * radius;
    const cy = Math.max(this._tmpRiderW.y + 1.35, course.surface(frameSnap.s, frameSnap.u, true).y + 1.5);

    this.camera.position.set(cx, cy, cz);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this._tmpRiderW.x, this._tmpRiderW.y + 0.75, this._tmpRiderW.z);
  }

  update(game, dt, isPortrait = false) {
    const r = game.rider;
    const course = game.course;

    const inAir = r.state === 'air';
    const onRail = r.state === 'rail';
    const airBlend = inAir ? Math.min(1, r.heightAboveSnow / 8.0) : 0;

    // Punchy close arcade distance: DROPS lower relative to rider in big air so rider silhouette
    // stands bold against sky & peaks (Shredders 04.jpg / SSX Tricky yt_01.jpg), never a tiny speck!
    const portraitBack = isPortrait ? 0.75 : 0.0;
    const wantBack = onRail
      ? 4.85 + portraitBack
      : 5.35 + portraitBack - airBlend * 0.55 + (r.wingsOpen ? 0.65 : 0) - (r.crouch || 0) * 0.45;

    const wantUp = onRail
      ? 1.72
      : 2.05 - airBlend * 0.72 + (r.wingsOpen ? 0.25 : 0) - (r.crouch || 0) * 0.28;

    // Slight dynamic hip-offset on rails & carves (Riders Republic 01–03.jpg style!)
    const wantSide = onRail
      ? 0.85
      : inAir
        ? 0.42
        : -r.vu * 0.055 + 0.32;

    const k = Math.min(1, dt * 8.5);
    this.offsetBack += (wantBack - this.offsetBack) * k;
    this.offsetUp += (wantUp - this.offsetUp) * k;
    this.offsetSide += (wantSide - this.offsetSide) * k;

    const camS = r.s - this.offsetBack;
    const camU = r.u + this.offsetSide;
    let camY = r.y + this.offsetUp;

    const surfUnderCam = course.surface(camS, camU, true);
    const minSafeY = surfUnderCam.y + 1.25;
    if (camY < minSafeY) {
      camY = minSafeY;
    }

    course.toWorld(camS, camU, camY, this._tmpCamW);

    if (this.shakeAmp > 0.005) {
      this._tmpCamW.x += Math.sin(game.time * 58) * this.shakeAmp;
      this._tmpCamW.y += Math.cos(game.time * 67) * this.shakeAmp * 0.8;
      this._shakeDecay(dt);
    }

    // Look point stays centered closely ahead of the rider's chest/board so rider fills ~22% of frame height!
    const lookAheadS = r.s + (inAir ? 11.5 : 14.5);
    const surfAhead = course.surface(lookAheadS, r.u * 0.75, true);
    const riderChestY = r.y + (inAir ? 0.68 : 0.92);
    const slopeAimY = surfAhead.y + 1.25;
    const lookY = inAir
      ? riderChestY * 0.84 + slopeAimY * 0.16
      : riderChestY * 0.72 + slopeAimY * 0.28;

    course.toWorld(lookAheadS, r.u * 0.9, lookY, this._tmpLookW);

    const targetRoll =
      r.state === 'ground'
        ? Math.max(-0.18, Math.min(0.18, r.carveLean * 0.24))
        : r.wingsOpen
          ? r.roll * 0.20
          : 0;
    this.currentRoll += (targetRoll - this.currentRoll) * Math.min(1, dt * 6.5);

    this._upVec.set(Math.sin(this.currentRoll), Math.cos(this.currentRoll), 0).normalize();
    this.camera.position.set(this._tmpCamW.x, this._tmpCamW.y, this._tmpCamW.z);
    this.camera.up.copy(this._upVec);
    this.camera.lookAt(this._tmpLookW.x, this._tmpLookW.y, this._tmpLookW.z);

    const baseFov = isPortrait ? 65 : 60;
    const speedRatio = Math.max(0, (r.vs - 36) / 24);
    const boostFov = (r.boosting ? 7.5 : 0) + (r.wingsOpen ? 5.5 : 0) + speedRatio * 4.5;
    const targetFov = baseFov + boostFov;
    this.currentFov += (targetFov - this.currentFov) * Math.min(1, dt * 6.0);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.08) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
  }

  _shakeDecay(dt) {
    this.shakeAmp *= Math.max(0, 1 - dt * 9.0);
    if (this.shakeAmp < 0.005) this.shakeAmp = 0;
  }
}

// Zero-allocation Soft Radial Particle Pool, Break-Safe Tapered Twin Edge Ribbons,
// Persistent Grounded Snow Carve Trench & Towering Eclipse Surge Storm-Wall.

import * as THREE from '../../vendor/three.module.min.js';

const MAX_PARTICLES = 420;
const TRAIL_SEGMENTS = 38;
const CARVE_SEGMENTS = 54;

function makeSoftRadialSprite() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.35, 'rgba(255, 255, 255, 0.72)');
  g.addColorStop(0.7, 'rgba(255, 255, 255, 0.22)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRibbonMesh(segments, blending, opacity) {
  const verts = segments * 2;
  const pos = new Float32Array(verts * 3);
  const col = new Float32Array(verts * 4); // RGBA vertex alpha for smooth tail taper!
  const indices = [];
  for (let i = 0; i < segments - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  geo.setIndex(indices);
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: true,
    opacity,
    depthWrite: false,
    blending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, pos, col, indices, geo };
}

export class FxRenderer {
  constructor(scene) {
    this.scene = scene;

    // 1. Soft Radial Sprite Particle Pool (Snow Spray, Rail Sparks, Hoop Bursts)
    const pGeo = new THREE.BufferGeometry();
    this.pPos = new Float32Array(MAX_PARTICLES * 3);
    this.pCol = new Float32Array(MAX_PARTICLES * 3);
    this.pVel = new Float32Array(MAX_PARTICLES * 3);
    this.pLife = new Float32Array(MAX_PARTICLES);
    this.pCursor = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) this.pPos[i * 3 + 1] = -9999;

    pGeo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.95,
      map: makeSoftRadialSprite(),
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      alphaTest: 0.02,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.pointsMesh = new THREE.Points(pGeo, pMat);
    this.pointsMesh.frustumCulled = false;
    this.scene.add(this.pointsMesh);

    // 2. Twin Sleek Edge Ribbons (Left & Right board/wing tips — break-safe, tapered, translucent!)
    this.ribbonL = buildRibbonMesh(TRAIL_SEGMENTS, THREE.AdditiveBlending, 0.65);
    this.ribbonR = buildRibbonMesh(TRAIL_SEGMENTS, THREE.AdditiveBlending, 0.65);
    this.scene.add(this.ribbonL.mesh, this.ribbonR.mesh);
    this.histL = [];
    this.histR = [];

    // 3. Persistent Grounded Snow Carve Trench (Steep / Riders Republic snow track!)
    this.carveTrack = buildRibbonMesh(CARVE_SEGMENTS, THREE.NormalBlending, 0.42);
    this.carveTrack.mesh.material.polygonOffset = true;
    this.carveTrack.mesh.material.polygonOffsetFactor = -1;
    this.scene.add(this.carveTrack.mesh);
    this.carveHist = [];

    // 4. Stomp Touchdown Shockwave Ring
    const shockGeo = new THREE.RingGeometry(0.6, 1.25, 28);
    shockGeo.rotateX(-Math.PI / 2);
    this.shockMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.shockMesh = new THREE.Mesh(shockGeo, this.shockMat);
    this.scene.add(this.shockMesh);
    this.shockTimer = 0;

    // 5. Towering Eclipse Surge Storm-Wall
    this.eclipseGroup = new THREE.Group();
    const stormCloudMat = new THREE.MeshStandardMaterial({
      color: 0x111927,
      roughness: 0.85,
      flatShading: true,
    });
    const dangerRimMat = new THREE.MeshBasicMaterial({
      color: 0xff2b6a,
      transparent: true,
      opacity: 0.78,
    });
    this.surgeBillows = [];
    for (let i = 0; i < 11; i++) {
      const u = (i - 5) * 4.4;
      const r = 6.5 + (i % 3) * 2.2;
      const billow = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), stormCloudMat);
      billow.position.set(u, r * 0.65, 0);
      this.eclipseGroup.add(billow);
      this.surgeBillows.push(billow);

      if (i % 2 === 0) {
        const shard = new THREE.Mesh(new THREE.ConeGeometry(1.3, 9.0, 4), dangerRimMat);
        shard.position.set(u, 4.5, 3.2);
        shard.rotation.x = 0.45;
        this.eclipseGroup.add(shard);
      }
    }
    this.scene.add(this.eclipseGroup);
    this._tmpW = { x: 0, y: 0, z: 0 };
  }

  reset() {
    this.pLife.fill(0);
    for (let i = 0; i < MAX_PARTICLES; i++) this.pPos[i * 3 + 1] = -9999;
    this.histL.length = 0;
    this.histR.length = 0;
    this.carveHist.length = 0;
    this.shockTimer = 0;
    this.shockMat.opacity = 0;
    this._clearRibbon(this.ribbonL, TRAIL_SEGMENTS);
    this._clearRibbon(this.ribbonR, TRAIL_SEGMENTS);
    this._clearRibbon(this.carveTrack, CARVE_SEGMENTS);
  }

  _clearRibbon(rib, count) {
    rib.pos.fill(0);
    rib.col.fill(0);
    rib.geo.attributes.position.needsUpdate = true;
    rib.geo.attributes.color.needsUpdate = true;
  }

  spawnParticle(x, y, z, vx, vy, vz, r, g, b, life = 0.45) {
    const idx = this.pCursor;
    this.pCursor = (this.pCursor + 1) % MAX_PARTICLES;
    this.pPos[idx * 3] = x;
    this.pPos[idx * 3 + 1] = y;
    this.pPos[idx * 3 + 2] = z;
    this.pVel[idx * 3] = vx;
    this.pVel[idx * 3 + 1] = vy;
    this.pVel[idx * 3 + 2] = vz;
    this.pCol[idx * 3] = r;
    this.pCol[idx * 3 + 1] = g;
    this.pCol[idx * 3 + 2] = b;
    this.pLife[idx] = life;
  }

  triggerStompBurst(x, y, z, isGold = true) {
    this.shockMesh.position.set(x, y + 0.16, z);
    this.shockMesh.scale.setScalar(1.0);
    this.shockMat.color.setHex(isGold ? 0xffb703 : 0x38bdf8);
    this.shockTimer = 0.45;

    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const spd = 5.5 + (i % 4) * 2.5;
      this.spawnParticle(
        x,
        y + 0.35,
        z,
        Math.cos(ang) * spd,
        2.8 + (i % 3) * 2.2,
        Math.sin(ang) * spd,
        isGold ? 1.0 : 0.35,
        isGold ? 0.78 : 0.85,
        isGold ? 0.20 : 1.0,
        0.48
      );
    }
  }

  _pushRibbonSample(hist, x, y, z, halfW, cr, cg, cb, alpha, maxLen) {
    if (hist.length > 0) {
      const prev = hist[0];
      const jumpDist = Math.hypot(x - prev.x, y - prev.y, z - prev.z);
      // At 60 Hz & 60 m/s max, normal step is <= 1.0m; >2.2m means snap/teleport -> clean break!
      if (jumpDist > 2.2) {
        hist.length = 0;
      }
    }
    hist.unshift({ x, y, z, halfW, cr, cg, cb, alpha });
    if (hist.length > maxLen) hist.length = maxLen;
  }

  _writeRibbonBuffers(rib, hist, maxLen) {
    if (hist.length < 2) {
      rib.col.fill(0);
      rib.geo.attributes.color.needsUpdate = true;
      return;
    }
    const lastValid = hist[hist.length - 1];
    for (let i = 0; i < maxLen; i++) {
      const s = i < hist.length ? hist[i] : lastValid;
      const t = i < hist.length ? 1 - i / Math.max(1, hist.length - 1) : 0;
      const w = s.halfW * Math.pow(t, 0.75); // Smooth width taper to 0 at tail!
      const a = s.alpha * Math.pow(t, 1.35); // Smooth alpha fade to 0!

      const v0 = i * 2;
      const v1 = v0 + 1;
      rib.pos[v0 * 3] = s.x - w;
      rib.pos[v0 * 3 + 1] = s.y;
      rib.pos[v0 * 3 + 2] = s.z;
      rib.pos[v1 * 3] = s.x + w;
      rib.pos[v1 * 3 + 1] = s.y;
      rib.pos[v1 * 3 + 2] = s.z;

      rib.col[v0 * 4] = s.cr;
      rib.col[v0 * 4 + 1] = s.cg;
      rib.col[v0 * 4 + 2] = s.cb;
      rib.col[v0 * 4 + 3] = a;
      rib.col[v1 * 4] = s.cr;
      rib.col[v1 * 4 + 1] = s.cg;
      rib.col[v1 * 4 + 2] = s.cb;
      rib.col[v1 * 4 + 3] = a;
    }
    rib.geo.attributes.position.needsUpdate = true;
    rib.geo.attributes.color.needsUpdate = true;
  }

  update(game, riderWorldPos, dt, timeSec) {
    const r = game.rider;
    const ts = game.tricks;
    const inFrenzy = ts.frenzyTimer > 0;

    // 1. Soft Powdery Snow Spray on carve OR Crisp Hot Sparks on rail grind!
    if (r.state === 'ground' && (Math.abs(r.vu) > 2.0 || r.butterActive || r.boosting)) {
      const count = r.boosting ? 3 : 2;
      for (let k = 0; k < count; k++) {
        const spread = (Math.random() - 0.5) * 0.65;
        this.spawnParticle(
          riderWorldPos.x + spread,
          riderWorldPos.y + 0.15,
          riderWorldPos.z + 0.55,
          -r.vu * 0.22 + (Math.random() - 0.5) * 2.2,
          1.4 + Math.random() * 2.0,
          3.2 + Math.random() * 2.4,
          0.92,
          0.96,
          1.0,
          0.34
        );
      }
    } else if (r.state === 'rail') {
      for (let k = 0; k < 3; k++) {
        this.spawnParticle(
          riderWorldPos.x + (Math.random() - 0.5) * 0.25,
          riderWorldPos.y + 0.05,
          riderWorldPos.z + 0.35,
          (Math.random() - 0.5) * 4.8,
          1.8 + Math.random() * 3.5,
          4.5 + Math.random() * 3.0,
          1.0,
          0.74,
          0.16,
          0.26
        );
      }
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (this.pLife[i] <= 0) {
        this.pPos[i * 3 + 1] = -9999;
        continue;
      }
      this.pLife[i] -= dt;
      this.pVel[i * 3 + 1] -= 9.5 * dt;
      this.pPos[i * 3] += this.pVel[i * 3] * dt;
      this.pPos[i * 3 + 1] += this.pVel[i * 3 + 1] * dt;
      this.pPos[i * 3 + 2] += this.pVel[i * 3 + 2] * dt;
    }
    this.pointsMesh.geometry.attributes.position.needsUpdate = true;
    this.pointsMesh.geometry.attributes.color.needsUpdate = true;

    // 2. Twin Sleek Edge Ribbons (wingtip streamers when wingsOpen, board-edge ribbons otherwise!)
    const tipOffset = r.wingsOpen ? 1.55 : 0.22;
    const cosR = Math.cos(r.roll || 0) * tipOffset;
    const sinR = Math.sin(r.roll || 0) * tipOffset;
    const baseY = riderWorldPos.y + (r.wingsOpen ? 0.92 : 0.14);

    const isGold = inFrenzy || r.boosting;
    const cr = isGold ? 1.0 : 0.22;
    const cg = isGold ? 0.72 : 0.78;
    const cb = isGold ? 0.12 : 0.98;
    const ribAlpha = r.state === 'air' || isGold || r.state === 'rail' ? 0.58 : 0.28;
    const ribHalfW = r.wingsOpen ? 0.09 : isGold ? 0.11 : 0.07;

    this._pushRibbonSample(
      this.histL,
      riderWorldPos.x - cosR,
      baseY - sinR,
      riderWorldPos.z + 0.45,
      ribHalfW,
      cr,
      cg,
      cb,
      ribAlpha,
      TRAIL_SEGMENTS
    );
    this._pushRibbonSample(
      this.histR,
      riderWorldPos.x + cosR,
      baseY + sinR,
      riderWorldPos.z + 0.45,
      ribHalfW,
      cr,
      cg,
      cb,
      ribAlpha,
      TRAIL_SEGMENTS
    );
    this._writeRibbonBuffers(this.ribbonL, this.histL, TRAIL_SEGMENTS);
    this._writeRibbonBuffers(this.ribbonR, this.histR, TRAIL_SEGMENTS);

    // 3. Grounded Snow Carve Track (only while carving snow; breaks cleanly when airborne!)
    if (r.state === 'ground') {
      this._pushRibbonSample(
        this.carveHist,
        riderWorldPos.x,
        riderWorldPos.y + 0.04,
        riderWorldPos.z + 0.4,
        0.24 + Math.min(0.18, Math.abs(r.vu) * 0.012),
        0.34,
        0.52,
        0.74,
        0.48,
        CARVE_SEGMENTS
      );
    } else if (this.carveHist.length > 0) {
      // Fade/advance out when airborne so jump never bridges snow track through mid-air!
      this.carveHist.pop();
    }
    this._writeRibbonBuffers(this.carveTrack, this.carveHist, CARVE_SEGMENTS);

    // 4. Stomp Ring
    if (this.shockTimer > 0) {
      this.shockTimer = Math.max(0, this.shockTimer - dt);
      const prog = 1 - this.shockTimer / 0.45;
      this.shockMesh.scale.setScalar(1.0 + prog * 5.2);
      this.shockMat.opacity = (1 - prog) * 0.85;
    } else {
      this.shockMat.opacity = 0;
    }

    // 5. Eclipse Surge Storm-Wall
    const es = Math.max(0, game.eclipseS);
    const eSurf = game.course.surface(es, 0, true);
    game.course.toWorld(es, 0, eSurf.y, this._tmpW);
    this.eclipseGroup.position.set(this._tmpW.x, this._tmpW.y, this._tmpW.z);
    this.eclipseGroup.rotation.y = -Math.atan(game.course.centerSlopeX(es));
    for (let i = 0; i < this.surgeBillows.length; i++) {
      this.surgeBillows[i].rotation.x = timeSec * 1.6 + i;
      this.surgeBillows[i].scale.setScalar(0.92 + Math.sin(timeSec * 5 + i) * 0.12);
    }
  }
}

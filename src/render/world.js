// High-performance 60 FPS WorldRenderer (v3):
// - 16 chunks ahead (672m horizon reach) + wide ±85m mountain ridge flanks + Sea of Valley Clouds!
// - Dual-directional lighting (Alpine Sun + Camera-Side Rim/Fill) -> ZERO #000000 dead-black pixels!
// - Biome-tinted multi-layered snow-capped peaks, rail support struts, and 7 InstancedMesh prop pools!

import * as THREE from '../../vendor/three.module.min.js';
import { createRng } from '../sim/rng.js';

const CHUNK_LEN = 42;
const ROWS_PER_CHUNK = 21;
const COLS = 21;

function makeCorduroyTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6fafe';
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(168, 198, 232, 0.30)' : 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(x, 0, 2, 256);
  }
  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(255,255,255,0.92)' : 'rgba(155,188,222,0.22)';
    ctx.fillRect(x, y, 2, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeChevronPadTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f213a';
  ctx.fillRect(0, 0, 128, 256);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 246);

  for (let k = 0; k < 3; k++) {
    const y = 55 + k * 72;
    ctx.fillStyle = k === 0 ? '#ffb703' : '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(20, y + 32);
    ctx.lineTo(64, y - 12);
    ctx.lineTo(108, y + 32);
    ctx.lineTo(108, y + 10);
    ctx.lineTo(64, y - 34);
    ctx.lineTo(20, y + 10);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WorldRenderer {
  constructor(scene, quality = 'high') {
    this.scene = scene;
    this.quality = quality;
    this.chunks = new Map();
    this.dynamicShardMeshes = new Map();
    this.dynamicHoopMeshes = new Map();
    this._lastInstancedChunkIdx = -999;

    // Balanced 3-Point Alpine Lighting -> Crisp 3D facets & ZERO #000000 crushed black!
    this.hemiLight = new THREE.HemisphereLight(0xa8e0ff, 0x5c7da3, 1.25);
    this.sunLight = new THREE.DirectionalLight(0xfff5db, 1.85);
    this.sunLight.position.set(-95, 125, -110);

    // Camera-facing cool/warm fill & rim light so backs of riders, pines, and monoliths are richly shaded!
    this.rimFillLight = new THREE.DirectionalLight(0xdbeafe, 1.05);
    this.rimFillLight.position.set(65, 80, 145);
    this.scene.add(this.hemiLight, this.sunLight, this.rimFillLight);

    this.fog = new THREE.FogExp2(0xcce8f8, 0.00135);
    this.scene.fog = this.fog;

    this.snowTex = makeCorduroyTexture();
    this.terrainMat = new THREE.MeshStandardMaterial({
      map: this.snowTex,
      vertexColors: true,
      roughness: 0.65,
      metalness: 0.02,
    });

    this.padMat = new THREE.MeshBasicMaterial({
      map: makeChevronPadTexture(),
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    this.railGoldMat = new THREE.MeshStandardMaterial({
      color: 0xffb703,
      emissive: 0xfb8500,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.15,
    });
    this.railCyanMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.15,
    });
    // Slate-blue steel pylons & monoliths with subtle emissive lift so they never crush to #000000!
    this.pylonMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      emissive: 0x1e293b,
      emissiveIntensity: 0.35,
      roughness: 0.55,
      metalness: 0.1,
    });
    this.trunkMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.75,
      metalness: 0.02,
    });
    this.birchFoliageMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.28,
      roughness: 0.52,
      metalness: 0.02,
      flatShading: true,
    });
    this.pineFoliageMat = new THREE.MeshStandardMaterial({
      color: 0x2d6a4f,
      emissive: 0x1b4332,
      emissiveIntensity: 0.25,
      roughness: 0.68,
      metalness: 0.02,
      flatShading: true,
    });
    this.monolithMat = new THREE.MeshStandardMaterial({
      color: 0x3b5270,
      emissive: 0x16324f,
      emissiveIntensity: 0.42,
      roughness: 0.48,
      metalness: 0.1,
      flatShading: true,
    });
    this.portalGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    this.goldGlowMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
    this.dangerSpireMat = new THREE.MeshStandardMaterial({
      color: 0xff2b6a,
      emissive: 0xc9184a,
      emissiveIntensity: 0.58,
      roughness: 0.25,
      flatShading: true,
    });
    this.dangerRingMat = new THREE.MeshBasicMaterial({
      color: 0xff2b6a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    this.geyserPlumeMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.shared = {
      shardGeo: new THREE.OctahedronGeometry(0.66, 0),
      hoopGeo: new THREE.TorusGeometry(4.6, 0.34, 8, 28),
      hoopInnerGeo: new THREE.TorusGeometry(4.1, 0.12, 6, 28),
      padGeo: new THREE.PlaneGeometry(4.2, 7.5),
      geyserGeo: new THREE.CylinderGeometry(3.2, 3.6, 0.35, 18),
      geyserPlumeGeo: new THREE.ConeGeometry(2.4, 14.0, 12, 1, true),
      spireGeo: new THREE.ConeGeometry(1.35, 3.8, 6),
      dangerRingGeo: new THREE.RingGeometry(1.5, 2.05, 20),
      trunkGeo: new THREE.CylinderGeometry(0.22, 0.36, 3.4, 6),
      canopySphereGeo: new THREE.IcosahedronGeometry(2.55, 1),
      pineConeGeo: new THREE.ConeGeometry(2.5, 7.0, 6),
      monolithGeo: new THREE.BoxGeometry(2.8, 14.5, 2.8),
      postGeo: new THREE.BoxGeometry(0.28, 1.0, 0.28), // Unit height=1 so struts can scale Y cleanly!
      postTopGeo: new THREE.OctahedronGeometry(0.32, 0),
      portalArchGeo: new THREE.TorusGeometry(15.0, 0.65, 6, 10, Math.PI),
      bleacherGeo: new THREE.BoxGeometry(4.5, 5.5, 22.0),
    };
    this.shared.padGeo.rotateX(-Math.PI / 2);
    this.shared.dangerRingGeo.rotateX(-Math.PI / 2);

    const MAX_INST = 620;
    this.instPools = {
      posts: new THREE.InstancedMesh(this.shared.postGeo, this.pylonMat, MAX_INST),
      goldCaps: new THREE.InstancedMesh(this.shared.postTopGeo, this.goldGlowMat, MAX_INST),
      cyanCaps: new THREE.InstancedMesh(this.shared.postTopGeo, this.portalGlowMat, MAX_INST),
      trunks: new THREE.InstancedMesh(this.shared.trunkGeo, this.trunkMat, MAX_INST),
      birches: new THREE.InstancedMesh(this.shared.canopySphereGeo, this.birchFoliageMat, MAX_INST),
      pines: new THREE.InstancedMesh(this.shared.pineConeGeo, this.pineFoliageMat, MAX_INST),
      monoliths: new THREE.InstancedMesh(this.shared.monolithGeo, this.monolithMat, MAX_INST),
    };
    for (const im of Object.values(this.instPools)) {
      im.count = 0;
      im.frustumCulled = false;
      this.scene.add(im);
    }

    this._buildSkyVista();
    this._colorA = new THREE.Color();
    this._colorB = new THREE.Color();
    this._tmpW = { x: 0, y: 0, z: 0 };
    this._dummy = new THREE.Object3D();
  }

  _buildSkyVista() {
    this.vistaGroup = new THREE.Group();
    this.scene.add(this.vistaGroup);

    const skyGeo = new THREE.SphereGeometry(960, 24, 18);
    this.skyColors = new Float32Array(skyGeo.attributes.position.count * 3);
    skyGeo.setAttribute('color', new THREE.BufferAttribute(this.skyColors, 3));
    this.skyGeo = skyGeo;
    const skyMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.vistaGroup.add(new THREE.Mesh(skyGeo, skyMat));

    // Positioned Sun right-of-center so it never washes out top-left SCORE HUD!
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(28, 24),
      new THREE.MeshBasicMaterial({ color: 0xfffbeb, fog: false, depthWrite: false })
    );
    sunDisc.position.set(220, 205, -720);
    sunDisc.lookAt(0, 0, 0);
    this.vistaGroup.add(sunDisc);

    // Sea of Valley Clouds stretching beneath chasms & out to the mountain horizon!
    const cloudGeo = new THREE.CircleGeometry(900, 32);
    cloudGeo.rotateX(-Math.PI / 2);
    this.cloudSeaMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.85,
      fog: true,
    });
    this.cloudSea = new THREE.Mesh(cloudGeo, this.cloudSeaMat);
    this.cloudSea.position.y = -115;
    this.vistaGroup.add(this.cloudSea);

    // Two-Layered Jagged Alpine Ridge Range (Inner Foothills + Towering Outer Peaks — 1 draw call!)
    const rng = createRng(9001);
    const peakPos = [];
    const peakCol = [];
    const layers = [
      { count: 28, dMin: 360, dMax: 520, hMin: 120, hMax: 220, rMin: 75, rMax: 130, baseY: -135 },
      { count: 34, dMin: 560, dMax: 780, hMin: 210, hMax: 390, rMin: 105, rMax: 175, baseY: -125 },
    ];
    for (const lay of layers) {
      for (let i = 0; i < lay.count; i++) {
        const ang = (i / lay.count) * Math.PI * 2 + rng.range(-0.06, 0.06);
        const dist = rng.range(lay.dMin, lay.dMax);
        const h = rng.range(lay.hMin, lay.hMax);
        const rad = rng.range(lay.rMin, lay.rMax);
        const cx = Math.cos(ang) * dist;
        const cz = Math.sin(ang) * dist;
        const sides = 5;
        const rot = rng.range(0, Math.PI * 2);

        for (let k = 0; k < sides; k++) {
          const a0 = rot + (k / sides) * Math.PI * 2;
          const a1 = rot + ((k + 1) / sides) * Math.PI * 2;
          const x0 = cx + Math.cos(a1) * rad;
          const z0 = cz + Math.sin(a1) * rad;
          const x1 = cx + Math.cos(a0) * rad;
          const z1 = cz + Math.sin(a0) * rad;
          const midX = (x0 + x1) * 0.5;
          const midZ = (z0 + z1) * 0.5;
          const snowLineY = lay.baseY + h * 0.56;
          const s0x = x0 * 0.44 + cx * 0.56;
          const s0z = z0 * 0.44 + cz * 0.56;
          const s1x = x1 * 0.44 + cx * 0.56;
          const s1z = z1 * 0.44 + cz * 0.56;

          const midAng = (a0 + a1) * 0.5;
          const lit = Math.max(0.48, 0.76 + Math.cos(midAng) * 0.24);

          // Lower rock flank quad + crisp upper snowcap triangle!
          peakPos.push(x0, lay.baseY, z0, x1, lay.baseY, z1, s1x, snowLineY, s1z);
          peakPos.push(x0, lay.baseY, z0, s1x, snowLineY, s1z, s0x, snowLineY, s0z);
          for (let v = 0; v < 6; v++) {
            peakCol.push(0.28 * lit, 0.40 * lit, 0.56 * lit);
          }

          peakPos.push(s0x, snowLineY, s0z, s1x, snowLineY, s1z, cx, lay.baseY + h, cz);
          for (let v = 0; v < 3; v++) {
            peakCol.push(0.97 * lit, 0.98 * lit, 1.0 * lit);
          }
          void midX;
          void midZ;
        }
      }
    }
    const peaksGeo = new THREE.BufferGeometry();
    peaksGeo.setAttribute('position', new THREE.Float32BufferAttribute(peakPos, 3));
    peaksGeo.setAttribute('color', new THREE.Float32BufferAttribute(peakCol, 3));
    this.peaksMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      fog: true,
      side: THREE.DoubleSide,
    });
    this.vistaGroup.add(new THREE.Mesh(peaksGeo, this.peaksMat));
  }

  reset() {
    for (const [, ch] of this.chunks) {
      this._disposeChunk(ch);
    }
    this.chunks.clear();
    this.dynamicShardMeshes.clear();
    this.dynamicHoopMeshes.clear();
    this._lastInstancedChunkIdx = -999;
    for (const im of Object.values(this.instPools)) im.count = 0;
  }

  setQuality(q) {
    this.quality = q;
    this._lastInstancedChunkIdx = -999;
  }

  _disposeChunk(ch) {
    this.scene.remove(ch.group);
    for (const g of ch.geometriesToDispose) {
      g.dispose();
    }
  }

  update(game, timeSec) {
    const course = game.course;
    const focusS = game.rider.s;
    const focusW = course.toWorld(focusS, 0, game.rider.y, this._tmpW);

    this.vistaGroup.position.set(focusW.x, focusW.y, focusW.z);

    const realmInfo = course.realmAt(focusS);
    const r0 = realmInfo.current;
    const r1 = realmInfo.next;
    const b = realmInfo.blend;

    this._colorA.setHex(r0.fogColor).lerp(this._colorB.setHex(r1.fogColor), b);
    this.fog.color.copy(this._colorA);
    this.cloudSeaMat.color.copy(this._colorA).lerp(new THREE.Color(0xffffff), 0.35);

    this._colorA.setHex(r0.sunColor).lerp(this._colorB.setHex(r1.sunColor), b);
    this.sunLight.color.copy(this._colorA);
    // Tint distant mountain range harmoniously with each Realm's atmosphere!
    this.peaksMat.color.copy(this._colorA).lerp(this.fog.color, 0.35);

    this._colorA.setHex(r0.hemiSky).lerp(this._colorB.setHex(r1.hemiSky), b);
    this.hemiLight.color.copy(this._colorA);
    this._colorA.setHex(r0.hemiGround).lerp(this._colorB.setHex(r1.hemiGround), b);
    this.hemiLight.groundColor.copy(this._colorA);

    const skyKey = `${r0.id}_${Math.round(b * 25)}`;
    if (this._lastSkyKey !== skyKey) {
      this._lastSkyKey = skyKey;
      const topC = new THREE.Color(r0.skyTop).lerp(new THREE.Color(r1.skyTop), b);
      const horC = new THREE.Color(r0.skyHorizon).lerp(new THREE.Color(r1.skyHorizon), b);
      const posAttr = this.skyGeo.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const ny = Math.max(0, Math.min(1, (posAttr.getY(i) / 960 + 0.04) * 1.65));
        const c = horC.clone().lerp(topC, Math.pow(ny, 0.55));
        this.skyColors[i * 3] = c.r;
        this.skyColors[i * 3 + 1] = c.g;
        this.skyColors[i * 3 + 2] = c.b;
      }
      this.skyGeo.attributes.color.needsUpdate = true;
    }

    // 16 chunks ahead (672m!) so mountain flows seamlessly into distant foothills with ZERO floating horizon cutoff!
    const curIdx = Math.floor(focusS / CHUNK_LEN);
    const backChunks = 2;
    const aheadChunks = this.quality === 'fast' ? 11 : 16;

    let chunksChanged = curIdx !== this._lastInstancedChunkIdx;
    for (let idx = curIdx - backChunks; idx <= curIdx + aheadChunks; idx++) {
      if (idx < 0) continue;
      if (!this.chunks.has(idx)) {
        course.ensureAhead((idx + 2) * CHUNK_LEN);
        this.chunks.set(idx, this._buildChunk(course, idx));
        chunksChanged = true;
      }
    }

    for (const [idx, ch] of this.chunks) {
      if (idx < curIdx - backChunks - 1 || idx > curIdx + aheadChunks + 2) {
        this._disposeChunk(ch);
        this.chunks.delete(idx);
        chunksChanged = true;
      }
    }

    if (chunksChanged) {
      this._lastInstancedChunkIdx = curIdx;
      this._rebuildInstancedProps();
    }

    for (const [id, entry] of this.dynamicShardMeshes) {
      if (entry.shard.taken) {
        entry.mesh.visible = false;
      } else {
        entry.mesh.rotation.y = timeSec * 3.2 + id * 0.4;
      }
    }
    for (const [, entry] of this.dynamicHoopMeshes) {
      entry.group.rotation.z = timeSec * 1.1;
      entry.inner.scale.setScalar(entry.hoop.triggered ? 1.35 : 1.0 + Math.sin(timeSec * 6) * 0.04);
    }
  }

  _rebuildInstancedProps() {
    const pools = this.instPools;
    for (const im of Object.values(pools)) im.count = 0;

    const d = this._dummy;
    const addInst = (im, x, y, z, sx = 1, sy = 1, sz = 1, rotY = 0, rotZ = 0) => {
      if (im.count >= im.instanceMatrix.count) return;
      d.position.set(x, y, z);
      d.rotation.set(0, rotY, rotZ);
      d.scale.set(sx, sy, sz);
      d.updateMatrix();
      im.setMatrixAt(im.count++, d.matrix);
    };

    for (const [, ch] of this.chunks) {
      for (const p of ch.propDescs) {
        if (p.kind === 'post') {
          addInst(pools.posts, p.x, p.y + 1.05, p.z, 1, 2.1, 1);
          addInst(p.gold ? pools.goldCaps : pools.cyanCaps, p.x, p.y + 2.35, p.z, 1, 1, 1);
        } else if (p.kind === 'strut') {
          addInst(pools.posts, p.x, p.y + p.h * 0.5, p.z, 0.85, p.h, 0.85);
        } else if (p.kind === 'birch') {
          addInst(pools.trunks, p.x, p.y + 1.7 * p.s, p.z, p.s, p.s, p.s);
          addInst(pools.birches, p.x, p.y + 4.0 * p.s, p.z, p.s * 1.05, p.s * 0.92, p.s * 1.05, p.ry);
        } else if (p.kind === 'pine') {
          addInst(pools.pines, p.x, p.y + 3.4 * p.s, p.z, p.s, p.s, p.s, p.ry);
        } else if (p.kind === 'monolith') {
          addInst(pools.monoliths, p.x, p.y + 6.2, p.z, p.s, p.s, p.s, 0, p.rz);
          addInst(pools.cyanCaps, p.x, p.y + 6.2 + 7.6 * p.s, p.z, 2.2, 2.2, 2.2);
        }
      }
    }

    for (const im of Object.values(pools)) {
      im.instanceMatrix.needsUpdate = true;
    }
  }

  _buildChunk(course, chunkIdx) {
    const sStart = chunkIdx * CHUNK_LEN;
    const sEnd = sStart + CHUNK_LEN;
    const group = new THREE.Group();
    const geometriesToDispose = [];
    const propDescs = [];

    const realmInfo = course.realmAt(sStart + CHUNK_LEN * 0.5);
    const realm = realmInfo.current;

    const vertCount = (ROWS_PER_CHUNK + 1) * COLS;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices = [];

    const wPt = { x: 0, y: 0, z: 0 };

    for (let r = 0; r <= ROWS_PER_CHUNK; r++) {
      const s = sStart + (r / ROWS_PER_CHUNK) * CHUNK_LEN;
      const centerSurf = course.surface(s, 0);
      const hw = centerSurf.halfWidth;

      // Smoothly bevel chasm drop-offs over 10m instead of flat "chocolate cake" vertical slabs!
      let chasmDepth = 0;
      const piece = centerSurf.piece;
      if (piece && piece.sGap0 !== undefined) {
        const intoGap = Math.max(0, Math.min(1, (s - (piece.sGap0 - 5)) / 9));
        const outOfGap = Math.max(0, Math.min(1, (piece.sGap1 + 5 - s) / 9));
        const gapEnv = Math.min(intoGap, outOfGap);
        chasmDepth = gapEnv * 44.0;
      }

      let lipGlow = 0;
      let isMegaLip = false;
      for (let li = 0; li < course.lips.length; li++) {
        const l = course.lips[li];
        const dLip = l.sLip - s;
        if (dLip >= -0.8 && dLip <= 7.0) {
          lipGlow = Math.max(lipGlow, 1 - Math.abs(dLip - 1.5) / 6.0);
          if (l.kind === 'mega' || l.kind === 'hero') isMegaLip = true;
        }
      }

      for (let c = 0; c < COLS; c++) {
        const norm = (c / (COLS - 1)) * 2 - 1;
        let u;
        let skirtOffset = 0;
        if (Math.abs(norm) <= 0.70) {
          u = (norm / 0.70) * (hw + 1.5);
        } else {
          // Wide ±82m alpine mountain ridge flanks so you ride inside a massive continuous mountain!
          const bankT = (Math.abs(norm) - 0.70) / 0.30;
          u = Math.sign(norm) * (hw + 1.5 + bankT * 68.0);
          const crag = Math.sin(s * 0.08 + c * 1.9) * 3.5 * bankT;
          skirtOffset =
            realm.id === 'aurora'
              ? -bankT * 46.0 + crag
              : bankT * 24.0 - bankT * bankT * 18.0 + crag;
        }

        const surf = course.surface(s, u, true);
        const y = surf.y - chasmDepth * (1 - Math.min(0.65, Math.abs(norm) * 0.7)) + skirtOffset;
        course.toWorld(s, u, y, wPt);

        const vi = r * COLS + c;
        positions[vi * 3] = wPt.x;
        positions[vi * 3 + 1] = wPt.y;
        positions[vi * 3 + 2] = wPt.z;

        uvs[vi * 2] = u * 0.18;
        uvs[vi * 2 + 1] = s * 0.14;

        // Crisp sunlit snow crests vs glacier-blue shadow troughs!
        const bankFactor = Math.min(1, Math.abs(u) / (hw + 2));
        const microWave = Math.sin(u * 0.45 + s * 0.06) * 0.10;
        const sunFacing = Math.max(0.18, Math.min(1, 0.78 - surf.slopeU * 0.36 - bankFactor * 0.24 + microWave));
        let cr = realm.snowShade[0] + (realm.snowLit[0] - realm.snowShade[0]) * sunFacing;
        let cg = realm.snowShade[1] + (realm.snowLit[1] - realm.snowShade[1]) * sunFacing;
        let cb = realm.snowShade[2] + (realm.snowLit[2] - realm.snowShade[2]) * sunFacing;

        if (Math.abs(norm) > 0.74 || chasmDepth > 6.0 || surf.onSpine) {
          const rockMix = surf.onSpine
            ? 0.85
            : Math.max(
                Math.min(1, chasmDepth / 18.0),
                Math.min(1, (Math.abs(norm) - 0.74) * 3.8)
              );
          cr = cr * (1 - rockMix) + realm.rockColor[0] * rockMix;
          cg = cg * (1 - rockMix) + realm.rockColor[1] * rockMix;
          cb = cb * (1 - rockMix) + realm.rockColor[2] * rockMix;
        }

        if (lipGlow > 0.05 && Math.abs(u) < hw * 0.84 && chasmDepth < 2.0) {
          const gAmt = lipGlow * 0.88;
          if (isMegaLip) {
            cr = cr * (1 - gAmt) + 1.0 * gAmt;
            cg = cg * (1 - gAmt) + 0.72 * gAmt;
            cb = cb * (1 - gAmt) + 0.06 * gAmt;
          } else {
            cr = cr * (1 - gAmt) + 0.22 * gAmt;
            cg = cg * (1 - gAmt) + 0.78 * gAmt;
            cb = cb * (1 - gAmt) + 0.98 * gAmt;
          }
        }

        colors[vi * 3] = cr;
        colors[vi * 3 + 1] = cg;
        colors[vi * 3 + 2] = cb;
      }
    }

    for (let r = 0; r < ROWS_PER_CHUNK; r++) {
      for (let c = 0; c < COLS - 1; c++) {
        const a = r * COLS + c;
        const b = a + 1;
        const d = (r + 1) * COLS + c;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    }

    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    terrainGeo.setIndex(indices);
    terrainGeo.computeVertexNormals();
    geometriesToDispose.push(terrainGeo);
    group.add(new THREE.Mesh(terrainGeo, this.terrainMat));

    // Instanced Trees / Monoliths
    const propRng = createRng((course.seed ^ (chunkIdx * 2654435761)) >>> 0);
    const treeCount = this.quality === 'fast' ? 6 : 11;
    for (let t = 0; t < treeCount; t++) {
      const ts = sStart + propRng.range(2, CHUNK_LEN - 2);
      const pSurf = course.surface(ts, 0);
      if (pSurf.isGap) continue;
      const side = t % 2 === 0 ? -1 : 1;
      const tu = side * (pSurf.halfWidth + propRng.range(3.5, 22.0));
      const bSurf = course.surface(ts, tu, true);
      course.toWorld(ts, tu, bSurf.y, wPt);
      const sc = propRng.range(0.95, 1.55);

      if (realm.treeStyle === 'golden_birch') {
        propDescs.push({ kind: 'birch', x: wPt.x, y: wPt.y, z: wPt.z, s: sc, ry: propRng.range(0, 6.28) });
      } else if (realm.treeStyle === 'canyon_pine') {
        propDescs.push({ kind: 'pine', x: wPt.x, y: wPt.y, z: wPt.z, s: sc, ry: propRng.range(0, 6.28) });
      } else {
        propDescs.push({ kind: 'monolith', x: wPt.x, y: wPt.y, z: wPt.z, s: sc * 0.85, rz: side * -0.14 });
      }
    }

    for (let s = sStart + 6; s < sEnd; s += 14) {
      const cSurf = course.surface(s, 0);
      if (cSurf.isGap) continue;
      for (const side of [-1, 1]) {
        const pu = side * (cSurf.halfWidth + 0.6);
        const eSurf = course.surface(s, pu, true);
        course.toWorld(s, pu, eSurf.y, wPt);
        propDescs.push({ kind: 'post', x: wPt.x, y: wPt.y, z: wPt.z, gold: side < 0 });
      }

      if (cSurf.piece && cSurf.piece.hasStadium && Math.abs(s - (cSurf.piece.s0 + 48)) < 8) {
        course.toWorld(s, 0, cSurf.y, wPt);
        const arch = new THREE.Mesh(this.shared.portalArchGeo, this.goldGlowMat);
        arch.position.set(wPt.x, wPt.y + 1.0, wPt.z);
        arch.rotation.y = -Math.atan(course.centerSlopeX(s));
        group.add(arch);

        for (const side of [-1, 1]) {
          course.toWorld(s, side * (cSurf.halfWidth + 5.0), cSurf.y + 2.8, wPt);
          const stand = new THREE.Mesh(this.shared.bleacherGeo, this.monolithMat);
          stand.position.set(wPt.x, wPt.y, wPt.z);
          stand.rotation.y = -Math.atan(course.centerSlopeX(s));
          group.add(stand);
        }
      }
    }

    // Rails + Ground Support Struts anchoring every rail to the snow!
    for (const rail of course.rails) {
      const rs0 = Math.max(sStart, rail.s0);
      const rs1 = Math.min(sEnd, rail.s1);
      if (rs1 - rs0 < 1.5) continue;

      const pts = [];
      const steps = Math.max(4, Math.ceil((rs1 - rs0) / 3.0));
      for (let i = 0; i <= steps; i++) {
        const s = rs0 + (i / steps) * (rs1 - rs0);
        const rp = course.railPos(rail, s);
        course.toWorld(s, rp.u, rp.y, wPt);
        pts.push(new THREE.Vector3(wPt.x, wPt.y, wPt.z));

        // Add physical support strut every ~12m!
        if (i % 4 === 0 && !rail.isCoping) {
          const gSurf = course.surface(s, rp.u, true);
          const hStrut = Math.max(0.5, rp.y - gSurf.y);
          course.toWorld(s, rp.u, gSurf.y, wPt);
          propDescs.push({ kind: 'strut', x: wPt.x, y: wPt.y, z: wPt.z, h: hStrut });
        }
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, steps * 2, 0.20, 6, false);
      geometriesToDispose.push(tubeGeo);
      group.add(new THREE.Mesh(tubeGeo, rail.color === '#ffb703' ? this.railGoldMat : this.railCyanMat));
    }

    for (const pad of course.pads) {
      if (pad.s < sStart || pad.s >= sEnd) continue;
      const ps = course.surface(pad.s, pad.u, true);
      course.toWorld(pad.s, pad.u, ps.y + 0.12, wPt);
      const pm = new THREE.Mesh(this.shared.padGeo, this.padMat);
      pm.position.set(wPt.x, wPt.y, wPt.z);
      pm.rotation.y = -Math.atan(course.centerSlopeX(pad.s));
      pm.rotation.x = Math.atan(ps.slopeS);
      group.add(pm);
    }

    for (const g of course.geysers) {
      if (g.s < sStart || g.s >= sEnd) continue;
      const gs = course.surface(g.s, g.u, true);
      course.toWorld(g.s, g.u, gs.y + 0.15, wPt);
      const ring = new THREE.Mesh(this.shared.geyserGeo, this.railGoldMat);
      ring.position.set(wPt.x, wPt.y, wPt.z);
      const plume = new THREE.Mesh(this.shared.geyserPlumeGeo, this.geyserPlumeMat);
      plume.position.set(wPt.x, wPt.y + 7.0, wPt.z);
      plume.rotation.x = Math.PI;
      group.add(ring, plume);
    }

    for (const sh of course.shards) {
      if (sh.s < sStart || sh.s >= sEnd || sh.taken) continue;
      const ss = course.surface(sh.s, sh.u, true);
      course.toWorld(sh.s, sh.u, ss.y + sh.hOffset, wPt);
      const sm = new THREE.Mesh(this.shared.shardGeo, this.goldGlowMat);
      sm.position.set(wPt.x, wPt.y, wPt.z);
      group.add(sm);
      this.dynamicShardMeshes.set(sh.id, { shard: sh, mesh: sm });
    }

    for (const hp of course.hoops) {
      if (hp.s < sStart || hp.s >= sEnd) continue;
      const hy = course.spineY(hp.s) + hp.hOffset;
      course.toWorld(hp.s, hp.u, hy, wPt);
      const hg = new THREE.Group();
      hg.position.set(wPt.x, wPt.y, wPt.z);
      hg.rotation.y = -Math.atan(course.centerSlopeX(hp.s));
      const outer = new THREE.Mesh(this.shared.hoopGeo, this.railGoldMat);
      const inner = new THREE.Mesh(this.shared.hoopInnerGeo, this.portalGlowMat);
      hg.add(outer, inner);
      group.add(hg);
      this.dynamicHoopMeshes.set(hp.id, { hoop: hp, group: hg, inner });
    }

    for (const ob of course.obstacles) {
      if (ob.s < sStart || ob.s >= sEnd) continue;
      const os = course.surface(ob.s, ob.u, true);
      course.toWorld(ob.s, ob.u, os.y, wPt);
      const spire = new THREE.Mesh(this.shared.spireGeo, this.dangerSpireMat);
      spire.position.set(wPt.x, wPt.y + 1.85, wPt.z);
      const ring = new THREE.Mesh(this.shared.dangerRingGeo, this.dangerRingMat);
      ring.position.set(wPt.x, wPt.y + 0.14, wPt.z);
      group.add(spire, ring);
    }

    this.scene.add(group);
    return { group, geometriesToDispose, propDescs };
  }
}

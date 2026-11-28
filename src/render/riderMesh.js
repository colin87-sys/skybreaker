// Articulated 3D Fantasy Snowboarder, Twin-Tip Rune Board, Wind Scarf, Solar Aether-Wings & Ground Shadow.
// Built with shared low-poly primitives for crisp silhouette readability and <15 draw calls total.

import * as THREE from '../../vendor/three.module.min.js';
import { GRABS } from '../sim/constants.js';

let _softShadowTex = null;
function getSoftShadowTexture() {
  if (_softShadowTex) return _softShadowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(9, 19, 34, 0.85)');
  g.addColorStop(0.55, 'rgba(9, 19, 34, 0.42)');
  g.addColorStop(1.0, 'rgba(9, 19, 34, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  _softShadowTex = new THREE.CanvasTexture(c);
  return _softShadowTex;
}

export function createRiderActor(loadout, isRival = false) {
  const root = new THREE.Group();

  // Soft Radial Projected Ground Shadow + Alignment Ring
  const shadowGroup = new THREE.Group();
  const shadowGeo = new THREE.PlaneGeometry(2.1, 3.1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getSoftShadowTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowGroup.add(shadowDisc);

  let stompRing = null;
  if (!isRival) {
    const ringGeo = new THREE.RingGeometry(1.15, 1.38, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    stompRing = new THREE.Mesh(ringGeo, ringMat);
    shadowGroup.add(stompRing);
  }

  // Main body pivot (rotates with yaw, pitch, roll)
  const rig = new THREE.Group();
  root.add(rig);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: loadout.jacketHex ?? 0xf35b04,
    roughness: 0.45,
    metalness: 0.05,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0x334155 : loadout.pantsHex ?? 0xf1f5f9,
    roughness: 0.55,
    metalness: 0.04,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0x1e293b,
    emissiveIntensity: 0.25,
    roughness: 0.48,
    metalness: 0.08,
  });
  const goggleMat = new THREE.MeshStandardMaterial({
    color: loadout.boardGlowHex ?? 0x38bdf8,
    emissive: loadout.boardGlowHex ?? 0x38bdf8,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.15,
  });
  const boardTopMat = new THREE.MeshStandardMaterial({
    color: loadout.boardTopHex ?? 0xffb703,
    roughness: 0.32,
    metalness: 0.12,
  });
  const boardEdgeMat = new THREE.MeshStandardMaterial({
    color: loadout.boardGlowHex ?? 0x38bdf8,
    emissive: loadout.boardGlowHex ?? 0x38bdf8,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });

  // --- Twin-Tip Rune Snowboard (detached independently during BREAKER stunts!) ---
  const boardPivot = new THREE.Group();
  rig.add(boardPivot);

  const deckGeo = new THREE.BoxGeometry(0.36, 0.045, 1.76);
  const deckMesh = new THREE.Mesh(deckGeo, boardTopMat);
  deckMesh.position.y = 0.03;
  boardPivot.add(deckMesh);

  // Upturned twin tips + glowing rune rail edges
  const tipGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.042, 14, 1, false, 0, Math.PI);
  const noseTip = new THREE.Mesh(tipGeo, boardEdgeMat);
  noseTip.position.set(0, 0.055, -0.88);
  noseTip.rotation.x = -0.22;
  boardPivot.add(noseTip);

  const tailTip = new THREE.Mesh(tipGeo, boardEdgeMat);
  tailTip.position.set(0, 0.055, 0.88);
  tailTip.rotation.y = Math.PI;
  tailTip.rotation.x = 0.22;
  boardPivot.add(tailTip);

  // Center glowing rune strip on deck & base so grabs read clearly from underneath too!
  const runeStripGeo = new THREE.BoxGeometry(0.14, 0.052, 1.38);
  const runeStrip = new THREE.Mesh(runeStripGeo, boardEdgeMat);
  runeStrip.position.y = 0.03;
  boardPivot.add(runeStrip);

  // Twin Solar Thruster Nozzles at tail of board!
  let thrusterGlowL = null;
  let thrusterGlowR = null;
  if (!isRival) {
    const flameGeo = new THREE.ConeGeometry(0.11, 0.75, 8);
    flameGeo.rotateX(Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    thrusterGlowL = new THREE.Mesh(flameGeo, flameMat);
    thrusterGlowL.position.set(-0.11, 0.06, 1.15);
    thrusterGlowR = new THREE.Mesh(flameGeo, flameMat);
    thrusterGlowR.position.set(0.11, 0.06, 1.15);
    boardPivot.add(thrusterGlowL, thrusterGlowR);
  }

  // Boots strapped into bindings on boardPivot so grabs tilt boots + board together!
  const bootGeo = new THREE.BoxGeometry(0.22, 0.12, 0.17);
  const leftBoot = new THREE.Mesh(bootGeo, darkTrimMat);
  leftBoot.position.set(0.02, 0.085, -0.28);
  const rightBoot = new THREE.Mesh(bootGeo, darkTrimMat);
  rightBoot.position.set(-0.02, 0.085, 0.28);
  boardPivot.add(leftBoot, rightBoot);

  // --- Rider Pelvis / Legs / Torso ---
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.06;
  rig.add(bodyGroup);

  const legGeo = new THREE.CapsuleGeometry(0.095, 0.40, 4, 8);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(0.03, 0.40, -0.26);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(-0.03, 0.40, 0.26);

  // Connected Pelvis / Hip Bridge so torso never detaches from legs during deep Method tweaks!
  const pelvisGeo = new THREE.CapsuleGeometry(0.13, 0.38, 4, 8);
  pelvisGeo.rotateX(Math.PI / 2);
  const pelvisMesh = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvisMesh.position.set(0, 0.62, 0);
  bodyGroup.add(leftLeg, rightLeg, pelvisMesh);

  // Upper Body Pivot
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.66, 0);
  bodyGroup.add(torsoPivot);

  const torsoGeo = new THREE.CapsuleGeometry(0.19, 0.42, 5, 10);
  const torsoMesh = new THREE.Mesh(torsoGeo, jacketMat);
  torsoMesh.position.y = 0.24;
  torsoMesh.scale.set(0.88, 1.0, 1.12);
  torsoPivot.add(torsoMesh);

  // Backpack / Solar Core Pack (adds depth from chase view like Riders Republic 02.jpg!)
  const packGeo = new THREE.BoxGeometry(0.14, 0.36, 0.26);
  const packMesh = new THREE.Mesh(packGeo, darkTrimMat);
  packMesh.position.set(-0.16, 0.26, 0);
  torsoPivot.add(packMesh);

  const coreGemGeo = new THREE.OctahedronGeometry(0.075, 0);
  const coreGem = new THREE.Mesh(coreGemGeo, boardEdgeMat);
  coreGem.position.set(-0.24, 0.27, 0);
  torsoPivot.add(coreGem);

  // Helmet + Hood + Glowing Goggles
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.62, 0);
  torsoPivot.add(headGroup);

  const helmetGeo = new THREE.SphereGeometry(0.165, 12, 10);
  const helmetMesh = new THREE.Mesh(helmetGeo, darkTrimMat);
  headGroup.add(helmetMesh);

  const goggleGeo = new THREE.BoxGeometry(0.18, 0.085, 0.24);
  const goggleMesh = new THREE.Mesh(goggleGeo, goggleMat);
  goggleMesh.position.set(0.09, 0.01, -0.04);
  headGroup.add(goggleMesh);

  // Arms (Lead arm front -Z, Trail arm rear +Z)
  const armGeo = new THREE.CapsuleGeometry(0.068, 0.44, 4, 8);
  const leadArmPivot = new THREE.Group();
  leadArmPivot.position.set(0.04, 0.44, -0.22);
  const leadArm = new THREE.Mesh(armGeo, jacketMat);
  leadArm.position.y = -0.22;
  leadArmPivot.add(leadArm);
  torsoPivot.add(leadArmPivot);

  const trailArmPivot = new THREE.Group();
  trailArmPivot.position.set(-0.04, 0.44, 0.22);
  const trailArm = new THREE.Mesh(armGeo, jacketMat);
  trailArm.position.y = -0.22;
  trailArmPivot.add(trailArm);
  torsoPivot.add(trailArmPivot);

  // Flowing Wind Scarf (4 articulated ribbon segments)
  const scarfSegments = [];
  if (!isRival) {
    const scarfMat = new THREE.MeshBasicMaterial({
      color: loadout.scarfHex ?? 0xffb703,
      side: THREE.DoubleSide,
    });
    let parent = headGroup;
    for (let i = 0; i < 4; i++) {
      const segPivot = new THREE.Group();
      segPivot.position.set(i === 0 ? -0.1 : 0, i === 0 ? -0.08 : 0, i === 0 ? 0.12 : 0.26);
      const segGeo = new THREE.PlaneGeometry(0.14 * (1 - i * 0.14), 0.28);
      segGeo.rotateX(Math.PI / 2);
      const segMesh = new THREE.Mesh(segGeo, scarfMat);
      segMesh.position.z = 0.14;
      segPivot.add(segMesh);
      parent.add(segPivot);
      scarfSegments.push(segPivot);
      parent = segPivot;
    }
  }

  // --- Solar Aether-Wings (flares out on Chasm Glides!) ---
  const wingsGroup = new THREE.Group();
  wingsGroup.position.set(-0.2, 0.34, 0);
  wingsGroup.visible = false;
  torsoPivot.add(wingsGroup);

  let wingLeft = null;
  let wingRight = null;
  if (!isRival) {
    const wingMat = new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const goldFeatherMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });

    const buildWingSide = (sign) => {
      const wg = new THREE.Group();
      for (let f = 0; f < 4; f++) {
        const len = 1.85 - f * 0.32;
        const bladeGeo = new THREE.ConeGeometry(0.16, len, 4);
        bladeGeo.rotateZ(sign * (-Math.PI / 2 + f * 0.18));
        const blade = new THREE.Mesh(bladeGeo, f % 2 === 0 ? goldFeatherMat : wingMat);
        blade.position.set(sign * (len * 0.48), 0.12 - f * 0.16, f * 0.12);
        wg.add(blade);
      }
      return wg;
    };
    wingLeft = buildWingSide(-1);
    wingRight = buildWingSide(1);
    wingsGroup.add(wingLeft, wingRight);
  }

  return {
    root,
    shadowGroup,
    shadowDisc,
    stompRing,
    rig,
    boardPivot,
    bodyGroup,
    torsoPivot,
    leftLeg,
    rightLeg,
    leadArmPivot,
    trailArmPivot,
    headGroup,
    scarfSegments,
    wingsGroup,
    wingLeft,
    wingRight,
    thrusterGlowL,
    thrusterGlowR,
    wingScale: 0,
  };
}

// Apply simulation pose cleanly each frame (zero allocations!)
export function updateRiderActor(actor, snap, tricksSnap, timeSec, courseHeadingRad = 0) {
  const { rig, boardPivot, bodyGroup, torsoPivot, leadArmPivot, trailArmPivot, leftLeg, rightLeg } = actor;

  // Base orientation: course heading + rider yaw/pitch/roll
  rig.rotation.order = 'YXZ';
  rig.rotation.y = -courseHeadingRad - (snap.yaw || 0);
  rig.rotation.x = snap.pitch || 0;
  rig.rotation.z = snap.roll || 0;

  // Reset sub-pivots to neutral riding stance before applying action pose
  boardPivot.position.set(0, 0, 0);
  boardPivot.rotation.set(0, 0, 0);

  const crouchAmt = snap.crouch || 0;
  const airTuck = snap.state === 'air' && !snap.wingsOpen ? 0.24 : 0;
  const kneeBend = Math.min(0.42, crouchAmt * 0.32 + airTuck);

  bodyGroup.position.set(0, 0.06 - kneeBend * 0.45, 0);
  bodyGroup.rotation.set(0, 0, 0);
  leftLeg.scale.y = 1 - kneeBend * 0.45;
  rightLeg.scale.y = 1 - kneeBend * 0.45;
  leftLeg.position.y = 0.42 - kneeBend * 0.22;
  rightLeg.position.y = 0.42 - kneeBend * 0.22;

  torsoPivot.position.set(0, 0.66 - kneeBend * 0.20, 0);
  torsoPivot.rotation.set(0, 0.28, -kneeBend * 0.35);

  // Expressive natural arm balance while carving / riding
  leadArmPivot.rotation.set(-0.35, 0, 0.55 + crouchAmt * 0.3);
  trailArmPivot.rotation.set(0.35, 0, -0.55 - crouchAmt * 0.3);

  const grabId = tricksSnap ? tricksSnap.grabId : null;
  const tweaked = tricksSnap ? tricksSnap.tweaked : false;
  const breakerId = tricksSnap ? tricksSnap.breakerId : null;
  const breakerProg = tricksSnap ? tricksSnap.breakerProg || 0 : 0;

  // --- 1. Signature Detached-Board BREAKER Stunts! ---
  if (breakerId) {
    const p = Math.sin(breakerProg * Math.PI); // 0 -> 1 -> 0 smooth return envelope!
    const spin = breakerProg * Math.PI * 4;
    if (breakerId === 'solar_halo') {
      // Board orbits horizontally around shoulders while rider throws arms wide!
      boardPivot.position.set(Math.cos(spin) * 0.95 * p, 1.15 * p, Math.sin(spin) * 0.95 * p);
      boardPivot.rotation.set(Math.PI * 0.5 * p, spin, 0.3 * p);
      leadArmPivot.rotation.set(0, 0, 1.45 * p);
      trailArmPivot.rotation.set(0, 0, -1.45 * p);
    } else if (breakerId === 'valkyrie_spear') {
      // Board pitches vertical like a sky-javelin while rider stands heroic!
      boardPivot.position.set(0, -0.15 * p, -0.45 * p);
      boardPivot.rotation.set(-1.15 * p, 0, spin * 0.5);
      torsoPivot.rotation.set(0.25 * p, 0.5, 0.2);
      leadArmPivot.rotation.set(-1.8 * p, 0, 0.4);
    } else if (breakerId === 'supernova_flip') {
      // Rider backflips above the hovering spinning board!
      bodyGroup.position.y = 0.06 + 0.85 * p;
      bodyGroup.rotation.x = breakerProg * Math.PI * 2;
      boardPivot.rotation.y = spin;
    } else if (breakerId === 'starfall_spin') {
      // Handstand breakdance on spinning board deck!
      bodyGroup.position.y = 1.25 * p;
      bodyGroup.rotation.z = Math.PI * p;
      bodyGroup.rotation.y = spin * 0.5;
      boardPivot.rotation.y = -spin;
    } else if (breakerId === 'comet_cross') {
      // Crucified Christ Air with board spinning at feet!
      boardPivot.position.set(0.35 * p, 0.45 * p, 0);
      boardPivot.rotation.z = spin * 0.5;
      leadArmPivot.rotation.set(0, 0, 1.55 * p);
      trailArmPivot.rotation.set(0, 0, -1.55 * p);
      torsoPivot.rotation.z = 0.35 * p;
    } else {
      // astral_tornado: Board spun overhead like rotor blades!
      boardPivot.position.set(0, 1.68 * p, 0);
      boardPivot.rotation.y = spin * 1.5;
      leadArmPivot.rotation.set(0, 0, 2.5 * p);
      trailArmPivot.rotation.set(0, 0, -2.5 * p);
    }
  } else if (grabId && snap.state === 'air') {
    // --- 2. Stylish Shredders-Inspired Grabs & Tweaks! ---
    const gDef = GRABS.find((g) => g.id === grabId) || GRABS[0];
    const tw = tweaked ? 1.32 : 1.0;

    if (grabId === 'method' || grabId === 'japan') {
      // Compact arched Method grab: board pulled right up to heel-hand with connected hips!
      boardPivot.position.set(-0.18 * tw, 0.42 * tw, 0);
      boardPivot.rotation.set(0.10 * tw, 0.14 * tw, 0.58 * tw);
      bodyGroup.position.set(-0.12 * tw, 0.34 * tw, 0);
      bodyGroup.rotation.z = 0.44 * tw;
      torsoPivot.rotation.set(-0.12 * tw, 0.32, -0.32 * tw);
      leadArmPivot.rotation.set(0.45, 0, -0.25); // Hand meets pulled-up board edge!
      trailArmPivot.rotation.set(-0.45, 0, -1.85); // Free arm skyward!
    } else if (grabId === 'tail' || grabId === 'crail') {
      boardPivot.position.set(0, 0.22 * tw, -0.08 * tw);
      boardPivot.rotation.x = -0.46 * tw;
      bodyGroup.position.y = 0.22 * tw;
      bodyGroup.rotation.x = -0.24 * tw;
      trailArmPivot.rotation.set(0.95, 0, -0.2);
      leadArmPivot.rotation.set(-0.8, 0, 1.45);
    } else if (grabId === 'nose') {
      boardPivot.position.set(0, 0.22 * tw, 0.08 * tw);
      boardPivot.rotation.x = 0.46 * tw;
      bodyGroup.position.y = 0.22 * tw;
      bodyGroup.rotation.x = 0.24 * tw;
      leadArmPivot.rotation.set(-0.95, 0, 0.2);
      trailArmPivot.rotation.set(0.8, 0, -1.45);
    } else {
      boardPivot.position.set(0.12 * tw, 0.26 * tw, 0);
      boardPivot.rotation.z = gDef.boardTilt * tw;
      boardPivot.rotation.y = tweaked ? 0.34 : 0.10;
      bodyGroup.position.set(0.06 * tw, 0.24 * tw, 0);
      bodyGroup.rotation.z = gDef.boardTilt * 0.55 * tw;
      torsoPivot.rotation.z = -0.45;
      if (gDef.hand === 'right') {
        trailArmPivot.rotation.set(0.65, 0, 0.35);
        leadArmPivot.rotation.set(-0.4, 0, 1.55);
      } else {
        leadArmPivot.rotation.set(-0.65, 0, -0.35);
        trailArmPivot.rotation.set(0.4, 0, -1.55);
      }
    }
  }

  // --- 3. Solar Aether-Wings Smooth Flare ---
  const wantWing = snap.wingsOpen ? 1 : 0;
  actor.wingScale += (wantWing - actor.wingScale) * 0.22;
  if (actor.wingLeft && actor.wingRight) {
    actor.wingsGroup.visible = actor.wingScale > 0.03;
    const s = Math.max(0.001, actor.wingScale);
    actor.wingsGroup.scale.set(s, s, s);
    const flap = Math.sin(timeSec * 8.0) * 0.06;
    actor.wingLeft.rotation.y = -0.18 + flap;
    actor.wingRight.rotation.y = 0.18 - flap;
    if (snap.wingsOpen) {
      leadArmPivot.rotation.set(0, 0, 1.25);
      trailArmPivot.rotation.set(0, 0, -1.25);
    }
  }

  // --- 4. Thruster Flames ---
  if (actor.thrusterGlowL && actor.thrusterGlowR) {
    const boostOn = !!snap.boosting;
    actor.thrusterGlowL.material.opacity = boostOn ? 0.85 : 0.0;
    const flicker = 0.85 + Math.sin(timeSec * 42) * 0.22;
    actor.thrusterGlowL.scale.set(1, 1, boostOn ? flicker : 0.01);
    actor.thrusterGlowR.scale.set(1, 1, boostOn ? flicker : 0.01);
  }

  // --- 5. Wind-Driven Scarf ---
  for (let i = 0; i < actor.scarfSegments.length; i++) {
    const seg = actor.scarfSegments[i];
    const wave = Math.sin(timeSec * 13.5 - i * 0.9) * (0.14 + i * 0.05);
    seg.rotation.y = wave - (snap.roll || 0) * 0.25;
    seg.rotation.x = -0.18 + Math.cos(timeSec * 10.0 - i * 0.7) * 0.08;
  }
}

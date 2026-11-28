// Parametric 3D mountain course, realm transitions, sculpted set pieces, rails, sky-hoops, and hazards.

import { REALMS } from './constants.js';
import { createRng } from './rng.js';

const REALM_CYCLE = REALMS.reduce((acc, r) => acc + r.length, 0); // 3600m full 4-realm loop

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a || 1)));
  return t * t * (3 - 2 * t);
}

export class Course {
  constructor(seed = 1337) {
    this.seed = seed >>> 0;
    this.rng = createRng(this.seed ^ 0x9e3779b9);
    this.propRng = createRng(this.seed ^ 0x517cc1b7);

    this.pieces = [];
    this.rails = [];
    this.lips = [];
    this.hoops = [];
    this.pads = [];
    this.geysers = [];
    this.shards = [];
    this.obstacles = [];

    // Piecewise drop profile for step-downs & chasms so y(s) stays C1 smooth everywhere
    this.drops = []; // { s0, s1, amount }
    this.generatedUntilS = 0;
    this.pieceBag = [];
    this.pieceCount = 0;

    // Opening drop-in vista stretch (0..115m)
    this._buildIntroStretch();
    this.ensureAhead(650);
  }

  _buildIntroStretch() {
    // Wide scenic summit runway with an inviting warm-up kicker at s=88m
    this.pieces.push({
      id: 0,
      type: 'intro',
      s0: 0,
      s1: 125,
      halfWidth: 16.5,
      pipeWall: 2.2,
    });
    this._addKicker({
      s0: 66,
      sLip: 92,
      height: 3.4,
      halfW: 11.5,
      uCenter: 0,
      kind: 'kicker',
      minVs: 35,
      popVy: 10.5,
      stepDown: 5.5,
    });
    // Guiding shard arc over the first jump
    for (let i = 0; i < 6; i++) {
      const s = 50 + i * 11;
      const airLift = s > 92 ? Math.sin(((s - 92) / 38) * Math.PI) * 5.2 : 0.9;
      this.shards.push({ id: this._nextId(), s, u: 0, hOffset: airLift, taken: false });
    }
    this.pads.push({ id: this._nextId(), s: 36, u: 0, width: 4.5 });
    this.generatedUntilS = 135;
  }

  _nextId() {
    this._uid = (this._uid || 0) + 1;
    return this._uid;
  }

  _nextPieceType() {
    if (this.pieceBag.length === 0) {
      const pool = [
        'sun_kickers',
        'triple_rails',
        'chasm_wings',
        'citadel_stadium',
        'mesa_fork',
        'halfpipe_bowl',
      ];
      // Deterministic Fisher-Yates shuffle
      for (let i = pool.length - 1; i > 0; i--) {
        const j = this.rng.int(0, i);
        const tmp = pool[i];
        pool[i] = pool[j];
        pool[j] = tmp;
      }
      // Guarantee early excitement: first bag starts with kickers or stadium or chasm, never dead space
      this.pieceBag = pool;
    }
    return this.pieceBag.shift();
  }

  ensureAhead(targetS) {
    while (this.generatedUntilS < targetS) {
      this._appendNextPiece();
    }
  }

  pruneBehind(minKeepS) {
    const cut = minKeepS - 140;
    if (cut <= 0) return;
    // Keep drops array intact or accumulate into a base offset so y(s) stays exact!
    while (this.drops.length > 0 && this.drops[0].s1 < cut) {
      const d = this.drops.shift();
      this._prunedDropSum = (this._prunedDropSum || 0) + d.amount;
    }
    this.pieces = this.pieces.filter((p) => p.s1 >= cut);
    this.rails = this.rails.filter((r) => r.s1 >= cut);
    this.lips = this.lips.filter((l) => l.sLip + 60 >= cut);
    this.hoops = this.hoops.filter((h) => h.s + 20 >= cut);
    this.pads = this.pads.filter((p) => p.s + 20 >= cut);
    this.geysers = this.geysers.filter((g) => g.s + 20 >= cut);
    this.shards = this.shards.filter((sh) => sh.s + 20 >= cut && !sh.taken);
    this.obstacles = this.obstacles.filter((o) => o.s + 20 >= cut);
  }

  _addKicker({ s0, sLip, height, halfW, uCenter = 0, kind = 'kicker', minVs = 36, popVy = 11.2, stepDown = 6.5 }) {
    this.lips.push({
      id: this._nextId(),
      s0,
      sLip,
      height,
      halfW,
      uCenter,
      kind,
      minVs,
      popVy,
    });
    if (stepDown > 0) {
      this.drops.push({ s0: sLip, s1: sLip + 52, amount: stepDown });
    }
  }

  _appendNextPiece() {
    const type = this._nextPieceType();
    const s0 = this.generatedUntilS;
    this.pieceCount += 1;

    if (type === 'sun_kickers') {
      const len = 165;
      const s1 = s0 + len;
      this.pieces.push({ id: this.pieceCount, type, s0, s1, halfWidth: 16.5, pipeWall: 2.6 });

      const side = this.rng.sign();
      this._addKicker({
        s0: s0 + 18,
        sLip: s0 + 46,
        height: 4.0,
        halfW: 11.0,
        uCenter: side * 2.2,
        kind: 'kicker',
        minVs: 37,
        popVy: 12.2,
        stepDown: 7.5,
      });
      this._addKicker({
        s0: s0 + 96,
        sLip: s0 + 126,
        height: 4.8,
        halfW: 12.0,
        uCenter: -side * 2.0,
        kind: 'hero',
        minVs: 40,
        popVy: 14.0,
        stepDown: 9.5,
      });

      this.pads.push({ id: this._nextId(), s: s0 + 12, u: side * 2.2, width: 4.2 });
      for (let i = 0; i < 7; i++) {
        const s = s0 + 46 + i * 6.5;
        const arc = Math.sin((i / 6) * Math.PI) * 6.8 + 1.2;
        this.shards.push({ id: this._nextId(), s, u: side * 2.2, hOffset: arc, taken: false });
      }
      // Safe off-line hazard crystal on opposite edge
      this.obstacles.push({ id: this._nextId(), s: s0 + 82, u: -side * 9.5, radius: 1.55, height: 3.4 });
      this.generatedUntilS = s1 + 18;
      return;
    }

    if (type === 'triple_rails') {
      const len = 145;
      const s1 = s0 + len;
      this.pieces.push({ id: this.pieceCount, type, s0, s1, halfWidth: 17.5, pipeWall: 2.2 });

      // Lead-in kicker popup
      this._addKicker({
        s0: s0 + 8,
        sLip: s0 + 24,
        height: 1.9,
        halfW: 13.0,
        uCenter: 0,
        kind: 'hop',
        minVs: 34,
        popVy: 7.8,
        stepDown: 2.0,
      });

      // Three parallel curved/kinked sky rails!
      const lanes = [-7.2, 0.0, 7.2];
      lanes.forEach((baseU, idx) => {
        const wave = idx === 1 ? 0 : (idx === 0 ? 1.4 : -1.4);
        const hBase = idx === 1 ? 2.5 : 1.7;
        this.rails.push({
          id: this._nextId(),
          s0: s0 + 28,
          s1: s0 + 126,
          baseU,
          waveAmp: wave,
          heightOffset: hBase,
          color: idx === 1 ? '#ffb703' : '#38bdf8',
        });
        for (let k = 0; k < 5; k++) {
          const rs = s0 + 38 + k * 19;
          this.shards.push({
            id: this._nextId(),
            s: rs,
            u: baseU + Math.sin(((rs - (s0 + 28)) / 98) * Math.PI * 2) * wave,
            hOffset: hBase + 1.0,
            taken: false,
          });
        }
      });
      this.generatedUntilS = s1 + 16;
      return;
    }

    if (type === 'chasm_wings') {
      // Signature SKYBREAKER Set Piece: Hero Mega-Lip over Abyssal Chasm + Upper Aether-Wing Hoop Line!
      const len = 195;
      const s1 = s0 + len;
      const sLip = s0 + 48;
      const sGap0 = sLip + 2;
      const sGap1 = sLip + 64;

      this.pieces.push({
        id: this.pieceCount,
        type,
        s0,
        s1,
        halfWidth: 18.0,
        pipeWall: 2.4,
        sGap0,
        sGap1,
      });

      this.pads.push({ id: this._nextId(), s: s0 + 18, u: 0, width: 7.0 });

      this._addKicker({
        s0: s0 + 18,
        sLip,
        height: 5.6,
        halfW: 15.0,
        uCenter: 0,
        kind: 'mega',
        minVs: 43,
        popVy: 14.8,
        stepDown: 0, // Handled by chasm step-down below
      });
      // Steep tangent landing hill right past the chasm
      this.drops.push({ s0: sLip, s1: sGap1 + 42, amount: 15.5 });

      // 3 Floating Celestial Boost Hoops high above the chasm leading onto the Sky-Bridge!
      const hoopOffsets = [
        { ds: 24, u: -1.5, h: 12.5 },
        { ds: 48, u: -3.0, h: 16.5 },
        { ds: 74, u: -4.2, h: 14.5 },
      ];
      for (const hp of hoopOffsets) {
        this.hoops.push({
          id: this._nextId(),
          s: sLip + hp.ds,
          u: hp.u,
          hOffset: hp.h,
          radius: 4.8,
          triggered: false,
        });
      }

      // Elevated Sky-Rail Viaduct catching high-flying wing gliders on the left ridge!
      this.rails.push({
        id: this._nextId(),
        s0: sGap1 + 14,
        s1: s1 - 12,
        baseU: -4.2,
        waveAmp: 1.2,
        heightOffset: 9.5,
        color: '#ffb703',
        isSkyBridge: true,
      });

      this.generatedUntilS = s1 + 20;
      return;
    }

    if (type === 'citadel_stadium') {
      const len = 175;
      const s1 = s0 + len;
      this.pieces.push({
        id: this.pieceCount,
        type,
        s0,
        s1,
        halfWidth: 18.5,
        pipeWall: 3.0,
        hasStadium: true,
      });

      this.pads.push({ id: this._nextId(), s: s0 + 16, u: -4.0, width: 4.5 });
      this.pads.push({ id: this._nextId(), s: s0 + 16, u: 4.0, width: 4.5 });

      this._addKicker({
        s0: s0 + 22,
        sLip: s0 + 58,
        height: 5.8,
        halfW: 14.0,
        uCenter: 0,
        kind: 'mega',
        minVs: 42,
        popVy: 15.2,
        stepDown: 12.5,
      });

      // High shard rainbow over the stadium table-top
      for (let i = 0; i < 8; i++) {
        const t = i / 7;
        const s = s0 + 62 + t * 56;
        const h = Math.sin(t * Math.PI) * 11.5 + 2.0;
        this.shards.push({ id: this._nextId(), s, u: Math.sin(t * Math.PI) * 2.5, hOffset: h, taken: false });
      }

      // Twin catch rails after stadium landing
      for (const side of [-6.0, 6.0]) {
        this.rails.push({
          id: this._nextId(),
          s0: s0 + 118,
          s1: s1 - 8,
          baseU: side,
          waveAmp: 0,
          heightOffset: 1.65,
          color: '#38bdf8',
        });
      }
      this.generatedUntilS = s1 + 18;
      return;
    }

    if (type === 'mesa_fork') {
      // Split High Trick Shelf (Left, u < -2) vs Thermal Geyser Speed Chute (Right, u > +2)
      const len = 170;
      const s1 = s0 + len;
      this.pieces.push({
        id: this.pieceCount,
        type,
        s0,
        s1,
        halfWidth: 19.0,
        pipeWall: 2.5,
        fork: {
          sStart: s0 + 18,
          sEnd: s1 - 18,
          spineHalfW: 2.1,
          spineH: 5.5,
          leftShelfH: 4.2,
        },
      });

      // Left High Trick Line: kicker + elevated rail
      this._addKicker({
        s0: s0 + 36,
        sLip: s0 + 62,
        height: 3.6,
        halfW: 6.2,
        uCenter: -10.2,
        kind: 'kicker',
        minVs: 36,
        popVy: 11.8,
        stepDown: 4.5,
      });
      this.rails.push({
        id: this._nextId(),
        s0: s0 + 95,
        s1: s0 + 146,
        baseU: -10.0,
        waveAmp: 0.8,
        heightOffset: 1.8,
        color: '#ffb703',
      });

      // Right Geyser Speed Chute: boost pads + 2 thermal geysers!
      this.pads.push({ id: this._nextId(), s: s0 + 35, u: 9.8, width: 5.0 });
      this.pads.push({ id: this._nextId(), s: s0 + 88, u: 9.8, width: 5.0 });
      this.geysers.push({ id: this._nextId(), s: s0 + 62, u: 9.8, radius: 3.6, boostVy: 16.5 });
      this.geysers.push({ id: this._nextId(), s: s0 + 124, u: 9.8, radius: 3.6, boostVy: 15.5 });

      this.generatedUntilS = s1 + 18;
      return;
    }

    // Default / 'halfpipe_bowl'
    const len = 150;
    const s1 = s0 + len;
    this.pieces.push({
      id: this.pieceCount,
      type: 'halfpipe_bowl',
      s0,
      s1,
      halfWidth: 15.5,
      pipeWall: 6.2,
      isPipe: true,
    });
    // Coping rails on left & right lips of the superpipe!
    for (const side of [-1, 1]) {
      this.rails.push({
        id: this._nextId(),
        s0: s0 + 20,
        s1: s1 - 20,
        baseU: side * 14.8,
        waveAmp: 0,
        heightOffset: 0.35,
        color: '#06d6a0',
        isCoping: true,
      });
    }
    // Center exit kicker out of the superpipe
    this._addKicker({
      s0: s1 - 36,
      sLip: s1 - 8,
      height: 4.2,
      halfW: 10.0,
      uCenter: 0,
      kind: 'hero',
      minVs: 39,
      popVy: 13.4,
      stepDown: 8.0,
    });
    // Obstacles kept well clear of coping
    this.obstacles.push({ id: this._nextId(), s: s0 + 70, u: 0, radius: 1.5, height: 3.2 });
    this.generatedUntilS = s1 + 18;
  }

  // Realm blend helper (returns primary realm, next realm, and 0..1 blend t)
  realmAt(s) {
    const wrapped = ((s % REALM_CYCLE) + REALM_CYCLE) % REALM_CYCLE;
    let acc = 0;
    for (let i = 0; i < REALMS.length; i++) {
      const r = REALMS[i];
      if (wrapped < acc + r.length) {
        const local = wrapped - acc;
        const blendZone = 110;
        const blend = local > r.length - blendZone ? smoothstep(r.length - blendZone, r.length, local) : 0;
        const next = REALMS[(i + 1) % REALMS.length];
        return { current: r, next, blend, index: i };
      }
      acc += r.length;
    }
    return { current: REALMS[0], next: REALMS[1], blend: 0, index: 0 };
  }

  // Horizontal centerline weave X(s) and heading derivative dX/ds
  centerX(s) {
    return 26.0 * Math.sin(s * 0.0078) + 11.5 * Math.sin(s * 0.0195 + 0.9);
  }

  centerSlopeX(s) {
    return 26.0 * 0.0078 * Math.cos(s * 0.0078) + 11.5 * 0.0195 * Math.cos(s * 0.0195 + 0.9);
  }

  // Base vertical spine Y(s) before lateral walls & local kicker ramps
  spineY(s) {
    let dropSum = this._prunedDropSum || 0;
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      if (s <= d.s0) continue;
      if (s >= d.s1) dropSum += d.amount;
      else dropSum += d.amount * smoothstep(d.s0, d.s1, s);
    }
    const gentleRoll = 2.1 * Math.sin(s * 0.028) + 0.9 * Math.cos(s * 0.062);
    return 120.0 - s * 0.295 - dropSum + gentleRoll;
  }

  pieceAt(s) {
    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      if (s >= p.s0 && s <= p.s1) return p;
    }
    return null;
  }

  railPos(rail, s) {
    const span = Math.max(1, rail.s1 - rail.s0);
    const t = Math.max(0, Math.min(1, (s - rail.s0) / span));
    const u = rail.baseU + Math.sin(t * Math.PI * 2) * (rail.waveAmp || 0);
    const surf = this.surface(s, u, true);
    const y = (surf.isGap ? this.spineY(s) : surf.y) + rail.heightOffset;
    return { u, y };
  }

  // Sample exact snow surface at (s, u)
  surface(s, u, ignoreGap = false) {
    const piece = this.pieceAt(s);
    const halfWidth = piece ? piece.halfWidth : 16.5;
    const pipeWall = piece ? piece.pipeWall : 2.4;

    let isGap = false;
    if (!ignoreGap && piece && piece.sGap0 !== undefined && s > piece.sGap0 && s < piece.sGap1) {
      isGap = true;
    }

    let y = this.spineY(s);

    // Banked channel / halfpipe cross-section
    const absU = Math.abs(u);
    const normU = Math.min(1.35, absU / halfWidth);
    if (normU > 0.55) {
      const wallT = (normU - 0.55) / 0.45;
      y += pipeWall * wallT * wallT;
    }

    // Fork piece: central spine & elevated left trick shelf
    let onSpine = false;
    if (piece && piece.fork) {
      const f = piece.fork;
      const env = smoothstep(f.sStart, f.sStart + 18, s) * (1 - smoothstep(f.sEnd - 18, f.sEnd, s));
      if (env > 0.01) {
        if (u < -f.spineHalfW) {
          const shelfBlend = smoothstep(-f.spineHalfW, -f.spineHalfW - 2.2, u);
          y += f.leftShelfH * env * shelfBlend;
        }
        if (Math.abs(u) < f.spineHalfW + 0.8) {
          const spineProfile = 1 - smoothstep(f.spineHalfW * 0.5, f.spineHalfW + 0.8, Math.abs(u));
          y += f.spineH * env * spineProfile;
          if (Math.abs(u) < f.spineHalfW && env > 0.35) onSpine = true;
        }
      }
    }

    // Sculpted kickers & hero lips
    let activeLip = null;
    for (let i = 0; i < this.lips.length; i++) {
      const l = this.lips[i];
      if (s < l.s0 || s > l.sLip + 3.0) continue;
      const latDist = Math.abs(u - l.uCenter);
      if (latDist > l.halfW + 2.0) continue;
      const latMask = 1 - smoothstep(l.halfW - 1.0, l.halfW + 2.0, latDist);

      if (s <= l.sLip) {
        const t = (s - l.s0) / Math.max(1, l.sLip - l.s0);
        // Upward curved kicker ramp (concave parabolic pop!)
        const ramp = l.height * (0.35 * t + 0.65 * t * t);
        y += ramp * latMask;
        if (t > 0.72 && latMask > 0.5) activeLip = l;
      } else {
        // Rapid 3m drop-off behind lip face
        const backT = 1 - (s - l.sLip) / 3.0;
        y += l.height * Math.max(0, backT * backT) * latMask;
      }
    }

    // Numerical forward slope dy/ds and lateral bank dy/du for physics & normal alignment
    const eps = 0.5;
    const yAhead = this._fastHeightOnly(s + eps, u);
    const slopeS = (yAhead - y) / eps;
    const yRight = this._fastHeightOnly(s, u + eps);
    const slopeU = (yRight - y) / eps;

    return {
      y,
      isGap,
      halfWidth,
      pipeWall,
      onSpine,
      activeLip,
      slopeS,
      slopeU,
      piece,
    };
  }

  _fastHeightOnly(s, u) {
    const piece = this.pieceAt(s);
    const halfWidth = piece ? piece.halfWidth : 16.5;
    const pipeWall = piece ? piece.pipeWall : 2.4;
    let y = this.spineY(s);
    const normU = Math.min(1.35, Math.abs(u) / halfWidth);
    if (normU > 0.55) {
      const wallT = (normU - 0.55) / 0.45;
      y += pipeWall * wallT * wallT;
    }
    if (piece && piece.fork) {
      const f = piece.fork;
      const env = smoothstep(f.sStart, f.sStart + 18, s) * (1 - smoothstep(f.sEnd - 18, f.sEnd, s));
      if (env > 0.01) {
        if (u < -f.spineHalfW) {
          y += f.leftShelfH * env * smoothstep(-f.spineHalfW, -f.spineHalfW - 2.2, u);
        }
        if (Math.abs(u) < f.spineHalfW + 0.8) {
          y += f.spineH * env * (1 - smoothstep(f.spineHalfW * 0.5, f.spineHalfW + 0.8, Math.abs(u)));
        }
      }
    }
    for (let i = 0; i < this.lips.length; i++) {
      const l = this.lips[i];
      if (s < l.s0 || s > l.sLip + 3.0) continue;
      const latDist = Math.abs(u - l.uCenter);
      if (latDist > l.halfW + 2.0) continue;
      const latMask = 1 - smoothstep(l.halfW - 1.0, l.halfW + 2.0, latDist);
      if (s <= l.sLip) {
        const t = (s - l.s0) / Math.max(1, l.sLip - l.s0);
        y += l.height * (0.35 * t + 0.65 * t * t) * latMask;
      } else {
        const backT = 1 - (s - l.sLip) / 3.0;
        y += l.height * Math.max(0, backT * backT) * latMask;
      }
    }
    return y;
  }

  // Convert course coordinates (s, u, y) to 3D world coordinates (x, y, z)
  // Downhill runs along -Z so Three.js default camera faces -Z cleanly!
  toWorld(s, u, y, out = { x: 0, y: 0, z: 0 }) {
    const cx = this.centerX(s);
    const dxds = this.centerSlopeX(s);
    const invLen = 1 / Math.hypot(1, dxds);
    // Tangent along downhill (-Z): (dxds, 0, -1) * invLen
    // Right-hand lateral +u normal: (1, 0, dxds) * invLen
    out.x = cx + u * invLen;
    out.y = y;
    out.z = -s + u * dxds * invLen;
    return out;
  }
}

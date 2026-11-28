// Broadcast HUD, Peripheral Speed-Streaks Canvas, Loadout Picker, Trick Guide & Results UI.

import { BREAKER_WORD, PHYSICS, RIDER_LOADOUTS } from '../sim/constants.js';

export class HudController {
  constructor({ onStartRun, onSelectLoadout, onToggleAudio, onChangeQuality, inputCtrl }) {
    this.onStartRun = onStartRun;
    this.onSelectLoadout = onSelectLoadout;
    this.onToggleAudio = onToggleAudio;
    this.onChangeQuality = onChangeQuality;
    this.inputCtrl = inputCtrl;

    this.fxCanvas = document.getElementById('fx-overlay');
    this.fxCtx = this.fxCanvas.getContext('2d');

    this.hudRoot = document.getElementById('hud-root');
    this.titleScreen = document.getElementById('title-screen');
    this.resultsScreen = document.getElementById('results-screen');
    this.guideModal = document.getElementById('guide-modal');

    this.selectedMode = 'endless';
    this.selectedLoadoutId = 'sol_valkyrie';
    this.muted = false;
    this.quality = 'high';
    this.showPerf = false;

    this.bestScore = Number(localStorage.getItem('skybreaker.bestScore') || 0);
    this._buildSpineDOM();
    this._buildLoadoutDOM();
    this._bindUIEvents();
    this.resizeOverlay();
    window.addEventListener('resize', () => this.resizeOverlay());
  }

  resizeOverlay() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.fxCanvas.width = Math.floor(window.innerWidth * dpr);
    this.fxCanvas.height = Math.floor(window.innerHeight * dpr);
    this.fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _buildSpineDOM() {
    const lettersEl = document.getElementById('breaker-letters');
    lettersEl.innerHTML = '';
    this.letterNodes = BREAKER_WORD.map((ch) => {
      const span = document.createElement('span');
      span.className = 'breaker-letter';
      span.textContent = ch;
      lettersEl.appendChild(span);
      return span;
    });

    const coilEl = document.getElementById('coil-stack');
    coilEl.innerHTML = '';
    this.coilNodes = [];
    for (let i = 0; i < PHYSICS.coilCount; i++) {
      const seg = document.createElement('div');
      seg.className = 'coil-seg';
      coilEl.appendChild(seg);
      this.coilNodes.push(seg);
    }
  }

  _buildLoadoutDOM() {
    const wrap = document.getElementById('loadout-cards');
    wrap.innerHTML = '';
    this.loadoutBtns = RIDER_LOADOUTS.map((ld) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `loadout-${ld.id}`;
      btn.className = `loadout-btn${ld.id === this.selectedLoadoutId ? ' active' : ''}`;
      btn.innerHTML = `<span class="l-name">${ld.name}</span><span class="l-perk">${ld.perk}</span>`;
      btn.addEventListener('click', () => {
        this.selectedLoadoutId = ld.id;
        this.loadoutBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (this.onSelectLoadout) this.onSelectLoadout(ld.id);
      });
      wrap.appendChild(btn);
      return btn;
    });
  }

  _bindUIEvents() {
    document.getElementById('btn-drop-in').addEventListener('click', () => {
      this.onStartRun(this.selectedMode, this.selectedLoadoutId);
    });
    document.getElementById('btn-retry').addEventListener('click', () => {
      this.onStartRun(this.selectedMode, this.selectedLoadoutId);
    });
    document.getElementById('btn-back-hub').addEventListener('click', () => {
      this.showTitle();
    });

    // Mode chips
    const btnEndless = document.getElementById('mode-endless');
    const btnZen = document.getElementById('mode-zen');
    btnEndless.addEventListener('click', () => {
      this.selectedMode = 'endless';
      btnEndless.classList.add('active');
      btnZen.classList.remove('active');
    });
    btnZen.addEventListener('click', () => {
      this.selectedMode = 'zen';
      btnZen.classList.add('active');
      btnEndless.classList.remove('active');
    });

    // Guide modal
    document.getElementById('btn-open-guide').addEventListener('click', () => {
      this.guideModal.classList.remove('hidden');
    });
    document.getElementById('btn-close-guide').addEventListener('click', () => {
      this.guideModal.classList.add('hidden');
    });

    // Audio, Quality & FPS toggles
    const muteBtns = [document.getElementById('btn-mute-title'), document.getElementById('btn-mute-hud')];
    muteBtns.forEach((b) =>
      b.addEventListener('click', () => {
        this.muted = !this.muted;
        muteBtns.forEach((x) => (x.textContent = this.muted ? 'SOUND: OFF' : 'SOUND: ON'));
        if (this.onToggleAudio) this.onToggleAudio(this.muted);
      })
    );

    const qualBtn = document.getElementById('btn-quality');
    qualBtn.addEventListener('click', () => {
      this.quality = this.quality === 'high' ? 'fast' : 'high';
      qualBtn.textContent = this.quality === 'fast' ? 'GFX: 60FPS FAST' : 'GFX: HIGH';
      if (this.onChangeQuality) this.onChangeQuality(this.quality);
    });

    const perfBtn = document.getElementById('btn-perf-hud');
    perfBtn.addEventListener('click', () => {
      this.showPerf = !this.showPerf;
      document.getElementById('hud-perf-chip').classList.toggle('hidden', !this.showPerf);
    });

    document.getElementById('btn-end-run').addEventListener('click', () => {
      this.showTitle();
    });

    // Touch / Mouse Quick-Pads
    if (this.inputCtrl) {
      this.inputCtrl.bindPadButton(document.getElementById('pad-boost'), (down) => {
        this.inputCtrl.padBoost = down;
      });
      this.inputCtrl.bindPadButton(document.getElementById('pad-grab'), (down) => {
        this.inputCtrl.padGrab = down ? 'method' : null;
      });
      this.inputCtrl.bindPadButton(document.getElementById('pad-wings'), (down) => {
        this.inputCtrl.padWings = down;
      });
      this.inputCtrl.bindPadButton(document.getElementById('pad-breaker'), (down) => {
        if (down) {
          this.inputCtrl.padBreaker = true;
          this.inputCtrl.justPressedJump = true; // Also acts as Reshred Snap when bailed!
        }
      });
    }
  }

  showTitle() {
    this.titleScreen.classList.remove('hidden');
    this.resultsScreen.classList.add('hidden');
    this.hudRoot.classList.add('hidden');
    document.getElementById('title-best-score').textContent =
      this.bestScore > 0 ? `BEST RUN: ${this.bestScore.toLocaleString()} PTS` : 'READY FOR FIRST DESCENT';
    this.fxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  showInRun() {
    this.titleScreen.classList.add('hidden');
    this.resultsScreen.classList.add('hidden');
    this.hudRoot.classList.remove('hidden');
  }

  showResults(game) {
    this.hudRoot.classList.add('hidden');
    this.titleScreen.classList.add('hidden');
    this.resultsScreen.classList.remove('hidden');
    this.fxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    const finalScore = Math.round(game.score);
    const isNewRecord = finalScore > this.bestScore;
    if (isNewRecord) {
      this.bestScore = finalScore;
      localStorage.setItem('skybreaker.bestScore', String(finalScore));
    }

    document.getElementById('res-kicker').textContent = isNewRecord
      ? '★ NEW PERSONAL RECORD!'
      : game.gameOverReason || 'DESCENT COMPLETE';
    document.getElementById('res-score').textContent = finalScore.toLocaleString();
    document.getElementById('res-best-combo').textContent = game.tricks.bestCombo.toLocaleString();
    document.getElementById('res-best-trick').textContent =
      game.tricks.bestSingleTrick > 0
        ? `${game.tricks.bestSingleTrickName} (${game.tricks.bestSingleTrick.toLocaleString()})`
        : '—';
    document.getElementById('res-dist').textContent = `${Math.round(game.distance).toLocaleString()} m`;
    document.getElementById('res-rank').textContent = `${this._ordinal(game.packRank)} / ${game.packTotal}`;
    document.getElementById('res-breakers').textContent = `${game.tricks.totalBreakers} Breakers · ${game.tricks.totalHoops} Sky-Hoops`;
    document.getElementById('res-replay-tag').textContent = game.bestReplay
      ? `LIVE REPLAY: ${game.bestReplay.trickName}`
      : 'SUMMIT FLYOVER';
  }

  _ordinal(n) {
    if (n === 1) return '1st';
    if (n === 2) return '2nd';
    if (n === 3) return '3rd';
    return `${n}th`;
  }

  update(game, perfStats, timeSec) {
    const h = game.hudState();

    // Score & Sub-stats
    const liveDisplayScore = h.score;
    document.getElementById('hud-score-num').textContent = liveDisplayScore.toLocaleString();
    document.getElementById('hud-rank-chip').textContent = `PACK ${this._ordinal(h.packRank)} / ${h.packTotal}`;

    const surgeEl = document.getElementById('hud-surge-chip');
    if (game.mode === 'zen') {
      surgeEl.textContent = 'ZEN FREERIDE';
      surgeEl.classList.remove('danger');
    } else {
      surgeEl.textContent = h.eclipseDanger ? `⚠ SURGE ${h.eclipseGap}m!` : `SURGE +${h.eclipseGap}m`;
      surgeEl.classList.toggle('danger', h.eclipseDanger);
    }

    const draftEl = document.getElementById('hud-draft-chip');
    draftEl.classList.toggle('hidden', !h.drafting);

    if (this.showPerf && perfStats) {
      document.getElementById('hud-perf-chip').textContent =
        `${perfStats.fps} FPS · ${perfStats.draws} DRAWS`;
    }

    // Realm Horizon Bar
    document.getElementById('hud-realm-bar').textContent = `${h.realmName} · ${h.distanceM} M`;

    // Live Slanted Combo Box
    const comboBox = document.getElementById('hud-combo-box');
    const activeComboTotal = Math.round((h.comboPoints + (h.liveAirPts || 0)) * h.comboMult);
    if (activeComboTotal > 0 || h.liveTrick) {
      comboBox.style.opacity = '1';
      document.getElementById('hud-combo-pts').textContent = activeComboTotal.toLocaleString();
      document.getElementById('hud-combo-mult').textContent = `×${h.comboMult}`;
      document.getElementById('hud-combo-timer').style.transform = `scaleX(${(h.liveAirPts > 0 ? 1 : h.comboTimerRatio).toFixed(3)})`;
      document.getElementById('hud-live-trick').textContent = h.liveTrick;
    } else {
      comboBox.style.opacity = '0';
    }

    // Stacking Trick Feed Pills (only re-render DOM when top pill id or count changes!)
    const pillSig = h.feedPills.map((p) => p.id).join(',');
    if (this._lastPillSig !== pillSig) {
      this._lastPillSig = pillSig;
      const feedEl = document.getElementById('hud-trick-feed');
      feedEl.innerHTML = '';
      for (const p of h.feedPills) {
        const div = document.createElement('div');
        const isDanger = p.color === '#ff2b6a';
        div.className = `trick-pill${isDanger ? ' danger-pill' : ''}`;
        const badgeText = p.isNew ? 'NEW!' : p.isRepeat ? 'REPEAT' : p.tag || 'STYLE';
        const ptsHtml = p.pts > 0 ? `<span class="pill-pts">+${p.pts.toLocaleString()}</span>` : '';
        div.innerHTML = `<span class="badge-tag">${badgeText}</span><span class="pill-title">${p.title}</span>${ptsHtml}`;
        feedEl.appendChild(div);
      }
    }

    // 12-Coil Spine & B-R-E-A-K-E-R Letters
    const inFrenzy = h.frenzyTimer > 0;
    for (let i = 0; i < this.letterNodes.length; i++) {
      const ln = this.letterNodes[i];
      ln.className = `breaker-letter${inFrenzy ? ' frenzy' : i < h.lettersLit ? ' lit' : ''}`;
    }
    for (let i = 0; i < this.coilNodes.length; i++) {
      const seg = this.coilNodes[i];
      if (inFrenzy) {
        seg.className = 'coil-seg on-frenzy';
      } else if (i < h.coilsFilled) {
        seg.className = `coil-seg ${i < 4 ? 'on-low' : i < 8 ? 'on-mid' : 'on-high'}`;
      } else {
        seg.className = 'coil-seg';
      }
    }

    // Speedometer & Thruster Gauge
    document.getElementById('hud-speed-num').textContent = String(h.speedKmh);
    document.getElementById('hud-thruster-fill').style.width = `${Math.round(h.adrenaline * 100)}%`;
    document.getElementById('hud-thruster-label').textContent = inFrenzy
      ? `FRENZY ${h.frenzyTimer.toFixed(0)}S`
      : 'THRUSTER';

    // Contextual Action Quick-Pads (key-hint spans auto-hide on narrow/touch viewports)
    const wingBtn = document.getElementById('pad-wings');
    wingBtn.classList.toggle('ready-wings', h.canOpenWings || h.wingsOpen);
    wingBtn.innerHTML = h.wingsOpen ? 'WINGS ON!' : 'WINGS <span class="key-hint">[E]</span>';

    const brkBtn = document.getElementById('pad-breaker');
    if (h.canReshred) {
      brkBtn.className = 'touch-pad-btn ready-reshred';
      brkBtn.innerHTML = 'RESHRED! <span class="key-hint">[SPACE]</span>';
    } else {
      brkBtn.className = `touch-pad-btn${h.canBreaker ? ' ready-breaker' : ''}`;
      brkBtn.innerHTML = h.canBreaker
        ? '★ BREAKER! <span class="key-hint">[F]</span>'
        : 'BREAKER <span class="key-hint">[F]</span>';
    }

    // Peripheral Speed Streaks & Danger Vignette on 2D Overlay
    this._drawPeripheralOverlay(h, game.rider.boosting || inFrenzy, timeSec);
  }

  _drawPeripheralOverlay(h, boosting, timeSec) {
    const ctx = this.fxCtx;
    const w = window.innerWidth;
    const hgt = window.innerHeight;
    ctx.clearRect(0, 0, w, hgt);

    // 1. Riders Republic-style Peripheral Speed Streaks at >108 KM/H (outer 18% only!)
    const speedIntensity = Math.max(0, Math.min(1, (h.speedKmh - 104) / 55)) + (boosting ? 0.35 : 0);
    if (speedIntensity > 0.05) {
      const cx = w * 0.5;
      const cy = hgt * 0.46;
      const innerR = Math.min(w, hgt) * 0.42;
      const outerR = Math.hypot(cx, cy) * 1.05;
      ctx.save();
      ctx.lineWidth = boosting ? 2.2 : 1.4;
      const isFrenzy = h.frenzyTimer > 0;
      ctx.strokeStyle = isFrenzy
        ? `rgba(255, 183, 3, ${(0.28 * speedIntensity).toFixed(2)})`
        : `rgba(226, 242, 254, ${(0.22 * speedIntensity).toFixed(2)})`;

      const lines = 26;
      for (let i = 0; i < lines; i++) {
        const ang = (i / lines) * Math.PI * 2 + Math.sin(timeSec * 19 + i * 3.1) * 0.04;
        const r0 = innerR + ((i * 37 + Math.floor(timeSec * 900)) % 90);
        const r1 = Math.min(outerR, r0 + 55 + speedIntensity * 65);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
        ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Danger Crimson Edge Pulse ONLY when Eclipse Surge < 42m (#ff2b6a rule!)
    if (h.eclipseDanger) {
      const pulse = 0.16 + Math.sin(timeSec * 10) * 0.07;
      const grad = ctx.createRadialGradient(w / 2, hgt / 2, Math.min(w, hgt) * 0.35, w / 2, hgt / 2, Math.max(w, hgt) * 0.72);
      grad.addColorStop(0, 'rgba(255, 43, 106, 0)');
      grad.addColorStop(1, `rgba(255, 43, 106, ${pulse.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, hgt);
    }
  }
}

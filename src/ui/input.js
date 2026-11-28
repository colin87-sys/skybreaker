// Unified Desktop Keyboard + One-Thumb Mobile Touch Gestures + Contextual Touch Action Pads.

export class InputController {
  constructor(canvasEl, onFirstInteract) {
    this.canvas = canvasEl;
    this.onFirstInteract = onFirstInteract;
    this.keys = new Set();
    this.justPressedJump = false;
    this.justPressedBreaker = false;
    this.justRailHopDir = 0;

    // Primary touch drag (World 1 linear stick: anchor where thumb lands, 95px full deflection, zero deadzone!)
    this.primaryTouchId = null;
    this.anchorX = 0;
    this.anchorY = 0;
    this.dragX = 0;
    this.dragY = 0;
    this.touchStartMs = 0;
    this.secondFingerBoost = false;
    this.touchGrabId = null;

    // Optional on-screen quick-pad states for mobile/tablet/mouse
    this.padBoost = false;
    this.padWings = false;
    this.padGrab = null;
    this.padBreaker = false;

    this._bindKeyboard();
    this._bindTouch();
  }

  _notifyInteract() {
    if (this.onFirstInteract) this.onFirstInteract();
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this._notifyInteract();
      const wasDown = this.keys.has(e.code);
      this.keys.add(e.code);

      if (!wasDown) {
        if (e.code === 'Space') {
          this.justPressedJump = true;
        }
        if (e.code === 'KeyF' || e.code === 'KeyB') {
          this.justPressedBreaker = true;
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      // Releasing charged Space also triggers pop on lip!
      if (e.code === 'Space') {
        this.justPressedJump = true;
      }
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
    });
  }

  _bindTouch() {
    const el = this.canvas;
    if (!el) return;

    el.addEventListener(
      'touchstart',
      (e) => {
        this._notifyInteract();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (this.primaryTouchId === null) {
            this.primaryTouchId = t.identifier;
            this.anchorX = t.clientX;
            this.anchorY = t.clientY;
            this.dragX = 0;
            this.dragY = 0;
            this.touchStartMs = performance.now();

            // Quadrant grab mapping when tapping in air
            const rx = t.clientX / Math.max(1, window.innerWidth);
            const ry = t.clientY / Math.max(1, window.innerHeight);
            if (rx < 0.5 && ry < 0.55) this.touchGrabId = 'method';
            else if (rx >= 0.5 && ry < 0.55) this.touchGrabId = 'stalefish';
            else if (rx < 0.5) this.touchGrabId = 'indy';
            else this.touchGrabId = 'tail';
          } else {
            // Second finger held = Thruster Boost!
            this.secondFingerBoost = true;
          }
        }
      },
      { passive: true }
    );

    el.addEventListener(
      'touchmove',
      (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.primaryTouchId) {
            const dx = t.clientX - this.anchorX;
            const dy = t.clientY - this.anchorY;
            this.dragX = Math.max(-1, Math.min(1, dx / 92));
            this.dragY = Math.max(-1, Math.min(1, dy / 92));
          }
        }
      },
      { passive: true }
    );

    const endTouch = (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.primaryTouchId) {
          const dtMs = performance.now() - this.touchStartMs;
          const dx = t.clientX - this.anchorX;
          const dy = t.clientY - this.anchorY;

          // Upward flick or quick tap = Pop / Reshred Snap!
          if (dy < -28 && dtMs < 340) {
            this.justPressedJump = true;
          } else if (Math.hypot(dx, dy) < 16 && dtMs < 240) {
            this.justPressedJump = true;
          }
          // Sideways quick flick = Rail Transfer!
          if (Math.abs(dx) > 36 && Math.abs(dy) < 35 && dtMs < 280) {
            this.justRailHopDir = dx > 0 ? 1 : -1;
            this.justPressedJump = true;
          }

          this.primaryTouchId = null;
          this.dragX = 0;
          this.dragY = 0;
          this.touchGrabId = null;
        } else {
          this.secondFingerBoost = e.touches.length >= 2;
        }
      }
    };

    el.addEventListener('touchend', endTouch, { passive: true });
    el.addEventListener('touchcancel', endTouch, { passive: true });
  }

  bindPadButton(el, onStateChange) {
    if (!el) return;
    const down = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._notifyInteract();
      onStateChange(true);
    };
    const up = (e) => {
      e.preventDefault();
      e.stopPropagation();
      onStateChange(false);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
  }

  sample(riderState = 'ground') {
    const k = this.keys;

    let steerX = this.dragX;
    if (k.has('ArrowLeft') || k.has('KeyA')) steerX -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) steerX += 1;
    steerX = Math.max(-1, Math.min(1, steerX));

    let flipY = this.dragY;
    if (k.has('ArrowUp') || k.has('KeyW')) flipY -= 1;
    if (k.has('ArrowDown') || k.has('KeyS')) flipY += 1;
    flipY = Math.max(-1, Math.min(1, flipY));

    const crouch =
      riderState === 'ground' &&
      (k.has('Space') || k.has('ArrowDown') || k.has('KeyS') || this.dragY > 0.45);

    const butter =
      riderState === 'ground' &&
      (k.has('ArrowUp') || k.has('KeyW') || this.dragY < -0.55) &&
      !k.has('Space');

    let grabId = this.padGrab;
    if (!grabId && riderState === 'air' && this.primaryTouchId !== null && Math.hypot(this.dragX, this.dragY) < 0.22) {
      grabId = this.touchGrabId;
    }
    if (k.has('KeyJ') || k.has('Digit1') || k.has('KeyQ')) grabId = 'method';
    else if (k.has('KeyK') || k.has('Digit2') || k.has('KeyZ')) grabId = 'indy';
    else if (k.has('KeyL') || k.has('Digit3') || k.has('KeyC')) grabId = 'stalefish';
    else if (k.has('KeyI') || k.has('Digit4') || k.has('KeyV')) grabId = 'tail';
    else if (k.has('KeyU')) grabId = 'japan';
    else if (k.has('KeyO')) grabId = 'nose';

    const boostHeld =
      k.has('ShiftLeft') || k.has('ShiftRight') || this.secondFingerBoost || this.padBoost;

    const wingsHeld = k.has('KeyE') || this.padWings;

    const breakerPressed =
      this.justPressedBreaker ||
      this.padBreaker ||
      (riderState === 'air' && boostHeld && !!grabId);

    const out = {
      steerX,
      flipY: -flipY, // Up key (-1) -> +1 backflip pitch feel!
      crouch,
      butter,
      grabId,
      boostHeld,
      wingsHeld,
      breakerPressed,
      jumpPressed: this.justPressedJump,
      railHopDir: this.justRailHopDir,
    };

    this.justPressedJump = false;
    this.justPressedBreaker = false;
    this.justRailHopDir = 0;
    this.padBreaker = false;
    return out;
  }
}

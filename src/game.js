(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  /**
   * Drives simulation for the single-screen acoustic workshop:
   * swinging pendant lamp, filament flicker, lathe pilot pulse,
   * drifting dust motes, smooth pointer lantern, and rig interaction.
   */
  class Game {
    constructor(canvasManager, renderer, workshopScene, interaction, marbles, config) {
      this.canvasManager = canvasManager;
      this.renderer = renderer;
      this.workshopScene = workshopScene;
      this.interaction = interaction;
      this.marbles = marbles;
      this.config = config;

      this.showDebug = config.showDebugOverlay;
      this.showStationLabels = config.showStationLabels;
      this.lanternEnabled = config.enablePointerLantern;
      this.onUIStateChange = null;

      this.pointer = {
        x: config.logicalWidth / 2,
        y: config.logicalHeight / 2,
        targetX: config.logicalWidth / 2,
        targetY: config.logicalHeight / 2,
        active: false
      };

      this.hoveredStation = null;
      this.onFailure = null;
      this.training = { inspected: false, adjusted: false, droppedMarble: false };
      this.state = this._createInitialState();

      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerLeave = this._handlePointerLeave.bind(this);
      this._onPointerDown = this._handlePointerDown.bind(this);
    }

    _createDustMotes(count) {
      const motes = [];
      let seed = 88421;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      for (let i = 0; i < count; i++) {
        motes.push({
          x: rand() * this.config.logicalWidth,
          y: rand() * this.config.logicalHeight,
          vx: (rand() - 0.5) * 9,
          vy: -3 - rand() * 8,
          size: 0.9 + rand() * 1.9,
          alpha: 0.28 + rand() * 0.52,
          phase: rand() * Math.PI * 2
        });
      }
      return motes;
    }

    _createInitialState() {
      const l = this.config.lighting;
      return {
        elapsed: 0,
        flickerTimer: 3.5,
        flickerBurst: 0,
        pilotPulse: 0.5,
        centralPressure: 55,
        integrity: 100,
        damaged: false,
        shakeTime: 0,
        lamp: {
          angle: 0,
          x: l.lampPivotX,
          y: l.lampPivotY + l.lampCableLength,
          poolX: l.lampPivotX,
          poolY: 342,
          intensity: 1
        },
        motes: this._createDustMotes(78)
      };
    }

    init() {
      const canvas = this.canvasManager.canvas;
      canvas.addEventListener('pointermove', this._onPointerMove);
      canvas.addEventListener('pointerleave', this._onPointerLeave);
      canvas.addEventListener('pointerdown', this._onPointerDown);
    }

    destroy() {
      const canvas = this.canvasManager.canvas;
      canvas.removeEventListener('pointermove', this._onPointerMove);
      canvas.removeEventListener('pointerleave', this._onPointerLeave);
      canvas.removeEventListener('pointerdown', this._onPointerDown);
    }

    emergencyRelease() {
      const s = this.state;
      if (s.damaged) return false;
      this.interaction.setRangeControl('main-bench', 'micrometer', 3.4);
      this.interaction.setRangeControl('carving-bench', 'vice', 45);
      this.interaction.setRangeControl('precision-bench', 'dialZero', 0);
      s.centralPressure = Math.min(s.centralPressure, 50);
      s.shakeTime = 0;
      this._notifyUI();
      return true;
    }

    reset() {
      this.state = this._createInitialState();
      this.hoveredStation = null;
      this.training = { inspected: false, adjusted: false, droppedMarble: false };
      this.interaction.reset();
      if (this.marbles) this.marbles.reset();
      this.focusLanternOnStation();
      this._notifyUI();
    }

    toggleDebug() {
      this.showDebug = !this.showDebug;
      return this.showDebug;
    }

    toggleLantern() {
      this.lanternEnabled = !this.lanternEnabled;
      return this.lanternEnabled;
    }

    toggleLabels() {
      this.showStationLabels = !this.showStationLabels;
      return this.showStationLabels;
    }

    focusLanternOnStation() {
      const anchor = this.interaction.getFocusAnchor();
      this.pointer.targetX = anchor.x;
      this.pointer.targetY = anchor.y;
      this.pointer.active = true;
    }

    moveRig(delta) {
      this.interaction.moveBy(delta);
      this.focusLanternOnStation();
      this._notifyUI();
    }

    jumpToRig(index) {
      if (this.interaction.focusIndex(index)) {
        this.focusLanternOnStation();
        this._notifyUI();
      }
    }

    toggleInspect() {
      this.interaction.toggleInspecting();
      if (this.interaction.inspecting) this.training.inspected = true;
      this.focusLanternOnStation();
      this._notifyUI();
    }

    closeInspect() {
      if (this.interaction.inspecting) {
        this.interaction.setInspecting(false);
        this._notifyUI();
      }
    }

    adjustPrimaryControl(dir) {
      const changed = this.interaction.adjustPrimaryRange(dir);
      if (changed) {
        this.training.adjusted = true;
        this._notifyUI();
      }
    }

    triggerPrimaryAction() {
      const changed = this.interaction.triggerPrimaryAction();
      if (changed) {
        this._notifyUI();
      }
    }

    _notifyUI() {
      if (typeof this.onUIStateChange === 'function') {
        this.onUIStateChange();
      }
    }

    update(dt) {
      const s = this.state;
      const l = this.config.lighting;
      const w = this.config.logicalWidth;
      const h = this.config.logicalHeight;

      s.elapsed += dt;
      this.interaction.update(dt);
      if (this.marbles) this.marbles.update(dt, this.interaction);

      // Gentle overhead lamp pendulum sway
      const swayAngle = Math.sin(s.elapsed * 0.85) * 0.085 + Math.sin(s.elapsed * 0.37) * 0.025;
      s.lamp.angle = swayAngle;
      s.lamp.x = l.lampPivotX + Math.sin(swayAngle) * l.lampCableLength;
      s.lamp.y = l.lampPivotY + Math.cos(swayAngle) * l.lampCableLength;
      s.lamp.poolX = l.lampPivotX + Math.sin(swayAngle) * 320;
      s.lamp.poolY = 344;

      // Sparse realistic tungsten filament flicker (intensifies under high pressure)
      s.flickerTimer -= dt * (s.centralPressure >= 55 ? 2.2 : 1);
      if (s.flickerTimer <= 0) {
        s.flickerBurst = (s.centralPressure >= 80 ? 0.42 : 0.24) + Math.random() * 0.35;
        s.flickerTimer = 3.2 + Math.random() * 5.2;
      }

      if (s.flickerBurst > 0) {
        s.flickerBurst = Math.max(0, s.flickerBurst - dt);
        const stutter = Math.sin(s.elapsed * 78) * Math.sin(s.elapsed * 33);
        s.lamp.intensity = stutter > 0.2 ? 0.38 : 0.86;
      } else {
        s.lamp.intensity = 0.96 + Math.sin(s.elapsed * 2.4) * 0.03;
      }

      // Lathe pilot glow reacts to its power switch control
      const latheOn = this.interaction.getControlValue('lathe', 'power');
      s.pilotPulse = latheOn ? 0.5 + 0.5 * Math.sin(s.elapsed * 1.9) : 0;

      // Compute combined central pressure from the 3 micrometer workbench rigs
      const mainOpening = this.interaction.getControlValue('main-bench', 'micrometer') ?? 2.85;
      const mainLocked = Boolean(this.interaction.getControlValue('main-bench', 'clamp'));
      const mainP = (mainLocked ? 40 : 12) + ((5 - mainOpening) / 5) * 60;
      const carveP = this.interaction.getControlValue('carving-bench', 'vice') ?? 60;
      const calOffset = this.interaction.getControlValue('precision-bench', 'dialZero') ?? 0.04;
      const calP = 50 + calOffset * 40;
      const targetCentral = Math.max(0, Math.min(100, (mainP * 0.5) + (carveP * 0.3) + (calP * 0.2)));
      s.centralPressure += (targetCentral - s.centralPressure) * (1 - Math.exp(-dt * 9));

      // Critical redline mechanical damage & viewport shake (stricter threshold in Level 2)
      const redlineThreshold = this.interaction.level >= 2 ? 72 : 80;
      if (s.centralPressure >= redlineThreshold && !s.damaged) {
        const overload = (s.centralPressure - redlineThreshold) / (100 - redlineThreshold);
        const drainRate = (this.interaction.level >= 2 ? 12 : 8) + overload * 16;
        s.integrity = Math.max(0, s.integrity - drainRate * dt);
        s.shakeTime = Math.min(1, s.shakeTime + dt * 4);
        if (s.integrity <= 0) {
          s.damaged = true;
          this.interaction.setInspecting(false);
          if (typeof this.onFailure === 'function') this.onFailure();
          this._notifyUI();
        }
      } else {
        s.shakeTime = Math.max(0, s.shakeTime - dt * 5);
      }

      // Ease pointer lantern slightly for organic handheld weight
      const ease = 1 - Math.exp(-dt * 11);
      this.pointer.x += (this.pointer.targetX - this.pointer.x) * ease;
      this.pointer.y += (this.pointer.targetY - this.pointer.y) * ease;

      // Update floating dust / sawdust motes
      for (let i = 0; i < s.motes.length; i++) {
        const m = s.motes[i];
        m.x += (m.vx + Math.sin(s.elapsed * 0.65 + m.phase) * 4) * dt;
        m.y += m.vy * dt;

        if (m.y < -8) {
          m.y = h + 8;
          m.x = (m.x + w * 0.37) % w;
        }
        if (m.x < -8) m.x = w + 8;
        if (m.x > w + 8) m.x = -8;
      }
    }

    render(_alpha, stats, paused) {
      const r = this.renderer;
      const s = this.state;
      const shutterVal = this.interaction.getControlValue('window', 'shutter');
      const shutterFactor = typeof shutterVal === 'number' ? shutterVal / 100 : 0.7;

      r.beginFrame();
      if (s.shakeTime > 0 && !s.damaged) {
        const mag = s.shakeTime * 3.5;
        r.ctx.save();
        r.ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }
      r.drawWorkshopBase();
      r.drawMoonlightShaft(s.elapsed, shutterFactor);
      r.drawPendantCone(s.lamp);
      r.drawLathePilotGlow(s.pilotPulse);
      r.drawDustMotes(s.motes, s.lamp, this.pointer, this.lanternEnabled);
      r.drawDarknessLightmap(s.lamp, this.pointer, this.lanternEnabled, s.pilotPulse);
      r.drawPendantFixture(s.lamp);
      r.drawAtmospherePost(s.elapsed);
      r.drawCentralPressureGauge(s.centralPressure, s.elapsed);
      if (this.marbles) this.marbles.render(r.ctx, this.interaction);
      r.drawHorrorEffects(s.elapsed, s.centralPressure, s.integrity);
      const summary = this.interaction.getCalibrationSummary();
      const activeMarbles = this.marbles ? this.marbles.marbles : [];
      const anyFalling = activeMarbles.some((m) => m.falling);
      const marbleStatus = activeMarbles.length === 0
        ? 'IDLE'
        : anyFalling ? 'FALLING' : `ROLLING (${activeMarbles.length})`;
      const objective = summary.allDone
        ? (this.interaction.level === 1 ? 'Press M to test marbles or N for Level 2' : 'Workshop mastered — press R to replay')
        : this.interaction.inspecting
          ? 'Turn thimble (Drag / W,S) into target range'
          : 'Select a workbench rig and press E to calibrate';

      r.drawCalibrationHud(summary, s.elapsed, {
        level: this.interaction.level,
        activeRig: this.interaction.getFocusedStation().name,
        pressure: s.centralPressure,
        marbleStatus,
        integrity: s.integrity,
        inspecting: this.interaction.inspecting,
        objective
      });
      r.drawIntegrityHud(s.integrity, s.centralPressure >= (this.interaction.level >= 2 ? 72 : 80), s.damaged, s.elapsed);
      r.drawTrainingChecklist(
        this.training,
        this.interaction.getCalibrationSummary(),
        this.marbles ? this.marbles.marbles.length > 0 : false
      );

      if (s.shakeTime > 0 && !s.damaged) {
        r.ctx.restore();
      }

      r.drawFocusedStationRing(
        this.interaction.getFocusedStation(),
        s.elapsed,
        this.interaction.inspecting
      );

      if (!this.interaction.inspecting) {
        r.drawStationOverlay(this.hoveredStation, this.showStationLabels);
      }

      if (this.showDebug) {
        r.drawDebugOverlay(stats, this.canvasManager.getMetrics());
      }

      if (paused) {
        r.drawPausedBanner();
      }

      r.endFrame();
    }

    _handlePointerMove(event) {
      const pos = this.canvasManager.clientToLogical(event.clientX, event.clientY);
      this.pointer.targetX = pos.x;
      this.pointer.targetY = pos.y;
      if (!this.pointer.active) {
        this.pointer.x = pos.x;
        this.pointer.y = pos.y;
        this.pointer.active = true;
      }
      this.hoveredStation = this.workshopScene.getStationAt(pos.x, pos.y);
    }

    _handlePointerLeave() {
      this.pointer.active = false;
      this.hoveredStation = null;
    }

    _handlePointerDown(event) {
      if (event.button !== 0) return;
      const pos = this.canvasManager.clientToLogical(event.clientX, event.clientY);
      const clicked = this.workshopScene.getStationAt(pos.x, pos.y);
      if (!clicked) return;

      const current = this.interaction.getFocusedStation();
      if (current && current.id === clicked.id) {
        this.interaction.toggleInspecting();
      } else {
        this.interaction.focusStationById(clicked.id);
        this.interaction.setInspecting(false);
      }
      this.focusLanternOnStation();
      this._notifyUI();
    }
  }

  App.Game = Game;
})(window);

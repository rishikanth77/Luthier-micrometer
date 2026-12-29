(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  /**
   * Owns game state, simulation updates, and scene rendering calls.
   * Replace the placeholder orbital marker with your own entities and systems.
   */
  class Game {
    constructor(canvasManager, renderer, config) {
      this.canvasManager = canvasManager;
      this.renderer = renderer;
      this.config = config;

      this.showDebug = config.showDebugOverlay;
      this.pointer = { x: 0, y: 0, active: false };
      this.state = this._createInitialState();

      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerLeave = this._handlePointerLeave.bind(this);
    }

    _createInitialState() {
      return {
        elapsed: 0,
        orbitAngle: 0,
        orbitRadius: 185,
        markerAngle: 0,
        markerX: this.config.logicalWidth / 2 + 185,
        markerY: this.config.logicalHeight / 2
      };
    }

    init() {
      const canvas = this.canvasManager.canvas;
      canvas.addEventListener('pointermove', this._onPointerMove);
      canvas.addEventListener('pointerleave', this._onPointerLeave);
    }

    destroy() {
      const canvas = this.canvasManager.canvas;
      canvas.removeEventListener('pointermove', this._onPointerMove);
      canvas.removeEventListener('pointerleave', this._onPointerLeave);
    }

    reset() {
      this.state = this._createInitialState();
    }

    toggleDebug() {
      this.showDebug = !this.showDebug;
      return this.showDebug;
    }

    update(dt) {
      const s = this.state;
      const cx = this.config.logicalWidth / 2;
      const cy = this.config.logicalHeight / 2;

      s.elapsed += dt;
      s.orbitAngle += dt * 0.85;
      s.markerAngle += dt * 2.2;
      s.markerX = cx + Math.cos(s.orbitAngle) * s.orbitRadius;
      s.markerY = cy + Math.sin(s.orbitAngle) * s.orbitRadius * 0.65;
    }

    render(_alpha, stats, paused) {
      const r = this.renderer;
      const s = this.state;

      r.beginFrame();
      r.drawGrid(40, 160);
      r.drawCornerTicks(18, 18);

      r.drawMarker(s.markerX, s.markerY, 22, s.markerAngle);
      r.drawCenterLabel(
        'HTML5 Canvas Starter',
        'Game loop, DPR scaling, and renderer ready'
      );
      r.drawPointerReticle(this.pointer);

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
      this.pointer.x = pos.x;
      this.pointer.y = pos.y;
      this.pointer.active = true;
    }

    _handlePointerLeave() {
      this.pointer.active = false;
    }
  }

  App.Game = Game;
})(window);

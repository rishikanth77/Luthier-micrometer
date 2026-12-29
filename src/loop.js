(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  /**
   * Fixed-timestep requestAnimationFrame game loop with delta clamping and FPS sampling.
   */
  class GameLoop {
    constructor({ fixedStep, maxFrameDelta, onUpdate, onRender }) {
      this.fixedStep = fixedStep;
      this.maxFrameDelta = maxFrameDelta;
      this.onUpdate = onUpdate;
      this.onRender = onRender;

      this.running = false;
      this.paused = false;

      this._rafId = null;
      this._lastTimestamp = 0;
      this._accumulator = 0;
      this._fpsTimer = 0;
      this._frameCount = 0;

      this.stats = {
        fps: 0,
        frameMs: 0
      };

      this._tick = this._tick.bind(this);
    }

    start() {
      if (this.running) return;
      this.running = true;
      this._lastTimestamp = performance.now();
      this._accumulator = 0;
      this._rafId = requestAnimationFrame(this._tick);
    }

    stop() {
      if (!this.running) return;
      this.running = false;
      if (this._rafId !== null) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
    }

    setPaused(paused) {
      if (this.paused === paused) return;
      this.paused = paused;
      this._lastTimestamp = performance.now();
      this._accumulator = 0;
    }

    togglePause() {
      this.setPaused(!this.paused);
      return this.paused;
    }

    _tick(timestamp) {
      if (!this.running) return;

      const rawDelta = (timestamp - this._lastTimestamp) / 1000;
      this._lastTimestamp = timestamp;
      const frameDelta = Math.min(Math.max(rawDelta, 0), this.maxFrameDelta);

      this.stats.frameMs = rawDelta * 1000;
      this._fpsTimer += rawDelta;
      this._frameCount += 1;
      if (this._fpsTimer >= 0.5) {
        this.stats.fps = this._frameCount / this._fpsTimer;
        this._fpsTimer = 0;
        this._frameCount = 0;
      }

      if (!this.paused) {
        this._accumulator += frameDelta;
        while (this._accumulator >= this.fixedStep) {
          this.onUpdate(this.fixedStep);
          this._accumulator -= this.fixedStep;
        }
      }

      const interpolationAlpha = this.paused ? 0 : this._accumulator / this.fixedStep;
      this.onRender(interpolationAlpha, this.stats, this.paused);

      this._rafId = requestAnimationFrame(this._tick);
    }
  }

  App.GameLoop = GameLoop;
})(window);

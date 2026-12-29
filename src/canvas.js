(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  /**
   * Manages responsive aspect-ratio scaling, DPR-aware backing buffer sizing,
   * and coordinate conversion between client (CSS) space and logical game space.
   */
  class CanvasManager {
    constructor(canvas, container, config) {
      if (!canvas) {
        throw new Error('CanvasManager requires a valid <canvas> element.');
      }

      this.canvas = canvas;
      this.container = container || canvas.parentElement || document.body;
      this.ctx = canvas.getContext('2d', { alpha: false });
      if (!this.ctx) {
        throw new Error('Unable to acquire 2D rendering context.');
      }

      this.logicalWidth = config.logicalWidth;
      this.logicalHeight = config.logicalHeight;
      this.maxDpr = config.maxDpr || 2;

      this.cssWidth = this.logicalWidth;
      this.cssHeight = this.logicalHeight;
      this.scale = 1;
      this.dpr = 1;

      this._resizeObserver = null;
      this._onWindowResize = this.resize.bind(this);
    }

    init() {
      this.resize();
      window.addEventListener('resize', this._onWindowResize);

      if (typeof ResizeObserver === 'function' && this.container) {
        this._resizeObserver = new ResizeObserver(() => this.resize());
        this._resizeObserver.observe(this.container);
      }
    }

    destroy() {
      window.removeEventListener('resize', this._onWindowResize);
      if (this._resizeObserver) {
        this._resizeObserver.disconnect();
        this._resizeObserver = null;
      }
    }

    resize() {
      const bounds = this.container.getBoundingClientRect();
      const availableWidth = Math.max(1, Math.floor(bounds.width));
      const availableHeight = Math.max(1, Math.floor(bounds.height));

      const scaleX = availableWidth / this.logicalWidth;
      const scaleY = availableHeight / this.logicalHeight;
      this.scale = Math.min(scaleX, scaleY);

      this.cssWidth = Math.max(1, Math.floor(this.logicalWidth * this.scale));
      this.cssHeight = Math.max(1, Math.floor(this.logicalHeight * this.scale));

      this.dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);

      const backingWidth = Math.max(1, Math.round(this.cssWidth * this.dpr));
      const backingHeight = Math.max(1, Math.round(this.cssHeight * this.dpr));

      if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
        this.canvas.width = backingWidth;
        this.canvas.height = backingHeight;
      }

      this.canvas.style.width = `${this.cssWidth}px`;
      this.canvas.style.height = `${this.cssHeight}px`;
    }

    /**
     * Resets the 2D context transform so all drawing uses logical coordinates.
     */
    applyLogicalTransform() {
      const effectiveScaleX = this.canvas.width / this.logicalWidth;
      const effectiveScaleY = this.canvas.height / this.logicalHeight;
      this.ctx.setTransform(effectiveScaleX, 0, 0, effectiveScaleY, 0, 0);
    }

    /**
     * Converts a viewport pointer event position into logical canvas coordinates.
     */
    clientToLogical(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * this.logicalWidth;
      const y = ((clientY - rect.top) / rect.height) * this.logicalHeight;
      return { x, y };
    }

    getMetrics() {
      return {
        logicalWidth: this.logicalWidth,
        logicalHeight: this.logicalHeight,
        cssWidth: this.cssWidth,
        cssHeight: this.cssHeight,
        backingWidth: this.canvas.width,
        backingHeight: this.canvas.height,
        dpr: this.dpr,
        scale: this.scale
      };
    }
  }

  App.CanvasManager = CanvasManager;
})(window);

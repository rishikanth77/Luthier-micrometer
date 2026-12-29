(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  /**
   * High-level 2D rendering layer that operates strictly in logical coordinates.
   */
  class Renderer {
    constructor(canvasManager, config) {
      this.canvasManager = canvasManager;
      this.ctx = canvasManager.ctx;
      this.width = config.logicalWidth;
      this.height = config.logicalHeight;
      this.palette = config.palette;
    }

    beginFrame() {
      const ctx = this.ctx;
      this.canvasManager.applyLogicalTransform();
      ctx.fillStyle = this.palette.background;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    endFrame() {
      // Reserved for post-frame operations (e.g., flushing batched layers or effects).
    }

    drawGrid(minorStep = 40, majorStep = 160) {
      const ctx = this.ctx;

      ctx.save();
      ctx.lineWidth = 1;

      ctx.beginPath();
      for (let x = 0; x <= this.width; x += minorStep) {
        if (x % majorStep === 0) continue;
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, this.height);
      }
      for (let y = 0; y <= this.height; y += minorStep) {
        if (y % majorStep === 0) continue;
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(this.width, y + 0.5);
      }
      ctx.strokeStyle = this.palette.gridMinor;
      ctx.stroke();

      ctx.beginPath();
      for (let x = 0; x <= this.width; x += majorStep) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, this.height);
      }
      for (let y = 0; y <= this.height; y += majorStep) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(this.width, y + 0.5);
      }
      ctx.strokeStyle = this.palette.gridMajor;
      ctx.stroke();

      ctx.restore();
    }

    drawCornerTicks(size = 18, inset = 18) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;

      ctx.save();
      ctx.strokeStyle = this.palette.frameAccent;
      ctx.lineWidth = 2;
      ctx.beginPath();

      // Top-left
      ctx.moveTo(inset, inset + size);
      ctx.lineTo(inset, inset);
      ctx.lineTo(inset + size, inset);
      // Top-right
      ctx.moveTo(w - inset - size, inset);
      ctx.lineTo(w - inset, inset);
      ctx.lineTo(w - inset, inset + size);
      // Bottom-right
      ctx.moveTo(w - inset, h - inset - size);
      ctx.lineTo(w - inset, h - inset);
      ctx.lineTo(w - inset - size, h - inset);
      // Bottom-left
      ctx.moveTo(inset + size, h - inset);
      ctx.lineTo(inset, h - inset);
      ctx.lineTo(inset, h - inset - size);

      ctx.stroke();
      ctx.restore();
    }

    drawMarker(x, y, radius, angle) {
      const ctx = this.ctx;

      ctx.save();
      ctx.translate(x, y);

      // Soft outer ring
      ctx.beginPath();
      ctx.arc(0, 0, radius + 12, 0, Math.PI * 2);
      ctx.fillStyle = this.palette.accentSoft;
      ctx.fill();

      // Main ring
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.strokeStyle = this.palette.accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Rotating dial tick to make frame updates obvious
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, -radius + 4);
      ctx.lineTo(0, -radius - 10);
      ctx.strokeStyle = this.palette.textPrimary;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fillStyle = this.palette.textPrimary;
      ctx.fill();

      ctx.restore();
    }

    drawCenterLabel(title, subtitle) {
      const ctx = this.ctx;
      const cx = this.width / 2;
      const cy = this.height / 2;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '600 22px ui-sans-serif, system-ui, -apple-system, sans-serif';
      ctx.fillStyle = this.palette.textPrimary;
      ctx.fillText(title, cx, cy - 10);

      ctx.font = '400 14px ui-sans-serif, system-ui, -apple-system, sans-serif';
      ctx.fillStyle = this.palette.textSecondary;
      ctx.fillText(subtitle, cx, cy + 18);

      ctx.restore();
    }

    drawPointerReticle(pointer) {
      if (!pointer.active) return;

      const ctx = this.ctx;
      const { x, y } = pointer;

      ctx.save();
      ctx.strokeStyle = 'rgba(230, 235, 242, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.lineTo(x + 10, y);
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x, y + 10);
      ctx.stroke();

      ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = this.palette.textSecondary;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${Math.round(x)}, ${Math.round(y)}`, x + 12, y - 6);
      ctx.restore();
    }

    drawPausedBanner() {
      const ctx = this.ctx;
      const boxW = 220;
      const boxH = 56;
      const x = (this.width - boxW) / 2;
      const y = this.height - boxH - 42;

      ctx.save();
      ctx.fillStyle = this.palette.overlayBg;
      ctx.strokeStyle = this.palette.overlayBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, boxW, boxH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 16px ui-sans-serif, system-ui, -apple-system, sans-serif';
      ctx.fillStyle = this.palette.accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED', this.width / 2, y + boxH / 2);
      ctx.restore();
    }

    drawDebugOverlay(stats, metrics) {
      const ctx = this.ctx;
      const lines = [
        `FPS: ${stats.fps.toFixed(1)}  (${stats.frameMs.toFixed(2)} ms)`,
        `Logical: ${metrics.logicalWidth} x ${metrics.logicalHeight}`,
        `Display: ${metrics.cssWidth} x ${metrics.cssHeight}  (scale ${metrics.scale.toFixed(2)}x)`,
        `Buffer:  ${metrics.backingWidth} x ${metrics.backingHeight}  (dpr ${metrics.dpr.toFixed(2)})`
      ];

      const paddingX = 12;
      const paddingY = 10;
      const lineHeight = 18;
      const boxWidth = 290;
      const boxHeight = paddingY * 2 + lines.length * lineHeight;
      const x = 32;
      const y = 32;

      ctx.save();
      ctx.fillStyle = this.palette.overlayBg;
      ctx.strokeStyle = this.palette.overlayBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, boxWidth, boxHeight, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = this.palette.textPrimary;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], x + paddingX, y + paddingY + i * lineHeight);
      }

      ctx.restore();
    }
  }

  App.Renderer = Renderer;
})(window);

(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  /**
   * High-level 2D rendering layer that composites the cached acoustic workshop,
   * live swinging/flickering horror lighting, volumetric dust motes, and subtle UI.
   */
  class Renderer {
    constructor(canvasManager, workshopScene, config) {
      this.canvasManager = canvasManager;
      this.workshopScene = workshopScene;
      this.ctx = canvasManager.ctx;
      this.width = config.logicalWidth;
      this.height = config.logicalHeight;
      this.palette = config.palette;
      this.lighting = config.lighting;

      this._lightCanvas = null;
      this._lightCtx = null;
      this._grainPattern = null;
    }

    init() {
      const scale = this.lighting.lightmapScale || 0.5;
      const lm = document.createElement('canvas');
      lm.width = Math.max(1, Math.round(this.width * scale));
      lm.height = Math.max(1, Math.round(this.height * scale));
      this._lightCanvas = lm;
      this._lightCtx = lm.getContext('2d');

      this._grainPattern = this._buildGrainPattern();
    }

    _buildGrainPattern() {
      const tile = document.createElement('canvas');
      tile.width = 96;
      tile.height = 96;
      const tctx = tile.getContext('2d');
      const img = tctx.createImageData(tile.width, tile.height);
      const data = img.data;
      let seed = 4219;
      for (let i = 0; i < data.length; i += 4) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const v = (seed >>> 24) & 255;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 14;
      }
      tctx.putImageData(img, 0, 0);
      return this.ctx.createPattern(tile, 'repeat');
    }

    beginFrame() {
      const ctx = this.ctx;
      this.canvasManager.applyLogicalTransform();
      ctx.fillStyle = this.palette.background;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    endFrame() {
      // Reserved for post-frame passes.
    }

    drawWorkshopBase() {
      if (this.workshopScene && this.workshopScene.cacheCanvas) {
        this.ctx.drawImage(this.workshopScene.cacheCanvas, 0, 0, this.width, this.height);
      }
    }

    drawMoonlightShaft(elapsed, shutterFactor = 0.7) {
      const ctx = this.ctx;
      const wb = this.workshopScene.windowBounds;
      const drift = Math.sin(elapsed * 0.42) * 14;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const beamGrad = ctx.createLinearGradient(wb.x + 80, wb.y, wb.x - 120, this.height);
      beamGrad.addColorStop(0, `rgba(${this.palette.moonlight}, ${0.26 * shutterFactor})`);
      beamGrad.addColorStop(0.45, `rgba(${this.palette.moonlight}, ${0.13 * shutterFactor})`);
      beamGrad.addColorStop(1, `rgba(${this.palette.moonlight}, 0)`);

      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(wb.x + 6, wb.y + 8);
      ctx.lineTo(wb.x + wb.w - 6, wb.y + 8);
      ctx.lineTo(wb.x + wb.w - 170 + drift, this.height);
      ctx.lineTo(wb.x - 245 + drift, this.height);
      ctx.closePath();
      ctx.fill();

      // Faint swaying exterior tree branch silhouettes crossing the window glow
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(8, 12, 18, 0.28)';
      ctx.save();
      ctx.beginPath();
      ctx.rect(wb.x + 4, wb.y + 4, wb.w - 8, wb.h - 8);
      ctx.clip();
      const sway = Math.sin(elapsed * 0.7) * 8;
      ctx.strokeStyle = 'rgba(8, 13, 20, 0.42)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(wb.x - 10, wb.y + 22);
      ctx.quadraticCurveTo(wb.x + 110 + sway, wb.y + 52, wb.x + 215 + sway, wb.y + 24);
      ctx.moveTo(wb.x + 80 + sway * 0.5, wb.y + 42);
      ctx.quadraticCurveTo(wb.x + 125 + sway, wb.y + 80, wb.x + 168 + sway * 1.1, wb.y + 108);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }

    drawLathePilotGlow(pulse) {
      const ctx = this.ctx;
      const pos = this.workshopScene.lathePilotPos;
      const glowRadius = 38 + pulse * 18;
      const alpha = 0.28 + pulse * 0.22;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(pos.x, pos.y, 1, pos.x, pos.y, glowRadius);
      g.addColorStop(0, `rgba(235, 72, 56, ${alpha * 1.8})`);
      g.addColorStop(0.35, `rgba(184, 50, 39, ${alpha})`);
      g.addColorStop(1, 'rgba(184, 50, 39, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, glowRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Physical glass diode jewel on headstock
      ctx.fillStyle = pulse > 0.35 ? '#ff6b57' : '#a82c22';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    drawPendantCone(lamp) {
      const ctx = this.ctx;
      const intensity = lamp.intensity;
      if (intensity <= 0.02) return;

      const targetX = lamp.x + Math.sin(lamp.angle) * 260;
      const targetY = 580;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Volumetric warm tungsten light cone descending onto the main workbench
      const coneGrad = ctx.createLinearGradient(lamp.x, lamp.y, targetX, targetY);
      coneGrad.addColorStop(0, `rgba(${this.palette.tungsten}, ${0.26 * intensity})`);
      coneGrad.addColorStop(0.55, `rgba(${this.palette.tungsten}, ${0.09 * intensity})`);
      coneGrad.addColorStop(1, `rgba(${this.palette.tungsten}, 0)`);

      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(lamp.x - 24, lamp.y + 4);
      ctx.lineTo(lamp.x + 24, lamp.y + 4);
      ctx.lineTo(targetX + 275, targetY);
      ctx.lineTo(targetX - 275, targetY);
      ctx.closePath();
      ctx.fill();

      // Warm pool bounce on top of main luthier bench
      const poolGrad = ctx.createRadialGradient(
        lamp.poolX, lamp.poolY, 12,
        lamp.poolX, lamp.poolY, 265
      );
      poolGrad.addColorStop(0, `rgba(${this.palette.tungsten}, ${0.22 * intensity})`);
      poolGrad.addColorStop(0.5, `rgba(218, 148, 72, ${0.08 * intensity})`);
      poolGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.ellipse(lamp.poolX, lamp.poolY, 265, 118, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawDustMotes(motes, lamp, pointer, lanternEnabled) {
      const ctx = this.ctx;
      const wb = this.workshopScene.windowBounds;

      ctx.save();
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];

        // Light motes strongly inside pendant cone, moonlight shaft, or pointer lantern
        const dLamp = Math.hypot(m.x - lamp.poolX, (m.y - 260) * 0.9);
        const lampLit = Math.max(0, 1 - dLamp / 310) * lamp.intensity;

        const inMoon = m.x > wb.x - 190 && m.x < wb.x + wb.w && m.y < 560;
        const moonLit = inMoon ? 0.36 : 0;

        let pointerLit = 0;
        if (lanternEnabled && pointer.active) {
          const dPtr = Math.hypot(m.x - pointer.x, m.y - pointer.y);
          pointerLit = Math.max(0, 1 - dPtr / this.lighting.lanternRadius) * 0.65;
        }

        const visibility = Math.min(1, lampLit * 0.8 + moonLit + pointerLit + 0.05) * m.alpha;
        if (visibility <= 0.03) continue;

        const warmMix = lampLit + pointerLit > moonLit;
        ctx.fillStyle = warmMix
          ? `rgba(255, 224, 168, ${visibility})`
          : `rgba(182, 212, 236, ${visibility})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawDarknessLightmap(lamp, pointer, lanternEnabled, pilotPulse) {
      if (!this._lightCanvas || !this._lightCtx) return;

      const lctx = this._lightCtx;
      const lw = this._lightCanvas.width;
      const lh = this._lightCanvas.height;
      const sx = lw / this.width;
      const sy = lh / this.height;

      lctx.save();
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, lw, lh);
      lctx.fillStyle = `rgba(${this.lighting.ambientColor}, ${this.lighting.ambientDarkness})`;
      lctx.fillRect(0, 0, lw, lh);

      // Cut out soft visibility apertures
      lctx.globalCompositeOperation = 'destination-out';

      // 1. Main swinging pendant lamp aperture
      const lampR = this.lighting.lampRadius * sx * (0.94 + lamp.intensity * 0.08);
      const px = lamp.poolX * sx;
      const py = (lamp.poolY - 30) * sy;
      const lg = lctx.createRadialGradient(px, py, lampR * 0.08, px, py, lampR);
      lg.addColorStop(0, `rgba(0,0,0,${Math.min(0.97, 0.94 * lamp.intensity)})`);
      lg.addColorStop(0.45, `rgba(0,0,0,${0.66 * lamp.intensity})`);
      lg.addColorStop(0.78, `rgba(0,0,0,${0.26 * lamp.intensity})`);
      lg.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = lg;
      lctx.beginPath();
      lctx.arc(px, py, lampR, 0, Math.PI * 2);
      lctx.fill();

      // 2. Cold moonlight window aperture
      const wb = this.workshopScene.windowBounds;
      const mx = (wb.x + wb.w * 0.44) * sx;
      const my = (wb.y + wb.h * 0.65) * sy;
      const mr = 290 * sx;
      const mg = lctx.createRadialGradient(mx, my, 18 * sx, mx, my, mr);
      mg.addColorStop(0, 'rgba(0,0,0,0.82)');
      mg.addColorStop(0.55, 'rgba(0,0,0,0.34)');
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = mg;
      lctx.beginPath();
      lctx.arc(mx, my, mr, 0, Math.PI * 2);
      lctx.fill();

      // 3. Subtle edge visibility spill on side benches so single-screen layout reads clearly
      const sideGlows = [
        { x: 170, y: 420, r: 220, a: 0.38 },
        { x: 1110, y: 440, r: 220, a: 0.36 },
        { x: 196, y: 205, r: 165, a: 0.25 },
        { x: 1030, y: 204, r: 120, a: 0.28 + pilotPulse * 0.14 }
      ];
      for (const s of sideGlows) {
        const sg = lctx.createRadialGradient(s.x * sx, s.y * sy, 10 * sx, s.x * sx, s.y * sy, s.r * sx);
        sg.addColorStop(0, `rgba(0,0,0,${s.a})`);
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = sg;
        lctx.beginPath();
        lctx.arc(s.x * sx, s.y * sy, s.r * sx, 0, Math.PI * 2);
        lctx.fill();
      }

      // 4. Interactive pointer inspection lantern cutout
      if (lanternEnabled && pointer.active) {
        const lr = this.lighting.lanternRadius * sx;
        const lx = pointer.x * sx;
        const ly = pointer.y * sy;
        const ptrGrad = lctx.createRadialGradient(lx, ly, lr * 0.06, lx, ly, lr);
        ptrGrad.addColorStop(0, 'rgba(0,0,0,0.94)');
        ptrGrad.addColorStop(0.42, 'rgba(0,0,0,0.62)');
        ptrGrad.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = ptrGrad;
        lctx.beginPath();
        lctx.arc(lx, ly, lr, 0, Math.PI * 2);
        lctx.fill();
      }

      lctx.restore();

      // Composite half-res lightmap softly over the full scene
      this.ctx.drawImage(this._lightCanvas, 0, 0, this.width, this.height);

      // Subtle warm tint on the pointer lantern
      if (lanternEnabled && pointer.active) {
        this.ctx.save();
        this.ctx.globalCompositeOperation = 'screen';
        const wg = this.ctx.createRadialGradient(
          pointer.x, pointer.y, 4,
          pointer.x, pointer.y, this.lighting.lanternRadius * 0.78
        );
        wg.addColorStop(0, `rgba(${this.palette.lantern}, 0.14)`);
        wg.addColorStop(0.55, `rgba(${this.palette.lantern}, 0.04)`);
        wg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        this.ctx.fillStyle = wg;
        this.ctx.beginPath();
        this.ctx.arc(pointer.x, pointer.y, this.lighting.lanternRadius * 0.78, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.restore();
      }
    }

    drawPendantFixture(lamp) {
      const ctx = this.ctx;
      const pivotX = this.lighting.lampPivotX;
      const pivotY = this.lighting.lampPivotY;

      ctx.save();
      // Braided cloth power cord
      ctx.strokeStyle = '#12100e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(lamp.x, lamp.y - 16);
      ctx.stroke();

      ctx.translate(lamp.x, lamp.y);
      ctx.rotate(lamp.angle * 0.65);

      // Oxidized enamel cone shade
      ctx.fillStyle = '#151c17';
      ctx.beginPath();
      ctx.moveTo(-8, -16);
      ctx.lineTo(8, -16);
      ctx.lineTo(30, 4);
      ctx.lineTo(-30, 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#323f35';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Inner warm rim glow under shade
      if (lamp.intensity > 0.05) {
        ctx.fillStyle = `rgba(255, 212, 134, ${0.88 * lamp.intensity})`;
        ctx.beginPath();
        ctx.ellipse(0, 5, 22, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Bulb filament core
        ctx.fillStyle = `rgba(255, 244, 214, ${0.95 * lamp.intensity})`;
        ctx.beginPath();
        ctx.arc(0, 6, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawAtmospherePost(elapsed) {
      const ctx = this.ctx;

      // Subtle animated film grain overlay
      if (this._grainPattern) {
        ctx.save();
        const ox = Math.floor((elapsed * 19) % 96);
        const oy = Math.floor((elapsed * 13) % 96);
        ctx.translate(-ox, -oy);
        ctx.fillStyle = this._grainPattern;
        ctx.fillRect(ox, oy, this.width, this.height);
        ctx.restore();
      }

      // Heavy single-screen horror vignette
      const vig = ctx.createRadialGradient(
        this.width / 2, this.height * 0.44, 240,
        this.width / 2, this.height / 2, 760
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(0.68, 'rgba(4, 4, 6, 0.28)');
      vig.addColorStop(1, 'rgba(0, 0, 0, 0.78)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    drawFocusedStationRing(station, elapsed, inspecting) {
      if (!station) return;

      const ctx = this.ctx;
      const pulse = 0.55 + 0.45 * Math.sin(elapsed * 3.1);
      const pad = 6;
      const x = station.x - pad;
      const y = station.y - pad;
      const w = station.w + pad * 2;
      const h = station.h + pad * 2;
      const t = inspecting ? 22 : 16;

      ctx.save();
      ctx.strokeStyle = inspecting
        ? `rgba(227, 192, 114, ${0.72 + pulse * 0.22})`
        : `rgba(212, 166, 87, ${0.42 + pulse * 0.25})`;
      ctx.lineWidth = inspecting ? 2.5 : 1.8;
      ctx.beginPath();
      ctx.moveTo(x, y + t); ctx.lineTo(x, y); ctx.lineTo(x + t, y);
      ctx.moveTo(x + w - t, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + t);
      ctx.moveTo(x + w, y + h - t); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - t, y + h);
      ctx.moveTo(x + t, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - t);
      ctx.stroke();

      if (inspecting) {
        ctx.fillStyle = `rgba(212, 166, 87, ${0.04 + pulse * 0.025})`;
        ctx.fillRect(x, y, w, h);
      }

      ctx.restore();
    }

    drawStationOverlay(station, showLabels) {
      if (!showLabels || !station) return;

      const ctx = this.ctx;

      // Delicate brass corner brackets around hovered station
      const pad = 4;
      const x = station.x - pad;
      const y = station.y - pad;
      const w = station.w + pad * 2;
      const h = station.h + pad * 2;
      const t = 14;

      ctx.save();
      ctx.strokeStyle = 'rgba(212, 166, 87, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y + t); ctx.lineTo(x, y); ctx.lineTo(x + t, y);
      ctx.moveTo(x + w - t, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + t);
      ctx.moveTo(x + w, y + h - t); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - t, y + h);
      ctx.moveTo(x + t, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - t);
      ctx.stroke();

      // Quiet brass-bordered inspection plate pinned at bottom-center
      const plateW = 330;
      const plateH = 50;
      const px = (this.width - plateW) / 2;
      const py = this.height - plateH - 22;

      ctx.fillStyle = this.palette.overlayBg;
      ctx.strokeStyle = this.palette.overlayBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(px, py, plateW, plateH, 5);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 14px Georgia, "Times New Roman", serif';
      ctx.fillStyle = this.palette.textPrimary;
      ctx.fillText(station.name.toUpperCase(), this.width / 2, py + 19);

      ctx.font = '12px ui-sans-serif, system-ui, -apple-system, sans-serif';
      ctx.fillStyle = this.palette.textSecondary;
      ctx.fillText(station.subtitle, this.width / 2, py + 36);

      ctx.restore();
    }

    drawCentralPressureGauge(pressurePct, elapsed) {
      const ctx = this.ctx;
      const cx = this.width / 2;
      const cy = 228;
      const r = 46;

      const clamped = Math.max(0, Math.min(100, pressurePct));
      const zone = clamped >= 80 ? 'CRITICAL' : clamped >= 55 ? 'WARNING' : 'SAFE';
      const pulse = zone === 'CRITICAL' ? 0.55 + 0.45 * Math.sin(elapsed * 8.5) : 0;

      ctx.save();

      // Subtle danger glow behind bezel in critical redline
      if (zone === 'CRITICAL') {
        const g = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r + 26);
        g.addColorStop(0, `rgba(200, 55, 45, ${0.32 + pulse * 0.24})`);
        g.addColorStop(1, 'rgba(200, 55, 45, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 26, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer cast-brass casing & shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
      ctx.beginPath();
      ctx.arc(cx, cy + 4, r + 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1b1714';
      ctx.beginPath();
      ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = zone === 'CRITICAL' ? '#c84b31' : '#c89d54';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Cream dial face
      ctx.fillStyle = '#dfd3bc';
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
      ctx.fill();

      const startAng = Math.PI * 0.78;
      const endAng = Math.PI * 2.22;
      const span = endAng - startAng;

      // Safe zone (0-55%)
      ctx.strokeStyle = '#4d8c57';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 8, startAng, startAng + span * 0.55);
      ctx.stroke();

      // Warning zone (55-80%)
      ctx.strokeStyle = '#d4a039';
      ctx.beginPath();
      ctx.arc(cx, cy, r - 8, startAng + span * 0.55, startAng + span * 0.8);
      ctx.stroke();

      // Critical redline zone (80-100%)
      ctx.strokeStyle = '#c8372d';
      ctx.beginPath();
      ctx.arc(cx, cy, r - 8, startAng + span * 0.8, endAng);
      ctx.stroke();

      // Graduation ticks
      for (let i = 0; i <= 10; i++) {
        const ang = startAng + (i / 10) * span;
        const inner = i % 2 === 0 ? r - 15 : r - 12;
        ctx.strokeStyle = i >= 8 ? '#8a1f18' : '#261e16';
        ctx.lineWidth = i % 2 === 0 ? 1.6 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
        ctx.lineTo(cx + Math.cos(ang) * (r - 4), cy + Math.sin(ang) * (r - 4));
        ctx.stroke();
      }

      // Live needle
      const needleAng = startAng + (clamped / 100) * span;
      ctx.strokeStyle = '#1b140f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(needleAng) * (r - 12), cy + Math.sin(needleAng) * (r - 12));
      ctx.stroke();

      ctx.fillStyle = '#c89d54';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Readout & zone badge inside lower dial face
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#1c1510';
      ctx.fillText(`${Math.round(clamped)}%`, cx, cy + 16);

      ctx.font = 'bold 8px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = zone === 'CRITICAL' ? '#a8231a' : zone === 'WARNING' ? '#8c6111' : '#2e5c35';
      ctx.fillText(zone, cx, cy + 27);

      ctx.restore();
    }

    drawCalibrationHud(summary, elapsed, hudData) {
      const ctx = this.ctx;
      const d = hudData || {};
      const level = d.level || 1;
      const rigName = d.activeRig || 'Main Luthier Bench';
      const pressure = Math.round(d.pressure ?? 50);
      const redline = level >= 2 ? 72 : 80;
      const pStatus = pressure >= redline ? 'CRITICAL' : pressure >= 55 ? 'WARNING' : 'SAFE';
      const pColor = pStatus === 'CRITICAL' ? '#ff7c70' : pStatus === 'WARNING' ? '#e2be79' : '#8ce09a';
      const marbleText = d.marbleStatus || 'IDLE';
      const integrity = Math.round(d.integrity ?? 100);
      const objective = d.objective || 'Inspect a rig (E) and calibrate all 3 bridges';

      const x = 18;
      const y = 16;
      const w = 278;
      const h = 116;

      ctx.save();
      ctx.fillStyle = this.palette.overlayBg;
      ctx.strokeStyle = pStatus === 'CRITICAL' ? '#c8372d' : summary.allDone ? '#5aa366' : this.palette.overlayBorder;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 6);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      // Row 1: Level & Calibration
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = level >= 2 ? '#ff8b7d' : this.palette.accent;
      ctx.fillText(level >= 2 ? 'LEVEL 2 — HORROR' : 'LEVEL 1 — TRAINING', x + 12, y + 16);
      ctx.textAlign = 'right';
      ctx.fillStyle = summary.allDone ? '#8ce09a' : this.palette.textPrimary;
      ctx.fillText(`CAL ${summary.done}/${summary.total}`, x + w - 12, y + 16);

      // Divider
      ctx.strokeStyle = 'rgba(185, 147, 76, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 27);
      ctx.lineTo(x + w - 10, y + 27);
      ctx.stroke();

      // Row 2: Active Micrometer Rig
      ctx.textAlign = 'left';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = this.palette.textSecondary;
      ctx.fillText('RIG', x + 12, y + 41);
      ctx.textAlign = 'right';
      ctx.fillStyle = this.palette.textPrimary;
      ctx.fillText(rigName, x + w - 12, y + 41);

      // Row 3: Pressure Gauge Status
      ctx.textAlign = 'left';
      ctx.fillStyle = this.palette.textSecondary;
      ctx.fillText('PRESSURE', x + 12, y + 59);
      ctx.textAlign = 'right';
      ctx.fillStyle = pColor;
      ctx.fillText(`${pressure}% ${pStatus}`, x + w - 12, y + 59);

      // Row 4: Marble Status
      ctx.textAlign = 'left';
      ctx.fillStyle = this.palette.textSecondary;
      ctx.fillText('MARBLE', x + 12, y + 77);
      ctx.textAlign = 'right';
      ctx.fillStyle = marbleText === 'FALLING' ? '#e2be79' : this.palette.textPrimary;
      ctx.fillText(marbleText, x + w - 12, y + 77);

      // Row 5: Accuracy & Failure Warning
      ctx.textAlign = 'left';
      ctx.fillStyle = this.palette.textSecondary;
      ctx.fillText('ACCURACY', x + 12, y + 95);
      ctx.textAlign = 'right';
      ctx.fillStyle = summary.accuracy >= 80 ? '#8ce09a' : summary.accuracy >= 55 ? '#e2be79' : '#e06b60';
      ctx.fillText(`${summary.accuracy}% (${summary.grade})`, x + w - 12, y + 95);

      if (pStatus === 'CRITICAL' || integrity < 60) {
        ctx.textAlign = 'left';
        ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = '#ff7c70';
        ctx.fillText(`⚠ FAIL WARN · INTEGRITY ${integrity}%`, x + 12, y + 109);
      }

      // Objective Instruction pill (bottom-center when not inspecting)
      if (!d.inspecting) {
        const ow = 430;
        const oh = 28;
        const ox = (this.width - ow) / 2;
        const oy = this.height - oh - 14;
        ctx.fillStyle = this.palette.overlayBg;
        ctx.strokeStyle = this.palette.overlayBorder;
        ctx.beginPath();
        ctx.roundRect(ox, oy, ow, oh, 5);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = '11px ui-sans-serif, system-ui, -apple-system, sans-serif';
        ctx.fillStyle = this.palette.textPrimary;
        ctx.fillText(`OBJECTIVE: ${objective}`, this.width / 2, oy + oh / 2);
      }

      if (summary.allDone) {
        const pulse = 0.7 + 0.3 * Math.sin(elapsed * 3.5);
        const bw = 310;
        const bh = 46;
        const bx = (this.width - bw) / 2;
        const by = 22;

        ctx.fillStyle = 'rgba(10, 22, 14, 0.88)';
        ctx.strokeStyle = `rgba(98, 186, 112, ${pulse})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 6);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = 'bold 14px Georgia, "Times New Roman", serif';
        ctx.fillStyle = '#9ae6a7';
        ctx.fillText('ALL BRIDGES CALIBRATED', this.width / 2, by + bh / 2);
      }

      ctx.restore();
    }

    drawIntegrityHud(integrity, inRedline, damaged, elapsed) {
      const ctx = this.ctx;
      const x = 18;
      const y = 138;
      const w = 278;
      const h = 28;
      const pct = Math.max(0, Math.min(100, integrity));

      ctx.save();

      // Crimson edge pulse while exceeding critical threshold
      if (inRedline && !damaged) {
        const pulse = 0.14 + 0.14 * Math.sin(elapsed * 9);
        ctx.strokeStyle = `rgba(210, 48, 38, ${pulse})`;
        ctx.lineWidth = 18;
        ctx.strokeRect(0, 0, this.width, this.height);
      }

      ctx.fillStyle = this.palette.overlayBg;
      ctx.strokeStyle = inRedline || damaged ? '#c8372d' : this.palette.overlayBorder;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4);
      ctx.fill();
      ctx.stroke();

      // Fill bar
      const barColor = pct <= 30 ? '#c8372d' : pct <= 60 ? '#d4a039' : '#5aa366';
      ctx.fillStyle = barColor;
      ctx.fillRect(x + 8, y + 17, ((w - 16) * pct) / 100, 5);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = inRedline || damaged ? '#ff7c70' : this.palette.textSecondary;
      ctx.fillText(inRedline && !damaged ? 'REDLINE STRESS' : 'RIG INTEGRITY', x + 8, y + 10);
      ctx.textAlign = 'right';
      ctx.fillStyle = this.palette.textPrimary;
      ctx.fillText(`${Math.round(pct)}%`, x + w - 8, y + 10);

      if (damaged) {
        ctx.fillStyle = 'rgba(18, 4, 4, 0.72)';
        ctx.fillRect(0, 0, this.width, this.height);

        const bw = 380;
        const bh = 88;
        const bx = (this.width - bw) / 2;
        const by = (this.height - bh) / 2;
        ctx.fillStyle = 'rgba(24, 6, 6, 0.94)';
        ctx.strokeStyle = '#c8372d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 8);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = 'bold 18px Georgia, "Times New Roman", serif';
        ctx.fillStyle = '#ff7c70';
        ctx.fillText('MECHANICAL FAILURE', this.width / 2, by + 32);

        ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = '#e4dac8';
        ctx.fillText('Critical pressure exceeded — Press R to reset', this.width / 2, by + 60);
      }

      ctx.restore();
    }

    drawHorrorEffects(elapsed, centralPressure, integrity) {
      const ctx = this.ctx;
      const tension = Math.max(
        0,
        Math.min(1, (centralPressure - 45) / 55 + (100 - integrity) / 140)
      );

      ctx.save();

      // 1. Slow shadowy figure drifting behind the clerestory window every ~14s
      const cycle = elapsed % 14;
      if (cycle > 4.5 && cycle < 9.5) {
        const wb = this.workshopScene.windowBounds;
        const t = (cycle - 4.5) / 5;
        const sx = wb.x + t * wb.w;
        const sy = wb.y + wb.h - 14;
        const alpha = Math.sin(t * Math.PI) * (0.28 + tension * 0.25);

        ctx.save();
        ctx.beginPath();
        ctx.rect(wb.x + 4, wb.y + 4, wb.w - 8, wb.h - 8);
        ctx.clip();
        ctx.fillStyle = `rgba(4, 6, 10, ${alpha})`;
        ctx.beginPath();
        ctx.ellipse(sx, sy - 16, 22, 48, 0, 0, Math.PI * 2);
        ctx.arc(sx, sy - 70, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Subtle breathing darkness vignette intensifying with tension
      const breath = 0.04 * Math.sin(elapsed * (1.2 + tension * 2.5));
      const vigAlpha = Math.min(0.62, 0.14 + tension * 0.32 + breath);
      const vig = ctx.createRadialGradient(
        this.width / 2, this.height * 0.48, 220,
        this.width / 2, this.height / 2, 740
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, `rgba(12, 2, 2, ${vigAlpha})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.width, this.height);

      // 3. Sparse scanline / visual disturbance tear bars at elevated tension
      const trigger = Math.sin(elapsed * 43) * Math.sin(elapsed * 17.3);
      if (trigger > 0.94 - tension * 0.12) {
        const bars = 2 + Math.floor(tension * 4);
        for (let i = 0; i < bars; i++) {
          const y = ((elapsed * 197 + i * 173) % this.height);
          const h = 2 + (i % 3) * 2;
          ctx.fillStyle = i % 2 === 0
            ? `rgba(210, 48, 38, ${0.06 + tension * 0.08})`
            : `rgba(215, 225, 235, ${0.04 + tension * 0.05})`;
          ctx.fillRect(0, y, this.width, h);
        }
      }

      ctx.restore();
    }

    drawTrainingChecklist(training, summary, hasMarble) {
      const ctx = this.ctx;
      const steps = [
        { done: training.inspected, text: '1. Inspect a rig (E / Click)' },
        { done: training.adjusted, text: '2. Turn thimble (Drag / W,S)' },
        { done: summary.done >= 1, text: '3. Lock first bridge in range' },
        { done: summary.allDone, text: '4. Calibrate all 3 bridges' },
        { done: training.droppedMarble || hasMarble, text: '5. Drop a marble (M)' }
      ];

      const x = 18;
      const y = this.height - 134;
      const w = 232;
      const h = 118;
      const allComplete = steps.every((s) => s.done);

      ctx.save();
      ctx.fillStyle = this.palette.overlayBg;
      ctx.strokeStyle = allComplete ? '#5aa366' : this.palette.overlayBorder;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = allComplete ? '#8ce09a' : this.palette.accent;
      ctx.fillText(allComplete ? 'LEVEL 1 COMPLETE' : 'LEVEL 1 — TRAINING', x + 12, y + 16);

      ctx.font = '11px ui-sans-serif, system-ui, -apple-system, sans-serif';
      for (let i = 0; i < steps.length; i++) {
        const st = steps[i];
        ctx.fillStyle = st.done ? '#8ce09a' : '#b8ad9b';
        ctx.fillText(`${st.done ? '✓' : '○'} ${st.text}`, x + 12, y + 36 + i * 17);
      }

      ctx.restore();
    }

    drawPausedBanner() {
      const ctx = this.ctx;
      const boxW = 220;
      const boxH = 52;
      const x = (this.width - boxW) / 2;
      const y = (this.height - boxH) / 2;

      ctx.save();
      ctx.fillStyle = this.palette.overlayBg;
      ctx.strokeStyle = this.palette.overlayBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, boxW, boxH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = '600 16px Georgia, "Times New Roman", serif';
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
      const x = 24;
      const y = 24;

      ctx.save();
      ctx.fillStyle = this.palette.overlayBg;
      ctx.strokeStyle = this.palette.overlayBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, boxWidth, boxHeight, 5);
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

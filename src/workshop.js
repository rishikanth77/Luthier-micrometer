(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  function createRng(seed) {
    let t = seed >>> 0;
    return function rand() {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Builds and caches the static dark acoustic workshop diorama onto an offscreen canvas.
   * Uses a single-screen 1280x720 high-angle cutaway layout with 3 workbenches,
   * old cast-iron machinery, scattered luthier tools, and weathered wooden surfaces.
   */
  class WorkshopScene {
    constructor(config) {
      this.width = config.logicalWidth;
      this.height = config.logicalHeight;
      this.palette = config.palette;
      this.cacheCanvas = null;
      this.cacheCtx = null;
      this.stations = this._defineStations();
      this.windowBounds = { x: 486, y: 26, w: 308, h: 146 };
      this.lathePilotPos = { x: 1030, y: 204 };
    }

    _defineStations() {
      return [
        {
          id: 'main-bench',
          name: 'Main Luthier Bench',
          subtitle: 'Soundboard mold & luthier micrometer',
          x: 342, y: 278, w: 596, h: 162
        },
        {
          id: 'carving-bench',
          name: 'Carving Bench',
          subtitle: 'Chisels, thumb planes & tonewood rack',
          x: 42, y: 312, w: 254, h: 280
        },
        {
          id: 'precision-bench',
          name: 'Calibration Bench',
          subtitle: 'Tuning forks, varnish & gut strings',
          x: 984, y: 328, w: 254, h: 280
        },
        {
          id: 'bandsaw',
          name: 'Cast-Iron Bandsaw',
          subtitle: 'Idle — rusted brake engaged',
          x: 96, y: 92, w: 184, h: 212
        },
        {
          id: 'lathe',
          name: 'Treadle Wood Lathe',
          subtitle: 'Pilot lamp still warm',
          x: 970, y: 106, w: 224, h: 206
        },
        {
          id: 'window',
          name: 'Clerestory Window',
          subtitle: 'Cold rainless night beyond the grate',
          x: 480, y: 22, w: 320, h: 158
        },
        {
          id: 'violin-case',
          name: 'Cracked Violin Case',
          subtitle: 'Empty velvet cradle',
          x: 96, y: 604, w: 218, h: 92
        }
      ];
    }

    getStationAt(x, y) {
      for (let i = 0; i < this.stations.length; i++) {
        const st = this.stations[i];
        if (x >= st.x && x <= st.x + st.w && y >= st.y && y <= st.y + st.h) {
          return st;
        }
      }
      return null;
    }

    buildCache() {
      const canvas = document.createElement('canvas');
      canvas.width = this.width;
      canvas.height = this.height;
      const ctx = canvas.getContext('2d');
      const rng = createRng(19140823);

      this._drawBackWall(ctx, rng);
      this._drawFloor(ctx, rng);
      this._drawPowerCables(ctx);
      this._drawAcousticWallProps(ctx, rng);
      this._drawBandsaw(ctx, rng);
      this._drawLathe(ctx, rng);
      this._drawSawdustPatches(ctx, rng);
      this._drawWornFloorMat(ctx, rng);
      this._drawMainBench(ctx, rng);
      this._drawLeftCarvingBench(ctx, rng);
      this._drawRightPrecisionBench(ctx, rng);
      this._drawForegroundProps(ctx, rng);
      this._drawCornerWear(ctx);

      this.cacheCanvas = canvas;
      this.cacheCtx = ctx;
      return canvas;
    }

    _drawWoodSurface(ctx, x, y, w, h, baseColor, grainColor, highlightColor, planks, vertical, rng) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      ctx.fillStyle = baseColor;
      ctx.fillRect(x, y, w, h);

      const plankSize = vertical ? w / planks : h / planks;

      for (let i = 0; i < planks; i++) {
        const px = vertical ? x + i * plankSize : x;
        const py = vertical ? y : y + i * plankSize;
        const pw = vertical ? plankSize : w;
        const ph = vertical ? h : plankSize;

        // Slight per-plank tone shift
        const shade = (rng() - 0.5) * 0.14;
        ctx.fillStyle = shade >= 0
          ? `rgba(215, 165, 110, ${shade})`
          : `rgba(0, 0, 0, ${-shade * 1.6})`;
        ctx.fillRect(px, py, pw, ph);

        // Organic wood grain lines
        const grainCount = vertical ? Math.floor(pw * 0.7) : Math.floor(ph * 0.7);
        for (let g = 0; g < grainCount; g++) {
          ctx.beginPath();
          const alpha = 0.08 + rng() * 0.18;
          ctx.strokeStyle = rng() > 0.25 ? grainColor : highlightColor;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 0.7 + rng() * 1.1;

          if (vertical) {
            const gx = px + rng() * pw;
            const drift = (rng() - 0.5) * 5;
            ctx.moveTo(gx, py);
            ctx.bezierCurveTo(
              gx + drift, py + ph * 0.33,
              gx - drift, py + ph * 0.66,
              gx + drift * 0.4, py + ph
            );
          } else {
            const gy = py + rng() * ph;
            const drift = (rng() - 0.5) * 4;
            ctx.moveTo(px, gy);
            ctx.bezierCurveTo(
              px + pw * 0.33, gy + drift,
              px + pw * 0.66, gy - drift,
              px + pw, gy + drift * 0.5
            );
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Occasional knot
        if (rng() < 0.45) {
          const kx = px + (0.15 + rng() * 0.7) * pw;
          const ky = py + (0.15 + rng() * 0.7) * ph;
          const rx = vertical ? 3 + rng() * 4 : 8 + rng() * 10;
          const ry = vertical ? 8 + rng() * 10 : 2.5 + rng() * 3.5;
          ctx.fillStyle = 'rgba(12, 7, 4, 0.38)';
          ctx.beginPath();
          ctx.ellipse(kx, ky, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Plank seam
        ctx.strokeStyle = 'rgba(5, 3, 2, 0.62)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        if (vertical) {
          ctx.moveTo(px, py);
          ctx.lineTo(px, py + ph);
        } else {
          ctx.moveTo(px, py);
          ctx.lineTo(px + pw, py);
        }
        ctx.stroke();

        // Subtle opposite edge bevel
        ctx.strokeStyle = 'rgba(255, 220, 175, 0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (vertical) {
          ctx.moveTo(px + 1.5, py);
          ctx.lineTo(px + 1.5, py + ph);
        } else {
          ctx.moveTo(px, py + 1.5);
          ctx.lineTo(px + pw, py + 1.5);
        }
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawBackWall(ctx, rng) {
      const wallH = 228;

      // Aged plaster gradient
      const wallGrad = ctx.createLinearGradient(0, 0, 0, wallH);
      wallGrad.addColorStop(0, '#0d0d0f');
      wallGrad.addColorStop(0.55, '#191716');
      wallGrad.addColorStop(1, '#120f0d');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, this.width, wallH);

      // Plaster damp mottling & water streaks
      for (let i = 0; i < 60; i++) {
        const mx = rng() * this.width;
        const my = rng() * wallH;
        const mr = 24 + rng() * 68;
        const grad = ctx.createRadialGradient(mx, my, 2, mx, my, mr);
        const dark = rng() > 0.3;
        grad.addColorStop(0, dark ? 'rgba(4, 3, 3, 0.25)' : 'rgba(62, 52, 42, 0.08)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Vertical damp streaks from ceiling
      for (let i = 0; i < 22; i++) {
        const sx = rng() * this.width;
        const sw = 4 + rng() * 14;
        const sh = 50 + rng() * 140;
        const sg = ctx.createLinearGradient(sx, 0, sx, sh);
        sg.addColorStop(0, 'rgba(8, 6, 5, 0.42)');
        sg.addColorStop(1, 'rgba(8, 6, 5, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(sx, 0, sw, sh);
      }

      // Dark timber wainscoting on lower wall
      this._drawWoodSurface(ctx, 0, 148, this.width, 80, '#221812', '#120b07', '#4a3222', 26, true, rng);

      // Chair rail molding
      ctx.fillStyle = '#332318';
      ctx.fillRect(0, 144, this.width, 8);
      ctx.fillStyle = 'rgba(255, 225, 180, 0.09)';
      ctx.fillRect(0, 144, this.width, 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(0, 152, this.width, 5);

      // Baseboard & wall-floor occlusion shadow
      ctx.fillStyle = '#18110c';
      ctx.fillRect(0, 214, this.width, 14);
      const wallShadow = ctx.createLinearGradient(0, 226, 0, 268);
      wallShadow.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
      wallShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = wallShadow;
      ctx.fillRect(0, 226, this.width, 42);

      // Heavy vertical structural timber posts
      const beamPositions = [0, 318, 456, 806, 944, 1252];
      for (const bx of beamPositions) {
        const bw = bx === 0 || bx === 1252 ? 28 : 22;
        this._drawWoodSurface(ctx, bx, 0, bw, wallH, '#1b130e', '#0c0805', '#3d281a', 2, true, rng);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(bx - 4, 0, 4, wallH);
        ctx.fillRect(bx + bw, 0, 5, wallH);
      }

      // Upper heavy horizontal beam & iron ceiling brackets
      this._drawWoodSurface(ctx, 0, 0, this.width, 18, '#17100c', '#0b0705', '#3b281a', 1, false, rng);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(0, 18, this.width, 10);

      // Side cutaway walls for subtle room enclosure
      const leftWall = ctx.createLinearGradient(0, 0, 42, 0);
      leftWall.addColorStop(0, '#070504');
      leftWall.addColorStop(1, 'rgba(7, 5, 4, 0)');
      ctx.fillStyle = leftWall;
      ctx.fillRect(0, 0, 42, this.height);

      const rightWall = ctx.createLinearGradient(this.width, 0, this.width - 42, 0);
      rightWall.addColorStop(0, '#070504');
      rightWall.addColorStop(1, 'rgba(7, 5, 4, 0)');
      ctx.fillStyle = rightWall;
      ctx.fillRect(this.width - 42, 0, 42, this.height);
    }

    _drawFloor(ctx, rng) {
      const floorY = 228;
      const floorH = this.height - floorY;

      this._drawWoodSurface(ctx, 0, floorY, this.width, floorH, '#261b13', '#140d08', '#4f3724', 12, false, rng);

      // Subtle perspective plank joints & rusty floorboard nails
      for (let row = 0; row < 12; row++) {
        const y = floorY + (row / 12) * floorH;
        const rowH = floorH / 12;
        const joints = 3 + Math.floor(rng() * 2);
        for (let j = 0; j < joints; j++) {
          const jx = 60 + ((j + 0.35 + rng() * 0.4) / joints) * (this.width - 120);
          ctx.strokeStyle = 'rgba(6, 4, 2, 0.65)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(jx, y);
          ctx.lineTo(jx, y + rowH);
          ctx.stroke();

          // Nail heads flanking joint
          ctx.fillStyle = '#0d0b09';
          for (const nx of [jx - 6, jx + 6]) {
            ctx.beginPath();
            ctx.arc(nx, y + 7, 1.3, 0, Math.PI * 2);
            ctx.arc(nx, y + rowH - 7, 1.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Scratches and scuff marks from dragged benches
      ctx.save();
      for (let i = 0; i < 42; i++) {
        const sx = 60 + rng() * (this.width - 120);
        const sy = floorY + 20 + rng() * (floorH - 40);
        const len = 12 + rng() * 48;
        const ang = (rng() - 0.5) * 0.5;
        ctx.strokeStyle = rng() > 0.35 ? 'rgba(10, 6, 3, 0.38)' : 'rgba(160, 120, 82, 0.1)';
        ctx.lineWidth = 0.8 + rng() * 1.1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
        ctx.stroke();
      }
      ctx.restore();

      // Floorboard-to-wall deep contact gradient
      const topAo = ctx.createLinearGradient(0, floorY, 0, floorY + 48);
      topAo.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
      topAo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = topAo;
      ctx.fillRect(0, floorY, this.width, 48);
    }

    _drawPowerCables(ctx) {
      ctx.save();
      // Wall conduit pipe running across upper wall
      ctx.strokeStyle = '#25211e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(28, 32);
      ctx.lineTo(1252, 32);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(200, 180, 160, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(28, 30.5);
      ctx.lineTo(1252, 30.5);
      ctx.stroke();

      // Floor power cord snaking from bandsaw toward front-left shadow
      ctx.strokeStyle = '#0e0e10';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(240, 290);
      ctx.bezierCurveTo(320, 315, 295, 455, 340, 520);
      ctx.bezierCurveTo(375, 570, 320, 625, 260, 642);
      ctx.stroke();

      // Second power cord from right lathe to foot switch near center-right floor
      ctx.beginPath();
      ctx.moveTo(1005, 292);
      ctx.bezierCurveTo(960, 360, 965, 495, 910, 555);
      ctx.bezierCurveTo(885, 582, 855, 585, 832, 576);
      ctx.stroke();

      // Subtle rubber highlight along right cable
      ctx.strokeStyle = 'rgba(130, 145, 160, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(1005, 291);
      ctx.bezierCurveTo(960, 359, 965, 494, 910, 554);
      ctx.stroke();
      ctx.restore();
    }

    _drawAcousticWallProps(ctx, rng) {
      // --- Clerestory Window (Center Back) ---
      const wx = 486;
      const wy = 28;
      const ww = 308;
      const wh = 142;

      // Exterior night sky glow inside window
      const skyGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      skyGrad.addColorStop(0, '#0f1b29');
      skyGrad.addColorStop(0.55, '#1d3247');
      skyGrad.addColorStop(1, '#263d52');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(wx, wy, ww, wh);

      // Faint eerie moon halo in upper pane
      const moonGrad = ctx.createRadialGradient(wx + 95, wy + 34, 4, wx + 95, wy + 34, 82);
      moonGrad.addColorStop(0, 'rgba(202, 224, 240, 0.52)');
      moonGrad.addColorStop(0.4, 'rgba(110, 148, 180, 0.18)');
      moonGrad.addColorStop(1, 'rgba(15, 27, 41, 0)');
      ctx.fillStyle = moonGrad;
      ctx.fillRect(wx, wy, ww, wh);

      // Frosted grime on lower glass edge
      const grimeGrad = ctx.createLinearGradient(0, wy + wh - 34, 0, wy + wh);
      grimeGrad.addColorStop(0, 'rgba(18, 22, 24, 0)');
      grimeGrad.addColorStop(1, 'rgba(14, 15, 16, 0.65)');
      ctx.fillStyle = grimeGrad;
      ctx.fillRect(wx, wy + wh - 34, ww, 34);

      // Timber mullions & vertical iron security bars
      ctx.strokeStyle = '#151312';
      ctx.lineWidth = 4;
      for (let i = 1; i <= 5; i++) {
        const bx = wx + (ww / 6) * i;
        ctx.beginPath();
        ctx.moveTo(bx, wy);
        ctx.lineTo(bx, wy + wh);
        ctx.stroke();
      }
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh * 0.52);
      ctx.lineTo(wx + ww, wy + wh * 0.52);
      ctx.stroke();

      // Heavy recessed window frame & sill
      ctx.strokeStyle = '#261c15';
      ctx.lineWidth = 10;
      ctx.strokeRect(wx - 2, wy - 2, ww + 4, wh + 4);
      ctx.fillStyle = '#332419';
      ctx.fillRect(wx - 16, wy + wh, ww + 32, 12);
      ctx.fillStyle = 'rgba(160, 195, 222, 0.16)';
      ctx.fillRect(wx - 14, wy + wh, ww + 28, 2);

      // Subtle glass reflection streaks
      ctx.fillStyle = 'rgba(205, 228, 245, 0.05)';
      ctx.beginPath();
      ctx.moveTo(wx + 24, wy);
      ctx.lineTo(wx + 66, wy);
      ctx.lineTo(wx + 12, wy + wh);
      ctx.lineTo(wx, wy + wh);
      ctx.closePath();
      ctx.fill();

      // --- Left Wall: Slatted Acoustic Diffuser Panel + Pegboard Tools ---
      ctx.fillStyle = '#16110e';
      ctx.fillRect(46, 36, 256, 100);
      for (let sx = 54; sx < 296; sx += 12) {
        const depth = 6 + Math.floor(rng() * 5);
        ctx.fillStyle = `rgb(${32 + depth * 2}, ${22 + depth}, ${16 + Math.floor(depth * 0.6)})`;
        ctx.fillRect(sx, 40, 8, 92);
      }
      ctx.strokeStyle = '#38261a';
      ctx.lineWidth = 3;
      ctx.strokeRect(46, 36, 256, 100);

      // Left-center pegboard with hanging hand saws & clamps (some empty hooks)
      ctx.fillStyle = '#211914';
      ctx.fillRect(344, 42, 108, 126);
      ctx.strokeStyle = '#3d2a1c';
      ctx.lineWidth = 2;
      ctx.strokeRect(344, 42, 108, 126);

      // Hanging saw 1
      ctx.save();
      ctx.translate(366, 56);
      ctx.fillStyle = '#5c3c22';
      ctx.fillRect(-5, 0, 12, 20);
      ctx.fillStyle = '#6f7780';
      ctx.beginPath();
      ctx.moveTo(-2, 20);
      ctx.lineTo(6, 20);
      ctx.lineTo(3, 88);
      ctx.lineTo(-2, 88);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Hanging calipers
      ctx.strokeStyle = '#a88749';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(406, 86, 14, -Math.PI * 0.78, Math.PI * 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(406, 86, 14, Math.PI * 0.65, Math.PI * 1.78);
      ctx.stroke();

      // Empty ominous chalk outline of a missing violin chisel/saw
      ctx.strokeStyle = 'rgba(205, 195, 175, 0.22)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(430, 62);
      ctx.lineTo(438, 62);
      ctx.lineTo(436, 142);
      ctx.lineTo(431, 142);
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);

      // --- Right-Center Wall: Blueprint Chart & Hanging Acoustic Plates ---
      ctx.save();
      ctx.translate(838, 48);
      ctx.rotate(-0.04);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(4, 5, 92, 118);
      ctx.fillStyle = '#b4a58a';
      ctx.fillRect(0, 0, 92, 118);
      // Aging stain on paper
      ctx.fillStyle = 'rgba(72, 46, 24, 0.25)';
      ctx.beginPath();
      ctx.arc(70, 96, 26, 0, Math.PI * 2);
      ctx.fill();
      // Faint violin outline diagram
      ctx.strokeStyle = 'rgba(34, 24, 16, 0.68)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(46, 44, 18, 22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(46, 76, 22, 24, 0, 0, Math.PI * 2);
      ctx.stroke();
      // F-hole sketches & measurement ticks
      ctx.beginPath();
      ctx.moveTo(35, 52); ctx.lineTo(35, 68);
      ctx.moveTo(57, 52); ctx.lineTo(57, 68);
      ctx.moveTo(12, 18); ctx.lineTo(80, 18);
      ctx.stroke();
      // Brass tacks
      ctx.fillStyle = '#c89d54';
      ctx.beginPath();
      ctx.arc(8, 8, 2.5, 0, Math.PI * 2);
      ctx.arc(84, 8, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // --- Right Wall: Varnish Shelf & Hanging Dried Tonewood ---
      // Upper wood shelf
      ctx.fillStyle = '#362317';
      ctx.fillRect(978, 84, 260, 10);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(982, 94, 252, 8);

      // Varnish jars on shelf
      const jars = [
        { x: 998, w: 18, h: 32, c: '#7a3518' },
        { x: 1024, w: 14, h: 24, c: '#542a16' },
        { x: 1046, w: 20, h: 36, c: '#8f4c1c' },
        { x: 1078, w: 15, h: 26, c: '#5e1714' },
        { x: 1188, w: 18, h: 30, c: '#6e3d19' },
        { x: 1212, w: 14, h: 22, c: '#3d3020' }
      ];
      for (const jar of jars) {
        ctx.fillStyle = jar.c;
        ctx.fillRect(jar.x, 84 - jar.h, jar.w, jar.h);
        ctx.fillStyle = '#191410';
        ctx.fillRect(jar.x + 2, 84 - jar.h - 6, jar.w - 4, 6);
        ctx.fillStyle = 'rgba(255, 225, 185, 0.22)';
        ctx.fillRect(jar.x + 3, 84 - jar.h + 4, 3, jar.h - 8);
      }

      // Hanging raw spruce soundboard blanks (subtle ribs silhouette)
      for (let i = 0; i < 3; i++) {
        const hx = 1110 + i * 24;
        ctx.strokeStyle = '#383028';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(hx + 7, 18);
        ctx.lineTo(hx + 7, 36);
        ctx.stroke();
        ctx.fillStyle = i === 1 ? '#705535' : '#574128';
        ctx.beginPath();
        ctx.ellipse(hx + 7, 56, 8, 22, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle scratched tally marks near left wall wainscot (horror detail)
      ctx.strokeStyle = 'rgba(182, 168, 146, 0.28)';
      ctx.lineWidth = 1.1;
      for (let t = 0; t < 4; t++) {
        ctx.beginPath();
        ctx.moveTo(356 + t * 6, 186);
        ctx.lineTo(355 + t * 6, 203);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(352, 198);
      ctx.lineTo(380, 188);
      ctx.stroke();
    }

    _drawBandsaw(ctx, rng) {
      const bx = 128;
      const by = 104;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.beginPath();
      ctx.ellipse(bx + 54, by + 188, 72, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cast-iron pedestal base
      ctx.fillStyle = '#1b1f1c';
      ctx.fillRect(bx + 18, by + 148, 72, 38);
      ctx.fillStyle = '#121513';
      ctx.fillRect(bx + 8, by + 180, 92, 10);

      // Curved heavy cast-iron C-spine column
      ctx.fillStyle = this.palette.ironOlive;
      ctx.beginPath();
      ctx.moveTo(bx + 16, by + 150);
      ctx.lineTo(bx + 16, by + 40);
      ctx.quadraticCurveTo(bx + 16, by + 6, bx + 54, by + 6);
      ctx.lineTo(bx + 68, by + 6);
      ctx.lineTo(bx + 68, by + 26);
      ctx.quadraticCurveTo(bx + 44, by + 26, bx + 44, by + 48);
      ctx.lineTo(bx + 44, by + 150);
      ctx.closePath();
      ctx.fill();

      // Rim highlight & rust streaks on spine
      ctx.strokeStyle = 'rgba(130, 145, 130, 0.18)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Upper wheel housing guard (rounded vintage cast iron)
      ctx.fillStyle = '#202621';
      ctx.beginPath();
      ctx.arc(bx + 64, by + 34, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3b423c';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Rivets around upper guard
      ctx.fillStyle = '#5a5f58';
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(bx + 64 + Math.cos(ang) * 28, by + 34 + Math.sin(ang) * 28, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Inner spoked wheel peeking through inspection slot
      ctx.save();
      ctx.beginPath();
      ctx.arc(bx + 64, by + 34, 20, 0, Math.PI * 2);
      ctx.fillStyle = '#0e100f';
      ctx.fill();
      ctx.strokeStyle = '#474f48';
      ctx.lineWidth = 2;
      for (let s = 0; s < 5; s++) {
        const ang = (s / 5) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.moveTo(bx + 64, by + 34);
        ctx.lineTo(bx + 64 + Math.cos(ang) * 19, by + 34 + Math.sin(ang) * 19);
        ctx.stroke();
      }
      ctx.restore();

      // Lower wheel housing
      ctx.fillStyle = '#1b201c';
      ctx.beginPath();
      ctx.arc(bx + 64, by + 132, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#333934';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Tilted steel work table
      ctx.fillStyle = '#4e555a';
      ctx.beginPath();
      ctx.moveTo(bx + 44, by + 98);
      ctx.lineTo(bx + 124, by + 90);
      ctx.lineTo(bx + 132, by + 104);
      ctx.lineTo(bx + 48, by + 112);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2c3034';
      ctx.fillRect(bx + 48, by + 108, 82, 5);

      // Blade spanning between guards
      ctx.strokeStyle = '#9aa3aa';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bx + 90, by + 34);
      ctx.lineTo(bx + 90, by + 132);
      ctx.stroke();

      // Rust patches
      ctx.fillStyle = 'rgba(115, 48, 26, 0.36)';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(
          bx + 22 + rng() * 58,
          by + 28 + rng() * 140,
          4 + rng() * 7,
          3 + rng() * 5,
          rng() * Math.PI,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Brass tension knob on top
      ctx.fillStyle = this.palette.brass;
      ctx.fillRect(bx + 59, by - 8, 10, 10);
      ctx.fillRect(bx + 54, by - 12, 20, 4);
    }

    _drawLathe(ctx, rng) {
      const lx = 982;
      const ly = 132;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
      ctx.beginPath();
      ctx.ellipse(lx + 104, ly + 162, 108, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Overhead leather drive belt rising toward ceiling beam
      ctx.strokeStyle = '#2c1e14';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(lx + 40, ly + 44);
      ctx.lineTo(lx + 26, 0);
      ctx.moveTo(lx + 56, ly + 44);
      ctx.lineTo(lx + 46, 0);
      ctx.stroke();

      // Heavy cast-iron A-frame legs
      ctx.fillStyle = '#1b1f22';
      ctx.beginPath();
      ctx.moveTo(lx + 22, ly + 88);
      ctx.lineTo(lx + 8, ly + 160);
      ctx.lineTo(lx + 26, ly + 160);
      ctx.lineTo(lx + 38, ly + 88);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(lx + 170, ly + 88);
      ctx.lineTo(lx + 188, ly + 160);
      ctx.lineTo(lx + 170, ly + 160);
      ctx.lineTo(lx + 154, ly + 88);
      ctx.closePath();
      ctx.fill();

      // Cross treadle bar
      ctx.fillStyle = '#2c3135';
      ctx.fillRect(lx + 14, ly + 140, 168, 7);

      // Spoked cast-iron flywheel underneath
      ctx.save();
      ctx.translate(lx + 54, ly + 128);
      ctx.strokeStyle = '#383e42';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2.5;
      for (let s = 0; s < 6; s++) {
        const a = (s / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
        ctx.stroke();
      }
      ctx.restore();

      // Lathe steel ways / heavy iron bed
      ctx.fillStyle = '#34393e';
      ctx.fillRect(lx + 8, ly + 74, 188, 16);
      ctx.fillStyle = '#6c747c';
      ctx.fillRect(lx + 8, ly + 74, 188, 3);

      // Headstock box + control switch plate (crimson pilot light rendered dynamically)
      ctx.fillStyle = '#202428';
      ctx.fillRect(lx + 14, ly + 36, 48, 42);
      ctx.strokeStyle = '#474f56';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx + 14, ly + 36, 48, 42);

      // Turned maple violin neck / peg blank clamped between centers
      ctx.fillStyle = '#9a784f';
      ctx.beginPath();
      ctx.moveTo(lx + 68, ly + 50);
      ctx.lineTo(lx + 84, ly + 44);
      ctx.lineTo(lx + 114, ly + 53);
      ctx.lineTo(lx + 142, ly + 46);
      ctx.lineTo(lx + 150, ly + 54);
      ctx.lineTo(lx + 142, ly + 62);
      ctx.lineTo(lx + 114, ly + 56);
      ctx.lineTo(lx + 84, ly + 64);
      ctx.lineTo(lx + 68, ly + 58);
      ctx.closePath();
      ctx.fill();

      // Tailstock & handwheel
      ctx.fillStyle = '#23282c';
      ctx.fillRect(lx + 154, ly + 40, 34, 36);
      ctx.strokeStyle = '#757d84';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(lx + 188, ly + 56);
      ctx.lineTo(lx + 202, ly + 56);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(lx + 203, ly + 56, 4, 15, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle rust wear on lathe bed
      ctx.fillStyle = 'rgba(110, 44, 24, 0.3)';
      for (let r = 0; r < 5; r++) {
        ctx.fillRect(lx + 24 + rng() * 140, ly + 79 + rng() * 8, 12 + rng() * 18, 3);
      }
    }

    _drawSawdustPatches(ctx, rng) {
      const patches = [
        { cx: 196, cy: 298, rx: 66, ry: 22, count: 65 },
        { cx: 1082, cy: 306, rx: 78, ry: 20, count: 70 },
        { cx: 615, cy: 462, rx: 112, ry: 28, count: 80 }
      ];

      for (const p of patches) {
        const g = ctx.createRadialGradient(p.cx, p.cy, 6, p.cx, p.cy, p.rx);
        g.addColorStop(0, 'rgba(166, 128, 82, 0.24)');
        g.addColorStop(0.65, 'rgba(130, 96, 58, 0.09)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(p.cx, p.cy, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < p.count; i++) {
          const ang = rng() * Math.PI * 2;
          const dist = Math.sqrt(rng());
          const dx = p.cx + Math.cos(ang) * p.rx * dist;
          const dy = p.cy + Math.sin(ang) * p.ry * dist;
          ctx.fillStyle = rng() > 0.35 ? 'rgba(176, 138, 88, 0.45)' : 'rgba(218, 186, 132, 0.32)';
          ctx.fillRect(dx, dy, 1.5 + rng() * 2.4, 1 + rng() * 1.4);
        }
      }
    }

    _drawWornFloorMat(ctx, rng) {
      const mx = 460;
      const my = 456;
      const mw = 356;
      const mh = 128;

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(mx + 5, my + 6, mw, mh);

      ctx.fillStyle = '#241b17';
      ctx.fillRect(mx, my, mw, mh);
      ctx.strokeStyle = '#3a2a21';
      ctx.lineWidth = 6;
      ctx.strokeRect(mx + 5, my + 5, mw - 10, mh - 10);

      // Subtle dark woven stripe pattern
      ctx.strokeStyle = 'rgba(138, 96, 62, 0.14)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(mx + 22, my + 24 + i * 16);
        ctx.lineTo(mx + mw - 22, my + 24 + i * 16);
        ctx.stroke();
      }

      // Worn scuffs
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = 'rgba(12, 9, 7, 0.25)';
        ctx.beginPath();
        ctx.arc(mx + 30 + rng() * (mw - 60), my + 24 + rng() * (mh - 48), 8 + rng() * 18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawBenchLegs(ctx, x, y, w, h, apronH) {
      ctx.fillStyle = '#18100a';
      const legW = 18;
      const legH = 44;
      ctx.fillRect(x + 14, y + h + apronH - 2, legW, legH);
      ctx.fillRect(x + w - 14 - legW, y + h + apronH - 2, legW, legH);

      // Lower stretcher bar
      ctx.fillStyle = '#22170f';
      ctx.fillRect(x + 26, y + h + apronH + 22, w - 52, 8);
    }

    _drawMainBench(ctx, rng) {
      const x = 342;
      const y = 278;
      const w = 596;
      const h = 132;
      const apronH = 26;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h + apronH + 40, w * 0.52, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      this._drawBenchLegs(ctx, x, y, w, h, apronH);

      // Front apron skirt
      this._drawWoodSurface(ctx, x + 6, y + h, w - 12, apronH, '#312014', '#160d07', '#5d3c24', 2, false, rng);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x + 6, y + h, w - 12, 6);

      // Heavy butcher-block top
      this._drawWoodSurface(ctx, x, y, w, h, '#523622', '#26170d', '#875c3a', 6, false, rng);
      ctx.strokeStyle = '#1f130a';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);

      // Top rear rim & front warm bevel
      ctx.fillStyle = 'rgba(255, 222, 174, 0.14)';
      ctx.fillRect(x + 2, y + h - 4, w - 4, 3);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(x + 2, y + 1, w - 4, 6);

      // Recessed bench dog holes along front edge
      ctx.fillStyle = '#140c07';
      for (let dx = x + 44; dx <= x + w - 44; dx += 84) {
        ctx.fillRect(dx, y + h - 20, 10, 8);
        ctx.strokeStyle = 'rgba(255, 220, 175, 0.12)';
        ctx.lineWidth = 1;
        ctx.strokeRect(dx, y + h - 20, 10, 8);
      }

      // Front-left iron woodworker vise
      ctx.fillStyle = '#332216';
      ctx.fillRect(x + 48, y + h + 2, 74, 22);
      ctx.fillStyle = '#535a60';
      ctx.beginPath();
      ctx.arc(x + 85, y + h + 15, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8b949c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 56, y + h + 22);
      ctx.lineTo(x + 114, y + h + 8);
      ctx.stroke();

      // End-right iron vise screw
      ctx.fillStyle = '#474e54';
      ctx.fillRect(x + w, y + 54, 18, 12);
      ctx.fillStyle = '#7b838a';
      ctx.fillRect(x + w + 16, y + 40, 5, 40);

      // --- Props on Main Bench ---
      // Blueprint / tracing sheet under center piece
      ctx.save();
      ctx.translate(x + 170, y + 16);
      ctx.rotate(-0.025);
      ctx.fillStyle = '#b9ab90';
      ctx.fillRect(0, 0, 198, 96);
      ctx.strokeStyle = 'rgba(42, 28, 16, 0.36)';
      ctx.lineWidth = 1;
      for (let gx = 16; gx < 198; gx += 18) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, 96);
        ctx.stroke();
      }
      for (let gy = 16; gy < 96; gy += 18) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(198, gy);
        ctx.stroke();
      }
      ctx.restore();

      // Carved spruce violin soundboard plate in wooden cradle mold
      const vx = x + 286;
      const vy = y + 66;
      ctx.save();
      ctx.translate(vx, vy);
      ctx.rotate(0.05);

      // Mold shadow + dark spruce cradle
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(2, 4, 78, 42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Violin silhouette body (horizontal orientation)
      const grad = ctx.createLinearGradient(-72, -32, 72, 32);
      grad.addColorStop(0, '#c09c68');
      grad.addColorStop(0.5, '#9d7948');
      grad.addColorStop(1, '#7a5932');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(-34, 0, 38, 34, 0, 0, Math.PI * 2);
      ctx.ellipse(32, 0, 30, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      // Center waist C-bouts
      ctx.fillRect(-16, -22, 36, 44);
      ctx.strokeStyle = '#3b2412';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-34, 0, 38, 34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(32, 0, 30, 28, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle centerline and thickness rings
      ctx.strokeStyle = 'rgba(42, 24, 12, 0.38)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-68, 0);
      ctx.lineTo(60, 0);
      ctx.stroke();
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.ellipse(-28, 0, 18, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Iconic f-holes
      ctx.strokeStyle = '#180f09';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-14, -18);
      ctx.quadraticCurveTo(0, -10, 14, -18);
      ctx.moveTo(-14, 18);
      ctx.quadraticCurveTo(0, 10, 14, 18);
      ctx.stroke();

      // Corner brass spool clamps holding plate
      const clampPts = [[-60, -28], [-60, 28], [52, -22], [52, 22]];
      for (const [cx, cy] of clampPts) {
        ctx.fillStyle = this.palette.brass;
        ctx.beginPath();
        ctx.arc(cx, cy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2d1c10';
        ctx.beginPath();
        ctx.arc(cx, cy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // --- Focal Prop: Brass Luthier Micrometer (right of soundboard) ---
      ctx.save();
      ctx.translate(x + 448, y + 66);
      ctx.rotate(-0.22);
      // Drop shadow
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(0, 2, 28, Math.PI * 0.25, Math.PI * 1.45);
      ctx.stroke();
      // C-Frame brass arc
      ctx.strokeStyle = this.palette.brass;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, 28, Math.PI * 0.25, Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = this.palette.brassBright;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 30, Math.PI * 0.35, Math.PI * 1.35);
      ctx.stroke();
      // Anvil + Spindle + Knurled Thimble
      ctx.fillStyle = '#9aa3ac';
      ctx.fillRect(10, -22, 16, 6);
      ctx.fillStyle = '#c9a259';
      ctx.fillRect(24, -24, 34, 10);
      ctx.fillStyle = '#8b6a2f';
      ctx.fillRect(58, -26, 20, 14);
      ctx.restore();

      // Brass dividers, pencil, glue pot & brush on left side of bench
      ctx.strokeStyle = '#c7a052';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 56, y + 32);
      ctx.lineTo(x + 114, y + 48);
      ctx.moveTo(x + 56, y + 32);
      ctx.lineTo(x + 104, y + 66);
      ctx.stroke();

      // Warm dark hide-glue pot with brush
      ctx.fillStyle = '#3d281a';
      ctx.beginPath();
      ctx.arc(x + 102, y + 92, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a521d';
      ctx.beginPath();
      ctx.arc(x + 102, y + 92, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9a7848';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 102, y + 92);
      ctx.lineTo(x + 126, y + 108);
      ctx.stroke();

      // Scattered pale spruce wood curls
      ctx.strokeStyle = '#b9935f';
      ctx.lineWidth = 1.6;
      for (let c = 0; c < 14; c++) {
        const cx = x + 36 + rng() * (w - 72);
        const cy = y + 18 + rng() * (h - 36);
        ctx.beginPath();
        ctx.arc(cx, cy, 3 + rng() * 5, rng() * Math.PI, rng() * Math.PI + Math.PI * 1.3);
        ctx.stroke();
      }
    }

    _drawLeftCarvingBench(ctx, rng) {
      const x = 42;
      const y = 312;
      const w = 254;
      const h = 256;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x + 8, y + 10, w + 10, h + 28);

      // Lower skirt / tonewood shelf edge
      this._drawWoodSurface(ctx, x + 6, y + h, w - 12, 24, '#24170f', '#100905', '#422a1a', 1, false, rng);
      // Stacked tonewood wedges peeking out underneath
      ctx.fillStyle = '#735634';
      ctx.fillRect(x + 28, y + h + 6, 86, 12);
      ctx.fillStyle = '#5c4328';
      ctx.fillRect(x + 126, y + h + 8, 92, 10);

      // Aged mahogany tabletop
      this._drawWoodSurface(ctx, x, y, w, h, '#3d2419', '#1b0f0a', '#68402d', 6, true, rng);
      ctx.strokeStyle = '#140b07';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);

      // Half-unrolled dark leather chisel roll
      ctx.fillStyle = '#2e1d14';
      ctx.fillRect(x + 26, y + 32, 128, 92);
      ctx.strokeStyle = '#4c3222';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 26, y + 32, 128, 92);

      // Chisels & gouges tucked inside roll
      for (let i = 0; i < 5; i++) {
        const cx = x + 42 + i * 22;
        ctx.fillStyle = '#6c4223';
        ctx.fillRect(cx - 4, y + 40, 8, 34);
        ctx.fillStyle = this.palette.brass;
        ctx.fillRect(cx - 4, y + 74, 8, 5);
        ctx.fillStyle = i === 2 ? '#9ca6b0' : '#767f87';
        ctx.fillRect(cx - 2.5 - (i % 2), y + 79, 5 + (i % 2) * 2, 34);
      }

      // Wooden luthier mallet (resting at angle)
      ctx.save();
      ctx.translate(x + 196, y + 114);
      ctx.rotate(0.55);
      ctx.fillStyle = '#6b4929';
      ctx.fillRect(-5, 0, 10, 56);
      ctx.fillStyle = '#4c311b';
      ctx.fillRect(-20, -24, 40, 26);
      ctx.strokeStyle = 'rgba(255, 220, 175, 0.14)';
      ctx.strokeRect(-20, -24, 40, 26);
      ctx.restore();

      // Brass thumb planes
      ctx.fillStyle = this.palette.brass;
      ctx.beginPath();
      ctx.ellipse(x + 76, y + 172, 18, 10, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#312516';
      ctx.fillRect(x + 68, y + 167, 14, 10);

      // Dark crimson/amber stained wiping cloth
      ctx.fillStyle = '#3d1c19';
      ctx.beginPath();
      ctx.moveTo(x + 132, y + 176);
      ctx.quadraticCurveTo(x + 178, y + 158, x + 216, y + 186);
      ctx.quadraticCurveTo(x + 206, y + 230, x + 152, y + 224);
      ctx.quadraticCurveTo(x + 118, y + 206, x + 132, y + 176);
      ctx.closePath();
      ctx.fill();

      // Coiled brass wire
      ctx.strokeStyle = '#a88443';
      ctx.lineWidth = 1.8;
      for (let r = 0; r < 3; r++) {
        ctx.beginPath();
        ctx.arc(x + 62 + r * 3, y + 218, 16 + r * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    _drawRightPrecisionBench(ctx, rng) {
      const x = 984;
      const y = 328;
      const w = 254;
      const h = 256;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.62)';
      ctx.fillRect(x - 10, y + 10, w + 10, h + 30);

      // Apothecary front drawer bank beneath bench edge
      ctx.fillStyle = '#211610';
      ctx.fillRect(x + 6, y + h, w - 12, 26);
      for (let d = 0; d < 4; d++) {
        const dx = x + 14 + d * 58;
        ctx.fillStyle = '#2f2017';
        ctx.fillRect(dx, y + h + 4, 52, 18);
        ctx.fillStyle = this.palette.brass;
        ctx.beginPath();
        ctx.arc(dx + 26, y + h + 13, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Aged walnut benchtop
      this._drawWoodSurface(ctx, x, y, w, h, '#3a2a1d', '#19110a', '#6a4b32', 6, true, rng);
      ctx.strokeStyle = '#140c07';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);

      // Dark green velvet felt pad with tuning forks
      ctx.fillStyle = '#1c2b22';
      ctx.fillRect(x + 24, y + 28, 118, 86);
      ctx.strokeStyle = '#314539';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 24, y + 28, 118, 86);

      // Two steel tuning forks
      ctx.strokeStyle = '#9aa3aa';
      ctx.lineWidth = 2.6;
      for (let f = 0; f < 2; f++) {
        const fx = x + 52 + f * 38;
        const fy = y + 48;
        ctx.beginPath();
        ctx.moveTo(fx - 6, fy);
        ctx.lineTo(fx - 6, fy + 26);
        ctx.quadraticCurveTo(fx, fy + 34, fx + 6, fy + 26);
        ctx.lineTo(fx + 6, fy);
        ctx.moveTo(fx, fy + 31);
        ctx.lineTo(fx, fy + 48);
        ctx.stroke();
      }

      // Amber varnish bottles & cracked rosin tin
      const bottles = [
        { bx: x + 178, by: y + 54, r: 13, c: '#7a3b14' },
        { bx: x + 214, by: y + 72, r: 11, c: '#541612' },
        { bx: x + 194, by: y + 98, r: 14, c: '#965c20' }
      ];
      for (const b of bottles) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.arc(b.bx + 2, b.by + 3, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = b.c;
        ctx.beginPath();
        ctx.arc(b.bx, b.by, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1b140f';
        ctx.beginPath();
        ctx.arc(b.bx, b.by, b.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }

      // Steel straightedge ruler
      ctx.save();
      ctx.translate(x + 42, y + 148);
      ctx.rotate(0.18);
      ctx.fillStyle = '#7e868d';
      ctx.fillRect(0, 0, 168, 14);
      ctx.strokeStyle = '#24292d';
      ctx.lineWidth = 1;
      for (let t = 8; t < 164; t += 8) {
        ctx.beginPath();
        ctx.moveTo(t, 0);
        ctx.lineTo(t, t % 32 === 0 ? 7 : 4);
        ctx.stroke();
      }
      ctx.restore();

      // Coiled gut strings & rosin block
      ctx.strokeStyle = '#c4a97d';
      ctx.lineWidth = 1.6;
      for (let s = 0; s < 4; s++) {
        ctx.beginPath();
        ctx.arc(x + 74, y + 206, 18 + s * 2.8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#b47b33';
      ctx.fillRect(x + 152, y + 194, 34, 24);
      ctx.strokeStyle = '#402916';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 152, y + 194, 34, 24);

      // Fine brass dial thickness gauge
      ctx.fillStyle = '#201e1c';
      ctx.beginPath();
      ctx.arc(x + 214, y + 206, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = this.palette.brass;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#d3c4a4';
      ctx.beginPath();
      ctx.arc(x + 214, y + 206, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#211812';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 214, y + 206);
      ctx.lineTo(x + 221, y + 198);
      ctx.stroke();
    }

    _drawForegroundProps(ctx, rng) {
      // --- Slightly askew wooden workshop stool in front of main bench ---
      const sx = 636;
      const sy = 516;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.fillStyle = 'rgba(0,0,0,0.58)';
      ctx.beginPath();
      ctx.ellipse(4, 16, 38, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      // Stool seat
      ctx.fillStyle = '#422b1a';
      ctx.beginPath();
      ctx.ellipse(0, 0, 32, 22, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1b1109';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 220, 175, 0.14)';
      ctx.beginPath();
      ctx.ellipse(0, -1, 28, 18, -0.08, 0, Math.PI);
      ctx.stroke();
      ctx.restore();

      // --- Half-open cracked violin case in bottom-left shadow ---
      ctx.save();
      ctx.translate(204, 646);
      ctx.rotate(-0.08);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(-100, -34, 210, 78);
      // Outer worn leather shell
      ctx.fillStyle = '#1a1412';
      ctx.beginPath();
      ctx.roundRect(-96, -34, 198, 68, 18);
      ctx.fill();
      ctx.strokeStyle = '#382c26';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Dark burgundy velvet interior cradle
      ctx.fillStyle = '#3a1419';
      ctx.beginPath();
      ctx.roundRect(-84, -24, 174, 48, 12);
      ctx.fill();
      ctx.fillStyle = '#1f080b';
      ctx.beginPath();
      ctx.ellipse(-28, 0, 30, 18, 0, 0, Math.PI * 2);
      ctx.ellipse(26, 0, 22, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      // Brass latch glints
      ctx.fillStyle = this.palette.brass;
      ctx.fillRect(-52, 31, 16, 5);
      ctx.fillRect(36, 31, 16, 5);
      ctx.restore();

      // --- Old cast-iron foot switch near center-right floor ---
      ctx.save();
      ctx.translate(824, 574);
      ctx.rotate(0.28);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(-16, -9, 36, 22);
      ctx.fillStyle = '#25292d';
      ctx.fillRect(-18, -11, 36, 20);
      ctx.fillStyle = '#6c241d';
      ctx.fillRect(-10, -5, 20, 8);
      ctx.restore();

      // Stray fallen wood shaving curls across the middle floor
      ctx.strokeStyle = 'rgba(176, 134, 82, 0.34)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 16; i++) {
        const fx = 340 + rng() * 600;
        const fy = 450 + rng() * 210;
        ctx.beginPath();
        ctx.arc(fx, fy, 4 + rng() * 5, rng() * Math.PI, rng() * Math.PI + Math.PI * 1.2);
        ctx.stroke();
      }
    }

    _drawCornerWear(ctx) {
      // Soft dark structural edge border so the single-screen frame feels enclosed
      const grad = ctx.createRadialGradient(
        this.width / 2, this.height * 0.45, 260,
        this.width / 2, this.height / 2, 790
      );
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(1, 'rgba(3, 3, 4, 0.58)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  App.WorkshopScene = WorkshopScene;
})(window);

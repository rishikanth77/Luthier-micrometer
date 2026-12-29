(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  /**
   * Simulates and renders rolling brass/steel marbles that travel across
   * calibrated workshop bridges with gravity, collision, bounce, and falling.
   */
  class MarbleSystem {
    constructor(config) {
      this.width = config.logicalWidth;
      this.height = config.logicalHeight;
      this.gravity = 720;
      this.floorY = 668;
      this.marbles = [];
      this.spawnCooldown = 0;

      // Bridge surface segments matching the 3 workbench rigs
      this.bridges = [
        { stationId: 'carving-bench',   x1: 42,  x2: 342, y: 346 },
        { stationId: 'main-bench',      x1: 342, x2: 984, y: 346 },
        { stationId: 'precision-bench', x1: 984, x2: 1238, y: 346 }
      ];
    }

    reset() {
      this.marbles = [];
      this.spawnCooldown = 0;
    }

    spawnMarble(x = 64, y = 324, vx = 148) {
      this.marbles.push({
        x,
        y,
        vx,
        vy: 0,
        r: 9,
        angle: 0,
        grounded: false,
        falling: false,
        alive: true,
        color: '#e3c072'
      });
    }

    update(dt, interaction) {
      const summary = interaction.getCalibrationSummary();

      // Auto-release a rolling marble periodically once all bridges are calibrated
      if (summary.allDone) {
        this.spawnCooldown -= dt;
        if (this.spawnCooldown <= 0 && this.marbles.length < 4) {
          this.spawnMarble(64, 326, 155);
          this.spawnCooldown = 2.6;
        }
      }

      for (let i = 0; i < this.marbles.length; i++) {
        const m = this.marbles[i];
        const prevBottom = m.y + m.r;

        m.vy += this.gravity * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.grounded = false;

        // Collide with top surface of any CALIBRATED bridge
        for (let b = 0; b < this.bridges.length; b++) {
          const br = this.bridges[b];
          const cal = interaction.getCalibrationState(br.stationId);
          if (!cal || !cal.calibrated) continue;

          const overX = m.x + m.r * 0.4 >= br.x1 && m.x - m.r * 0.4 <= br.x2;
          const crossingDown = m.vy >= 0 && prevBottom <= br.y + 10 && m.y + m.r >= br.y;

          if (overX && crossingDown) {
            m.y = br.y - m.r;
            m.vy = Math.abs(m.vy) > 95 ? -m.vy * 0.34 : 0;
            m.grounded = true;
            m.falling = false;
            // Subtle rolling acceleration to keep marbles gliding across calibrated rails
            if (Math.abs(m.vx) < 165) {
              m.vx += 48 * dt;
            }
            break;
          }
        }

        // Track falling state when not supported by a calibrated bridge
        if (!m.grounded && m.vy > 40) {
          m.falling = true;
        }

        // Floor bounce collision
        if (m.y + m.r >= this.floorY) {
          m.y = this.floorY - m.r;
          m.vy = Math.abs(m.vy) > 80 ? -m.vy * 0.42 : 0;
          m.vx *= Math.pow(0.45, dt);
        }

        // Spin angle tied to horizontal travel
        m.angle += (m.vx * dt) / m.r;

        // Despawn once off-screen right or settled after falling
        if (m.x - m.r > this.width + 20 || (m.y + m.r >= this.floorY - 0.5 && Math.abs(m.vx) < 6)) {
          m.alive = false;
        }
      }

      this.marbles = this.marbles.filter((m) => m.alive);
    }

    render(ctx, interaction) {
      // Draw faint brass guide rails over calibrated bridges
      ctx.save();
      for (let i = 0; i < this.bridges.length; i++) {
        const br = this.bridges[i];
        const cal = interaction.getCalibrationState(br.stationId);
        const calibrated = cal && cal.calibrated;

        ctx.strokeStyle = calibrated
          ? 'rgba(140, 224, 154, 0.58)'
          : 'rgba(185, 147, 76, 0.18)';
        ctx.lineWidth = calibrated ? 3.5 : 1.5;
        ctx.setLineDash(calibrated ? [] : [6, 6]);
        ctx.beginPath();
        ctx.moveTo(br.x1, br.y);
        ctx.lineTo(br.x2, br.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Draw each rolling marble
      for (let i = 0; i < this.marbles.length; i++) {
        const m = this.marbles[i];

        // Ground contact shadow
        if (m.grounded) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
          ctx.beginPath();
          ctx.ellipse(m.x, m.y + m.r, m.r * 0.9, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Metallic sphere gradient
        const grad = ctx.createRadialGradient(
          m.x - m.r * 0.35, m.y - m.r * 0.35, 1,
          m.x, m.y, m.r
        );
        grad.addColorStop(0, '#fff4d4');
        grad.addColorStop(0.38, m.color);
        grad.addColorStop(1, '#5a3f1a');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();

        // Rotating meridian stripe to visualize rolling spin
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.angle);
        ctx.strokeStyle = 'rgba(56, 36, 12, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-m.r * 0.55, 0);
        ctx.lineTo(m.r * 0.55, 0);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }
  }

  App.MarbleSystem = MarbleSystem;
})(window);

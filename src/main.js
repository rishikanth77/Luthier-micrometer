(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  function bootstrap() {
    const config = App.Config;
    const canvas = document.getElementById('game-canvas');
    const container = document.getElementById('canvas-container');

    const canvasManager = new App.CanvasManager(canvas, container, config);
    const audio = new App.AudioEngine();
    const workshopScene = new App.WorkshopScene(config);
    workshopScene.buildCache();

    const interaction = new App.InteractionSystem(workshopScene);
    const marbles = new App.MarbleSystem(config);
    const renderer = new App.Renderer(canvasManager, workshopScene, config);
    renderer.init();

    const game = new App.Game(canvasManager, renderer, workshopScene, interaction, marbles, config);

    const loop = new App.GameLoop({
      fixedStep: config.fixedStep,
      maxFrameDelta: config.maxFrameDelta,
      onUpdate: (dt) => game.update(dt),
      onRender: (alpha, stats, paused) => {
        audio.updateAmbience(game.state.centralPressure, game.state.damaged);
        game.render(alpha, stats, paused);
        renderRigPreview();
      }
    });

    // Inspector DOM elements
    const hudRigName = document.getElementById('hud-rig-name');
    const btnPrevRig = document.getElementById('btn-prev-rig');
    const btnNextRig = document.getElementById('btn-next-rig');
    const btnInspectRig = document.getElementById('btn-inspect-rig');
    const btnCloseInspector = document.getElementById('btn-close-inspector');
    const inspectorPanel = document.getElementById('inspector-panel');
    const inspectorTitle = document.getElementById('inspector-title');
    const inspectorSubtitle = document.getElementById('inspector-subtitle');
    const inspectorSummary = document.getElementById('inspector-summary');
    const inspectorControls = document.getElementById('inspector-controls');
    const inspectorStatus = document.getElementById('inspector-status');
    const rigPreviewCanvas = document.getElementById('rig-preview-canvas');
    const rigPreviewCtx = rigPreviewCanvas ? rigPreviewCanvas.getContext('2d') : null;

    const RIG_PREVIEW_STATIONS = new Set(['main-bench', 'carving-bench', 'precision-bench']);

    // Smooth dial-driven tension state for responsive screw-thimble rotation
    const dialState = {
      dragging: false,
      lastX: 0,
      targetOpening: 2.85,
      targetPressure: 68,
      displayOpening: 2.85,
      displayPressure: 68
    };

    function readRigTargets(stationId) {
      if (stationId === 'main-bench') {
        const opening = interaction.getControlValue('main-bench', 'micrometer') ?? 2.85;
        const locked = Boolean(interaction.getControlValue('main-bench', 'clamp'));
        const pressure = Math.min(100, Math.max(0, Math.round((locked ? 40 : 12) + ((5 - opening) / 5) * 60)));
        return { opening, pressure, locked, label: 'RIG I — MAIN SOUNDBOARD' };
      }
      if (stationId === 'carving-bench') {
        const pressure = interaction.getControlValue('carving-bench', 'vice') ?? 60;
        const opening = 1.2 + (1 - pressure / 100) * 2.8;
        return { opening, pressure, locked: pressure >= 40, label: 'RIG II — CARVING BRIDGE' };
      }
      if (stationId === 'precision-bench') {
        const offset = interaction.getControlValue('precision-bench', 'dialZero') ?? 0.04;
        const opening = Math.max(0, Math.min(5, 2.5 + offset));
        const pressure = Math.min(100, Math.max(0, Math.round(50 + offset * 40)));
        const locked = Boolean(interaction.getControlValue('precision-bench', 'varnish'));
        return { opening, pressure, locked, label: 'RIG III — CALIBRATION' };
      }
      return { opening: 2.5, pressure: 50, locked: true, label: 'SOUNDBOARD RIG' };
    }

    function applyDialDelta(deltaNorm) {
      audio.unlock();
      const station = interaction.getFocusedStation();
      if (!RIG_PREVIEW_STATIONS.has(station.id)) return;
      audio.playDialTick();

      if (station.id === 'main-bench') {
        const cur = interaction.getControlValue('main-bench', 'micrometer') ?? 2.85;
        interaction.setRangeControl('main-bench', 'micrometer', cur - deltaNorm * 5);
      } else if (station.id === 'carving-bench') {
        const cur = interaction.getControlValue('carving-bench', 'vice') ?? 60;
        interaction.setRangeControl('carving-bench', 'vice', cur + deltaNorm * 100);
      } else if (station.id === 'precision-bench') {
        const cur = interaction.getControlValue('precision-bench', 'dialZero') ?? 0.04;
        interaction.setRangeControl('precision-bench', 'dialZero', cur + deltaNorm * 2);
      }
      syncUI();
    }

    function renderRigPreview() {
      if (!rigPreviewCanvas || !rigPreviewCtx || !App.MicrometerRigRenderer) return;
      const station = interaction.getFocusedStation();
      const shouldShow = interaction.inspecting && RIG_PREVIEW_STATIONS.has(station.id);

      if (!shouldShow) {
        rigPreviewCanvas.classList.add('hidden');
        return;
      }

      rigPreviewCanvas.classList.remove('hidden');

      const targets = readRigTargets(station.id);
      dialState.targetOpening = targets.opening;
      dialState.targetPressure = targets.pressure;

      // Smooth spring-like interpolation toward target thimble/pressure values
      dialState.displayOpening += (dialState.targetOpening - dialState.displayOpening) * 0.28;
      dialState.displayPressure += (dialState.targetPressure - dialState.displayPressure) * 0.22;

      App.MicrometerRigRenderer.drawRig(
        rigPreviewCtx,
        0,
        0,
        rigPreviewCanvas.width,
        rigPreviewCanvas.height,
        {
          openingMm: dialState.displayOpening,
          pressurePct: dialState.displayPressure,
          locked: targets.locked,
          label: targets.label
        }
      );

      // Update live calibration target & hold-progress readout inside inspector status
      if (inspectorStatus) {
        const cal = interaction.getCalibrationState(station.id);
        if (cal) {
          const curP = Math.round(interaction.getBridgePressure(station.id));
          if (cal.calibrated) {
            inspectorStatus.textContent = `CALIBRATED — Target ${cal.min}–${cal.max}% locked.`;
            inspectorStatus.style.color = '#8ce09a';
          } else {
            const pct = Math.round((cal.hold / cal.required) * 100);
            const inRange = curP >= cal.min && curP <= cal.max;
            inspectorStatus.textContent = inRange
              ? `In range (${curP}%) — Hold steady: ${pct}%`
              : `Target: ${cal.min}–${cal.max}%  |  Current: ${curP}%`;
            inspectorStatus.style.color = inRange ? '#8ce09a' : '#e2be79';
          }
        }
      }
    }

    if (rigPreviewCanvas) {
      rigPreviewCanvas.style.cursor = 'ew-resize';
      rigPreviewCanvas.title = 'Drag left/right or scroll to rotate screw-thimble';

      rigPreviewCanvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        dialState.dragging = true;
        dialState.lastX = e.clientX;
        if (rigPreviewCanvas.setPointerCapture) {
          rigPreviewCanvas.setPointerCapture(e.pointerId);
        }
      });

      rigPreviewCanvas.addEventListener('pointermove', (e) => {
        if (!dialState.dragging) return;
        const dx = e.clientX - dialState.lastX;
        dialState.lastX = e.clientX;
        applyDialDelta(dx * 0.0045);
      });

      const endDrag = () => { dialState.dragging = false; };
      rigPreviewCanvas.addEventListener('pointerup', endDrag);
      rigPreviewCanvas.addEventListener('pointercancel', endDrag);

      rigPreviewCanvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const dir = e.deltaY < 0 ? 1 : -1;
        applyDialDelta(dir * 0.02);
      }, { passive: false });
    }

    function syncUI() {
      const station = interaction.getFocusedStation();
      const rigData = interaction.getFocusedRigData();

      if (hudRigName) hudRigName.textContent = station.name;
      if (btnInspectRig) {
        btnInspectRig.textContent = interaction.inspecting ? 'Close' : 'Inspect';
      }

      if (!inspectorPanel) return;

      if (!interaction.inspecting) {
        inspectorPanel.classList.add('hidden');
        renderRigPreview();
        return;
      }

      inspectorPanel.classList.remove('hidden');
      renderRigPreview();
      if (inspectorTitle) inspectorTitle.textContent = station.name;
      if (inspectorSubtitle) inspectorSubtitle.textContent = station.subtitle;
      if (inspectorSummary) inspectorSummary.textContent = rigData.summary;
      if (inspectorStatus) inspectorStatus.textContent = interaction.statusMessage || '';

      if (!inspectorControls) return;
      inspectorControls.innerHTML = '';

      for (const item of rigData.items) {
        const row = document.createElement('div');

        if (item.type === 'range') {
          row.className = 'control-row';
          const top = document.createElement('div');
          top.className = 'control-row-inline';

          const lbl = document.createElement('label');
          lbl.className = 'control-label';
          lbl.textContent = item.label;

          const val = document.createElement('span');
          val.className = 'control-value';
          val.textContent = `${item.value}${item.unit || ''}`;

          const input = document.createElement('input');
          input.type = 'range';
          input.min = String(item.min);
          input.max = String(item.max);
          input.step = String(item.step);
          input.value = String(item.value);
          input.addEventListener('input', (e) => {
            const updated = interaction.setRangeControl(station.id, item.id, e.target.value);
            if (updated) {
              val.textContent = `${updated.value}${updated.unit || ''}`;
              renderRigPreview();
            }
          });

          top.appendChild(lbl);
          top.appendChild(val);
          row.appendChild(top);
          row.appendChild(input);
        } else if (item.type === 'toggle') {
          row.className = 'control-row-inline';
          const lbl = document.createElement('span');
          lbl.className = 'control-label';
          lbl.textContent = item.label;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = item.value ? 'hud-btn hud-btn-accent' : 'hud-btn';
          btn.textContent = item.value ? item.onLabel : item.offLabel;
          btn.addEventListener('click', () => {
            interaction.activateControl(station.id, item.id);
            syncUI();
          });

          row.appendChild(lbl);
          row.appendChild(btn);
        } else if (item.type === 'cycle') {
          row.className = 'control-row-inline';
          const lbl = document.createElement('span');
          lbl.className = 'control-label';
          lbl.textContent = item.label;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'hud-btn hud-btn-accent';
          btn.textContent = item.options[item.value];
          btn.addEventListener('click', () => {
            interaction.activateControl(station.id, item.id);
            syncUI();
          });

          row.appendChild(lbl);
          row.appendChild(btn);
        } else if (item.type === 'action') {
          row.className = 'control-row-inline';
          const lbl = document.createElement('span');
          lbl.className = 'control-label';
          lbl.textContent = item.label;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'hud-btn hud-btn-accent';
          btn.textContent = item.buttonLabel;
          btn.addEventListener('click', () => {
            interaction.activateControl(station.id, item.id);
            syncUI();
          });

          row.appendChild(lbl);
          row.appendChild(btn);
        }

        inspectorControls.appendChild(row);
      }
    }

    game.onUIStateChange = syncUI;
    game.onFailure = () => {
      audio.unlock();
      audio.playFailureImpact();
      showMenu('gameover');
    };

    // --- Menu & Game State Overlay Wiring ---
    const menuOverlay = document.getElementById('menu-overlay');
    const menuCards = {
      main: document.getElementById('menu-main'),
      levels: document.getElementById('menu-levels'),
      instructions: document.getElementById('menu-instructions'),
      sound: document.getElementById('menu-sound'),
      pause: document.getElementById('menu-pause'),
      gameover: document.getElementById('menu-gameover'),
      victory: document.getElementById('menu-victory')
    };
    const victoryStats = document.getElementById('victory-stats');
    const btnVictoryNext = document.getElementById('btn-victory-next');
    const btnToggleMute = document.getElementById('btn-toggle-mute');
    const soundVolume = document.getElementById('sound-volume');

    let activeMenu = 'main';
    let victoryShown = false;
    let lastSoundReturn = 'main';

    function showMenu(name) {
      activeMenu = name;
      if (!menuOverlay) return;
      if (!name) {
        menuOverlay.classList.add('hidden');
        loop.setPaused(false);
        return;
      }
      menuOverlay.classList.remove('hidden');
      Object.keys(menuCards).forEach((k) => {
        if (menuCards[k]) menuCards[k].classList.toggle('hidden', k !== name);
      });
      loop.setPaused(name !== 'main');
    }

    function startLevel(lvl) {
      audio.unlock();
      victoryShown = false;
      interaction.setLevel(lvl);
      game.reset();
      showMenu(null);
    }

    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };

    bind('btn-start-game', () => startLevel(1));
    bind('btn-continue-game', () => { audio.unlock(); showMenu(null); });
    bind('btn-open-levels', () => showMenu('levels'));
    bind('btn-open-instructions', () => showMenu('instructions'));
    bind('btn-open-sound', () => { lastSoundReturn = 'main'; showMenu('sound'); });
    bind('btn-levels-back', () => showMenu('main'));
    bind('btn-instructions-back', () => showMenu('main'));
    bind('btn-sound-back', () => showMenu(lastSoundReturn));
    bind('btn-select-lvl1', () => startLevel(1));
    bind('btn-select-lvl2', () => startLevel(2));
    bind('btn-resume-game', () => showMenu(null));
    bind('btn-pause-restart', () => startLevel(interaction.level));
    bind('btn-pause-sound', () => { lastSoundReturn = 'pause'; showMenu('sound'); });
    bind('btn-pause-menu', () => showMenu('main'));
    bind('btn-gameover-restart', () => startLevel(interaction.level));
    bind('btn-gameover-menu', () => showMenu('main'));
    bind('btn-victory-next', () => startLevel(interaction.level === 1 ? 2 : 1));
    bind('btn-victory-replay', () => startLevel(interaction.level));
    bind('btn-victory-menu', () => showMenu('main'));

    if (btnToggleMute) {
      btnToggleMute.addEventListener('click', () => {
        audio.unlock();
        const muted = audio.toggleMute();
        btnToggleMute.textContent = muted ? 'Audio: OFF' : 'Audio: ON';
      });
    }
    if (soundVolume) {
      soundVolume.addEventListener('input', (e) => {
        audio.unlock();
        if (audio.masterGain && audio.ctx && !audio.muted) {
          audio.masterGain.gain.setTargetAtTime(Number(e.target.value) / 100, audio.ctx.currentTime, 0.04);
        }
      });
    }

    // Show Victory screen once when all 3 bridges lock calibrated
    const _origRender = game.render.bind(game);
    game.render = (alpha, stats, paused) => {
      _origRender(alpha, stats, paused);
      const summary = interaction.getCalibrationSummary();
      if (summary.allDone && !victoryShown && !activeMenu && !game.state.damaged) {
        victoryShown = true;
        audio.unlock();
        audio.playCalibratedChime();
        if (victoryStats) {
          victoryStats.textContent = `Level ${interaction.level} calibrated — Accuracy: ${summary.accuracy}% (${summary.grade})`;
        }
        if (btnVictoryNext) {
          btnVictoryNext.textContent = interaction.level === 1 ? 'Next Level (Level 2)' : 'Play Again (Level 1)';
        }
        showMenu('victory');
      }
    };

    showMenu('main');

    if (btnPrevRig) btnPrevRig.addEventListener('click', () => game.moveRig(-1));
    if (btnNextRig) btnNextRig.addEventListener('click', () => game.moveRig(1));
    if (btnInspectRig) btnInspectRig.addEventListener('click', () => game.toggleInspect());
    if (btnCloseInspector) btnCloseInspector.addEventListener('click', () => game.closeInspect());

    canvasManager.init();
    game.init();
    syncUI();
    loop.start();

    let pausedByVisibility = false;

    function handleKeyDown(event) {
      // Allow native keyboard interaction when focused directly on a range slider
      const tag = event.target && event.target.tagName;
      if (tag === 'INPUT' && (event.code === 'ArrowLeft' || event.code === 'ArrowRight')) {
        return;
      }

      if (event.repeat && event.code !== 'KeyW' && event.code !== 'KeyS' && event.code !== 'ArrowUp' && event.code !== 'ArrowDown') {
        return;
      }

      // Ignore gameplay movement/calibration shortcuts while inside modal menus
      if (activeMenu && event.code !== 'KeyP' && event.code !== 'Space' && event.code !== 'KeyR' && event.code !== 'KeyV' && event.code !== 'Escape') {
        return;
      }

      // Direct rig jump keys 1-7
      if (event.code.startsWith('Digit')) {
        const num = parseInt(event.code.replace('Digit', ''), 10);
        if (num >= 1 && num <= workshopScene.stations.length) {
          event.preventDefault();
          game.jumpToRig(num - 1);
          return;
        }
      }

      switch (event.code) {
        case 'KeyA':
        case 'ArrowLeft':
          event.preventDefault();
          game.moveRig(-1);
          break;
        case 'KeyD':
        case 'ArrowRight':
          event.preventDefault();
          game.moveRig(1);
          break;
        case 'Tab':
          event.preventDefault();
          game.moveRig(event.shiftKey ? -1 : 1);
          break;
        case 'KeyE':
        case 'Enter':
          if (tag === 'BUTTON') return;
          event.preventDefault();
          game.toggleInspect();
          break;
        case 'Escape':
          game.closeInspect();
          break;
        case 'KeyW':
        case 'ArrowUp':
          event.preventDefault();
          game.adjustPrimaryControl(1);
          break;
        case 'KeyS':
        case 'ArrowDown':
          event.preventDefault();
          game.adjustPrimaryControl(-1);
          break;
        case 'KeyF':
          event.preventDefault();
          game.triggerPrimaryAction();
          break;
        case 'KeyM':
          audio.unlock();
          marbles.spawnMarble(64, 324, 152);
          audio.playMarbleClink(0.45);
          break;
        case 'KeyV':
          audio.unlock();
          audio.toggleMute();
          break;
        case 'KeyC':
          audio.unlock();
          if (game.emergencyRelease()) {
            audio.playDialTick();
          }
          break;
        case 'KeyN':
          audio.unlock();
          interaction.setLevel(interaction.level === 1 ? 2 : 1);
          marbles.reset();
          game.state.integrity = 100;
          game.state.damaged = false;
          syncUI();
          break;
        case 'KeyP':
        case 'Space':
          event.preventDefault();
          pausedByVisibility = false;
          if (activeMenu === 'pause') {
            showMenu(null);
          } else if (!activeMenu) {
            showMenu('pause');
          }
          break;
        case 'KeyL':
          game.toggleLantern();
          break;
        case 'KeyH':
          game.toggleLabels();
          break;
        case 'Backquote':
          game.toggleDebug();
          break;
        case 'KeyR':
          victoryShown = false;
          game.reset();
          if (activeMenu === 'gameover' || activeMenu === 'victory') {
            showMenu(null);
          }
          break;
        default:
          break;
      }
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        if (!loop.paused) {
          pausedByVisibility = true;
          loop.setPaused(true);
        }
      } else if (pausedByVisibility) {
        pausedByVisibility = false;
        loop.setPaused(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    App.instance = {
      canvasManager,
      workshopScene,
      interaction,
      renderer,
      game,
      loop,
      destroy() {
        loop.stop();
        game.destroy();
        canvasManager.destroy();
        window.removeEventListener('keydown', handleKeyDown);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})(window);

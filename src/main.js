(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  function bootstrap() {
    const config = App.Config;
    const canvas = document.getElementById('game-canvas');
    const container = document.getElementById('canvas-container');

    const canvasManager = new App.CanvasManager(canvas, container, config);
    const workshopScene = new App.WorkshopScene(config);
    workshopScene.buildCache();

    const interaction = new App.InteractionSystem(workshopScene);
    const renderer = new App.Renderer(canvasManager, workshopScene, config);
    renderer.init();

    const game = new App.Game(canvasManager, renderer, workshopScene, interaction, config);

    const loop = new App.GameLoop({
      fixedStep: config.fixedStep,
      maxFrameDelta: config.maxFrameDelta,
      onUpdate: (dt) => game.update(dt),
      onRender: (alpha, stats, paused) => game.render(alpha, stats, paused)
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

    function renderRigPreview() {
      if (!rigPreviewCanvas || !rigPreviewCtx || !App.MicrometerRigRenderer) return;
      const station = interaction.getFocusedStation();
      const shouldShow = interaction.inspecting && RIG_PREVIEW_STATIONS.has(station.id);

      if (!shouldShow) {
        rigPreviewCanvas.classList.add('hidden');
        return;
      }

      rigPreviewCanvas.classList.remove('hidden');

      let openingMm = 2.5;
      let pressurePct = 50;
      let locked = true;
      let label = 'SOUNDBOARD RIG';

      if (station.id === 'main-bench') {
        openingMm = interaction.getControlValue('main-bench', 'micrometer') ?? 2.85;
        locked = Boolean(interaction.getControlValue('main-bench', 'clamp'));
        pressurePct = locked ? 68 : 22;
        label = 'RIG I — MAIN SOUNDBOARD';
      } else if (station.id === 'carving-bench') {
        pressurePct = interaction.getControlValue('carving-bench', 'vice') ?? 60;
        openingMm = 1.2 + (1 - pressurePct / 100) * 2.8;
        locked = pressurePct >= 40;
        label = 'RIG II — CARVING BRIDGE';
      } else if (station.id === 'precision-bench') {
        const offset = interaction.getControlValue('precision-bench', 'dialZero') ?? 0.04;
        openingMm = Math.max(0, Math.min(5, 2.5 + offset));
        pressurePct = Math.min(100, Math.max(0, 50 + offset * 40));
        locked = Boolean(interaction.getControlValue('precision-bench', 'varnish'));
        label = 'RIG III — CALIBRATION';
      }

      App.MicrometerRigRenderer.drawRig(
        rigPreviewCtx,
        0,
        0,
        rigPreviewCanvas.width,
        rigPreviewCanvas.height,
        { openingMm, pressurePct, locked, label }
      );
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
        case 'KeyP':
        case 'Space':
          event.preventDefault();
          pausedByVisibility = false;
          loop.togglePause();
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
          game.reset();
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

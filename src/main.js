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

    const renderer = new App.Renderer(canvasManager, workshopScene, config);
    renderer.init();

    const game = new App.Game(canvasManager, renderer, workshopScene, config);

    const loop = new App.GameLoop({
      fixedStep: config.fixedStep,
      maxFrameDelta: config.maxFrameDelta,
      onUpdate: (dt) => game.update(dt),
      onRender: (alpha, stats, paused) => game.render(alpha, stats, paused)
    });

    canvasManager.init();
    game.init();
    loop.start();

    let pausedByVisibility = false;

    function handleKeyDown(event) {
      if (event.repeat) return;

      switch (event.code) {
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
        case 'KeyD':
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

    // Expose references for debugging or cleanup
    App.instance = {
      canvasManager,
      workshopScene,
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

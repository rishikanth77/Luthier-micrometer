(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  App.Config = Object.freeze({
    // Logical coordinate space the game renders and updates in
    logicalWidth: 1280,
    logicalHeight: 720,

    // Cap backing pixel ratio to avoid excessive GPU/CPU cost on ultra-dense screens
    maxDpr: 2,

    // Fixed-timestep simulation settings
    fixedStep: 1 / 60,
    maxFrameDelta: 0.1,

    // Debug overlay enabled by default so scaling and loop stats are immediately visible
    showDebugOverlay: true,

    // Visual palette
    palette: Object.freeze({
      background: '#181c22',
      gridMinor: 'rgba(255, 255, 255, 0.035)',
      gridMajor: 'rgba(255, 255, 255, 0.075)',
      frameAccent: 'rgba(218, 178, 108, 0.55)',
      accent: '#dab26c',
      accentSoft: 'rgba(218, 178, 108, 0.16)',
      textPrimary: '#e6ebf2',
      textSecondary: '#98a2b3',
      overlayBg: 'rgba(13, 16, 21, 0.78)',
      overlayBorder: 'rgba(255, 255, 255, 0.1)'
    })
  });
})(window);

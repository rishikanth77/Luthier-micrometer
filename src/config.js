(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  App.Config = Object.freeze({
    // Logical coordinate space for the single-screen workshop layout
    logicalWidth: 1280,
    logicalHeight: 720,

    // Cap backing pixel ratio to avoid excessive GPU/CPU cost on ultra-dense screens
    maxDpr: 2,

    // Fixed-timestep simulation settings
    fixedStep: 1 / 60,
    maxFrameDelta: 0.1,

    // Start unobstructed so the horror workshop lighting reads cleanly (press D to toggle)
    showDebugOverlay: false,
    showStationLabels: true,
    enablePointerLantern: true,

    // Lighting and ambience tuning
    lighting: Object.freeze({
      ambientDarkness: 0.84,
      ambientColor: '4, 5, 8',
      lampPivotX: 640,
      lampPivotY: -18,
      lampCableLength: 118,
      lampRadius: 430,
      lanternRadius: 215,
      lightmapScale: 0.5
    }),

    // Visual palette for the aged acoustic luthier workshop
    palette: Object.freeze({
      background: '#08090c',
      wallUpper: '#141517',
      wallLower: '#1d1612',
      floorBase: '#1b140f',
      woodDark: '#271a12',
      woodMid: '#3b2618',
      woodWarm: '#563621',
      woodHighlight: '#7a5031',
      spruceRaw: '#a8875a',
      spruceShadow: '#6d5333',
      ironDark: '#1c1f22',
      ironMid: '#2f3438',
      ironOlive: '#262b26',
      ironEdge: '#52585e',
      rust: '#5b2b1d',
      brass: '#b9934c',
      brassBright: '#e3c072',
      steel: '#8c949c',
      crimsonGlow: '#b83227',
      moonlight: '132, 168, 198',
      tungsten: '255, 194, 114',
      lantern: '255, 208, 138',
      textPrimary: '#dfd6c5',
      textSecondary: '#8f8474',
      overlayBg: 'rgba(10, 9, 8, 0.82)',
      overlayBorder: 'rgba(185, 147, 76, 0.28)',
      accent: '#d4a657'
    })
  });
})(window);

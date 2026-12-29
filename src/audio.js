(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  /**
   * Zero-dependency procedural Web Audio synthesizer for:
   * - Ambient horror workshop drone
   * - Dial/screw-thimble ratchet ticks
   * - Marble bounce clinks
   * - Bridge calibration chime
   * - Redline warning pulse & mechanical failure impact
   */
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.droneGain = null;
      this.droneFilter = null;
      this.muted = false;
      this.unlocked = false;

      this._lastTickTime = 0;
      this._lastWarnTime = 0;
    }

    unlock() {
      if (this.unlocked) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.42;
        this.masterGain.connect(this.ctx.destination);

        this._startAmbientDrone();
        this.unlocked = true;
      } catch (_err) {
        // Silently skip audio if blocked by browser environment
      }
    }

    _startAmbientDrone() {
      if (!this.ctx || !this.masterGain) return;

      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 140;

      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.08;

      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.masterGain);

      const freqs = [41.2, 61.7, 82.9];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.value = f;
        osc.detune.value = (idx - 1) * 7;
        osc.connect(this.droneFilter);
        osc.start();
      });
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.05);
      }
      return this.muted;
    }

    updateAmbience(centralPressure, damaged) {
      if (!this.unlocked || !this.droneGain || !this.droneFilter || !this.ctx) return;
      const t = this.ctx.currentTime;
      const tension = Math.max(0, Math.min(1, (centralPressure - 40) / 60));
      const targetGain = damaged ? 0.03 : 0.06 + tension * 0.14;
      const targetFreq = damaged ? 90 : 120 + tension * 220;
      this.droneGain.gain.setTargetAtTime(targetGain, t, 0.15);
      this.droneFilter.frequency.setTargetAtTime(targetFreq, t, 0.15);

      // Periodic subtle warning pulse in critical redline
      if (centralPressure >= 80 && !damaged && t - this._lastWarnTime > 0.65) {
        this._lastWarnTime = t;
        this.playWarningPulse();
      }
    }

    playDialTick() {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      if (t - this._lastTickTime < 0.045) return;
      this._lastTickTime = t;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1150, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.022);
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.03);
    }

    playMarbleClink(strength = 0.5) {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1680 + Math.random() * 240, t);
      osc.frequency.exponentialRampToValueAtTime(980, t + 0.08);
      gain.gain.setValueAtTime(Math.min(0.14, 0.04 + strength * 0.1), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.1);
    }

    playCalibratedChime() {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      [440, 659.25].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + i * 0.09);
        gain.gain.setValueAtTime(0.12, t + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.7);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t + i * 0.09);
        osc.stop(t + i * 0.09 + 0.75);
      });
    }

    playWarningPulse() {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(185, t);
      osc.frequency.exponentialRampToValueAtTime(92, t + 0.18);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.24);
    }

    playFailureImpact() {
      if (!this.unlocked || this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(120, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.75);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.9);
    }
  }

  App.AudioEngine = AudioEngine;
})(window);

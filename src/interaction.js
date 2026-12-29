(function (root) {
  'use strict';

  const App = (root.GameApp = root.GameApp || {});

  /**
   * Manages player movement between workshop rigs, equipment inspection state,
   * and interactive control values (micrometer thimble, switches, tension, etc.).
   */
  class InteractionSystem {
    constructor(workshopScene) {
      this.workshopScene = workshopScene;
      this.stations = workshopScene.stations;

      this.focusedIndex = 0; // Starts at Main Luthier Bench
      this.inspecting = false;
      this.statusMessage = '';
      this.statusTimer = 0;

      // Per-station interactive control states
      this.controls = this._createInitialControls();

      // Narrow bridge calibration targets & progress (3 workbench micrometer rigs)
      this.level = 1;
      this.calibration = this._createInitialCalibration(1);
    }

    _createInitialCalibration(level = this.level) {
      if (level >= 2) {
        return {
          'main-bench':      { label: 'Main Bridge',        tier: 1, min: 45, max: 55, hold: 0, required: 1.5, drift: 0.5, calibrated: false },
          'carving-bench':   { label: 'Carving Bridge',     tier: 2, min: 63, max: 71, hold: 0, required: 1.8, drift: 0.9, calibrated: false },
          'precision-bench': { label: 'Calibration Bridge', tier: 3, min: 48, max: 54, hold: 0, required: 2.1, drift: 1.2, calibrated: false }
        };
      }
      return {
        'main-bench':      { label: 'Main Bridge',        tier: 1, min: 40, max: 60, hold: 0, required: 0.9, drift: 0,   calibrated: false },
        'carving-bench':   { label: 'Carving Bridge',     tier: 2, min: 60, max: 72, hold: 0, required: 1.2, drift: 0.3, calibrated: false },
        'precision-bench': { label: 'Calibration Bridge', tier: 3, min: 46, max: 56, hold: 0, required: 1.5, drift: 0.5, calibrated: false }
      };
    }

    setLevel(level) {
      this.level = level >= 2 ? 2 : 1;
      this.calibration = this._createInitialCalibration(this.level);
      this._setStatus(this.level === 2 ? 'LEVEL 2: Tighter tolerances & drift active' : 'LEVEL 1: Training Workshop');
      return this.level;
    }

    getBridgePressure(stationId) {
      if (stationId === 'main-bench') {
        const opening = this.getControlValue('main-bench', 'micrometer') ?? 2.85;
        const locked = Boolean(this.getControlValue('main-bench', 'clamp'));
        return Math.min(100, Math.max(0, (locked ? 40 : 12) + ((5 - opening) / 5) * 60));
      }
      if (stationId === 'carving-bench') {
        return Math.min(100, Math.max(0, this.getControlValue('carving-bench', 'vice') ?? 60));
      }
      if (stationId === 'precision-bench') {
        const offset = this.getControlValue('precision-bench', 'dialZero') ?? 0.04;
        return Math.min(100, Math.max(0, 50 + offset * 40));
      }
      return 0;
    }

    getCalibrationState(stationId) {
      return this.calibration[stationId] || null;
    }

    getCalibrationSummary() {
      const ids = Object.keys(this.calibration);
      let done = 0;
      let totalAccuracy = 0;
      for (const id of ids) {
        const cal = this.calibration[id];
        if (cal.calibrated) done += 1;
        totalAccuracy += this.getBridgeAccuracy(id).score;
      }
      const avgAccuracy = Math.round(totalAccuracy / ids.length);
      const grade = avgAccuracy >= 92 ? 'S' : avgAccuracy >= 80 ? 'A' : avgAccuracy >= 65 ? 'B' : avgAccuracy >= 50 ? 'C' : 'F';
      return { done, total: ids.length, allDone: done === ids.length, accuracy: avgAccuracy, grade };
    }

    /**
     * Evaluates a bridge's tension precision against its ideal midpoint,
     * penalizing deviations and over-pressure redline faults.
     */
    getBridgeAccuracy(stationId) {
      const cal = this.calibration[stationId];
      if (!cal) return { score: 0, delta: 0, status: 'UNKNOWN' };

      const p = this.getBridgePressure(stationId);
      const ideal = (cal.min + cal.max) / 2;
      const halfSpan = (cal.max - cal.min) / 2;
      const delta = p - ideal;
      const absDelta = Math.abs(delta);

      // Inside target range: 85–100% precision based on closeness to ideal center
      if (absDelta <= halfSpan) {
        const score = Math.round(100 - (absDelta / halfSpan) * 15);
        return { score, delta, status: 'ACCURATE' };
      }

      // Outside target range: steeper penalty in critical redline (>= 80%)
      const overBy = absDelta - halfSpan;
      const penaltyRate = p >= 80 ? 2.4 : 1.5;
      const score = Math.max(0, Math.round(85 - overBy * penaltyRate));
      const status = p >= 80 ? 'REDLINE' : delta > 0 ? 'TOO TIGHT' : 'TOO LOOSE';
      return { score, delta, status };
    }

    _createInitialControls() {
      return {
        'main-bench': {
          summary: 'A brass micrometer sits beside a spruce soundboard clamped in its mold.',
          items: [
            { id: 'micrometer', label: 'Micrometer Spindle', type: 'range', min: 0, max: 5, step: 0.05, value: 2.85, unit: ' mm' },
            { id: 'clamp', label: 'Soundboard Clamp', type: 'toggle', value: true, onLabel: 'LOCKED', offLabel: 'RELEASED' },
            { id: 'magnifier', label: 'Bench Magnifier', type: 'toggle', value: true, onLabel: 'LIT', offLabel: 'DIM' }
          ]
        },
        'carving-bench': {
          summary: 'Turned-handle gouges and a thumb plane lie scattered across the mahogany top.',
          items: [
            { id: 'vice', label: 'Carving Vice Pressure', type: 'range', min: 0, max: 100, step: 5, value: 60, unit: '%' },
            { id: 'tool', label: 'Active Tool', type: 'cycle', options: ['#3 Flat Gouge', '#7 Sweep Chisel', 'Brass Thumb Plane'], value: 0 },
            { id: 'cloth', label: 'Inspect Stained Rag', type: 'action', buttonLabel: 'EXAMINE', result: 'Smells faintly of pine resin and iron.' }
          ]
        },
        'precision-bench': {
          summary: 'Matched steel tuning forks rest on green felt beside amber varnish jars.',
          items: [
            { id: 'dialZero', label: 'Dial Gauge Offset', type: 'range', min: -1, max: 1, step: 0.02, value: 0.04, unit: ' mm' },
            { id: 'fork', label: 'A440 Tuning Fork', type: 'action', buttonLabel: 'STRIKE FORK', result: 'A cold metallic hum resonates through the room.' },
            { id: 'varnish', label: 'Varnish Jar Seal', type: 'toggle', value: true, onLabel: 'SEALED', offLabel: 'OPEN' }
          ]
        },
        'bandsaw': {
          summary: 'The cast-iron bandsaw is cold to the touch, dusted with pale spruce powder.',
          items: [
            { id: 'tension', label: 'Blade Tension', type: 'range', min: 0, max: 100, step: 5, value: 35, unit: '%' },
            { id: 'brake', label: 'Rusted Brake Lever', type: 'toggle', value: true, onLabel: 'ENGAGED', offLabel: 'RELEASED' },
            { id: 'guard', label: 'Wheel Guard', type: 'toggle', value: true, onLabel: 'CLOSED', offLabel: 'OPEN' }
          ]
        },
        'lathe': {
          summary: 'A half-turned maple neck hangs between centers. The pilot jewel still glows.',
          items: [
            { id: 'power', label: 'Pilot Power Switch', type: 'toggle', value: true, onLabel: 'STANDBY', offLabel: 'OFF' },
            { id: 'speed', label: 'Drive Belt Speed', type: 'range', min: 0, max: 1200, step: 50, value: 0, unit: ' RPM' },
            { id: 'tailstock', label: 'Tailstock Lock', type: 'toggle', value: true, onLabel: 'LOCKED', offLabel: 'FREE' }
          ]
        },
        'window': {
          summary: 'Iron bars frame a cloudless dark sky. Moonlight cuts diagonally across the planks.',
          items: [
            { id: 'shutter', label: 'Shutter Opening', type: 'range', min: 0, max: 100, step: 10, value: 70, unit: '%' },
            { id: 'latch', label: 'Window Latch', type: 'toggle', value: true, onLabel: 'LATCHED', offLabel: 'UNLATCHED' }
          ]
        },
        'violin-case': {
          summary: 'The cracked leather case lies empty in the lower-left shadow.',
          items: [
            { id: 'lid', label: 'Brass Case Latches', type: 'toggle', value: false, onLabel: 'FASTENED', offLabel: 'OPEN' },
            { id: 'lining', label: 'Velvet Cradle', type: 'action', buttonLabel: 'FEEL LINING', result: 'Tucked underneath: "Measure twice. Listen once."' }
          ]
        }
      };
    }

    reset() {
      this.focusedIndex = 0;
      this.inspecting = false;
      this.statusMessage = '';
      this.statusTimer = 0;
      this.controls = this._createInitialControls();
      this.calibration = this._createInitialCalibration();
    }

    getFocusedStation() {
      return this.stations[this.focusedIndex] || this.stations[0];
    }

    getFocusedRigData() {
      const station = this.getFocusedStation();
      return this.controls[station.id] || { summary: '', items: [] };
    }

    getControlValue(stationId, controlId) {
      const rig = this.controls[stationId];
      if (!rig) return undefined;
      const item = rig.items.find((c) => c.id === controlId);
      return item ? item.value : undefined;
    }

    moveBy(delta) {
      const len = this.stations.length;
      this.focusedIndex = (this.focusedIndex + delta + len) % len;
      this.statusMessage = '';
      this.statusTimer = 0;
      return this.getFocusedStation();
    }

    focusIndex(index) {
      if (index < 0 || index >= this.stations.length) return null;
      this.focusedIndex = index;
      this.statusMessage = '';
      this.statusTimer = 0;
      return this.getFocusedStation();
    }

    focusStationById(id) {
      const idx = this.stations.findIndex((s) => s.id === id);
      if (idx === -1) return null;
      return this.focusIndex(idx);
    }

    setInspecting(active) {
      this.inspecting = Boolean(active);
      if (!this.inspecting) {
        this.statusMessage = '';
        this.statusTimer = 0;
      }
      return this.inspecting;
    }

    toggleInspecting() {
      return this.setInspecting(!this.inspecting);
    }

    adjustPrimaryRange(direction) {
      const rig = this.getFocusedRigData();
      const rangeItem = rig.items.find((item) => item.type === 'range');
      if (!rangeItem) return null;
      const next = Math.min(
        rangeItem.max,
        Math.max(rangeItem.min, Number((rangeItem.value + rangeItem.step * direction).toFixed(3)))
      );
      rangeItem.value = next;
      return rangeItem;
    }

    triggerPrimaryAction() {
      const rig = this.getFocusedRigData();
      const actionOrToggle = rig.items.find((item) => item.type === 'action' || item.type === 'toggle' || item.type === 'cycle');
      if (!actionOrToggle) return null;
      return this.activateControl(this.getFocusedStation().id, actionOrToggle.id);
    }

    setRangeControl(stationId, controlId, rawValue) {
      const rig = this.controls[stationId];
      if (!rig) return null;
      const item = rig.items.find((c) => c.id === controlId && c.type === 'range');
      if (!item) return null;
      const num = parseFloat(rawValue);
      if (Number.isNaN(num)) return null;
      item.value = Math.min(item.max, Math.max(item.min, Number(num.toFixed(3))));
      return item;
    }

    activateControl(stationId, controlId) {
      const rig = this.controls[stationId];
      if (!rig) return null;
      const item = rig.items.find((c) => c.id === controlId);
      if (!item) return null;

      if (item.type === 'toggle') {
        item.value = !item.value;
        this._setStatus(`${item.label}: ${item.value ? item.onLabel : item.offLabel}`);
      } else if (item.type === 'cycle') {
        item.value = (item.value + 1) % item.options.length;
        this._setStatus(`Selected ${item.options[item.value]}`);
      } else if (item.type === 'action') {
        this._setStatus(item.result);
      }
      return item;
    }

    _setStatus(msg) {
      this.statusMessage = msg;
      this.statusTimer = 4.5;
    }

    update(dt) {
      if (this.statusTimer > 0) {
        this.statusTimer = Math.max(0, this.statusTimer - dt);
        if (this.statusTimer === 0) {
          this.statusMessage = '';
        }
      }

      // Advance narrow bridge calibration timers with progressive tension drift
      const ids = Object.keys(this.calibration);
      for (const id of ids) {
        const cal = this.calibration[id];
        if (cal.calibrated) continue;

        if (cal.drift > 0) {
          if (id === 'carving-bench') {
            const cur = this.getControlValue('carving-bench', 'vice');
            if (typeof cur === 'number' && cur > 0) {
              this.setRangeControl('carving-bench', 'vice', cur - cal.drift * dt);
            }
          } else if (id === 'precision-bench') {
            const cur = this.getControlValue('precision-bench', 'dialZero');
            if (typeof cur === 'number' && cur > -1) {
              this.setRangeControl('precision-bench', 'dialZero', cur - (cal.drift * 0.02) * dt);
            }
          }
        }

        const p = this.getBridgePressure(id);
        if (p >= cal.min && p <= cal.max) {
          cal.hold = Math.min(cal.required, cal.hold + dt);
          if (cal.hold >= cal.required) {
            cal.calibrated = true;
            this._setStatus(`Tier ${cal.tier} ${cal.label} calibrated!`);
          }
        } else {
          const decayRate = this.level >= 2 ? 2.0 : 1.1;
          cal.hold = Math.max(0, cal.hold - dt * decayRate);
        }
      }
    }

    getFocusAnchor() {
      const st = this.getFocusedStation();
      return {
        x: st.x + st.w / 2,
        y: st.y + st.h / 2
      };
    }
  }

  App.InteractionSystem = InteractionSystem;
})(window);

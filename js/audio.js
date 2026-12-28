/**
 * Procedural Web Audio API sound engine for BROKEN DOLL.
 * No external audio files required.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.ambientNodes = null;
    this.lastHeartbeat = 0;
    this.lastStep = 0;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.stopAmbient();
    } else {
      this.init();
      this.startAmbient();
    }
    return this.enabled;
  }

  startAmbient() {
    if (!this.enabled || !this.ctx || this.ambientNodes) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(52, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(55.5, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, now);

    gain.gain.setValueAtTime(0.045, now);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc1.start();
    osc2.start();
    this.ambientNodes = { osc1, osc2, gain };
  }

  stopAmbient() {
    if (this.ambientNodes) {
      try {
        this.ambientNodes.osc1.stop();
        this.ambientNodes.osc2.stop();
        this.ambientNodes.gain.disconnect();
      } catch (_) {}
      this.ambientNodes = null;
    }
  }

  playTone(freq, duration, type = 'sine', volume = 0.15, slideTo = null) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  playFlashlightClick() {
    this.playTone(900, 0.04, 'square', 0.08, 300);
  }

  playPickup() {
    this.playTone(520, 0.12, 'triangle', 0.12, 780);
    setTimeout(() => this.playTone(780, 0.18, 'sine', 0.1, 1040), 70);
  }

  playLocked() {
    this.playTone(130, 0.09, 'square', 0.1, 90);
  }

  playUnlock() {
    this.playTone(320, 0.12, 'triangle', 0.14, 480);
    setTimeout(() => this.playTone(640, 0.22, 'sine', 0.12, 660), 90);
  }

  playStep(isSprinting) {
    const now = performance.now();
    const interval = isSprinting ? 260 : 410;
    if (now - this.lastStep < interval) return;
    this.lastStep = now;
    this.playTone(isSprinting ? 95 : 75, 0.06, 'triangle', 0.05, 40);
  }

  playHeartbeat(distanceRatio) {
    // distanceRatio: 0 (very close) to 1 (far)
    const now = performance.now();
    const interval = 280 + distanceRatio * 650;
    if (now - this.lastHeartbeat < interval) return;
    this.lastHeartbeat = now;
    const vol = Math.max(0.04, 0.22 * (1 - distanceRatio));
    this.playTone(58, 0.11, 'sine', vol, 36);
  }

  playHurt() {
    this.playTone(180, 0.28, 'sawtooth', 0.22, 65);
  }

  playJumpscare() {
    this.playTone(420, 0.55, 'sawtooth', 0.26, 110);
    this.playTone(445, 0.55, 'square', 0.18, 95);
  }

  playDetect() {
    this.playTone(260, 0.22, 'sawtooth', 0.14, 520);
  }

  playVictory() {
    this.playTone(392, 0.3, 'triangle', 0.15);
    setTimeout(() => this.playTone(493.88, 0.3, 'triangle', 0.15), 140);
    setTimeout(() => this.playTone(587.33, 0.5, 'sine', 0.18), 280);
  }
}

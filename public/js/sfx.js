(function () {
  'use strict';

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    tone(freq, duration = 0.12, type = 'sine', volume = 0.08, delay = 0) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    click() {
      this.unlock();
      this.tone(540, 0.06, 'triangle', 0.06);
    }

    pop() {
      this.unlock();
      this.tone(420, 0.07, 'sine', 0.06);
      this.tone(680, 0.09, 'sine', 0.05, 0.04);
    }

    correct() {
      this.unlock();
      this.tone(523.25, 0.1, 'triangle', 0.08, 0);
      this.tone(659.25, 0.1, 'triangle', 0.08, 0.07);
      this.tone(783.99, 0.18, 'triangle', 0.09, 0.14);
    }

    wrong() {
      this.unlock();
      this.tone(310, 0.16, 'triangle', 0.08, 0);
      this.tone(210, 0.28, 'triangle', 0.08, 0.12);
    }

    tick(urgent = false) {
      this.unlock();
      this.tone(urgent ? 880 : 620, 0.05, 'triangle', urgent ? 0.07 : 0.04);
    }

    reveal() {
      this.unlock();
      this.tone(392, 0.25, 'triangle', 0.08, 0);
      this.tone(494, 0.25, 'triangle', 0.08, 0.08);
      this.tone(587, 0.38, 'triangle', 0.09, 0.16);
    }

    fanfare() {
      this.unlock();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this.tone(n, 0.32, 'triangle', 0.09, i * 0.11);
      });
      this.tone(1046.5, 0.6, 'sine', 0.06, 0.45);
    }
  }

  window.PartySFX = new SoundFX();
})();

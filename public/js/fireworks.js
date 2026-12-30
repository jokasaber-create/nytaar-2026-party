(function () {
  'use strict';

  const COLORS = ['#f5c84c', '#ffe79a', '#ff4d8d', '#38e8ff', '#3be898', '#ff9c42', '#ffffff'];

  class Fireworks {
    constructor(canvasId) {
      this.canvas = document.getElementById(canvasId);
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext('2d');
      this.particles = [];
      this.confetti = [];
      this.intensity = 'calm'; // calm | celebrate | off
      this.lastAuto = 0;

      this.resize();
      window.addEventListener('resize', () => this.resize());
      requestAnimationFrame((t) => this.loop(t));
    }

    resize() {
      if (!this.canvas) return;
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }

    setIntensity(mode) {
      this.intensity = mode;
      if (mode === 'celebrate') {
        this.burst(window.innerWidth * 0.25, window.innerHeight * 0.28, 46);
        this.burst(window.innerWidth * 0.75, window.innerHeight * 0.26, 46);
        this.spawnConfetti(50);
      }
    }

    burst(x, y, count = 34) {
      const color = COLORS[Math.floor(Math.random() * COLORS.length)];
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 1.4 + Math.random() * 4.4;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.012 + Math.random() * 0.012,
          color: Math.random() < 0.7 ? color : '#fff6d1',
          size: 2 + Math.random() * 2.2
        });
      }
    }

    spawnConfetti(count = 35) {
      for (let i = 0; i < count; i += 1) {
        this.confetti.push({
          x: Math.random() * window.innerWidth,
          y: -15 - Math.random() * 140,
          vx: (Math.random() - 0.5) * 1.8,
          vy: 1.8 + Math.random() * 2.6,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.14,
          size: 5 + Math.random() * 6,
          color: COLORS[Math.floor(Math.random() * COLORS.length)]
        });
      }
    }

    loop(now) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (this.intensity === 'calm' && now - this.lastAuto > 2900) {
        this.lastAuto = now;
        this.burst(w * (0.14 + Math.random() * 0.72), h * (0.14 + Math.random() * 0.36), 24);
      } else if (this.intensity === 'celebrate' && now - this.lastAuto > 900) {
        this.lastAuto = now;
        this.burst(w * (0.1 + Math.random() * 0.8), h * (0.1 + Math.random() * 0.42), 38);
      }

      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.045;
        p.vx *= 0.986;
        p.life -= p.decay;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = this.confetti.length - 1; i >= 0; i -= 1) {
        const c = this.confetti[i];
        c.x += c.vx;
        c.y += c.vy;
        c.rot += c.vrot;
        if (c.y > h + 20) {
          this.confetti.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.size / 2, -c.size / 3, c.size, c.size * 0.6);
        ctx.restore();
      }

      ctx.globalAlpha = 1;
      requestAnimationFrame((t) => this.loop(t));
    }
  }

  window.PartyFireworks = new Fireworks('fireworks-canvas');
})();

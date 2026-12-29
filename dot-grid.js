/**
 * DotGrid — Interactive spring-physics jelly dot grid background
 * Inspired by https://reactbits.dev/c/backgrounds/dot-grid
 * Features: uniform circular dot grid, smooth cursor proximity illumination,
 * velocity-driven elastic inertia push, neighbor jelly tension, and click shockwaves.
 */
(function () {
  const canvas = document.getElementById('dot-grid-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;

  const CFG = {
    bgColor: '#06050c',
    baseRgb: [58, 52, 70],       // #3a3446 resting dot color
    midRgb: [180, 151, 207],     // #B497CF lavender transition
    activeRgb: [255, 255, 255],  // #ffffff bright active highlight
    dotSize: 5,                  // diameter in px
    gap: 22,                     // space between dots in px
    proximity: 155,              // px cursor illumination & push radius
    shockRadius: 320,            // px click shockwave radius
    shockStrength: 24,           // impulse strength on click
    strength: 1.05,              // cursor velocity push multiplier
    stiffness: 175,              // spring return stiffness
    damping: 11.5,               // lower damping = more jelly bounce overshoot
    tension: 0.24,               // neighbor jelly coupling
  };

  let width = 0;
  let height = 0;
  let dpr = 1;
  let cols = 0;
  let rows = 0;
  let dots = [];

  let ptrX = -9999;
  let ptrY = -9999;
  let lastPtrX = -9999;
  let lastPtrY = -9999;
  let ptrVx = 0;
  let ptrVy = 0;
  let ptrActive = false;

  function buildGrid() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const step = CFG.dotSize + CFG.gap;
    cols = Math.ceil(width / step) + 1;
    rows = Math.ceil(height / step) + 1;

    const totalW = (cols - 1) * step;
    const totalH = (rows - 1) * step;
    const startX = (width - totalW) * 0.5;
    const startY = (height - totalH) * 0.5;

    dots = new Array(cols * rows);
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      const cy = startY + r * step;
      for (let c = 0; c < cols; c++) {
        dots[idx++] = {
          cx: startX + c * step,
          cy,
          ox: 0,
          oy: 0,
          vx: 0,
          vy: 0,
          glow: 0,
        };
      }
    }
  }

  buildGrid();
  window.addEventListener('resize', buildGrid);

  window.addEventListener(
    'pointermove',
    (e) => {
      if (lastPtrX < -1000) {
        lastPtrX = e.clientX;
        lastPtrY = e.clientY;
      }
      ptrVx = e.clientX - lastPtrX;
      ptrVy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      ptrX = e.clientX;
      ptrY = e.clientY;
      ptrActive = true;

      // Apply immediate velocity-driven jelly push to nearby dots
      const speed = Math.hypot(ptrVx, ptrVy);
      if (speed > 0.5) {
        const prox = CFG.proximity;
        const proxSq = prox * prox;
        const clampedVx = Math.max(-55, Math.min(55, ptrVx));
        const clampedVy = Math.max(-55, Math.min(55, ptrVy));
        for (let i = 0; i < dots.length; i++) {
          const d = dots[i];
          const dx = d.cx - ptrX;
          const dy = d.cy - ptrY;
          const distSq = dx * dx + dy * dy;
          if (distSq < proxSq) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist / prox;
            const impulse = falloff * falloff * 14 * CFG.strength;
            d.vx += clampedVx * impulse * 0.48;
            d.vy += clampedVy * impulse * 0.48;
            // Subtle radial parting away from pointer
            if (dist > 1) {
              d.vx += (dx / dist) * falloff * speed * 1.35;
              d.vy += (dy / dist) * falloff * speed * 1.35;
            }
          }
        }
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'pointerleave',
    () => {
      ptrActive = false;
      ptrX = -9999;
      ptrY = -9999;
      lastPtrX = -9999;
      lastPtrY = -9999;
    },
    { passive: true }
  );

  // Click shockwave impulse
  window.addEventListener(
    'pointerdown',
    (e) => {
      const sx = e.clientX;
      const sy = e.clientY;
      const rad = CFG.shockRadius;
      const radSq = rad * rad;
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const dx = d.cx - sx;
        const dy = d.cy - sy;
        const distSq = dx * dx + dy * dy;
        if (distSq < radSq && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const falloff = 1 - dist / rad;
          const push = falloff * falloff * CFG.shockStrength * 26;
          d.vx += (dx / dist) * push;
          d.vy += (dy / dist) * push;
          d.glow = Math.max(d.glow, falloff);
        }
      }
    },
    { passive: true }
  );

  let lastTime = performance.now();

  function render(now) {
    requestAnimationFrame(render);
    const dt = Math.min((now - lastTime) / 1000, 0.033);
    lastTime = now;

    ctx.fillStyle = CFG.bgColor;
    ctx.fillRect(0, 0, width, height);

    const prox = CFG.proximity;
    const proxSq = prox * prox;
    const baseRadius = CFG.dotSize * 0.5;
    const stiff = CFG.stiffness;
    const damp = CFG.damping;
    const tension = CFG.tension;

    const [br, bg, bb] = CFG.baseRgb;
    const [mr, mg, mb] = CFG.midRgb;
    const [ar, ag, ab] = CFG.activeRgb;

    // 1. Update spring-damper + subtle jelly neighbor tension
    for (let r = 0; r < rows; r++) {
      const rowOffset = r * cols;
      for (let c = 0; c < cols; c++) {
        const i = rowOffset + c;
        const d = dots[i];

        // Neighbor average offset for jelly coupling
        let avgX = 0;
        let avgY = 0;
        let nCount = 0;
        if (c > 0) {
          avgX += dots[i - 1].ox;
          avgY += dots[i - 1].oy;
          nCount++;
        }
        if (c < cols - 1) {
          avgX += dots[i + 1].ox;
          avgY += dots[i + 1].oy;
          nCount++;
        }
        if (r > 0) {
          avgX += dots[i - cols].ox;
          avgY += dots[i - cols].oy;
          nCount++;
        }
        if (r < rows - 1) {
          avgX += dots[i + cols].ox;
          avgY += dots[i + cols].oy;
          nCount++;
        }
        if (nCount > 0) {
          avgX /= nCount;
          avgY /= nCount;
        }

        // Hooke's law return to origin + neighbor jelly pull - velocity damping
        const ax = -d.ox * stiff + (avgX - d.ox) * stiff * tension - d.vx * damp;
        const ay = -d.oy * stiff + (avgY - d.oy) * stiff * tension - d.vy * damp;

        d.vx += ax * dt;
        d.vy += ay * dt;
        d.ox += d.vx * dt;
        d.oy += d.vy * dt;

        // Clamp tiny jitter to rest cleanly
        if (Math.abs(d.ox) < 0.02 && Math.abs(d.oy) < 0.02 && Math.abs(d.vx) < 0.05 && Math.abs(d.vy) < 0.05) {
          d.ox = 0;
          d.oy = 0;
          d.vx = 0;
          d.vy = 0;
        }

        // Proximity + displacement illumination
        let proxFactor = 0;
        if (ptrActive) {
          const dx = d.cx + d.ox - ptrX;
          const dy = d.cy + d.oy - ptrY;
          const distSq = dx * dx + dy * dy;
          if (distSq < proxSq) {
            const f = 1 - Math.sqrt(distSq) / prox;
            proxFactor = f * f;
          }
        }

        const dispFactor = Math.min(1, Math.hypot(d.ox, d.oy) / 22);
        const targetGlow = Math.min(1, Math.max(proxFactor, dispFactor * 0.9));
        d.glow += (targetGlow - d.glow) * 0.22;
        if (d.glow < 0.004) d.glow = 0;

        // Color interpolation: base (#3a3446) -> lavender (#B497CF) -> white (#ffffff)
        const g = d.glow;
        let rr, gg, bCol;
        if (g < 0.5) {
          const k = g * 2;
          rr = (br + (mr - br) * k) | 0;
          gg = (bg + (mg - bg) * k) | 0;
          bCol = (bb + (mb - bb) * k) | 0;
        } else {
          const k = (g - 0.5) * 2;
          rr = (mr + (ar - mr) * k) | 0;
          gg = (mg + (ag - mg) * k) | 0;
          bCol = (mb + (ab - mb) * k) | 0;
        }

        const drawR = baseRadius * (1 + g * 0.45);
        ctx.fillStyle = `rgb(${rr},${gg},${bCol})`;
        ctx.beginPath();
        ctx.arc(d.cx + d.ox, d.cy + d.oy, drawR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  requestAnimationFrame(render);
})();

/**
 * GhostCursor — WebGL GLSL billowing glowing smoke cursor trail
 * Inspired by https://reactbits.dev/c/animations/ghost-cursor
 * Features: smooth inertia trail, swirling fBm turbulence, upward drift,
 * soft bloom glow, subtle film grain, click puff burst, and intro float.
 */
(function () {
  const canvas = document.getElementById('ghost-cursor-canvas');
  if (!canvas) return;

  const TRAIL_COUNT = 42;
  const MAX_PUFFS = 6;

  const CFG = {
    color: [0.706, 0.592, 0.812], // #B497CF lavender ghost smoke
    accentColor: [0.435, 0.839, 0.969], // #6fd6f7 subtle neon cyan edge
    size: 86,
    inertia: 0.54,
    turbulence: 0.62,
    drift: 0.34,
    brightness: 1.12,
    bloomStrength: 0.68,
    grainIntensity: 0.045,
  };

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.75);

  // Pointer & intro glide state
  let hasMoved = false;
  let pointerX = width * 0.5;
  let pointerY = height * 0.42;
  let smoothX = pointerX;
  let smoothY = pointerY;
  let prevSmoothX = smoothX;
  let prevSmoothY = smoothY;
  let pointerActivity = 1.0;

  const trailX = new Float32Array(TRAIL_COUNT);
  const trailY = new Float32Array(TRAIL_COUNT);
  const trailVel = new Float32Array(TRAIL_COUNT);
  for (let i = 0; i < TRAIL_COUNT; i++) {
    trailX[i] = smoothX;
    trailY[i] = smoothY;
    trailVel[i] = 0;
  }

  // Click puffs: [x, y, birthTime, strength]
  const puffs = [];

  window.addEventListener(
    'pointermove',
    (e) => {
      hasMoved = true;
      pointerX = e.clientX;
      pointerY = e.clientY;
      pointerActivity = 1.0;
    },
    { passive: true }
  );

  window.addEventListener(
    'pointerdown',
    (e) => {
      hasMoved = true;
      pointerX = e.clientX;
      pointerY = e.clientY;
      pointerActivity = 1.0;
      puffs.push({
        x: e.clientX,
        y: e.clientY,
        born: performance.now() * 0.001,
      });
      if (puffs.length > MAX_PUFFS) puffs.shift();
    },
    { passive: true }
  );

  // Try WebGL first (authentic shader smoke), fall back to Canvas2D if unavailable
  const gl =
    canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }) ||
    canvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: true });

  if (!gl) {
    initCanvas2DFallback();
    return;
  }

  const vertSrc = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const fragSrc = `
    precision highp float;
    varying vec2 vUv;

    uniform vec2 uRes;
    uniform float uTime;
    uniform float uSize;
    uniform float uTurbulence;
    uniform float uDrift;
    uniform float uBrightness;
    uniform float uBloom;
    uniform float uGrain;
    uniform float uActivity;
    uniform vec3 uColor;
    uniform vec3 uAccent;
    uniform vec3 uTrail[${TRAIL_COUNT}];
    uniform vec4 uPuffs[${MAX_PUFFS}];

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float amp = 0.5;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 4; i++) {
        v += amp * noise(p);
        p = rot * p * 2.03 + vec2(13.1, 7.7);
        amp *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 px = vec2(vUv.x * uRes.x, (1.0 - vUv.y) * uRes.y);

      // Swirling upward-drifting fBm smoke warp field
      vec2 flowUv = px / (uSize * 1.45) + vec2(0.0, uTime * uDrift);
      float n1 = fbm(flowUv + vec2(uTime * 0.16, -uTime * 0.12));
      float n2 = fbm(flowUv * 1.85 - vec2(n1 * 1.4, uTime * 0.24));
      vec2 warp = vec2(n1 - 0.5, n2 - 0.5) * uSize * uTurbulence * 1.35;

      float density = 0.0;
      float coreGlow = 0.0;

      for (int i = 0; i < ${TRAIL_COUNT}; i++) {
        float fi = float(i) / float(${TRAIL_COUNT - 1});
        vec3 tp = uTrail[i];

        // Older segments rise slightly & expand into wispy smoke
        vec2 driftOffset = vec2(
          sin(uTime * 1.8 + fi * 6.0) * fi * 12.0 * uTurbulence,
          -fi * uDrift * 64.0
        );
        vec2 center = tp.xy + driftOffset;
        float radius = uSize * (0.28 + fi * 0.92);

        vec2 delta = (px + warp * (0.25 + fi * 0.85)) - center;
        float dist = length(delta);

        float falloff = exp(-(dist * dist) / (radius * radius * 0.42));
        float fade = pow(1.0 - fi, 1.35) * (0.45 + 0.55 * tp.z);

        density += falloff * fade * 0.18;
        if (i < 8) {
          float tight = exp(-(dist * dist) / (uSize * uSize * 0.065));
          coreGlow += tight * (1.0 - fi * 3.0) * 0.18;
        }
      }

      // Click puff bursts
      for (int j = 0; j < ${MAX_PUFFS}; j++) {
        vec4 pf = uPuffs[j];
        if (pf.w > 0.001) {
          float age = pf.z;
          vec2 pCenter = pf.xy + vec2(0.0, -age * 55.0 * uDrift);
          float pRad = uSize * (0.55 + age * 2.1);
          float dPuff = length((px + warp * 1.15) - pCenter);
          float ring = exp(-pow((dPuff - pRad * 0.45) / (pRad * 0.48), 2.0));
          float cloud = exp(-(dPuff * dPuff) / (pRad * pRad * 0.55));
          density += (ring * 0.65 + cloud * 0.5) * pf.w * 0.95;
        }
      }

      // Wispy smoke modulation
      float wisp = smoothstep(0.18, 0.86, n2 * 0.72 + n1 * 0.42);
      float smoke = density * (0.55 + 0.75 * wisp) * uActivity;
      float bloom = pow(max(0.0, smoke - 0.025), 1.35) * uBloom;

      // Dense regions glow lighter lavender-white, outer edges tint cyan-orchid
      vec3 baseCol = mix(uAccent, uColor, clamp(smoke * 1.4, 0.0, 1.0));
      vec3 hotCol = mix(baseCol, vec3(0.98, 0.92, 1.0), clamp(smoke * 0.72 + coreGlow, 0.0, 1.0));

      vec3 finalCol = (hotCol * smoke + vec3(0.94, 0.82, 1.0) * (bloom + coreGlow * 0.7)) * uBrightness;

      // Subtle film grain on smoke only
      float grain = (hash(px + fract(uTime * 17.3)) - 0.5) * uGrain;
      finalCol += grain * clamp(smoke * 1.6, 0.0, 1.0);

      float alpha = clamp(smoke * 0.92 + bloom * 0.55 + coreGlow * 0.5, 0.0, 0.92);
      gl_FragColor = vec4(finalCol * alpha, alpha);
    }
  `;

  function compileShader(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('GhostCursor shader compile failed:', gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  const vs = compileShader(gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) {
    initCanvas2DFallback();
    return;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    initCanvas2DFallback();
    return;
  }

  gl.useProgram(prog);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const loc = {
    uRes: gl.getUniformLocation(prog, 'uRes'),
    uTime: gl.getUniformLocation(prog, 'uTime'),
    uSize: gl.getUniformLocation(prog, 'uSize'),
    uTurbulence: gl.getUniformLocation(prog, 'uTurbulence'),
    uDrift: gl.getUniformLocation(prog, 'uDrift'),
    uBrightness: gl.getUniformLocation(prog, 'uBrightness'),
    uBloom: gl.getUniformLocation(prog, 'uBloom'),
    uGrain: gl.getUniformLocation(prog, 'uGrain'),
    uActivity: gl.getUniformLocation(prog, 'uActivity'),
    uColor: gl.getUniformLocation(prog, 'uColor'),
    uAccent: gl.getUniformLocation(prog, 'uAccent'),
    uTrail: gl.getUniformLocation(prog, 'uTrail'),
    uPuffs: gl.getUniformLocation(prog, 'uPuffs'),
  };

  gl.uniform1f(loc.uSize, CFG.size);
  gl.uniform1f(loc.uTurbulence, CFG.turbulence);
  gl.uniform1f(loc.uDrift, CFG.drift);
  gl.uniform1f(loc.uBrightness, CFG.brightness);
  gl.uniform1f(loc.uBloom, CFG.bloomStrength);
  gl.uniform1f(loc.uGrain, CFG.grainIntensity);
  gl.uniform3fv(loc.uColor, CFG.color);
  gl.uniform3fv(loc.uAccent, CFG.accentColor);

  const trailUniform = new Float32Array(TRAIL_COUNT * 3);
  const puffUniform = new Float32Array(MAX_PUFFS * 4);

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(loc.uRes, width, height);
  }

  resize();
  window.addEventListener('resize', resize);

  const startTime = performance.now() * 0.001;

  function tick(nowMs) {
    requestAnimationFrame(tick);
    const t = nowMs * 0.001 - startTime;

    // Graceful intro figure-8 float before pointer entry
    if (!hasMoved) {
      pointerX = width * (0.5 + Math.sin(t * 0.85) * 0.24);
      pointerY = height * (0.42 + Math.sin(t * 1.7) * 0.11);
      pointerActivity = 0.92;
    }

    const follow = 1 - CFG.inertia * 0.72;
    prevSmoothX = smoothX;
    prevSmoothY = smoothY;
    smoothX += (pointerX - smoothX) * follow;
    smoothY += (pointerY - smoothY) * follow;

    const speed = Math.min(1.0, Math.hypot(smoothX - prevSmoothX, smoothY - prevSmoothY) / 18);

    // Shift trail history with smooth inertia propagation
    for (let i = TRAIL_COUNT - 1; i > 0; i--) {
      trailX[i] += (trailX[i - 1] - trailX[i]) * (0.42 + (1 - CFG.inertia) * 0.28);
      trailY[i] += (trailY[i - 1] - trailY[i]) * (0.42 + (1 - CFG.inertia) * 0.28);
      trailVel[i] += (trailVel[i - 1] - trailVel[i]) * 0.35;
    }
    trailX[0] = smoothX;
    trailY[0] = smoothY;
    trailVel[0] = Math.max(0.28, speed);

    for (let i = 0; i < TRAIL_COUNT; i++) {
      trailUniform[i * 3] = trailX[i];
      trailUniform[i * 3 + 1] = trailY[i];
      trailUniform[i * 3 + 2] = trailVel[i];
    }

    // Update click puffs
    const nowSec = nowMs * 0.001;
    puffUniform.fill(0);
    for (let i = puffs.length - 1; i >= 0; i--) {
      const age = nowSec - puffs[i].born;
      if (age > 1.35) {
        puffs.splice(i, 1);
      }
    }
    for (let i = 0; i < Math.min(puffs.length, MAX_PUFFS); i++) {
      const p = puffs[i];
      const age = nowSec - p.born;
      const strength = Math.max(0, 1 - age / 1.35);
      puffUniform[i * 4] = p.x;
      puffUniform[i * 4 + 1] = p.y;
      puffUniform[i * 4 + 2] = age;
      puffUniform[i * 4 + 3] = strength * strength;
    }

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(loc.uTime, t);
    gl.uniform1f(loc.uActivity, pointerActivity);
    gl.uniform3fv(loc.uTrail, trailUniform);
    gl.uniform4fv(loc.uPuffs, puffUniform);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  requestAnimationFrame(tick);

  // Canvas2D graceful fallback if WebGL is disabled
  function initCanvas2DFallback() {
    const c2d = canvas.getContext('2d');
    if (!c2d) return;

    function resize2D() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    }
    resize2D();
    window.addEventListener('resize', resize2D);

    const start = performance.now() * 0.001;
    function draw2D(nowMs) {
      requestAnimationFrame(draw2D);
      const t = nowMs * 0.001 - start;
      if (!hasMoved) {
        pointerX = width * (0.5 + Math.sin(t * 0.85) * 0.24);
        pointerY = height * (0.42 + Math.sin(t * 1.7) * 0.11);
      }
      smoothX += (pointerX - smoothX) * 0.26;
      smoothY += (pointerY - smoothY) * 0.26;
      for (let i = TRAIL_COUNT - 1; i > 0; i--) {
        trailX[i] += (trailX[i - 1] - trailX[i]) * 0.48;
        trailY[i] += (trailY[i - 1] - trailY[i]) * 0.48;
      }
      trailX[0] = smoothX;
      trailY[0] = smoothY;

      c2d.clearRect(0, 0, width, height);
      c2d.globalCompositeOperation = 'lighter';
      for (let i = TRAIL_COUNT - 1; i >= 0; i--) {
        const fi = i / TRAIL_COUNT;
        const r = CFG.size * (0.28 + fi * 0.85);
        const yOff = -fi * 36;
        const g = c2d.createRadialGradient(
          trailX[i],
          trailY[i] + yOff,
          0,
          trailX[i],
          trailY[i] + yOff,
          r
        );
        const a = Math.pow(1 - fi, 1.5) * 0.18;
        g.addColorStop(0, `rgba(232, 206, 255, ${a})`);
        g.addColorStop(0.45, `rgba(180, 151, 207, ${a * 0.65})`);
        g.addColorStop(1, 'rgba(111, 214, 247, 0)');
        c2d.fillStyle = g;
        c2d.beginPath();
        c2d.arc(trailX[i], trailY[i] + yOff, r, 0, Math.PI * 2);
        c2d.fill();
      }
      c2d.globalCompositeOperation = 'source-over';
    }
    requestAnimationFrame(draw2D);
  }
})();

/**
 * GSAP-style Kinetic Hero Title for '陈美女的个人资料'
 * Inspired by https://gsap.com hero ('Animate anything')
 * Features: staggered elastic SplitText entrance, interactive hover squash-and-stretch
 * jelly bounce + neighbor ripple, playful SVG pinwheel/flower/draw-stroke choreography.
 */
(function () {
  const titleEl = document.getElementById('gsap-hero-title');
  if (!titleEl) return;

  const ACCENTS = ['#0ae448', '#fec5fb', '#ff8709', '#00bae2', '#abff84', '#c59bff'];
  const chars = Array.from(titleEl.querySelectorAll('.gsap-char'));
  const ornaments = Array.from(titleEl.querySelectorAll('.gsap-ornament'));

  // 1. Staggered elastic entrance (authentic GSAP back.out / elastic.out feel)
  chars.forEach((ch, idx) => {
    ch.style.setProperty('--char-delay', `${idx * 68}ms`);
    ch.style.setProperty('--accent-color', ACCENTS[idx % ACCENTS.length]);
    ch.style.setProperty('--entry-rot', `${idx % 2 === 0 ? -12 : 12}deg`);
  });

  ornaments.forEach((orn, idx) => {
    orn.style.setProperty('--orn-delay', `${360 + idx * 120}ms`);
  });

  // Trigger entrance on next paint
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      titleEl.classList.add('is-entered');
    });
  });

  // 2. Interactive GSAP-style elastic squash-and-stretch hover bounce + neighbor wave
  function triggerCharBounce(idx, intensity) {
    const ch = chars[idx];
    if (!ch) return;
    ch.classList.remove('is-bouncing', 'is-neighbor');
    // Force reflow so rapid re-hovers retrigger cleanly
    void ch.offsetWidth;
    ch.classList.add(intensity === 'primary' ? 'is-bouncing' : 'is-neighbor');
  }

  chars.forEach((ch, idx) => {
    ch.addEventListener('pointerenter', () => {
      triggerCharBounce(idx, 'primary');
      if (idx > 0) triggerCharBounce(idx - 1, 'neighbor');
      if (idx < chars.length - 1) triggerCharBounce(idx + 1, 'neighbor');
    });

    ch.addEventListener('animationend', (e) => {
      if (e.animationName === 'gsapCharJelly') {
        ch.classList.remove('is-bouncing');
      } else if (e.animationName === 'gsapCharNeighbor') {
        ch.classList.remove('is-neighbor');
      }
    });
  });

  // 3. Playful ambient micro-bounce every few seconds so the hero stays alive
  let ambientTimer = setInterval(() => {
    if (document.hidden || window.scrollY > window.innerHeight * 0.65) return;
    const pick = Math.floor(Math.random() * chars.length);
    triggerCharBounce(pick, 'primary');
  }, 3600);

  window.addEventListener('beforeunload', () => clearInterval(ambientTimer));
})();

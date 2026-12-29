/**
 * FoldText — 3D paper-folding headline animation
 * Inspired by https://reactbits.dev/c/text-animations/fold-text
 * Features: scroll-triggered 3D hinge unfold with crease lighting,
 * plus interactive cursor-reactive 3D origami folding on hover.
 */
(function () {
  const headings = Array.from(document.querySelectorAll('.fold-text'));
  if (!headings.length) return;

  const ACCENTS = ['#0ae448', '#a6f3fa', '#fec5fb', '#ff8709', '#b497cf'];

  headings.forEach((heading) => {
    const rawText = (heading.getAttribute('data-text') || heading.textContent || '').trim();
    heading.setAttribute('aria-label', rawText);
    heading.textContent = '';

    const chars = [];
    const glyphs = Array.from(rawText);

    glyphs.forEach((ch, idx) => {
      const slot = document.createElement('span');
      slot.className = 'fold-slot';

      const leaf = document.createElement('span');
      leaf.className = ch === ' ' ? 'fold-char fold-space' : 'fold-char';
      leaf.textContent = ch === ' ' ? '\u00A0' : ch;
      leaf.style.setProperty('--fold-delay', `${idx * 42}ms`);
      leaf.style.setProperty('--fold-accent', ACCENTS[idx % ACCENTS.length]);
      leaf.setAttribute('aria-hidden', 'true');

      slot.appendChild(leaf);
      heading.appendChild(slot);
      chars.push(leaf);
    });

    // Interactive cursor folding: hovered char folds back like a hinged paper slat
    function clearFoldHover() {
      chars.forEach((el) => {
        el.style.removeProperty('--hover-rx');
        el.style.removeProperty('--hover-ry');
        el.style.removeProperty('--hover-ty');
        el.classList.remove('is-fold-hot', 'is-fold-near');
      });
    }

    chars.forEach((leaf, idx) => {
      leaf.addEventListener('pointerenter', () => {
        if (!heading.classList.contains('is-unfolded')) return;
        chars.forEach((other, j) => {
          const dist = j - idx;
          const absD = Math.abs(dist);
          if (absD === 0) {
            other.classList.add('is-fold-hot');
            other.classList.remove('is-fold-near');
            other.style.setProperty('--hover-rx', '-42deg');
            other.style.setProperty('--hover-ry', '0deg');
            other.style.setProperty('--hover-ty', '-6px');
          } else if (absD === 1) {
            other.classList.remove('is-fold-hot');
            other.classList.add('is-fold-near');
            other.style.setProperty('--hover-rx', '-22deg');
            other.style.setProperty('--hover-ry', `${dist > 0 ? 12 : -12}deg`);
            other.style.setProperty('--hover-ty', '-2px');
          } else if (absD === 2) {
            other.classList.remove('is-fold-hot');
            other.classList.add('is-fold-near');
            other.style.setProperty('--hover-rx', '-10deg');
            other.style.setProperty('--hover-ry', `${dist > 0 ? 6 : -6}deg`);
            other.style.setProperty('--hover-ty', '0px');
          } else {
            other.classList.remove('is-fold-hot', 'is-fold-near');
            other.style.removeProperty('--hover-rx');
            other.style.removeProperty('--hover-ry');
            other.style.removeProperty('--hover-ty');
          }
        });
      });
    });

    heading.addEventListener('pointerleave', clearFoldHover);

    // Trigger 3D paper unfold when scrolled into view
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          heading.classList.add('is-unfolded');
          io.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(heading);
  });
})();

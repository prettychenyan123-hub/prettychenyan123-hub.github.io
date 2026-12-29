/**
 * BounceCards — Elastic fanned photo cards with sibling-push hover physics
 * Inspired by https://reactbits.dev/c/components/bounce-cards
 * Features: staggered elastic bounce-in on scroll reveal, fanned rotate/translate
 * resting layout, hover straightening + scale-up + pushSiblings parting,
 * responsive offset scaling, and zero-text fullscreen lightbox.
 */
(function () {
  const containers = Array.from(document.querySelectorAll('.bounce-cards-row'));
  if (!containers.length) return;

  // Resting fan layouts modeled after React Bits BounceCards transformStyles
  const FAN_LAYOUTS = {
    5: [
      { rot: 10, x: -290, y: 18 },
      { rot: 5, x: -145, y: 4 },
      { rot: -3, x: 0, y: -8 },
      { rot: -9, x: 145, y: 4 },
      { rot: 5, x: 290, y: 18 },
    ],
    4: [
      { rot: 9, x: -225, y: 14 },
      { rot: 3.5, x: -75, y: -4 },
      { rot: -4.5, x: 75, y: -4 },
      { rot: -10, x: 225, y: 14 },
    ],
  };

  function getSpreadFactor() {
    const w = window.innerWidth;
    if (w < 640) return 0.42;
    if (w < 900) return 0.68;
    if (w < 1180) return 0.85;
    return 1.0;
  }

  function getPushAmount() {
    const w = window.innerWidth;
    if (w < 640) return 68;
    if (w < 900) return 105;
    return 145;
  }

  // Collect all images across all BounceCards rows for seamless Lightbox browsing
  const allLightboxSrcs = [];

  containers.forEach((row) => {
    const cards = Array.from(row.querySelectorAll('.bounce-card'));
    const count = cards.length;
    const layout = FAN_LAYOUTS[count] || FAN_LAYOUTS[4];
    let hoveredIdx = -1;

    function applyTransforms(activeIdx) {
      const spread = getSpreadFactor();
      const pushOffset = getPushAmount();

      cards.forEach((card, i) => {
        const base = layout[i] || { rot: 0, x: 0, y: 0 };
        const bx = base.x * spread;
        const by = base.y * spread;

        if (activeIdx === -1) {
          card.style.zIndex = String(i + 1);
          card.classList.remove('is-hovered', 'is-sibling');
          card.style.transform = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0) rotate(${base.rot}deg) scale(1)`;
        } else if (i === activeIdx) {
          card.style.zIndex = '40';
          card.classList.add('is-hovered');
          card.classList.remove('is-sibling');
          card.style.transform = `translate3d(${bx.toFixed(1)}px, ${(by - 20).toFixed(1)}px, 0) rotate(0deg) scale(1.24)`;
        } else {
          // Push siblings smoothly away from the hovered card
          const dir = i < activeIdx ? -1 : 1;
          const dist = Math.abs(i - activeIdx);
          const push = pushOffset * (dist === 1 ? 1.0 : 0.72) * dir;
          const extraRot = base.rot + dir * 2.5;
          card.style.zIndex = String(10 - dist);
          card.classList.remove('is-hovered');
          card.classList.add('is-sibling');
          card.style.transform = `translate3d(${(bx + push).toFixed(1)}px, ${(by + 6).toFixed(1)}px, 0) rotate(${extraRot.toFixed(1)}deg) scale(0.94)`;
        }
      });
    }

    // Prepare staggered elastic entrance
    cards.forEach((card, i) => {
      card.style.setProperty('--bounce-delay', `${i * 85}ms`);
      const src = card.getAttribute('data-lightbox-src');
      const globalIdx = allLightboxSrcs.length;
      allLightboxSrcs.push(src);

      card.addEventListener('pointerenter', () => {
        if (!row.classList.contains('is-revealed')) return;
        hoveredIdx = i;
        applyTransforms(hoveredIdx);
      });

      card.addEventListener('click', () => {
        openLightbox(globalIdx);
      });
    });

    row.addEventListener('pointerleave', () => {
      hoveredIdx = -1;
      if (row.classList.contains('is-revealed')) {
        applyTransforms(-1);
      }
    });

    window.addEventListener('resize', () => {
      if (row.classList.contains('is-revealed')) {
        applyTransforms(hoveredIdx);
      }
    });

    // Reveal with elastic bounce when scrolled into view
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          row.classList.add('is-revealed');
          applyTransforms(-1);
          io.disconnect();
        }
      },
      { threshold: 0.16 }
    );
    io.observe(row);
  });

  // Video card entrance reveal
  const videoSection = document.getElementById('video-showcase');
  if (videoSection) {
    const vio = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          videoSection.classList.add('is-revealed');
          vio.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    vio.observe(videoSection);
  }

  // Video audio helper: native MP4 audio + automatic patent-free MP3 fallback
  // (guarantees crisp synchronized sound even in Chromium builds without AAC/HE-AAC)
  const demoVideo = document.getElementById('demo-video');
  const fallbackAudio = document.getElementById('demo-audio-fallback');
  const soundBtn = document.getElementById('video-sound-btn');

  if (demoVideo) {
    demoVideo.muted = false;
    demoVideo.volume = 1.0;

    let useFallbackAudio = false;
    let audioChecked = false;
    let checkTimer = null;

    // Detect immediately if browser lacks AAC/HE-AAC support
    const supportsAac =
      demoVideo.canPlayType('audio/mp4; codecs="mp4a.40.2"') !== '' &&
      demoVideo.canPlayType('audio/mp4; codecs="mp4a.40.5"') !== '';
    if (!supportsAac && fallbackAudio) {
      useFallbackAudio = true;
      audioChecked = true;
    }

    function syncFallbackState() {
      if (!fallbackAudio || !useFallbackAudio) return;
      fallbackAudio.volume = demoVideo.volume;
      fallbackAudio.muted = demoVideo.muted;
      fallbackAudio.playbackRate = demoVideo.playbackRate;
      if (Math.abs(fallbackAudio.currentTime - demoVideo.currentTime) > 0.22) {
        fallbackAudio.currentTime = demoVideo.currentTime;
      }
    }

    function syncSoundBtn() {
      if (!soundBtn) return;
      const isMuted = demoVideo.muted || demoVideo.volume === 0;
      soundBtn.classList.toggle('is-muted', isMuted);
    }

    syncSoundBtn();

    demoVideo.addEventListener('play', () => {
      if (!fallbackAudio) return;

      if (useFallbackAudio) {
        syncFallbackState();
        fallbackAudio.play().catch(() => {});
        return;
      }

      if (!audioChecked) {
        // Prime fallback audio inside user gesture (muted) so browser never blocks it later
        fallbackAudio.muted = true;
        fallbackAudio.currentTime = demoVideo.currentTime;
        fallbackAudio.play().catch(() => {});

        clearTimeout(checkTimer);
        checkTimer = setTimeout(() => {
          if (demoVideo.paused) {
            fallbackAudio.pause();
            return;
          }
          const decoded = demoVideo.webkitAudioDecodedByteCount;
          if (typeof decoded === 'number' && decoded === 0) {
            // Browser failed to decode the MP4 AAC audio track -> switch cleanly to MP3 track
            useFallbackAudio = true;
            audioChecked = true;
            syncFallbackState();
          } else {
            // Native MP4 audio is decoding cleanly -> stop fallback to avoid double sound
            audioChecked = true;
            fallbackAudio.pause();
          }
        }, 280);
      }
    });

    demoVideo.addEventListener('pause', () => {
      clearTimeout(checkTimer);
      if (fallbackAudio) fallbackAudio.pause();
    });

    demoVideo.addEventListener('ended', () => {
      if (fallbackAudio) fallbackAudio.pause();
    });

    demoVideo.addEventListener('seeked', () => {
      if (fallbackAudio && useFallbackAudio) {
        fallbackAudio.currentTime = demoVideo.currentTime;
      }
    });

    demoVideo.addEventListener('timeupdate', () => {
      if (fallbackAudio && useFallbackAudio && !demoVideo.paused) {
        if (Math.abs(fallbackAudio.currentTime - demoVideo.currentTime) > 0.35) {
          fallbackAudio.currentTime = demoVideo.currentTime;
        }
      }
    });

    demoVideo.addEventListener('ratechange', syncFallbackState);

    demoVideo.addEventListener('volumechange', () => {
      syncSoundBtn();
      syncFallbackState();
    });

    demoVideo.addEventListener('loadedmetadata', () => {
      if (!demoVideo.muted && demoVideo.volume === 0) {
        demoVideo.volume = 1.0;
      }
      syncSoundBtn();
    });

    if (soundBtn) {
      soundBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (demoVideo.muted || demoVideo.volume === 0) {
          demoVideo.muted = false;
          demoVideo.volume = 1.0;
          if (demoVideo.paused) demoVideo.play().catch(() => {});
        } else {
          demoVideo.muted = true;
        }
        syncSoundBtn();
        syncFallbackState();
      });
    }
  }

  // Zero-text Fullscreen Lightbox
  const lightbox = document.getElementById('lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbClose = document.getElementById('lightbox-close');
  const lbPrev = document.getElementById('lightbox-prev');
  const lbNext = document.getElementById('lightbox-next');

  let lbIndex = 0;
  let lbZoomed = false;

  function openLightbox(idx) {
    if (!lightbox || !lbImg || !allLightboxSrcs.length) return;
    lbIndex = idx;
    lbZoomed = false;
    lbImg.src = allLightboxSrcs[lbIndex];
    lbImg.classList.remove('zoomed');
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('open');
    lbZoomed = false;
    if (lbImg) lbImg.classList.remove('zoomed');
    document.body.style.overflow = '';
  }

  function stepLightbox(delta) {
    if (!allLightboxSrcs.length || !lbImg) return;
    lbIndex = (lbIndex + delta + allLightboxSrcs.length) % allLightboxSrcs.length;
    lbZoomed = false;
    lbImg.classList.remove('zoomed');
    lbImg.src = allLightboxSrcs[lbIndex];
  }

  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lbPrev) lbPrev.addEventListener('click', () => stepLightbox(-1));
  if (lbNext) lbNext.addEventListener('click', () => stepLightbox(1));
  if (lbImg) {
    lbImg.addEventListener('click', (e) => {
      e.stopPropagation();
      lbZoomed = !lbZoomed;
      lbImg.classList.toggle('zoomed', lbZoomed);
    });
  }
  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox || e.target.classList.contains('lightbox-stage')) {
        closeLightbox();
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    if (!lightbox || !lightbox.classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowLeft') stepLightbox(-1);
    else if (e.key === 'ArrowRight') stepLightbox(1);
  });
})();

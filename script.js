(() => {
  "use strict";

  const experience = document.querySelector("[data-experience]");
  if (!experience) return;

  const pages = Array.from(experience.querySelectorAll("[data-page]"));
  const pageStage = experience.querySelector("[data-page-stage]");
  const currentPageLabel = experience.querySelector("[data-current-page]");
  const progressFill = experience.querySelector("[data-progress-fill]");
  const announcer = experience.querySelector("[data-announcer]");
  const homeLink = experience.querySelector("[data-home-link]");
  const music = experience.querySelector("[data-background-music]");
  const soundStatus = experience.querySelector("[data-sound-status]");
  const soundLabel = experience.querySelector("[data-sound-label]");
  const holdButton = experience.querySelector("[data-hold-button]");
  const holdProgress = experience.querySelector("[data-hold-progress]");
  const holdLabel = experience.querySelector("[data-hold-label]");
  const holdInstruction = experience.querySelector("[data-hold-instruction]");
  const holdFeedback = experience.querySelector("[data-hold-feedback]");
  const wishNext = experience.querySelector("[data-wish-next]");
  const fireworksLayer = experience.querySelector("[data-fireworks-layer]");
  const heartReveal = experience.querySelector("[data-heart-reveal]");
  const photoDialog = experience.querySelector("[data-photo-dialog]");
  const photoDialogImage = experience.querySelector("[data-photo-dialog-image]");
  const photoClose = experience.querySelector("[data-photo-close]");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const state = {
    page: 1,
    transitioning: false,
    musicStarted: false,
    audioContext: null,
    masterGain: null,
    holdStartedAt: 0,
    holdFrame: 0,
    holdActive: false,
    holdComplete: false,
    holdPointerId: null,
    holdOscillator: null,
    holdGain: null,
    fireworkTimers: [],
    transitionTimer: 0,
    lastTapAt: 0
  };

  const HOLD_DURATION = 3200;
  const TRANSITION_DURATION = reduceMotion.matches ? 30 : 760;
  const FIREWORK_COLORS = ["#f1d5a8", "#e6b9c3", "#c7b7df", "#fff0d2", "#d7c6ec", "#d9a5a9"];

  const formatPage = value => String(value).padStart(2, "0");

  const announce = message => {
    if (announcer) announcer.textContent = message;
  };

  const setSoundStatus = playing => {
    if (!soundStatus || !soundLabel) return;
    soundStatus.classList.toggle("is-playing", playing);
    soundLabel.textContent = playing ? "sound on" : "sound off";
  };

  const getAudioContext = () => {
    if (state.audioContext) {
      if (state.audioContext.state === "suspended") state.audioContext.resume().catch(() => {});
      return state.audioContext;
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;

    try {
      state.audioContext = new AudioContextClass();
      state.masterGain = state.audioContext.createGain();
      state.masterGain.gain.value = 0.72;
      state.masterGain.connect(state.audioContext.destination);
      return state.audioContext;
    } catch {
      state.audioContext = null;
      state.masterGain = null;
      return null;
    }
  };

  const playTone = (frequency, duration, options = {}) => {
    const context = getAudioContext();
    if (!context || !state.masterGain) return;

    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const type = options.type || "sine";
    const volume = options.volume ?? 0.12;
    const endFrequency = options.endFrequency ?? frequency;
    const attack = options.attack ?? 0.012;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscillator.connect(gain);
    gain.connect(state.masterGain);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.035);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  };

  const playTapSound = () => {
    const now = performance.now();
    if (now - state.lastTapAt < 90) return;
    state.lastTapAt = now;
    playTone(620, 0.075, { endFrequency: 880, volume: 0.045, type: "sine" });
  };

  const playTransitionSound = () => {
    playTone(440, 0.19, { endFrequency: 660, volume: 0.035 });
    window.setTimeout(() => playTone(660, 0.22, { endFrequency: 880, volume: 0.025 }), 75);
  };

  const playFireworkSound = () => {
    const context = getAudioContext();
    if (!context || !state.masterGain) return;

    const now = context.currentTime;
    const length = Math.floor(context.sampleRate * 0.42);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);

    for (let index = 0; index < length; index += 1) {
      const fade = 1 - index / length;
      data[index] = (Math.random() * 2 - 1) * fade * fade;
    }

    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();

    source.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.38);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(state.masterGain);
    source.start(now);
    source.stop(now + 0.44);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  };

  const startHoldSound = () => {
    const context = getAudioContext();
    if (!context || !state.masterGain || state.holdOscillator) return;

    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(174, now);
    oscillator.frequency.linearRampToValueAtTime(261, now + HOLD_DURATION / 1000);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.025, now + 0.35);

    oscillator.connect(gain);
    gain.connect(state.masterGain);
    oscillator.start(now);

    state.holdOscillator = oscillator;
    state.holdGain = gain;
  };

  const stopHoldSound = (completed = false) => {
    if (!state.holdOscillator || !state.audioContext || !state.holdGain) return;

    const now = state.audioContext.currentTime;
    const oscillator = state.holdOscillator;
    const gain = state.holdGain;

    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0.0001, now, 0.055);
    oscillator.stop(now + 0.24);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };

    state.holdOscillator = null;
    state.holdGain = null;

    if (completed) {
      playTone(523.25, 0.42, { endFrequency: 783.99, volume: 0.075 });
      window.setTimeout(() => playTone(783.99, 0.55, { endFrequency: 1046.5, volume: 0.06 }), 110);
    }
  };

  const startMusic = async () => {
    if (!music || state.musicStarted) return;

    state.musicStarted = true;
    music.loop = true;
    music.volume = 0;

    try {
      await music.play();
      const fadeStart = performance.now();
      const fadeDuration = 1900;
      const fade = now => {
        if (music.paused) return;
        const progress = Math.min(1, (now - fadeStart) / fadeDuration);
        music.volume = 0.58 * (1 - Math.pow(1 - progress, 3));
        if (progress < 1) requestAnimationFrame(fade);
      };
      requestAnimationFrame(fade);
      setSoundStatus(true);
    } catch {
      state.musicStarted = false;
      setSoundStatus(false);
      announce("Musik belum bisa diputar. Coba tekan tombol masuk sekali lagi.");
    }
  };

  const pauseMusic = () => {
    if (!music || music.paused) return;
    music.pause();
    setSoundStatus(false);
  };

  const resumeMusic = async () => {
    if (!music || !state.musicStarted || !music.paused) return;
    try {
      await music.play();
      setSoundStatus(true);
    } catch {
      setSoundStatus(false);
    }
  };

  const updateProgress = pageNumber => {
    if (currentPageLabel) currentPageLabel.textContent = formatPage(pageNumber);
    if (progressFill) progressFill.style.width = `${pageNumber * 20}%`;
  };

  const getPage = number => pages.find(page => Number(page.dataset.page) === number);

  const showPage = (number, options = {}) => {
    const targetNumber = Number(number);
    const target = getPage(targetNumber);
    const current = getPage(state.page);

    if (!target || state.transitioning || targetNumber === state.page) return;

    state.transitioning = true;
    window.clearTimeout(state.transitionTimer);

    if (current) {
      current.classList.remove("is-active");
      current.classList.add("is-leaving");
      current.setAttribute("aria-hidden", "true");
    }

    target.hidden = false;
    target.removeAttribute("aria-hidden");
    target.scrollTop = 0;
    target.classList.remove("is-leaving");

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        target.classList.add("is-active");
      });
    });

    state.page = targetNumber;
    updateProgress(targetNumber);
    announce(`Halaman ${targetNumber} dari 5`);

    if (!options.silent) {
      playTransitionSound();
    }

    state.transitionTimer = window.setTimeout(() => {
      if (current) {
        current.classList.remove("is-leaving");
        current.hidden = true;
      }
      state.transitioning = false;
    }, TRANSITION_DURATION);

    if (targetNumber === 4 && !state.holdComplete) {
      window.setTimeout(() => {
        if (state.page === 4 && !state.holdComplete) holdButton?.focus({ preventScroll: true });
      }, TRANSITION_DURATION + 80);
    }

    if (targetNumber === 5) {
      stopFireworks();
    }
  };

  const resetPageOne = () => {
    cancelHold();
    stopFireworks();
    state.holdComplete = false;
    if (holdButton) {
      holdButton.disabled = false;
      holdButton.classList.remove("is-complete", "is-holding");
      holdButton.style.setProperty("--hold-progress", "0%");
      holdButton.setAttribute("aria-label", "Tekan dan tahan untuk membuat harapan");
    }
    if (holdProgress) holdProgress.style.setProperty("--hold-progress", "0%");
    if (holdLabel) holdLabel.textContent = "hold to wish";
    if (holdInstruction) holdInstruction.textContent = "press and hold · don't let go just yet";
    if (holdFeedback) holdFeedback.textContent = "make it a good one.";
    if (wishNext) wishNext.hidden = true;
    if (heartReveal) heartReveal.classList.remove("is-visible");
  };

  const createBurst = (x, y, particleCount = 38, scale = 1) => {
    if (!fireworksLayer) return;

    const burst = document.createElement("div");
    burst.className = "firework-burst";
    burst.style.left = `${x}%`;
    burst.style.top = `${y}%`;

    for (let index = 0; index < particleCount; index += 1) {
      const particle = document.createElement("span");
      const angle = (360 / particleCount) * index + (Math.random() * 10 - 5);
      const distance = (45 + Math.random() * 95) * scale;
      const duration = 0.9 + Math.random() * 0.75;
      const size = 1.5 + Math.random() * 2.5;
      const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];

      particle.className = "firework-particle";
      particle.style.setProperty("--particle-angle", `${angle}deg`);
      particle.style.setProperty("--particle-distance", `${distance}px`);
      particle.style.setProperty("--particle-duration", `${duration}s`);
      particle.style.setProperty("--particle-size", `${size}px`);
      particle.style.setProperty("--particle-color", color);
      burst.appendChild(particle);
    }

    fireworksLayer.appendChild(burst);
    window.setTimeout(() => burst.remove(), 1900);
  };

  const stopFireworks = () => {
    state.fireworkTimers.forEach(timer => window.clearTimeout(timer));
    state.fireworkTimers = [];
    if (fireworksLayer) fireworksLayer.replaceChildren();
    if (heartReveal) heartReveal.classList.remove("is-visible");
  };

  const launchFireworks = () => {
    stopFireworks();
    if (heartReveal) {
      heartReveal.classList.remove("is-visible");
      void heartReveal.offsetWidth;
      heartReveal.classList.add("is-visible");
    }

    if (reduceMotion.matches) {
      createBurst(50, 35, 18, 0.55);
      return;
    }

    const sequence = [
      [22, 28, 42, 0.85, 0],
      [76, 24, 48, 1, 360],
      [51, 17, 56, 1.05, 780],
      [28, 57, 38, 0.8, 1150],
      [78, 61, 44, 0.9, 1450],
      [51, 42, 64, 1.15, 1850],
      [15, 44, 34, 0.7, 2300],
      [86, 39, 38, 0.8, 2700],
      [40, 22, 40, 0.85, 3250],
      [65, 53, 48, 1, 3650]
    ];

    sequence.forEach(([x, y, count, scale, delay]) => {
      const timer = window.setTimeout(() => {
        if (state.page !== 4) return;
        createBurst(x, y, count, scale);
        if (Math.random() > 0.28) playFireworkSound();
      }, delay);
      state.fireworkTimers.push(timer);
    });
  };

  const setHoldProgress = progress => {
    const percentage = `${Math.min(100, Math.max(0, progress * 100))}%`;
    if (holdButton) holdButton.style.setProperty("--hold-progress", percentage);
    if (holdProgress) holdProgress.style.setProperty("--hold-progress", percentage);
  };

  const updateHold = now => {
    if (!state.holdActive || state.holdComplete) return;

    const progress = Math.min(1, (now - state.holdStartedAt) / HOLD_DURATION);
    setHoldProgress(progress);

    if (progress >= 1) {
      completeHold();
      return;
    }

    if (holdFeedback) {
      if (progress < 0.35) holdFeedback.textContent = "take your time...";
      else if (progress < 0.7) holdFeedback.textContent = "almost there, Tilly.";
      else holdFeedback.textContent = "one little wish...";
    }

    state.holdFrame = requestAnimationFrame(updateHold);
  };

  const beginHold = event => {
    if (state.page !== 4 || state.holdComplete || state.holdActive || !holdButton) return;
    if (event && event.button !== undefined && event.button !== 0) return;

    if (event?.cancelable) event.preventDefault();
    state.holdActive = true;
    state.holdStartedAt = performance.now();
    state.holdPointerId = event?.pointerId ?? null;
    holdButton.classList.add("is-holding");
    holdButton.setAttribute("aria-label", "Sedang menahan tombol harapan");
    if (holdLabel) holdLabel.textContent = "keep holding";
    if (holdInstruction) holdInstruction.textContent = "keep holding · your wish is on its way";
    if (holdFeedback) holdFeedback.textContent = "take your time...";
    startHoldSound();
    state.holdFrame = requestAnimationFrame(updateHold);

    if (event?.pointerId !== undefined && holdButton.setPointerCapture) {
      try {
        holdButton.setPointerCapture(event.pointerId);
      } catch {}
    }
  };

  const cancelHold = () => {
    if (!state.holdActive || state.holdComplete) return;

    state.holdActive = false;
    cancelAnimationFrame(state.holdFrame);
    state.holdFrame = 0;
    stopHoldSound(false);
    setHoldProgress(0);

    if (holdButton) {
      holdButton.classList.remove("is-holding");
      holdButton.setAttribute("aria-label", "Tekan dan tahan untuk membuat harapan");
    }
    if (holdLabel) holdLabel.textContent = "hold to wish";
    if (holdInstruction) holdInstruction.textContent = "press and hold · don't let go just yet";
    if (holdFeedback) holdFeedback.textContent = "hehe, tahan sedikit lebih lama.";
  };

  const completeHold = () => {
    if (state.holdComplete) return;

    state.holdActive = false;
    state.holdComplete = true;
    cancelAnimationFrame(state.holdFrame);
    state.holdFrame = 0;
    setHoldProgress(1);
    stopHoldSound(true);

    if (holdButton) {
      holdButton.classList.remove("is-holding");
      holdButton.classList.add("is-complete");
      holdButton.disabled = true;
      holdButton.setAttribute("aria-label", "Harapan terkirim");
    }
    if (holdLabel) holdLabel.textContent = "wish sent";
    if (holdInstruction) holdInstruction.textContent = "and just like that, a little wish is on its way.";
    if (holdFeedback) holdFeedback.textContent = "aamiin. semoga terkabul, Tilly. ♡";

    launchFireworks();

    const revealTimer = window.setTimeout(() => {
      if (state.page === 4 && wishNext) {
        wishNext.hidden = false;
        const nextButton = wishNext.querySelector("button");
        nextButton?.focus({ preventScroll: true });
      }
    }, reduceMotion.matches ? 350 : 2300);

    state.fireworkTimers.push(revealTimer);
    announce("Harapan terkirim. Semoga tahun ini penuh hal baik untuk Tilly.");
  };

  const endHold = event => {
    if (!state.holdActive) return;
    if (event?.pointerId !== undefined && state.holdPointerId !== null && event.pointerId !== state.holdPointerId) return;

    if (event?.cancelable) event.preventDefault();
    if (state.holdPointerId !== null && holdButton?.hasPointerCapture?.(state.holdPointerId)) {
      try {
        holdButton.releasePointerCapture(state.holdPointerId);
      } catch {}
    }
    state.holdPointerId = null;
    if (performance.now() - state.holdStartedAt >= HOLD_DURATION) {
      completeHold();
    } else {
      cancelHold();
    }
  };

  const openPhoto = trigger => {
    if (!photoDialog || !photoDialogImage) return;
    const image = trigger.querySelector("img");
    if (!image) return;

    photoDialogImage.src = image.currentSrc || image.src;
    photoDialogImage.alt = image.alt || "Foto Tilly";
    if (typeof photoDialog.showModal === "function") {
      photoDialog.showModal();
    } else {
      photoDialog.setAttribute("open", "");
    }
    playTapSound();
  };

  const closePhoto = () => {
    if (!photoDialog) return;
    if (typeof photoDialog.close === "function" && photoDialog.open) {
      photoDialog.close();
    } else {
      photoDialog.removeAttribute("open");
    }
  };

  experience.addEventListener("click", event => {
    const nextButton = event.target.closest("[data-next-page]");
    if (nextButton) {
      event.preventDefault();
      if (nextButton.hasAttribute("data-start-music")) {
        getAudioContext();
        startMusic();
      }
      playTapSound();
      showPage(Number(nextButton.dataset.nextPage));
      return;
    }

    const photoTrigger = event.target.closest("[data-photo-open]");
    if (photoTrigger) {
      openPhoto(photoTrigger);
      return;
    }

    const replayButton = event.target.closest("[data-replay]");
    if (replayButton) {
      playTapSound();
      resetPageOne();
      showPage(1);
      return;
    }

    if (event.target.closest("[data-photo-close]")) {
      closePhoto();
    }
  });

  if (homeLink) {
    homeLink.addEventListener("click", event => {
      event.preventDefault();
      playTapSound();
      resetPageOne();
      showPage(1);
    });
  }

  if (holdButton) {
    holdButton.addEventListener("pointerdown", beginHold);
    holdButton.addEventListener("pointerup", endHold);
    holdButton.addEventListener("pointercancel", endHold);
    holdButton.addEventListener("lostpointercapture", endHold);
    holdButton.addEventListener("contextmenu", event => event.preventDefault());
    holdButton.addEventListener("dragstart", event => event.preventDefault());

    holdButton.addEventListener("keydown", event => {
      if ((event.code === "Space" || event.code === "Enter") && !event.repeat) {
        event.preventDefault();
        beginHold();
      }
    });

    holdButton.addEventListener("keyup", event => {
      if (event.code === "Space" || event.code === "Enter") {
        event.preventDefault();
        endHold();
      }
    });

    holdButton.addEventListener("blur", () => {
      if (state.holdActive) cancelHold();
    });
  }

  if (photoDialog) {
    photoDialog.addEventListener("click", event => {
      if (event.target === photoDialog) closePhoto();
    });
    photoDialog.addEventListener("close", () => {
      if (photoDialogImage) {
        photoDialogImage.removeAttribute("src");
        photoDialogImage.alt = "";
      }
    });
  }

  if (photoClose) {
    photoClose.addEventListener("click", closePhoto);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (state.holdActive) cancelHold();
      pauseMusic();
    } else {
      resumeMusic();
    }
  });

  window.addEventListener("pagehide", () => {
    if (state.holdActive) cancelHold();
    stopFireworks();
  });

  window.addEventListener("keydown", event => {
    if (event.key === "Escape" && photoDialog?.open) closePhoto();
  });

  pages.forEach(page => {
    const isActive = Number(page.dataset.page) === 1;
    page.hidden = !isActive;
    page.classList.toggle("is-active", isActive);
    page.setAttribute("aria-hidden", String(!isActive));
  });

  updateProgress(1);
  setSoundStatus(false);
})();
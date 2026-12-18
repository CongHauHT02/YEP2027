/* ============================================================================
   FEPV YEP 2027 — V8.1 60FPS HTML5 CANVAS RACE ENGINE
   - 100% REAL-TIME RANDOM RACE PHYSICS (ZERO pre-selected winners, ZERO decoys!)
     * All eligible racers launch simultaneously at exact x = startX (offset = 0)
     * Independent crypto.getRandomValues() target speed updates every 0.35s-0.70s
     * Genuine real-time Buff/Debuff impact on speed
     * Fair instantaneous-position pack compression (0%-75% ONLY), OFF in 75%-100%
     * Winners recorded purely in real-time crossing order (racer.x >= finishX)
   - V8.1 Duck-Race Perspective Card Stack + Layered FEPV Runner Column at Start
     * Auto-shuffled via crypto.getRandomValues() on load & on Shuffle (S)
     * Fixed 236x23px cards: 36px black #111827 STT cell + 200px white autoFitText
     * 14-16 Hero Tags (tight upper 65%, breathing lower 35% revealing FEPV crowd)
     * Lead runner standing front-and-center with crisp STT badge
   ============================================================================ */

(function (global) {
  'use strict';

  const WORLD_START_X = 260;
  const WORLD_FINISH_X = 9260;
  const WORLD_RACE_LEN = WORLD_FINISH_X - WORLD_START_X; // 9000 world units

  const CARD_BORDER_PALETTE = ['#2563eb', '#dc2626', '#059669', '#d97706', '#475569'];
  const DECK_PASTEL_BORDERS = ['#cbd5e1', '#dbeafe', '#e2e8f0', '#fef3c7', '#d1fae5'];

  function cryptoRandomFloat() {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] / 4294967296;
  }

  function cryptoShuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(cryptoRandomFloat() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  // Mandatory autoFitText: shrinks font from 12.5px down to 9px (step 0.5px) — NEVER truncates with "..."!
  function autoFitText(ctx, text, maxWidth, maxFont = 12.5, minFont = 9.0, step = 0.5) {
    const str = String(text || '');
    let size = maxFont;
    while (size >= minFont) {
      ctx.font = `700 ${size}px "Segoe UI", sans-serif`;
      if (ctx.measureText(str).width <= maxWidth) {
        return size;
      }
      size = Math.round((size - step) * 10) / 10;
    }
    ctx.font = `700 ${minFont}px "Segoe UI", sans-serif`;
    return minFont;
  }

  // Fallback OffscreenCanvas sprite generator (FEPV Navy Polo with Red Collar/Sleeve Trim)
  function createFallbackRunnerSprite(isFemale) {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 170;
    const ctx = c.getContext('2d');

    ctx.save();
    ctx.translate(80, 92);

    const pantsColor = isFemale ? '#c2b092' : '#bda888';

    ctx.strokeStyle = pantsColor;
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 14);
    ctx.lineTo(-34, 48);
    ctx.lineTo(-52, 62);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(6, 14);
    ctx.lineTo(30, 34);
    ctx.lineTo(14, 62);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(-54, 65, 12, 6, -0.3, 0, Math.PI * 2);
    ctx.ellipse(16, 65, 13, 6, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f2be96';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-8, -22);
    ctx.lineTo(-36, -6);
    ctx.lineTo(-42, 12);
    ctx.stroke();

    ctx.save();
    ctx.rotate(0.24);
    roundRect(ctx, -18, -34, 38, 52, 12);
    ctx.fillStyle = '#14274e';
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-8, -32);
    ctx.lineTo(12, -32);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, -18, 7, 7);
    ctx.restore();

    ctx.strokeStyle = '#f2be96';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(14, -20);
    ctx.lineTo(36, -8);
    ctx.lineTo(48, -22);
    ctx.stroke();

    ctx.fillStyle = '#f5c6a0';
    ctx.beginPath();
    ctx.arc(22, -48, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(20, -53, 16, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    if (isFemale) {
      ctx.beginPath();
      ctx.ellipse(-4, -52, 18, 7.5, -0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(12, -32);
    ctx.lineTo(46, -24);
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(44, -22, 11, 15);
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(44, -22, 11, 15);

    ctx.restore();
    return {
      img: c,
      isSheet: false,
      frameCount: 1,
      frameW: c.width,
      frameH: c.height
    };
  }

  class RaceEngine {
    constructor(canvas, audioEngine, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.audio = audioEngine;
      this.callbacks = callbacks || {};

      this.themeKey = 'clockin';
      this.durationSec = 20;
      this.state = 'idle'; // idle | countdown | racing | finishing | complete

      this.racers = [];
      this.targetWinCount = 1;
      this.finishedWinners = []; // Populated STRICTLY in real-time crossing order!
      this.activePrize = null;
      this.prizeImageEl = null;

      // Gender-specific 6-frame horizontal sprite sheets (with safe OffscreenCanvas fallback)
      this.maleSprite = createFallbackRunnerSprite(false);
      this.femaleSprite = createFallbackRunnerSprite(true);
      this.preloadSpriteSheets();

      // Viewport metrics
      this.viewW = 1280;
      this.viewH = 720;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Dynamic Camera state
      this.camX = WORLD_START_X + 360;
      this.camY = 360;
      this.camZoom = 1.0;
      this.shakeMag = 0;

      // Race timeline & Photo Finish state
      this.raceElapsed = 0;
      this.realElapsed = 0;
      this.photoFinishActive = false;
      this.photoFinishTriggered = false;
      this.finishTriggered = false;
      this.firstFinishRealTime = 0;
      this.finishFlash = 0;
      this.postFinishTimer = 0;
      this.countdownTimer = 0;
      this.lastCountdownDigit = -1;

      this.confetti = [];
      this.dustParticles = [];
      this.shuffleAnim = null;
      this.lastLeaderboardUpdate = 0;

      this.lastFrameTime = performance.now();
      this.handleResize = this.handleResize.bind(this);
      this.loop = this.loop.bind(this);

      window.addEventListener('resize', this.handleResize);
      this.handleResize();
      requestAnimationFrame(this.loop);
    }

    preloadSpriteSheets() {
      const loadSheet = (src, targetProp) => {
        const img = new Image();
        img.onload = () => {
          const isHorizontal6 = img.naturalWidth > img.naturalHeight * 2.5;
          const frameCount = isHorizontal6 ? 6 : 1;
          const off = document.createElement('canvas');
          off.width = img.naturalWidth;
          off.height = img.naturalHeight;
          const octx = off.getContext('2d');
          octx.imageSmoothingEnabled = true;
          octx.imageSmoothingQuality = 'high';
          octx.drawImage(img, 0, 0);

          this[targetProp] = {
            img: off,
            isSheet: isHorizontal6,
            frameCount,
            frameW: img.naturalWidth / frameCount,
            frameH: img.naturalHeight
          };
        };
        img.onerror = () => {};
        img.src = src;
      };

      loadSheet('assets/characters/sprite_run_male.png', 'maleSprite');
      loadSheet('assets/characters/sprite_run_female.png', 'femaleSprite');
    }

    handleResize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      this.viewW = Math.max(320, Math.floor(rect.width));
      this.viewH = Math.max(240, Math.floor(rect.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.floor(this.viewW * this.dpr);
      this.canvas.height = Math.floor(this.viewH * this.dpr);
      this.canvas.style.width = `${this.viewW}px`;
      this.canvas.style.height = `${this.viewH}px`;

      this.repositionRacerLanes();
      if (this.state === 'idle') {
        this.resetCameraToStart();
      }
    }

    getTrackBounds() {
      const dockReserve = 95;
      if (this.themeKey === 'f1') {
        const trackTop = Math.round(this.viewH * 0.28);
        const trackBottom = Math.min(Math.round(this.viewH * 0.84), this.viewH - dockReserve);
        return { trackTop, trackBottom, trackH: Math.max(120, trackBottom - trackTop) };
      }
      if (this.themeKey === 'clockin') {
        const trackTop = Math.round(this.viewH * 0.42);
        const trackBottom = Math.max(trackTop + 140, this.viewH - dockReserve);
        return { trackTop, trackBottom, trackH: trackBottom - trackTop };
      }
      const trackBottom = Math.max(Math.round(this.viewH * 0.78), this.viewH - dockReserve);
      const trackTop = Math.min(trackBottom - 76, Math.round(this.viewH * 0.65));
      return { trackTop, trackBottom, trackH: Math.max(76, trackBottom - trackTop) };
    }

    getLaneYLimits() {
      const { trackTop, trackBottom } = this.getTrackBounds();
      if (this.themeKey === 'clockin') {
        return {
          yMin: trackTop + 26,
          yMax: Math.max(trackTop + 40, trackBottom - 15)
        };
      }
      const pad = this.themeKey === 'f1' ? 22 : 10;
      return {
        yMin: trackTop + pad,
        yMax: Math.max(trackTop + pad + 20, trackBottom - 12)
      };
    }

    repositionRacerLanes() {
      if (!this.racers || this.racers.length === 0) return;
      const { yMin, yMax } = this.getLaneYLimits();
      const usableH = Math.max(40, yMax - yMin);
      for (let i = 0; i < this.racers.length; i++) {
        const r = this.racers[i];
        r.baseY = clamp(yMin + r.rowNorm * usableH, yMin, yMax);
        r.y = r.baseY;
      }
    }

    setTheme(themeKey) {
      const prev = this.themeKey;
      this.themeKey = themeKey;
      if (prev !== themeKey) {
        this.repositionRacerLanes();
        if (this.state === 'idle') {
          this.resetCameraToStart();
        }
      }
    }

    setDuration(seconds) {
      this.durationSec = Number(seconds) || 20;
    }

    setActivePrize(prize) {
      this.activePrize = prize || null;
      if (prize && prize.imageData) {
        const img = new Image();
        img.src = prize.imageData;
        this.prizeImageEl = img;
      } else {
        this.prizeImageEl = null;
      }
    }

    // Load eligible roster: IMMEDIATELY auto-shuffles with crypto.getRandomValues()
    // (NEVER ascending STT!), and places EVERY participant at exact x = WORLD_START_X (offset = 0)!
    loadEligibleRoster(employees) {
      if (this.state === 'racing' || this.state === 'countdown' || this.state === 'finishing') {
        return;
      }
      const { yMin, yMax } = this.getLaneYLimits();
      const usableH = Math.max(40, yMax - yMin);

      // Guarantee every employee has fixed original STT before cryptographic shuffle
      const prepared = employees.map((emp, idx) =>
        emp.stt ? emp : Object.assign({}, emp, { stt: idx + 1 })
      );
      const shuffledEmps = cryptoShuffle(prepared);
      const count = shuffledEmps.length;

      this.racers = shuffledEmps.map((emp, idx) => {
        const rowNorm = count > 1 ? idx / (count - 1) : 0.5;
        const laneY = clamp(yMin + rowNorm * usableH, yMin, yMax);

        return {
          emp,
          x: WORLD_START_X, // Exact level starting line (offset = 0!)
          y: laneY,
          baseY: laneY,
          rowNorm,
          vx: 0,
          targetVx: 0,
          decisionTimer: 0,
          liveryIndex: (emp.stt || idx) % 6,
          phaseOffset: cryptoRandomFloat() * 6.0,
          animFrame: cryptoRandomFloat() * 6.0,
          activeEvent: null,
          finished: false,
          finishTime: Infinity
        };
      });

      this.state = 'idle';
      this.raceElapsed = 0;
      this.realElapsed = 0;
      this.finishedWinners = [];
      this.photoFinishActive = false;
      this.photoFinishTriggered = false;
      this.finishTriggered = false;
      this.firstFinishRealTime = 0;
      this.finishFlash = 0;
      this.postFinishTimer = 0;
      this.confetti = [];
      this.dustParticles = [];
      this.shuffleAnim = null;
      this.resetCameraToStart();
    }

    isShuffling() {
      return !!(this.shuffleAnim && this.shuffleAnim.active);
    }

    // Transparent Cryptographic Fisher-Yates Shuffle with ~350ms riffle visual animation
    shuffleRoster(onComplete) {
      if (this.state !== 'idle' || this.isShuffling() || this.racers.length < 2) {
        return false;
      }
      this.applyCryptoShuffleToRacers();
      this.shuffleAnim = {
        active: true,
        elapsed: 0,
        duration: 0.35,
        stepIndex: 0,
        onComplete: typeof onComplete === 'function' ? onComplete : null
      };
      return true;
    }

    applyCryptoShuffleToRacers() {
      const shuffled = cryptoShuffle(this.racers);
      const { yMin, yMax } = this.getLaneYLimits();
      const usableH = Math.max(40, yMax - yMin);
      const count = shuffled.length;

      for (let i = 0; i < count; i++) {
        const r = shuffled[i];
        r.rowNorm = count > 1 ? i / (count - 1) : 0.5;
        r.baseY = clamp(yMin + r.rowNorm * usableH, yMin, yMax);
        r.y = r.baseY;
        r.x = WORLD_START_X;
      }
      this.racers = shuffled;
    }

    resetCameraToStart() {
      // Position Start Line around ~24% from left (min 276px) so the 236px Card Stack
      // at stackX = startX - 248 sits cleanly inside the left quarter, leaving >74% open right stage!
      const desiredStartScreenX = Math.max(276, Math.round(this.viewW * 0.24));
      this.camX = WORLD_START_X + (this.viewW * 0.5 - desiredStartScreenX);
      this.camY = this.viewH * 0.50;
      this.camZoom = this.themeKey === 'f1' ? 0.94 : 1.0;
    }

    clampCamY(targetY, zoom) {
      if (this.themeKey === 'f1') return targetY;
      const H = this.viewH;
      const minY = H / (2 * Math.max(1, zoom));
      const maxY = H * 1.05 - minY;
      if (minY >= maxY) return H * 0.50;
      return clamp(targetY, minY, maxY);
    }

    // =========================================================================
    // START 100% REAL-TIME RANDOM RACE (ZERO PRE-SELECTION!)
    // =========================================================================
    startRace(eligibleEmployees, winCount, prize) {
      if (this.state === 'countdown' || this.state === 'racing' || this.state === 'finishing' || this.isShuffling()) {
        return false;
      }
      if (!eligibleEmployees || eligibleEmployees.length === 0) return false;

      this.targetWinCount = Math.min(winCount, eligibleEmployees.length);
      this.setActivePrize(prize);

      // Keep current shuffled stack visible during 3-2-1 countdown if same eligible set
      const idSet = new Set(eligibleEmployees.map((e) => String(e.empId).toUpperCase()));
      const sameRoster =
        this.racers.length === eligibleEmployees.length &&
        this.racers.every((r) => idSet.has(String(r.emp.empId).toUpperCase()));
      if (!sameRoster) {
        this.loadEligibleRoster(eligibleEmployees);
      }

      const baseSpeed = WORLD_RACE_LEN / this.durationSec;

      // Initialize EVERY single racer identically at x = WORLD_START_X (offset = 0)
      // with purely independent crypto.getRandomValues() initial speeds!
      for (let i = 0; i < this.racers.length; i++) {
        const r = this.racers[i];
        r.x = WORLD_START_X;
        r.y = r.baseY;
        r.vx = baseSpeed * (0.45 + cryptoRandomFloat() * 0.25);
        r.targetVx = baseSpeed * (0.76 + cryptoRandomFloat() * 0.50);
        r.decisionTimer = 0.20 + cryptoRandomFloat() * 0.45;
        r.activeEvent = null;
        r.finished = false;
        r.finishTime = Infinity;
      }

      this.finishedWinners = [];
      this.state = 'countdown';
      this.countdownTotal = 2.5;
      this.countdownTimer = 2.5; // Exact 2.5s rev-up countdown syncing GO! with EDM beat drop!
      this.lastCountdownDigit = -1;
      this.raceElapsed = 0;
      this.realElapsed = 0;
      this.photoFinishActive = false;
      this.photoFinishTriggered = false;
      this.finishTriggered = false;
      this.firstFinishRealTime = 0;
      this.finishFlash = 0;
      this.postFinishTimer = 0;
      this.confetti = [];
      this.dustParticles = [];

      // Launch bgm_race.mp3 immediately at t=0.0s (synchronously inside user click/Space gesture!)
      this.audio.startRaceIntroBgm();

      if (this.callbacks.onStateChange) {
        this.callbacks.onStateChange('countdown');
      }
      return true;
    }

    spawnFinishConfetti(originX, originY, count = 175) {
      const colors = ['#fde047', '#f59e0b', '#ef4444', '#10b981', '#38bdf8', '#ffffff'];
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI * 0.85 + Math.random() * Math.PI * 1.7;
        const speed = 130 + Math.random() * 480;
        this.confetti.push({
          x: originX + (Math.random() - 0.5) * 60,
          y: originY + (Math.random() - 0.5) * 110,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 170,
          size: 5 + Math.random() * 6.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          color: colors[i % colors.length],
          life: 1.0
        });
      }
    }

    // =========================================================================
    // MAIN 60FPS UPDATE & RENDER LOOP
    // =========================================================================
    loop(now) {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      this.update(rawDt, now);
      this.render(now);

      requestAnimationFrame(this.loop);
    }

    update(dt, now) {
      for (let i = this.confetti.length - 1; i >= 0; i--) {
        const p = this.confetti[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 450 * dt;
        p.vx *= 0.99;
        p.rot += p.vrot * dt;
        p.life -= dt * 0.34;
        if (p.life <= 0) this.confetti.splice(i, 1);
      }

      for (let i = this.dustParticles.length - 1; i >= 0; i--) {
        const d = this.dustParticles[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.size += d.grow * dt;
        d.life -= dt * d.decay;
        if (d.life <= 0) this.dustParticles.splice(i, 1);
      }

      if (this.shakeMag > 0) {
        this.shakeMag = Math.max(0, this.shakeMag - dt * 28);
      }
      if (this.finishFlash > 0) {
        this.finishFlash = Math.max(0, this.finishFlash - dt * 0.9);
      }

      // IDLE: drive ~350ms shuffle card-riffle animation if active
      if (this.state === 'idle') {
        if (this.shuffleAnim && this.shuffleAnim.active) {
          this.shuffleAnim.elapsed += dt;
          const step = Math.floor((this.shuffleAnim.elapsed / this.shuffleAnim.duration) * 3);
          if (step > this.shuffleAnim.stepIndex && step < 3) {
            this.shuffleAnim.stepIndex = step;
            this.applyCryptoShuffleToRacers();
          }
          if (this.shuffleAnim.elapsed >= this.shuffleAnim.duration) {
            this.applyCryptoShuffleToRacers();
            const cb = this.shuffleAnim.onComplete;
            this.shuffleAnim = null;
            if (cb) cb();
          }
        }
        return;
      }

      // COUNTDOWN 3 - 2 - 1 - GO! (Exact 2.50s total -> 0.833s per digit, GO! at exact 2.50s beat drop!)
      if (this.state === 'countdown') {
        this.countdownTimer -= dt;
        const total = this.countdownTotal || 2.5;
        const digit = Math.min(3, Math.max(1, Math.ceil((this.countdownTimer / total) * 3)));
        if (this.countdownTimer > 0 && digit !== this.lastCountdownDigit) {
          this.lastCountdownDigit = digit;
          this.audio.playCountdown(digit);
          if (this.callbacks.onCountdown) {
            this.callbacks.onCountdown(digit);
          }
        }
        if (this.countdownTimer <= 0) {
          this.state = 'racing';
          this.audio.playCountdown(0);
          if (this.callbacks.onCountdown) {
            this.callbacks.onCountdown(0);
          }
          if (this.callbacks.onStateChange) {
            this.callbacks.onStateChange('racing');
          }
          this.audio.startRaceDrums(() => {
            const leadX = this.racers.reduce((m, r) => (r.x > m ? r.x : m), WORLD_START_X);
            return clamp((leadX - WORLD_START_X) / WORLD_RACE_LEN, 0, 1);
          });
        }
        return;
      }

      // =======================================================================
      // 100% REAL-TIME RANDOM RACING PHYSICS & PHOTO FINISH
      // =======================================================================
      if (this.state === 'racing' || this.state === 'finishing') {
        // Compute timeScale: slow-mo (~0.24x) during Photo Finish approach, brief glory slow-mo
        // right on #1 touch, then normal speed if waiting for remaining multi-slot winners!
        let timeScale = 1.0;
        if (this.photoFinishActive && !this.finishTriggered) {
          timeScale = 0.24;
        } else if (this.finishTriggered) {
          const sinceFirst = this.realElapsed - this.firstFinishRealTime;
          if (this.finishedWinners.length < this.targetWinCount && sinceFirst > 0.65) {
            timeScale = 1.0; // Let real-time winners #2..#N finish briskly
          } else {
            timeScale = 0.42;
          }
        }

        const simDt = dt * timeScale;
        this.raceElapsed += simDt;
        this.realElapsed += dt;

        const baseSpeed = WORLD_RACE_LEN / this.durationSec;
        const theme = ThemeRenderer.getTheme(this.themeKey);
        const { trackTop, trackBottom } = this.getTrackBounds();
        const { yMin, yMax } = this.getLaneYLimits();

        // Find current instantaneous leader X (strictly position-based, blind to STT/order!)
        let prevLeaderX = WORLD_START_X;
        for (let i = 0; i < this.racers.length; i++) {
          if (this.racers[i].x > prevLeaderX) prevLeaderX = this.racers[i].x;
        }
        const prevLeaderPct = clamp((prevLeaderX - WORLD_START_X) / WORLD_RACE_LEN, 0, 1);

        // Fair Pack Compression weight: ACTIVE in 0%-75%, COMPLETELY OFF in 75%-100%!
        const compressionWeight =
          prevLeaderPct >= 0.75
            ? 0
            : prevLeaderPct <= 0.65
              ? 1.0
              : smoothstep(0.75, 0.65, prevLeaderPct);

        // Gentle global pace regulator ONLY during 0%-72% so the clock (07:59:40 -> 08:00:00) stays tight
        let paceFactor = 1.0;
        if (prevLeaderPct < 0.72 && this.raceElapsed > 1.2) {
          const expectedPct = clamp(this.raceElapsed / this.durationSec, 0.04, 0.75);
          paceFactor = clamp(expectedPct / Math.max(0.04, prevLeaderPct), 0.88, 1.14);
        }

        let leaderX = WORLD_START_X;
        let leaderRacer = this.racers[0];
        const frameCrossers = [];

        for (let i = 0; i < this.racers.length; i++) {
          const r = this.racers[i];

          // 1. Independent Real-Time Speed Decision every 0.35s - 0.70s via crypto.getRandomValues()
          r.decisionTimer -= simDt;
          if (r.decisionTimer <= 0) {
            r.decisionTimer = 0.35 + cryptoRandomFloat() * 0.35;
            const roll = cryptoRandomFloat();
            // Wide organic speed variance + occasional pure-random sprint burst
            const speedMult = roll > 0.91
              ? 1.24 + cryptoRandomFloat() * 0.22
              : 0.72 + cryptoRandomFloat() * 0.54;
            r.targetVx = baseSpeed * speedMult;

            // Real-time random Buff / Debuff event (genuinely alters speed!)
            if (!r.activeEvent && !r.finished && prevLeaderPct > 0.12 && prevLeaderPct < 0.90) {
              const evRoll = cryptoRandomFloat();
              if (evRoll < 0.015) {
                const b = theme.buffs[Math.floor(cryptoRandomFloat() * theme.buffs.length)];
                r.activeEvent = {
                  icon: b.icon,
                  label: b.label,
                  positive: true,
                  speedMult: 1.28,
                  remaining: 1.35
                };
                if (prevLeaderX - r.x < 350) this.audio.playBuff(true);
              } else if (evRoll < 0.025) {
                const d = theme.debuffs[Math.floor(cryptoRandomFloat() * theme.debuffs.length)];
                r.activeEvent = {
                  icon: d.icon,
                  label: d.label,
                  positive: false,
                  speedMult: 0.66,
                  remaining: 1.0
                };
                if (prevLeaderX - r.x < 350) this.audio.playBuff(false);
              }
            }
          }

          // 2. Tick active Buff/Debuff
          let eventMult = 1.0;
          if (r.activeEvent) {
            r.activeEvent.remaining -= simDt;
            if (r.activeEvent.remaining <= 0) {
              r.activeEvent = null;
            } else {
              eventMult = r.activeEvent.speedMult;
            }
          }

          // 3. Fair Position-Only Pack Compression (0%-75% ONLY; 0 in final 25%!)
          let compMult = 1.0;
          if (compressionWeight > 0) {
            const gap = Math.max(0, prevLeaderX - r.x);
            if (gap < 85) {
              // Slight fair aerodynamic drag on momentary front-runners so Top 1-5 constantly swaps!
              compMult = 1.0 - 0.13 * compressionWeight * (1 - gap / 85);
            } else {
              // Fair draft catch-up for trailing pack purely proportional to instantaneous gap
              compMult = 1.0 + Math.min(0.32, gap / 1350) * compressionWeight;
            }
          }

          // 4. Integrate velocity & position smoothly
          const desiredVx = r.targetVx * eventMult * compMult * paceFactor;
          r.vx = lerp(r.vx, desiredVx, 1 - Math.exp(-simDt * 4.5));
          const prevX = r.x;
          r.x += r.vx * simDt;

          // 5. Real-time Finish Line Crossing Detection (100% authentic finish order!)
          if (!r.finished && r.x >= WORLD_FINISH_X) {
            r.finished = true;
            const overshoot = r.x - WORLD_FINISH_X;
            r.finishTime = this.raceElapsed - overshoot / Math.max(1, r.vx);
            frameCrossers.push(r);
          }

          // 6. Velocity-driven 6-frame sprite cycle FPS
          let fps = clamp((r.vx / Math.max(1, baseSpeed)) * 11, 7.0, 15.0);
          if (r.activeEvent) {
            fps = r.activeEvent.positive ? 16.5 : 4.5;
          }
          r.animFrame = (r.animFrame + simDt * fps) % 6;

          // Subtle organic lane sway clamped strictly inside road bounds
          r.y = clamp(r.baseY + Math.sin(this.raceElapsed * 1.4 + r.phaseOffset) * 3.5, yMin, yMax);

          // Footstep dust / golden sparkle particles
          if (this.themeKey !== 'f1' && this.dustParticles.length < 220 && r.vx > 180) {
            const isBoost = !!(r.activeEvent && r.activeEvent.positive);
            const spawnChance = isBoost ? 0.22 : 0.045;
            if (Math.random() < spawnChance && Math.abs(r.x - this.camX) < this.viewW * 0.72) {
              this.dustParticles.push({
                x: r.x - 10 + (Math.random() - 0.5) * 8,
                y: r.y - 2 + (Math.random() - 0.5) * 4,
                vx: -40 - Math.random() * 55,
                vy: -8 - Math.random() * 18,
                size: isBoost ? 3 + Math.random() * 2.5 : 3.5 + Math.random() * 3.5,
                grow: isBoost ? 1.5 : 7.0,
                life: 1.0,
                decay: isBoost ? 2.4 : 2.2,
                sparkle: isBoost || Math.random() < 0.25
              });
            }
          }

          if (r.x > leaderX) {
            leaderX = r.x;
            leaderRacer = r;
          }
        }

        // Record any racers who crossed WORLD_FINISH_X this frame in exact sub-frame finishTime order!
        if (frameCrossers.length > 0) {
          frameCrossers.sort((a, b) => a.finishTime - b.finishTime);
          for (let i = 0; i < frameCrossers.length; i++) {
            if (this.finishedWinners.length < this.targetWinCount) {
              this.finishedWinners.push(frameCrossers[i].emp);
            }
          }
        }

        const leaderPct = clamp((leaderX - WORLD_START_X) / WORLD_RACE_LEN, 0, 1);

        // Trigger PHOTO FINISH when real-time #1 leader enters final ~520 units!
        if (!this.photoFinishTriggered && leaderX >= WORLD_FINISH_X - 520) {
          this.photoFinishTriggered = true;
          this.photoFinishActive = true;
          this.audio.playPhotoFinishTrigger();
          if (this.callbacks.onPhotoFinish) {
            this.callbacks.onPhotoFinish(true);
          }
        }

        // Exact Finish Impact when real-time #1 Winner touches WORLD_FINISH_X!
        if (!this.finishTriggered && this.finishedWinners.length >= 1) {
          this.finishTriggered = true;
          this.firstFinishRealTime = this.realElapsed;
          this.finishFlash = 1.0;
          this.shakeMag = 10;
          this.audio.playFinishImpact(this.themeKey);
          this.spawnFinishConfetti(WORLD_FINISH_X + 20, leaderRacer ? leaderRacer.y - 30 : trackTop + 80, 185);
          if (this.callbacks.onFinishImpact) {
            this.callbacks.onFinishImpact(this.finishedWinners);
          }
        }

        // Enter 'finishing' hold once exact targetWinCount real-time winners have crossed!
        if (this.state === 'racing' && this.finishedWinners.length >= this.targetWinCount) {
          this.state = 'finishing';
          this.postFinishTimer = 0;
        }

        // =====================================================================
        // DYNAMIC 3-PHASE CAMERA
        // =====================================================================
        const trackCenterY = (trackTop + trackBottom) * 0.50;
        const is25D = this.themeKey !== 'f1';

        let targetZoom = is25D ? 1.0 : 0.88;
        let targetCamX = leaderX + 220;
        let targetCamY = is25D ? this.viewH * 0.50 : trackCenterY;

        if (leaderPct < 0.25) {
          const k = smoothstep(0.0, 0.25, leaderPct);
          const desiredStartScreenX = Math.max(276, Math.round(this.viewW * 0.24));
          const startCamX = WORLD_START_X + (this.viewW * 0.5 - desiredStartScreenX);
          targetZoom = is25D ? lerp(1.0, 1.12, k) : lerp(0.94, 1.12, k);
          targetCamX = lerp(startCamX, leaderX + 120, k);
          targetCamY = is25D ? lerp(this.viewH * 0.50, this.viewH * 0.525, k) : trackCenterY;
        } else if (!this.photoFinishActive) {
          const k = smoothstep(0.25, 0.72, leaderPct);
          targetZoom = is25D ? lerp(1.12, 1.24, k) : lerp(1.14, 1.36, k);
          targetCamX = leaderX - 90;
          targetCamY = is25D ? lerp(this.viewH * 0.525, this.viewH * 0.555, k) : trackCenterY;
        } else {
          targetZoom = this.finishTriggered ? 1.80 : 1.88;
          targetCamX = lerp(leaderX, WORLD_FINISH_X + 85, this.finishTriggered ? 0.62 : 0.44);
          const focusY = leaderRacer ? leaderRacer.y - 36 : trackCenterY;
          targetCamY = is25D ? lerp(this.viewH * 0.58, focusY, 0.65) : lerp(trackCenterY, focusY, 0.55);
        }

        const camSmooth = 1 - Math.exp(-dt * (this.photoFinishActive ? 5.2 : 4.2));
        this.camZoom = lerp(this.camZoom, targetZoom, camSmooth);
        this.camX = lerp(this.camX, targetCamX, camSmooth);
        this.camY = this.clampCamY(lerp(this.camY, targetCamY, camSmooth), this.camZoom);

        if (this.callbacks.onProgress) {
          this.callbacks.onProgress({
            elapsedSec: this.raceElapsed,
            totalSec: this.durationSec,
            leaderPct,
            finished: this.finishTriggered
          });
        }

        if (now - this.lastLeaderboardUpdate > 110) {
          this.lastLeaderboardUpdate = now;
          if (this.callbacks.onLeaderboard) {
            this.callbacks.onLeaderboard(this.getTopRacers(5));
          }
        }

        if (this.state === 'finishing') {
          this.postFinishTimer += dt;
          if (this.postFinishTimer >= 1.55) {
            this.state = 'complete';
            if (this.callbacks.onPhotoFinish) this.callbacks.onPhotoFinish(false);
            if (this.callbacks.onComplete) {
              this.callbacks.onComplete(this.finishedWinners.slice(0, this.targetWinCount));
            }
          }
        }
      }
    }

    getTopRacers(n) {
      const sorted = this.racers.slice().sort((a, b) => {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.x - a.x;
      });
      return sorted.slice(0, n);
    }

    // =========================================================================
    // RENDER PIPELINE (60FPS CANVAS)
    // =========================================================================
    render(now) {
      const ctx = this.ctx;
      const W = this.viewW;
      const H = this.viewH;
      const { trackTop, trackBottom } = this.getTrackBounds();

      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, W, H);

      const shakeX = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;
      const shakeY = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag : 0;
      const camPct = clamp((this.camX - WORLD_START_X) / WORLD_RACE_LEN, 0, 1);

      // 1. Draw 2.5D Real-Image Parallax Backdrop
      const hasBackdrop = ThemeRenderer.drawParallaxBackdrop(
        ctx,
        {
          W,
          H,
          camPct,
          camX: this.camX,
          startX: WORLD_START_X,
          trackTop,
          camY: this.camY,
          camZoom: this.camZoom,
          shakeX,
          shakeY,
          now
        },
        this.themeKey
      );

      // 2. Apply World Camera Transform
      ctx.save();
      ctx.translate(W * 0.5 + shakeX, H * 0.50 + shakeY);
      ctx.scale(this.camZoom, this.camZoom);
      ctx.translate(-this.camX, -this.camY);

      const halfWorldW = (W / this.camZoom) * 0.62;
      const halfWorldH = (H / this.camZoom) * 0.72;
      const worldInfo = {
        startX: WORLD_START_X,
        finishX: WORLD_FINISH_X,
        trackTop,
        trackBottom,
        viewLeft: this.camX - halfWorldW,
        viewRight: this.camX + halfWorldW,
        worldTop: Math.min(0, this.camY - halfWorldH - 220),
        worldBottom: Math.max(H, this.camY + halfWorldH + 220),
        finishTriggered: this.finishTriggered,
        finishFlash: this.finishFlash,
        activePrize: this.activePrize,
        prizeImageEl: this.prizeImageEl,
        now
      };

      // 3. Draw World Track, Start Line, Milestones, Finish Line & Prize Podium
      ThemeRenderer.drawWorld(ctx, worldInfo, this.themeKey, hasBackdrop);

      // 4. Rank leaders for spotlight & live AABB name tags
      const ranked = this.racers.slice().sort((a, b) => {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.x - a.x;
      });
      const rankMap = new Map();
      for (let i = 0; i < Math.min(20, ranked.length); i++) {
        rankMap.set(ranked[i], i + 1);
      }
      const topLeader = ranked[0] || null;

      // 5. IDLE & COUNTDOWN -> V8.1 Duck-Race Perspective Card Stack + Layered Runner Column
      //    RACING & FINISHING -> All 180+ runners sprinting in real-time + AABB Name Tags!
      const isIdleOrCountdown = this.state === 'idle' || this.state === 'countdown';
      if (isIdleOrCountdown) {
        this.drawIdlePerspectiveCardStack(ctx, trackTop, trackBottom, now);
      } else {
        const visibleLeft = worldInfo.viewLeft - 140;
        const visibleRight = worldInfo.viewRight + 140;
        const visibleRacers = [];
        for (let i = 0; i < this.racers.length; i++) {
          const r = this.racers[i];
          if (r.x >= visibleLeft && r.x <= visibleRight) {
            visibleRacers.push(r);
          }
        }
        visibleRacers.sort((a, b) => a.y - b.y);

        const isFinal25 =
          (this.state === 'racing' || this.state === 'finishing') &&
          topLeader &&
          (topLeader.x - WORLD_START_X) / WORLD_RACE_LEN >= 0.75;

        // Footstep dust & golden sparkles
        if (this.dustParticles.length > 0) {
          ctx.save();
          for (let i = 0; i < this.dustParticles.length; i++) {
            const d = this.dustParticles[i];
            const alpha = clamp(d.life, 0, 1) * (d.sparkle ? 0.78 : 0.42);
            ctx.fillStyle = d.sparkle
              ? `rgba(254, 240, 138, ${alpha})`
              : `rgba(241, 245, 249, ${alpha})`;
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Draw all visible racers
        for (let i = 0; i < visibleRacers.length; i++) {
          const r = visibleRacers[i];
          const rank = rankMap.get(r) || 999;
          const isNitro =
            (r.activeEvent && r.activeEvent.positive) ||
            (isFinal25 && rank <= 10);

          if (this.themeKey === 'f1') {
            ThemeRenderer.drawF1Car(ctx, r, r.x, r.y, 0.95, now, isNitro);
          } else {
            this.draw2DRunner(ctx, r, trackTop, trackBottom, now, isNitro);
          }
        }

        // Draw AABB Collision-Free Name Tags FIRST, then max 3 Non-Overlapping Buff/Debuff Popups
        const placedBoxes = [];
        const maxTags = Math.min(18, ranked.length);

        for (let i = 0; i < maxTags; i++) {
          const r = ranked[i];
          if (r.x < visibleLeft || r.x > visibleRight) continue;
          this.drawNameTagIfClear(ctx, r, i + 1, trackTop, trackBottom, placedBoxes);
        }

        let drawnBuffs = 0;
        const maxBuffs = 3;
        for (let i = 0; i < Math.min(30, ranked.length) && drawnBuffs < maxBuffs; i++) {
          const r = ranked[i];
          if (!r.activeEvent) continue;
          if (r.x < visibleLeft || r.x > visibleRight) continue;
          if (this.drawEventCalloutIfClear(ctx, r, trackTop, trackBottom, placedBoxes)) {
            drawnBuffs++;
          }
        }
      }

      // Confetti in world space
      for (let i = 0; i < this.confetti.length; i++) {
        const p = this.confetti[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = clamp(p.life, 0, 1);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }

      ctx.restore(); // End World Camera Transform

      // Photo Finish Spotlight Overlay (Screen Space)
      if (this.photoFinishActive && topLeader) {
        this.drawPhotoFinishSpotlight(ctx, W, H, topLeader, shakeX, shakeY);
      }

      ctx.restore();
    }

    // =========================================================================
    // PAINTER'S ALGORITHM IDLE & COUNTDOWN LINEUP (Duck-Race Authentic!)
    // - Spreads ALL N eligible participants evenly from yStart = trackTop + 45
    //   to yEnd = trackBottom - 25 along x = startX - 55 (±3px organic jitter)
    // - Single top-to-bottom loop (i = 0 -> N-1): draws Runner i + Runner i's
    //   compact centered name tag (174x20px + ▼ pointer) directly above their head
    // - Highlights 12-15 evenly spaced tags on top Z-index along the exact same
    //   center axis (startX - 55) so names stay readable inside the dense 170-card cascade
    // - Bottom-most Lead Runner (i = N-1) drawn LAST: 100% unobstructed full body
    //   + crisp STT badge + their own centered name tag + ▼ right above their head!
    // =========================================================================
    drawIdlePerspectiveCardStack(ctx, trackTop, trackBottom, now) {
      const count = this.racers.length;
      if (count === 0) return;

      const cardW = 174; // Compact 165-185px width (fits STT + ID + Name, never covers START text!)
      const cardH = 20;
      const sttW = 30;
      const radius = 4;
      const baseAxisX = WORLD_START_X - 55;

      // Vibrant fresh border palette: Blue, Red, Green, Orange, Gold
      const vibrantBorders = ['#2563eb', '#dc2626', '#16a34a', '#ea580c', '#eab308'];

      // Shuffle riffle motion (~350ms)
      const isShuffling = !!(this.shuffleAnim && this.shuffleAnim.active);
      const shufT = isShuffling ? this.shuffleAnim.elapsed / this.shuffleAnim.duration : 0;
      const shufAmp = isShuffling ? Math.sin(shufT * Math.PI) : 0;

      // Vertical runway bounds: yStart = trackTop + 45 -> yEnd = trackBottom - 25
      const yStart = trackTop + 45;
      const yEnd = Math.max(yStart + 80, trackBottom - 25);
      const totalSpanY = Math.max(1, yEnd - yStart);

      // Helper to draw 1 compact centered name tag with downward pointer triangle ▼
      const drawAttachedTag = (r, idx, centerX, tagTopY, borderCol, isHero) => {
        const cx = centerX - cardW * 0.5;
        const cy = tagTopY;

        if (isHero) {
          ctx.shadowColor = 'rgba(15, 23, 42, 0.26)';
          ctx.shadowBlur = 4;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 1.5;
        } else {
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;
        }

        // Main white rounded card body
        roundRect(ctx, cx, cy, cardW, cardH, radius);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        // Left #111827 black STT cell (30px wide)
        ctx.save();
        roundRect(ctx, cx, cy, cardW, cardH, radius);
        ctx.clip();
        ctx.fillStyle = '#111827';
        ctx.fillRect(cx, cy, sttW, cardH);
        ctx.restore();

        // Crisp vibrant border around card
        roundRect(ctx, cx, cy, cardW, cardH, radius);
        ctx.lineWidth = isHero ? 1.5 : 1.1;
        ctx.strokeStyle = borderCol;
        ctx.stroke();

        // Crisp downward pointer triangle ▼ centered at bottom edge pointing at runner's head
        const triY = cy + cardH - 0.5;
        ctx.beginPath();
        ctx.moveTo(centerX - 5, triY);
        ctx.lineTo(centerX + 5, triY);
        ctx.lineTo(centerX, triY + 6);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(centerX - 5, triY + 0.5);
        ctx.lineTo(centerX, triY + 6);
        ctx.lineTo(centerX + 5, triY + 0.5);
        ctx.lineWidth = isHero ? 1.5 : 1.1;
        ctx.strokeStyle = borderCol;
        ctx.stroke();

        // Bold white STT + autoFitText full ID & Name (drawn on all hero cards + periodic cards for 60fps)
        if (isHero || count <= 40 || idx % 6 === 0) {
          const sttStr = String(r.emp.stt || (idx + 1));
          ctx.fillStyle = '#ffffff';
          ctx.font = sttStr.length >= 3 ? '800 9.5px "Segoe UI", sans-serif' : '800 10.5px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(sttStr, cx + sttW * 0.5, cy + cardH * 0.52);

          const fullLabel = `${r.emp.empId} ${r.emp.fullName}`;
          autoFitText(ctx, fullLabel, cardW - sttW - 10, 11.0, 7.5, 0.5);
          ctx.fillStyle = '#0f172a';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(fullLabel, cx + sttW + 5, cy + cardH * 0.52);
        }
      };

      // Precompute exact (x, y, charHeight, tagTopY) for every participant i = 0 .. count - 1
      const slots = new Array(count);
      for (let i = 0; i < count; i++) {
        const t = count > 1 ? i / (count - 1) : 1;
        const y = yStart + t * totalSpanY;
        const jitterX = i === count - 1 ? 0 : (((i * 29 + 11) % 7) - 3); // ±3px organic alignment
        const riffleX = isShuffling ? Math.sin(shufT * Math.PI * 6 + i * 0.42) * 14 * shufAmp : 0;
        const x = baseAxisX + jitterX + riffleX;
        const charHeight = lerp(70, 85, t);
        const pScale = charHeight / 82;
        // Card bottom sits 12px above runner's head, with the 6px ▼ pointer tip hovering 6px above hair!
        const tagTopY = y - charHeight - cardH - 12;
        slots[i] = { x, y, charHeight, pScale, tagTopY };
      }

      ctx.save();

      // -----------------------------------------------------------------------
      // PASS 1: TRUE PAINTER'S ALGORITHM (i = 0 -> count - 2, Top to Bottom!)
      // Each participant draws their body FIRST, then their own centered tag + ▼ above head!
      // -----------------------------------------------------------------------
      for (let i = 0; i < count - 1; i++) {
        const r = this.racers[i];
        const s = slots[i];
        const borderCol = vibrantBorders[i % vibrantBorders.length];

        // Step A: Draw Runner i at (x, y)
        if (this.themeKey === 'f1') {
          ThemeRenderer.drawF1Car(ctx, r, s.x, s.y - 10, s.pScale * 0.85, now, false);
        } else {
          const savedX = r.x;
          const savedY = r.y;
          r.x = s.x;
          r.y = s.y;
          this.draw2DRunner(ctx, r, trackTop, trackBottom, now, false, s.pScale);
          r.x = savedX;
          r.y = savedY;
        }

        // Step B: Draw Runner i's own centered name tag + ▼ directly above their head
        const tagY = this.themeKey === 'f1' ? s.y - 44 : s.tagTopY;
        drawAttachedTag(r, i, s.x, tagY, borderCol, false);
      }

      // -----------------------------------------------------------------------
      // PASS 2: HIGHLIGHT 12-15 EVENLY SPACED READABLE HERO TAGS ALONG EXACT SAME AXIS
      // Keeps 12-15 sharp names readable inside the dense 170-card cascade (each with ▼!)
      // Stops strictly above the lead runner's tag so Lead Runner stays 100% clear!
      // -----------------------------------------------------------------------
      const leadSlot = slots[count - 1];
      const leadTagY = this.themeKey === 'f1' ? leadSlot.y - 44 : leadSlot.tagTopY;
      const topTagY = this.themeKey === 'f1' ? slots[0].y - 44 : slots[0].tagTopY;
      const heroSpanY = Math.max(0, (leadTagY - 25) - topTagY);
      const maxHeroes = Math.min(14, Math.max(1, Math.floor(heroSpanY / 24) + 1));

      if (count > 2 && heroSpanY >= 24) {
        for (let h = 0; h < maxHeroes; h++) {
          const frac = maxHeroes > 1 ? h / maxHeroes : 0;
          const targetIdx = clamp(Math.round(frac * (count - 2)), 0, count - 2);
          const r = this.racers[targetIdx];
          const s = slots[targetIdx];
          const tagY = this.themeKey === 'f1' ? s.y - 44 : s.tagTopY;
          if (tagY + cardH + 6 >= leadTagY) continue;
          const borderCol = vibrantBorders[h % vibrantBorders.length];
          drawAttachedTag(r, targetIdx, s.x, tagY, borderCol, true);
        }
      }

      // -----------------------------------------------------------------------
      // PASS 3: BOTTOM-MOST LEAD RUNNER (i = count - 1) DRAWN LAST!
      // 100% full body unobstructed + crisp STT chest/leg badge + own centered tag + ▼!
      // -----------------------------------------------------------------------
      const leadRacer = this.racers[count - 1];
      const borderColLead = vibrantBorders[(count - 1) % vibrantBorders.length];

      // Step A: Full Lead Runner Body
      if (this.themeKey === 'f1') {
        ThemeRenderer.drawF1Car(ctx, leadRacer, leadSlot.x, leadSlot.y - 10, leadSlot.pScale * 0.88, now, false);
      } else {
        const savedX = leadRacer.x;
        const savedY = leadRacer.y;
        leadRacer.x = leadSlot.x;
        leadRacer.y = leadSlot.y;
        this.draw2DRunner(ctx, leadRacer, trackTop, trackBottom, now, false, leadSlot.pScale);
        leadRacer.x = savedX;
        leadRacer.y = savedY;
      }

      // Compact STT badge right on front chest/legs of the Lead Runner
      const leadStt = String(leadRacer.emp.stt || count);
      const badgeY = this.themeKey === 'f1' ? leadSlot.y - 12 : leadSlot.y - 34;
      const badgeW = Math.max(24, leadStt.length * 7.5 + 12);
      const badgeH = 19;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
      ctx.shadowBlur = 4;
      roundRect(ctx, leadSlot.x - badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#111827';
      ctx.stroke();

      ctx.fillStyle = '#111827';
      ctx.font = '900 11.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(leadStt, leadSlot.x, badgeY + 0.5);
      ctx.restore();

      // Step B: Lead Runner's OWN centered Name Tag + ▼ right above their head!
      drawAttachedTag(leadRacer, count - 1, leadSlot.x, leadTagY, borderColLead, true);

      ctx.restore();
    }

    // Draw 2D Runner using strict gender-matched 6-frame Sprite Sheet + 2.5D depth scaling
    draw2DRunner(ctx, r, trackTop, trackBottom, now, isBoosting, scaleOverride = null) {
      const sprite = r.emp.gender === 'female' ? this.femaleSprite : this.maleSprite;
      const isRunning = this.state === 'racing' || this.state === 'finishing';
      const isDebuffed = r.activeEvent && !r.activeEvent.positive;

      const depthNorm = clamp((r.y - trackTop) / Math.max(1, trackBottom - trackTop), 0, 1);
      const depthScale = scaleOverride !== null ? scaleOverride : lerp(0.82, 1.14, depthNorm);

      let frameIdx = 0;
      if (sprite.isSheet) {
        frameIdx = isRunning ? (Math.floor(r.animFrame) % sprite.frameCount) : 1;
      }

      const baseH = 82 * depthScale;
      const drawW = sprite.frameH ? (baseH * sprite.frameW) / sprite.frameH : baseH;
      const drawH = baseH;

      const forwardLean = isRunning
        ? (isDebuffed ? -0.07 + Math.sin(now * 0.03) * 0.07 : isBoosting ? 0.09 : 0.02)
        : 0;
      const microBob = sprite.isSheet ? 0 : (isRunning ? Math.abs(Math.sin(r.animFrame * 1.4)) * 5 : 0);

      ctx.save();
      ctx.translate(r.x, r.y);

      ctx.fillStyle = this.themeKey === 'clockout' ? 'rgba(18, 4, 8, 0.45)' : 'rgba(11, 27, 58, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 1, 22 * depthScale, 6 * depthScale, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isRunning && isBoosting) {
        ctx.save();
        for (let s = 0; s < 3; s++) {
          const sy = (-20 - s * 16) * depthScale;
          const slen = (28 + ((now * 0.25 + s * 19 + r.phaseOffset * 14) % 28)) * depthScale;
          const grad = ctx.createLinearGradient(-16 * depthScale, sy, -16 * depthScale - slen, sy);
          grad.addColorStop(0, 'rgba(253, 224, 71, 0.88)');
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2.5 * depthScale;
          ctx.beginPath();
          ctx.moveTo(-16 * depthScale, sy);
          ctx.lineTo(-16 * depthScale - slen, sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.translate(0, -microBob);
      ctx.rotate(forwardLean);
      ctx.drawImage(
        sprite.img,
        frameIdx * sprite.frameW,
        0,
        sprite.frameW,
        sprite.frameH,
        -drawW * 0.5,
        -drawH + 3,
        drawW,
        drawH
      );

      ctx.restore();
    }

    // Live Race AABB Collision-Free Name Tag (Bright colorful borders + Top 1-3 Gold/Silver/Bronze)
    drawNameTagIfClear(ctx, r, rank, trackTop, trackBottom, placedBoxes) {
      const label = `${r.emp.empId} - ${r.emp.fullName}`;
      const isTop3 = rank <= 3;

      let tagOffsetY = 26;
      if (this.themeKey !== 'f1') {
        const depthNorm = clamp((r.y - trackTop) / Math.max(1, trackBottom - trackTop), 0, 1);
        const depthScale = lerp(0.82, 1.14, depthNorm);
        tagOffsetY = 86 * depthScale + 8;
      }

      const tagY = r.y - tagOffsetY;

      ctx.save();
      ctx.font = isTop3 ? '800 11.5px "Segoe UI", sans-serif' : '700 10.5px "Segoe UI", sans-serif';
      const textW = ctx.measureText(label).width;
      const padX = isTop3 ? 22 : 10;
      const boxW = textW + padX + 10;
      const boxH = isTop3 ? 22 : 19;
      const bx = r.x - boxW / 2;
      const by = tagY - boxH / 2;

      const candidateBox = {
        x: bx - 6,
        y: by - 4,
        w: boxW + 12,
        h: boxH + 8
      };

      for (let i = 0; i < placedBoxes.length; i++) {
        if (rectsOverlap(candidateBox, placedBoxes[i])) {
          ctx.restore();
          return;
        }
      }
      placedBoxes.push(candidateBox);

      const brightBorders = ['#0284c7', '#0d9488', '#ea580c', '#4f46e5', '#059669'];
      const useLightBrightTag = !isTop3 && this.themeKey !== 'f1';
      const accentColor = brightBorders[rank % brightBorders.length];

      roundRect(ctx, bx, by, boxW, boxH, 999);
      if (isTop3) {
        ctx.fillStyle = rank === 1 ? 'rgba(11, 27, 58, 0.95)' : 'rgba(15, 32, 68, 0.92)';
      } else if (useLightBrightTag) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
      } else {
        ctx.fillStyle = 'rgba(9, 20, 44, 0.80)';
      }
      ctx.fill();

      ctx.lineWidth = rank === 1 ? 2 : useLightBrightTag ? 1.6 : 1.2;
      ctx.strokeStyle = rank === 1
        ? '#fde047'
        : rank === 2
          ? '#e2e8f0'
          : rank === 3
            ? '#f59e0b'
            : useLightBrightTag
              ? accentColor
              : 'rgba(255, 255, 255, 0.28)';
      ctx.stroke();

      if (isTop3) {
        ctx.beginPath();
        ctx.arc(bx + 11, tagY, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = rank === 1 ? '#fde047' : rank === 2 ? '#e2e8f0' : '#f59e0b';
        ctx.fill();
        ctx.fillStyle = '#09142b';
        ctx.font = '900 9.5px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(rank), bx + 11, tagY + 0.5);
      }

      ctx.fillStyle = rank === 1
        ? '#fef08a'
        : isTop3
          ? '#ffffff'
          : useLightBrightTag
            ? '#0f172a'
            : '#ffffff';
      ctx.font = isTop3 ? '800 11.5px "Segoe UI", sans-serif' : '700 10.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + (isTop3 ? 23 : 8), tagY + 0.5);

      ctx.restore();
    }

    drawEventCalloutIfClear(ctx, r, trackTop, trackBottom, placedBoxes) {
      const ev = r.activeEvent;
      let yOff = -54;
      if (this.themeKey !== 'f1') {
        const depthNorm = clamp((r.y - trackTop) / Math.max(1, trackBottom - trackTop), 0, 1);
        const depthScale = lerp(0.82, 1.14, depthNorm);
        yOff = -(86 * depthScale + 36);
      }
      const text = `${ev.icon} ${ev.label}`;

      ctx.save();
      ctx.font = '800 11px "Segoe UI", sans-serif';
      const tw = ctx.measureText(text).width;
      const bw = tw + 16;
      const bh = 21;
      const bx = r.x - bw / 2;
      const by = r.y + yOff - bh / 2;

      const candidateBox = {
        x: bx - 5,
        y: by - 4,
        w: bw + 10,
        h: bh + 8
      };

      for (let i = 0; i < placedBoxes.length; i++) {
        if (rectsOverlap(candidateBox, placedBoxes[i])) {
          ctx.restore();
          return false;
        }
      }
      placedBoxes.push(candidateBox);

      roundRect(ctx, bx, by, bw, bh, 8);
      ctx.fillStyle = ev.positive ? 'rgba(16, 185, 129, 0.94)' : 'rgba(220, 38, 38, 0.94)';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, r.x, by + bh / 2 + 0.5);
      ctx.restore();
      return true;
    }

    // Photo Finish Spotlight Overlay
    drawPhotoFinishSpotlight(ctx, W, H, leader, shakeX, shakeY) {
      const screenX = W * 0.5 + shakeX + (leader.x - this.camX) * this.camZoom;
      const screenY = H * 0.50 + shakeY + (leader.y - 36 - this.camY) * this.camZoom;
      const finishScreenX = W * 0.5 + shakeX + (WORLD_FINISH_X + 20 - this.camX) * this.camZoom;

      const focusX = lerp(screenX, finishScreenX, this.finishTriggered ? 0.45 : 0.25);
      const focusY = screenY;

      ctx.save();

      const dimGrad = ctx.createRadialGradient(focusX, focusY, 75, focusX, focusY, Math.max(W, H) * 0.65);
      dimGrad.addColorStop(0, 'rgba(4, 10, 26, 0.0)');
      dimGrad.addColorStop(0.28, 'rgba(4, 10, 26, 0.14)');
      dimGrad.addColorStop(0.62, 'rgba(4, 10, 26, 0.54)');
      dimGrad.addColorStop(1, 'rgba(2, 6, 18, 0.78)');
      ctx.fillStyle = dimGrad;
      ctx.fillRect(0, 0, W, H);

      const beamGrad = ctx.createLinearGradient(focusX, 0, focusX, focusY + 140);
      beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.28)');
      beamGrad.addColorStop(0.7, 'rgba(254, 240, 138, 0.12)');
      beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0.0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(focusX - 45, 0);
      ctx.lineTo(focusX + 45, 0);
      ctx.lineTo(focusX + 210, focusY + 160);
      ctx.lineTo(focusX - 210, focusY + 160);
      ctx.closePath();
      ctx.fill();

      if (this.finishTriggered && this.finishFlash > 0.55) {
        const flashAlpha = (this.finishFlash - 0.55) * 0.85;
        ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.restore();
    }
  }

  global.RaceEngine = RaceEngine;
})(window);

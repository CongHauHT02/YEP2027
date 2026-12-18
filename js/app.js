/* ============================================================================
   FEPV YEP 2027 — MAIN APPLICATION CONTROLLER
   Manages localStorage persistence, Prize CRUD, Excel I/O, Presentation Mode,
   Tiered Winner Celebration (Standard Grid + VIP 3D Stage & Fireworks),
   Absent Redraw flow, 2-Layer Reset Safety, and Technician Hotkeys.
   ============================================================================ */

(function () {
  'use strict';

  const STORAGE_KEY = 'fepv_yep_2027_state_v1';

  const DEFAULT_PRIZES = [
    {
      id: 'prize_kk',
      order: 1,
      name: 'Giải Khuyến Khích / 鼓励奖',
      quantity: 10,
      reward: 'Voucher mua sắm 2.000.000 VNĐ',
      imageData: '',
      isVip: false
    },
    {
      id: 'prize_3',
      order: 2,
      name: 'Giải Ba / 三等奖',
      quantity: 3,
      reward: 'Tai nghe AirPods Pro • 5.000.000 VNĐ',
      imageData: '',
      isVip: true
    },
    {
      id: 'prize_2',
      order: 3,
      name: 'Giải Nhì / 二等奖',
      quantity: 2,
      reward: 'Apple Watch Ultra 3 • 15.000.000 VNĐ',
      imageData: '',
      isVip: true
    },
    {
      id: 'prize_1',
      order: 4,
      name: 'Giải Nhất / 一等奖',
      quantity: 1,
      reward: 'MacBook Pro M4 • 35.000.000 VNĐ',
      imageData: '',
      isVip: true
    },
    {
      id: 'prize_db',
      order: 5,
      name: 'Giải Đặc Biệt / 特等奖',
      quantity: 1,
      reward: 'iPhone 17 Pro Max 1TB + 1 Chỉ Vàng',
      imageData: '',
      isVip: true
    }
  ];

  // ===========================================================================
  // FIREWORKS CANVAS OVERLAY FOR WINNER MODAL
  // ===========================================================================
  class FireworksOverlay {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.running = false;
      this.isVip = false;
      this.particles = [];
      this.rafId = null;
      this.lastSpawn = 0;
      this.loop = this.loop.bind(this);
    }

    start(isVip) {
      this.isVip = !!isVip;
      this.running = true;
      this.particles = [];
      this.resize();
      this.lastSpawn = 0;
      // Launch immediate celebratory bursts
      this.spawnBurst(this.canvas.width * 0.25, this.canvas.height * 0.28);
      this.spawnBurst(this.canvas.width * 0.75, this.canvas.height * 0.28);
      if (this.isVip) {
        this.spawnBurst(this.canvas.width * 0.5, this.canvas.height * 0.2);
      }
      if (!this.rafId) {
        this.rafId = requestAnimationFrame(this.loop);
      }
    }

    stop() {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    resize() {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }

    spawnBurst(cx, cy) {
      const palettes = [
        ['#fde047', '#f59e0b', '#ffffff'],
        ['#f43f5e', '#fb7185', '#fde68a'],
        ['#38bdf8', '#818cf8', '#ffffff'],
        ['#10b981', '#6ee7b7', '#fef08a']
      ];
      const pal = palettes[Math.floor(Math.random() * palettes.length)];
      const count = this.isVip ? 72 : 40;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const speed = 1.6 + Math.random() * (this.isVip ? 6.5 : 4.2);
        this.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.011 + Math.random() * 0.012,
          size: 2 + Math.random() * 2.8,
          color: pal[i % pal.length]
        });
      }
    }

    loop(now) {
      if (!this.running) {
        this.rafId = null;
        return;
      }
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;

      // Subtle fade trails
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      const interval = this.isVip ? 620 : 1200;
      if (now - this.lastSpawn > interval) {
        this.lastSpawn = now;
        const bx = w * (0.14 + Math.random() * 0.72);
        const by = h * (0.12 + Math.random() * 0.42);
        this.spawnBurst(bx, by);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.065; // Gravity
        p.vx *= 0.985;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  // ===========================================================================
  // APP STATE & INITIALIZATION
  // ===========================================================================
  const state = {
    employees: [],
    prizes: [],
    winners: [], // { id, prizeId, prizeName, prizeReward, employee, timestamp, absent }
    selectedPrizeId: '',
    theme: 'clockin',
    soundEnabled: true,
    raceDuration: 20,
    presentationMode: false,
    redrawContext: null, // { prizeId, absentWinnerId, absentName }
    pendingPrizeImageData: ''
  };

  let audioEngine = null;
  let raceEngine = null;
  let fireworks = null;
  let confirmCallback = null;
  let confirmRequireResetKeyword = false;
  let currentModalWinnerRecords = [];

  // DOM References
  const dom = {};

  function cacheDom() {
    const ids = [
      'raceCanvas', 'prizeSelect', 'presentationPrizeSelect', 'prizeBadgeInfo',
      'statEligible', 'statWon', 'statTotal', 'historyCountBadge',
      'btnSound', 'soundIcon', 'btnPresentation', 'btnFullscreen', 'btnOpenSettings',
      'btnQuickDemo', 'btnQuickImport', 'btnQuickHistory',
      'hudPrizeThumb', 'hudPrizeTier', 'hudVipChip', 'hudRedrawChip', 'hudPrizeReward',
      'hudClockCard', 'hudClockLabel', 'hudClockValue',
      'hudLeaderboard', 'lbList', 'stageBanner', 'stageBannerSub', 'stageBannerMain',
      'stageStartOverlay', 'stageEligiblePill', 'stageEligibleText',
      'btnCenterStart', 'centerStartMain', 'centerStartSub',
      'btnCenterShuffle', 'btnCenterSettings',
      'raceProgressFill', 'raceProgressMarker', 'lblStartPoint', 'lblRaceStatus', 'lblFinishPoint',
      'btnStartRace', 'btnStartLabel', 'btnCancelRedraw', 'btnExitPresentation',
      'presentationFloat', 'pfloatSound', 'pfloatFullscreen', 'pfloatSettings', 'pfloatExit',
      'excelFileInput', 'prizeImageInput',
      'winnerModal', 'winnerModalCard', 'fireworksCanvas', 'btnCloseWinnerModal',
      'winModalTitle', 'winRewardVisual', 'winRewardName', 'winnerModalBody',
      'winnerFooterNote', 'btnWinnerViewHistory', 'btnWinnerContinue',
      'settingsModal', 'btnCloseSettings', 'tabEmpCount', 'tabPrizeCount', 'tabHistCount',
      'btnImportExcel', 'btnDownloadSample', 'btnLoadDemo180', 'empSearchInput', 'empTableBody',
      'prizeForm', 'prizeFormHeading', 'prizeIdInput', 'prizeNameInput', 'prizeQtyInput',
      'prizeOrderInput', 'prizeRewardInput', 'prizeImgPreview', 'btnPickPrizeImage',
      'btnClearPrizeImage', 'prizeVipCheck', 'btnResetPrizeForm', 'prizeCardsList',
      'btnExportExcel', 'historyFilterPrize', 'historySummaryText', 'historyTableBody',
      'raceDurationSelect', 'btnClearWinnersOnly', 'btnResetAll',
      'confirmModal', 'confirmIcon', 'confirmTitle', 'confirmMessage',
      'confirmLayer2Wrap', 'confirmKeywordInput', 'btnConfirmCancel', 'btnConfirmOk',
      'toastContainer'
    ];
    ids.forEach((id) => {
      dom[id] = document.getElementById(id);
    });
  }

  // ===========================================================================
  // LOCALSTORAGE PERSISTENCE (AUTO-SAVE)
  // ===========================================================================
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state.employees = Array.isArray(parsed.employees)
          ? parsed.employees.map((e, idx) => Object.assign({}, e, {
              stt: Number(e.stt) > 0 ? Number(e.stt) : idx + 1,
              gender: e.gender === 'female' || e.gender === 'male'
                ? e.gender
                : ExcelManager.guessGender(e.fullName)
            }))
          : [];
        state.prizes = Array.isArray(parsed.prizes) && parsed.prizes.length > 0
          ? parsed.prizes
          : structuredClonePrizes(DEFAULT_PRIZES);
        state.winners = Array.isArray(parsed.winners) ? parsed.winners : [];
        state.selectedPrizeId = parsed.selectedPrizeId || state.prizes[0].id;
        state.theme = ['clockin', 'clockout', 'f1'].includes(parsed.theme) ? parsed.theme : 'clockin';
        state.soundEnabled = parsed.soundEnabled !== false;
        state.raceDuration = Number(parsed.raceDuration) || 20;
        return;
      }
    } catch (err) {
      console.warn('Could not parse saved state, initializing defaults:', err);
    }

    // First-time clean initialization: ready immediately with 180 demo managers & 5 FEPV prize tiers
    state.employees = ExcelManager.generateDemoEmployees(180);
    state.prizes = structuredClonePrizes(DEFAULT_PRIZES);
    state.winners = [];
    state.selectedPrizeId = state.prizes[0].id;
    state.theme = 'clockin';
    state.soundEnabled = true;
    state.raceDuration = 20;
    saveState();
  }

  function structuredClonePrizes(arr) {
    return arr.map((p) => Object.assign({}, p));
  }

  function saveState() {
    try {
      const payload = {
        employees: state.employees,
        prizes: state.prizes,
        winners: state.winners,
        selectedPrizeId: state.selectedPrizeId,
        theme: state.theme,
        soundEnabled: state.soundEnabled,
        raceDuration: state.raceDuration
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      showToast('Cảnh báo: Bộ nhớ trình duyệt đầy — hãy dùng ảnh phần thưởng nhỏ hơn.', 'error');
    }
  }

  // ===========================================================================
  // HELPERS
  // ===========================================================================
  function getSortedPrizes() {
    return state.prizes.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  function getSelectedPrize() {
    if (state.redrawContext) {
      return state.prizes.find((p) => p.id === state.redrawContext.prizeId) || getSortedPrizes()[0] || null;
    }
    return state.prizes.find((p) => p.id === state.selectedPrizeId) || getSortedPrizes()[0] || null;
  }

  // Excluded IDs = everyone who already won OR was marked absent during a draw
  function getExcludedEmpIdSet() {
    const set = new Set();
    state.winners.forEach((w) => {
      if (w.employee && w.employee.empId) {
        set.add(String(w.employee.empId).toUpperCase());
      }
    });
    return set;
  }

  function getEligibleEmployees() {
    const excluded = getExcludedEmpIdSet();
    return state.employees.filter((e) => !excluded.has(String(e.empId).toUpperCase()));
  }

  function getActiveWinners() {
    return state.winners.filter((w) => !w.absent);
  }

  function getActiveWinnersForPrize(prizeId) {
    return state.winners.filter((w) => !w.absent && w.prizeId === prizeId);
  }

  function getRemainingSlotsForPrize(prize) {
    if (!prize) return 0;
    return Math.max(0, prize.quantity - getActiveWinnersForPrize(prize.id).length);
  }

  function findNextIncompletePrize(currentPrizeId) {
    const sorted = getSortedPrizes();
    if (sorted.length === 0) return null;
    const curIdx = sorted.findIndex((p) => p.id === currentPrizeId);
    for (let offset = 1; offset <= sorted.length; offset++) {
      const candidate = sorted[(curIdx + offset + sorted.length) % sorted.length];
      if (getRemainingSlotsForPrize(candidate) > 0) {
        return candidate;
      }
    }
    return null;
  }

  function resetStageHudToStart() {
    const theme = ThemeRenderer.getTheme(state.theme);
    dom.raceProgressFill.style.width = '0%';
    dom.raceProgressMarker.style.left = '0%';
    dom.hudClockCard.classList.remove('urgent', 'finished');
    dom.hudClockValue.textContent = theme.formatClock(0, state.raceDuration, false);
    dom.lblRaceStatus.textContent = 'Sẵn sàng — Nhấn [Space] hoặc nút Bắt đầu';
  }

  function formatTimestamp(date) {
    const d = date || new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    dom.toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  // ===========================================================================
  // UI SYNCHRONIZATION
  // ===========================================================================
  function refreshAllUI() {
    const eligible = getEligibleEmployees();
    const activeWinners = getActiveWinners();

    // Stats chips
    dom.statEligible.textContent = eligible.length;
    dom.statWon.textContent = activeWinners.length;
    dom.statTotal.textContent = state.employees.length;
    dom.historyCountBadge.textContent = activeWinners.length;
    dom.tabEmpCount.textContent = state.employees.length;
    dom.tabPrizeCount.textContent = state.prizes.length;
    dom.tabHistCount.textContent = activeWinners.length;

    // Prize Selectors (Ribbon + Presentation Float)
    const sorted = getSortedPrizes();
    if (!state.prizes.some((p) => p.id === state.selectedPrizeId) && sorted.length > 0) {
      state.selectedPrizeId = sorted[0].id;
    }

    const optionsHtml = sorted.map((p) => {
      const wonCnt = getActiveWinnersForPrize(p.id).length;
      return `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${wonCnt}/${p.quantity} suất)</option>`;
    }).join('');

    dom.prizeSelect.innerHTML = optionsHtml || '<option value="">Chưa có hạng giải</option>';
    dom.presentationPrizeSelect.innerHTML = optionsHtml || '<option value="">Chưa có hạng giải</option>';
    if (state.selectedPrizeId) {
      dom.prizeSelect.value = state.selectedPrizeId;
      dom.presentationPrizeSelect.value = state.selectedPrizeId;
    }

    // Active Prize HUD & Canvas Showcase
    const activePrize = getSelectedPrize();
    updatePrizeHud(activePrize);
    if (raceEngine) {
      raceEngine.setActivePrize(activePrize);
      if (raceEngine.state === 'idle' || raceEngine.state === 'complete') {
        raceEngine.loadEligibleRoster(eligible);
      }
    }

    // Theme UI Sync
    applyThemeUI(state.theme);

    // Sound UI Sync
    updateSoundUI();

    // Start Button State
    updateStartButtonState();

    // Duration selector
    dom.raceDurationSelect.value = String(state.raceDuration);

    // Settings tables (if open, or keep fresh)
    renderEmployeesTable();
    renderPrizesList();
    renderHistoryTable();
  }

  function updatePrizeHud(prize) {
    if (!prize) {
      dom.hudPrizeTier.textContent = 'CHƯA CẤU HÌNH GIẢI';
      dom.hudPrizeReward.textContent = 'Vào Cài đặt để thêm hạng giải';
      dom.hudPrizeThumb.innerHTML = '🏆';
      dom.prizeBadgeInfo.textContent = '0 / 0 suất';
      dom.hudVipChip.classList.add('hidden');
      dom.hudRedrawChip.classList.add('hidden');
      return;
    }

    const wonCnt = getActiveWinnersForPrize(prize.id).length;
    dom.prizeBadgeInfo.textContent = `${wonCnt} / ${prize.quantity} suất`;
    dom.hudPrizeTier.textContent = prize.name;
    dom.hudPrizeReward.textContent = prize.reward;

    if (prize.imageData) {
      dom.hudPrizeThumb.innerHTML = `<img src="${prize.imageData}" alt="Prize" />`;
    } else {
      dom.hudPrizeThumb.innerHTML = prize.isVip ? '🏆' : '🎁';
    }

    dom.hudVipChip.classList.toggle('hidden', !prize.isVip);
    dom.hudRedrawChip.classList.toggle('hidden', !state.redrawContext);
    dom.btnCancelRedraw.classList.toggle('hidden', !state.redrawContext);
  }

  function applyThemeUI(themeKey) {
    document.body.classList.remove('theme-clockin', 'theme-clockout', 'theme-f1');
    document.body.classList.add(`theme-${themeKey}`);

    document.querySelectorAll('.theme-pill, .pfloat-btn[data-theme]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.theme === themeKey);
    });

    const theme = ThemeRenderer.getTheme(themeKey);
    dom.hudClockLabel.textContent = theme.clockLabel;
    dom.lblStartPoint.textContent = theme.startLabel;
    dom.lblFinishPoint.textContent = theme.finishLabel;

    if (!raceEngine || raceEngine.state === 'idle') {
      dom.hudClockCard.classList.remove('urgent', 'finished');
      dom.hudClockValue.textContent = theme.formatClock(0, state.raceDuration, false);
    }

    if (raceEngine) {
      raceEngine.setTheme(themeKey);
    }
  }

  function updateSoundUI() {
    const icon = state.soundEnabled ? '🔊' : '🔇';
    dom.soundIcon.textContent = icon;
    dom.pfloatSound.textContent = icon;
    if (audioEngine) audioEngine.setEnabled(state.soundEnabled);
  }

  function updateStartButtonState() {
    const engineState = raceEngine ? raceEngine.state : 'idle';
    const isShuffling = raceEngine ? raceEngine.isShuffling() : false;
    const isBusy = ['countdown', 'racing', 'finishing'].includes(engineState);
    const eligible = getEligibleEmployees();
    const prize = getSelectedPrize();
    const remainingSlots = prize ? getRemainingSlotsForPrize(prize) : 0;

    // Update live transparent eligible count pill
    dom.stageEligibleText.textContent = `Sẵn sàng: ${eligible.length} thí sinh đủ điều kiện`;

    // Show center-stage cluster (Start + Shuffle + Settings) ONLY in idle when prize still has slots!
    // Automatically hides Shuffle & Start when prize reached 100% of its slots!
    const canShowCenterCta =
      engineState === 'idle' &&
      !!prize &&
      eligible.length > 0 &&
      (!!state.redrawContext || remainingSlots > 0);
    dom.stageStartOverlay.classList.toggle('hidden', !canShowCenterCta);
    if (canShowCenterCta) {
      dom.centerStartMain.textContent = state.redrawContext ? '▶ BẮT ĐẦU QUAY BÙ' : '▶ BẮT ĐẦU ĐUA';
      dom.centerStartSub.textContent = state.redrawContext
        ? 'QUAY BÙ 1 SUẤT • NHẤN PHÍM SPACE'
        : 'NHẤN PHÍM SPACE';
      dom.btnCenterStart.disabled = isShuffling;
      dom.btnCenterShuffle.disabled = isShuffling || eligible.length < 2;
    }

    if (isBusy || isShuffling) {
      dom.btnStartRace.disabled = true;
      dom.btnStartLabel.textContent = isShuffling ? '🔀 ĐANG XÁO TRỘN...' : '🏁 ĐANG THI ĐẤU...';
      return;
    }

    if (!prize || eligible.length === 0) {
      dom.btnStartRace.disabled = true;
      dom.btnStartLabel.textContent = !prize ? '🚀 BẮT ĐẦU CUỘC ĐUA' : 'HẾT NHÂN SỰ ĐỦ ĐIỀU KIỆN';
      return;
    }

    if (state.redrawContext) {
      dom.btnStartRace.disabled = false;
      dom.btnStartLabel.textContent = '🔄 BẮT ĐẦU QUAY BÙ (1 SUẤT)';
      return;
    }

    // Lock over-drawing when prize already reached 100% of its configured slots!
    if (remainingSlots === 0) {
      dom.btnStartRace.disabled = true;
      dom.btnStartLabel.textContent = '✓ ĐÃ ĐỦ SUẤT — CHỌN GIẢI TIẾP THEO';
      return;
    }

    const drawQty = Math.min(remainingSlots, eligible.length);
    dom.btnStartRace.disabled = false;
    dom.btnStartLabel.textContent = `🚀 BẮT ĐẦU ĐUA (${drawQty} SUẤT)`;
  }

  // ===========================================================================
  // RACE LIFECYCLE & CALLBACKS
  // ===========================================================================
  function initRaceEngine() {
    audioEngine = new AudioEngine();
    audioEngine.setEnabled(state.soundEnabled);

    raceEngine = new RaceEngine(dom.raceCanvas, audioEngine, {
      onStateChange(st) {
        updateStartButtonState();
        if (st === 'countdown') {
          dom.hudLeaderboard.classList.add('hidden');
          dom.hudClockCard.classList.remove('urgent', 'finished');
          dom.lblRaceStatus.textContent = 'Đếm ngược xuất phát...';
        } else if (st === 'racing') {
          dom.hudLeaderboard.classList.remove('hidden');
          dom.lblRaceStatus.textContent = 'Cuộc đua đang diễn ra kịch tính!';
        }
      },

      onCountdown(num) {
        dom.stageBanner.classList.remove('hidden', 'photo-finish');
        if (num > 0) {
          dom.stageBannerSub.textContent = state.redrawContext ? 'QUAY BÙ VẮNG MẶT' : 'CHUẨN BỊ XUẤT PHÁT';
          dom.stageBannerMain.textContent = String(num);
          // Re-trigger pop animation
          dom.stageBannerMain.style.animation = 'none';
          void dom.stageBannerMain.offsetWidth;
          dom.stageBannerMain.style.animation = '';
        } else {
          dom.stageBannerSub.textContent = 'FEPV YEP 2027';
          dom.stageBannerMain.textContent = 'XUẤT PHÁT!';
          dom.stageBannerMain.style.animation = 'none';
          void dom.stageBannerMain.offsetWidth;
          dom.stageBannerMain.style.animation = '';
          setTimeout(() => {
            if (!raceEngine.photoFinishActive) {
              dom.stageBanner.classList.add('hidden');
            }
          }, 700);
        }
      },

      onProgress({ elapsedSec, totalSec, leaderPct, finished }) {
        const theme = ThemeRenderer.getTheme(state.theme);
        dom.hudClockValue.textContent = theme.formatClock(elapsedSec, totalSec, finished);

        const remaining = totalSec - elapsedSec;
        dom.hudClockCard.classList.toggle('urgent', !finished && remaining <= 5.2);
        dom.hudClockCard.classList.toggle('finished', finished);

        const pctStr = `${Math.round(leaderPct * 100)}%`;
        dom.raceProgressFill.style.width = pctStr;
        dom.raceProgressMarker.style.left = pctStr;

        if (!finished && remaining <= 5.2 && !raceEngine.photoFinishActive) {
          dom.lblRaceStatus.textContent = '🔥 5 GIÂY CUỐI — BỨT TỐC LẬT KÈO!';
        }
      },

      onLeaderboard(top5) {
        dom.lbList.innerHTML = top5.map((r, i) => `
          <li class="lb-item rank-${i + 1}">
            <span class="lb-rank">${i + 1}</span>
            <span class="lb-name">${escapeHtml(r.emp.empId)} - ${escapeHtml(r.emp.fullName)}</span>
          </li>
        `).join('');
      },

      onPhotoFinish(active) {
        if (active) {
          dom.stageBanner.classList.remove('hidden');
          dom.stageBanner.classList.add('photo-finish');
          dom.stageBannerSub.textContent = 'SLOW MOTION • SPOTLIGHT';
          dom.stageBannerMain.textContent = 'PHOTO FINISH!';
          dom.lblRaceStatus.textContent = 'PHOTO FINISH — SÁT NÚT VẠCH ĐÍCH!';
        } else {
          dom.stageBanner.classList.add('hidden');
          dom.stageBanner.classList.remove('photo-finish');
        }
      },

      onFinishImpact(winners) {
        const first = winners[0];
        dom.stageBanner.classList.remove('hidden');
        dom.stageBanner.classList.add('photo-finish');
        dom.stageBannerSub.textContent = state.theme === 'clockin' ? '✓ TÍT! ĐÚNG GIỜ 08:00:00' : '🏆 CHẠM ĐÍCH VINH QUANG!';
        dom.stageBannerMain.textContent = first ? `${first.empId} - ${first.fullName}` : 'CHÚC MỪNG!';
        dom.lblRaceStatus.textContent = '🎉 Đã xác định người chiến thắng!';
      },

      onComplete(wonEmployees) {
        handleRaceComplete(wonEmployees);
      }
    });

    raceEngine.setTheme(state.theme);
    raceEngine.setDuration(state.raceDuration);
  }

  function triggerStartRace() {
    if (!raceEngine) return;
    if (['countdown', 'racing', 'finishing'].includes(raceEngine.state) || raceEngine.isShuffling()) return;

    const prize = getSelectedPrize();
    if (!prize) {
      showToast('Vui lòng cấu hình ít nhất 1 hạng giải trong phần Cài đặt.', 'error');
      return;
    }

    const eligible = getEligibleEmployees();
    if (eligible.length === 0) {
      showToast('Không còn nhân sự đủ điều kiện tham gia lượt quay này!', 'error');
      return;
    }

    // Enforce slot lock so Space or click never over-draws a completed prize tier
    const remainingSlots = getRemainingSlotsForPrize(prize);
    if (!state.redrawContext && remainingSlots === 0) {
      showToast(`Hạng giải "${prize.name}" đã đủ suất! Hãy chọn hạng giải tiếp theo.`, 'info');
      updateStartButtonState();
      return;
    }

    const winCount = state.redrawContext ? 1 : Math.min(remainingSlots, eligible.length);
    if (!state.redrawContext && eligible.length < remainingSlots) {
      showToast(`Chỉ còn ${eligible.length} nhân sự đủ điều kiện — sẽ quay đủ ${eligible.length} suất.`, 'info');
    }

    // Wake audio context synchronously inside user click/key gesture
    audioEngine.ensureContext();
    dom.raceProgressFill.style.width = '0%';
    dom.raceProgressMarker.style.left = '0%';

    raceEngine.startRace(eligible, winCount, prize);
  }

  function triggerShuffleRoster() {
    if (!raceEngine || raceEngine.state !== 'idle' || raceEngine.isShuffling()) return;
    const prize = getSelectedPrize();
    const eligible = getEligibleEmployees();
    const remainingSlots = prize ? getRemainingSlotsForPrize(prize) : 0;
    if (!prize || (!state.redrawContext && remainingSlots === 0) || eligible.length < 2) {
      return;
    }

    audioEngine.ensureContext();
    audioEngine.playShuffleSound();
    dom.lblRaceStatus.textContent = '🔀 Đang xáo trộn ngẫu nhiên toàn bộ danh sách thí sinh...';

    const started = raceEngine.shuffleRoster(() => {
      updateStartButtonState();
      dom.lblRaceStatus.textContent = `✓ Đã xáo trộn ${eligible.length} thí sinh — Sẵn sàng xuất phát!`;
    });
    if (started) {
      updateStartButtonState();
    }
  }

  function handleRaceComplete(wonEmployees) {
    const prize = getSelectedPrize();
    const stamp = formatTimestamp(new Date());
    const newRecords = [];

    wonEmployees.forEach((emp, idx) => {
      const rec = {
        id: `win_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        prizeId: prize.id,
        prizeName: prize.name,
        prizeReward: prize.reward,
        employee: Object.assign({}, emp),
        timestamp: stamp,
        absent: false,
        isRedrawReplacement: !!state.redrawContext
      };
      state.winners.push(rec);
      newRecords.push(rec);
    });

    const wasRedraw = !!state.redrawContext;
    state.redrawContext = null;
    saveState();

    // Refresh counts & background roster (excluding new winners)
    dom.hudLeaderboard.classList.add('hidden');
    dom.stageBanner.classList.add('hidden');
    dom.lblRaceStatus.textContent = 'Sẵn sàng lượt tiếp theo — Nhấn [Space] hoặc nút Bắt đầu';
    refreshAllUI();

    // Present Tiered Winner Celebration Modal!
    openWinnerModal(prize, newRecords, wasRedraw);
  }

  // ===========================================================================
  // WINNER CELEBRATION MODAL (STANDARD GRID VS. VIP 3D STAGE)
  // ===========================================================================
  function openWinnerModal(prize, winnerRecords, wasRedraw) {
    currentModalWinnerRecords = winnerRecords;
    const isVip = !!prize.isVip;

    dom.winnerModalCard.classList.toggle('vip-mode', isVip);
    dom.winModalTitle.textContent = wasRedraw
      ? `${prize.name} (QUAY BÙ)`
      : prize.name;
    dom.winRewardName.textContent = prize.reward;

    if (prize.imageData) {
      dom.winRewardVisual.innerHTML = `<img src="${prize.imageData}" alt="Reward" />`;
    } else {
      dom.winRewardVisual.innerHTML = isVip ? '🏆' : '🎁';
    }

    const needsScroll = isVip ? winnerRecords.length > 3 : winnerRecords.length > 10;
    dom.winnerModalBody.classList.toggle('allow-scroll', needsScroll);

    if (isVip) {
      renderVipWinnerStage(prize, winnerRecords);
    } else {
      renderStandardWinnerGrid(winnerRecords);
    }

    dom.winnerFooterNote.textContent = `Đã vinh danh ${winnerRecords.length} người trúng thưởng & tự động lưu offline. Nếu vắng mặt, nhấn "Vắng mặt / Quay bù" trên thẻ tương ứng.`;

    dom.winnerModal.classList.remove('hidden');
    audioEngine.playVictoryFanfare(isVip);
    fireworks.start(isVip);
  }

  function renderStandardWinnerGrid(records) {
    const gridClass = records.length > 10 ? 'standard-winner-grid grid-many' : 'standard-winner-grid';
    const html = `
      <div class="${gridClass}">
        ${records.map((rec, idx) => {
          const emp = rec.employee;
          const deptText = [emp.deptVi, emp.deptCn].filter(Boolean).join(' / ');
          return `
            <div class="std-winner-card" data-winner-id="${escapeHtml(rec.id)}">
              <div class="std-rank-badge">${idx + 1}</div>
              <div class="std-info">
                <div class="std-name" title="${escapeHtml(emp.empId)} - ${escapeHtml(emp.fullName)}">
                  <span class="std-emp-id">${escapeHtml(emp.empId)}</span> - ${escapeHtml(emp.fullName)}
                </div>
                <div class="std-dept" title="${escapeHtml(deptText || 'FEPV')}">${escapeHtml(deptText || 'FEPV')}</div>
              </div>
              <button class="btn-absent-redraw btn-absent-icon" data-absent-id="${escapeHtml(rec.id)}" title="Vắng mặt / Quay bù" aria-label="Vắng mặt / Quay bù">
                🔄
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;
    dom.winnerModalBody.innerHTML = html;
  }

  function renderVipWinnerStage(prize, records) {
    const stageClass = records.length === 1 ? 'single-vip' : 'multi-vip';
    const html = `
      <div class="vip-winner-stage ${stageClass}">
        ${records.map((rec, idx) => {
          const emp = rec.employee;
          const gender = emp.gender || ExcelManager.guessGender(emp.fullName);
          const isFemale = gender === 'female';
          const charSrc = isFemale ? 'assets/characters/win_female.png' : 'assets/characters/win_male.png';
          const rewardImgHtml = prize.imageData
            ? `<img class="vip-reward-img" src="${prize.imageData}" alt="Prize" />`
            : `<span style="font-size:34px;">🏆</span>`;

          return `
            <div class="vip-card" data-winner-id="${escapeHtml(rec.id)}">
              <div class="vip-char-wrap">
                <div class="vip-char-glow"></div>
                <img class="vip-char-img" src="${charSrc}" alt="3D Winner Character" onerror="this.style.display='none'" />
              </div>
              <div class="vip-details">
                <span class="vip-rank-pill">★ VINH DANH VIP ${records.length > 1 ? `#${idx + 1}` : 'QUÁN QUÂN'} ★</span>
                <div class="vip-emp-code">${escapeHtml(emp.empId)}</div>
                <div class="vip-emp-name">${escapeHtml(emp.fullName)}</div>
                <div class="vip-dept-box">
                  <div class="vip-dept-vi">${escapeHtml(emp.deptVi || 'Far Eastern Polytex Vietnam')}</div>
                  ${emp.deptCn ? `<div class="vip-dept-cn">${escapeHtml(emp.deptCn)}</div>` : ''}
                  <div class="vip-cc-tag">Trung tâm chi phí: ${escapeHtml(emp.costCenter || '—')}</div>
                </div>
                <div class="vip-reward-showcase">
                  ${rewardImgHtml}
                  <div style="text-align:left;">
                    <div style="font-size:11px; color:#fde68a; font-weight:800; text-transform:uppercase;">Phần thưởng</div>
                    <div style="font-size:16px; color:#fff; font-weight:900;">${escapeHtml(prize.reward)}</div>
                  </div>
                </div>
                <div style="margin-top:6px;">
                  <button class="btn-absent-redraw" data-absent-id="${escapeHtml(rec.id)}">
                    🔄 Vắng mặt / Quay bù
                  </button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    dom.winnerModalBody.innerHTML = html;
  }

  function closeWinnerModal(autoAdvance = false) {
    dom.winnerModal.classList.add('hidden');
    fireworks.stop();
    if (audioEngine) audioEngine.stopVictoryMusic();

    // Auto-advance to next prize tier when current prize has reached 100% of its slots
    if (autoAdvance && !state.redrawContext) {
      const curPrize = getSelectedPrize();
      if (curPrize && getRemainingSlotsForPrize(curPrize) === 0) {
        const nextPrize = findNextIncompletePrize(curPrize.id);
        if (nextPrize && nextPrize.id !== curPrize.id) {
          state.selectedPrizeId = nextPrize.id;
          saveState();
          showToast(`Đã đủ suất ${curPrize.name} → Chuyển sang ${nextPrize.name}`, 'success');
        }
      }
    }

    if (raceEngine && (raceEngine.state === 'complete' || raceEngine.state === 'idle')) {
      raceEngine.loadEligibleRoster(getEligibleEmployees());
    }
    resetStageHudToStart();
    refreshAllUI();
  }

  // Absent / Redraw Handler (works from both Winner Modal and History Tab)
  function initiateAbsentRedraw(winnerId) {
    const rec = state.winners.find((w) => w.id === winnerId);
    if (!rec || rec.absent) return;

    const eligibleCount = getEligibleEmployees().length;
    if (eligibleCount === 0) {
      showToast('Không còn nhân sự nào đủ điều kiện để quay bù!', 'error');
      return;
    }

    openConfirmModal({
      icon: '🔄',
      title: 'Xác nhận Vắng mặt & Quay bù?',
      message: `Hủy suất trúng "${rec.prizeName}" của ${rec.employee.empId} - ${rec.employee.fullName} (do vắng mặt) và mở lượt đua quay bù đúng 1 suất thay thế?`,
      okText: 'Xác nhận Quay bù',
      requireResetKeyword: false,
      onConfirm: () => {
        rec.absent = true;
        state.redrawContext = {
          prizeId: rec.prizeId,
          absentWinnerId: rec.id,
          absentName: `${rec.employee.empId} - ${rec.employee.fullName}`
        };
        state.selectedPrizeId = rec.prizeId;
        saveState();

        closeWinnerModal();
        closeSettingsModal();
        refreshAllUI();
        showToast(`Đã chuẩn bị lượt QUAY BÙ 1 suất cho ${rec.prizeName}. Nhấn Space hoặc nút Bắt đầu!`, 'info');
      }
    });
  }

  // ===========================================================================
  // SETTINGS MODAL: EMPLOYEES, PRIZES, HISTORY, SYSTEM
  // ===========================================================================
  function openSettingsModal(initialTab = 'tabEmployees') {
    dom.settingsModal.classList.remove('hidden');
    switchSettingsTab(initialTab);
    refreshAllUI();
  }

  function closeSettingsModal() {
    dom.settingsModal.classList.add('hidden');
  }

  function switchSettingsTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-pane').forEach((pane) => {
      pane.classList.toggle('active', pane.id === tabId);
    });
  }

  function renderEmployeesTable() {
    const q = (dom.empSearchInput.value || '').trim().toLowerCase();
    const winnerByEmpId = new Map();
    state.winners.forEach((w) => {
      winnerByEmpId.set(String(w.employee.empId).toUpperCase(), w);
    });

    const filtered = state.employees.filter((e) => {
      if (!q) return true;
      return (
        e.empId.toLowerCase().includes(q) ||
        e.fullName.toLowerCase().includes(q) ||
        (e.costCenter || '').toLowerCase().includes(q) ||
        (e.deptVi || '').toLowerCase().includes(q) ||
        (e.deptCn || '').toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      dom.empTableBody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:24px; color:#94a3b8;">Không tìm thấy nhân viên nào.</td></tr>';
      return;
    }

    dom.empTableBody.innerHTML = filtered.slice(0, 400).map((e, i) => {
      const win = winnerByEmpId.get(String(e.empId).toUpperCase());
      const genderLabel = (e.gender || ExcelManager.guessGender(e.fullName)) === 'female' ? 'Nữ' : 'Nam';
      let statusHtml = '<span class="status-pill eligible">Đủ điều kiện</span>';
      if (win) {
        statusHtml = win.absent
          ? '<span class="status-pill absent">Vắng mặt (Đã hủy)</span>'
          : `<span class="status-pill won">Trúng: ${escapeHtml(win.prizeName)}</span>`;
      }
      return `
        <tr>
          <td>${escapeHtml(e.stt || (i + 1))}</td>
          <td><strong>${escapeHtml(e.empId)}</strong></td>
          <td>${escapeHtml(e.fullName)}</td>
          <td>${genderLabel}</td>
          <td>${escapeHtml(e.costCenter || '—')}</td>
          <td>${escapeHtml(e.deptCn || '—')}</td>
          <td>${escapeHtml(e.deptVi || '—')}</td>
          <td>${statusHtml}</td>
        </tr>
      `;
    }).join('');
  }

  // PRIZE CRUD
  function renderPrizesList() {
    const sorted = getSortedPrizes();
    if (sorted.length === 0) {
      dom.prizeCardsList.innerHTML = '<p class="muted-hint">Chưa có hạng giải nào. Hãy thêm hạng giải ở biểu mẫu bên trái.</p>';
      return;
    }

    dom.prizeCardsList.innerHTML = sorted.map((p) => {
      const wonCnt = getActiveWinnersForPrize(p.id).length;
      const isSelected = p.id === state.selectedPrizeId;
      const thumb = p.imageData
        ? `<img src="${p.imageData}" alt="" />`
        : p.isVip ? '🏆' : '🎁';
      return `
        <div class="prize-item-card ${isSelected ? 'selected' : ''}">
          <div class="prize-item-thumb">${thumb}</div>
          <div class="prize-item-info">
            <div class="prize-item-name">
              <span>${escapeHtml(p.name)}</span>
              ${p.isVip ? '<span class="vip-chip">VIP</span>' : ''}
            </div>
            <div class="prize-item-reward">${escapeHtml(p.reward)}</div>
            <div class="prize-item-meta">Số lượng: <strong>${p.quantity}</strong> suất/lượt &bull; Đã trúng: <strong>${wonCnt}</strong></div>
          </div>
          <div class="prize-item-actions">
            <button class="btn-xs" data-select-prize="${escapeHtml(p.id)}">${isSelected ? '✓ Đang chọn' : 'Chọn quay'}</button>
            <button class="btn-xs" data-edit-prize="${escapeHtml(p.id)}">Sửa</button>
            <button class="btn-xs danger" data-delete-prize="${escapeHtml(p.id)}">Xóa</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function resetPrizeForm() {
    dom.prizeIdInput.value = '';
    dom.prizeFormHeading.textContent = 'Thêm hạng giải mới';
    dom.prizeNameInput.value = '';
    dom.prizeQtyInput.value = '1';
    dom.prizeOrderInput.value = String(state.prizes.length + 1);
    dom.prizeRewardInput.value = '';
    dom.prizeVipCheck.checked = true; // Auto-checked when qty <= 3
    state.pendingPrizeImageData = '';
    dom.prizeImgPreview.innerHTML = '🏆';
  }

  function populatePrizeFormForEdit(prizeId) {
    const p = state.prizes.find((item) => item.id === prizeId);
    if (!p) return;
    dom.prizeIdInput.value = p.id;
    dom.prizeFormHeading.textContent = 'Chỉnh sửa hạng giải';
    dom.prizeNameInput.value = p.name;
    dom.prizeQtyInput.value = String(p.quantity);
    dom.prizeOrderInput.value = String(p.order || 1);
    dom.prizeRewardInput.value = p.reward;
    dom.prizeVipCheck.checked = !!p.isVip;
    state.pendingPrizeImageData = p.imageData || '';
    dom.prizeImgPreview.innerHTML = p.imageData
      ? `<img src="${p.imageData}" alt="Preview" />`
      : p.isVip ? '🏆' : '🎁';
  }

  function handleSavePrize(e) {
    e.preventDefault();
    const id = dom.prizeIdInput.value.trim();
    const name = dom.prizeNameInput.value.trim();
    const quantity = Math.max(1, parseInt(dom.prizeQtyInput.value, 10) || 1);
    const order = Math.max(1, parseInt(dom.prizeOrderInput.value, 10) || 1);
    const reward = dom.prizeRewardInput.value.trim();
    const isVip = dom.prizeVipCheck.checked;

    if (!name || !reward) {
      showToast('Vui lòng nhập đầy đủ Tên hạng giải và Tên phần thưởng.', 'error');
      return;
    }

    if (id) {
      const idx = state.prizes.findIndex((p) => p.id === id);
      if (idx !== -1) {
        state.prizes[idx] = {
          id,
          name,
          quantity,
          order,
          reward,
          isVip,
          imageData: state.pendingPrizeImageData
        };
      }
      showToast(`Đã cập nhật "${name}".`, 'success');
    } else {
      const newPrize = {
        id: `prize_${Date.now()}`,
        name,
        quantity,
        order,
        reward,
        isVip,
        imageData: state.pendingPrizeImageData
      };
      state.prizes.push(newPrize);
      state.selectedPrizeId = newPrize.id;
      showToast(`Đã thêm hạng giải "${name}".`, 'success');
    }

    saveState();
    resetPrizeForm();
    refreshAllUI();
  }

  function handleDeletePrize(prizeId) {
    const p = state.prizes.find((item) => item.id === prizeId);
    if (!p) return;
    openConfirmModal({
      icon: '🗑️',
      title: 'Xóa hạng giải?',
      message: `Bạn có chắc muốn xóa hạng giải "${p.name}"? (Lịch sử người đã trúng vẫn được giữ nguyên).`,
      okText: 'Xóa giải',
      requireResetKeyword: false,
      onConfirm: () => {
        state.prizes = state.prizes.filter((item) => item.id !== prizeId);
        if (state.selectedPrizeId === prizeId) {
          state.selectedPrizeId = getSortedPrizes()[0]?.id || '';
        }
        saveState();
        refreshAllUI();
        showToast(`Đã xóa "${p.name}".`, 'info');
      }
    });
  }

  // Compress uploaded prize image to <=360px Base64 for safe offline localStorage
  function handlePrizeImageUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 360;
        let w = img.width;
        let h = img.height;
        if (w > maxSide || h > maxSide) {
          const scale = maxSide / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const cctx = c.getContext('2d');
        cctx.drawImage(img, 0, 0, w, h);
        const dataUrl = c.toDataURL('image/jpeg', 0.85);
        state.pendingPrizeImageData = dataUrl;
        dom.prizeImgPreview.innerHTML = `<img src="${dataUrl}" alt="Preview" />`;
        showToast('Đã nạp ảnh phần thưởng (lưu offline).', 'success');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  // HISTORY TABLE
  function renderHistoryTable() {
    // Update filter dropdown options
    const currentFilter = dom.historyFilterPrize.value || 'all';
    const sorted = getSortedPrizes();
    dom.historyFilterPrize.innerHTML =
      '<option value="all">Tất cả hạng giải</option>' +
      sorted.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join('');
    if ([...dom.historyFilterPrize.options].some((o) => o.value === currentFilter)) {
      dom.historyFilterPrize.value = currentFilter;
    }

    const activeWinners = getActiveWinners();
    const filtered = activeWinners.filter((w) => currentFilter === 'all' || w.prizeId === currentFilter);
    dom.historySummaryText.textContent = `${filtered.length} người trúng thưởng hợp lệ`;

    if (filtered.length === 0) {
      dom.historyTableBody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:24px; color:#94a3b8;">Chưa có người trúng thưởng nào.</td></tr>';
      return;
    }

    dom.historyTableBody.innerHTML = filtered.map((w, idx) => {
      const dept = [w.employee.deptVi, w.employee.deptCn].filter(Boolean).join(' / ');
      return `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${escapeHtml(w.prizeName)}</strong></td>
          <td>${escapeHtml(w.prizeReward)}</td>
          <td><strong>${escapeHtml(w.employee.empId)}</strong></td>
          <td>${escapeHtml(w.employee.fullName)}</td>
          <td>${escapeHtml(w.employee.costCenter || '—')}</td>
          <td>${escapeHtml(dept || '—')}</td>
          <td>${escapeHtml(w.timestamp)}</td>
          <td>
            <button class="btn-xs danger" data-hist-absent="${escapeHtml(w.id)}">Vắng mặt / Quay bù</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  // ===========================================================================
  // 2-LAYER SAFETY CONFIRMATION MODAL
  // ===========================================================================
  function openConfirmModal({ icon, title, message, okText, requireResetKeyword, onConfirm }) {
    dom.confirmIcon.textContent = icon || '⚠️';
    dom.confirmTitle.textContent = title || 'Xác nhận';
    dom.confirmMessage.textContent = message || '';
    dom.btnConfirmOk.textContent = okText || 'Xác nhận';
    confirmCallback = onConfirm;
    confirmRequireResetKeyword = !!requireResetKeyword;

    dom.confirmKeywordInput.value = '';
    dom.confirmLayer2Wrap.classList.toggle('hidden', !confirmRequireResetKeyword);
    dom.confirmModal.classList.remove('hidden');

    if (confirmRequireResetKeyword) {
      setTimeout(() => dom.confirmKeywordInput.focus(), 60);
    }
  }

  function closeConfirmModal() {
    dom.confirmModal.classList.add('hidden');
    confirmCallback = null;
    confirmRequireResetKeyword = false;
  }

  // ===========================================================================
  // PRESENTATION & FULLSCREEN
  // ===========================================================================
  function togglePresentationMode(forceState) {
    state.presentationMode = typeof forceState === 'boolean' ? forceState : !state.presentationMode;
    document.body.classList.toggle('presentation-mode', state.presentationMode);
    if (raceEngine) {
      setTimeout(() => raceEngine.handleResize(), 40);
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {
        showToast('Trình duyệt không cho phép tự động Fullscreen.', 'error');
      });
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }

  // ===========================================================================
  // EVENT BINDINGS & TECHNICIAN HOTKEYS
  // ===========================================================================
  function bindEvents() {
    // 3-Theme Switcher (Top Bar + Presentation Float)
    document.querySelectorAll('.theme-pill, .pfloat-btn[data-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.theme;
        if (!key) return;
        state.theme = key;
        saveState();
        applyThemeUI(key);
        showToast(`Đã chuyển sang: ${ThemeRenderer.getTheme(key).name}`, 'info');
      });
    });

    // Prize Selectors
    const onPrizeChange = (val) => {
      if (state.redrawContext) {
        showToast('Đang ở chế độ Quay bù — hãy hoàn tất hoặc nhấn Hủy quay bù trước.', 'error');
        dom.prizeSelect.value = state.redrawContext.prizeId;
        dom.presentationPrizeSelect.value = state.redrawContext.prizeId;
        return;
      }
      state.selectedPrizeId = val;
      saveState();
      refreshAllUI();
    };
    dom.prizeSelect.addEventListener('change', (e) => onPrizeChange(e.target.value));
    dom.presentationPrizeSelect.addEventListener('change', (e) => onPrizeChange(e.target.value));

    // Sound Toggle
    const onToggleSound = () => {
      state.soundEnabled = !state.soundEnabled;
      saveState();
      updateSoundUI();
      showToast(state.soundEnabled ? '🔊 Đã bật âm thanh' : '🔇 Đã tắt âm thanh', 'info');
    };
    dom.btnSound.addEventListener('click', onToggleSound);
    dom.pfloatSound.addEventListener('click', onToggleSound);

    // Presentation & Fullscreen
    dom.btnPresentation.addEventListener('click', () => togglePresentationMode(true));
    dom.btnExitPresentation.addEventListener('click', () => togglePresentationMode(false));
    dom.pfloatExit.addEventListener('click', () => togglePresentationMode(false));
    dom.btnFullscreen.addEventListener('click', toggleFullscreen);
    dom.pfloatFullscreen.addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', () => {
      if (raceEngine) setTimeout(() => raceEngine.handleResize(), 60);
    });

    // Open/Close Settings
    dom.btnOpenSettings.addEventListener('click', () => openSettingsModal('tabEmployees'));
    dom.pfloatSettings.addEventListener('click', () => openSettingsModal('tabPrizes'));
    dom.btnQuickHistory.addEventListener('click', () => openSettingsModal('tabHistory'));
    dom.btnCloseSettings.addEventListener('click', closeSettingsModal);

    // Settings Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchSettingsTab(btn.dataset.tab));
    });

    // Quick Demo 180 Managers
    const loadDemo180 = () => {
      state.employees = ExcelManager.generateDemoEmployees(180);
      state.winners = [];
      state.redrawContext = null;
      saveState();
      resetStageHudToStart();
      refreshAllUI();
      showToast('Đã nạp 180 quản lý Demo (khớp chuẩn giới tính & 5 cột Việt/Trung)!', 'success');
    };
    dom.btnQuickDemo.addEventListener('click', loadDemo180);
    dom.btnLoadDemo180.addEventListener('click', loadDemo180);

    // Excel Import & Sample Download
    const triggerExcelPick = () => {
      dom.excelFileInput.value = '';
      dom.excelFileInput.click();
    };
    dom.btnQuickImport.addEventListener('click', triggerExcelPick);
    dom.btnImportExcel.addEventListener('click', triggerExcelPick);

    dom.excelFileInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const { employees, duplicates } = await ExcelManager.importEmployeesFile(file);
        state.employees = employees;
        state.winners = [];
        state.redrawContext = null;
        saveState();
        resetStageHudToStart();
        refreshAllUI();
        const dupNote = duplicates > 0 ? ` (đã tự loại ${duplicates} mã trùng)` : '';
        showToast(`Đã nhập thành công ${employees.length} nhân sự${dupNote}!`, 'success');
      } catch (err) {
        showToast(err.message || 'Lỗi đọc file Excel.', 'error');
      }
    });

    dom.btnDownloadSample.addEventListener('click', () => {
      try {
        ExcelManager.downloadSampleExcel();
        showToast('Đã tải xuống file Excel mẫu 5 cột chuẩn!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    dom.empSearchInput.addEventListener('input', renderEmployeesTable);

    // Export Results Excel
    dom.btnExportExcel.addEventListener('click', () => {
      try {
        ExcelManager.exportResultsExcel(state.prizes, state.winners);
        showToast('Đã xuất file Excel kết quả trúng thưởng!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    dom.historyFilterPrize.addEventListener('change', renderHistoryTable);

    // Prize Form & Auto VIP Checkbox when quantity <= 3
    dom.prizeQtyInput.addEventListener('input', () => {
      const qty = parseInt(dom.prizeQtyInput.value, 10) || 1;
      dom.prizeVipCheck.checked = qty <= 3;
    });

    dom.btnPickPrizeImage.addEventListener('click', () => {
      dom.prizeImageInput.value = '';
      dom.prizeImageInput.click();
    });
    dom.prizeImageInput.addEventListener('change', (e) => {
      if (e.target.files[0]) handlePrizeImageUpload(e.target.files[0]);
    });
    dom.btnClearPrizeImage.addEventListener('click', () => {
      state.pendingPrizeImageData = '';
      dom.prizeImgPreview.innerHTML = '🏆';
    });

    dom.prizeForm.addEventListener('submit', handleSavePrize);
    dom.btnResetPrizeForm.addEventListener('click', resetPrizeForm);

    // Delegated Prize List Clicks
    dom.prizeCardsList.addEventListener('click', (e) => {
      const selBtn = e.target.closest('[data-select-prize]');
      const editBtn = e.target.closest('[data-edit-prize]');
      const delBtn = e.target.closest('[data-delete-prize]');
      if (selBtn) {
        state.selectedPrizeId = selBtn.dataset.selectPrize;
        state.redrawContext = null;
        saveState();
        refreshAllUI();
        showToast('Đã đưa hạng giải này lên đường đua!', 'success');
      } else if (editBtn) {
        populatePrizeFormForEdit(editBtn.dataset.editPrize);
      } else if (delBtn) {
        handleDeletePrize(delBtn.dataset.deletePrize);
      }
    });

    // Delegated Absent/Redraw Clicks (Winner Modal + History Table)
    dom.winnerModalBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-absent-id]');
      if (btn) initiateAbsentRedraw(btn.dataset.absentId);
    });
    dom.historyTableBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hist-absent]');
      if (btn) initiateAbsentRedraw(btn.dataset.histAbsent);
    });

    // Start Race, Shuffle, Center Settings & Cancel Redraw
    dom.btnStartRace.addEventListener('click', triggerStartRace);
    dom.btnCenterStart.addEventListener('click', triggerStartRace);
    dom.btnCenterShuffle.addEventListener('click', triggerShuffleRoster);
    dom.btnCenterSettings.addEventListener('click', () => openSettingsModal('tabPrizes'));
    dom.btnCancelRedraw.addEventListener('click', () => {
      state.redrawContext = null;
      refreshAllUI();
      showToast('Đã hủy chế độ quay bù.', 'info');
    });

    // Winner Modal Controls ("Tiếp tục chương trình" auto-advances when prize tier is full!)
    dom.btnCloseWinnerModal.addEventListener('click', () => closeWinnerModal(false));
    dom.btnWinnerContinue.addEventListener('click', () => closeWinnerModal(true));
    dom.btnWinnerViewHistory.addEventListener('click', () => {
      closeWinnerModal(false);
      openSettingsModal('tabHistory');
    });

    // System Tab: Race Duration & 2-Layer Reset
    dom.raceDurationSelect.addEventListener('change', (e) => {
      state.raceDuration = Number(e.target.value) || 20;
      if (raceEngine) raceEngine.setDuration(state.raceDuration);
      saveState();
      applyThemeUI(state.theme);
      showToast(`Đã chỉnh thời lượng cuộc đua: ${state.raceDuration} giây.`, 'info');
    });

    dom.btnClearWinnersOnly.addEventListener('click', () => {
      openConfirmModal({
        icon: '🔄',
        title: 'Xóa toàn bộ kết quả trúng thưởng?',
        message: 'Thao tác này sẽ xóa sạch lịch sử người đã trúng để quay lại từ đầu (vẫn giữ nguyên danh sách nhân sự và cấu hình giải thưởng).',
        okText: 'Xóa kết quả',
        requireResetKeyword: true,
        onConfirm: () => {
          state.winners = [];
          state.redrawContext = null;
          saveState();
          resetStageHudToStart();
          refreshAllUI();
          showToast('Đã xóa toàn bộ lịch sử trúng thưởng!', 'success');
        }
      });
    });

    dom.btnResetAll.addEventListener('click', () => {
      openConfirmModal({
        icon: '⚠️',
        title: 'RESET TOÀN BỘ HỆ THỐNG?',
        message: 'CẢNH BÁO: Thao tác này sẽ xóa sạch danh sách nhân sự, giải thưởng tùy chỉnh và toàn bộ kết quả trúng thưởng về trạng thái mặc định ban đầu!',
        okText: 'RESET TOÀN BỘ',
        requireResetKeyword: true,
        onConfirm: () => {
          localStorage.removeItem(STORAGE_KEY);
          state.employees = ExcelManager.generateDemoEmployees(180);
          state.prizes = structuredClonePrizes(DEFAULT_PRIZES);
          state.winners = [];
          state.selectedPrizeId = state.prizes[0].id;
          state.theme = 'clockin';
          state.raceDuration = 20;
          state.redrawContext = null;
          saveState();
          resetPrizeForm();
          resetStageHudToStart();
          refreshAllUI();
          showToast('Đã khôi phục toàn bộ hệ thống về mặc định!', 'success');
        }
      });
    });

    // Confirm Modal Buttons
    dom.btnConfirmCancel.addEventListener('click', closeConfirmModal);
    dom.btnConfirmOk.addEventListener('click', () => {
      if (confirmRequireResetKeyword) {
        const typed = (dom.confirmKeywordInput.value || '').trim().toUpperCase();
        if (typed !== 'RESET') {
          showToast('Vui lòng nhập chính xác chữ RESET để xác nhận lớp 2!', 'error');
          dom.confirmKeywordInput.focus();
          return;
        }
      }
      const cb = confirmCallback;
      closeConfirmModal();
      if (typeof cb === 'function') cb();
    });

    // Window resize for fireworks canvas
    window.addEventListener('resize', () => {
      if (fireworks && fireworks.running) fireworks.resize();
    });

    // =========================================================================
    // TECHNICIAN KEYBOARD SHORTCUTS: Space, F, M, Esc, 1/2/3
    // =========================================================================
    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === 'Escape') {
        if (!dom.confirmModal.classList.contains('hidden')) {
          closeConfirmModal();
        } else if (!dom.settingsModal.classList.contains('hidden')) {
          closeSettingsModal();
        } else if (!dom.winnerModal.classList.contains('hidden')) {
          closeWinnerModal();
        }
        return;
      }

      if (isTyping) return;

      const anyModalOpen =
        !dom.winnerModal.classList.contains('hidden') ||
        !dom.settingsModal.classList.contains('hidden') ||
        !dom.confirmModal.classList.contains('hidden');

      if (e.code === 'Space') {
        if (!anyModalOpen) {
          e.preventDefault();
          triggerStartRace();
        }
      } else if ((e.key === 's' || e.key === 'S') && !anyModalOpen) {
        e.preventDefault();
        triggerShuffleRoster();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        onToggleSound();
      } else if (!anyModalOpen && (e.key === '1' || e.key === '2' || e.key === '3')) {
        const map = { '1': 'clockin', '2': 'clockout', '3': 'f1' };
        state.theme = map[e.key];
        saveState();
        applyThemeUI(state.theme);
      }
    });
  }

  // ===========================================================================
  // BOOTSTRAP
  // ===========================================================================
  document.addEventListener('DOMContentLoaded', () => {
    cacheDom();
    fireworks = new FireworksOverlay(dom.fireworksCanvas);
    loadState();
    initRaceEngine();
    resetPrizeForm();
    bindEvents();
    refreshAllUI();
  });
})();

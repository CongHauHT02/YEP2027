/* ============================================================================
   FEPV YEP 2027 — 3 LUXURY THEMES RENDERER (2.5D REAL-IMAGE PARALLAX + CANVAS)
   Theme 1: Clock-in Race (bg_gate_morning -> cross-fade -> bg_lobby + Red Button)
   Theme 2: Clock-out to YEP 2027 (Sunset->Gala Tint + Glowing Red Carpet + Bell)
   Theme 3: F1 Night Grand Prix (Luxury Black-Gold-Neon Circuit + F1 Supercars)
   ============================================================================ */

(function (global) {
  'use strict';

  const THEMES = {
    clockin: {
      id: 'clockin',
      name: 'FEPV Đua Chấm Công',
      clockLabel: 'GIỜ VÀO CA / 上班打卡',
      startLabel: 'CỔNG CÔNG TY FEPV',
      finishLabel: 'MÁY CHẤM CÔNG 08:00',
      buffs: [
        { icon: '☕', label: 'Cà phê +Tốc!', positive: true },
        { icon: '⚡', label: 'Turbo KPI!', positive: true }
      ],
      debuffs: [
        { icon: '🪪', label: 'Quên thẻ từ!', positive: false }
      ],
      formatClock(elapsedSec, totalSec, finished) {
        if (finished) return '08:00:00';
        const remain = Math.max(0, totalSec - elapsedSec);
        if (remain <= 0.05) return '08:00:00';
        const s = Math.min(59, Math.max(0, 60 - Math.ceil(remain)));
        return `07:59:${String(s).padStart(2, '0')}`;
      }
    },
    clockout: {
      id: 'clockout',
      name: 'FEPV Tan Ca Vào Tiệc YEP 2027',
      clockLabel: 'GIỜ KHAI TIỆC / 晚宴倒计时',
      startLabel: 'CỔNG TAN CA FEPV',
      finishLabel: 'ĐẠI SẢNH TIỆC YEP 2027',
      buffs: [
        { icon: '✅', label: 'Hết Deadline!', positive: true },
        { icon: '🥂', label: 'Sẵn sàng tiệc!', positive: true }
      ],
      debuffs: [
        { icon: '📞', label: 'Sếp gọi họp gấp!', positive: false }
      ],
      formatClock(elapsedSec, totalSec, finished) {
        if (finished) return '17:00:00';
        const remain = Math.max(0, totalSec - elapsedSec);
        if (remain <= 0.05) return '17:00:00';
        const s = Math.min(59, Math.max(0, 60 - Math.ceil(remain)));
        return `16:59:${String(s).padStart(2, '0')}`;
      }
    },
    f1: {
      id: 'f1',
      name: 'F1 Night Grand Prix',
      clockLabel: 'FEPV NIGHT GP • LAP 1/1',
      startLabel: 'STARTING GRID',
      finishLabel: 'CHECKERED FLAG',
      buffs: [
        { icon: '🔥', label: 'NITRO BOOST!', positive: true },
        { icon: '⚡', label: 'DRS OPEN!', positive: true }
      ],
      debuffs: [
        { icon: '🛞', label: 'Kẹt góc cua!', positive: false }
      ],
      formatClock(elapsedSec, totalSec, finished) {
        const t = Math.min(totalSec, Math.max(0, elapsedSec));
        const secs = Math.floor(t);
        const ms = Math.floor((t - secs) * 1000);
        return `00:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
      }
    }
  };

  // Luxury F1 Supercar metallic palettes
  const F1_LIVERIES = [
    { body: '#0f2d69', accent: '#f5c542', trim: '#ef4444', cockpit: '#0a1628' },
    { body: '#b91c1c', accent: '#fde047', trim: '#ffffff', cockpit: '#111827' },
    { body: '#1e293b', accent: '#38bdf8', trim: '#f5c542', cockpit: '#020617' },
    { body: '#065f46', accent: '#fbbf24', trim: '#a7f3d0', cockpit: '#042f2e' },
    { body: '#d97706', accent: '#111827', trim: '#fef08a', cockpit: '#18181b' },
    { body: '#312e81', accent: '#f43f5e', trim: '#fde68a', cockpit: '#090d1f' }
  ];

  // Preload 2.5D Real-Image Backgrounds (with safe fallback if unavailable)
  const bgAssets = {
    gateYep: { img: new Image(), loaded: false },
    gate: { img: new Image(), loaded: false },
    lobby: { img: new Image(), loaded: false }
  };

  function preloadBackgrounds() {
    bgAssets.gateYep.img.onload = () => { bgAssets.gateYep.loaded = true; };
    bgAssets.gateYep.img.onerror = () => { bgAssets.gateYep.loaded = false; };
    bgAssets.gateYep.img.src = 'assets/backgrounds/bg_gate_yep.png';

    bgAssets.gate.img.onload = () => { bgAssets.gate.loaded = true; };
    bgAssets.gate.img.onerror = () => { bgAssets.gate.loaded = false; };
    bgAssets.gate.img.src = 'assets/backgrounds/bg_gate_morning.png';

    bgAssets.lobby.img.onload = () => { bgAssets.lobby.loaded = true; };
    bgAssets.lobby.img.onerror = () => { bgAssets.lobby.loaded = false; };
    bgAssets.lobby.img.src = 'assets/backgrounds/bg_lobby.png';
  }
  preloadBackgrounds();

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  // Draw a background image preserving 100% of the top sky & FEPV gate sign (dy = 0!),
  // with subtle horizontal parallax pan so the header text is NEVER cropped off!
  function drawParallaxCoverImage(ctx, img, W, H, panNorm, overscanX = 1.06) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    // Slight 5% height headroom goes cleanly behind the bottom dock, keeping top sky & gate 100% intact
    let drawH = H * 1.05;
    let drawW = drawH * imgRatio;
    const minW = W * overscanX;
    if (drawW < minW) {
      drawW = minW;
      drawH = drawW / imgRatio;
    }
    const maxPan = Math.max(0, drawW - W);
    const dx = -clamp(panNorm, 0, 1) * maxPan;
    // Anchor strictly to top (dy = 0) so blue sky + "FAR EASTERN POLYTEX (VIETNAM) LTD." stay 100% visible!
    const dy = 0;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  }

  const ThemeRenderer = {
    THEMES,
    F1_LIVERIES,
    bgAssets,

    getTheme(key) {
      return THEMES[key] || THEMES.clockin;
    },

    hasRealBackgrounds() {
      return bgAssets.gateYep.loaded || bgAssets.gate.loaded || bgAssets.lobby.loaded;
    },

    // =========================================================================
    // LAYER 1: 2.5D REAL-IMAGE PARALLAX BACKDROP (Synced to Camera Zoom & Y)
    // - Theme 1 (clockin — YEP 2027 Gala Edition): 2-Tier Independent Split!
    //   Upper Tier (y = 0 -> trackTop = 0.42*H): Top 74% of bg_gate_yep.png
    //     (fireworks, FEPV gate, lanterns, couplets & red velvet stanchions!)
    //   Lower Tier (trackTop -> bottom): Royal Red Carpet Gala Runway (#991b1b -> #7f1d1d)
    // - Theme 2 (clockout): Sunset -> Gala Lobby cross-fade + bokeh
    // =========================================================================
    drawParallaxBackdrop(ctx, camInfo, themeKey) {
      if (themeKey === 'f1') return false;
      const hasGateYep = bgAssets.gateYep.loaded;
      const hasGate = bgAssets.gate.loaded;
      const hasLobby = bgAssets.lobby.loaded;
      if (!hasGateYep && !hasGate && !hasLobby) return false;

      const { W, H, camPct, camX, startX, trackTop, camY, camZoom, shakeX, shakeY, now } = camInfo;

      ctx.save();
      ctx.translate(W * 0.5 + shakeX, H * 0.50 + shakeY);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-W * 0.5, -camY);

      if (themeKey === 'clockin') {
        // Fill twilight gala sky overflow above y=0 (safety for camera shake/zoom)
        ctx.fillStyle = '#1b264a';
        ctx.fillRect(-W * 0.3, -H * 0.3, W * 1.6, H * 0.35);

        // UPPER TIER (y = 0 .. trackTop): Anchor strictly at sourceY = 0, top 74% of bg_gate_yep.png
        // Preserves fireworks, FEPV gate lettering, red lanterns, couplets & red velvet stanchions!
        const activeGateImg = hasGateYep ? bgAssets.gateYep.img : hasGate ? bgAssets.gate.img : null;
        if (activeGateImg) {
          const img = activeGateImg;
          const srcW = img.naturalWidth;
          const srcY = 0;
          const srcH = Math.round(img.naturalHeight * 0.74);
          const drawH = trackTop;
          const tileW = Math.max(W, Math.round(drawH * (srcW / srcH)));

          const idleCamX = startX + (W * 0.5 - Math.max(276, Math.round(W * 0.24)));
          const raceDeltaX = Math.max(0, camX - idleCamX);
          const parallaxShift = raceDeltaX * 0.22;

          const startTileIdx = Math.max(0, Math.floor((parallaxShift - W * 0.35) / tileW));
          const endTileIdx = Math.ceil((parallaxShift + W * 1.35) / tileW);

          ctx.save();
          ctx.beginPath();
          ctx.rect(-W * 0.3, 0, W * 1.6, drawH);
          ctx.clip();

          if (parallaxShift < W * 0.25) {
            ctx.save();
            ctx.translate(-parallaxShift, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(img, 0, srcY, srcW, srcH, 0, 0, tileW + 1, drawH);
            ctx.restore();
          }

          for (let idx = startTileIdx; idx <= endTileIdx; idx++) {
            const tx = idx * tileW - parallaxShift;
            const isMirrored = idx >= 1 && idx % 2 === 1;

            if (!isMirrored) {
              ctx.drawImage(img, 0, srcY, srcW, srcH, tx, 0, tileW + 1, drawH);
            } else {
              ctx.save();
              ctx.translate(tx + tileW, 0);
              ctx.scale(-1, 1);
              ctx.drawImage(img, 0, srcY, srcW, srcH, 0, 0, tileW + 1, drawH);
              ctx.restore();

              // Keep mirrored gate beam cleanly forward-reading on odd race tiles
              const beamX = tx + tileW * 0.16;
              const beamY = drawH * 0.445;
              const beamW = tileW * 0.68;
              const beamH = drawH * 0.105;
              const beamGrad = ctx.createLinearGradient(0, beamY, 0, beamY + beamH);
              beamGrad.addColorStop(0, '#eef3f8');
              beamGrad.addColorStop(0.6, '#e2e9f2');
              beamGrad.addColorStop(1, '#cfd9e6');
              ctx.fillStyle = beamGrad;
              ctx.fillRect(beamX, beamY, beamW, beamH);

              ctx.fillStyle = '#1e3a6e';
              ctx.font = `900 ${Math.max(12, Math.round(beamH * 0.62))}px "Segoe UI", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('FAR EASTERN POLYTEX (VIETNAM) LTD.  •  YEP 2027', tx + tileW * 0.5, beamY + beamH * 0.52);
            }

            if (idx >= 1) {
              const seamGrad = ctx.createLinearGradient(tx - 20, 0, tx + 20, 0);
              seamGrad.addColorStop(0, 'rgba(255, 224, 150, 0)');
              seamGrad.addColorStop(0.5, 'rgba(255, 224, 150, 0.14)');
              seamGrad.addColorStop(1, 'rgba(255, 224, 150, 0)');
              ctx.fillStyle = seamGrad;
              ctx.fillRect(tx - 20, 0, 40, drawH);
            }
          }

          ctx.restore();
        } else {
          const skyGrad = ctx.createLinearGradient(0, 0, 0, trackTop);
          skyGrad.addColorStop(0, '#1e1b4b');
          skyGrad.addColorStop(1, '#7f1d1d');
          ctx.fillStyle = skyGrad;
          ctx.fillRect(-W * 0.3, 0, W * 1.6, trackTop);
        }

        // Subtle warm gala top vignette for HUD legibility
        const topShade = ctx.createLinearGradient(0, 0, 0, trackTop * 0.32);
        topShade.addColorStop(0, 'rgba(30, 8, 18, 0.36)');
        topShade.addColorStop(1, 'rgba(30, 8, 18, 0)');
        ctx.fillStyle = topShade;
        ctx.fillRect(-W * 0.3, 0, W * 1.6, trackTop * 0.32);

        // LOWER TIER BASE (trackTop -> bottom): Royal Red Carpet Gala Runway (#991b1b -> #7f1d1d)
        const carpetGrad = ctx.createLinearGradient(0, trackTop, 0, H);
        carpetGrad.addColorStop(0, '#88131d');
        carpetGrad.addColorStop(0.14, '#991b1b');
        carpetGrad.addColorStop(0.52, '#b91c1c');
        carpetGrad.addColorStop(0.84, '#7f1d1d');
        carpetGrad.addColorStop(1, '#580d14');
        ctx.fillStyle = carpetGrad;
        ctx.fillRect(-W * 0.3, trackTop, W * 1.6, H * 1.4 - trackTop);

        ctx.restore();
        return true;
      }

      // THEME 2 (Tan Ca YEP 2027): Sunset Gate -> Gala Lobby Cross-fade + Bokeh
      const lobbyBlend = smoothstep(0.40, 0.50, camPct);
      const gatePan = clamp(camPct / 0.50, 0, 1);
      const lobbyPan = clamp((camPct - 0.38) / 0.62, 0, 1);

      if (hasGate && lobbyBlend < 0.999) {
        ctx.globalAlpha = 1;
        drawParallaxCoverImage(ctx, bgAssets.gate.img, W, H, gatePan, 1.06);
      }

      if (hasLobby && lobbyBlend > 0.001) {
        ctx.globalAlpha = hasGate ? lobbyBlend : 1;
        drawParallaxCoverImage(ctx, bgAssets.lobby.img, W, H, lobbyPan, 1.06);
      }
      ctx.globalAlpha = 1;

      const topShade = ctx.createLinearGradient(0, 0, 0, H * 0.18);
      topShade.addColorStop(0, 'rgba(6, 16, 36, 0.52)');
      topShade.addColorStop(1, 'rgba(6, 16, 36, 0)');
      ctx.fillStyle = topShade;
      ctx.fillRect(-W * 0.2, -H * 0.2, W * 1.4, H * 0.38);

      const tintGrad = ctx.createLinearGradient(0, 0, 0, H);
      const rTop = Math.round(124 * (1 - lobbyBlend) + 18 * lobbyBlend);
      const gTop = Math.round(35 * (1 - lobbyBlend) + 16 * lobbyBlend);
      const bTop = Math.round(58 * (1 - lobbyBlend) + 56 * lobbyBlend);
      tintGrad.addColorStop(0, `rgba(${rTop}, ${gTop}, ${bTop}, 0.56)`);
      tintGrad.addColorStop(0.55, `rgba(92, 22, 46, ${0.42 - lobbyBlend * 0.1})`);
      tintGrad.addColorStop(1, 'rgba(18, 8, 28, 0.45)');
      ctx.fillStyle = tintGrad;
      ctx.fillRect(-W * 0.2, -H * 0.2, W * 1.4, H * 1.4);

      for (let i = 0; i < 12; i++) {
        const bx = ((i * 145 + 60 - camPct * 260) % (W + 160) + (W + 160)) % (W + 160) - 80;
        const by = H * (0.14 + (i % 3) * 0.08) + Math.sin(now * 0.002 + i) * 6;
        const pulse = 0.55 + 0.45 * Math.sin(now * 0.004 + i * 1.7);
        const bGrad = ctx.createRadialGradient(bx, by, 2, bx, by, 28);
        bGrad.addColorStop(0, `rgba(254, 240, 138, ${0.8 * pulse})`);
        bGrad.addColorStop(0.45, `rgba(245, 158, 11, ${0.32 * pulse})`);
        bGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(bx, by, 28, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      return true;
    },

    // =========================================================================
    // LAYER 2: WORLD-SPACE TRACK OVERLAYS, MOTION GUIDES, FINISH LINE & PODIUM
    // =========================================================================
    drawWorld(ctx, world, themeKey, hasBackdrop) {
      if (themeKey === 'f1') {
        this.drawF1World(ctx, world);
      } else if (hasBackdrop) {
        if (themeKey === 'clockout') {
          this.drawClockOutWorldOverlay(ctx, world);
        } else {
          this.drawClockInWorldOverlay(ctx, world);
        }
      } else {
        // Safe procedural Canvas fallback if images are missing
        if (themeKey === 'clockout') {
          this.drawClockOutFallback(ctx, world);
        } else {
          this.drawClockInFallback(ctx, world);
        }
      }

      // Draw illuminated Prize Showcase Podium right past the Finish Line
      this.drawPrizePodium(ctx, world, themeKey);
    },

    // =========================================================================
    // THEME 1 LOWER TIER TRACK: Curb + 7-Lane Bright Asphalt + Giant Start Line
    // + Bold 25% / 50% / 75% (TĂNG TỐC!) / 85% (BỨT PHÁ!) Road Zones + Clock-In
    // =========================================================================
    drawClockInWorldOverlay(ctx, w) {
      const { startX, finishX, trackTop, trackBottom, viewLeft, viewRight, worldBottom, finishTriggered, finishFlash, now } = w;
      const trackH = trackBottom - trackTop;

      ctx.save();

      // 1. Royal Gold & Crimson Gala Carpet Top Trim along trackTop (harmonizes with velvet stanchions!)
      const curbH = 10;
      ctx.fillStyle = 'rgba(40, 4, 8, 0.32)';
      ctx.fillRect(viewLeft - 240, trackTop + curbH, viewRight - viewLeft + 480, 6);

      ctx.fillStyle = '#4c0d16';
      ctx.fillRect(viewLeft - 240, trackTop - 2, viewRight - viewLeft + 480, curbH);
      // Gleaming Gold Top Carpet Runner Border
      ctx.fillStyle = '#f5c542';
      ctx.fillRect(viewLeft - 240, trackTop + 4, viewRight - viewLeft + 480, 5);
      ctx.fillStyle = 'rgba(254, 249, 195, 0.72)';
      ctx.fillRect(viewLeft - 240, trackTop + 4, viewRight - viewLeft + 480, 1.5);

      // 1B. Royal Crimson & Gold Event Banners lined neatly along the curb (trackTop)
      this.drawCurbEventBanners(ctx, startX, finishX, trackTop, viewLeft, viewRight);

      // Gleaming Gold Bottom Carpet Runner Border cleanly marking trackBottom above .stage-dock
      ctx.fillStyle = '#f5c542';
      ctx.fillRect(viewLeft - 240, trackBottom - 5, viewRight - viewLeft + 480, 5);
      ctx.fillStyle = '#4c0d16';
      ctx.fillRect(viewLeft - 240, trackBottom, viewRight - viewLeft + 480, Math.max(120, worldBottom - trackBottom));

      // 2. Crisp 7 Gala Carpet Running Lanes (luminous Gold dashed lines!)
      const laneCount = 7;
      const roadStartY = trackTop + curbH + 2;
      const roadUsableH = trackBottom - 6 - roadStartY;
      for (let i = 1; i < laneCount; i++) {
        const ly = roadStartY + (roadUsableH / laneCount) * i;
        const isCenter = i === 3 || i === 4;
        ctx.strokeStyle = isCenter ? 'rgba(254, 240, 138, 0.68)' : 'rgba(245, 197, 66, 0.45)';
        ctx.lineWidth = isCenter ? 2.6 : 1.8;
        ctx.setLineDash([40, 26]);
        ctx.beginPath();
        ctx.moveTo(viewLeft - 240, ly);
        ctx.lineTo(viewRight + 240, ly);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Subtle warm golden carpet shimmer bands for exhilarating motion sense
      const jointW = 280;
      const firstJoint = Math.floor((viewLeft - 240) / jointW) * jointW;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.14)';
      ctx.lineWidth = 2;
      for (let jx = firstJoint; jx <= viewRight + 240; jx += jointW) {
        ctx.beginPath();
        ctx.moveTo(jx, roadStartY);
        ctx.lineTo(jx, trackBottom - 6);
        ctx.stroke();
      }

      // 3. BOLD MILESTONE BANDS & HIGH-ENERGY BOOST ZONES (25%, 50%, 75% TĂNG TỐC!, 85% BỨT PHÁ!)
      const raceLen = finishX - startX;
      const milestones = [
        { pct: 0.25, bandW: 26, title: '25%', sub: 'CHẶNG 1', style: 'standard' },
        { pct: 0.50, bandW: 30, title: '50% • NỬA ĐƯỜNG', sub: 'HALFWAY', style: 'standard' },
        { pct: 0.75, bandW: 38, title: '⚡ TĂNG TỐC!', sub: '75% • BOOST ZONE', style: 'boost' },
        { pct: 0.85, bandW: 44, title: '🔥 BỨT PHÁ! 5 GIÂY CUỐI', sub: '85% • FINAL SPRINT', style: 'final' }
      ];

      milestones.forEach((m) => {
        const mx = startX + raceLen * m.pct;
        if (mx < viewLeft - 420 || mx > viewRight + 420) return;
        this.drawMilestoneZone(ctx, mx, roadStartY, trackBottom - 4, m, now);
      });

      // 4. GIANT ATHLETIC START LINE (36px wide + Stenciled "XUẤT PHÁT • START" + 2 START Flags!)
      if (startX > viewLeft - 380 && startX < viewRight + 380) {
        this.drawGiantStartLine(ctx, startX, roadStartY, trackBottom - 4, trackTop);
      }

      // 5. FINISH LINE: Laser Strip + Floating Overhead Clock-In LED + GIANT RED PUSH BUTTON
      if (finishX > viewLeft - 450 && finishX < viewRight + 450) {
        this.drawClockInFinishElements(ctx, finishX, trackTop, trackBottom, finishTriggered, finishFlash, now);
      }

      ctx.restore();
    },

    // Vibrant Trackside Event Banners along trackTop curb (skipping Start/Milestone/Finish sign zones!)
    drawCurbEventBanners(ctx, startX, finishX, curbY, viewLeft, viewRight) {
      const raceLen = finishX - startX;
      const reservedXs = [
        startX,
        startX + raceLen * 0.25,
        startX + raceLen * 0.50,
        startX + raceLen * 0.75,
        startX + raceLen * 0.85,
        finishX
      ];

      const bannerDefs = [
        { text: '★ FEPV YEP 2027 ★', bg: '#6b0f1a', border: '#fde047', fg: '#fef08a' },
        { text: 'LUCKY RACE 2027', bg: '#d97706', border: '#fef08a', fg: '#450a0a' },
        { text: 'CHÚC MỪNG NĂM MỚI 2027', bg: '#991b1b', border: '#f5c542', fg: '#fef9c3' },
        { text: 'ĐÚNG GIỜ 08:00', bg: '#7f1d1d', border: '#fde047', fg: '#ffffff' }
      ];

      const spacing = 360;
      const firstIdx = Math.floor((viewLeft - 260) / spacing);
      const lastIdx = Math.ceil((viewRight + 260) / spacing);

      ctx.save();
      for (let i = firstIdx; i <= lastIdx; i++) {
        const bx = i * spacing;
        if (bx < startX - 420 || bx > finishX - 180) continue;
        // Skip if close to Start, Milestone, or Finish signage
        let tooClose = false;
        for (let k = 0; k < reservedXs.length; k++) {
          if (Math.abs(bx - reservedXs[k]) < 175) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        const def = bannerDefs[((i % bannerDefs.length) + bannerDefs.length) % bannerDefs.length];
        const bw = def.text.length > 18 ? 204 : 154;
        const bh = 22;
        const x0 = bx - bw / 2;
        const y0 = curbY - bh - 4;

        // Subtle support feet resting on curb
        ctx.fillStyle = '#334155';
        ctx.fillRect(x0 + 18, curbY - 5, 4, 5);
        ctx.fillRect(x0 + bw - 22, curbY - 5, 4, 5);

        roundRectPath(ctx, x0, y0, bw, bh, 5);
        ctx.fillStyle = def.bg;
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = def.border;
        ctx.stroke();

        ctx.fillStyle = def.fg;
        ctx.font = '900 10.5px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(def.text, bx, y0 + bh * 0.52);
      }
      ctx.restore();
    },

    drawGiantStartLine(ctx, startX, yTop, yBottom, curbY) {
      const h = yBottom - yTop;
      const bandW = 36;
      const x0 = startX - bandW / 2;

      ctx.save();

      // Bold gold outer borders flanking the 36px Start Band
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x0 - 4, yTop, 4, h);
      ctx.fillRect(x0 + bandW, yTop, 4, h);

      // Alternating crisp White & FEPV Navy athletic checkered blocks across full road height
      const sq = 18;
      const rows = Math.ceil(h / sq);
      for (let r = 0; r < rows; r++) {
        const ry = yTop + r * sq;
        const rh = Math.min(sq, yBottom - ry);
        for (let c = 0; c < 2; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#0f2557';
          ctx.fillRect(x0 + c * 18, ry, 18, rh);
        }
      }

      // Large Stenciled Road Text "XUẤT PHÁT • START" painted cleanly right after the Start Line
      // with generous breathing room so centered runner tags (x = startX - 55) NEVER cover it!
      ctx.save();
      ctx.translate(x0 + bandW + 32, yTop + h * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.font = '900 22px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(11, 27, 58, 0.85)';
      ctx.strokeText('XUẤT PHÁT  •  START', 0, 0);
      ctx.fillStyle = '#fef08a';
      ctx.fillText('XUẤT PHÁT  •  START', 0, 0);
      ctx.restore();

      // Two crisp START Flag / Sign Posts standing proudly at top curb edge (trackTop)
      [-26, 26].forEach((dx) => {
        const px = startX + dx;
        // Pole
        ctx.fillStyle = '#0f2557';
        ctx.fillRect(px - 2.5, curbY - 58, 5, 58);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(px, curbY - 60, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Overhead START Banner spanning between the two posts
      roundRectPath(ctx, startX - 54, curbY - 54, 108, 30, 8);
      ctx.fillStyle = '#0f2557';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#fde047';
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 13px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚑ START', startX, curbY - 39);

      ctx.restore();
    },

    drawMilestoneZone(ctx, mx, yTop, yBottom, m, now) {
      const h = yBottom - yTop;
      const bw = m.bandW;
      const x0 = mx - bw / 2;
      const pulse = 0.65 + 0.35 * Math.sin(now * 0.008);

      ctx.save();

      if (m.style === 'standard') {
        // Bold 26-30px painted navy & white-gold road marker band
        ctx.fillStyle = 'rgba(15, 37, 87, 0.72)';
        ctx.fillRect(x0, yTop, bw, h);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x0, yTop, 4, h);
        ctx.fillRect(x0 + bw - 4, yTop, 4, h);

        // Crisp stenciled vertical text inside/beside band
        ctx.save();
        ctx.translate(mx + bw * 0.5 + 24, yTop + h * 0.5);
        ctx.rotate(-Math.PI / 2);
        ctx.font = '900 22px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = 'rgba(11, 27, 58, 0.85)';
        ctx.strokeText(m.title, 0, 0);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(m.title, 0, 0);
        ctx.restore();

        // Top curb milestone board
        roundRectPath(ctx, mx - 68, yTop - 44, 136, 28, 7);
        ctx.fillStyle = '#0f2557';
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.font = '900 12px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(m.title, mx, yTop - 30);
      } else {
        // HIGH-ENERGY BOOST (75%) & FINAL SPRINT (85%) ZONES!
        const isFinal = m.style === 'final';
        const glowColor = isFinal ? `rgba(239, 68, 68, ${0.42 * pulse})` : `rgba(245, 158, 11, ${0.42 * pulse})`;
        const bandColorA = isFinal ? '#f97316' : '#facc15';
        const bandColorB = isFinal ? '#dc2626' : '#d97706';

        // Radiant glow strip extending across track
        const glowGrad = ctx.createLinearGradient(x0 - 45, 0, x0 + bw + 140, 0);
        glowGrad.addColorStop(0, 'rgba(255,255,255,0)');
        glowGrad.addColorStop(0.28, glowColor);
        glowGrad.addColorStop(0.6, glowColor);
        glowGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = glowGrad;
        ctx.fillRect(x0 - 45, yTop, bw + 185, h);

        // Bold 38-44px Diagonal Hazard / Turbo Band spanning full track height
        const bandGrad = ctx.createLinearGradient(x0, yTop, x0 + bw, yBottom);
        bandGrad.addColorStop(0, bandColorA);
        bandGrad.addColorStop(0.5, bandColorB);
        bandGrad.addColorStop(1, bandColorA);
        ctx.fillStyle = bandGrad;
        ctx.fillRect(x0, yTop, bw, h);

        // Crisp white edge highlights
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x0, yTop, 4, h);
        ctx.fillRect(x0 + bw - 4, yTop, 4, h);

        // Giant Painted Speed Chevrons ">>>" across 4 lanes right after the band!
        const chevronRows = 4;
        for (let r = 0; r < chevronRows; r++) {
          const cy = yTop + ((r + 0.5) / chevronRows) * h;
          for (let k = 0; k < 3; k++) {
            const cx = x0 + bw + 26 + k * 28;
            const alpha = (0.95 - k * 0.22) * (0.78 + 0.22 * pulse);
            ctx.strokeStyle = isFinal
              ? `rgba(254, 226, 226, ${alpha})`
              : `rgba(254, 249, 195, ${alpha})`;
            ctx.lineWidth = 6;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(cx - 10, cy - 16);
            ctx.lineTo(cx + 8, cy);
            ctx.lineTo(cx - 10, cy + 16);
            ctx.stroke();
          }
        }

        // Giant Bold Outlined Road Typography (font 900 24px!) painted along the track
        ctx.save();
        ctx.translate(mx - bw * 0.5 - 26, yTop + h * 0.5);
        ctx.rotate(-Math.PI / 2);
        ctx.font = '900 24px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = isFinal ? '#7f1d1d' : '#78350f';
        ctx.strokeText(m.title, 0, 0);
        ctx.fillStyle = isFinal ? '#fef08a' : '#ffffff';
        ctx.fillText(m.title, 0, 0);
        ctx.restore();

        // Bold Glowing Curb Banner Board at top of track
        const boardW = isFinal ? 216 : 164;
        roundRectPath(ctx, mx - boardW / 2, yTop - 48, boardW, 34, 9);
        ctx.fillStyle = isFinal ? '#b91c1c' : '#b45309';
        ctx.shadowColor = isFinal ? '#ef4444' : '#f59e0b';
        ctx.shadowBlur = 16 * pulse;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 13.5px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(m.title, mx, yTop - 31);
      }

      ctx.restore();
    },

    drawClockInFinishElements(ctx, finishX, trackTop, trackBottom, finishTriggered, finishFlash, now) {
      const trackH = trackBottom - trackTop;

      // Glowing Check-In Floor Strip
      const matGrad = ctx.createLinearGradient(finishX - 36, 0, finishX + 36, 0);
      matGrad.addColorStop(0, 'rgba(15, 37, 79, 0.05)');
      matGrad.addColorStop(0.5, finishTriggered ? 'rgba(16, 185, 129, 0.48)' : 'rgba(220, 38, 38, 0.36)');
      matGrad.addColorStop(1, 'rgba(15, 37, 79, 0.05)');
      ctx.fillStyle = matGrad;
      ctx.fillRect(finishX - 36, trackTop, 72, trackH);

      // Crisp Finish Laser Line
      ctx.save();
      ctx.strokeStyle = finishTriggered ? '#10b981' : '#ef4444';
      ctx.lineWidth = 6;
      ctx.shadowColor = finishTriggered ? '#10b981' : '#ef4444';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(finishX, trackTop);
      ctx.lineTo(finishX, trackBottom);
      ctx.stroke();
      ctx.restore();

      // Sleek Metallic Biometric Terminal Pillar standing right on floor edge
      ctx.fillStyle = '#0c1f45';
      ctx.fillRect(finishX - 11, trackTop - 112, 22, 118);
      ctx.fillStyle = '#f5c542';
      ctx.fillRect(finishX - 2.5, trackTop - 110, 5, 112);

      // Overhead LED Status Board
      roundRectPath(ctx, finishX - 108, trackTop - 126, 216, 62, 12);
      ctx.fillStyle = 'rgba(7, 19, 44, 0.94)';
      ctx.fill();
      ctx.strokeStyle = finishTriggered ? '#10b981' : '#f5c542';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = finishTriggered ? '#10b981' : '#ef4444';
      ctx.font = '900 17px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(finishTriggered ? '✓ TÍT! ĐÚNG GIỜ!' : 'MÁY CHẤM CÔNG FEPV', finishX, trackTop - 104);
      ctx.fillStyle = finishTriggered ? '#a7f3d0' : '#fde68a';
      ctx.font = '700 12.5px "Segoe UI", sans-serif';
      ctx.fillText(finishTriggered ? '打卡成功 • CHÚC MỪNG' : 'NHẤN NÚT ĐỎ • 08:00:00', finishX, trackTop - 80);

      // GIANT RED PUSH BUTTON Pedestal positioned right on the marble floor center!
      const btnX = finishX + 20;
      const btnY = trackTop + trackH * 0.44;
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);

      // Floor shadow under pedestal
      ctx.fillStyle = 'rgba(6, 16, 36, 0.42)';
      ctx.beginPath();
      ctx.ellipse(btnX, btnY + 66, 28, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Chrome pedestal stand
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(btnX - 9, btnY, 18, 62);
      ctx.fillStyle = '#f5c542';
      ctx.fillRect(btnX - 22, btnY + 56, 44, 9);

      // Outer luminous metallic ring
      ctx.save();
      ctx.beginPath();
      ctx.arc(btnX, btnY, 36, 0, Math.PI * 2);
      ctx.fillStyle = '#f1f5f9';
      ctx.shadowColor = finishTriggered ? '#10b981' : 'rgba(220, 38, 38, 0.85)';
      ctx.shadowBlur = finishTriggered ? 40 : 18 + pulse * 14;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0f254f';
      ctx.stroke();

      // Big Red Button -> Turns Emerald Green on Contact!
      const bGrad = ctx.createRadialGradient(btnX - 8, btnY - 10, 4, btnX, btnY, 28);
      if (finishTriggered) {
        bGrad.addColorStop(0, '#a7f3d0');
        bGrad.addColorStop(0.5, '#10b981');
        bGrad.addColorStop(1, '#047857');
      } else {
        bGrad.addColorStop(0, '#fca5a5');
        bGrad.addColorStop(0.45, '#ef4444');
        bGrad.addColorStop(1, '#991b1b');
      }
      ctx.beginPath();
      ctx.arc(btnX, btnY, 27, 0, Math.PI * 2);
      ctx.fillStyle = bGrad;
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 10.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(finishTriggered ? 'TÍT!' : 'CHẤM', btnX, btnY - 5);
      ctx.fillText(finishTriggered ? 'OK ✓' : 'CÔNG', btnX, btnY + 7);
      ctx.restore();

      // Expanding Green Shockwave Ring on Touch
      if (finishTriggered && finishFlash > 0) {
        ctx.save();
        const radius = 36 + (1 - finishFlash) * 260;
        ctx.beginPath();
        ctx.arc(btnX, btnY, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(16, 185, 129, ${finishFlash * 0.92})`;
        ctx.lineWidth = 8 * finishFlash;
        ctx.stroke();
        ctx.restore();
      }
    },

    // =========================================================================
    // THEME 2 WORLD OVERLAY (Glowing Red Carpet + Gold Stanchions + Gala Bell)
    // =========================================================================
    drawClockOutWorldOverlay(ctx, w) {
      const { startX, finishX, trackTop, trackBottom, viewLeft, viewRight, finishTriggered, finishFlash, now } = w;
      const trackH = trackBottom - trackTop;

      ctx.save();
      // Plush Glowing Red Carpet laid directly across the floor perspective!
      const carpetGrad = ctx.createLinearGradient(0, trackTop, 0, trackBottom);
      carpetGrad.addColorStop(0, 'rgba(127, 29, 29, 0.84)');
      carpetGrad.addColorStop(0.18, 'rgba(185, 28, 28, 0.88)');
      carpetGrad.addColorStop(0.5, 'rgba(220, 38, 38, 0.86)');
      carpetGrad.addColorStop(0.82, 'rgba(185, 28, 28, 0.88)');
      carpetGrad.addColorStop(1, 'rgba(127, 29, 29, 0.90)');
      ctx.fillStyle = carpetGrad;
      ctx.fillRect(viewLeft - 200, trackTop, viewRight - viewLeft + 400, trackH);

      // Gold woven carpet borders
      ctx.fillStyle = '#fde047';
      ctx.fillRect(viewLeft - 200, trackTop + 3, viewRight - viewLeft + 400, 5);
      ctx.fillRect(viewLeft - 200, trackBottom - 8, viewRight - viewLeft + 400, 5);

      // Scrolling carpet weave reflections
      const step = 220;
      const firstS = Math.floor((viewLeft - 200) / step) * step;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.18)';
      ctx.lineWidth = 2;
      for (let x = firstS; x <= viewRight + 200; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, trackTop + 8);
        ctx.lineTo(x - 30, trackBottom - 8);
        ctx.stroke();

        // Brass stanchions along top edge of carpet
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x, trackTop - 22);
        ctx.quadraticCurveTo(x + step / 2, trackTop - 6, x + step, trackTop - 22);
        ctx.stroke();

        ctx.fillStyle = '#fde047';
        ctx.fillRect(x - 2.5, trackTop - 28, 5, 30);
        ctx.beginPath();
        ctx.arc(x, trackTop - 30, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.18)';
        ctx.lineWidth = 2;
      }

      // Starting Line
      if (startX > viewLeft - 200 && startX < viewRight + 200) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(startX - 4, trackTop, 8, trackH);
      }

      // FINISH LINE: YEP 2027 Gala Arch + Golden Opening Bell
      if (finishX > viewLeft - 450 && finishX < viewRight + 450) {
        this.drawClockOutFinishElements(ctx, finishX, trackTop, trackBottom, finishTriggered, finishFlash, now);
      }
      ctx.restore();
    },

    drawClockOutFinishElements(ctx, finishX, trackTop, trackBottom, finishTriggered, finishFlash, now) {
      const trackH = trackBottom - trackTop;

      ctx.save();
      ctx.fillStyle = finishTriggered ? 'rgba(253, 224, 71, 0.55)' : 'rgba(253, 224, 71, 0.25)';
      ctx.fillRect(finishX - 24, trackTop, 48, trackH);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 5;
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.moveTo(finishX, trackTop);
      ctx.lineTo(finishX, trackBottom);
      ctx.stroke();
      ctx.restore();

      // Overhead Gala Header
      roundRectPath(ctx, finishX - 130, trackTop - 128, 260, 68, 16);
      const archGrad = ctx.createLinearGradient(finishX - 130, trackTop - 128, finishX + 130, trackTop - 60);
      archGrad.addColorStop(0, '#451a03');
      archGrad.addColorStop(0.5, '#78350f');
      archGrad.addColorStop(1, '#451a03');
      ctx.fillStyle = archGrad;
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = '900 20px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★ YEP 2027 GALA ★', finishX, trackTop - 103);
      ctx.fillStyle = '#fff';
      ctx.font = '700 12.5px "Segoe UI", sans-serif';
      ctx.fillText(finishTriggered ? '🥂 KHAI TIỆC VINH DANH! 🥂' : 'CỔNG TIỆC TẤT NIÊN FEPV', finishX, trackTop - 78);

      // Golden Opening Bell
      const bellX = finishX + 16;
      const bellY = trackTop + trackH * 0.42;
      const swing = finishTriggered ? Math.sin(now * 0.03) * 0.28 : Math.sin(now * 0.004) * 0.05;

      ctx.save();
      ctx.translate(bellX, bellY - 20);
      ctx.rotate(swing);
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = finishTriggered ? 34 : 18;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-20, 32);
      ctx.quadraticCurveTo(-16, 4, 0, 0);
      ctx.quadraticCurveTo(16, 4, 20, 32);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 36, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (finishTriggered && finishFlash > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(bellX, bellY, 34 + (1 - finishFlash) * 280, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(253, 224, 71, ${finishFlash})`;
        ctx.lineWidth = 8 * finishFlash;
        ctx.stroke();
        ctx.restore();
      }
    },

    // =========================================================================
    // SAFE PROCEDURAL FALLBACKS (If assets/backgrounds/ PNGs are ever missing)
    // =========================================================================
    drawClockInFallback(ctx, w) {
      const { startX, finishX, trackTop, trackBottom, viewLeft, viewRight, worldTop, worldBottom, finishTriggered, finishFlash, now } = w;
      const wallGrad = ctx.createLinearGradient(0, worldTop, 0, trackTop);
      wallGrad.addColorStop(0, '#0c1f45');
      wallGrad.addColorStop(0.35, '#e2e8f0');
      wallGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(viewLeft - 200, worldTop, viewRight - viewLeft + 400, trackTop - worldTop);

      const floorGrad = ctx.createLinearGradient(0, trackTop, 0, worldBottom);
      floorGrad.addColorStop(0, '#f1f5f9');
      floorGrad.addColorStop(0.6, '#e2e8f0');
      floorGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(viewLeft - 200, trackTop, viewRight - viewLeft + 400, worldBottom - trackTop);

      this.drawClockInWorldOverlay(ctx, w);
      if (finishX > viewLeft - 450 && finishX < viewRight + 450) {
        this.drawClockInFinishElements(ctx, finishX, trackTop, trackBottom, finishTriggered, finishFlash, now);
      }
    },

    drawClockOutFallback(ctx, w) {
      const { trackTop, viewLeft, viewRight, worldTop, worldBottom } = w;
      const skyGrad = ctx.createLinearGradient(0, worldTop, 0, trackTop);
      skyGrad.addColorStop(0, '#7c2d12');
      skyGrad.addColorStop(0.5, '#312e81');
      skyGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(viewLeft - 200, worldTop, viewRight - viewLeft + 400, worldBottom - worldTop);
      this.drawClockOutWorldOverlay(ctx, w);
    },

    // =========================================================================
    // THEME 3: F1 NIGHT GRAND PRIX (Luxury Carbon-Gold-Neon Circuit)
    // =========================================================================
    drawF1World(ctx, w) {
      const { startX, finishX, trackTop, trackBottom, viewLeft, viewRight, worldTop, worldBottom, finishTriggered, finishFlash } = w;
      const trackH = trackBottom - trackTop;

      // 1. Night Stadium Sky + Floodlight Beams
      const skyGrad = ctx.createLinearGradient(0, worldTop, 0, trackTop);
      skyGrad.addColorStop(0, '#02040a');
      skyGrad.addColorStop(0.65, '#090f21');
      skyGrad.addColorStop(1, '#111827');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(viewLeft - 200, worldTop, viewRight - viewLeft + 400, trackTop - worldTop);

      const towerStep = 650;
      const firstTower = Math.floor((viewLeft - 300) / towerStep) * towerStep;
      for (let tx = firstTower; tx <= viewRight + 300; tx += towerStep) {
        const coneGrad = ctx.createLinearGradient(tx, worldTop + 20, tx, trackTop);
        coneGrad.addColorStop(0, 'rgba(253, 224, 71, 0.24)');
        coneGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(tx - 18, worldTop + 26);
        ctx.lineTo(tx + 18, worldTop + 26);
        ctx.lineTo(tx + 150, trackTop);
        ctx.lineTo(tx - 150, trackTop);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(tx - 24, worldTop + 18, 48, 8);

        roundRectPath(ctx, tx + 90, trackTop - 44, 340, 32, 4);
        ctx.fillStyle = '#0b1120';
        ctx.fill();
        ctx.strokeStyle = '#f5c542';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#f5c542';
        ctx.font = '900 13px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('FEPV GRAND PRIX 2027  •  LUXURY NIGHT RACE', tx + 260, trackTop - 28);
      }

      // 2. Carbon Black Asphalt Track
      const roadGrad = ctx.createLinearGradient(0, trackTop, 0, trackBottom);
      roadGrad.addColorStop(0, '#0c0f17');
      roadGrad.addColorStop(0.5, '#181e2c');
      roadGrad.addColorStop(1, '#0c0f17');
      ctx.fillStyle = roadGrad;
      ctx.fillRect(viewLeft - 200, trackTop, viewRight - viewLeft + 400, trackH);

      // Red & Gold Alternating F1 Apex Curbs
      const curbW = 48;
      const firstCurb = Math.floor((viewLeft - 200) / curbW) * curbW;
      for (let cx = firstCurb; cx <= viewRight + 200; cx += curbW) {
        const isRed = Math.abs(Math.floor(cx / curbW)) % 2 === 0;
        ctx.fillStyle = isRed ? '#dc2626' : '#f5c542';
        ctx.fillRect(cx, trackTop, curbW, 10);
        ctx.fillRect(cx, trackBottom - 10, curbW, 10);
      }

      // Glowing Gold Dashed Racing Lanes
      for (let i = 1; i < 6; i++) {
        const ly = trackTop + (trackH / 6) * i;
        ctx.strokeStyle = 'rgba(245, 197, 66, 0.22)';
        ctx.lineWidth = 2;
        ctx.setLineDash([42, 36]);
        ctx.beginPath();
        ctx.moveTo(viewLeft - 200, ly);
        ctx.lineTo(viewRight + 200, ly);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Distance Markers on asphalt
      const raceLen = finishX - startX;
      [0.25, 0.5, 0.75, 0.9].forEach((pct) => {
        const mx = startX + raceLen * pct;
        if (mx < viewLeft - 150 || mx > viewRight + 150) return;
        ctx.fillStyle = 'rgba(245, 197, 66, 0.22)';
        ctx.font = '900 24px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pct === 0.9 ? 'NITRO ZONE >>>' : `${Math.round((1 - pct) * 1000)}M`, mx, trackTop + trackH * 0.52);
      });

      ctx.fillStyle = '#05070e';
      ctx.fillRect(viewLeft - 200, trackBottom, viewRight - viewLeft + 400, worldBottom - trackBottom);

      if (startX > viewLeft - 200 && startX < viewRight + 200) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(startX - 4, trackTop + 10, 8, trackH - 20);
      }

      // 3. Checkered Strip + Carbon-Gold F1 Gantry
      if (finishX > viewLeft - 450 && finishX < viewRight + 450) {
        const sq = 18;
        const rows = Math.ceil((trackH - 20) / sq);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < 3; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#090d16';
            ctx.fillRect(finishX - 27 + c * sq, trackTop + 10 + r * sq, sq, sq);
          }
        }

        roundRectPath(ctx, finishX - 130, trackTop - 136, 260, 64, 10);
        ctx.fillStyle = '#090d16';
        ctx.fill();
        ctx.strokeStyle = finishTriggered ? '#10b981' : '#ef4444';
        ctx.lineWidth = 3;
        ctx.stroke();

        for (let i = 0; i < 5; i++) {
          const lx = finishX - 80 + i * 40;
          const ly = trackTop - 114;
          ctx.beginPath();
          ctx.arc(lx, ly, 8.5, 0, Math.PI * 2);
          ctx.fillStyle = finishTriggered ? '#10b981' : '#ef4444';
          ctx.fill();
        }

        ctx.fillStyle = '#fde68a';
        ctx.font = '900 13.5px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(finishTriggered ? 'CHECKERED FLAG • WINNER!' : 'FEPV NIGHT GRAND PRIX FINISH', finishX, trackTop - 88);

        if (finishTriggered && finishFlash > 0) {
          ctx.save();
          ctx.fillStyle = `rgba(253, 224, 71, ${finishFlash * 0.35})`;
          ctx.fillRect(finishX - 45, trackTop, 90, trackH);
          ctx.restore();
        }
      }
    },

    // =========================================================================
    // ILLUMINATED PRIZE PODIUM BEHIND FINISH LINE (ALL 3 THEMES)
    // =========================================================================
    drawPrizePodium(ctx, w, themeKey) {
      const { finishX, trackTop, trackBottom, viewRight, activePrize, prizeImageEl, now } = w;
      if (!activePrize) return;
      const podiumX = finishX + 230;
      if (podiumX - 200 > viewRight) return;

      const trackH = trackBottom - trackTop;
      const baseY = trackTop + trackH * 0.72;
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.005);

      ctx.save();

      // Upward Golden Spotlight behind Prize Pedestal
      const spotGrad = ctx.createLinearGradient(podiumX, baseY - 230, podiumX, baseY + 20);
      spotGrad.addColorStop(0, 'rgba(253, 224, 71, 0.02)');
      spotGrad.addColorStop(0.55, `rgba(253, 224, 71, ${0.18 + pulse * 0.1})`);
      spotGrad.addColorStop(1, 'rgba(245, 158, 11, 0.34)');
      ctx.fillStyle = spotGrad;
      ctx.beginPath();
      ctx.moveTo(podiumX - 50, baseY - 230);
      ctx.lineTo(podiumX + 50, baseY - 230);
      ctx.lineTo(podiumX + 130, baseY + 20);
      ctx.lineTo(podiumX - 130, baseY + 20);
      ctx.closePath();
      ctx.fill();

      // Glowing Podium Base Ellipse resting on floor
      ctx.fillStyle = themeKey === 'clockin' ? 'rgba(11, 27, 58, 0.88)' : 'rgba(20, 14, 4, 0.9)';
      ctx.beginPath();
      ctx.ellipse(podiumX, baseY + 8, 112, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#f5c542';
      ctx.stroke();

      // Pedestal Showcase Card rising cleanly above floor
      const cardW = 212;
      const cardH = 184;
      const cardX = podiumX - cardW / 2;
      const cardY = baseY - cardH - 4;

      roundRectPath(ctx, cardX, cardY, cardW, cardH, 14);
      const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      cardGrad.addColorStop(0, 'rgba(13, 30, 68, 0.94)');
      cardGrad.addColorStop(1, 'rgba(6, 14, 34, 0.96)');
      ctx.fillStyle = cardGrad;
      ctx.shadowColor = 'rgba(245, 197, 66, 0.55)';
      ctx.shadowBlur = 22;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#fde047';
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Top Gold Ribbon Label
      roundRectPath(ctx, cardX + 16, cardY - 13, cardW - 32, 24, 12);
      ctx.fillStyle = '#f5c542';
      ctx.fill();
      ctx.fillStyle = '#09142b';
      ctx.font = '900 10.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GIẢI THƯỞNG LƯỢT NÀY', podiumX, cardY - 1);

      // Prize Image or Golden Trophy Vector
      const imgBoxSize = 82;
      const imgX = podiumX - imgBoxSize / 2;
      const imgY = cardY + 20;

      if (prizeImageEl && prizeImageEl.complete && prizeImageEl.naturalWidth > 0) {
        ctx.save();
        roundRectPath(ctx, imgX, imgY, imgBoxSize, imgBoxSize, 10);
        ctx.clip();
        ctx.drawImage(prizeImageEl, imgX, imgY, imgBoxSize, imgBoxSize);
        ctx.restore();
        roundRectPath(ctx, imgX, imgY, imgBoxSize, imgBoxSize, 10);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        this.drawVectorTrophy(ctx, podiumX, imgY + 42, 0.88);
      }

      ctx.fillStyle = '#fde68a';
      ctx.font = '800 12.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      const tierText = activePrize.name.length > 25 ? activePrize.name.slice(0, 24) + '…' : activePrize.name;
      ctx.fillText(tierText, podiumX, cardY + 124);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 14px "Segoe UI", sans-serif';
      const rewardText = activePrize.reward.length > 23 ? activePrize.reward.slice(0, 22) + '…' : activePrize.reward;
      ctx.fillText(rewardText, podiumX, cardY + 146);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 10.5px "Segoe UI", sans-serif';
      ctx.fillText(`Số lượng: ${activePrize.quantity} suất${activePrize.isVip ? ' • VIP' : ''}`, podiumX, cardY + 167);

      ctx.restore();
    },

    drawVectorTrophy(ctx, cx, cy, scale = 1) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      const glow = ctx.createRadialGradient(0, -6, 4, 0, -6, 42);
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
      glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -6, 42, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-20, -14, 10, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(20, -14, 10, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();

      const cupGrad = ctx.createLinearGradient(-20, -30, 20, 10);
      cupGrad.addColorStop(0, '#fef08a');
      cupGrad.addColorStop(0.5, '#f59e0b');
      cupGrad.addColorStop(1, '#b45309');
      ctx.fillStyle = cupGrad;
      ctx.beginPath();
      ctx.moveTo(-22, -30);
      ctx.lineTo(22, -30);
      ctx.quadraticCurveTo(18, 4, 0, 8);
      ctx.quadraticCurveTo(-18, 4, -22, -30);
      ctx.closePath();
      ctx.fill();

      ctx.fillRect(-5, 6, 10, 18);
      ctx.fillStyle = '#78350f';
      roundRectPath(ctx, -20, 22, 40, 12, 3);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-14, 25, 28, 4);

      ctx.restore();
    },

    // =========================================================================
    // THEME 3 RACER: HIGH-DETAIL F1 LUXURY SUPERCAR + NITRO BOOST FLAMES
    // =========================================================================
    drawF1Car(ctx, racer, x, y, scale, now, isNitro) {
      const livery = F1_LIVERIES[racer.liveryIndex % F1_LIVERIES.length];

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-2, 12, 42, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      const trailLen = isNitro ? 85 : 36;
      const tailGrad = ctx.createLinearGradient(-38, 0, -38 - trailLen, 0);
      tailGrad.addColorStop(0, isNitro ? 'rgba(56, 189, 248, 0.92)' : 'rgba(239, 68, 68, 0.72)');
      tailGrad.addColorStop(0.5, isNitro ? 'rgba(253, 224, 71, 0.65)' : 'rgba(245, 197, 66, 0.28)');
      tailGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(-36, -6);
      ctx.lineTo(-36 - trailLen, -2);
      ctx.lineTo(-36 - trailLen, 4);
      ctx.lineTo(-36, 7);
      ctx.closePath();
      ctx.fill();

      if (isNitro) {
        const flicker = 0.8 + 0.4 * Math.sin(now * 0.06 + racer.phaseOffset);
        const fLen = 34 * flicker;

        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(-37, -6);
        ctx.lineTo(-37 - fLen, 1);
        ctx.lineTo(-37, 7);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-37, -3);
        ctx.lineTo(-37 - fLen * 0.62, 1);
        ctx.lineTo(-37, 4);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = livery.accent;
      ctx.fillRect(-40, -14, 9, 28);
      ctx.fillStyle = '#090d16';
      ctx.fillRect(-38, -12, 5, 24);

      ctx.fillStyle = '#0f172a';
      roundRectPath(ctx, -33, -17, 17, 9, 3);
      ctx.fill();
      roundRectPath(ctx, -33, 8, 17, 9, 3);
      ctx.fill();
      ctx.fillStyle = livery.accent;
      ctx.fillRect(-27, -15, 5, 5);
      ctx.fillRect(-27, 10, 5, 5);

      const bodyGrad = ctx.createLinearGradient(-34, -10, 38, 10);
      bodyGrad.addColorStop(0, livery.body);
      bodyGrad.addColorStop(0.55, livery.body);
      bodyGrad.addColorStop(1, livery.trim);
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-34, -9);
      ctx.lineTo(8, -11);
      ctx.lineTo(39, -4);
      ctx.lineTo(42, 0);
      ctx.lineTo(39, 4);
      ctx.lineTo(8, 11);
      ctx.lineTo(-34, 9);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = livery.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(38, 0);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      roundRectPath(ctx, 13, -16, 16, 8, 3);
      ctx.fill();
      roundRectPath(ctx, 13, 8, 16, 8, 3);
      ctx.fill();
      ctx.fillStyle = livery.accent;
      ctx.fillRect(19, -14, 4, 4);
      ctx.fillRect(19, 10, 4, 4);

      ctx.fillStyle = livery.accent;
      ctx.beginPath();
      ctx.moveTo(35, -15);
      ctx.lineTo(44, -12);
      ctx.lineTo(44, 12);
      ctx.lineTo(35, 15);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = livery.cockpit;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 12, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-4, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090d16';
      ctx.fillRect(-2, -3, 3, 6);

      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-41, -2, 3, 4);

      ctx.restore();
    }
  };

  global.ThemeRenderer = ThemeRenderer;
})(window);

/* ============================================================================
   FEPV YEP 2027 — STAGE-GRADE OFFLINE AUDIO ENGINE
   1. Auto-loads local MP3/WAV from assets/audio/ if present (with zero errors):
      - bgm_race.mp3       (Looping race music with smooth finish fade-out)
      - sfx_countdown.mp3  (3-2-1-GO countdown audio)
      - sfx_finish.mp3     (Finish line / clock-in TÍT impact)
      - sfx_victory.mp3    (Grand awards fanfare + applause)
   2. TV Gameshow-grade Web Audio API Synth Fallback:
      - Driving Synth Bassline + Shimmering Arpeggio + Snare/Hi-Hat Groove
      - Dynamic BPM acceleration + rising tension sweep + key change near finish
      - Thick Brass Chord Fanfare + Rapid Fireworks Barrage + Crowd Applause
   ============================================================================ */

(function (global) {
  'use strict';

  const AUDIO_FILES = {
    bgmRace: ['assets/audio/bgm_race.mp3', 'assets/audio/bgm_race.wav'],
    countdown: ['assets/audio/sfx_countdown.mp3', 'assets/audio/sfx_countdown.wav'],
    finish: ['assets/audio/sfx_finish.mp3', 'assets/audio/sfx_finish.wav'],
    victory: ['assets/audio/sfx_victory.mp3', 'assets/audio/sfx_victory.wav']
  };

  // Energetic gameshow chord progression (D minor -> Bb major -> C major -> A7)
  // Shifts up +2 semitones in the final 25% sprint for TV-show climax!
  const CHORD_PROGRESSION = [
    { bass: 73.42, arp: [293.66, 349.23, 440.00, 587.33] }, // Dm
    { bass: 58.27, arp: [233.08, 293.66, 349.23, 466.16] }, // Bb
    { bass: 65.41, arp: [261.63, 329.63, 392.00, 523.25] }, // C
    { bass: 55.00, arp: [220.00, 277.18, 329.63, 440.00] }  // A
  ];

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.seqTimer = null;
      this.seqStep = 0;
      this.noiseBuffer = null;
      this.bgmFadeTimer = null;
      this.isPlayingCustomRaceBgm = false;

      // Custom local MP3 track cache (populated only if file loads successfully)
      this.customTracks = {
        bgmRace: null,
        countdown: null,
        finish: null,
        victory: null
      };
      this.preloadCustomAudio();
    }

    // Safely probe optional local MP3/WAV files in assets/audio/ without throwing JS errors
    preloadCustomAudio() {
      Object.keys(AUDIO_FILES).forEach((key) => {
        const candidates = AUDIO_FILES[key];
        const tryIndex = (idx) => {
          if (idx >= candidates.length) {
            this.customTracks[key] = null;
            return;
          }
          try {
            const el = new Audio();
            el.preload = 'metadata';
            el.addEventListener('canplaythrough', () => {
              this.customTracks[key] = el;
            }, { once: true });
            el.addEventListener('loadedmetadata', () => {
              if (el.duration && isFinite(el.duration) && el.duration > 0) {
                this.customTracks[key] = el;
              }
            }, { once: true });
            el.addEventListener('error', () => {
              tryIndex(idx + 1);
            }, { once: true });
            el.src = candidates[idx];
          } catch (err) {
            tryIndex(idx + 1);
          }
        };
        tryIndex(0);
      });
    }

    playCustomTrack(key, { loop = false, volume = 0.85 } = {}) {
      if (!this.enabled) return false;
      const track = this.customTracks[key];
      if (!track) return false;
      try {
        track.pause();
        track.currentTime = 0;
        track.loop = loop;
        track.volume = volume;
        const p = track.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {});
        }
        return true;
      } catch (err) {
        return false;
      }
    }

    stopCustomTrack(key, fadeMs = 0) {
      const track = this.customTracks[key];
      if (!track) return;
      try {
        if (fadeMs <= 0 || track.paused) {
          track.pause();
          track.currentTime = 0;
          return;
        }
        const startVol = track.volume;
        const steps = 12;
        const interval = fadeMs / steps;
        let current = 0;
        if (this.bgmFadeTimer) clearInterval(this.bgmFadeTimer);
        this.bgmFadeTimer = window.setInterval(() => {
          current++;
          track.volume = Math.max(0, startVol * (1 - current / steps));
          if (current >= steps) {
            clearInterval(this.bgmFadeTimer);
            this.bgmFadeTimer = null;
            track.pause();
            track.currentTime = 0;
            track.volume = startVol;
          }
        }, interval);
      } catch (err) {
        // Ignore media stop edge errors
      }
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const length = this.ctx.sampleRate * 2.0;
        const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buffer;
      }
      return this.ctx;
    }

    setEnabled(flag) {
      this.enabled = !!flag;
      if (!this.enabled) {
        this.stopRaceDrums(false);
        this.stopVictoryMusic();
      }
    }

    toggle() {
      this.setEnabled(!this.enabled);
      return this.enabled;
    }

    // =========================================================================
    // START BGM AT T=0.0s (RIGHT WHEN USER PRESSES SPACE / START!)
    // Plays bgm_race.mp3 immediately from 0.0s so its 2.5s rev-up intro ("ẹn ẹn...")
    // aligns dead-on with the 2.5s countdown and drops the EDM beat right on GO!
    // =========================================================================
    startRaceIntroBgm() {
      this.stopRaceDrums(false);
      this.isPlayingCustomRaceBgm = false;
      if (!this.enabled) return false;

      if (this.playCustomTrack('bgmRace', { loop: true, volume: 0.85 })) {
        this.isPlayingCustomRaceBgm = true;
        return true;
      }
      return false;
    }

    // =========================================================================
    // 3 - 2 - 1 - GO! COUNTDOWN
    // Silences Web Audio countdown beeps when bgm_race.mp3 is playing its rev-up intro!
    // =========================================================================
    playCountdown(num) {
      if (!this.enabled) return;

      // Do not cover the engine rev-up ("ẹn ẹn...") in the first 2.5s of bgm_race.mp3!
      if (this.isPlayingCustomRaceBgm) {
        return;
      }

      // If custom sfx_countdown.mp3 exists, trigger it once at "3"
      if (this.customTracks.countdown) {
        if (num === 3) {
          this.playCustomTrack('countdown', { loop: false, volume: 0.9 });
        }
        return;
      }

      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (num > 0) {
        const freq = num === 3 ? 523.25 : num === 2 ? 659.25 : 783.99;
        // Layered synth punch + chime
        [1, 2].forEach((mult, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx === 0 ? 'sawtooth' : 'triangle';
          osc.frequency.setValueAtTime(freq * mult, now);

          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(2800, now);

          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.22 : 0.14, now + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

          osc.connect(lp);
          lp.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.38);
        });
      } else {
        // GO! Stadium Brass Horn + Bright Chord Burst
        const freqs = [261.63, 523.25, 659.25, 783.99, 1046.5];
        freqs.forEach((f, idx) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = idx < 2 ? 'sawtooth' : 'triangle';
          o.frequency.setValueAtTime(f, now);

          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(3400, now);

          g.gain.setValueAtTime(0.001, now);
          g.gain.exponentialRampToValueAtTime(0.16, now + 0.025);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
          o.connect(lp);
          lp.connect(g);
          g.connect(ctx.destination);
          o.start(now);
          o.stop(now + 0.72);
        });
      }
    }

    // =========================================================================
    // RACE BGM: Keeps bgm_race.mp3 seamlessly rolling past the 2.5s beat drop!
    // Falls back to Driving TV Gameshow Synth Sequencer if bgm_race.mp3 is absent.
    // =========================================================================
    startRaceDrums(getProgressFn) {
      if (!this.enabled) return;

      // If bgm_race.mp3 was already launched at countdown t=0.0s, keep it rolling seamlessly!
      if (this.isPlayingCustomRaceBgm && this.customTracks.bgmRace && !this.customTracks.bgmRace.paused) {
        return;
      }

      this.stopRaceDrums(false);

      // Otherwise try custom bgm_race.mp3 now
      if (this.playCustomTrack('bgmRace', { loop: true, volume: 0.85 })) {
        this.isPlayingCustomRaceBgm = true;
        return;
      }

      // TV Gameshow Synth Fallback: Driving Bassline + Arpeggio + Snare/Hi-Hat + Riser
      this.seqStep = 0;

      const tick = () => {
        if (!this.enabled) return;
        const progress = typeof getProgressFn === 'function' ? getProgressFn() : 0;
        this.playSynthSeqStep(this.seqStep, progress);
        this.seqStep++;

        // Accelerate 16th-note tempo smoothly from ~126 BPM (119ms) -> ~158 BPM (95ms)
        const stepMs = Math.max(92, 120 - progress * 28);
        this.seqTimer = window.setTimeout(tick, stepMs);
      };

      tick();
    }

    stopRaceDrums(fadeOut = true, fadeMs = 600) {
      if (this.seqTimer !== null) {
        clearTimeout(this.seqTimer);
        this.seqTimer = null;
      }
      this.isPlayingCustomRaceBgm = false;
      this.stopCustomTrack('bgmRace', fadeOut ? fadeMs : 0);
    }

    playSynthSeqStep(step, progress) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const barStep = step % 16;
      const chordIdx = Math.floor(step / 16) % CHORD_PROGRESSION.length;
      const chord = CHORD_PROGRESSION[chordIdx];
      // Climax key change (+2 semitones) in final 25% of race!
      const keyMult = progress > 0.74 ? 1.12246 : 1.0;

      // 1. Punchy 4-on-the-floor Kick (steps 0, 4, 8, 12)
      if (barStep % 4 === 0) {
        const kick = ctx.createOscillator();
        const kGain = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(145, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        kGain.gain.setValueAtTime(0.24, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        kick.connect(kGain);
        kGain.connect(ctx.destination);
        kick.start(now);
        kick.stop(now + 0.14);
      }

      // 2. Crisp Snare on 4 & 12 (plus hype snare rolls during final 20%!)
      const isSnare = barStep === 4 || barStep === 12 || (progress > 0.80 && barStep >= 12 && barStep % 2 === 0);
      if (isSnare && this.noiseBuffer) {
        const sn = ctx.createBufferSource();
        sn.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1850;
        bp.Q.value = 0.85;
        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(0.14, now);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
        sn.connect(bp);
        bp.connect(sGain);
        sGain.connect(ctx.destination);
        sn.start(now);
        sn.stop(now + 0.11);
      }

      // 3. Driving 8th / 16th Hi-Hat groove
      if (this.noiseBuffer && (barStep % 2 === 0 || progress > 0.55)) {
        const hh = ctx.createBufferSource();
        hh.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 6200;
        const hGain = ctx.createGain();
        const isOffbeat = barStep % 4 === 2;
        hGain.gain.setValueAtTime(isOffbeat ? 0.065 : 0.032, now);
        hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        hh.connect(hp);
        hp.connect(hGain);
        hGain.connect(ctx.destination);
        hh.start(now);
        hh.stop(now + 0.045);
      }

      // 4. Driving Sawtooth Synth Bassline (pumping off-beat & octave bounce)
      if (barStep % 2 === 0) {
        const bassFreq = chord.bass * keyMult * (barStep % 4 === 2 ? 2.0 : 1.0);
        const bass = ctx.createOscillator();
        const bFilter = ctx.createBiquadFilter();
        const bGain = ctx.createGain();
        bass.type = 'sawtooth';
        bass.frequency.setValueAtTime(bassFreq, now);

        bFilter.type = 'lowpass';
        const cutoff = 520 + progress * 1400;
        bFilter.frequency.setValueAtTime(cutoff, now);
        bFilter.frequency.exponentialRampToValueAtTime(220, now + 0.12);
        bFilter.Q.value = 3.2;

        bGain.gain.setValueAtTime(0.14, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

        bass.connect(bFilter);
        bFilter.connect(bGain);
        bGain.connect(ctx.destination);
        bass.start(now);
        bass.stop(now + 0.14);
      }

      // 5. Shimmering Gameshow Synth Arpeggio (builds brightness as progress rises!)
      const arpNote = chord.arp[barStep % chord.arp.length] * keyMult;
      const arp = ctx.createOscillator();
      const aFilter = ctx.createBiquadFilter();
      const aGain = ctx.createGain();
      arp.type = progress > 0.65 ? 'square' : 'triangle';
      arp.frequency.setValueAtTime(arpNote * (barStep >= 8 && progress > 0.45 ? 2 : 1), now);

      aFilter.type = 'lowpass';
      aFilter.frequency.setValueAtTime(1200 + progress * 3200, now);

      const arpVol = 0.055 + progress * 0.04;
      aGain.gain.setValueAtTime(arpVol, now);
      aGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

      arp.connect(aFilter);
      aFilter.connect(aGain);
      aGain.connect(ctx.destination);
      arp.start(now);
      arp.stop(now + 0.10);

      // 6. Subtle Rising Pitch Tension Riser in final 25% of race!
      if (progress > 0.72 && barStep === 0) {
        const riser = ctx.createOscillator();
        const rGain = ctx.createGain();
        riser.type = 'sawtooth';
        const baseR = 320 + (progress - 0.72) * 1600;
        riser.frequency.setValueAtTime(baseR, now);
        riser.frequency.exponentialRampToValueAtTime(baseR * 1.35, now + 0.45);
        rGain.gain.setValueAtTime(0.001, now);
        rGain.gain.linearRampToValueAtTime(0.045, now + 0.25);
        rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        riser.connect(rGain);
        rGain.connect(ctx.destination);
        riser.start(now);
        riser.stop(now + 0.50);
      }
    }

    // Mid-race buff or debuff subtle cue
    playBuff(isPositive) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (isPositive) {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(1240, now + 0.16);
        gain.gain.setValueAtTime(0.075, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      } else {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.18);
        gain.gain.setValueAtTime(0.075, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      }

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    }

    // Photo Finish Slow-Mo Dramatic Drop + Heartbeat
    // Keeps bgm_race.mp3 gently ducked until exact Finish Line contact fades it out over 0.6s!
    playPhotoFinishTrigger() {
      if (this.isPlayingCustomRaceBgm && this.customTracks.bgmRace) {
        try {
          this.customTracks.bgmRace.volume = 0.45;
        } catch (err) {}
      } else {
        this.stopRaceDrums(true, 450);
      }

      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.95);
      gain.gain.setValueAtTime(0.36, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.08);

      [0.34, 0.84].forEach((offset) => {
        const hb = ctx.createOscillator();
        const hg = ctx.createGain();
        hb.type = 'sine';
        hb.frequency.setValueAtTime(78, now + offset);
        hb.frequency.exponentialRampToValueAtTime(36, now + offset + 0.18);
        hg.gain.setValueAtTime(0.30, now + offset);
        hg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22);
        hb.connect(hg);
        hg.connect(ctx.destination);
        hb.start(now + offset);
        hb.stop(now + offset + 0.24);
      });
    }

    // =========================================================================
    // FINISH LINE IMPACT: Smooth 0.6s fade-out of bgm_race.mp3 + TÍT / Bell / F1
    // =========================================================================
    playFinishImpact(themeKey) {
      this.stopRaceDrums(true, 600);
      if (!this.enabled) return;

      if (this.playCustomTrack('finish', { loop: false, volume: 0.95 })) {
        return;
      }

      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (themeKey === 'clockin') {
        const osc1 = ctx.createOscillator();
        const g1 = ctx.createGain();
        osc1.type = 'square';
        osc1.frequency.setValueAtTime(2040, now);
        g1.gain.setValueAtTime(0.24, now);
        g1.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc1.connect(g1);
        g1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.15);

        const osc2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(2637, now + 0.12);
        g2.gain.setValueAtTime(0.26, now + 0.12);
        g2.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        osc2.connect(g2);
        g2.connect(ctx.destination);
        osc2.start(now + 0.12);
        osc2.stop(now + 0.50);
      } else if (themeKey === 'clockout') {
        [880, 1318.5, 1760, 2637].forEach((freq, idx) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(freq, now);
          g.gain.setValueAtTime(0.24 / (idx + 1), now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(now);
          o.stop(now + 1.25);
        });
      } else {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(210, now + 0.48);
        gain.gain.setValueAtTime(0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.55);
      }
    }

    // =========================================================================
    // GRAND VICTORY CELEBRATION: Custom sfx_victory.mp3 OR Lush Brass + Fireworks
    // =========================================================================
    playVictoryFanfare(isVip) {
      if (!this.enabled) return;

      if (this.playCustomTrack('victory', { loop: false, volume: 0.92 })) {
        return;
      }

      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      // Helper for thick detuned orchestral brass note
      const playBrassNote = (freq, startTime, dur, vol) => {
        [-5, 0, 5].forEach((detuneCents) => {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, startTime);
          osc.detune.setValueAtTime(detuneCents, startTime);

          // Warm brass filter swell
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(600, startTime);
          filter.frequency.exponentialRampToValueAtTime(3200, startTime + 0.08);
          filter.frequency.exponentialRampToValueAtTime(1600, startTime + dur);

          gain.gain.setValueAtTime(0.001, startTime);
          gain.gain.linearRampToValueAtTime(vol / 3, startTime + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          osc.start(startTime);
          osc.stop(startTime + dur + 0.05);
        });
      };

      // Heroic Brass Fanfare Melody
      const melody = isVip
        ? [
            { f: 523.25, t: 0.00, d: 0.16, v: 0.22 },
            { f: 659.25, t: 0.13, d: 0.16, v: 0.22 },
            { f: 783.99, t: 0.26, d: 0.16, v: 0.24 },
            { f: 1046.5, t: 0.40, d: 0.26, v: 0.26 },
            { f: 783.99, t: 0.62, d: 0.16, v: 0.22 },
            { f: 1046.5, t: 0.78, d: 1.35, v: 0.30 }
          ]
        : [
            { f: 523.25, t: 0.00, d: 0.14, v: 0.20 },
            { f: 659.25, t: 0.12, d: 0.14, v: 0.20 },
            { f: 783.99, t: 0.24, d: 0.14, v: 0.22 },
            { f: 1046.5, t: 0.38, d: 1.05, v: 0.26 }
          ];

      melody.forEach((n) => playBrassNote(n.f, now + n.t, n.d, n.v));

      // Thick Stacked Brass Grand Finale Chord (C Major 9)
      const chordStart = now + (isVip ? 0.78 : 0.38);
      const chordDur = isVip ? 1.55 : 1.15;
      [261.63, 329.63, 392.00, 523.25, 587.33, 659.25].forEach((f) => {
        playBrassNote(f, chordStart, chordDur, isVip ? 0.12 : 0.09);
      });

      // Rapid Celebratory Fireworks Barrage + Lush Crowd Applause
      if (this.noiseBuffer) {
        const applause = ctx.createBufferSource();
        applause.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1450;
        bp.Q.value = 0.65;
        const aGain = ctx.createGain();
        aGain.gain.setValueAtTime(0.001, now + 0.15);
        aGain.gain.linearRampToValueAtTime(isVip ? 0.22 : 0.15, now + 0.50);
        aGain.gain.exponentialRampToValueAtTime(0.001, now + 2.0);
        applause.connect(bp);
        bp.connect(aGain);
        aGain.connect(ctx.destination);
        applause.start(now + 0.15);
        applause.stop(now + 2.05);

        // Staggered rapid firework booms + high sparkle crackles
        const pops = isVip
          ? [0.18, 0.38, 0.58, 0.82, 1.05, 1.32, 1.60]
          : [0.22, 0.48, 0.78, 1.12];

        pops.forEach((pTime) => {
          // Deep boom
          const boom = ctx.createBufferSource();
          boom.buffer = this.noiseBuffer;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(1400, now + pTime);
          lp.frequency.exponentialRampToValueAtTime(180, now + pTime + 0.26);
          const bGain = ctx.createGain();
          bGain.gain.setValueAtTime(0.26, now + pTime);
          bGain.gain.exponentialRampToValueAtTime(0.001, now + pTime + 0.28);
          boom.connect(lp);
          lp.connect(bGain);
          bGain.connect(ctx.destination);
          boom.start(now + pTime);
          boom.stop(now + pTime + 0.30);

          // High sparkle crackle right after boom
          const crackle = ctx.createBufferSource();
          crackle.buffer = this.noiseBuffer;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 4600;
          const cGain = ctx.createGain();
          cGain.gain.setValueAtTime(0.09, now + pTime + 0.05);
          cGain.gain.exponentialRampToValueAtTime(0.001, now + pTime + 0.24);
          crackle.connect(hp);
          hp.connect(cGain);
          cGain.connect(ctx.destination);
          crackle.start(now + pTime + 0.05);
          crackle.stop(now + pTime + 0.26);
        });
      }
    }

    stopVictoryMusic() {
      this.stopCustomTrack('victory', 300);
    }

    // Crisp offline card-riffle "tạch-tạch-tạch" sound (~320ms) when shuffling starting stack
    playShuffleSound() {
      if (!this.enabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const riffleCount = 10;
      for (let i = 0; i < riffleCount; i++) {
        const t = now + i * 0.031;

        // Crisp paper/card snap burst
        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(2200 + i * 160, t);
          bp.Q.value = 2.6;

          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.22, t + 0.004);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.028);

          src.connect(bp);
          bp.connect(g);
          g.connect(ctx.destination);
          src.start(t);
          src.stop(t + 0.032);
        }

        // Subtle tactile woody click transient
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(680 + i * 45, t);
        osc.frequency.exponentialRampToValueAtTime(220, t + 0.022);
        og.gain.setValueAtTime(0.11, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
        osc.connect(og);
        og.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.026);
      }
    }
  }

  global.AudioEngine = AudioEngine;
})(window);

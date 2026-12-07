/**
 * ============================================================================
 * PULSE DODGE — MOTEUR DE JEU MOBILE HAUTE RÉACTIVITÉ
 * ============================================================================
 * Optimisé Android / Capacitor :
 * - Contrôle tactile déporté en zone basse (zéro occlusion par le pouce)
 * - Suivi 1:1 sans latence + rendu 60/120 FPS sans goulot shadowBlur
 * - Capacitor Haptics natif & Google AdMob (100% gratuit avec fallback sûr)
 */
(function () {
  'use strict';

  const ADMOB_CONFIG = {
    android: {
      appId:        'ca-app-pub-9668348758768660~5747243479',
      banner:       'ca-app-pub-9668348758768660/9006338341',
      interstitial: 'ca-app-pub-9668348758768660/1243398390',
      rewarded:     'ca-app-pub-9668348758768660/4300485779',
    },
    ios: {
      appId:        'ca-app-pub-3940256099942544~1458002511',
      banner:       'ca-app-pub-3940256099942544/2934735716',
      interstitial: 'ca-app-pub-3940256099942544/4411468910',
      rewarded:     'ca-app-pub-3940256099942544/1712485313',
    },
    isTesting: true,
  };

  /* ==========================================================================
     RETOURS HAPTIQUES NATIFS
     ========================================================================== */
  class HapticsManager {
    constructor() {
      this.plugin = window.Capacitor?.Plugins?.Haptics || null;
    }

    _isNative() {
      return Boolean(window.Capacitor?.isNativePlatform?.() && this.plugin);
    }

    light() {
      if (this._isNative()) {
        try { this.plugin.impact({ style: 'LIGHT' }); } catch (e) {}
      } else if (navigator.vibrate) {
        try { navigator.vibrate(10); } catch (e) {}
      }
    }

    medium() {
      if (this._isNative()) {
        try { this.plugin.impact({ style: 'MEDIUM' }); } catch (e) {}
      } else if (navigator.vibrate) {
        try { navigator.vibrate(22); } catch (e) {}
      }
    }

    heavy() {
      if (this._isNative()) {
        try { this.plugin.impact({ style: 'HEAVY' }); } catch (e) {}
      } else if (navigator.vibrate) {
        try { navigator.vibrate([50, 35, 70]); } catch (e) {}
      }
    }
  }

  /* ==========================================================================
     GESTIONNAIRE GOOGLE ADMOB
     ========================================================================== */
  class AdManager {
    constructor() {
      this.plugin = window.Capacitor?.Plugins?.AdMob || null;
      this.isIos = window.Capacitor?.getPlatform?.() === 'ios';
      this.config = this.isIos ? ADMOB_CONFIG.ios : ADMOB_CONFIG.android;
      this.isNative = Boolean(window.Capacitor?.isNativePlatform?.() && this.plugin);
      this.bannerShowing = false;
      this.gameOverCount = 0;
      this.init();
    }

    async init() {
      if (!this.isNative) return;
      try {
        await this.plugin.initialize({
          requestTrackingAuthorization: true,
          initializeForTesting: ADMOB_CONFIG.isTesting,
        });
        this.showBanner();
      } catch (err) {
        console.warn('[AdManager] Init skipped:', err);
      }
    }

    async showBanner() {
      if (!this.isNative || this.bannerShowing) return;
      try {
        await this.plugin.showBanner({
          adId: this.config.banner,
          adSize: 'BANNER',
          position: 'BOTTOM_CENTER',
          margin: 0,
          isTesting: ADMOB_CONFIG.isTesting,
        });
        this.bannerShowing = true;
      } catch (err) {
        console.warn('[AdManager] Banner error:', err);
      }
    }

    async hideBanner() {
      if (!this.isNative || !this.bannerShowing) return;
      try {
        await this.plugin.hideBanner();
        this.bannerShowing = false;
      } catch (err) {
        console.warn('[AdManager] Hide banner error:', err);
      }
    }

    async onGameOver() {
      this.gameOverCount++;
      this.showBanner();

      if (this.gameOverCount % 3 === 0 && this.isNative) {
        try {
          await this.plugin.prepareInterstitial({
            adId: this.config.interstitial,
            isTesting: ADMOB_CONFIG.isTesting,
          });
          await this.plugin.showInterstitial();
        } catch (err) {
          console.warn('[AdManager] Interstitial skipped:', err);
        }
      }
    }

    async showRewarded(onSuccess, fallbackSimulation) {
      if (!this.isNative) {
        fallbackSimulation(onSuccess);
        return;
      }

      let rewardEarned = false;
      let rewardedListener = null;
      let dismissedListener = null;

      try {
        rewardedListener = await this.plugin.addListener('onRewarded', () => {
          rewardEarned = true;
        });

        dismissedListener = await this.plugin.addListener('onDismissed', () => {
          if (rewardedListener) rewardedListener.remove();
          if (dismissedListener) dismissedListener.remove();
          if (rewardEarned) onSuccess();
        });

        await this.plugin.prepareRewardVideoAd({
          adId: this.config.rewarded,
          isTesting: ADMOB_CONFIG.isTesting,
        });

        await this.plugin.showRewardVideoAd();
      } catch (err) {
        console.warn('[AdManager] Rewarded fallback:', err);
        if (rewardedListener) rewardedListener.remove();
        if (dismissedListener) dismissedListener.remove();
        fallbackSimulation(onSuccess);
      }
    }
  }

  /* ==========================================================================
     CONSTANTES DE JEU
     ========================================================================== */
  const SKINS = [
    { id: 'default',  name: 'Cobalt',    cost: 0,   color: '#9ec0ff', trail: 'rgba(79,131,255,',  glow: '#4f83ff' },
    { id: 'gold',     name: 'Solaire',   cost: 80,  color: '#ffe07d', trail: 'rgba(245,200,66,',  glow: '#f5c842' },
    { id: 'nebula',   name: 'Nébuleuse', cost: 150, color: '#d09eff', trail: 'rgba(168,85,247,',  glow: '#a855f7' },
    { id: 'emerald',  name: 'Émeraude',  cost: 200, color: '#5eead4', trail: 'rgba(46,232,150,',  glow: '#2ee896' },
    { id: 'plasma',   name: 'Plasma',    cost: 300, color: '#fda4af', trail: 'rgba(255,61,99,',   glow: '#ff3d63' },
    { id: 'ghost',    name: 'Titane',    cost: 500, color: '#f1f5f9', trail: 'rgba(203,213,225,', glow: '#94a3b8' },
  ];

  const MISSIONS = [
    { id: 'near_miss_3', text: 'Frôler 3 obstacles',     type: 'near_miss', target: 3   },
    { id: 'gems_10',     text: 'Collecter 10 gemmes',    type: 'gems',      target: 10  },
    { id: 'near_miss_5', text: 'Frôler 5 obstacles',     type: 'near_miss', target: 5   },
    { id: 'score_500',   text: 'Atteindre 500 pts',      type: 'score',     target: 500 },
    { id: 'gems_5',      text: 'Collecter 5 gemmes',     type: 'gems',      target: 5   },
    { id: 'survive_30',  text: 'Survivre 30 secondes',   type: 'time',      target: 30  },
    { id: 'combo_x3',    text: 'Atteindre le combo x3',  type: 'combo',     target: 3   },
    { id: 'fever',       text: 'Activer le Mode Fever',  type: 'fever',     target: 1   },
  ];

  const GEM_SVG = '<svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor" style="flex-shrink:0"><polygon points="12 2 21 12 12 22 3 12"></polygon></svg>';

  /* ==========================================================================
     1. SOUND MANAGER
     ========================================================================== */
  class SoundManager {
    constructor() {
      this.ctx = null;
      this.isMuted = localStorage.getItem('pulse_muted') === 'true';
      window.addEventListener('pointerdown', () => this._init(), { once: true });
      window.addEventListener('touchstart', () => this._init(), { once: true, passive: true });
    }

    _init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    toggleMute() {
      this.isMuted = !this.isMuted;
      localStorage.setItem('pulse_muted', this.isMuted);
      return this.isMuted;
    }

    _osc(freq, type, duration, gain, freqEnd) {
      if (this.isMuted || !this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const t = this.ctx.currentTime;
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + duration);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t);
      o.stop(t + duration);
    }

    playCollect(combo = 1) {
      this._init();
      const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      const f = notes[Math.min(combo - 1, notes.length - 1)];
      this._osc(f, 'triangle', 0.16, 0.24, f * 1.45);
    }

    playFeverCollect() {
      this._init();
      this._osc(880, 'triangle', 0.1, 0.28, 1220);
    }

    playNearMiss() {
      this._init();
      this._osc(960, 'sine', 0.11, 0.11, 1420);
    }

    playHit() {
      this._init();
      if (!this.ctx) return;
      this._osc(155, 'triangle', 0.34, 0.45, 32);
      const t = this.ctx.currentTime;
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.14, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(750, t);
      filt.frequency.exponentialRampToValueAtTime(90, t + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.ctx.destination);
      src.start(t);
    }

    playFeverStart() {
      this._init();
      if (!this.ctx) return;
      [440, 659.25, 880, 1174.66].forEach((f, i) => {
        setTimeout(() => this._osc(f, 'sine', 0.28, 0.18, f * 1.18), i * 55);
      });
    }

    playRevive() {
      this._init();
      [440, 554.37, 659.25, 880].forEach((f, i) => {
        setTimeout(() => this._osc(f, 'sine', 0.26, 0.18), i * 70);
      });
    }

    playClick() {
      this._init();
      this._osc(620, 'sine', 0.035, 0.09, null);
    }

    playUnlock() {
      this._init();
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        setTimeout(() => this._osc(f, 'triangle', 0.18, 0.16, f * 1.25), i * 65);
      });
    }
  }

  /* ==========================================================================
     2. PARTICLE SYSTEM (SANS SHADOWBLUR — ULTRA FLUIDE)
     ========================================================================== */
  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.popups    = [];
      this.waves     = [];
    }

    createExplosion(x, y, color, count = 24) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = Math.random() * 6.5 + 1.8;
        this.particles.push({
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          r: Math.random() * 3.5 + 1.6,
          color,
          alpha: 1,
          decay: Math.random() * 0.028 + 0.022,
        });
      }
    }

    createSparks(x, y, color, count = 10) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = Math.random() * 3.6 + 1.2;
        this.particles.push({
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 1.2,
          r: Math.random() * 2.5 + 1,
          color,
          alpha: 1,
          decay: Math.random() * 0.035 + 0.025,
        });
      }
    }

    addPopup(text, x, y, color, scale = 1) {
      this.popups.push({ text, x, y, vy: -1.8, color, alpha: 1, scale, decay: 0.022 });
    }

    addWave(x, y, color) {
      this.waves.push({ x, y, r: 8, maxR: 52, color, alpha: 0.72 });
    }

    update() {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.95;
        p.vy *= 0.95;
        p.alpha -= p.decay;
        p.r *= 0.965;
        if (p.alpha <= 0 || p.r <= 0.35) this.particles.splice(i, 1);
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i];
        p.y += p.vy;
        p.alpha -= p.decay;
        if (p.alpha <= 0) this.popups.splice(i, 1);
      }
      for (let i = this.waves.length - 1; i >= 0; i--) {
        const w = this.waves[i];
        w.r += (w.maxR - w.r) * 0.14 + 2;
        w.alpha -= 0.048;
        if (w.alpha <= 0 || w.r >= w.maxR) this.waves.splice(i, 1);
      }
    }

    render(ctx) {
      for (let i = 0; i < this.waves.length; i++) {
        const w = this.waves[i];
        ctx.globalAlpha = Math.max(0, w.alpha);
        ctx.strokeStyle = w.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.textAlign = 'center';
      for (let i = 0; i < this.popups.length; i++) {
        const p = this.popups[i];
        const a = Math.max(0, p.alpha);
        ctx.font = `900 ${Math.round(15 * p.scale)}px Outfit, sans-serif`;
        ctx.globalAlpha = a * 0.65;
        ctx.fillStyle = '#05060c';
        ctx.fillText(p.text, p.x + 1, p.y + 1.5);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }
      ctx.globalAlpha = 1;
    }

    clear() {
      this.particles.length = 0;
      this.popups.length    = 0;
      this.waves.length     = 0;
    }
  }

  /* ==========================================================================
     3. PATTERN GENERATOR — OBSTACLES AFFINÉS & ÉQUILIBRÉS
     ========================================================================== */
  class PatternGenerator {
    generate(width, difficulty) {
      const baseSpeed = 215 + Math.min(difficulty, 2.8) * 78;
      const color1 = '#ff3d63';
      const color2 = '#e1284e';
      const col = () => (Math.random() > 0.5 ? color1 : color2);
      const spd = () => baseSpeed + (Math.random() * 54 - 27);

      const pool = ['single', 'single', 'wall_gap', 'diagonal_rain', 'laser'];
      if (difficulty > 1) pool.push('wall_gap', 'laser');
      if (difficulty > 2) pool.push('diagonal_rain', 'laser');

      const type = pool[Math.floor(Math.random() * pool.length)];

      switch (type) {
        case 'wall_gap':      return this._wallGap(width, spd, col);
        case 'diagonal_rain': return this._diagonalRain(width, spd, col);
        case 'laser':         return this._laser(width, baseSpeed);
        default:              return [this._single(width, spd, col)];
      }
    }

    _mkObs(x, y, type, speed, radius, rotSpeed, color) {
      return {
        x, y, type, speed, radius,
        width: radius * 2.1,
        height: radius * 1.45,
        angle: 0,
        rotSpeed,
        color,
        nearMissed: false,
        isLaser: false,
        laserWarning: false,
        laserTimer: 0,
      };
    }

    _single(width, spd, col) {
      const r = Math.random() * 8 + 13; // Boules légèrement plus petites (13..21px)
      return this._mkObs(
        Math.random() * (width - r * 2) + r,
        -35,
        ['CIRCLE', 'RECT', 'ROTATING_BLADE'][Math.floor(Math.random() * 3)],
        spd(),
        r,
        (Math.random() - 0.5) * 4,
        col()
      );
    }

    _wallGap(width, spd, col) {
      const r = 14; // Perles plus fines et propres (14px au lieu de 20px)
      const gap = Math.max(96, Math.min(width * 0.34, 118)); // > 4.3x diamètre joueur (22px)
      const gapX = Math.random() * (width - gap - 36) + 18;
      const obs = [];
      let x = r + 4;
      while (x < gapX) {
        obs.push(this._mkObs(x, -35, 'CIRCLE', spd(), r, 0, col()));
        x += r * 2.25;
      }
      x = gapX + gap;
      while (x < width - r - 4) {
        obs.push(this._mkObs(x, -35, 'CIRCLE', spd(), r, 0, col()));
        x += r * 2.25;
      }
      return obs;
    }

    _diagonalRain(width, spd, col) {
      const count = 4;
      const obs = [];
      const startX = Math.random() * (width / 2);
      const step = width / (count + 1);
      for (let i = 0; i < count; i++) {
        const r = Math.random() * 5 + 11.5; // 11.5..16.5px
        const x = (startX + i * step) % (width - r * 2) + r;
        obs.push(this._mkObs(x, -35 - i * 58, 'CIRCLE', spd() * 0.9, r, 0, col()));
      }
      return obs;
    }

    _laser(width, baseSpeed) {
      const x = Math.random() * (width - 40) + 20;
      const obs = this._mkObs(x, -50, 'LASER_HUNTER', baseSpeed * 1.4, 10.5, 0, '#ff3d63');
      obs.isLaser = true;
      obs.laserWarning = true;
      obs.laserTimer = 0.85;
      obs.targetX = x;
      return [obs];
    }
  }

  /* ==========================================================================
     4. MISSION MANAGER
     ========================================================================== */
  class MissionManager {
    constructor() {
      this.current   = null;
      this.progress  = 0;
      this.completed = false;
      this._pickMission();
    }

    _pickMission() {
      this.current   = MISSIONS[Math.floor(Math.random() * MISSIONS.length)];
      this.progress  = 0;
      this.completed = false;
    }

    increment(type, amount = 1) {
      if (!this.current || this.completed) return false;
      if (this.current.type !== type) return false;
      this.progress += amount;
      if (this.progress >= this.current.target) {
        this.completed = true;
        return true;
      }
      return false;
    }

    get ratio() {
      if (!this.current) return 0;
      return Math.min(1, this.progress / this.current.target);
    }

    nextMission() { this._pickMission(); }
  }

  /* ==========================================================================
     5. PULSE GAME — MOTEUR PRINCIPAL
     ========================================================================== */
  class PulseGame {
    constructor() {
      this.canvas = document.getElementById('gameCanvas');
      this.ctx    = this.canvas.getContext('2d', { alpha: false, desynchronized: true });
      this.dpr    = Math.min(window.devicePixelRatio || 1, 2);

      this.sound     = new SoundManager();
      this.haptics   = new HapticsManager();
      this.adManager = new AdManager();
      this.particles = new ParticleSystem();
      this.patterns  = new PatternGenerator();
      this.missions  = new MissionManager();

      this.highScore     = parseInt(localStorage.getItem('pulse_highscore') || '0', 10);
      this.totalGems     = parseInt(localStorage.getItem('pulse_total_gems') || '0', 10);
      this.unlockedSkins = JSON.parse(localStorage.getItem('pulse_skins') || '["default"]');
      this.currentSkin   = localStorage.getItem('pulse_current_skin') || 'default';

      this.state = 'START';
      this.score = 0;
      this._lastShownScore = -1;
      this.combo = 1;
      this.comboGemsCollected = 0;
      this.sessionGems = 0;
      this.hasUsedAdRevive = false;
      this.hasUsedDoubleGems = false;

      this.feverMode = false;
      this.feverTimer = 0;
      this.FEVER_DURATION = 4;

      // Orbe joueur plus fine (11px au lieu de 14.5px) et hitbox tolérante (78%)
      this.player = {
        x: 0,
        y: 0,
        targetX: 0,
        targetY: 0,
        radius: 11,
        isInvulnerable: false,
        invulnerableTimer: 0,
        trail: [],
        maxTrail: 12,
      };

      // Géométrie Arène / Zone Tactile dédiée en bas
      this.width = 360;
      this.height = 720;
      this.controlZoneHeight = 122;
      this.arenaHeight = 598;

      // État des entrées (1:1 delta sans latence)
      this.isTouchActive = false;
      this.activeTouchId = null;
      this.isMouseDown = false;
      this.lastInputX = 0;
      this.lastInputY = 0;
      this.keys = { left: false, right: false, up: false, down: false };

      this.obstacles    = [];
      this.collectibles = [];
      this.stars        = [];

      this.obstacleSpawnTimer    = 0;
      this.collectibleSpawnTimer = 0;
      this.gameTime              = 0;
      this.shakeIntensity        = 0;
      this.bgFlashIntensity      = 0;
      this.lastTimestamp         = 0;
      this.adCallback            = null;

      this._cacheUI();
      this._bindEvents();
      this.resize();
      this._initStars();
      this._refreshAllUI();
      this._buildSkinsGrid();
      this._updateMissionUI();

      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    _cacheUI() {
      const $ = id => document.getElementById(id);
      this.hud                = $('hud');
      this.hudScore           = $('hud-score');
      this.hudGems            = $('hud-gems');
      this.comboBadge         = $('combo-badge');
      this.comboMultiplier    = $('combo-multiplier');
      this.invulnerableBanner = $('invulnerable-banner');
      this.feverBanner        = $('fever-banner');
      this.missionBar         = $('mission-bar');
      this.missionText        = $('mission-text');
      this.missionFill        = $('mission-fill');
      this.missionCount       = $('mission-count');

      this.startScreen        = $('start-screen');
      this.startHighscore     = $('start-highscore');
      this.startTotalGems     = $('start-total-gems');
      this.startMissionText   = $('start-mission-text');
      this.startMissionReward = $('start-mission-reward');

      this.gameoverScreen     = $('gameover-screen');
      this.goScore            = $('go-score');
      this.goHighscore        = $('go-highscore');
      this.goGemsEarned       = $('go-gems-earned');
      this.goMissionBanner    = $('go-mission-banner');
      this.newRecordTag       = $('new-record-tag');

      this.btnStart           = $('btn-start');
      this.btnRestart         = $('btn-restart');
      this.btnAdContinue      = $('btn-ad-continue');
      this.btnDoubleGems      = $('btn-double-gems');
      this.btnSound           = $('btn-sound');
      this.btnSkins           = $('btn-skins');
      this.btnCloseSkins      = $('btn-close-skins');
      this.iconSoundOn        = $('icon-sound-on');
      this.iconSoundOff       = $('icon-sound-off');

      this.adModal            = $('ad-modal');
      this.adCountdown        = $('ad-countdown');
      this.adProgressFill     = $('ad-progress-fill');

      this.skinsModal         = $('skins-modal');
      this.skinsGrid          = $('skins-grid');
      this.modalTotalGems     = $('modal-total-gems');
    }

    _applyInputDelta(dx, dy) {
      // Gain 1.25x en X : un mouvement confortable du pouce dans la zone basse couvre toute l'arène
      this.player.targetX += dx * 1.25;
      this.player.targetY += dy * 0.95;
      this._clampTargets();
    }

    _clampTargets() {
      const pad = this.player.radius + 8;
      const topPad = pad + 56;
      const bottomPad = this.arenaHeight - this.player.radius - 14;
      this.player.targetX = Math.max(pad, Math.min(this.width - pad, this.player.targetX));
      this.player.targetY = Math.max(topPad, Math.min(bottomPad, this.player.targetY));
    }

    _bindEvents() {
      window.addEventListener('resize', () => this.resize());

      const toLocal = (clientX, clientY) => {
        const rect = this.canvas.getBoundingClientRect();
        return {
          x: ((clientX - rect.left) / rect.width) * this.width,
          y: ((clientY - rect.top) / rect.height) * this.height,
        };
      };

      // ── Contrôle tactile natif haute réactivité (zéro délai WebView) ──
      this.canvas.addEventListener('touchstart', (e) => {
        if (this.state !== 'PLAYING') return;
        e.preventDefault();
        if (this.activeTouchId !== null) return;
        const t = e.changedTouches[0];
        if (!t) return;
        this.activeTouchId = t.identifier;
        this.isTouchActive = true;
        const pos = toLocal(t.clientX, t.clientY);
        this.lastInputX = pos.x;
        this.lastInputY = pos.y;
      }, { passive: false });

      this.canvas.addEventListener('touchmove', (e) => {
        if (this.state !== 'PLAYING' || !this.isTouchActive) return;
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.activeTouchId) {
            const pos = toLocal(t.clientX, t.clientY);
            const dx = pos.x - this.lastInputX;
            const dy = pos.y - this.lastInputY;
            this.lastInputX = pos.x;
            this.lastInputY = pos.y;
            this._applyInputDelta(dx, dy);
            // Application immédiate 1:1 sans latence
            this.player.x = this.player.targetX;
            this.player.y = this.player.targetY;
            break;
          }
        }
      }, { passive: false });

      const endTouch = (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === this.activeTouchId) {
            this.activeTouchId = null;
            this.isTouchActive = false;
            break;
          }
        }
      };
      this.canvas.addEventListener('touchend', endTouch, { passive: true });
      this.canvas.addEventListener('touchcancel', endTouch, { passive: true });

      // ── Contrôle souris (PC / émulateur) ──
      this.canvas.addEventListener('mousedown', (e) => {
        if (this.state !== 'PLAYING') return;
        this.isMouseDown = true;
        this.isTouchActive = true;
        const pos = toLocal(e.clientX, e.clientY);
        this.lastInputX = pos.x;
        this.lastInputY = pos.y;
      });

      window.addEventListener('mousemove', (e) => {
        if (this.state !== 'PLAYING' || !this.isMouseDown) return;
        const pos = toLocal(e.clientX, e.clientY);
        const dx = pos.x - this.lastInputX;
        const dy = pos.y - this.lastInputY;
        this.lastInputX = pos.x;
        this.lastInputY = pos.y;
        this._applyInputDelta(dx, dy);
        this.player.x = this.player.targetX;
        this.player.y = this.player.targetY;
      });

      window.addEventListener('mouseup', () => {
        if (this.isMouseDown) {
          this.isMouseDown = false;
          this.isTouchActive = false;
        }
      });

      // ── Contrôle clavier optionnel ──
      window.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'q') this.keys.left = true;
        if (e.key === 'ArrowRight' || e.key === 'd') this.keys.right = true;
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'z') this.keys.up = true;
        if (e.key === 'ArrowDown' || e.key === 's') this.keys.down = true;
      });
      window.addEventListener('keyup', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'q') this.keys.left = false;
        if (e.key === 'ArrowRight' || e.key === 'd') this.keys.right = false;
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'z') this.keys.up = false;
        if (e.key === 'ArrowDown' || e.key === 's') this.keys.down = false;
      });

      // ── Boutons UI ──
      this.btnStart.addEventListener('click', () => {
        this.haptics.medium();
        this.sound.playClick();
        this.startGame();
      });

      this.btnRestart.addEventListener('click', () => {
        this.haptics.medium();
        this.sound.playClick();
        this.startGame();
      });

      this.btnAdContinue.addEventListener('click', () => {
        if (this.hasUsedAdRevive) return;
        this.haptics.medium();
        this.sound.playClick();
        this.adManager.showRewarded(
          () => this._completeRevive(),
          (cb) => this._showAd(cb)
        );
      });

      this.btnDoubleGems.addEventListener('click', () => {
        if (this.hasUsedDoubleGems) return;
        this.haptics.medium();
        this.sound.playClick();
        this.adManager.showRewarded(
          () => this._applyDoubleGems(),
          (cb) => this._showAd(cb)
        );
      });

      this.btnSound.addEventListener('click', () => {
        const m = this.sound.toggleMute();
        this._updateSoundIcon();
        this.haptics.light();
        if (!m) this.sound.playClick();
      });

      this.btnSkins.addEventListener('click', () => {
        this.haptics.medium();
        this.sound.playClick();
        this._openSkinsModal();
      });

      this.btnCloseSkins.addEventListener('click', () => {
        this.haptics.light();
        this.sound.playClick();
        this.skinsModal.classList.add('hidden');
      });
    }

    resize() {
      const r = document.getElementById('game-container').getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width  = Math.round(r.width * this.dpr);
      this.canvas.height = Math.round(r.height * this.dpr);
      this.width  = r.width;
      this.height = r.height;

      // Espace dédié en bas pour le pouce (environ 17% de la hauteur, entre 108px et 144px)
      this.controlZoneHeight = Math.round(Math.max(108, Math.min(this.height * 0.175, 144)));
      this.arenaHeight = this.height - this.controlZoneHeight;

      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      if (this.state === 'PLAYING') {
        this._clampTargets();
        this.player.x = Math.min(this.player.x, this.width - this.player.radius - 8);
        this.player.y = Math.min(this.player.y, this.arenaHeight - this.player.radius - 14);
      }
    }

    _initStars() {
      this.stars = Array.from({ length: 45 }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: Math.random() * 1.3 + 0.4,
        speed: Math.random() * 1.1 + 0.4,
        alpha: Math.random() * 0.42 + 0.14,
      }));
    }

    _refreshAllUI() {
      this.startHighscore.textContent = this.highScore;
      this.startTotalGems.textContent = this.totalGems;
      this.goHighscore.textContent    = this.highScore;
      this._updateSoundIcon();
    }

    _updateSoundIcon() {
      this.iconSoundOn.classList.toggle('hidden', this.sound.isMuted);
      this.iconSoundOff.classList.toggle('hidden', !this.sound.isMuted);
    }

    _updateMissionUI() {
      const m = this.missions.current;
      if (!m) return;
      this.startMissionText.textContent = m.text;
      this.missionText.textContent      = m.text;
      this.missionCount.textContent     = `${Math.min(Math.floor(this.missions.progress), m.target)}/${m.target}`;
      this.missionFill.style.width      = (this.missions.ratio * 100) + '%';
    }

    _getSkin() {
      return SKINS.find(s => s.id === this.currentSkin) || SKINS[0];
    }

    _buildSkinsGrid() {
      this.skinsGrid.innerHTML = '';
      SKINS.forEach(skin => {
        const card = document.createElement('div');
        const unlocked = this.unlockedSkins.includes(skin.id);
        const selected = this.currentSkin === skin.id;

        card.className = 'skin-card' + (selected ? ' selected' : '') + (unlocked ? '' : ' locked');

        const orb = document.createElement('div');
        orb.className = 'skin-orb';
        orb.style.background = `radial-gradient(circle at 35% 35%, #fff, ${skin.color}, ${skin.glow})`;

        const name = document.createElement('div');
        name.className = 'skin-name';
        name.textContent = skin.name;

        const cost = document.createElement('div');
        cost.className = 'skin-cost';

        if (unlocked) {
          cost.textContent = selected ? 'ÉQUIPÉ' : 'ÉQUIPER';
          cost.style.color = selected ? 'var(--accent-safe)' : 'var(--text-dim)';
        } else {
          cost.innerHTML = `${GEM_SVG}<span>${skin.cost}</span>`;
        }

        card.append(orb, name, cost);
        card.addEventListener('click', () => this._selectSkin(skin));
        this.skinsGrid.appendChild(card);
      });
    }

    _selectSkin(skin) {
      const unlocked = this.unlockedSkins.includes(skin.id);
      if (!unlocked) {
        if (this.totalGems >= skin.cost) {
          this.totalGems -= skin.cost;
          this.unlockedSkins.push(skin.id);
          localStorage.setItem('pulse_total_gems', this.totalGems);
          localStorage.setItem('pulse_skins', JSON.stringify(this.unlockedSkins));
          this.haptics.heavy();
          this.sound.playUnlock();
        } else {
          this.haptics.light();
          this.modalTotalGems.style.color = '#ff3d63';
          setTimeout(() => { this.modalTotalGems.style.color = ''; }, 550);
          return;
        }
      }
      this.currentSkin = skin.id;
      localStorage.setItem('pulse_current_skin', this.currentSkin);
      this.haptics.medium();
      this.sound.playClick();
      this._buildSkinsGrid();
      this.startTotalGems.textContent = this.totalGems;
      this.modalTotalGems.textContent = this.totalGems;
    }

    _openSkinsModal() {
      this.modalTotalGems.textContent = this.totalGems;
      this._buildSkinsGrid();
      this.skinsModal.classList.remove('hidden');
    }

    _showAd(callback) {
      this.adCallback = callback;
      this.state = 'AD';
      this.adModal.classList.remove('hidden');
      this.adProgressFill.style.width = '0%';
      let left = 3;
      this.adCountdown.textContent = left;
      setTimeout(() => { this.adProgressFill.style.width = '100%'; }, 50);
      const iv = setInterval(() => {
        left--;
        this.adCountdown.textContent = left;
        if (left <= 0) {
          clearInterval(iv);
          this.adModal.classList.add('hidden');
          if (this.adCallback) { this.adCallback(); this.adCallback = null; }
        }
      }, 1000);
    }

    startGame() {
      this.state = 'PLAYING';
      this.score = 0;
      this._lastShownScore = 0;
      this.combo = 1;
      this.comboGemsCollected = 0;
      this.sessionGems = 0;
      this.gameTime = 0;
      this.obstacleSpawnTimer = 0.25;
      this.collectibleSpawnTimer = 0.6;
      this.hasUsedAdRevive = false;
      this.hasUsedDoubleGems = false;
      this.feverMode = false;
      this.feverTimer = 0;
      this.activeTouchId = null;
      this.isTouchActive = false;
      this.isMouseDown = false;

      this.adManager.hideBanner();

      // L'orbe démarre confortablement au-dessus de la zone de contrôle
      this.player.x = this.width / 2;
      this.player.y = this.arenaHeight * 0.78;
      this.player.targetX = this.player.x;
      this.player.targetY = this.player.y;
      this.player.trail = [];
      this.player.isInvulnerable = true;
      this.player.invulnerableTimer = 1.8;

      this.obstacles.length = 0;
      this.collectibles.length = 0;
      this.particles.clear();

      this.btnAdContinue.classList.remove('disabled');
      this.btnDoubleGems.classList.remove('disabled');

      this.startScreen.classList.add('hidden');
      this.gameoverScreen.classList.add('hidden');
      this.hud.classList.remove('hidden');
      this.comboBadge.classList.add('hidden');
      this.hudScore.textContent = '0';
      this.hudGems.textContent = '0';
      this.invulnerableBanner.classList.remove('hidden');
      this.feverBanner.classList.add('hidden');
      this.missionBar.classList.remove('hidden');
      this.goMissionBanner.classList.add('hidden');
      this._updateMissionUI();
    }

    _gameOver() {
      this.state = 'GAMEOVER';
      this.activeTouchId = null;
      this.isTouchActive = false;
      this.isMouseDown = false;
      this._shake(18);
      this.haptics.heavy();
      this.sound.playHit();

      this.adManager.onGameOver();

      const skin = this._getSkin();
      this.particles.createExplosion(this.player.x, this.player.y, skin.color, 34);
      this.particles.createExplosion(this.player.x, this.player.y, '#ff3d63', 24);

      const finalScore = Math.floor(this.score);
      const isRecord = finalScore > this.highScore;
      if (isRecord) {
        this.highScore = finalScore;
        localStorage.setItem('pulse_highscore', this.highScore);
      }

      this._addGems(this.sessionGems);

      this.newRecordTag.classList.toggle('hidden', !isRecord);
      this.goScore.textContent      = finalScore;
      this.goHighscore.textContent  = this.highScore;
      this.goGemsEarned.textContent = this.sessionGems;

      const missionDone = this.missions.completed;
      this.goMissionBanner.classList.toggle('hidden', !missionDone);
      if (missionDone) {
        this._addGems(50);
        this.missions.nextMission();
        this._updateMissionUI();
      }

      this.hud.classList.add('hidden');
      this.invulnerableBanner.classList.add('hidden');
      this.feverBanner.classList.add('hidden');

      this._refreshAllUI();
      setTimeout(() => {
        this.gameoverScreen.classList.remove('hidden');
      }, 520);
    }

    _addGems(n) {
      this.totalGems += n;
      localStorage.setItem('pulse_total_gems', this.totalGems);
    }

    _applyDoubleGems() {
      this.hasUsedDoubleGems = true;
      this.btnDoubleGems.classList.add('disabled');
      this._addGems(this.sessionGems);
      this.goGemsEarned.textContent = this.sessionGems * 2;
      this.startTotalGems.textContent = this.totalGems;
      this.haptics.medium();
      this.particles.addPopup('x2 GEMMES', this.width / 2, this.arenaHeight / 2 - 20, '#f5c842', 1.3);
      this.state = 'GAMEOVER';
    }

    _completeRevive() {
      this.hasUsedAdRevive = true;
      this.btnAdContinue.classList.add('disabled');
      this.state = 'PLAYING';
      this.activeTouchId = null;
      this.isTouchActive = false;

      this.adManager.hideBanner();

      for (let i = 0; i < this.obstacles.length; i++) {
        const o = this.obstacles[i];
        this.particles.createExplosion(o.x, o.y, '#ff3d63', 10);
      }
      this.obstacles.length = 0;

      this.player.isInvulnerable = true;
      this.player.invulnerableTimer = 3.5;
      this.invulnerableBanner.classList.remove('hidden');
      this.gameoverScreen.classList.add('hidden');
      this.hud.classList.remove('hidden');
      this.missionBar.classList.remove('hidden');

      this.haptics.medium();
      this.sound.playRevive();
      this.particles.addPopup('SECONDE CHANCE', this.player.x, Math.max(80, this.player.y - 36), '#f5c842', 1.2);
    }

    _triggerFever() {
      if (this.feverMode) return;
      this.feverMode = true;
      this.feverTimer = this.FEVER_DURATION;
      this.player.maxTrail = 18;
      this.feverBanner.classList.remove('hidden');
      this.comboBadge.classList.add('fever-combo');
      this._shake(7);
      this.haptics.heavy();
      this.sound.playFeverStart();
      this.bgFlashIntensity = 1;
      this.particles.addPopup('FEVER MODE', this.player.x, Math.max(80, this.player.y - 44), '#ffaa00', 1.35);
      this.missions.increment('fever');
      this._updateMissionUI();
    }

    _endFever() {
      this.feverMode = false;
      this.player.maxTrail = 12;
      this.feverBanner.classList.add('hidden');
      this.comboBadge.classList.remove('fever-combo');
    }

    _shake(intensity = 10) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    }

    _spawnPattern() {
      const diff = Math.min(this.gameTime / 60, 2.8);
      const obs = this.patterns.generate(this.width, diff);
      if (Array.isArray(obs)) this.obstacles.push(...obs);
      else this.obstacles.push(obs);
    }

    _spawnCollectible() {
      const r = 10;
      this.collectibles.push({
        x: Math.random() * (this.width - r * 2 - 16) + r + 8,
        y: -24,
        r,
        speed: 185,
        pulse: 0,
      });
    }

    update(dt) {
      this.gameTime += dt;
      this.shakeIntensity *= 0.9;
      if (this.shakeIntensity < 0.05) this.shakeIntensity = 0;
      this.bgFlashIntensity *= 0.95;
      if (this.bgFlashIntensity < 0.01) this.bgFlashIntensity = 0;

      const smul = this.state === 'PLAYING' ? 1.55 : 0.75;
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        s.y += s.speed * smul;
        if (s.y > this.height) {
          s.y = 0;
          s.x = Math.random() * this.width;
        }
      }

      if (this.state !== 'PLAYING') {
        this.particles.update();
        return;
      }

      // Clavier optionnel
      const keySpeed = 420 * dt;
      if (this.keys.left)  this.player.targetX -= keySpeed;
      if (this.keys.right) this.player.targetX += keySpeed;
      if (this.keys.up)    this.player.targetY -= keySpeed;
      if (this.keys.down)  this.player.targetY += keySpeed;
      this._clampTargets();

      // Suivi 1:1 ultra réactif (zéro latence lors du glissement tactile)
      if (this.isTouchActive) {
        this.player.x = this.player.targetX;
        this.player.y = this.player.targetY;
      } else {
        const follow = 1 - Math.exp(-42 * dt);
        this.player.x += (this.player.targetX - this.player.x) * follow;
        this.player.y += (this.player.targetY - this.player.y) * follow;
      }

      this.score += dt * 10 * this.combo;
      const shownScore = Math.floor(this.score);
      if (shownScore !== this._lastShownScore) {
        this._lastShownScore = shownScore;
        this.hudScore.textContent = shownScore;
      }

      if (this.missions.current?.type === 'score') {
        const done = this.missions.increment('score', dt * 10 * this.combo);
        if (done) this._missionCompleted();
        this._updateMissionUI();
      }
      if (this.missions.current?.type === 'time') {
        const done = this.missions.increment('time', dt);
        if (done) this._missionCompleted();
        this._updateMissionUI();
      }

      if (this.feverMode) {
        this.feverTimer -= dt;
        if (this.feverTimer <= 0) this._endFever();
      }

      this.player.trail.unshift({ x: this.player.x, y: this.player.y });
      if (this.player.trail.length > this.player.maxTrail) this.player.trail.pop();

      if (this.player.isInvulnerable) {
        this.player.invulnerableTimer -= dt;
        if (this.player.invulnerableTimer <= 0) {
          this.player.isInvulnerable = false;
          this.invulnerableBanner.classList.add('hidden');
        }
      }

      const spawnRate = Math.max(0.52, (1.22 - (this.gameTime / 60) * 0.44) * 1.25);
      this.obstacleSpawnTimer += dt;
      if (this.obstacleSpawnTimer >= spawnRate) {
        this.obstacleSpawnTimer = 0;
        this._spawnPattern();
      }

      this.collectibleSpawnTimer += dt;
      if (this.collectibleSpawnTimer >= 2.15) {
        this.collectibleSpawnTimer = 0;
        this._spawnCollectible();
      }

      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const o = this.obstacles[i];

        if (o.isLaser && o.laserWarning) {
          o.laserTimer -= dt;
          o.targetX += (this.player.x - o.targetX) * Math.min(1, 5.5 * dt);
          if (o.laserTimer <= 0) {
            o.laserWarning = false;
            o.x = o.targetX;
            o.y = -24;
          }
          continue;
        }

        o.y += o.speed * dt;
        o.angle += o.rotSpeed * dt;

        const dx = this.player.x - o.x;
        const dy = this.player.y - o.y;
        const dist = Math.hypot(dx, dy);
        // Hitbox arcade juste et tolérante (78% du rayon visuel)
        const hitR = (this.player.radius * 0.78) + (o.radius * 0.92);

        if (!o.nearMissed && dist < (this.player.radius + o.radius) + 22 && dist > hitR) {
          o.nearMissed = true;
          this._onNearMiss(o);
        }

        if (dist < hitR) {
          if (this.feverMode) {
            const pts = 50 * this.combo;
            this.score += pts;
            this.haptics.light();
            this.particles.createExplosion(o.x, o.y, '#ffaa00', 14);
            this.particles.addPopup('+' + pts, o.x, Math.max(70, o.y - 18), '#ffaa00', 1);
            this.sound.playFeverCollect();
            this.obstacles.splice(i, 1);
            continue;
          } else if (!this.player.isInvulnerable) {
            this._gameOver();
            return;
          } else {
            this.haptics.light();
            this.particles.createExplosion(o.x, o.y, this._getSkin().glow, 14);
            this.obstacles.splice(i, 1);
            continue;
          }
        }

        if (o.y > this.arenaHeight + 48) this.obstacles.splice(i, 1);
      }

      for (let i = this.collectibles.length - 1; i >= 0; i--) {
        const c = this.collectibles[i];
        c.y += c.speed * dt;
        c.pulse += dt * 5;
        const dist = Math.hypot(this.player.x - c.x, this.player.y - c.y);
        if (dist < this.player.radius + c.r + 7) {
          this._collectGem(c);
          this.collectibles.splice(i, 1);
          continue;
        }
        if (c.y > this.arenaHeight + 28) this.collectibles.splice(i, 1);
      }

      this.particles.update();
    }

    _onNearMiss() {
      this._shake(4);
      this.haptics.light();
      this.sound.playNearMiss();
      const bonus = 50 * this.combo;
      this.score += bonus;
      const skin = this._getSkin();
      this.particles.createSparks(this.player.x, this.player.y, skin.glow, 7);
      this.particles.addWave(this.player.x, this.player.y, skin.glow);
      this.particles.addPopup('FRÔLÉ +' + bonus, this.player.x, Math.max(70, this.player.y - 24), skin.glow, 0.9);

      const done = this.missions.increment('near_miss');
      if (done) this._missionCompleted();
      this._updateMissionUI();
    }

    _collectGem(c) {
      this.comboGemsCollected++;
      this.sessionGems++;
      this.hudGems.textContent = this.sessionGems;

      this.haptics.light();

      if (this.comboGemsCollected % 3 === 0 && this.combo < 5) {
        this.combo++;
        this.comboMultiplier.textContent = 'x' + this.combo;
        this.comboBadge.classList.remove('hidden');
        this.comboBadge.classList.add('pop');
        setTimeout(() => this.comboBadge.classList.remove('pop'), 180);

        if (this.combo === 5) this._triggerFever();

        const done = this.missions.increment('combo', this.combo);
        if (done) this._missionCompleted();
      }

      const pts = 100 * this.combo;
      this.score += pts;

      this.sound.playCollect(this.combo);
      this.particles.createSparks(c.x, c.y, '#f5c842', 12);
      this.particles.addWave(c.x, c.y, '#f5c842');
      this.particles.addPopup('+' + pts, c.x, Math.max(70, c.y - 18), '#f5c842', 1.05);

      const done = this.missions.increment('gems');
      if (done) this._missionCompleted();
      this._updateMissionUI();
    }

    _missionCompleted() {
      this.haptics.medium();
      this.particles.addPopup('MISSION +50', this.player.x, Math.max(80, this.player.y - 52), '#f5c842', 1.2);
      this._shake(4);
    }

    render() {
      const ctx = this.ctx;
      ctx.save();

      if (this.shakeIntensity > 0) {
        ctx.translate(
          (Math.random() - 0.5) * this.shakeIntensity,
          (Math.random() - 0.5) * this.shakeIntensity
        );
      }

      // Fond principal
      if (this.feverMode || this.bgFlashIntensity > 0) {
        ctx.fillStyle = '#120d04';
      } else {
        ctx.fillStyle = '#090a12';
      }
      ctx.fillRect(0, 0, this.width, this.height);

      // Grille tactique subtile dans l'arène
      ctx.strokeStyle = this.feverMode
        ? 'rgba(255,170,0,0.045)'
        : 'rgba(79,131,255,0.03)';
      ctx.lineWidth = 1;
      const step = 48;
      const off = (this.gameTime * 36) % step;
      const gridH = this.state === 'PLAYING' ? this.arenaHeight : this.height;
      ctx.beginPath();
      for (let x = 0; x < this.width; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, gridH);
      }
      for (let y = off; y < gridH; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
      }
      ctx.stroke();

      // Étoiles
      ctx.fillStyle = this.feverMode ? '#ffe58a' : '#dce6ff';
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        if (this.state === 'PLAYING' && s.y > this.arenaHeight) continue;
        ctx.globalAlpha = s.alpha;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Zone de jeu supérieure découpée proprement au-dessus du Trackpad
      if (this.state === 'PLAYING' || this.state === 'GAMEOVER') {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, this.width, this.arenaHeight);
        ctx.clip();

        this._renderLaserWarnings();

        for (let i = 0; i < this.obstacles.length; i++) {
          if (!this.obstacles[i].laserWarning) this._renderObstacle(this.obstacles[i]);
        }

        for (let i = 0; i < this.collectibles.length; i++) {
          this._renderCollectible(this.collectibles[i]);
        }

        if (this.state === 'PLAYING') this._renderPlayer();

        this.particles.render(ctx);
        ctx.restore();
      }

      // Zone Tactile Dédiée en bas pendant la partie
      if (this.state === 'PLAYING') {
        this._renderControlZone();
      }

      ctx.restore();
    }

    _renderControlZone() {
      const ctx = this.ctx;
      const top = this.arenaHeight;
      const h = this.controlZoneHeight;
      const w = this.width;
      const skin = this._getSkin();
      const accent = this.feverMode ? '#ffaa00' : skin.glow;

      // Fond matte sombre séparé de l'arène
      ctx.fillStyle = '#06070d';
      ctx.fillRect(0, top, w, h);

      // Ligne de séparation lumineuse nette
      ctx.fillStyle = this.feverMode ? 'rgba(255,170,0,0.45)' : 'rgba(79,131,255,0.38)';
      ctx.fillRect(0, top, w, 1.5);

      // Boîte Trackpad interne
      const padX = 16;
      const padY = top + 12;
      const padW = w - 32;
      const padH = h - 24;

      ctx.fillStyle = 'rgba(255,255,255,0.025)';
      ctx.strokeStyle = this.isTouchActive ? accent : 'rgba(255,255,255,0.1)';
      ctx.lineWidth = this.isTouchActive ? 1.5 : 1;
      ctx.beginPath();
      ctx.roundRect(padX, padY, padW, padH, 14);
      ctx.fill();
      ctx.stroke();

      // Rail horizontal central de guidage
      const midY = padY + padH * 0.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX + 18, midY);
      ctx.lineTo(padX + padW - 18, midY);
      ctx.stroke();

      // Curseur miroir de l'orbe dans le trackpad (retour visuel sans cacher la boule)
      const normX = Math.max(0, Math.min(1, this.player.x / Math.max(1, w)));
      const normY = Math.max(0, Math.min(1, this.player.y / Math.max(1, this.arenaHeight)));
      const reticleX = padX + 20 + normX * (padW - 40);
      const reticleY = padY + 18 + normY * (padH - 36);

      // Halo doux du curseur
      ctx.globalAlpha = this.isTouchActive ? 0.25 : 0.12;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(reticleX, reticleY, this.isTouchActive ? 18 : 13, 0, Math.PI * 2);
      ctx.fill();

      // Cœur du curseur tactile
      ctx.globalAlpha = this.isTouchActive ? 0.95 : 0.55;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(reticleX, reticleY, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(reticleX, reticleY, 10, 0, Math.PI * 2);
      ctx.stroke();

      // Micro label discret
      ctx.globalAlpha = this.isTouchActive ? 0.35 : 0.55;
      ctx.fillStyle = '#7a84a3';
      ctx.font = '700 9px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ZONE DE CONTRÔLE', w * 0.5, top + h - 5);
      ctx.globalAlpha = 1;
    }

    _renderLaserWarnings() {
      const ctx = this.ctx;
      for (let i = 0; i < this.obstacles.length; i++) {
        const o = this.obstacles[i];
        if (!o.isLaser || !o.laserWarning) continue;
        const alpha = 0.28 + Math.sin(this.gameTime * 20) * 0.2;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#ff3d63';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(o.targetX, 0);
        ctx.lineTo(o.targetX, this.arenaHeight);
        ctx.stroke();

        ctx.globalAlpha = 0.92;
        ctx.setLineDash([]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(o.targetX, 28, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(o.targetX - 15, 28); ctx.lineTo(o.targetX - 11, 28);
        ctx.moveTo(o.targetX + 11, 28); ctx.lineTo(o.targetX + 15, 28);
        ctx.moveTo(o.targetX, 13); ctx.lineTo(o.targetX, 17);
        ctx.moveTo(o.targetX, 39); ctx.lineTo(o.targetX, 43);
        ctx.stroke();
        ctx.restore();
      }
    }

    _renderPlayer() {
      const ctx = this.ctx;
      const p = this.player;
      const skin = this._getSkin();
      const glowColor = this.feverMode ? '#ffaa00' : skin.glow;

      // Traînée fluide
      const trailW = this.feverMode ? 1.05 : 0.8;
      for (let i = 0; i < p.trail.length; i++) {
        const t = p.trail[i];
        const pct = 1 - i / p.trail.length;
        ctx.fillStyle = this.feverMode
          ? `rgba(255,170,0,${pct * 0.42})`
          : `${skin.trail}${pct * 0.35})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, p.radius * pct * trailW, 0, Math.PI * 2);
        ctx.fill();
      }

      // Anneau bouclier
      if (p.isInvulnerable) {
        const pulse = Math.sin(this.gameTime * 14) * 0.28 + 0.72;
        ctx.strokeStyle = `rgba(46,232,150,${pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Halo externe rapide (remplace shadowBlur)
      ctx.globalAlpha = this.feverMode ? 0.32 : 0.2;
      ctx.fillStyle = glowColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Corps de l'orbe
      const grad = ctx.createRadialGradient(p.x - 2.5, p.y - 2.5, 1.5, p.x, p.y, p.radius);
      if (this.feverMode) {
        grad.addColorStop(0, '#fffbe0');
        grad.addColorStop(0.45, '#ffd966');
        grad.addColorStop(1, '#ff8800');
      } else {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.4, skin.color);
        grad.addColorStop(1, skin.glow);
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();

      // Point spéculaire net
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x - 2, p.y - 2, p.radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    _renderObstacle(o) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.angle);

      // Halo léger sans shadowBlur
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = o.color;
      if (o.type === 'RECT') {
        ctx.beginPath();
        ctx.roundRect(-o.width * 0.62, -o.height * 0.62, o.width * 1.24, o.height * 1.24, 9);
        ctx.fill();
      } else if (o.type === 'CIRCLE') {
        ctx.beginPath();
        ctx.arc(0, 0, o.radius * 1.35, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.fillStyle = o.color;

      if (o.type === 'LASER_HUNTER') {
        ctx.beginPath();
        ctx.ellipse(0, 0, o.radius * 0.58, o.radius * 1.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd6de';
        ctx.beginPath();
        ctx.ellipse(0, 0, o.radius * 0.22, o.radius * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.type === 'ROTATING_BLADE') {
        const spikes = 4, outer = o.radius, inner = o.radius * 0.42;
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
          const r = i % 2 === 0 ? outer : inner;
          const a = (i * Math.PI) / spikes;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffb3c1';
        ctx.beginPath();
        ctx.arc(0, 0, o.radius * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.type === 'RECT') {
        ctx.beginPath();
        ctx.roundRect(-o.width / 2, -o.height / 2, o.width, o.height, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 195, 208, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, o.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 210, 220, 0.4)';
        ctx.beginPath();
        ctx.arc(-o.radius * 0.25, -o.radius * 0.25, o.radius * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _renderCollectible(c) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(c.x, c.y);
      const sc = 1 + Math.sin(c.pulse) * 0.1;
      ctx.scale(sc, sc);
      const r = c.r;

      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#f5c842';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = '#f5c842';
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.85, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.85, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.45);
      ctx.lineTo(r * 0.38, 0);
      ctx.lineTo(0, r * 0.45);
      ctx.lineTo(-r * 0.38, 0);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    loop(ts) {
      if (!this.lastTimestamp) this.lastTimestamp = ts;
      const dt = Math.min((ts - this.lastTimestamp) / 1000, 0.05);
      this.lastTimestamp = ts;
      this.update(dt);
      this.render();
      requestAnimationFrame(this.loop);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.game = new PulseGame();
  });

})();

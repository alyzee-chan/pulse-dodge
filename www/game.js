/**
 * ============================================================================
 * PULSE DODGE v2 — MOTEUR DE JEU MOBILE HYPER-CASUAL
 * ============================================================================
 * Prêt pour la publication App Store (iOS) & Google Play (Android)
 * avec Capacitor Haptics natif et Google AdMob officiel.
 */
(function () {
  'use strict';

  /* ==========================================================================
     CONFIGURATION GOOGLE ADMOB — IDs OFFICIELS PRODUCTION
     --------------------------------------------------------------------------
     ✅ IDs Android réels configurés (Pulse Dodge — ca-app-pub-9668348758768660)
     ⚠️  isTesting: true  → Tests sûrs sur appareil physique sans risque de suspension.
     🚀 AVANT LA PUBLICATION FINALE : passez  isTesting: false  (ligne 34 ci-dessous)
     ========================================================================== */
  const ADMOB_CONFIG = {
    // ── IDs OFFICIELS ANDROID (Pulse Dodge) ──────────────────────────────────
    android: {
      appId:        'ca-app-pub-9668348758768660~5747243479',  // App ID Android
      banner:       'ca-app-pub-9668348758768660/9006338341',  // Banner Android
      interstitial: 'ca-app-pub-9668348758768660/1243398390',  // Interstitiel Android
      rewarded:     'ca-app-pub-9668348758768660/4300485779',  // Rewarded Android
    },
    // ── IDs iOS (à remplir quand vous publierez sur l'App Store) ─────────────
    ios: {
      appId:        'ca-app-pub-3940256099942544~1458002511',  // ← Remplacez par votre vrai App ID iOS
      banner:       'ca-app-pub-3940256099942544/2934735716',  // ← Remplacez par votre vrai Banner ID iOS
      interstitial: 'ca-app-pub-3940256099942544/4411468910',  // ← Remplacez par votre vrai Interstitiel iOS
      rewarded:     'ca-app-pub-3940256099942544/1712485313',  // ← Remplacez par votre vrai Rewarded iOS
    },
    // ── 🚀 LIGNE À CHANGER AVANT PUBLICATION FINALE ─────────────────────────
    isTesting: true,  // ← Passez à  false  juste avant de soumettre sur Google Play !
  };

  /* ==========================================================================
     RETROURS HAPTIQUES NATIFS (CAPACITOR HAPTICS)
     ========================================================================== */
  class HapticsManager {
    constructor() {
      this.plugin = window.Capacitor?.Plugins?.Haptics || null;
    }

    _isNative() {
      return Boolean(window.Capacitor?.isNativePlatform?.() && this.plugin);
    }

    // Vibration légère (collecte gemme, near-miss)
    light() {
      if (this._isNative()) {
        try {
          this.plugin.impact({ style: 'LIGHT' });
        } catch (e) {}
      } else if (navigator.vibrate) {
        try { navigator.vibrate(12); } catch (e) {}
      }
    }

    // Vibration moyenne (boutons UI, unlock)
    medium() {
      if (this._isNative()) {
        try {
          this.plugin.impact({ style: 'MEDIUM' });
        } catch (e) {}
      } else if (navigator.vibrate) {
        try { navigator.vibrate(25); } catch (e) {}
      }
    }

    // Vibration forte (Game Over, Fever Mode)
    heavy() {
      if (this._isNative()) {
        try {
          this.plugin.impact({ style: 'HEAVY' });
        } catch (e) {}
      } else if (navigator.vibrate) {
        try { navigator.vibrate([60, 40, 80]); } catch (e) {}
      }
    }
  }

  /* ==========================================================================
     GESTIONNAIRE GOOGLE ADMOB (CAPACITOR COMMUNITY ADMOB)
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
      if (!this.isNative) {
        console.log('[AdManager] Plateforme Web détectée : simulation d\'annonces active');
        return;
      }
      try {
        await this.plugin.initialize({
          requestTrackingAuthorization: true,
          initializeForTesting: ADMOB_CONFIG.isTesting,
        });
        console.log('[AdManager] Google AdMob initialisé avec succès');
        this.showBanner();
      } catch (err) {
        console.warn('[AdManager] Échec initialisation AdMob :', err);
      }
    }

    // Affiche la bannière en bas de l'écran (Accueil & Game Over)
    async showBanner() {
      if (!this.isNative) return;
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
        console.warn('[AdManager] Erreur affichage bannière :', err);
      }
    }

    // Cache la bannière pendant la partie (pour ne pas gêner le doigt du joueur)
    async hideBanner() {
      if (!this.isNative || !this.bannerShowing) return;
      try {
        await this.plugin.hideBanner();
        this.bannerShowing = false;
      } catch (err) {
        console.warn('[AdManager] Erreur masquage bannière :', err);
      }
    }

    // Déclenché à chaque Game Over : affiche un interstitiel toutes les 3 parties
    async onGameOver() {
      this.gameOverCount++;
      // Réaffiche la bannière
      this.showBanner();

      if (this.gameOverCount % 3 === 0) {
        if (this.isNative) {
          try {
            await this.plugin.prepareInterstitial({
              adId: this.config.interstitial,
              isTesting: ADMOB_CONFIG.isTesting,
            });
            await this.plugin.showInterstitial();
          } catch (err) {
            console.warn('[AdManager] Erreur interstitiel :', err);
          }
        }
      }
    }

    // Publicité Vidéo Récompensée (Rewarded Video Ad)
    async showRewarded(onSuccess, fallbackSimulation) {
      if (!this.isNative) {
        // Fallback simulation dans le navigateur de bureau
        fallbackSimulation(onSuccess);
        return;
      }

      let rewardEarned = false;
      let rewardedListener = null;
      let dismissedListener = null;

      try {
        rewardedListener = await this.plugin.addListener('onRewarded', (reward) => {
          rewardEarned = true;
        });

        dismissedListener = await this.plugin.addListener('onDismissed', () => {
          if (rewardedListener) rewardedListener.remove();
          if (dismissedListener) dismissedListener.remove();
          if (rewardEarned) {
            onSuccess();
          }
        });

        await this.plugin.prepareRewardVideoAd({
          adId: this.config.rewarded,
          isTesting: ADMOB_CONFIG.isTesting,
        });

        await this.plugin.showRewardVideoAd();
      } catch (err) {
        console.warn('[AdManager] Erreur Rewarded Video :', err);
        if (rewardedListener) rewardedListener.remove();
        if (dismissedListener) dismissedListener.remove();
        // Fallback simulation en cas d'indisponibilité momentanée du réseau
        fallbackSimulation(onSuccess);
      }
    }
  }

  /* ==========================================================================
     CONSTANTES DE JEU
     ========================================================================== */
  const SKINS = [
    { id: 'default',  name: 'Défaut',    cost: 0,    color: '#a0c4ff', trail: 'rgba(91,140,255,',   glow: '#5b8cff' },
    { id: 'gold',     name: 'Solitaire', cost: 80,   color: '#ffd966', trail: 'rgba(255,217,102,',  glow: '#f5c842' },
    { id: 'nebula',   name: 'Nébuleuse', cost: 150,  color: '#c084fc', trail: 'rgba(192,132,252,',  glow: '#a855f7' },
    { id: 'emerald',  name: 'Émeraude',  cost: 200,  color: '#34d399', trail: 'rgba(52,211,153,',   glow: '#10b981' },
    { id: 'plasma',   name: 'Plasma',    cost: 300,  color: '#fb7185', trail: 'rgba(251,113,133,',  glow: '#ff4466' },
    { id: 'ghost',    name: 'Fantôme',   cost: 500,  color: '#e2e8f0', trail: 'rgba(226,232,240,',  glow: '#94a3b8' },
  ];

  const MISSIONS = [
    { id: 'near_miss_3',  text: 'Frôle 3 obstacles',      type: 'near_miss', target: 3  },
    { id: 'gems_10',      text: 'Attrape 10 gemmes',       type: 'gems',      target: 10 },
    { id: 'near_miss_5',  text: 'Frôle 5 obstacles',       type: 'near_miss', target: 5  },
    { id: 'score_500',    text: 'Atteins 500 pts',          type: 'score',     target: 500},
    { id: 'gems_5',       text: 'Attrape 5 gemmes',         type: 'gems',      target: 5  },
    { id: 'survive_30',   text: 'Survie 30 secondes',       type: 'time',      target: 30 },
    { id: 'combo_x3',     text: 'Atteins le combo x3',      type: 'combo',     target: 3  },
    { id: 'fever',        text: 'Déclenche le Fever Mode',  type: 'fever',     target: 1  },
  ];

  /* ==========================================================================
     1. SOUND MANAGER
     ========================================================================== */
  class SoundManager {
    constructor() {
      this.ctx = null;
      this.isMuted = localStorage.getItem('pulse_muted') === 'true';
      window.addEventListener('pointerdown', () => this._init(), { once: true });
    }

    _init() {
      if (this.ctx) return;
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
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + duration);
    }

    playCollect(combo = 1) {
      this._init();
      const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      const f = notes[Math.min(combo - 1, notes.length - 1)];
      this._osc(f, 'triangle', 0.18, 0.25, f * 1.5);
    }

    playFeverCollect() {
      this._init();
      this._osc(880, 'triangle', 0.1, 0.3, 1200);
    }

    playNearMiss() {
      this._init();
      this._osc(950, 'sine', 0.12, 0.12, 1400);
    }

    playHit() {
      this._init();
      if (!this.ctx) return;
      this._osc(160, 'triangle', 0.35, 0.5, 30);
      const t = this.ctx.currentTime;
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.15, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(800, t);
      filt.frequency.exponentialRampToValueAtTime(100, t + 0.15);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      src.connect(filt); filt.connect(g); g.connect(this.ctx.destination);
      src.start(t);
    }

    playFeverStart() {
      this._init();
      if (!this.ctx) return;
      [440, 659.25, 880, 1174.66].forEach((f, i) => {
        setTimeout(() => this._osc(f, 'sine', 0.3, 0.2, f * 1.2), i * 60);
      });
    }

    playRevive() {
      this._init();
      [440, 554.37, 659.25, 880].forEach((f, i) => {
        setTimeout(() => this._osc(f, 'sine', 0.3, 0.2), i * 80);
      });
    }

    playClick() {
      this._init();
      this._osc(600, 'sine', 0.04, 0.1, null);
    }

    playUnlock() {
      this._init();
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        setTimeout(() => this._osc(f, 'triangle', 0.2, 0.18, f * 1.3), i * 70);
      });
    }
  }

  /* ==========================================================================
     2. PARTICLE SYSTEM
     ========================================================================== */
  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.popups    = [];
      this.waves     = [];
    }

    createExplosion(x, y, color, count = 28) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = Math.random() * 7 + 2;
        this.particles.push({ x, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s,
          r: Math.random()*4.5+2, color, alpha: 1, decay: Math.random()*0.025+0.02 });
      }
    }

    createSparks(x, y, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = Math.random() * 4 + 1.5;
        this.particles.push({ x, y, vx: Math.cos(a)*s, vy: Math.sin(a)*s - 1.5,
          r: Math.random()*3+1, color, alpha: 1, decay: Math.random()*0.03+0.025 });
      }
    }

    addPopup(text, x, y, color, scale = 1) {
      this.popups.push({ text, x, y, vy: -2, color, alpha: 1, scale, decay: 0.02 });
    }

    addWave(x, y, color) {
      this.waves.push({ x, y, r: 10, maxR: 60, color, alpha: 0.7 });
    }

    update() {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx; p.y += p.vy;
        p.vx *= 0.96; p.vy *= 0.96;
        p.alpha -= p.decay; p.r *= 0.97;
        if (p.alpha <= 0 || p.r <= 0.4) this.particles.splice(i, 1);
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i];
        p.y += p.vy; p.alpha -= p.decay;
        if (p.alpha <= 0) this.popups.splice(i, 1);
      }
      for (let i = this.waves.length - 1; i >= 0; i--) {
        const w = this.waves[i];
        const speed = (w.maxR - w.r) * 0.12 + 2;
        w.r += speed;
        w.alpha -= 0.045;
        if (w.alpha <= 0 || w.r >= w.maxR) this.waves.splice(i, 1);
      }
    }

    render(ctx) {
      for (const w of this.waves) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, w.alpha);
        ctx.strokeStyle = w.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      for (const p of this.popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.font = `900 ${Math.round(18 * p.scale)}px Outfit,sans-serif`;
        ctx.fillStyle = p.color;
        ctx.textAlign = 'center';
        ctx.shadowColor = p.color; ctx.shadowBlur = 10;
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }
    }

    clear() {
      this.particles = [];
      this.popups    = [];
      this.waves     = [];
    }
  }

  /* ==========================================================================
     3. PATTERN GENERATOR — Formations d'obstacles
     ========================================================================== */
  class PatternGenerator {
    generate(width, difficulty) {
      const baseSpeed = 220 + Math.min(difficulty, 2.8) * 80;
      const color1 = '#ff4466', color2 = '#e63050';
      const col = () => Math.random() > 0.5 ? color1 : color2;
      const spd = () => baseSpeed + (Math.random() * 60 - 30);

      const pool = ['single', 'single', 'wall_gap', 'diagonal_rain', 'laser'];
      if (difficulty > 1) pool.push('wall_gap', 'laser');
      if (difficulty > 2) pool.push('diagonal_rain', 'laser');

      const type = pool[Math.floor(Math.random() * pool.length)];

      switch (type) {
        case 'wall_gap': return this._wallGap(width, spd, col);
        case 'diagonal_rain': return this._diagonalRain(width, spd, col);
        case 'laser': return this._laser(width, baseSpeed);
        default: return [this._single(width, spd, col)];
      }
    }

    _mkObs(x, y, type, speed, radius, rotSpeed, color) {
      return { x, y, type, speed, radius,
        width: radius * 2.2, height: radius * 1.6,
        angle: 0, rotSpeed, color, nearMissed: false,
        isLaser: false, laserWarning: false, laserTimer: 0 };
    }

    _single(width, spd, col) {
      const r = Math.random() * 12 + 18;
      return this._mkObs(
        Math.random() * (width - r*2) + r, -40,
        ['CIRCLE','RECT','ROTATING_BLADE'][Math.floor(Math.random()*3)],
        spd(), r, (Math.random()-0.5)*4, col()
      );
    }

    _wallGap(width, spd, col) {
      const r = 20;
      // Garanti au moins 3.5x le diamètre de l'orbe du joueur (orbe diamètre ~29px -> gap ~108-125px)
      const gap = Math.max(108, Math.min(width * 0.35, 125));
      const gapX = Math.random() * (width - gap - 40) + 20;
      const obs = [];
      let x = r;
      while (x < gapX) {
        obs.push(this._mkObs(x, -40, 'CIRCLE', spd(), r, 0, col()));
        x += r * 2.2;
      }
      x = gapX + gap;
      while (x < width - r) {
        obs.push(this._mkObs(x, -40, 'CIRCLE', spd(), r, 0, col()));
        x += r * 2.2;
      }
      return obs;
    }

    _diagonalRain(width, spd, col) {
      const count = 4;
      const obs = [];
      const startX = Math.random() * (width / 2);
      const step   = width / (count + 1);
      for (let i = 0; i < count; i++) {
        const r = Math.random() * 8 + 15;
        const x = (startX + i * step) % (width - r*2) + r;
        obs.push(this._mkObs(x, -40 - i * 60, 'CIRCLE', spd() * 0.9, r, 0, col()));
      }
      return obs;
    }

    _laser(width, baseSpeed) {
      const x = Math.random() * (width - 40) + 20;
      const obs = this._mkObs(x, -60, 'LASER_HUNTER', baseSpeed * 1.4, 14, 0, '#ff4466');
      obs.isLaser = true;
      obs.laserWarning = true;
      obs.laserTimer   = 0.85;
      obs.targetX      = x;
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
      this.canvas  = document.getElementById('gameCanvas');
      this.ctx     = this.canvas.getContext('2d', { alpha: false });
      this.dpr     = Math.min(window.devicePixelRatio || 1, 2.5);

      this.sound    = new SoundManager();
      this.haptics  = new HapticsManager();
      this.adManager= new AdManager();
      this.particles= new ParticleSystem();
      this.patterns = new PatternGenerator();
      this.missions = new MissionManager();

      // Données persistantes
      this.highScore     = parseInt(localStorage.getItem('pulse_highscore') || '0', 10);
      this.totalGems     = parseInt(localStorage.getItem('pulse_total_gems')|| '0', 10);
      this.unlockedSkins = JSON.parse(localStorage.getItem('pulse_skins') || '["default"]');
      this.currentSkin   = localStorage.getItem('pulse_current_skin') || 'default';

      // État de jeu
      this.state   = 'START';
      this.score   = 0;
      this.combo   = 1;
      this.comboGemsCollected = 0;
      this.sessionGems = 0;
      this.hasUsedAdRevive   = false;
      this.hasUsedDoubleGems = false;
      this.doubleGemsActive  = false;

      // Fever
      this.feverMode    = false;
      this.feverTimer   = 0;
      this.FEVER_DURATION = 4;

      // Joueur (Orbe affiné de ~15% : 14.5px au lieu de 17px, hitbox 80% = ~11.6px)
      this.player = {
        x: 0, y: 0, targetX: 0, targetY: 0,
        radius: 14.5, isInvulnerable: false, invulnerableTimer: 0,
        trail: [], maxTrail: 14,
      };

      this.obstacles    = [];
      this.collectibles = [];
      this.stars        = [];

      this.obstacleSpawnTimer   = 0;
      this.collectibleSpawnTimer= 0;
      this.gameTime = 0;
      this.shakeIntensity = 0;
      this.bgFlashIntensity = 0;
      this.isTouchActive = false;
      this.lastTimestamp = 0;

      this.adCallback = null;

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
      this.hud               = $('hud');
      this.hudScore          = $('hud-score');
      this.hudGems           = $('hud-gems');
      this.comboBadge        = $('combo-badge');
      this.comboMultiplier   = $('combo-multiplier');
      this.invulnerableBanner= $('invulnerable-banner');
      this.feverBanner       = $('fever-banner');
      this.missionBar        = $('mission-bar');
      this.missionText       = $('mission-text');
      this.missionFill       = $('mission-fill');
      this.missionCount      = $('mission-count');

      this.startScreen       = $('start-screen');
      this.startHighscore    = $('start-highscore');
      this.startTotalGems    = $('start-total-gems');
      this.startMissionText  = $('start-mission-text');
      this.startMissionReward= $('start-mission-reward');

      this.gameoverScreen    = $('gameover-screen');
      this.goScore           = $('go-score');
      this.goHighscore       = $('go-highscore');
      this.goGemsEarned      = $('go-gems-earned');
      this.goMissionBanner   = $('go-mission-banner');
      this.newRecordTag      = $('new-record-tag');

      this.btnStart          = $('btn-start');
      this.btnRestart        = $('btn-restart');
      this.btnAdContinue     = $('btn-ad-continue');
      this.btnDoubleGems     = $('btn-double-gems');
      this.btnSound          = $('btn-sound');
      this.btnSkins          = $('btn-skins');
      this.btnCloseSkins     = $('btn-close-skins');
      this.iconSoundOn       = $('icon-sound-on');
      this.iconSoundOff      = $('icon-sound-off');

      this.adModal           = $('ad-modal');
      this.adCountdown       = $('ad-countdown');
      this.adProgressFill    = $('ad-progress-fill');

      this.skinsModal        = $('skins-modal');
      this.skinsGrid         = $('skins-grid');
      this.modalTotalGems    = $('modal-total-gems');
    }

    _bindEvents() {
      window.addEventListener('resize', () => this.resize());

      const movePlayer = e => {
        if (this.state !== 'PLAYING') return;
        const rect = this.canvas.getBoundingClientRect();
        const cx = e.clientX ?? (e.touches?.[0]?.clientX);
        const cy = e.clientY ?? (e.touches?.[0]?.clientY);
        if (cx === undefined) return;
        this.player.targetX = ((cx - rect.left) / rect.width)  * this.width;
        this.player.targetY = ((cy - rect.top)  / rect.height) * this.height - 35;
      };

      window.addEventListener('pointerdown', e => { this.isTouchActive = true; movePlayer(e); });
      window.addEventListener('pointermove', e => { if (this.isTouchActive) movePlayer(e); });
      window.addEventListener('pointerup',   () => { this.isTouchActive = false; });
      window.addEventListener('pointercancel',()=> { this.isTouchActive = false; });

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

      // Rewarded Ad : Seconde chance
      this.btnAdContinue.addEventListener('click', () => {
        if (this.hasUsedAdRevive) return;
        this.haptics.medium();
        this.sound.playClick();
        this.adManager.showRewarded(
          () => this._completeRevive(),
          (cb) => this._showAd(cb)
        );
      });

      // Rewarded Ad : x2 Gemmes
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
      this.canvas.width  = r.width  * this.dpr;
      this.canvas.height = r.height * this.dpr;
      this.width  = r.width;
      this.height = r.height;
      this.ctx.resetTransform?.() || this.ctx.setTransform(1,0,0,1,0,0);
      this.ctx.scale(this.dpr, this.dpr);
    }

    _initStars() {
      this.stars = Array.from({ length: 55 }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: Math.random() * 1.5 + 0.5,
        speed: Math.random() * 1.3 + 0.5,
        alpha: Math.random() * 0.5 + 0.15,
      }));
    }

    _refreshAllUI() {
      this.startHighscore.textContent   = this.highScore;
      this.startTotalGems.textContent   = this.totalGems;
      this.goHighscore.textContent      = this.highScore;
      this._updateSoundIcon();
    }

    _updateSoundIcon() {
      this.iconSoundOn.classList.toggle('hidden',  this.sound.isMuted);
      this.iconSoundOff.classList.toggle('hidden', !this.sound.isMuted);
    }

    _updateMissionUI() {
      const m = this.missions.current;
      if (!m) return;
      this.startMissionText.textContent = m.text;
      this.missionText.textContent  = m.text;
      this.missionCount.textContent = `${Math.min(this.missions.progress, m.target)}/${m.target}`;
      this.missionFill.style.width  = (this.missions.ratio * 100) + '%';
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
          cost.textContent = selected ? '✓ Équipé' : 'Équiper';
          cost.style.color = selected ? 'var(--accent-safe)' : 'var(--text-dim)';
        } else {
          cost.textContent = `◆ ${skin.cost}`;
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
          this.modalTotalGems.style.color = '#ff4466';
          setTimeout(() => { this.modalTotalGems.style.color = ''; }, 600);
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

    // Fallback simulation de pub récompensée pour le web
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
      this.state     = 'PLAYING';
      this.score     = 0;
      this.combo     = 1;
      this.comboGemsCollected = 0;
      this.sessionGems = 0;
      this.gameTime  = 0;
      this.hasUsedAdRevive   = false;
      this.hasUsedDoubleGems = false;
      this.doubleGemsActive  = false;
      this.feverMode  = false;
      this.feverTimer = 0;

      // Masque la bannière AdMob pendant la partie
      this.adManager.hideBanner();

      this.player.x = this.width / 2;
      this.player.y = this.height * 0.75;
      this.player.targetX = this.player.x;
      this.player.targetY = this.player.y;
      this.player.trail = [];
      this.player.isInvulnerable = true;
      this.player.invulnerableTimer = 1.8;

      this.obstacles    = [];
      this.collectibles = [];
      this.particles.clear();

      this.btnAdContinue.classList.remove('disabled');
      this.btnDoubleGems.classList.remove('disabled');

      this.startScreen.classList.add('hidden');
      this.gameoverScreen.classList.add('hidden');
      this.hud.classList.remove('hidden');
      this.comboBadge.classList.add('hidden');
      this.hudScore.textContent  = '0';
      this.hudGems.textContent   = '0';
      this.invulnerableBanner.classList.remove('hidden');
      this.feverBanner.classList.add('hidden');
      this.missionBar.classList.remove('hidden');
      this.goMissionBanner.classList.add('hidden');
      this._updateMissionUI();
    }

    _gameOver() {
      this.state = 'GAMEOVER';
      this._shake(24);
      this.haptics.heavy();
      this.sound.playHit();

      // Gestionnaire AdMob : réaffiche la bannière et déclenche l'interstitiel 1x/3 parties
      this.adManager.onGameOver();

      const skin = this._getSkin();
      this.particles.createExplosion(this.player.x, this.player.y, skin.color, 40);
      this.particles.createExplosion(this.player.x, this.player.y, '#ff4466', 28);

      const finalScore = Math.floor(this.score);
      const isRecord   = finalScore > this.highScore;
      if (isRecord) {
        this.highScore = finalScore;
        localStorage.setItem('pulse_highscore', this.highScore);
      }

      this._addGems(this.sessionGems);

      this.newRecordTag.classList.toggle('hidden', !isRecord);
      this.goScore.textContent      = finalScore;
      this.goHighscore.textContent  = this.highScore;
      this.goGemsEarned.textContent = `◆ ${this.sessionGems}`;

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
      }, 600);
    }

    _addGems(n) {
      this.totalGems += n;
      localStorage.setItem('pulse_total_gems', this.totalGems);
    }

    _applyDoubleGems() {
      this.hasUsedDoubleGems = true;
      this.btnDoubleGems.classList.add('disabled');
      this._addGems(this.sessionGems);
      this.goGemsEarned.textContent = `◆ ${this.sessionGems * 2}`;
      this.startTotalGems.textContent = this.totalGems;
      this.haptics.medium();
      this.particles.addPopup('x2 GEMMES !', this.width/2, this.height/2 - 40, '#f5c842', 1.4);
      this.state = 'GAMEOVER';
    }

    _completeRevive() {
      this.hasUsedAdRevive = true;
      this.btnAdContinue.classList.add('disabled');
      this.state = 'PLAYING';

      // Masque la bannière pour le retour en jeu
      this.adManager.hideBanner();

      this.obstacles.forEach(o => this.particles.createExplosion(o.x, o.y, '#ff4466', 12));
      this.obstacles = [];

      this.player.isInvulnerable  = true;
      this.player.invulnerableTimer = 3.5;
      this.invulnerableBanner.classList.remove('hidden');
      this.gameoverScreen.classList.add('hidden');
      this.hud.classList.remove('hidden');
      this.missionBar.classList.remove('hidden');

      this.haptics.medium();
      this.sound.playRevive();
      this.particles.addPopup('SECONDE CHANCE !', this.player.x, this.player.y - 40, '#f5c842', 1.3);
    }

    _triggerFever() {
      if (this.feverMode) return;
      this.feverMode  = true;
      this.feverTimer = this.FEVER_DURATION;
      this.player.maxTrail = 22;
      this.feverBanner.classList.remove('hidden');
      this.comboBadge.classList.add('fever-combo');
      this._shake(8);
      this.haptics.heavy();
      this.sound.playFeverStart();
      this.bgFlashIntensity = 1;
      this.particles.addPopup('🔥 FEVER !', this.player.x, this.player.y - 50, '#ffb800', 1.5);
      this.missions.increment('fever');
      this._updateMissionUI();
    }

    _endFever() {
      this.feverMode = false;
      this.player.maxTrail = 14;
      this.feverBanner.classList.add('hidden');
      this.comboBadge.classList.remove('fever-combo');
    }

    _shake(intensity = 12) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    }

    _spawnPattern() {
      const diff = Math.min(this.gameTime / 60, 2.8);
      const obs = this.patterns.generate(this.width, diff);
      const arr = Array.isArray(obs) ? obs : [obs];
      this.obstacles.push(...arr);
    }

    _spawnCollectible() {
      const r = 13;
      this.collectibles.push({
        x: Math.random() * (this.width - r*2) + r,
        y: -30, r, speed: 180, pulse: 0,
      });
    }

    update(dt) {
      this.gameTime += dt;
      this.shakeIntensity  *= 0.92;
      if (this.shakeIntensity < 0.05) this.shakeIntensity = 0;
      this.bgFlashIntensity *= 0.96;
      if (this.bgFlashIntensity < 0.01) this.bgFlashIntensity = 0;

      const smul = this.state === 'PLAYING' ? 1.6 : 0.8;
      for (const s of this.stars) {
        s.y += s.speed * smul;
        if (s.y > this.height) { s.y = 0; s.x = Math.random() * this.width; }
      }

      if (this.state !== 'PLAYING') { this.particles.update(); return; }

      this.score += dt * 10 * this.combo;
      this.hudScore.textContent = Math.floor(this.score);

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

      this.player.x += (this.player.targetX - this.player.x) * 0.22;
      this.player.y += (this.player.targetY - this.player.y) * 0.22;
      const pad = this.player.radius + 6;
      this.player.x = Math.max(pad, Math.min(this.width - pad, this.player.x));
      this.player.y = Math.max(pad + 40, Math.min(this.height - pad - 20, this.player.y));

      this.player.trail.unshift({ x: this.player.x, y: this.player.y });
      if (this.player.trail.length > this.player.maxTrail) this.player.trail.pop();

      if (this.player.isInvulnerable) {
        this.player.invulnerableTimer -= dt;
        if (this.player.invulnerableTimer <= 0) {
          this.player.isInvulnerable = false;
          this.invulnerableBanner.classList.add('hidden');
        }
      }

      // Espacement vertical augmenté de +25% entre vagues d'obstacles
      const spawnRate = Math.max(0.52, (1.25 - (this.gameTime / 60) * 0.45) * 1.25);
      this.obstacleSpawnTimer += dt;
      if (this.obstacleSpawnTimer >= spawnRate) {
        this.obstacleSpawnTimer = 0;
        this._spawnPattern();
      }

      this.collectibleSpawnTimer += dt;
      if (this.collectibleSpawnTimer >= 2.2) {
        this.collectibleSpawnTimer = 0;
        this._spawnCollectible();
      }

      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const o = this.obstacles[i];

        if (o.isLaser && o.laserWarning) {
          o.laserTimer -= dt;
          o.targetX += (this.player.x - o.targetX) * 0.08;
          if (o.laserTimer <= 0) {
            o.laserWarning = false;
            o.x = o.targetX;
            o.y = -30;
          }
          continue;
        }

        o.y += o.speed * dt;
        o.angle += o.rotSpeed * dt;

        const dx = this.player.x - o.x;
        const dy = this.player.y - o.y;
        const dist = Math.hypot(dx, dy);
        // Hitbox tolérante arcade (80% du rayon visuel du joueur)
        const hitR = (this.player.radius * 0.8) + (o.radius * 0.95);

        if (!o.nearMissed && dist < (this.player.radius + o.radius) + 26 && dist > hitR) {
          o.nearMissed = true;
          this._onNearMiss(o);
        }

        if (dist < hitR) {
          if (this.feverMode) {
            const pts = 50 * this.combo;
            this.score += pts;
            this.haptics.light();
            this.particles.createExplosion(o.x, o.y, '#ffb800', 18);
            this.particles.addPopup('+' + pts, o.x, o.y - 20, '#ffb800', 1);
            this.sound.playFeverCollect();
            this.obstacles.splice(i, 1);
            continue;
          } else if (!this.player.isInvulnerable) {
            this._gameOver();
            return;
          } else {
            this.haptics.light();
            this.particles.createExplosion(o.x, o.y, this._getSkin().glow, 16);
            this.obstacles.splice(i, 1);
            continue;
          }
        }

        if (o.y > this.height + 70) this.obstacles.splice(i, 1);
      }

      for (let i = this.collectibles.length - 1; i >= 0; i--) {
        const c = this.collectibles[i];
        c.y += c.speed * dt;
        c.pulse += dt * 5;
        const dist = Math.hypot(this.player.x - c.x, this.player.y - c.y);
        if (dist < this.player.radius + c.r + 6) {
          this._collectGem(c);
          this.collectibles.splice(i, 1);
          continue;
        }
        if (c.y > this.height + 40) this.collectibles.splice(i, 1);
      }

      this.particles.update();
    }

    _onNearMiss(o) {
      this._shake(5);
      this.haptics.light();
      this.sound.playNearMiss();
      const bonus = 50 * this.combo;
      this.score += bonus;
      const skin = this._getSkin();
      this.particles.createSparks(this.player.x, this.player.y, skin.glow, 8);
      this.particles.addWave(this.player.x, this.player.y, skin.glow);
      this.particles.addPopup('FRÔLÉ ! +' + bonus, this.player.x, this.player.y - 28, skin.glow, 0.9);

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
        setTimeout(() => this.comboBadge.classList.remove('pop'), 200);

        if (this.combo === 5) this._triggerFever();

        const done = this.missions.increment('combo', this.combo);
        if (done) this._missionCompleted();
      }

      const pts = 100 * this.combo;
      this.score += pts;

      this.sound.playCollect(this.combo);
      this.particles.createSparks(c.x, c.y, '#f5c842', 16);
      this.particles.addWave(c.x, c.y, '#f5c842');
      this.particles.addPopup('+' + pts, c.x, c.y - 20, '#f5c842', 1.1);

      const done = this.missions.increment('gems');
      if (done) this._missionCompleted();
      this._updateMissionUI();
    }

    _missionCompleted() {
      this.haptics.medium();
      this.particles.addPopup('MISSION ! +50◆', this.player.x, this.player.y - 60, '#f5c842', 1.3);
      this._shake(4);
    }

    render() {
      const ctx = this.ctx;
      ctx.save();

      if (this.shakeIntensity > 0) {
        ctx.translate(
          (Math.random()-0.5) * this.shakeIntensity,
          (Math.random()-0.5) * this.shakeIntensity
        );
      }

      const bg = ctx.createLinearGradient(0, 0, 0, this.height);
      if (this.feverMode || this.bgFlashIntensity > 0) {
        const fi = this.feverMode ? (0.07 + Math.sin(this.gameTime * 6) * 0.03) : this.bgFlashIntensity * 0.07;
        bg.addColorStop(0, `rgba(40,25,0,${fi + 0.95})`);
        bg.addColorStop(1, `rgba(10,8,0,0.98)`);
      } else {
        bg.addColorStop(0, '#0d0e18');
        bg.addColorStop(1, '#0a0b15');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.save();
      ctx.strokeStyle = this.feverMode
        ? 'rgba(255,184,0,0.04)'
        : 'rgba(91,140,255,0.025)';
      ctx.lineWidth = 1;
      const step = 50;
      const off  = (this.gameTime * 35) % step;
      for (let x = 0; x < this.width; x += step) {
        ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,this.height); ctx.stroke();
      }
      for (let y = off; y < this.height; y += step) {
        ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(this.width,y); ctx.stroke();
      }
      ctx.restore();

      for (const s of this.stars) {
        ctx.globalAlpha = s.alpha;
        ctx.fillStyle   = this.feverMode ? '#ffe58a' : '#fff';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI*2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      this._renderLaserWarnings();

      for (const o of this.obstacles) if (!o.laserWarning) this._renderObstacle(o);

      for (const c of this.collectibles) this._renderCollectible(c);

      if (this.state === 'PLAYING') this._renderPlayer();

      this.particles.render(ctx);

      ctx.restore();
    }

    _renderLaserWarnings() {
      const ctx = this.ctx;
      for (const o of this.obstacles) {
        if (!o.isLaser || !o.laserWarning) continue;
        const alpha = 0.25 + Math.sin(this.gameTime * 20) * 0.2;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#ff4466';
        ctx.lineWidth   = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(o.targetX, 0);
        ctx.lineTo(o.targetX, this.height);
        ctx.stroke();

        ctx.globalAlpha = 0.9;
        ctx.setLineDash([]);
        ctx.strokeStyle = '#ff4466';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(o.targetX, 30, 12, 0, Math.PI*2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(o.targetX - 18, 30); ctx.lineTo(o.targetX - 14, 30);
        ctx.moveTo(o.targetX + 14, 30); ctx.lineTo(o.targetX + 18, 30);
        ctx.moveTo(o.targetX, 12); ctx.lineTo(o.targetX, 16);
        ctx.moveTo(o.targetX, 44); ctx.lineTo(o.targetX, 48);
        ctx.stroke();
        ctx.restore();
      }
    }

    _renderPlayer() {
      const ctx = this.ctx;
      const p   = this.player;
      const skin = this._getSkin();

      ctx.save();
      const trailW = this.feverMode ? 1.1 : 0.85;
      for (let i = 0; i < p.trail.length; i++) {
        const t   = p.trail[i];
        const pct = 1 - i / p.trail.length;
        const trailColor = this.feverMode
          ? `rgba(255,184,0,${pct * 0.5})`
          : `${skin.trail}${pct * 0.4})`;
        ctx.fillStyle = trailColor;
        ctx.beginPath();
        ctx.arc(t.x, t.y, p.radius * pct * trailW, 0, Math.PI*2);
        ctx.fill();
      }
      ctx.restore();

      if (p.isInvulnerable) {
        ctx.save();
        const pulse = Math.sin(this.gameTime * 14) * 0.3 + 0.7;
        ctx.strokeStyle = `rgba(61,255,160,${pulse})`;
        ctx.lineWidth   = 2.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + 10, 0, Math.PI*2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      const glowColor = this.feverMode ? '#ffb800' : skin.glow;
      ctx.shadowColor = glowColor;
      ctx.shadowBlur  = this.feverMode ? 28 : 14;

      const grad = ctx.createRadialGradient(p.x-3, p.y-3, 2, p.x, p.y, p.radius);
      if (this.feverMode) {
        grad.addColorStop(0, '#fffbe0');
        grad.addColorStop(0.4, '#ffd966');
        grad.addColorStop(1, '#ff8800');
      } else {
        grad.addColorStop(0, '#fff');
        grad.addColorStop(0.35, skin.color);
        grad.addColorStop(1, skin.glow);
      }

      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(p.x-2, p.y-2, p.radius*0.35, 0, Math.PI*2); ctx.fill();
      ctx.restore();
    }

    _renderObstacle(o) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.angle);
      ctx.shadowColor = o.color;
      ctx.shadowBlur  = 14;
      ctx.fillStyle   = o.color;

      if (o.type === 'LASER_HUNTER') {
        ctx.beginPath();
        ctx.ellipse(0, 0, o.radius * 0.6, o.radius, 0, 0, Math.PI*2);
        ctx.fill();
      } else if (o.type === 'ROTATING_BLADE') {
        const spikes = 4, outer = o.radius, inner = o.radius * 0.45;
        ctx.beginPath();
        for (let i = 0; i < spikes*2; i++) {
          const r = i%2===0 ? outer : inner;
          const a = (i * Math.PI) / spikes;
          ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r);
        }
        ctx.closePath(); ctx.fill();
      } else if (o.type === 'RECT') {
        ctx.beginPath();
        ctx.roundRect(-o.width/2, -o.height/2, o.width, o.height, 7);
        ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(0, 0, o.radius, 0, Math.PI*2); ctx.fill();
      }
      ctx.restore();
    }

    _renderCollectible(c) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(c.x, c.y);
      const sc = 1 + Math.sin(c.pulse) * 0.12;
      ctx.scale(sc, sc);
      ctx.shadowColor = '#f5c842'; ctx.shadowBlur = 16;
      ctx.fillStyle   = '#f5c842';
      const r = c.r;
      ctx.beginPath();
      ctx.moveTo(0,-r); ctx.lineTo(r,0); ctx.lineTo(0,r); ctx.lineTo(-r,0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, r*0.35, 0, Math.PI*2); ctx.fill();
      ctx.restore();
    }

    loop(ts) {
      if (!this.lastTimestamp) this.lastTimestamp = ts;
      const dt = Math.min((ts - this.lastTimestamp) / 1000, 0.1);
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

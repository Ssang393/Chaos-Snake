((App) => {
  'use strict';
  const { C, S, U, Fn } = App;
  const { BOSS_XMIN, BOSS_XMAX, BOSS_YMIN, BOSS_YMAX } = C;
  const { clamp, getWorldNow, getGameNow, lerp, distToSegment } = U;

  // Секретный босс: перераспределённый честный урон под единую систему 100 HP
  const DOG_DIFF_CONFIG = {
    ultra_easy: {
      maxHp: 920,
      speedMult: 0.88,
      headDmg: 22,
      portalRamDmg: 26,
      bodyDmg: 12,
      projDmg: 15,
      laserDmg: 15,
      heartIntervalMs: 9500,
      projCountMult: 0.78,
      laserWarnMs: 1200,
      gridCols: 4,
      gridRows: 3,
      bodyArmorMult: 0.25,
      dashCdMs: 1450,
    },
    easy: {
      maxHp: 980,
      speedMult: 0.95,
      headDmg: 28,
      portalRamDmg: 34,
      bodyDmg: 16,
      projDmg: 20,
      laserDmg: 20,
      heartIntervalMs: 12000,
      projCountMult: 0.88,
      laserWarnMs: 1080,
      gridCols: 4,
      gridRows: 3,
      bodyArmorMult: 0.22,
      dashCdMs: 1500,
    },
    normal: {
      maxHp: 1150,
      speedMult: 1.04,
      headDmg: 35,
      portalRamDmg: 40,
      bodyDmg: 20,
      projDmg: 25,
      laserDmg: 25,
      heartIntervalMs: 0,
      projCountMult: 1.0,
      laserWarnMs: 960,
      gridCols: 5,
      gridRows: 4,
      bodyArmorMult: 0.20,
      dashCdMs: 1650,
    },
    hard: {
      maxHp: 1280,
      speedMult: 1.14,
      headDmg: 40,
      portalRamDmg: 46,
      bodyDmg: 23,
      projDmg: 28,
      laserDmg: 28,
      heartIntervalMs: 0,
      projCountMult: 1.15,
      laserWarnMs: 860,
      gridCols: 5,
      gridRows: 4,
      bodyArmorMult: 0.18,
      dashCdMs: 1650,
    },
    pain: {
      maxHp: 1400,
      speedMult: 1.22,
      headDmg: 45,
      portalRamDmg: 52,
      bodyDmg: 26,
      projDmg: 32,
      laserDmg: 32,
      heartIntervalMs: 0,
      projCountMult: 1.25,
      laserWarnMs: 780,
      gridCols: 6,
      gridRows: 5,
      bodyArmorMult: 0.15,
      dashCdMs: 1700,
    },
    hell: {
      maxHp: 1600,
      speedMult: 1.28,
      headDmg: 50,
      portalRamDmg: 58,
      bodyDmg: 30,
      projDmg: 35,
      laserDmg: 35,
      heartIntervalMs: 0,
      projCountMult: 1.35,
      laserWarnMs: 720,
      gridCols: 6,
      gridRows: 5,
      bodyArmorMult: 0.14,
      dashCdMs: 1650,
    },
  };

  function getArenaRect() {
    const cs = S.cellSize || 18;
    const x0 = BOSS_XMIN * cs;
    const y0 = BOSS_YMIN * cs;
    const x1 = (BOSS_XMAX + 1) * cs;
    const y1 = (BOSS_YMAX + 1) * cs;
    return { cs, x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) * 0.5, cy: (y0 + y1) * 0.5 };
  }

  function getDogConfig() {
    const id = (S.settings && S.settings.difficulty) || 'normal';
    const base = DOG_DIFF_CONFIG[id] || DOG_DIFF_CONFIG.normal;
    if (!S.dogBoss || !S.dogBoss.isInfernum) return base;
    return {
      maxHp: Math.max(base.maxHp, 1600),
      speedMult: Math.max(base.speedMult, 1.26),
      headDmg: Math.max(base.headDmg, 48),
      portalRamDmg: Math.max(base.portalRamDmg, 55),
      bodyDmg: Math.max(base.bodyDmg, 28),
      projDmg: Math.max(base.projDmg, 33),
      laserDmg: Math.max(base.laserDmg, 33),
      heartIntervalMs: base.heartIntervalMs,
      projCountMult: Math.max(base.projCountMult, 1.3),
      laserWarnMs: Math.min(base.laserWarnMs, 740),
      gridCols: Math.max(base.gridCols, 6),
      gridRows: Math.max(base.gridRows, 5),
      bodyArmorMult: Math.min(base.bodyArmorMult, 0.15),
      dashCdMs: Math.min(base.dashCdMs, 1650),
    };
  }

  function getPlayerPx() {
    const cs = S.cellSize || 18;
    const h = S.snake && S.snake[0];
    return h ? { x: (h.x + 0.5) * cs, y: (h.y + 0.5) * cs } : { x: getArenaRect().cx, y: getArenaRect().cy };
  }

  function getAimTargetPx() {
    const p = getPlayerPx();
    if (Fn.getAimTargetPx) {
      const aim = Fn.getAimTargetPx(p.x, p.y, 'dog_boss', {
        xMin: BOSS_XMIN,
        xMax: BOSS_XMAX,
        yMin: BOSS_YMIN,
        yMax: BOSS_YMAX,
      });
      if (aim && Number.isFinite(aim.x) && Number.isFinite(aim.y)) {
        return aim;
      }
    }
    return p;
  }

  function getMaxHeartsSafe() {
    if (Fn.getMaxHearts) return Fn.getMaxHearts();
    return S.riskPactUnlocked ? 4 : 3;
  }

  function createDogWorm(opts = {}) {
    const arena = getArenaRect();
    const isInfernum = Boolean(opts.isInfernum);
    const maxHp = opts.maxHp || (isInfernum ? 1600 : 1150);
    const segCount = opts.segCount || (opts.phase >= 2 ? 48 : 44);
    const segDist = opts.segDist || (opts.phase >= 2 ? 19.5 : 18.5);
    const x = opts.x !== undefined ? opts.x : arena.cx;
    const y = opts.y !== undefined ? opts.y : arena.y0 - 30;
    const angle = opts.angle !== undefined ? opts.angle : Math.PI / 2;
    const segments = [];
    for (let i = 0; i < segCount; i++) {
      segments.push({
        x: x - Math.cos(angle) * segDist * i,
        y: y - Math.sin(angle) * segDist * i,
        angle,
        dead: false,
        inPortal: false,
        emerged: true,
      });
    }
    const baseNow = opts.wNow || getWorldNow();
    return {
      id: opts.id || 'dog_main',
      name: opts.name || 'Пожиратель Богов',
      isSecond: Boolean(opts.isSecond),
      isInfernum,
      phase: opts.phase || 1,
      mode: opts.mode || 'p1_cycle',
      glowMode: 'cyan',
      hp: maxHp,
      maxHp,
      segDist,
      segments,
      vx: Math.cos(angle) * 320,
      vy: Math.sin(angle) * 320,
      angle,
      armorMeltUntil: 0,
      stunUntil: 0,
      combatHitAt: 0,
      bodyInvulnUntil: 0,
      transitionInvuln: false,
      transitionTargetPhase: 2,
      transitionStage: null,
      transitionEntryRift: null,
      transitionOpenAt: 0,
      portalEnter: null,
      portalExit: null,
      isPortalRamUntil: 0,
      stateStartedAt: baseNow,
      nextAttackAt: baseNow + 450,
      dashTarget: null,
      dashWarnUntil: 0,
      dashEndAt: 0,
      dashTargetPt: null,
      ramPhase: 'approach',
      ramUntil: 0,
      stepIdx: 0,
      cycleRepeatLeft: 3,
      loopDir: Math.random() < 0.5 ? 1 : -1,
      isIntangible: false,
      ghostShotsLeft: 0,
      nextGhostShotAt: 0,
      dashShootsProjectiles: false,
      nextDashProjAt: 0,
      laserWaveIndex: 0,
      laserWavesTotal: 0,
      nextLaserWaveAt: 0,
      pendingRift: null,
      exitRift: null,
      hopCount: 0,
      orbitAngle: Math.random() * Math.PI * 2,
      orbitDir: Math.random() < 0.5 ? 1 : -1,
      p2Triggered: Boolean(opts.phase >= 2),
      p3Triggered: Boolean(opts.phase >= 3),
      p4Triggered: Boolean(opts.phase >= 4),
      hudGhostPct: 1,
      nextTauntAt: baseNow + 6500,
      transitionWaitUntil: 0,
      transitionBurstAt: 0,
      lastTrailAt: 0,
      dissolveIndex: segCount - 1,
      nextDissolveAt: 0,
    };
  }

  function getLiveDogWorms() {
    if (!S.dogBoss) return [];
    const list = [];
    if (S.dogBoss.mainWorm && S.dogBoss.mainWorm.hp > 0) list.push(S.dogBoss.mainWorm);
    if (S.dogBoss.secondWorm && S.dogBoss.secondWorm.hp > 0) list.push(S.dogBoss.secondWorm);
    return list;
  }

  function setDogQuote(text, color = '#e879f9', durationMs = 3600) {
    if (!S.dogBoss) return;
    S.dogBoss.quote = {
      text,
      color,
      until: getWorldNow() + durationMs,
    };
  }

  function startDogBoss(gNow, wNow) {
    if (S.state !== 'playing' || S.dogBoss) return false;
    gNow = gNow || getGameNow();
    wNow = wNow || getWorldNow();

    S.snakeBoss = null;
    S.randomEffect = null;
    S.disaster = null;
    S.greenEvent = null;
    S.redGauntlet = null;
    S.redGauntlet2 = null;
    S.redGauntlet3 = null;
    S.redGauntlet4 = null;
    S.currentRoom = 'boss';
    if (Fn.markEventSeen) Fn.markEventSeen('dog');
    if (Fn.syncBossHUD) Fn.syncBossHUD();

    const isInfernum = Boolean(S.settings && S.settings.difficulty === 'hell');
    const idDiff = (S.settings && S.settings.difficulty) || 'normal';
    const baseCfg = DOG_DIFF_CONFIG[idDiff] || DOG_DIFF_CONFIG.normal;
    const arena = getArenaRect();
    const maxHp = isInfernum ? Math.max(baseCfg.maxHp, 1600) : baseCfg.maxHp;

    const mainWorm = createDogWorm({
      id: 'dog_main',
      name: isInfernum ? 'DoG · ИНФЕРНУМ' : 'ПОЖИРАТЕЛЬ БОГОВ',
      isInfernum,
      maxHp,
      phase: 1,
      segCount: 44,
      segDist: 18.5,
      x: arena.cx,
      y: arena.y0 + 70,
      angle: Math.PI / 2,
      mode: 'p1_cycle',
      wNow,
    });

    S.dogBoss = {
      startedAt: wNow,
      isInfernum,
      mainWorm,
      secondWorm: null,
      playerDashCdUntil: 0,
      playerDashFlashUntil: 0,
      projectiles: [],
      lasers: [],
      rifts: [],
      heartDrops: [],
      nextHeartSpawnAt: wNow + 5200,
      enrageUntil: 0,
      godSlayerBurnUntil: 0,
      desperationBannerUntil: 0,
      defeatStartedAt: 0,
      defeated: false,
      halfDissolveQuoteShown: false,
      victoryReady: false,
      victoryReadyAt: 0,
      victoryApple: null,
      wasInfernum: isInfernum,
      hadRiskOnVictory: false,
      quote: null,
      intro: {
        startAt: wNow,
        blackOutAt: wNow + 460,
        titleStartAt: wNow + 820,
        titleFadeOutAt: wNow + 2160,
        endAt: wNow + 2600,
        riftBuildPlayed: false,
        musicStarted: false,
      },
      bgBlend: { cyan: 1, purple: 0, dark: 0, crimson: 0 },
      bgFlashPower: 0.4,
      camFlashUntil: wNow + 450,
    };

    S.healProgress = 0;
    S.healCombo = 1;
    S.invulnUntil = Math.max(S.invulnUntil || 0, wNow + 4000);

    if (window.SnakeAudio.playDogSpawn) window.SnakeAudio.playDogSpawn();

    if (Fn.getEffectiveTickMs) S.tickMs = Fn.getEffectiveTickMs();
    if (Fn.updateHeartsUI) Fn.updateHeartsUI();
    if (Fn.syncEventHudBar) Fn.syncEventHudBar(wNow);
    if (Fn.syncHandheldChrome) Fn.syncHandheldChrome();
    if (Fn.updateMobileControlsVisibility) Fn.updateMobileControlsVisibility();
    return true;
  }

  function triggerDogPlayerDash() {
    const db = S.dogBoss;
    if (!db || db.defeated || S.state !== 'playing' || S.isPaused || !S.snake || S.snake.length === 0) return false;
    const gNow = getGameNow();
    const wNow = getWorldNow();
    if (gNow < (db.playerDashCdUntil || 0)) return false;

    const cfg = getDogConfig();
    const dir = S.inputQueue && S.inputQueue.length > 0 ? S.inputQueue.shift() : S.dir;
    if (dir) S.dir = { x: dir.x, y: dir.y };
    const dx = S.dir.x || 0;
    const dy = S.dir.y || 0;
    if (dx === 0 && dy === 0) return false;

    const head = S.snake[0];
    const cs = S.cellSize || 18;
    const bodySet = new Set();
    for (let i = 1; i < S.snake.length - 1; i++) {
      bodySet.add(`${S.snake[i].x},${S.snake[i].y}`);
    }

    let bestDist = 0;
    for (let k = 4; k >= 1; k--) {
      const tx = head.x + dx * k;
      const ty = head.y + dy * k;
      if (Fn.isCellWalkable && !Fn.isCellWalkable(tx, ty)) continue;
      if (!bodySet.has(`${tx},${ty}`)) {
        bestDist = k;
        break;
      }
    }
    if (bestDist <= 0) return false;

    S.prevSnake = S.snake.map((s) => ({ ...s }));
    for (let step = 1; step <= bestDist; step++) {
      const nx = head.x + dx * step;
      const ny = head.y + dy * step;
      S.snake.unshift({ x: nx, y: ny });
      S.snake.pop();
      if (Array.isArray(S.speedTrail)) {
        S.speedTrail.push({ x: (nx + 0.5) * cs, y: (ny + 0.5) * cs, life: 1, potion: true });
      }
      Fn.spawnParticles((nx + 0.5) * cs, (ny + 0.5) * cs, '#38bdf8', 5, 130, 2.8);
    }

    const newHead = S.snake[0];
    Fn.spawnRing((head.x + 0.5) * cs, (head.y + 0.5) * cs, '#c084fc', 36);
    Fn.spawnRing((newHead.x + 0.5) * cs, (newHead.y + 0.5) * cs, '#38bdf8', 42);

    db.playerDashCdUntil = gNow + cfg.dashCdMs;
    db.playerDashFlashUntil = wNow + 320;
    S.invulnUntil = Math.max(S.invulnUntil || 0, wNow + 300);
    S.lastTickTime = gNow;
    if (window.SnakeAudio.playTurn) window.SnakeAudio.playTurn();
    if (Fn.triggerHealAction) Fn.triggerHealAction('dodge', wNow);
    return true;
  }

  function upgradeDogToInfernum(wNow = getWorldNow()) {
    if (!S.dogBoss || S.dogBoss.isInfernum) return false;
    S.dogBoss.isInfernum = true;
    const w = S.dogBoss.mainWorm;
    const ratio = clamp(w.hp / Math.max(1, w.maxHp), 0.05, 1);
    w.isInfernum = true;
    w.maxHp = 1600;
    w.hp = Math.max(1, Math.round(1600 * ratio));
    w.name = 'DoG · ИНФЕРНУМ';
    w.nextAttackAt = wNow + 500;
    S.flashColor = '#ef4444';
    S.flashAlpha = 0.65;
    S.shakeIntensity = Math.max(S.shakeIntensity || 0, 16);
    if (window.SnakeAudio.playDogSpawn) window.SnakeAudio.playDogSpawn();
    setDogQuote('«ХАОС ИНФЕРНУМА ПРОБУЖДЁН!»', '#fb7185', 3800);
    Fn.showEventToast('🎲 1! БОСС УСИЛЕН ДО ИНФЕРНУМ!', 'DoG получил 1 600 ХП и 4-ю фазу Инфернума!', '#ef4444');
    return true;
  }

  function spawnSecondDog(wNow = getWorldNow()) {
    if (!S.dogBoss || S.dogBoss.secondWorm) {
      if (S.dogBoss && S.dogBoss.mainWorm) {
        S.dogBoss.enrageUntil = wNow + 10000;
        Fn.showEventToast('🎲 1! БЕЗУМИЕ КОСМОСА!', 'Оба Дога ускорены на 10 с!', '#ef4444');
        return true;
      }
      return false;
    }
    const arena = getArenaRect();
    const w2 = createDogWorm({
      id: 'dog_second',
      name: 'Тень Пожирателя',
      isSecond: true,
      isInfernum: true,
      phase: 2,
      mode: 'p2_cycle',
      segCount: 42,
      segDist: 18.5,
      maxHp: 950,
      x: arena.cx + 160,
      y: arena.y1 + 35,
      angle: -Math.PI / 2,
      wNow,
    });
    w2.glowMode = 'purple';
    S.dogBoss.secondWorm = w2;
    S.flashColor = '#e11d48';
    S.flashAlpha = 0.72;
    S.shakeIntensity = Math.max(S.shakeIntensity || 0, 18);
    if (window.SnakeAudio.playDogRiftOpen) window.SnakeAudio.playDogRiftOpen();
    Fn.spawnRing(arena.cx, arena.cy, '#f43f5e', 130);
    setDogQuote('«НЕДУРНО, НО СДВОЕННОЙ МОЩИ ТЫ НЕ ПЕРЕЖИВЁШЬ!»', '#f43f5e', 4200);
    Fn.showEventToast('🎲 1! ПОЯВИЛСЯ ВТОРОЙ ДОГ!', 'На Аду единица призывает второго Червя Инфернума!', '#ef4444');
    return true;
  }

  function healDogPlayer(amt) {
    if (!S.dogBoss || S.dogBoss.defeated) return 0;
    if (Fn.healPlayerHp) return Fn.healPlayerHp(amt);
    return 0;
  }

  function beginWormPortalExit(w, rx, ry, ang, wNow, dashSpd, isPortalRam = true) {
    if (!w || !Array.isArray(w.segments) || w.segments.length === 0) return;
    w.portalEnter = null;
    w.portalExit = { x: rx, y: ry, angle: ang, until: wNow + 1850 };
    w.angle = ang;
    w.vx = Math.cos(ang) * dashSpd;
    w.vy = Math.sin(ang) * dashSpd;
    w.isIntangible = false;
    if (isPortalRam) w.isPortalRamUntil = wNow + 780;
    for (let i = 0; i < w.segments.length; i++) {
      w.segments[i].x = rx - Math.cos(ang) * w.segDist * i;
      w.segments[i].y = ry - Math.sin(ang) * w.segDist * i;
      w.segments[i].angle = ang;
      w.segments[i].inPortal = false;
      w.segments[i].emerged = i === 0;
    }
  }

  function beginWormPortalEnter(w, rf) {
    if (!w || !rf || !Array.isArray(w.segments)) return;
    w.portalExit = null;
    w.portalEnter = { x: rf.x, y: rf.y, angle: rf.angle || w.angle, reached: false };
    for (let i = 0; i < w.segments.length; i++) {
      w.segments[i].inPortal = false;
      w.segments[i].emerged = true;
    }
  }

  function stepWormPortalMasks(w, wNow) {
    if (!w || !Array.isArray(w.segments)) return false;
    const segs = w.segments;
    if (w.portalExit) {
      const pe = w.portalExit;
      const dx = Math.cos(pe.angle);
      const dy = Math.sin(pe.angle);
      let allEmerged = true;
      for (let i = 0; i < segs.length; i++) {
        if (!segs[i].emerged) {
          const dot = (segs[i].x - pe.x) * dx + (segs[i].y - pe.y) * dy;
          if (dot >= -6 || wNow >= pe.until) {
            segs[i].emerged = true;
          } else {
            allEmerged = false;
          }
        }
      }
      if (allEmerged || wNow >= pe.until) {
        w.portalExit = null;
      }
    }
    if (w.portalEnter) {
      const pin = w.portalEnter;
      const dx = Math.cos(pin.angle);
      const dy = Math.sin(pin.angle);
      let allEntered = true;
      for (let i = 0; i < segs.length; i++) {
        if (!segs[i].inPortal) {
          const dot = (segs[i].x - pin.x) * dx + (segs[i].y - pin.y) * dy;
          if (pin.reached && dot >= 4) {
            segs[i].inPortal = true;
          } else {
            allEntered = false;
          }
        }
      }
      return allEntered;
    }
    return false;
  }

  function bringWormOntoArena(w, arena) {
    if (!w || !Array.isArray(w.segments) || w.segments.length === 0) return;
    w.portalEnter = null;
    w.portalExit = null;
    w.isIntangible = false;
    w.transitionInvuln = false;
    const segs = w.segments;
    const pad = 42;
    const minX = arena.x0 + pad;
    const maxX = arena.x1 - pad;
    const minY = arena.y0 + pad;
    const maxY = arena.y1 - pad;
    const head = segs[0];
    const outCount = segs.filter((s) => s.x < minX || s.x > maxX || s.y < minY || s.y > maxY).length;
    const wasHidden = Boolean(
      w.mode === 'transition' && w.transitionStage !== 'enter_portal' ||
      (w.mode === 'p3_portal' && w.ramPhase === 'portal_wait') ||
      (w.mode === 'p4_hop' && (w.ramPhase === 'hop_wait' || w.ramPhase === 'hop_hidden'))
    );

    if (wasHidden || outCount > segs.length * 0.35 || head.x < minX || head.x > maxX || head.y < minY || head.y > maxY) {
      // Красиво выкладываем червя волной по центру видимой Синей арены, чтобы весь распад был на экране!
      const cx = arena.cx;
      const cy = arena.cy;
      const dir = (w.isSecond ? -1 : 1);
      const ampX = Math.min(arena.w * 0.34, 155);
      const ampY = Math.min(arena.h * 0.30, 125);
      for (let i = 0; i < segs.length; i++) {
        const t = i / Math.max(1, segs.length - 1);
        const sx = clamp(cx + Math.sin(t * Math.PI * 2.1) * ampX * dir, minX, maxX);
        const sy = clamp(cy - ampY * 0.7 + t * ampY * 1.45, minY, maxY);
        segs[i].x = sx;
        segs[i].y = sy;
        segs[i].dead = false;
        segs[i].inPortal = false;
        segs[i].emerged = true;
      }
      for (let i = 0; i < segs.length; i++) {
        const nxt = segs[Math.min(segs.length - 1, i + 1)];
        const prv = segs[Math.max(0, i - 1)];
        segs[i].angle = i === 0 ? Math.atan2(segs[0].y - nxt.y, segs[0].x - nxt.x) : Math.atan2(prv.y - segs[i].y, prv.x - segs[i].x);
      }
      w.angle = segs[0].angle;
    } else {
      for (let i = 0; i < segs.length; i++) {
        segs[i].x = clamp(segs[i].x, minX, maxX);
        segs[i].y = clamp(segs[i].y, minY, maxY);
        segs[i].dead = false;
        segs[i].inPortal = false;
        segs[i].emerged = true;
      }
    }
    w.vx = Math.cos(w.angle) * 28;
    w.vy = Math.sin(w.angle) * 28;
  }

  function onDogArmorMelted(worm, gNow, hitX, hitY) {
    if (!worm || !S.dogBoss) return;
    const wasActive = gNow < (worm.armorMeltUntil || 0);
    worm.armorMeltUntil = gNow + 10000;
    if (!wasActive) {
      Fn.spawnRing(hitX, hitY, '#fb923c', 64);
      Fn.showEventToast('🔥 БРОНЯ ДОГА РАСПЛАВЛЕНА!', 'Броня тела пробита + ×2 урона 10 секунд!', '#fb923c');
    }
    if (Math.random() < 0.45) {
      Fn.spawnParticles(hitX, hitY, '#f97316', 5, 130, 2.8);
    }
  }

  function extendWormSegments(w, targetCount, newDist) {
    if (!w || !Array.isArray(w.segments)) return;
    w.segDist = newDist;
    while (w.segments.length < targetCount) {
      const tail = w.segments[w.segments.length - 1];
      w.segments.push({
        x: tail.x - Math.cos(tail.angle || 0) * w.segDist,
        y: tail.y - Math.sin(tail.angle || 0) * w.segDist,
        angle: tail.angle || 0,
        dead: false,
      });
    }
  }

  function startPhaseTransition(w, targetPhase, wNow) {
    const arena = getArenaRect();
    const head = w.segments[0];
    w.mode = 'transition';
    w.transitionTargetPhase = targetPhase;
    w.transitionInvuln = true;
    w.isIntangible = false;
    w.transitionStage = 'enter_portal';
    w.dashTarget = null;
    w.dashEndAt = 0;
    w.dashWarnUntil = 0;
    w.dashShootsProjectiles = false;
    w.glowMode = 'purple';

    if (targetPhase === 2) w.p2Triggered = true;
    if (targetPhase === 3) w.p3Triggered = true;
    if (targetPhase === 4) w.p4Triggered = true;

    const px = clamp(head.x + Math.cos(w.angle) * 90, arena.x0 + 55, arena.x1 - 55);
    const py = clamp(head.y + Math.sin(w.angle) * 90, arena.y0 + 55, arena.y1 - 55);
    const entryRift = {
      x: px,
      y: py,
      targetX: px,
      targetY: py,
      angle: w.angle,
      r: 68,
      startAt: wNow,
      openAt: wNow + 180,
      until: wNow + 2500,
      opened: true,
      kind: 'entry',
      wormId: w.id,
    };
    S.dogBoss.rifts.push(entryRift);
    w.transitionEntryRift = entryRift;
    beginWormPortalEnter(w, entryRift);
    w.stateStartedAt = wNow;
    w.transitionOpenAt = wNow + (targetPhase === 2 ? 1750 : 1250);
    // Переход 1->2 синхронизирован с оригинальным Universal Collapse: ~1.5с постепенный вход -> ~4.6с в портале -> 1.65с зарядка -> дроп на 7.75с!
    const totalTransMs = targetPhase === 2 ? 7750 : targetPhase === 3 ? 3600 : 2700;
    w.transitionWaitUntil = wNow + totalTransMs - (targetPhase === 2 ? 1650 : 1250);
    w.transitionBurstAt = wNow + totalTransMs;

    S.flashColor = targetPhase === 4 ? '#f43f5e' : targetPhase === 3 ? '#e879f9' : '#38bdf8';
    S.flashAlpha = 0.48;
    S.shakeIntensity = Math.max(S.shakeIntensity || 0, 11);
    if (window.SnakeAudio.playDogRiftBuild) window.SnakeAudio.playDogRiftBuild();
    if (window.SnakeAudio.setDogMusicStage) window.SnakeAudio.setDogMusicStage('transition');
    Fn.spawnRing(px, py, S.flashColor, 95);

    if (targetPhase === 2) {
      setDogQuote('"It\'s not over yet, kid!"', '#e879f9', 4500);
      Fn.showEventToast('🌌 ПЕРЕХОД В ФАЗУ 2...', 'Дог скрылся в разломе — приготовься к Universal Collapse!', '#c084fc');
    } else if (targetPhase === 3) {
      S.dogBoss.desperationBannerUntil = wNow + 3600;
      if (window.SnakeAudio.playDogSpawn) window.SnakeAudio.playDogSpawn();
      setDogQuote('"A GOD DOES NOT FEAR DEATH!"', '#f43f5e', 4200);
      Fn.showEventToast('🔥 ФАЗА 3 · A GOD DOES NOT FEAR DEATH!', 'Портальные вылеты со стреляющими таранами!', '#ef4444');
    } else if (targetPhase === 4) {
      if (window.SnakeAudio.playDogSpawn) window.SnakeAudio.playDogSpawn();
      setDogQuote('"I WILL NOT BE DESTROYED!"', '#fb7185', 4200);
      Fn.showEventToast('⚡ ФАЗА 4 (ИНФЕРНУМ) · ШТОРМ ПОРТАЛОВ!', 'Следи за прицелом порталов и делай рывок!', '#f43f5e');
    }
  }

  function enterPhaseMode(w, phaseNum, wNow) {
    w.phase = phaseNum;
    w.isIntangible = false;
    w.dashTarget = null;
    w.dashTargetPt = null;
    w.dashWarnUntil = 0;
    w.dashEndAt = 0;
    w.dashShootsProjectiles = false;
    w.stepIdx = 0;

    if (phaseNum === 1) {
      w.mode = 'p1_cycle';
      w.glowMode = 'cyan';
      w.ramPhase = 'approach';
      w.cycleRepeatLeft = w.isInfernum ? 4 : 3;
      w.nextAttackAt = wNow + 350;
    } else if (phaseNum === 2) {
      extendWormSegments(w, 48, 19.5);
      w.mode = 'p2_cycle';
      w.glowMode = 'purple';
      w.ramPhase = 'overshoot';
      w.ramUntil = wNow + 360;
      w.cycleRepeatLeft = 2; // 2 полных круга по 4-5 агрессивных таранов перед сеткой!
      w.nextAttackAt = wNow + 120;
    } else if (phaseNum === 3) {
      extendWormSegments(w, 48, 19.5);
      w.mode = 'p3_portal';
      w.glowMode = 'dual';
      w.ramPhase = 'overshoot';
      w.ramUntil = wNow + 320;
      w.cycleRepeatLeft = w.isInfernum ? 4 : 3;
      w.dashShootsProjectiles = true;
      w.nextDashProjAt = wNow + 140;
      w.nextAttackAt = wNow + 140;
    } else if (phaseNum === 4) {
      extendWormSegments(w, 48, 19.5);
      w.mode = 'p4_hop';
      w.glowMode = 'dual';
      // Сразу переводим в фазу «влетел в портал -> исчез -> появился новый портал с направлением -> вылет»
      w.ramPhase = 'hop_hidden';
      w.isIntangible = true;
      w.hopCount = 0;
      w.ramUntil = wNow + 250;
    }
  }

  function damageDogWorm(worm, rawDmg, isCrit = false, opts = {}) {
    if (!S.dogBoss || !worm || worm.hp <= 0 || S.dogBoss.defeated) return 0;
    const gNow = getGameNow();
    const wNow = getWorldNow();
    const cfg = getDogConfig();

    const head = worm.segments && worm.segments[0];
    const hx = opts.hitX !== undefined ? opts.hitX : (head ? head.x : getArenaRect().cx);
    const hy = opts.hitY !== undefined ? opts.hitY : (head ? head.y : getArenaRect().cy);

    if (worm.transitionInvuln) {
      if (Fn.spawnDamagePopup) Fn.spawnDamagePopup(hx, hy - 10, '⚡ РАЗЛОМ', '#94a3b8', false);
      return 0;
    }

    const hitZone = opts.hitZone || 'body';

    if (wNow < (worm.bodyInvulnUntil || 0) && hitZone !== 'head' && hitZone !== 'aoe') {
      if (Fn.spawnDamagePopup) Fn.spawnDamagePopup(hx, hy - 10, '🛡 БРОНЯ', '#38bdf8', false);
      Fn.spawnParticles(hx, hy, '#38bdf8', 4, 90, 2.2);
      return 0;
    }

    const isMelted = gNow < (worm.armorMeltUntil || 0);
    const d6Buff = S.artRun && gNow < (S.artRun.dogDamageBuffUntil || 0) ? (S.artRun.dogDamageMult || 1.5) : 1;

    let zoneMult = 1;
    if (hitZone === 'head') zoneMult = 1.15;
    else if (hitZone === 'tail') zoneMult = 1.0;
    else if (hitZone === 'aoe') zoneMult = 1.0;
    else zoneMult = isMelted ? 0.9 : cfg.bodyArmorMult;

    const dmg = Math.max(1, Math.round(rawDmg * zoneMult * (isMelted ? 2 : 1) * d6Buff));

    worm.hp = Math.max(0, worm.hp - dmg);
    worm.combatHitAt = gNow;

    if (Fn.spawnDamagePopup) {
      const isWeak = hitZone === 'head' || hitZone === 'tail';
      const prefix = isCrit ? '💥 КРИТ ' : isMelted ? '🔥 ' : hitZone === 'body' && !isMelted ? '🛡 ' : '';
      const clr = isCrit ? '#fde047' : isMelted ? '#fb923c' : isWeak ? '#f0abfc' : '#94a3b8';
      Fn.spawnDamagePopup(hx, hy - 14, `${prefix}-${dmg}`, clr, isCrit || isMelted);
    }
    Fn.spawnParticles(hx, hy, isMelted ? '#fb923c' : hitZone === 'body' ? '#64748b' : '#c084fc', isCrit ? 14 : 7, 165, 3);

    if (worm.hp > 0) {
      const frac = worm.hp / Math.max(1, worm.maxHp);
      const isInf = Boolean(worm.isInfernum || S.dogBoss.isInfernum);
      if (isInf && frac <= 0.16 && !worm.p4Triggered) {
        startPhaseTransition(worm, 4, wNow);
      } else if (frac <= 0.30 && !worm.p3Triggered) {
        startPhaseTransition(worm, 3, wNow);
      } else if (frac <= 0.65 && !worm.p2Triggered) {
        startPhaseTransition(worm, 2, wNow);
      }
    }

    if (worm.hp <= 0) {
      worm.dissolveIndex = Math.max(0, (worm.segments ? worm.segments.length : 1) - 1);
      worm.nextDissolveAt = wNow;
      Fn.spawnRing(hx, hy, '#fde047', 120);
      Fn.spawnParticles(hx, hy, '#c084fc', 36, 260, 4.4);
      Fn.spawnParticles(hx, hy, '#38bdf8', 28, 230, 4);
      if (window.SnakeAudio.playExplosion) window.SnakeAudio.playExplosion(true);

      const alive = getLiveDogWorms();
      if (alive.length === 0) {
        triggerDogVictory(wNow);
      } else {
        Fn.showEventToast('💀 ОДИН ЧЕРВЬ ПОВЕРЖЕН!', 'Добивай оставшегося Пожирателя Богов!', '#facc15');
      }
    }
    return dmg;
  }

  function onDogParried(opts = {}) {
    if (!S.dogBoss || S.dogBoss.defeated) return;
    const wNow = getWorldNow();
    const targetWorm = opts.dogWorm && opts.dogWorm.hp > 0 ? opts.dogWorm : getLiveDogWorms()[0];
    if (targetWorm) {
      const pPos = getPlayerPx();
      const head = targetWorm.segments && targetWorm.segments[0];
      if (opts.isDogHead && head) {
        const pushAng = Math.atan2(head.y - pPos.y, head.x - pPos.x);
        targetWorm.vx = Math.cos(pushAng) * 340;
        targetWorm.vy = Math.sin(pushAng) * 340;
        targetWorm.angle = pushAng;
        targetWorm.stunUntil = Math.max(targetWorm.stunUntil || 0, wNow + 850);
        targetWorm.dashEndAt = 0;
        targetWorm.dashWarnUntil = 0;
        targetWorm.dashShootsProjectiles = false;
        head.x += Math.cos(pushAng) * 38;
        head.y += Math.sin(pushAng) * 38;
        updateSegmentsChain(targetWorm);
        Fn.spawnRing(head.x, head.y, '#38bdf8', 95);
      }
      damageDogWorm(targetWorm, 30, false, {
        source: 'parry',
        hitZone: 'head',
        color: '#38bdf8',
        hitX: head ? head.x : pPos.x,
        hitY: head ? head.y : pPos.y,
      });
    }
    const gained = healDogPlayer(10);
    Fn.showEventToast(
      '🥊 ПАРИРОВАНИЕ ДОГА!',
      `Дог отброшен (−30+ HP)${gained > 0 ? ` · +${gained} HP тебе!` : ''}`,
      '#38bdf8'
    );
  }

  function triggerDogVictory(wNow) {
    const db = S.dogBoss;
    if (!db || db.defeated) return;
    db.defeated = true;
    db.defeatStartedAt = wNow;
    db.halfDissolveQuoteShown = false;
    db.projectiles = [];
    db.lasers = [];
    db.rifts = [];
    db.heartDrops = [];
    db.shatteredFragments = [];
    db.godSlayerBurnUntil = 0;

    const arena = getArenaRect();
    if (db.mainWorm) {
      bringWormOntoArena(db.mainWorm, arena);
      db.mainWorm.dissolveIndex = Math.max(0, (db.mainWorm.segments ? db.mainWorm.segments.length : 1) - 1);
      db.mainWorm.nextDissolveAt = wNow + 650;
    }
    if (db.secondWorm) {
      bringWormOntoArena(db.secondWorm, arena);
      db.secondWorm.dissolveIndex = Math.max(0, (db.secondWorm.segments ? db.secondWorm.segments.length : 1) - 1);
      db.secondWorm.nextDissolveAt = wNow + 650;
    }

    S.impactFrameUntil = getGameNow() + 180;
    S.flashColor = '#ffffff';
    S.flashAlpha = 0.72;
    S.shakeIntensity = 20;

    if (window.SnakeAudio.playBossPowerUp) window.SnakeAudio.playBossPowerUp();
    if (window.SnakeAudio.playDogSpawn) window.SnakeAudio.playDogSpawn();
    if (window.SnakeAudio.stopDogMusic) window.SnakeAudio.stopDogMusic(0.95);
    if (Fn.updateMobileControlsVisibility) Fn.updateMobileControlsVisibility();

    const arena2 = getArenaRect();
    Fn.spawnRing(arena2.cx, arena2.cy, '#c084fc', 140);
    Fn.spawnRing(arena2.cx, arena2.cy, '#38bdf8', 95);

    const barQty = 1;
    if (!S.isPractice) {
      if (S.alchemy && S.alchemy.ingredients) {
        S.alchemy.ingredients.cosmilite_bar = (S.alchemy.ingredients.cosmilite_bar || 0) + barQty;
        if (Fn.saveAlchemy) Fn.saveAlchemy();
        if (Fn.updateAlchemyReadyBadge) Fn.updateAlchemyReadyBadge();
      }
      S.runLoot = S.runLoot || {};
      S.runLoot.cosmilite_bar = (S.runLoot.cosmilite_bar || 0) + barQty;
      const dogEddiByDiff = {
        ultra_easy: 15000,
        easy: 20000,
        normal: 25000,
        hard: 35000,
        pain: 45000,
        hell: 65000,
      };
      const dKey = (S.settings && S.settings.difficulty) || 'normal';
      const dogEddiReward = dogEddiByDiff[dKey] || 15000;
      if (S.artifacts) {
        S.artifacts.eddi = (S.artifacts.eddi || 0) + dogEddiReward;
        if (Fn.saveArtifacts) Fn.saveArtifacts();
      }
      S.score = (S.score || 0) + 2500;
      if (Fn.recordStageClear) Fn.recordStageClear('dog', 'Пожиратель Богов');
      if (db.isInfernum || (S.settings && S.settings.difficulty === 'hell')) {
        if (Fn.recordStageClear) Fn.recordStageClear('dog_infernum', 'DoG · Инфернум');
      }
      if (Fn.unlockAchievement) {
        Fn.unlockAchievement('dog_slayer');
        if (db.isInfernum || (S.settings && S.settings.difficulty === 'hell')) {
          Fn.unlockAchievement('dog_infernum');
          if (S.profile) {
            S.profile.specialWill = true;
            if (Fn.saveProfile) Fn.saveProfile();
          }
          Fn.showEventToast('👁️ ОСОБАЯ ВОЛЯ ПОЛУЧЕНА!', 'Теперь можно скрафтить Пасть Бесконечности!', '#e879f9');
        }
      }
    }
    setDogQuote('"A GOD DOES NOT FEAR DEATH!"', '#c084fc', 5500);
    const dKeyToast = (S.settings && S.settings.difficulty) || 'normal';
    const dogEddiToastMap = { ultra_easy: 15000, easy: 20000, normal: 25000, hard: 35000, pain: 45000, hell: 65000 };
    const dogEddiShown = S.isPractice ? 0 : (dogEddiToastMap[dKeyToast] || 15000);
    Fn.showEventToast(
      '🌌 ПОЖИРАТЕЛЬ БОГОВ ПОВЕРЖЕН!',
      `+1 Космолитовый слиток${dogEddiShown ? ` · +${dogEddiShown.toLocaleString('ru-RU')} €$` : ''} · Сейчас появится яблоко победы!`,
      '#fde047'
    );
  }

  function updateSegmentsChain(w) {
    const segs = w.segments;
    if (!segs || segs.length === 0) return;
    const dist = w.segDist || 18.5;
    segs[0].angle = w.angle;
    for (let i = 1; i < segs.length; i++) {
      const prev = segs[i - 1];
      const cur = segs[i];
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const ang = Math.atan2(prev.y - cur.y, prev.x - cur.x);
      cur.x = prev.x + (dx / d) * dist;
      cur.y = prev.y + (dy / d) * dist;
      cur.angle = ang;
    }
  }

  function steerWormToward(w, tx, ty, speed, turnRate, dt) {
    const head = w.segments[0];
    if (!Number.isFinite(head.x) || !Number.isFinite(head.y)) {
      const arena = getArenaRect();
      head.x = arena.cx;
      head.y = arena.y0 - 200;
      w.angle = Math.PI / 2;
    }
    if (!Number.isFinite(tx) || !Number.isFinite(ty)) return;
    const desired = Math.atan2(ty - head.y, tx - head.x);
    const diff = Math.atan2(Math.sin(desired - w.angle), Math.cos(desired - w.angle));
    w.angle += Math.sign(diff) * Math.min(Math.abs(diff), turnRate * dt);
    w.vx = Math.cos(w.angle) * speed;
    w.vy = Math.sin(w.angle) * speed;
    head.x += w.vx * dt;
    head.y += w.vy * dt;
    updateSegmentsChain(w);
  }

  function flyWormLinear(w, dt) {
    const head = w.segments[0];
    head.x += w.vx * dt;
    head.y += w.vy * dt;
    w.angle = Math.atan2(w.vy, w.vx);
    updateSegmentsChain(w);
  }

  function spawnCosmicNeedleFan(x, y, baseAngle, count, speed, spreadRad, color, kind = 'fireball') {
    if (!S.dogBoss) return;
    const wNow = getWorldNow();
    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * spreadRad;
      const a = baseAngle + offset;
      S.dogBoss.projectiles.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: kind === 'fireball' ? 9.5 : 7,
        kind,
        color,
        until: wNow + 4400,
      });
    }
  }

  function spawnFaithCrusherRings(x, y, spdScale, cfg) {
    if (!S.dogBoss) return;
    const wNow = getWorldNow();
    const ring1 = Math.max(8, Math.round(11 * cfg.projCountMult));
    const ring2 = Math.max(6, Math.round(8 * cfg.projCountMult));
    const baseRot = Math.random() * Math.PI * 2;
    for (let i = 0; i < ring1; i++) {
      const a = baseRot + (i / ring1) * Math.PI * 2;
      S.dogBoss.projectiles.push({
        x,
        y,
        vx: Math.cos(a) * 230 * spdScale,
        vy: Math.sin(a) * 230 * spdScale,
        r: 9,
        kind: 'fireball',
        color: '#38bdf8',
        until: wNow + 4600,
      });
    }
    for (let i = 0; i < ring2; i++) {
      const a = baseRot + Math.PI / ring2 + (i / ring2) * Math.PI * 2;
      S.dogBoss.projectiles.push({
        x,
        y,
        vx: Math.cos(a) * 165 * spdScale,
        vy: Math.sin(a) * 165 * spdScale,
        r: 10,
        kind: 'fireball',
        color: '#f472b6',
        until: wNow + 4800,
      });
    }
  }

  // Настоящая полноаренная сетка из лазеров с «кубическими/квадратными» безопасными ячейками (скриншот 1!)
  function spawnLaserCubeGridWave(w, arena, targetPx, cfg, wNow, includeDimDrive = false) {
    const db = S.dogBoss;
    if (!db) return;
    const warnMs = cfg.laserWarnMs;
    const isInf = Boolean(w.isInfernum || db.isInfernum);
    if (window.SnakeAudio.playDogLaserWarn) window.SnakeAudio.playDogLaserWarn();

    const cols = cfg.gridCols;
    const rows = cfg.gridRows;
    const stepX = arena.w / cols;
    const stepY = arena.h / rows;
    // Смещаем сетку случайно, чтобы безопасные «кубики» каждый раз были в новых местах
    const offX = (Math.random() * 0.7 + 0.15) * stepX;
    const offY = (Math.random() * 0.7 + 0.15) * stepY;

    for (let c = 0; c <= cols; c++) {
      const lx = arena.x0 + offX + c * stepX;
      if (lx > arena.x0 + 14 && lx < arena.x1 - 14) {
        db.lasers.push({
          x1: lx, y1: arena.y0 - 20, x2: lx, y2: arena.y1 + 20,
          width: isInf ? 11 : 9,
          color: '#a855f7',
          startAt: wNow,
          warnUntil: wNow + warnMs,
          until: wNow + warnMs + 360,
          soundPlayed: false,
          isBig: true,
        });
      }
    }
    for (let r = 0; r <= rows; r++) {
      const ly = arena.y0 + offY + r * stepY;
      if (ly > arena.y0 + 14 && ly < arena.y1 - 14) {
        db.lasers.push({
          x1: arena.x0 - 20, y1: ly, x2: arena.x1 + 20, y2: ly,
          width: isInf ? 11 : 9,
          color: '#818cf8',
          startAt: wNow,
          warnUntil: wNow + warnMs,
          until: wNow + warnMs + 360,
          soundPlayed: false,
          isBig: true,
        });
      }
    }

    if (includeDimDrive) {
      const head = w.segments[0];
      const ang = Math.atan2(targetPx.y - head.y, targetPx.x - head.x);
      const len = 1100;
      const ddWarn = Math.max(580, warnMs + 120);
      db.lasers.push({
        x1: targetPx.x - Math.cos(ang) * len,
        y1: targetPx.y - Math.sin(ang) * len,
        x2: targetPx.x + Math.cos(ang) * len,
        y2: targetPx.y + Math.sin(ang) * len,
        width: 24,
        color: '#38bdf8',
        startAt: wNow,
        warnUntil: wNow + ddWarn,
        until: wNow + ddWarn + 400,
        soundPlayed: false,
        isBig: true,
        isDimensionalDrive: true,
      });
    }

    // Инфернум: диагональный перекрёстный луч с хорошим временем предупреждения
    if (isInf && Math.random() < 0.65) {
      const diagLen = 1100;
      const dAng = Math.random() < 0.5 ? Math.PI * 0.25 : -Math.PI * 0.25;
      const dWarn = warnMs + 180;
      db.lasers.push({
        x1: arena.cx - Math.cos(dAng) * diagLen,
        y1: arena.cy - Math.sin(dAng) * diagLen,
        x2: arena.cx + Math.cos(dAng) * diagLen,
        y2: arena.cy + Math.sin(dAng) * diagLen,
        width: 12,
        color: '#e879f9',
        startAt: wNow,
        warnUntil: wNow + dWarn,
        until: wNow + dWarn + 360,
        soundPlayed: false,
        isBig: true,
      });
    }
  }

  // Перекрёстные лучи из точек (скриншот 3) для призрачного отхода в Ф1/Ф2
  function spawnGhostCrossLasersAndProjectiles(head, targetPx, cfg, spdScale, wNow, isP2) {
    const db = S.dogBoss;
    if (!db) return;
    // Залп шаров в сторону игрока
    const aim = Math.atan2(targetPx.y - head.y, targetPx.x - head.x);
    const cnt = Math.max(4, Math.round((isP2 ? 6 : 4) * cfg.projCountMult));
    spawnCosmicNeedleFan(head.x, head.y, aim, cnt, (isP2 ? 295 : 265) * spdScale, isP2 ? 1.15 : 0.9, isP2 ? '#e879f9' : '#38bdf8', 'fireball');

    // Плюс веер тонких бирюзовых лучей из точки перед боссом (как на скриншоте 3!)
    const rayCount = isP2 ? 6 : 4;
    const baseA = aim + (Math.random() - 0.5) * 0.5;
    const warnMs = Math.max(750, cfg.laserWarnMs + 80);
    if (window.SnakeAudio.playDogLaserWarn) window.SnakeAudio.playDogLaserWarn();
    for (let i = 0; i < rayCount; i++) {
      const a = baseA + (i / rayCount) * Math.PI;
      const len = 1000;
      db.lasers.push({
        x1: head.x - Math.cos(a) * len,
        y1: head.y - Math.sin(a) * len,
        x2: head.x + Math.cos(a) * len,
        y2: head.y + Math.sin(a) * len,
        width: 8,
        color: '#38bdf8',
        startAt: wNow,
        warnUntil: wNow + warnMs,
        until: wNow + warnMs + 280,
        soundPlayed: false,
        isBig: false,
      });
    }
  }

  function getHpSpeedMultiplier(w) {
    const frac = w.hp / Math.max(1, w.maxHp);
    let bonus = 1.0;
    if (frac <= 0.92) bonus += 0.04;
    if (frac <= 0.80) bonus += 0.05;
    if (frac <= 0.65) bonus += 0.07;
    if (frac <= 0.30) bonus += 0.08;
    if (frac <= 0.16) bonus += 0.07;
    return bonus;
  }

  function getDashProfile(w, stepKind, spdScale) {
    const isInf = Boolean(w.isInfernum || (S.dogBoss && S.dogBoss.isInfernum));
    const missingFrac = isInf ? 1 - clamp((w.hp || 1) / Math.max(1, w.maxHp || 1600), 0, 1) : 0;
    const infDashBoost = 1 + missingFrac * 0.24;
    const infCyclePace = 1 - missingFrac * 0.35;
    const applyInf = (p) => {
      if (!isInf) return p;
      p.dashSpd *= infDashBoost;
      p.cruiseSpd *= 1 + missingFrac * 0.16;
      p.warnMs = Math.max(170, Math.round(p.warnMs * infCyclePace));
      p.overshootMs = Math.max(180, Math.round(p.overshootMs * infCyclePace));
      p.loopMs = Math.max(140, Math.round(p.loopMs * infCyclePace));
      return p;
    };
    if (stepKind === 'speed_dash') {
      return applyInf({
        minStartDist: 170,
        cruiseSpd: 530 * spdScale,
        dashSpd: (isInf ? 920 : 850) * spdScale,
        warnMs: isInf ? 240 : 280,
        maxDashMs: 650,
        overshootMs: 420, // Отлетает далеко после скоростного рывка
        loopMs: 260,
        glow: 'purple',
        shootDuringDash: false,
      });
    }
    if (stepKind === 'far_lunge') {
      return applyInf({
        minStartDist: 255, // Набирает дистанцию издалека
        cruiseSpd: 520 * spdScale,
        dashSpd: (isInf ? 960 : 890) * spdScale,
        warnMs: isInf ? 250 : 300,
        maxDashMs: 700,
        overshootMs: 360,
        loopMs: 280,
        glow: 'purple',
        shootDuringDash: false,
      });
    }
    if (stepKind === 'shoot_ram') {
      return applyInf({
        minStartDist: 175,
        cruiseSpd: 495 * spdScale,
        dashSpd: (isInf ? 810 : 740) * spdScale,
        warnMs: isInf ? 270 : 320,
        maxDashMs: 640,
        overshootMs: 340,
        loopMs: 290,
        glow: 'dual',
        shootDuringDash: true,
      });
    }
    // Ф1 vs Ф2 базовый таран: Ф1 быстрая но читаемая, Ф2 заметно злее и резче
    const p1 = w.phase === 1;
    return applyInf({
      minStartDist: p1 ? 165 : 185,
      cruiseSpd: (p1 ? 445 : 515) * spdScale,
      dashSpd: (p1 ? (isInf ? 710 : 650) : (isInf ? 820 : 750)) * spdScale,
      warnMs: p1 ? (isInf ? 330 : 380) : (isInf ? 240 : 280),
      maxDashMs: 640,
      overshootMs: p1 ? 300 : 360, // После тарана всегда пролетает дальше, а не трётся рядом!
      loopMs: p1 ? 330 : 250,
      glow: p1 ? 'cyan' : 'purple',
      shootDuringDash: false,
    });
  }

  function advanceDashStep(w, dt, wNow, targetPx, cfg, spdScale, profile, onCycleDone) {
    const head = w.segments[0];
    const distToPlayer = Math.hypot(targetPx.x - head.x, targetPx.y - head.y);
    w.glowMode = profile.glow;

    if (w.ramPhase === 'warn' && w.dashTarget) {
      if (wNow < w.dashWarnUntil) {
        if (w.dashWarnUntil - wNow > 90) {
          w.dashTarget = { x: targetPx.x, y: targetPx.y };
        }
        const a = Math.atan2(w.dashTarget.y - head.y, w.dashTarget.x - head.x);
        steerWormToward(w, head.x + Math.cos(a) * 160, head.y + Math.sin(a) * 160, 290 * spdScale, 13.0 * spdScale, dt);
        return;
      }
      const a = Math.atan2(w.dashTarget.y - head.y, w.dashTarget.x - head.x);
      w.dashTargetPt = { x: w.dashTarget.x, y: w.dashTarget.y };
      w.dashTarget = null;
      w.vx = Math.cos(a) * profile.dashSpd;
      w.vy = Math.sin(a) * profile.dashSpd;
      w.angle = a;
      w.ramPhase = 'dash';
      w.dashEndAt = wNow + profile.maxDashMs;
      w.dashShootsProjectiles = Boolean(profile.shootDuringDash);
      w.nextDashProjAt = wNow + 85;
      if (window.SnakeAudio.playDogAttack) window.SnakeAudio.playDogAttack();
      flyWormLinear(w, dt);
      return;
    }

    if (w.ramPhase === 'dash') {
      flyWormLinear(w, dt);
      if (w.dashShootsProjectiles && wNow >= w.nextDashProjAt) {
        w.nextDashProjAt = wNow + (w.isInfernum ? 120 : 150);
        spawnCosmicNeedleFan(head.x, head.y, w.angle + Math.PI * 0.48, 1, 225 * spdScale, 0, '#38bdf8', 'fireball');
        spawnCosmicNeedleFan(head.x, head.y, w.angle - Math.PI * 0.48, 1, 225 * spdScale, 0, '#f472b6', 'fireball');
      }
      const passed = w.dashTargetPt && (
        (head.x - w.dashTargetPt.x) * Math.cos(w.angle) +
        (head.y - w.dashTargetPt.y) * Math.sin(w.angle) > 45
      );
      if ((passed && wNow > w.dashWarnUntil + 120) || wNow >= w.dashEndAt) {
        w.dashShootsProjectiles = false;
        if (w.isInfernum && !w.chainDashDone && (w.mode === 'p1_cycle' || w.mode === 'p2_cycle')) {
          w.chainDashDone = true;
          w.ramPhase = 'overshoot';
          w.ramUntil = wNow + Math.round(profile.overshootMs * 0.78);
        } else {
          w.chainDashDone = false;
          w.ramPhase = 'overshoot';
          w.ramUntil = wNow + profile.overshootMs;
        }
        w.loopDir = Math.random() < 0.5 ? 1 : -1;
      }
      return;
    }

    if (w.ramPhase === 'overshoot') {
      // Отлетает дальше от игрока по прямой/плавной дуге, набирая дистанцию и скорость!
      w.angle += w.loopDir * 0.9 * dt;
      const spd = profile.cruiseSpd * 1.25;
      w.vx = Math.cos(w.angle) * spd;
      w.vy = Math.sin(w.angle) * spd;
      flyWormLinear(w, dt);
      if (wNow >= w.ramUntil) {
        w.ramPhase = 'loop';
        w.ramUntil = wNow + profile.loopMs;
      }
      return;
    }

    if (w.ramPhase === 'loop') {
      // Быстрый широкий разворот на дистанции (~260+ px)
      const awayAng = Math.atan2(head.y - targetPx.y, head.x - targetPx.x);
      const flankAng = awayAng + w.loopDir * 0.95;
      const rad = Math.max(265, profile.minStartDist + 65);
      steerWormToward(w, targetPx.x + Math.cos(flankAng) * rad, targetPx.y + Math.sin(flankAng) * rad, profile.cruiseSpd * 1.05, 6.2 * spdScale, dt);
      if (wNow >= w.ramUntil) {
        if (w.chainDashDone) {
          w.ramPhase = 'warn';
          w.dashTarget = { x: targetPx.x, y: targetPx.y };
          w.dashWarnUntil = wNow + Math.max(330, profile.warnMs + 90);
        } else {
          onCycleDone();
        }
      }
      return;
    }

    // 'approach' — если слишком близко (< minStartDist), стремительно отлетает прочь на дистанцию разбега, чтобы не держаться рядом с игроком!
    if (distToPlayer < profile.minStartDist) {
      const awayAng = Math.atan2(head.y - targetPx.y, head.x - targetPx.x);
      const outAng = awayAng + w.loopDir * 0.45;
      const outDist = profile.minStartDist + 95;
      steerWormToward(w, targetPx.x + Math.cos(outAng) * outDist, targetPx.y + Math.sin(outAng) * outDist, profile.cruiseSpd * 1.15, 7.0 * spdScale, dt);
      return;
    }

    steerWormToward(w, targetPx.x, targetPx.y, profile.cruiseSpd, 6.6 * spdScale, dt);
    if (wNow >= w.nextAttackAt && distToPlayer >= profile.minStartDist) {
      w.ramPhase = 'warn';
      w.dashTarget = { x: targetPx.x, y: targetPx.y };
      w.dashWarnUntil = wNow + profile.warnMs;
      if (window.SnakeAudio.playDogLaserWarn) window.SnakeAudio.playDogLaserWarn();
    }
  }

  function updateWormAI(w, dt, wNow, targetPx, cfg) {
    const db = S.dogBoss;
    const arena = getArenaRect();
    const head = w.segments[0];
    const rageMult = wNow < db.enrageUntil ? 1.22 : 1.0;
    const spdScale = cfg.speedMult * getHpSpeedMultiplier(w) * rageMult;

    if (wNow < (w.stunUntil || 0)) {
      w.vx *= Math.pow(0.2, dt);
      w.vy *= Math.pow(0.2, dt);
      flyWormLinear(w, dt);
      return;
    }

    // ===== 0. ПЕРЕХОД МЕЖДУ ФАЗАМИ ЧЕРЕЗ ПОРТАЛ (5 СЕК ОЖИДАНИЯ + МУЗЫКА) =====
    if (w.mode === 'transition') {
      const rf = w.transitionEntryRift;
      if (w.transitionStage === 'enter_portal') {
        if (rf && w.portalEnter) {
          if (!w.portalEnter.reached) {
            steerWormToward(w, rf.x, rf.y, 760 * spdScale, 10.5, dt);
            if (Math.hypot(head.x - rf.x, head.y - rf.y) <= 24) {
              w.portalEnter.reached = true;
              w.portalEnter.angle = w.angle;
              rf.angle = w.angle;
            }
          } else {
            const enterSpd = 880 * spdScale;
            w.angle = w.portalEnter.angle;
            w.vx = Math.cos(w.angle) * enterSpd;
            w.vy = Math.sin(w.angle) * enterSpd;
            flyWormLinear(w, dt);
          }
          const allEntered = stepWormPortalMasks(w, wNow);
          if (allEntered || wNow >= w.transitionOpenAt) {
            w.transitionStage = 'portal_hidden';
            w.isIntangible = true;
            w.portalEnter = null;
          }
        } else {
          w.transitionStage = 'portal_hidden';
          w.isIntangible = true;
        }
        return;
      }

      if (w.transitionStage === 'portal_hidden') {
        w.isIntangible = true;
        if (wNow >= w.transitionWaitUntil) {
          w.transitionStage = 'charging_vortex';
          const ang = Math.random() * Math.PI * 2;
          const dist = 235;
          const rx = clamp(targetPx.x + Math.cos(ang) * dist, arena.x0 + 50, arena.x1 - 50);
          const ry = clamp(targetPx.y + Math.sin(ang) * dist, arena.y0 + 50, arena.y1 - 50);
          const openAt = Math.max(wNow + 900, w.transitionBurstAt || (wNow + 1200));
          const vRift = {
            x: rx,
            y: ry,
            targetX: targetPx.x,
            targetY: targetPx.y,
            angle: Math.atan2(targetPx.y - ry, targetPx.x - rx),
            r: 74,
            startAt: wNow,
            openAt,
            until: openAt + 1850,
            wormId: w.id,
            opened: false,
            kind: 'vortex',
          };
          db.rifts.push(vRift);
          w.pendingRift = vRift;
          if (window.SnakeAudio.playDogRiftBuild) window.SnakeAudio.playDogRiftBuild();
        }
        return;
      }

      if (w.transitionStage === 'charging_vortex') {
        const vrf = w.pendingRift;
        if (vrf && vrf.openAt - wNow > 240) {
          vrf.angle = Math.atan2(targetPx.y - vrf.y, targetPx.x - vrf.x);
        }
        if (vrf && wNow >= vrf.openAt && !vrf.opened) {
          vrf.opened = true;
          const ang = vrf.angle;
          const dashSpd = 780 * spdScale;
          w.transitionInvuln = false;
          w.bodyInvulnUntil = wNow + 2400;
          w.pendingRift = null;
          w.transitionEntryRift = null;

          S.flashColor = w.transitionTargetPhase === 4 ? '#f43f5e' : '#c084fc';
          S.flashAlpha = 0.68;
          S.shakeIntensity = Math.max(S.shakeIntensity || 0, 15);
          db.bgFlashPower = 1.0;
          if (window.SnakeAudio.playDogRiftOpen) window.SnakeAudio.playDogRiftOpen();
          if (window.SnakeAudio.setDogMusicStage) {
            window.SnakeAudio.setDogMusicStage(`phase${w.transitionTargetPhase}`);
          }
          Fn.spawnRing(vrf.x, vrf.y, '#c084fc', 120);
          spawnFaithCrusherRings(vrf.x, vrf.y, spdScale, cfg);

          enterPhaseMode(w, w.transitionTargetPhase, wNow);
          beginWormPortalExit(w, vrf.x, vrf.y, ang, wNow, dashSpd, true);
          w.dashEndAt = wNow + 520;
        }
        return;
      }
    }

    // ===== 1. ФАЗА 1 (100% -> 65%): быстрые читаемые тараны + отход в невидимость со снарядами/лучами =====
    if (w.mode === 'p1_cycle') {
      if (w.ramPhase === 'retreat_ghost') {
        w.isIntangible = true;
        w.glowMode = 'cyan';
        const awayAng = Math.atan2(head.y - targetPx.y, head.x - targetPx.x);
        const orbitAng = awayAng + w.loopDir * 0.65;
        steerWormToward(w, targetPx.x + Math.cos(orbitAng) * 305, targetPx.y + Math.sin(orbitAng) * 305, 395 * spdScale, 5.5 * spdScale, dt);

        if (w.ghostShotsLeft > 0 && wNow >= w.nextGhostShotAt) {
          w.ghostShotsLeft--;
          w.nextGhostShotAt = wNow + 950;
          spawnGhostCrossLasersAndProjectiles(head, targetPx, cfg, spdScale, wNow, false);
          Fn.spawnRing(head.x, head.y, '#38bdf8', 54);
          if (window.SnakeAudio.playDogAttack) window.SnakeAudio.playDogAttack();
        }
        if (wNow >= w.ramUntil) {
          w.isIntangible = false;
          w.ramPhase = 'approach';
          w.cycleRepeatLeft = w.isInfernum ? 4 : 3;
          w.nextAttackAt = wNow + 180;
        }
        return;
      }

      w.isIntangible = false;
      const prof = getDashProfile(w, 'normal_ram', spdScale);
      advanceDashStep(w, dt, wNow, targetPx, cfg, spdScale, prof, () => {
        w.cycleRepeatLeft--;
        if (w.cycleRepeatLeft <= 0) {
          w.ramPhase = 'retreat_ghost';
          w.isIntangible = true;
          w.ramUntil = wNow + 2500;
          w.ghostShotsLeft = 2;
          w.nextGhostShotAt = wNow + 320;
          Fn.spawnRing(head.x, head.y, '#38bdf8', 64);
        } else {
          w.ramPhase = 'approach';
          w.nextAttackAt = wNow + 100;
        }
      });
      return;
    }

    // ===== 2. ФАЗА 2 (65% -> 30%): 5+ агрессивных неожиданных таранов издалека + отлёт + сетка кубиков лазеров =====
    if (w.mode === 'p2_cycle') {
      if (w.ramPhase === 'laser_squares') {
        w.isIntangible = true;
        w.glowMode = 'dual';
        w.orbitAngle += dt * 2.1 * spdScale * w.orbitDir;
        const ox = arena.cx + Math.cos(w.orbitAngle) * Math.min(arena.w * 0.45, 290);
        const oy = arena.cy + Math.sin(w.orbitAngle) * Math.min(arena.h * 0.45, 260);
        steerWormToward(w, ox, oy, 480 * spdScale, 6.2 * spdScale, dt);

        if (w.laserWaveIndex < w.laserWavesTotal && wNow >= w.nextLaserWaveAt) {
          w.laserWaveIndex++;
          w.nextLaserWaveAt = wNow + (w.isInfernum ? 980 : 1140);
          spawnLaserCubeGridWave(w, arena, targetPx, cfg, wNow, Boolean(w.isInfernum));
          // В Ф2 полупрозрачная атака также выпускает веер снарядов как на скриншоте 3!
          if (w.laserWaveIndex === 1) {
            spawnGhostCrossLasersAndProjectiles(head, targetPx, cfg, spdScale, wNow, true);
          }
        }
        if (wNow >= w.ramUntil) {
          w.isIntangible = false;
          w.ramPhase = 'approach';
          w.stepIdx = 0;
          w.cycleRepeatLeft = 2;
          w.nextAttackAt = wNow + 140;
        }
        return;
      }

      w.isIntangible = false;
      const p2Pattern = ['normal_ram', 'speed_dash', 'far_lunge', 'speed_dash', 'far_lunge'];
      const stepKind = p2Pattern[w.stepIdx % p2Pattern.length];
      const prof = getDashProfile(w, stepKind, spdScale);
      advanceDashStep(w, dt, wNow, targetPx, cfg, spdScale, prof, () => {
        w.stepIdx++;
        if (w.stepIdx >= p2Pattern.length) {
          w.stepIdx = 0;
          w.cycleRepeatLeft--;
          if (w.cycleRepeatLeft <= 0) {
            w.ramPhase = 'laser_squares';
            w.isIntangible = true;
            w.laserWavesTotal = w.isInfernum ? 2 : 2;
            w.laserWaveIndex = 0;
            w.nextLaserWaveAt = wNow + 250;
            w.ramUntil = wNow + 420 + w.laserWavesTotal * (w.isInfernum ? 980 : 1140) + cfg.laserWarnMs;
            Fn.spawnRing(head.x, head.y, '#e879f9', 76);
            return;
          }
        }
        w.ramPhase = 'approach';
        w.nextAttackAt = wNow + 80;
      });
      return;
    }

    // ===== 3. ФАЗА 3 (30% -> 0% / 16% Инфернум): влёт в портал -> вылет из случайного портала со снарядами и стреляющим тараном =====
    if (w.mode === 'p3_portal') {
      if (w.ramPhase === 'portal_enter') {
        const rf = w.pendingRift;
        let allEntered = false;
        if (rf && w.portalEnter) {
          if (!w.portalEnter.reached) {
            steerWormToward(w, rf.x, rf.y, 760 * spdScale, 10.5, dt);
            if (Math.hypot(head.x - rf.x, head.y - rf.y) <= 24) {
              w.portalEnter.reached = true;
              w.portalEnter.angle = w.angle;
              rf.angle = w.angle;
            }
          } else {
            const enterSpd = 880 * spdScale;
            w.angle = w.portalEnter.angle;
            w.vx = Math.cos(w.angle) * enterSpd;
            w.vy = Math.sin(w.angle) * enterSpd;
            flyWormLinear(w, dt);
          }
          allEntered = stepWormPortalMasks(w, wNow);
        }
        if (allEntered || wNow >= w.ramUntil) {
          w.isIntangible = true;
          w.portalEnter = null;
          const ang = Math.random() * Math.PI * 2;
          const dist = 215 + Math.random() * 65;
          const rx = clamp(targetPx.x + Math.cos(ang) * dist, arena.x0 + 48, arena.x1 - 48);
          const ry = clamp(targetPx.y + Math.sin(ang) * dist, arena.y0 + 48, arena.y1 - 48);
          const openAt = wNow + (w.isInfernum ? 650 : 750);
          const exitRift = {
            x: rx,
            y: ry,
            targetX: targetPx.x,
            targetY: targetPx.y,
            angle: Math.atan2(targetPx.y - ry, targetPx.x - rx),
            r: 72,
            startAt: wNow,
            openAt,
            until: openAt + 1750,
            wormId: w.id,
            opened: false,
            kind: 'vortex',
          };
          db.rifts.push(exitRift);
          w.exitRift = exitRift;
          w.pendingRift = null;
          w.ramPhase = 'portal_wait';
          w.ramUntil = openAt;
          if (window.SnakeAudio.playDogRiftBuild) window.SnakeAudio.playDogRiftBuild();
        }
        return;
      }

      if (w.ramPhase === 'portal_wait') {
        w.isIntangible = true;
        if (w.exitRift && !w.exitRift.opened) {
          if (w.exitRift.openAt - wNow > 120) {
            w.exitRift.angle = Math.atan2(targetPx.y - w.exitRift.y, targetPx.x - w.exitRift.x);
          }
          if (wNow >= w.exitRift.openAt) {
            const rf = w.exitRift;
            rf.opened = true;
            const ang = rf.angle;
            const dashSpd = (w.isInfernum ? 820 : 750) * spdScale;
            beginWormPortalExit(w, rf.x, rf.y, ang, wNow, dashSpd, true);
            w.bodyInvulnUntil = wNow + 1800;
            w.exitRift = null;
            w.ramPhase = 'dash';
            w.dashTargetPt = { x: targetPx.x, y: targetPx.y };
            w.dashEndAt = wNow + 540;
            w.dashShootsProjectiles = true;
            w.nextDashProjAt = wNow + 85;
            w.cycleRepeatLeft = w.isInfernum ? 4 : 3;
            db.bgFlashPower = 1.0;
            if (window.SnakeAudio.playDogRiftOpen) window.SnakeAudio.playDogRiftOpen();
            Fn.spawnRing(rf.x, rf.y, '#e879f9', 115);
            spawnFaithCrusherRings(rf.x, rf.y, spdScale, cfg);
            if (w.isInfernum) {
              spawnCosmicNeedleFan(rf.x, rf.y, ang, 5, 250 * spdScale, 1.35, '#c084fc', 'fireball');
            }
            const lowHpInf = w.isInfernum && w.hp / Math.max(1, w.maxHp) < 0.25;
            if ((lowHpInf && wNow >= (w.nextInfLaserAt || 0)) || Math.random() < 0.45) {
              w.nextInfLaserAt = wNow + 5200;
              spawnLaserCubeGridWave(w, arena, targetPx, cfg, wNow, true);
            }
          }
        }
        return;
      }

      w.isIntangible = false;
      const prof = getDashProfile(w, 'shoot_ram', spdScale);
      advanceDashStep(w, dt, wNow, targetPx, cfg, spdScale, prof, () => {
        w.cycleRepeatLeft--;
        if (w.cycleRepeatLeft <= 0) {
          const px = clamp(head.x + Math.cos(w.angle) * 85, arena.x0 + 50, arena.x1 - 50);
          const py = clamp(head.y + Math.sin(w.angle) * 85, arena.y0 + 50, arena.y1 - 50);
          const entryRift = {
            x: px,
            y: py,
            angle: w.angle,
            r: 62,
            startAt: wNow,
            openAt: wNow + 140,
            until: wNow + 1650,
            opened: true,
            kind: 'entry',
            wormId: w.id,
          };
          db.rifts.push(entryRift);
          w.pendingRift = entryRift;
          beginWormPortalEnter(w, entryRift);
          w.ramPhase = 'portal_enter';
          w.ramUntil = wNow + 1250;
          if (window.SnakeAudio.playDogRiftBuild) window.SnakeAudio.playDogRiftBuild();
        } else {
          w.ramPhase = 'approach';
          w.nextAttackAt = wNow + 100;
        }
      });
      return;
    }

    // ===== 4. ФАЗА 4 (ИНФЕРНУМ <= 16%): влетел в портал -> исчез -> появился новый портал с направлением -> пауза для реакции -> вылет со снарядами =====
    if (w.mode === 'p4_hop') {
      w.glowMode = 'dual';

      // 4A. Полёт из портала к следующему порталу (постепенный выход и вход в портал)
      if (w.ramPhase === 'hop_fly') {
        w.isIntangible = false;
        flyWormLinear(w, dt);
        stepWormPortalMasks(w, wNow);
        if (wNow >= w.nextDashProjAt) {
          w.nextDashProjAt = wNow + 115;
          spawnCosmicNeedleFan(head.x, head.y, w.angle + Math.PI * 0.5, 1, 190 * spdScale, 0, '#38bdf8', 'fireball');
          spawnCosmicNeedleFan(head.x, head.y, w.angle - Math.PI * 0.5, 1, 190 * spdScale, 0, '#f43f5e', 'fireball');
        }
        const reachedExit = w.pendingRift && Math.hypot(head.x - w.pendingRift.x, head.y - w.pendingRift.y) <= 38;
        if (reachedExit || wNow >= w.ramUntil) {
          const rf = w.pendingRift;
          if (rf) {
            rf.until = Math.max(rf.until, wNow + 1150);
            beginWormPortalEnter(w, rf);
            w.portalEnter.reached = true;
            w.ramPhase = 'hop_enter';
            w.ramUntil = wNow + 900;
          } else {
            w.isIntangible = true;
            w.hopCount = (w.hopCount || 0) + 1;
            w.ramPhase = 'hop_hidden';
            w.ramUntil = wNow + 300;
          }
          Fn.spawnRing(head.x, head.y, '#38bdf8', 75);
        }
        return;
      }

      if (w.ramPhase === 'hop_enter') {
        const enterSpd = 960 * spdScale;
        w.vx = Math.cos(w.angle) * enterSpd;
        w.vy = Math.sin(w.angle) * enterSpd;
        flyWormLinear(w, dt);
        const allEntered = stepWormPortalMasks(w, wNow);
        if (allEntered || wNow >= w.ramUntil) {
          w.isIntangible = true;
          w.portalEnter = null;
          w.pendingRift = null;
          w.hopCount = (w.hopCount || 0) + 1;
          w.ramPhase = 'hop_hidden';
          w.ramUntil = wNow + 260;
        }
        return;
      }

      // 4B. Исчез в портале — короткая передышка, затем открывается новый портал
      if (w.ramPhase === 'hop_hidden') {
        w.isIntangible = true;
        if (wNow >= w.ramUntil) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 225 + Math.random() * 55;
          const rx = clamp(targetPx.x + Math.cos(ang) * dist, arena.x0 + 50, arena.x1 - 50);
          const ry = clamp(targetPx.y + Math.sin(ang) * dist, arena.y0 + 50, arena.y1 - 50);
          const openAt = wNow + 820; // Читаемые ~0.82с с направлением рывка до вылета!
          const nextRift = {
            x: rx,
            y: ry,
            targetX: targetPx.x,
            targetY: targetPx.y,
            angle: Math.atan2(targetPx.y - ry, targetPx.x - rx),
            r: 72,
            startAt: wNow,
            openAt,
            until: openAt + 1750,
            wormId: w.id,
            opened: false,
            kind: 'vortex',
          };
          db.rifts.push(nextRift);
          w.exitRift = nextRift;
          w.ramPhase = 'hop_wait';
          w.ramUntil = openAt;
          if (window.SnakeAudio.playDogRiftBuild) window.SnakeAudio.playDogRiftBuild();
        }
        return;
      }

      // 4C. Портал открыт, ждёт 0.82с и чётко показывает направление рывка Догом (последние 220мс направление фиксируется!)
      if (w.ramPhase === 'hop_wait') {
        w.isIntangible = true;
        if (w.exitRift && !w.exitRift.opened) {
          if (w.exitRift.openAt - wNow > 220) {
            w.exitRift.angle = Math.atan2(targetPx.y - w.exitRift.y, targetPx.x - w.exitRift.x);
          }
          if (wNow >= w.exitRift.openAt) {
            const rf = w.exitRift;
            rf.opened = true;
            const ang = rf.angle;
            const hopSpd = 840 * spdScale;
            beginWormPortalExit(w, rf.x, rf.y, ang, wNow, hopSpd, true);
            w.exitRift = null;
            w.dashEndAt = wNow + 620;
            w.nextDashProjAt = wNow + 90;
            w.ramPhase = 'hop_fly';
            w.ramUntil = wNow + 660;

            const endX = clamp(rf.x + Math.cos(ang) * 480, arena.x0 + 44, arena.x1 - 44);
            const endY = clamp(rf.y + Math.sin(ang) * 480, arena.y0 + 44, arena.y1 - 44);
            const destRift = {
              x: endX,
              y: endY,
              angle: ang,
              r: 58,
              startAt: wNow,
              openAt: wNow + 140,
              until: wNow + 1450,
              opened: true,
              kind: 'entry',
              wormId: w.id,
            };
            db.rifts.push(destRift);
            w.pendingRift = destRift;

            db.bgFlashPower = 1.0;
            if (window.SnakeAudio.playDogRiftOpen) window.SnakeAudio.playDogRiftOpen();
            Fn.spawnRing(rf.x, rf.y, '#f43f5e', 105);
            if (w.hopCount % 2 === 1) {
              spawnFaithCrusherRings(rf.x, rf.y, spdScale, cfg);
            }
          }
        }
      }
    }
  }

  function updateDogPhaseAtmosphere(dt) {
    const db = S.dogBoss;
    if (!db || !db.mainWorm) return;
    const w = db.mainWorm;
    const tCyan = w.phase === 1 ? 1 : 0;
    const tPurple = w.phase === 2 && w.ramPhase !== 'laser_squares' ? 1 : 0;
    const tDark = w.ramPhase === 'laser_squares' || w.phase === 3 ? 1 : 0;
    const tCrimson = w.phase === 4 ? 1 : 0;
    const k = clamp(dt * 3.4, 0, 1);
    db.bgBlend.cyan = lerp(db.bgBlend.cyan, tCyan, k);
    db.bgBlend.purple = lerp(db.bgBlend.purple, tPurple, k);
    db.bgBlend.dark = lerp(db.bgBlend.dark, tDark, k);
    db.bgBlend.crimson = lerp(db.bgBlend.crimson, tCrimson, k);
    db.bgFlashPower = Math.max(0, (db.bgFlashPower || 0) - dt * 1.15);
  }

  function getDogSnakeSpeedMult() {
    const db = S.dogBoss;
    if (!db || db.defeated || !db.mainWorm) return 1;
    if (db.mainWorm.phase === 1) return 1.06;
    if (db.mainWorm.phase === 2) return 1.0;
    return 1.05;
  }

  function getDogHealRateMult() {
    const db = S.dogBoss;
    if (!db || db.defeated || !db.mainWorm) return 1;
    let m = db.mainWorm.ramPhase === 'laser_squares' ? 1.35 : 1.05;
    if (getWorldNow() < (db.godSlayerBurnUntil || 0) && !(U.isFireResistActive && U.isFireResistActive(getGameNow()))) {
      m *= 0.78;
    }
    return m;
  }

  function applyGodSlayerInferno(wNow) {
    const db = S.dogBoss;
    if (!db || S.godMode) return;
    const wasActive = wNow < (db.godSlayerBurnUntil || 0);
    db.godSlayerBurnUntil = Math.max(db.godSlayerBurnUntil || 0, wNow + 2600);
    if (!wasActive) {
      Fn.showEventToast('🌌 АДСКОЕ ПЛАМЯ БОГОВ!', 'Челюсти Дога слегка замедлили самохил на 2.6 с!', '#c084fc');
    }
  }

  function updateDogBoss(wNow, dt) {
    const db = S.dogBoss;
    if (!db || S.state !== 'playing') return;
    wNow = wNow || getWorldNow();
    dt = clamp(dt || 0.016, 0.001, 0.05);

    const arena = getArenaRect();
    const pPos = getPlayerPx();
    const cfg = getDogConfig();

    updateDogPhaseAtmosphere(dt);

    if (db.intro) {
      const intr = db.intro;
      if (!intr.riftBuildPlayed && wNow >= intr.titleStartAt - 80) {
        intr.riftBuildPlayed = true;
        if (window.SnakeAudio.playDogRiftBuild) window.SnakeAudio.playDogRiftBuild();
      }
      if (!intr.musicStarted && wNow >= intr.endAt - 360) {
        intr.musicStarted = true;
        if (window.SnakeAudio.startDogMusic) window.SnakeAudio.startDogMusic('phase1');
      }
      if (wNow >= intr.endAt) {
        db.intro = null;
        S.flashColor = db.isInfernum ? '#d946ef' : '#38bdf8';
        S.flashAlpha = 0.62;
        S.shakeIntensity = Math.max(S.shakeIntensity || 0, 14);
        db.bgFlashPower = 0.95;
        db.camFlashUntil = wNow + 650;
        S.invulnUntil = Math.max(S.invulnUntil || 0, wNow + 1500);
        db.rifts.push({
          x: arena.cx,
          y: arena.y0 + 70,
          targetX: arena.cx,
          targetY: arena.cy,
          angle: Math.PI / 2,
          r: 68,
          startAt: wNow - 350,
          openAt: wNow,
          until: wNow + 1950,
          opened: true,
          kind: 'vortex',
        });
        if (db.mainWorm) {
          beginWormPortalExit(db.mainWorm, arena.cx, arena.y0 + 70, Math.PI / 2, wNow, 420 * cfg.speedMult, false);
        }
        if (window.SnakeAudio.playDogRiftOpen) window.SnakeAudio.playDogRiftOpen();
        if (!intr.musicStarted && window.SnakeAudio.startDogMusic) window.SnakeAudio.startDogMusic('phase1');
        Fn.spawnRing(arena.cx, arena.y0 + 70, '#38bdf8', 110);
        Fn.spawnParticles(arena.cx, arena.y0 + 70, '#c084fc', 34, 260, 4.4);
        setDogQuote('"You are no god... but I shall feast upon your essence regardless!"', '#e879f9', 4200);
        Fn.showEventToast(
          db.isInfernum ? '🐉 ПОЖИРАТЕЛЬ БОГОВ · ИНФЕРНУМ!' : '🐉 ПОЖИРАТЕЛЬ БОГОВ ПРИЗВАН!',
          S.isTouchPerfMode ? 'Жми «⚡ Рывок» чтобы уклоняться! Бей в голову и хвост!' : 'Пробел / Shift — рывок сквозь атаки! Бей в голову и хвост!',
          '#c084fc'
        );
      }
      return;
    }

    if (db.defeated) {
      if (db.victoryReady) {
        return;
      }

      const worms = [db.mainWorm, db.secondWorm].filter(Boolean);
      db.shatteredFragments = db.shatteredFragments || [];

      // Медленное эффектное рассыпание С ХВОСТА К ГОЛОВЕ на белом фоне в пределах арены!
      worms.forEach((w) => {
        w.vx *= Math.pow(0.08, dt);
        w.vy *= Math.pow(0.08, dt);
        const h = w.segments && w.segments[0];
        if (h) {
          h.x = clamp(h.x + w.vx * dt, arena.x0 + 44, arena.x1 - 44);
          h.y = clamp(h.y + w.vy * dt, arena.y0 + 44, arena.y1 - 44);
          updateSegmentsChain(w);
        }

        const segs = w.segments || [];
        while (w.dissolveIndex >= 0 && wNow >= w.nextDissolveAt) {
          const s = segs[w.dissolveIndex];
          if (s && !s.dead) {
            s.dead = true;
            const role = w.dissolveIndex === 0 ? 'head' : w.dissolveIndex === segs.length - 1 ? 'tail' : 'body';
            db.shatteredFragments.push({
              x: s.x,
              y: s.y,
              angle: s.angle || 0,
              vx: (Math.random() - 0.5) * 90,
              vy: 24 + Math.random() * 55,
              vRot: (Math.random() - 0.5) * 3.8,
              role,
              phase: w.phase,
              bornAt: wNow,
              until: wNow + 1450,
            });
            Fn.spawnParticles(s.x, s.y, w.dissolveIndex % 2 === 0 ? '#334155' : '#64748b', 6, 150, 3.0);
            if (w.dissolveIndex % 6 === 0) Fn.spawnRing(s.x, s.y, '#94a3b8', 38);
          }
          w.dissolveIndex--;
          w.nextDissolveAt += 105;

          if (!w.isSecond && !db.halfDissolveQuoteShown && w.dissolveIndex <= Math.floor(segs.length * 0.5)) {
            db.halfDissolveQuoteShown = true;
            setDogQuote('"A GOD FEAR DEATH!"', '#e879f9', 4200);
          }
        }
      });

      for (let fi = db.shatteredFragments.length - 1; fi >= 0; fi--) {
        const fr = db.shatteredFragments[fi];
        if (wNow >= fr.until) {
          db.shatteredFragments.splice(fi, 1);
          continue;
        }
        fr.x += fr.vx * dt;
        fr.y += fr.vy * dt;
        fr.vy += 45 * dt;
        fr.angle += fr.vRot * dt;
      }

      const el = wNow - db.defeatStartedAt;
      if (el >= 6400) {
        db.victoryReady = true;
        db.victoryReadyAt = wNow;
        db.wasInfernum = Boolean(db.isInfernum || (S.settings && S.settings.difficulty === 'hell'));
        db.hadRiskOnVictory = Boolean(S.riskPactActive);
        db.mainWorm = null;
        db.secondWorm = null;
        db.shatteredFragments = [];
        db.projectiles = [];
        db.lasers = [];
        db.rifts = [];
        db.heartDrops = [];

        const pHead = S.snake && S.snake[0];
        let ax = Math.round((BOSS_XMIN + BOSS_XMAX) * 0.5);
        let ay = Math.round((BOSS_YMIN + BOSS_YMAX) * 0.5);
        if (pHead && Math.hypot(ax - pHead.x, ay - pHead.y) < 4) {
          ay = ay > BOSS_YMIN + 8 ? ay - 6 : ay + 6;
        }
        db.victoryApple = { x: ax, y: ay, spawnedAt: wNow };
        S.invulnUntil = Math.max(S.invulnUntil || 0, wNow + 1200);
        const apx = (ax + 0.5) * arena.cs;
        const apy = (ay + 0.5) * arena.cs;
        Fn.spawnRing(apx, apy, '#fde047', 86);
        Fn.spawnParticles(apx, apy, '#c084fc', 24, 190, 3.6);
        if (window.SnakeAudio.playMinecraftApple) window.SnakeAudio.playMinecraftApple();
        Fn.showEventToast('🍎 ПОБЕДНОЕ ЯБЛОКО!', 'Собери космическое яблоко на Синей арене!', '#fde047');
      }
      return;
    }

    if (wNow < (db.godSlayerBurnUntil || 0) && S.snake && S.snake.length > 0 && Math.random() < 0.35) {
      const seg = S.snake[Math.floor(Math.random() * S.snake.length)];
      Fn.spawnParticles((seg.x + 0.5) * arena.cs, (seg.y + 0.5) * arena.cs, Math.random() < 0.5 ? '#c084fc' : '#38bdf8', 1, 45, 2.4);
    }

    const aimTarget = getAimTargetPx();
    const liveWorms = getLiveDogWorms();
    const WIKI_QUOTES = [
      '"Don\'t get cocky, kid!"',
      '"Did that hurt?"',
      '"Is that the best you can do?"',
      '"Pathetic."',
      '"You think you can defeat ME?"',
      '"Let me end you already!"',
    ];
    liveWorms.forEach((w) => {
      const pct = clamp(w.hp / Math.max(1, w.maxHp), 0, 1);
      w.hudGhostPct = lerp(w.hudGhostPct !== undefined ? w.hudGhostPct : pct, pct, clamp(dt * 3.4, 0, 1));
      if (w.mode !== 'transition' && wNow >= (w.nextTauntAt || 0) && (!db.quote || wNow >= db.quote.until)) {
        w.nextTauntAt = wNow + 8500 + Math.random() * 4000;
        const pool = w.phase >= 2
          ? ['"Let me end you already!"', '"You think you can defeat ME?"', '"Did that hurt?"', '"Don\'t get cocky, kid!"']
          : ['"Don\'t get cocky, kid!"', '"Pathetic."', '"Is that the best you can do?"', '"Did that hurt?"'];
        setDogQuote(pool[Math.floor(Math.random() * pool.length)], w.phase >= 2 ? '#e879f9' : '#c084fc', 3200);
      }
      updateWormAI(w, dt, wNow, aimTarget, cfg);
      if (w.mode !== 'transition' && w.ramPhase !== 'portal_enter' && w.ramPhase !== 'hop_enter') {
        stepWormPortalMasks(w, wNow);
      }
    });

    for (let i = db.projectiles.length - 1; i >= 0; i--) {
      const pr = db.projectiles[i];
      if (!pr || wNow >= pr.until) {
        db.projectiles.splice(i, 1);
        continue;
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (Math.hypot(pr.x - pPos.x, pr.y - pPos.y) <= pr.r + 10) {
        db.projectiles.splice(i, 1);
        if (Fn.damagePlayer) {
          Fn.damagePlayer(wNow, cfg.projDmg, { parryable: true, isDogAttack: true, dogWorm: liveWorms[0] || db.mainWorm });
        }
      }
    }

    for (let i = db.lasers.length - 1; i >= 0; i--) {
      const lz = db.lasers[i];
      if (!lz || wNow >= lz.until) {
        db.lasers.splice(i, 1);
        continue;
      }
      if (wNow >= lz.warnUntil) {
        if (!lz.soundPlayed) {
          lz.soundPlayed = true;
          if (lz.isBig && window.SnakeAudio.playDogLaserBig) window.SnakeAudio.playDogLaserBig();
          else if (window.SnakeAudio.playDogLaserLight) window.SnakeAudio.playDogLaserLight();
          if (lz.isDimensionalDrive) S.shakeIntensity = Math.max(S.shakeIntensity || 0, 12);
        }
        const d = distToSegment(pPos.x, pPos.y, lz.x1, lz.y1, lz.x2, lz.y2);
        if (d <= (lz.width || 10) * 0.55 + 8) {
          if (Fn.damagePlayer) {
            const laserBase = cfg.laserDmg !== undefined ? cfg.laserDmg : cfg.projDmg;
            const dmg = lz.isDimensionalDrive ? Math.round(laserBase * 1.2) : laserBase;
            Fn.damagePlayer(wNow, dmg, { parryable: false, isDogAttack: true });
          }
        }
      }
    }

    for (let i = db.rifts.length - 1; i >= 0; i--) {
      if (wNow >= db.rifts[i].until) db.rifts.splice(i, 1);
    }

    for (let wi = 0; wi < liveWorms.length; wi++) {
      const w = liveWorms[wi];
      if (w.transitionInvuln || w.isIntangible) continue;
      const segs = w.segments || [];
      if (segs.length === 0) continue;

      const head = segs[0];
      const headR = w.phase >= 2 ? 25 : 23;
      if (!head.inPortal && head.emerged !== false && Math.hypot(head.x - pPos.x, head.y - pPos.y) <= headR + 10) {
        applyGodSlayerInferno(wNow);
        if (Fn.damagePlayer) {
          const hDmg = wNow < (w.isPortalRamUntil || 0) ? (cfg.portalRamDmg || cfg.headDmg) : cfg.headDmg;
          Fn.damagePlayer(wNow, hDmg, {
            parryable: true,
            isDogAttack: true,
            isDogHead: true,
            dogWorm: w,
          });
        }
      } else {
        const bodyR = w.phase >= 2 ? 17 : 16;
        for (let si = 1; si < segs.length; si++) {
          if (segs[si].inPortal || segs[si].emerged === false || segs[si].dead) continue;
          if (Math.hypot(segs[si].x - pPos.x, segs[si].y - pPos.y) <= bodyR + 8) {
            if (Fn.damagePlayer) {
              Fn.damagePlayer(wNow, cfg.bodyDmg, {
                parryable: false,
                isDogAttack: true,
                dogWorm: w,
              });
            }
            break;
          }
        }
      }
    }

    if (cfg.heartIntervalMs > 0) {
      if (wNow >= db.nextHeartSpawnAt && db.heartDrops.length < 2) {
        db.nextHeartSpawnAt = wNow + cfg.heartIntervalMs;
        db.heartDrops.push({
          x: arena.x0 + 65 + Math.random() * (arena.w - 130),
          y: arena.y0 + 65 + Math.random() * (arena.h - 130),
          bornAt: wNow,
          until: wNow + 13000,
          heal: 22,
        });
      }
      for (let i = db.heartDrops.length - 1; i >= 0; i--) {
        const hd = db.heartDrops[i];
        if (wNow >= hd.until) {
          db.heartDrops.splice(i, 1);
          continue;
        }
        if (Math.hypot(hd.x - pPos.x, hd.y - pPos.y) <= 26) {
          db.heartDrops.splice(i, 1);
          const g = healDogPlayer(hd.heal);
          Fn.spawnRing(hd.x, hd.y, '#4ade80', 38);
          Fn.spawnParticles(hd.x, hd.y, '#4ade80', 14, 150, 3.2);
          if (window.SnakeAudio.playMinecraftApple) window.SnakeAudio.playMinecraftApple();
          Fn.showEventToast('💚 +22 HP!', `Подобрано сердце на арене${g > 0 ? ` (+${g} HP)` : ' (полное HP)'}!`, '#4ade80');
        }
      }
    }
  }

  Object.assign(Fn, {
    startDogBoss,
    updateDogBoss,
    damageDogWorm,
    onDogArmorMelted,
    onDogParried,
    upgradeDogToInfernum,
    spawnSecondDog,
    healDogPlayer,
    getLiveDogWorms,
    getDogConfig,
    getDogSnakeSpeedMult,
    getDogHealRateMult,
    triggerDogPlayerDash,
  });
})(window.SnakeApp);

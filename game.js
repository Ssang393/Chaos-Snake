((App) => {
  'use strict';
  const { C, DOM, S, U, Fn, Bake } = App;
  const { CHAOS_TICK_MS, CLASSIC_TICK_MS, APPLE_TYPES, MAX_HEARTS, BASE_COLS, BASE_ROWS, BASE_CELL, CANVAS_W, CANVAS_H, STORAGE_BEST_KEY, ESCAPE_XMIN, ESCAPE_XMAX, ESCAPE_YMIN, ESCAPE_YMAX, FINAL_XMIN, FINAL_XMAX, FINAL_YMIN, FINAL_YMAX, BOSS_XMIN, BOSS_XMAX, BOSS_YMIN, BOSS_YMAX, GRAY_APPLE_TYPE, RED_BOARD, BLUE_BOARD, LIGHT_GRAY_BOARD, ctx, canvas, DIFFICULTIES, INGREDIENTS, POTION_RECIPES, DEFAULT_KEYBINDS, CONSOLE_THEMES } = C;
  const { eventToastTitleEl, eventToastDescEl, eventToastDotEl, eventToastEl, heartsDisplay, healComboBadge, burnBadgeEl, phaseBadge, pauseOverlay, pauseBtn, gameWrapper, boardFrame, eventTimerBadge, scoreEl, overlayEl, playBtn, bestScoreEl, overlayTitleEl, finalScoreEl, finalBestEl, overlayStatsEl, overlayHintEl, mobileControlsEl, mobileContextHintEl, diffBadgeEl, difficultyGrid, difficultyDescEl, mobileModeGrid, toggleGlowEl, toggleShakeEl, toggleSoundEl, soundBtn, settingsOverlay, adminPanel, craftOverlayEl, mobileDashBtn, mobilePauseBtn, settingsBtn, overlaySettingsBtn, overlayChangelogBtn, changelogOverlay, changelogBodyEl, changelogCloseBtn, changelogDoneBtn, pauseSettingsBtn, settingsCloseBtn, settingsDoneBtn, resumeBtn, adminCloseBtn, admGodBtn, overlayBestiaryBtn, overlayProfileBtn, overlayPracticeBtn, overlayDiffBadgeBtn, bestiaryOverlayEl, profileOverlayEl, itemsOverlayEl, artifactsOverlayEl, practiceOverlayEl, pauseRestartBtn, pauseMenuBtn, runSummaryMetaEl, runSummaryKillerEl, finalTimeEl, finalComboEl, runLootLineEl, overlayMenuBtn, menuSnackBannerEl, volumeSliderEl, volumeMinusBtn, volumePlusBtn, volumeValEl, zoomMinusBtn, zoomPlusBtn, zoomValEl, toggleCrtEl, toggleLowPerfEl, toggleMusicEl, themeGridEl } = DOM;
  const { getGameNow, isSpeedPotionActive, isRegenPotionActive, isChronoPotionActive, isPhantomPotionActive, isGreedPotionActive, isFireResistActive, isRewindTotemActive, getMaxHearts, getMaxHp, getDifficulty, clamp, getWorldNow, lerp, easeInOutCubic, areApplesMuted, saveSettings } = U;

  let extraRoomsCache = null;

  let prevFrameTime = getGameNow();

  let pausedBySettings = false;

  const KONAMI_SEQ = ['3', '9', '6', '1'];

  const PORTAL_MOMENTUM_MULTS = [1, 1.28, 1.85, 2.6, 3.5];

  function getEffectiveTickMs() {
    const base = S.chaosMode ? CHAOS_TICK_MS : CLASSIC_TICK_MS;
    const potMult = isSpeedPotionActive() ? 1.42 : 1;
    const stoneMult =
      S.artRun && S.artRun.superpower === 'stone_skin' && S.artRun.stoneArmor > 0 && S.artRun.stoneArmorActive
        ? 0.22
        : 1;
    const portalMult = PORTAL_MOMENTUM_MULTS[clamp(S.portalMomentum || 0, 0, 4)];
    const floweyMult = getGameNow() < (S.floweySpeedUntil || 0) ? (S.floweySpeedMult || 1.24) : 1;
    const jcMult = S.jcEvent && S.jcEvent.phase !== 'linger' ? 0.56 : 1;
    const diceTurboMult = S.artRun && getGameNow() < (S.artRun.diceTurboUntil || 0) ? 3 : 1;
    const dogMult = Fn.getDogSnakeSpeedMult ? Fn.getDogSnakeSpeedMult() : 1;
    return base / (S.adminSpeedMult * getDifficulty().speedMult * potMult * stoneMult * portalMult * floweyMult * jcMult * diceTurboMult * dogMult);
  }

  function showEventToast(title, desc, color) {
    eventToastTitleEl.textContent = title;
    eventToastDescEl.textContent = desc;
    eventToastDotEl.style.backgroundColor = color;
    eventToastDotEl.style.color = color;
    eventToastEl.style.borderColor = color;
    eventToastEl.classList.remove('hidden');

    if (S.toastTimeout) clearTimeout(S.toastTimeout);
    S.toastTimeout = setTimeout(() => {
      eventToastEl.classList.add('hidden');
    }, 2400);
  }

  function spawnParticles(x, y, color, count = 14, speed = 150, size = 4) {
    const ultraLow = Boolean(S.settings && S.settings.lowPerfMode);
    const lowPerf = ultraLow || !S.settings.glowEffects || S.isTouchPerfMode;
    const maxParticles = ultraLow ? 35 : S.isTouchPerfMode ? 65 : lowPerf ? 80 : 180;
    const spawnCount = ultraLow ? Math.max(1, Math.ceil(count * 0.3)) : lowPerf ? Math.max(2, Math.ceil(count * 0.55)) : count;
    for (let i = 0; i < spawnCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      S.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 1,
        decay: 1.4 + Math.random() * 1.2,
        color,
        size: size * (0.6 + Math.random() * 0.7),
      });
    }
    if (S.particles.length > maxParticles) {
      S.particles.splice(0, S.particles.length - maxParticles);
    }
  }

  function spawnRing(x, y, color, maxRadius = 28) {
    S.rings.push({
      x,
      y,
      color,
      radius: 4,
      maxRadius,
      life: 1,
    });
    if (S.rings.length > (S.settings && S.settings.lowPerfMode ? 10 : S.isTouchPerfMode ? 16 : 28)) {
      S.rings.shift();
    }
  }

  function getFreeCells(extraOccupied = []) {
    const occupied = new Set([
      ...S.snake.map((s) => `${s.x},${s.y}`),
      ...S.apples.map((a) => `${a.x},${a.y}`),
      ...extraOccupied.map((p) => `${p.x},${p.y}`),
    ]);
    const free = [];
    for (let y = 0; y < S.rows; y++) {
      for (let x = 0; x < S.cols; x++) {
        if (
          S.greenEvent &&
          (S.greenEvent.phase === 'falling_floor' || S.greenEvent.phase === 'floor_warn') &&
          Fn.isCellInCollapsedHalf(x, S.greenEvent.collapseSide)
        ) {
          continue;
        }
        if (S.disaster && S.disaster.kind === 'rift' && S.disaster.riftSet && S.disaster.riftSet.has(`${x},${y}`)) {
          continue;
        }
        if (S.disaster && S.disaster.kind === 'black_hole' && Math.hypot(x - S.disaster.bhX, y - S.disaster.bhY) <= 1.6) {
          continue;
        }
        if (S.disaster && S.disaster.kind === 'flowey') {
          if (Math.abs(x - S.disaster.fx) <= 1 && Math.abs(y - S.disaster.fy) <= 1) continue;
          if (Array.isArray(S.disaster.flowers) && S.disaster.flowers.some((f) => f.x === x && f.y === y)) continue;
        }
        if (S.jcEvent && Array.isArray(S.jcEvent.severed) && S.jcEvent.severed.some((sv) => sv.x === x && sv.y === y)) {
          continue;
        }
        if (S.glitchEvent && S.glitchEvent.solidSet && S.glitchEvent.solidSet.has(`${x},${y}`)) {
          continue;
        }
        if (S.midasEvent && S.midasEvent.solidSet && S.midasEvent.solidSet.has(`${x},${y}`)) {
          continue;
        }
        if (!occupied.has(`${x},${y}`)) {
          free.push({ x, y });
        }
      }
    }
    return free;
  }

  function randomTeleportDelay() {
    return 3200 + Math.random() * 3000;
  }

  function spawnClassicApple() {
    const free = getFreeCells();
    if (free.length === 0) {
      winGame();
      return;
    }
    const cell = free[Math.floor(Math.random() * free.length)];
    S.apples = [
      {
        x: cell.x,
        y: cell.y,
        typeIndex: 0,
        spawnedAt: getGameNow(),
        teleportAt: Infinity,
      },
    ];
  }

  function spawnChaosApple(typeIndex = null, now = getGameNow()) {
    const free = getFreeCells();
    if (free.length === 0) {
      return null;
    }
    const cell = free[Math.floor(Math.random() * free.length)];
    const chosenType =
      typeIndex !== null ? typeIndex : Math.floor(Math.random() * APPLE_TYPES.length);
    const apple = {
      x: cell.x,
      y: cell.y,
      typeIndex: chosenType,
      spawnedAt: now,
      teleportAt: now + randomTeleportDelay(),
    };
    S.apples.push(apple);
    return apple;
  }

  const HEART_THRESHOLDS = [0, 34, 67, 100, 133];

  function hpToHeartsCount(hp) {
    if (hp <= 0) return 0;
    if (hp <= 34) return 1;
    if (hp <= 67) return 2;
    if (hp <= 100) return 3;
    return 4;
  }

  function syncHeartsFromHp() {
    const maxH = getMaxHearts();
    const maxHp = getMaxHp();
    S.hp = clamp(Number.isFinite(S.hp) ? S.hp : maxHp, 0, maxHp);
    S.hearts = Math.min(maxH, hpToHeartsCount(S.hp));
    return S.hearts;
  }

  function healPlayerHp(amountHp) {
    const maxHp = getMaxHp();
    const prev = clamp(Number.isFinite(S.hp) ? S.hp : maxHp, 0, maxHp);
    S.hp = clamp(prev + Math.max(0, amountHp), 0, maxHp);
    syncHeartsFromHp();
    updateHeartsUI();
    return Math.round(S.hp - prev);
  }

  function healPlayerHearts(count = 1) {
    const curHp = Number.isFinite(S.hp) ? S.hp : getMaxHp();
    let target = curHp;
    for (let i = 0; i < count; i++) {
      const nxt = HEART_THRESHOLDS.find((th) => th > target + 0.5);
      target = nxt !== undefined ? Math.min(getMaxHp(), nxt) : getMaxHp();
    }
    return healPlayerHp(Math.max(0, target - curHp));
  }

  function updateHeartsUI() {
    const heartEls = heartsDisplay.querySelectorAll('.heart');
    const maxH = getMaxHearts();
    const maxHp = getMaxHp();

    // Подстраховка на случай прямого изменения S.hearts (смерть от ивента и т.п.)
    if (!Number.isFinite(S.hp)) S.hp = S.hearts >= maxH ? maxHp : (HEART_THRESHOLDS[clamp(S.hearts, 0, 4)] || maxHp);
    if (S.hearts <= 0 && S.hp > 0) S.hp = 0;
    syncHeartsFromHp();

    // Показываем ОДНИ красные сердца (каждое = 1/3 от 100 HP, с частичным заполнением)
    let healingIdx = -1;
    for (let i = 0; i < maxH; i++) {
      const lo = HEART_THRESHOLDS[i];
      const hi = HEART_THRESHOLDS[i + 1];
      if (S.hp < hi - 0.5) {
        healingIdx = i;
        break;
      }
      if (S.hp <= lo && healingIdx < 0) healingIdx = i;
    }

    const pct = clamp(S.healProgress * 100, 0, 100);
    const dashOffset = 75.4 * (1 - pct / 100);

    heartEls.forEach((el, idx) => {
      if (idx >= maxH) {
        el.classList.add('hidden');
        return;
      }
      el.classList.remove('hidden');

      let redFill = el.querySelector('.heart-red-fill');
      if (!redFill) {
        const baseSvg = el.querySelector('.heart-base');
        if (baseSvg) {
          redFill = baseSvg.cloneNode(true);
          redFill.classList.remove('heart-base');
          redFill.classList.add('heart-red-fill');
          el.insertBefore(redFill, el.querySelector('.heart-green-fill'));
        }
      }

      const lo = HEART_THRESHOLDS[idx];
      const hi = HEART_THRESHOLDS[idx + 1];
      const fillFrac = clamp((S.hp - lo) / Math.max(1, hi - lo), 0, 1);
      const isLost = fillFrac <= 0.005;
      const isPartial = fillFrac > 0.005 && fillFrac < 0.995;
      const isHealing = S.hp < maxHp && idx === healingIdx;

      el.classList.toggle('lost', isLost);
      el.classList.toggle('partial', isPartial);
      el.classList.toggle('healing', isHealing);

      if (redFill) {
        redFill.style.clipPath = `inset(${((1 - fillFrac) * 100).toFixed(1)}% 0 0 0)`;
      }

      const greenFill = el.querySelector('.heart-green-fill');
      const ringArc = el.querySelector('.heart-ring-arc');
      if (greenFill) {
        greenFill.style.clipPath = isHealing ? `inset(${(100 - pct).toFixed(1)}% 0 0 0)` : 'inset(100% 0 0 0)';
      }
      if (ringArc) {
        ringArc.style.strokeDashoffset = isHealing ? dashOffset.toFixed(2) : '75.4';
      }
    });

    heartsDisplay.title = `Здоровье: ${Math.ceil(S.hp)}/${maxHp} HP`;

    if (healComboBadge) {
      if (S.hp < maxHp && S.healCombo > 1.05) {
        healComboBadge.textContent = `×${S.healCombo.toFixed(1)}`;
        healComboBadge.classList.remove('hidden');
      } else {
        healComboBadge.classList.add('hidden');
      }
    }
    if (burnBadgeEl) {
      const wNow = getWorldNow();
      const isBurn = wNow < S.burnDebuffUntil || Boolean(S.dogBoss && wNow < (S.dogBoss.godSlayerBurnUntil || 0));
      burnBadgeEl.classList.toggle('hidden', !isBurn);
    }
  }

  function getActiveThreatCount() {
    let count = 0;
    if (S.disaster) count++;
    if (S.greenEvent) count++;
    if (S.minesweeper && S.minesweeper.phase === 'countdown') count++;
    if (S.tetrisEvent) count++;
    if (S.paintEvent) count++;
    if (S.glitchEvent) count++;
    if (S.wormEvent) count++;
    if (S.captchaEvent) count++;
    if (S.deathNote) count++;
    if (S.shadowCloneEvent) count++;
    if (S.sniperEvent) count++;
    if (S.midasEvent) count++;
    if (S.sansEvent) count++;
    if (S.minosEvent) count++;
    if (S.eyeEvent) count++;
    if (S.twinsEvent) count++;
    if (S.pvzEvent) count++;
    if (S.jcEvent && S.jcEvent.phase !== 'linger') count++;
    if (S.homelanderEvent) count++;
    if (S.randomEffect) count++;
    if (S.timeStop && (S.timeStop.phase === 'arming' || S.timeStop.phase === 'flying')) count++;
    if (S.redGauntlet) count++;
    if (S.redGauntlet2) count++;
    if (S.redGauntlet3) count++;
    if (S.redGauntlet4) count++;
    if (S.dogBoss && !S.dogBoss.defeated && !(Fn.isInRickPocketArena && Fn.isInRickPocketArena())) count++;
    if (
      !(Fn.isInRickPocketArena && Fn.isInRickPocketArena()) &&
      S.snakeBoss &&
      (S.snakeBoss.subState === 'phase1' ||
        S.snakeBoss.subState === 'transition1to2' ||
        S.snakeBoss.subState === 'phase2' ||
        S.snakeBoss.subState === 'phase3_1' ||
        S.snakeBoss.subState === 'phase3_2' ||
        S.snakeBoss.subState === 'phase3_3_wait' ||
        S.snakeBoss.subState === 'phase3_3')
    ) {
      count++;
    }
    return count;
  }

  function triggerHealAction(kind, now) {
    now = getWorldNow();
    const maxHp = getMaxHp();
    if ((S.hp ?? maxHp) >= maxHp) return;
    if (S.state !== 'playing') return;
    if (kind === 'dodge' && now - S.lastDodgeBoostAt < 650) return;
    if (kind === 'dodge') S.lastDodgeBoostAt = now;

    const diff = getDifficulty();
    const dogMode = Boolean(S.dogBoss && !S.dogBoss.defeated);
    const lowHpMult = S.hp <= 34 ? 1.45 : 1.0;
    const comboStep = kind === 'boss_hit' ? 0.45 : 0.25;
    S.healCombo = Math.min(3.5, S.healCombo + comboStep);
    S.runMaxCombo = Math.max(S.runMaxCombo || 1, S.healCombo);
    S.healComboUntil = now + (kind === 'boss_hit' ? 6000 : 5000);

    const baseAmt = dogMode
      ? (kind === 'boss_hit' ? 0.16 : 0.105)
      : (kind === 'boss_hit' ? 0.12 : 0.065);
    const burnMult = now < S.burnDebuffUntil ? 0.45 : 1;
    const dogHealMult = Fn.getDogHealRateMult ? Fn.getDogHealRateMult() : 1;
    const regenMult = isRegenPotionActive(getGameNow()) ? 1.85 : 1;
    const actionMult = dogMode ? Math.max(1.0, diff.healActionMult) : diff.healActionMult;
    S.healProgress = Math.min(1, S.healProgress + baseAmt * actionMult * S.healCombo * lowHpMult * burnMult * dogHealMult * regenMult);
  }

  function applyPlayerBurn(now, durationMs = 10000) {
    now = getWorldNow();
    if (S.godMode || isFireResistActive(getGameNow())) return;
    S.burnDebuffUntil = Math.max(S.burnDebuffUntil, now + durationMs);
    updateHeartsUI();
    showEventToast('🔥 ОЖОГ!', 'Регенерация сердца временно замедлена!', '#ff5722');
  }

  function checkNearMissDodges(now) {
    if (S.snake.length === 0 || now - S.lastDodgeBoostAt < 650) return;
    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;
    const nearDist = S.cellSize * 2.25;

    let dodged = false;
    if (S.timeStop && S.timeStop.phase === 'flying') {
      dodged = S.timeStop.knives.some((k) => k.active && Math.hypot(k.x - hx, k.y - hy) < nearDist + 10);
    }
    if (!dodged && S.randomEffect && S.randomEffect.kind === 'pinball') {
      dodged = S.randomEffect.balls.some((b) => Math.hypot(b.x - hx, b.y - hy) < nearDist);
    }
    if (!dodged && S.eyeEvent && S.eyeEvent.phase === 'dash') {
      dodged = Math.hypot(S.eyeEvent.x - hx, S.eyeEvent.y - hy) < nearDist + 14;
    }
    if (!dodged && S.pvzEvent && Array.isArray(S.pvzEvent.zombies)) {
      dodged = S.pvzEvent.zombies.some((z) => Math.hypot(z.x - hx, z.y - hy) < nearDist + 12);
    }
    if (!dodged && S.twinsEvent) {
      dodged =
        (S.twinsEvent.spaz.alive && S.twinsEvent.spaz.phase === 'dash' && Math.hypot(S.twinsEvent.spaz.x - hx, S.twinsEvent.spaz.y - hy) < nearDist + 14) ||
        S.twinsEvent.bolts.some((b) => Math.hypot(b.x - hx, b.y - hy) < nearDist);
    }
    if (!dodged && S.redGauntlet2) {
      dodged =
        S.redGauntlet2.rollers.some((r) => r.active && Math.hypot(r.x - hx, r.y - hy) < nearDist + 18) ||
        S.redGauntlet2.ricochets.some((r) => Math.hypot(r.x - hx, r.y - hy) < nearDist);
    }
    if (!dodged && S.minosEvent && (S.minosEvent.phase === 'dash_fly' || S.minosEvent.orb)) {
      dodged =
        (S.minosEvent.orb && Math.hypot(S.minosEvent.orb.x - hx, S.minosEvent.orb.y - hy) < nearDist) ||
        Math.hypot(S.minosEvent.x - hx, S.minosEvent.y - hy) < nearDist + 12;
    }
    if (!dodged && S.dogBoss && !S.dogBoss.defeated) {
      dodged =
        (Array.isArray(S.dogBoss.projectiles) && S.dogBoss.projectiles.some((pr) => Math.hypot(pr.x - hx, pr.y - hy) < nearDist + 10)) ||
        [S.dogBoss.mainWorm, S.dogBoss.secondWorm].some(
          (w) => w && w.hp > 0 && Array.isArray(w.segments) && w.segments[0] && Math.hypot(w.segments[0].x - hx, w.segments[0].y - hy) < nearDist + 24
        );
    }

    if (dodged) {
      triggerHealAction('dodge', now);
    }
  }

  function updateHealing(now, dt) {
    if (S.state !== 'playing') return;
    if (burnBadgeEl) {
      const burning = now < S.burnDebuffUntil || Boolean(S.dogBoss && now < (S.dogBoss.godSlayerBurnUntil || 0));
      burnBadgeEl.classList.toggle('hidden', !burning);
      if (now < S.burnDebuffUntil && S.snake.length > 0 && Math.random() < 0.25) {
        const seg = S.snake[Math.floor(Math.random() * S.snake.length)];
        spawnParticles((seg.x + 0.5) * S.cellSize, (seg.y + 0.5) * S.cellSize, '#ff5722', 1, 35, 2.2);
      }
    }
    const maxHp = getMaxHp();
    const dogMode = Boolean(S.dogBoss && !S.dogBoss.defeated);
    const fullHp = (S.hp ?? maxHp) >= maxHp;
    if (fullHp) {
      if (S.healProgress !== 0 || S.healCombo !== 1) {
        S.healProgress = 0;
        S.healCombo = 1;
        updateHeartsUI();
      }
      return;
    }

    if (S.healCombo > 1 && now > S.healComboUntil) {
      S.healCombo = Math.max(1, S.healCombo - dt * 0.55);
    }

    const diff = getDifficulty();
    const threats = getActiveThreatCount();
    const lowHpMult = S.hp <= 34 ? 1.45 : 1.0;
    const regenMult = isRegenPotionActive(getGameNow()) ? 1.85 : 1;

    if (threats > 0) {
      S.lastThreatAt = now;
      const multiMult = 1 + (threats - 1) * 0.55;
      const burnMult = now < S.burnDebuffUntil ? 0.45 : 1;
      const dogHealMult = Fn.getDogHealRateMult ? Fn.getDogHealRateMult() : 1;
      // На Пожирателе Богов фиксированно адекватное время хила (~8 с базово, быстрее от уклонений и атак) на любой сложности
      const reqSec = dogMode ? Math.min(diff.healRequiredSec, 8.0) : diff.healRequiredSec;
      S.healProgress += (dt / reqSec) * multiMult * lowHpMult * burnMult * dogHealMult * regenMult;
      checkNearMissDodges(now);
    } else if (
      !(Fn.isInRickPocketArena && Fn.isInRickPocketArena()) &&
      S.lastThreatAt > 0 &&
      now - S.lastThreatAt >= diff.healGraceSec * 1000
    ) {
      // При отсутствии угроз шкала временно заморожена, а потом плавно тает
      S.healProgress = Math.max(0, S.healProgress - dt * 0.055);
    }

    if (S.healProgress >= 1) {
      S.healProgress = 0;
      const healAmt = dogMode ? 25 : 34;
      const prevHearts = S.hearts;
      const gained = healPlayerHp(healAmt);
      const heartEls = heartsDisplay.querySelectorAll('.heart');
      const healedIdx = Math.max(0, Math.min(heartEls.length - 1, prevHearts));
      if (heartEls[healedIdx]) {
        heartEls[healedIdx].classList.remove('healed-sparkle');
        void heartEls[healedIdx].offsetWidth;
        heartEls[healedIdx].classList.add('healed-sparkle');
        setTimeout(() => heartEls[healedIdx] && heartEls[healedIdx].classList.remove('healed-sparkle'), 700);
      }
      if (S.snake.length > 0) {
        const hx = (S.snake[0].x + 0.5) * S.cellSize;
        const hy = (S.snake[0].y + 0.5) * S.cellSize;
        spawnParticles(hx, hy, '#30d158', 18, 170, 3.8);
        spawnRing(hx, hy, '#ffd60a', 36);
      }
      window.SnakeAudio.playMinecraftApple();
      showEventToast(
        dogMode ? `💚 +${gained || healAmt} HP!` : '💚 +1 СЕРДЦЕ!',
        dogMode ? 'Самохил восстановил здоровье!' : 'Серия уклонений восстановила здоровье!',
        '#30d158'
      );
    }

    updateHeartsUI();
  }

  function triggerRewindTotemSave(now) {
    if (!isRewindTotemActive(getGameNow()) || !S.rewindAnchor) return false;
    const anc = S.rewindAnchor;
    S.rewindTotemUntil = 0;
    S.rewindAnchor = null;
    S.hp = 34;
    S.hearts = 1;
    S.snake = anc.snake.map((s) => ({ ...s }));
    S.prevSnake = anc.prevSnake.map((s) => ({ ...s }));
    S.dir = { ...anc.dir };
    S.inputQueue = [];
    S.camX = anc.camX;
    S.camY = anc.camY;
    S.invulnUntil = now + 2000;
    S.flashColor = '#a855f7';
    S.flashAlpha = 0.55;
    S.shakeIntensity = Math.max(S.shakeIntensity, 10);
    if (window.SnakeAudio.playChronoWarp) window.SnakeAudio.playChronoWarp();
    updateHeartsUI();
    if (Fn.syncActiveBuffsStrip) Fn.syncActiveBuffsStrip(getGameNow());
    showEventToast('⏪ ПЕРЕМОТКА ВРЕМЕНИ!', 'Тотем спас тебя и вернул на безопасную точку!', '#a855f7');
    return true;
  }

  function damagePlayer(now, amount = 1, opts = null) {
    now = getWorldNow();
    if (S.godMode || now < S.invulnUntil || S.state !== 'playing') return;
    if (isPhantomPotionActive(getGameNow())) return;
    if (Fn.isInRickPocketArena && Fn.isInRickPocketArena()) return;
    // Парирование (Feedbacker) / Star Platinum / GER Return to Zero
    // Только атаки с явным флагом { parryable: true } парируются Feedbacker!
    if (Fn.tryParryHit) {
      const h = S.snake[0];
      const hx = h ? (h.x + 0.5) * S.cellSize : CANVAS_W / 2;
      const hy = h ? (h.y + 0.5) * S.cellSize : CANVAS_H / 2;
      if (Fn.tryParryHit(now, hx, hy, opts)) return;
    }
    // Прозрачность (Невидимость от Сыворотки V): уклонение от снарядов и рывков!
    if (Fn.isInvisActive && Fn.isInvisActive(getGameNow()) && opts && opts.parryable) {
      const h = S.snake[0];
      const hx = h ? (h.x + 0.5) * S.cellSize : CANVAS_W / 2;
      const hy = h ? (h.y + 0.5) * S.cellSize : CANVAS_H / 2;
      spawnRing(hx, hy, '#bae6fd', 26);
      return;
    }
    // Каменная кожа (Сыворотка V) — можно сбрасывать и надевать снова
    if (S.artRun && S.artRun.superpower === 'stone_skin' && S.artRun.stoneArmor > 0 && S.artRun.stoneArmorActive) {
      S.artRun.stoneArmor = Math.max(0, S.artRun.stoneArmor - 1);
      S.invulnUntil = now + 900;
      const h = S.snake[0];
      const hx = h ? (h.x + 0.5) * S.cellSize : CANVAS_W / 2;
      const hy = h ? (h.y + 0.5) * S.cellSize : CANVAS_H / 2;
      spawnParticles(hx, hy, '#94a3b8', 14, 160, 3.5);
      spawnParticles(hx, hy, '#475569', 10, 130, 3);
      if (S.artRun.stoneArmor <= 0) {
        S.artRun.superpower = null;
        S.tickMs = getEffectiveTickMs();
        spawnRing(hx, hy, '#cbd5e1', 54);
        showEventToast('🪨 КАМЕННАЯ КОЖА РАЗБИТА', 'Скорость восстановлена, но ты без брони!', '#94a3b8');
      } else {
        showEventToast('🪨 КОЖА ПОГЛОТИЛА УДАР', `Прочность: ${S.artRun.stoneArmor}`, '#cbd5e1');
      }
      return;
    }
    if (S.goldenHearts > 0) {
      S.goldenHearts = Math.max(0, S.goldenHearts - 1);
      S.invulnUntil = now + 1400;
      S.flashColor = '#fde047';
      S.flashAlpha = 0.36;
      S.shakeIntensity = Math.max(S.shakeIntensity, 6);
      if (window.SnakeAudio.playShieldBreak) window.SnakeAudio.playShieldBreak();
      showEventToast('💛 ЗОЛОТОЕ СЕРДЦЕ!', `Урон поглощён! Осталось золотых: ${S.goldenHearts}`, '#fde047');
      updateHeartsUI();
      if (Fn.syncHandheldChrome) Fn.syncHandheldChrome();
      if (Fn.syncActiveBuffsStrip) Fn.syncActiveBuffsStrip(getGameNow());
      return;
    }
    if (S.goldenShield) {
      S.goldenShield = false;
      S.invulnUntil = now + 1200;
      S.flashColor = '#ffd60a';
      S.flashAlpha = 0.35;
      S.shakeIntensity = Math.max(S.shakeIntensity, 6);
      if (window.SnakeAudio.playShieldBreak) window.SnakeAudio.playShieldBreak();
      showEventToast('🛡 ЩИТ РАЗБИТ!', 'Урон полностью поглощён!', '#ffd60a');
      if (Fn.syncHandheldChrome) Fn.syncHandheldChrome();
      if (Fn.syncActiveBuffsStrip) Fn.syncActiveBuffsStrip(getGameNow());
      return;
    }
    if (S.sansEvent) S.runTookDamageInSans = true;
    S.lastDamageSource = Fn.getCurrentDamageSource ? Fn.getCurrentDamageSource() : 'Атака врага';

    let dmgHp = 33;
    if (opts && (opts.isDogAttack || opts.exactHp)) {
      dmgHp = Math.max(1, Math.round(amount));
    } else if (amount === 1) {
      dmgHp = S.hp <= 34 ? S.hp : 33;
    } else if (amount === 2) {
      dmgHp = S.hp <= 67 ? S.hp : 66;
    } else {
      dmgHp = Math.max(1, Math.round(amount * 33.34));
    }
    if (U.isCosmiliteAegisActive && U.isCosmiliteAegisActive(getGameNow())) {
      dmgHp = Math.max(1, Math.round(dmgHp * 0.67));
    }
    S.hp = Math.max(0, (Number.isFinite(S.hp) ? S.hp : getMaxHp()) - dmgHp);
    syncHeartsFromHp();

    // При получении урона пропадает часть шкалы и хил переходит на повреждённое сердце
    S.healProgress = Math.max(0, S.healProgress * (opts && opts.isDogAttack ? 0.85 : 0.75));
    S.healCombo = 1;
    const extraInv = isRegenPotionActive(getGameNow()) ? 800 : 0;
    S.invulnUntil = now + getDifficulty().invulnMs + extraInv;
    updateHeartsUI();
    S.flashColor = '#ff3b30';
    S.flashAlpha = 0.48;
    S.shakeIntensity = Math.max(S.shakeIntensity, 10);
    window.SnakeAudio.playHurt();

    if (S.hp <= 0) {
      if (triggerRewindTotemSave(now)) return;
      endGame(false);
    }
  }

  function resetGame() {
    S.sandboxAdminUsed = Boolean(
      S.godMode ||
      S.adminSpeedMult !== 1 ||
      (S.adminIsSandbox && adminPanel && !adminPanel.classList.contains('hidden'))
    );
    S.chaosMode = false;
    S.cols = BASE_COLS;
    S.rows = BASE_ROWS;
    S.cellSize = BASE_CELL;
    S.tickMs = getEffectiveTickMs();
    S.boardPurpleMix = 0;
    S.shakeIntensity = 0;
    S.flashAlpha = 0;
    S.hp = getMaxHp();
    S.hearts = getMaxHearts();
    S.healProgress = 0;
    S.healCombo = 1;
    S.healComboUntil = 0;
    S.lastThreatAt = 0;
    S.invulnUntil = 0;
    S.regenPotionUntil = 0;
    S.chronoPotionUntil = 0;
    S.phantomPotionUntil = 0;
    S.greedPotionUntil = 0;
    S.fireResistUntil = 0;
    S.cosmiliteAegisActive = false;
    S.cosmiliteAuraTickAt = 0;
    S.rewindTotemUntil = 0;
    S.rewindAnchor = null;
    S.randomSpeedBoostUntil = 0;
    S.floweySpeedUntil = 0;
    S.floweySpeedMult = 1;
    S.goldenHearts = 0;
    S.riskPactActive = false;
    S.goldenShield = false;
    S.runStartedAt = getGameNow();
    S.runMaxCombo = 1;
    S.runLoot = {};
    S.lastDamageSource = 'Стена арены';
    S.isPractice = false;
    S.runReactorsDefused = 0;
    S.runTookDamageInSans = false;
    S.minesweeper = null;
    S.timeStop = null;
    S.disaster = null;
    S.greenEvent = null;
    S.mcGoldenApple = null;
    S.hasPortalGun = false;
    S.portals = null;
    S.portalMomentum = 0;
    S.portalBoostUntil = 0;
    S.lastPortalPairKey = '';
    S.sansEvent = null;
    S.minosEvent = null;
    S.eyeEvent = null;
    S.twinsEvent = null;
    S.pvzEvent = null;
    S.jcEvent = null;
    S.homelanderEvent = null;
    S.deathNote = null;
    S.shadowCloneEvent = null;
    S.sniperEvent = null;
    S.midasEvent = null;
    S.midasDeath = null;
    S.rainbowApple = null;
    S.redEntryBolt = null;
    S.redGauntlet = null;
    S.redGauntlet2 = null;
    S.redGauntlet3 = null;
    S.redGauntlet4 = null;
    S.impactFrameUntil = 0;
    S.snakeBoss = null;
    S.dogBoss = null;
    if (window.SnakeAudio.stopDogMusic) window.SnakeAudio.stopDogMusic(0.35);
    S.snake2DefeatedInRun = false;
    S.burnDebuffUntil = 0;
    S.speedPotionUntil = 0;
    S.speedPotionSlotIdx = -1;
    S.floweySpeedUntil = 0;
    S.floweySpeedMult = 1;
    S.worldDrops = [];
    S.tickMs = getEffectiveTickMs();
    Fn.renderHudPotions(getWorldNow());
    Fn.updateAlchemyReadyBadge();
    Fn.closeBossMinigame();
    Fn.syncBossHUD();
    if (Fn.syncEventHudBar) Fn.syncEventHudBar(getWorldNow());
    updateMobileControlsVisibility();
    S.tetrisEvent = null;
    S.paintEvent = null;
    S.glitchEvent = null;
    S.wormEvent = null;
    S.captchaEvent = null;
    S.randomEffect = null;
    S.nextRandomEffectAt = 0;
    S.nextEffectScore = 5;
    S.currentRoom = 'main';
    S.mainDoorOpen = false;
    S.surviveDoorOpen = false;
    S.escapeDoorOpen = false;
    S.finalDoorOpen = false;
    S.finalSealed = false;
    S.surviveTimer = null;
    S.rainbowApple = null;
    S.redEntryBolt = null;
    S.redGauntlet = null;
    S.redGauntlet2 = null;
    S.redGauntlet3 = null;
    S.redGauntlet4 = null;
    S.impactFrameUntil = 0;
    S.snakeBoss = null;
    S.burnDebuffUntil = 0;
    S.minigameBag = [];
    Fn.closeBossMinigame();
    Fn.syncBossHUD();
    S.camX = CANVAS_W / 2;
    S.camY = CANVAS_H / 2;
    phaseBadge.textContent = 'ХАОС 2×';
    S.isPaused = false;
    S.pauseStartedAt = 0;
    S.totalTimeStopFrozenMs = 0;
    S.healProgress = 0;
    S.healCombo = 1;
    updateHeartsUI();
    updateMobileControlsVisibility();
    pauseOverlay.classList.add('hidden');
    pauseBtn.classList.remove('paused');
    pauseBtn.classList.add('hidden');
    updateHeartsUI();
    if (Fn.syncHandheldChrome) Fn.syncHandheldChrome();
    S.particles = [];
    S.rings = [];
    S.speedTrail = [];
    S.cutscene = null;
    S.victoryCutscene = null;
    const mcReset = document.getElementById('menu-card');
    if (mcReset) mcReset.classList.remove('mode-won');

    document.body.classList.remove('chaos-mode');
    gameWrapper.classList.remove('chaos-mode');
    boardFrame.classList.remove('cutscene-active');
    phaseBadge.classList.add('hidden');
    eventTimerBadge.classList.add('hidden');
    eventToastEl.classList.add('hidden');

    const startY = Math.floor(S.rows / 2);
    S.snake = [
      { x: 4, y: startY },
      { x: 3, y: startY },
      { x: 2, y: startY },
    ];
    S.prevSnake = S.snake.map((seg) => ({ ...seg }));
    S.dir = { x: 1, y: 0 };
    S.inputQueue = [];
    S.score = 0;
    scoreEl.textContent = '0';
    S.apples = [];
    spawnClassicApple();
    S.lastTickTime = getGameNow();
  }

  function startGame() {
    S.loadedFromSave = false;
    S.activeSaveId = null;
    S.saveRunClaimed = null;
    resetGame();
    S.state = 'playing';
    if (Fn.resetArtifactRunState) Fn.resetArtifactRunState();
    if (Fn.renderArtifactsHud) Fn.renderArtifactsHud();
    if (Fn.refreshSaveUi) Fn.refreshSaveUi();
    overlayEl.classList.add('hidden');
    pauseBtn.classList.remove('hidden');
    if (Fn.hideTipSticker) Fn.hideTipSticker();
    playBtn.blur();
  }

  function togglePause(forceState = null) {
    if (S.state !== 'playing' && S.state !== 'cutscene') return;
    const next = forceState !== null ? forceState : !S.isPaused;
    if (next === S.isPaused) return;

    S.isPaused = next;
    if (window.SnakeAudio.setDogMusicPaused) window.SnakeAudio.setDogMusicPaused(S.isPaused);
    if (S.isPaused) {
      S.pauseStartedAt = performance.now();
      pauseOverlay.classList.remove('hidden');
      pauseBtn.classList.add('paused');
    } else {
      S.totalPausedMs += performance.now() - S.pauseStartedAt;
      pauseOverlay.classList.add('hidden');
      pauseBtn.classList.remove('paused');
      S.lastTickTime = getGameNow();
    }
  }

  function endGame(won = false) {
    S.state = won ? 'won' : 'gameover';
    S.minesweeper = null;
    S.timeStop = null;
    S.disaster = null;
    S.greenEvent = null;
    S.mcGoldenApple = null;
    S.hasPortalGun = false;
    S.portals = null;
    S.portalMomentum = 0;
    S.portalBoostUntil = 0;
    S.lastPortalPairKey = '';
    S.sansEvent = null;
    S.minosEvent = null;
    S.eyeEvent = null;
    S.twinsEvent = null;
    S.pvzEvent = null;
    S.jcEvent = null;
    S.homelanderEvent = null;
    S.deathNote = null;
    S.shadowCloneEvent = null;
    S.sniperEvent = null;
    S.midasEvent = null;
    S.midasDeath = null;
    S.rainbowApple = null;
    S.redEntryBolt = null;
    S.redGauntlet = null;
    S.redGauntlet2 = null;
    S.redGauntlet3 = null;
    S.redGauntlet4 = null;
    const hadDefeatedBoss = Boolean(
      (S.snakeBoss && S.snakeBoss.subState === 'phase3_dissolve') ||
      (S.victoryCutscene && S.victoryCutscene.hadDefeatedBoss)
    );
    const hadDefeatedDog = Boolean(S.victoryCutscene && S.victoryCutscene.hadDefeatedDog);
    const hadDefeatedDogInfernum = Boolean(S.victoryCutscene && S.victoryCutscene.hadDefeatedDogInfernum);
    const hadRiskPact = Boolean(S.riskPactActive || (S.victoryCutscene && S.victoryCutscene.hadRiskPact));
    const endClock = S.victoryCutscene && S.victoryCutscene.runEndAt ? S.victoryCutscene.runEndAt : getGameNow();
    const runSec = S.runStartedAt > 0 ? Math.max(0, Math.floor((endClock - S.runStartedAt) / 1000)) : 0;
    S.victoryCutscene = null;
    S.impactFrameUntil = 0;
    S.snakeBoss = null;
    S.dogBoss = null;
    if (window.SnakeAudio.stopDogMusic) window.SnakeAudio.stopDogMusic(0.45);
    S.snake2DefeatedInRun = false;
    S.burnDebuffUntil = 0;
    S.speedPotionUntil = 0;
    S.speedPotionSlotIdx = -1;
    S.floweySpeedUntil = 0;
    S.floweySpeedMult = 1;
    S.regenPotionUntil = 0;
    S.chronoPotionUntil = 0;
    S.phantomPotionUntil = 0;
    S.greedPotionUntil = 0;
    S.fireResistUntil = 0;
    S.cosmiliteAegisActive = false;
    S.cosmiliteAuraTickAt = 0;
    S.rewindTotemUntil = 0;
    S.rewindAnchor = null;
    S.randomSpeedBoostUntil = 0;
    S.floweySpeedUntil = 0;
    S.floweySpeedMult = 1;
    S.goldenHearts = 0;
    S.riskPactActive = false;
    S.goldenShield = false;
    S.worldDrops = [];
    S.tickMs = getEffectiveTickMs();
    Fn.renderHudPotions(getGameNow());
    Fn.updateAlchemyReadyBadge();
    Fn.closeBossMinigame();
    Fn.syncBossHUD();
    S.tetrisEvent = null;
    S.paintEvent = null;
    S.glitchEvent = null;
    S.wormEvent = null;
    S.captchaEvent = null;
    S.randomEffect = null;
    S.nextRandomEffectAt = 0;
    S.nextEffectScore = 5;
    S.currentRoom = 'main';
    S.mainDoorOpen = false;
    S.surviveDoorOpen = false;
    S.escapeDoorOpen = false;
    S.finalDoorOpen = false;
    S.finalSealed = false;
    S.surviveTimer = null;
    S.rainbowApple = null;
    S.redEntryBolt = null;
    S.redGauntlet = null;
    S.redGauntlet2 = null;
    S.redGauntlet3 = null;
    S.redGauntlet4 = null;
    S.impactFrameUntil = 0;
    S.snakeBoss = null;
    S.burnDebuffUntil = 0;
    Fn.closeBossMinigame();
    Fn.syncBossHUD();
    S.camX = CANVAS_W / 2;
    S.camY = CANVAS_H / 2;
    phaseBadge.textContent = 'ХАОС 2×';
    eventTimerBadge.classList.add('hidden');
    boardFrame.classList.remove('cutscene-active');
    pauseOverlay.classList.add('hidden');
    pauseBtn.classList.add('hidden');
    S.isPaused = false;
    S.totalTimeStopFrozenMs = 0;
    S.healProgress = 0;
    S.healCombo = 1;
    updateHeartsUI();
    updateMobileControlsVisibility();

    if (!S.isPractice && S.profile) {
      S.profile.totalRuns = (S.profile.totalRuns || 0) + 1;
      S.profile.totalPlaySec = (S.profile.totalPlaySec || 0) + runSec;
      S.profile.bestCombo = Math.max(S.profile.bestCombo || 1, S.runMaxCombo || 1);
      if (won && hadDefeatedBoss && !S.sandboxAdminUsed) {
        const allowSaveWinLoot = !S.loadedFromSave || !Fn.consumeSaveDupeBossWin || Fn.consumeSaveDupeBossWin();
        S.profile.wins = (S.profile.wins || 0) + 1;
        if (!S.loadedFromSave) {
          if (!Array.isArray(S.profile.wonDifficulties)) S.profile.wonDifficulties = [];
          const dKey = S.settings && S.settings.difficulty ? S.settings.difficulty : 'normal';
          if (!S.profile.wonDifficulties.includes(dKey)) S.profile.wonDifficulties.push(dKey);
        }
        if (allowSaveWinLoot) {
          Fn.tryDropIngredient('crimson_scale', CANVAS_W / 2, CANVAS_H / 2, 1.0);
          if (S.settings.difficulty === 'pain' || S.settings.difficulty === 'hell') {
            Fn.tryDropIngredient('rainbow_scale', CANVAS_W / 2 + 24, CANVAS_H / 2, 1.0);
          }
          if (Fn.grantEddi) {
            const winEddiByDiff = {
              ultra_easy: 1500,
              easy: 2500,
              normal: 3500,
              hard: 5500,
              pain: 10000,
              hell: 16000,
            };
            const dKey = (S.settings && S.settings.difficulty) || 'normal';
            Fn.grantEddi(winEddiByDiff[dKey] || 3500);
          }
          if (hadRiskPact) {
            S.profile.permMaxHearts = 4;
            if (S.alchemy && S.alchemy.maxSlots < 4) {
              S.alchemy.maxSlots = 4;
              Fn.normalizeAlchemyLoadout();
              Fn.saveAlchemy();
              Fn.renderHudPotions();
            }
          }
        }
        if (!S.loadedFromSave) {
          if (Fn.unlockSkin) Fn.unlockSkin('crimson_boss');
          if (Fn.unlockAchievement) {
            if (S.settings.difficulty === 'pain') Fn.unlockAchievement('hell_pain');
            if (S.settings.difficulty === 'hell') Fn.unlockAchievement('hell_hell');
          }
        }
        if (Fn.recordStageClear) {
          ['boss_p1', 'boss_p2', 'boss_p3_1', 'boss_p3_2', 'boss_p3_3'].forEach((id) => Fn.recordStageClear(id));
        }
      }
      if (!S.isPractice && !won && Fn.recordStageDeath) {
        Fn.recordStageDeath(S.lastDamageSource || 'Стена арены');
      }
      if (Fn.onRunFinishedForLoan) Fn.onRunFinishedForLoan();
      Fn.saveProfile();
    }
    if (Fn.renderArtifactsHud) Fn.renderArtifactsHud();
    if (Fn.syncEventHudBar) Fn.syncEventHudBar(getWorldNow());
    if (Fn.refreshSaveUi) Fn.refreshSaveUi();

    if (!S.isPractice && !S.sandboxAdminUsed && !S.loadedFromSave && S.score > S.bestScore) {
      S.bestScore = S.score;
      localStorage.setItem(STORAGE_BEST_KEY, String(S.bestScore));
      bestScoreEl.textContent = String(S.bestScore);
    }

    if (won) {
      window.SnakeAudio.playWin();
    } else {
      window.SnakeAudio.playGameOver();
      S.shakeIntensity = 8;
    }

    overlayTitleEl.textContent = won
      ? hadDefeatedDog
        ? (hadDefeatedDogInfernum ? '🐉 DoG ИНФЕРНУМ ПОВЕРЖЕН!' : '🐉 ПОЖИРАТЕЛЬ БОГОВ ПОВЕРЖЕН!')
        : hadDefeatedBoss
          ? '🏆 ЗМЕЯ 2 ПОВЕРЖЕНА!'
          : '🏆 ПОБЕДА!'
      : 'GAME OVER';
    finalScoreEl.textContent = String(S.score);
    finalBestEl.textContent = String(S.bestScore);
    if (finalTimeEl && Fn.formatDuration) finalTimeEl.textContent = Fn.formatDuration(runSec);
    if (finalComboEl) finalComboEl.textContent = `×${(S.runMaxCombo || 1).toFixed(1)}`;
    if (runSummaryKillerEl) {
      const diffLbl = getDifficulty().label;
      const saveNote = S.loadedFromSave ? ' · ⭐ SAVE (без хардкорных ачивок)' : '';
      runSummaryKillerEl.textContent = won
        ? (hadRiskPact
            ? `☠ ПАКТ РИСКА ВЫПОЛНЕН · ${diffLbl}!${saveNote}`
            : S.isPractice
              ? `ПРАКТИКА ЗАВЕРШЕНА · ${diffLbl}`
              : `⚔ ФИНАЛ ПРОЙДЕН · ${diffLbl}!${saveNote}`)
        : `Причина: ${S.lastDamageSource || 'Стена арены'}${saveNote}`;
      runSummaryKillerEl.classList.remove('hidden');
    }
    if (runSummaryMetaEl) runSummaryMetaEl.classList.remove('hidden');
    if (runLootLineEl) {
      const lootEntries = Object.entries(S.runLoot || {});
      const bonusParts = [];
      if (won && hadDefeatedBoss && !S.isPractice) {
        const dKey = (S.settings && S.settings.difficulty) || 'normal';
        const dogEddiMap = { ultra_easy: 15000, easy: 20000, normal: 25000, hard: 35000, pain: 45000, hell: 65000 };
        const winEddiMap = { ultra_easy: 1500, easy: 2500, normal: 3500, hard: 5500, pain: 10000, hell: 16000 };
        const shownEddi = hadDefeatedDog ? (dogEddiMap[dKey] || 25000) : (winEddiMap[dKey] || 3500);
        bonusParts.push(`€$ +${shownEddi.toLocaleString('ru-RU')}`);
        if (hadRiskPact) bonusParts.push('4-е ❤️ и слот открыты');
      }
      if (lootEntries.length > 0 || bonusParts.length > 0) {
        const lootText = lootEntries
          .map(([id, qty]) => `${INGREDIENTS[id] ? INGREDIENTS[id].name : id} ×${qty}`)
          .join(' · ');
        const combined = [lootText, ...bonusParts].filter(Boolean).join(' · ');
        runLootLineEl.textContent = `${won ? 'Награда' : 'Добыто'}: ${combined}`;
        runLootLineEl.classList.remove('hidden');
      } else {
        runLootLineEl.classList.add('hidden');
      }
    }
    const mc = document.getElementById('menu-card');
    if (mc) {
      mc.classList.remove('mode-idle');
      mc.classList.add('mode-summary');
      mc.classList.toggle('mode-won', Boolean(won));
    }
    if (overlayMenuBtn) overlayMenuBtn.classList.remove('hidden');
    overlayStatsEl.classList.remove('hidden');
    if (menuSnackBannerEl) menuSnackBannerEl.classList.add('hidden');
    overlayHintEl.textContent = 'Пробел или R — быстрый рестарт';
    playBtn.textContent = '↻ РЕСТАРТ [R]';
    overlayEl.classList.remove('hidden');
    if (Fn.syncHandheldChrome) Fn.syncHandheldChrome();
  }

  function winGame() {
    endGame(true);
  }

  function queueDirection(newDir) {
    if (S.state !== 'playing') return;
    if (Fn.isBoxStealthActive && Fn.isBoxStealthActive(getGameNow())) return;
    if (S.minesweeper && S.minesweeper.phase === 'intro') return;
    if (S.timeStop && S.timeStop.phase === 'frozen') return;
    if (S.randomEffect && S.randomEffect.kind === 'fake_apples') return;
    if (S.bossMinigame) return;
    if (S.dogBoss && S.dogBoss.intro) return;
    if (
      !(Fn.isInRickPocketArena && Fn.isInRickPocketArena()) &&
      S.snakeBoss &&
      (S.snakeBoss.subState === 'intro' ||
        S.snakeBoss.subState === 'rainbow_cutscene' ||
        S.snakeBoss.subState === 'pizza_intro' ||
        S.snakeBoss.subState === 'powerup' ||
        S.snakeBoss.subState === 'shell_crack')
    ) {
      return;
    }

    // Умная очередь поворотов в стиле Google Snake:
    // - до 3 быстрых поворотов подряд (разворот U-turn и зигзаги не теряются)
    // - если успел нажать не туда перед тиком — можно сразу скорректировать направление
    // - нельзя случайно развернуться на 180° в собственную шею
    const q = S.inputQueue;
    if (q.length === 0) {
      const isSame = newDir.x === S.dir.x && newDir.y === S.dir.y;
      const isOpposite = newDir.x === -S.dir.x && newDir.y === -S.dir.y;
      if (!isSame && !isOpposite) {
        q.push(newDir);
      }
      return;
    }

    const lastDir = q[q.length - 1];
    if (newDir.x === lastDir.x && newDir.y === lastDir.y) return;

    const prevRef = q.length >= 2 ? q[q.length - 2] : S.dir;
    const oppositeToLast = newDir.x === -lastDir.x && newDir.y === -lastDir.y;
    const validForPrev =
      !(newDir.x === prevRef.x && newDir.y === prevRef.y) &&
      !(newDir.x === -prevRef.x && newDir.y === -prevRef.y);

    if (oppositeToLast && validForPrev) {
      // Корректировка ещё не выполненного поворота (например Up -> Down при движении Right)
      q[q.length - 1] = newDir;
      return;
    }

    if (!oppositeToLast && q.length < 3) {
      q.push(newDir);
    }
  }

  function generateLightningBolt(x1, y1, x2, y2) {
    const pts = [{ x: x1, y: y1 }];
    const segments = 9;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const jitter = (1 - Math.abs(t - 0.5)) * 46;
      pts.push({
        x: lerp(x1, x2, t) + (Math.random() - 0.5) * jitter,
        y: lerp(y1, y2, t) + (Math.random() - 0.5) * 14,
      });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  }

  function startCutscene(appleCell) {
    S.state = 'cutscene';
    S.apples = [];
    boardFrame.classList.add('cutscene-active');
    window.SnakeAudio.playCutsceneCharge();

    const focusX = (appleCell.x + 0.5) * BASE_CELL;
    const focusY = (appleCell.y + 0.5) * BASE_CELL;

    S.cutscene = {
      startTime: getGameNow(),
      duration: 3100,
      focusX,
      focusY,
      appleX: focusX,
      appleY: focusY,
      burstTriggered: false,
      lightningTriggered: false,
      lightningBolt: [],
      flyingApples: [], // { startX, startY, targetX, targetY, typeIndex, delay, landed }
    };
  }

  function expandArenaToChaos(now) {
    S.chaosMode = true;
    const oldCols = S.cols;
    const oldRows = S.rows;
    S.cols = BASE_COLS * 2; // 34
    S.rows = BASE_ROWS * 2; // 30
    S.cellSize = BASE_CELL / 2; // 18
    S.tickMs = getEffectiveTickMs();

    // Переносим змейку в центр новой 2x арены
    const offsetX = Math.floor(oldCols / 2);
    const offsetY = Math.floor(oldRows / 2);
    S.snake = S.snake.map((seg) => ({
      x: seg.x + offsetX,
      y: seg.y + offsetY,
    }));

    // Увеличиваем змейку (+4 сегмента сзади)
    for (let i = 0; i < 4; i++) {
      const tail = S.snake[S.snake.length - 1];
      const prev = S.snake[S.snake.length - 2] || tail;
      const dx = Math.sign(tail.x - prev.x) || -S.dir.x;
      const dy = Math.sign(tail.y - prev.y) || -S.dir.y;
      const candidate = {
        x: clamp(tail.x + dx, 0, S.cols - 1),
        y: clamp(tail.y + dy, 0, S.rows - 1),
      };
      if (!S.snake.some((s) => s.x === candidate.x && s.y === candidate.y)) {
        S.snake.push(candidate);
      }
    }
    S.prevSnake = S.snake.map((seg) => ({ ...seg }));

    document.body.classList.add('chaos-mode');
    gameWrapper.classList.add('chaos-mode');
    phaseBadge.classList.remove('hidden');

    // Спавним 5 цветных яблок и запускаем их падение на клетки
    S.apples = [];
    for (let i = 0; i < APPLE_TYPES.length; i++) {
      const spawned = spawnChaosApple(i, now + 1000);
      if (spawned && S.cutscene) {
        S.cutscene.flyingApples.push({
          startX: S.cutscene.appleX,
          startY: S.cutscene.appleY - 56,
          targetX: (spawned.x + 0.5) * S.cellSize,
          targetY: (spawned.y + 0.5) * S.cellSize,
          typeIndex: i,
          delay: i * 90,
          landed: false,
          appleRef: spawned,
        });
        window.SnakeAudio.playAppleLand(0.35 + i * 0.08);
      }
    }
  }

  function updateCutscene(now) {
    const elapsed = now - S.cutscene.startTime;
    const total = S.cutscene.duration;

    // 1) Взрыв яблока (1150 мс)
    if (elapsed >= 1150 && !S.cutscene.burstTriggered) {
      S.cutscene.burstTriggered = true;
      window.SnakeAudio.playAppleBurst();
      S.shakeIntensity = 6;
      APPLE_TYPES.forEach((t) => {
        spawnParticles(S.cutscene.appleX, S.cutscene.appleY - 56, t.body, 10, 210, 4.5);
      });
      spawnRing(S.cutscene.appleX, S.cutscene.appleY - 56, '#ffffff', 60);
    }

    // 2) Удар молнии и трансформация арены (1850 мс)
    if (elapsed >= 1850 && !S.cutscene.lightningTriggered) {
      S.cutscene.lightningTriggered = true;
      window.SnakeAudio.playLightning();
      S.flashAlpha = 0.85;
      S.flashColor = '#e0aaff';
      S.shakeIntensity = 15;

      const head = S.snake[0];
      const hx = (head.x + 0.5) * S.cellSize;
      const hy = (head.y + 0.5) * S.cellSize;
      S.cutscene.lightningBolt = generateLightningBolt(hx + (Math.random() - 0.5) * 80, -10, hx, hy);

      spawnParticles(hx, hy, '#00e5ff', 24, 240, 4);
      spawnParticles(hx, hy, '#e0aaff', 20, 200, 5);
      spawnRing(hx, hy, '#00e5ff', 75);

      expandArenaToChaos(now);
    }

    // Плавный переход цвета арены в фиолетовый
    if (elapsed >= 1850) {
      const colorT = clamp((elapsed - 1850) / 950, 0, 1);
      S.boardPurpleMix = easeInOutCubic(colorT);
    }

    // Приземление летящих яблок
    if (S.cutscene.flyingApples.length > 0) {
      const flightElapsed = elapsed - 1850;
      S.cutscene.flyingApples.forEach((fa) => {
        const t = clamp((flightElapsed - fa.delay) / 680, 0, 1);
        if (t >= 1 && !fa.landed) {
          fa.landed = true;
          const color = APPLE_TYPES[fa.typeIndex].body;
          spawnParticles(fa.targetX, fa.targetY, color, 8, 90, 3);
          spawnRing(fa.targetX, fa.targetY, color, 20);
        }
      });
    }

    // Завершение катсцены
    if (elapsed >= total) {
      S.state = 'playing';
      S.cutscene = null;
      S.boardPurpleMix = 1;
      boardFrame.classList.remove('cutscene-active');
      S.lastTickTime = getGameNow();
      S.nextRandomEffectAt = S.lastTickTime + 10000;
      S.nextEffectScore = S.score + 5;
      if (Fn.unlockAchievement) Fn.unlockAchievement('what_the_hell');
      showEventToast(
        '⚡ Фиолетовая арена 2x!',
        '5 цветных яблок, повышенная скорость и телепорты',
        '#c77dff'
      );
    }
  }

  function startVictoryCutscene(now, vx, vy, opts = null) {
    const hadRiskPact = Boolean(S.riskPactActive);
    const hadDefeatedDog = Boolean(opts && opts.hadDefeatedDog);
    const hadDefeatedDogInfernum = Boolean(opts && opts.hadDefeatedDogInfernum);
    S.state = 'victory_cutscene';
    S.snakeBoss = null;
    S.burnDebuffUntil = 0;
    S.victoryCutscene = {
      startTime: now,
      runEndAt: now,
      duration: 4600,
      ax: vx,
      ay: vy,
      nextFireworkAt: now + 620,
      fanfarePlayed: false,
      hadDefeatedBoss: true,
      hadDefeatedDog,
      hadDefeatedDogInfernum,
      hadRiskPact,
    };
    S.impactFrameUntil = now + 150;
    S.flashColor = hadDefeatedDog ? '#c084fc' : '#ffffff';
    S.flashAlpha = 0.88;
    S.shakeIntensity = 18;
    pauseBtn.classList.add('hidden');
    eventTimerBadge.classList.add('hidden');
    boardFrame.classList.add('cutscene-active');
    Fn.syncBossHUD();
    if (Fn.syncEventHudBar) Fn.syncEventHudBar(getWorldNow());
    updateMobileControlsVisibility();
    if (Fn.syncHandheldChrome) Fn.syncHandheldChrome();
    spawnRing(vx, vy, hadDefeatedDog ? '#c084fc' : '#ffd60a', 82);
    spawnRing(vx, vy, '#00e5ff', 60);
    spawnParticles(vx, vy, hadDefeatedDog ? '#c084fc' : '#ffd60a', 36, 290, 4.8);
    spawnParticles(vx, vy, '#ff1e8a', 26, 240, 4.2);
    window.SnakeAudio.playBossPowerUp();
    window.SnakeAudio.playMinecraftApple();
    if (window.SnakeAudio.playRainbowSurge) window.SnakeAudio.playRainbowSurge();
    showEventToast(
      hadDefeatedDog ? '🐉 ПОБЕДА НАД ПОЖИРАТЕЛЕМ БОГОВ!' : '🌈 ФИНАЛЬНАЯ ПОБЕДА!',
      hadDefeatedDog ? 'Космический бог пал на Синей арене!' : 'Змея 2 повержена навсегда!',
      hadDefeatedDog ? '#c084fc' : '#ffd60a'
    );
  }

  function updateVictoryCutscene(now) {
    const vc = S.victoryCutscene;
    if (!vc) return;
    const elapsed = now - vc.startTime;

    if (elapsed >= 1650 && !vc.fanfarePlayed) {
      vc.fanfarePlayed = true;
      if (window.SnakeAudio.playVictoryFanfare) window.SnakeAudio.playVictoryFanfare();
    }

    if (elapsed >= 550 && elapsed < vc.duration - 450 && now >= vc.nextFireworkAt) {
      const mobile = Boolean(S.isTouchPerfMode);
      vc.nextFireworkAt = now + (mobile ? 430 : 300);
      const axMin = vc.hadDefeatedDog ? BOSS_XMIN : FINAL_XMIN;
      const axMax = vc.hadDefeatedDog ? BOSS_XMAX : FINAL_XMAX;
      const ayMin = vc.hadDefeatedDog ? BOSS_YMIN : FINAL_YMIN;
      const ayMax = vc.hadDefeatedDog ? BOSS_YMAX : FINAL_YMAX;
      const fx = (axMin + 3 + Math.random() * Math.max(6, axMax - axMin - 9)) * S.cellSize;
      const fy = (ayMin + 3 + Math.random() * Math.max(6, ayMax - ayMin - 6)) * S.cellSize;
      const colors = ['#ffd60a', '#00e5ff', '#ff2a85', '#30d158', '#bf5af2', '#ff9500'];
      const col1 = colors[Math.floor(Math.random() * colors.length)];
      const col2 = colors[Math.floor(Math.random() * colors.length)];
      spawnRing(fx, fy, col1, mobile ? 50 : 66);
      spawnParticles(fx, fy, col1, mobile ? 12 : 22, 210, 3.8);
      spawnParticles(fx, fy, col2, mobile ? 8 : 14, 160, 3.2);
      if (window.SnakeAudio.playFireworkPop) window.SnakeAudio.playFireworkPop();
    }

    if (elapsed >= vc.duration) {
      endGame(true);
    }
  }

  function isInMain(x, y) {
    return x >= 0 && x < S.cols && y >= 0 && y < S.rows;
  }

  function isInRedCorridor(x, y) {
    const leftShaft = x >= 15 && x <= 17 && y >= -8 && y <= -1;
    const topBridge = x >= 15 && x <= 55 && y >= -8 && y <= -6;
    const rightShaft = x >= 53 && x <= 55 && y >= -8 && y <= -1;
    return leftShaft || topBridge || rightShaft;
  }

  function isInSurvive(x, y) {
    return x >= 38 && x <= 71 && y >= 0 && y <= 29;
  }

  function isInBlueCorridor(x, y) {
    return x >= 72 && x <= 83 && y >= 13 && y <= 16;
  }

  function isInBoss(x, y) {
    return x >= 84 && x <= 123 && y >= -3 && y <= 32;
  }

  function isInEscapeCorridor(x, y) {
    return x >= ESCAPE_XMIN && x <= ESCAPE_XMAX && y >= ESCAPE_YMIN && y <= ESCAPE_YMAX;
  }

  function isInFinalArena(x, y) {
    return x >= FINAL_XMIN && x <= FINAL_XMAX && y >= FINAL_YMIN && y <= FINAL_YMAX;
  }

  function isCellWalkable(x, y) {
    if (!S.chaosMode) return isInMain(x, y);
    // Во время боя с Пожирателем Богов оба выхода из Синей арены запечатаны
    if (S.dogBoss) return isInBoss(x, y);
    if (isInMain(x, y)) return true;
    if (S.mainDoorOpen && (isInRedCorridor(x, y) || isInSurvive(x, y))) {
      if (S.currentRoom === 'survive' && !S.surviveDoorOpen && isInRedCorridor(x, y)) return false;
      return true;
    }
    if (S.surviveDoorOpen && (isInBlueCorridor(x, y) || isInBoss(x, y))) {
      if ((S.snakeBoss || S.snake2DefeatedInRun) && S.snake.length > 0 && isInBoss(S.snake[0].x, S.snake[0].y) && isInBlueCorridor(x, y)) {
        return false;
      }
      if (!S.snake2DefeatedInRun && S.escapeDoorOpen && S.snake.length > 0 && (isInEscapeCorridor(S.snake[0].x, S.snake[0].y) || isInFinalArena(S.snake[0].x, S.snake[0].y)) && isInBoss(x, y)) {
        return x >= BOSS_XMAX - 2;
      }
      return true;
    }
    if (S.escapeDoorOpen && isInEscapeCorridor(x, y)) {
      if (S.finalSealed && S.snake.length > 0 && isInFinalArena(S.snake[0].x, S.snake[0].y)) {
        return false;
      }
      return true;
    }
    if (S.finalDoorOpen && isInFinalArena(x, y)) return true;
    return false;
  }

  function getRoomBounds(x, y) {
    if (isInMain(x, y)) return { xMin: 0, xMax: S.cols - 1, yMin: 0, yMax: S.rows - 1 };
    if (isInSurvive(x, y)) return { xMin: 38, xMax: 71, yMin: 0, yMax: 29 };
    if (isInBoss(x, y)) return { xMin: 84, xMax: 123, yMin: -3, yMax: 32 };
    if (isInFinalArena(x, y)) return { xMin: FINAL_XMIN, xMax: FINAL_XMAX, yMin: FINAL_YMIN, yMax: FINAL_YMAX };
    return null;
  }

  function step(now) {
    if (Fn.isBoxStealthActive && Fn.isBoxStealthActive(now)) {
      S.prevSnake = S.snake.map((seg) => ({ ...seg }));
      S.inputQueue = [];
      return;
    }
    if (S.inputQueue.length > 0) {
      S.dir = S.inputQueue.shift();
      window.SnakeAudio.playTurn();
    }

    const head = S.snake[0];

    // Портальная пушка (обычная ИЛИ апгрейд Рика Санчеза): ставит порталы на стенах!
    const isRickGun = Boolean(Fn.isRickPortalGunActive && Fn.isRickPortalGunActive());
    const hasAnyPortalGun = Boolean(S.hasPortalGun || isRickGun);
    const inPocket = Boolean(Fn.isInRickPocketArena && Fn.isInRickPocketArena());
    const portalBounds = hasAnyPortalGun && !inPocket ? getRoomBounds(head.x, head.y) : null;
    if (hasAnyPortalGun && !inPocket && portalBounds) {
      let dist = Infinity;
      let wallSide = '';
      let entry = null;
      let exit = null;

      if (S.dir.x === 1) {
        dist = portalBounds.xMax - head.x;
        wallSide = 'right';
        entry = { x: portalBounds.xMax, y: head.y };
        exit = { x: portalBounds.xMin, y: head.y };
      } else if (S.dir.x === -1) {
        dist = head.x - portalBounds.xMin;
        wallSide = 'left';
        entry = { x: portalBounds.xMin, y: head.y };
        exit = { x: portalBounds.xMax, y: head.y };
      } else if (S.dir.y === 1) {
        dist = portalBounds.yMax - head.y;
        wallSide = 'bottom';
        entry = { x: head.x, y: portalBounds.yMax };
        exit = { x: head.x, y: portalBounds.yMin };
      } else if (S.dir.y === -1) {
        dist = head.y - portalBounds.yMin;
        wallSide = 'top';
        entry = { x: head.x, y: portalBounds.yMin };
        exit = { x: head.x, y: portalBounds.yMax };
      }

      // Не ставим портал на открытый проход в другую комнату
      const isOpenDoor =
        (S.mainDoorOpen && wallSide === 'top' && isInMain(head.x, head.y) && head.x >= 15 && head.x <= 17) ||
        (S.surviveDoorOpen && wallSide === 'right' && isInSurvive(head.x, head.y) && head.y >= 13 && head.y <= 16);

      if (
        !isOpenDoor &&
        dist <= 2 &&
        entry &&
        (!S.portals ||
          S.portals.wallSide !== wallSide ||
          S.portals.entry.x !== entry.x ||
          S.portals.entry.y !== entry.y)
      ) {
        const gx = (head.x + 0.5) * S.cellSize;
        const gy = (head.y + 0.5) * S.cellSize;
        const ex = (entry.x + 0.5) * S.cellSize + S.dir.x * (S.cellSize * 0.45);
        const ey = (entry.y + 0.5) * S.cellSize + S.dir.y * (S.cellSize * 0.45);
        const ox = (exit.x + 0.5) * S.cellSize - S.dir.x * (S.cellSize * 0.45);
        const oy = (exit.y + 0.5) * S.cellSize - S.dir.y * (S.cellSize * 0.45);

        S.portals = {
          wallSide,
          entry,
          exit,
          entryPx: { x: ex, y: ey },
          exitPx: { x: ox, y: oy },
          firedAt: now,
          orbDuration: 180,
          gunOrigin: { x: gx, y: gy },
        };
        window.SnakeAudio.playPortalWarp();
      }
    }

    const nextHead = { x: head.x + S.dir.x, y: head.y + S.dir.y };

    // Столкновение со стенами (в коридорах перехода и побега умереть нельзя — просто упираемся в стену)
    const inCorridor =
      isInRedCorridor(head.x, head.y) ||
      isInBlueCorridor(head.x, head.y) ||
      isInEscapeCorridor(head.x, head.y);
    if (!isCellWalkable(nextHead.x, nextHead.y)) {
      if (inCorridor) {
        return;
      } else if (inPocket) {
        // В карманной арене Рика стены безопасно оборачиваются
        nextHead.x = (nextHead.x + S.cols) % S.cols;
        nextHead.y = (nextHead.y + S.rows) % S.rows;
      } else if (hasAnyPortalGun && portalBounds) {
        const entryX = (head.x + 0.5) * S.cellSize;
        const entryY = (head.y + 0.5) * S.cellSize;
        if (nextHead.x < portalBounds.xMin) nextHead.x = portalBounds.xMax;
        else if (nextHead.x > portalBounds.xMax) nextHead.x = portalBounds.xMin;
        if (nextHead.y < portalBounds.yMin) nextHead.y = portalBounds.yMax;
        else if (nextHead.y > portalBounds.yMax) nextHead.y = portalBounds.yMin;
        const exitX = (nextHead.x + 0.5) * S.cellSize;
        const exitY = (nextHead.y + 0.5) * S.cellSize;

        const cA = isRickGun ? '#22c55e' : '#00c7ff';
        const cB = isRickGun ? '#4ade80' : '#ff9500';
        spawnRing(entryX, entryY, cA, 28);
        spawnParticles(entryX, entryY, cA, 10 + S.portalMomentum * 3, 140, 3);
        spawnRing(exitX, exitY, cB, 28);
        spawnParticles(exitX, exitY, cB, 10 + S.portalMomentum * 3, 140, 3);

        // Накопление инерции ТОЛЬКО при повторном проходе через те же самые порталы!
        const pairKey = S.dir.x !== 0 ? `H:${head.y}` : `V:${head.x}`;
        if (now < S.portalBoostUntil && pairKey === S.lastPortalPairKey) {
          S.portalMomentum = Math.min(4, S.portalMomentum + 1);
        } else {
          S.portalMomentum = 1;
        }
        S.lastPortalPairKey = pairKey;
        S.tickMs = getEffectiveTickMs();

        // Таймер инерции подстраивается под размер текущей арены и скорость змейки
        const axisSpan =
          S.dir.x !== 0
            ? portalBounds.xMax - portalBounds.xMin + 1
            : portalBounds.yMax - portalBounds.yMin + 1;
        const crossMs = axisSpan * S.tickMs;
        S.portalBoostUntil = now + Math.max(2400, Math.round(crossMs + 1100));

        window.SnakeAudio.playPortalWarp(1 + S.portalMomentum * 0.16);
        if (S.portalMomentum >= 2) {
          showEventToast(
            `🚀 Инерция портала x${S.portalMomentum}!`,
            'Скорость резко возросла!',
            '#00c7ff'
          );
        }
        // Перегрузка порталов x4 → шанс выбросить Колбу Рика!
        if (S.portalMomentum >= 4 && S.artRun && !S.artRun.rickFlaskDrop && !S.alchemy.ingredients.rick_flask) {
          S.artRun.rickFlaskDrop = { x: exitX, y: exitY, until: getGameNow() + 9000 };
          window.SnakeAudio.playRickPortal();
          showEventToast('🧪 СБОЙ ПОРТАЛА!', 'Из зелёной щели выпала Колба Рика!', '#4ade80');
        }
      } else if (inPocket) {
        nextHead.x = (nextHead.x + S.cols) % S.cols;
        nextHead.y = (nextHead.y + S.rows) % S.rows;
      } else if (S.godMode && isInMain(head.x, head.y)) {
        nextHead.x = (nextHead.x + S.cols) % S.cols;
        nextHead.y = (nextHead.y + S.rows) % S.rows;
      } else if (S.godMode && isInSurvive(head.x, head.y)) {
        nextHead.x = clamp(nextHead.x, 38, 71);
        nextHead.y = clamp(nextHead.y, 0, 29);
      } else if (S.godMode && isInBoss(head.x, head.y)) {
        nextHead.x = clamp(nextHead.x, 84, 123);
        nextHead.y = clamp(nextHead.y, -3, 32);
      } else if (S.godMode && isInFinalArena(head.x, head.y)) {
        nextHead.x = clamp(nextHead.x, FINAL_XMIN, FINAL_XMAX);
        nextHead.y = clamp(nextHead.y, FINAL_YMIN, FINAL_YMAX);
      } else {
        if (triggerRewindTotemSave(now)) return;
        S.lastDamageSource = 'Стена арены';
        endGame(false);
        return;
      }
    }

    // Не позволяем игроку проходить сквозь тело Красной Змеи на фазах без тарана (или обрабатываем зажим Фазы 2)!
    if (
      !inPocket &&
      S.dogBoss &&
      S.dogBoss.victoryApple &&
      nextHead.x === S.dogBoss.victoryApple.x &&
      nextHead.y === S.dogBoss.victoryApple.y
    ) {
      const vx = (S.dogBoss.victoryApple.x + 0.5) * S.cellSize;
      const vy = (S.dogBoss.victoryApple.y + 0.5) * S.cellSize;
      const wasInf = Boolean(S.dogBoss.wasInfernum);
      const hadRisk = Boolean(S.dogBoss.hadRiskOnVictory || S.riskPactActive);
      S.dogBoss = null;
      if (Fn.getEffectiveTickMs) S.tickMs = Fn.getEffectiveTickMs();
      S.score += 100;
      scoreEl.textContent = String(S.score);
      startVictoryCutscene(getGameNow(), vx, vy, {
        hadDefeatedDog: true,
        hadDefeatedDogInfernum: wasInf,
      });
      if (S.victoryCutscene) S.victoryCutscene.hadRiskPact = hadRisk;
      return;
    }

    if (
      !inPocket &&
      S.snakeBoss &&
      (S.snakeBoss.subState === 'prologue' ||
        S.snakeBoss.subState === 'phase1' ||
        S.snakeBoss.subState === 'phase2' ||
        S.snakeBoss.subState === 'phase3_1' ||
        S.snakeBoss.subState === 'phase3_3_wait' ||
        S.snakeBoss.subState === 'phase3_3') &&
      S.snakeBoss.segments.some((s) => s.x === nextHead.x && s.y === nextHead.y)
    ) {
      if ((S.portalMomentum >= 4 || S.enteredBossAtMaxPortal) && Fn.unlockAchievement) {
        Fn.unlockAchievement('terminal_velocity');
        S.enteredBossAtMaxPortal = false;
      }
      if (S.snakeBoss.subState === 'phase2' && S.snakeBoss.p2) {
        if (S.snakeBoss.p2.cycleStage === 'clamp_window') {
          Fn.triggerBossPhase2ClampHit(U.getBossNow(), S.snakeBoss);
          return;
        }
        if (!S.snakeBoss.p2.miniWon) {
          Fn.triggerBossPunishLaser(U.getBossNow(), S.snakeBoss, 'Попытка зажать без победы в шаре «?»!');
        } else {
          damagePlayer(getWorldNow(), 1);
        }
      } else {
        damagePlayer(now, 1);
      }
      const ix = (nextHead.x + 0.5) * S.cellSize;
      const iy = (nextHead.y + 0.5) * S.cellSize;
      spawnRing(ix, iy, '#ff3b30', 30);
      spawnParticles(ix, iy, '#ff4d6d', 12, 150, 3);
      window.SnakeAudio.playBossParry();
      if (S.state !== 'playing') return;

      const perpDirs = [
        { x: -S.dir.y, y: S.dir.x },
        { x: S.dir.y, y: -S.dir.x },
      ];
      let deflected = false;
      for (const pd of perpDirs) {
        const cx = head.x + pd.x;
        const cy = head.y + pd.y;
        if (
          isCellWalkable(cx, cy) &&
          !S.snakeBoss.segments.some((s) => s.x === cx && s.y === cy) &&
          !S.snake.some((s, idx) => idx < S.snake.length - 1 && s.x === cx && s.y === cy)
        ) {
          S.dir = pd;
          nextHead.x = cx;
          nextHead.y = cy;
          deflected = true;
          break;
        }
      }
      if (!deflected) return;
    }

    const touchedRainbow =
      Boolean(S.rainbowApple) && nextHead.x === S.rainbowApple.x && nextHead.y === S.rainbowApple.y;
    const touchedBossRainbow =
      Boolean(S.snakeBoss && S.snakeBoss.rainbowApple) &&
      nextHead.x === S.snakeBoss.rainbowApple.x &&
      nextHead.y === S.snakeBoss.rainbowApple.y;
    const bossGrayIdx = S.snakeBoss
      ? S.snakeBoss.grayApples.findIndex((a) => a.x === nextHead.x && a.y === nextHead.y)
      : -1;
    const bossGrayApple = bossGrayIdx !== -1 ? S.snakeBoss.grayApples[bossGrayIdx] : null;
    const eatenIdx = S.apples.findIndex((a) => a.x === nextHead.x && a.y === nextHead.y);
    const willEatBossGray = Boolean(bossGrayApple) && !bossGrayApple.isDecoy;
    const willEatBossDecoy = Boolean(bossGrayApple && bossGrayApple.isDecoy);
    const willEat = eatenIdx !== -1;
    const willGrow = willEat || willEatBossGray;

    // Столкновение с собой (в коридорах перехода, кармане Рика, под Невидимостью V и Призрачной вуалью не умираем)
    const isVInvis = Boolean(Fn.isInvisActive && Fn.isInvisActive(getGameNow()));
    if (!S.godMode && !inCorridor && !inPocket && !isVInvis && !isPhantomPotionActive(now)) {
      const bodyLimit = willGrow ? S.snake.length : S.snake.length - 1;
      for (let i = 0; i < bodyLimit; i++) {
        if (S.snake[i].x === nextHead.x && S.snake[i].y === nextHead.y) {
          if (triggerRewindTotemSave(now)) return;
          S.lastDamageSource = 'Свой хвост';
          endGame(false);
          return;
        }
      }
    }

    S.prevSnake = S.snake.map((seg) => ({ ...seg }));
    S.snake.unshift(nextHead);

    // Проверка наступления на бомбу в режиме Сапёра
    if (!inPocket && S.minesweeper && S.minesweeper.phase === 'countdown') {
      const key = `${nextHead.x},${nextHead.y}`;
      if (S.minesweeper.bombs.has(key)) {
        Fn.explodeSingleBomb(nextHead.x, nextHead.y, now);
        if (S.state !== 'playing') return;
      }
    }

    // В режиме хаоса или под Зельем скорости добавляем динамичный след скорости
    if (S.chaosMode || isSpeedPotionActive()) {
      S.speedTrail.push({
        x: (head.x + 0.5) * S.cellSize,
        y: (head.y + 0.5) * S.cellSize,
        life: 1,
        potion: isSpeedPotionActive(),
      });
    }

    if (touchedRainbow) {
      const rx = (S.rainbowApple.x + 0.5) * S.cellSize;
      const ry = (S.rainbowApple.y + 0.5) * S.cellSize;
      const stage = S.rainbowApple.stage || 1;
      const wNow = getWorldNow();
      S.rainbowApple = null;
      // В момент контакта бьёт молния с импакт-фреймом — яблоко НЕ засчитывается!
      S.redEntryBolt = {
        points: generateLightningBolt(rx + (Math.random() - 0.5) * 60, -20, rx, ry),
        startTime: wNow,
        until: wNow + 520,
      };
      S.impactFrameUntil = now + 125;
      S.flashColor = '#ffffff';
      S.flashAlpha = 0.55;
      S.shakeIntensity = Math.max(S.shakeIntensity, 14);
      spawnParticles(rx, ry, '#00e5ff', 22, 210, 4);
      spawnRing(rx, ry, '#ffffff', 46);
      window.SnakeAudio.playStormStrike();
      if (stage === 4) {
        Fn.startRedGauntlet4(wNow);
      } else if (stage === 3) {
        Fn.startRedGauntlet3(wNow);
      } else if (stage === 2) {
        Fn.startRedGauntlet2(wNow);
      } else {
        Fn.startRedGauntlet(wNow);
      }
    }

    if (touchedBossRainbow && S.snakeBoss) {
      const wNow = getWorldNow();
      S.snakeBoss.prevSegments = S.snakeBoss.segments.map((s) => ({ ...s }));
      S.snakeBoss.segments.unshift({ x: S.snakeBoss.rainbowApple.x, y: S.snakeBoss.rainbowApple.y });
      S.snakeBoss.segments.pop();
      Fn.triggerBossPowerUp(wNow, S.snakeBoss);
    }

    if (
      !inPocket &&
      S.dogBoss &&
      S.dogBoss.victoryApple &&
      nextHead.x === S.dogBoss.victoryApple.x &&
      nextHead.y === S.dogBoss.victoryApple.y
    ) {
      const vx = (S.dogBoss.victoryApple.x + 0.5) * S.cellSize;
      const vy = (S.dogBoss.victoryApple.y + 0.5) * S.cellSize;
      const wasInf = Boolean(S.dogBoss.wasInfernum);
      const hadRisk = Boolean(S.dogBoss.hadRiskOnVictory || S.riskPactActive);
      S.dogBoss = null;
      if (Fn.getEffectiveTickMs) S.tickMs = Fn.getEffectiveTickMs();
      S.score += 100;
      scoreEl.textContent = String(S.score);
      startVictoryCutscene(getGameNow(), vx, vy, {
        hadDefeatedDog: true,
        hadDefeatedDogInfernum: wasInf,
      });
      if (S.victoryCutscene) S.victoryCutscene.hadRiskPact = hadRisk;
      return;
    }

    if (
      !inPocket &&
      S.snakeBoss &&
      S.snakeBoss.subState === 'phase3_dissolve' &&
      S.snakeBoss.p3 &&
      S.snakeBoss.p3.victoryApple &&
      nextHead.x === S.snakeBoss.p3.victoryApple.x &&
      nextHead.y === S.snakeBoss.p3.victoryApple.y
    ) {
      const vx = (S.snakeBoss.p3.victoryApple.x + 0.5) * S.cellSize;
      const vy = (S.snakeBoss.p3.victoryApple.y + 0.5) * S.cellSize;
      S.snakeBoss.p3.victoryApple = null;
      S.score += 50;
      scoreEl.textContent = String(S.score);
      startVictoryCutscene(getGameNow(), vx, vy);
      return;
    }

    if (willEatBossDecoy && S.snakeBoss) {
      const dApple = S.snakeBoss.grayApples[bossGrayIdx];
      S.snakeBoss.grayApples.splice(bossGrayIdx, 1);
      const dx = (dApple.x + 0.5) * S.cellSize;
      const dy = (dApple.y + 0.5) * S.cellSize;
      spawnParticles(dx, dy, '#ff5722', 20, 190, 4);
      spawnParticles(dx, dy, '#2b0d12', 14, 140, 3.5);
      spawnRing(dx, dy, '#ff3b30', 38);
      window.SnakeAudio.playExplosion(false);
      S.shakeIntensity = Math.max(S.shakeIntensity, 10);
      damagePlayer(getWorldNow(), 1);
      showEventToast('💣 ТЁМНАЯ ЛОВУШКА!', 'Это была взрывная приманка Змеи!', '#ff3b30');
      if (S.snakeBoss.subState === 'phase2') Fn.spawnBossPhase2Apple(S.snakeBoss);
    } else if (willEatBossGray && S.snakeBoss) {
      const gApple = S.snakeBoss.grayApples[bossGrayIdx];
      S.snakeBoss.grayApples.splice(bossGrayIdx, 1);
      const ptsMult = isGreedPotionActive(now) ? 2 : 1;
      S.score += getDifficulty().applePoints * ptsMult;
      scoreEl.textContent = String(S.score);
      if (S.score >= 25 && Fn.unlockSkin) Fn.unlockSkin('cyber');
      if (!S.isPractice && !S.sandboxAdminUsed && S.score > S.bestScore) {
        S.bestScore = S.score;
        bestScoreEl.textContent = String(S.bestScore);
        localStorage.setItem(STORAGE_BEST_KEY, String(S.bestScore));
      }
      if (!S.isPractice && S.score >= 25 && Fn.unlockAchievement) Fn.unlockAchievement('score_25');
      const gx = (gApple.x + 0.5) * S.cellSize;
      const gy = (gApple.y + 0.5) * S.cellSize;
      spawnParticles(gx, gy, GRAY_APPLE_TYPE.body, 12, 130, 3);
      spawnRing(gx, gy, GRAY_APPLE_TYPE.highlight, 22);
      window.SnakeAudio.playEat(1.1);
      triggerHealAction('dodge', getWorldNow());

      if (S.snakeBoss.subState === 'prologue') {
        S.snakeBoss.prologueApplesEaten++;
        Fn.spawnBossGrayApple(S.snakeBoss);
      } else if (S.snakeBoss.subState === 'phase1') {
        S.snakeBoss.playerGoalScore++;
        Fn.syncBossHUD();
        if (S.snakeBoss.playerGoalScore >= 10) {
          Fn.startBossTransition1to2(getWorldNow(), S.snakeBoss);
        } else {
          Fn.spawnBossGrayApple(S.snakeBoss);
        }
      } else if (S.snakeBoss.subState === 'phase2') {
        Fn.spawnBossPhase2Apple(S.snakeBoss);
      }
    } else if (willEat) {
      const eatenApple = S.apples[eatenIdx];
      const isFirstApple = !S.chaosMode && S.score === 0;
      const ptsMult = isGreedPotionActive(now) ? 2 : 1;
      S.score += (isFirstApple ? 1 : getDifficulty().applePoints) * ptsMult;
      if (S.timeStop) S.timeStop.ateApple = true;
      scoreEl.textContent = String(S.score);
      if (S.score >= 25 && Fn.unlockSkin) Fn.unlockSkin('cyber');
      if (!S.isPractice && !S.sandboxAdminUsed && S.score > S.bestScore) {
        S.bestScore = S.score;
        bestScoreEl.textContent = String(S.bestScore);
        localStorage.setItem(STORAGE_BEST_KEY, String(S.bestScore));
      }
      if (!S.isPractice && S.score >= 25 && Fn.unlockAchievement) Fn.unlockAchievement('score_25');

      // Первое яблоко запускает безумную катсцену!
      if (isFirstApple) {
        window.SnakeAudio.playEat(1.2);
        startCutscene(nextHead);
        return;
      }

      if (S.chaosMode) {
        const type = APPLE_TYPES[eatenApple.typeIndex];
        const muted = areApplesMuted();
        const hard3x = Boolean(eatenApple.isFake);
        const wNow = getWorldNow();
        window.SnakeAudio.playColorApple(eatenApple.typeIndex);
        const px = (nextHead.x + 0.5) * S.cellSize;
        const py = (nextHead.y + 0.5) * S.cellSize;
        spawnParticles(px, py, muted ? GRAY_APPLE_TYPE.body : type.body, 14, 140, 3.5);
        spawnRing(px, py, muted ? GRAY_APPLE_TYPE.highlight : type.highlight, 26);
        S.shakeIntensity = Math.max(S.shakeIntensity, 2.5);

        if (muted) {
          showEventToast('⚪ +1 очко', 'Эффекты отключены во время Сапёра / Катаклизма', '#7c828d');
        } else {
          showEventToast(
            hard3x ? `⚠️ ФАЛЬШИВОЕ: ${type.name} (3×)` : type.name,
            hard3x ? 'Усиленная версия в 3 раза!' : type.effectName,
            hard3x ? '#ff3b30' : type.body
          );

          // Эффекты могут наслаиваться друг на друга (но не дублируют сами себя)
          if (type.id === 'red' && !S.minesweeper && !S.tetrisEvent && !S.paintEvent && !S.glitchEvent && !S.wormEvent && !S.captchaEvent) {
            Fn.startRedEvent(wNow, hard3x);
          } else if (
            type.id === 'gold' &&
            !S.timeStop &&
            !S.deathNote &&
            !S.shadowCloneEvent &&
            !S.sniperEvent &&
            !S.midasEvent
          ) {
            Fn.startGoldEvent(now, hard3x, wNow);
          } else if (type.id === 'purple' && !S.disaster) {
            Fn.startDisasterEvent(wNow, hard3x);
          } else if (type.id === 'emerald' && !S.greenEvent) {
            Fn.startGreenCataclysm(wNow, hard3x);
          } else if (type.id === 'blue' && !S.sansEvent && !S.minosEvent && !S.eyeEvent && !S.twinsEvent && !S.pvzEvent && !S.jcEvent && !S.homelanderEvent) {
            Fn.startBlueReferenceEvent(wNow, hard3x);
          }
        }

        // Если съели настоящее или фальшивое яблоко — его пара исчезает!
        const eatenPairId = eatenApple.pairId;
        S.apples.splice(eatenIdx, 1);
        if (eatenPairId) {
          const twinIdx = S.apples.findIndex((a) => a.pairId === eatenPairId);
          if (twinIdx !== -1) {
            const twin = S.apples[twinIdx];
            spawnParticles(
              (twin.x + 0.5) * S.cellSize,
              (twin.y + 0.5) * S.cellSize,
              '#888888',
              10,
              90,
              3
            );
            S.apples.splice(twinIdx, 1);
          }
        }
        // Яблоки больше не респавнятся! Когда все яблоки в MAIN съедены — стена сверху исчезает!
        if (S.currentRoom === 'main' && S.apples.length === 0 && !S.mainDoorOpen) {
          S.mainDoorOpen = true;
          clearActiveEventsForAdmin();
          for (let dx = 15; dx <= 17; dx++) {
            spawnParticles((dx + 0.5) * S.cellSize, 0.5 * S.cellSize, '#ff3b30', 12, 160, 3.5);
          }
          S.shakeIntensity = Math.max(S.shakeIntensity, 7);
          window.SnakeAudio.playPortalWarp(1.35);
          showEventToast(
            '🧱 Стена сверху исчезла!',
            'Ползи вверх по красному коридору на арену выживания!',
            '#ff3b30'
          );
        }
      } else {
        window.SnakeAudio.playEat();
        spawnClassicApple();
      }
    } else {
      S.snake.pop();
    }

    // Проверка подбора Золотого яблока из Minecraft
    if (S.mcGoldenApple && nextHead.x === S.mcGoldenApple.x && nextHead.y === S.mcGoldenApple.y) {
      healPlayerHearts(1);
      S.hasPortalGun = true;
      const gx = (S.mcGoldenApple.x + 0.5) * S.cellSize;
      const gy = (S.mcGoldenApple.y + 0.5) * S.cellSize;
      S.mcGoldenApple = null;
      Fn.tryDropIngredient('golden_crumb', gx, gy, 0.65);
      spawnParticles(gx, gy, '#ffd60a', 22, 180, 4);
      spawnParticles(gx, gy, '#bf5af2', 16, 150, 3.5);
      spawnRing(gx, gy, '#00c7ff', 38);
      window.SnakeAudio.playMinecraftApple();
      showEventToast('🔫 Портальная пушка!', '+1 ❤️ и проход сквозь стены!', '#00c7ff');
    }
  }

  function updateAppleTeleports(now) {
    if (!S.chaosMode || S.state !== 'playing' || S.minesweeper || S.timeStop || S.disaster || S.greenEvent || S.sansEvent || S.minosEvent || S.eyeEvent || S.homelanderEvent || S.deathNote || S.shadowCloneEvent || S.sniperEvent || S.midasEvent || S.tetrisEvent || S.paintEvent) return;

    S.apples.forEach((apple) => {
      if (now >= apple.teleportAt) {
        const free = getFreeCells();
        if (free.length > 0) {
          const oldX = (apple.x + 0.5) * S.cellSize;
          const oldY = (apple.y + 0.5) * S.cellSize;
          const type = APPLE_TYPES[apple.typeIndex];
          spawnParticles(oldX, oldY, type.highlight, 8, 90, 2.5);
          spawnRing(oldX, oldY, type.body, 18);

          const next = free[Math.floor(Math.random() * free.length)];
          apple.x = next.x;
          apple.y = next.y;
          apple.spawnedAt = now;
          apple.teleportAt = now + randomTeleportDelay();

          const newX = (apple.x + 0.5) * S.cellSize;
          const newY = (apple.y + 0.5) * S.cellSize;
          spawnRing(newX, newY, '#ffffff', 20);
          window.SnakeAudio.playTeleport();
        } else {
          apple.teleportAt = now + 2000;
        }
      }
    });
  }

  function updateEffects(dt) {
    if (S.shakeIntensity > 0) {
      S.shakeIntensity = Math.max(0, S.shakeIntensity - dt * 28);
    }
    if (S.flashAlpha > 0) {
      S.flashAlpha = Math.max(0, S.flashAlpha - dt * 2.2);
    }

    for (let i = S.particles.length - 1; i >= 0; i--) {
      const p = S.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= p.decay * dt;
      if (p.life <= 0) S.particles.splice(i, 1);
    }

    for (let i = S.rings.length - 1; i >= 0; i--) {
      const r = S.rings[i];
      r.radius = lerp(r.radius, r.maxRadius, dt * 8);
      r.life -= dt * 2.4;
      if (r.life <= 0) S.rings.splice(i, 1);
    }

    for (let i = S.speedTrail.length - 1; i >= 0; i--) {
      S.speedTrail[i].life -= dt * 3.5;
      if (S.speedTrail[i].life <= 0) S.speedTrail.splice(i, 1);
    }

    if (S.worldDrops.length > 0) {
      const wNow = getWorldNow();
      const headPt = S.snake[0]
        ? { x: (S.snake[0].x + 0.5) * S.cellSize, y: (S.snake[0].y + 0.5) * S.cellSize }
        : { x: CANVAS_W / 2, y: 20 };
      for (let i = S.worldDrops.length - 1; i >= 0; i--) {
        const wd = S.worldDrops[i];
        const el = wNow - wd.bornAt;
        if (el < 520) {
          const t = clamp(el / 520, 0, 1);
          const ease = 1 - Math.pow(1 - t, 3);
          wd.x = wd.startX;
          wd.y = wd.startY - ease * 26;
        } else {
          const mt = clamp((el - 520) / (wd.durationMs - 520), 0, 1);
          const ease2 = mt * mt;
          wd.x = lerp(wd.startX, headPt.x, ease2);
          wd.y = lerp(wd.startY - 26, headPt.y, ease2);
        }
        if (el >= wd.durationMs) {
          spawnParticles(wd.x, wd.y, wd.color, 10, 130, 2.8);
          S.worldDrops.splice(i, 1);
        }
      }
    }
  }

  function updateRoomProgression(now) {
    if (!S.chaosMode || S.state !== 'playing' || S.snake.length === 0) return;
    const head = S.snake[0];

    // Игрок физически заполз в красную арену SURVIVE!
    if (S.currentRoom !== 'survive' && !S.surviveTimer && isInSurvive(head.x, head.y)) {
      S.currentRoom = 'survive';
      S.surviveTimer = { startTime: now, duration: 120000 };
      phaseBadge.textContent = '🟥 ВЫЖИВАНИЕ';
      eventTimerBadge.textContent = '⏱️ 2:00';
      eventTimerBadge.classList.remove('hidden');

      // В центр красной арены бьёт молния и появляется радужное яблоко!
      const rcx = 38 + Math.floor(S.cols / 2); // 55
      const rcy = Math.floor(S.rows / 2); // 15
      const rpx = (rcx + 0.5) * S.cellSize;
      const rpy = (rcy + 0.5) * S.cellSize;
      S.redEntryBolt = {
        points: generateLightningBolt(rpx + (Math.random() - 0.5) * 60, -20, rpx, rpy),
        startTime: now,
        until: now + 520,
      };
      S.rainbowApple = { x: rcx, y: rcy, spawnedAt: now };
      // Редкий шанс 1 к 100 появления чёрного кейса с Сывороткой V на Арене 2!
      if (!S.isPractice && S.artRun && !S.artRun.briefcase && Math.random() < 0.01) {
        const bcX = (38 + 4 + Math.floor(Math.random() * 26) + 0.5) * S.cellSize;
        const bcY = (4 + Math.floor(Math.random() * 22) + 0.5) * S.cellSize;
        S.artRun.briefcase = { x: bcX, y: bcY, spawnedAt: getGameNow(), until: getGameNow() + 18000 };
        showEventToast('💼 ЧЁРНЫЙ КЕЙС!', 'На Арене 2 замечена контрабанда V!', '#38bdf8');
      }
      S.flashColor = '#ffffff';
      S.flashAlpha = 0.4;
      S.shakeIntensity = Math.max(S.shakeIntensity, 10);
      spawnParticles(rpx, rpy, '#00e5ff', 20, 200, 4);
      spawnRing(rpx, rpy, '#ffd60a', 42);
      window.SnakeAudio.playStormStrike();

      showEventToast(
        '🌈 Радужное яблоко в центре!',
        'Съешь его, чтобы начать 30-секундный шторм, или выживай 2:00!',
        '#ffd60a'
      );
    }

    // Таймер выживания (2 минуты, заморожен пока не съедено радужное яблоко и не идёт фаза)
    if (S.currentRoom === 'survive' && S.surviveTimer) {
      const survivePhaseActive = Boolean(S.redGauntlet || S.redGauntlet2 || S.redGauntlet3 || S.redGauntlet4);
      if (typeof S.surviveTimer.lastNow !== 'number') S.surviveTimer.lastNow = now;
      if (!survivePhaseActive) {
        S.surviveTimer.startTime += Math.max(0, now - S.surviveTimer.lastNow);
      }
      S.surviveTimer.lastNow = now;
      const remMs = Math.max(0, S.surviveTimer.duration - (now - S.surviveTimer.startTime));
      const totalSec = Math.ceil(remMs / 1000);
      const mm = Math.floor(totalSec / 60);
      const ss = String(totalSec % 60).padStart(2, '0');
      if (remMs > 0) {
        eventTimerBadge.textContent = `${survivePhaseActive ? '⏱️' : '⏸️'} ${mm}:${ss}`;
      } else if (!S.surviveDoorOpen && !S.redGauntlet4) {
        S.surviveDoorOpen = true;
        for (let dy = 13; dy <= 16; dy++) {
          spawnParticles(71.5 * S.cellSize, (dy + 0.5) * S.cellSize, '#00c7ff', 12, 160, 3.5);
        }
        S.shakeIntensity = Math.max(S.shakeIntensity, 7);
        eventTimerBadge.textContent = '🟦 СТЕНА УБРАНА!';
        window.SnakeAudio.playWin();
        showEventToast(
          '🧱 Синяя стена исчезла!',
          'Ползи вправо по синему коридору на арену Босса!',
          '#00c7ff'
        );
      }
    }

    // Игрок физически заполз в синюю арену BOSS!
    if (S.currentRoom !== 'boss' && !S.dogBoss && (!S.snakeBoss || S.snake2DefeatedInRun) && isInBoss(head.x, head.y)) {
      S.currentRoom = 'boss';
      S.surviveTimer = null;
      S.rainbowApple = null;
      S.redEntryBolt = null;
      S.redGauntlet = null;
      S.redGauntlet2 = null;
      S.redGauntlet3 = null;
      S.redGauntlet4 = null;
      if (S.snake2DefeatedInRun) {
        phaseBadge.textContent = '🐛 АРЕНА DoG';
        eventTimerBadge.classList.add('hidden');
        showEventToast('🐛 СИНЯЯ АРЕНА ОТКРЫТА', 'Активируй Cosmic Worm или поставь ⭐ SAVE!', '#c084fc');
      } else {
        phaseBadge.textContent = '🟦 БОСС-АРЕНА';
        eventTimerBadge.classList.add('hidden');
        Fn.startSnakeBossIntro(now);
      }
    }

    if (S.escapeDoorOpen && S.currentRoom !== 'escape' && (S.currentRoom !== 'final' || S.snake2DefeatedInRun) && isInEscapeCorridor(head.x, head.y)) {
      S.currentRoom = 'escape';
      phaseBadge.textContent = S.snake2DefeatedInRun ? '🌀 ПУТЬ К DoG' : '🌀 ПОГОНЯ · 3.2';
    }

    if (S.finalDoorOpen && S.currentRoom !== 'final' && isInFinalArena(head.x, head.y)) {
      S.currentRoom = 'final';
      phaseBadge.textContent = '🦴 ФИНАЛ · 3.3';
    }
  }

  function ensureExtraRoomsCache() {
    if (extraRoomsCache) return extraRoomsCache;
    // Кешируем статичные клетки SURVIVE (34x30) и BOSS (40x36) для 60 FPS
    const makeChecker = (wCells, hCells, lightRgb, darkRgb) => {
      const c = document.createElement('canvas');
      c.width = wCells * BASE_CELL / 2;
      c.height = hCells * BASE_CELL / 2;
      const g = c.getContext('2d');
      const cs = BASE_CELL / 2;
      g.fillStyle = `rgb(${lightRgb[0]}, ${lightRgb[1]}, ${lightRgb[2]})`;
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = `rgb(${darkRgb[0]}, ${darkRgb[1]}, ${darkRgb[2]})`;
      for (let y = 0; y < hCells; y++) {
        for (let x = 0; x < wCells; x++) {
          if ((x + y) % 2 !== 0) g.fillRect(x * cs, y * cs, cs, cs);
        }
      }
      return c;
    };
    extraRoomsCache = {
      survive: makeChecker(34, 30, RED_BOARD.light, RED_BOARD.dark),
      boss: makeChecker(40, 36, BLUE_BOARD.light, BLUE_BOARD.dark),
      finalArena: makeChecker(34, 32, LIGHT_GRAY_BOARD.light, LIGHT_GRAY_BOARD.dark),
    };
    return extraRoomsCache;
  }

  function drawWorldMap(now) {
    if (!S.chaosMode) return;
    // Viewport culling по X — на слабых телефонах не рисуем невидимые комнаты!
    const zMin = Math.max(0.5, (S.settings && S.settings.zoom ? S.settings.zoom : 100) / 100);
    const halfVisX = (CANVAS_W / 2) / zMin + S.cellSize * 4;
    const visLeft = S.camX - halfVisX;
    const visRight = S.camX + halfVisX;
    if (visRight < 14 * S.cellSize) return;
    const cache = ensureExtraRoomsCache();

    // 1. Красный U-коридор сверху (от MAIN x:15..17 к SURVIVE x:53..55 через y:-8..-6)
    ctx.save();
    ctx.fillStyle = S.mainDoorOpen ? 'rgba(205, 42, 52, 0.92)' : 'rgba(120, 26, 36, 0.45)';
    ctx.fillRect(15 * S.cellSize, -8 * S.cellSize, 3 * S.cellSize, 8 * S.cellSize);
    ctx.fillRect(15 * S.cellSize, -8 * S.cellSize, 41 * S.cellSize, 3 * S.cellSize);
    ctx.fillRect(53 * S.cellSize, -8 * S.cellSize, 3 * S.cellSize, 8 * S.cellSize);
    ctx.strokeStyle = S.mainDoorOpen ? '#ff6b6b' : 'rgba(255, 90, 90, 0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(15 * S.cellSize, -8 * S.cellSize, 41 * S.cellSize, 3 * S.cellSize);

    // 2. Красная арена SURVIVE (x:38..71, y:0..29)
    ctx.globalAlpha = S.mainDoorOpen ? 1 : 0.45;
    ctx.drawImage(cache.survive, 38 * S.cellSize, 0);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ff4d5a';
    ctx.lineWidth = 3;
    ctx.strokeRect(38 * S.cellSize, 0, 34 * S.cellSize, 30 * S.cellSize);

    // 3. Синий коридор справа (x:72..83, y:13..16)
    ctx.fillStyle = S.surviveDoorOpen ? 'rgba(38, 92, 210, 0.92)' : 'rgba(28, 56, 125, 0.45)';
    ctx.fillRect(72 * S.cellSize, 13 * S.cellSize, 12 * S.cellSize, 4 * S.cellSize);
    ctx.strokeStyle = S.surviveDoorOpen ? '#4cc9ff' : 'rgba(76, 201, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(72 * S.cellSize, 13 * S.cellSize, 12 * S.cellSize, 4 * S.cellSize);

    // 4. Синяя арена BOSS (x:84..123, y:-3..32)
    ctx.globalAlpha = S.surviveDoorOpen ? 1 : 0.45;
    ctx.drawImage(cache.boss, 84 * S.cellSize, -3 * S.cellSize);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#4cc9ff';
    ctx.lineWidth = 3;
    const bx0 = 84 * S.cellSize;
    const by0 = -3 * S.cellSize;
    const bw = 40 * S.cellSize;
    const bh = 36 * S.cellSize;
    if (S.snakeBoss && S.snakeBoss.wallBreakTriggered) {
      // На правой стене рисуем реальный рваный пролом, через который выползла Красная Змея!
      const rx = bx0 + bw;
      const holeTop = 13.6 * S.cellSize;
      const holeBot = 17.4 * S.cellSize;

      // Тёмный пролом строго СНАРУЖИ арены (не на клетках поля!)
      const tunGrad = ctx.createLinearGradient(rx, 0, rx + S.cellSize * 2.8, 0);
      tunGrad.addColorStop(0, '#07040b');
      tunGrad.addColorStop(1, 'rgba(7, 4, 11, 0)');
      ctx.fillStyle = tunGrad;
      ctx.beginPath();
      ctx.moveTo(rx - 2, holeTop);
      ctx.lineTo(rx + S.cellSize * 2.8, holeTop - 6);
      ctx.lineTo(rx + S.cellSize * 2.8, holeBot + 6);
      ctx.lineTo(rx - 2, holeBot);
      ctx.closePath();
      ctx.fill();

      // Контур арены с разрывом на правой стене
      ctx.beginPath();
      ctx.moveTo(rx, holeTop);
      ctx.lineTo(rx, by0);
      ctx.lineTo(bx0, by0);
      ctx.lineTo(bx0, by0 + bh);
      ctx.lineTo(rx, by0 + bh);
      ctx.lineTo(rx, holeBot);
      ctx.stroke();

      // Зазубренные края сломанной синей стенки сверху и снизу пролома
      ctx.beginPath();
      ctx.moveTo(rx, holeTop);
      ctx.lineTo(rx - 5, holeTop + 4);
      ctx.lineTo(rx + 4, holeTop + 8);
      ctx.moveTo(rx, holeBot);
      ctx.lineTo(rx - 5, holeBot - 4);
      ctx.lineTo(rx + 4, holeBot - 8);
      ctx.stroke();
    } else if (S.snakeBoss && S.snakeBoss.subState === 'intro' && S.snakeBoss.knockCount > 0) {
      // Вмятина правой стены при 1-м и 2-м ударах перед проломом
      const rx = bx0 + bw;
      const dent = S.snakeBoss.knockCount >= 2 ? 7 : 3;
      const midY = 15.5 * S.cellSize;
      ctx.beginPath();
      ctx.moveTo(bx0, by0);
      ctx.lineTo(rx, by0);
      ctx.lineTo(rx, 13.8 * S.cellSize);
      ctx.lineTo(rx - dent, midY);
      ctx.lineTo(rx, 17.2 * S.cellSize);
      ctx.lineTo(rx, by0 + bh);
      ctx.lineTo(bx0, by0 + bh);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.strokeRect(bx0, by0, bw, bh);
    }

    // Исчезающие стены-барьеры!
    const pulse = 0.6 + Math.sin(now * 0.008) * 0.35;
    if (!S.mainDoorOpen) {
      // Закрытая стена сверху MAIN (x:15..17, y:0)
      ctx.fillStyle = `rgba(255, 59, 48, ${0.7 + pulse * 0.25})`;
      ctx.fillRect(15 * S.cellSize, -4, 3 * S.cellSize, 8);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔒 СЪЕШЬ ВСЕ ЯБЛОКИ', 16.5 * S.cellSize, 14);
    } else {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.6 + pulse * 0.4})`;
      ctx.font = 'bold 12px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('▲ ВЫХОД ▲', 16.5 * S.cellSize, 14);
    }

    if (S.currentRoom === 'survive' && !S.surviveDoorOpen) {
      ctx.fillStyle = `rgba(255, 59, 48, ${0.7 + pulse * 0.25})`;
      ctx.fillRect(53 * S.cellSize, -4, 3 * S.cellSize, 8);
    }

    if (!S.surviveDoorOpen) {
      // Закрытая стена справа SURVIVE (x:71, y:13..16)
      ctx.fillStyle = `rgba(0, 199, 255, ${0.7 + pulse * 0.25})`;
      ctx.fillRect(72 * S.cellSize - 4, 13 * S.cellSize, 8, 4 * S.cellSize);
    } else {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.6 + pulse * 0.4})`;
      ctx.font = 'bold 12px "Chakra Petch", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('БОСС ▶', 71.5 * S.cellSize, 15.2 * S.cellSize);
    }

    // 5. Разлом-коридор побега Фазы 3.2 (x: 124..205, y: 12..17)
    if (S.escapeDoorOpen) {
      const ex = ESCAPE_XMIN * S.cellSize;
      const ey = ESCAPE_YMIN * S.cellSize;
      const ew = (ESCAPE_XMAX - ESCAPE_XMIN + 1) * S.cellSize;
      const eh = (ESCAPE_YMAX - ESCAPE_YMIN + 1) * S.cellSize;
      const cGrad = ctx.createLinearGradient(ex, ey, ex + ew, ey);
      cGrad.addColorStop(0, '#1e1024');
      cGrad.addColorStop(0.5, '#2b0f26');
      cGrad.addColorStop(1, '#311b36');
      ctx.fillStyle = cGrad;
      ctx.fillRect(ex, ey, ew, eh);

      // Кибер-сетка глитч-коридора и боковые неоновые рельсы
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 107, 129, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = ESCAPE_XMIN + 2; gx <= ESCAPE_XMAX; gx += 2) {
        const px = gx * S.cellSize;
        ctx.beginPath();
        ctx.moveTo(px, ey);
        ctx.lineTo(px, ey + eh);
        ctx.stroke();
      }
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + ew, ey);
      ctx.stroke();
      ctx.strokeStyle = '#ff2a55';
      ctx.beginPath();
      ctx.moveTo(ex, ey + eh);
      ctx.lineTo(ex + ew, ey + eh);
      ctx.stroke();

      // Зубчатый пролом синей стены на входе в коридор
      ctx.fillStyle = '#0ea5e9';
      for (let t = 0; t < 4; t++) {
        ctx.fillRect(ex - 4, ey + t * (eh / 4) + 3, 6, 4);
      }

      // Бегущие скоростные шевроны направления
      const shift = (now * 0.08) % (6 * S.cellSize);
      ctx.fillStyle = `rgba(255, 107, 129, ${0.28 + pulse * 0.3})`;
      ctx.font = 'bold 13px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      for (let sx = ex + 4 * S.cellSize + shift; sx < ex + ew - 2 * S.cellSize; sx += 9 * S.cellSize) {
        ctx.fillText('▶ ▶ ▶', sx, 15.25 * S.cellSize);
      }
      ctx.fillStyle = `rgba(255, 255, 255, ${0.7 + pulse * 0.3})`;
      ctx.font = 'bold 12px "Chakra Petch", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('ПОГОНЯ ▶', (ESCAPE_XMIN - 0.5) * S.cellSize, 15.2 * S.cellSize);
      ctx.restore();
    }

    // 6. Финальная пепельно-светлая арена (x: 206..239, y: -1..30)
    if (S.finalDoorOpen) {
      const fx = FINAL_XMIN * S.cellSize;
      const fy = FINAL_YMIN * S.cellSize;
      const fw = (FINAL_XMAX - FINAL_XMIN + 1) * S.cellSize;
      const fh = (FINAL_YMAX - FINAL_YMIN + 1) * S.cellSize;
      ctx.drawImage(cache.finalArena, fx, fy);

      // Архитектурная рамка, угловые руны, печать центра и трон босса справа
      ctx.save();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.strokeRect(fx, fy, fw, fh);

      const brLen = 28;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      const corners = [
        [fx + 10, fy + 10, 1, 1],
        [fx + fw - 10, fy + 10, -1, 1],
        [fx + 10, fy + fh - 10, 1, -1],
        [fx + fw - 10, fy + fh - 10, -1, -1],
      ];
      corners.forEach(([cx, cy, sx, sy]) => {
        ctx.beginPath();
        ctx.moveTo(cx + sx * brLen, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + sy * brLen);
        ctx.stroke();
      });

      // Боевой контур центра арены и трон-круг Змеи 2 справа
      const centerX = fx + fw * 0.42;
      const centerY = fy + fh * 0.5;
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(centerX, centerY, S.cellSize * 3.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(centerX, centerY, S.cellSize * 2.2, 0, Math.PI * 2);
      ctx.stroke();

      const throneX = (FINAL_XMAX - 3 + 0.5) * S.cellSize;
      const throneY = 15 * S.cellSize;
      ctx.strokeStyle = `rgba(225, 29, 72, ${0.3 + pulse * 0.25})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(throneX, throneY, S.cellSize * 2.6, 0, Math.PI * 2);
      ctx.stroke();

      if (S.snake2DefeatedInRun && !S.dogBoss) {
        ctx.fillStyle = `rgba(192, 132, 252, ${0.65 + pulse * 0.3})`;
        ctx.font = 'bold 12px "Chakra Petch", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('◀ К БОССУ DoG', (FINAL_XMIN - 0.5) * S.cellSize, 15.2 * S.cellSize);
      }
      if (S.finalSealed) {
        ctx.fillStyle = `rgba(255, 42, 85, ${0.65 + pulse * 0.25})`;
        ctx.fillRect(fx - 3, ESCAPE_YMIN * S.cellSize, 6, (ESCAPE_YMAX - ESCAPE_YMIN + 1) * S.cellSize);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 12px "Chakra Petch", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('◀ ФИНАЛ', (FINAL_XMIN + 0.6) * S.cellSize, 15.2 * S.cellSize);
      }
      ctx.restore();
    }

    // Запечатанные барьеры Синей арены во время боя с Пожирателем Богов (работают даже если Финал ещё не открывался)
    if (S.dogBoss) {
      ctx.save();
      ctx.fillStyle = `rgba(192, 132, 252, ${0.7 + pulse * 0.28})`;
      ctx.fillRect(BOSS_XMIN * S.cellSize - 3, 13 * S.cellSize, 6, 4 * S.cellSize);
      ctx.fillRect((BOSS_XMAX + 1) * S.cellSize - 3, ESCAPE_YMIN * S.cellSize, 6, (ESCAPE_YMAX - ESCAPE_YMIN + 1) * S.cellSize);
      ctx.restore();
    }

    ctx.restore();
  }

  function loop(rawNow) {
    requestAnimationFrame(loop);
    const now = S.isPaused ? S.pauseStartedAt - S.totalPausedMs : rawNow - S.totalPausedMs;
    const dt = S.isPaused ? 0 : Math.min(0.05, Math.max(0, (now - prevFrameTime) / 1000));
    prevFrameTime = now;

    const isTimeFrozen = Boolean(S.timeStop && S.timeStop.phase === 'frozen');
    const isFakeCutscene = Boolean(S.randomEffect && S.randomEffect.kind === 'fake_apples');
    const isMinigameLock = Boolean(S.bossMinigame) || now < S.minigameResumeFreezeUntil;
    const isBossCutscene = Boolean(
      isMinigameLock ||
      (S.dogBoss && S.dogBoss.intro) ||
      (S.snakeBoss &&
        (S.snakeBoss.subState === 'intro' ||
          S.snakeBoss.subState === 'rainbow_cutscene' ||
          S.snakeBoss.subState === 'pizza_intro' ||
          S.snakeBoss.subState === 'powerup' ||
          S.snakeBoss.subState === 'shell_crack' ||
          S.snakeBoss.subState === 'phase3_2_intro' ||
          (S.snakeBoss.subState === 'phase3_dissolve' && S.snakeBoss.p3 && !S.snakeBoss.p3.victoryApple)))
    );
    const isChrono = isChronoPotionActive(now);
    const isSandy = Boolean(Fn.isSandevistanActive && Fn.isSandevistanActive(now));
    const isSandyIntro = Boolean(
      (Fn.isSandevistanIntroActive && Fn.isSandevistanIntroActive(now)) ||
      (Fn.isBossSandevistanIntroActive && Fn.isBossSandevistanIntroActive(now))
    );
    const isWorldStand = Boolean(Fn.isTheWorldActive && Fn.isTheWorldActive(now));
    const isRisk = Boolean(S.riskPactActive);
    const isDiceTurbo = Boolean(S.artRun && now < (S.artRun.diceTurboUntil || 0));
    const diceEnemyMult = S.artRun && now < (S.artRun.diceEnemySpeedUntil || 0) ? (S.artRun.diceEnemySpeedMult || 1) : 1;
    const isSwoonFreeze = Boolean(S.artRun && now < (S.artRun.swoonFreezeUntil || 0));
    const isJcHoldSlow = Boolean(
      S.artRun && S.artRun.weaponHold && S.artRun.weaponHold.id === 'yamato' && S.artRun.weaponHold.slowActive
    );
    const isSwoonSlow = Boolean(S.artRun && now < (S.artRun.swoonSlowUntil || 0));
    let worldDt = dt;
    let actualWorldAdvanceDt = 0;
    if (S.state === 'playing' && !S.isPaused && (isTimeFrozen || isMinigameLock || isWorldStand || isSandyIntro || isSwoonFreeze)) {
      S.totalTimeStopFrozenMs += dt * 1000;
    } else if (S.state === 'playing' && !S.isPaused) {
      const pace =
        (isChrono ? 0.55 : 1) *
        (isSandy ? 0.4 : 1) *
        (isRisk ? 1.35 : 1) *
        (isDiceTurbo ? 3 : 1) *
        diceEnemyMult *
        (isJcHoldSlow ? 0.42 : 1) *
        (isSwoonSlow ? 0.8 : 1) *
        (U.isCosmiliteAegisActive && U.isCosmiliteAegisActive(now) ? 0.75 : 1);
      if (pace !== 1) {
        S.totalTimeStopFrozenMs += dt * 1000 * (1 - pace);
        worldDt = dt * pace;
      }
      actualWorldAdvanceDt = worldDt;
    }
    const worldNow = now - S.totalTimeStopFrozenMs;

    const isMinesweeperIntro = Boolean(S.minesweeper && S.minesweeper.phase === 'intro');
    const isBsodFreeze = Boolean(S.wormEvent && worldNow < S.wormEvent.bsodUntil);
    const isMidasDying = Boolean(S.midasDeath);
    const isFrozen =
      S.isPaused ||
      isMinesweeperIntro ||
      isBsodFreeze ||
      isMidasDying ||
      isSwoonFreeze ||
      isTimeFrozen ||
      isFakeCutscene ||
      isBossCutscene ||
      isSandyIntro;

    if (S.state === 'playing' && !S.isPaused) {
      if (S.midasDeath && now - S.midasDeath.startTime >= S.midasDeath.duration) {
        S.midasDeath = null;
        endGame(false);
      }
      if ((isMinigameLock || isFrozen) && S.portalBoostUntil > now) {
        S.portalBoostUntil += dt * 1000;
      }
      if (isMinigameLock) {
        S.lastTickTime = now;
      }
      if (!isMinigameLock && !isFrozen && S.portalMomentum > 0 && now >= S.portalBoostUntil) {
        S.portalMomentum = 0;
        S.tickMs = getEffectiveTickMs();
      }
      let anyTimedPotion = false;
      if (S.speedPotionUntil > 0 && now >= S.speedPotionUntil) {
        S.speedPotionUntil = 0;
        S.speedPotionSlotIdx = -1;
        S.tickMs = getEffectiveTickMs();
        Fn.renderHudPotions(now);
        showEventToast('⌛ Эффект закончился', 'Зелье скорости рассеялось', '#8ceaff');
      } else if (S.speedPotionUntil > 0) anyTimedPotion = true;
      if (S.regenPotionUntil > 0 && now >= S.regenPotionUntil) {
        S.regenPotionUntil = 0;
        Fn.renderHudPotions(now);
        showEventToast('⌛ Эффект закончился', 'Живая сыворотка закончилась', '#86efac');
      } else if (S.regenPotionUntil > 0) anyTimedPotion = true;
      if (S.chronoPotionUntil > 0 && now >= S.chronoPotionUntil) {
        S.chronoPotionUntil = 0;
        Fn.renderHudPotions(now);
        showEventToast('⌛ Время вернулось', 'Флакон Времени рассеялся', '#fde047');
      } else if (S.chronoPotionUntil > 0) anyTimedPotion = true;
      if (S.phantomPotionUntil > 0 && now >= S.phantomPotionUntil) {
        S.phantomPotionUntil = 0;
        S.invulnUntil = Math.max(S.invulnUntil, worldNow + 500);
        Fn.renderHudPotions(now);
        showEventToast('⌛ Вуаль спала', '0.5 с защиты при выходе из фазы', '#c084fc');
      } else if (S.phantomPotionUntil > 0) anyTimedPotion = true;
      if (S.greedPotionUntil > 0 && now >= S.greedPotionUntil) {
        S.greedPotionUntil = 0;
        Fn.renderHudPotions(now);
        showEventToast('⌛ Эффект закончился', 'Эликсир Жадности рассеялся', '#fbbf24');
      } else if (S.greedPotionUntil > 0) anyTimedPotion = true;
      if (S.fireResistUntil > 0 && now >= S.fireResistUntil) {
        S.fireResistUntil = 0;
        Fn.renderHudPotions(now);
        showEventToast('⌛ Эффект закончился', 'Жаростойкость рассеялась', '#38bdf8');
      } else if (S.fireResistUntil > 0) anyTimedPotion = true;
      if (S.cosmiliteAegisActive) anyTimedPotion = true;
      if (S.rewindTotemUntil > 0 && now >= S.rewindTotemUntil) {
        S.rewindTotemUntil = 0;
        S.rewindAnchor = null;
        Fn.renderHudPotions(now);
        showEventToast('⌛ Эффект закончился', 'Тотем Перемотки погас', '#a855f7');
      } else if (S.rewindTotemUntil > 0) anyTimedPotion = true;
      if (S.randomSpeedBoostUntil > 0 && now >= S.randomSpeedBoostUntil) {
        S.randomSpeedBoostUntil = 0;
        S.tickMs = getEffectiveTickMs();
        Fn.renderHudPotions(now);
      } else if (S.randomSpeedBoostUntil > 0) anyTimedPotion = true;
      if (S.floweySpeedUntil > 0 && now >= S.floweySpeedUntil) {
        S.floweySpeedUntil = 0;
        S.floweySpeedMult = 1;
        S.tickMs = getEffectiveTickMs();
      }
      if (anyTimedPotion || S.riskPactActive || S.goldenShield || S.goldenHearts > 0) {
        Fn.updatePotionHudTimers(now);
      }
      if (Fn.syncHandheldChrome && Math.floor(now / 220) !== Math.floor((now - dt * 1000) / 220)) {
        Fn.syncHandheldChrome();
      }
      if (Fn.syncEventHudBar && Math.floor(now / 150) !== Math.floor((now - dt * 1000) / 150)) {
        Fn.syncEventHudBar(worldNow);
      }
      if (!isFrozen) {
        if (now - S.lastTickTime > S.tickMs * 4) {
          S.lastTickTime = now - S.tickMs;
        }
        while (now - S.lastTickTime >= S.tickMs) {
          S.lastTickTime += S.tickMs;
          step(now);
          if (
            S.state !== 'playing' ||
            (S.minesweeper && S.minesweeper.phase === 'intro') ||
            (S.wormEvent && worldNow < S.wormEvent.bsodUntil) ||
            Boolean(S.midasDeath) ||
            (S.timeStop && S.timeStop.phase === 'frozen') ||
            (S.randomEffect && S.randomEffect.kind === 'fake_apples') ||
            Boolean(S.bossMinigame) ||
            Boolean(S.dogBoss && S.dogBoss.intro) ||
            now < S.minigameResumeFreezeUntil ||
            (S.snakeBoss &&
              (S.snakeBoss.subState === 'intro' ||
                S.snakeBoss.subState === 'rainbow_cutscene' ||
                S.snakeBoss.subState === 'pizza_intro' ||
                S.snakeBoss.subState === 'powerup' ||
                S.snakeBoss.subState === 'shell_crack' ||
                S.snakeBoss.subState === 'phase3_2_intro' ||
                (S.snakeBoss.subState === 'phase3_dissolve' && S.snakeBoss.p3 && !S.snakeBoss.p3.victoryApple)))
          ) {
            break;
          }
        }
      }

      Fn.updateBossMinigame(now, dt);
      const isMinigameFrozenNow = Boolean(S.bossMinigame) || now < S.minigameResumeFreezeUntil;
      if ((isMinigameFrozenNow && !isMinigameLock) || isMinesweeperIntro || isSandyIntro) {
        S.lastTickTime = now;
      }
      if (!isMinesweeperIntro) {
        Fn.updateTimeStop(now, dt);
      }
      const inPocketLoop = Boolean(Fn.isInRickPocketArena && Fn.isInRickPocketArena());
      if (!isMinigameFrozenNow && !isMinesweeperIntro) {
        if (Fn.updateArtifacts) Fn.updateArtifacts(worldNow, worldDt);
        updateHealing(worldNow, worldDt);
        if (!inPocketLoop) {
          updateRoomProgression(worldNow);
          Fn.updateRedGauntlet(worldNow, worldDt);
          Fn.updateRedGauntlet2(worldNow, worldDt);
          Fn.updateRedGauntlet3(worldNow, worldDt);
          Fn.updateRedGauntlet4(worldNow, worldDt);
        }
      }

      // Во время остановки времени Дио, катсцены фальшивых яблок, интро Сапёра, интро Сандевистана или карманной арены Рика внешние опасности замирают!
      if (!isTimeFrozen && !isMinigameFrozenNow && !inPocketLoop && !isSandyIntro && !isMidasDying) {
        if (isMinesweeperIntro) {
          Fn.updateMinesweeper(worldNow);
        } else {
          const bossSandy = Boolean(S.snakeBoss && S.snakeBoss.bossSandyUntil && now < S.snakeBoss.bossSandyUntil);
          const bossWorldMove = Boolean(isWorldStand && S.snakeBoss && S.snakeBoss.subState === 'phase2');
          const bossDt = bossSandy
            ? (isWorldStand ? dt * 0.25 : Math.max(dt, worldDt))
            : bossWorldMove
              ? dt * 0.25
              : worldDt;
          if (S.snakeBoss && (bossSandy || bossWorldMove)) {
            S.snakeBoss.bossTimeBonusMs = (S.snakeBoss.bossTimeBonusMs || 0) + (bossDt - actualWorldAdvanceDt) * 1000;
          }
          Fn.updateSnakeBoss(U.getBossNow(), bossDt);
          if (Fn.updateDogBoss) Fn.updateDogBoss(worldNow, worldDt);
          if (S.dogBoss) S.tickMs = getEffectiveTickMs();
          Fn.updateRandomEffect(worldNow, worldDt);
          if (!isFakeCutscene) {
            updateAppleTeleports(worldNow);
            Fn.updateMinesweeper(worldNow);
            Fn.updateDisaster(worldNow, worldDt);
            Fn.updateGreenCataclysm(worldNow);
            Fn.updateSansEvent(worldNow);
            Fn.updateMinosEvent(worldNow, worldDt);
            Fn.updateEyeEvent(worldNow, worldDt);
            Fn.updateTwinsEvent(worldNow, worldDt);
            Fn.updatePvzEvent(worldNow, worldDt);
            Fn.updateJudgementCutEvent(worldNow, worldDt);
            Fn.updateHomelanderEvent(worldNow, worldDt);
            Fn.updateDeathNote(worldNow);
            Fn.updateShadowCloneEvent(worldNow, worldDt);
            Fn.updateSniperEvent(worldNow, worldDt);
            Fn.updateMidasEvent(worldNow);
            Fn.updateTetrisEvent(worldNow);
            Fn.updatePaintEvent(worldNow);
            Fn.updateGlitchEvent(worldNow);
            Fn.updateWormEvent(worldNow);
            Fn.updateCaptchaEvent(worldNow);
            Fn.checkRandomEffectTrigger(worldNow);
            if (
              S.sansEvent &&
              S.disaster &&
              S.disaster.kind === 'flowey' &&
              S.redGauntlet4 &&
              (!S.redGauntlet4.room || S.redGauntlet4.room === S.currentRoom) &&
              Fn.unlockAchievement
            ) {
              Fn.unlockAchievement('welcome_underground');
            }
          }
        }
      }
    } else if (S.state === 'cutscene' && S.cutscene) {
      updateCutscene(now);
    } else if (S.state === 'victory_cutscene' && S.victoryCutscene) {
      updateVictoryCutscene(now);
    }

    updateEffects(dt);
    Fn.updateCamera(dt);

    const isBoxed = Boolean(Fn.isBoxStealthActive && Fn.isBoxStealthActive(now));
    const progress =
      S.state === 'playing' && !isFrozen && !isBoxed
        ? clamp((now - S.lastTickTime) / S.tickMs, 0, 1)
        : 1;

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    const cam = Fn.getCameraTransform(worldNow);
    ctx.save();
    ctx.translate(CANVAS_W / 2 + cam.shakeX, CANVAS_H / 2 + cam.shakeY);
    if (cam.angle) ctx.rotate(cam.angle);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.cx, -cam.cy);

    const bossNow = S.snakeBoss ? U.getBossNow() : worldNow;
    if (Fn.isInRickPocketArena && Fn.isInRickPocketArena()) {
      // Настоящая изолированная зелёная карманная арена Рика!
      Fn.drawRickPocketArena(now);
      if (Fn.drawArtifactsBehindSnake) Fn.drawArtifactsBehindSnake(progress, worldNow);
      Fn.drawSnake(progress, worldNow);
      if (Fn.drawArtifactsEffects) Fn.drawArtifactsEffects(worldNow, progress);
      if (Fn.drawCaptchaOverlay) Fn.drawCaptchaOverlay(worldNow);
      Fn.drawEffects();
    } else {
      Fn.drawBoard(worldNow);
      drawWorldMap(worldNow);
      Fn.drawRedArenaGround(worldNow);
      Fn.drawRedArenaStage3Ground(worldNow);
      Fn.drawRedArenaStage4Ground(worldNow);
      Fn.drawSnakeBossGround(bossNow);
      if (Fn.drawDogBossGround) Fn.drawDogBossGround(worldNow);
      Fn.drawTetrisAndPaint(worldNow);
      if (Fn.drawCaptchaGround) Fn.drawCaptchaGround(worldNow);
      if (Fn.drawGlitchPixels) Fn.drawGlitchPixels(worldNow);
      if (Fn.drawPvzGround) Fn.drawPvzGround(worldNow);
      if (Fn.drawJudgementCutGround) Fn.drawJudgementCutGround(worldNow);
      Fn.drawDisasterGround(worldNow);
      Fn.drawGreenCataclysmGround(worldNow);
      if (Fn.drawMidasTrail) Fn.drawMidasTrail(worldNow);
      Fn.drawRandomEffectGround(worldNow);
      Fn.drawApples(worldNow);
      Fn.drawPortalsAndOrbs(worldNow);
      if (Fn.drawArtifactsBehindSnake) Fn.drawArtifactsBehindSnake(progress, worldNow);
      if (Fn.drawShadowClone) Fn.drawShadowClone(worldNow);
      Fn.drawSnake(progress, worldNow);
      Fn.drawSnakeBossAir(bossNow);
      if (Fn.drawDogBossAir) Fn.drawDogBossAir(worldNow);
      Fn.drawDisasterAir(worldNow);
      Fn.drawGreenCataclysmAir(worldNow);
      Fn.drawSansEvent(worldNow);
      Fn.drawMinosEvent(worldNow);
      Fn.drawEyeEvent(worldNow);
      Fn.drawTwinsEvent(worldNow);
      if (Fn.drawPvzEvent) Fn.drawPvzEvent(worldNow);
      if (Fn.drawHomelanderEvent) Fn.drawHomelanderEvent(worldNow);
      if (Fn.drawVirusWorm) Fn.drawVirusWorm(worldNow);
      if (Fn.drawJudgementCutAir) Fn.drawJudgementCutAir(worldNow);
      Fn.drawRedArenaAir(worldNow);
      Fn.drawRedArenaStage3Air(worldNow);
      Fn.drawRedArenaStage4(worldNow);
      Fn.drawDeathNote(worldNow, progress);
      if (Fn.drawSniperEvent) Fn.drawSniperEvent(worldNow);
      Fn.drawRandomEffectAir(worldNow);
      if (Fn.drawArtifactsEffects) Fn.drawArtifactsEffects(worldNow, progress);
      if (Fn.drawCaptchaOverlay) Fn.drawCaptchaOverlay(worldNow);
      Fn.drawEffects();
      Fn.drawTimeStopOverlayAndKnives(now);
      Fn.drawRedArenaStage2(worldNow);
    }

    ctx.restore();

    // HUD-полоса и реплики Пожирателя Богов в экранных координатах
    if (Fn.drawDogBossHud) Fn.drawDogBossHud(worldNow);

    if (mobileDashBtn && S.dogBoss && !S.dogBoss.defeated && !mobileDashBtn.classList.contains('hidden')) {
      const remMs = Math.max(0, (S.dogBoss.playerDashCdUntil || 0) - now);
      const nextText = remMs > 0 ? `⚡ ${(remMs / 1000).toFixed(1)}с` : '⚡ Рывок';
      if (mobileDashBtn.textContent !== nextText) mobileDashBtn.textContent = nextText;
      mobileDashBtn.classList.toggle('cooldown', remMs > 0);
    }

    // Пост-обработка киберпсихоза (разрывы кадра, двоение, виньетка, сбои)
    if (Fn.drawCyberpsychosisPostProcess) Fn.drawCyberpsychosisPostProcess(now);

    // Синий экран смерти (BSOD) при касании червя-вируса
    if (Fn.drawBsodOverlay) Fn.drawBsodOverlay(worldNow);

    // Pizza Tower заставка перед 1 фазой Красной змеи
    if (Fn.drawBossPizzaIntro) Fn.drawBossPizzaIntro(worldNow);

    // Победный заголовок и золотое сияние поверх катсцены победы
    if (Fn.drawVictoryCutsceneOverlay) Fn.drawVictoryCutsceneOverlay(now);

    // Импакт-фрейм (инверсия цветов на 125 мс)
    if (now < S.impactFrameUntil) {
      ctx.save();
      ctx.globalCompositeOperation = 'difference';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.restore();
    }

    // Вспышка молнии поверх всего
    if (S.flashAlpha > 0) {
      ctx.save();
      ctx.fillStyle = S.flashColor;
      ctx.globalAlpha = S.flashAlpha;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.restore();
    }
  }

  function normalizeKonamiKey(e) {
    if (e.code === 'KeyB') return 'b';
    if (e.code === 'KeyA') return 'a';
    const k = e.key.toLowerCase();
    if (k === 'и') return 'b';
    if (k === 'ф') return 'a';
    return k;
  }

  function getCanvasCoordsFromTouch(touch) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((touch.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((touch.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  }

  function isMobileControlsActive() {
    return S.settings.mobileControls === 'dpad';
  }

  function updateMobileControlsVisibility() {
    const mode = S.settings.mobileControls;
    const showDpad = mode === 'dpad';
    const dogDashActive = Boolean(
      S.state === 'playing' &&
      S.dogBoss &&
      !S.dogBoss.defeated &&
      mode !== 'off' &&
      (S.isTouchPerfMode || showDpad)
    );
    mobileControlsEl.classList.toggle('hidden', !showDpad && !dogDashActive);
    mobileControlsEl.classList.toggle('dash-only-mode', !showDpad && dogDashActive);
    if (mobileDashBtn) {
      mobileDashBtn.classList.toggle('hidden', !dogDashActive);
      if (dogDashActive) {
        const remMs = Math.max(0, (S.dogBoss.playerDashCdUntil || 0) - getGameNow());
        mobileDashBtn.textContent = remMs > 0 ? `⚡ ${(remMs / 1000).toFixed(1)}с` : '⚡ Рывок';
        mobileDashBtn.classList.toggle('cooldown', remMs > 0);
      }
    }
    if (document.body && document.body.classList) {
      document.body.classList.toggle('mobile-swipe-mode', mode === 'swipe');
      document.body.classList.toggle('mobile-off-mode', mode === 'off');
    }
    if (gameWrapper && gameWrapper.classList) {
      gameWrapper.classList.toggle('mobile-swipe-mode', mode === 'swipe');
    }
    if (showDpad && mobileContextHintEl) {
      mobileContextHintEl.textContent = S.paintEvent
        ? '🎨 Води пальцем по чёрным стенам — стирай их!'
        : 'Свайп по полю или крестовина';
    }
  }

  function syncSettingsUI() {
    const diff = getDifficulty();
    diffBadgeEl.textContent = diff.label;
    diffBadgeEl.style.color = diff.color;
    diffBadgeEl.style.borderColor = `${diff.color}55`;
    if (overlayDiffBadgeBtn) overlayDiffBadgeBtn.textContent = diff.label;

    const inRun = S.state === 'playing' || S.state === 'cutscene';
    difficultyGrid.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === S.settings.difficulty);
      btn.disabled = inRun;
      btn.classList.toggle('locked', inRun);
    });
    difficultyDescEl.textContent = inRun
      ? `${S.loadedFromSave ? '⭐ SAVE: сложность зафиксирована · ' : '🔒 Во время игры менять нельзя · '}${diff.desc}`
      : diff.desc;

    mobileModeGrid.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mobile === S.settings.mobileControls);
    });

    toggleGlowEl.checked = S.settings.glowEffects;
    if (toggleLowPerfEl) toggleLowPerfEl.checked = Boolean(S.settings.lowPerfMode);
    toggleShakeEl.checked = S.settings.screenShake;
    toggleSoundEl.checked = S.settings.soundEnabled;
    if (toggleMusicEl) toggleMusicEl.checked = S.settings.musicEnabled !== false;
    if (toggleCrtEl) toggleCrtEl.checked = S.settings.crtScanlines !== false;
    S.isTouchPerfMode = Boolean(S.settings.lowPerfMode) || Boolean(
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      window.innerWidth <= 920 ||
      navigator.maxTouchPoints > 0
    );
    if (document.body) document.body.classList.toggle('low-perf-mode', Boolean(S.settings.lowPerfMode));
    const volPct = Math.max(0, Math.min(100, Math.round((S.settings.sfxVolume ?? 0.85) * 100)));
    if (volumeSliderEl) volumeSliderEl.value = String(volPct);
    if (volumeValEl) volumeValEl.textContent = `${volPct}%`;
    if (volumeMinusBtn) volumeMinusBtn.disabled = volPct <= 0;
    if (volumePlusBtn) volumePlusBtn.disabled = volPct >= 100;
    const zoomPct = Math.max(70, Math.min(130, Math.round((S.settings.zoom ?? 100) / 10) * 10));
    if (zoomValEl) zoomValEl.textContent = `${zoomPct}%`;
    if (zoomMinusBtn) zoomMinusBtn.disabled = zoomPct <= 70;
    if (zoomPlusBtn) zoomPlusBtn.disabled = zoomPct >= 130;
    if (gameWrapper) gameWrapper.classList.toggle('no-crt', S.settings.crtScanlines === false);
    const themeId = CONSOLE_THEMES.some((t) => t.id === S.settings.theme) ? S.settings.theme : 'indigo';
    if (document.body && document.body.dataset) {
      document.body.dataset.theme = themeId;
    }
    if (themeGridEl) {
      themeGridEl.innerHTML = CONSOLE_THEMES.map((t) => {
        const active = t.id === themeId;
        return `<button type="button" class="theme-chip${active ? ' active' : ''}" data-theme-id="${t.id}" title="${t.name}">
          <span class="theme-swatch" style="background:linear-gradient(135deg, ${t.dot} 0 55%, ${t.win} 55% 82%, ${t.go} 82%);"></span>
          <span>${t.name}</span>
        </button>`;
      }).join('');
    }

    window.SnakeAudio.setEnabled(S.settings.soundEnabled);
    if (window.SnakeAudio.setMusicEnabled) window.SnakeAudio.setMusicEnabled(S.settings.musicEnabled !== false);
    if (window.SnakeAudio.setVolume) window.SnakeAudio.setVolume(S.settings.sfxVolume ?? 0.85);
    if (soundBtn) soundBtn.classList.toggle('muted', !S.settings.soundEnabled);

    if (Fn.renderKeybindsGrid) Fn.renderKeybindsGrid();
    if (Fn.renderHudPotions) Fn.renderHudPotions(getGameNow());
    S.tickMs = getEffectiveTickMs();
    updateMobileControlsVisibility();
  }

  function renderChangelog() {
    if (!changelogBodyEl) return;
    const entries = Array.isArray(C.CHANGELOG_ENTRIES) ? C.CHANGELOG_ENTRIES : [];
    changelogBodyEl.innerHTML = entries
      .map((en) => {
        const secs = Array.isArray(en.sections)
          ? en.sections
              .map(
                (sec) => `<div class="changelog-sec tone-${sec.tone || 'blue'}">
                  <div class="changelog-sec-head">${sec.label}</div>
                  <ul class="changelog-list">${sec.items.map((it) => `<li>${it}</li>`).join('')}</ul>
                </div>`
              )
              .join('')
          : `<ul class="changelog-list">${(en.items || []).map((it) => `<li>${it}</li>`).join('')}</ul>`;
        return `<div class="changelog-entry">
          <div class="changelog-top">
            <span class="changelog-ver-pill">v${en.version}${en.tag ? ` · ${en.tag}` : ''}</span>
            <span class="changelog-ver-title">${en.title}</span>
          </div>
          ${secs}
        </div>`;
      })
      .join('');
  }

  function openChangelog() {
    if (!changelogOverlay) return;
    renderChangelog();
    changelogOverlay.classList.remove('hidden');
  }

  function closeChangelog() {
    if (!changelogOverlay) return;
    changelogOverlay.classList.add('hidden');
    try {
      localStorage.setItem(C.STORAGE_CHANGELOG_KEY, C.CHANGELOG_VERSION);
    } catch {}
  }

  if (overlayChangelogBtn) {
    overlayChangelogBtn.addEventListener('click', () => {
      openChangelog();
      overlayChangelogBtn.blur();
    });
  }
  if (changelogCloseBtn) changelogCloseBtn.addEventListener('click', closeChangelog);
  if (changelogDoneBtn) changelogDoneBtn.addEventListener('click', closeChangelog);
  if (changelogOverlay) {
    changelogOverlay.addEventListener('click', (e) => {
      if (e.target === changelogOverlay) closeChangelog();
    });
  }

  function openSettings() {
    if (S.state === 'playing' && !S.isPaused) {
      togglePause(true);
      pausedBySettings = true;
    } else {
      pausedBySettings = false;
    }
    syncSettingsUI();
  try {
    if (localStorage.getItem(C.STORAGE_CHANGELOG_KEY) !== C.CHANGELOG_VERSION) {
      openChangelog();
    }
  } catch {}
    settingsOverlay.classList.remove('hidden');
  }

  function closeSettings() {
    settingsOverlay.classList.add('hidden');
    if (pausedBySettings && S.state === 'playing' && S.isPaused) {
      togglePause(false);
    }
    pausedBySettings = false;
  }

  function clearActiveEventsForAdmin() {
    S.minesweeper = null;
    S.timeStop = null;
    S.disaster = null;
    S.greenEvent = null;
    S.sansEvent = null;
    S.minosEvent = null;
    S.eyeEvent = null;
    S.twinsEvent = null;
    S.pvzEvent = null;
    S.jcEvent = null;
    S.homelanderEvent = null;
    S.deathNote = null;
    S.shadowCloneEvent = null;
    S.sniperEvent = null;
    S.midasEvent = null;
    S.midasDeath = null;
    S.rainbowApple = null;
    S.redEntryBolt = null;
    S.redGauntlet = null;
    S.redGauntlet2 = null;
    S.redGauntlet3 = null;
    S.redGauntlet4 = null;
    S.escapeDoorOpen = false;
    S.finalDoorOpen = false;
    S.finalSealed = false;
    S.impactFrameUntil = 0;
    S.snakeBoss = null;
    S.burnDebuffUntil = 0;
    S.speedPotionUntil = 0;
    S.speedPotionSlotIdx = -1;
    S.floweySpeedUntil = 0;
    S.floweySpeedMult = 1;
    S.worldDrops = [];
    S.tickMs = getEffectiveTickMs();
    Fn.renderHudPotions(getWorldNow());
    Fn.updateAlchemyReadyBadge();
    Fn.closeBossMinigame();
    Fn.syncBossHUD();
    if (Fn.syncEventHudBar) Fn.syncEventHudBar(getWorldNow());
    updateMobileControlsVisibility();
    S.tetrisEvent = null;
    S.paintEvent = null;
    S.glitchEvent = null;
    S.wormEvent = null;
    S.captchaEvent = null;
    S.randomEffect = null;
    boardFrame.classList.remove('cutscene-active');
    eventTimerBadge.classList.add('hidden');
  }

  function adminAddPoints(count) {
    if (S.state !== 'playing') startGame();
    const now = getGameNow();
    S.score += count;
    scoreEl.textContent = String(S.score);
    for (let i = 0; i < count; i++) {
      const tail = S.snake[S.snake.length - 1];
      S.snake.push({ ...tail });
      S.prevSnake.push({ ...tail });
    }
    if (!S.isPractice && !S.sandboxAdminUsed && S.score > S.bestScore) {
      S.bestScore = S.score;
      bestScoreEl.textContent = String(S.bestScore);
      localStorage.setItem(STORAGE_BEST_KEY, String(S.bestScore));
    }
    window.SnakeAudio.playEat(1.1);
    if (!S.chaosMode) {
      expandArenaToChaos(now);
      S.boardPurpleMix = 1;
      S.nextRandomEffectAt = now + 10000;
      S.nextEffectScore = S.score + 5;
    }
  }

  let pinBuffer = '';

  function renderAdminPinUi() {
    if (DOM.adminPinDisplayEl) {
      const slots = [0, 1, 2, 3].map((i) => (i < pinBuffer.length ? pinBuffer[i] : '_'));
      DOM.adminPinDisplayEl.textContent = slots.join(' ');
    }
  }

  function openAdminPanel(isSandbox) {
    S.adminIsSandbox = Boolean(isSandbox);
    if (isSandbox) {
      S.sandboxAdminUsed = true;
      adminPanel.classList.add('admin-restricted');
      if (DOM.adminPanelTitleEl) DOM.adminPanelTitleEl.textContent = 'SANDBOX // ADMIN';
    } else {
      S.adminUnlocked = true;
      adminPanel.classList.remove('admin-restricted');
      if (DOM.adminPanelTitleEl) DOM.adminPanelTitleEl.textContent = 'ADMIN // DEV';
    }
    adminPanel.classList.remove('hidden');
    if (Fn.syncHandheldChrome) Fn.syncHandheldChrome();
  }

  function openAdminPinPrompt() {
    pinBuffer = '';
    if (DOM.adminPinErrEl) DOM.adminPinErrEl.textContent = '';
    if (DOM.adminPinDisplayEl) DOM.adminPinDisplayEl.classList.remove('shake');
    renderAdminPinUi();
    if (DOM.adminPinOverlayEl) DOM.adminPinOverlayEl.classList.remove('hidden');
  }

  function closeAdminPinPrompt() {
    pinBuffer = '';
    if (DOM.adminPinOverlayEl) DOM.adminPinOverlayEl.classList.add('hidden');
  }

  function submitAdminPinDigit(key) {
    if (!DOM.adminPinOverlayEl || DOM.adminPinOverlayEl.classList.contains('hidden')) return;
    if (key === 'back') {
      pinBuffer = pinBuffer.slice(0, -1);
      if (DOM.adminPinErrEl) DOM.adminPinErrEl.textContent = '';
      renderAdminPinUi();
      return;
    }
    if (key === 'ok') {
      if (pinBuffer === '3961') {
        S.devAdminAuthed = true;
        closeAdminPinPrompt();
        openAdminPanel(false);
        if (window.SnakeAudio.playAdminPin) window.SnakeAudio.playAdminPin(true);
        showEventToast('🔓 ADMIN // DEV', 'Секретная панель активирована!', '#e0aaff');
      } else {
        if (window.SnakeAudio.playAdminPin) window.SnakeAudio.playAdminPin(false);
        if (DOM.adminPinErrEl) DOM.adminPinErrEl.textContent = 'НЕВЕРНЫЙ КОД ДОСТУПА';
        if (DOM.adminPinDisplayEl) DOM.adminPinDisplayEl.classList.add('shake');
        pinBuffer = '';
        renderAdminPinUi();
      }
      return;
    }
    if (/^[0-9]$/.test(key) && pinBuffer.length < 4) {
      pinBuffer += key;
      if (DOM.adminPinErrEl) DOM.adminPinErrEl.textContent = '';
      if (DOM.adminPinDisplayEl) DOM.adminPinDisplayEl.classList.remove('shake');
      renderAdminPinUi();
      if (pinBuffer.length === 4) {
        submitAdminPinDigit('ok');
      }
    }
  }

  window.addEventListener('keydown', (e) => {
    const key = e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) {
      e.preventDefault();
    }

    if (DOM.adminPinOverlayEl && !DOM.adminPinOverlayEl.classList.contains('hidden')) {
      if (key === 'Escape') { closeAdminPinPrompt(); return; }
      if (key === 'Backspace') { submitAdminPinDigit('back'); return; }
      if (key === 'Enter') { submitAdminPinDigit('ok'); return; }
      if (/^[0-9]$/.test(key)) { submitAdminPinDigit(key); return; }
      return;
    }

    // Прямой ввод секретного кода 3961 в меню или на паузе -> сразу открывает админ-панель!
    if (!S.bindingAction && (S.state === 'idle' || S.state === 'gameover' || S.state === 'won' || S.isPaused)) {
      if (key === KONAMI_SEQ[S.konamiPos]) {
        S.konamiPos++;
        if (S.konamiPos === KONAMI_SEQ.length) {
          S.konamiPos = 0;
          S.devAdminAuthed = true;
          openAdminPanel(false);
          if (window.SnakeAudio.playAdminPin) window.SnakeAudio.playAdminPin(true);
          window.SnakeAudio.playMinecraftApple();
          showEventToast('🔓 ADMIN // DEV', 'Секретная панель активирована!', '#e0aaff');
        }
      } else {
        S.konamiPos = key === KONAMI_SEQ[0] ? 1 : 0;
      }
    }

    if (S.bindingAction) {
      e.preventDefault();
      if (key !== 'Escape') {
        S.settings.keybinds[S.bindingAction] = key;
        saveSettings();
      }
      S.bindingAction = null;
      if (Fn.renderKeybindsGrid) Fn.renderKeybindsGrid();
      Fn.renderHudPotions(getGameNow());
      return;
    }

    if (key === 'Escape') {
      if (craftOverlayEl && !craftOverlayEl.classList.contains('hidden')) {
        Fn.closeCraftOverlay();
        return;
      }
      if (artifactsOverlayEl && !artifactsOverlayEl.classList.contains('hidden')) {
        Fn.closeArtifactsModal();
        return;
      }
      if (itemsOverlayEl && !itemsOverlayEl.classList.contains('hidden')) {
        Fn.closeItemsMenu();
        return;
      }
      if (bestiaryOverlayEl && !bestiaryOverlayEl.classList.contains('hidden')) {
        Fn.closeBestiary();
        return;
      }
      if (profileOverlayEl && !profileOverlayEl.classList.contains('hidden')) {
        Fn.closeProfile();
        return;
      }
      if (practiceOverlayEl && !practiceOverlayEl.classList.contains('hidden')) {
        Fn.closePractice();
        return;
      }
      if (settingsOverlay && !settingsOverlay.classList.contains('hidden')) {
        closeSettings();
        return;
      }
      togglePause();
      return;
    }

    const kb = (S.settings && S.settings.keybinds) || DEFAULT_KEYBINDS;
    const lowKey = key.toLowerCase();
    if (lowKey === (kb.pause || 'p').toLowerCase() || key === 'з' || key === 'З') {
      togglePause();
      return;
    }
    if (lowKey === (kb.restart || 'r').toLowerCase() || key === 'к' || key === 'К') {
      if (S.state === 'playing' || S.state === 'gameover' || S.state === 'won') {
        startGame();
      }
      return;
    }
    if (lowKey === (kb.slot1 || '1').toLowerCase() || key === '1') {
      Fn.usePotionSlot(0);
      return;
    }
    if (lowKey === (kb.slot2 || '2').toLowerCase() || key === '2') {
      Fn.usePotionSlot(1);
      return;
    }
    if (lowKey === (kb.slot3 || '3').toLowerCase() || key === '3') {
      Fn.usePotionSlot(2);
      return;
    }
    if (lowKey === (kb.slot4 || '4').toLowerCase() || key === '4') {
      Fn.usePotionSlot(3);
      return;
    }
    const art1Key = (kb.art1 || 'f').toLowerCase();
    const art2Key = (kb.art2 || 'e').toLowerCase();
    const art3Key = (kb.art3 || 'q').toLowerCase();
    const triggerArtifactSlotKey = (slotIdx) => {
      const id = S.artifacts && S.artifacts.equipped ? S.artifacts.equipped[slotIdx] : null;
      if (id && Fn.isWeaponArtifactId && Fn.isWeaponArtifactId(id)) {
        if (e.repeat) return;
        if (Fn.handleWeaponSlotKeyDown) Fn.handleWeaponSlotKeyDown(slotIdx);
      } else if (Fn.useArtifactSlot) {
        Fn.useArtifactSlot(slotIdx);
      }
    };
    if (lowKey === art1Key || e.code === 'KeyF' || lowKey === 'а') {
      triggerArtifactSlotKey(0);
      return;
    }
    if (lowKey === art2Key || e.code === 'KeyE' || lowKey === 'у') {
      triggerArtifactSlotKey(1);
      return;
    }
    if (lowKey === art3Key || e.code === 'KeyQ' || lowKey === 'й') {
      triggerArtifactSlotKey(2);
      return;
    }
    if (lowKey === 'g' || e.code === 'KeyG' || lowKey === 'п') {
      if (Fn.activatePowerOrStand) Fn.activatePowerOrStand();
      return;
    }

    if (S.isPaused) return;

    // Игнорируем автоповтор зажатой клавиши для точных поворотов
    if (e.repeat) return;

    if (S.bossMinigame && !S.isPaused) {
      if (S.bossMinigame.onKey && S.bossMinigame.onKey(e)) {
        e.preventDefault();
        return;
      }
      if ((key === ' ' || key === 'Enter') && S.bossMinigame.onSpace) {
        e.preventDefault();
        S.bossMinigame.onSpace();
        return;
      }
    }

    if (key === kb.up || lowKey === (kb.up || '').toLowerCase() || e.code === 'KeyW') {
      queueDirection({ x: 0, y: -1 });
      return;
    }
    if (key === kb.down || lowKey === (kb.down || '').toLowerCase() || e.code === 'KeyS') {
      queueDirection({ x: 0, y: 1 });
      return;
    }
    if (key === kb.left || lowKey === (kb.left || '').toLowerCase() || e.code === 'KeyA') {
      queueDirection({ x: -1, y: 0 });
      return;
    }
    if (key === kb.right || lowKey === (kb.right || '').toLowerCase() || e.code === 'KeyD') {
      queueDirection({ x: 1, y: 0 });
      return;
    }

    if (key === 'Shift' && S.state === 'playing' && S.dogBoss && !S.dogBoss.defeated && !S.bossMinigame) {
      e.preventDefault();
      if (Fn.triggerDogPlayerDash) Fn.triggerDogPlayerDash();
      return;
    }

    switch (key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
      case 'ц':
      case 'Ц':
        queueDirection({ x: 0, y: -1 });
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
      case 'ы':
      case 'Ы':
        queueDirection({ x: 0, y: 1 });
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
      case 'ф':
      case 'Ф':
        queueDirection({ x: -1, y: 0 });
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
      case 'в':
      case 'В':
        queueDirection({ x: 1, y: 0 });
        break;
      case ' ':
        if (S.state === 'playing' && S.dogBoss && !S.dogBoss.defeated && !S.bossMinigame) {
          e.preventDefault();
          if (Fn.triggerDogPlayerDash) Fn.triggerDogPlayerDash();
          break;
        }
      case 'Enter':
        if (S.bossMinigame && S.bossMinigame.onSpace && !S.isPaused) {
          S.bossMinigame.onSpace();
          break;
        }
        if (S.state === 'victory_cutscene' && S.victoryCutscene && getGameNow() - S.victoryCutscene.startTime >= 2200) {
          endGame(true);
          break;
        }
        if (S.state === 'idle' || S.state === 'gameover' || S.state === 'won') {
          startGame();
        }
        break;
    }
  });

  window.addEventListener('keyup', (e) => {
    const kb = (S.settings && S.settings.keybinds) || DEFAULT_KEYBINDS;
    const lowKey = String(e.key || '').toLowerCase();
    if (lowKey === (kb.art1 || 'f').toLowerCase() || e.code === 'KeyF' || lowKey === 'а') {
      if (Fn.handleWeaponSlotKeyUp) Fn.handleWeaponSlotKeyUp(0);
    } else if (lowKey === (kb.art2 || 'e').toLowerCase() || e.code === 'KeyE' || lowKey === 'у') {
      if (Fn.handleWeaponSlotKeyUp) Fn.handleWeaponSlotKeyUp(1);
    } else if (lowKey === (kb.art3 || 'q').toLowerCase() || e.code === 'KeyQ' || lowKey === 'й') {
      if (Fn.handleWeaponSlotKeyUp) Fn.handleWeaponSlotKeyUp(2);
    }
  });

  let lastTouchInputAt = 0;

  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || S.state !== 'playing' || S.isPaused || S.bossMinigame) return;
    if (Date.now() - lastTouchInputAt < 700) return;
    const rect = canvas.getBoundingClientRect();
    const pt = {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
    if (S.dogBoss && !S.dogBoss.defeated && pt.x >= 14 && pt.x <= 150 && pt.y >= CANVAS_H - 36 && pt.y <= CANVAS_H - 12) {
      if (Fn.triggerDogPlayerDash) Fn.triggerDogPlayerDash();
      return;
    }
    S.mousePos = pt;
    if (Fn.getSelectedWeaponSlot && Fn.getSelectedWeaponSlot(true) >= 0 && Fn.beginWeaponInput) {
      const wp = Fn.screenToWorldPx ? Fn.screenToWorldPx(pt.x, pt.y) : pt;
      Fn.beginWeaponInput('mouse', null, wp);
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0 && Fn.releaseWeaponInput) {
      Fn.releaseWeaponInput('mouse');
    }
  });

  window.addEventListener('blur', () => {
    if (Fn.releaseWeaponInput) Fn.releaseWeaponInput('all');
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    S.mousePos = {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  });

  canvas.addEventListener('mouseleave', () => {
    S.mousePos = null;
  });

  const isSwipeSurfaceTarget = (target) => {
    if (!target) return false;
    if (target === canvas) return true;
    if (S.settings.mobileControls !== 'swipe' || S.state !== 'playing' || S.isPaused) return false;
    return !target.closest(
      'button, input, select, a, .overlay, .pause-overlay, .settings-overlay, .craft-overlay, .bestiary-overlay, .profile-overlay, .practice-overlay, .items-overlay, .artifacts-overlay, .artifact-hud-bar, .potion-hud-bar'
    );
  };

  document.addEventListener(
    'touchstart',
    (e) => {
      lastTouchInputAt = Date.now();
      if (e.touches.length === 0 || !isSwipeSurfaceTarget(e.target)) return;
      const t = e.touches[0];
      S.touchStart = { x: t.clientX, y: t.clientY };
      S.touchSwiped = false;
      S.touchErasingPaint = false;
      if (S.paintEvent && S.state === 'playing') {
        const pt = getCanvasCoordsFromTouch(t);
        S.mousePos = pt;
        S.touchErasingPaint = Boolean(Fn.erasePaintAt(pt.x, pt.y));
      }
    },
    { passive: true }
  );

  document.addEventListener(
    'touchmove',
    (e) => {
      if (!S.touchStart || e.touches.length === 0) return;
      const t = e.touches[0];

      // Во время Пеинта палец на поле работает как ластик:
      // если касание началось по стене или включён D-pad — только стираем;
      // в режиме свайпа с пустого места — и стираем по пути, и не блокируем поворот!
      if (S.paintEvent && S.state === 'playing') {
        e.preventDefault();
        const pt = getCanvasCoordsFromTouch(t);
        S.mousePos = pt;
        Fn.erasePaintAt(pt.x, pt.y);
        if (S.touchErasingPaint || S.settings.mobileControls !== 'swipe') {
          return;
        }
      }

      // В режиме «Нет» свайп-управление отключено (остаётся только ластик MS Paint)
      if (S.settings.mobileControls === 'off') return;
      if (S.settings.mobileControls === 'swipe' && S.state === 'playing' && !S.isPaused) {
        e.preventDefault();
      }
      if (S.touchSwiped) return;

      const dx = t.clientX - S.touchStart.x;
      const dy = t.clientY - S.touchStart.y;
      const threshold = 22;

      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

      if (Math.abs(dx) > Math.abs(dy)) {
        queueDirection(dx > 0 ? { x: 1, y: 0 } : { x: -1, y: 0 });
      } else {
        queueDirection(dy > 0 ? { x: 0, y: 1 } : { x: 0, y: -1 });
      }
      S.touchSwiped = true;
    },
    { passive: false }
  );

  document.addEventListener(
    'touchend',
    () => {
      S.touchStart = null;
      S.touchSwiped = false;
      S.touchErasingPaint = false;
    },
    { passive: true }
  );

  canvas.addEventListener('touchend', () => {
    S.touchStart = null;
    if (S.paintEvent) S.mousePos = null;
  });

  // Слайд-крестовина: можно вести палец по D-pad не отрывая руки!
  const dpadEl = document.querySelector('.dpad');
  if (dpadEl) {
    let activeDpadPointer = null;
    let lastDpadDir = null;
    const dpadBtns = {
      up: dpadEl.querySelector('[data-dir="up"]'),
      down: dpadEl.querySelector('[data-dir="down"]'),
      left: dpadEl.querySelector('[data-dir="left"]'),
      right: dpadEl.querySelector('[data-dir="right"]'),
    };
    const clearDpadHighlight = () => {
      Object.values(dpadBtns).forEach((b) => b && b.classList.remove('is-active'));
    };
    const applyDpadFromPoint = (clientX, clientY, allowRepeat = false) => {
      const rect = dpadEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      if (Math.hypot(dx, dy) < 8) return;
      let d = null;
      if (Math.abs(dx) > Math.abs(dy)) d = dx > 0 ? 'right' : 'left';
      else d = dy > 0 ? 'down' : 'up';
      if (!allowRepeat && d === lastDpadDir) return;
      lastDpadDir = d;
      clearDpadHighlight();
      if (dpadBtns[d]) dpadBtns[d].classList.add('is-active');
      if (d === 'up') queueDirection({ x: 0, y: -1 });
      else if (d === 'down') queueDirection({ x: 0, y: 1 });
      else if (d === 'left') queueDirection({ x: -1, y: 0 });
      else if (d === 'right') queueDirection({ x: 1, y: 0 });
      if (navigator.vibrate) {
        try { navigator.vibrate(6); } catch {}
      }
    };
    dpadEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      activeDpadPointer = e.pointerId;
      if (dpadEl.setPointerCapture) {
        try { dpadEl.setPointerCapture(e.pointerId); } catch {}
      }
      applyDpadFromPoint(e.clientX, e.clientY, true);
    });
    dpadEl.addEventListener('pointermove', (e) => {
      if (activeDpadPointer !== e.pointerId) return;
      e.preventDefault();
      applyDpadFromPoint(e.clientX, e.clientY, false);
    });
    const endDpad = (e) => {
      if (activeDpadPointer !== e.pointerId) return;
      activeDpadPointer = null;
      lastDpadDir = null;
      clearDpadHighlight();
    };
    dpadEl.addEventListener('pointerup', endDpad);
    dpadEl.addEventListener('pointercancel', endDpad);
  }

  window.addEventListener('resize', () => {
    S.isTouchPerfMode = Boolean(S.settings.lowPerfMode) || Boolean(
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      window.innerWidth <= 920 ||
      navigator.maxTouchPoints > 0
    );
    updateMobileControlsVisibility();
  });

  if (mobileDashBtn) {
    mobileDashBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (S.state === 'playing' && S.dogBoss && !S.dogBoss.defeated && Fn.triggerDogPlayerDash) {
        Fn.triggerDogPlayerDash();
      }
      mobileDashBtn.blur();
    });
  }

  mobilePauseBtn.addEventListener('click', () => {
    if (S.state === 'playing' || S.state === 'cutscene') {
      togglePause();
    }
    mobilePauseBtn.blur();
  });

  settingsBtn.addEventListener('click', () => {
    openSettings();
    settingsBtn.blur();
  });
  overlaySettingsBtn.addEventListener('click', openSettings);
  pauseSettingsBtn.addEventListener('click', openSettings);
  settingsCloseBtn.addEventListener('click', closeSettings);
  settingsDoneBtn.addEventListener('click', closeSettings);

  difficultyGrid.addEventListener('click', (e) => {
    if (S.state === 'playing' || S.state === 'cutscene') {
      showEventToast('🔒 ЗАБЛОКИРОВАНО', 'Сложность нельзя менять во время игры!', '#f59e0b');
      return;
    }
    const btn = e.target.closest('.diff-btn');
    if (!btn || !DIFFICULTIES[btn.dataset.diff]) return;
    S.settings.difficulty = btn.dataset.diff;
    saveSettings();
    syncSettingsUI();
  try {
    if (localStorage.getItem(C.STORAGE_CHANGELOG_KEY) !== C.CHANGELOG_VERSION) {
      openChangelog();
    }
  } catch {}
  });

  mobileModeGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    S.settings.mobileControls = btn.dataset.mobile;
    saveSettings();
    syncSettingsUI();
  try {
    if (localStorage.getItem(C.STORAGE_CHANGELOG_KEY) !== C.CHANGELOG_VERSION) {
      openChangelog();
    }
  } catch {}
  });

  if (themeGridEl) {
    themeGridEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-theme-id]');
      if (!btn) return;
      const next = btn.dataset.themeId;
      if (!CONSOLE_THEMES.some((t) => t.id === next)) return;
      S.settings.theme = next;
      saveSettings();
      syncSettingsUI();
  try {
    if (localStorage.getItem(C.STORAGE_CHANGELOG_KEY) !== C.CHANGELOG_VERSION) {
      openChangelog();
    }
  } catch {}
      if (window.SnakeAudio.playUiClick) window.SnakeAudio.playUiClick();
    });
  }

  toggleGlowEl.addEventListener('change', () => {
    S.settings.glowEffects = toggleGlowEl.checked;
    saveSettings();
  });

  toggleShakeEl.addEventListener('change', () => {
    S.settings.screenShake = toggleShakeEl.checked;
    saveSettings();
  });

  toggleSoundEl.addEventListener('change', () => {
    S.settings.soundEnabled = toggleSoundEl.checked;
    saveSettings();
    syncSettingsUI();
  try {
    if (localStorage.getItem(C.STORAGE_CHANGELOG_KEY) !== C.CHANGELOG_VERSION) {
      openChangelog();
    }
  } catch {}
  });

  if (toggleMusicEl) {
    toggleMusicEl.addEventListener('change', () => {
      S.settings.musicEnabled = toggleMusicEl.checked;
      saveSettings();
      syncSettingsUI();
  try {
    if (localStorage.getItem(C.STORAGE_CHANGELOG_KEY) !== C.CHANGELOG_VERSION) {
      openChangelog();
    }
  } catch {}
    });
  }

  if (toggleLowPerfEl) {
    toggleLowPerfEl.addEventListener('change', () => {
      S.settings.lowPerfMode = toggleLowPerfEl.checked;
      saveSettings();
      syncSettingsUI();
  try {
    if (localStorage.getItem(C.STORAGE_CHANGELOG_KEY) !== C.CHANGELOG_VERSION) {
      openChangelog();
    }
  } catch {}
    });
  }

  if (toggleCrtEl) {
    toggleCrtEl.addEventListener('change', () => {
      S.settings.crtScanlines = toggleCrtEl.checked;
      saveSettings();
      syncSettingsUI();
  try {
    if (localStorage.getItem(C.STORAGE_CHANGELOG_KEY) !== C.CHANGELOG_VERSION) {
      openChangelog();
    }
  } catch {}
    });
  }

  const applyVolumeStep = (nextPct) => {
    const clampedPct = clamp(Math.round(nextPct / 5) * 5, 0, 100);
    S.settings.sfxVolume = clampedPct / 100;
    saveSettings();
    syncSettingsUI();
  try {
    if (localStorage.getItem(C.STORAGE_CHANGELOG_KEY) !== C.CHANGELOG_VERSION) {
      openChangelog();
    }
  } catch {}
    if (window.SnakeAudio.playUiClick) window.SnakeAudio.playUiClick();
  };

  if (volumeMinusBtn) {
    volumeMinusBtn.addEventListener('click', (e) => {
      e.preventDefault();
      applyVolumeStep(Math.round((S.settings.sfxVolume ?? 0.85) * 100) - 5);
      volumeMinusBtn.blur();
    });
  }

  if (volumePlusBtn) {
    volumePlusBtn.addEventListener('click', (e) => {
      e.preventDefault();
      applyVolumeStep(Math.round((S.settings.sfxVolume ?? 0.85) * 100) + 5);
      volumePlusBtn.blur();
    });
  }

  if (volumeValEl) {
    volumeValEl.addEventListener('click', () => {
      applyVolumeStep(85);
    });
  }

  if (boardFrame) {
    boardFrame.addEventListener('scroll', () => {
      if (boardFrame.scrollTop !== 0) boardFrame.scrollTop = 0;
      if (boardFrame.scrollLeft !== 0) boardFrame.scrollLeft = 0;
    });
  }

  const applyZoomStep = (nextZoom) => {
    S.settings.zoom = clamp(Math.round(nextZoom / 10) * 10, 70, 130);
    saveSettings();
    syncSettingsUI();
  try {
    if (localStorage.getItem(C.STORAGE_CHANGELOG_KEY) !== C.CHANGELOG_VERSION) {
      openChangelog();
    }
  } catch {}
    if (Fn.updateCamera) Fn.updateCamera(1);
    if (window.SnakeAudio.playUiClick) window.SnakeAudio.playUiClick();
  };

  if (zoomMinusBtn) {
    zoomMinusBtn.addEventListener('click', (e) => {
      e.preventDefault();
      applyZoomStep((S.settings.zoom ?? 100) - 10);
      zoomMinusBtn.blur();
    });
  }

  if (zoomPlusBtn) {
    zoomPlusBtn.addEventListener('click', (e) => {
      e.preventDefault();
      applyZoomStep((S.settings.zoom ?? 100) + 10);
      zoomPlusBtn.blur();
    });
  }

  if (zoomValEl) {
    zoomValEl.addEventListener('click', () => {
      applyZoomStep(100);
    });
  }

  if (overlayDiffBadgeBtn) {
    overlayDiffBadgeBtn.addEventListener('click', () => {
      if (S.state === 'playing' || S.state === 'cutscene') return;
      const order = Object.keys(DIFFICULTIES);
      const next = order[(order.indexOf(S.settings.difficulty) + 1) % order.length];
      S.settings.difficulty = next;
      saveSettings();
      syncSettingsUI();
  try {
    if (localStorage.getItem(C.STORAGE_CHANGELOG_KEY) !== C.CHANGELOG_VERSION) {
      openChangelog();
    }
  } catch {}
      if (window.SnakeAudio.playUiClick) window.SnakeAudio.playUiClick();
    });
  }

  const returnToMainMenu = () => {
    S.state = 'idle';
    S.isPaused = false;
    resetGame();
    pauseOverlay.classList.add('hidden');
    const mc = document.getElementById('menu-card');
    if (mc) { mc.classList.add('mode-idle'); mc.classList.remove('mode-summary', 'mode-won'); }
    overlayStatsEl.classList.add('hidden');
    if (runSummaryMetaEl) runSummaryMetaEl.classList.add('hidden');
    if (runSummaryKillerEl) runSummaryKillerEl.classList.add('hidden');
    if (runLootLineEl) runLootLineEl.classList.add('hidden');
    if (menuSnackBannerEl) menuSnackBannerEl.classList.remove('hidden');
    overlayTitleEl.innerHTML = 'ЗМЕЙКА <em>//</em><br/>ХАОС-АДВЕНЧУР';
    overlayHintEl.textContent = 'WASD / Стрелки · 1–4 зелья · [R] рестарт';
    playBtn.textContent = '▶ START ЗАБЕГ';
    overlayEl.classList.remove('hidden');
    if (Fn.syncHandheldChrome) Fn.syncHandheldChrome();
    if (Fn.refreshSaveUi) Fn.refreshSaveUi();
  };

  if (pauseRestartBtn) pauseRestartBtn.addEventListener('click', startGame);
  if (pauseMenuBtn) pauseMenuBtn.addEventListener('click', returnToMainMenu);
  if (overlayMenuBtn) overlayMenuBtn.addEventListener('click', returnToMainMenu);

  const hwSelectBtn = document.getElementById('hw-select-btn');
  const hwPauseBtn = document.getElementById('hw-pause-btn');
  if (hwPauseBtn) {
    hwPauseBtn.addEventListener('click', () => {
      if (S.state === 'playing' || S.state === 'cutscene') {
        togglePause();
        if (window.SnakeAudio.playUiClick) window.SnakeAudio.playUiClick();
      }
      hwPauseBtn.blur();
    });
  }
  if (hwSelectBtn) {
    hwSelectBtn.addEventListener('click', () => {
      if (S.state === 'playing' && !S.isPaused) {
        const filledIdx = S.alchemy && Array.isArray(S.alchemy.equipped)
          ? S.alchemy.equipped.findIndex(Boolean)
          : -1;
        if (filledIdx !== -1 && Fn.usePotionSlot(filledIdx)) {
          hwSelectBtn.blur();
          return;
        }
        openSettings();
      } else if (settingsOverlay && !settingsOverlay.classList.contains('hidden')) {
        closeSettings();
      } else {
        openSettings();
      }
      if (window.SnakeAudio.playUiClick) window.SnakeAudio.playUiClick();
      hwSelectBtn.blur();
    });
  }

  window.addEventListener('resize', updateMobileControlsVisibility);
  syncSettingsUI();
  try {
    if (localStorage.getItem(C.STORAGE_CHANGELOG_KEY) !== C.CHANGELOG_VERSION) {
      openChangelog();
    }
  } catch {}

  playBtn.addEventListener('click', startGame);
  if (DOM.loadSaveBtn) {
    DOM.loadSaveBtn.addEventListener('click', () => {
      if (Fn.loadSavePoint) Fn.loadSavePoint();
      DOM.loadSaveBtn.blur();
    });
  }
  if (DOM.pauseLoadSaveBtn) {
    DOM.pauseLoadSaveBtn.addEventListener('click', () => {
      if (Fn.loadSavePoint) Fn.loadSavePoint();
      DOM.pauseLoadSaveBtn.blur();
    });
  }
  pauseBtn.addEventListener('click', () => {
    togglePause();
    pauseBtn.blur();
  });
  resumeBtn.addEventListener('click', () => {
    togglePause(false);
    resumeBtn.blur();
  });

  if (soundBtn) {
    soundBtn.addEventListener('click', () => {
      S.settings.soundEnabled = !S.settings.soundEnabled;
      saveSettings();
      syncSettingsUI();
  try {
    if (localStorage.getItem(C.STORAGE_CHANGELOG_KEY) !== C.CHANGELOG_VERSION) {
      openChangelog();
    }
  } catch {}
      soundBtn.blur();
    });
  }

  if (DOM.hwAdminBtn) {
    DOM.hwAdminBtn.addEventListener('click', () => {
      if (!S.artifacts || !S.artifacts.owned || !S.artifacts.owned.includes('admin_access')) return;
      const isOpen = !adminPanel.classList.contains('hidden');
      if (isOpen && S.adminIsSandbox) {
        adminPanel.classList.add('hidden');
      } else {
        openAdminPanel(true);
        showEventToast('🛠 ПЕСОЧНИЦА АКТИВНА', 'Огонёк POWER погас · ачивки и дропы отключены в этом забеге', '#f59e0b');
      }
      if (window.SnakeAudio.playUiClick) window.SnakeAudio.playUiClick();
      if (Fn.syncHandheldChrome) Fn.syncHandheldChrome();
      DOM.hwAdminBtn.blur();
    });
  }
  if (DOM.adminPinCancelBtn) {
    DOM.adminPinCancelBtn.addEventListener('click', closeAdminPinPrompt);
  }
  if (DOM.adminPinOverlayEl) {
    DOM.adminPinOverlayEl.addEventListener('click', (e) => {
      if (e.target === DOM.adminPinOverlayEl) {
        closeAdminPinPrompt();
        return;
      }
      const pBtn = e.target.closest('[data-pin-key]');
      if (pBtn) submitAdminPinDigit(pBtn.dataset.pinKey);
    });
  }

  adminCloseBtn.addEventListener('click', () => {
    adminPanel.classList.add('hidden');
    if (Fn.syncHandheldChrome) Fn.syncHandheldChrome();
  });

  adminPanel.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-adm]');
    if (!btn) return;
    btn.blur();
    const action = btn.dataset.adm;
    if (S.adminIsSandbox) {
      S.sandboxAdminUsed = true;
      if (action === 'add1' || action === 'add5' || action === 'portal' || action.startsWith('adm_')) {
        return;
      }
    }
    const now = getGameNow();

    if (S.state !== 'playing' && action !== 'god' && action !== 'clear') {
      startGame();
    }

    if (action === 'add1') adminAddPoints(1);
    else if (action === 'add5') adminAddPoints(5);
    else if (action === 'heal') {
      healPlayerHp(getMaxHp());
      window.SnakeAudio.playMinecraftApple();
    } else if (action === 'god') {
      S.godMode = !S.godMode;
      admGodBtn.textContent = `Бессмертие: ${S.godMode ? 'ON' : 'OFF'}`;
      admGodBtn.classList.toggle('active', S.godMode);
      if (S.adminIsSandbox && S.godMode) S.sandboxAdminUsed = true;
    } else if (action === 'portal') {
      S.hasPortalGun = true;
      window.SnakeAudio.playMinecraftApple();
      showEventToast('🔫 Портальная пушка', 'Выдана через Admin', '#00c7ff');
    } else if (action === 'chaos') {
      if (!S.chaosMode) {
        expandArenaToChaos(now);
        S.boardPurpleMix = 1;
        S.nextRandomEffectAt = now + 10000;
        S.nextEffectScore = S.score + 5;
      }
    } else if (action === 'spd_slow') {
      S.adminSpeedMult = 0.6;
      S.tickMs = getEffectiveTickMs();
    } else if (action === 'spd_norm') {
      S.adminSpeedMult = 1;
      S.tickMs = getEffectiveTickMs();
    } else if (action === 'spd_fast') {
      S.adminSpeedMult = 1.6;
      S.tickMs = getEffectiveTickMs();
    } else if (action.startsWith('ev_') || action.startsWith('fx_')) {
      if (!S.chaosMode) {
        expandArenaToChaos(now);
        S.boardPurpleMix = 1;
      }
      clearActiveEventsForAdmin();
      if (action === 'ev_red') Fn.startMinesweeperEvent(now, false);
      else if (action === 'ev_tetris') Fn.startTetrisEvent(now, false);
      else if (action === 'ev_paint') Fn.startPaintEvent(now, false);
      else if (action === 'ev_glitch') Fn.startGlitchEvent(now, false);
      else if (action === 'ev_worm') Fn.startWormEvent(now, false);
      else if (action === 'ev_captcha') Fn.startCaptchaEvent(now, false);
      else if (action === 'ev_gold') Fn.startTimeStopEvent(now, false);
      else if (action === 'ev_deathnote') Fn.startDeathNoteEvent(now, false);
      else if (action === 'ev_shadow') Fn.startShadowCloneEvent(now, false);
      else if (action === 'ev_sniper') Fn.startSniperEvent(now, false);
      else if (action === 'ev_midas') Fn.startMidasEvent(now, false);
      else if (action === 'ev_purple') Fn.startDisasterEvent(now, false);
      else if (action === 'ev_blackhole') {
        S.disasterBag = ['black_hole'];
        Fn.startDisasterEvent(now, false);
      } else if (action === 'ev_rift') {
        S.disasterBag = ['rift'];
        Fn.startDisasterEvent(now, false);
      } else if (action === 'ev_flowey') {
        S.disasterBag = ['flowey'];
        Fn.startDisasterEvent(now, false);
      }
      else if (action === 'ev_green') Fn.startGreenCataclysm(now, false);
      else if (action === 'ev_sans') Fn.startSansEvent(now, false);
      else if (action === 'ev_minos') Fn.startMinosEvent(now, false);
      else if (action === 'ev_eye') Fn.startEyeEvent(now, false);
      else if (action === 'ev_twins') Fn.startTwinsEvent(now, false);
      else if (action === 'ev_pvz') Fn.startPvzEvent(getWorldNow(), false);
      else if (action === 'ev_jc') Fn.startJudgementCutEvent(getWorldNow(), false);
      else if (action === 'ev_homelander') Fn.startHomelanderEvent(getWorldNow(), false);
      else if (action === 'ev_mc') Fn.spawnMinecraftGoldenApple(now);
      else {
        const fxMap = {
          fx_spinner: 'spinner',
          fx_pulse: 'arena_pulse',
          fx_fake: 'fake_apples',
          fx_rotate: 'world_rotate',
          fx_fog: 'fog_sonar',
          fx_pinball: 'pinball',
        };
        S.randomEffectBag = [fxMap[action]];
        Fn.startRandomEffect(now);
      }
    } else if (action === 'room_survive' || action.startsWith('s2_p')) {
      const wNow = getWorldNow();
      if (!S.chaosMode) {
        expandArenaToChaos(now);
        S.boardPurpleMix = 1;
      }
      clearActiveEventsForAdmin();
      S.apples = [];
      S.mainDoorOpen = true;
      S.currentRoom = 'survive';
      S.surviveTimer = { startTime: wNow, duration: 120000 };
      const len = S.snake.length;
      S.dir = { x: 0, y: -1 };
      S.snake = Array.from({ length: len }, (_, i) => ({ x: 55, y: 24 + i }));
      S.prevSnake = S.snake.map((s) => ({ ...s }));
      S.inputQueue = [];
      S.camX = 38 * S.cellSize + CANVAS_W / 2;
      S.camY = CANVAS_H / 2;
      phaseBadge.textContent = '🟥 ВЫЖИВАНИЕ';
      eventTimerBadge.classList.remove('hidden');

      if (action === 'room_survive') {
        S.rainbowApple = { x: 55, y: 15, spawnedAt: wNow, stage: 1 };
        eventTimerBadge.textContent = '⏱️ 2:00';
      } else if (action === 's2_p1') {
        Fn.startRedGauntlet(wNow);
      } else if (action === 's2_p2') {
        Fn.startRedGauntlet2(wNow);
      } else if (action === 's2_p3') {
        Fn.startRedGauntlet3(wNow);
      } else if (action === 's2_p4') {
        Fn.startRedGauntlet4(wNow);
      }
    } else if (
      action === 'room_boss' ||
      action === 'boss_p1' ||
      action === 'boss_t12' ||
      action === 'boss_p2' ||
      action === 'boss_mg' ||
      action === 'boss_p3_1' ||
      action === 'boss_p3_2' ||
      action === 'boss_p3_3'
    ) {
      const wNow = getWorldNow();
      if (!S.chaosMode) {
        expandArenaToChaos(now);
        S.boardPurpleMix = 1;
      }
      clearActiveEventsForAdmin();
      S.apples = [];
      S.mainDoorOpen = true;
      S.surviveDoorOpen = true;
      S.surviveTimer = null;
      S.currentRoom = action === 'boss_p3_3' ? 'final' : 'boss';
      const len = Math.max(4, S.snake.length);
      S.dir = { x: 1, y: 0 };
      if (action === 'boss_p3_2') {
        S.escapeDoorOpen = false;
        S.snake = Array.from({ length: len }, (_, i) => ({ x: 106 - i, y: 15 }));
        S.camX = clamp((109 + 0.5) * S.cellSize, 84 * S.cellSize + CANVAS_W / 2, 124 * S.cellSize - CANVAS_W / 2);
        S.camY = 15 * S.cellSize;
      } else if (action === 'boss_p3_3') {
        S.escapeDoorOpen = true;
        S.finalDoorOpen = true;
        S.snake = Array.from({ length: len }, (_, i) => ({ x: FINAL_XMIN + 5 - Math.min(4, i), y: 15 + Math.max(0, i - 4) }));
        S.camX = FINAL_XMIN * S.cellSize + CANVAS_W / 2;
        S.camY = 15 * S.cellSize;
      } else {
        S.snake = Array.from({ length: len }, (_, i) => ({ x: 96 - i, y: 15 }));
        S.camX = clamp((96 + 0.5) * S.cellSize, 84 * S.cellSize + CANVAS_W / 2, 124 * S.cellSize - CANVAS_W / 2);
        S.camY = 15 * S.cellSize;
      }
      S.prevSnake = S.snake.map((s) => ({ ...s }));
      S.inputQueue = [];
      phaseBadge.textContent = '🟥⚔️ ЗМЕЯ 2';
      eventTimerBadge.classList.add('hidden');
      if (action === 'room_boss') {
        Fn.startSnakeBossIntro(wNow);
      } else if (action === 'boss_p1') {
        Fn.startBossPhase1Direct(wNow, 0);
      } else if (action === 'boss_t12') {
        Fn.startBossPhase1Direct(wNow, 10);
        Fn.startBossTransition1to2(wNow, S.snakeBoss);
      } else if (action === 'boss_p2') {
        Fn.startBossPhase2Direct(wNow);
      } else if (action === 'boss_mg') {
        Fn.startBossPhase2Direct(wNow);
        Fn.startBossMinigame();
      } else if (action === 'boss_p3_1') {
        Fn.startBossStage31Direct(wNow);
      } else if (action === 'boss_p3_2') {
        Fn.startBossStage32Direct(wNow);
      } else if (action === 'boss_p3_3') {
        Fn.startBossStage33Direct(wNow);
      }
    } else if (action === 'adm_alchemy_mats') {
      Object.keys(INGREDIENTS).forEach((k) => {
        S.alchemy.ingredients[k] = (S.alchemy.ingredients[k] || 0) + 2;
      });
      Fn.saveAlchemy();
      Fn.updateAlchemyReadyBadge();
      if (craftOverlayEl && !craftOverlayEl.classList.contains('hidden')) Fn.renderCraftModal();
      showEventToast('🧪 +ВСЕ ИНГРЕДИЕНТЫ', '+2 каждого из 17 ресурсов!', '#00e5ff');
    } else if (action === 'adm_speed_pot') {
      POTION_RECIPES.forEach((r) => {
        S.alchemy.potions[r.id] = (S.alchemy.potions[r.id] || 0) + 1;
      });
      Fn.equipPotionToSlot('phoenix_elixir');
      Fn.saveAlchemy();
      Fn.updateAlchemyReadyBadge();
      Fn.renderHudPotions();
      if (craftOverlayEl && !craftOverlayEl.classList.contains('hidden')) Fn.renderCraftModal();
      showEventToast('⚡ +ВСЕ ЗЕЛЬЯ', `+1 каждого из ${POTION_RECIPES.length} зелий добавлено в сумку!`, '#00e5ff');
    } else if (action === 'adm_dog_spawn') {
      const wNow = getWorldNow();
      if (!S.chaosMode) {
        expandArenaToChaos(now);
        S.boardPurpleMix = 1;
      }
      clearActiveEventsForAdmin();
      S.apples = [];
      S.snakeBoss = null;
      S.dogBoss = null;
      S.mainDoorOpen = true;
      S.surviveDoorOpen = true;
      S.snake2DefeatedInRun = true;
      S.surviveTimer = null;
      S.currentRoom = 'boss';
      const len = Math.max(4, S.snake.length);
      S.dir = { x: 1, y: 0 };
      S.snake = Array.from({ length: len }, (_, i) => ({ x: 103 - i, y: 15 }));
      S.prevSnake = S.snake.map((s) => ({ ...s }));
      S.inputQueue = [];
      S.camX = clamp((103 + 0.5) * S.cellSize, 84 * S.cellSize + CANVAS_W / 2, 124 * S.cellSize - CANVAS_W / 2);
      S.camY = 15 * S.cellSize;
      phaseBadge.textContent = '🐉 DoG';
      eventTimerBadge.classList.add('hidden');
      if (Fn.startDogBoss) Fn.startDogBoss(getGameNow(), wNow);
    } else if (action === 'adm_art_all') {
      if (S.artifacts) {
        [
          'sandevistan',
          'feedbacker',
          'rick_portal',
          'sapper_shovel',
          'cardboard_box',
          'dice_d6',
          'admin_access',
          'yamato',
          'black_shard',
          'crowbar',
          'gaster_blaster',
          'save_star',
          'cosmic_worm',
        ].forEach((id) => {
          if (!S.artifacts.owned.includes(id)) S.artifacts.owned.push(id);
        });
        S.artifacts.consumables.compound_v = (S.artifacts.consumables.compound_v || 0) + 2;
        S.artifacts.consumables.stand_arrow = (S.artifacts.consumables.stand_arrow || 0) + 2;
        if (!S.artifacts.equipped.some(Boolean)) {
          S.artifacts.equipped = ['yamato', 'black_shard', 'gaster_blaster'];
        }
        if (Fn.saveArtifacts) Fn.saveArtifacts();
        if (Fn.renderArtifactsHud) Fn.renderArtifactsHud();
        if (Fn.syncHandheldChrome) Fn.syncHandheldChrome();
        if (artifactsOverlayEl && !artifactsOverlayEl.classList.contains('hidden') && Fn.renderArtifactsModal) Fn.renderArtifactsModal();
        showEventToast('🗿 +ВСЕ АРТЕФАКТЫ', 'Открыты все 14 артефактов (+2 V и +2 Стрелы)!', '#facc15');
      }
    } else if (action === 'adm_eddi') {
      if (S.artifacts) {
        S.artifacts.eddi += 20000;
        if (Fn.saveArtifacts) Fn.saveArtifacts();
        if (Fn.renderArtifactsModal) Fn.renderArtifactsModal();
        showEventToast('€$ +20 000 ЭДДИ', `Баланс: ${S.artifacts.eddi.toLocaleString('ru-RU')} €$`, '#facc15');
      }
    } else if (action === 'adm_comp_v') {
      if (S.artifacts) {
        S.artifacts.consumables.compound_v = (S.artifacts.consumables.compound_v || 0) + 1;
        if (Fn.saveArtifacts) Fn.saveArtifacts();
        if (Fn.renderArtifactsModal) Fn.renderArtifactsModal();
        showEventToast('💉 +1 СЫВОРОТКА V', 'Добавлена в Предметы → Артефакты!', '#38bdf8');
      }
    } else if (action === 'adm_stand_arrow') {
      if (S.artifacts) {
        S.artifacts.consumables.stand_arrow = (S.artifacts.consumables.stand_arrow || 0) + 1;
        if (Fn.saveArtifacts) Fn.saveArtifacts();
        if (Fn.renderArtifactsModal) Fn.renderArtifactsModal();
        showEventToast('🏹 +1 СТРЕЛА СТЕНДА', 'Добавлена в Предметы → Артефакты!', '#facc15');
      }
    } else if (action === 'clear') {
      clearActiveEventsForAdmin();
    }
  });

  resetGame();
  if (Fn.refreshSaveUi) Fn.refreshSaveUi();
  requestAnimationFrame(loop);

  Object.assign(Fn, { getEffectiveTickMs, showEventToast, spawnParticles, spawnRing, getFreeCells, randomTeleportDelay, spawnClassicApple, spawnChaosApple, updateHeartsUI, healPlayerHp, healPlayerHearts, syncHeartsFromHp, getActiveThreatCount, triggerHealAction, applyPlayerBurn, checkNearMissDodges, updateHealing, triggerRewindTotemSave, damagePlayer, resetGame, startGame, togglePause, endGame, winGame, startVictoryCutscene, updateVictoryCutscene, queueDirection, generateLightningBolt, startCutscene, expandArenaToChaos, updateCutscene, isInMain, isInRedCorridor, isInSurvive, isInBlueCorridor, isInBoss, isInEscapeCorridor, isInFinalArena, isCellWalkable, getRoomBounds, step, updateAppleTeleports, updateEffects, updateRoomProgression, ensureExtraRoomsCache, drawWorldMap, loop, normalizeKonamiKey, getCanvasCoordsFromTouch, isMobileControlsActive, updateMobileControlsVisibility, syncSettingsUI, openSettings, closeSettings, clearActiveEventsForAdmin, adminAddPoints });
})(window.SnakeApp);

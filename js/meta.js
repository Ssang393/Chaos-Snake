((App) => {
  'use strict';
  const { C, DOM, S, U, Fn } = App;
  const {
    STORAGE_PROFILE_KEY,
    SNAKE_SKINS,
    ACHIEVEMENT_RARITIES,
    ACHIEVEMENTS,
    BESTIARY_ENTRIES,
    PRACTICE_TARGETS,
    DEFAULT_KEYBINDS,
    INGREDIENTS,
    STAGE_TIPS,
    CANVAS_W,
  } = C;
  const {
    gameWrapper,
    powerLedEl,
    stageBadgeEl,
    handheldStatusEl,
    goldenShieldBadgeEl,
    riskPactBadgeEl,
    overlayBestLineEl,
    overlayWinsLineEl,
    overlayBestiaryBtn,
    overlayProfileBtn,
    overlayPracticeBtn,
    bestiaryOverlayEl,
    bestiaryCloseBtn,
    bestiaryListEl,
    bestiaryDetailEl,
    profileOverlayEl,
    profileCloseBtn,
    skinsListEl,
    achievementsListEl,
    profileStatsEl,
    practiceOverlayEl,
    practiceCloseBtn,
    practiceGridEl,
    practiceProgressEl,
    itemsOverlayEl,
    itemsCloseBtn,
    itemsOpenCraftBtn,
    keybindsGridEl,
    keybindsResetBtn,
    boardFrame,
    phaseBadge,
    eventTimerBadge,
    eventHudBarEl,
    eventHudCatEl,
    eventHudNameEl,
    eventHudStatEl,
    tipStickerEl,
    tipStickerTitleEl,
    tipStickerBodyEl,
    tipStickerMetaEl,
    tipStickerCloseEl,
  } = DOM;
  const { getGameNow, getWorldNow, clamp, saveSettings } = U;

  let selectedBeastId = BESTIARY_ENTRIES[0] ? BESTIARY_ENTRIES[0].id : null;

  function loadProfile() {
    const defaults = {
      wins: 0,
      totalRuns: 0,
      bestCombo: 1,
      totalPlaySec: 0,
      potionsBrewed: 0,
      permMaxHearts: 3,
      unlockedSkins: ['classic'],
      equippedSkin: 'classic',
      achievements: [],
      specialWill: false,
      deathCounts: {},
      seenEvents: [],
      clearedStages: [],
      wonDifficulties: [],
    };
    try {
      const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      const skins = Array.isArray(p.unlockedSkins) ? p.unlockedSkins.filter((id) => SNAKE_SKINS.some((s) => s.id === id)) : ['classic'];
      if (!skins.includes('classic')) skins.unshift('classic');
      const eq = skins.includes(p.equippedSkin) ? p.equippedSkin : 'classic';
      const achs = Array.isArray(p.achievements) ? p.achievements.filter((id) => ACHIEVEMENTS.some((a) => a.id === id)) : [];
      const seenSet = new Set(Array.isArray(p.seenEvents) ? p.seenEvents.filter((id) => typeof id === 'string') : []);
      const clearSet = new Set(Array.isArray(p.clearedStages) ? p.clearedStages.filter((id) => typeof id === 'string') : []);
      const wonDiffSet = new Set(Array.isArray(p.wonDifficulties) ? p.wonDifficulties.filter((d) => typeof d === 'string') : []);
      // Ретроактивно выдаём заслуженные скины и сложности, если они не были сохранены раньше
      const addSkin = (sid) => {
        if (SNAKE_SKINS.some((s) => s.id === sid) && !skins.includes(sid)) skins.push(sid);
      };
      if (clearSet.has('eye') || clearSet.has('twins')) addSkin('emerald_venom');
      if (clearSet.has('s2_p4')) addSkin('knight');
      if ((Number(p.wins) || 0) > 0) addSkin('crimson_boss');
      try {
        if (Number(localStorage.getItem(C.STORAGE_BEST_KEY) || 0) >= 25) addSkin('cyber');
      } catch {}
      const wins = Math.max(0, Math.floor(Number(p.wins) || 0));
      if (achs.includes('hell_pain')) wonDiffSet.add('pain');
      if (achs.includes('hell_hell')) wonDiffSet.add('hell');
      if (wins > 0 && wonDiffSet.size === 0) wonDiffSet.add('normal');

      // Мягкая миграция старых сохранений: если ачивки/победы уже есть — сохраняем доступ
      if (achs.includes('sans_clean')) { seenSet.add('sans'); clearSet.add('sans'); }
      if (achs.includes('eye_slayer')) { seenSet.add('eye'); clearSet.add('eye'); }
      if (achs.includes('reactor_master')) { seenSet.add('s2_p3'); }
      if (achs.includes('knight_survivor')) {
        ['s2_p1', 's2_p2', 's2_p3', 's2_p4'].forEach((id) => { seenSet.add(id); clearSet.add(id); });
      }
      if (achs.includes('boss_slayer') || achs.includes('risk_champion') || wins > 0) {
        ['s2_p1', 's2_p2', 's2_p3', 's2_p4', 'boss_p1', 'boss_p2', 'boss_p3_1', 'boss_p3_2', 'boss_p3_3'].forEach((id) => {
          seenSet.add(id);
          clearSet.add(id);
        });
      }
      clearSet.forEach((id) => seenSet.add(id));

      return {
        wins,
        totalRuns: Math.max(0, Math.floor(Number(p.totalRuns) || 0)),
        bestCombo: Math.max(1, Number(p.bestCombo) || 1),
        totalPlaySec: Math.max(0, Math.floor(Number(p.totalPlaySec) || 0)),
        potionsBrewed: Math.max(0, Math.floor(Number(p.potionsBrewed) || 0)),
        permMaxHearts: Number(p.permMaxHearts) === 4 ? 4 : 3,
        unlockedSkins: skins,
        equippedSkin: eq,
        achievements: achs,
        specialWill: Boolean(p.specialWill) || achs.includes('dog_infernum'),
        deathCounts: p.deathCounts && typeof p.deathCounts === 'object' ? { ...p.deathCounts } : {},
        seenEvents: Array.from(seenSet),
        clearedStages: Array.from(clearSet),
        wonDifficulties: Array.from(wonDiffSet),
      };
    } catch {
      return defaults;
    }
  }

  function hasSeenEvent(id) {
    return Boolean(S.profile && Array.isArray(S.profile.seenEvents) && S.profile.seenEvents.includes(id));
  }

  function hasSeenAny(ids) {
    if (!ids || ids.length === 0) return true;
    if (!S.profile) return false;
    return ids.some((id) => hasSeenEvent(id));
  }

  function isStageCleared(id) {
    return Boolean(S.profile && Array.isArray(S.profile.clearedStages) && S.profile.clearedStages.includes(id));
  }

  function hasNormalPlusWin() {
    if (!S.profile || !Array.isArray(S.profile.wonDifficulties)) return false;
    return S.profile.wonDifficulties.some((d) => ['normal', 'hard', 'pain', 'hell'].includes(d));
  }

  function isPracticeUnlocked(target) {
    return isStageCleared(target);
  }

  function markEventSeen(id) {
    if (S.isPractice || S.sandboxAdminUsed || !S.profile || !id) return false;
    if (!Array.isArray(S.profile.seenEvents)) S.profile.seenEvents = [];
    if (S.profile.seenEvents.includes(id)) return false;
    S.profile.seenEvents.push(id);
    saveProfile();
    return true;
  }

  function recordStageClear(id, toastLabel = null) {
    if (S.isPractice || S.sandboxAdminUsed || !S.profile || !id) return false;
    if (!Array.isArray(S.profile.seenEvents)) S.profile.seenEvents = [];
    if (!Array.isArray(S.profile.clearedStages)) S.profile.clearedStages = [];
    let changed = false;
    if (!S.profile.seenEvents.includes(id)) {
      S.profile.seenEvents.push(id);
      changed = true;
    }
    let newlyCleared = false;
    if (!S.profile.clearedStages.includes(id)) {
      S.profile.clearedStages.push(id);
      changed = true;
      newlyCleared = true;
    }
    if (changed) saveProfile();
    if (id === 'eye' || id === 'twins') unlockSkin('emerald_venom');
    if (id === 's2_p4') unlockSkin('knight');
    if (newlyCleared && toastLabel) {
      Fn.showEventToast('🔓 ПРАКТИКА ОТКРЫТА', `Теперь доступен режим: ${toastLabel}`, '#eab308');
    }
    return newlyCleared;
  }

  function saveProfile() {
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(S.profile));
    } catch {
      // Игнорируем ошибку квоты
    }
  }

  function getEquippedSkin() {
    const id = S.profile ? S.profile.equippedSkin : 'classic';
    return SNAKE_SKINS.find((s) => s.id === id) || SNAKE_SKINS[0];
  }

  const unlockBannerQueue = [];
  let unlockBannerTimer = null;
  let unlockBannerActive = false;

  function processUnlockBannerQueue() {
    const el = document.getElementById('unlock-banner');
    if (!el || unlockBannerActive || unlockBannerQueue.length === 0) return;
    const item = unlockBannerQueue.shift();
    unlockBannerActive = true;

    const iconEl = document.getElementById('unlock-banner-icon');
    const kickerEl = document.getElementById('unlock-banner-kicker');
    const rarityEl = document.getElementById('unlock-banner-rarity');
    const titleEl = document.getElementById('unlock-banner-title');
    const descEl = document.getElementById('unlock-banner-desc');

    el.style.setProperty('--unlock-accent', item.accent || '#facc15');
    if (kickerEl) kickerEl.textContent = item.kicker || 'НАГРАДА';
    if (rarityEl) {
      rarityEl.textContent = item.rarityLabel || '';
      rarityEl.style.display = item.rarityLabel ? '' : 'none';
    }
    if (titleEl) titleEl.textContent = item.title || '';
    if (descEl) descEl.textContent = item.desc || '';
    if (iconEl) {
      if (item.skin) {
        iconEl.textContent = '🐍';
        iconEl.style.background = `linear-gradient(135deg, ${item.skin.body}, ${item.skin.head})`;
        iconEl.style.borderColor = item.skin.outline || item.accent || '#facc15';
      } else {
        iconEl.textContent = item.icon || '🏆';
        iconEl.style.background = 'rgba(255, 255, 255, 0.08)';
        iconEl.style.borderColor = item.accent || '#facc15';
      }
    }

    el.classList.remove('hidden', 'is-leaving');
    // Перезапускаем анимацию блика
    const shine = el.querySelector('.unlock-banner-shine');
    if (shine) {
      shine.style.animation = 'none';
      void shine.offsetWidth;
      shine.style.animation = '';
    }

    if (unlockBannerTimer) clearTimeout(unlockBannerTimer);
    unlockBannerTimer = setTimeout(() => {
      el.classList.add('is-leaving');
      setTimeout(() => {
        el.classList.add('hidden');
        el.classList.remove('is-leaving');
        unlockBannerActive = false;
        processUnlockBannerQueue();
      }, 340);
    }, 3400);
  }

  function showUnlockBanner(opts) {
    unlockBannerQueue.push(opts);
    processUnlockBannerQueue();
  }

  function unlockSkin(id) {
    if (S.isPractice || S.sandboxAdminUsed || !S.profile) return false;
    const sk = SNAKE_SKINS.find((s) => s.id === id);
    if (!sk || S.profile.unlockedSkins.includes(id)) return false;
    S.profile.unlockedSkins.push(id);
    saveProfile();
    if (window.SnakeAudio.playAchievement) window.SnakeAudio.playAchievement();
    showUnlockBanner({
      kicker: 'НОВЫЙ ОБЛИК ЗМЕЙКИ',
      rarityLabel: 'СКИН',
      title: sk.name,
      desc: `${sk.desc || 'Доступен в профиле'} · Выбрать в Профиле`,
      accent: sk.head || '#4ade80',
      skin: sk,
    });
    return true;
  }

  const SAVE_BLOCKED_ACHS = new Set([
    'hell_pain',
    'hell_hell',
    'boss_slayer',
    'risk_champion',
    'knight_survivor',
    'reactor_master',
    'sans_clean',
    'eye_slayer',
    'is_that_minos',
    'terminal_velocity',
    'rival',
    'well_well_well',
    'score_25',
  ]);

  function unlockAchievement(id) {
    if (S.isPractice || S.sandboxAdminUsed || !S.profile) return false;
    if (S.loadedFromSave && SAVE_BLOCKED_ACHS.has(id)) return false;
    const ach = ACHIEVEMENTS.find((a) => a.id === id);
    if (!ach || S.profile.achievements.includes(id)) return false;

    S.profile.achievements.push(id);
    saveProfile();
    syncHandheldChrome();
    if (window.SnakeAudio.playAchievement) window.SnakeAudio.playAchievement();
    const rar = ACHIEVEMENT_RARITIES[ach.rarity] || ACHIEVEMENT_RARITIES.common;
    showUnlockBanner({
      kicker: 'ДОСТИЖЕНИЕ ОТКРЫТО',
      rarityLabel: rar.label,
      title: ach.title,
      desc: ach.desc,
      accent: rar.color,
      icon: '🏆',
    });
    return true;
  }

  function getCurrentDamageSource(fallback = 'Стена арены') {
    if (S.dogBoss) {
      return S.dogBoss.isInfernum ? 'Пожиратель Богов (Инфернум)' : 'Пожиратель Богов';
    }
    if (S.snakeBoss) {
      if (S.snakeBoss.subState === 'phase3_3') return 'Змея 2 (Финальный шторм)';
      if (S.snakeBoss.subState === 'phase3_2') return 'Змея 2 (Погоня)';
      if (S.snakeBoss.subState === 'phase3_1') return 'Змея 2 (Таран)';
      if (S.snakeBoss.subState === 'phase2') return 'Змея 2 (Фаза 2)';
      return 'Змея 2 (Фаза 1)';
    }
    if (S.redGauntlet4) return 'Рокочущий Рыцарь (Этап 4)';
    if (S.redGauntlet3) return 'Реакторы и Орбиталка (Этап 3)';
    if (S.redGauntlet2) return 'Красная арена (Этап 2)';
    if (S.redGauntlet) return 'Красная арена (Этап 1)';
    if (S.twinsEvent) return 'Близнецы (Террария)';
    if (S.pvzEvent) return 'Зомби (Plants vs. Zombies)';
    if (S.jcEvent) return 'Judgement Cut End (Вергилий)';
    if (S.homelanderEvent) return 'Хоумлендер (The Boys)';
    if (S.eyeEvent) return 'Глаз Ктулху';
    if (S.sansEvent) return 'Санс';
    if (S.minosEvent) return 'Минос Прайм';
    if (S.greenEvent) return 'Зелёный катаклизм';
    if (S.disaster) {
      if (S.disaster.kind === 'black_hole') return 'Чёрная дыра';
      if (S.disaster.kind === 'rift') return 'Разлом землетрясения';
      if (S.disaster.kind === 'flowey') return 'Флауи (Undertale)';
      return 'Внезапное бедствие';
    }
    if (S.timeStop) return 'Тайм-стоп';
    if (S.deathNote) return 'Тетрадь Смерти';
    if (S.shadowCloneEvent) return 'Теневой клон';
    if (S.sniperEvent) return 'Снайперский прицел';
    if (S.midasEvent) return 'След Мидаса';
    if (S.minesweeper) return 'Сапёр';
    if (S.tetrisEvent) return 'Тетрис';
    if (S.paintEvent) return 'MS Paint';
    if (S.glitchEvent) return 'Битые пиксели';
    if (S.wormEvent) return 'Червь-вирус (BSOD)';
    if (S.captchaEvent) return 'Google Капча';
    if (S.randomEffect) return 'Случайный хаос';
    return fallback;
  }

  function getActiveEventHudInfo(now = getWorldNow()) {
    if (S.dogBoss) {
      const w = S.dogBoss.mainWorm;
      const mode = S.dogBoss.isInfernum ? 'ИНФЕРНУМ' : 'КАЛАМИТИ';
      const hpTxt = w ? `${Math.ceil(w.hp)}/${w.maxHp} ХП` : '0';
      return {
        cat: 'СЕКРЕТНЫЙ БОСС',
        name: `DoG · ${mode}`,
        stat: S.dogBoss.secondWorm && S.dogBoss.secondWorm.hp > 0 ? `×2 ЧЕРВЯ · ${hpTxt}` : hpTxt,
        color: S.dogBoss.isInfernum ? '#e11d48' : '#9333ea',
      };
    }
    if (S.snakeBoss) return null;
    const list = [];

    if (S.redGauntlet4) {
      const rem = Math.max(0, (S.redGauntlet4.duration - (now - S.redGauntlet4.startTime)) / 1000);
      list.push({ cat: 'АРЕНА 2 · 4/4', name: 'Рокочущий Рыцарь', stat: `${rem.toFixed(1)}с`, color: '#a855f7' });
    }
    if (S.redGauntlet3) {
      const rem = Math.max(0, (S.redGauntlet3.duration - (now - S.redGauntlet3.startTime)) / 1000);
      list.push({ cat: 'АРЕНА 2 · 3/4', name: 'Кнопки детонатора', stat: `Откл: ${S.redGauntlet3.defusedCount} · ${rem.toFixed(1)}с`, color: '#22c55e' });
    }
    if (S.redGauntlet2) {
      const rem = Math.max(0, (S.redGauntlet2.duration - (now - S.redGauntlet2.startTime)) / 1000);
      list.push({ cat: 'АРЕНА 2 · 2/4', name: 'Катки и Бластеры', stat: `${rem.toFixed(1)}с`, color: '#ef4444' });
    }
    if (S.redGauntlet) {
      const rem = Math.max(0, (S.redGauntlet.duration - (now - S.redGauntlet.startTime)) / 1000);
      list.push({ cat: 'АРЕНА 2 · 1/4', name: 'Молнии и Мины', stat: `${rem.toFixed(1)}с`, color: '#f97316' });
    }
    if (S.greenEvent) {
      list.push({ cat: 'ЗЕЛЁНОЕ ЯБЛОКО', name: 'Кислотный катаклизм', stat: 'Уйди от обвала!', color: '#16a34a' });
    }
    if (S.twinsEvent) {
      const sp = S.twinsEvent.spaz.alive ? S.twinsEvent.spaz.hp : 0;
      const rt = S.twinsEvent.ret.alive ? S.twinsEvent.ret.hp : 0;
      list.push({ cat: 'ЯБЛОКО ОТСЫЛОК', name: 'Близнецы', stat: `Спазм: ${sp} · Ретин: ${rt}`, color: '#16a34a' });
    }
    if (S.pvzEvent) {
      const rem = Math.max(0, (S.pvzEvent.duration - (getWorldNow() - S.pvzEvent.startTime)) / 1000);
      list.push({ cat: 'ЯБЛОКО ОТСЫЛОК', name: 'Plants vs. Zombies', stat: `Волна · ${rem.toFixed(1)}с`, color: '#16a34a' });
    }
    if (S.jcEvent) {
      list.push({
        cat: 'ЯБЛОКО ОТСЫЛОК',
        name: 'Judgement Cut End',
        stat: `Волна ${Math.min(S.jcEvent.totalWaves, S.jcEvent.wave + 1)}/${S.jcEvent.totalWaves}`,
        color: '#38bdf8',
      });
    }
    if (S.homelanderEvent) {
      const h = S.homelanderEvent;
      list.push({
        cat: 'ЯБЛОКО ОТСЫЛОК',
        name: 'Хоумлендер',
        stat: h.state === 'flex' ? 'УДАРЬ В ПОЗЕ!' : `HP ${h.hp}/${h.maxHp}`,
        color: '#ef4444',
      });
    }
    if (S.eyeEvent) {
      list.push({ cat: 'ЯБЛОКО ОТСЫЛОК', name: 'Глаз Ктулху', stat: `HP ${S.eyeEvent.hp}/${S.eyeEvent.maxHp}`, color: '#dc2626' });
    }
    if (S.sansEvent) {
      const sub = S.sansEvent.attack === 'bones' ? 'Волна костей' : 'Гастер-бластеры';
      list.push({ cat: 'ЯБЛОКО ОТСЫЛОК', name: 'Санс', stat: sub, color: '#0284c7' });
    }
    if (S.minosEvent) {
      list.push({ cat: 'ЯБЛОКО ОТСЫЛОК', name: 'Минос Прайм', stat: `Атак: ${S.minosEvent.attacksLeft + 1}`, color: '#0891b2' });
    }
    if (S.disaster) {
      const dMap = {
        meteors: 'Метеориты',
        lasers: 'Лазеры',
        spikes: 'Шипы',
        storm: 'Гроза',
        hail: 'Град',
        black_hole: 'Чёрная дыра',
        rift: 'Разлом',
        flowey: 'Флауи',
      };
      let stat = 'Уклоняйся!';
      if (S.disaster.kind === 'black_hole') {
        stat = S.disaster.bhPhase === 'collapse_warn' || S.disaster.bhPhase === 'explode' ? 'Взрыв кольцом!' : 'Держись от воронки!';
      } else if (S.disaster.kind === 'rift') {
        stat = `Разлом ${Math.min(S.disaster.totalWaves || 1, (S.disaster.wave || 0) + 1)}/${S.disaster.totalWaves || 1}`;
      } else if (S.disaster.kind === 'flowey') {
        stat = 'Дружелюбные пули!';
      }
      list.push({ cat: 'ФИОЛЕТОВОЕ ЯБЛОКО', name: dMap[S.disaster.kind] || 'Бедствие', stat, color: '#9333ea' });
    }
    if (S.timeStop) {
      list.push({ cat: 'ЗОЛОТОЕ ЯБЛОКО', name: 'Тайм-стоп', stat: S.timeStop.phase === 'frozen' ? 'Время замерло!' : 'Ножи летят!', color: '#ca8a04' });
    }
    if (S.deathNote) {
      list.push({ cat: 'ЗОЛОТОЕ ЯБЛОКО', name: 'Тетрадь Смерти', stat: 'Не стой на клетке!', color: '#475569' });
    }
    if (S.shadowCloneEvent) {
      const rem = Math.max(0, (S.shadowCloneEvent.duration - (getWorldNow() - S.shadowCloneEvent.startTime)) / 1000);
      list.push({ cat: 'ЗОЛОТОЕ ЯБЛОКО', name: 'Теневой клон', stat: `Повторяет путь · ${rem.toFixed(1)}с`, color: '#475569' });
    }
    if (S.sniperEvent) {
      const s = S.sniperEvent;
      list.push({ cat: 'ЗОЛОТОЕ ЯБЛОКО', name: 'Снайпер', stat: `Выстрел ${Math.min(s.totalShots, s.shotsFired + 1)}/${s.totalShots}`, color: '#ca8a04' });
    }
    if (S.midasEvent) {
      const rem = Math.max(0, (S.midasEvent.duration - (getWorldNow() - S.midasEvent.startTime)) / 1000);
      list.push({ cat: 'ЗОЛОТОЕ ЯБЛОКО', name: 'След Мидаса', stat: `Смертельное золото · ${rem.toFixed(1)}с`, color: '#f59e0b' });
    }
    if (S.minesweeper) {
      list.push({ cat: 'КРАСНОЕ ЯБЛОКО', name: 'Сапёр', stat: 'Избегай мин!', color: '#dc2626' });
    }
    if (S.tetrisEvent) {
      list.push({ cat: 'КРАСНОЕ ЯБЛОКО', name: 'Тетрис', stat: 'Держись выше!', color: '#2563eb' });
    }
    if (S.paintEvent) {
      list.push({ cat: 'КРАСНОЕ ЯБЛОКО', name: 'MS Paint', stat: 'Стирай стены!', color: '#334155' });
    }
    if (S.glitchEvent) {
      list.push({
        cat: 'КРАСНОЕ ЯБЛОКО',
        name: 'Битые пиксели',
        stat: `Волна ${Math.min(S.glitchEvent.totalWaves, S.glitchEvent.wave + 1)}/${S.glitchEvent.totalWaves}`,
        color: '#ef4444',
      });
    }
    if (S.wormEvent) {
      const rem = Math.max(0, (S.wormEvent.duration - (getWorldNow() - S.wormEvent.startTime)) / 1000);
      list.push({ cat: 'КРАСНОЕ ЯБЛОКО', name: 'Червь-вирус', stat: `BSOD · ${rem.toFixed(1)}с`, color: '#dc2626' });
    }
    if (S.captchaEvent) {
      const c = S.captchaEvent;
      const rem = c.phase === 'active' ? Math.max(0, (c.durationMs - (getWorldNow() - c.waveStartAt)) / 1000) : 0;
      list.push({
        cat: 'КРАСНОЕ ЯБЛОКО',
        name: 'Google Капча',
        stat: `Мотоциклы ${c.checkedCount}/${c.totalTargets} · ${rem.toFixed(1)}с`,
        color: '#1a73e8',
      });
    }
    if (S.randomEffect) {
      const fMap = { spinner: 'Крутилка', arena_pulse: 'Пульс арены', fake_apples: 'Фальшивки', world_rotate: 'Поворот мира', fog_sonar: 'Туман', pinball: 'Пинбол' };
      list.push({ cat: 'СЛУЧАЙНЫЙ ХАОС', name: fMap[S.randomEffect.kind] || 'Хаос', stat: 'Держись!', color: '#7c3aed' });
    }

    if (list.length === 0) return null;
    if (list.length === 1) return list[0];

    return {
      cat: `БЕДСТВИЯ ×${list.length}`,
      name: list.map((x) => x.name).join(' + '),
      stat: list[0].stat,
      color: list[0].color,
    };
  }

  function syncEventHudBar(now = getWorldNow()) {
    if (!eventHudBarEl) return;
    // Когда активен босс Змея 2 — нижний слот занимает #boss-bar
    if (S.snakeBoss) {
      eventHudBarEl.classList.add('hidden');
      return;
    }
    // В остальное время нижняя панель ВСЕГДА видна, чтобы консоль не меняла размер
    eventHudBarEl.classList.remove('hidden');
    if (S.state === 'victory_cutscene') {
      if (eventHudCatEl) {
        eventHudCatEl.textContent = 'ФИНАЛ';
        eventHudCatEl.style.background = '#d97706';
      }
      if (eventHudNameEl) eventHudNameEl.textContent = 'ПОБЕДА!';
      if (eventHudStatEl) eventHudStatEl.textContent = 'Змея 2 повержена!';
      return;
    }
    const info = S.state === 'playing' ? getActiveEventHudInfo(now) : null;
    if (!info) {
      if (eventHudCatEl) {
        eventHudCatEl.textContent = S.chaosMode ? 'АРЕНА 1' : 'КЛАССИКА';
        eventHudCatEl.style.background = S.chaosMode ? '#4f46e5' : '#4e8a43';
      }
      if (eventHudNameEl) {
        eventHudNameEl.textContent = S.state === 'playing' ? 'Без угроз' : 'Готов к запуску';
      }
      if (eventHudStatEl) {
        eventHudStatEl.textContent = S.state === 'playing' ? 'Собирай яблоки' : 'Нажми START';
      }
      return;
    }
    if (eventHudCatEl) {
      eventHudCatEl.textContent = info.cat;
      eventHudCatEl.style.background = info.color;
    }
    if (eventHudNameEl) eventHudNameEl.textContent = info.name;
    if (eventHudStatEl) eventHudStatEl.textContent = info.stat;
  }

  function hideTipSticker() {
    if (tipStickerEl) tipStickerEl.classList.add('hidden');
  }

  function showTipSticker(sourceLabel, count) {
    if (!tipStickerEl || !tipStickerBodyEl) return;
    const tip = (STAGE_TIPS && STAGE_TIPS[sourceLabel]) || 'Попробуй сварить Эликсир Феникса или Флакон Времени в Гримуаре перед забегом.';
    if (tipStickerTitleEl) tipStickerTitleEl.textContent = `СОВЕТ · ${sourceLabel}`;
    tipStickerBodyEl.textContent = tip;
    if (tipStickerMetaEl) tipStickerMetaEl.textContent = `Попыток на этапе: ${count}`;
    tipStickerEl.classList.remove('hidden');
  }

  function recordStageDeath(sourceLabel) {
    if (S.isPractice || !S.profile || !sourceLabel) return;
    if (!S.profile.deathCounts || typeof S.profile.deathCounts !== 'object') {
      S.profile.deathCounts = {};
    }
    const next = (S.profile.deathCounts[sourceLabel] || 0) + 1;
    S.profile.deathCounts[sourceLabel] = next;
    saveProfile();
    if (next >= 3) {
      showTipSticker(sourceLabel, next);
    }
  }

  function syncHandheldChrome() {
    let roomText = 'КЛАССИКА';
    let ledMode = 'green';

    if (S.isPractice) {
      roomText = 'ПРАКТИКА';
      ledMode = 'gold';
    }
    if (S.chaosMode && S.currentRoom === 'main') {
      roomText = 'АРЕНА 1 · ХАОС';
      ledMode = 'green';
    }
    if (S.currentRoom === 'survive' || S.redGauntlet || S.redGauntlet2 || S.redGauntlet3 || S.redGauntlet4) {
      if (S.redGauntlet4) roomText = 'АРЕНА 2 · РЫЦАРЬ 4/4';
      else if (S.redGauntlet3) roomText = 'АРЕНА 2 · ДЕТОНАТОР 3/4';
      else if (S.redGauntlet2) roomText = 'АРЕНА 2 · ЭТАП 2/4';
      else if (S.redGauntlet) roomText = 'АРЕНА 2 · ЭТАП 1/4';
      else roomText = 'АРЕНА 2 · ВХОД';
      ledMode = 'red';
    }
    if (S.dogBoss) {
      roomText = S.dogBoss.isInfernum ? 'СИНЯЯ · DoG ИНФЕРНУМ' : 'СИНЯЯ · DoG';
      ledMode = S.dogBoss.isInfernum ? 'red' : 'blue';
    } else if (S.currentRoom === 'boss' || S.currentRoom === 'final' || S.snakeBoss) {
      if (S.snakeBoss && S.snakeBoss.subState === 'phase3_3') roomText = 'ФИНАЛ · ЗМЕЯ 2';
      else if (S.snakeBoss && S.snakeBoss.subState === 'phase3_2') roomText = 'ПОГОНЯ · 3.2';
      else if (S.snakeBoss && S.snakeBoss.subState === 'phase3_1') roomText = 'ЗМЕЯ 2 · ФАЗА 3.1';
      else if (S.snakeBoss && S.snakeBoss.subState === 'phase2') roomText = 'ЗМЕЯ 2 · ФАЗА 2';
      else if (S.snake2DefeatedInRun) roomText = 'ПУТЬ К DoG';
      else roomText = 'ЗМЕЯ 2 · ФАЗА 1';
      ledMode = S.currentRoom === 'final' ? 'gold' : 'blue';
    }
    if (S.state === 'won' || S.state === 'victory_cutscene') {
      roomText = 'ПОБЕДА!';
      ledMode = 'gold';
    }
    if (S.loadedFromSave && (S.state === 'playing' || S.state === 'cutscene')) {
      roomText = `⭐ SAVE · ${roomText}`;
    }

    if (stageBadgeEl) stageBadgeEl.textContent = roomText;
    const ledDisabled = Boolean(S.sandboxAdminUsed);
    if (powerLedEl) {
      powerLedEl.className = 'led-dot led-' + (ledDisabled ? 'off' : ledMode);
    }
    if (DOM.hwAdminBtn) {
      const hasAdminAccess = Boolean(S.artifacts && S.artifacts.owned && S.artifacts.owned.includes('admin_access'));
      DOM.hwAdminBtn.classList.toggle('hidden', !hasAdminAccess);
      const isSandboxOpen = Boolean(DOM.adminPanel && !DOM.adminPanel.classList.contains('hidden') && S.adminIsSandbox);
      DOM.hwAdminBtn.classList.toggle('active', Boolean(S.sandboxAdminUsed || isSandboxOpen));
    }
    if (handheldStatusEl) {
      const modeLbl = S.isPractice ? 'PRACTICE CART' : S.sandboxAdminUsed ? 'SANDBOX MODE' : S.riskPactActive ? 'RISK PACT ×1.5' : 'CHAOS CART v2.0';
      handheldStatusEl.textContent = modeLbl;
    }
    if (gameWrapper) {
      gameWrapper.classList.toggle('led-theme-red', ledMode === 'red');
      gameWrapper.classList.toggle('led-theme-blue', ledMode === 'blue');
      gameWrapper.classList.toggle('led-theme-gold', ledMode === 'gold');
    }
    if (goldenShieldBadgeEl) {
      const showGold = S.goldenHearts > 0 || S.goldenShield;
      goldenShieldBadgeEl.classList.toggle('hidden', !showGold);
      if (S.goldenHearts > 0) goldenShieldBadgeEl.textContent = `💛×${S.goldenHearts}`;
      else if (S.goldenShield) goldenShieldBadgeEl.textContent = '🛡';
    }
    if (riskPactBadgeEl) {
      riskPactBadgeEl.classList.toggle('hidden', !S.riskPactActive);
    }
    if (overlayBestLineEl) overlayBestLineEl.textContent = `🏆 ${S.bestScore}`;
    if (overlayWinsLineEl && S.profile) overlayWinsLineEl.textContent = `⚔ ${S.profile.wins}`;
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function formatKeyLabel(key) {
    if (!key) return '?';
    if (key === ' ') return 'Space';
    const map = {
      ArrowUp: '↑',
      ArrowDown: '↓',
      ArrowLeft: '←',
      ArrowRight: '→',
      Escape: 'Esc',
    };
    return map[key] || (key.length === 1 ? key.toUpperCase() : key);
  }

  function renderKeybindsGrid() {
    if (!keybindsGridEl || !S.settings) return;
    const rows = [
      ['up', 'Вверх'],
      ['down', 'Вниз'],
      ['left', 'Влево'],
      ['right', 'Вправо'],
      ['restart', 'Рестарт'],
      ['pause', 'Пауза'],
      ['slot1', 'Слот 1'],
      ['slot2', 'Слот 2'],
      ['slot3', 'Слот 3'],
      ['slot4', 'Слот 4'],
    ];
    keybindsGridEl.innerHTML = rows
      .map(([action, label]) => {
        const waiting = S.bindingAction === action;
        const val = waiting ? '...' : formatKeyLabel(S.settings.keybinds[action]);
        return `<button type="button" class="bind-chip${waiting ? ' waiting' : ''}" data-bind-action="${action}">
          <span>${label}</span><kbd>${val}</kbd>
        </button>`;
      })
      .join('');
  }

  // ===== БЕСТИАРИЙ =====
  function renderBestiary() {
    if (!bestiaryListEl || !bestiaryDetailEl) return;
    bestiaryListEl.innerHTML = BESTIARY_ENTRIES.map((e) => {
      const active = e.id === selectedBeastId;
      const seen = hasSeenAny(e.reqSeen);
      return `<button type="button" class="beast-entry${active ? ' active' : ''}${seen ? '' : ' locked'}" data-beast="${e.id}">
        <span class="beast-cat">${seen ? e.cat : (e.lockedCat || '???')}</span>
        <strong>${seen ? e.name : '🔒 ???'}</strong>
      </button>`;
    }).join('');

    const cur = BESTIARY_ENTRIES.find((e) => e.id === selectedBeastId) || BESTIARY_ENTRIES[0];
    if (cur) {
      const seen = hasSeenAny(cur.reqSeen);
      if (!seen) {
        bestiaryDetailEl.innerHTML = `
          <div class="beast-detail-locked">
            <div class="beast-detail-head">
              <span class="beast-tag">ЗАКРЫТО</span>
              <h3>🔒 Не изучено</h3>
            </div>
            <p class="beast-desc">Встреть это событие или испытание в обычном забеге, чтобы открыть запись, тактику и дроп ресурсов без спойлеров.</p>
          </div>
        `;
      } else {
        bestiaryDetailEl.innerHTML = `
          <div class="beast-detail-head">
            <span class="beast-tag">${cur.tag}</span>
            <h3>${cur.name}</h3>
          </div>
          <p class="beast-desc">${cur.desc}</p>
          <div class="beast-drop-card">
            <span class="beast-drop-lbl">🎁 ДРОП РЕСУРСОВ</span>
            <div>${cur.drop}</div>
          </div>
          <div class="beast-tip">На сложностях <b>БОЛЬ</b> и <b>АД</b> шанс выпадения выше (×1.3 и ×1.6), а под <b>Эликсиром Жадности</b> ещё ×2.</div>
        `;
      }
    }
  }

  function openBestiary() {
    if (!bestiaryOverlayEl) return;
    renderBestiary();
    bestiaryOverlayEl.classList.remove('hidden');
  }

  function closeBestiary() {
    if (!bestiaryOverlayEl) return;
    bestiaryOverlayEl.classList.add('hidden');
  }

  // ===== СКИНЫ, АЧИВКИ И ПРОФИЛЬ =====
  function renderProfile() {
    if (!S.profile) return;
    if (profileStatsEl) {
      profileStatsEl.innerHTML = `
        <div class="prof-stat"><b>${S.bestScore}</b><span>Рекорд</span></div>
        <div class="prof-stat"><b>${S.profile.wins}</b><span>Побед</span></div>
        <div class="prof-stat"><b>${S.profile.totalRuns}</b><span>Забегов</span></div>
        <div class="prof-stat"><b>${formatDuration(S.profile.totalPlaySec)}</b><span>В игре</span></div>
      `;
    }
    if (skinsListEl) {
      skinsListEl.innerHTML = SNAKE_SKINS.map((sk) => {
        const unlocked = S.profile.unlockedSkins.includes(sk.id);
        const equipped = S.profile.equippedSkin === sk.id;
        const hidden = !unlocked && sk.spoilerReq && !hasSeenAny(sk.spoilerReq);
        const swatchStyle = hidden
          ? 'background:linear-gradient(135deg,#27272a,#3f3f46);border-style:dashed;'
          : `background:linear-gradient(90deg, ${sk.body}, ${sk.head});${sk.outline ? ` border-color:${sk.outline};` : ''}`;
        return `<button type="button" class="skin-card${equipped ? ' equipped' : ''}${unlocked ? '' : ' locked'}" data-skin="${sk.id}" ${unlocked ? '' : 'disabled'}>
          <span class="skin-swatch" style="${swatchStyle}"></span>
          <strong>${hidden ? '???' : sk.name}</strong>
          <small>${equipped ? 'НАДЕТО' : unlocked ? 'ВЫБРАТЬ' : hidden ? '🔒 Секретный облик' : `🔒 ${sk.unlockHint}`}</small>
        </button>`;
      }).join('');
    }
    if (achievementsListEl) {
      const renderAchCard = (a) => {
        const done = S.profile.achievements.includes(a.id);
        const hidden = !done && a.spoilerReq && !hasSeenAny(a.spoilerReq);
        const rar = ACHIEVEMENT_RARITIES[a.rarity] || ACHIEVEMENT_RARITIES.common;
        const greenCls = a.greenText && !hidden ? ' ach-green' : '';
        const eyeSvg = `<svg class="ach-eye-icon" viewBox="0 0 28 20" width="22" height="16" style="vertical-align:middle;margin-right:4px;">
          <path d="M2 10 Q14 1 26 10 Q14 19 2 10 Z" fill="#2e1065" stroke="#c084fc" stroke-width="1.6"/>
          <circle cx="14" cy="10" r="5.2" fill="#a21caf" stroke="#f0abfc" stroke-width="1"/>
          <circle cx="14" cy="10" r="2.3" fill="#4a044e"/>
          <circle cx="12.2" cy="8.2" r="0.95" fill="#ffffff"/>
          <circle cx="15.8" cy="11.4" r="0.75" fill="#fef08a"/>
          <circle cx="15.2" cy="7.9" r="0.55" fill="#e9d5ff"/>
        </svg>`;
        const iconHtml = a.isSpecialWill && !hidden ? eyeSvg : (done ? '🏆' : hidden ? '🔒' : '☐');
        return `<div class="ach-card rar-${a.rarity || 'common'}${done ? ' done' : ''}${hidden ? ' locked' : ''}${greenCls}">
          <div class="ach-main">
            <div class="ach-title-row">
              <strong class="ach-title">${iconHtml} ${hidden ? 'Скрытое достижение' : a.title}</strong>
              <span class="ach-rarity-badge" style="background:${rar.color}">${rar.label}</span>
            </div>
            <div class="ach-desc">${hidden ? 'Встреть соответствующее испытание, чтобы раскрыть условие.' : a.desc}</div>
          </div>
          <span class="ach-status-pill">${done ? 'ПОЛУЧЕНО' : 'ЗАКРЫТО'}</span>
        </div>`;
      };
      const plain = ACHIEVEMENTS.filter((a) => a.tier !== 'reward');
      const reward = ACHIEVEMENTS.filter((a) => a.tier === 'reward');
      const doneCount = S.profile.achievements.length;
      const eyeSvg = `<svg class="sw-eye-icon" viewBox="0 0 32 22" width="32" height="22">
        <path d="M2 11 Q16 1 30 11 Q16 21 2 11 Z" fill="#1e063b" stroke="#c084fc" stroke-width="1.8"/>
        <circle cx="16" cy="11" r="5.8" fill="#a21caf" stroke="#f0abfc" stroke-width="1.1"/>
        <circle cx="16" cy="11" r="2.6" fill="#3b0764"/>
        <circle cx="13.8" cy="8.8" r="1.05" fill="#ffffff"/>
        <circle cx="18.2" cy="12.8" r="0.85" fill="#fef08a"/>
        <circle cx="17.6" cy="8.4" r="0.65" fill="#e9d5ff"/>
      </svg>`;
      const swOrbs = Array.from({ length: 8 }, (_, idx) => `<span class="sw-orb sw-orb-${idx + 1}"></span>`).join('');
      const specialWillHtml = S.profile.specialWill
        ? `<div class="special-will-card">
            <div class="sw-orbs">${swOrbs}</div>
            <div class="sw-content">
              ${eyeSvg}
              <div class="sw-text">
                <strong class="sw-title">ОСОБАЯ ВОЛЯ</strong>
                <span class="sw-desc">Статус победителя Инфернум Пожирателя Богов · В будущем откроет 2-го секретного босса</span>
              </div>
            </div>
          </div>`
        : '';
      achievementsListEl.innerHTML = `
        ${specialWillHtml}
        <div class="ach-progress-bar">Открыто: <b>${doneCount} / ${ACHIEVEMENTS.length}</b></div>
        <div class="ach-section-title">Обычные достижения</div>
        <div class="ach-section-grid">${plain.map(renderAchCard).join('')}</div>
        <div class="ach-section-title reward">С наградой</div>
        <div class="ach-section-grid">${reward.map(renderAchCard).join('')}</div>
      `;
    }
  }

  function openProfile() {
    if (!profileOverlayEl) return;
    renderProfile();
    profileOverlayEl.classList.remove('hidden');
  }

  function closeProfile() {
    if (!profileOverlayEl) return;
    profileOverlayEl.classList.add('hidden');
  }

  // ===== ПРАКТИКА БОССОВ (ОФИЦИАЛЬНЫЙ РЕЖИМ) =====
  function renderPractice() {
    if (!practiceGridEl) return;
    let unlockedCount = 0;
    practiceGridEl.innerHTML = PRACTICE_TARGETS.map((t) => {
      const unlocked = isPracticeUnlocked(t.id);
      if (unlocked) unlockedCount++;
      return unlocked
        ? `<button type="button" class="gba-btn" data-practice="${t.id}">${t.icon} ${t.name}</button>`
        : `<button type="button" class="gba-btn locked" disabled title="Пройди этот этап в обычном забеге, чтобы открыть практику">🔒 ${t.lockedLabel}</button>`;
    }).join('');
    if (practiceProgressEl) {
      practiceProgressEl.textContent = `${unlockedCount} / ${PRACTICE_TARGETS.length}`;
    }
  }

  function launchPractice(target) {
    if (!isPracticeUnlocked(target)) return;
    closePractice();
    Fn.startGame();
    S.isPractice = true;
    const now = getGameNow();
    const wNow = getWorldNow();
    if (!S.chaosMode) {
      Fn.expandArenaToChaos(now);
      S.boardPurpleMix = 1;
    }
    Fn.clearActiveEventsForAdmin();
    S.apples = [];

    if (target === 'sans') {
      Fn.startSansEvent(wNow, false);
    } else if (target === 'minos') {
      Fn.startMinosEvent(wNow, false);
    } else if (target === 'eye') {
      Fn.startEyeEvent(wNow, false);
    } else if (target === 'twins') {
      Fn.startTwinsEvent(wNow, false);
    } else if (target.startsWith('s2_')) {
      S.mainDoorOpen = true;
      S.currentRoom = 'survive';
      S.surviveTimer = { startTime: wNow, duration: 120000 };
      const len = S.snake.length;
      S.dir = { x: 0, y: -1 };
      S.snake = Array.from({ length: len }, (_, i) => ({ x: 55, y: 24 + i }));
      S.prevSnake = S.snake.map((s) => ({ ...s }));
      S.inputQueue = [];
      S.camX = 38 * S.cellSize + CANVAS_W / 2;
      S.camY = C.CANVAS_H / 2;
      phaseBadge.textContent = 'ПРАКТИКА';
      eventTimerBadge.classList.remove('hidden');
      if (target === 's2_p1') Fn.startRedGauntlet(wNow);
      else if (target === 's2_p2') Fn.startRedGauntlet2(wNow);
      else if (target === 's2_p3') Fn.startRedGauntlet3(wNow);
      else if (target === 's2_p4') Fn.startRedGauntlet4(wNow);
    } else if (target.startsWith('boss_')) {
      S.mainDoorOpen = true;
      S.surviveDoorOpen = true;
      S.currentRoom = target === 'boss_p3_3' ? 'final' : 'boss';
      const len = Math.max(4, S.snake.length);
      S.dir = { x: 1, y: 0 };
      if (target === 'boss_p3_3') {
        S.escapeDoorOpen = true;
        S.finalDoorOpen = true;
        S.snake = Array.from({ length: len }, (_, i) => ({ x: C.FINAL_XMIN + 5 - Math.min(4, i), y: 15 + Math.max(0, i - 4) }));
        S.camX = C.FINAL_XMIN * S.cellSize + CANVAS_W / 2;
        S.camY = 15 * S.cellSize;
      } else {
        S.snake = Array.from({ length: len }, (_, i) => ({ x: 96 - i, y: 15 }));
        S.camX = clamp((96 + 0.5) * S.cellSize, 84 * S.cellSize + CANVAS_W / 2, 124 * S.cellSize - CANVAS_W / 2);
        S.camY = 15 * S.cellSize;
      }
      S.prevSnake = S.snake.map((s) => ({ ...s }));
      S.inputQueue = [];
      if (target === 'boss_p1') Fn.startBossPhase1Direct(wNow, 0);
      else if (target === 'boss_p2') Fn.startBossPhase2Direct(wNow);
      else if (target === 'boss_p3_1') Fn.startBossStage31Direct(wNow);
      else if (target === 'boss_p3_3') Fn.startBossStage33Direct(wNow);
    } else if (target === 'dog') {
      S.mainDoorOpen = true;
      S.surviveDoorOpen = true;
      S.snake2DefeatedInRun = true;
      S.currentRoom = 'boss';
      const len = Math.max(4, S.snake.length);
      S.dir = { x: 1, y: 0 };
      S.snake = Array.from({ length: len }, (_, i) => ({ x: 103 - i, y: 15 }));
      S.prevSnake = S.snake.map((s) => ({ ...s }));
      S.inputQueue = [];
      S.camX = clamp((103 + 0.5) * S.cellSize, 84 * S.cellSize + CANVAS_W / 2, 124 * S.cellSize - CANVAS_W / 2);
      S.camY = 15 * S.cellSize;
      if (Fn.startDogBoss) Fn.startDogBoss(now, wNow);
    }

    syncHandheldChrome();
    Fn.showEventToast('🎮 ПРАКТИКА', 'Без дропа ресурсов и рекордов — оттачивай скилл!', '#eab308');
  }

  function openPractice() {
    if (!practiceOverlayEl) return;
    renderPractice();
    practiceOverlayEl.classList.remove('hidden');
  }

  function closePractice() {
    if (!practiceOverlayEl) return;
    practiceOverlayEl.classList.add('hidden');
  }

  function openItemsMenu() {
    if (!itemsOverlayEl) return;
    itemsOverlayEl.classList.remove('hidden');
  }

  function closeItemsMenu() {
    if (!itemsOverlayEl) return;
    itemsOverlayEl.classList.add('hidden');
  }

  // ===== ПОДПИСКИ =====
  if (itemsCloseBtn) itemsCloseBtn.addEventListener('click', closeItemsMenu);
  if (itemsOpenCraftBtn) {
    itemsOpenCraftBtn.addEventListener('click', () => {
      closeItemsMenu();
      if (Fn.openCraftOverlay) Fn.openCraftOverlay();
    });
  }
  document.querySelectorAll('[data-open-items]').forEach((btn) => {
    btn.addEventListener('click', openItemsMenu);
  });
  if (overlayBestiaryBtn) overlayBestiaryBtn.addEventListener('click', openBestiary);
  if (bestiaryCloseBtn) bestiaryCloseBtn.addEventListener('click', closeBestiary);
  document.querySelectorAll('[data-journal-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.journalTab;
      if (target === 'bestiary') {
        closeProfile();
        openBestiary();
      } else if (target === 'profile') {
        closeBestiary();
        openProfile();
      }
    });
  });
  document.querySelectorAll('[data-open-craft]').forEach((btn) => {
    btn.addEventListener('click', () => Fn.openCraftOverlay && Fn.openCraftOverlay());
  });
  if (bestiaryListEl) {
    bestiaryListEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-beast]');
      if (!btn) return;
      selectedBeastId = btn.dataset.beast;
      renderBestiary();
    });
  }

  if (overlayProfileBtn) overlayProfileBtn.addEventListener('click', openProfile);
  if (profileCloseBtn) profileCloseBtn.addEventListener('click', closeProfile);
  if (skinsListEl) {
    skinsListEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-skin]');
      if (!btn) return;
      const skId = btn.dataset.skin;
      if (S.profile.unlockedSkins.includes(skId)) {
        S.profile.equippedSkin = skId;
        saveProfile();
        renderProfile();
        if (window.SnakeAudio.playUiClick) window.SnakeAudio.playUiClick();
      }
    });
  }

  if (overlayPracticeBtn) overlayPracticeBtn.addEventListener('click', openPractice);
  if (practiceCloseBtn) practiceCloseBtn.addEventListener('click', closePractice);
  if (practiceGridEl) {
    practiceGridEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-practice]');
      if (!btn || btn.disabled) return;
      launchPractice(btn.dataset.practice);
    });
  }

  if (tipStickerCloseEl) {
    tipStickerCloseEl.addEventListener('click', hideTipSticker);
  }

  if (keybindsGridEl) {
    keybindsGridEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bind-action]');
      if (!btn) return;
      S.bindingAction = btn.dataset.bindAction;
      renderKeybindsGrid();
    });
  }
  if (keybindsResetBtn) {
    keybindsResetBtn.addEventListener('click', () => {
      S.settings.keybinds = { ...DEFAULT_KEYBINDS };
      S.bindingAction = null;
      saveSettings();
      renderKeybindsGrid();
      Fn.renderHudPotions();
    });
  }

  S.profile = loadProfile();
  if (S.profile.permMaxHearts === 4 && S.alchemy && S.alchemy.maxSlots < 4) {
    S.alchemy.maxSlots = 4;
    Fn.normalizeAlchemyLoadout();
    Fn.saveAlchemy();
  }
  syncHandheldChrome();

  Object.assign(Fn, {
    loadProfile,
    saveProfile,
    hasSeenEvent,
    hasSeenAny,
    isStageCleared,
    hasNormalPlusWin,
    isPracticeUnlocked,
    markEventSeen,
    recordStageClear,
    getEquippedSkin,
    unlockSkin,
    unlockAchievement,
    getCurrentDamageSource,
    syncHandheldChrome,
    getActiveEventHudInfo,
    syncEventHudBar,
    showTipSticker,
    hideTipSticker,
    recordStageDeath,
    formatDuration,
    formatKeyLabel,
    renderKeybindsGrid,
    renderBestiary,
    openBestiary,
    closeBestiary,
    renderProfile,
    openProfile,
    closeProfile,
    renderPractice,
    launchPractice,
    openPractice,
    closePractice,
    openItemsMenu,
    closeItemsMenu,
  });
})(window.SnakeApp);

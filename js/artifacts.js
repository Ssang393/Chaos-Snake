((App) => {
  'use strict';
  const { C, DOM, S, U, Fn } = App;
  const {
    STORAGE_ARTIFACTS_KEY,
    ARTIFACTS,
    INGREDIENTS,
    CANVAS_W,
    CANVAS_H,
    DEFAULT_KEYBINDS,
    SPRITES,
    canvas,
    ctx,
  } = C;
  const {
    itemsOpenArtifactsBtn,
    artifactsOverlayEl,
    artifactsCloseBtn,
    artifactsEddiValEl,
    artifactsRipperBoxEl,
    artifactsSlotsEl,
    artifactsGridEl,
    artifactHudBarEl,
  } = DOM;
  const { getGameNow, getWorldNow, getMaxHearts, clamp, lerp } = U;

  // ===== УНИКАЛЬНЫЕ SVG-ИКОНКИ ПО РЕФЕРЕНСАМ ИГРОКА =====
  function getArtifactIconSvg(id) {
    switch (id) {
      case 'sandevistan':
        // Сегментированный кибер-позвоночник (Cyberpunk: Edgerunners)
        return `<svg viewBox="0 0 36 36" class="art-svg" aria-hidden="true">
          <rect x="13" y="3" width="10" height="5" rx="1.5" fill="#9ca3af" stroke="#1f2937" stroke-width="1.5"/>
          <path d="M9 10h18l-2 4H11z" fill="#d1d5db" stroke="#1f2937" stroke-width="1.3"/>
          <path d="M8 16h20l-2 4H10z" fill="#6b7280" stroke="#1f2937" stroke-width="1.3"/>
          <path d="M9 22h18l-2 4H11z" fill="#d1d5db" stroke="#1f2937" stroke-width="1.3"/>
          <path d="M12 28h12l-2 5h-8z" fill="#f59e0b" stroke="#1f2937" stroke-width="1.3"/>
          <circle cx="18" cy="18" r="2.2" fill="#22d3ee"/>
        </svg>`;
      case 'feedbacker':
        // Синяя рука Feedbacker с красными проводами (ULTRAKILL)
        return `<svg viewBox="0 0 36 36" class="art-svg" aria-hidden="true">
          <rect x="17" y="4" width="10" height="11" rx="2" fill="#374151" stroke="#111827" stroke-width="1.5"/>
          <path d="M27 8c3 2 3 7 1 10" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round"/>
          <path d="M18 14l-7 10 4 4 11-9-2-5z" fill="#3b82f6" stroke="#1e3a8a" stroke-width="1.5"/>
          <path d="M6 26l5-4 5 5-4 5c-2 1-5 0-6-2z" fill="#2563eb" stroke="#111827" stroke-width="1.5"/>
          <path d="M10 25l2 2M12 23l2 2" stroke="#bfdbfe" stroke-width="1.3" stroke-linecap="round"/>
        </svg>`;
      case 'rick_portal':
        // Белая пушка с красным дисплеем и кислотно-зелёной колбой (Rick & Morty)
        return `<svg viewBox="0 0 36 36" class="art-svg" aria-hidden="true">
          <rect x="13" y="3" width="10" height="12" rx="5" fill="#4ade80" stroke="#14532d" stroke-width="1.5"/>
          <circle cx="18" cy="9" r="3" fill="#dcfce7" opacity="0.8"/>
          <path d="M7 15h22l-2 9H13l-3 9H5l3-10H7z" fill="#f1f5f9" stroke="#1e293b" stroke-width="1.5"/>
          <rect x="12" y="17" width="8" height="4" rx="1" fill="#dc2626"/>
          <circle cx="24" cy="19" r="2.2" fill="#1e293b"/>
        </svg>`;
      case 'compound_v':
        // Стеклянный флакон с ярко-синей сывороткой V (The Boys)
        return `<svg viewBox="0 0 36 36" class="art-svg" aria-hidden="true">
          <rect x="11" y="5" width="14" height="4" rx="1.5" fill="#cbd5e1" stroke="#1e293b" stroke-width="1.4"/>
          <rect x="12" y="9" width="12" height="18" rx="2" fill="#0284c7" stroke="#0c4a6e" stroke-width="1.5"/>
          <rect x="14" y="11" width="3" height="14" rx="1" fill="#7dd3fc" opacity="0.7"/>
          <rect x="11" y="27" width="14" height="4" rx="1.5" fill="#94a3b8" stroke="#1e293b" stroke-width="1.4"/>
          <text x="18" y="21" text-anchor="middle" font-size="9" font-weight="900" fill="#fff">V</text>
        </svg>`;
      case 'sapper_shovel':
        // Компактная металлическая лопатка сапёра
        return `<svg viewBox="0 0 36 36" class="art-svg" aria-hidden="true">
          <path d="M25 6l5 5-4 4-5-5z" fill="#92400e" stroke="#451a03" stroke-width="1.4"/>
          <path d="M22 13L15 20" stroke="#78350f" stroke-width="4" stroke-linecap="round"/>
          <path d="M16 17l-10 10 3 6 10-3 4-9-4-4z" fill="#94a3b8" stroke="#1e293b" stroke-width="1.5"/>
          <path d="M10 27l5-5" stroke="#e2e8f0" stroke-width="1.5" stroke-linecap="round"/>
        </svg>`;
      case 'stand_arrow':
        // Золотая стрела Стенда с вырезом (JoJo)
        return `<svg viewBox="0 0 36 36" class="art-svg" aria-hidden="true">
          <path d="M18 3l9 13-4 2-3-5v10h-4V13l-3 5-4-2z" fill="#facc15" stroke="#713f12" stroke-width="1.5"/>
          <circle cx="18" cy="11" r="2.2" fill="#451a03"/>
          <rect x="16.3" y="23" width="3.4" height="10" rx="1" fill="#92400e" stroke="#451a03" stroke-width="1.2"/>
        </svg>`;
      default:
        return '';
    }
  }

  function loadArtifacts() {
    const defaults = {
      eddi: 0,
      ripperQuestActive: false,
      loanActive: false,
      loanRunsLeft: 5,
      snailActive: false,
      owned: [], // permanent owned ids: ['sandevistan','feedbacker','rick_portal','sapper_shovel']
      consumables: { compound_v: 0, stand_arrow: 0 },
      equipped: [null, null, null], // 3 separate artifact slots
      superpower: null, // 'dashes'|'stone_skin'|'laser_eyes'|'invis'|'sonic'|'emp'
      stoneArmor: 0,
      stand: null, // 'the_world'|'star_platinum'|'king_crimson'|'ger'
      gerUsed: false,
    };
    try {
      const raw = localStorage.getItem(STORAGE_ARTIFACTS_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      const eq = Array.isArray(p.equipped) ? p.equipped.slice(0, 3) : [null, null, null];
      while (eq.length < 3) eq.push(null);
      return {
        eddi: Math.max(0, Math.floor(Number(p.eddi) || 0)),
        ripperQuestActive: Boolean(p.ripperQuestActive),
        loanActive: Boolean(p.loanActive),
        loanRunsLeft: Math.max(0, Math.floor(Number(p.loanRunsLeft ?? 5))),
        snailActive: Boolean(p.snailActive),
        owned: Array.isArray(p.owned) ? p.owned.filter((id) => ARTIFACTS.some((a) => a.id === id)) : [],
        consumables: {
          compound_v: Math.max(0, Math.floor(Number(p.consumables?.compound_v) || 0)),
          stand_arrow: Math.max(0, Math.floor(Number(p.consumables?.stand_arrow) || 0)),
        },
        equipped: eq.map((id) => (ARTIFACTS.some((a) => a.id === id) ? id : null)),
        superpower: p.superpower || null,
        stoneArmor: Math.max(0, Math.floor(Number(p.stoneArmor) || 0)),
        stand: p.stand || null,
        gerUsed: Boolean(p.gerUsed),
      };
    } catch {
      return defaults;
    }
  }

  function saveArtifacts() {
    try {
      localStorage.setItem(STORAGE_ARTIFACTS_KEY, JSON.stringify(S.artifacts));
    } catch {
      // Игнор квоты
    }
  }

  // ===== СОСТОЯНИЕ АКТИВНЫХ ЭФФЕКТОВ В ЗАБЕГЕ =====
  function resetArtifactRunState() {
    S.artRun = {
      // Сандевистан и эскалирующий киберпсихоз
      sandyUntil: 0,
      sandyIntroUntil: 0,
      sandyFlashAt: 0,
      lastSandyGhostAt: 0,
      lastSandyWorldGhostAt: 0,
      sandyGhosts: [], // { pts, dirX, dirY, until }
      sandyWorldGhosts: [], // { kind, ... , until }
      psychLevel: 0,
      psychRecoverAt: 0,
      nextPsychGlitchAt: 0,
      nextPsychHallucAt: 0,
      nextPsychSoundAt: 0,
      nextPsychBurstAt: 0,
      psychBurstUntil: 0,
      hallucinations: [], // { kind, x, y, x2, y2, angle, startAt, warnMs, activeMs, until, fired }
      // Feedbacker
      parryWindowUntil: 0,
      parrySwingStartAt: 0,
      parrySwingDur: 320,
      parryCdUntil: 0,
      parryHitsRecent: [],
      parryMissesRecent: [],
      parryFlashAt: 0,
      parryFlashPt: null,
      parryFlashAngle: 0,
      // Пушка Рика (отдельная зелёная карманная арена)
      rickCharges: 3,
      rickCdUntil: 0,
      rickPortal: null, // { x, y, w, spawnedAt, until }
      pocketArena: null, // { until, returnSnake, returnPrevSnake, returnDir, returnCamX, returnCamY, returnRoom, bossFollowed }
      rickFlaskDrop: null, // { x, y, until }
      // Пер-раундовые силы (Сыворотка V и Стрела Стенда — НЕ навсегда!)
      superpower: null,
      stoneArmor: 0,
      stoneArmorActive: false,
      stand: null,
      gerUsed: false,
      standArrowUsed: false,
      compoundVUsed: false,
      // Суперсилы Сыворотки V
      dashStress: 0,
      dashStressDecayAt: 0,
      dashBurstUntil: 0,
      laserUntil: 0,
      laserCdUntil: 0,
      laserAngle: 0,
      laserHitPt: null,
      laserClashPt: null,
      laserTarget: null,
      invisUntil: 0,
      invisCdUntil: 0,
      sonicWave: null, // { x, y, angle, startAt, until }
      sonicCdUntil: 0,
      sonicUsesRecent: [],
      tinnitusUntil: 0,
      empRing: null, // { x, y, startAt, until }
      empCdUntil: 0,
      empSelfMuteUntil: 0,
      vInjectAt: 0,
      vOverdoseAt: 0,
      // Стенды
      theWorldUntil: 0,
      theWorldWaveAt: 0,
      starPlatCharges: 2,
      starPlatCdUntil: 0,
      starPlatFlashAt: 0,
      kingCrimsonUntil: 0,
      gerWaveAt: 0,
      // Секретные находки и Бессмертная Улитка
      briefcase: null, // { x, y, spawnedAt, until } (1/100 на Арене 2)
      goldenMeteor: null, // { tx, ty, startAt, fallMs, landed, matUntil }
      snail: S.artifacts && S.artifacts.snailActive ? { x: 24, y: 24, lastMoveAt: 0 } : null,
      sapperFlags: [], // { x, y }
    };
  }

  function hasArtifactEquipped(id) {
    return Boolean(S.artifacts && S.artifacts.equipped.includes(id));
  }

  function isSapperShovelBlockingOthers() {
    return hasArtifactEquipped('sapper_shovel');
  }

  function isSandevistanIntroActive(now = getGameNow()) {
    return Boolean(S.artRun && now < (S.artRun.sandyIntroUntil || 0));
  }

  function isBossSandevistanIntroActive(now = getGameNow()) {
    return Boolean(S.snakeBoss && now < (S.snakeBoss.bossSandyIntroUntil || 0));
  }

  function isSandevistanActive(now = getGameNow()) {
    return Boolean(S.artRun && now < S.artRun.sandyUntil && !isSandevistanIntroActive(now));
  }

  function isTheWorldActive(now = getGameNow()) {
    return Boolean(S.artRun && now < S.artRun.theWorldUntil);
  }

  function isInvisActive(now = getGameNow()) {
    return Boolean(S.artRun && now < S.artRun.invisUntil);
  }

  function isRickPortalGunActive() {
    return hasArtifactEquipped('rick_portal');
  }

  function isInRickPocketArena() {
    return Boolean(S.artRun && S.artRun.pocketArena);
  }

  function enterRickPocketArena(gNow, wNow) {
    if (!S.artRun || S.artRun.pocketArena) return;
    S.artRun.pocketArena = {
      until: gNow + 10000,
      returnSnake: S.snake.map((s) => ({ ...s })),
      returnPrevSnake: S.prevSnake.map((s) => ({ ...s })),
      returnDir: { ...S.dir },
      returnCamX: S.camX,
      returnCamY: S.camY,
      returnRoom: S.currentRoom,
    };
    const cx = Math.floor(S.cols / 2);
    const cy = Math.floor(S.rows / 2);
    const len = Math.max(3, S.snake.length);
    S.dir = { x: 1, y: 0 };
    S.snake = Array.from({ length: len }, (_, i) => ({ x: (cx - i + S.cols) % S.cols, y: cy }));
    S.prevSnake = S.snake.map((s) => ({ ...s }));
    S.inputQueue = [];
    S.camX = CANVAS_W / 2;
    S.camY = CANVAS_H / 2;
    S.invulnUntil = Math.max(wNow, S.invulnUntil) + 10000;
    S.flashColor = '#4ade80';
    S.flashAlpha = 0.42;
    window.SnakeAudio.playRickPortal();
    Fn.showEventToast(
      '🌀 КАРМАННОЕ ИЗМЕРЕНИЕ РИКА!',
      '10 с полной безопасности и пассивного регена!',
      '#4ade80'
    );
  }

  function exitRickPocketArena(wNow) {
    if (!S.artRun || !S.artRun.pocketArena) return;
    const pa = S.artRun.pocketArena;
    S.artRun.pocketArena = null;
    S.snake = pa.returnSnake;
    S.prevSnake = pa.returnPrevSnake;
    S.dir = pa.returnDir;
    S.camX = pa.returnCamX;
    S.camY = pa.returnCamY;
    S.currentRoom = pa.returnRoom;
    S.inputQueue = [];
    S.invulnUntil = Math.max(wNow, S.invulnUntil) + 1500;
    S.flashColor = '#4ade80';
    S.flashAlpha = 0.45;
    window.SnakeAudio.playRickPortal();
  }

  function isParryActive(now = getGameNow()) {
    return Boolean(S.artRun && now < S.artRun.parryWindowUntil);
  }

  function isMineImmune() {
    return hasArtifactEquipped('sapper_shovel');
  }

  function grantEddi(amount) {
    if (S.isPractice || !S.artifacts || !S.artifacts.ripperQuestActive) return;
    const gain = Math.max(1, Math.round(amount));
    S.artifacts.eddi += gain;
    if (S.artifacts.loanActive && S.artifacts.eddi >= 20000) {
      S.artifacts.eddi -= 20000;
      S.artifacts.loanActive = false;
      S.artifacts.snailActive = false;
      if (S.artRun) S.artRun.snail = null;
      Fn.showEventToast('🎉 КРЕДИТ ПОГАШЕН!', 'Спасибо за покупку чумба', '#30d158');
    }
    saveArtifacts();
    if (artifactsEddiValEl) artifactsEddiValEl.textContent = `€$ ${S.artifacts.eddi.toLocaleString('ru-RU')}`;
    if (Fn.showEventToast) {
      Fn.showEventToast(`€$ +${gain}`, `Баланс: ${S.artifacts.eddi.toLocaleString('ru-RU')} / 20 000`, '#facc15');
    }
  }

  function onRunFinishedForLoan() {
    if (S.isPractice || !S.artifacts || !S.artifacts.loanActive) return;
    if (S.artifacts.eddi >= 20000) {
      S.artifacts.eddi -= 20000;
      S.artifacts.loanActive = false;
      S.artifacts.snailActive = false;
      saveArtifacts();
      return;
    }
    S.artifacts.loanRunsLeft = Math.max(0, S.artifacts.loanRunsLeft - 1);
    if (S.artifacts.loanRunsLeft <= 0 && !S.artifacts.snailActive) {
      S.artifacts.snailActive = true;
      Fn.showEventToast('🐌 БЕССМЕРТНАЯ УЛИТКА!', 'ВЕРНИ ДЕНЬГИ МАТЬ ТВОЮ!', '#ef4444');
    }
    saveArtifacts();
  }

  function canCraftArtifact(art) {
    if (!art) return false;
    if (art.type !== 'consumable' && S.artifacts.owned.includes(art.id)) return false;
    if (art.reqAch && (!S.profile || !S.profile.achievements.includes(art.reqAch))) return false;
    if (art.priceEddi) return S.artifacts.eddi >= art.priceEddi;
    if (!art.cost) return false;
    return Object.entries(art.cost).every(([ingId, qty]) => (S.alchemy.ingredients[ingId] || 0) >= qty);
  }

  function craftOrBuyArtifact(id) {
    const art = ARTIFACTS.find((a) => a.id === id);
    if (!art || !canCraftArtifact(art)) return false;
    if (art.priceEddi) {
      S.artifacts.eddi -= art.priceEddi;
      if (S.artifacts.loanActive) {
        S.artifacts.loanActive = false;
        S.artifacts.snailActive = false;
      }
    } else if (art.cost) {
      Object.entries(art.cost).forEach(([ingId, qty]) => {
        S.alchemy.ingredients[ingId] = Math.max(0, (S.alchemy.ingredients[ingId] || 0) - qty);
      });
      Fn.saveAlchemy();
    }
    if (art.type === 'consumable') {
      S.artifacts.consumables[art.id] = (S.artifacts.consumables[art.id] || 0) + 1;
    } else if (!S.artifacts.owned.includes(art.id)) {
      S.artifacts.owned.push(art.id);
    }
    // Авто-экипировка в свободный слот
    const freeIdx = S.artifacts.equipped.indexOf(null);
    if (freeIdx >= 0 && !S.artifacts.equipped.includes(art.id)) {
      S.artifacts.equipped[freeIdx] = art.id;
    }
    saveArtifacts();
    window.SnakeAudio.playBrewPotion();
    renderArtifactsHud();
    renderArtifactsModal();
    return true;
  }

  function equipArtifact(id) {
    if (S.artifacts.equipped.includes(id)) return false;
    const isOwned = S.artifacts.owned.includes(id) || (S.artifacts.consumables[id] || 0) > 0;
    if (!isOwned) return false;
    const idx = S.artifacts.equipped.indexOf(null);
    if (idx < 0) return false;
    S.artifacts.equipped[idx] = id;
    saveArtifacts();
    renderArtifactsHud();
    renderArtifactsModal();
    return true;
  }

  function unequipArtifactSlot(idx) {
    if (idx < 0 || idx >= 3) return;
    S.artifacts.equipped[idx] = null;
    saveArtifacts();
    renderArtifactsHud();
    renderArtifactsModal();
  }

  // ===== ПАРИРОВАНИЕ (FEEDBACKER) — ТОЛЬКО ПО ЯВНОМУ ФЛАГУ { parryable: true } =====
  function tryParryHit(now, wx, wy, opts = null) {
    if (!S.artRun) return false;
    // Golden Experience Requiem — одноразовая за забег полная отмена самого бедствия (Return to Zero)!
    if (S.artRun.stand === 'ger' && !S.artRun.gerUsed) {
      S.artRun.gerUsed = true;
      S.artRun.gerWaveAt = now;
      S.impactFrameUntil = getGameNow() + 170;
      S.flashColor = '#fde047';
      S.flashAlpha = 0.72;
      S.invulnUntil = Math.max(S.invulnUntil, now + 1500);

      // Отменяем само бедствие / источник атаки (крутилку, событие, снаряды)
      if (S.randomEffect) S.randomEffect = null;
      if (S.disaster) S.disaster = null;
      if (S.greenEvent) S.greenEvent = null;
      if (S.sansEvent) S.sansEvent = null;
      if (S.minosEvent) S.minosEvent = null;
      if (S.eyeEvent) S.eyeEvent = null;
      if (S.twinsEvent) S.twinsEvent = null;
      if (S.deathNote) S.deathNote = null;
      if (S.timeStop) S.timeStop = null;
      if (S.tetrisEvent) S.tetrisEvent = null;
      if (S.paintEvent) S.paintEvent = null;
      if (S.minesweeper) S.minesweeper = null;
      if (S.redGauntlet) {
        S.redGauntlet.spinner = null;
        S.redGauntlet.meteors = [];
        S.redGauntlet.lightnings = [];
        S.redGauntlet.orbitals = [];
      }
      if (S.redGauntlet2) {
        S.redGauntlet2.rollers = [];
        S.redGauntlet2.blasters = [];
        S.redGauntlet2.boneWaves = [];
        S.redGauntlet2.ricochets = [];
      }
      if (S.redGauntlet3) {
        if (S.redGauntlet3.spinner) S.redGauntlet3.spinner.destroyed = true;
        S.redGauntlet3.activeReactor = null;
        S.redGauntlet3.meteors = [];
        S.redGauntlet3.lightnings = [];
        S.redGauntlet3.orbitals = [];
        S.redGauntlet3.ricochets = [];
      }
      if (S.redGauntlet4) {
        S.redGauntlet4.stars = [];
        S.redGauntlet4.shards = [];
        S.redGauntlet4.slashes = [];
      }
      if (S.snakeBoss) {
        S.snakeBoss.activeAttack = null;
        S.snakeBoss.empGlitchUntil = getGameNow() + 1200;
      }
      if (DOM.eventTimerBadge) DOM.eventTimerBadge.classList.add('hidden');

      window.SnakeAudio.playGerCancel();
      Fn.spawnRing(wx, wy, '#fde047', 120);
      Fn.spawnParticles(wx, wy, '#fef08a', 28, 280, 4.2);
      Fn.showEventToast('✨ RETURN TO ZERO', 'Отмена бедствия', '#facc15');
      renderArtifactsHud();
      return true;
    }

    // Star Platinum — автоотбитие 2 снарядов с перезарядкой
    if (S.artRun.stand === 'star_platinum' && now >= S.artRun.starPlatCdUntil && S.artRun.starPlatCharges > 0) {
      S.artRun.starPlatCharges--;
      S.artRun.starPlatFlashAt = now;
      S.impactFrameUntil = getGameNow() + 85;
      S.flashColor = '#c084fc';
      S.flashAlpha = 0.38;
      S.invulnUntil = Math.max(S.invulnUntil, now + 450);
      window.SnakeAudio.playStarPlatinum();
      Fn.spawnParticles(wx, wy, '#c084fc', 18, 220, 4);
      Fn.spawnRing(wx, wy, '#a855f7', 58);
      if (S.artRun.starPlatCharges <= 0) {
        S.artRun.starPlatCdUntil = now + 12000;
        Fn.showEventToast('⭐ STAR PLATINUM', 'Отбил 2 удара — перезарядка 12 с!', '#a855f7');
      } else {
        Fn.showEventToast('⭐ ORA!', `Остался ${S.artRun.starPlatCharges} заряд`, '#c084fc');
      }
      return true;
    }

    // Активное окно Feedbacker — парирует ТОЛЬКО атаки с явным { parryable: true }!
    if (!isParryActive(now)) return false;
    if (!opts || opts.parryable !== true) return false;

    S.artRun.parryWindowUntil = 0;
    S.artRun.parryFlashAt = now;
    S.artRun.parryFlashPt = { x: wx, y: wy };
    S.artRun.parryFlashAngle = Math.atan2(S.dir.y, S.dir.x);
    S.artRun.parryHitsRecent.push(now);
    S.artRun.parryHitsRecent = S.artRun.parryHitsRecent.filter((t) => now - t < 9000);
    S.impactFrameUntil = getGameNow() + 130;
    S.flashColor = '#fef9c3';
    S.flashAlpha = 0.62;
    S.shakeIntensity = Math.max(S.shakeIntensity, 12);
    S.invulnUntil = Math.max(S.invulnUntil, now + 450);
    window.SnakeAudio.playParry();
    Fn.spawnRing(wx, wy, '#fef08a', 84);
    Fn.spawnRing(wx, wy, '#38bdf8', 58);
    Fn.spawnParticles(wx, wy, '#fde047', 26, 290, 4.2);
    Fn.spawnParticles(wx, wy, '#38bdf8', 14, 240, 3.2);
    Fn.spawnParticles(wx, wy, '#ffffff', 14, 230, 3);
    if (S.artRun.parryHitsRecent.length >= 5) {
      S.artRun.parryCdUntil = now + 20000;
      S.artRun.parryHitsRecent = [];
      window.SnakeAudio.playParryOverheat();
      Fn.showEventToast('🔥 ПЕРЕГРЕВ FEEDBACKER!', 'Остывает 20 с...', '#f97316');
    } else {
      Fn.showEventToast('⚡ PARRY!', 'Идеальное парирование!', '#38bdf8');
    }
    if (S.minosEvent && Fn.unlockAchievement) {
      Fn.unlockAchievement('i_stink');
    }
    return true;
  }

  // ===== ИСПОЛЬЗОВАНИЕ АРТЕФАКТОВ ПО СЛОТУ (F / E / Q / ТАП) =====
  function useArtifactSlot(slotIdx) {
    if (S.state !== 'playing' || S.isPaused || !S.artRun) return false;
    const id = S.artifacts.equipped[slotIdx];
    if (!id) return false;
    const gNow = getGameNow();
    const wNow = getWorldNow();
    const head = S.snake[0];
    const hx = head ? (head.x + 0.5) * S.cellSize : CANVAS_W / 2;
    const hy = head ? (head.y + 0.5) * S.cellSize : CANVAS_H / 2;

    if (id !== 'sapper_shovel' && isSapperShovelBlockingOthers()) {
      Fn.showEventToast('🪓 Лопатка в руке!', 'Сними лопатку, чтобы юзать другие артефакты', '#94a3b8');
      return false;
    }
    if (gNow < S.artRun.empSelfMuteUntil) {
      Fn.showEventToast('⚡ Сбой ЭМИ', 'Артефакты временно отключены!', '#38bdf8');
      return false;
    }

    if (id === 'sandevistan') {
      const introMs = 460;
      S.artRun.sandyIntroUntil = gNow + introMs;
      S.artRun.sandyUntil = gNow + introMs + 5000;
      S.artRun.sandyFlashAt = gNow + introMs;
      S.artRun.lastSandyGhostAt = 0;
      if (S.snakeBoss && (S.snakeBoss.subState === 'phase1' || S.snakeBoss.subState === 'phase2')) {
        S.snakeBoss.bossSandyTriggerAt = gNow + introMs + 1000;
      }
      window.SnakeAudio.playSandevistan(true);
      Fn.spawnRing(hx, hy, '#22ff66', 110);
      Fn.spawnRing(hx, hy, '#00d9f5', 82);
      Fn.spawnRing(hx, hy, '#2563eb', 56);
      Fn.spawnParticles(hx, hy, '#22ff66', 14, 180, 3.2);
      Fn.spawnParticles(hx, hy, '#00d9f5', 10, 140, 2.6);
      // Эскалация киберпсихоза с невидимым таймером восстановления:
      // 1-й раз — ничего; 2-й — лёгкие помехи; 3-й — -1 HP + галлюцинации; 4+ — геометрическая прогрессия!
      if (gNow >= S.artRun.psychRecoverAt) {
        S.artRun.psychLevel = 0;
        S.artRun.hallucinations = [];
      }
      S.artRun.psychLevel++;
      const lvl = S.artRun.psychLevel;
      if (lvl >= 5 && Fn.unlockAchievement) Fn.unlockAchievement('nowhere_to_run');
      if (lvl === 1) {
        S.artRun.psychRecoverAt = gNow + 14000;
        S.artRun.nextPsychSoundAt = gNow + 2200;
        S.artRun.nextPsychBurstAt = gNow + 2600;
        Fn.showEventToast('⚡ SANDEVISTAN', 'Это мир замедлен или ты ускорен?', '#facc15');
      } else if (lvl === 2) {
        S.artRun.psychRecoverAt = gNow + 22000;
        S.artRun.nextPsychGlitchAt = gNow + 900;
        S.artRun.nextPsychHallucAt = gNow + 1100;
        S.artRun.nextPsychSoundAt = gNow + 600;
        S.artRun.nextPsychBurstAt = gNow + 800;
        window.SnakeAudio.playCyberpsychosis();
        Fn.showEventToast('⚡ SANDEVISTAN', 'Никаких больше имплантов.. SNAKE!', '#fbbf24');
      } else {
        S.artRun.psychRecoverAt = gNow + 34000 + (lvl - 3) * 14000;
        S.artRun.nextPsychGlitchAt = gNow + 350;
        S.artRun.nextPsychHallucAt = gNow + 220;
        S.artRun.nextPsychSoundAt = gNow + 200;
        S.artRun.nextPsychBurstAt = gNow + 300;
        window.SnakeAudio.playCyberpsychosis();
        Fn.damagePlayer(wNow, 1);
        Fn.showEventToast(
          `⚠ КИБЕРПСИХОЗ (ур. ${lvl})!`,
          'Бежать некуда чумба',
          '#ef4444'
        );
      }
      renderArtifactsHud();
      return true;
    }

    if (id === 'feedbacker') {
      if (gNow < S.artRun.parryCdUntil) {
        Fn.showEventToast('🔥 Перегрев', `Готово через ${Math.ceil((S.artRun.parryCdUntil - gNow) / 1000)}с`, '#f97316');
        return false;
      }
      const winMap = { ultra_easy: 950, easy: 800, normal: 650, hard: 520, pain: 420, hell: 340 };
      const winMs = winMap[S.settings.difficulty] || 650;
      S.artRun.parryWindowUntil = gNow + winMs;
      S.artRun.parrySwingStartAt = gNow;
      S.artRun.parrySwingDur = winMs;
      S.artRun.parryMissesRecent.push(gNow);
      S.artRun.parryMissesRecent = S.artRun.parryMissesRecent.filter((t) => gNow - t < 3500);
      window.SnakeAudio.playParrySwing();
      if (S.artRun.parryMissesRecent.length >= 6) {
        S.artRun.parryCdUntil = gNow + 3000;
        S.artRun.parryMissesRecent = [];
        Fn.showEventToast('⚠ Промах!', 'Feedbacker остывает 3 с', '#f59e0b');
      }
      renderArtifactsHud();
      return true;
    }

    if (id === 'rick_portal') {
      if (S.artRun.rickCharges <= 0) {
        Fn.showEventToast('🌀 Пусто', 'Заряды пушки Рика на забег кончились', '#22c55e');
        return false;
      }
      if (gNow < S.artRun.rickCdUntil) {
        Fn.showEventToast('🌀 Перезарядка', `${Math.ceil((S.artRun.rickCdUntil - gNow) / 1000)}с`, '#22c55e');
        return false;
      }
      S.artRun.rickCharges--;
      S.artRun.rickCdUntil = gNow + 10000;
      const camL = S.camX - CANVAS_W / 2;
      const camT = S.camY - CANVAS_H / 2;
      const px = clamp(hx + S.dir.x * S.cellSize * 2.5, camL + 56, camL + CANVAS_W - 56);
      const py = clamp(hy + S.dir.y * S.cellSize * 2.5, camT + 56, camT + CANVAS_H - 56);
      S.artRun.rickPortal = { x: px, y: py, w: S.cellSize * 3, spawnedAt: gNow, until: gNow + 7000 };
      window.SnakeAudio.playRickPortal();
      Fn.spawnRing(px, py, '#4ade80', 64);
      Fn.showEventToast('🌀 ПОРТАЛ РИКА!', `Прыгай внутрь! Осталось зарядов: ${S.artRun.rickCharges}`, '#4ade80');
      renderArtifactsHud();
      return true;
    }

    if (id === 'compound_v') {
      // Одноразовый для одной катки (не тратится из инвентаря и восстанавливается в следующем забеге)
      if ((S.artifacts.consumables.compound_v || 0) <= 0) return false;
      if (S.artRun.compoundVUsed) {
        Fn.showEventToast('💉 УЖЕ ИСПОЛЬЗОВАНО', 'Сыворотку V можно колоть 1 раз за забег!', '#38bdf8');
        return false;
      }
      S.artRun.compoundVUsed = true;
      window.SnakeAudio.playSerumInject();
      const roll = Math.random();
      if (roll < 0.25) {
        const powers = ['dashes', 'stone_skin', 'laser_eyes', 'invis', 'sonic', 'emp'];
        const chosen = Math.random() < 0.12 ? 'laser_eyes' : powers[Math.floor(Math.random() * powers.length)];
        S.artRun.superpower = chosen;
        S.artRun.vInjectAt = gNow;
        if (chosen === 'stone_skin') {
          S.artRun.stoneArmor = 8;
          S.artRun.stoneArmorActive = true;
          S.tickMs = Fn.getEffectiveTickMs();
        }
        const pNames = {
          dashes: 'Рывки',
          stone_skin: 'Каменная кожа',
          laser_eyes: 'Лазерные глаза (РЕДКАЯ!)',
          invis: 'Прозрачность',
          sonic: 'Ударная волна',
          emp: 'ЭМИ-импульс',
        };
        S.flashColor = '#38bdf8';
        S.flashAlpha = 0.52;
        Fn.spawnRing(hx, hy, '#38bdf8', 95);
        Fn.spawnRing(hx, hy, '#bae6fd', 62);
        Fn.spawnParticles(hx, hy, '#38bdf8', 32, 240, 4.2);
        Fn.showEventToast('💉 СЫВОРОТКА V!', `Сила на забег: ${pNames[chosen]}!`, '#38bdf8');
      } else {
        const dmg = roll < 0.75 ? 1 : 2;
        S.artRun.vOverdoseAt = gNow;
        S.flashColor = dmg === 2 ? '#b91c1c' : '#3b82f6';
        S.flashAlpha = 0.58;
        S.shakeIntensity = Math.max(S.shakeIntensity, dmg === 2 ? 15 : 10);
        S.snake.forEach((seg) => {
          const sx = (seg.x + 0.5) * S.cellSize;
          const sy = (seg.y + 0.5) * S.cellSize;
          Fn.spawnParticles(sx, sy, '#38bdf8', 4, 150, 3);
          Fn.spawnParticles(sx, sy, '#ef4444', 4, 170, 3.2);
        });
        Fn.spawnRing(hx, hy, '#ef4444', 90);
        Fn.spawnRing(hx, hy, '#38bdf8', 65);
        if (S.hearts <= dmg) {
          S.impactFrameUntil = gNow + 145;
          S.lastDamageSource = 'Передоз Сыворотки V';
        }
        Fn.damagePlayer(wNow, dmg, { unparryable: true });
        Fn.showEventToast(
          dmg === 2 ? '☠ ТЯЖЁЛЫЙ ПЕРЕДОЗ V!' : '💉 Побочка V!',
          `Потеряно ${dmg} ❤️...`,
          dmg === 2 ? '#ef4444' : '#f87171'
        );
      }
      renderArtifactsHud();
      return true;
    }

    if (id === 'stand_arrow') {
      // Стрела Стенда НЕ тратится из инвентаря! 1 раз за забег, стенд действует ТОЛЬКО этот забег.
      if ((S.artifacts.consumables.stand_arrow || 0) <= 0) return false;
      if (S.artRun.standArrowUsed) {
        Fn.showEventToast('🏹 УЖЕ ИСПОЛЬЗОВАНО', 'Стрелу можно колоть только 1 раз за забег!', '#facc15');
        return false;
      }
      S.artRun.standArrowUsed = true;
      window.SnakeAudio.playStandArrow();
      if (Math.random() < 0.5) {
        S.flashColor = '#dc2626';
        S.flashAlpha = 0.85;
        Fn.damagePlayer(wNow, 99);
        Fn.showEventToast('🏹 ОТВЕРГНУТ СТРЕЛОЙ', 'Стрела оказалась смертельной...', '#ef4444');
      } else {
        const stands = ['the_world', 'star_platinum', 'king_crimson', 'ger'];
        const chosen = stands[Math.floor(Math.random() * stands.length)];
        S.artRun.stand = chosen;
        S.artRun.gerUsed = false;
        const sNames = {
          the_world: 'THE WORLD (5 с стоп-времени)',
          star_platinum: 'STAR PLATINUM (отбивает 2 удара)',
          king_crimson: 'KING CRIMSON (прогноз траекторий)',
          ger: 'GOLD EXPERIENCE REQUIEM (отмена удара)',
        };
        S.flashColor = '#facc15';
        S.flashAlpha = 0.55;
        Fn.showEventToast('🏹 СТЕНД НА ЗАБЕГ!', sNames[chosen], '#facc15');
      }
      renderArtifactsHud();
      return true;
    }

    return false;
  }

  // Активация суперсилы или Стенда по отдельной клавише (G) или повторному клику по HUD
  function activatePowerOrStand() {
    if (S.state !== 'playing' || S.isPaused || !S.artRun) return false;
    const gNow = getGameNow();
    const wNow = getWorldNow();
    const head = S.snake[0];
    const hx = head ? (head.x + 0.5) * S.cellSize : CANVAS_W / 2;
    const hy = head ? (head.y + 0.5) * S.cellSize : CANVAS_H / 2;

    if (S.artRun.stand === 'the_world') {
      S.artRun.theWorldUntil = gNow + 5000;
      S.artRun.theWorldWaveAt = gNow;
      window.SnakeAudio.playZaWarudo();
      if (S.snakeBoss && S.snakeBoss.subState === 'phase2') {
        if (Fn.unlockAchievement) Fn.unlockAchievement('same_type_stand');
        Fn.showEventToast('⏱ СТЕНДЫ ОДНОГО ТИПА!', 'Красная змея тоже двигается в стоп-времени!', '#fde047');
      } else {
        Fn.showEventToast('⏱ THE WORLD!', 'Время остановилось на 5 секунд!', '#c084fc');
      }
      return true;
    }
    if (S.artRun.stand === 'king_crimson') {
      S.artRun.kingCrimsonUntil = gNow + 7000;
      window.SnakeAudio.playKingCrimson();
      Fn.showEventToast('👁 KING CRIMSON!', 'Видишь траектории всех снарядов (7 с)!', '#e11d48');
      return true;
    }

    const sp = S.artRun.superpower;
    if (sp === 'stone_skin' && S.artRun.stoneArmor > 0) {
      S.artRun.stoneArmorActive = !S.artRun.stoneArmorActive;
      S.tickMs = Fn.getEffectiveTickMs();
      Fn.spawnRing(hx, hy, '#94a3b8', 46);
      Fn.spawnParticles(hx, hy, '#94a3b8', 12, 140, 3);
      Fn.showEventToast(
        S.artRun.stoneArmorActive ? '🪨 КАМЕННАЯ КОЖА НАДЕТА' : '💨 КАМЕННАЯ КОЖА СБРОШЕНА',
        S.artRun.stoneArmorActive ? `Броня: ${S.artRun.stoneArmor}, скорость снижена` : 'Обычная скорость и уязвимость!',
        '#cbd5e1'
      );
      renderArtifactsHud();
      return true;
    }
    if (sp === 'laser_eyes') {
      if (S.artRun.laserCdUntil && gNow < S.artRun.laserCdUntil) {
        Fn.showEventToast('👁 Лазеры остывают', `Готово через ${Math.ceil((S.artRun.laserCdUntil - gNow) / 1000)}с`, '#ef4444');
        return false;
      }
      S.artRun.laserUntil = gNow + 1400;
      S.artRun.laserCdUntil = gNow + 4500;
      S.artRun.laserAngle = Math.atan2(S.dir.y, S.dir.x);
      window.SnakeAudio.playLaserEyes();
      Fn.showEventToast('👁 ЛАЗЕРЫ ИЗ ГЛАЗ!', 'Прожигают всё на пути!', '#ef4444');
      renderArtifactsHud();
      return true;
    }
    if (sp === 'invis') {
      if (S.artRun.invisCdUntil && gNow < S.artRun.invisCdUntil) {
        Fn.showEventToast('👻 Невидимость на КД', `Готово через ${Math.ceil((S.artRun.invisCdUntil - gNow) / 1000)}с`, '#94a3b8');
        return false;
      }
      S.artRun.invisUntil = gNow + 4500;
      S.artRun.invisCdUntil = gNow + 10000;
      Fn.spawnRing(hx, hy, '#bae6fd', 56);
      Fn.showEventToast('👻 НЕВИДИМОСТЬ', 'Уклонение и срыв прицела (4.5 с)!', '#94a3b8');
      renderArtifactsHud();
      return true;
    }
    if (sp === 'sonic') {
      if (S.artRun.sonicCdUntil && gNow < S.artRun.sonicCdUntil) {
        Fn.showEventToast('🔊 Волна на КД', `Готово через ${Math.ceil((S.artRun.sonicCdUntil - gNow) / 1000)}с`, '#e2e8f0');
        return false;
      }
      const sAng = Math.atan2(S.dir.y, S.dir.x);
      S.artRun.sonicWave = { x: hx, y: hy, angle: sAng, startAt: gNow, until: gNow + 440 };
      S.artRun.sonicCdUntil = gNow + 1600;
      S.shakeIntensity = Math.max(S.shakeIntensity, 14);
      window.SnakeAudio.playSonicScream();
      if (!Array.isArray(S.artRun.sonicUsesRecent)) S.artRun.sonicUsesRecent = [];
      S.artRun.sonicUsesRecent.push(gNow);
      S.artRun.sonicUsesRecent = S.artRun.sonicUsesRecent.filter((t) => gNow - t < 7000);
      if (S.artRun.sonicUsesRecent.length >= 3) {
        S.artRun.tinnitusUntil = gNow + 3200;
        Fn.showEventToast('🔔 ЗВОН В УШАХ!', 'Слишком частый крик!', '#f59e0b');
      }
      // Взаимодействие с бедствиями: отбрасывает/разрушает снаряды, сбивает рывок и слегка оглушает босса
      const pushR = 220;
      const deflectList = (arr, removeOnHit) => {
        if (!Array.isArray(arr)) return;
        for (let i = arr.length - 1; i >= 0; i--) {
          const p = arr[i];
          if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') continue;
          const dist = Math.hypot(p.x - hx, p.y - hy);
          if (dist <= pushR) {
            Fn.spawnParticles(p.x, p.y, '#e2e8f0', 6, 130, 2.5);
            if (removeOnHit) {
              arr.splice(i, 1);
            } else if (typeof p.vx === 'number' && typeof p.vy === 'number') {
              const ang = Math.atan2(p.y - hy, p.x - hx);
              const spd = Math.hypot(p.vx, p.vy) * 1.25;
              p.vx = Math.cos(ang) * spd;
              p.vy = Math.sin(ang) * spd;
            }
          }
        }
      };
      if (S.timeStop && Array.isArray(S.timeStop.knives)) deflectList(S.timeStop.knives, true);
      if (S.twinsEvent) {
        deflectList(S.twinsEvent.fireballs, true);
        deflectList(S.twinsEvent.bolts, true);
        if (S.twinsEvent.spaz && Math.hypot(S.twinsEvent.spaz.x - hx, S.twinsEvent.spaz.y - hy) <= pushR) {
          S.twinsEvent.spaz.hitThisDash = true;
        }
        if (S.twinsEvent.ret && Math.hypot(S.twinsEvent.ret.x - hx, S.twinsEvent.ret.y - hy) <= pushR) {
          S.twinsEvent.ret.hitThisDash = true;
        }
      }
      if (S.eyeEvent && Math.hypot(S.eyeEvent.x - hx, S.eyeEvent.y - hy) <= pushR) {
        S.eyeEvent.hitThisDash = true;
      }
      if (S.minosEvent && S.minosEvent.dashing) {
        S.minosEvent.dashHit = true;
      }
      if (S.snakeBoss) {
        S.snakeBoss.empGlitchUntil = Math.max(S.snakeBoss.empGlitchUntil || 0, gNow + 650);
      }
      if (S.redGauntlet2) deflectList(S.redGauntlet2.ricochets, false);
      if (S.redGauntlet3) deflectList(S.redGauntlet3.ricochets, false);
      if (S.redGauntlet4) {
        deflectList(S.redGauntlet4.stars, true);
        deflectList(S.redGauntlet4.shards, true);
      }
      if (S.randomEffect && S.randomEffect.kind === 'pinball') deflectList(S.randomEffect.balls, false);
      if (S.paintEvent && S.paintEvent.wallCells) {
        S.paintEvent.wallCells.forEach((key) => {
          const [wx, wy] = key.split(',').map(Number);
          if (Math.hypot((wx + 0.5) * S.cellSize - hx, (wy + 0.5) * S.cellSize - hy) <= pushR) {
            S.paintEvent.wallCells.delete(key);
          }
        });
      }
      if (S.artRun.sonicUsesRecent.length < 3) {
        Fn.showEventToast('🔊 УДАРНАЯ ВОЛНА!', 'Снаряды отброшены, рывки сбиты!', '#e2e8f0');
      }
      renderArtifactsHud();
      return true;
    }
    if (sp === 'emp') {
      if (S.artRun.empCdUntil && gNow < S.artRun.empCdUntil) {
        Fn.showEventToast('⚡ ЭМИ перезарядка', `Готово через ${Math.ceil((S.artRun.empCdUntil - gNow) / 1000)}с`, '#38bdf8');
        return false;
      }
      S.artRun.empRing = { x: hx, y: hy, startAt: gNow, until: gNow + 520 };
      S.artRun.empSelfMuteUntil = gNow + 1000;
      S.artRun.empCdUntil = gNow + 4000;
      const empR = 280;
      S.shakeIntensity = Math.max(S.shakeIntensity, 10);

      // 1. Красная змея: глючит 2.5 с и сбивает текущую атаку
      if (S.snakeBoss) {
        S.snakeBoss.empGlitchUntil = gNow + 2500;
        S.snakeBoss.activeAttack = null;
      }
      // 2. Сапёр: обезвреживает бомбы и даёт +2.5 с к таймеру
      if (S.minesweeper) {
        if (S.minesweeper.bombs) S.minesweeper.bombs.clear();
        if (typeof S.minesweeper.startTime === 'number') S.minesweeper.startTime += 2500;
      }
      // 3. Красная арена 1–4: реакторы, крутилки, молнии, орбиталки, бластеры, рикошеты, разрезы
      if (S.redGauntlet) {
        S.redGauntlet.lightnings = [];
        S.redGauntlet.orbitals = [];
      }
      if (S.redGauntlet2) {
        if (Array.isArray(S.redGauntlet2.blasters)) {
          S.redGauntlet2.blasters = S.redGauntlet2.blasters.filter((b) => b.fired);
        }
        if (Array.isArray(S.redGauntlet2.ricochets)) {
          S.redGauntlet2.ricochets = S.redGauntlet2.ricochets.filter((r) => Math.hypot(r.x - hx, r.y - hy) > empR);
        }
      }
      if (S.redGauntlet3) {
        S.redGauntlet3.activeReactor = null;
        S.redGauntlet3.lightnings = [];
        if (S.redGauntlet3.spinner && !S.redGauntlet3.spinner.destroyed) {
          S.redGauntlet3.spinner.destroyed = true;
          Fn.spawnParticles(S.redGauntlet3.spinner.x, S.redGauntlet3.spinner.y, '#38bdf8', 18, 190, 3.5);
        }
      }
      if (S.redGauntlet4) {
        if (Array.isArray(S.redGauntlet4.slashes)) {
          S.redGauntlet4.slashes = S.redGauntlet4.slashes.filter((sl) => sl.slashed);
        }
        if (Array.isArray(S.redGauntlet4.stars)) {
          S.redGauntlet4.stars = S.redGauntlet4.stars.filter((s) => Math.hypot(s.x - hx, s.y - hy) > empR);
        }
        if (Array.isArray(S.redGauntlet4.shards)) {
          S.redGauntlet4.shards = S.redGauntlet4.shards.filter((s) => Math.hypot(s.x - hx, s.y - hy) > empR);
        }
      }
      // 4. Бедствие, Зелёный катаклизм, Санс, Близнецы, Тетрис, Пеинт, Тайм-стоп
      if (S.disaster && Array.isArray(S.disaster.lasers)) S.disaster.lasers = [];
      if (S.greenEvent && Array.isArray(S.greenEvent.stormStrikes)) S.greenEvent.stormStrikes = [];
      if (S.sansEvent && Array.isArray(S.sansEvent.blasters)) {
        S.sansEvent.blasters = S.sansEvent.blasters.filter((b) => b.fired);
      }
      if (S.twinsEvent) {
        S.twinsEvent.bolts = [];
        if (S.twinsEvent.ret) S.twinsEvent.ret.hitThisDash = true;
      }
      if (S.tetrisEvent && S.tetrisEvent.settled) {
        S.tetrisEvent.settled.forEach((key) => {
          const [tx, ty] = key.split(',').map(Number);
          if (Math.hypot((tx + 0.5) * S.cellSize - hx, (ty + 0.5) * S.cellSize - hy) <= empR) {
            S.tetrisEvent.settled.delete(key);
          }
        });
      }
      if (S.paintEvent && S.paintEvent.wallCells) {
        S.paintEvent.wallCells.forEach((key) => {
          const [px, py] = key.split(',').map(Number);
          if (Math.hypot((px + 0.5) * S.cellSize - hx, (py + 0.5) * S.cellSize - hy) <= empR) {
            S.paintEvent.wallCells.delete(key);
          }
        });
      }
      if (S.timeStop && Array.isArray(S.timeStop.knives)) {
        S.timeStop.knives = S.timeStop.knives.filter((k) => Math.hypot(k.x - hx, k.y - hy) > empR);
      }

      window.SnakeAudio.playEmpBlast();
      Fn.showEventToast('⚡ ЭМИ-ПЕРЕГРУЗКА!', 'Атаки, молнии, лазеры и босс (2.5 с) сорваны!', '#38bdf8');
      renderArtifactsHud();
      return true;
    }
    if (sp === 'dashes') {
      S.artRun.dashStress += 34;
      S.artRun.dashStressDecayAt = gNow + 1800;
      if (S.artRun.dashStress >= 100) {
        S.artRun.dashStress = 0;
        S.artRun.dashBurstUntil = 0;
        S.artRun.vOverdoseAt = gNow;
        Fn.damagePlayer(wNow, 1, { unparryable: true });
        Fn.showEventToast('💥 ПЕРЕНАПРЯЖЕНИЕ!', 'Шкала красная (−1 ❤️)!', '#ef4444');
      } else {
        S.artRun.dashBurstUntil = gNow + 750;
        S.speedPotionUntil = Math.max(S.speedPotionUntil, gNow + 750);
        S.tickMs = Fn.getEffectiveTickMs();
        Fn.spawnRing(hx, hy, '#38bdf8', 48);
        Fn.spawnParticles(hx, hy, '#38bdf8', 12, 180, 2.8);
      }
      return true;
    }
    return false;
  }

  // ===== АПДЕЙТ АРТЕФАКТОВ, УЛИТКИ, КЕЙСА, ЗОЛОТОГО МЕТЕОРИТА И ПОРТАЛА РИКА =====
  function updateArtifacts(now, dt) {
    if (!S.artRun || S.state !== 'playing') return;
    const gNow = getGameNow();
    const head = S.snake[0];
    if (!head) return;
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;

    // 1. Хроматические силуэты Сандевистана (Cyberpunk: Edgerunners) + ответный Сандевистан босса через 1 с
    if (
      S.snakeBoss &&
      S.snakeBoss.bossSandyTriggerAt &&
      gNow >= S.snakeBoss.bossSandyTriggerAt &&
      (S.snakeBoss.subState === 'phase1' || S.snakeBoss.subState === 'phase2')
    ) {
      S.snakeBoss.bossSandyTriggerAt = 0;
      S.snakeBoss.bossSandyIntroUntil = gNow + 460;
      S.snakeBoss.bossSandyUntil = gNow + 460 + 4500;
      S.snakeBoss.bossSandyFlashAt = gNow + 460;
      S.snakeBoss.bossSandyGhosts = [];
      if (S.snakeBoss.subState === 'phase2' && Fn.unlockAchievement) {
        Fn.unlockAchievement('base_implant');
      }
      const bHead = S.snakeBoss.segments && S.snakeBoss.segments[0];
      const bx = bHead ? (bHead.x + 0.5) * S.cellSize : hx;
      const by = bHead ? (bHead.y + 0.5) * S.cellSize : hy;
      if (window.SnakeAudio.playSandevistan) window.SnakeAudio.playSandevistan(true);
      Fn.spawnRing(bx, by, '#ff2a55', 115);
      Fn.spawnRing(bx, by, '#facc15', 84);
      Fn.spawnRing(bx, by, '#c084fc', 56);
      Fn.spawnParticles(bx, by, '#ff2a55', 16, 190, 3.4);
      Fn.showEventToast('⚡ У ТЕБЯ ТОЖЕ САНДЕВИСТАН?!', 'Красная змея активировала свой имплант!', '#ef4444');
    }
    if (S.snakeBoss && Array.isArray(S.snakeBoss.bossSandyGhosts)) {
      S.snakeBoss.bossSandyGhosts = S.snakeBoss.bossSandyGhosts.filter((g) => g.until > gNow);
    }

    const wasSandy = S.artRun.sandyWasActive;
    const isSandy = isSandevistanActive(gNow);
    if (wasSandy && !isSandy && window.SnakeAudio.playSandevistan) {
      window.SnakeAudio.playSandevistan(false);
    }
    S.artRun.sandyWasActive = isSandy;
    S.artRun.sandyGhosts = S.artRun.sandyGhosts.filter((g) => g.until > gNow);
    if (Array.isArray(S.artRun.sandyWorldGhosts)) {
      S.artRun.sandyWorldGhosts = S.artRun.sandyWorldGhosts.filter((g) => g.until > gNow);
    }

    // 1b. Лазерные глаза Хоумлендера — плавно поворачиваются по курсу; жгут всё разрушаемое на пути;
    // крутилки/бластеры/метеоры неуязвимы; Красная змея отвечает лазером только при попадании по ней!
    S.artRun.laserHitPt = null;
    S.artRun.laserClashPt = null;
    if (gNow < S.artRun.laserUntil && S.snake[0]) {
      const targetAng = Math.atan2(S.dir.y, S.dir.x);
      const curAng = typeof S.artRun.laserAngle === 'number' ? S.artRun.laserAngle : targetAng;
      const diff = Math.atan2(Math.sin(targetAng - curAng), Math.cos(targetAng - curAng));
      const rotSpeed = 9.5; // рад/с (~544°/с): быстрый и плавный поворот без отставания!
      S.artRun.laserAngle = curAng + Math.sign(diff) * Math.min(Math.abs(diff), rotSpeed * dt);

      const beamLen = 560;
      const dxL = Math.cos(S.artRun.laserAngle);
      const dyL = Math.sin(S.artRun.laserAngle);
      const hitBeam = (wx, wy, rad) => {
        const proj = (wx - hx) * dxL + (wy - hy) * dyL;
        const perp = Math.abs((wx - hx) * -dyL + (wy - hy) * dxL);
        return proj > 0 && proj < beamLen && perp < rad;
      };

      // Красная змея: только если луч реально попадает по ней!
      if (S.snakeBoss && Array.isArray(S.snakeBoss.segments) && S.snakeBoss.segments[0]) {
        const hitSeg = S.snakeBoss.segments.find((seg) =>
          hitBeam((seg.x + 0.5) * S.cellSize, (seg.y + 0.5) * S.cellSize, S.cellSize * 1.15)
        );
        if (hitSeg) {
          const bHead = S.snakeBoss.segments[0];
          const bx = (bHead.x + 0.5) * S.cellSize;
          const by = (bHead.y + 0.5) * S.cellSize;
          const sub = S.snakeBoss.subState || '';
          if (sub === 'phase1' || sub === 'prologue' || sub === 'powerup') {
            S.artRun.laserHitPt = { x: (hitSeg.x + 0.5) * S.cellSize, y: (hitSeg.y + 0.5) * S.cellSize };
            Fn.spawnRing(bx, by, '#ff3b30', 80);
            Fn.spawnParticles(bx, by, '#ff9500', 24, 220, 4);
            if (Fn.startBossPhase2) {
              Fn.startBossPhase2(now, S.snakeBoss);
              Fn.showEventToast('👁 ЛАЗЕРНЫЙ УДАР!', 'Красная змея перешла на 2 фазу!', '#ff3b30');
            }
          } else if (sub.startsWith('phase2') || sub.startsWith('phase3')) {
            // Фаза 2+: встречный лазер-клэш с её глазами!
            const mx = (hx + bx) * 0.5;
            const my = (hy + by) * 0.5;
            S.artRun.laserHitPt = { x: mx, y: my };
            S.artRun.laserClashPt = { x: mx, y: my, bx, by };
            if (Math.random() < 0.6) {
              Fn.spawnParticles(mx, my, Math.random() < 0.5 ? '#fef08a' : '#ff3b30', 3, 180, 3);
            }
          }
        }
      }

      // Санс: если луч попадает в Санса (сверху по центру), Санс исчезает!
      if (S.sansEvent && hitBeam(CANVAS_W / 2, 45, 38)) {
        Fn.spawnRing(CANVAS_W / 2, 45, '#00c7ff', 68);
        Fn.spawnParticles(CANVAS_W / 2, 45, '#ff5722', 24, 210, 4);
        S.sansEvent = null;
        if (DOM.eventTimerBadge) DOM.eventTimerBadge.classList.add('hidden');
        S.artRun.laserHitPt = { x: CANVAS_W / 2, y: 45 };
        Fn.showEventToast('👁 САНС ИСПАРИЛСЯ!', 'Лазеры стёрли Санса!', '#ff3b30');
      }

      // Глаз Ктулху: сгорает от лазеров!
      if (S.eyeEvent && hitBeam(S.eyeEvent.x, S.eyeEvent.y, S.cellSize * 1.4)) {
        const ex = S.eyeEvent.x;
        const ey = S.eyeEvent.y;
        Fn.spawnRing(ex, ey, '#ff3b30', 74);
        Fn.spawnParticles(ex, ey, '#ff5722', 26, 220, 4);
        S.eyeEvent = null;
        if (DOM.eventTimerBadge) DOM.eventTimerBadge.classList.add('hidden');
        S.artRun.laserHitPt = { x: ex, y: ey };
        Fn.showEventToast('👁 ГЛАЗ КТУЛХУ СГОРЕЛ!', 'Лазеры уничтожили босса!', '#ff3b30');
      }

      // Близнецы (Спазматизм и Ретиназер): сгорают от лазеров!
      if (S.twinsEvent) {
        if (S.twinsEvent.spaz && hitBeam(S.twinsEvent.spaz.x, S.twinsEvent.spaz.y, S.cellSize * 1.4)) {
          const sx = S.twinsEvent.spaz.x;
          const sy = S.twinsEvent.spaz.y;
          Fn.spawnRing(sx, sy, '#30d158', 70);
          Fn.spawnParticles(sx, sy, '#ff5722', 24, 210, 4);
          S.twinsEvent.spaz = null;
          S.artRun.laserHitPt = { x: sx, y: sy };
          Fn.showEventToast('👁 СПАЗМАТИЗМ СГОРЕЛ!', 'Один из Близнецов уничтожен!', '#ff3b30');
        }
        if (S.twinsEvent.ret && hitBeam(S.twinsEvent.ret.x, S.twinsEvent.ret.y, S.cellSize * 1.4)) {
          const rx = S.twinsEvent.ret.x;
          const ry = S.twinsEvent.ret.y;
          Fn.spawnRing(rx, ry, '#ff3b30', 70);
          Fn.spawnParticles(rx, ry, '#ff5722', 24, 210, 4);
          S.twinsEvent.ret = null;
          S.artRun.laserHitPt = { x: rx, y: ry };
          Fn.showEventToast('👁 РЕТИНАЗЕР СГОРЕЛ!', 'Один из Близнецов уничтожен!', '#ff3b30');
        }
        if (!S.twinsEvent.spaz && !S.twinsEvent.ret) {
          S.twinsEvent = null;
          if (DOM.eventTimerBadge) DOM.eventTimerBadge.classList.add('hidden');
        }
      }

      // Минос Прайм: сгорает от лазеров!
      if (S.minosEvent && hitBeam(S.minosEvent.x, S.minosEvent.y, S.cellSize * 1.4)) {
        const mx = S.minosEvent.x;
        const my = S.minosEvent.y;
        Fn.spawnRing(mx, my, '#00e5ff', 76);
        Fn.spawnParticles(mx, my, '#ff5722', 26, 220, 4);
        S.minosEvent = null;
        if (DOM.eventTimerBadge) DOM.eventTimerBadge.classList.add('hidden');
        S.artRun.laserHitPt = { x: mx, y: my };
        Fn.showEventToast('👁 МИНОС ИСПАРИЛСЯ!', 'Лазеры уничтожили Миноса!', '#ff3b30');
      }

      // Бомбы сапёра: взрываются на пути луча!
      if (S.minesweeper && S.minesweeper.bombs) {
        S.minesweeper.bombs.forEach((key) => {
          const [bx, by] = String(key).split(',').map(Number);
          const wx = (bx + 0.5) * S.cellSize;
          const wy = (by + 0.5) * S.cellSize;
          if (hitBeam(wx, wy, S.cellSize * 0.95)) {
            S.minesweeper.bombs.delete(key);
            S.artRun.laserHitPt = { x: wx, y: wy };
            Fn.spawnRing(wx, wy, '#ff9500', 44);
            Fn.spawnParticles(wx, wy, '#ff5722', 16, 180, 3.5);
            if (window.SnakeAudio.playMineExplosion) window.SnakeAudio.playMineExplosion();
          }
        });
      }

      // Разрушаемые стены, блоки и снаряды на пути луча
      if (S.paintEvent && S.paintEvent.wallCells) {
        S.paintEvent.wallCells.forEach((key) => {
          const [bx, by] = String(key).split(',').map(Number);
          const wx = (bx + 0.5) * S.cellSize;
          const wy = (by + 0.5) * S.cellSize;
          if (hitBeam(wx, wy, S.cellSize * 0.85)) {
            S.paintEvent.wallCells.delete(key);
            Fn.spawnParticles(wx, wy, '#ff5722', 4, 90, 2.2);
          }
        });
      }
      if (S.tetrisEvent && S.tetrisEvent.settled) {
        S.tetrisEvent.settled.forEach((key) => {
          const [bx, by] = String(key).split(',').map(Number);
          const wx = (bx + 0.5) * S.cellSize;
          const wy = (by + 0.5) * S.cellSize;
          if (hitBeam(wx, wy, S.cellSize * 0.85)) {
            S.tetrisEvent.settled.delete(key);
            Fn.spawnParticles(wx, wy, '#ff5722', 5, 110, 2.5);
          }
        });
      }
      const burnProj = (arr) => {
        if (!Array.isArray(arr)) return;
        for (let i = arr.length - 1; i >= 0; i--) {
          const p = arr[i];
          if (p && typeof p.x === 'number' && typeof p.y === 'number' && hitBeam(p.x, p.y, S.cellSize * 0.9)) {
            S.artRun.laserHitPt = { x: p.x, y: p.y };
            Fn.spawnParticles(p.x, p.y, '#ff3b30', 8, 140, 2.8);
            arr.splice(i, 1);
          }
        }
      };
      if (S.timeStop && Array.isArray(S.timeStop.knives)) burnProj(S.timeStop.knives);
      if (S.twinsEvent) {
        burnProj(S.twinsEvent.fireballs);
        burnProj(S.twinsEvent.bolts);
      }
      if (S.redGauntlet2) burnProj(S.redGauntlet2.ricochets);
      if (S.redGauntlet3) burnProj(S.redGauntlet3.ricochets);
      if (S.redGauntlet4) {
        burnProj(S.redGauntlet4.stars);
        burnProj(S.redGauntlet4.shards);
      }
      if (S.randomEffect && S.randomEffect.kind === 'pinball') burnProj(S.randomEffect.balls);
      if (S.minosEvent && S.minosEvent.orb && hitBeam(S.minosEvent.orb.x, S.minosEvent.orb.y, S.cellSize * 1.1)) {
        Fn.spawnParticles(S.minosEvent.orb.x, S.minosEvent.orb.y, '#00e5ff', 14, 170, 3);
        S.minosEvent.orb = null;
      }
    }

    // 1c. Подбор Загадочного материала с Золотого метеорита (для Стрелы Стенда)
    if (S.artRun.goldenMeteor) {
      const gm = S.artRun.goldenMeteor;
      if (!gm.landed && gNow >= gm.startAt + gm.fallMs) {
        gm.landed = true;
        Fn.spawnRing(gm.tx, gm.ty, '#facc15', 56);
        Fn.spawnParticles(gm.tx, gm.ty, '#fde047', 16, 180, 3.5);
        window.SnakeAudio.playMeteorImpact();
      }
      if (gNow >= gm.matUntil) {
        S.artRun.goldenMeteor = null;
      } else if (gm.landed && Math.hypot(hx - gm.tx, hy - gm.ty) < S.cellSize * 1.45) {
        S.artRun.goldenMeteor = null;
        S.alchemy.ingredients.mystery_mat = (S.alchemy.ingredients.mystery_mat || 0) + 1;
        Fn.saveAlchemy();
        window.SnakeAudio.playBrewPotion();
        Fn.spawnParticles(gm.tx, gm.ty, '#facc15', 22, 220, 4);
        Fn.showEventToast('✨ +1 ЗАГАДОЧНЫЙ МАТЕРИАЛ!', 'Нужен для крафта Стрелы Стенда!', '#facc15');
      }
    }

    // 1c. Активный хитбокс Feedbacker: отбивает снаряды в радиусе вокруг головы (не нужно ждать прямого попадания!)
    if (isParryActive(gNow)) {
      const hitR = S.cellSize * 1.45;
      let parriedAny = false;
      const checkProjList = (arr, onHit) => {
        if (!Array.isArray(arr) || parriedAny) return;
        for (let i = arr.length - 1; i >= 0; i--) {
          const p = arr[i];
          if (!p) continue;
          const px = p.x;
          const py = p.y;
          if (typeof px === 'number' && typeof py === 'number' && Math.hypot(px - hx, py - hy) <= hitR) {
            if (tryParryHit(now, px, py, { parryable: true })) {
              if (onHit) onHit(arr, i, p);
              parriedAny = true;
              break;
            }
          }
        }
      };

      if (S.timeStop && Array.isArray(S.timeStop.knives)) {
        checkProjList(S.timeStop.knives, (arr, idx) => arr.splice(idx, 1));
      }
      if (S.twinsEvent) {
        checkProjList(S.twinsEvent.fireballs, (arr, idx, p) => { p.vx = -p.vx * 1.4; p.vy = -p.vy * 1.4; arr.splice(idx, 1); });
        checkProjList(S.twinsEvent.bolts, (arr, idx) => arr.splice(idx, 1));
      }
      if (S.redGauntlet2) {
        checkProjList(S.redGauntlet2.ricochets, (_arr, _idx, p) => { p.vx = -p.vx; p.vy = -p.vy; });
      }
      if (S.redGauntlet3) {
        checkProjList(S.redGauntlet3.ricochets, (_arr, _idx, p) => { p.vx = -p.vx; p.vy = -p.vy; });
      }
      if (S.redGauntlet4) {
        checkProjList(S.redGauntlet4.stars, (arr, idx) => arr.splice(idx, 1));
        checkProjList(S.redGauntlet4.shards, (arr, idx) => arr.splice(idx, 1));
      }
      if (S.randomEffect && S.randomEffect.kind === 'pinball') {
        checkProjList(S.randomEffect.balls, (_arr, _idx, p) => { p.vx = -p.vx; p.vy = -p.vy; });
      }
      if (!parriedAny && S.minosEvent && S.minosEvent.orb) {
        const orb = S.minosEvent.orb;
        if (Math.hypot(orb.x - hx, orb.y - hy) <= hitR && tryParryHit(now, orb.x, orb.y, { parryable: true })) {
          S.minosEvent.orb = null;
        }
      }
    }

    // 2. Эскалирующий киберпсихоз: восстановление / галлюцинации / ложные звуки / глитч-всплески / потеря контроля
    if (S.artRun.psychLevel > 0 && gNow >= S.artRun.psychRecoverAt) {
      S.artRun.psychLevel = 0;
      S.artRun.psychBurstUntil = 0;
      S.artRun.hallucinations = [];
      if (canvas) canvas.style.filter = '';
    }
    if (S.artRun.psychLevel >= 1) {
      const lvl = S.artRun.psychLevel;
      const mult = Math.pow(1.65, Math.max(0, lvl - 2));

      // Всплески визуальных помех и тряски экрана (с каждым уровнем чаще и дольше)
      if (gNow >= (S.artRun.nextPsychBurstAt || 0)) {
        const bGap = lvl === 1 ? 3800 : Math.max(220, (lvl === 2 ? 1900 : 1050) / mult);
        const bDur = lvl === 1 ? 140 : Math.min(620, 200 + lvl * 85);
        S.artRun.nextPsychBurstAt = gNow + bGap + Math.random() * (bGap * 0.5);
        S.artRun.psychBurstUntil = gNow + bDur;
        if (lvl >= 3) {
          S.shakeIntensity = Math.max(S.shakeIntensity, Math.min(11, 2.5 + lvl * 1.5));
        }
      }

      // Сбой управления (с 2 уровня)
      if (lvl >= 2 && gNow >= S.artRun.nextPsychGlitchAt) {
        const gap = Math.max(180, (lvl === 2 ? 2400 : 1200) / mult);
        S.artRun.nextPsychGlitchAt = gNow + gap + Math.random() * (gap * 0.6);
        const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
        const valid = dirs.filter((d) => !(d.x === -S.dir.x && d.y === -S.dir.y));
        if (valid.length > 0 && Fn.queueDirection) {
          Fn.queueDirection(valid[Math.floor(Math.random() * valid.length)]);
        }
      }

      // Фантомные звуки (с 1 уровня редкий шум, далее тревожные звуки несуществующих атак)
      if (gNow >= S.artRun.nextPsychSoundAt) {
        const sGap = lvl === 1 ? 4500 : Math.max(240, (lvl === 2 ? 2600 : 1200) / mult);
        S.artRun.nextPsychSoundAt = gNow + sGap + Math.random() * sGap;
        const sfxPick = lvl === 1 ? 0 : Math.floor(Math.random() * 6);
        if (sfxPick === 0 && window.SnakeAudio.playCyberpsychosis) window.SnakeAudio.playCyberpsychosis();
        else if (sfxPick === 1 && window.SnakeAudio.playGasterCharge) window.SnakeAudio.playGasterCharge();
        else if (sfxPick === 2 && window.SnakeAudio.playTimerTick) window.SnakeAudio.playTimerTick(true);
        else if (sfxPick === 3 && window.SnakeAudio.playStormStrike) window.SnakeAudio.playStormStrike();
        else if (sfxPick === 4 && window.SnakeAudio.playSpikeWarn) window.SnakeAudio.playSpikeWarn();
        else if (window.SnakeAudio.playBoneWave) window.SnakeAudio.playBoneWave();
      }

      // Несуществующие атаки-галлюцинации (с 2 уровня редкие мины/молнии, с 3+ — полноценные фейковые атаки!)
      if (lvl >= 2 && gNow >= S.artRun.nextPsychHallucAt) {
        const hGap = lvl === 2 ? 1850 : Math.max(130, 740 / mult);
        S.artRun.nextPsychHallucAt = gNow + hGap * (0.7 + Math.random() * 0.6);
        const kinds =
          lvl === 2
            ? ['fake_mine', 'lightning']
            : lvl === 3
              ? ['gaster_blaster', 'laser_sweep', 'meteor', 'lightning', 'bone_wave', 'fake_mine']
              : ['gaster_blaster', 'laser_sweep', 'meteor', 'lightning', 'bone_wave', 'fake_mine', 'fake_snake'];
        const kind = kinds[Math.floor(Math.random() * kinds.length)];
        const lx = S.camX - CANVAS_W / 2;
        const ly = S.camY - CANVAS_H / 2;
        const rx = lx + 40 + Math.random() * (CANVAS_W - 80);
        const ry = ly + 40 + Math.random() * (CANVAS_H - 80);
        const warnMs = kind === 'gaster_blaster' ? 520 : kind === 'meteor' ? 620 : kind === 'laser_sweep' ? 460 : 380;
        const activeMs = kind === 'fake_snake' ? 950 : 480 + Math.random() * 320;
        const angle = Math.atan2(hy - ry, hx - rx) + (Math.random() - 0.5) * 0.35;

        if (kind === 'gaster_blaster' && window.SnakeAudio.playGasterCharge) window.SnakeAudio.playGasterCharge();
        else if ((kind === 'bone_wave' || kind === 'laser_sweep') && window.SnakeAudio.playSpikeWarn) window.SnakeAudio.playSpikeWarn();

        S.artRun.hallucinations.push({
          kind,
          x: rx,
          y: ry,
          x2: lx + Math.random() * CANVAS_W,
          y2: ly + Math.random() * CANVAS_H,
          angle,
          dir: Math.random() < 0.5 ? 1 : -1,
          horiz: Math.random() < 0.5,
          startAt: gNow,
          warnMs,
          activeMs,
          until: gNow + warnMs + activeMs,
          fired: false,
        });
        const maxHalluc = Math.min(36, 8 + lvl * 6);
        if (S.artRun.hallucinations.length > maxHalluc) S.artRun.hallucinations.shift();
      }
    }
    S.artRun.hallucinations.forEach((h) => {
      if (!h.fired && gNow - h.startAt >= h.warnMs) {
        h.fired = true;
        if (h.kind === 'gaster_blaster' && window.SnakeAudio.playGasterBlast) window.SnakeAudio.playGasterBlast();
        else if (h.kind === 'lightning' && window.SnakeAudio.playStormStrike) window.SnakeAudio.playStormStrike();
        else if (h.kind === 'laser_sweep' && window.SnakeAudio.playLaserBeam) window.SnakeAudio.playLaserBeam();
        else if (h.kind === 'bone_wave' && window.SnakeAudio.playBoneWave) window.SnakeAudio.playBoneWave();
      }
    });
    S.artRun.hallucinations = S.artRun.hallucinations.filter((h) => h.until > gNow);

    // 3. Перезарядка Star Platinum
    if (S.artRun.stand === 'star_platinum' && S.artRun.starPlatCharges <= 0 && gNow >= S.artRun.starPlatCdUntil) {
      S.artRun.starPlatCharges = 2;
      Fn.showEventToast('⭐ STAR PLATINUM', 'Рука снова готова (2 заряда)!', '#a855f7');
    }

    // 4. Портал Рика (3 клетки) -> настоящая изолированная зелёная арена 10 с
    if (S.artRun.rickPortal) {
      const rp = S.artRun.rickPortal;
      if (gNow >= rp.until) {
        S.artRun.rickPortal = null;
      } else if (Math.hypot(hx - rp.x, hy - rp.y) < rp.w * 0.55) {
        S.artRun.rickPortal = null;
        enterRickPocketArena(gNow, now);
      }
    }
    if (S.artRun.pocketArena) {
      if (gNow >= S.artRun.pocketArena.until) {
        exitRickPocketArena(now);
      } else if (S.hearts < getMaxHearts()) {
        S.healProgress = Math.min(1, (S.healProgress || 0) + dt * 0.5);
        if (Math.random() < 0.18) {
          Fn.spawnParticles(hx + (Math.random() - 0.5) * 26, hy + (Math.random() - 0.5) * 26, '#4ade80', 1, 55, 2.4);
        }
      }
    }

    // 5. Подбор Колбы Рика при перегрузке порталов x4
    if (S.artRun.rickFlaskDrop) {
      const rf = S.artRun.rickFlaskDrop;
      if (gNow >= rf.until) S.artRun.rickFlaskDrop = null;
      else if (Math.hypot(hx - rf.x, hy - rf.y) < S.cellSize * 1.4) {
        S.artRun.rickFlaskDrop = null;
        S.alchemy.ingredients.rick_flask = (S.alchemy.ingredients.rick_flask || 0) + 1;
        Fn.saveAlchemy();
        window.SnakeAudio.playBrewPotion();
        Fn.showEventToast('🧪 +1 КОЛБА РИКА!', 'Открой Предметы → Артефакты!', '#4ade80');
      }
    }

    // 6. Редкий чёрный кейс на Арене 2 (1 к 100) → Сыворотка V
    if (S.artRun.briefcase) {
      const bc = S.artRun.briefcase;
      if (gNow >= bc.until) S.artRun.briefcase = null;
      else if (Math.hypot(hx - bc.x, hy - bc.y) < S.cellSize * 1.45) {
        S.artRun.briefcase = null;
        S.artifacts.consumables.compound_v = (S.artifacts.consumables.compound_v || 0) + 1;
        saveArtifacts();
        window.SnakeAudio.playSerumInject();
        Fn.showEventToast('💼 СЫВОРОТКА V ПОЛУЧЕНА!', 'Сохранится после забега!', '#38bdf8');
      }
    }

    // 7. Бессмертная улитка (мем за невыплаченный кредит в 20 000 Эдди!)
    if (S.artifacts.snailActive) {
      if (!S.artRun.snail) S.artRun.snail = { x: 24, y: 24 };
      const sn = S.artRun.snail;
      const dx = hx - sn.x;
      const dy = hy - sn.y;
      const dist = Math.hypot(dx, dy) || 1;
      const snSpd = 26; // медленно, неумолимо, сквозь всё
      sn.x += (dx / dist) * snSpd * dt;
      sn.y += (dy / dist) * snSpd * dt;
      if (dist < S.cellSize * 0.72) {
        Fn.showEventToast('🐌 УЛИТКА ДОГНАЛА', 'Надо было вернуть кредит Рипердоку...', '#ef4444');
        Fn.damagePlayer(now, 99);
      }
    }

    // 8. Сбор флажков на арене Сапёра
    if (S.minesweeper && S.artRun.sapperFlags.length > 0) {
      S.artRun.sapperFlags = S.artRun.sapperFlags.filter((fl) => {
        if (fl.x === head.x && fl.y === head.y) {
          S.alchemy.ingredients.sapper_flag = (S.alchemy.ingredients.sapper_flag || 0) + 1;
          Fn.saveAlchemy();
          window.SnakeAudio.playSapperDisarm();
          Fn.showEventToast('🚩 +1 ФЛАЖОК САПЁРА!', 'Собери 5 для Лопатки сапёра!', '#ef4444');
          return false;
        }
        return true;
      });
    } else if (!S.minesweeper && S.artRun.sapperFlags.length > 0) {
      S.artRun.sapperFlags = [];
    }

    // 9. Спад напряжения рывков
    if (S.artRun.dashStress > 0 && gNow >= S.artRun.dashStressDecayAt) {
      S.artRun.dashStress = Math.max(0, S.artRun.dashStress - dt * 28);
    }

    // 10. Периодическое обновление таймеров КД/активности на кнопках HUD
    if (gNow - (S.artRun._lastHudSyncAt || 0) >= 250) {
      S.artRun._lastHudSyncAt = gNow;
      renderArtifactsHud();
    }
  }

  // ===== ОТРИСОВКА VFX АРТЕФАКТОВ (максимально близко к оригиналам) =====
  function getSandevistanColors(t) {
    const stops = [
      { r: 34, g: 255, b: 102, or: 5, og: 46, ob: 22 },
      { r: 0, g: 245, b: 168, or: 4, og: 47, ob: 46 },
      { r: 0, g: 217, b: 245, or: 8, og: 51, ob: 68 },
      { r: 37, g: 99, b: 235, or: 23, og: 37, ob: 84 },
    ];
    const scaled = clamp(t, 0, 1) * (stops.length - 1);
    const idx = Math.min(stops.length - 2, Math.floor(scaled));
    const localT = scaled - idx;
    const a = stops[idx];
    const b = stops[idx + 1];
    return {
      fill: `rgb(${Math.round(lerp(a.r, b.r, localT))}, ${Math.round(lerp(a.g, b.g, localT))}, ${Math.round(lerp(a.b, b.b, localT))})`,
      outline: `rgb(${Math.round(lerp(a.or, b.or, localT))}, ${Math.round(lerp(a.og, b.og, localT))}, ${Math.round(lerp(a.ob, b.ob, localT))})`,
    };
  }

  function getInterpolatedSnakePts(progress) {
    if (S.snakeBoss && S.snakeBoss.playerPxOverride) {
      return S.snakeBoss.playerPxOverride.map((p) => ({ x: p.x, y: p.y }));
    }
    const t = S.state === 'playing' ? progress : 1;
    return S.snake.map((seg, idx) => {
      const rawPrev = S.prevSnake[idx] || S.prevSnake[S.prevSnake.length - 1] || seg;
      const wrapped = Math.abs(seg.x - rawPrev.x) > 1 || Math.abs(seg.y - rawPrev.y) > 1;
      const prev = wrapped ? seg : rawPrev;
      return {
        x: (lerp(prev.x, seg.x, t) + 0.5) * S.cellSize,
        y: (lerp(prev.y, seg.y, t) + 0.5) * S.cellSize,
      };
    });
  }

  // Слой ЗА змейкой: изумрудная атмосфера мира + послеобразы Сандевистана (не перекрывают саму змейку)
  function drawArtifactsBehindSnake(progress, now) {
    if (!S.artRun) return;
    const gNow = getGameNow();
    const cs = S.cellSize;
    const isSandy = isSandevistanActive(gNow);

    if (isSandy && S.state === 'playing' && !S.isPaused && S.snake.length > 0) {
      if (gNow - (S.artRun.lastSandyGhostAt || 0) >= 26) {
        const pts = getInterpolatedSnakePts(progress);
        const last = S.artRun.sandyGhosts[S.artRun.sandyGhosts.length - 1];
        const moved = !last || Math.hypot(pts[0].x - last.pts[0].x, pts[0].y - last.pts[0].y) >= 2.5;
        if (moved) {
          S.artRun.sandyGhosts.push({
            pts,
            dirX: S.dir.x,
            dirY: S.dir.y,
            until: gNow + 640,
          });
          S.artRun.lastSandyGhostAt = gNow;
          if (S.artRun.sandyGhosts.length > 22) S.artRun.sandyGhosts.shift();
        }
      }
    }

    if (isSandy) {
      const lx = S.camX - CANVAS_W / 2;
      const ly = S.camY - CANVAS_H / 2;
      ctx.save();
      // Глубокий изумрудно-зелёный сдвиг арены за змейкой, чтобы силуэты ярко выделялись
      ctx.fillStyle = 'rgba(3, 34, 24, 0.38)';
      ctx.fillRect(lx, ly, CANVAS_W, CANVAS_H);
      ctx.restore();

      // Запись медленных прозрачных послеобразов боссов и движущихся объектов
      if (S.state === 'playing' && !S.isPaused && gNow - (S.artRun.lastSandyWorldGhostAt || 0) >= 65) {
        S.artRun.lastSandyWorldGhostAt = gNow;
        if (!Array.isArray(S.artRun.sandyWorldGhosts)) S.artRun.sandyWorldGhosts = [];
        const wg = S.artRun.sandyWorldGhosts;
        const lifeUntil = gNow + 780;
        const pushCircle = (x, y, r, color) => {
          if (typeof x === 'number' && typeof y === 'number') wg.push({ kind: 'circle', x, y, r, color, until: lifeUntil });
        };

        if (S.snakeBoss && Array.isArray(S.snakeBoss.segments) && S.snakeBoss.segments.length > 0) {
          wg.push({
            kind: 'boss_snake',
            pts: S.snakeBoss.segments.map((s) => ({ x: (s.x + 0.5) * cs, y: (s.y + 0.5) * cs })),
            color: S.snakeBoss.form === 'crimson' ? '#fb7185' : '#ef4444',
            until: lifeUntil,
          });
        }
        if (S.eyeEvent) pushCircle(S.eyeEvent.x, S.eyeEvent.y, cs * 0.85, '#fb7185');
        if (S.twinsEvent) {
          if (S.twinsEvent.spaz) pushCircle(S.twinsEvent.spaz.x, S.twinsEvent.spaz.y, cs * 0.82, '#4ade80');
          if (S.twinsEvent.ret) pushCircle(S.twinsEvent.ret.x, S.twinsEvent.ret.y, cs * 0.82, '#f87171');
          if (Array.isArray(S.twinsEvent.fireballs)) S.twinsEvent.fireballs.forEach((f) => pushCircle(f.x, f.y, 7, '#4ade80'));
          if (Array.isArray(S.twinsEvent.bolts)) S.twinsEvent.bolts.forEach((b) => pushCircle(b.x, b.y, 6, '#fb7185'));
        }
        if (S.minosEvent) {
          pushCircle(S.minosEvent.x, S.minosEvent.y, cs * 0.78, '#38bdf8');
          if (S.minosEvent.orb) pushCircle(S.minosEvent.orb.x, S.minosEvent.orb.y, 10, '#38bdf8');
        }
        if (S.redGauntlet2) {
          if (Array.isArray(S.redGauntlet2.rollers)) {
            S.redGauntlet2.rollers.forEach((r) => {
              if (r.active) wg.push({ kind: 'rect', x: r.x, y: r.y, w: cs * 1.5, h: cs * 0.95, angle: r.angle || 0, color: '#facc15', until: lifeUntil });
            });
          }
          if (Array.isArray(S.redGauntlet2.ricochets)) S.redGauntlet2.ricochets.forEach((r) => pushCircle(r.x, r.y, 8, '#c084fc'));
        }
        if (S.redGauntlet3 && Array.isArray(S.redGauntlet3.ricochets)) {
          S.redGauntlet3.ricochets.forEach((r) => pushCircle(r.x, r.y, 8, '#f87171'));
        }
        if (S.redGauntlet4) {
          if (S.redGauntlet4.knight) pushCircle(S.redGauntlet4.knight.x, S.redGauntlet4.knight.y, cs * 0.92, '#e2e8f0');
          if (Array.isArray(S.redGauntlet4.stars)) S.redGauntlet4.stars.forEach((s) => pushCircle(s.x, s.y, 8, '#facc15'));
          if (Array.isArray(S.redGauntlet4.shards)) S.redGauntlet4.shards.forEach((s) => pushCircle(s.x, s.y, 5, '#e2e8f0'));
        }
        if (S.timeStop && Array.isArray(S.timeStop.knives)) {
          S.timeStop.knives.forEach((k) => { if (k.active) pushCircle(k.x, k.y, 5.5, '#f87171'); });
        }
        if (S.randomEffect && S.randomEffect.kind === 'pinball' && Array.isArray(S.randomEffect.balls)) {
          S.randomEffect.balls.forEach((b) => pushCircle(b.x, b.y, 8, '#38bdf8'));
        }
        if (S.artRun.snail && S.artifacts.snailActive) {
          pushCircle(S.artRun.snail.x, S.artRun.snail.y, 10, '#facc15');
        }
        if (wg.length > 90) S.artRun.sandyWorldGhosts = wg.slice(wg.length - 90);
      }
    }

    // Отрисовка медленных прозрачных послеобразов боссов и объектов мира
    if (Array.isArray(S.artRun.sandyWorldGhosts) && S.artRun.sandyWorldGhosts.length > 0) {
      S.artRun.sandyWorldGhosts.forEach((g) => {
        const life = clamp((g.until - gNow) / 780, 0, 1);
        if (life <= 0) return;
        ctx.save();
        ctx.globalAlpha = life * 0.28;
        if (g.kind === 'boss_snake' && Array.isArray(g.pts) && g.pts.length > 0) {
          ctx.strokeStyle = g.color;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.lineWidth = cs * 0.85;
          ctx.beginPath();
          g.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
          ctx.fillStyle = g.color;
          ctx.beginPath();
          ctx.arc(g.pts[0].x, g.pts[0].y, cs * 0.52, 0, Math.PI * 2);
          ctx.fill();
        } else if (g.kind === 'rect') {
          ctx.translate(g.x, g.y);
          ctx.rotate(g.angle || 0);
          ctx.fillStyle = g.color;
          ctx.fillRect(-g.w / 2, -g.h / 2, g.w, g.h);
        } else {
          ctx.fillStyle = g.color;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
    }

    // Ответные чёткие аниме-послеобразы Сандевистана Красной змеи (красный -> оранжевый -> пурпурный -> синий)
    if (
      S.snakeBoss &&
      gNow < (S.snakeBoss.bossSandyUntil || 0) &&
      !isBossSandevistanIntroActive(gNow) &&
      Array.isArray(S.snakeBoss.segments) &&
      S.snakeBoss.segments.length > 0
    ) {
      if (S.state === 'playing' && !S.isPaused && gNow - (S.snakeBoss.lastBossSandyGhostAt || 0) >= 30) {
        const bNow = U.getBossNow ? U.getBossNow() : now;
        const bTick = S.snakeBoss.moveTickMs || 115;
        const bProg = clamp((bNow - (S.snakeBoss.lastMoveAt || 0)) / bTick, 0, 1);
        const bPts = S.snakeBoss.segments.map((s, idx) => {
          const prev =
            (S.snakeBoss.prevSegments &&
              (S.snakeBoss.prevSegments[idx] || S.snakeBoss.prevSegments[S.snakeBoss.prevSegments.length - 1])) ||
            s;
          const wrapped = Math.abs(s.x - prev.x) > 1 || Math.abs(s.y - prev.y) > 1;
          const ps = wrapped ? s : prev;
          return { x: (lerp(ps.x, s.x, bProg) + 0.5) * cs, y: (lerp(ps.y, s.y, bProg) + 0.5) * cs };
        });
        if (!Array.isArray(S.snakeBoss.bossSandyGhosts)) S.snakeBoss.bossSandyGhosts = [];
        const bGhosts = S.snakeBoss.bossSandyGhosts;
        const lastBg = bGhosts[bGhosts.length - 1];
        const bMoved = !lastBg || Math.hypot(bPts[0].x - lastBg.pts[0].x, bPts[0].y - lastBg.pts[0].y) >= 2.5;
        if (bMoved) {
          bGhosts.push({
            pts: bPts,
            dirX: S.snakeBoss.dir ? S.snakeBoss.dir.x : 1,
            dirY: S.snakeBoss.dir ? S.snakeBoss.dir.y : 0,
            until: gNow + 640,
          });
          S.snakeBoss.lastBossSandyGhostAt = gNow;
          if (bGhosts.length > 18) bGhosts.shift();
        }
      }
    }

    if (S.snakeBoss && Array.isArray(S.snakeBoss.bossSandyGhosts) && S.snakeBoss.bossSandyGhosts.length > 0) {
      const bGhosts = S.snakeBoss.bossSandyGhosts;
      const bTotal = bGhosts.length;
      const bBaseW = cs * 0.85;
      const getBossSandyColors = (t) => {
        const stops = [
          { r: 255, g: 42, b: 85, or: 69, og: 10, ob: 22 },
          { r: 251, g: 146, b: 60, or: 67, og: 20, ob: 7 },
          { r: 217, g: 70, b: 239, or: 59, og: 7, ob: 100 },
          { r: 99, g: 102, b: 241, or: 30, og: 27, ob: 75 },
        ];
        const scaled = clamp(t, 0, 1) * (stops.length - 1);
        const idx = Math.min(stops.length - 2, Math.floor(scaled));
        const localT = scaled - idx;
        const a = stops[idx];
        const b = stops[idx + 1];
        return {
          fill: `rgb(${Math.round(lerp(a.r, b.r, localT))}, ${Math.round(lerp(a.g, b.g, localT))}, ${Math.round(lerp(a.b, b.b, localT))})`,
          outline: `rgb(${Math.round(lerp(a.or, b.or, localT))}, ${Math.round(lerp(a.og, b.og, localT))}, ${Math.round(lerp(a.ob, b.ob, localT))})`,
        };
      };
      for (let gi = 0; gi < bTotal; gi++) {
        const g = bGhosts[gi];
        const pts = g.pts;
        if (!pts || pts.length === 0) continue;
        const life = clamp((g.until - gNow) / 640, 0, 1);
        if (life <= 0) continue;
        const ageRatio = bTotal > 1 ? 1 - gi / (bTotal - 1) : 0;
        const { fill, outline } = getBossSandyColors(ageRatio);
        const alpha = life < 0.28 ? (life / 0.28) * 0.85 : 0.85;
        const headR = bBaseW * 0.56;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = outline;
        ctx.fillStyle = outline;
        for (let i = pts.length - 1; i > 0; i--) {
          const p1 = pts[i];
          const p2 = pts[i - 1];
          if (Math.hypot(p1.x - p2.x, p1.y - p2.y) > cs * 2.5) continue;
          const ratio = 1 - i / (pts.length + 2);
          ctx.lineWidth = bBaseW * (0.62 + 0.38 * ratio) + 3;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, headR + 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = fill;
        ctx.fillStyle = fill;
        for (let i = pts.length - 1; i > 0; i--) {
          const p1 = pts[i];
          const p2 = pts[i - 1];
          if (Math.hypot(p1.x - p2.x, p1.y - p2.y) > cs * 2.5) continue;
          const ratio = 1 - i / (pts.length + 2);
          ctx.lineWidth = bBaseW * (0.62 + 0.38 * ratio);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, headR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    const ghosts = S.artRun.sandyGhosts;
    if (!ghosts || ghosts.length === 0) return;

    const baseWidth = cs * (S.chaosMode ? 0.78 : 0.72);
    const total = ghosts.length;

    for (let gi = 0; gi < total; gi++) {
      const g = ghosts[gi];
      const pts = g.pts;
      if (!pts || pts.length === 0) continue;
      const life = clamp((g.until - gNow) / 640, 0, 1);
      if (life <= 0) continue;

      const ageRatio = total > 1 ? 1 - gi / (total - 1) : 0;
      const { fill, outline } = getSandevistanColors(ageRatio);
      const alpha = life < 0.28 ? (life / 0.28) * 0.9 : 0.9;
      const headR = baseWidth * 0.56;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 1-й проход: чёткий тёмный контур силуэта (кадр как в Edgerunners)
      ctx.strokeStyle = outline;
      ctx.fillStyle = outline;
      for (let i = pts.length - 1; i > 0; i--) {
        const p1 = pts[i];
        const p2 = pts[i - 1];
        if (Math.hypot(p1.x - p2.x, p1.y - p2.y) > cs * 2.5) continue;
        const ratio = 1 - i / (pts.length + 2);
        const width = baseWidth * (0.62 + 0.38 * ratio);
        ctx.lineWidth = width + 3;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, headR + 1.5, 0, Math.PI * 2);
      ctx.fill();

      // 2-й проход: плотная неоновая заливка силуэта (зелёный -> циан -> синий)
      ctx.strokeStyle = fill;
      ctx.fillStyle = fill;
      for (let i = pts.length - 1; i > 0; i--) {
        const p1 = pts[i];
        const p2 = pts[i - 1];
        if (Math.hypot(p1.x - p2.x, p1.y - p2.y) > cs * 2.5) continue;
        const ratio = 1 - i / (pts.length + 2);
        const width = baseWidth * (0.62 + 0.38 * ratio);
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, headR, 0, Math.PI * 2);
      ctx.fill();

      // Светящиеся глаза на силуэте головы
      const dx = g.dirX || 0;
      const dy = g.dirY || 0;
      const px = -dy;
      const py = dx;
      const eyeFwd = headR * 0.36;
      const eyeSide = headR * 0.36;
      ctx.fillStyle = 'rgba(220, 255, 245, 0.85)';
      ctx.beginPath();
      ctx.arc(pts[0].x + dx * eyeFwd + px * eyeSide, pts[0].y + dy * eyeFwd + py * eyeSide, Math.max(1.8, cs * 0.085), 0, Math.PI * 2);
      ctx.arc(pts[0].x + dx * eyeFwd - px * eyeSide, pts[0].y + dy * eyeFwd - py * eyeSide, Math.max(1.8, cs * 0.085), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawSandevistanXRayCutscene(pts, dirObj, t, baseW, cs, isBoss) {
    const lx = S.camX - CANVAS_W / 2;
    const ly = S.camY - CANVAS_H / 2;
    const total = pts.length;
    ctx.save();
    if (t >= 0.86) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
      ctx.fillRect(lx, ly, CANVAS_W, CANVAS_H);
      ctx.restore();
      return;
    }

    ctx.fillStyle = `rgba(2, 5, 10, ${clamp(0.45 + t * 0.55, 0, 0.9)})`;
    ctx.fillRect(lx, ly, CANVAS_W, CANVAS_H);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const nerveCol = isBoss ? 'rgba(251, 146, 60, 0.8)' : 'rgba(239, 68, 68, 0.72)';
    const ribLitCol = isBoss ? 'rgba(253, 224, 71, 0.92)' : 'rgba(103, 232, 249, 0.92)';
    const ribDimCol = isBoss ? 'rgba(255, 42, 85, 0.5)' : 'rgba(239, 68, 68, 0.48)';
    const spineCoreCol = isBoss ? '#ff2a55' : '#00f5a0';
    const spineEdgeCol = isBoss ? '#facc15' : '#22d3ee';
    const flareCol = isBoss ? 'rgba(255, 42, 85, 0.85)' : 'rgba(34, 255, 102, 0.85)';

    ctx.strokeStyle = nerveCol;
    for (let i = total - 1; i > 0; i--) {
      const p1 = pts[i];
      const p2 = pts[i - 1];
      if (Math.hypot(p1.x - p2.x, p1.y - p2.y) > cs * 2.5) continue;
      const ratio = 1 - i / (total + 2);
      ctx.lineWidth = baseW * (0.62 + 0.38 * ratio) + 4;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, baseW * 0.58 + 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(8, 12, 22, 0.96)';
    for (let i = total - 1; i > 0; i--) {
      const p1 = pts[i];
      const p2 = pts[i - 1];
      if (Math.hypot(p1.x - p2.x, p1.y - p2.y) > cs * 2.5) continue;
      const ratio = 1 - i / (total + 2);
      ctx.lineWidth = baseW * (0.62 + 0.38 * ratio);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(8, 12, 22, 0.96)';
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, baseW * 0.55, 0, Math.PI * 2);
    ctx.fill();

    const waveFront = (1 - clamp(t / 0.78, 0, 1)) * total;
    ctx.strokeStyle = isBoss ? 'rgba(255, 42, 85, 0.45)' : 'rgba(6, 182, 212, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else {
        const prev = pts[idx - 1];
        if (Math.hypot(p.x - prev.x, p.y - prev.y) <= cs * 2.5) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
      }
    });
    ctx.stroke();

    for (let i = total - 1; i >= 1; i--) {
      const p = pts[i];
      const pPrev = pts[i - 1];
      if (Math.hypot(pPrev.x - p.x, pPrev.y - p.y) > cs * 2.5) continue;
      const ang = Math.atan2(pPrev.y - p.y, pPrev.x - p.x);
      const lit = i >= waveFront;
      const ratio = 1 - i / (total + 2);
      const segW = baseW * (0.62 + 0.38 * ratio);

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);

      const ribSpan = segW * 0.44;
      ctx.strokeStyle = lit ? ribLitCol : ribDimCol;
      ctx.lineWidth = lit ? 2.1 : 1.4;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.quadraticCurveTo(-ribSpan * 0.25, side * ribSpan * 0.95, -ribSpan * 0.85, side * ribSpan * 0.72);
        ctx.stroke();
      });

      const vw = cs * 0.22;
      const vh = cs * 0.17;
      ctx.fillStyle = lit ? '#0f172a' : '#1e293b';
      ctx.strokeStyle = lit ? spineEdgeCol : '#475569';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-vw, -vh * 0.65);
      ctx.lineTo(0, -vh);
      ctx.lineTo(vw, -vh * 0.65);
      ctx.lineTo(vw, vh * 0.65);
      ctx.lineTo(0, vh);
      ctx.lineTo(-vw, vh * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (lit) {
        ctx.fillStyle = spineCoreCol;
        ctx.fillRect(-vw * 0.48, -vh * 0.42, vw * 0.96, vh * 0.84);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-vw * 0.24, -vh * 0.22, vw * 0.48, vh * 0.44);

        ctx.rotate(-ang);
        const flareW = cs * 0.95;
        const grad = ctx.createLinearGradient(-flareW, 0, flareW, 0);
        grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        grad.addColorStop(0.5, flareCol);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-flareW, -1.5, flareW * 2, 3);
      }
      ctx.restore();
    }

    const hd = pts[0];
    const hAng = Math.atan2(dirObj.y, dirObj.x);
    const headLit = waveFront <= 1.5;
    const sr = baseW * 0.52;
    ctx.save();
    ctx.translate(hd.x, hd.y);
    ctx.rotate(hAng);

    ctx.fillStyle = headLit ? (isBoss ? '#fecdd3' : '#e2e8f0') : '#475569';
    ctx.strokeStyle = headLit ? spineEdgeCol : '#ef4444';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sr * 1.05, -sr * 0.28);
    ctx.lineTo(sr * 0.25, -sr * 0.72);
    ctx.lineTo(-sr * 0.75, -sr * 0.56);
    ctx.lineTo(-sr * 0.85, 0);
    ctx.lineTo(-sr * 0.75, sr * 0.56);
    ctx.lineTo(sr * 0.25, sr * 0.72);
    ctx.lineTo(sr * 1.05, sr * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    [-1, 1].forEach((side) => {
      ctx.beginPath();
      ctx.moveTo(sr * 0.92, side * sr * 0.14);
      ctx.lineTo(sr * 1.32, side * sr * 0.22);
      ctx.lineTo(sr * 0.88, side * sr * 0.3);
      ctx.closePath();
      ctx.fill();
    });

    [-1, 1].forEach((side) => {
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.ellipse(sr * 0.18, side * sr * 0.34, sr * 0.22, sr * 0.16, side * 0.25, 0, Math.PI * 2);
      ctx.fill();
      if (headLit) {
        ctx.fillStyle = spineCoreCol;
        ctx.beginPath();
        ctx.arc(sr * 0.2, side * sr * 0.34, sr * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    if (headLit) {
      ctx.rotate(-hAng);
      const flareW = cs * 1.5;
      const grad = ctx.createLinearGradient(-flareW, 0, flareW, 0);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(0.5, flareCol);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(-flareW, -2, flareW * 2, 4);
    }
    ctx.restore();
    ctx.restore();
  }

  function drawArtifactsEffects(now, progress = 1) {
    if (!S.artRun) return;
    const gNow = getGameNow();
    const interpPts = S.snake.length > 0 ? getInterpolatedSnakePts(progress) : [];
    const headPt = interpPts[0];
    const head = S.snake[0];
    const hx = headPt ? headPt.x : head ? (head.x + 0.5) * S.cellSize : CANVAS_W / 2;
    const hy = headPt ? headPt.y : head ? (head.y + 0.5) * S.cellSize : CANVAS_H / 2;
    const cs = S.cellSize;

    // 1. Сандевистан (игрока и ответный Красной змеи) — X-Ray мини-катсцена + вспышка + скоростные линии
    if (isSandevistanIntroActive(gNow) && interpPts.length > 0) {
      const t = clamp(1 - (S.artRun.sandyIntroUntil - gNow) / 460, 0, 1);
      drawSandevistanXRayCutscene(interpPts, S.dir, t, cs * (S.chaosMode ? 0.78 : 0.72), cs, false);
    } else if (isBossSandevistanIntroActive(gNow) && S.snakeBoss && Array.isArray(S.snakeBoss.segments) && S.snakeBoss.segments.length > 0) {
      const t = clamp(1 - (S.snakeBoss.bossSandyIntroUntil - gNow) / 460, 0, 1);
      const bPts = S.snakeBoss.segments.map((s) => ({ x: (s.x + 0.5) * cs, y: (s.y + 0.5) * cs }));
      drawSandevistanXRayCutscene(bPts, S.snakeBoss.dir || { x: 1, y: 0 }, t, cs * 0.85, cs, true);
    } else if (isSandevistanActive(gNow) || (S.snakeBoss && gNow < (S.snakeBoss.bossSandyUntil || 0))) {
      const lx = S.camX - CANVAS_W / 2;
      const ly = S.camY - CANVAS_H / 2;
      ctx.save();
      if (S.artRun.sandyFlashAt && gNow - S.artRun.sandyFlashAt < 200) {
        const ft = 1 - (gNow - S.artRun.sandyFlashAt) / 200;
        ctx.fillStyle = `rgba(34, 255, 102, ${ft * 0.24})`;
        ctx.fillRect(lx, ly, CANVAS_W, CANVAS_H);
      }
      if (S.snakeBoss && S.snakeBoss.bossSandyFlashAt && gNow - S.snakeBoss.bossSandyFlashAt < 220) {
        const bt = 1 - (gNow - S.snakeBoss.bossSandyFlashAt) / 220;
        ctx.fillStyle = `rgba(255, 42, 85, ${bt * 0.26})`;
        ctx.fillRect(lx, ly, CANVAS_W, CANVAS_H);
      }
      const wobble = Math.sin(gNow * 0.025) * 3;
      ctx.fillStyle = isSandevistanActive(gNow) ? 'rgba(34, 255, 102, 0.16)' : 'rgba(255, 42, 85, 0.16)';
      ctx.fillRect(lx, ly, 6 + Math.abs(wobble), CANVAS_H);
      ctx.fillStyle = isSandevistanActive(gNow) ? 'rgba(37, 99, 235, 0.18)' : 'rgba(217, 70, 239, 0.18)';
      ctx.fillRect(lx + CANVAS_W - 6 - Math.abs(wobble), ly, 6 + Math.abs(wobble), CANVAS_H);
      for (let i = 0; i < 8; i++) {
        const sy = ly + ((gNow * 0.42 + i * 97) % CANVAS_H);
        const sx = lx + ((gNow * 1.25 + i * 173) % CANVAS_W);
        ctx.strokeStyle =
          S.snakeBoss && gNow < (S.snakeBoss.bossSandyUntil || 0) && i % 2 === 1
            ? 'rgba(255, 42, 85, 0.28)'
            : i % 2 === 0
              ? 'rgba(34, 255, 102, 0.28)'
              : 'rgba(0, 217, 245, 0.26)';
        ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - (S.dir.x || 1) * 44, sy - (S.dir.y || 0) * 44);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(3, 22, 18, 0.46)';
      ctx.lineWidth = 24;
      ctx.strokeRect(lx, ly, CANVAS_W, CANVAS_H);
      ctx.restore();
    }

    // 2. Feedbacker (ULTRAKILL) — взмах синей кибер-рукой V1 + хитбокс парирования вокруг головы + эффект +PARRY
    if (isParryActive(gNow) && head) {
      const ang = Math.atan2(S.dir.y, S.dir.x);
      const dur = Math.max(120, S.artRun.parrySwingDur || 320);
      const rawT = clamp((gNow - (S.artRun.parrySwingStartAt || gNow)) / dur, 0, 1);
      const swingP = clamp(rawT * 2.1, 0, 1);
      const easeOut = 1 - Math.pow(1 - swingP, 3);
      const fadeOut = rawT > 0.78 ? 1 - (rawT - 0.78) / 0.22 : 1;
      const armSweep = lerp(-1.25, 0.35, easeOut);
      const hitRadius = cs * 1.38;

      ctx.save();
      ctx.translate(hx, hy);
      ctx.globalAlpha = fadeOut;

      // 2a. Хитбокс парирования вокруг головы змейки (360° + вращающаяся техно-рамка)
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, hitRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, hitRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.rotate(gNow * 0.012);
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, hitRadius + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 2b. Дуга взмаха (шлейф удара рукой)
      ctx.rotate(ang);
      if (easeOut > 0.05) {
        const smearGrad = ctx.createRadialGradient(0, 0, cs * 0.4, 0, 0, cs * 1.85);
        smearGrad.addColorStop(0, 'rgba(37, 99, 235, 0)');
        smearGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.48)');
        smearGrad.addColorStop(1, 'rgba(219, 234, 254, 0.72)');
        ctx.fillStyle = smearGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, cs * 1.75, -1.25, armSweep, false);
        ctx.closePath();
        ctx.fill();
      }

      // 2c. Аутентичная синяя рука V1 Feedbacker (ULTRAKILL) с сочленёнными пальцами и красными кабелями
      ctx.save();
      ctx.rotate(armSweep);
      const ext = lerp(cs * 0.12, cs * 0.48, easeOut);

      // Тёмный механический плечевой узел
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cs * 0.04, -cs * 0.19, ext + cs * 0.28, cs * 0.38, 3);
      ctx.fill();
      ctx.stroke();

      // Двойные красные гидравлические кабели вдоль локтя
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cs * 0.08, -cs * 0.18);
      ctx.quadraticCurveTo(ext * 0.5 + cs * 0.18, -cs * 0.36, ext + cs * 0.36, -cs * 0.16);
      ctx.stroke();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cs * 0.08, -cs * 0.18);
      ctx.quadraticCurveTo(ext * 0.5 + cs * 0.18, -cs * 0.36, ext + cs * 0.36, -cs * 0.16);
      ctx.moveTo(cs * 0.12, cs * 0.18);
      ctx.quadraticCurveTo(ext * 0.5 + cs * 0.18, cs * 0.32, ext + cs * 0.36, cs * 0.15);
      ctx.stroke();

      // Угловатое синее предплечье V1 (основной щиток + верхний блик + тёмная тень)
      const faX = ext + cs * 0.24;
      ctx.fillStyle = '#1d4ed8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(faX, -cs * 0.24);
      ctx.lineTo(faX + cs * 0.62, -cs * 0.28);
      ctx.lineTo(faX + cs * 0.72, -cs * 0.14);
      ctx.lineTo(faX + cs * 0.72, cs * 0.14);
      ctx.lineTo(faX + cs * 0.62, cs * 0.28);
      ctx.lineTo(faX, cs * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Верхний скос брони (светло-синий) и жёлтая полоса V1
      ctx.fillStyle = '#60a5fa';
      ctx.beginPath();
      ctx.moveTo(faX + cs * 0.04, -cs * 0.21);
      ctx.lineTo(faX + cs * 0.58, -cs * 0.24);
      ctx.lineTo(faX + cs * 0.52, -cs * 0.08);
      ctx.lineTo(faX + cs * 0.04, -cs * 0.08);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#facc15';
      ctx.fillRect(faX + cs * 0.1, cs * 0.08, cs * 0.34, cs * 0.08);

      // Механическое запястье
      const wrX = faX + cs * 0.7;
      ctx.fillStyle = '#334155';
      ctx.fillRect(wrX, -cs * 0.17, cs * 0.14, cs * 0.34);

      // Кисть и сочленённые роботизированные пальцы (кулак Feedbacker)
      const hdX = wrX + cs * 0.12;
      // Ладонь / кастет
      ctx.fillStyle = '#2563eb';
      ctx.strokeStyle = '#dbeafe';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(hdX, -cs * 0.25, cs * 0.28, cs * 0.5, 3);
      ctx.fill();
      ctx.stroke();

      // Большой палец (выведен внутрь)
      ctx.fillStyle = '#1e40af';
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(hdX + cs * 0.04, cs * 0.2, cs * 0.24, cs * 0.14, 2);
      ctx.fill();
      ctx.stroke();

      // 4 сегментированных роботизированных пальца
      for (let fi = 0; fi < 4; fi++) {
        const fy = -cs * 0.21 + fi * (cs * 0.11);
        ctx.fillStyle = fi % 2 === 0 ? '#3b82f6' : '#2563eb';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(hdX + cs * 0.24, fy, cs * 0.2, cs * 0.095, 2);
        ctx.fill();
        ctx.stroke();
        // Сустав пальца
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(hdX + cs * 0.31, fy + cs * 0.015, cs * 0.04, cs * 0.065);
      }

      // Яркий ударный блик на костяшках
      ctx.fillStyle = 'rgba(125, 211, 252, 0.9)';
      ctx.beginPath();
      ctx.arc(hdX + cs * 0.36, 0, cs * 0.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      ctx.restore();
    }

    if (S.artRun.parryFlashAt && now >= S.artRun.parryFlashAt && now - S.artRun.parryFlashAt < 420 && S.artRun.parryFlashPt) {
      const pt = S.artRun.parryFlashPt;
      const t = clamp((now - S.artRun.parryFlashAt) / 420, 0, 1);
      const r = 24 + t * 105;
      ctx.save();
      ctx.translate(pt.x, pt.y);

      // Двойная ударная волна (золото + циан)
      ctx.globalAlpha = clamp(1 - t, 0, 1);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(1.5, 6 * (1 - t));
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, r * 0.95), 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(1, 3.5 * (1 - t));
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, r * 0.68), 0, Math.PI * 2);
      ctx.stroke();

      // Резкие радиальные лучи удара ULTRAKILL
      if (t < 0.72) {
        const rayAlpha = 1 - t / 0.72;
        ctx.save();
        ctx.globalAlpha = rayAlpha;
        ctx.rotate((S.artRun.parryFlashAngle || 0) + 0.2);
        // 8-лучевая звезда вспышки
        for (let i = 0; i < 8; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 4);
          const len = i % 2 === 0 ? r * 1.55 : r * 0.88;
          ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#7dd3fc';
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.11);
          ctx.lineTo(len, 0);
          ctx.lineTo(0, r * 0.11);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        // Белое ядро взрыва парирования
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(4, rayAlpha * 28), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Всплывающий стиль-текст "+PARRY" как в ULTRAKILL
      const textY = -20 - t * 34;
      ctx.globalAlpha = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
      ctx.font = '900 18px monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText('+PARRY', 0, textY);
      ctx.fillStyle = '#fef08a';
      ctx.fillText('+PARRY', 0, textY);

      ctx.restore();
    }

    // 3. Кислотно-зелёный булькающий портал Рика (Rick & Morty)
    if (S.artRun.rickPortal) {
      const rp = S.artRun.rickPortal;
      const wobble = 1 + Math.sin(gNow * 0.012) * 0.05;
      ctx.save();
      ctx.translate(rp.x, rp.y);
      // Тёмно-зелёный неровный обод
      ctx.rotate(gNow * 0.0045);
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.ellipse(0, 0, rp.w * 0.54 * wobble, rp.w * 0.45 / wobble, 0, 0, Math.PI * 2);
      ctx.fill();
      // Спиральные слои лайма и неона
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(0, 0, rp.w * 0.45, rp.w * 0.37, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(-gNow * 0.008);
      ctx.strokeStyle = '#bbf7d0';
      ctx.lineWidth = 3.5;
      for (let arm = 0; arm < 3; arm++) {
        ctx.save();
        ctx.rotate((arm * Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.arc(rp.w * 0.12, 0, rp.w * 0.18, 0.2, 2.2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.ellipse(0, 0, rp.w * 0.26, rp.w * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ecfdf5';
      ctx.beginPath();
      ctx.arc(0, 0, rp.w * 0.11, 0, Math.PI * 2);
      ctx.fill();
      // Капли слизи по краю
      ctx.fillStyle = '#4ade80';
      for (let b = 0; b < 6; b++) {
        const ba = gNow * 0.002 + (b * Math.PI * 2) / 6;
        const br = rp.w * (0.48 + Math.sin(gNow * 0.01 + b) * 0.08);
        ctx.beginPath();
        ctx.arc(Math.cos(ba) * br, Math.sin(ba) * br * 0.85, 3.2 + (b % 2) * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Колба Рика на арене (подбор x4 порталов)
    if (S.artRun.rickFlaskDrop) {
      const rf = S.artRun.rickFlaskDrop;
      const pulse = Math.sin(gNow * 0.01) * 2.5;
      ctx.save();
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.arc(rf.x, rf.y, 12 + pulse * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(rf.x, rf.y, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(rf.x - 4, rf.y - 13, 8, 5);
      ctx.fillStyle = '#dcfce7';
      ctx.beginPath();
      ctx.arc(rf.x - 3, rf.y - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Чёрный кейс Сыворотки V (1/100 на Арене 2)
    if (S.artRun.briefcase) {
      const bc = S.artRun.briefcase;
      const glow = 0.5 + 0.5 * Math.sin(gNow * 0.008);
      ctx.save();
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = glow > 0.5 ? '#38bdf8' : '#7dd3fc';
      ctx.lineWidth = 2.4;
      ctx.fillRect(bc.x - 13, bc.y - 9, 26, 18);
      ctx.strokeRect(bc.x - 13, bc.y - 9, 26, 18);
      ctx.strokeRect(bc.x - 5, bc.y - 13, 10, 4);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('V', bc.x, bc.y + 4);
      ctx.restore();
    }

    // 5b. Золотой метеорит и Загадочный материал (для крафта Стрелы Стенда)
    if (S.artRun.goldenMeteor) {
      const gm = S.artRun.goldenMeteor;
      if (!gm.landed) {
        const p = clamp((gNow - gm.startAt) / gm.fallMs, 0, 1);
        const mx = gm.tx - (1 - p) * 160;
        const my = gm.ty - (1 - p) * 260;
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(gm.tx, gm.ty, 18 + (1 - p) * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(mx, my, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(mx - 3, my - 3, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const bob = Math.sin(gNow * 0.008) * 3;
        ctx.save();
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gm.tx, gm.ty - 11 + bob);
        ctx.lineTo(gm.tx + 10, gm.ty + bob);
        ctx.lineTo(gm.tx, gm.ty + 11 + bob);
        ctx.lineTo(gm.tx - 10, gm.ty + bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(gm.tx, gm.ty + bob, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 6. Бессмертная Улитка
    if (S.artRun.snail && S.artifacts.snailActive) {
      const sn = S.artRun.snail;
      const bob = Math.sin(gNow * 0.008) * 1.2;
      ctx.save();
      if (SPRITES && SPRITES.snail && SPRITES.snail.complete && SPRITES.snail.naturalWidth > 0) {
        const w = 36;
        const h = Math.round((SPRITES.snail.naturalHeight / SPRITES.snail.naturalWidth) * w) || 15;
        ctx.save();
        ctx.translate(sn.x, sn.y + bob);
        if (hx < sn.x) ctx.scale(-1, 1);
        ctx.shadowColor = 'rgba(239, 68, 68, 0.55)';
        ctx.shadowBlur = 6;
        ctx.drawImage(SPRITES.snail, -w / 2, -h / 2, w, h);
        ctx.restore();
      } else {
        ctx.fillStyle = '#eab308';
        ctx.beginPath();
        ctx.arc(sn.x, sn.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(sn.x + 2, sn.y - 2, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.strokeText('ДОЛГ', sn.x, sn.y - 13);
      ctx.fillText('ДОЛГ', sn.x, sn.y - 13);
      ctx.restore();
    }

    // 7. Флажки Сапёра
    S.artRun.sapperFlags.forEach((fl) => {
      const fx = (fl.x + 0.5) * cs;
      const fy = (fl.y + 0.5) * cs;
      ctx.save();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx - 3, fy + 6);
      ctx.lineTo(fx - 3, fy - 7);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(fx - 3, fy - 7);
      ctx.lineTo(fx + 7, fy - 3);
      ctx.lineTo(fx - 3, fy + 1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // 7b. Детализированная лопатка сапёра рядом с головой при экипировке
    if (head && hasArtifactEquipped('sapper_shovel')) {
      const bob = Math.sin(gNow * 0.008) * 2;
      ctx.save();
      ctx.translate(hx - S.dir.y * cs * 0.72, hy + S.dir.x * cs * 0.72 + bob);
      ctx.rotate(-0.45);
      // Рукоятка и D-ручка
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 1);
      ctx.stroke();
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.strokeRect(-3, -13, 6, 3.5);
      // Стальной штык лопатки
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, 1);
      ctx.lineTo(5, 1);
      ctx.lineTo(4.5, 8);
      ctx.lineTo(0, 12);
      ctx.lineTo(-4.5, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Блик на металле
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-3, 2.5, 2, 5);
      ctx.restore();
    }

    // 8. Каменная кожа (The Boys) — гранёные базальтовые пластины на сегментах змейки
    if (S.artRun.superpower === 'stone_skin' && S.artRun.stoneArmor > 0 && S.artRun.stoneArmorActive) {
      ctx.save();
      interpPts.forEach((pt, i) => {
        const r = cs * (i === 0 ? 0.44 : 0.38);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate((i % 2 === 0 ? 1 : -1) * 0.14);
        ctx.fillStyle = i % 2 === 0 ? '#64748b' : '#475569';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-r, -r, r * 2, r * 2, 5);
        ctx.fill();
        ctx.stroke();
        // Светлая фаска и трещинка камня
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-r + 3, -r + 3, r * 1.15, r * 0.45);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.3, -r * 0.2);
        ctx.lineTo(0, r * 0.15);
        ctx.lineTo(r * 0.45, -r * 0.1);
        ctx.stroke();
        ctx.restore();
      });
      if (head) {
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.strokeText(`🪨${S.artRun.stoneArmor}`, hx, hy - cs * 0.78);
        ctx.fillText(`🪨${S.artRun.stoneArmor}`, hx, hy - cs * 0.78);
      }
      ctx.restore();
    }

    // 8b. Прозрачность (Невидимость) — мерцающий призрачный контур по интерполированной змейке
    if (isInvisActive(gNow) && head) {
      ctx.save();
      const pulse = 0.45 + 0.35 * Math.sin(gNow * 0.018);
      ctx.strokeStyle = `rgba(186, 230, 253, ${pulse})`;
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse * 0.25})`;
      ctx.lineWidth = 2.2;
      interpPts.forEach((pt, i) => {
        const rad = cs * (i === 0 ? 0.48 : 0.36);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();
    }

    // 8c. Рывки (Суперскорость) — шкала перенапряжения и молнии скорости
    if (S.artRun.superpower === 'dashes' && (S.artRun.dashStress > 0 || gNow < (S.artRun.dashBurstUntil || 0)) && head) {
      ctx.save();
      const pct = clamp(S.artRun.dashStress / 100, 0, 1);
      const barCol = pct >= 0.7 ? '#ef4444' : pct >= 0.4 ? '#facc15' : '#38bdf8';
      const bw = cs * 1.1;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(hx - bw / 2, hy - cs * 0.82, bw, 5);
      ctx.fillStyle = barCol;
      ctx.fillRect(hx - bw / 2, hy - cs * 0.82, bw * pct, 5);
      if (gNow < (S.artRun.dashBurstUntil || 0)) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 2;
        interpPts.forEach((pt, i) => {
          if (i % 2 !== 0) return;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, cs * 0.42, 0, Math.PI * 2);
          ctx.stroke();
        });
      }
      ctx.restore();
    }

    // 9. Лазерные глаза (Homelander) — ДВА параллельных луча с ПЛАВНЫМ поворотом, точкой попадания и клэшем!
    if (gNow < S.artRun.laserUntil && head) {
      const ang = typeof S.artRun.laserAngle === 'number' ? S.artRun.laserAngle : Math.atan2(S.dir.y, S.dir.x);
      const lxD = Math.cos(ang);
      const lyD = Math.sin(ang);
      const px = -lyD * (cs * 0.2);
      const py = lxD * (cs * 0.2);
      const hitPt = S.artRun.laserHitPt;
      const len = hitPt ? Math.min(560, Math.hypot(hitPt.x - hx, hitPt.y - hy)) : 560;
      const ex = hx + lxD * len;
      const ey = hy + lyD * len;
      ctx.save();
      ctx.lineCap = 'round';
      // Внешнее ало-оранжевое свечение
      ctx.strokeStyle = 'rgba(255, 59, 48, 0.45)';
      ctx.lineWidth = 15;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(hx + px * side, hy + py * side);
        ctx.lineTo(ex + px * side, ey + py * side);
        ctx.stroke();
      });
      // Насыщенный красный корпус луча
      ctx.strokeStyle = '#ff2d20';
      ctx.lineWidth = 6.8;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(hx + px * side, hy + py * side);
        ctx.lineTo(ex + px * side, ey + py * side);
        ctx.stroke();
      });
      // Ослепительно белое ядро
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(hx + px * side, hy + py * side);
        ctx.lineTo(ex + px * side, ey + py * side);
        ctx.stroke();
      });
      // Встречный луч Красной змеи на фазе 2+ и сфера клэша
      const clash = S.artRun.laserClashPt;
      if (clash) {
        ctx.strokeStyle = 'rgba(255, 59, 48, 0.55)';
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.moveTo(clash.bx, clash.by);
        ctx.lineTo(clash.x, clash.y);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        const cr = 14 + Math.sin(gNow * 0.08) * 4;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(clash.x, clash.y, cr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(clash.x, clash.y, cr * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (hitPt) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(ex, ey, 7 + Math.sin(gNow * 0.06) * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Горящие глаза
      ctx.fillStyle = '#fef08a';
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.arc(hx + px * side, hy + py * side, 4.8, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    // 9b. Инъекция Сыворотки V (голубая энергетическая волна по телу) и Передоз/Смерть от Сыворотки V
    if (S.artRun.vInjectAt && gNow - S.artRun.vInjectAt < 900) {
      const vt = (gNow - S.artRun.vInjectAt) / 900;
      ctx.save();
      ctx.globalAlpha = 1 - vt;
      interpPts.forEach((pt, i) => {
        ctx.strokeStyle = i % 2 === 0 ? '#38bdf8' : '#bae6fd';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, cs * (0.4 + vt * 0.45), 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    }
    if (S.artRun.vOverdoseAt && gNow - S.artRun.vOverdoseAt < 1100) {
      const ot = (gNow - S.artRun.vOverdoseAt) / 1100;
      const lx = S.camX - CANVAS_W / 2;
      const ly = S.camY - CANVAS_H / 2;
      ctx.save();
      ctx.globalAlpha = 1 - ot;
      // Токсичные сине-багровые вены по краям экрана
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        const vx = lx + (i % 2 === 0 ? 0 : CANVAS_W);
        const vy = ly + ((i + 0.5) / 6) * CANVAS_H;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx + (i % 2 === 0 ? 1 : -1) * (60 + ot * 90), vy + (Math.random() - 0.5) * 45);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 18 * (1 - ot);
      ctx.strokeRect(lx, ly, CANVAS_W, CANVAS_H);
      ctx.restore();
    }

    // 10. Ударная волна (Sonic Scream) — 3 концентрические дуги сжатого воздуха
    if (S.artRun.sonicWave && gNow < S.artRun.sonicWave.until) {
      const t = clamp((gNow - S.artRun.sonicWave.startAt) / 380, 0, 1);
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const rr = 18 + t * (160 - i * 26);
        ctx.strokeStyle = `rgba(226, 232, 240, ${(1 - t) * (1 - i * 0.22)})`;
        ctx.lineWidth = 5 - i * 1.2;
        ctx.beginPath();
        ctx.arc(S.artRun.sonicWave.x, S.artRun.sonicWave.y, rr, S.artRun.sonicWave.angle - 0.78, S.artRun.sonicWave.angle + 0.78);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 11. ЭМИ-импульс — кольцо + ветвящиеся дуги электричества
    if (S.artRun.empRing && gNow < S.artRun.empRing.until) {
      const t = clamp((gNow - S.artRun.empRing.startAt) / 420, 0, 1);
      const r = 18 + t * 185;
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${1 - t})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(S.artRun.empRing.x, S.artRun.empRing.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(224, 242, 254, ${1 - t})`;
      ctx.lineWidth = 2;
      for (let a = 0; a < 6; a++) {
        const ang = (a * Math.PI * 2) / 6 + gNow * 0.02;
        ctx.beginPath();
        ctx.moveTo(S.artRun.empRing.x, S.artRun.empRing.y);
        ctx.lineTo(S.artRun.empRing.x + Math.cos(ang + 0.14) * r * 0.55, S.artRun.empRing.y + Math.sin(ang + 0.14) * r * 0.55);
        ctx.lineTo(S.artRun.empRing.x + Math.cos(ang) * r, S.artRun.empRing.y + Math.sin(ang) * r);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 12. The World (JoJo) — пузырь-волна инверсии, тёмная виньетка, циферблат + обратная волна разморозки за 1 с
    if (isTheWorldActive(gNow)) {
      const lx = S.camX - CANVAS_W / 2;
      const ly = S.camY - CANVAS_H / 2;
      const elapsed = gNow - (S.artRun.theWorldWaveAt || gNow);
      const rem = S.artRun.theWorldUntil - gNow;
      ctx.save();
      if (elapsed < 460) {
        const p = elapsed / 460;
        ctx.globalCompositeOperation = 'difference';
        ctx.fillStyle = '#d8b4fe';
        ctx.beginPath();
        ctx.arc(hx, hy, p * CANVAS_W * 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      } else if (rem < 1000) {
        // Обратная волна разморозки за 1 с до конца
        const rp = clamp(rem / 1000, 0, 1);
        ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - rp) * 0.75})`;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(hx, hy, rp * CANVAS_W * 0.85, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(46, 16, 101, 0.24)';
      ctx.fillRect(lx, ly, CANVAS_W, CANVAS_H);
      // Вращающееся кольцо-циферблат
      ctx.translate(S.camX, S.camY);
      ctx.rotate(gNow * 0.0005);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.3)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(CANVAS_W, CANVAS_H) * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        const rr = Math.min(CANVAS_W, CANVAS_H) * 0.38;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (rr - 10), Math.sin(a) * (rr - 10));
        ctx.lineTo(Math.cos(a) * (rr + 6), Math.sin(a) * (rr + 6));
        ctx.stroke();
      }
      ctx.restore();
    }

    // 12b. Star Platinum — фиолетово-золотая аура готовности + быстрые полупрозрачные кадры удара руки
    if (S.artRun.stand === 'star_platinum' && S.artRun.starPlatCharges > 0 && head) {
      ctx.save();
      const auraR = cs * (0.72 + Math.sin(gNow * 0.012) * 0.08);
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(hx, hy, auraR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (S.artRun.starPlatFlashAt && now - S.artRun.starPlatFlashAt < 340 && head) {
      const t = (now - S.artRun.starPlatFlashAt) / 340;
      const ang = Math.atan2(S.dir.y, S.dir.x);
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(ang);
      for (let k = 0; k < 3; k++) {
        const kt = clamp(t - k * 0.08, 0, 1);
        ctx.save();
        ctx.globalAlpha = (1 - t) * (1 - k * 0.28);
        const dist = cs * (0.5 + kt * 1.4 - k * 0.22);
        const lat = (k - 1) * cs * 0.24;
        ctx.fillStyle = k === 0 ? '#a855f7' : '#c084fc';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(dist - cs * 0.35, lat - cs * 0.22, cs * 0.72, cs * 0.44, 6);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 12c. GER (Return to Zero) — золотые/радужные кольца отката + красная полоса отмены + осколки реальности
    if (S.artRun.gerWaveAt && now - S.artRun.gerWaveAt < 750) {
      const t = (now - S.artRun.gerWaveAt) / 750;
      const lx = S.camX - CANVAS_W / 2;
      const ly = S.camY - CANVAS_H / 2;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      // Красная полоса отмены Return to Zero
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = Math.max(2, 10 * (1 - t));
      ctx.beginPath();
      ctx.moveTo(lx, ly + CANVAS_H * 0.85);
      ctx.lineTo(lx + CANVAS_W, ly + CANVAS_H * 0.15);
      ctx.stroke();
      // Золотые и радужные кольца отката
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 6 * (1 - t);
      ctx.beginPath();
      ctx.arc(hx, hy, 22 + t * 250, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * (1 - t);
      ctx.beginPath();
      ctx.arc(hx, hy, 12 + t * 185, 0, Math.PI * 2);
      ctx.stroke();
      // Осколки реальности
      for (let s = 0; s < 8; s++) {
        const sa = (s * Math.PI * 2) / 8 + t * 0.5;
        const sr = 35 + t * 170;
        const sx = hx + Math.cos(sa) * sr;
        const sy = hy + Math.sin(sa) * sr;
        ctx.fillStyle = s % 2 === 0 ? '#fde047' : '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 7);
        ctx.lineTo(sx + 6, sy + 5);
        ctx.lineTo(sx - 6, sy + 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 13. King Crimson (Epitaph) — малиновая аура, рваный глитч + линии прогноза траекторий с точками!
    if (gNow < S.artRun.kingCrimsonUntil) {
      const lx = S.camX - CANVAS_W / 2;
      const ly = S.camY - CANVAS_H / 2;
      ctx.save();
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.72)';
      ctx.lineWidth = 5;
      ctx.strokeRect(lx + 2, ly + 2, CANVAS_W - 4, CANVAS_H - 4);
      if (Math.random() < 0.35) {
        ctx.fillStyle = 'rgba(225, 29, 72, 0.16)';
        ctx.fillRect(lx, ly + Math.random() * CANVAS_H, CANVAS_W, 8 + Math.random() * 14);
      }
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2.2;
      const drawVelProj = (arr, col) => {
        if (!Array.isArray(arr)) return;
        arr.forEach((p) => {
          if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') return;
          const ex = p.x + (p.vx || 0) * 0.75;
          const ey = p.y + (p.vy || 0) * 0.75;
          ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
          ctx.fill();
        });
      };
      if (S.timeStop && Array.isArray(S.timeStop.knives)) drawVelProj(S.timeStop.knives, 'rgba(244, 63, 94, 0.88)');
      if (S.twinsEvent) {
        drawVelProj(S.twinsEvent.fireballs, 'rgba(74, 222, 128, 0.85)');
        drawVelProj(S.twinsEvent.bolts, 'rgba(248, 113, 113, 0.85)');
      }
      if (S.redGauntlet2) drawVelProj(S.redGauntlet2.ricochets, 'rgba(192, 132, 252, 0.88)');
      if (S.redGauntlet3) drawVelProj(S.redGauntlet3.ricochets, 'rgba(248, 113, 113, 0.88)');
      if (S.redGauntlet4) {
        drawVelProj(S.redGauntlet4.stars, 'rgba(250, 204, 21, 0.88)');
        drawVelProj(S.redGauntlet4.shards, 'rgba(255, 255, 255, 0.88)');
      }
      if (S.randomEffect && S.randomEffect.kind === 'pinball') drawVelProj(S.randomEffect.balls, 'rgba(56, 189, 248, 0.88)');
      // Прогноз метеоритов (Бедствие, Зелёный катаклизм, Красная арена 1 и 3)
      const drawMeteorsPred = (arr) => {
        if (!Array.isArray(arr)) return;
        arr.forEach((m) => {
          if (m.impacted) return;
          const mx = (m.tx + 0.5) * cs;
          const my = (m.ty + 0.5) * cs;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
          ctx.beginPath();
          ctx.moveTo(mx - 65, my - 190);
          ctx.lineTo(mx, my);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.9)';
          ctx.beginPath();
          ctx.arc(mx, my, cs * 1.35, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(mx, my, 3.5, 0, Math.PI * 2);
          ctx.fill();
        });
      };
      if (S.disaster) drawMeteorsPred(S.disaster.meteors);
      if (S.greenEvent) drawMeteorsPred(S.greenEvent.meteors);
      if (S.redGauntlet) drawMeteorsPred(S.redGauntlet.meteors);
      if (S.redGauntlet3) drawMeteorsPred(S.redGauntlet3.meteors);

      // Прогноз молний (Зелёный катаклизм, Красная арена 1 и 3, Бедствие)
      const drawLightningPred = (arr) => {
        if (!Array.isArray(arr)) return;
        arr.forEach((w) => {
          if (w.struck || !Array.isArray(w.cells)) return;
          w.cells.forEach((c) => {
            const cx = (c.x + 0.5) * cs;
            const cy = (c.y + 0.5) * cs;
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
            ctx.beginPath();
            ctx.moveTo(cx, ly);
            ctx.lineTo(cx, cy);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.strokeRect(c.x * cs + 2, c.y * cs + 2, cs - 4, cs - 4);
          });
        });
      };
      if (S.greenEvent) drawLightningPred(S.greenEvent.stormStrikes);
      if (S.redGauntlet) drawLightningPred(S.redGauntlet.lightnings);
      if (S.redGauntlet3) drawLightningPred(S.redGauntlet3.lightnings);
      if (S.disaster && Array.isArray(S.disaster.cells) && S.disaster.wavePhase === 'warn') {
        S.disaster.cells.forEach((c) => {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.strokeRect(c.x * cs + 2, c.y * cs + 2, cs - 4, cs - 4);
        });
      }

      // Прогноз Гастер-бластеров (Санс и Арена 2)
      const drawBlasterPred = (arr) => {
        if (!Array.isArray(arr)) return;
        arr.forEach((b) => {
          if (b.fired) return;
          const bx2 = b.x + Math.cos(b.angle) * 900;
          const by2 = b.y + Math.sin(b.angle) * 900;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(bx2, by2);
          ctx.stroke();
        });
      };
      if (S.sansEvent) drawBlasterPred(S.sansEvent.blasters);
      if (S.redGauntlet2) drawBlasterPred(S.redGauntlet2.blasters);

      // Прогноз рывков Глаза Ктулху, Близнецов, Миноса и разрезов Рыцаря
      if (S.eyeEvent && (S.eyeEvent.vx || S.eyeEvent.vy)) {
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.9)';
        ctx.beginPath();
        ctx.moveTo(S.eyeEvent.x, S.eyeEvent.y);
        ctx.lineTo(S.eyeEvent.x + (S.eyeEvent.vx || 0) * 0.65, S.eyeEvent.y + (S.eyeEvent.vy || 0) * 0.65);
        ctx.stroke();
      }
      if (S.twinsEvent) {
        [S.twinsEvent.spaz, S.twinsEvent.ret].forEach((tw) => {
          if (tw && (tw.vx || tw.vy)) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.beginPath();
            ctx.moveTo(tw.x, tw.y);
            ctx.lineTo(tw.x + (tw.vx || 0) * 0.65, tw.y + (tw.vy || 0) * 0.65);
            ctx.stroke();
          }
        });
      }
      if (S.minosEvent && S.minosEvent.dashing && typeof S.minosEvent.tx === 'number') {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.beginPath();
        ctx.moveTo(S.minosEvent.x, S.minosEvent.y);
        ctx.lineTo(S.minosEvent.tx, S.minosEvent.ty);
        ctx.stroke();
      }
      if (S.redGauntlet4 && Array.isArray(S.redGauntlet4.slashes)) {
        S.redGauntlet4.slashes.forEach((sl) => {
          if (sl.slashed) return;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.beginPath();
          ctx.moveTo(sl.x1, sl.y1);
          ctx.lineTo(sl.x2, sl.y2);
          ctx.stroke();
        });
      }
      // Прогноз гастер-бластеров
      if (S.sansEvent && Array.isArray(S.sansEvent.blasters)) {
        S.sansEvent.blasters.forEach((b) => {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.82)';
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(b.x + Math.cos(b.angle || 0) * 700, b.y + Math.sin(b.angle || 0) * 700);
          ctx.stroke();
        });
      }
      ctx.restore();
    }

    // 14. Несуществующие атаки-галлюцинации киберпсихоза (0 урона, но выглядят как реальные угрозы!)
    if (S.artRun.hallucinations && S.artRun.hallucinations.length > 0) {
      const lx = S.camX - CANVAS_W / 2;
      const ly = S.camY - CANVAS_H / 2;
      S.artRun.hallucinations.forEach((h) => {
        const el = gNow - h.startAt;
        const isWarn = el < h.warnMs;
        const fade = clamp((h.until - gNow) / 220, 0, 1);
        const flicker = Math.random() < 0.14 ? 0.35 : 1;
        ctx.save();
        ctx.globalAlpha = fade * flicker * 0.88;

        if (h.kind === 'gaster_blaster') {
          const ex = h.x + Math.cos(h.angle) * 850;
          const ey = h.y + Math.sin(h.angle) * 850;
          if (isWarn) {
            ctx.strokeStyle = 'rgba(255, 45, 85, 0.72)';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([7, 6]);
            ctx.beginPath();
            ctx.moveTo(h.x, h.y);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.setLineDash([]);
          } else {
            ctx.strokeStyle = 'rgba(0, 229, 255, 0.85)';
            ctx.lineWidth = cs * 0.95;
            ctx.beginPath();
            ctx.moveTo(h.x, h.y);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = cs * 0.38;
            ctx.stroke();
          }
          ctx.translate(h.x, h.y);
          ctx.rotate(h.angle);
          ctx.fillStyle = isWarn ? '#e2e8f0' : '#ffffff';
          ctx.strokeStyle = isWarn ? '#ff2d55' : '#00e5ff';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (h.kind === 'laser_sweep') {
          if (isWarn) {
            ctx.strokeStyle = 'rgba(255, 59, 48, 0.78)';
            ctx.lineWidth = 3;
            ctx.setLineDash([8, 5]);
            ctx.beginPath();
            ctx.moveTo(h.x, h.y);
            ctx.lineTo(h.x2, h.y2);
            ctx.stroke();
          } else {
            ctx.strokeStyle = '#ff2d55';
            ctx.lineWidth = 13;
            ctx.beginPath();
            ctx.moveTo(h.x, h.y);
            ctx.lineTo(h.x2, h.y2);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3.5;
            ctx.stroke();
          }
        } else if (h.kind === 'meteor') {
          const wt = clamp(el / h.warnMs, 0, 1);
          if (isWarn) {
            ctx.strokeStyle = '#ff5722';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(h.x, h.y, 28, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = 'rgba(255, 87, 34, 0.22)';
            ctx.beginPath();
            ctx.arc(h.x, h.y, 28 * wt, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const bt = clamp((el - h.warnMs) / h.activeMs, 0, 1);
            ctx.fillStyle = 'rgba(255, 87, 34, 0.7)';
            ctx.beginPath();
            ctx.arc(h.x, h.y, 24 + bt * 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffd60a';
            ctx.lineWidth = 3;
            ctx.stroke();
          }
        } else if (h.kind === 'lightning') {
          if (isWarn) {
            ctx.fillStyle = 'rgba(0, 229, 255, 0.28)';
            ctx.strokeStyle = '#00e5ff';
            ctx.lineWidth = 2;
            ctx.fillRect(h.x - cs * 0.6, h.y - cs * 0.6, cs * 1.2, cs * 1.2);
            ctx.strokeRect(h.x - cs * 0.6, h.y - cs * 0.6, cs * 1.2, cs * 1.2);
          } else {
            ctx.strokeStyle = '#00e5ff';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(h.x, ly);
            ctx.lineTo(h.x + (Math.random() - 0.5) * 44, (ly + h.y) * 0.5);
            ctx.lineTo(h.x, h.y);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        } else if (h.kind === 'bone_wave') {
          const wt = isWarn ? 0 : clamp((el - h.warnMs) / h.activeMs, 0, 1);
          const pos = h.dir > 0 ? wt : 1 - wt;
          if (h.horiz) {
            const bx = lx + pos * CANVAS_W;
            ctx.fillStyle = isWarn ? 'rgba(0, 199, 255, 0.48)' : '#e2e8f0';
            ctx.fillRect(bx - (isWarn ? 2 : 5), ly, isWarn ? 4 : 10, CANVAS_H);
          } else {
            const by = ly + pos * CANVAS_H;
            ctx.fillStyle = isWarn ? 'rgba(0, 199, 255, 0.48)' : '#e2e8f0';
            ctx.fillRect(lx, by - (isWarn ? 2 : 5), CANVAS_W, isWarn ? 4 : 10);
          }
        } else if (h.kind === 'fake_snake') {
          const prog = clamp(el / (h.warnMs + h.activeMs), 0, 1);
          const sx = lerp(h.x, h.x2, prog);
          const sy = lerp(h.y, h.y2, prog);
          const ang = Math.atan2(h.y2 - h.y, h.x2 - h.x);
          ctx.strokeStyle = Math.random() < 0.5 ? '#ef4444' : '#22ff66';
          ctx.lineWidth = cs * 0.72;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - Math.cos(ang) * cs * 4.5, sy - Math.sin(ang) * cs * 4.5);
          ctx.stroke();
        } else {
          // fake_mine
          const pulse = 0.5 + 0.5 * Math.sin(gNow * 0.035);
          ctx.fillStyle = `rgba(255, 45, 85, ${0.4 + pulse * 0.45})`;
          ctx.beginPath();
          ctx.arc(h.x, h.y, 12 + pulse * 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffd60a';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();
      });
    }
  }

  // Пост-обработка киберпсихоза (поверх всего кадра в экранных координатах)
  function drawCyberpsychosisPostProcess(now) {
    if (!S.artRun || S.artRun.psychLevel <= 0 || S.state !== 'playing' || S.isPaused) {
      if (canvas && canvas.style.filter) canvas.style.filter = '';
      return;
    }
    const gNow = getGameNow();
    const lvl = S.artRun.psychLevel;
    const isBurst = gNow < (S.artRun.psychBurstUntil || 0);
    const intensity = clamp((lvl - 1) * 0.28 + (isBurst ? 0.32 : 0), 0.1, 1.0);

    // CSS пост-обработка во время тяжёлых глитч-всплесков
    if (canvas) {
      if (isBurst && lvl >= 3) {
        const hue = Math.round((Math.random() - 0.5) * Math.min(90, lvl * 22));
        const sat = (1.15 + lvl * 0.2).toFixed(2);
        const con = (1.1 + lvl * 0.12).toFixed(2);
        canvas.style.filter = `contrast(${con}) saturate(${sat}) hue-rotate(${hue}deg)`;
      } else if (lvl >= 4) {
        canvas.style.filter = 'contrast(1.12) saturate(1.28)';
      } else if (canvas.style.filter) {
        canvas.style.filter = '';
      }
    }

    ctx.save();

    // 1. Разрыв экрана (screen tearing) — сдвиг горизонтальных полос реального кадра
    const sliceCount = isBurst ? Math.min(10, 2 + lvl * 2) : lvl >= 3 && Math.random() < 0.35 ? 2 : 0;
    for (let i = 0; i < sliceCount; i++) {
      const sy = Math.random() * (CANVAS_H - 32);
      const sh = 8 + Math.random() * (18 + lvl * 5);
      const dx = (Math.random() - 0.5) * (10 + lvl * 9);
      ctx.drawImage(canvas, 0, sy, CANVAS_W, sh, dx, sy, CANVAS_W, sh);
    }

    // 2. Двоение в глазах / хроматический сдвиг кадра (мешает целиться на 3+ уровне)
    if (lvl >= 3 && (isBurst || Math.random() < 0.28)) {
      const shift = (isBurst ? 6 : 3) + lvl * 1.4;
      ctx.save();
      ctx.globalAlpha = clamp(0.14 + lvl * 0.04, 0.16, 0.36);
      ctx.drawImage(canvas, (Math.random() < 0.5 ? -1 : 1) * shift, (Math.random() - 0.5) * 4);
      ctx.restore();
    }

    // 3. Пульсирующая кроваво-циановая виньетка + сканлайны
    const pulse = 0.5 + 0.5 * Math.sin(gNow * (0.008 + lvl * 0.003));
    const vig = ctx.createRadialGradient(
      CANVAS_W / 2,
      CANVAS_H / 2,
      CANVAS_W * (0.34 - intensity * 0.1),
      CANVAS_W / 2,
      CANVAS_H / 2,
      CANVAS_W * 0.72
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.7, `rgba(180, 15, 35, ${0.12 + intensity * 0.22 * pulse})`);
    vig.addColorStop(1, `rgba(239, 68, 68, ${0.22 + intensity * 0.38})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    if (lvl >= 2) {
      ctx.fillStyle = `rgba(0, 0, 0, ${0.08 + intensity * 0.12})`;
      for (let y = (Math.floor(gNow * 0.1) % 6); y < CANVAS_H; y += 6) {
        ctx.fillRect(0, y, CANVAS_W, 2);
      }
    }

    // 4. Полосы помех и битые пиксели (мешают обзору)
    const barCount = isBurst ? Math.min(8, 1 + lvl * 2) : lvl >= 2 && Math.random() < 0.25 * lvl ? 1 : 0;
    for (let i = 0; i < barCount; i++) {
      const y = Math.random() * CANVAS_H;
      const h = 4 + Math.random() * (14 + lvl * 4);
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(239, 68, 68, 0.32)'
          : i % 3 === 1
            ? 'rgba(34, 211, 238, 0.26)'
            : 'rgba(34, 255, 102, 0.22)';
      ctx.fillRect(0, y, CANVAS_W, h);
    }

    // 5. Ложные системные сбои / текст психоза на экране (с 2+ уровня)
    if (lvl >= 2 && (isBurst || (lvl >= 4 && Math.random() < 0.3))) {
      const msgs = [
        'ERR // NEURAL OVERLOAD',
        'CYBERPSYCHOSIS DETECTED',
        '0xDEAD_SANDEVISTAN',
        'SIGNAL CORRUPTED',
        'CRITICAL: −1 ❤️',
      ];
      const msgCount = Math.min(4, lvl - 1);
      ctx.font = 'bold 14px monospace';
      for (let i = 0; i < msgCount; i++) {
        const tx = 24 + Math.random() * (CANVAS_W - 210);
        const ty = 32 + Math.random() * (CANVAS_H - 64);
        const text = msgs[(Math.floor(gNow / 130) + i) % msgs.length];
        ctx.fillStyle = 'rgba(10, 10, 16, 0.72)';
        ctx.fillRect(tx - 6, ty - 14, text.length * 8.6 + 12, 20);
        ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#22d3ee';
        ctx.fillText(text, tx, ty);
      }
    }

    // 6. Микро-инверсия цветов на пике сбоя (3+ уровень)
    if (lvl >= 3 && isBurst && Math.random() < 0.16 + lvl * 0.04) {
      ctx.globalCompositeOperation = 'difference';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    ctx.restore();
  }

  function drawRickPocketArena(now) {
    if (!S.artRun || !S.artRun.pocketArena) return;
    const gNow = getGameNow();
    const cs = S.cellSize;
    const pa = S.artRun.pocketArena;
    ctx.save();
    ctx.fillStyle = '#052e16';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    for (let y = 0; y < S.rows; y++) {
      for (let x = 0; x < S.cols; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#0c4f2b' : '#083a20';
        ctx.fillRect(x * cs, y * cs, cs, cs);
      }
    }
    // Вращающиеся водоворот-кольца измерения
    ctx.save();
    ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
    ctx.rotate(gNow * 0.0006);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.18)';
    ctx.lineWidth = 4;
    for (let r = 80; r <= 280; r += 65) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.restore();
    // Поднимающиеся зелёные искорки хила
    ctx.fillStyle = '#86efac';
    for (let i = 0; i < 12; i++) {
      const px = ((i * 73 + gNow * 0.02) % CANVAS_W);
      const py = CANVAS_H - ((gNow * 0.055 + i * 57) % CANVAS_H);
      ctx.beginPath();
      ctx.arc(px, py, 2.2 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
    // Изумрудная рамка и статус безопасности + пассивный реген
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 7;
    ctx.strokeRect(3.5, 3.5, CANVAS_W - 7, CANVAS_H - 7);
    const rem = Math.max(0, (pa.until - gNow) / 1000).toFixed(1);
    ctx.fillStyle = '#dcfce7';
    ctx.font = 'bold 15px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`🌀 ИЗМЕРЕНИЕ РИКА · БЕЗОПАСНО · ${rem}с`, CANVAS_W / 2, 26);

    // Полоска пассивного регена сердца
    const bw = 180;
    const bx = CANVAS_W / 2 - bw / 2;
    const by = 36;
    ctx.fillStyle = 'rgba(5, 46, 22, 0.85)';
    ctx.fillRect(bx, by, bw, 8);
    ctx.fillStyle = S.hearts < getMaxHearts() ? '#4ade80' : '#86efac';
    const regenFill = S.hearts < getMaxHearts() ? clamp(S.healProgress || 0, 0, 1) : 1;
    ctx.fillRect(bx, by, bw * regenFill, 8);
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, 8);
    ctx.restore();
  }

  // ===== РЕНДЕР 3 СЛОТОВ HUD С ЖИВЫМИ ИНДИКАТОРАМИ ЗАРЯДОВ / ПЕРЕГРЕВА =====
  function renderArtifactsHud() {
    if (!artifactHudBarEl || !S.artifacts) return;
    const anyEquipped = S.artifacts.equipped.some(Boolean) || (S.artRun && (S.artRun.superpower || S.artRun.stand));
    artifactHudBarEl.classList.toggle('hidden', !anyEquipped || S.state !== 'playing');
    if (artifactHudBarEl.classList.contains('hidden')) return;
    const gNow = getGameNow();
    const kb = (S.settings && S.settings.keybinds) || DEFAULT_KEYBINDS;
    const keys = [kb.art1 || 'f', kb.art2 || 'e', kb.art3 || 'q'];
    artifactHudBarEl.innerHTML = S.artifacts.equipped
      .map((id, i) => {
        const art = id ? ARTIFACTS.find((a) => a.id === id) : null;
        let badge = '';
        let extraCls = '';
        if (art && S.artRun) {
          if (art.id === 'sandevistan' && isSandevistanActive(gNow)) {
            extraCls = ' is-active';
            badge = `<span class="art-hud-badge">${Math.ceil((S.artRun.sandyUntil - gNow) / 1000)}с</span>`;
          } else if (art.id === 'feedbacker' && gNow < S.artRun.parryCdUntil) {
            extraCls = ' is-cooldown';
            badge = `<span class="art-hud-badge hot">${Math.ceil((S.artRun.parryCdUntil - gNow) / 1000)}с</span>`;
          } else if (art.id === 'rick_portal') {
            badge = `<span class="art-hud-badge">${S.artRun.rickCharges}</span>`;
            if (S.artRun.rickCharges <= 0 || gNow < S.artRun.rickCdUntil) extraCls = ' is-cooldown';
          } else if (art.type === 'consumable') {
            badge = `<span class="art-hud-badge">×${S.artifacts.consumables[art.id] || 0}</span>`;
          }
        }
        return `<button type="button" class="art-hud-btn${art ? ' filled' : ''}${extraCls}" data-art-slot="${i}" title="${art ? art.name : 'Пустой слот'}">
          ${art ? getArtifactIconSvg(art.id) : '<span class="art-empty-dot">—</span>'}
          <span class="art-hud-key">${keys[i].toUpperCase()}</span>
          ${badge}
        </button>`;
      })
      .join('');
    if (S.artRun && (S.artRun.superpower || S.artRun.stand)) {
      const lbl = S.artRun.stand ? 'СТЕНД' : 'V-СИЛА';
      let pBadge = '';
      let pCls = '';
      if (S.artRun.stand === 'star_platinum') {
        pBadge = `<span class="art-hud-badge">${S.artRun.starPlatCharges}</span>`;
        if (S.artRun.starPlatCharges <= 0 && gNow < S.artRun.starPlatCdUntil) {
          pCls = ' is-cooldown';
          pBadge = `<span class="art-hud-badge hot">${Math.ceil((S.artRun.starPlatCdUntil - gNow) / 1000)}с</span>`;
        }
      } else if (S.artRun.superpower === 'stone_skin') {
        pBadge = `<span class="art-hud-badge">${S.artRun.stoneArmor}</span>`;
        if (S.artRun.stoneArmorActive) pCls = ' is-active';
      } else if (S.artRun.superpower === 'laser_eyes') {
        if (gNow < S.artRun.laserUntil) {
          pCls = ' is-active';
          pBadge = `<span class="art-hud-badge">${Math.ceil((S.artRun.laserUntil - gNow) / 1000)}с</span>`;
        } else if (S.artRun.laserCdUntil && gNow < S.artRun.laserCdUntil) {
          pCls = ' is-cooldown';
          pBadge = `<span class="art-hud-badge hot">${Math.ceil((S.artRun.laserCdUntil - gNow) / 1000)}с</span>`;
        }
      } else if (S.artRun.superpower === 'invis') {
        if (isInvisActive(gNow)) {
          pCls = ' is-active';
          pBadge = `<span class="art-hud-badge">${Math.ceil((S.artRun.invisUntil - gNow) / 1000)}с</span>`;
        } else if (S.artRun.invisCdUntil && gNow < S.artRun.invisCdUntil) {
          pCls = ' is-cooldown';
          pBadge = `<span class="art-hud-badge hot">${Math.ceil((S.artRun.invisCdUntil - gNow) / 1000)}с</span>`;
        }
      } else if (S.artRun.superpower === 'sonic' && S.artRun.sonicCdUntil && gNow < S.artRun.sonicCdUntil) {
        pCls = ' is-cooldown';
        pBadge = `<span class="art-hud-badge hot">${Math.ceil((S.artRun.sonicCdUntil - gNow) / 1000)}с</span>`;
      } else if (S.artRun.superpower === 'emp' && S.artRun.empCdUntil && gNow < S.artRun.empCdUntil) {
        pCls = ' is-cooldown';
        pBadge = `<span class="art-hud-badge hot">${Math.ceil((S.artRun.empCdUntil - gNow) / 1000)}с</span>`;
      }
      artifactHudBarEl.innerHTML += `<button type="button" class="art-hud-btn power-btn${pCls}" data-art-power="1" title="${lbl}"><span>⚡</span><span class="art-power-label">${lbl}</span><span class="art-hud-key">G</span>${pBadge}</button>`;
    }
  }

  function renderArtifactsModal() {
    if (!artifactsOverlayEl || !S.artifacts) return;
    if (artifactsEddiValEl) {
      artifactsEddiValEl.textContent = `€$ ${S.artifacts.eddi.toLocaleString('ru-RU')}`;
    }
    if (artifactsRipperBoxEl) {
      const a = S.artifacts;
      let html = '';
      if (a.owned.includes('sandevistan')) {
        html = `<div class="ripper-row"><strong>🦾 Рипердок:</strong> <span>Сандевистан установлен!${a.loanActive ? ` · Долг: ${a.loanRunsLeft}/5 забегов` : ''}</span></div>`;
      } else if (!a.ripperQuestActive) {
        html = `<div class="ripper-row"><span><strong>🦾 Квест Рипердока:</strong> получай <b>Эдди</b> за каждую пережитую атаку!</span><button id="ripper-start-btn" type="button" class="gba-btn go">Взять квест</button></div>`;
      } else {
        html = `<div class="ripper-row"><span><strong>🦾 Эдди:</strong> ${a.eddi.toLocaleString('ru-RU')} / 20 000</span><button id="ripper-loan-btn" type="button" class="gba-btn">Взять в кредит (5 забегов)</button></div>`;
      }
      artifactsRipperBoxEl.innerHTML = html;
      const startBtn = document.getElementById('ripper-start-btn');
      if (startBtn) {
        startBtn.addEventListener('click', () => {
          S.artifacts.ripperQuestActive = true;
          saveArtifacts();
          renderArtifactsModal();
          Fn.showEventToast('🦾 Квест Рипердока', 'За каждую пережитую атаку идут Эдди!', '#facc15');
        });
      }
      const loanBtn = document.getElementById('ripper-loan-btn');
      if (loanBtn) {
        loanBtn.addEventListener('click', () => {
          if (!S.artifacts.owned.includes('sandevistan')) S.artifacts.owned.push('sandevistan');
          S.artifacts.loanActive = true;
          S.artifacts.loanRunsLeft = 5;
          saveArtifacts();
          renderArtifactsModal();
          renderArtifactsHud();
          Fn.showEventToast('⚠ КРЕДИТ ОФОРМЛЕН', 'Отдай 20 000 Эдди за 5 забегов, иначе... 🐌', '#ef4444');
        });
      }
    }

    if (artifactsSlotsEl) {
      const kb = (S.settings && S.settings.keybinds) || DEFAULT_KEYBINDS;
      const keys = [kb.art1 || 'f', kb.art2 || 'e', kb.art3 || 'q'];
      artifactsSlotsEl.innerHTML = S.artifacts.equipped
        .map((id, i) => {
          const art = id ? ARTIFACTS.find((a) => a.id === id) : null;
          return `<button type="button" class="art-slot-card${art ? ' filled' : ''}" data-art-unequip="${i}">
            ${art ? getArtifactIconSvg(art.id) : '<span class="art-empty-dot">+</span>'}
            <strong>${art ? art.name : 'Пусто'}</strong>
            <small>[${keys[i].toUpperCase()}]</small>
          </button>`;
        })
        .join('');
    }

    if (artifactsGridEl) {
      artifactsGridEl.innerHTML = ARTIFACTS.map((art) => {
        const owned = art.type === 'consumable'
          ? (S.artifacts.consumables[art.id] || 0) > 0
          : S.artifacts.owned.includes(art.id);
        const equipped = S.artifacts.equipped.includes(art.id);
        const can = canCraftArtifact(art);
        const qtyTxt = art.type === 'consumable' ? ` ×${S.artifacts.consumables[art.id] || 0}` : '';
        let actionBtn = '';
        if (owned) {
          actionBtn = equipped
            ? `<button type="button" class="gba-btn subtle" disabled>Надето</button>`
            : `<button type="button" class="gba-btn go" data-art-equip="${art.id}">Надеть</button>`;
        } else if (art.priceEddi || art.cost) {
          actionBtn = `<button type="button" class="gba-btn go" data-art-craft="${art.id}" ${can ? '' : 'disabled'}>${art.priceEddi ? 'Купить' : 'Создать'}</button>`;
        } else {
          actionBtn = `<button type="button" class="gba-btn" disabled>Только дроп</button>`;
        }
        return `<div class="art-card rar-${art.rarity}">
          <div class="art-card-head">
            ${getArtifactIconSvg(art.id)}
            <div>
              <strong>${art.name}${qtyTxt}</strong>
              <div class="art-ref">${art.ref}</div>
            </div>
          </div>
          <p class="art-desc">${art.desc}</p>
          <div class="art-obtain">📦 ${art.obtainText}</div>
          <div class="art-actions">${actionBtn}</div>
        </div>`;
      }).join('');
    }
  }

  function openArtifactsModal() {
    if (!artifactsOverlayEl) return;
    renderArtifactsModal();
    artifactsOverlayEl.classList.remove('hidden');
  }

  function closeArtifactsModal() {
    if (!artifactsOverlayEl) return;
    artifactsOverlayEl.classList.add('hidden');
  }

  // ===== ПОДПИСКИ =====
  if (itemsOpenArtifactsBtn) {
    itemsOpenArtifactsBtn.addEventListener('click', () => {
      if (Fn.closeItemsMenu) Fn.closeItemsMenu();
      openArtifactsModal();
    });
  }
  if (artifactsCloseBtn) artifactsCloseBtn.addEventListener('click', closeArtifactsModal);
  if (artifactsSlotsEl) {
    artifactsSlotsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-art-unequip]');
      if (!btn) return;
      unequipArtifactSlot(Number(btn.dataset.artUnequip));
    });
  }
  if (artifactsGridEl) {
    artifactsGridEl.addEventListener('click', (e) => {
      const cBtn = e.target.closest('[data-art-craft]');
      if (cBtn) { craftOrBuyArtifact(cBtn.dataset.artCraft); return; }
      const eBtn = e.target.closest('[data-art-equip]');
      if (eBtn) { equipArtifact(eBtn.dataset.artEquip); }
    });
  }
  if (artifactHudBarEl) {
    artifactHudBarEl.addEventListener('click', (e) => {
      const pBtn = e.target.closest('[data-art-power]');
      if (pBtn) { activatePowerOrStand(); return; }
      const sBtn = e.target.closest('[data-art-slot]');
      if (sBtn) useArtifactSlot(Number(sBtn.dataset.artSlot));
    });
  }

  S.artifacts = loadArtifacts();
  resetArtifactRunState();

  Object.assign(Fn, {
    loadArtifacts,
    saveArtifacts,
    resetArtifactRunState,
    getArtifactIconSvg,
    hasArtifactEquipped,
    isSapperShovelBlockingOthers,
    isSandevistanActive,
    isSandevistanIntroActive,
    isBossSandevistanIntroActive,
    isTheWorldActive,
    isInvisActive,
    isRickPortalGunActive,
    isInRickPocketArena,
    drawRickPocketArena,
    isParryActive,
    isMineImmune,
    grantEddi,
    onRunFinishedForLoan,
    tryParryHit,
    useArtifactSlot,
    activatePowerOrStand,
    updateArtifacts,
    drawArtifactsBehindSnake,
    drawArtifactsEffects,
    drawCyberpsychosisPostProcess,
    renderArtifactsHud,
    renderArtifactsModal,
    openArtifactsModal,
    closeArtifactsModal,
  });
})(window.SnakeApp);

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
      sandyGhosts: [], // { pts, color, until }
      psychLevel: 0,
      psychRecoverAt: 0,
      nextPsychGlitchAt: 0,
      nextPsychHallucAt: 0,
      nextPsychSoundAt: 0,
      hallucinations: [], // { kind, x, y, x2, y2, color, startAt, until }
      // Feedbacker
      parryWindowUntil: 0,
      parryCdUntil: 0,
      parryHitsRecent: [],
      parryMissesRecent: [],
      parryFlashAt: 0,
      parryFlashPt: null,
      // Пушка Рика (отдельная зелёная карманная арена)
      rickCharges: 3,
      rickCdUntil: 0,
      rickPortal: null, // { x, y, w, spawnedAt, until }
      pocketArena: null, // { until, returnSnake, returnPrevSnake, returnDir, returnCamX, returnCamY, returnRoom, bossFollowed }
      rickFlaskDrop: null, // { x, y, until }
      // Пер-раундовые силы (Сыворотка V и Стрела Стенда — НЕ навсегда!)
      superpower: null,
      stoneArmor: 0,
      stand: null,
      gerUsed: false,
      standArrowUsed: false,
      // Суперсилы Сыворотки V
      dashStress: 0,
      dashStressDecayAt: 0,
      laserUntil: 0,
      laserTarget: null,
      invisUntil: 0,
      sonicWave: null, // { x, y, angle, startAt, until }
      tinnitusUntil: 0,
      empRing: null, // { x, y, startAt, until }
      empSelfMuteUntil: 0,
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

  function isSandevistanActive(now = getGameNow()) {
    return Boolean(S.artRun && now < S.artRun.sandyUntil);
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
    const bossFollowed = Boolean(S.snakeBoss); // Красная змея всегда старается залететь следом!
    S.artRun.pocketArena = {
      until: gNow + 10000,
      returnSnake: S.snake.map((s) => ({ ...s })),
      returnPrevSnake: S.prevSnake.map((s) => ({ ...s })),
      returnDir: { ...S.dir },
      returnCamX: S.camX,
      returnCamY: S.camY,
      returnRoom: S.currentRoom,
      bossFollowed,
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
    window.SnakeAudio.playRickPortal();
    Fn.showEventToast(
      bossFollowed ? '⚠ ПОРТАЛ РИКА (БОСС СЛЕДОМ!)' : '💚 КАРМАННАЯ АРЕНА РИКА!',
      '10 с в зелёном измерении с хилом!',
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
    S.invulnUntil = Math.max(wNow, S.invulnUntil) + 1200;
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
      Fn.showEventToast('🎉 КРЕДИТ ПОГАШЕН!', 'Долг Рипердоку закрыт — улитка отозвана!', '#30d158');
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
      Fn.showEventToast('🐌 БЕССМЕРТНАЯ УЛИТКА!', 'Кредит не погашен — теперь она идёт за тобой...', '#ef4444');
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
    // Golden Experience Requiem — одноразовая за забег полная отмена любой атаки!
    if (S.artRun.stand === 'ger' && !S.artRun.gerUsed) {
      S.artRun.gerUsed = true;
      S.artRun.gerWaveAt = now;
      S.impactFrameUntil = getGameNow() + 140;
      S.flashColor = '#fde047';
      S.flashAlpha = 0.65;
      S.invulnUntil = Math.max(S.invulnUntil, now + 1200);
      window.SnakeAudio.playGerCancel();
      Fn.spawnRing(wx, wy, '#fde047', 110);
      Fn.spawnParticles(wx, wy, '#fef08a', 26, 260, 4);
      Fn.showEventToast('✨ RETURN TO ZERO', 'GER полностью отменил атаку!', '#facc15');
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
    S.artRun.parryHitsRecent.push(now);
    S.artRun.parryHitsRecent = S.artRun.parryHitsRecent.filter((t) => now - t < 9000);
    S.impactFrameUntil = getGameNow() + 95;
    S.flashColor = '#fef9c3';
    S.flashAlpha = 0.55;
    S.shakeIntensity = Math.max(S.shakeIntensity, 10);
    S.invulnUntil = Math.max(S.invulnUntil, now + 350);
    window.SnakeAudio.playParry();
    Fn.spawnRing(wx, wy, '#fef08a', 68);
    Fn.spawnParticles(wx, wy, '#fde047', 22, 260, 4);
    Fn.spawnParticles(wx, wy, '#ffffff', 12, 220, 3);
    if (S.artRun.parryHitsRecent.length >= 4) {
      S.artRun.parryCdUntil = now + 30000;
      S.artRun.parryHitsRecent = [];
      window.SnakeAudio.playParryOverheat();
      Fn.showEventToast('🔥 ПЕРЕГРЕВ FEEDBACKER!', 'Остывает 30 с...', '#f97316');
    } else {
      Fn.showEventToast('⚡ PARRY!', 'Идеальное парирование!', '#38bdf8');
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
      S.artRun.sandyUntil = gNow + 5000;
      window.SnakeAudio.playSandevistan(true);
      Fn.spawnRing(hx, hy, '#facc15', 90);
      // Эскалация киберпсихоза с невидимым таймером восстановления:
      // 1-й раз — ничего; 2-й — лёгкие помехи; 3-й — -1 HP + галлюцинации; 4+ — геометрическая прогрессия!
      if (gNow >= S.artRun.psychRecoverAt) {
        S.artRun.psychLevel = 0;
        S.artRun.hallucinations = [];
      }
      S.artRun.psychLevel++;
      const lvl = S.artRun.psychLevel;
      if (lvl === 1) {
        S.artRun.psychRecoverAt = gNow + 14000;
        Fn.showEventToast('⚡ SANDEVISTAN', 'Мир замедлен на 60% (5 с)', '#facc15');
      } else if (lvl === 2) {
        S.artRun.psychRecoverAt = gNow + 22000;
        S.artRun.nextPsychGlitchAt = gNow + 900;
        S.artRun.nextPsychSoundAt = gNow + 600;
        window.SnakeAudio.playCyberpsychosis();
        Fn.showEventToast('⚡ SANDEVISTAN', 'В голове слегка шумит...', '#fbbf24');
      } else {
        S.artRun.psychRecoverAt = gNow + 34000 + (lvl - 3) * 14000;
        S.artRun.nextPsychGlitchAt = gNow + 350;
        S.artRun.nextPsychHallucAt = gNow + 250;
        S.artRun.nextPsychSoundAt = gNow + 200;
        window.SnakeAudio.playCyberpsychosis();
        Fn.damagePlayer(wNow, 1);
        Fn.showEventToast(
          `⚠ КИБЕРПСИХОЗ (ур. ${lvl})!`,
          'Галлюцинации, сбои и потеря контроля (−1 ❤️)!',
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
      const winMap = { ultra_easy: 520, easy: 420, normal: 320, hard: 240, pain: 185, hell: 145 };
      const winMs = winMap[S.settings.difficulty] || 300;
      S.artRun.parryWindowUntil = gNow + winMs;
      S.artRun.parryMissesRecent.push(gNow);
      S.artRun.parryMissesRecent = S.artRun.parryMissesRecent.filter((t) => gNow - t < 4500);
      window.SnakeAudio.playParrySwing();
      if (S.artRun.parryMissesRecent.length >= 4) {
        S.artRun.parryCdUntil = gNow + 5000;
        S.artRun.parryMissesRecent = [];
        Fn.showEventToast('⚠ Промах!', 'Feedbacker остывает 5 с', '#f59e0b');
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
      const px = clamp(hx + S.dir.x * S.cellSize * 2.5, 42, CANVAS_W - 42);
      const py = clamp(hy + S.dir.y * S.cellSize * 2.5, 42, CANVAS_H - 42);
      S.artRun.rickPortal = { x: px, y: py, w: S.cellSize * 3, spawnedAt: gNow, until: gNow + 6500 };
      window.SnakeAudio.playRickPortal();
      Fn.spawnRing(px, py, '#4ade80', 64);
      Fn.showEventToast('🌀 ПОРТАЛ РИКА!', `Прыгай внутрь! Осталось зарядов: ${S.artRun.rickCharges}`, '#4ade80');
      renderArtifactsHud();
      return true;
    }

    if (id === 'compound_v') {
      // Сыворотка V НЕ тратится из инвентаря! Можно колоть снова на свой страх и риск. Сила действует ТОЛЬКО этот забег!
      if ((S.artifacts.consumables.compound_v || 0) <= 0) return false;
      window.SnakeAudio.playSerumInject();
      const roll = Math.random();
      if (roll < 0.25) {
        const powers = ['dashes', 'stone_skin', 'laser_eyes', 'invis', 'sonic', 'emp'];
        const chosen = Math.random() < 0.12 ? 'laser_eyes' : powers[Math.floor(Math.random() * powers.length)];
        S.artRun.superpower = chosen;
        if (chosen === 'stone_skin') S.artRun.stoneArmor = 8;
        const pNames = {
          dashes: 'Рывки',
          stone_skin: 'Каменная кожа',
          laser_eyes: 'Лазерные глаза (РЕДКАЯ!)',
          invis: 'Прозрачность',
          sonic: 'Ударная волна',
          emp: 'ЭМИ-импульс',
        };
        S.flashColor = '#38bdf8';
        S.flashAlpha = 0.5;
        Fn.spawnParticles(hx, hy, '#38bdf8', 28, 220, 4);
        Fn.showEventToast('💉 СЫВОРОТКА V!', `Сила на забег: ${pNames[chosen]}!`, '#38bdf8');
      } else if (roll < 0.75) {
        Fn.damagePlayer(wNow, 1);
        Fn.showEventToast('💉 Побочка V!', 'Потеряно 1 ❤️...', '#ef4444');
      } else {
        Fn.damagePlayer(wNow, 2);
        Fn.showEventToast('💉 Тяжёлая побочка!', 'Потеряно 2 ❤️...', '#b91c1c');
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
      Fn.showEventToast('⏱ THE WORLD!', 'Время остановилось на 5 секунд!', '#c084fc');
      return true;
    }
    if (S.artRun.stand === 'king_crimson') {
      S.artRun.kingCrimsonUntil = gNow + 7000;
      window.SnakeAudio.playKingCrimson();
      Fn.showEventToast('👁 KING CRIMSON!', 'Видишь траектории всех снарядов (7 с)!', '#e11d48');
      return true;
    }

    const sp = S.artRun.superpower;
    if (sp === 'laser_eyes') {
      S.artRun.laserUntil = gNow + 900;
      window.SnakeAudio.playLaserEyes();
      // Если активна Красная змея Фаза 1 — мгновенный перевод во 2 фазу!
      if (S.snakeBoss && S.snakeBoss.subState === 'phase1') {
        Fn.showEventToast('👁 ЛАЗЕРНЫЙ УДАР!', 'Красная змея вынуждена перейти во 2 фазу!', '#ff3b30');
        S.snakeBoss.playerGoalScore = 10;
      } else {
        Fn.showEventToast('👁 ЛАЗЕРЫ ИЗ ГЛАЗ!', 'Прожигает цель впереди!', '#ef4444');
      }
      return true;
    }
    if (sp === 'invis') {
      S.artRun.invisUntil = gNow + 4000;
      Fn.showEventToast('👻 НЕВИДИМОСТЬ', 'Боссы потеряли наведение (4 с)!', '#94a3b8');
      return true;
    }
    if (sp === 'sonic') {
      S.artRun.sonicWave = { x: hx, y: hy, angle: Math.atan2(S.dir.y, S.dir.x), startAt: gNow, until: gNow + 380 };
      S.shakeIntensity = Math.max(S.shakeIntensity, 14);
      window.SnakeAudio.playSonicScream();
      Fn.showEventToast('🔊 УДАРНАЯ ВОЛНА!', 'Снаряды отброшены!', '#e2e8f0');
      return true;
    }
    if (sp === 'emp') {
      S.artRun.empRing = { x: hx, y: hy, startAt: gNow, until: gNow + 420 };
      S.artRun.empSelfMuteUntil = gNow + 2500;
      if (S.minesweeper && S.minesweeper.bombs) S.minesweeper.bombs.clear();
      if (S.redGauntlet3 && S.redGauntlet3.activeReactor) S.redGauntlet3.activeReactor = null;
      window.SnakeAudio.playEmpBlast();
      Fn.showEventToast('⚡ ЭМИ-ИМПУЛЬС!', 'Техника сорвана (свои баффы −2.5 с)', '#38bdf8');
      return true;
    }
    if (sp === 'dashes') {
      S.artRun.dashStress += 34;
      S.artRun.dashStressDecayAt = gNow + 1800;
      if (S.artRun.dashStress >= 100) {
        S.artRun.dashStress = 0;
        Fn.damagePlayer(wNow, 1);
        Fn.showEventToast('💥 ПЕРЕНАПРЯЖЕНИЕ!', 'Шкала красная (−1 ❤️)!', '#ef4444');
      } else {
        S.speedPotionUntil = Math.max(S.speedPotionUntil, gNow + 650);
        S.tickMs = Fn.getEffectiveTickMs();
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

    // 1. Хроматические силуэты Сандевистана (Cyberpunk: Edgerunners)
    const wasSandy = S.artRun.sandyWasActive;
    const isSandy = isSandevistanActive(gNow);
    if (wasSandy && !isSandy && window.SnakeAudio.playSandevistan) {
      window.SnakeAudio.playSandevistan(false);
    }
    S.artRun.sandyWasActive = isSandy;
    if (isSandy && S.snake.length > 0 && Math.random() < 0.78) {
      const palette = ['#f97316', '#ec4899', '#38bdf8', '#a855f7', '#a3e635'];
      const col = palette[S.artRun.sandyGhosts.length % palette.length];
      S.artRun.sandyGhosts.push({
        pts: S.snake.map((s) => ({ x: (s.x + 0.5) * S.cellSize, y: (s.y + 0.5) * S.cellSize })),
        color: col,
        until: gNow + 520,
      });
      if (S.artRun.sandyGhosts.length > 16) S.artRun.sandyGhosts.shift();
    }
    S.artRun.sandyGhosts = S.artRun.sandyGhosts.filter((g) => g.until > gNow);

    // 1b. Лазерные глаза Хоумлендера — прожигают бомбы Сапёра и крутилку
    if (gNow < S.artRun.laserUntil && S.snake[0]) {
      const beamLen = 520;
      const dxL = S.dir.x;
      const dyL = S.dir.y;
      if (S.minesweeper && S.minesweeper.bombs) {
        S.minesweeper.bombs.forEach((key) => {
          const [bx, by] = String(key).split(',').map(Number);
          const wx = (bx + 0.5) * S.cellSize;
          const wy = (by + 0.5) * S.cellSize;
          const proj = (wx - hx) * dxL + (wy - hy) * dyL;
          const perp = Math.abs((wx - hx) * -dyL + (wy - hy) * dxL);
          if (proj > 0 && proj < beamLen && perp < S.cellSize * 0.9) {
            S.minesweeper.bombs.delete(key);
            Fn.spawnParticles(wx, wy, '#ff5722', 10, 140, 3);
          }
        });
      }
      if (S.redGauntlet3 && S.redGauntlet3.spinner && !S.redGauntlet3.spinner.destroyed) {
        const sp = S.redGauntlet3.spinner;
        const proj = (sp.x - hx) * dxL + (sp.y - hy) * dyL;
        const perp = Math.abs((sp.x - hx) * -dyL + (sp.y - hy) * dxL);
        if (proj > 0 && proj < beamLen && perp < S.cellSize * 1.4) {
          sp.destroyed = true;
          Fn.spawnParticles(sp.x, sp.y, '#ff9500', 18, 200, 4);
        }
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

    // 2. Эскалирующий киберпсихоз: восстановление / галлюцинации / ложные звуки / потеря контроля
    if (S.artRun.psychLevel > 0 && gNow >= S.artRun.psychRecoverAt) {
      S.artRun.psychLevel = 0;
      S.artRun.hallucinations = [];
    }
    if (S.artRun.psychLevel >= 2) {
      const lvl = S.artRun.psychLevel;
      const mult = Math.pow(1.6, Math.max(0, lvl - 2));
      // Сбой управления
      if (gNow >= S.artRun.nextPsychGlitchAt) {
        const gap = Math.max(180, (lvl === 2 ? 2400 : 1200) / mult);
        S.artRun.nextPsychGlitchAt = gNow + gap + Math.random() * (gap * 0.6);
        const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
        const valid = dirs.filter((d) => !(d.x === -S.dir.x && d.y === -S.dir.y));
        if (valid.length > 0 && Fn.queueDirection) {
          Fn.queueDirection(valid[Math.floor(Math.random() * valid.length)]);
        }
      }
      // Фантомные звуки
      if (gNow >= S.artRun.nextPsychSoundAt) {
        const sGap = Math.max(260, (lvl === 2 ? 3200 : 1400) / mult);
        S.artRun.nextPsychSoundAt = gNow + sGap + Math.random() * sGap;
        const sfxPick = Math.floor(Math.random() * 4);
        if (sfxPick === 0 && window.SnakeAudio.playCyberpsychosis) window.SnakeAudio.playCyberpsychosis();
        else if (sfxPick === 1 && window.SnakeAudio.playGasterCharge) window.SnakeAudio.playGasterCharge();
        else if (sfxPick === 2 && window.SnakeAudio.playTimerTick) window.SnakeAudio.playTimerTick(true);
        else if (window.SnakeAudio.playStormStrike) window.SnakeAudio.playStormStrike();
      }
      // Галлюцинации атак (только с 3 уровня — 0 урона, но жутко мешают!)
      if (lvl >= 3 && gNow >= S.artRun.nextPsychHallucAt) {
        const hGap = Math.max(140, 820 / mult);
        S.artRun.nextPsychHallucAt = gNow + hGap;
        const kinds = ['laser', 'bolt', 'meteor', 'mine'];
        const kind = kinds[Math.floor(Math.random() * kinds.length)];
        const rx = S.camX - CANVAS_W / 2 + Math.random() * CANVAS_W;
        const ry = S.camY - CANVAS_H / 2 + Math.random() * CANVAS_H;
        S.artRun.hallucinations.push({
          kind,
          x: rx,
          y: ry,
          x2: S.camX - CANVAS_W / 2 + Math.random() * CANVAS_W,
          y2: S.camY - CANVAS_H / 2 + Math.random() * CANVAS_H,
          startAt: gNow,
          until: gNow + 650 + Math.random() * 500,
        });
        if (S.artRun.hallucinations.length > 26) S.artRun.hallucinations.shift();
      }
    }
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
        S.healProgress = Math.min(1, (S.healProgress || 0) + dt * 0.45);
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
  }

  // ===== ОТРИСОВКА VFX АРТЕФАКТОВ (максимально близко к оригиналам) =====
  function drawArtifactsEffects(now) {
    if (!S.artRun) return;
    const gNow = getGameNow();
    const head = S.snake[0];
    const hx = head ? (head.x + 0.5) * S.cellSize : CANVAS_W / 2;
    const hy = head ? (head.y + 0.5) * S.cellSize : CANVAS_H / 2;
    const cs = S.cellSize;

    // 1. Сандевистан (Cyberpunk: Edgerunners) — цветокоррекция + виньетка + хроматические края + силуэты
    if (isSandevistanActive(gNow)) {
      const lx = S.camX - CANVAS_W / 2;
      const ly = S.camY - CANVAS_H / 2;
      ctx.save();
      // Неоновый жёлто-бирюзово-изумрудный сдвиг мира
      ctx.fillStyle = 'rgba(18, 62, 48, 0.24)';
      ctx.fillRect(lx, ly, CANVAS_W, CANVAS_H);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.08)';
      ctx.fillRect(lx, ly, CANVAS_W, CANVAS_H);
      // Хроматическая аберрация по бокам кадра
      const wobble = Math.sin(gNow * 0.025) * 3;
      ctx.fillStyle = 'rgba(34, 211, 238, 0.18)';
      ctx.fillRect(lx, ly, 7 + Math.abs(wobble), CANVAS_H);
      ctx.fillStyle = 'rgba(236, 72, 153, 0.18)';
      ctx.fillRect(lx + CANVAS_W - 7 - Math.abs(wobble), ly, 7 + Math.abs(wobble), CANVAS_H);
      // Скоростные линии-блики
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.26)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const sy = ly + ((gNow * 0.35 + i * 113) % CANVAS_H);
        const sx = lx + ((gNow * 1.1 + i * 197) % CANVAS_W);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - S.dir.x * 38, sy - S.dir.y * 38);
        ctx.stroke();
      }
      // Тёмная рамка-виньетка
      ctx.strokeStyle = 'rgba(10, 25, 22, 0.45)';
      ctx.lineWidth = 26;
      ctx.strokeRect(lx, ly, CANVAS_W, CANVAS_H);
      ctx.restore();
    }
    S.artRun.sandyGhosts.forEach((g) => {
      const life = clamp((g.until - gNow) / 520, 0, 1);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Яркая хроматическая обводка
      ctx.globalAlpha = life * 0.72;
      ctx.strokeStyle = g.color;
      ctx.lineWidth = cs * 0.84;
      ctx.beginPath();
      g.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      // Чёткое светлое ядро силуэта (как в аниме)
      ctx.globalAlpha = life * 0.32;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = cs * 0.36;
      ctx.stroke();
      ctx.restore();
    });

    // 2. Feedbacker (ULTRAKILL) — синий силуэт руки + крестообразная вспышка парирования
    if (isParryActive(gNow) && head) {
      const ang = Math.atan2(S.dir.y, S.dir.x);
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(ang);
      // Аура окна парирования
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, cs * 0.96, -1.2, 1.2);
      ctx.stroke();
      // Выпадающая синяя кибер-рука V1
      ctx.fillStyle = '#2563eb';
      ctx.strokeStyle = '#dbeafe';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cs * 0.38, -cs * 0.28, cs * 0.72, cs * 0.56, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cs * 0.22, -cs * 0.1, cs * 0.2, cs * 0.2);
      ctx.restore();
    }
    if (S.artRun.parryFlashAt && now - S.artRun.parryFlashAt < 260 && S.artRun.parryFlashPt) {
      const pt = S.artRun.parryFlashPt;
      const t = (now - S.artRun.parryFlashAt) / 260;
      const r = 18 + t * 76;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.globalAlpha = 1 - t;
      // Фирменная жёлто-белая крестообразная звезда ULTRAKILL
      ctx.fillStyle = '#fef08a';
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2 + 0.15);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.16);
        ctx.lineTo(r * 1.4, 0);
        ctx.lineTo(0, r * 0.16);
        ctx.lineTo(-r * 1.4, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, (1 - t) * 24), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 5 * (1 - t);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
      ctx.stroke();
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
      ctx.save();
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(sn.x, sn.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(sn.x + 2, sn.y - 2, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ДОЛГ', sn.x, sn.y - 12);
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

    // 7b. Мини-лопатка рядом с головой при экипировке
    if (head && hasArtifactEquipped('sapper_shovel')) {
      ctx.save();
      ctx.translate(hx - S.dir.y * cs * 0.65, hy + S.dir.x * cs * 0.65);
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(5, 2);
      ctx.lineTo(0, 6);
      ctx.lineTo(-5, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 8. Каменная кожа (The Boys) — треснувшие камни на сегментах змейки
    if (S.artRun.superpower === 'stone_skin' && S.artRun.stoneArmor > 0) {
      ctx.save();
      S.snake.forEach((seg, i) => {
        const sx = (seg.x + 0.5) * cs;
        const sy = (seg.y + 0.5) * cs;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(148, 163, 184, 0.72)' : 'rgba(100, 116, 139, 0.72)';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.6;
        ctx.fillRect(sx - cs * 0.38, sy - cs * 0.38, cs * 0.76, cs * 0.76);
        ctx.strokeRect(sx - cs * 0.38, sy - cs * 0.38, cs * 0.76, cs * 0.76);
      });
      if (head) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`🪨${S.artRun.stoneArmor}`, hx, hy - cs * 0.8);
      }
      ctx.restore();
    }

    // 8b. Прозрачность (Невидимость) — мерцающий стеклянный контур
    if (isInvisActive(gNow) && head) {
      ctx.save();
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.4 + 0.35 * Math.sin(gNow * 0.02)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      S.snake.forEach((seg) => {
        ctx.strokeRect(seg.x * cs + 2, seg.y * cs + 2, cs - 4, cs - 4);
      });
      ctx.restore();
    }

    // 9. Лазерные глаза (Homelander) — ДВА параллельных луча с белым ядром и искрами + клэш!
    if (gNow < S.artRun.laserUntil && head) {
      const px = -S.dir.y * (cs * 0.2);
      const py = S.dir.x * (cs * 0.2);
      const len = 560;
      const ex = hx + S.dir.x * len;
      const ey = hy + S.dir.y * len;
      ctx.save();
      ctx.lineCap = 'round';
      // Внешнее ало-оранжевое свечение
      ctx.strokeStyle = 'rgba(255, 59, 48, 0.45)';
      ctx.lineWidth = 14;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(hx + px * side, hy + py * side);
        ctx.lineTo(ex + px * side, ey + py * side);
        ctx.stroke();
      });
      // Насыщенный красный корпус луча
      ctx.strokeStyle = '#ff2d20';
      ctx.lineWidth = 6.5;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(hx + px * side, hy + py * side);
        ctx.lineTo(ex + px * side, ey + py * side);
        ctx.stroke();
      });
      // Ослепительно белое ядро
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(hx + px * side, hy + py * side);
        ctx.lineTo(ex + px * side, ey + py * side);
        ctx.stroke();
      });
      // Горящие глаза
      ctx.fillStyle = '#fef08a';
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.arc(hx + px * side, hy + py * side, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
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

    // 12. The World (JoJo) — расширяющаяся негатив-волна + циферблат часов
    if (isTheWorldActive(gNow)) {
      const lx = S.camX - CANVAS_W / 2;
      const ly = S.camY - CANVAS_H / 2;
      const elapsed = gNow - (S.artRun.theWorldWaveAt || gNow);
      ctx.save();
      if (elapsed < 420) {
        const p = elapsed / 420;
        ctx.globalCompositeOperation = 'difference';
        ctx.fillStyle = '#d8b4fe';
        ctx.beginPath();
        ctx.arc(hx, hy, p * CANVAS_W * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.fillStyle = 'rgba(59, 7, 100, 0.22)';
      ctx.fillRect(lx, ly, CANVAS_W, CANVAS_H);
      // Вращающееся кольцо-циферблат
      ctx.translate(S.camX, S.camY);
      ctx.rotate(gNow * 0.0005);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.26)';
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

    // 12b. Star Platinum — фиолетовая рука при отбитии удара
    if (S.artRun.starPlatFlashAt && now - S.artRun.starPlatFlashAt < 280 && head) {
      const t = (now - S.artRun.starPlatFlashAt) / 280;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.translate(hx + S.dir.x * (cs * (0.6 + t * 1.1)), hy + S.dir.y * (cs * (0.6 + t * 1.1)));
      ctx.fillStyle = '#a855f7';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, cs * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 12c. GER — золотые кольца Return to Zero
    if (S.artRun.gerWaveAt && now - S.artRun.gerWaveAt < 650) {
      const t = (now - S.artRun.gerWaveAt) / 650;
      ctx.save();
      ctx.strokeStyle = `rgba(250, 204, 21, ${1 - t})`;
      ctx.lineWidth = 6 * (1 - t);
      ctx.beginPath();
      ctx.arc(hx, hy, 22 + t * 240, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${1 - t})`;
      ctx.lineWidth = 3 * (1 - t);
      ctx.beginPath();
      ctx.arc(hx, hy, 12 + t * 180, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 13. King Crimson — малиновая аура + РЕАЛЬНЫЕ линии прогноза траекторий!
    if (gNow < S.artRun.kingCrimsonUntil) {
      const lx = S.camX - CANVAS_W / 2;
      const ly = S.camY - CANVAS_H / 2;
      ctx.save();
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.65)';
      ctx.lineWidth = 5;
      ctx.strokeRect(lx + 2, ly + 2, CANVAS_W - 4, CANVAS_H - 4);
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      // Прогноз ножей / катков (Time Stop)
      if (S.timeStop && Array.isArray(S.timeStop.knives)) {
        S.timeStop.knives.forEach((k) => {
          if (!k.active) return;
          ctx.strokeStyle = k.isRoller ? 'rgba(251, 146, 60, 0.85)' : 'rgba(244, 63, 94, 0.8)';
          ctx.beginPath();
          ctx.moveTo(k.x, k.y);
          ctx.lineTo(k.x + (k.vx || 0) * 0.6, k.y + (k.vy || 0) * 0.6);
          ctx.stroke();
        });
      }
      // Прогноз метеоритов
      if (S.disaster && Array.isArray(S.disaster.meteors)) {
        S.disaster.meteors.forEach((m) => {
          if (m.impacted) return;
          const mx = (m.tx + 0.5) * cs;
          const my = (m.ty + 0.5) * cs;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
          ctx.beginPath();
          ctx.arc(mx, my, cs * 1.1, 0, Math.PI * 2);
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

    // 14. Галлюцинации и RGB-глитчи киберпсихоза (0 урона — чистый психоз!)
    if (S.artRun.hallucinations && S.artRun.hallucinations.length > 0) {
      S.artRun.hallucinations.forEach((h) => {
        const a = clamp((h.until - gNow) / 700, 0, 1) * (0.45 + Math.random() * 0.4);
        ctx.save();
        ctx.globalAlpha = a;
        if (h.kind === 'laser') {
          ctx.strokeStyle = '#ff2d55';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(h.x, h.y);
          ctx.lineTo(h.x2, h.y2);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        } else if (h.kind === 'bolt') {
          ctx.strokeStyle = '#00e5ff';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(h.x, h.y - 220);
          ctx.lineTo(h.x + (Math.random() - 0.5) * 40, h.y - 110);
          ctx.lineTo(h.x, h.y);
          ctx.stroke();
        } else if (h.kind === 'meteor') {
          ctx.fillStyle = '#ff5722';
          ctx.beginPath();
          ctx.arc(h.x, h.y, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffd60a';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(255, 59, 48, 0.65)';
          ctx.fillRect(h.x - 12, h.y - 12, 24, 24);
        }
        ctx.restore();
      });
    }
    if (S.artRun.psychLevel >= 2 && Math.random() < Math.min(0.85, 0.16 * S.artRun.psychLevel)) {
      ctx.save();
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(239, 68, 68, 0.22)' : 'rgba(34, 211, 238, 0.18)';
      ctx.fillRect(S.camX - CANVAS_W / 2, S.camY - CANVAS_H / 2 + Math.random() * CANVAS_H, CANVAS_W, 12 + Math.random() * 26);
      ctx.restore();
    }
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
    // Изумрудная рамка
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 7;
    ctx.strokeRect(3.5, 3.5, CANVAS_W - 7, CANVAS_H - 7);
    const rem = Math.max(0, (pa.until - gNow) / 1000).toFixed(1);
    ctx.fillStyle = '#dcfce7';
    ctx.font = 'bold 15px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      pa.bossFollowed ? `⚠ КАРМАН РИКА (БОСС СЛЕДОМ!) · ${rem}с` : `🌀 ЗЕЛЁНАЯ АРЕНА РИКА · ${rem}с`,
      CANVAS_W / 2,
      26
    );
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
      if (S.artRun.stand === 'star_platinum') pBadge = `<span class="art-hud-badge">${S.artRun.starPlatCharges}</span>`;
      else if (S.artRun.superpower === 'stone_skin') pBadge = `<span class="art-hud-badge">${S.artRun.stoneArmor}</span>`;
      artifactHudBarEl.innerHTML += `<button type="button" class="art-hud-btn power-btn" data-art-power="1" title="${lbl}"><span>⚡</span><span class="art-hud-key">G</span>${pBadge}</button>`;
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
    drawArtifactsEffects,
    renderArtifactsHud,
    renderArtifactsModal,
    openArtifactsModal,
    closeArtifactsModal,
  });
})(window.SnakeApp);

((App) => {
  'use strict';
  const { C, DOM, S, U, Fn } = App;
  const {
    STORAGE_ARTIFACTS_KEY,
    STORAGE_SAVE_KEY,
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
  const { getGameNow, getWorldNow, getMaxHearts, getDifficulty, clamp, lerp, easeOutCubic } = U;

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
      case 'cardboard_box':
        // Картонная коробка MGS со скотчем и пометкой
        return `<svg viewBox="0 0 36 36" class="art-svg" aria-hidden="true">
          <polygon points="5,13 18,7 31,13 18,19" fill="#dfb07c" stroke="#3b2313" stroke-width="1.5" stroke-linejoin="round"/>
          <polygon points="5,13 18,19 18,31 5,25" fill="#c38d58" stroke="#3b2313" stroke-width="1.5" stroke-linejoin="round"/>
          <polygon points="31,13 18,19 18,31 31,25" fill="#9c6b3b" stroke="#3b2313" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M11 10l13 6" stroke="#f5deb3" stroke-width="2.4" stroke-linecap="round"/>
          <rect x="8" y="19" width="7" height="5" rx="1" fill="#991b1b" opacity="0.88"/>
          <text x="11.5" y="23" text-anchor="middle" font-size="5" font-weight="900" fill="#fef2f2">!</text>
        </svg>`;
      case 'dice_d6':
        // Кубик D6 (The Binding of Isaac)
        return `<svg viewBox="0 0 36 36" class="art-svg" aria-hidden="true">
          <polygon points="18,4 30,10 18,16 6,10" fill="#fff7ed" stroke="#7f1d1d" stroke-width="1.5" stroke-linejoin="round"/>
          <polygon points="6,10 18,16 18,31 6,25" fill="#f1e4d4" stroke="#7f1d1d" stroke-width="1.5" stroke-linejoin="round"/>
          <polygon points="30,10 18,16 18,31 30,25" fill="#dcc6b2" stroke="#7f1d1d" stroke-width="1.5" stroke-linejoin="round"/>
          <circle cx="18" cy="10" r="1.9" fill="#b91c1c"/>
          <circle cx="10" cy="17" r="1.6" fill="#291515"/><circle cx="14" cy="24" r="1.6" fill="#291515"/>
          <circle cx="22" cy="19" r="1.5" fill="#291515"/><circle cx="26" cy="24" r="1.5" fill="#291515"/>
          <circle cx="26" cy="17" r="1.5" fill="#291515"/><circle cx="22" cy="25" r="1.5" fill="#291515"/>
        </svg>`;
      case 'admin_access':
        // Аксессуар Admin Access — ключ-чип песочницы
        return `<svg viewBox="0 0 36 36" class="art-svg" aria-hidden="true">
          <rect x="6" y="7" width="24" height="22" rx="4" fill="#1e1b4b" stroke="#c084fc" stroke-width="1.8"/>
          <rect x="10" y="11" width="16" height="8" rx="1.5" fill="#0f172a" stroke="#a855f7" stroke-width="1.2"/>
          <circle cx="14" cy="15" r="1.8" fill="#facc15"/>
          <rect x="18" y="13.8" width="6" height="2.4" rx="1" fill="#e9d5ff"/>
          <text x="18" y="25.5" text-anchor="middle" font-size="6.5" font-weight="900" fill="#fde68a">ADM</text>
        </svg>`;
      case 'yamato':
        // Катана Вергилия Ямато по референсу
        return `<img class="art-svg art-sprite-icon" src="assets/weapon_yamato.png" alt="Ямато" draggable="false"/>`;
      case 'black_shard':
        // Пиксельный Чёрный осколок Рыцаря (Deltarune) по референсу
        return `<img class="art-svg art-sprite-icon is-pixel" src="assets/weapon_black_shard.png" alt="Чёрный осколок" draggable="false"/>`;
      case 'crowbar':
        // Монтировка (Half-Life 2) по референсу
        return `<img class="art-svg art-sprite-icon" src="assets/weapon_crowbar.png" alt="Монтировка" draggable="false"/>`;
      case 'gaster_blaster':
        // Пиксельный Гастер-бластер (Undertale) по референсу
        return `<img class="art-svg art-sprite-icon is-pixel" src="assets/weapon_gaster_blaster.png" alt="Гастер-бластер" draggable="false"/>`;
      case 'maw_of_infinity':
        // Особый меч Пасть Бесконечности (DoG Infernum)
        return `<img class="art-svg art-sprite-icon is-pixel" src="assets/weapon_maw_of_infinity.png" alt="Пасть Бесконечности" draggable="false"/>`;
      case 'save_star':
        // Звезда сохранения (Undertale SAVE Point) по референсу
        return `<img class="art-svg art-sprite-icon is-save-star" src="assets/artifact_save_star.png" alt="Звезда SAVE" draggable="false"/>`;
      case 'cosmic_worm':
        // Космический червь (Terraria Calamity)
        return `<img class="art-svg art-sprite-icon is-pixel" src="assets/cosmic_worm.png" alt="Космический червь" draggable="false"/>`;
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
      theWorldCdUntil: 0,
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
      // Картонная коробка MGS и скрытые цели
      boxUntil: 0,
      boxStartedAt: 0,
      boxCdUntil: 0,
      boxAlertUntil: 0,
      boxExitFx: [],
      stealthDecoys: {},
      // Кубик D6 (Isaac) и его бросок/эффекты
      diceCdUntil: 0,
      diceRoll: null,
      diceTurboUntil: 0,
      diceEnemySpeedUntil: 0,
      diceEnemySpeedMult: 1,
      // Боевая система и 4 оружия (Ямато, Чёрный осколок, Монтировка, Гастер-бластер)
      selectedWeaponSlot: -1,
      weaponHold: null, // { source, slot, id, startAt, chargeMs, ultReady, aimX, aimY, nextAutoCutAt }
      yamatoCdUntil: 0,
      yamatoUltCdUntil: 0,
      blackShardCdUntil: 0,
      swoonCdUntil: 0,
      swoonFreezeUntil: 0,
      swoonSlowUntil: 0,
      swoonFrame: null, // { startAt, freezeUntil, until, angle }
      crowbarNextAt: 0,
      crowbarSwings: [], // { sx, sy, tx, ty, startAt, until }
      blasterCdUntil: 0,
      blasterUltCdUntil: 0,
      blasterKarmaUntil: 0,
      blasterKarmaTickAt: 0,
      blasterCharges: 4,
      blasterMaxCharges: 4,
      blasterNextRechargeAt: 0,
      blasterSeqIdx: 0,
      playerBlasters: [], // { x, y, angle, startAt, warnMs, activeMs, until, fired, hitSet }
      mawCdUntil: 0,
      mawComboStep: 0,
      mawSwings: [], // { x, y, tx, ty, angle, dir, startAt, until }
      mawFireballs: [], // { x, y, vx, vy, r, dmg, until, hitSet }
      mawJaws: [], // { x, y, startAt, until, snapped }
      divineHellfireUntil: 0,
      divineHellfireTickAt: 0,
      weaponSlashes: [], // { x, y, angle, len, width, color, core, kind, startAt, until }
      judgementCutFx: null, // { startAt, until, cx, cy, slashes, cracks, shards }
      damagePopups: [], // { x, y, vy, text, color, startAt, until }
      // Точка сохранения (Undertale SAVE)
      saveBeacon: null, // { x, y, room, bossStage }
      saveCdUntil: 0,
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

  function isBoxStealthActive(now = getGameNow()) {
    return Boolean(S.artRun && now < (S.artRun.boxUntil || 0));
  }

  function isTargetHidden(now = getGameNow()) {
    return isInvisActive(now) || isBoxStealthActive(now);
  }

  function getArenaBoundsPx(fallbackBounds = null) {
    if (fallbackBounds && typeof fallbackBounds.xMin === 'number') return fallbackBounds;
    const head = S.snake && S.snake[0];
    const rb = head && Fn.getRoomBounds ? Fn.getRoomBounds(head.x, head.y) : null;
    if (rb) {
      return {
        xMin: rb.xMin * S.cellSize + 38,
        xMax: (rb.xMax + 1) * S.cellSize - 38,
        yMin: rb.yMin * S.cellSize + 38,
        yMax: (rb.yMax + 1) * S.cellSize - 38,
      };
    }
    return { xMin: 40, xMax: CANVAS_W - 40, yMin: 40, yMax: CANVAS_H - 40 };
  }

  function pickDecoyAwayFrom(bounds, realX, realY) {
    let bestX = bounds.xMin + Math.random() * Math.max(40, bounds.xMax - bounds.xMin);
    let bestY = bounds.yMin + Math.random() * Math.max(40, bounds.yMax - bounds.yMin);
    let bestD = Math.hypot(bestX - realX, bestY - realY);
    for (let i = 0; i < 6; i++) {
      const cx = bounds.xMin + Math.random() * Math.max(40, bounds.xMax - bounds.xMin);
      const cy = bounds.yMin + Math.random() * Math.max(40, bounds.yMax - bounds.yMin);
      const d = Math.hypot(cx - realX, cy - realY);
      if (d > bestD) {
        bestX = cx;
        bestY = cy;
        bestD = d;
        if (d >= 165) break;
      }
    }
    return { x: bestX, y: bestY };
  }

  function getAimTargetPx(realHx, realHy, seedKey = 'random', fallbackBounds = null) {
    const gNow = getGameNow();
    if (!isTargetHidden(gNow)) {
      return { x: realHx, y: realHy, hidden: false };
    }
    const b = getArenaBoundsPx(fallbackBounds);
    if (!S.artRun || seedKey === 'random') {
      const pt = pickDecoyAwayFrom(b, realHx, realHy);
      return { x: pt.x, y: pt.y, hidden: true };
    }
    if (!S.artRun.stealthDecoys) S.artRun.stealthDecoys = {};
    const cur = S.artRun.stealthDecoys[seedKey];
    if (!cur || gNow >= cur.nextAt || cur.x < b.xMin || cur.x > b.xMax || cur.y < b.yMin || cur.y > b.yMax) {
      const pt = pickDecoyAwayFrom(b, realHx, realHy);
      S.artRun.stealthDecoys[seedKey] = { x: pt.x, y: pt.y, nextAt: gNow + 520 + Math.random() * 340 };
    }
    const d = S.artRun.stealthDecoys[seedKey];
    return { x: d.x, y: d.y, hidden: true };
  }

  function exitBoxStealth(gNow = getGameNow(), withAlert = true) {
    if (!S.artRun || !S.artRun.boxUntil) return false;
    S.artRun.boxUntil = 0;
    S.artRun.boxCdUntil = gNow + 12000;
    S.artRun.stealthDecoys = {};
    S.lastTickTime = gNow;
    if (withAlert) {
      S.artRun.boxAlertUntil = gNow + 1000;
      const head = S.snake && S.snake[0];
      const hx = head ? (head.x + 0.5) * S.cellSize : CANVAS_W / 2;
      const hy = head ? (head.y + 0.5) * S.cellSize : CANVAS_H / 2;
      for (let i = 0; i < 4; i++) {
        const ang = (-Math.PI * 0.85) + (i / 3) * (Math.PI * 0.7) + (Math.random() - 0.5) * 0.3;
        const sp = 115 + Math.random() * 75;
        S.artRun.boxExitFx.push({
          x: hx,
          y: hy - 4,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 14,
          until: gNow + 520,
        });
      }
      Fn.spawnRing(hx, hy, '#f59e0b', 54);
      if (window.SnakeAudio.playMgsAlert) window.SnakeAudio.playMgsAlert();
    }
    renderArtifactsHud();
    return true;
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
    if (S.isPractice || S.sandboxAdminUsed || !S.artifacts || !S.artifacts.ripperQuestActive) return;
    let gain = Math.max(1, Math.round(amount));
    gain = consumeSaveDupeEddi(gain);
    if (gain <= 0) return;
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
    if (art.reqSpecialWill && (!S.profile || !S.profile.specialWill)) return false;
    if (art.reqNormalPlusWin && (!Fn.hasNormalPlusWin || !Fn.hasNormalPlusWin())) return false;
    if (art.priceEddi && S.artifacts.eddi < art.priceEddi) return false;
    if (art.costEddi && S.artifacts.eddi < art.costEddi) return false;
    if (art.cost) {
      const hasAllIngs = Object.entries(art.cost).every(([ingId, qty]) => (S.alchemy.ingredients[ingId] || 0) >= qty);
      if (!hasAllIngs) return false;
    }
    if (art.costPotions) {
      const hasAllPots = Object.entries(art.costPotions).every(([pid, qty]) => (S.alchemy.potions[pid] || 0) >= qty);
      if (!hasAllPots) return false;
    }
    return Boolean(art.priceEddi || art.costEddi || art.cost || art.costPotions);
  }

  function craftOrBuyArtifact(id) {
    const art = ARTIFACTS.find((a) => a.id === id);
    if (!art || !canCraftArtifact(art)) return false;
    const eddiCost = art.priceEddi || art.costEddi || 0;
    if (eddiCost > 0) {
      S.artifacts.eddi -= eddiCost;
      if (art.priceEddi && S.artifacts.loanActive) {
        S.artifacts.loanActive = false;
        S.artifacts.snailActive = false;
      }
    }
    let alchemyChanged = false;
    if (art.cost) {
      Object.entries(art.cost).forEach(([ingId, qty]) => {
        S.alchemy.ingredients[ingId] = Math.max(0, (S.alchemy.ingredients[ingId] || 0) - qty);
      });
      alchemyChanged = true;
    }
    if (art.costPotions) {
      Object.entries(art.costPotions).forEach(([pid, qty]) => {
        S.alchemy.potions[pid] = Math.max(0, (S.alchemy.potions[pid] || 0) - qty);
      });
      alchemyChanged = true;
    }
    if (alchemyChanged) {
      Fn.saveAlchemy();
      if (Fn.updateAlchemyReadyBadge) Fn.updateAlchemyReadyBadge();
      if (Fn.renderHudPotions) Fn.renderHudPotions(getGameNow());
    }
    if (art.type === 'consumable') {
      S.artifacts.consumables[art.id] = (S.artifacts.consumables[art.id] || 0) + 1;
    } else if (!S.artifacts.owned.includes(art.id)) {
      S.artifacts.owned.push(art.id);
    }
    if (art.type !== 'accessory') {
      // Авто-экипировка в свободный слот (аксессуар не занимает слот)
      const freeIdx = S.artifacts.equipped.indexOf(null);
      if (freeIdx >= 0 && !S.artifacts.equipped.includes(art.id)) {
        S.artifacts.equipped[freeIdx] = art.id;
      }
    }
    saveArtifacts();
    window.SnakeAudio.playBrewPotion();
    renderArtifactsHud();
    renderArtifactsModal();
    if (Fn.syncHandheldChrome) Fn.syncHandheldChrome();
    return true;
  }

  function equipArtifact(id) {
    const art = ARTIFACTS.find((a) => a.id === id);
    if (!art || art.type === 'accessory') return false;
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
      if (S.pvzEvent) S.pvzEvent = null;
      if (S.jcEvent) S.jcEvent = null;
      if (S.homelanderEvent) S.homelanderEvent = null;
      if (S.deathNote) S.deathNote = null;
      if (S.shadowCloneEvent) S.shadowCloneEvent = null;
      if (S.sniperEvent) S.sniperEvent = null;
      if (S.midasEvent) S.midasEvent = null;
      if (S.midasDeath) S.midasDeath = null;
      if (S.timeStop) S.timeStop = null;
      if (S.tetrisEvent) S.tetrisEvent = null;
      if (S.paintEvent) S.paintEvent = null;
      if (S.glitchEvent) S.glitchEvent = null;
      if (S.wormEvent) S.wormEvent = null;
      if (S.captchaEvent) S.captchaEvent = null;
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
      if (opts && opts.isDogAttack && Fn.onDogParried) {
        Fn.onDogParried(opts);
      }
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
    } else if (!(opts && opts.isDogAttack)) {
      Fn.showEventToast('⚡ PARRY!', 'Идеальное парирование!', '#38bdf8');
    }
    if (opts && opts.isDogAttack && Fn.onDogParried) {
      Fn.onDogParried(opts);
    }
    if (S.minosEvent && Fn.unlockAchievement) {
      Fn.unlockAchievement('i_stink');
    }
    return true;
  }

  // ===== СИСТЕМА СОХРАНЕНИЯ (ЗВЕЗДА SAVE · UNDERTALE) + ЗАЩИТА ОТ ДЮПА =====
  const REL_TIME_KEYS = new Set([
    'until', 'startTime', 'bornAt', 'startAt', 'phaseAt', 'waveStartAt',
    'lastMoveAt', 'spawnedAt', 'triggeredAt', 'lastPunishAt', 'firedAt',
    'lastAttackAt', 'warnUntil', 'bsodUntil', 'glitchUntil', 'empGlitchUntil',
  ]);
  const REL_DURATION_KEYS = new Set([
    'duration', 'durationMs', 'warnMs', 'warnDuration', 'buildDuration',
    'shatterDuration', 'introDuration', 'orbDuration', 'cooldownMs', 'spawnInterval',
  ]);

  function isTimeKey(key) {
    if (!key || REL_DURATION_KEYS.has(key)) return false;
    if (REL_TIME_KEYS.has(key)) return true;
    return (
      key.endsWith('At') ||
      key.endsWith('Until') ||
      key.endsWith('Start')
    );
  }

  function serializeRunData(val, baseTime) {
    if (val === null || val === undefined) return val;
    const t = typeof val;
    if (t === 'number' || t === 'string' || t === 'boolean') return val;
    if (t === 'function') return undefined;
    if (typeof Image !== 'undefined' && val instanceof Image) return undefined;
    if (val instanceof Set) return { __t: 'Set', v: Array.from(val) };
    if (val instanceof Map) return { __t: 'Map', v: Array.from(val.entries()) };
    if (Array.isArray(val)) return val.map((item) => serializeRunData(item, baseTime));
    if (t === 'object') {
      const out = {};
      Object.keys(val).forEach((k) => {
        if (k === 'img' || k === 'sprite' || k === 'canvas') return;
        const v = val[k];
        if (typeof v === 'function') return;
        if (typeof v === 'number' && Number.isFinite(v) && v > 0 && isTimeKey(k)) {
          out[k] = { __t: 'RelTime', dt: v - baseTime };
        } else {
          out[k] = serializeRunData(v, baseTime);
        }
      });
      return out;
    }
    return undefined;
  }

  function restoreRunData(val, baseTime) {
    if (val === null || val === undefined || typeof val !== 'object') return val;
    if (val.__t === 'Set') return new Set(Array.isArray(val.v) ? val.v : []);
    if (val.__t === 'Map') return new Map(Array.isArray(val.v) ? val.v : []);
    if (val.__t === 'RelTime') return Math.max(1, baseTime + (Number(val.dt) || 0));
    if (Array.isArray(val)) return val.map((item) => restoreRunData(item, baseTime));
    const out = {};
    Object.keys(val).forEach((k) => {
      out[k] = restoreRunData(val[k], baseTime);
    });
    return out;
  }

  function readSaveData() {
    try {
      const raw = localStorage.getItem(STORAGE_SAVE_KEY);
      if (!raw) return null;
      const d = JSON.parse(raw);
      return d && d.version === 1 && Array.isArray(d.snake) && d.snake.length > 0 ? d : null;
    } catch {
      return null;
    }
  }

  function writeSaveData(data) {
    try {
      if (!data) {
        localStorage.removeItem(STORAGE_SAVE_KEY);
      } else {
        localStorage.setItem(STORAGE_SAVE_KEY, JSON.stringify(data));
      }
      return true;
    } catch {
      return false;
    }
  }

  function consumeSaveDupeDrop(ingId) {
    if (!S.activeSaveId) return true;
    const snap = readSaveData();
    if (!snap || snap.saveId !== S.activeSaveId) return true;
    if (!snap.dupeLedger) snap.dupeLedger = { drops: {}, eddi: 0, bossWinClaimed: false };
    const ledgerDrops = snap.dupeLedger.drops || (snap.dupeLedger.drops = {});
    if (!S.loadedFromSave) {
      ledgerDrops[ingId] = (ledgerDrops[ingId] || 0) + 1;
      writeSaveData(snap);
      return true;
    }
    if (!S.saveRunClaimed) S.saveRunClaimed = { drops: {}, eddi: 0 };
    const curRunCnt = S.saveRunClaimed.drops[ingId] || 0;
    const alreadyClaimed = ledgerDrops[ingId] || 0;
    S.saveRunClaimed.drops[ingId] = curRunCnt + 1;
    if (curRunCnt < alreadyClaimed) {
      return false;
    }
    ledgerDrops[ingId] = alreadyClaimed + 1;
    writeSaveData(snap);
    return true;
  }

  function consumeSaveDupeEddi(gain) {
    if (!S.activeSaveId || gain <= 0) return gain;
    const snap = readSaveData();
    if (!snap || snap.saveId !== S.activeSaveId) return gain;
    if (!snap.dupeLedger) snap.dupeLedger = { drops: {}, eddi: 0, bossWinClaimed: false };
    if (!S.loadedFromSave) {
      snap.dupeLedger.eddi = (snap.dupeLedger.eddi || 0) + gain;
      writeSaveData(snap);
      return gain;
    }
    if (!S.saveRunClaimed) S.saveRunClaimed = { drops: {}, eddi: 0 };
    const prevTaken = snap.dupeLedger.eddi || 0;
    const before = S.saveRunClaimed.eddi || 0;
    const after = before + gain;
    S.saveRunClaimed.eddi = after;
    if (after <= prevTaken) return 0;
    const net = before >= prevTaken ? gain : after - prevTaken;
    snap.dupeLedger.eddi = prevTaken + net;
    writeSaveData(snap);
    return net;
  }

  function consumeSaveDupeBossWin() {
    if (!S.activeSaveId) return true;
    const snap = readSaveData();
    if (!snap || snap.saveId !== S.activeSaveId) return true;
    if (!snap.dupeLedger) snap.dupeLedger = { drops: {}, eddi: 0, bossWinClaimed: false };
    if (snap.dupeLedger.bossWinClaimed) return false;
    snap.dupeLedger.bossWinClaimed = true;
    writeSaveData(snap);
    return true;
  }

  function getSaveRestrictionReason(wNow) {
    if (S.state !== 'playing' || S.isPaused) return 'Можно сохраняться только во время игры!';
    if (S.isPractice) return 'В режиме Практики сохранение недоступно';
    if (S.sandboxAdminUsed) return 'В песочнице сохранение отключено';
    if (S.dogBoss) return 'На секретном боссе сохраняться НЕЛЬЗЯ!';
    if (
      S.cutscene ||
      S.victoryCutscene ||
      S.bossMinigame ||
      (S.minesweeper && S.minesweeper.phase === 'intro') ||
      (S.timeStop && S.timeStop.phase === 'frozen') ||
      S.midasDeath ||
      (S.randomEffect && S.randomEffect.kind === 'fake_apples') ||
      (S.wormEvent && wNow < S.wormEvent.bsodUntil)
    ) {
      return 'Во время катсцены сохраняться нельзя!';
    }
    if (S.sansEvent || S.minosEvent || S.eyeEvent || S.twinsEvent || S.pvzEvent || S.jcEvent || S.homelanderEvent || S.redGauntlet4) {
      return 'Во время боя с боссом сохраняться нельзя!';
    }
    if (S.snakeBoss) {
      const sub = S.snakeBoss.subState || '';
      const cutSubs = new Set(['intro', 'transition_1_2', 'rainbow_cutscene', 'pizza_intro', 'powerup', 'shell_crack', 'phase3_2_intro', 'phase3_dissolve']);
      if (cutSubs.has(sub) && !(sub === 'phase3_dissolve' && S.snake2DefeatedInRun)) {
        return 'Во время катсцены Змеи 2 сохраняться нельзя!';
      }
    }
    return null;
  }

  function getBossSaveStage() {
    if (!S.snakeBoss) return null;
    const sub = S.snakeBoss.subState || '';
    if (sub === 'phase1') return 'boss_p1';
    if (sub === 'phase2') return 'boss_p2';
    if (sub === 'phase3_1') return 'boss_p3_1';
    if (sub === 'phase3_2') return 'boss_p3_2';
    if (sub === 'phase3_3_wait' || sub === 'phase3_3') return 'boss_p3_3';
    return null;
  }

  function getSaveLocationLabel(bossStage, room) {
    if (bossStage === 'boss_p1') return 'Змея 2 · 1 фаза';
    if (bossStage === 'boss_p2') return 'Змея 2 · 2 фаза';
    if (bossStage === 'boss_p3_1') return 'Змея 2 · 3.1';
    if (bossStage === 'boss_p3_2') return 'Змея 2 · 3.2';
    if (bossStage === 'boss_p3_3') return 'Змея 2 · 3.3';
    if (room === 'boss') return 'Синяя арена';
    if (room === 'escape') return 'Коридор 3.2';
    if (room === 'final') return 'Финал 3.3';
    if (room === 'survive') return 'Арена 2';
    if (room === 'boss') return 'Синяя арена';
    if (room === 'final') return 'Финал';
    return 'Арена 1';
  }

  function createSavePoint(hx, hy, gNow, wNow) {
    const err = getSaveRestrictionReason(wNow);
    if (err) {
      Fn.showEventToast('⭐ SAVE недоступен', err, '#f59e0b');
      return false;
    }
    if (gNow < (S.artRun.saveCdUntil || 0)) return false;

    const bossStage = getBossSaveStage();
    const surviveStage = !bossStage && S.currentRoom === 'survive'
      ? (S.redGauntlet3 ? 's2_p3' : S.redGauntlet2 ? 's2_p2' : S.redGauntlet ? 's2_p1' : null)
      : null;

    const evKeys = [
      'disaster', 'minesweeper', 'tetrisEvent', 'paintEvent', 'glitchEvent',
      'wormEvent', 'captchaEvent', 'timeStop', 'deathNote', 'shadowCloneEvent',
      'sniperEvent', 'midasEvent', 'greenEvent', 'randomEffect',
    ];
    const activeEvents = {};
    if (!bossStage && !surviveStage) {
      evKeys.forEach((k) => {
        if (S[k]) activeEvents[k] = serializeRunData(S[k], wNow);
      });
    }

    const remMs = (until, ref) => (until && until > ref ? until - ref : 0);
    const saveId = `${Date.now().toString(36)}_${Math.floor(Math.random() * 100000)}`;
    const artClone = {
      selectedWeaponSlot: S.artRun.selectedWeaponSlot,
      superpower: S.artRun.superpower,
      stand: S.artRun.stand,
      starPlatCharges: S.artRun.starPlatCharges,
      starPlatCdRem: remMs(S.artRun.starPlatCdUntil, gNow),
      stoneArmor: S.artRun.stoneArmor,
      stoneArmorActive: Boolean(S.artRun.stoneArmorActive),
      rickCharges: S.artRun.rickCharges,
      rickCdRem: remMs(S.artRun.rickCdUntil, gNow),
      parryCdRem: remMs(S.artRun.parryCdUntil, gNow),
      boxCdRem: remMs(S.artRun.boxCdUntil, gNow),
      diceCdRem: remMs(S.artRun.diceCdUntil, gNow),
      diceTurboRem: remMs(S.artRun.diceTurboUntil, gNow),
      diceEnemySpeedRem: remMs(S.artRun.diceEnemySpeedUntil, gNow),
      diceEnemySpeedMult: S.artRun.diceEnemySpeedMult || 1,
      yamatoCdRem: remMs(S.artRun.yamatoCdUntil, gNow),
      yamatoUltCdRem: remMs(S.artRun.yamatoUltCdUntil, gNow),
      blackShardCdRem: remMs(S.artRun.blackShardCdUntil, gNow),
      swoonCdRem: remMs(S.artRun.swoonCdUntil, gNow),
      swoonSlowRem: remMs(S.artRun.swoonSlowUntil, gNow),
      blasterCharges: typeof S.artRun.blasterCharges === 'number' ? S.artRun.blasterCharges : 4,
      blasterRechargeRem: remMs(S.artRun.blasterNextRechargeAt, gNow),
      laserCdRem: remMs(S.artRun.laserCdUntil, gNow),
      invisCdRem: remMs(S.artRun.invisCdUntil, gNow),
      sonicCdRem: remMs(S.artRun.sonicCdUntil, gNow),
      empCdRem: remMs(S.artRun.empCdUntil, gNow),
      gerUsed: Boolean(S.artRun.gerUsed),
      psychLevel: S.artRun.psychLevel || 0,
      psychRecoverRem: remMs(S.artRun.psychRecoverAt, gNow),
    };

    const snap = {
      version: 1,
      saveId,
      createdAt: Date.now(),
      difficulty: (S.settings && S.settings.difficulty) || 'normal',
      bossStage,
      surviveStage,
      locationLabel: getSaveLocationLabel(bossStage, S.currentRoom),
      chaosMode: Boolean(S.chaosMode),
      boardPurpleMix: S.boardPurpleMix || 0,
      cols: S.cols,
      rows: S.rows,
      cellSize: S.cellSize,
      currentRoom: S.currentRoom,
      mainDoorOpen: Boolean(S.mainDoorOpen),
      surviveDoorOpen: Boolean(S.surviveDoorOpen),
      escapeDoorOpen: Boolean(S.escapeDoorOpen),
      finalDoorOpen: Boolean(S.finalDoorOpen),
      finalSealed: Boolean(S.finalSealed),
      snake2DefeatedInRun: Boolean(S.snake2DefeatedInRun),
      score: S.score || 0,
      hearts: S.hearts,
      hp: Number.isFinite(S.hp) ? S.hp : (U.getMaxHp ? U.getMaxHp() : 100),
      goldenHearts: S.goldenHearts || 0,
      goldenShield: Boolean(S.goldenShield),
      riskPactActive: Boolean(S.riskPactActive),
      healProgress: S.healProgress || 0,
      healCombo: S.healCombo || 1,
      hasPortalGun: Boolean(S.hasPortalGun),
      enteredBossAtMaxPortal: Boolean(S.enteredBossAtMaxPortal),
      nextEffectScore: S.nextEffectScore || 5,
      nextRandomEffectRem: remMs(S.nextRandomEffectAt, gNow),
      snake: S.snake.map((s) => ({ x: s.x, y: s.y })),
      dir: { x: S.dir.x, y: S.dir.y },
      apples: serializeRunData(S.apples || [], wNow),
      rainbowApple: !bossStage && S.rainbowApple ? serializeRunData(S.rainbowApple, wNow) : null,
      surviveTimer: S.surviveTimer && !bossStage
        ? { elapsedMs: Math.max(0, wNow - S.surviveTimer.startTime), duration: S.surviveTimer.duration }
        : null,
      timers: {
        burnRem: remMs(S.burnDebuffUntil, wNow),
        invulnRem: remMs(S.invulnUntil, wNow),
        speedRem: remMs(S.speedPotionUntil, gNow),
        speedSlot: S.speedPotionSlotIdx,
        regenRem: remMs(S.regenPotionUntil, gNow),
        chronoRem: remMs(S.chronoPotionUntil, gNow),
        phantomRem: remMs(S.phantomPotionUntil, gNow),
        greedRem: remMs(S.greedPotionUntil, gNow),
        fireResistRem: remMs(S.fireResistUntil, gNow),
        rewindRem: remMs(S.rewindTotemUntil, gNow),
        randSpeedRem: remMs(S.randomSpeedBoostUntil, gNow),
        floweySpeedRem: remMs(S.floweySpeedUntil, gNow),
        floweySpeedMult: S.floweySpeedMult || 1,
      },
      activeEvents,
      artRun: artClone,
      saveBeacon: { x: hx, y: hy, room: S.currentRoom, bossStage },
      dupeLedger: { drops: {}, eddi: 0, bossWinClaimed: false },
    };

    if (!writeSaveData(snap)) {
      Fn.showEventToast('❌ Ошибка записи SAVE', 'Не удалось сохранить в память браузера', '#ef4444');
      return false;
    }

    S.activeSaveId = saveId;
    S.artRun.saveBeacon = snap.saveBeacon;
    S.artRun.saveCdUntil = gNow + 2000;
    S.flashColor = '#fef08a';
    S.flashAlpha = Math.max(S.flashAlpha, 0.34);
    if (window.SnakeAudio.playSavePoint) window.SnakeAudio.playSavePoint();
    Fn.spawnRing(hx, hy, '#facc15', 66);
    Fn.spawnParticles(hx, hy, '#fef08a', 20, 170, 3.2);
    refreshSaveUi();
    renderArtifactsHud();
    const diffLbl = getDifficulty().label;
    Fn.showEventToast('⭐ ФАЙЛ СОХРАНЁН', `${snap.locationLabel} · ${diffLbl} · Наполнено решимостью!`, '#facc15');
    return true;
  }

  function loadSavePoint() {
    const snap = readSaveData();
    if (!snap) return false;
    if (Fn.resetGame) Fn.resetGame();

    // Восстанавливаем сложность и фиксируем флаг загрузки SAVE (блокирует ачивки с нуля)
    if (C.DIFFICULTIES[snap.difficulty]) {
      S.settings.difficulty = snap.difficulty;
      U.saveSettings();
    }
    S.loadedFromSave = true;
    S.activeSaveId = snap.saveId;
    S.saveRunClaimed = { drops: {}, eddi: 0 };

    if (Fn.resetArtifactRunState) Fn.resetArtifactRunState();

    const now = getGameNow();
    const gNow = getGameNow();
    const wNow = getWorldNow();

    if (snap.chaosMode && Fn.expandArenaToChaos) {
      Fn.expandArenaToChaos(now);
      S.boardPurpleMix = snap.boardPurpleMix ?? 1;
    }

    S.cols = snap.cols || S.cols;
    S.rows = snap.rows || S.rows;
    S.cellSize = snap.cellSize || S.cellSize;
    S.currentRoom = snap.currentRoom || 'main';
    S.mainDoorOpen = Boolean(snap.mainDoorOpen);
    S.surviveDoorOpen = Boolean(snap.surviveDoorOpen);
    S.escapeDoorOpen = Boolean(snap.escapeDoorOpen);
    S.finalDoorOpen = Boolean(snap.finalDoorOpen);
    S.finalSealed = Boolean(snap.finalSealed);
    S.snake2DefeatedInRun = Boolean(snap.snake2DefeatedInRun);

    S.score = Math.max(0, Number(snap.score) || 0);
    if (DOM.scoreEl) DOM.scoreEl.textContent = String(S.score);
    S.goldenHearts = Math.max(0, Number(snap.goldenHearts) || 0);
    S.goldenShield = Boolean(snap.goldenShield);
    S.riskPactActive = Boolean(snap.riskPactActive);
    S.hearts = clamp(Number(snap.hearts) || getMaxHearts(), 1, getMaxHearts());
    S.hp = Number.isFinite(snap.hp) ? clamp(Number(snap.hp), 1, U.getMaxHp ? U.getMaxHp() : 133) : (S.hearts >= getMaxHearts() ? (U.getMaxHp ? U.getMaxHp() : 100) : S.hearts * 33);
    if (Fn.syncHeartsFromHp) Fn.syncHeartsFromHp();
    S.healProgress = Number(snap.healProgress) || 0;
    S.healCombo = Number(snap.healCombo) || 1;
    S.hasPortalGun = Boolean(snap.hasPortalGun);
    S.enteredBossAtMaxPortal = Boolean(snap.enteredBossAtMaxPortal);
    S.nextEffectScore = snap.nextEffectScore || 5;
    S.nextRandomEffectAt = snap.nextRandomEffectRem > 0 ? gNow + snap.nextRandomEffectRem : 0;

    S.snake = snap.snake.map((s) => ({ x: s.x, y: s.y }));
    S.prevSnake = S.snake.map((s) => ({ x: s.x, y: s.y }));
    S.dir = snap.dir ? { x: snap.dir.x, y: snap.dir.y } : { x: 1, y: 0 };
    S.inputQueue = [];
    S.apples = restoreRunData(snap.apples || [], wNow);

    const tm = snap.timers || {};
    S.burnDebuffUntil = tm.burnRem > 0 ? wNow + tm.burnRem : 0;
    S.invulnUntil = Math.max(wNow + 1000, tm.invulnRem > 0 ? wNow + tm.invulnRem : 0);
    S.speedPotionUntil = tm.speedRem > 0 ? gNow + tm.speedRem : 0;
    S.speedPotionSlotIdx = typeof tm.speedSlot === 'number' ? tm.speedSlot : -1;
    S.regenPotionUntil = tm.regenRem > 0 ? gNow + tm.regenRem : 0;
    S.chronoPotionUntil = tm.chronoRem > 0 ? gNow + tm.chronoRem : 0;
    S.phantomPotionUntil = tm.phantomRem > 0 ? gNow + tm.phantomRem : 0;
    S.greedPotionUntil = tm.greedRem > 0 ? gNow + tm.greedRem : 0;
    S.fireResistUntil = tm.fireResistRem > 0 ? gNow + tm.fireResistRem : 0;
    S.rewindTotemUntil = tm.rewindRem > 0 ? gNow + tm.rewindRem : 0;
    S.randomSpeedBoostUntil = tm.randSpeedRem > 0 ? gNow + tm.randSpeedRem : 0;
    S.floweySpeedUntil = tm.floweySpeedRem > 0 ? gNow + tm.floweySpeedRem : 0;
    S.floweySpeedMult = tm.floweySpeedMult || 1;

    // Восстанавливаем КД и заряды артефактов (без обнуления ульт / зарядов)
    const ar = snap.artRun || {};
    if (S.artRun) {
      S.artRun.selectedWeaponSlot = typeof ar.selectedWeaponSlot === 'number' ? ar.selectedWeaponSlot : -1;
      S.artRun.superpower = ar.superpower || null;
      S.artRun.stand = ar.stand || null;
      S.artRun.starPlatCharges = typeof ar.starPlatCharges === 'number' ? ar.starPlatCharges : 2;
      S.artRun.starPlatCdUntil = ar.starPlatCdRem > 0 ? gNow + ar.starPlatCdRem : 0;
      S.artRun.stoneArmor = ar.stoneArmor || 0;
      S.artRun.stoneArmorActive = Boolean(ar.stoneArmorActive);
      S.artRun.rickCharges = typeof ar.rickCharges === 'number' ? ar.rickCharges : 3;
      S.artRun.rickCdUntil = ar.rickCdRem > 0 ? gNow + ar.rickCdRem : 0;
      S.artRun.parryCdUntil = ar.parryCdRem > 0 ? gNow + ar.parryCdRem : 0;
      S.artRun.boxCdUntil = ar.boxCdRem > 0 ? gNow + ar.boxCdRem : 0;
      S.artRun.diceCdUntil = ar.diceCdRem > 0 ? gNow + ar.diceCdRem : 0;
      S.artRun.diceTurboUntil = ar.diceTurboRem > 0 ? gNow + ar.diceTurboRem : 0;
      S.artRun.diceEnemySpeedUntil = ar.diceEnemySpeedRem > 0 ? gNow + ar.diceEnemySpeedRem : 0;
      S.artRun.diceEnemySpeedMult = ar.diceEnemySpeedMult || 1;
      S.artRun.yamatoCdUntil = ar.yamatoCdRem > 0 ? gNow + ar.yamatoCdRem : 0;
      S.artRun.yamatoUltCdUntil = ar.yamatoUltCdRem > 0 ? gNow + ar.yamatoUltCdRem : 0;
      S.artRun.blackShardCdUntil = ar.blackShardCdRem > 0 ? gNow + ar.blackShardCdRem : 0;
      S.artRun.swoonCdUntil = ar.swoonCdRem > 0 ? gNow + ar.swoonCdRem : 0;
      S.artRun.swoonSlowUntil = ar.swoonSlowRem > 0 ? gNow + ar.swoonSlowRem : 0;
      S.artRun.blasterCharges = typeof ar.blasterCharges === 'number' ? ar.blasterCharges : 4;
      S.artRun.blasterNextRechargeAt = ar.blasterRechargeRem > 0 ? gNow + ar.blasterRechargeRem : 0;
      S.artRun.blasterCdUntil = S.artRun.blasterCharges <= 0 ? S.artRun.blasterNextRechargeAt : 0;
      S.artRun.laserCdUntil = ar.laserCdRem > 0 ? gNow + ar.laserCdRem : 0;
      S.artRun.invisCdUntil = ar.invisCdRem > 0 ? gNow + ar.invisCdRem : 0;
      S.artRun.sonicCdUntil = ar.sonicCdRem > 0 ? gNow + ar.sonicCdRem : 0;
      S.artRun.empCdUntil = ar.empCdRem > 0 ? gNow + ar.empCdRem : 0;
      S.artRun.gerUsed = Boolean(ar.gerUsed);
      S.artRun.psychLevel = ar.psychLevel || 0;
      S.artRun.psychRecoverAt = ar.psychRecoverRem > 0 ? gNow + ar.psychRecoverRem : 0;
      S.artRun.saveBeacon = snap.saveBeacon ? { ...snap.saveBeacon } : null;
      S.artRun.saveCdUntil = gNow + 1500;
    }

    // Восстанавливаем комнату, этап Арены 2, обычные бедствия или начало фазы Змеи 2
    const cs = S.cellSize || 18;
    if (snap.bossStage) {
      S.mainDoorOpen = true;
      S.surviveDoorOpen = true;
      S.apples = [];
      const len = Math.max(4, S.snake.length);
      if (snap.bossStage === 'boss_p3_3') {
        S.currentRoom = 'final';
        S.escapeDoorOpen = true;
        S.finalDoorOpen = true;
        S.snake = Array.from({ length: len }, (_, i) => ({ x: C.FINAL_XMIN + 5 - Math.min(4, i), y: 15 + Math.max(0, i - 4) }));
        S.prevSnake = S.snake.map((s) => ({ ...s }));
        S.dir = { x: 1, y: 0 };
        S.camX = C.FINAL_XMIN * cs + CANVAS_W / 2;
        S.camY = 15 * cs;
        if (Fn.startBossStage33Direct) Fn.startBossStage33Direct(wNow);
      } else if (snap.bossStage === 'boss_p3_2') {
        S.currentRoom = 'boss';
        S.escapeDoorOpen = true;
        S.snake = Array.from({ length: len }, (_, i) => ({ x: C.ESCAPE_XMIN + 4 - Math.min(3, i), y: 14 }));
        S.prevSnake = S.snake.map((s) => ({ ...s }));
        S.dir = { x: 1, y: 0 };
        S.camX = (C.ESCAPE_XMIN + 6) * cs;
        S.camY = 14.5 * cs;
        const b = Fn.createSnakeBossState ? Fn.createSnakeBossState(wNow) : null;
        if (b && Fn.createBossPhase3State && Fn.enterBossStage32Corridor) {
          S.snakeBoss = b;
          b.form = 'glitch';
          b.powered = true;
          b.hudVisible = true;
          b.wallBreakTriggered = true;
          b.hearts = 1;
          b.bossScore = 8;
          b.p3 = Fn.createBossPhase3State(wNow);
          Fn.enterBossStage32Corridor(wNow, b);
        } else if (Fn.startBossStage32Direct) {
          Fn.startBossStage32Direct(wNow);
        }
      } else {
        S.currentRoom = 'boss';
        S.snake = Array.from({ length: len }, (_, i) => ({ x: 96 - Math.min(4, i), y: 15 + Math.max(0, i - 4) }));
        S.prevSnake = S.snake.map((s) => ({ ...s }));
        S.dir = { x: 1, y: 0 };
        S.camX = clamp(96.5 * cs, 84 * cs + CANVAS_W / 2, 124 * cs - CANVAS_W / 2);
        S.camY = 15 * cs;
        if (snap.bossStage === 'boss_p1' && Fn.startBossPhase1Direct) Fn.startBossPhase1Direct(wNow, 0);
        else if (snap.bossStage === 'boss_p2' && Fn.startBossPhase2Direct) Fn.startBossPhase2Direct(wNow);
        else if (snap.bossStage === 'boss_p3_1' && Fn.startBossStage31Direct) Fn.startBossStage31Direct(wNow);
      }
      if (S.snake[0] && S.artRun) {
        S.artRun.saveBeacon = {
          x: (S.snake[0].x + 0.5) * cs,
          y: (S.snake[0].y + 0.5) * cs,
          room: S.currentRoom,
          bossStage: snap.bossStage,
        };
      }
    } else if (snap.currentRoom === 'survive') {
      S.camX = 38 * cs + CANVAS_W / 2;
      S.camY = CANVAS_H / 2;
      if (snap.surviveTimer) {
        S.surviveTimer = {
          startTime: wNow - (snap.surviveTimer.elapsedMs || 0),
          duration: snap.surviveTimer.duration || 120000,
        };
      }
      if (snap.rainbowApple) S.rainbowApple = restoreRunData(snap.rainbowApple, wNow);
      if (snap.surviveStage === 's2_p1' && Fn.startRedGauntlet) Fn.startRedGauntlet(wNow);
      else if (snap.surviveStage === 's2_p2' && Fn.startRedGauntlet2) Fn.startRedGauntlet2(wNow);
      else if (snap.surviveStage === 's2_p3' && Fn.startRedGauntlet3) Fn.startRedGauntlet3(wNow);
    } else {
      const head = S.snake[0];
      if (S.chaosMode && head) {
        if (S.currentRoom === 'boss') {
          S.camX = clamp((head.x + 0.5) * cs, 84 * cs + CANVAS_W / 2, 124 * cs - CANVAS_W / 2);
          S.camY = clamp((head.y + 0.5) * cs, -3 * cs + CANVAS_H / 2, 33 * cs - CANVAS_H / 2);
        } else if (S.currentRoom === 'escape') {
          S.camX = clamp((head.x + 4) * cs, (C.BOSS_XMAX + 1) * cs - CANVAS_W / 2, C.FINAL_XMIN * cs + CANVAS_W / 2);
          S.camY = 15 * cs;
        } else if (S.currentRoom === 'final') {
          S.camX = clamp((head.x + 0.5) * cs, C.FINAL_XMIN * cs + CANVAS_W / 2, (C.FINAL_XMAX + 1) * cs - CANVAS_W / 2);
          S.camY = clamp((head.y + 0.5) * cs, C.FINAL_YMIN * cs + CANVAS_H / 2, (C.FINAL_YMAX + 1) * cs - CANVAS_H / 2);
        } else {
          S.camX = CANVAS_W / 2;
          S.camY = CANVAS_H / 2;
        }
      } else {
        S.camX = CANVAS_W / 2;
        S.camY = CANVAS_H / 2;
      }
      if (snap.activeEvents) {
        Object.keys(snap.activeEvents).forEach((k) => {
          S[k] = restoreRunData(snap.activeEvents[k], wNow);
        });
      }
    }

    if (Fn.normalizeAlchemyLoadout) Fn.normalizeAlchemyLoadout();
    if (Fn.renderHudPotions) Fn.renderHudPotions(gNow);
    S.state = 'playing';
    S.isPaused = false;
    S.lastTickTime = gNow;
    if (Fn.getEffectiveTickMs) S.tickMs = Fn.getEffectiveTickMs();
    if (DOM.overlayEl) DOM.overlayEl.classList.add('hidden');
    if (DOM.pauseOverlay) DOM.pauseOverlay.classList.add('hidden');
    if (DOM.pauseBtn) {
      DOM.pauseBtn.classList.remove('paused');
      DOM.pauseBtn.classList.remove('hidden');
    }
    if (Fn.hideTipSticker) Fn.hideTipSticker();
    if (Fn.updateHeartsUI) Fn.updateHeartsUI();
    if (Fn.renderArtifactsHud) Fn.renderArtifactsHud();
    if (Fn.syncSettingsUI) Fn.syncSettingsUI();
    if (Fn.syncHandheldChrome) Fn.syncHandheldChrome();
    if (Fn.syncEventHudBar) Fn.syncEventHudBar(wNow);
    refreshSaveUi();

    const hx = S.snake[0] ? (S.snake[0].x + 0.5) * cs : S.camX;
    const hy = S.snake[0] ? (S.snake[0].y + 0.5) * cs : S.camY;
    S.flashColor = '#fef08a';
    S.flashAlpha = 0.42;
    if (window.SnakeAudio.playRespawn) window.SnakeAudio.playRespawn();
    Fn.spawnRing(hx, hy, '#facc15', 74);
    Fn.spawnParticles(hx, hy, '#fef08a', 22, 180, 3.4);
    const dLbl = getDifficulty().label;
    Fn.showEventToast('⭐ ЗАГРУЖЕН SAVE', `${snap.locationLabel} · ${dLbl} · Ачивки отключены в этом забеге`, '#facc15');
    return true;
  }

  function refreshSaveUi() {
    const snap = readSaveData();
    const hasSave = Boolean(snap);
    if (DOM.loadSaveBtn) {
      DOM.loadSaveBtn.classList.toggle('hidden', !hasSave);
      if (hasSave && DOM.loadSaveMetaEl) {
        const diff = C.DIFFICULTIES[snap.difficulty] ? C.DIFFICULTIES[snap.difficulty].label : snap.difficulty;
        DOM.loadSaveMetaEl.textContent = `· ${snap.locationLabel || 'Арена 1'} · ${diff}`;
      }
    }
    if (DOM.pauseLoadSaveBtn) {
      DOM.pauseLoadSaveBtn.classList.toggle('hidden', !hasSave);
    }
  }

  // ===== БОЕВАЯ СИСТЕМА И 4 ОРУЖИЯ-АРТЕФАКТА (ПАЧКА 2) =====
  const WEAPON_IDS = ['yamato', 'black_shard', 'crowbar', 'gaster_blaster', 'maw_of_infinity'];
  const MANUAL_WEAPON_IDS = ['yamato', 'black_shard', 'gaster_blaster', 'maw_of_infinity'];
  const WEAPON_CRIT_CHANCE = {
    yamato: 0.18,        // 18%
    black_shard: 0.01,   // 1%
    crowbar: 0.07,       // 7%
    gaster_blaster: 0.06,// 6%
    maw_of_infinity: 0.08// 8%
  };
  const BLUE_ARENA_W_PX = 40 * (C.BASE_CELL / 2); // 720 px (ширина синей арены 40 клеток)

  function getWeaponRangePx(id) {
    if (id === 'yamato') return BLUE_ARENA_W_PX * 0.75; // 540 px (3/4 синей арены)
    if (id === 'black_shard') return BLUE_ARENA_W_PX * 0.5; // 360 px (1/2 синей арены)
    if (id === 'crowbar') return (S.cellSize || 18) * 4.3;
    if (id === 'maw_of_infinity') return BLUE_ARENA_W_PX; // Вся Синяя арена (720 px)
    return Infinity; // Гастер-бластер бьёт через всю арену
  }

  function clampAimToRange(hx, hy, tx, ty, maxRange) {
    if (!Number.isFinite(maxRange)) return { x: tx, y: ty, clamped: false };
    const dx = tx - hx;
    const dy = ty - hy;
    const dist = Math.hypot(dx, dy);
    if (dist <= maxRange || dist < 1e-4) return { x: tx, y: ty, clamped: false };
    const s = maxRange / dist;
    return { x: hx + dx * s, y: hy + dy * s, clamped: true };
  }

  function isWeaponArtifactId(id) {
    return WEAPON_IDS.includes(id);
  }

  function screenToWorldPx(sx, sy) {
    const wNow = getWorldNow();
    const cam = Fn.getCameraTransform ? Fn.getCameraTransform(wNow) : { cx: S.camX, cy: S.camY, zoom: 1, angle: 0 };
    const z = cam.zoom || 1;
    let dx = (sx - CANVAS_W / 2) / z;
    let dy = (sy - CANVAS_H / 2) / z;
    if (cam.angle) {
      const c = Math.cos(-cam.angle);
      const s = Math.sin(-cam.angle);
      const rx = dx * c - dy * s;
      const ry = dx * s + dy * c;
      dx = rx;
      dy = ry;
    }
    return { x: dx + cam.cx, y: dy + cam.cy };
  }

  function getSelectedWeaponSlot(manualOnly = false) {
    if (!S.artifacts || !Array.isArray(S.artifacts.equipped) || !S.artRun) return -1;
    const pool = manualOnly ? MANUAL_WEAPON_IDS : WEAPON_IDS;
    const cur = S.artRun.selectedWeaponSlot;
    if (cur >= 0 && cur < 3 && pool.includes(S.artifacts.equipped[cur])) return cur;
    for (let i = 0; i < 3; i++) {
      if (MANUAL_WEAPON_IDS.includes(S.artifacts.equipped[i])) return i;
    }
    if (!manualOnly) {
      for (let i = 0; i < 3; i++) {
        if (S.artifacts.equipped[i] === 'crowbar') return i;
      }
    }
    return -1;
  }

  function getCombatTargets(wholeArena = false) {
    const targets = [];
    const viewL = S.camX - CANVAS_W / 2 - 40;
    const viewR = S.camX + CANVAS_W / 2 + 40;
    const viewT = S.camY - CANVAS_H / 2 - 40;
    const viewB = S.camY + CANVAS_H / 2 + 40;
    const head = S.snake && S.snake[0];
    const rb = wholeArena && head && Fn.getRoomBounds ? Fn.getRoomBounds(head.x, head.y) : null;
    const cs = S.cellSize || 18;
    const inView = (x, y) => {
      if (!wholeArena) return true;
      if (x >= viewL && x <= viewR && y >= viewT && y <= viewB) return true;
      if (rb) {
        return x >= rb.xMin * cs - 60 && x <= (rb.xMax + 1) * cs + 60 && y >= rb.yMin * cs - 60 && y <= (rb.yMax + 1) * cs + 60;
      }
      return false;
    };

    if (S.eyeEvent && inView(S.eyeEvent.x, S.eyeEvent.y)) {
      const e = S.eyeEvent;
      if (typeof e.combatHp !== 'number') {
        e.combatMaxHp = 50;
        e.combatHp = e.phase === 2 ? 25 : 50;
      }
      targets.push({ key: 'eye', type: 'eye', ref: e, x: e.x, y: e.y, r: S.cellSize * 1.45, hp: e.combatHp, maxHp: e.combatMaxHp || 50, color: '#ef4444', name: 'Глаз Ктулху', isBoss: true });
    }
    if (S.twinsEvent) {
      if (S.twinsEvent.spaz && S.twinsEvent.spaz.alive && inView(S.twinsEvent.spaz.x, S.twinsEvent.spaz.y)) {
        const sp = S.twinsEvent.spaz;
        if (typeof sp.combatHp !== 'number') {
          sp.combatMaxHp = 50;
          sp.combatHp = sp.phase === 2 ? 25 : 50;
        }
        targets.push({ key: 'twins_spaz', type: 'twins_spaz', ref: sp, x: sp.x, y: sp.y, r: S.cellSize * 1.4, hp: sp.combatHp, maxHp: sp.combatMaxHp || 50, color: '#22c55e', name: 'Спазматизм', isBoss: true });
      }
      if (S.twinsEvent.ret && S.twinsEvent.ret.alive && inView(S.twinsEvent.ret.x, S.twinsEvent.ret.y)) {
        const rt = S.twinsEvent.ret;
        if (typeof rt.combatHp !== 'number') {
          rt.combatMaxHp = 50;
          rt.combatHp = rt.phase === 2 ? 25 : 50;
        }
        targets.push({ key: 'twins_ret', type: 'twins_ret', ref: rt, x: rt.x, y: rt.y, r: S.cellSize * 1.4, hp: rt.combatHp, maxHp: rt.combatMaxHp || 50, color: '#ef4444', name: 'Ретиназер', isBoss: true });
      }
    }
    if (S.sansEvent && inView(CANVAS_W / 2, 45)) {
      const se = S.sansEvent;
      if (typeof se.combatHp !== 'number') {
        se.combatMaxHp = 50;
        se.combatHp = 50;
      }
      targets.push({ key: 'sans', type: 'sans', ref: se, x: CANVAS_W / 2, y: 45, r: 34, hp: se.combatHp, maxHp: se.combatMaxHp || 50, color: '#38bdf8', name: 'Санс', isBoss: true });
    }
    if (S.minosEvent && inView(S.minosEvent.x, S.minosEvent.y)) {
      const me = S.minosEvent;
      if (typeof me.combatHp !== 'number') {
        me.combatMaxHp = 50;
        me.combatHp = 50;
      }
      targets.push({ key: 'minos', type: 'minos', ref: me, x: me.x, y: me.y, r: S.cellSize * 1.4, hp: me.combatHp, maxHp: me.combatMaxHp || 50, color: '#00e5ff', name: 'Минос Прайм', isBoss: true });
    }
    if (S.homelanderEvent && S.homelanderEvent.state !== 'defeat' && inView(S.homelanderEvent.x, S.homelanderEvent.y)) {
      const hl = S.homelanderEvent;
      if (typeof hl.combatHp !== 'number') {
        hl.combatMaxHp = 50;
        hl.combatHp = Math.max(1, Math.round((hl.hp / (hl.maxHp || 3)) * 50));
      }
      targets.push({ key: 'homelander', type: 'homelander', ref: hl, x: hl.x, y: hl.y, r: S.cellSize * 1.5, hp: hl.combatHp, maxHp: hl.combatMaxHp || 50, color: '#facc15', name: 'Хоумлендер', isBoss: true });
    }
    if (S.pvzEvent && Array.isArray(S.pvzEvent.zombies)) {
      for (let i = 0; i < S.pvzEvent.zombies.length; i++) {
        const z = S.pvzEvent.zombies[i];
        if (!z || !inView(z.x, z.y)) continue;
        if (typeof z.combatHp !== 'number') {
          z.combatMaxHp = z.kind === 'football' ? 12 : z.kind === 'cone' ? 7 : 4;
          z.combatHp = z.combatMaxHp;
        }
        targets.push({ key: `pvz_${i}`, type: 'pvz_zombie', ref: z, idx: i, x: z.x, y: z.y, r: S.cellSize * 1.45, hp: z.combatHp, maxHp: z.combatMaxHp, color: '#84cc16', name: 'Зомби', isBoss: false });
      }
    }
    if (S.redGauntlet4 && (!S.redGauntlet4.room || S.redGauntlet4.room === S.currentRoom)) {
      const g4 = S.redGauntlet4;
      if (typeof g4.combatHp !== 'number') {
        g4.combatMaxHp = 100;
        g4.combatHp = 100;
      }
      if (inView(g4.kx, g4.ky)) {
        targets.push({ key: 'knight_main', type: 'knight_main', ref: g4, x: g4.kx, y: g4.ky, r: S.cellSize * 1.7, hp: g4.combatHp, maxHp: g4.combatMaxHp || 100, color: '#e2e8f0', name: 'Рокочущий Рыцарь', isBoss: false });
      }
      if (Array.isArray(g4.extraKnights)) {
        for (let i = 0; i < g4.extraKnights.length; i++) {
          const ek = g4.extraKnights[i];
          if (!ek || !inView(ek.kx, ek.ky)) continue;
          if (typeof ek.combatHp !== 'number') {
            ek.combatMaxHp = 75;
            ek.combatHp = 75;
          }
          targets.push({ key: `knight_ex_${i}`, type: 'knight_extra', ref: ek, idx: i, x: ek.kx, y: ek.ky, r: S.cellSize * 1.65, hp: ek.combatHp, maxHp: ek.combatMaxHp || 75, color: '#e2e8f0', name: 'Тень Рыцаря', isBoss: false });
        }
      }
    }
    if (S.snakeBoss && Array.isArray(S.snakeBoss.segments) && S.snakeBoss.segments.length > 0) {
      const b = S.snakeBoss;
      const blockedSub = ['intro', 'rainbow_cutscene', 'shell_crack', 'phase3_dissolve', 'victory_cutscene'];
      if (!blockedSub.includes(b.subState || '')) {
        const bh = b.segments[0];
        const bx = (bh.x + 0.5) * S.cellSize;
        const by = (bh.y + 0.5) * S.cellSize;
        targets.push({ key: 'snake_boss', type: 'snake_boss', ref: b, x: bx, y: by, r: S.cellSize * 1.25, hp: 15, maxHp: 15, color: '#ef4444', name: 'Змея 2', isSnakeBoss: true });
      }
    }
    if (S.dogBoss && !S.dogBoss.defeated) {
      [S.dogBoss.mainWorm, S.dogBoss.secondWorm].forEach((w) => {
        if (!w || w.hp <= 0 || !Array.isArray(w.segments) || w.segments.length === 0) return;
        const dh = w.segments[0];
        targets.push({
          key: w.id,
          type: 'dog_boss',
          ref: w,
          x: dh.x,
          y: dh.y,
          r: w.phase === 2 ? 26 : 22,
          hp: w.hp,
          maxHp: w.maxHp,
          color: w.isInfernum ? '#f43f5e' : '#c084fc',
          name: w.name || 'Пожиратель Богов',
          isDogBoss: true,
        });
      });
    }
    return targets;
  }

  function getDogHitZone(b, idx) {
    if (!b || !Array.isArray(b.segments) || b.segments.length === 0) return 'body';
    if (idx <= 1) return 'head';
    if (idx >= b.segments.length - 3) return 'tail';
    return 'body';
  }

  function getSnakeBossHitPoint(b, refX, refY, preferWeakRadius = 0) {
    if (!b || !Array.isArray(b.segments) || b.segments.length === 0) return null;
    const isDogPx = Boolean(b.id === 'dog_main' || b.id === 'dog_second');
    let best = null;
    let bestD = Infinity;
    let bestWeak = null;
    let bestWeakD = Infinity;
    for (let i = 0; i < b.segments.length; i++) {
      if (b.segments[i].dead) continue;
      const sx = isDogPx ? b.segments[i].x : (b.segments[i].x + 0.5) * S.cellSize;
      const sy = isDogPx ? b.segments[i].y : (b.segments[i].y + 0.5) * S.cellSize;
      const d = Math.hypot(sx - refX, sy - refY);
      const hitZone = isDogPx ? getDogHitZone(b, i) : 'body';
      if (d < bestD) {
        bestD = d;
        best = { x: sx, y: sy, dist: d, idx: i, hitZone };
      }
      if (isDogPx && preferWeakRadius > 0 && (hitZone === 'head' || hitZone === 'tail') && d <= preferWeakRadius && d < bestWeakD) {
        bestWeakD = d;
        bestWeak = { x: sx, y: sy, dist: d, idx: i, hitZone };
      }
    }
    return bestWeak || best;
  }

  function getAutoAimTargetPx(hx, hy, _gNow, weaponId = null) {
    const targets = getCombatTargets(false);
    if (targets.length === 0) {
      const reach = S.cellSize * 5.5;
      return {
        x: hx + (S.dir ? S.dir.x : 1) * reach,
        y: hy + (S.dir ? S.dir.y : 0) * reach,
        target: null,
      };
    }
    const maxR = weaponId ? getWeaponRangePx(weaponId) : Infinity;
    let best = null;
    let bestScore = Infinity;
    targets.forEach((t) => {
      let tx = t.x;
      let ty = t.y;
      if (t.isSnakeBoss || t.isDogBoss) {
        const pt = getSnakeBossHitPoint(t.ref, hx, hy, Number.isFinite(maxR) ? maxR + t.r : 1000);
        if (pt) { tx = pt.x; ty = pt.y; }
      }
      const d = Math.hypot(tx - hx, ty - hy);
      const outPenalty = Number.isFinite(maxR) && d - t.r > maxR ? 2000 : 0;
      const score = d + outPenalty + (t.isSnakeBoss ? 35 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = { x: tx, y: ty, target: t };
      }
    });
    if (!best) return { x: hx + S.cellSize * 4, y: hy, target: targets[0] };
    if (Number.isFinite(maxR)) {
      const cPt = clampAimToRange(hx, hy, best.x, best.y, maxR);
      best.x = cPt.x;
      best.y = cPt.y;
    }
    return best;
  }

  function clearCombatProjectiles(matcher) {
    const sweep = (arr, color) => {
      if (!Array.isArray(arr)) return;
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i];
        if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') continue;
        if (matcher(p.x, p.y)) {
          Fn.spawnParticles(p.x, p.y, color, 5, 110, 2.3);
          arr.splice(i, 1);
        }
      }
    };
    if (S.timeStop) sweep(S.timeStop.knives, '#fde047');
    if (S.homelanderEvent) sweep(S.homelanderEvent.punches, '#ef4444');
    if (S.sniperEvent) sweep(S.sniperEvent.bullets, '#f97316');
    if (S.twinsEvent) {
      sweep(S.twinsEvent.fireballs, '#22c55e');
      sweep(S.twinsEvent.bolts, '#ef4444');
    }
    if (S.dogBoss && Array.isArray(S.dogBoss.projectiles)) {
      sweep(S.dogBoss.projectiles, '#c084fc');
    }
    if (S.redGauntlet2) sweep(S.redGauntlet2.ricochets, '#ff2a55');
    if (S.redGauntlet3) sweep(S.redGauntlet3.ricochets, '#ff2a55');
    if (S.redGauntlet4) {
      sweep(S.redGauntlet4.stars, '#e2e8f0');
      sweep(S.redGauntlet4.shards, '#cbd5e1');
    }
    if (S.randomEffect && S.randomEffect.kind === 'pinball') sweep(S.randomEffect.balls, '#38bdf8');
    if (S.minosEvent && S.minosEvent.orb && matcher(S.minosEvent.orb.x, S.minosEvent.orb.y)) {
      Fn.spawnParticles(S.minosEvent.orb.x, S.minosEvent.orb.y, '#00e5ff', 10, 150, 2.8);
      S.minosEvent.orb = null;
    }
  }

  function spawnDamagePopup(x, y, text, color, isCrit = false) {
    if (!S.artRun) return;
    const gNow = getGameNow();
    S.artRun.damagePopups.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y - (isCrit ? 16 : 10),
      vy: isCrit ? -52 : -42,
      text,
      color: isCrit ? '#fde047' : color,
      isCrit,
      startAt: gNow,
      until: gNow + (isCrit ? 950 : 760),
    });
    if (S.artRun.damagePopups.length > 26) S.artRun.damagePopups.shift();
  }

  function applyWeaponDamageToTarget(t, rawDmg, opts = {}) {
    if (!t || !t.ref) return false;
    const gNow = getGameNow();
    const wNow = getWorldNow();
    const color = opts.color || '#ffffff';
    const critChance = opts.weaponId ? (WEAPON_CRIT_CHANCE[opts.weaponId] || 0) : 0;
    const isCrit = !opts.noCrit && (opts.forceCrit === true || (critChance > 0 && Math.random() < critChance));
    const critMult = isCrit ? 2 : 1;

    if (t.isSnakeBoss) {
      const b = t.ref;
      const hx = opts.hitX !== undefined ? opts.hitX : t.x;
      const hy = opts.hitY !== undefined ? opts.hitY : t.y;
      if (b.subState === 'phase3_2' || b.subState === 'phase3_2_intro') {
        b.stunCharge = 0;
        spawnDamagePopup(hx, hy, 'ИММУН', '#94a3b8');
        Fn.spawnParticles(hx, hy, '#94a3b8', 5, 110, 2.2);
        return true;
      }
      if (gNow < (b.weaponStunImmuneUntil || 0)) {
        spawnDamagePopup(hx, hy, 'ИММУН', '#94a3b8');
        Fn.spawnParticles(hx, hy, '#94a3b8', 5, 110, 2.2);
        return true;
      }
      const stunAdd = rawDmg * critMult;
      b.stunCharge = (b.stunCharge || 0) + stunAdd;
      if (isCrit) {
        if (window.SnakeAudio.playWeaponCrit) window.SnakeAudio.playWeaponCrit();
        Fn.spawnRing(hx, hy, '#fde047', 46);
      }
      spawnDamagePopup(hx, hy, `${isCrit ? '💥 КРИТ ' : ''}⚡${Math.min(15, Math.round(b.stunCharge))}/15`, '#facc15', isCrit);
      Fn.spawnParticles(hx, hy, isCrit ? '#fef08a' : '#facc15', isCrit ? 12 : 7, 130, 2.5);
      if (b.stunCharge >= 15 || opts.isUlt) {
        b.stunCharge = 0;
        const stunMs = opts.isUlt ? 3200 : 2200;
        b.empGlitchUntil = Math.max(b.empGlitchUntil || 0, gNow + stunMs);
        b.weaponStunImmuneUntil = gNow + stunMs + 4200;
        Fn.spawnRing(hx, hy, '#facc15', 74);
        Fn.spawnParticles(hx, hy, '#fef08a', 18, 200, 3.6);
        Fn.showEventToast('⚡ ЗМЕЯ 2 ОГЛУШЕНА!', `Паралич босса на ${(stunMs / 1000).toFixed(1)}с!`, '#facc15');
      }
      return true;
    }

    if (t.isDogBoss) {
      const hx = opts.hitX !== undefined ? opts.hitX : t.x;
      const hy = opts.hitY !== undefined ? opts.hitY : t.y;
      const baseDmg = rawDmg * critMult;
      if (isCrit && window.SnakeAudio.playWeaponCrit) {
        window.SnakeAudio.playWeaponCrit();
        Fn.spawnRing(hx, hy, '#fde047', 48);
      }
      if (Fn.damageDogWorm) {
        Fn.damageDogWorm(t.ref, baseDmg, isCrit, {
          color,
          hitX: hx,
          hitY: hy,
          weaponId: opts.weaponId,
          hitZone: opts.isUlt ? 'aoe' : (opts.hitZone || 'body'),
        });
      }
      return true;
    }

    // Обычные боссы скейлятся: ульты не ваншотят с фулл ХП, но наносят ощутимый пробой
    let dmg = rawDmg * critMult;
    if (t.isBoss) {
      if (opts.ultCap && dmg > opts.ultCap) dmg = opts.ultCap;
    }
    t.ref.combatHp = Math.max(0, (typeof t.ref.combatHp === 'number' ? t.ref.combatHp : t.maxHp) - dmg);
    t.ref.combatHitAt = gNow;
    if (isCrit) {
      if (window.SnakeAudio.playWeaponCrit) window.SnakeAudio.playWeaponCrit();
      Fn.spawnRing(t.x, t.y, '#fde047', t.r * 1.45);
      Fn.spawnParticles(t.x, t.y, '#fef08a', 14, 190, 3.4);
    }
    spawnDamagePopup(t.x, t.y - t.r * 0.4, isCrit ? `💥 КРИТ -${dmg}!` : `-${dmg}`, color, isCrit);
    Fn.spawnParticles(t.x, t.y, color, Math.min(14, 5 + Math.floor(dmg / 3)), 155, 2.8);

    if (t.ref.combatHp > 0) {
      if (t.type === 'homelander') {
        t.ref.hp = Math.max(1, Math.ceil((t.ref.combatHp / (t.ref.combatMaxHp || 50)) * (t.ref.maxHp || 3)));
      }
      return true;
    }

    // Победа над целью по боевым ХП
    if (t.type === 'eye' && Fn.completeEyeEvent) {
      Fn.completeEyeEvent();
    } else if (t.type === 'twins_spaz' && Fn.killTwinsEye) {
      Fn.killTwinsEye('spaz');
    } else if (t.type === 'twins_ret' && Fn.killTwinsEye) {
      Fn.killTwinsEye('ret');
    } else if (t.type === 'sans' && Fn.completeSansEvent) {
      Fn.completeSansEvent();
    } else if (t.type === 'minos' && Fn.completeMinosEvent) {
      Fn.completeMinosEvent();
    } else if (t.type === 'homelander' && S.homelanderEvent) {
      S.homelanderEvent.hp = 0;
      S.homelanderEvent.state = 'defeat';
      S.homelanderEvent.stateAt = wNow;
      S.homelanderEvent.anim = 'ko_tumble';
      Fn.spawnRing(t.x, t.y, '#facc15', 70);
    } else if (t.type === 'pvz_zombie' && S.pvzEvent && Array.isArray(S.pvzEvent.zombies)) {
      const idx = S.pvzEvent.zombies.indexOf(t.ref);
      if (idx >= 0) {
        const z = S.pvzEvent.zombies[idx];
        S.pvzEvent.zombies.splice(idx, 1);
        S.pvzEvent.mowedCount = (S.pvzEvent.mowedCount || 0) + 1;
        if (Array.isArray(S.pvzEvent.flyingZombies)) {
          S.pvzEvent.flyingZombies.push({
            kind: z.kind,
            x: z.x,
            y: z.y,
            vx: 140 + Math.random() * 140,
            vy: -240 - Math.random() * 110,
            rot: 0,
            vRot: (Math.random() < 0.5 ? 1 : -1) * 11,
            until: wNow + 720,
          });
        }
        const pts = Math.round(12 * getDifficulty().scoreMult);
        S.score += pts;
        if (window.SnakeAudio.playPvzSplat) window.SnakeAudio.playPvzSplat();
      }
    } else if (t.type === 'knight_extra' && S.redGauntlet4 && Array.isArray(S.redGauntlet4.extraKnights)) {
      const idx = S.redGauntlet4.extraKnights.indexOf(t.ref);
      if (idx >= 0) {
        Fn.spawnRing(t.x, t.y, '#f8fafc', 72);
        Fn.spawnParticles(t.x, t.y, '#ef4444', 20, 200, 3.6);
        S.redGauntlet4.extraKnights.splice(idx, 1);
      }
    } else if (t.type === 'knight_main' && S.redGauntlet4) {
      const g4 = S.redGauntlet4;
      Fn.spawnRing(t.x, t.y, '#f8fafc', 86);
      Fn.spawnParticles(t.x, t.y, '#ef4444', 24, 220, 4);
      if (Array.isArray(g4.extraKnights) && g4.extraKnights.length > 0) {
        const promo = g4.extraKnights.shift();
        g4.kx = promo.kx;
        g4.ky = promo.ky;
        g4.combatHp = promo.combatHp || 75;
        g4.combatMaxHp = promo.combatMaxHp || 75;
      } else {
        g4.startTime = wNow - g4.duration;
        Fn.showEventToast('⚔️ РЫЦАРЬ ПОВЕРЖЕН!', 'Рокочущий Рыцарь рассечён в бою!', '#f8fafc');
      }
    }
    return true;
  }

  function damageTargetsNearPoint(tx, ty, radius, rawDmg, opts = {}) {
    const targets = getCombatTargets(false);
    let hits = 0;
    targets.forEach((t) => {
      if (t.isSnakeBoss || t.isDogBoss) {
        const pt = getSnakeBossHitPoint(t.ref, tx, ty, radius + t.r);
        if (pt && pt.dist <= radius + t.r) {
          applyWeaponDamageToTarget(t, rawDmg, Object.assign({}, opts, { hitX: pt.x, hitY: pt.y, hitZone: pt.hitZone }));
          hits++;
        }
      } else if (Math.hypot(t.x - tx, t.y - ty) <= radius + t.r) {
        applyWeaponDamageToTarget(t, rawDmg, opts);
        hits++;
      }
    });
    return hits;
  }

  function fireWeaponNormal(id, rawTx, rawTy, gNow) {
    if (!S.artRun) return false;
    const head = S.snake[0];
    const hx = head ? (head.x + 0.5) * S.cellSize : CANVAS_W / 2;
    const hy = head ? (head.y + 0.5) * S.cellSize : CANVAS_H / 2;
    const aimed = clampAimToRange(hx, hy, rawTx, rawTy, getWeaponRangePx(id));
    const tx = aimed.x;
    const ty = aimed.y;

    if (id === 'yamato') {
      if (gNow < S.artRun.yamatoCdUntil) return false;
      S.artRun.yamatoCdUntil = gNow + 750;
      const ang = Math.atan2(ty - hy, tx - hx) + (Math.random() - 0.5) * 0.35;
      S.artRun.weaponSlashes.push({
        x: tx,
        y: ty,
        angle: ang + Math.PI * 0.16,
        len: 152,
        width: 14,
        curve: (Math.random() < 0.5 ? 1 : -1) * (18 + Math.random() * 10),
        color: '#38bdf8',
        core: '#ffffff',
        kind: 'yamato',
        startAt: gNow,
        until: gNow + 240,
      });
      if (window.SnakeAudio.playYamatoSlash) window.SnakeAudio.playYamatoSlash();
      Fn.spawnRing(tx, ty, '#38bdf8', 60);
      Fn.spawnParticles(tx, ty, '#bae6fd', 14, 185, 2.9);
      clearCombatProjectiles((px, py) => Math.hypot(px - tx, py - ty) <= 66);
      damageTargetsNearPoint(tx, ty, 58, 8, { color: '#38bdf8', weaponId: 'yamato' });
      renderArtifactsHud();
      return true;
    }

    if (id === 'black_shard') {
      if (gNow < S.artRun.blackShardCdUntil) return false;
      S.artRun.blackShardCdUntil = gNow + 200;
      const ang = Math.atan2(ty - hy, tx - hx) + (Math.random() - 0.5) * 1.15;
      S.artRun.weaponSlashes.push({
        x: tx,
        y: ty,
        angle: ang,
        len: 92,
        width: 9,
        curve: (Math.random() < 0.5 ? 1 : -1) * 12,
        color: '#ef4444',
        core: '#ffffff',
        kind: 'black_shard',
        startAt: gNow,
        until: gNow + 190,
      });
      if (window.SnakeAudio.playBlackShardCut) window.SnakeAudio.playBlackShardCut();
      Fn.spawnParticles(tx, ty, '#ef4444', 6, 120, 2.2);
      clearCombatProjectiles((px, py) => Math.hypot(px - tx, py - ty) <= 42);
      damageTargetsNearPoint(tx, ty, 44, 2, { color: '#ef4444', weaponId: 'black_shard' });
      renderArtifactsHud();
      return true;
    }

    if (id === 'gaster_blaster') {
      const charges = typeof S.artRun.blasterCharges === 'number' ? S.artRun.blasterCharges : 4;
      if (charges <= 0 || S.artRun.playerBlasters.length >= 4) {
        if (charges <= 0) {
          const rem = Math.max(1, Math.ceil(((S.artRun.blasterNextRechargeAt || gNow) - gNow) / 1000));
          Fn.showEventToast('💀 Бластеры заряжаются', `Следующий через ${rem}с`, '#38bdf8');
        }
        return false;
      }
      S.artRun.blasterCharges = charges - 1;
      if (!S.artRun.blasterNextRechargeAt || S.artRun.blasterNextRechargeAt <= gNow) {
        S.artRun.blasterNextRechargeAt = gNow + 850;
      }
      S.artRun.blasterCdUntil = S.artRun.blasterCharges <= 0 ? S.artRun.blasterNextRechargeAt : 0;

      const baseAng = Math.atan2(ty - hy, tx - hx);
      const seq = (S.artRun.blasterSeqIdx || 0) % 4;
      S.artRun.blasterSeqIdx = seq + 1;
      const fanOffsets = [
        { back: 20, side: 0 },
        { back: 26, side: -28 },
        { back: 26, side: 28 },
        { back: 34, side: (Math.random() < 0.5 ? -44 : 44) },
      ][seq];
      const bx = hx - Math.cos(baseAng) * fanOffsets.back - Math.sin(baseAng) * fanOffsets.side;
      const by = hy - Math.sin(baseAng) * fanOffsets.back + Math.cos(baseAng) * fanOffsets.side;
      const ang = Math.atan2(ty - by, tx - bx);
      const warnMs = 190;
      const activeMs = 430;
      S.artRun.playerBlasters.push({
        x: bx,
        y: by,
        angle: ang,
        startAt: gNow,
        warnMs,
        activeMs,
        until: gNow + warnMs + activeMs,
        fired: false,
        hitSet: {},
      });
      if (window.SnakeAudio.playPlayerGasterBlaster) window.SnakeAudio.playPlayerGasterBlaster();
      Fn.spawnParticles(bx, by, '#bae6fd', 8, 120, 2.4);
      renderArtifactsHud();
      return true;
    }

    if (id === 'maw_of_infinity') {
      if (gNow < (S.artRun.mawCdUntil || 0)) return false;
      S.artRun.mawCdUntil = gNow + 500;
      const step = (S.artRun.mawComboStep || 0) % 3;
      S.artRun.mawComboStep = (step + 1) % 3;
      const isTriple = Math.random() < 0.10;
      const mult = isTriple ? 3 : 1;
      const baseAng = Math.atan2(ty - hy, tx - hx);
      const swingDir = step % 2 === 0 ? 1 : -1;
      const isFirstLong = step === 0;
      const swingRadiusCells = isFirstLong ? (isTriple ? 11.5 : 8.2) : (isTriple ? 5.8 : 3.8);

      // Уникальная каноничная анимация взмаха меча Пасть Бесконечности
      S.artRun.mawSwings.push({
        x: hx,
        y: hy,
        tx,
        ty,
        angle: baseAng,
        dir: swingDir,
        step,
        isTriple,
        radiusCells: swingRadiusCells,
        startAt: gNow,
        until: gNow + (isTriple ? 360 : 280),
      });
      if (window.SnakeAudio.playMawSwing) window.SnakeAudio.playMawSwing(step, isTriple);
      else if (window.SnakeAudio.playYamatoSlash) window.SnakeAudio.playYamatoSlash();

      if (isTriple) {
        S.shakeIntensity = Math.max(S.shakeIntensity, 10);
        Fn.spawnRing(hx, hy, '#e879f9', 68);
        spawnDamagePopup(hx, hy - 18, '✦ Infinity ✦', '#c084fc', false);
      }

      const hitR = isFirstLong ? (isTriple ? 220 : 155) : (isTriple ? 110 : 68);
      Fn.spawnParticles(tx, ty, isTriple ? '#38bdf8' : '#e879f9', isTriple ? 20 : 12, 195, 3.1);
      damageTargetsNearPoint(tx, ty, hitR, 8 * mult, { color: isTriple ? '#f0abfc' : '#c084fc', weaponId: 'maw_of_infinity', forceCrit: isTriple });
      if (isFirstLong) {
        // Для длинного 1-го удара цепляем также середину дуги между змейкой и курсором
        const midX = lerp(hx, tx, 0.52);
        const midY = lerp(hy, ty, 0.52);
        damageTargetsNearPoint(midX, midY, hitR * 0.72, 8 * mult, { color: '#38bdf8', weaponId: 'maw_of_infinity' });
      }

      if (step === 1) {
        // 2-й удар комбо: 3 огненных шара (или 9 при ×3!)
        const fbCount = 3 * mult;
        const spread = isTriple ? 0.14 : 0.24;
        for (let k = 0; k < fbCount; k++) {
          const offset = k - (fbCount - 1) / 2;
          const a = baseAng + offset * spread;
          const spd = 460 + (k % 2) * 35;
          S.artRun.mawFireballs.push({
            x: hx + Math.cos(a) * 20,
            y: hy + Math.sin(a) * 20,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            r: isTriple ? 12 : 10,
            dmg: 4,
            isTriple,
            until: gNow + 1900,
            hitSet: {},
          });
        }
        if (window.SnakeAudio.playMawFireballs) window.SnakeAudio.playMawFireballs(isTriple);
        Fn.spawnRing(hx, hy, '#f43f5e', isTriple ? 72 : 48);
      } else if (step === 2) {
        // 3-й удар комбо: челюсти впиваются в курсор (200% урона, или 3 челюсти при ×3!)
        const jawOffsets = isTriple
          ? [{ dx: 0, dy: 0 }, { dx: -44, dy: -22 }, { dx: 44, dy: 22 }]
          : [{ dx: 0, dy: 0 }];
        jawOffsets.forEach((off, ji) => {
          S.artRun.mawJaws.push({
            x: tx + off.dx,
            y: ty + off.dy,
            scale: isTriple ? 1.45 : 1.18,
            startAt: gNow + ji * 45,
            until: gNow + ji * 45 + 480,
          });
        });
        Fn.spawnRing(tx, ty, '#a855f7', isTriple ? 115 : 80);
        Fn.spawnRing(tx, ty, '#38bdf8', isTriple ? 82 : 52);
        Fn.spawnParticles(tx, ty, '#f43f5e', isTriple ? 30 : 20, 240, 3.6);
        S.shakeIntensity = Math.max(S.shakeIntensity, isTriple ? 14 : 8);
        if (window.SnakeAudio.playMawBite) window.SnakeAudio.playMawBite(isTriple);
        else if (window.SnakeAudio.playBossRoar) window.SnakeAudio.playBossRoar(false);
        const hitAny = damageTargetsNearPoint(tx, ty, isTriple ? 130 : 82, 16 * mult, { color: '#f43f5e', weaponId: 'maw_of_infinity', forceCrit: isTriple });
        if (hitAny > 0) {
          S.artRun.divineHellfireUntil = Math.max(S.artRun.divineHellfireUntil || 0, gNow + 4000);
          if (!S.artRun.divineHellfireTickAt) S.artRun.divineHellfireTickAt = gNow + 1000;
        }
      }

      renderArtifactsHud();
      return true;
    }

    return false;
  }

  function triggerWeaponUlt(id, tx, ty, gNow) {
    if (!S.artRun) return false;
    const now = getGameNow();

    if (id === 'yamato') {
      if (gNow < S.artRun.yamatoUltCdUntil) return false;
      S.artRun.yamatoUltCdUntil = gNow + 24000;
      S.artRun.yamatoCdUntil = Math.max(S.artRun.yamatoCdUntil, gNow + 750);
      const cx = S.camX;
      const cy = S.camY;
      const slashes = [];
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI + (Math.random() - 0.5) * 0.45;
        const ox = cx + (Math.random() - 0.5) * (CANVAS_W * 0.72);
        const oy = cy + (Math.random() - 0.5) * (CANVAS_H * 0.72);
        slashes.push({ cx: ox, cy: oy, ang, len: 520 });
      }
      const cracks = [];
      for (let c = 0; c < 14; c++) {
        const ang = (c / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
        const pts = [{ x: cx, y: cy }];
        let px = cx;
        let py = cy;
        for (let seg = 0; seg < 4; seg++) {
          const slen = 70 + Math.random() * 85;
          const b = ang + (Math.random() - 0.5) * 0.35;
          px += Math.cos(b) * slen;
          py += Math.sin(b) * slen;
          pts.push({ x: px, y: py });
        }
        cracks.push(pts);
      }
      S.artRun.judgementCutFx = { startAt: gNow, until: gNow + 950, cx, cy, slashes, cracks };
      S.impactFrameUntil = Math.max(S.impactFrameUntil || 0, gNow + 165);
      S.flashColor = '#e0f2fe';
      S.flashAlpha = Math.max(S.flashAlpha, 0.55);
      S.shakeIntensity = Math.max(S.shakeIntensity, 16);
      if (window.SnakeAudio.playYamatoJudgementCut) window.SnakeAudio.playYamatoJudgementCut();

      clearCombatProjectiles((px, py) => Math.abs(px - cx) <= CANVAS_W * 0.55 && Math.abs(py - cy) <= CANVAS_H * 0.55);
      const targets = getCombatTargets(true);
      targets.forEach((t) => {
        applyWeaponDamageToTarget(t, 80, { color: '#38bdf8', ultCap: 32, isUlt: true, weaponId: 'yamato' });
      });
      Fn.showEventToast('⚔ JUDGEMENT CUT!', targets.length ? 'Реальность рассечена (80 ур.)!' : 'Пространство расколото!', '#38bdf8');
      renderArtifactsHud();
      return true;
    }

    if (id === 'gaster_blaster') {
      if (gNow < (S.artRun.blasterUltCdUntil || 0)) return false;
      S.artRun.blasterUltCdUntil = gNow + 30000;
      const cx = S.camX;
      const cy = S.camY;
      const aimX = typeof tx === 'number' ? tx : cx;
      const aimY = typeof ty === 'number' ? ty : cy;
      const corners = [
        { x: cx - CANVAS_W * 0.42, y: cy - CANVAS_H * 0.4 },
        { x: cx + CANVAS_W * 0.42, y: cy - CANVAS_H * 0.4 },
        { x: cx - CANVAS_W * 0.42, y: cy + CANVAS_H * 0.4 },
        { x: cx + CANVAS_W * 0.42, y: cy + CANVAS_H * 0.4 },
      ];
      corners.forEach((c, idx) => {
        const ang = Math.atan2(aimY - c.y, aimX - c.x);
        S.artRun.playerBlasters.push({
          x: c.x,
          y: c.y,
          angle: ang,
          startAt: gNow + idx * 55,
          warnMs: 220,
          activeMs: 520,
          until: gNow + idx * 55 + 740,
          fired: false,
          hitSet: {},
          isUlt: true,
        });
      });
      S.impactFrameUntil = Math.max(S.impactFrameUntil || 0, gNow + 120);
      S.flashColor = '#bae6fd';
      S.flashAlpha = Math.max(S.flashAlpha, 0.42);
      S.shakeIntensity = Math.max(S.shakeIntensity, 16);
      if (window.SnakeAudio.playPlayerGasterBlaster) window.SnakeAudio.playPlayerGasterBlaster();
      clearCombatProjectiles((px, py) => Math.abs(px - cx) <= CANVAS_W * 0.6 && Math.abs(py - cy) <= CANVAS_H * 0.6);
      const targets = getCombatTargets(true);
      targets.forEach((t) => {
        applyWeaponDamageToTarget(t, 45, { color: '#38bdf8', ultCap: 30, isUlt: true, weaponId: 'gaster_blaster' });
      });
      if (targets.length > 0) {
        S.artRun.blasterKarmaUntil = Math.max(S.artRun.blasterKarmaUntil || 0, gNow + 3000);
        if (!S.artRun.blasterKarmaTickAt) S.artRun.blasterKarmaTickAt = gNow + 1000;
      }
      Fn.showEventToast('💀 МЕГАЛО-ЗАЛП!', '4 бластера выжгли арену (45 ур. + Карма)!', '#38bdf8');
      renderArtifactsHud();
      return true;
    }

    if (id === 'black_shard') {
      if (gNow < S.artRun.swoonCdUntil) return false;
      S.artRun.swoonCdUntil = gNow + 60000;
      S.artRun.swoonFreezeUntil = gNow + 780;
      S.artRun.swoonSlowUntil = now + 20000;
      S.artRun.swoonFrame = {
        startAt: gNow,
        freezeUntil: gNow + 780,
        until: gNow + 1450,
        angle: -0.22 + (Math.random() - 0.5) * 0.14,
      };
      S.flashColor = '#ffffff';
      S.flashAlpha = Math.max(S.flashAlpha, 0.25);
      S.shakeIntensity = Math.max(S.shakeIntensity, 20);
      if (window.SnakeAudio.playBlackShardSwoon) window.SnakeAudio.playBlackShardSwoon();

      const cx = S.camX;
      const cy = S.camY;
      clearCombatProjectiles((px, py) => Math.abs(px - cx) <= CANVAS_W * 0.6 && Math.abs(py - cy) <= CANVAS_H * 0.6);
      const targets = getCombatTargets(true);
      targets.forEach((t) => {
        applyWeaponDamageToTarget(t, 100, { color: '#ef4444', ultCap: 35, isUlt: true, weaponId: 'black_shard' });
      });
      Fn.showEventToast('🖤 SWOON!', 'Стоп-кадр: 100 урона по арене и −20% скорость врагов на 20с!', '#ef4444');
      renderArtifactsHud();
      return true;
    }

    return false;
  }

  function resolveAimPoint(worldPt, gNow, weaponId = null) {
    const head = S.snake[0];
    const hx = head ? (head.x + 0.5) * S.cellSize : CANVAS_W / 2;
    const hy = head ? (head.y + 0.5) * S.cellSize : CANVAS_H / 2;
    if (worldPt && typeof worldPt.x === 'number' && typeof worldPt.y === 'number') {
      const c = weaponId ? clampAimToRange(hx, hy, worldPt.x, worldPt.y, getWeaponRangePx(weaponId)) : worldPt;
      return { x: c.x, y: c.y };
    }
    const auto = getAutoAimTargetPx(hx, hy, gNow, weaponId);
    return { x: auto.x, y: auto.y };
  }

  function beginWeaponInput(source, forcedSlot = null, worldPt = null) {
    if (S.state !== 'playing' || S.isPaused || S.bossMinigame || !S.artRun) return false;
    const slot = forcedSlot !== null && forcedSlot >= 0 ? forcedSlot : getSelectedWeaponSlot(true);
    if (slot < 0) return false;
    const id = S.artifacts.equipped[slot];
    if (!MANUAL_WEAPON_IDS.includes(id)) return false;

    const gNow = getGameNow();
    if (gNow < S.artRun.empSelfMuteUntil) {
      Fn.showEventToast('⚡ Сбой ЭМИ', 'Оружие временно отключено!', '#38bdf8');
      return false;
    }
    if (isSapperShovelBlockingOthers()) {
      Fn.showEventToast('🪓 Лопатка в руке!', 'Сними лопатку для боя оружием', '#94a3b8');
      return false;
    }
    if (isBoxStealthActive(gNow)) exitBoxStealth(gNow, false);

    S.artRun.selectedWeaponSlot = slot;
    const pt = resolveAimPoint(worldPt, gNow, id);

    if (id === 'gaster_blaster') {
      const ultReady = gNow >= (S.artRun.blasterUltCdUntil || 0);
      const fired = fireWeaponNormal('gaster_blaster', pt.x, pt.y, gNow);
      S.artRun.weaponHold = {
        source,
        slot,
        id,
        startAt: gNow,
        chargeMs: 480,
        ultReady,
        slowActive: false,
        sfxPlayed: false,
        aimX: pt.x,
        aimY: pt.y,
        nextAutoShotAt: gNow + 125,
      };
      return fired || ultReady;
    }

    if (id === 'yamato') {
      const ultReady = gNow >= (S.artRun.yamatoUltCdUntil || 0);
      if (!ultReady) {
        fireWeaponNormal('yamato', pt.x, pt.y, gNow);
      }
      S.artRun.weaponHold = {
        source,
        slot,
        id,
        startAt: gNow,
        chargeMs: 340,
        ultReady,
        slowActive: false,
        sfxPlayed: false,
        aimX: pt.x,
        aimY: pt.y,
        nextAutoCutAt: gNow + 760,
      };
      return true;
    }

    if (id === 'black_shard') {
      fireWeaponNormal('black_shard', pt.x, pt.y, gNow);
      const ultReady = gNow >= (S.artRun.swoonCdUntil || 0);
      S.artRun.weaponHold = {
        source,
        slot,
        id,
        startAt: gNow,
        chargeMs: 520,
        ultReady,
        slowActive: false,
        sfxPlayed: false,
        aimX: pt.x,
        aimY: pt.y,
        nextAutoCutAt: gNow + 205,
      };
      return true;
    }

    if (id === 'maw_of_infinity') {
      const fired = fireWeaponNormal('maw_of_infinity', pt.x, pt.y, gNow);
      S.artRun.weaponHold = {
        source,
        slot,
        id,
        startAt: gNow,
        chargeMs: 999999,
        ultReady: false,
        slowActive: false,
        sfxPlayed: true,
        aimX: pt.x,
        aimY: pt.y,
        nextAutoCutAt: gNow + 510,
      };
      return fired;
    }

    return false;
  }

  function releaseWeaponInput(source = 'all', worldPt = null) {
    if (!S.artRun || !S.artRun.weaponHold) return false;
    const hold = S.artRun.weaponHold;
    if (source !== 'all' && hold.source !== source) return false;
    const gNow = getGameNow();
    const pt = resolveAimPoint(worldPt || (hold.source === 'mouse' && S.mousePos ? screenToWorldPx(S.mousePos.x, S.mousePos.y) : null), gNow, hold.id);
    S.artRun.weaponHold = null;

    if (hold.id === 'yamato' && hold.ultReady && S.state === 'playing' && !S.isPaused) {
      if (gNow < S.artRun.yamatoCdUntil) {
        const rem = Math.ceil((S.artRun.yamatoCdUntil - gNow) / 1000);
        Fn.showEventToast('🗡 Ямато перезаряжается', `Разрез будет готов через ${rem}с`, '#38bdf8');
        return false;
      }
      return fireWeaponNormal('yamato', pt.x, pt.y, gNow);
    }
    return true;
  }

  function handleWeaponSlotKeyDown(slotIdx) {
    if (!S.artifacts || !S.artRun) return false;
    const id = S.artifacts.equipped[slotIdx];
    if (!isWeaponArtifactId(id)) return false;
    if (id === 'crowbar') {
      S.artRun.selectedWeaponSlot = slotIdx;
      Fn.showEventToast('🔧 Монтировка активна', 'Бьёт автоматически по врагам вблизи (10 ур/с)!', '#f97316');
      renderArtifactsHud();
      return true;
    }
    const gNow = getGameNow();
    const worldPt = S.mousePos ? screenToWorldPx(S.mousePos.x, S.mousePos.y) : null;
    if (worldPt && S.artRun.selectedWeaponSlot !== slotIdx) {
      S.artRun.selectedWeaponSlot = slotIdx;
      renderArtifactsHud();
    }
    return beginWeaponInput('key', slotIdx, worldPt || resolveAimPoint(null, gNow));
  }

  function handleWeaponSlotKeyUp(slotIdx) {
    if (!S.artRun || !S.artRun.weaponHold) return false;
    if (S.artRun.weaponHold.slot !== slotIdx) return false;
    return releaseWeaponInput('key');
  }

  function updateCombatWeapons(_now, gNow, _dt, hx, hy) {
    if (!S.artRun) return;

    // Регенерация зарядов Гастер-бластера (до 4 одновременно, 1 заряд каждые 0.85с)
    const maxBlk = S.artRun.blasterMaxCharges || 4;
    if ((S.artRun.blasterCharges ?? maxBlk) < maxBlk) {
      if (!S.artRun.blasterNextRechargeAt) S.artRun.blasterNextRechargeAt = gNow + 850;
      while (S.artRun.blasterCharges < maxBlk && gNow >= S.artRun.blasterNextRechargeAt) {
        S.artRun.blasterCharges++;
        S.artRun.blasterNextRechargeAt += 850;
      }
      if (S.artRun.blasterCharges >= maxBlk) {
        S.artRun.blasterNextRechargeAt = 0;
        S.artRun.blasterCdUntil = 0;
      } else {
        S.artRun.blasterCdUntil = S.artRun.blasterCharges <= 0 ? S.artRun.blasterNextRechargeAt : 0;
      }
    }

    // Удержание ульты Ямато / Чёрного осколка, 0.2с резов или веера из 4 Гастер-бластеров
    if (S.artRun.weaponHold) {
      const hold = S.artRun.weaponHold;
      if (S.state !== 'playing' || S.isPaused || S.bossMinigame || S.artifacts.equipped[hold.slot] !== hold.id) {
        S.artRun.weaponHold = null;
      } else {
        if (hold.source === 'mouse' && S.mousePos) {
          const wp = screenToWorldPx(S.mousePos.x, S.mousePos.y);
          const cp = clampAimToRange(hx, hy, wp.x, wp.y, getWeaponRangePx(hold.id));
          hold.aimX = cp.x;
          hold.aimY = cp.y;
        } else if (hold.source === 'touch' || hold.source === 'key') {
          const pt = resolveAimPoint(hold.source === 'key' && S.mousePos ? screenToWorldPx(S.mousePos.x, S.mousePos.y) : null, gNow, hold.id);
          hold.aimX = pt.x;
          hold.aimY = pt.y;
        }

        const elapsed = gNow - hold.startAt;
        if (hold.id === 'yamato') {
          if (hold.ultReady) {
            if (elapsed >= 95 && !hold.slowActive) {
              hold.slowActive = true;
              if (!hold.sfxPlayed && window.SnakeAudio.playYamatoHold) {
                hold.sfxPlayed = true;
                window.SnakeAudio.playYamatoHold();
              }
            }
            if (elapsed >= hold.chargeMs) {
              S.artRun.weaponHold = null;
              triggerWeaponUlt('yamato', hold.aimX, hold.aimY, gNow);
            }
          } else if (gNow >= (hold.nextAutoCutAt || 0)) {
            hold.nextAutoCutAt = gNow + 760;
            fireWeaponNormal('yamato', hold.aimX, hold.aimY, gNow);
          }
        } else if (hold.id === 'black_shard') {
          if (hold.ultReady) {
            if (elapsed >= 120 && !hold.sfxPlayed && window.SnakeAudio.playKnightVacuum) {
              hold.sfxPlayed = true;
              window.SnakeAudio.playKnightVacuum();
            }
            if (elapsed >= hold.chargeMs) {
              S.artRun.weaponHold = null;
              triggerWeaponUlt('black_shard', hold.aimX, hold.aimY, gNow);
            }
          } else if (gNow >= (hold.nextAutoCutAt || 0)) {
            hold.nextAutoCutAt = gNow + 205;
            fireWeaponNormal('black_shard', hold.aimX, hold.aimY, gNow);
          }
        } else if (hold.id === 'gaster_blaster') {
          if (hold.ultReady && elapsed >= hold.chargeMs) {
            S.artRun.weaponHold = null;
            triggerWeaponUlt('gaster_blaster', hold.aimX, hold.aimY, gNow);
          } else if (gNow >= (hold.nextAutoShotAt || 0)) {
            hold.nextAutoShotAt = gNow + 125;
            if ((S.artRun.blasterCharges || 0) > 0 && S.artRun.playerBlasters.length < 4) {
              fireWeaponNormal('gaster_blaster', hold.aimX, hold.aimY, gNow);
            }
          }
        } else if (hold.id === 'maw_of_infinity' && gNow >= (hold.nextAutoCutAt || 0)) {
          hold.nextAutoCutAt = gNow + 510;
          fireWeaponNormal('maw_of_infinity', hold.aimX, hold.aimY, gNow);
        }
      }
    }

    // Монтировка HL2 — стремительный True Melee у головы (10 ур / 0.65 с): вплотную рвёт врагов!
    if (hasArtifactEquipped('crowbar') && !isSapperShovelBlockingOthers() && gNow >= S.artRun.empSelfMuteUntil && gNow >= S.artRun.crowbarNextAt) {
      const reach = S.cellSize * 4.3;
      const targets = getCombatTargets(false);
      let nearest = null;
      let bestDist = Infinity;
      let hitX = hx;
      let hitY = hy;

      targets.forEach((t) => {
        let tx = t.x;
        let ty = t.y;
        let hitZone = 'body';
        if (t.isSnakeBoss || t.isDogBoss) {
          const pt = getSnakeBossHitPoint(t.ref, hx, hy, reach + t.r);
          if (pt) { tx = pt.x; ty = pt.y; hitZone = pt.hitZone || 'body'; }
        }
        const edgeDist = Math.hypot(tx - hx, ty - hy) - t.r;
        if (edgeDist <= reach && edgeDist < bestDist) {
          bestDist = edgeDist;
          nearest = t;
          hitX = tx;
          hitY = ty;
          nearest._dogHitZone = hitZone;
        }
      });

      if (nearest) {
        S.artRun.crowbarNextAt = gNow + 650;
        if (window.SnakeAudio.playCrowbarHit) window.SnakeAudio.playCrowbarHit();
        Fn.spawnParticles(hitX, hitY, '#fb923c', 9, 145, 2.6);
        S.artRun.crowbarSwings.push({
          sx: hx,
          sy: hy,
          tx: hitX,
          ty: hitY,
          startAt: gNow,
          until: gNow + 300,
        });
        applyWeaponDamageToTarget(nearest, 10, { color: '#fb923c', hitX, hitY, weaponId: 'crowbar', hitZone: nearest._dogHitZone || 'body' });
      }
    }

    // Гастер-бластеры игрока: заряд -> длинный луч через всю арену (3 ур, крит 4% + снос снарядов)
    if (Array.isArray(S.artRun.playerBlasters) && S.artRun.playerBlasters.length > 0) {
      const beamLen = 1080;
      S.artRun.playerBlasters.forEach((pb) => {
        const el = gNow - pb.startAt;
        if (el >= pb.warnMs) {
          if (!pb.fired) {
            pb.fired = true;
            S.shakeIntensity = Math.max(S.shakeIntensity, 5);
          }
          const dxB = Math.cos(pb.angle);
          const dyB = Math.sin(pb.angle);
          const hitBeam = (wx, wy, rad) => {
            const proj = (wx - pb.x) * dxB + (wy - pb.y) * dyB;
            const perp = Math.abs((wx - pb.x) * -dyB + (wy - pb.y) * dxB);
            return proj > -16 && proj < beamLen && perp < rad + 18;
          };
          clearCombatProjectiles((px, py) => hitBeam(px, py, S.cellSize * 0.7));
          const targets = getCombatTargets(false);
          targets.forEach((t) => {
            if (pb.hitSet[t.key]) return;
            if (t.isSnakeBoss) {
              const hitSeg = t.ref.segments.find((seg) => hitBeam((seg.x + 0.5) * S.cellSize, (seg.y + 0.5) * S.cellSize, S.cellSize * 1.1));
              if (hitSeg) {
                pb.hitSet[t.key] = true;
                if (!pb.isUlt) {
                  applyWeaponDamageToTarget(t, 5, { color: '#38bdf8', hitX: (hitSeg.x + 0.5) * S.cellSize, hitY: (hitSeg.y + 0.5) * S.cellSize, weaponId: 'gaster_blaster' });
                  S.artRun.blasterKarmaUntil = Math.max(S.artRun.blasterKarmaUntil || 0, gNow + 3000);
                  if (!S.artRun.blasterKarmaTickAt) S.artRun.blasterKarmaTickAt = gNow + 1000;
                }
              }
            } else if (t.isDogBoss) {
              const segs = t.ref.segments || [];
              let hitIdx = -1;
              // Сначала проверяем уязвимые точки (голова и хвост), затем тело
              for (let si = 0; si < segs.length; si++) {
                if (segs[si].dead) continue;
                const hz = getDogHitZone(t.ref, si);
                if (hz !== 'body' && hitBeam(segs[si].x, segs[si].y, 26)) {
                  hitIdx = si;
                  break;
                }
              }
              if (hitIdx < 0) {
                hitIdx = segs.findIndex((seg) => !seg.dead && hitBeam(seg.x, seg.y, 24));
              }
              if (hitIdx >= 0) {
                const hitSeg = segs[hitIdx];
                pb.hitSet[t.key] = true;
                if (!pb.isUlt) {
                  applyWeaponDamageToTarget(t, 5, {
                    color: '#38bdf8',
                    hitX: hitSeg.x,
                    hitY: hitSeg.y,
                    weaponId: 'gaster_blaster',
                    hitZone: getDogHitZone(t.ref, hitIdx),
                  });
                  S.artRun.blasterKarmaUntil = Math.max(S.artRun.blasterKarmaUntil || 0, gNow + 3000);
                  if (!S.artRun.blasterKarmaTickAt) S.artRun.blasterKarmaTickAt = gNow + 1000;
                }
              }
            } else if (hitBeam(t.x, t.y, t.r)) {
              pb.hitSet[t.key] = true;
              if (!pb.isUlt) {
                applyWeaponDamageToTarget(t, 5, { color: '#38bdf8', weaponId: 'gaster_blaster' });
                S.artRun.blasterKarmaUntil = Math.max(S.artRun.blasterKarmaUntil || 0, gNow + 3000);
                if (!S.artRun.blasterKarmaTickAt) S.artRun.blasterKarmaTickAt = gNow + 1000;
              }
            }
          });
        }
      });
      S.artRun.playerBlasters = S.artRun.playerBlasters.filter((pb) => gNow < pb.until);
    }

    // Эффект Кармы от Гастер-бластера (+2 ур./с в течение 3 с)
    if (gNow < (S.artRun.blasterKarmaUntil || 0)) {
      if (gNow >= (S.artRun.blasterKarmaTickAt || 0)) {
        S.artRun.blasterKarmaTickAt = gNow + 1000;
        const kTargets = getCombatTargets(false);
        kTargets.forEach((t) => {
          applyWeaponDamageToTarget(t, 2, { color: '#a855f7', noCrit: true, weaponId: 'gaster_blaster' });
        });
      }
    } else {
      S.artRun.blasterKarmaTickAt = 0;
    }

    // Огненные шары и челюсти Пасти Бесконечности + дебафф «Божественное Адское Пламя»
    if (Array.isArray(S.artRun.mawFireballs) && S.artRun.mawFireballs.length > 0) {
      const fTargets = getCombatTargets(false);
      S.artRun.mawFireballs.forEach((fb) => {
        fb.x += fb.vx * _dt;
        fb.y += fb.vy * _dt;
        if (Math.random() < 0.35) Fn.spawnParticles(fb.x, fb.y, '#f43f5e', 1, 55, 2.2);
        fTargets.forEach((t) => {
          if (fb.hitSet[t.key]) return;
          let hit = false;
          let hitX = fb.x;
          let hitY = fb.y;
          let hitZone = 'body';
          if (t.isSnakeBoss) {
            hit = t.ref.segments.some((sg) => Math.hypot((sg.x + 0.5) * S.cellSize - fb.x, (sg.y + 0.5) * S.cellSize - fb.y) <= S.cellSize + fb.r);
          } else if (t.isDogBoss) {
            const pt = getSnakeBossHitPoint(t.ref, fb.x, fb.y, 28 + fb.r);
            if (pt && Math.hypot(pt.x - fb.x, pt.y - fb.y) <= 28 + fb.r) {
              hit = true;
              hitX = pt.x;
              hitY = pt.y;
              hitZone = pt.hitZone || 'body';
            }
          } else {
            hit = Math.hypot(t.x - fb.x, t.y - fb.y) <= t.r + fb.r;
          }
          if (hit) {
            fb.hitSet[t.key] = true;
            applyWeaponDamageToTarget(t, fb.dmg, { color: '#f43f5e', hitX, hitY, weaponId: 'maw_of_infinity', hitZone });
            S.artRun.divineHellfireUntil = Math.max(S.artRun.divineHellfireUntil || 0, gNow + 4000);
            if (!S.artRun.divineHellfireTickAt) S.artRun.divineHellfireTickAt = gNow + 1000;
          }
        });
      });
      S.artRun.mawFireballs = S.artRun.mawFireballs.filter(
        (fb) => gNow < fb.until && fb.x > -100 && fb.x < 4500 && fb.y > -200 && fb.y < 1400
      );
    }
    if (Array.isArray(S.artRun.mawSwings) && S.artRun.mawSwings.length > 0) {
      S.artRun.mawSwings = S.artRun.mawSwings.filter((sw) => gNow < sw.until);
    }
    if (Array.isArray(S.artRun.mawJaws) && S.artRun.mawJaws.length > 0) {
      S.artRun.mawJaws = S.artRun.mawJaws.filter((jw) => gNow < jw.until);
    }
    if (gNow < (S.artRun.divineHellfireUntil || 0)) {
      if (gNow >= (S.artRun.divineHellfireTickAt || 0)) {
        S.artRun.divineHellfireTickAt = gNow + 1000;
        const hTargets = getCombatTargets(false);
        hTargets.forEach((t) => {
          applyWeaponDamageToTarget(t, 4, { color: '#e879f9', noCrit: true, weaponId: 'maw_of_infinity' });
          Fn.spawnParticles(t.x, t.y, '#f43f5e', 6, 120, 2.8);
        });
      }
    } else {
      S.artRun.divineHellfireTickAt = 0;
    }

    // Чистка завершённых VFX боя
    if (S.artRun.weaponSlashes.length > 0) S.artRun.weaponSlashes = S.artRun.weaponSlashes.filter((s) => gNow < s.until);
    if (S.artRun.crowbarSwings.length > 0) S.artRun.crowbarSwings = S.artRun.crowbarSwings.filter((s) => gNow < s.until);
    if (S.artRun.judgementCutFx && gNow >= S.artRun.judgementCutFx.until) S.artRun.judgementCutFx = null;
    if (S.artRun.swoonFrame && gNow >= S.artRun.swoonFrame.until) S.artRun.swoonFrame = null;
    if (S.artRun.damagePopups.length > 0) S.artRun.damagePopups = S.artRun.damagePopups.filter((d) => gNow < d.until);
    if (S.artRun.swoonSlowUntil && _now >= S.artRun.swoonSlowUntil) {
      S.artRun.swoonSlowUntil = 0;
    }
  }

  function drawCombatEffects(gNow, _now) {
    if (!S.artRun || S.state !== 'playing') return;
    const cs = S.cellSize;
    const head = S.snake[0];
    const hx = head ? (head.x + 0.5) * cs : CANVAS_W / 2;
    const hy = head ? (head.y + 0.5) * cs : CANVAS_H / 2;

    // 1. Монтировка — аура ближнего боя (когда враг рядом) + взмах красного ломика
    if (hasArtifactEquipped('crowbar') && !isSapperShovelBlockingOthers()) {
      const reach = cs * 4.3;
      const nearby = getCombatTargets(false).some((t) => {
        if (t.isSnakeBoss) {
          const pt = getSnakeBossHitPoint(t.ref, hx, hy);
          return pt && pt.dist - t.r <= reach + 24;
        }
        return Math.hypot(t.x - hx, t.y - hy) - t.r <= reach + 24;
      });
      if (nearby) {
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(hx, hy, reach, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      S.artRun.crowbarSwings.forEach((sw) => {
        const p = clamp((gNow - sw.startAt) / (sw.until - sw.startAt), 0, 1);
        const alpha = p < 0.65 ? 1 : clamp((1 - p) / 0.35, 0, 1);
        const baseAng = Math.atan2(sw.ty - sw.sy, sw.tx - sw.sx);
        const flip = Math.cos(baseAng) < 0 ? -1 : 1;
        // Двухфазный замах: короткий отвод -> стремительный удар крюком прямо по врагу
        const swingPhase = p < 0.32 ? -lerp(0.6, 1.35, easeOutCubic(p / 0.32)) : lerp(-1.35, 0.45, easeOutCubic((p - 0.32) / 0.68));
        const curAng = baseAng + swingPhase * flip;
        const reachP = p < 0.32 ? 0.55 : lerp(0.55, 1.0, easeOutCubic((p - 0.32) / 0.68));
        const px = lerp(sw.sx, sw.tx, reachP);
        const py = lerp(sw.sy, sw.ty, reachP);

        ctx.save();
        ctx.globalAlpha = alpha;
        // Оранжевый шлейф скорости удара
        if (p >= 0.25 && p <= 0.85) {
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
          ctx.lineWidth = Math.max(1.5, 9 * (1 - p));
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(sw.tx, sw.ty, 34, baseAng - 1.25 * flip, curAng, flip < 0);
          ctx.stroke();
        }
        // Вспышка попадания прямо на цели
        if (p >= 0.46 && p < 0.82) {
          const hp = (p - 0.46) / 0.36;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3 * (1 - hp);
          ctx.beginPath();
          ctx.arc(sw.tx, sw.ty, 10 + hp * 26, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Реальный спрайт монтировки Half-Life, бьющий по врагу!
        if (SPRITES.crowbar && SPRITES.crowbar.complete && SPRITES.crowbar.naturalWidth > 0) {
          const wRatio = SPRITES.crowbar.naturalWidth / Math.max(1, SPRITES.crowbar.naturalHeight || 1);
          const sprH = 52;
          const sprW = sprH * wRatio;
          ctx.translate(px, py);
          ctx.rotate(curAng + Math.PI * 0.32);
          if (flip < 0) ctx.scale(-1, 1);
          ctx.drawImage(SPRITES.crowbar, -sprW * 0.65, -sprH * 0.85, sprW, sprH);
        } else {
          ctx.translate(px, py);
          ctx.rotate(curAng);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(-16, 0);
          ctx.lineTo(14, 0);
          ctx.stroke();
        }
        ctx.restore();
      });
    }

    // 2. Острые клинковые дуги-разрезы (Ямато и Чёрный осколок) вместо простых линий
    const drawCrescentSlash = (cx, cy, ang, len, thick, curve, fillCol, glowCol, coreCol, alpha, isShard) => {
      const half = len * 0.5;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.shadowColor = glowCol;
      U.setShadow(isShard ? 10 : 16);

      // Внешний острый серп-лезвие (сужается в иглы на обоих концах!)
      ctx.fillStyle = fillCol;
      ctx.beginPath();
      ctx.moveTo(-half, 0);
      ctx.quadraticCurveTo(0, curve - thick, half, 0);
      ctx.quadraticCurveTo(0, curve + thick * 0.45, -half, 0);
      ctx.closePath();
      ctx.fill();

      // Контрастная острая режущая кромка внутри
      ctx.shadowBlur = 0;
      ctx.fillStyle = coreCol;
      ctx.beginPath();
      ctx.moveTo(-half * 0.86, 0);
      ctx.quadraticCurveTo(0, curve * 0.92 - thick * 0.42, half * 0.86, 0);
      ctx.quadraticCurveTo(0, curve * 0.92 + thick * 0.14, -half * 0.86, 0);
      ctx.closePath();
      ctx.fill();

      // У Ямато — тонкие нити рассечения пространства; у Чёрного осколка — перекрёстный шип-удар и алая вспышка
      if (!isShard) {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-half * 1.15, curve * 0.25);
        ctx.lineTo(half * 1.18, -curve * 0.15);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.moveTo(-half * 0.58, 0);
        ctx.quadraticCurveTo(0, curve * 0.92 - thick * 0.22, half * 0.58, 0);
        ctx.quadraticCurveTo(0, curve * 0.92 + thick * 0.04, -half * 0.58, 0);
        ctx.fill();

        ctx.rotate(1.18);
        ctx.fillStyle = '#ef4444';
        const sHalf = half * 0.48;
        ctx.beginPath();
        ctx.moveTo(-sHalf, 0);
        ctx.quadraticCurveTo(0, -thick * 0.42, sHalf, 0);
        ctx.quadraticCurveTo(0, thick * 0.42, -sHalf, 0);
        ctx.fill();
      }
      ctx.restore();
    };

    S.artRun.weaponSlashes.forEach((sl) => {
      const p = clamp((gNow - sl.startAt) / (sl.until - sl.startAt), 0, 1);
      const alpha = clamp((1 - p) * 1.15, 0, 1);
      const curLen = sl.len * (0.72 + 0.36 * easeOutCubic(p));
      const curThick = sl.width * (1.05 - p * 0.72);
      const isShard = sl.kind === 'black_shard';
      drawCrescentSlash(
        sl.x,
        sl.y,
        sl.angle,
        curLen,
        curThick,
        sl.curve || (isShard ? 10 : 18),
        isShard ? '#ef4444' : '#0ea5e9',
        isShard ? '#dc2626' : '#38bdf8',
        '#ffffff',
        alpha,
        isShard
      );
    });

    // 3. Пиксельный Гастер-бластер игрока по референсу + цианово-белый луч
    S.artRun.playerBlasters.forEach((pb) => {
      const el = gNow - pb.startAt;
      const isFiring = el >= pb.warnMs;
      const dxB = Math.cos(pb.angle);
      const dyB = Math.sin(pb.angle);
      const beamLen = 1080;

      ctx.save();
      if (!isFiring) {
        const wp = clamp(el / pb.warnMs, 0, 1);
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.22 + wp * 0.45})`;
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pb.x, pb.y);
        ctx.lineTo(pb.x + dxB * beamLen, pb.y + dyB * beamLen);
        ctx.stroke();
      } else {
        const fp = clamp((el - pb.warnMs) / pb.activeMs, 0, 1);
        const fade = fp < 0.72 ? 1 : (1 - fp) / 0.28;
        const wBeam = (32 + Math.sin(gNow * 0.06) * 5) * fade;
        ctx.globalAlpha = fade;
        ctx.shadowColor = '#38bdf8';
        U.setShadow(18);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = wBeam;
        ctx.beginPath();
        ctx.moveTo(pb.x + dxB * 18, pb.y + dyB * 18);
        ctx.lineTo(pb.x + dxB * beamLen, pb.y + dyB * beamLen);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(3, wBeam * 0.46);
        ctx.stroke();
      }

      // Рисуем оригинальный пиксель-арт Гастер-бластер (без размытия!)
      ctx.translate(pb.x, pb.y);
      ctx.rotate(pb.angle - Math.PI / 2);
      const gbSpr = SPRITES.playerGasterBlaster && SPRITES.playerGasterBlaster.complete && SPRITES.playerGasterBlaster.naturalWidth > 0
        ? SPRITES.playerGasterBlaster
        : SPRITES.gasterBlaster;
      const sz = cs * 2.2;
      if (gbSpr && gbSpr.complete && gbSpr.naturalWidth > 0) {
        const aspect = gbSpr.naturalWidth / Math.max(1, gbSpr.naturalHeight || 1);
        ctx.imageSmoothingEnabled = false;
        ctx.shadowColor = '#38bdf8';
        U.setShadow(isFiring ? 12 : 6);
        ctx.drawImage(gbSpr, -(sz * aspect) / 2, -sz / 2, sz * aspect, sz);
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    });

    // 3b. Уникальная каноничная анимация взмаха (острый полукруглый разрез как у Ямато), шаров и клешней-челюстей по референсу
    if (Array.isArray(S.artRun.mawSwings)) {
      S.artRun.mawSwings.forEach((sw) => {
        const p = clamp((gNow - sw.startAt) / (sw.until - sw.startAt), 0, 1);
        const alpha = clamp((1 - p) * 1.25, 0, 1);
        const sweepSpan = sw.step === 0 ? Math.PI * 1.15 : Math.PI * 0.95;
        const curAng = sw.angle + sw.dir * (-sweepSpan * 0.5 + sweepSpan * easeOutCubic(p));
        const swingR = cs * (sw.radiusCells || 3.8);
        const slashLen = swingR * 1.85;
        const slashThick = (sw.isTriple ? 22 : 15) * (1.05 - p * 0.65);
        // Всегда выгибаем дугу вперёд по направлению удара (без разворота в обратную сторону)
        const slashCurve = -swingR * 0.58;
        const slashX = sw.x + Math.cos(sw.angle) * (swingR * 0.55);
        const slashY = sw.y + Math.sin(sw.angle) * (swingR * 0.55);

        // Острый полукруглый разрез в стиле Ямато / Чёрного осколка (цианово-пурпурный)
        drawCrescentSlash(
          slashX,
          slashY,
          sw.angle + Math.PI * 0.5,
          slashLen,
          slashThick,
          slashCurve,
          sw.step === 2 ? '#f43f5e' : '#a855f7',
          sw.step === 1 ? '#e879f9' : '#38bdf8',
          '#fdf4ff',
          alpha,
          false
        );

        // Вторая внутренняя светящаяся дуга-разрез для объёма
        drawCrescentSlash(
          slashX,
          slashY,
          sw.angle + Math.PI * 0.5,
          slashLen * 0.84,
          slashThick * 0.52,
          slashCurve * 0.82,
          '#22d3ee',
          '#f0abfc',
          '#ffffff',
          alpha * 0.85,
          false
        );

        // Космические искры и звёздные блики вдоль дуги взмаха
        ctx.save();
        for (let sp = 0; sp < (sw.isTriple ? 11 : 7); sp++) {
          const frac = (sp / (sw.isTriple ? 10 : 6)) - 0.5;
          const spAng = sw.angle + frac * sweepSpan * 0.85;
          const spDist = swingR * (0.88 + 0.35 * p + ((sp % 3) * 0.09));
          const sx = sw.x + Math.cos(spAng) * spDist;
          const sy = sw.y + Math.sin(spAng) * spDist;
          const spR = (1 - p) * (sw.isTriple ? 4.5 : 3.2);
          ctx.globalAlpha = alpha * 0.9;
          ctx.fillStyle = sp % 2 === 0 ? '#67e8f9' : '#f0abfc';
          ctx.beginPath();
          ctx.moveTo(sx, sy - spR * 1.6);
          ctx.lineTo(sx + spR * 0.7, sy);
          ctx.lineTo(sx, sy + spR * 1.6);
          ctx.lineTo(sx - spR * 0.7, sy);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Шлейф-послесвечение меча + основной спрайт
        const mawSpr = SPRITES.weaponMawOfInfinity;
        const sz = cs * (sw.step === 0 ? 3.8 : 2.9) * (sw.isTriple ? 1.4 : 1);
        if (mawSpr && mawSpr.complete && mawSpr.naturalWidth > 0) {
          for (let gh = 2; gh >= 0; gh--) {
            const ghostAng = sw.angle + sw.dir * (-sweepSpan * 0.5 + sweepSpan * easeOutCubic(Math.max(0, p - gh * 0.09)));
            ctx.save();
            ctx.globalAlpha = gh === 0 ? alpha : alpha * (0.28 / gh);
            ctx.translate(sw.x, sw.y);
            ctx.rotate(ghostAng + Math.PI * 0.25);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(mawSpr, swingR * 0.16, -sz * 0.92, sz, sz);
            ctx.restore();
          }
        }
      });
    }

    if (Array.isArray(S.artRun.mawFireballs)) {
      S.artRun.mawFireballs.forEach((fb) => {
        const ang = Math.atan2(fb.vy, fb.vx);
        ctx.save();
        ctx.translate(fb.x, fb.y);
        ctx.rotate(ang);
        ctx.fillStyle = 'rgba(168, 85, 247, 0.45)';
        ctx.beginPath();
        ctx.moveTo(fb.r * 1.2, 0);
        ctx.lineTo(-fb.r * 2.8, -fb.r * 0.8);
        ctx.lineTo(-fb.r * 2.2, 0);
        ctx.lineTo(-fb.r * 2.8, fb.r * 0.8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(0, 0, fb.r * 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f0abfc';
        ctx.beginPath();
        ctx.arc(2, 0, fb.r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(3, 0, fb.r * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    if (Array.isArray(S.artRun.mawJaws)) {
      S.artRun.mawJaws.forEach((jw) => {
        if (gNow < jw.startAt) return;
        const p = clamp((gNow - jw.startAt) / (jw.until - jw.startAt), 0, 1);
        const snap = p < 0.32 ? p / 0.32 : 1;
        const alpha = p > 0.72 ? clamp((1 - p) / 0.28, 0, 1) : 1;
        const sc = jw.scale || 1.18;
        const jawGap = lerp(52, 4, easeOutCubic(snap));
        const jawTilt = lerp(0.32, -0.06, easeOutCubic(snap));

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(jw.x, jw.y);
        ctx.scale(sc, sc);

        if (p >= 0.28 && p <= 0.65) {
          const biteA = 1 - (p - 0.28) / 0.37;
          ctx.strokeStyle = `rgba(232, 121, 249, ${biteA * 0.85})`;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(0, 0, 34 + (1 - biteA) * 28, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Верхняя клешня — неоновый циан, нижняя — яркая маджента (как на референсе!)
        [-1, 1].forEach((side) => {
          const isTop = side === -1;
          const mainCol = isTop ? '#22d3ee' : '#e879f9';
          const edgeCol = isTop ? '#a5f3fc' : '#f5d0fe';
          ctx.save();
          ctx.translate(0, side * jawGap);
          ctx.rotate(side * jawTilt);
          ctx.shadowColor = mainCol;
          U.setShadow(12);
          ctx.fillStyle = mainCol;
          ctx.strokeStyle = edgeCol;
          ctx.lineWidth = 1.6;

          // Изогнутая серповидная клешня с 3 зазубренными клыками внутрь
          ctx.beginPath();
          ctx.moveTo(-42, side * 4);
          ctx.quadraticCurveTo(-10, side * 26, 44, -side * 4);
          ctx.quadraticCurveTo(18, side * 12, 6, side * 6);
          // Внутренние зубцы-клыки
          ctx.lineTo(10, -side * 12);
          ctx.lineTo(-4, side * 2);
          ctx.lineTo(-6, -side * 16);
          ctx.lineTo(-18, side * 1);
          ctx.lineTo(-22, -side * 13);
          ctx.lineTo(-32, side * 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Светлое энергетическое ядро вдоль гребня клешни
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = alpha * 0.55;
          ctx.beginPath();
          ctx.moveTo(-34, side * 5);
          ctx.quadraticCurveTo(-8, side * 19, 32, -side * 1);
          ctx.quadraticCurveTo(-6, side * 12, -34, side * 5);
          ctx.fill();
          ctx.restore();
        });
        ctx.restore();
      });
    }

    // 4. Ульта Ямато: Judgement Cut — сеть острых клинков + трещины пространства
    if (S.artRun.judgementCutFx) {
      const jc = S.artRun.judgementCutFx;
      const p = clamp((gNow - jc.startAt) / (jc.until - jc.startAt), 0, 1);
      const alpha = p < 0.28 ? 1 : 1 - (p - 0.28) / 0.72;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = `rgba(14, 165, 233, ${0.15 * alpha})`;
      ctx.fillRect(jc.cx - CANVAS_W * 0.6, jc.cy - CANVAS_H * 0.6, CANVAS_W * 1.2, CANVAS_H * 1.2);
      ctx.restore();
      jc.slashes.forEach((sl, idx) => {
        drawCrescentSlash(
          sl.cx,
          sl.cy,
          sl.ang,
          sl.len * 1.15,
          Math.max(2, (6.5 + (idx % 3) * 2) * alpha),
          (idx % 2 === 0 ? 1 : -1) * 14,
          '#0284c7',
          '#38bdf8',
          '#ffffff',
          alpha,
          false
        );
      });
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2 * alpha;
      jc.cracks.forEach((pts) => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      });
      ctx.restore();
    }

    // 5. Анимация зарядки ульты при зажатии + прицел (ПК) / рамка авто-цели (мобилка)
    const selSlot = getSelectedWeaponSlot(true);
    const selId = selSlot >= 0 ? S.artifacts.equipped[selSlot] : null;
    if (S.artRun.weaponHold) {
      const h = S.artRun.weaponHold;
      const hp = clamp((gNow - h.startAt) / h.chargeMs, 0, 1);
      if (h.ultReady) {
        const isYam = h.id === 'yamato';
        ctx.save();
        ctx.strokeStyle = isYam ? '#38bdf8' : '#ef4444';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(hx, hy, cs * (2.2 - hp * 0.8), -Math.PI / 2, -Math.PI / 2 + hp * Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = isYam ? 'rgba(56, 189, 248, 0.2)' : 'rgba(239, 68, 68, 0.22)';
        ctx.beginPath();
        ctx.arc(h.aimX, h.aimY, cs * (1.5 - hp * 0.65), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    if (selId) {
      const isTouchUi = document.body && (document.body.classList.contains('mobile-dpad-mode') || document.body.classList.contains('mobile-swipe-mode'));
      const maxRange = getWeaponRangePx(selId);
      const col = selId === 'black_shard' ? '#ef4444' : '#38bdf8';
      if (!isTouchUi && S.mousePos) {
        const rawWp = screenToWorldPx(S.mousePos.x, S.mousePos.y);
        const wp = clampAimToRange(hx, hy, rawWp.x, rawWp.y, maxRange);
        if (Number.isFinite(maxRange) && (wp.clamped || Math.hypot(rawWp.x - hx, rawWp.y - hy) > maxRange * 0.72)) {
          ctx.save();
          ctx.setLineDash([6, 6]);
          ctx.strokeStyle = selId === 'black_shard' ? 'rgba(239, 68, 68, 0.28)' : 'rgba(56, 189, 248, 0.28)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(hx, hy, maxRange, 0, Math.PI * 2);
          ctx.stroke();
          if (wp.clamped) {
            ctx.beginPath();
            ctx.moveTo(wp.x, wp.y);
            ctx.lineTo(rawWp.x, rawWp.y);
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.save();
        ctx.translate(wp.x, wp.y);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.moveTo(-16, 0); ctx.lineTo(-6, 0);
        ctx.moveTo(6, 0); ctx.lineTo(16, 0);
        ctx.moveTo(0, -16); ctx.lineTo(0, -6);
        ctx.moveTo(0, 6); ctx.lineTo(0, 16);
        ctx.stroke();
        ctx.restore();
      } else if (isTouchUi && (('ontouchstart' in window) || navigator.maxTouchPoints > 0)) {
        const auto = getAutoAimTargetPx(hx, hy, gNow, selId);
        if (auto && auto.target) {
          ctx.save();
          ctx.translate(auto.x, auto.y);
          ctx.rotate(gNow * 0.004);
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          const rLock = auto.target.r * 0.85;
          ctx.strokeRect(-rLock, -rLock, rLock * 2, rLock * 2);
          ctx.restore();
        }
      }
    }

    // 6. Полоски боевых ХП врагов/боссов + индикатор оглушения Змеи 2 + цифры урона
    const targets = getCombatTargets(false);
    const hasAnyWeapon = getSelectedWeaponSlot(false) >= 0;
    targets.forEach((t) => {
      if (t.isSnakeBoss) {
        const b = t.ref;
        const stunned = gNow < (b.empGlitchUntil || 0);
        if (stunned) {
          ctx.save();
          ctx.fillStyle = '#facc15';
          ctx.font = 'bold 12px "Chakra Petch", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⚡ ОГЛУШЕНА!', t.x, t.y - cs * 1.3);
          ctx.restore();
        } else if (hasAnyWeapon && (b.stunCharge || 0) > 0) {
          const wBar = 46;
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
          ctx.fillRect(t.x - wBar / 2, t.y - cs * 1.25, wBar, 5);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(t.x - wBar / 2, t.y - cs * 1.25, wBar * clamp((b.stunCharge || 0) / 15, 0, 1), 5);
          ctx.restore();
        }
        return;
      }
      if (t.isDogBoss) return;
      if (!hasAnyWeapon && t.hp >= t.maxHp) return;
      const wBar = t.type === 'pvz_zombie' ? 30 : 52;
      const bx = t.x - wBar / 2;
      const by = t.y - t.r - 12;
      ctx.save();
      ctx.fillStyle = 'rgba(9, 9, 11, 0.84)';
      ctx.fillRect(bx - 1, by - 1, wBar + 2, 6.5);
      ctx.fillStyle = t.color;
      ctx.fillRect(bx, by, wBar * clamp(t.hp / t.maxHp, 0, 1), 4.5);
      ctx.restore();
    });


    S.artRun.damagePopups.forEach((d) => {
      const p = clamp((gNow - d.startAt) / (d.until - d.startAt), 0, 1);
      const y = d.y + d.vy * p * 0.7;
      ctx.save();
      ctx.globalAlpha = 1 - p * p;
      ctx.font = d.isCrit ? '900 17px "Chakra Petch", sans-serif' : '900 13px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = d.isCrit ? 4 : 3;
      ctx.strokeStyle = '#09090b';
      ctx.strokeText(d.text, d.x, y);
      ctx.fillStyle = d.color;
      ctx.fillText(d.text, d.x, y);
      ctx.restore();
    });

  }

  function drawScreenCombatFx(gNow) {
    if (!S.artRun || S.state !== 'playing') return;
    const sw = S.artRun.swoonFrame;
    if (!sw || gNow >= sw.until) return;
    const inFreeze = gNow < sw.freezeUntil;
    const alpha = inFreeze ? 1 : 1 - (gNow - sw.freezeUntil) / Math.max(1, sw.until - sw.freezeUntil);

    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    if (inFreeze) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    // Оригинальная картинка фрейма удара SWOON поверх кадра
    const swoonImg = SPRITES.swoonFrame;
    if (swoonImg && swoonImg.complete && swoonImg.naturalWidth > 0) {
      ctx.save();
      if (!inFreeze) ctx.globalCompositeOperation = 'screen';
      const dw = CANVAS_W * 1.18;
      const dh = dw * ((swoonImg.naturalHeight || 640) / Math.max(1, swoonImg.naturalWidth));
      ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
      ctx.rotate((sw.angle || 0) * 0.45);
      ctx.drawImage(swoonImg, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    }

    // Чёткая пиксельно-резкая надпись SWOON (Deltarune)
    ctx.save();
    ctx.translate(CANVAS_W / 2, CANVAS_H / 2 - 58);
    ctx.font = '900 48px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#000000';
    ctx.strokeText('SWOON', 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('SWOON', 0, 0);
    ctx.restore();
    ctx.restore();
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

    if (id === 'cardboard_box') {
      if (isBoxStealthActive(gNow)) {
        if (gNow - (S.artRun.boxStartedAt || 0) < 280) return false;
        exitBoxStealth(gNow, true);
        Fn.showEventToast('📦 ! ВЫХОД ИЗ КОРОБКИ', 'Прикрытие сброшено — враги снова видят тебя!', '#f59e0b');
        return true;
      }
      if (gNow < (S.artRun.boxCdUntil || 0)) {
        Fn.showEventToast('📦 Перезарядка', `Готово через ${Math.ceil((S.artRun.boxCdUntil - gNow) / 1000)}с`, '#d97706');
        return false;
      }
      S.artRun.boxStartedAt = gNow;
      S.artRun.boxUntil = gNow + 4500;
      S.artRun.stealthDecoys = {};
      S.inputQueue = [];
      if (window.SnakeAudio.playBoxEquip) window.SnakeAudio.playBoxEquip();
      Fn.spawnRing(hx, hy, '#d97706', 48);
      Fn.spawnParticles(hx, hy, '#d4a373', 10, 110, 3);
      Fn.showEventToast('📦 В КОРОБКЕ (4.5 с)', 'Движение заблокировано · Прицелы врагов сбиты!', '#d97706');
      renderArtifactsHud();
      return true;
    }

    if (id === 'dice_d6') {
      const isBossCut = Boolean(
        S.bossMinigame ||
        (S.snakeBoss &&
          (S.snakeBoss.subState === 'intro' ||
            S.snakeBoss.subState === 'rainbow_cutscene' ||
            S.snakeBoss.subState === 'pizza_intro' ||
            S.snakeBoss.subState === 'powerup' ||
            S.snakeBoss.subState === 'shell_crack' ||
            S.snakeBoss.subState === 'phase3_2_intro'))
      );
      if (isBossCut || (S.timeStop && S.timeStop.phase === 'frozen')) {
        Fn.showEventToast('🎲 Подожди!', 'Во время катсцены кубик бросить нельзя', '#e11d48');
        return false;
      }
      if (S.artRun.diceRoll && !S.artRun.diceRoll.applied) return false;
      if (gNow < (S.artRun.diceCdUntil || 0)) {
        Fn.showEventToast('🎲 Кубик заряжается', `Готово через ${Math.ceil((S.artRun.diceCdUntil - gNow) / 1000)}с`, '#f43f5e');
        return false;
      }
      if (S.currentRoom === 'main' && !getActiveArena1Category() && !S.randomEffect) {
        Fn.showEventToast('🎲 Нет активного бедствия', 'Бросай кубик во время бедствия или на Арене 2 / 3!', '#fb7185');
        return false;
      }

      const rollDur = 1050;
      const face = 1 + Math.floor(Math.random() * 6);
      const camL = S.camX - CANVAS_W / 2;
      const camT = S.camY - CANVAS_H / 2;
      const tx = clamp(S.camX + (Math.random() - 0.5) * 90, camL + 95, camL + CANVAS_W - 95);
      const ty = clamp(S.camY + (Math.random() - 0.5) * 70, camT + 95, camT + CANVAS_H - 95);
      const revealDur = face === 1 || face === 6 ? 1300 : 700;

      S.artRun.diceCdUntil = gNow + rollDur + 25000;
      S.artRun.diceRoll = {
        sx: hx,
        sy: hy,
        tx,
        ty,
        startAt: gNow,
        rollDur,
        revealDur,
        face,
        startRx: Math.random() * Math.PI * 2,
        startRy: Math.random() * Math.PI * 2,
        spinVx: (Math.random() < 0.5 ? 1 : -1) * (10 + Math.random() * 4),
        spinVy: (Math.random() < 0.5 ? 1 : -1) * (12 + Math.random() * 4),
        bounce1: false,
        bounce2: false,
        applied: false,
      };
      if (window.SnakeAudio.playDiceThrow) window.SnakeAudio.playDiceThrow();
      Fn.spawnParticles(hx, hy, '#fff1f2', 8, 120, 2.8);
      renderArtifactsHud();
      return true;
    }

    if (id === 'save_star') {
      return createSavePoint(hx, hy, gNow, wNow);
    }

    if (id === 'cosmic_worm') {
      if (S.settings && S.settings.difficulty === 'ultra_easy' && !S.sandboxAdminUsed) {
        S.artRun.dogTooWeakFx = {
          startAt: gNow,
          blackOutAt: gNow + 460,
          titleStartAt: gNow + 520,
          titleFadeOutAt: gNow + 2650,
          endAt: gNow + 3150,
          text: 'ТЫ СЛИШКОМ СЛАБ',
        };
        if (window.SnakeAudio.playDogSpawn) window.SnakeAudio.playDogSpawn();
        else if (window.SnakeAudio.playBossRoar) window.SnakeAudio.playBossRoar(false);
        return false;
      }
      if (S.dogBoss) {
        Fn.showEventToast('🐛 Пожиратель уже здесь!', 'Сражайся на Синей арене!', '#c084fc');
        return false;
      }
      const headCell = S.snake && S.snake[0];
      if (!headCell || !Fn.isInBoss || !Fn.isInBoss(headCell.x, headCell.y)) {
        Fn.showEventToast('🟦 Нужна Синяя арена!', 'Победи Змею 2, не ешь яблоко победы и вернись назад на Синюю арену!', '#38bdf8');
        return false;
      }
      if (!S.snake2DefeatedInRun) {
        Fn.showEventToast('🔒 Рано призывать!', 'Сначала полностью победи Змею 2 в финале 3.3!', '#a855f7');
        return false;
      }
      return Boolean(Fn.startDogBoss && Fn.startDogBoss(gNow, wNow));
    }

    if (isWeaponArtifactId(id)) {
      if (id === 'crowbar') {
        S.artRun.selectedWeaponSlot = slotIdx;
        Fn.showEventToast('🔧 Монтировка активна', 'Авто-удар 10 ур/с по ближайшему врагу у головы!', '#f97316');
        renderArtifactsHud();
        return true;
      }
      S.artRun.selectedWeaponSlot = slotIdx;
      const worldPt = S.mousePos ? screenToWorldPx(S.mousePos.x, S.mousePos.y) : resolveAimPoint(null, gNow);
      const ok = fireWeaponNormal(id, worldPt.x, worldPt.y, gNow);
      renderArtifactsHud();
      return ok;
    }

    return false;
  }

  // ===== ЛОГИКА ИСХОДОВ КУБИКА D6 ПО АРЕНАМ =====
  function getActiveArena1Category() {
    if (S.minesweeper || S.tetrisEvent || S.paintEvent || S.glitchEvent || S.wormEvent || S.captchaEvent) return 'red';
    if (S.timeStop || S.deathNote || S.shadowCloneEvent || S.sniperEvent || S.midasEvent) return 'gold';
    if (S.disaster) return 'purple';
    if (S.greenEvent) return 'emerald';
    if (S.sansEvent || S.minosEvent || S.eyeEvent || S.twinsEvent || S.pvzEvent || S.jcEvent || S.homelanderEvent) return 'blue';
    return null;
  }

  function getActiveArena1Subtype(cat) {
    if (cat === 'red') {
      if (S.minesweeper) return { key: 'minesweeper', hard3x: Boolean(S.minesweeper.hard3x) };
      if (S.tetrisEvent) return { key: 'tetris', hard3x: Boolean(S.tetrisEvent.hard3x) };
      if (S.paintEvent) return { key: 'paint', hard3x: Boolean(S.paintEvent.hard3x) };
      if (S.glitchEvent) return { key: 'glitch', hard3x: Boolean(S.glitchEvent.hard3x) };
      if (S.wormEvent) return { key: 'worm', hard3x: Boolean(S.wormEvent.hard3x) };
      if (S.captchaEvent) return { key: 'captcha', hard3x: Boolean(S.captchaEvent.hard3x) };
    }
    if (cat === 'gold') {
      if (S.timeStop) return { key: 'timestop', hard3x: Boolean(S.timeStop.hard3x) };
      if (S.deathNote) return { key: 'deathnote', hard3x: Boolean(S.deathNote.hard3x) };
      if (S.shadowCloneEvent) return { key: 'shadow_clone', hard3x: Boolean(S.shadowCloneEvent.hard3x) };
      if (S.sniperEvent) return { key: 'sniper', hard3x: Boolean(S.sniperEvent.hard3x) };
      if (S.midasEvent) return { key: 'midas', hard3x: Boolean(S.midasEvent.hard3x) };
    }
    if (cat === 'purple' && S.disaster) {
      return { key: S.disaster.kind, hard3x: Boolean(S.disaster.hard3x) };
    }
    if (cat === 'blue') {
      if (S.sansEvent) return { key: 'sans', hard3x: Boolean(S.sansEvent.hard3x) };
      if (S.minosEvent) return { key: 'minos', hard3x: Boolean(S.minosEvent.hard3x) };
      if (S.eyeEvent || S.twinsEvent) return { key: 'eye', hard3x: Boolean((S.eyeEvent || S.twinsEvent).hard3x) };
      if (S.pvzEvent) return { key: 'pvz', hard3x: Boolean(S.pvzEvent.hard3x) };
      if (S.jcEvent) return { key: 'judgement_cut', hard3x: Boolean(S.jcEvent.hard3x) };
      if (S.homelanderEvent) return { key: 'homelander', hard3x: Boolean(S.homelanderEvent.hard3x) };
    }
    return { key: '', hard3x: false };
  }

  function clearArena1Events(includeRandomFx = false) {
    S.minesweeper = null;
    S.tetrisEvent = null;
    S.paintEvent = null;
    S.glitchEvent = null;
    S.wormEvent = null;
    S.captchaEvent = null;
    S.timeStop = null;
    S.deathNote = null;
    S.shadowCloneEvent = null;
    S.sniperEvent = null;
    S.midasEvent = null;
    S.midasDeath = null;
    S.disaster = null;
    S.greenEvent = null;
    S.sansEvent = null;
    S.minosEvent = null;
    S.eyeEvent = null;
    S.twinsEvent = null;
    S.pvzEvent = null;
    S.jcEvent = null;
    S.homelanderEvent = null;
    S.burnDebuffUntil = 0;
    if (includeRandomFx) S.randomEffect = null;
    if (DOM.eventTimerBadge) DOM.eventTimerBadge.classList.add('hidden');
  }

  function shuffleIntoBag(pool, excludeKey) {
    const arr = pool.filter((k) => k !== excludeKey);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function startArena1ByCat(cat, excludeKey, hard3x, gNow, wNow) {
    if (cat === 'red' && Fn.startRedEvent) {
      S.redAttackBag = shuffleIntoBag(['minesweeper', 'tetris', 'paint', 'glitch', 'worm', 'captcha'], excludeKey);
      Fn.startRedEvent(wNow, hard3x);
    } else if (cat === 'gold' && Fn.startGoldEvent) {
      S.goldAttackBag = shuffleIntoBag(['timestop', 'deathnote', 'shadow_clone', 'sniper', 'midas'], excludeKey);
      Fn.startGoldEvent(gNow, hard3x, wNow);
    } else if (cat === 'purple' && Fn.startDisasterEvent) {
      S.disasterBag = shuffleIntoBag(['meteors', 'lasers', 'spikes', 'storm', 'hail', 'black_hole', 'rift', 'flowey'], excludeKey);
      Fn.startDisasterEvent(wNow, hard3x);
    } else if (cat === 'blue' && Fn.startBlueReferenceEvent) {
      S.blueBossBag = shuffleIntoBag(['sans', 'minos', 'eye', 'pvz', 'judgement_cut', 'homelander'], excludeKey);
      Fn.startBlueReferenceEvent(wNow, hard3x);
    } else if (cat === 'emerald') {
      if (Fn.startDisasterEvent) Fn.startDisasterEvent(wNow, hard3x);
    }
  }

  function applyDiceD6Result(face, wNow, gNow, dx, dy) {
    if (window.SnakeAudio.playDiceResult) window.SnakeAudio.playDiceResult(face);
    if (face === 6) {
      S.flashColor = '#fde047';
      S.flashAlpha = 0.48;
      S.shakeIntensity = Math.max(S.shakeIntensity, 8);
      Fn.spawnRing(dx, dy, '#fde047', 105);
      Fn.spawnParticles(dx, dy, '#facc15', 26, 220, 4.2);
    } else if (face === 1) {
      S.flashColor = '#be123c';
      S.flashAlpha = 0.56;
      S.shakeIntensity = Math.max(S.shakeIntensity, 16);
      Fn.spawnRing(dx, dy, '#ef4444', 115);
      Fn.spawnParticles(dx, dy, '#ff2a55', 28, 240, 4.4);
    } else {
      Fn.spawnRing(dx, dy, '#f43f5e', 56);
      Fn.spawnParticles(dx, dy, '#fff1f2', 12, 140, 3);
    }

    const room = S.currentRoom;
    const maxH = getMaxHearts();

    // ----- АРЕНА 1: реролл того же типа / 6 = убирает + 20 с регена / 1 = 3 бедствия разом -----
    if (room === 'main') {
      const cat = getActiveArena1Category();
      if (face === 6) {
        clearArena1Events(true);
        S.regenPotionUntil = Math.max(S.regenPotionUntil, gNow + 20000);
        if (Fn.updateHeartsUI) Fn.updateHeartsUI();
        if (Fn.renderHudPotions) Fn.renderHudPotions(gNow);
        Fn.showEventToast('🎲 6! ДЖЕКПОТ D6!', 'Бедствие снято + ускоренный реген на 20 с!', '#facc15');
        return;
      }
      if (face === 1) {
        clearArena1Events(false);
        const tripleCats = ['red', 'purple', Math.random() < 0.5 ? 'blue' : 'gold'];
        tripleCats.forEach((c) => startArena1ByCat(c, '', false, gNow, wNow));
        Fn.showEventToast('🎲 1! ПРОКЛЯТИЕ D6!', 'Вместо 1 бедствия сразу 3 одновременно!', '#ef4444');
        return;
      }
      if (cat) {
        const sub = getActiveArena1Subtype(cat);
        clearArena1Events(false);
        startArena1ByCat(cat, sub.key, sub.hard3x, gNow, wNow);
        Fn.showEventToast(`🎲 Выпало ${face}`, 'Бедствие переброшено на другое того же типа!', '#fb7185');
      } else if (S.randomEffect && Fn.startRandomEffect) {
        S.randomEffect = null;
        Fn.startRandomEffect(wNow);
        Fn.showEventToast(`🎲 Выпало ${face}`, 'Эффект арены переброшен!', '#fb7185');
      }
      return;
    }

    // ----- АРЕНА 2: 2–5 = бафф/дебафф / 6 = неуязвимость 10 с / 1 = ×3 скорость игры на 5 реальных секунд -----
    if (room === 'survive') {
      if (face === 6) {
        S.invulnUntil = Math.max(S.invulnUntil, wNow + 10000);
        Fn.showEventToast('🎲 6! БОЖЕСТВЕННЫЙ ЩИТ!', 'Неуязвимость на 10 секунд!', '#facc15');
        return;
      }
      if (face === 1) {
        S.artRun.diceTurboUntil = gNow + 5000;
        if (Fn.getEffectiveTickMs) S.tickMs = Fn.getEffectiveTickMs();
        Fn.showEventToast('🎲 1! ТУРБО-АД!', 'Вся игра ускорена в 3 раза на 5 секунд!', '#ef4444');
        return;
      }
      const isBuff = Math.random() < 0.5;
      if (isBuff) {
        const r = Math.floor(Math.random() * 3);
        if (r === 0) {
          S.goldenHearts = (S.goldenHearts || 0) + 1;
          S.burnDebuffUntil = 0;
          if (Fn.updateHeartsUI) Fn.updateHeartsUI();
          if (Fn.renderHudPotions) Fn.renderHudPotions(gNow);
          Fn.showEventToast(`🎲 ${face} · БАФФ!`, '+1 Золотое ❤️ и снятие Ожога!', '#4ade80');
        } else if (r === 1) {
          S.chronoPotionUntil = Math.max(S.chronoPotionUntil, gNow + 7000);
          if (Fn.renderHudPotions) Fn.renderHudPotions(gNow);
          Fn.showEventToast(`🎲 ${face} · БАФФ!`, 'Фокус D6: угрозы медленнее на 45% (7 с)!', '#38bdf8');
        } else {
          if (S.surviveTimer) S.surviveTimer.startTime -= 6000;
          S.invulnUntil = Math.max(S.invulnUntil, wNow + 2500);
          Fn.showEventToast(`🎲 ${face} · БАФФ!`, '−6 с таймера этапа и +2.5 с щита!', '#a855f7');
        }
      } else {
        const r = Math.floor(Math.random() * 3);
        if (r === 0) {
          if (Fn.applyPlayerBurn) Fn.applyPlayerBurn(wNow, 9000);
          Fn.showEventToast(`🎲 ${face} · ДЕБАФФ!`, 'Ожог D6 на 9 секунд!', '#f97316');
        } else if (r === 1) {
          S.artRun.diceEnemySpeedUntil = gNow + 7000;
          S.artRun.diceEnemySpeedMult = 1.4;
          Fn.showEventToast(`🎲 ${face} · ДЕБАФФ!`, 'Враги ускорены ×1.4 на 7 секунд!', '#ef4444');
        } else if (!S.randomEffect && Fn.startRandomEffect) {
          Fn.startRandomEffect(wNow);
          Fn.showEventToast(`🎲 ${face} · ДЕБАФФ!`, 'На арену сброшен случайный эффект!', '#ef4444');
        } else {
          S.hearts = Math.max(1, S.hearts);
          S.healProgress = 0;
          Fn.showEventToast(`🎲 ${face} · ДЕБАФФ!`, 'Прогресс самохила сброшен!', '#fb7185');
        }
      }
      return;
    }

    // ----- ПОЖИРАТЕЛЬ БОГОВ (СЕКРЕТНЫЙ БОСС) -----
    if (S.dogBoss && !S.dogBoss.defeated) {
      if (face === 6) {
        const worms = Fn.getLiveDogWorms ? Fn.getLiveDogWorms() : [];
        worms.forEach((w) => {
          if (Fn.damageDogWorm) Fn.damageDogWorm(w, 333, false, { source: 'dice_d6', color: '#fde047' });
        });
        Fn.spawnRing(dx, dy, '#fde047', 130);
        Fn.showEventToast('🎲 6! КОСМИЧЕСКАЯ КАРА!', 'Кубик D6 нанёс 333 урона Пожирателю Богов!', '#fde047');
        return;
      }
      if (face === 1) {
        if (!S.dogBoss.isInfernum && Fn.upgradeDogToInfernum) {
          Fn.upgradeDogToInfernum(wNow);
        } else if (Fn.spawnSecondDog) {
          Fn.spawnSecondDog(wNow);
        }
        return;
      }
      const dogBuff = Math.random() < 0.5;
      if (dogBuff) {
        const r = Math.floor(Math.random() * 2);
        if (r === 0) {
          S.artRun.dogDamageBuffUntil = gNow + 12000;
          S.artRun.dogDamageMult = 1.5;
          S.speedPotionUntil = Math.max(S.speedPotionUntil || 0, gNow + 10000);
          if (Fn.getEffectiveTickMs) S.tickMs = Fn.getEffectiveTickMs();
          Fn.showEventToast(`🎲 ${face} · БАФФ D6!`, '+50% урон по Догу и ускорение!', '#4ade80');
        } else {
          const gained = Fn.healDogPlayer ? Fn.healDogPlayer(35) : 0;
          Fn.showEventToast(`🎲 ${face} · БАФФ D6!`, `Восстановлено +${gained || 35} HP на арене Дога!`, '#38bdf8');
        }
      } else {
        S.dogBoss.enrageUntil = Math.max(S.dogBoss.enrageUntil || 0, wNow + 9000);
        Fn.showEventToast(`🎲 ${face} · ДЕБАФФ D6!`, 'Пожиратель Богов ускорился на 9 секунд!', '#ef4444');
      }
      return;
    }

    // ----- АРЕНА 3 (ЗМЕЯ 2 / ФИНАЛ): 2–5 = бафф/дебафф / 6 = смена фазы (в 3.3 щит 5 с) / 1 = 3 Рокочущих Рыцаря -----
    if (face === 6) {
      if (S.snakeBoss && S.snakeBoss.subState !== 'phase3_3' && S.snakeBoss.subState !== 'phase3_dissolve' && Fn.advanceBossPhaseByDice) {
        Fn.advanceBossPhaseByDice(U.getBossNow());
      } else {
        S.invulnUntil = Math.max(S.invulnUntil, wNow + 5000);
        Fn.showEventToast('🎲 6! ЗАЩИТНЫЙ ЩИТ!', 'Неуязвимость в финале на 5 секунд!', '#facc15');
      }
      return;
    }
    if (face === 1) {
      if (Fn.startRedGauntlet4) {
        Fn.startRedGauntlet4(wNow, { knightCount: 3, duration: 20000, noReward: true });
      }
      Fn.showEventToast('🎲 1! ТРИО РОКОЧУЩИХ РЫЦАРЕЙ!', 'Спавн 3 Рыцарей на арене босса (20 с)!', '#ef4444');
      return;
    }
    const bossBuff = Math.random() < 0.5;
    if (bossBuff) {
      const r = Math.floor(Math.random() * 3);
      if (r === 0) {
        S.goldenHearts = (S.goldenHearts || 0) + 1;
        S.burnDebuffUntil = 0;
        if (Fn.updateHeartsUI) Fn.updateHeartsUI();
        if (Fn.renderHudPotions) Fn.renderHudPotions(gNow);
        Fn.showEventToast(`🎲 ${face} · БАФФ!`, '+1 Золотое ❤️ и снятие Ожога!', '#4ade80');
      } else if (r === 1) {
        S.chronoPotionUntil = Math.max(S.chronoPotionUntil, gNow + 7000);
        if (Fn.renderHudPotions) Fn.renderHudPotions(gNow);
        Fn.showEventToast(`🎲 ${face} · БАФФ!`, 'Фокус D6: атаки босса медленнее (7 с)!', '#38bdf8');
      } else {
        S.invulnUntil = Math.max(S.invulnUntil, wNow + 3000);
        S.regenPotionUntil = Math.max(S.regenPotionUntil, gNow + 10000);
        Fn.showEventToast(`🎲 ${face} · БАФФ!`, 'Щит 3 с + ускоренный реген 10 с!', '#facc15');
      }
    } else {
      const r = Math.floor(Math.random() * 2);
      if (r === 0) {
        if (Fn.applyPlayerBurn) Fn.applyPlayerBurn(wNow, 9000);
        Fn.showEventToast(`🎲 ${face} · ДЕБАФФ!`, 'Ожог D6 на 9 секунд!', '#f97316');
      } else {
        S.artRun.diceEnemySpeedUntil = gNow + 6500;
        S.artRun.diceEnemySpeedMult = 1.35;
        Fn.showEventToast(`🎲 ${face} · ДЕБАФФ!`, 'Рывки и атаки босса ускорены (6.5 с)!', '#ef4444');
      }
    }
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
      if (S.artRun.theWorldCdUntil && gNow < S.artRun.theWorldCdUntil) {
        Fn.showEventToast('⏱ THE WORLD на КД', `Готово через ${Math.ceil((S.artRun.theWorldCdUntil - gNow) / 1000)}с`, '#c084fc');
        return false;
      }
      S.artRun.theWorldUntil = gNow + 5000;
      S.artRun.theWorldCdUntil = gNow + 10000;
      S.artRun.theWorldWaveAt = gNow;
      window.SnakeAudio.playZaWarudo();
      if (S.snakeBoss && S.snakeBoss.subState === 'phase2') {
        if (Fn.unlockAchievement) Fn.unlockAchievement('same_type_stand');
        Fn.showEventToast('⏱ СТЕНДЫ ОДНОГО ТИПА!', 'Красная змея тоже двигается в стоп-времени!', '#fde047');
      } else {
        Fn.showEventToast('⏱ THE WORLD!', 'Время остановилось на 5 секунд!', '#c084fc');
      }
      renderArtifactsHud();
      return true;
    }
    if (S.artRun.stand === 'king_crimson') {
      S.artRun.kingCrimsonUntil = gNow + 10000;
      window.SnakeAudio.playKingCrimson();
      Fn.showEventToast('👁 KING CRIMSON!', 'Видишь все атаки будущего на 10 с!', '#e11d48');
      renderArtifactsHud();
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
      if (S.homelanderEvent && Array.isArray(S.homelanderEvent.punches)) deflectList(S.homelanderEvent.punches, true);
      if (S.sniperEvent && Array.isArray(S.sniperEvent.bullets)) deflectList(S.sniperEvent.bullets, false);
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
      if (S.dogBoss && Array.isArray(S.dogBoss.projectiles)) {
        deflectList(S.dogBoss.projectiles, true);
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
      if (S.disaster) {
        if (Array.isArray(S.disaster.lasers)) S.disaster.lasers = [];
        if (S.disaster.kind === 'black_hole') {
          const bx = (S.disaster.bhX + 0.5) * S.cellSize;
          const by = (S.disaster.bhY + 0.5) * S.cellSize;
          if (Math.hypot(bx - hx, by - hy) <= empR) {
            S.disaster.nextPullAt = Math.max(S.disaster.nextPullAt, now + 2200);
            Fn.spawnParticles(bx, by, '#38bdf8', 14, 150, 3);
          }
          if (Array.isArray(S.disaster.voidDebris)) {
            S.disaster.voidDebris = S.disaster.voidDebris.filter(
              (db) => db.x === undefined || Math.hypot(db.x - hx, db.y - hy) > empR
            );
          }
        }
        if (S.disaster.kind === 'rift') {
          if (S.disaster.riftSet && Array.isArray(S.disaster.activeRifts)) {
            S.disaster.activeRifts.forEach((rf) => {
              rf.cells = rf.cells.filter((c) => {
                if (Math.hypot((c.x + 0.5) * S.cellSize - hx, (c.y + 0.5) * S.cellSize - hy) <= empR) {
                  S.disaster.riftSet.delete(`${c.x},${c.y}`);
                  rf.keySet.delete(`${c.x},${c.y}`);
                  return false;
                }
                return true;
              });
            });
            S.disaster.cells = S.disaster.activeRifts.flatMap((rf) => rf.cells);
          }
          if (Array.isArray(S.disaster.rocks)) {
            S.disaster.rocks = S.disaster.rocks.filter(
              (rk) => rk.impacted || Math.hypot((rk.tx + 0.5) * S.cellSize - hx, (rk.ty + 0.5) * S.cellSize - hy) > empR
            );
          }
        }
        if (S.disaster.kind === 'flowey') {
          if (Array.isArray(S.disaster.petals)) {
            S.disaster.petals = S.disaster.petals.filter((p) => Math.hypot(p.x - hx, p.y - hy) > empR);
          }
          if (Array.isArray(S.disaster.thorns)) {
            S.disaster.thorns = S.disaster.thorns.filter((th) => Math.hypot(th.x - hx, th.y - hy) > empR);
          }
          if (Array.isArray(S.disaster.flowers)) {
            S.disaster.flowers = S.disaster.flowers.filter(
              (fl) => fl.kind !== 'poison' || Math.hypot((fl.x + 0.5) * S.cellSize - hx, (fl.y + 0.5) * S.cellSize - hy) > empR
            );
          }
        }
      }
      if (S.greenEvent && Array.isArray(S.greenEvent.stormStrikes)) S.greenEvent.stormStrikes = [];
      if (S.sansEvent && Array.isArray(S.sansEvent.blasters)) {
        S.sansEvent.blasters = S.sansEvent.blasters.filter((b) => b.fired);
      }
      if (S.twinsEvent) {
        S.twinsEvent.bolts = [];
        if (S.twinsEvent.ret) S.twinsEvent.ret.hitThisDash = true;
      }
      if (S.pvzEvent && Array.isArray(S.pvzEvent.zombies)) {
        S.pvzEvent.zombies = S.pvzEvent.zombies.filter((z) => {
          if (Math.hypot(z.x - hx, z.y - hy) <= empR) {
            Fn.spawnParticles(z.x, z.y, '#84cc16', 8, 120, 2.8);
            return false;
          }
          return true;
        });
      }
      if (S.jcEvent) {
        if (Array.isArray(S.jcEvent.severedChains)) {
          S.jcEvent.severedChains.forEach((ch) => {
            ch.segs = ch.segs.filter(
              (s) => Math.hypot((s.x + 0.5) * S.cellSize - hx, (s.y + 0.5) * S.cellSize - hy) > empR
            );
          });
          S.jcEvent.severedChains = S.jcEvent.severedChains.filter((ch) => ch.segs.length > 0);
          S.jcEvent.severed = S.jcEvent.severedChains.flatMap((ch) =>
            ch.segs.map((s) => ({ x: s.x, y: s.y, until: ch.until, chainId: ch.id }))
          );
        }
        if (S.jcEvent.phase === 'build' && Array.isArray(S.jcEvent.slashes)) {
          S.jcEvent.slashes = S.jcEvent.slashes.filter(
            (sl) => U.pointToSegmentDist(hx, hy, sl.x1, sl.y1, sl.x2, sl.y2) > empR * 0.85
          );
        }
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
      if (S.glitchEvent && Array.isArray(S.glitchEvent.cells)) {
        S.glitchEvent.cells = S.glitchEvent.cells.filter((c) => {
          if (Math.hypot((c.x + 0.5) * S.cellSize - hx, (c.y + 0.5) * S.cellSize - hy) <= empR) {
            if (S.glitchEvent.solidSet) S.glitchEvent.solidSet.delete(`${c.x},${c.y}`);
            return false;
          }
          return true;
        });
      }
      if (S.wormEvent && Array.isArray(S.wormEvent.segs)) {
        if (S.wormEvent.segs.some((s) => Math.hypot((s.x + 0.5) * S.cellSize - hx, (s.y + 0.5) * S.cellSize - hy) <= empR)) {
          S.wormEvent.stunUntil = now + 2200;
          Fn.spawnRing((S.wormEvent.segs[0].x + 0.5) * S.cellSize, (S.wormEvent.segs[0].y + 0.5) * S.cellSize, '#38bdf8', S.cellSize * 2.4);
        }
      }
      if (S.captchaEvent && S.captchaEvent.phase === 'active' && Array.isArray(S.captchaEvent.tiles)) {
        S.captchaEvent.tiles.forEach((t) => {
          if (!t.isTarget || t.checked) return;
          const tcx = ((t.x0 + t.x1 + 1) * 0.5) * S.cellSize;
          const tcy = ((t.y0 + t.y1 + 1) * 0.5) * S.cellSize;
          if (Math.hypot(tcx - hx, tcy - hy) <= empR * 1.45) {
            t.checked = true;
            t.checkedAt = now;
            S.captchaEvent.checkedCount++;
            Fn.spawnRing(tcx, tcy, '#38bdf8', S.cellSize * 2.4);
          }
        });
      }
      if (S.timeStop && Array.isArray(S.timeStop.knives)) {
        S.timeStop.knives = S.timeStop.knives.filter((k) => Math.hypot(k.x - hx, k.y - hy) > empR);
      }
      if (S.sniperEvent) {
        S.sniperEvent.stunUntil = now + 2200;
        if (Array.isArray(S.sniperEvent.bullets)) {
          S.sniperEvent.bullets = S.sniperEvent.bullets.filter((b) => Math.hypot(b.x - hx, b.y - hy) > empR);
        }
      }
      if (S.midasEvent && Array.isArray(S.midasEvent.cells)) {
        S.midasEvent.cells = S.midasEvent.cells.filter((c) => {
          if (Math.hypot((c.x + 0.5) * S.cellSize - hx, (c.y + 0.5) * S.cellSize - hy) <= empR) {
            if (S.midasEvent.solidSet) S.midasEvent.solidSet.delete(`${c.x},${c.y}`);
            return false;
          }
          return true;
        });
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
      // Пожиратель Богов (DoG): глаза Хоумлендера плавят его броню без прямого урона (×2 входящий урон 10 с)!
      if (S.dogBoss && !S.dogBoss.defeated && Fn.onDogArmorMelted) {
        const worms = Fn.getLiveDogWorms ? Fn.getLiveDogWorms() : [];
        worms.forEach((w) => {
          const hitSeg = Array.isArray(w.segments) && w.segments.find((seg) => hitBeam(seg.x, seg.y, 26));
          if (hitSeg) {
            S.artRun.laserHitPt = { x: hitSeg.x, y: hitSeg.y };
            Fn.onDogArmorMelted(w, gNow, hitSeg.x, hitSeg.y);
          }
        });
      }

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
      if (S.homelanderEvent && Array.isArray(S.homelanderEvent.punches)) burnProj(S.homelanderEvent.punches);
      if (S.sniperEvent && Array.isArray(S.sniperEvent.bullets)) burnProj(S.sniperEvent.bullets);
      if (S.twinsEvent) {
        burnProj(S.twinsEvent.fireballs);
        burnProj(S.twinsEvent.bolts);
      }
      if (S.dogBoss && Array.isArray(S.dogBoss.projectiles)) {
        burnProj(S.dogBoss.projectiles);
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
      } else if (!gm.landed ? false : !S.sandboxAdminUsed && Math.hypot(hx - gm.tx, hy - gm.ty) < S.cellSize * 1.45) {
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
      if (S.homelanderEvent && Array.isArray(S.homelanderEvent.punches)) {
        checkProjList(S.homelanderEvent.punches, (arr, idx) => arr.splice(idx, 1));
      }
      if (S.sniperEvent && Array.isArray(S.sniperEvent.bullets)) {
        checkProjList(S.sniperEvent.bullets, (arr, idx) => arr.splice(idx, 1));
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
      } else if ((S.hp ?? U.getMaxHp()) < U.getMaxHp()) {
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
      else if (!S.sandboxAdminUsed && Math.hypot(hx - rf.x, hy - rf.y) < S.cellSize * 1.4) {
        S.artRun.rickFlaskDrop = null;
        S.alchemy.ingredients.rick_flask = (S.alchemy.ingredients.rick_flask || 0) + 1;
        Fn.saveAlchemy();
        window.SnakeAudio.playBrewPotion();
        Fn.showEventToast('🧪 +1 КОЛБА РИКА!', 'Открой Предметы → Артефакты!', '#4ade80');
      }
    }

    // 5b. Инферно-аура Космолитового Эликсира (5 ур./с всем боссам и врагам)
    if (U.isCosmiliteAegisActive && U.isCosmiliteAegisActive(gNow)) {
      if (gNow >= (S.cosmiliteAuraTickAt || 0)) {
        S.cosmiliteAuraTickAt = gNow + 1000;
        const targets = getCombatTargets();
        targets.forEach((t) => {
          applyDamageToTarget(t, 5, { noCrit: true, color: '#f97316' });
        });
      }
      if (Math.random() < 0.3) {
        const ang = Math.random() * Math.PI * 2;
        const r = S.cellSize * (1.2 + Math.random() * 1.4);
        Fn.spawnParticles(hx + Math.cos(ang) * r, hy + Math.sin(ang) * r, Math.random() < 0.5 ? '#f97316' : '#c084fc', 1, 55, 2.5);
      }
    }

    // 6. Редкий чёрный кейс на Арене 2 (1 к 100) → Сыворотка V
    if (S.artRun.briefcase) {
      const bc = S.artRun.briefcase;
      if (gNow >= bc.until) S.artRun.briefcase = null;
      else if (!S.sandboxAdminUsed && Math.hypot(hx - bc.x, hy - bc.y) < S.cellSize * 1.45) {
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
        if (!S.sandboxAdminUsed && fl.x === head.x && fl.y === head.y) {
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

    // 8b. Картонная Коробка MGS — выход по таймеру + частицы крышек
    if (S.artRun.boxUntil && gNow >= S.artRun.boxUntil) {
      exitBoxStealth(gNow, true);
    }
    if (Array.isArray(S.artRun.boxExitFx) && S.artRun.boxExitFx.length > 0) {
      S.artRun.boxExitFx.forEach((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.rot += p.vr * dt;
      });
      S.artRun.boxExitFx = S.artRun.boxExitFx.filter((p) => gNow < p.until);
    }

    // 8c. Анимация броска Кубика D6 + завершение модификаторов
    if (S.artRun.diceRoll) {
      const dr = S.artRun.diceRoll;
      const el = gNow - dr.startAt;
      if (!dr.bounce1 && el >= dr.rollDur * 0.54) {
        dr.bounce1 = true;
        if (window.SnakeAudio.playDiceTick) window.SnakeAudio.playDiceTick();
        Fn.spawnParticles(lerp(dr.sx, dr.tx, 0.72), lerp(dr.sy, dr.ty, 0.72) + 8, '#e2e8f0', 6, 85, 2.2);
      }
      if (!dr.bounce2 && el >= dr.rollDur * 0.82) {
        dr.bounce2 = true;
        if (window.SnakeAudio.playDiceTick) window.SnakeAudio.playDiceTick();
      }
      if (!dr.applied && el >= dr.rollDur) {
        dr.applied = true;
        applyDiceD6Result(dr.face, now, gNow, dr.tx, dr.ty);
      }
      if (el >= dr.rollDur + dr.revealDur) {
        S.artRun.diceRoll = null;
      }
    }
    if (S.artRun.diceTurboUntil && gNow >= S.artRun.diceTurboUntil) {
      S.artRun.diceTurboUntil = 0;
      if (Fn.getEffectiveTickMs) S.tickMs = Fn.getEffectiveTickMs();
      Fn.showEventToast('⏱ Турбо D6 закончилось', 'Скорость игры вернулась к норме', '#38bdf8');
    }
    if (S.artRun.diceEnemySpeedUntil && gNow >= S.artRun.diceEnemySpeedUntil) {
      S.artRun.diceEnemySpeedUntil = 0;
      S.artRun.diceEnemySpeedMult = 1;
    }

    // 8d. Боевая система и 4 оружия (Ямато, Чёрный осколок, Монтировка, Гастер-бластер)
    updateCombatWeapons(now, gNow, dt, hx, hy);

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
        if (S.homelanderEvent) {
          pushCircle(S.homelanderEvent.x, S.homelanderEvent.y, cs * 1.1, '#ef4444');
          if (Array.isArray(S.homelanderEvent.punches)) {
            S.homelanderEvent.punches.forEach((pn) => pushCircle(pn.x, pn.y, 6, '#ef4444'));
          }
        }
        if (S.sniperEvent && Array.isArray(S.sniperEvent.bullets)) {
          S.sniperEvent.bullets.forEach((b) => { if (b.active) pushCircle(b.x, b.y, 5, '#fbbf24'); });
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

    // 8b. Инферно-аура Космолитового Эликсира
    if (U.isCosmiliteAegisActive && U.isCosmiliteAegisActive(gNow) && head) {
      ctx.save();
      const pulse = 0.42 + 0.25 * Math.sin(gNow * 0.012);
      const auraR = cs * 2.6 + Math.sin(gNow * 0.01) * 4;
      ctx.strokeStyle = `rgba(249, 115, 22, ${pulse + 0.2})`;
      ctx.fillStyle = `rgba(249, 115, 22, ${pulse * 0.16})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(hx, hy, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = `rgba(192, 132, 252, ${pulse})`;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(hx, hy, auraR * 0.72, gNow * 0.004, gNow * 0.004 + Math.PI * 2);
      ctx.stroke();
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

    // 13. King Crimson (Epitaph) — малиновая аура, рваный глитч + прогноз ВСЕХ будущих атак на 10 секунд!
    if (gNow < S.artRun.kingCrimsonUntil) {
      const lx = S.camX - CANVAS_W / 2;
      const ly = S.camY - CANVAS_H / 2;
      const wNow = getWorldNow();
      const PRED_SEC = 10;
      const rb = Fn.getRoomBounds && S.snake.length > 0 ? Fn.getRoomBounds(S.snake[0].x, S.snake[0].y) : null;
      const arenaX0 = rb ? rb.xMin * cs : lx;
      const arenaX1 = rb ? (rb.xMax + 1) * cs : lx + CANVAS_W;
      const arenaY0 = rb ? rb.yMin * cs : ly;
      const arenaY1 = rb ? (rb.yMax + 1) * cs : ly + CANVAS_H;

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

      const drawVelProj = (arr, col, maxBounces = 0) => {
        if (!Array.isArray(arr)) return;
        arr.forEach((p) => {
          if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') return;
          let vx = p.vx || 0;
          let vy = p.vy || 0;
          if (!vx && !vy && typeof p.angle === 'number' && typeof p.speed === 'number') {
            vx = Math.cos(p.angle) * p.speed;
            vy = Math.sin(p.angle) * p.speed;
          }
          if (!vx && !vy) return;
          let px = p.x;
          let py = p.y;
          let remT = PRED_SEC;
          const bLimit = typeof p.bouncesLeft === 'number' ? p.bouncesLeft : typeof p.maxBounces === 'number' ? Math.max(0, p.maxBounces - (p.bounces || 0)) : maxBounces;
          let bounces = 0;

          ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.moveTo(px, py);
          for (let step = 0; step <= bLimit && remT > 0.01; step++) {
            let tHit = remT;
            let hitX = false;
            let hitY = false;
            if (bounces < bLimit) {
              if (vx > 1 && px < arenaX1) {
                const tx = (arenaX1 - px) / vx;
                if (tx < tHit) { tHit = tx; hitX = true; hitY = false; }
              } else if (vx < -1 && px > arenaX0) {
                const tx = (arenaX0 - px) / vx;
                if (tx < tHit) { tHit = tx; hitX = true; hitY = false; }
              }
              if (vy > 1 && py < arenaY1) {
                const ty = (arenaY1 - py) / vy;
                if (ty < tHit) { tHit = ty; hitY = true; hitX = false; }
              } else if (vy < -1 && py > arenaY0) {
                const ty = (arenaY0 - py) / vy;
                if (ty < tHit) { tHit = ty; hitY = true; hitX = false; }
              }
            }
            px += vx * tHit;
            py += vy * tHit;
            ctx.lineTo(px, py);
            remT -= tHit;
            if (hitX || hitY) {
              bounces++;
              if (hitX) vx = -vx;
              if (hitY) vy = -vy;
              ctx.fillStyle = col;
              ctx.fillRect(px - 3, py - 3, 6, 6);
            } else {
              break;
            }
          }
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(px, py, 3.2, 0, Math.PI * 2);
          ctx.fill();
        });
      };

      const drawLaserLine = (x1, y1, x2, y2, col, width = 10) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(2, width * 0.35);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.lineWidth = 2.2;
      };

      const drawZoneCircle = (cx, cy, r, col) => {
        ctx.strokeStyle = col;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      };

      const drawCellBox = (gx, gy, col) => {
        ctx.strokeStyle = col;
        ctx.strokeRect(gx * cs + 2, gy * cs + 2, cs - 4, cs - 4);
      };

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
          drawZoneCircle(mx, my, cs * 1.35, 'rgba(244, 63, 94, 0.9)');
        });
      };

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
            drawCellBox(c.x, c.y, 'rgba(255, 255, 255, 0.85)');
          });
        });
      };

      const drawBlasterPred = (arr) => {
        if (!Array.isArray(arr)) return;
        arr.forEach((b) => {
          if (b.fired) return;
          const ang = b.angle || 0;
          drawLaserLine(b.x, b.y, b.x + Math.cos(ang) * 1200, b.y + Math.sin(ang) * 1200, 'rgba(255, 255, 255, 0.9)', cs);
        });
      };

      const drawBonesPred = (arr) => {
        if (!Array.isArray(arr)) return;
        arr.forEach((bn) => {
          if (typeof bn.x !== 'number' || typeof bn.y !== 'number') return;
          const ex = bn.x + (bn.vx || 0) * PRED_SEC;
          const ey = bn.y + (bn.vy || 0) * PRED_SEC;
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.82)';
          ctx.beginPath();
          if (bn.horizontal) {
            ctx.moveTo(bn.x, bn.gapMin || arenaY0);
            ctx.lineTo(ex, bn.gapMin || arenaY0);
            ctx.moveTo(bn.x, bn.gapMax || arenaY1);
            ctx.lineTo(ex, bn.gapMax || arenaY1);
          } else {
            ctx.moveTo(bn.gapMin || arenaX0, bn.y);
            ctx.lineTo(bn.gapMin || arenaX0, ey);
            ctx.moveTo(bn.gapMax || arenaX1, bn.y);
            ctx.lineTo(bn.gapMax || arenaX1, ey);
          }
          ctx.stroke();
        });
      };

      // --- Обычные события ---
      if (S.timeStop) {
        drawVelProj(S.timeStop.knives, 'rgba(244, 63, 94, 0.9)', 0);
        if (S.timeStop.roller && S.timeStop.roller.active) drawVelProj([S.timeStop.roller], 'rgba(250, 204, 21, 0.95)', 4);
      }
      if (S.homelanderEvent) {
        drawVelProj(S.homelanderEvent.punches, 'rgba(239, 68, 68, 0.9)', 0);
        if (Array.isArray(S.homelanderEvent.lasers)) {
          S.homelanderEvent.lasers.forEach((ls) => drawLaserLine(ls.x1, ls.y1, ls.x2, ls.y2, 'rgba(239, 68, 68, 0.95)', ls.width || 14));
        }
      }
      if (S.sniperEvent) {
        if (typeof S.sniperEvent.aimX === 'number' && typeof S.sniperEvent.aimY === 'number') {
          drawLaserLine(S.sniperEvent.x || arenaX0, S.sniperEvent.y || arenaY0, S.sniperEvent.aimX, S.sniperEvent.aimY, 'rgba(250, 204, 21, 0.9)', 6);
        }
        drawVelProj(S.sniperEvent.bullets, 'rgba(250, 204, 21, 0.92)', 0);
      }
      if (S.twinsEvent) {
        drawVelProj(S.twinsEvent.fireballs, 'rgba(74, 222, 128, 0.88)', 0);
        drawVelProj(S.twinsEvent.bolts, 'rgba(248, 113, 113, 0.88)', 0);
        drawVelProj([S.twinsEvent.spaz, S.twinsEvent.ret], 'rgba(255, 255, 255, 0.85)', 0);
      }
      if (S.randomEffect && S.randomEffect.kind === 'pinball') drawVelProj(S.randomEffect.balls, 'rgba(56, 189, 248, 0.9)', 8);
      if (S.disaster) {
        drawMeteorsPred(S.disaster.meteors);
        if (Array.isArray(S.disaster.lasers)) {
          S.disaster.lasers.forEach((ls) => {
            if (typeof ls.x1 === 'number') drawLaserLine(ls.x1, ls.y1, ls.x2, ls.y2, 'rgba(244, 63, 94, 0.9)', ls.width || 12);
          });
        }
        if (S.disaster.kind === 'rift') drawMeteorsPred(S.disaster.rocks);
        if (S.disaster.kind === 'black_hole' && S.disaster.bhPhase === 'collapse_warn') {
          drawZoneCircle((S.disaster.bhX + 0.5) * cs, (S.disaster.bhY + 0.5) * cs, S.disaster.maxRingR, 'rgba(255, 255, 255, 0.9)');
        }
        if (S.disaster.kind === 'flowey' && Array.isArray(S.disaster.flowers)) {
          S.disaster.flowers.forEach((fl) => {
            if (fl.kind === 'poison' && wNow < fl.bloomAt) drawCellBox(fl.x, fl.y, 'rgba(244, 63, 94, 0.9)');
          });
        }
        if (Array.isArray(S.disaster.cells) && S.disaster.wavePhase === 'warn') {
          const predList = S.disaster.kind === 'rift' && Array.isArray(S.disaster.warnCells) ? S.disaster.warnCells : S.disaster.cells;
          predList.forEach((c) => drawCellBox(c.x, c.y, 'rgba(255, 255, 255, 0.85)'));
        }
      }
      if (S.jcEvent && S.jcEvent.phase === 'build' && Array.isArray(S.jcEvent.slashes)) {
        S.jcEvent.slashes.forEach((sl) => {
          if (wNow >= sl.spawnAt) drawLaserLine(sl.x1, sl.y1, sl.x2, sl.y2, 'rgba(255, 255, 255, 0.85)', 6);
        });
      }
      if (S.glitchEvent && S.glitchEvent.phase === 'warn' && Array.isArray(S.glitchEvent.cells)) {
        S.glitchEvent.cells.forEach((c) => drawCellBox(c.x, c.y, 'rgba(255, 255, 255, 0.85)'));
      }
      if (S.greenEvent) {
        drawMeteorsPred(S.greenEvent.meteors);
        drawLightningPred(S.greenEvent.stormStrikes);
      }
      if (S.sansEvent) {
        drawBlasterPred(S.sansEvent.blasters);
        drawBonesPred(S.sansEvent.bones);
      }
      if (S.eyeEvent && (S.eyeEvent.vx || S.eyeEvent.vy)) drawVelProj([S.eyeEvent], 'rgba(244, 63, 94, 0.92)', 0);
      if (S.minosEvent && S.minosEvent.dashing && typeof S.minosEvent.tx === 'number') {
        drawLaserLine(S.minosEvent.x, S.minosEvent.y, S.minosEvent.tx, S.minosEvent.ty, 'rgba(56, 189, 248, 0.92)', 16);
      }
      if (S.deathNote && Array.isArray(S.deathNote.feathers)) drawVelProj(S.deathNote.feathers, 'rgba(244, 63, 94, 0.85)', 0);
      if (S.pvzEvent) {
        drawVelProj(S.pvzEvent.peas, 'rgba(74, 222, 128, 0.85)', 0);
        drawVelProj(S.pvzEvent.zombies, 'rgba(244, 63, 94, 0.85)', 0);
      }

      // --- Арена 2 (Этапы 1–4) ---
      if (S.redGauntlet) {
        drawMeteorsPred(S.redGauntlet.meteors);
        drawLightningPred(S.redGauntlet.lightnings);
        if (Array.isArray(S.redGauntlet.activeStrips)) {
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.92)';
          S.redGauntlet.activeStrips.forEach((st) => {
            if (st.axis === 'row') ctx.strokeRect(arenaX0, st.index * cs, arenaX1 - arenaX0, cs);
            else ctx.strokeRect(st.index * cs, arenaY0, cs, arenaY1 - arenaY0);
          });
        }
        if (Array.isArray(S.redGauntlet.hotZones)) {
          S.redGauntlet.hotZones.forEach((z) => drawCellBox(z.x, z.y, 'rgba(249, 115, 22, 0.9)'));
        }
        if (S.redGauntlet.spinnerInit) {
          const spCx = 55 * cs;
          const spCy = 15 * cs;
          for (let i = 0; i < S.redGauntlet.spinnerBeams; i++) {
            const ang = S.redGauntlet.spinnerAngle + (i * Math.PI * 2) / S.redGauntlet.spinnerBeams;
            drawLaserLine(spCx, spCy, spCx + Math.cos(ang) * 900, spCy + Math.sin(ang) * 900, 'rgba(244, 63, 94, 0.88)', 10);
          }
        }
      }
      if (S.redGauntlet2) {
        drawVelProj(S.redGauntlet2.ricochets, 'rgba(192, 132, 252, 0.92)', 6);
        drawVelProj(S.redGauntlet2.rollers, 'rgba(250, 204, 21, 0.95)', 4);
        drawBlasterPred(S.redGauntlet2.blasters);
      }
      if (S.redGauntlet3) {
        drawVelProj(S.redGauntlet3.ricochets, 'rgba(248, 113, 113, 0.92)', 6);
        drawMeteorsPred(S.redGauntlet3.meteors);
        drawLightningPred(S.redGauntlet3.lightnings);
        if (Array.isArray(S.redGauntlet3.orbitals)) {
          S.redGauntlet3.orbitals.forEach((o) => drawZoneCircle((o.tx + 0.5) * cs, (o.ty + 0.5) * cs, cs * 1.6, 'rgba(244, 63, 94, 0.92)'));
        }
        if (Array.isArray(S.redGauntlet3.fireStrips)) {
          ctx.strokeStyle = 'rgba(249, 115, 22, 0.9)';
          S.redGauntlet3.fireStrips.forEach((fs) => {
            if (fs.axis === 'row') ctx.strokeRect(arenaX0, fs.index * cs, arenaX1 - arenaX0, cs);
            else ctx.strokeRect(fs.index * cs, arenaY0, cs, arenaY1 - arenaY0);
          });
        }
      }
      if (S.redGauntlet4) {
        drawVelProj(S.redGauntlet4.stars, 'rgba(250, 204, 21, 0.92)', 0);
        drawVelProj(S.redGauntlet4.shards, 'rgba(255, 255, 255, 0.9)', 0);
        drawVelProj(S.redGauntlet4.swords, 'rgba(244, 63, 94, 0.92)', 0);
        if (Array.isArray(S.redGauntlet4.slashes)) {
          S.redGauntlet4.slashes.forEach((sl) => {
            if (!sl.slashed) drawLaserLine(sl.x1, sl.y1, sl.x2, sl.y2, 'rgba(255, 255, 255, 0.9)', 8);
          });
        }
      }

      // --- Босс Красная Змея (все фазы) ---
      if (S.snakeBoss) {
        const b = S.snakeBoss;
        drawVelProj(b.ricochets, 'rgba(192, 132, 252, 0.92)', 6);
        if (Array.isArray(b.swords)) {
          b.swords.forEach((sw) => {
            if (!sw.slashed) drawLaserLine(sw.x1, sw.y1, sw.x2, sw.y2, 'rgba(244, 63, 94, 0.92)', 8);
          });
        }
        if (Array.isArray(b.lasers)) {
          b.lasers.forEach((ls) => drawLaserLine(ls.x1, ls.y1, ls.x2, ls.y2, 'rgba(255, 255, 255, 0.92)', 10));
        }
        if (Array.isArray(b.bombs)) {
          b.bombs.forEach((bm) => {
            if (!bm.exploded) drawZoneCircle((bm.x + 0.5) * cs, (bm.y + 0.5) * cs, cs * 2.2, 'rgba(249, 115, 22, 0.92)');
          });
        }
        if (b.p2) {
          if (Array.isArray(b.p2.punishLasers)) {
            b.p2.punishLasers.forEach((ls) => drawLaserLine(ls.x1, ls.y1, ls.x2, ls.y2, 'rgba(244, 63, 94, 0.95)', 14));
          }
          if (Array.isArray(b.p2.orbitals)) {
            b.p2.orbitals.forEach((o) => drawZoneCircle((o.tx + 0.5) * cs, (o.ty + 0.5) * cs, cs * 1.8, 'rgba(244, 63, 94, 0.92)'));
          }
        }
        if (b.p3) {
          const p3 = b.p3;
          if (Array.isArray(p3.judgements)) p3.judgements.forEach((j) => { if (!j.boomed) drawZoneCircle(j.cx, j.cy, j.radius || cs * 2.5, 'rgba(56, 189, 248, 0.92)'); });
          if (Array.isArray(p3.knightSlashes)) p3.knightSlashes.forEach((sl) => { if (!sl.slashed) drawLaserLine(sl.x1, sl.y1, sl.x2, sl.y2, 'rgba(255, 255, 255, 0.92)', 8); });
          drawVelProj(p3.knightStars, 'rgba(250, 204, 21, 0.92)', 0);
          drawBlasterPred(p3.blasters);
          drawBonesPred(p3.bones);
          drawVelProj(p3.knives, 'rgba(244, 63, 94, 0.92)', 3);
          if (Array.isArray(p3.fireStrips)) {
            ctx.strokeStyle = 'rgba(249, 115, 22, 0.92)';
            p3.fireStrips.forEach((fs) => {
              if (fs.horizontal) ctx.strokeRect(arenaX0, fs.posCell * cs, arenaX1 - arenaX0, cs);
              else ctx.strokeRect(fs.posCell * cs, arenaY0, cs, arenaY1 - arenaY0);
            });
          }
          if (Array.isArray(p3.orbitals)) p3.orbitals.forEach((o) => drawZoneCircle((o.tx + 0.5) * cs, (o.ty + 0.5) * cs, cs * 1.7, 'rgba(244, 63, 94, 0.92)'));
          drawLightningPred(p3.lightningWaves);
          drawVelProj(p3.hailDrops, 'rgba(56, 189, 248, 0.88)', 0);
          drawMeteorsPred(p3.meteors);
          if (Array.isArray(p3.mines)) p3.mines.forEach((mn) => { if (!mn.exploded) drawZoneCircle((mn.tx + 0.5) * cs, (mn.ty + 0.5) * cs, cs * 1.6, 'rgba(249, 115, 22, 0.92)'); });
          if (Array.isArray(p3.flameCones)) p3.flameCones.forEach((fc) => drawLaserLine(fc.x, fc.y, fc.x + Math.cos(fc.angle || 0) * 350, fc.y + Math.sin(fc.angle || 0) * 350, 'rgba(249, 115, 22, 0.9)', 24));
          if (Array.isArray(p3.snipers)) p3.snipers.forEach((sn) => { if (typeof sn.x1 === 'number') drawLaserLine(sn.x1, sn.y1, sn.x2, sn.y2, 'rgba(250, 204, 21, 0.92)', 6); });
          if (Array.isArray(p3.glitchStrips)) p3.glitchStrips.forEach((gs) => { if (Array.isArray(gs.cells)) gs.cells.forEach((c) => drawCellBox(c.x, c.y, 'rgba(244, 63, 94, 0.9)')); });
        }
      }

      // --- Секретный босс Пожиратель Богов (DoG) ---
      if (S.dogBoss && !S.dogBoss.defeated) {
        const db = S.dogBoss;
        drawVelProj(db.projectiles, 'rgba(192, 132, 252, 0.92)', 2);
        drawVelProj(db.shatteredFragments, 'rgba(56, 189, 248, 0.9)', 0);
        if (Array.isArray(db.lasers)) {
          db.lasers.forEach((ls) => drawLaserLine(ls.x1, ls.y1, ls.x2, ls.y2, ls.color || 'rgba(168, 85, 247, 0.95)', ls.width || 12));
        }
        if (Array.isArray(db.rifts)) {
          db.rifts.forEach((rf) => {
            if (typeof rf.x === 'number' && typeof rf.y === 'number') drawZoneCircle(rf.x, rf.y, rf.r || cs * 2, 'rgba(168, 85, 247, 0.92)');
          });
        }
        if (db.segments && db.segments[0] && (db.vx || db.vy)) {
          drawVelProj([{ x: db.segments[0].x, y: db.segments[0].y, vx: db.vx, vy: db.vy }], 'rgba(244, 63, 94, 0.95)', 0);
        }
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

    // 15. 📦 Картонная Коробка (MGS) — прячет змейку, знаки «?» у врагов и «!» алерт при выходе
    if (isBoxStealthActive(gNow) && head) {
      const boxAge = gNow - (S.artRun.boxStartedAt || gNow);
      const popT = clamp(boxAge / 180, 0, 1);
      const bounce = popT < 1 ? Math.sin(popT * Math.PI) * 5 : 0;
      const bw = cs * 1.66;
      const bh = cs * 1.44;
      const bx = hx - bw / 2;
      const by = hy - bh / 2 - bounce;

      ctx.save();
      // Тень коробки на полу
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(hx, hy + bh * 0.46, bw * 0.48, cs * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Крышка-створки и основной корпус картонной коробки
      ctx.fillStyle = '#c38d58';
      ctx.strokeStyle = '#2c1b0e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 4);
      ctx.fill();
      ctx.stroke();

      // Верхняя светлая грань крышки и скотч по центру
      ctx.fillStyle = '#dfb07c';
      ctx.fillRect(bx + 2, by + 2, bw - 4, bh * 0.34);
      ctx.strokeStyle = '#7c4d25';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx + 2, by + bh * 0.36);
      ctx.lineTo(bx + bw - 2, by + bh * 0.36);
      ctx.stroke();

      ctx.fillStyle = '#f3d9b1';
      ctx.fillRect(hx - bw * 0.14, by + 2, bw * 0.28, bh * 0.46);

      // Знак "THE BOX" и красная бирка спереди
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(bx + 4, by + bh * 0.56, bw * 0.42, bh * 0.28);
      ctx.fillStyle = '#fef2f2';
      ctx.font = '900 8px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MGS', bx + 4 + bw * 0.21, by + bh * 0.70);

      // Мини-полоска таймера скрытности над коробкой
      const remFrac = clamp((S.artRun.boxUntil - gNow) / 4500, 0, 1);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(bx, by - 8, bw, 4);
      ctx.fillStyle = remFrac > 0.3 ? '#facc15' : '#ef4444';
      ctx.fillRect(bx, by - 8, bw * remFrac, 4);
      ctx.restore();

      // Значки озадаченности «?» над врагами и прицелами (потеряли цель!)
      const qMarks = [];
      if (S.sniperEvent) qMarks.push({ x: S.sniperEvent.rx, y: S.sniperEvent.ry - 26 });
      if (S.minosEvent) qMarks.push({ x: S.minosEvent.x, y: S.minosEvent.y - 38 });
      if (S.eyeEvent) qMarks.push({ x: S.eyeEvent.x, y: S.eyeEvent.y - 42 });
      if (S.twinsEvent) {
        if (S.twinsEvent.spaz && S.twinsEvent.spaz.alive) qMarks.push({ x: S.twinsEvent.spaz.x, y: S.twinsEvent.spaz.y - 40 });
        if (S.twinsEvent.ret && S.twinsEvent.ret.alive) qMarks.push({ x: S.twinsEvent.ret.x, y: S.twinsEvent.ret.y - 40 });
      }
      if (S.homelanderEvent) qMarks.push({ x: S.homelanderEvent.x, y: S.homelanderEvent.y - 46 });
      if (S.redGauntlet4) qMarks.push({ x: S.redGauntlet4.kx, y: S.redGauntlet4.ky - 54 });
      if (S.dogBoss && !S.dogBoss.defeated) {
        [S.dogBoss.mainWorm, S.dogBoss.secondWorm].forEach((w) => {
          if (w && w.hp > 0 && Array.isArray(w.segments) && w.segments[0]) {
            qMarks.push({ x: w.segments[0].x, y: w.segments[0].y - 36 });
          }
        });
      }

      if (S.snakeBoss && Array.isArray(S.snakeBoss.segments) && S.snakeBoss.segments[0]) {
        const bh = S.snakeBoss.segments[0];
        qMarks.push({ x: (bh.x + 0.5) * cs, y: (bh.y + 0.5) * cs - 28 });
      }
      if (qMarks.length > 0) {
        const bob = Math.sin(gNow * 0.012) * 3;
        ctx.save();
        ctx.font = '900 18px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        qMarks.forEach((m) => {
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 3;
          ctx.strokeText('?', m.x, m.y + bob);
          ctx.fillStyle = '#fef08a';
          ctx.fillText('?', m.x, m.y + bob);
        });
        ctx.restore();
      }
    }

    // Разлетающиеся картонные створки и красный MGS-знак «!» при выходе из коробки
    if (Array.isArray(S.artRun.boxExitFx) && S.artRun.boxExitFx.length > 0) {
      ctx.save();
      S.artRun.boxExitFx.forEach((p) => {
        const alpha = clamp((p.until - gNow) / 520, 0, 1);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#c38d58';
        ctx.strokeStyle = '#2c1b0e';
        ctx.lineWidth = 1.4;
        ctx.fillRect(-6, -4, 12, 8);
        ctx.strokeRect(-6, -4, 12, 8);
        ctx.restore();
      });
      ctx.restore();
    }
    if (gNow < (S.artRun.boxAlertUntil || 0) && head) {
      const aFrac = clamp((S.artRun.boxAlertUntil - gNow) / 1000, 0, 1);
      const pop = aFrac > 0.8 ? 1 + (1 - aFrac) * 1.4 : 1;
      ctx.save();
      ctx.translate(hx, hy - cs * 1.45);
      ctx.scale(pop, pop);
      ctx.globalAlpha = Math.min(1, aFrac * 2.2);
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.font = '900 26px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText('!', 0, 0);
      ctx.fillText('!', 0, 0);
      ctx.restore();
    }

    // 16. 🎲 3D Кубик D6 на арене + особые анимации выпадения 1 и 6!
    if (S.artRun.diceRoll) {
      drawDiceD6OnArena(S.artRun.diceRoll, gNow);
    }

    // 17. Боевые VFX оружий, прицел, полоски ХП боссов и цифры урона
    drawCombatEffects(gNow, now);

    // 18. Точка сохранения Звезды SAVE на карте (светящаяся пиксельная звезда)
    if (S.artRun.saveBeacon) {
      const sb = S.artRun.saveBeacon;
      if (sb.room === S.currentRoom || Math.abs(sb.x - S.camX) <= CANVAS_W * 0.7) {
        const pulse = 0.85 + Math.sin(gNow * 0.008) * 0.15;
        ctx.save();
        ctx.translate(sb.x, sb.y);
        const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, cs * 1.45 * pulse);
        gr.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
        gr.addColorStop(0.6, 'rgba(250, 204, 21, 0.18)');
        gr.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(0, 0, cs * 1.45 * pulse, 0, Math.PI * 2);
        ctx.fill();

        const starImg = SPRITES.saveStar;
        if (starImg && starImg.complete && starImg.naturalWidth > 0) {
          const sz = cs * 1.1 * pulse;
          ctx.imageSmoothingEnabled = false;
          ctx.globalAlpha = 0.9;
          ctx.drawImage(starImg, -sz / 2, -sz / 2, sz, sz);
        }
        ctx.restore();
      }
    }
  }

  const D6_FACES = [
    { num: 1, normal: [0, 0, 1], rx: 0, ry: 0, corners: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], pips: [[0, 0]] },
    { num: 6, normal: [0, 0, -1], rx: 0, ry: Math.PI, corners: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], pips: [[-0.46, -0.5], [-0.46, 0], [-0.46, 0.5], [0.46, -0.5], [0.46, 0], [0.46, 0.5]] },
    { num: 2, normal: [1, 0, 0], rx: 0, ry: -Math.PI / 2, corners: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], pips: [[-0.45, -0.45], [0.45, 0.45]] },
    { num: 5, normal: [-1, 0, 0], rx: 0, ry: Math.PI / 2, corners: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], pips: [[-0.46, -0.46], [0.46, -0.46], [0, 0], [-0.46, 0.46], [0.46, 0.46]] },
    { num: 3, normal: [0, -1, 0], rx: -Math.PI / 2, ry: 0, corners: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], pips: [[-0.45, -0.45], [0, 0], [0.45, 0.45]] },
    { num: 4, normal: [0, 1, 0], rx: Math.PI / 2, ry: 0, corners: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], pips: [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]] },
  ];

  function rotD6Pt(px, py, pz, rx, ry) {
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const y1 = py * cx - pz * sx;
    const z1 = py * sx + pz * cx;
    const cy = Math.cos(ry), sy = Math.sin(ry);
    return {
      x: px * cy + z1 * sy,
      y: y1,
      z: -px * sy + z1 * cy,
    };
  }

  function nearestAngleD6(cur, target) {
    return cur + Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
  }

  function drawDiceD6OnArena(dr, gNow) {
    const el = Math.max(0, gNow - dr.startAt);
    const t = clamp(el / dr.rollDur, 0, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    const x = lerp(dr.sx, dr.tx, ease);
    const y = lerp(dr.sy, dr.ty, ease);

    let bounce = 0;
    if (t < 0.54) {
      bounce = Math.sin((t / 0.54) * Math.PI) * 58;
    } else if (t < 0.82) {
      bounce = Math.sin(((t - 0.54) / 0.28) * Math.PI) * 24;
    } else if (t < 1) {
      bounce = Math.sin(((t - 0.82) / 0.18) * Math.PI) * 7;
    }

    const winFace = D6_FACES.find((f) => f.num === dr.face) || D6_FACES[0];
    const targetRx = winFace.rx + 0.14;
    const targetRy = winFace.ry - 0.12;
    let rx;
    let ry;
    if (t < 0.58) {
      const pT = t / 0.58;
      rx = dr.startRx + dr.spinVx * pT * 0.9;
      ry = dr.startRy + dr.spinVy * pT * 0.9;
    } else {
      const midRx = dr.startRx + dr.spinVx * 0.9;
      const midRy = dr.startRy + dr.spinVy * 0.9;
      const st = clamp((t - 0.58) / 0.42, 0, 1);
      const se = 1 - Math.pow(1 - st, 3);
      rx = lerp(midRx, nearestAngleD6(midRx, targetRx), se);
      ry = lerp(midRy, nearestAngleD6(midRy, targetRy), se);
    }

    const settled = t >= 1;
    const afterT = settled ? clamp((el - dr.rollDur) / dr.revealDur, 0, 1) : 0;
    const afterFade = settled ? clamp(1 - afterT, 0, 1) : 1;

    ctx.save();
    // Особая анимация пола под кубиком при 6 или 1!
    if (settled && dr.face === 6) {
      const pulse = 1 + Math.sin(gNow * 0.024) * 0.12;
      ctx.save();
      ctx.globalAlpha = Math.min(1, afterFade * 1.45);
      const gr = ctx.createRadialGradient(x, y, 8, x, y, 92 * pulse);
      gr.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
      gr.addColorStop(0.55, 'rgba(250, 204, 21, 0.28)');
      gr.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(x, y, 92 * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Вращающиеся золотые лучи успеха
      for (let i = 0; i < 10; i++) {
        const ang = gNow * 0.0022 + (i * Math.PI * 2) / 10;
        ctx.fillStyle = 'rgba(254, 240, 138, 0.34)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang - 0.12) * 86, y + Math.sin(ang - 0.12) * 86);
        ctx.lineTo(x + Math.cos(ang + 0.12) * 86, y + Math.sin(ang + 0.12) * 86);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (settled && dr.face === 1) {
      const shakeX = (Math.random() - 0.5) * 4 * afterFade;
      const shakeY = (Math.random() - 0.5) * 4 * afterFade;
      ctx.save();
      ctx.globalAlpha = Math.min(1, afterFade * 1.5);
      const cg = ctx.createRadialGradient(x, y, 6, x, y, 96);
      cg.addColorStop(0, 'rgba(190, 18, 60, 0.65)');
      cg.addColorStop(0.55, 'rgba(88, 28, 135, 0.35)');
      cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(x, y, 96, 0, Math.PI * 2);
      ctx.fill();
      // Проклятое кольцо и трещины на арене
      ctx.strokeStyle = '#ff2a55';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(x + shakeX, y + shakeY, 38 + afterT * 32, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const ca = -gNow * 0.004 + (i * Math.PI * 2) / 6;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(ca) * 20, y + Math.sin(ca) * 20);
        ctx.lineTo(x + Math.cos(ca + 0.25) * 44, y + Math.sin(ca + 0.25) * 44);
        ctx.lineTo(x + Math.cos(ca - 0.1) * 72, y + Math.sin(ca - 0.1) * 72);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Динамическая тень на полу под 3D-кубом
    const shadowScale = clamp(1 - bounce / 90, 0.38, 1);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.48 * shadowScale * (settled ? Math.min(1, afterFade * 2) : 1)})`;
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 18 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3D проекция куба D6
    const shakeOff = settled && dr.face === 1 ? (Math.random() - 0.5) * 3 * afterFade : 0;
    const cx = x + shakeOff;
    const cy = y - bounce + shakeOff;
    const scale = (settled ? 16.5 : 15 + bounce * 0.08) * (settled && (dr.face === 1 || dr.face === 6) ? 1.18 : 1);
    const light = { x: -0.35, y: -0.55, z: 0.75 };
    const facesVis = [];

    D6_FACES.forEach((f) => {
      const n = rotD6Pt(f.normal[0], f.normal[1], f.normal[2], rx, ry);
      if (n.z <= -0.05) return;
      const tCorners = f.corners.map((c) => rotD6Pt(c[0], c[1], c[2], rx, ry));
      const avgZ = tCorners.reduce((sum, p) => sum + p.z, 0) / 4;
      facesVis.push({ f, n, tCorners, avgZ });
    });
    facesVis.sort((a, b) => a.avgZ - b.avgZ);

    ctx.globalAlpha = settled ? Math.min(1, afterFade * 2.2) : 1;
    facesVis.forEach(({ f, n, tCorners }) => {
      const proj = tCorners.map((p) => {
        const persp = 260 / (260 - p.z * scale * 0.9);
        return { x: cx + p.x * scale * persp, y: cy + p.y * scale * persp };
      });
      const lDot = clamp(n.x * light.x + n.y * light.y + n.z * light.z, -0.3, 1);
      const shade = 0.62 + Math.max(0, lDot) * 0.38;
      const isWinner = settled && f.num === dr.face;

      ctx.beginPath();
      ctx.moveTo(proj[0].x, proj[0].y);
      ctx.lineTo(proj[1].x, proj[1].y);
      ctx.lineTo(proj[2].x, proj[2].y);
      ctx.lineTo(proj[3].x, proj[3].y);
      ctx.closePath();

      if (isWinner && dr.face === 6) {
        ctx.fillStyle = '#fef9c3';
        ctx.strokeStyle = '#ca8a04';
      } else if (isWinner && dr.face === 1) {
        ctx.fillStyle = '#290611';
        ctx.strokeStyle = '#ff2a55';
      } else {
        const r = Math.round(252 * shade);
        const g = Math.round(244 * shade);
        const b = Math.round(234 * shade);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.strokeStyle = '#7f1d1d';
      }
      ctx.lineWidth = isWinner ? 2.6 : 1.7;
      ctx.fill();
      ctx.stroke();

      // Точки грани (честные 3D координаты грани!)
      if (n.z > 0.14) {
        const c0 = f.corners[0];
        const c1 = f.corners[1];
        const c3 = f.corners[3];
        const fc = f.corners.reduce((acc, p) => [acc[0] + p[0] / 4, acc[1] + p[1] / 4, acc[2] + p[2] / 4], [0, 0, 0]);
        const uVec = [(c1[0] - c0[0]) * 0.5, (c1[1] - c0[1]) * 0.5, (c1[2] - c0[2]) * 0.5];
        const vVec = [(c3[0] - c0[0]) * 0.5, (c3[1] - c0[1]) * 0.5, (c3[2] - c0[2]) * 0.5];
        const pipR = Math.max(1.8, scale * 0.155 * (0.65 + 0.35 * n.z));

        ctx.fillStyle = isWinner && dr.face === 1
          ? '#ff2a55'
          : isWinner && dr.face === 6
            ? '#b45309'
            : f.num === 1
              ? '#b91c1c'
              : '#1f2937';

        f.pips.forEach(([pu, pv]) => {
          const lx = fc[0] + pu * uVec[0] + pv * vVec[0];
          const ly = fc[1] + pu * uVec[1] + pv * vVec[1];
          const lz = fc[2] + pu * uVec[2] + pv * vVec[2];
          const rp = rotD6Pt(lx, ly, lz, rx, ry);
          const persp = 260 / (260 - rp.z * scale * 0.9);
          ctx.beginPath();
          ctx.arc(cx + rp.x * scale * persp, cy + rp.y * scale * persp, pipR, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    });

    // Подпись результата для 6 и 1
    if (settled && (dr.face === 6 || dr.face === 1)) {
      const floatY = cy - 28 - afterT * 14;
      ctx.font = '900 15px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      if (dr.face === 6) {
        ctx.strokeStyle = '#713f12';
        ctx.fillStyle = '#fde047';
        ctx.strokeText('🎲 6 ★ УДАЧА!', cx, floatY);
        ctx.fillText('🎲 6 ★ УДАЧА!', cx, floatY);
      } else {
        ctx.strokeStyle = '#09090b';
        ctx.fillStyle = '#ff2a55';
        ctx.strokeText('🎲 1 ☠ ПРОКЛЯТИЕ!', cx, floatY);
        ctx.fillText('🎲 1 ☠ ПРОКЛЯТИЕ!', cx, floatY);
      }
    }
    ctx.restore();
  }

  // Пост-обработка киберпсихоза (поверх всего кадра в экранных координатах)
  function drawCyberpsychosisPostProcess(now) {
    const gNow = getGameNow();
    drawScreenCombatFx(gNow);
    if (S.artRun && S.artRun.dogTooWeakFx) {
      const fx = S.artRun.dogTooWeakFx;
      if (gNow >= fx.endAt) {
        S.artRun.dogTooWeakFx = null;
      } else {
        ctx.save();
        if (gNow < fx.blackOutAt) {
          const p = clamp((gNow - fx.startAt) / Math.max(1, fx.blackOutAt - fx.startAt), 0, 1);
          const ease = p * p;
          const cx = CANVAS_W * 0.5;
          const cy = CANVAS_H * 0.42;
          const maxR = Math.hypot(CANVAS_W, CANVAS_H) * 0.72;
          const rad = 14 + ease * maxR;
          const rg = ctx.createRadialGradient(cx, cy, rad * 0.78, cx, cy, rad * 1.15);
          rg.addColorStop(0, '#000000');
          rg.addColorStop(0.85, 'rgba(0, 0, 0, 0.96)');
          rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = rg;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        } else {
          const bgAlpha = gNow >= fx.titleFadeOutAt
            ? 1 - clamp((gNow - fx.titleFadeOutAt) / Math.max(1, fx.endAt - fx.titleFadeOutAt), 0, 1)
            : 1;
          if (bgAlpha > 0.01) {
            ctx.globalAlpha = bgAlpha;
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
          }
          if (gNow >= fx.titleStartAt && gNow < fx.endAt - 120) {
            const fadeIn = clamp((gNow - fx.titleStartAt) / 360, 0, 1);
            const fadeOut = gNow >= fx.titleFadeOutAt - 140
              ? 1 - clamp((gNow - (fx.titleFadeOutAt - 140)) / 320, 0, 1)
              : 1;
            const titleAlpha = fadeIn * fadeOut;
            if (titleAlpha > 0.01) {
              const sweepP = clamp((gNow - fx.titleStartAt) / Math.max(1, fx.titleFadeOutAt - fx.titleStartAt), 0, 1);
              const span = CANVAS_W * 1.45;
              const offset = (sweepP - 0.5) * CANVAS_W * 0.65;
              const grad = ctx.createLinearGradient(-span * 0.35 + offset, 0, CANVAS_W + span * 0.35 + offset, 0);
              grad.addColorStop(0.00, '#3b0764');
              grad.addColorStop(0.22, '#a855f7');
              grad.addColorStop(0.45, '#e879f9');
              grad.addColorStop(0.68, '#7e22ce');
              grad.addColorStop(0.86, '#c084fc');
              grad.addColorStop(1.00, '#f0abfc');

              ctx.globalAlpha = titleAlpha;
              ctx.shadowColor = 'rgba(168, 85, 247, 0.45)';
              U.setShadow(10);
              ctx.font = '700 22px "Michroma", "Syncopate", "Chakra Petch", sans-serif';
              const chars = Array.from(fx.text);
              const tracking = 5.5;
              const widths = chars.map((ch) => (ch === ' ' ? ctx.measureText(' ').width + tracking * 0.45 : ctx.measureText(ch).width));
              let totalW = 0;
              for (let i = 0; i < chars.length; i++) totalW += widths[i] + (i < chars.length - 1 ? tracking : 0);
              let curX = CANVAS_W * 0.5 - totalW * 0.5;
              ctx.textAlign = 'left';
              ctx.textBaseline = 'middle';
              ctx.fillStyle = grad;
              for (let i = 0; i < chars.length; i++) {
                if (chars[i] !== ' ') ctx.fillText(chars[i], curX, CANVAS_H * 0.48);
                curX += widths[i] + tracking;
              }
            }
          }
        }
        ctx.restore();
      }
    }
    if (!S.artRun || S.artRun.psychLevel <= 0 || S.state !== 'playing' || S.isPaused) {
      if (canvas && canvas.style.filter) canvas.style.filter = '';
      return;
    }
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
    if (S.artRun && S.artRun.weaponHold) return;
    const gNow = getGameNow();
    const kb = (S.settings && S.settings.keybinds) || DEFAULT_KEYBINDS;
    const keys = [kb.art1 || 'f', kb.art2 || 'e', kb.art3 || 'q'];
    const selWepSlot = getSelectedWeaponSlot(true);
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
          } else if (art.id === 'cardboard_box') {
            if (isBoxStealthActive(gNow)) {
              extraCls = ' is-active';
              badge = `<span class="art-hud-badge">${Math.ceil((S.artRun.boxUntil - gNow) / 1000)}с</span>`;
            } else if (gNow < (S.artRun.boxCdUntil || 0)) {
              extraCls = ' is-cooldown';
              badge = `<span class="art-hud-badge hot">${Math.ceil((S.artRun.boxCdUntil - gNow) / 1000)}с</span>`;
            }
          } else if (art.id === 'dice_d6' && gNow < (S.artRun.diceCdUntil || 0)) {
            extraCls = ' is-cooldown';
            badge = `<span class="art-hud-badge hot">${Math.ceil((S.artRun.diceCdUntil - gNow) / 1000)}с</span>`;
          } else if (art.id === 'save_star') {
            if (gNow < (S.artRun.saveCdUntil || 0)) {
              extraCls = ' is-cooldown';
              badge = `<span class="art-hud-badge hot">${Math.ceil((S.artRun.saveCdUntil - gNow) / 1000)}с</span>`;
            } else if (S.artRun.saveBeacon) {
              extraCls = ' is-active';
            }
          } else if (art.id === 'yamato') {
            if (i === selWepSlot) extraCls += ' is-weapon-selected';
            if (gNow < (S.artRun.yamatoUltCdUntil || 0)) {
              badge = `<span class="art-hud-badge">${Math.ceil((S.artRun.yamatoUltCdUntil - gNow) / 1000)}с</span>`;
            }
            if (gNow < (S.artRun.yamatoCdUntil || 0)) extraCls += ' is-cooldown';
          } else if (art.id === 'black_shard') {
            if (i === selWepSlot) extraCls += ' is-weapon-selected';
            if (gNow < (S.artRun.swoonCdUntil || 0)) {
              badge = `<span class="art-hud-badge">${Math.ceil((S.artRun.swoonCdUntil - gNow) / 1000)}с</span>`;
            }
          } else if (art.id === 'crowbar') {
            extraCls = ' is-active';
            badge = `<span class="art-hud-badge">АВТО</span>`;
          } else if (art.id === 'gaster_blaster') {
            if (i === selWepSlot) extraCls += ' is-weapon-selected';
            const ch = typeof S.artRun.blasterCharges === 'number' ? S.artRun.blasterCharges : 4;
            if (ch <= 0) {
              extraCls += ' is-cooldown';
              const rem = Math.max(1, Math.ceil(((S.artRun.blasterNextRechargeAt || gNow) - gNow) / 1000));
              badge = `<span class="art-hud-badge hot">${rem}с</span>`;
            } else {
              badge = `<span class="art-hud-badge">${ch}</span>`;
            }
          } else if (art.id === 'maw_of_infinity') {
            if (i === selWepSlot) extraCls += ' is-weapon-selected';
            const stepNum = ((S.artRun.mawComboStep || 0) % 3) + 1;
            badge = `<span class="art-hud-badge">${stepNum}/3</span>`;
            if (gNow < (S.artRun.mawCdUntil || 0)) extraCls += ' is-cooldown';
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
    if (selWepSlot >= 0) {
      const wId = S.artifacts.equipped[selWepSlot];
      const wLbl = wId === 'yamato' ? 'УДАР / JC' : wId === 'black_shard' ? 'РЕЗ / SWOON' : wId === 'maw_of_infinity' ? 'ПАСТЬ' : `БЛАСТЕР ×${S.artRun.blasterCharges ?? 4}`;
      let wCls = '';
      if (wId === 'yamato' && gNow < (S.artRun.yamatoCdUntil || 0) && gNow < (S.artRun.yamatoUltCdUntil || 0)) wCls = ' is-cooldown';
      if (wId === 'gaster_blaster' && (S.artRun.blasterCharges ?? 4) <= 0) wCls = ' is-cooldown';
      artifactHudBarEl.innerHTML += `<button type="button" class="art-hud-btn weapon-atk-btn${wCls}" data-weapon-atk="1" title="Атака оружием (автоприцел)"><span>⚔</span><span class="art-weapon-label">${wLbl}</span></button>`;
    }
    if (S.artRun && (S.artRun.superpower || S.artRun.stand)) {
      const lbl = S.artRun.stand ? 'СТЕНД' : 'V-СИЛА';
      let pBadge = '';
      let pCls = '';
      if (S.artRun.stand === 'the_world') {
        if (gNow < S.artRun.theWorldUntil) {
          pCls = ' is-active';
          pBadge = `<span class="art-hud-badge">${Math.ceil((S.artRun.theWorldUntil - gNow) / 1000)}с</span>`;
        } else if (S.artRun.theWorldCdUntil && gNow < S.artRun.theWorldCdUntil) {
          pCls = ' is-cooldown';
          pBadge = `<span class="art-hud-badge hot">${Math.ceil((S.artRun.theWorldCdUntil - gNow) / 1000)}с</span>`;
        }
      } else if (S.artRun.stand === 'king_crimson') {
        if (gNow < S.artRun.kingCrimsonUntil) {
          pCls = ' is-active';
          pBadge = `<span class="art-hud-badge">${Math.ceil((S.artRun.kingCrimsonUntil - gNow) / 1000)}с</span>`;
        }
      } else if (S.artRun.stand === 'star_platinum') {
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
          if (art.type === 'accessory') {
            actionBtn = `<button type="button" class="gba-btn subtle" disabled>На корпусе</button>`;
          } else {
            actionBtn = equipped
              ? `<button type="button" class="gba-btn subtle" disabled>Надето</button>`
              : `<button type="button" class="gba-btn go" data-art-equip="${art.id}">Надеть</button>`;
          }
        } else if (art.priceEddi || art.costEddi || art.cost || art.costPotions) {
          actionBtn = `<button type="button" class="gba-btn go" data-art-craft="${art.id}" ${can ? '' : 'disabled'}>${art.priceEddi ? 'Купить' : 'Создать'}</button>`;
        } else {
          actionBtn = `<button type="button" class="gba-btn" disabled>Только дроп</button>`;
        }
        const progParts = [];
        if (!owned) {
          if (art.reqAch) {
            const hasA = Boolean(S.profile && S.profile.achievements.includes(art.reqAch));
            progParts.push(`${hasA ? '✅' : '🔒'} Ачивка`);
          }
          if (art.reqSpecialWill) {
            const hasSW = Boolean(S.profile && S.profile.specialWill);
            progParts.push(`${hasSW ? '✅' : '🔒'} Особая Воля`);
          }
          if (art.reqNormalPlusWin) {
            const hasW = Boolean(Fn.hasNormalPlusWin && Fn.hasNormalPlusWin());
            progParts.push(`${hasW ? '✅' : '🔒'} Победа на Нормально+`);
          }
          if (art.cost) {
            Object.entries(art.cost).forEach(([ingId, qty]) => {
              const ing = INGREDIENTS[ingId];
              const have = S.alchemy.ingredients[ingId] || 0;
              progParts.push(`${ing ? ing.name : ingId}: ${have}/${qty}`);
            });
          }
          if (art.costPotions) {
            Object.entries(art.costPotions).forEach(([pid, qty]) => {
              const rec = C.POTION_RECIPES && C.POTION_RECIPES.find((r) => r.id === pid);
              const have = S.alchemy.potions[pid] || 0;
              progParts.push(`${rec ? rec.name : pid}: ${have}/${qty}`);
            });
          }
          const eNeed = art.priceEddi || art.costEddi || 0;
          if (eNeed > 0) {
            progParts.push(`€$ ${S.artifacts.eddi.toLocaleString('ru-RU')} / ${eNeed.toLocaleString('ru-RU')}`);
          }
        }
        const obtainLine = progParts.length > 0 ? progParts.join(' · ') : art.obtainText;
        return `<div class="art-card rar-${art.rarity}">
          <div class="art-card-head">
            ${getArtifactIconSvg(art.id)}
            <div>
              <strong>${art.name}${qtyTxt}</strong>
              <div class="art-ref">${art.ref}</div>
            </div>
          </div>
          <p class="art-desc">${art.desc}</p>
          <div class="art-obtain">📦 ${obtainLine}</div>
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
    artifactHudBarEl.addEventListener('pointerdown', (e) => {
      const atkBtn = e.target.closest('[data-weapon-atk]');
      if (!atkBtn) return;
      e.preventDefault();
      beginWeaponInput('touch', null, null);
    });
    artifactHudBarEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-weapon-atk]')) return;
      const pBtn = e.target.closest('[data-art-power]');
      if (pBtn) { activatePowerOrStand(); return; }
      const sBtn = e.target.closest('[data-art-slot]');
      if (sBtn) useArtifactSlot(Number(sBtn.dataset.artSlot));
    });
  }
  window.addEventListener('pointerup', () => releaseWeaponInput('touch'));
  window.addEventListener('pointercancel', () => releaseWeaponInput('touch'));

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
    isBoxStealthActive,
    isTargetHidden,
    isWeaponArtifactId,
    WEAPON_CRIT_CHANCE,
    applyWeaponDamageToTarget,
    getWeaponRangePx,
    screenToWorldPx,
    getSelectedWeaponSlot,
    getCombatTargets,
    getAutoAimTargetPx,
    beginWeaponInput,
    releaseWeaponInput,
    handleWeaponSlotKeyDown,
    handleWeaponSlotKeyUp,
    getAimTargetPx,
    exitBoxStealth,
    isRickPortalGunActive,
    isInRickPocketArena,
    drawRickPocketArena,
    isParryActive,
    isMineImmune,
    grantEddi,
    onRunFinishedForLoan,
    tryParryHit,
    useArtifactSlot,
    applyDiceD6Result,
    activatePowerOrStand,
    updateArtifacts,
    drawArtifactsBehindSnake,
    drawArtifactsEffects,
    drawCyberpsychosisPostProcess,
    renderArtifactsHud,
    renderArtifactsModal,
    openArtifactsModal,
    closeArtifactsModal,
    consumeSaveDupeDrop,
    consumeSaveDupeEddi,
    consumeSaveDupeBossWin,
    createSavePoint,
    loadSavePoint,
    refreshSaveUi,
  });
})(window.SnakeApp);

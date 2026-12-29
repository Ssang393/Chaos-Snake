((App) => {
  'use strict';
  const { C, DOM, S, U, Fn } = App;
  const { POTION_RECIPES, STORAGE_ALCHEMY_KEY, INGREDIENTS, CANVAS_W, CANVAS_H } = C;
  const { craftReadyPillEl, potionHudBarEl, activeBuffsBarEl, craftOverlayEl, craftTabRecipesBtn, craftTabBagBtn, craftLeftRecipesView, craftLeftBagView, craftBagFullEl, craftIngredientsListEl, craftFilterAvailBtn, craftPageNumEl, craftPrevPageBtn, craftNextPageBtn, craftRecipesListEl, craftRecipeDetailEl, craftDetailNumEl, craftCauldronStatusEl, craftLoadoutSlotsEl, craftSlotsCounterEl, overlayCraftBtn, craftCloseBtn, craftIngHintEl } = DOM;
  const { clamp, getGameNow, getWorldNow, isSpeedPotionActive, isRegenPotionActive, isChronoPotionActive, isPhantomPotionActive, isGreedPotionActive, isFireResistActive, isRewindTotemActive, getMaxHearts, getDifficultyDropMult } = U;

  const uiCraft = {
    leftTab: 'recipes',
    onlyAvail: false,
    page: 0,
    pageSize: 5,
    selectedRecipeId: POTION_RECIPES[0] ? POTION_RECIPES[0].id : null,
  };

  function makeEmptyAlchemy() {
    const ings = {};
    Object.keys(INGREDIENTS).forEach((k) => { ings[k] = 0; });
    const pots = {};
    POTION_RECIPES.forEach((r) => { pots[r.id] = 0; });
    return {
      ingredients: ings,
      potions: pots,
      equipped: [null, null, null],
      maxSlots: 3,
    };
  }

  function loadAlchemy() {
    const defaults = makeEmptyAlchemy();
    try {
      const raw = localStorage.getItem(STORAGE_ALCHEMY_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      const maxSlots = clamp(Number(p.maxSlots) || 3, 3, 4);
      const ings = { ...defaults.ingredients };
      if (p.ingredients && typeof p.ingredients === 'object') {
        Object.keys(ings).forEach((k) => {
          ings[k] = Math.max(0, Math.floor(Number(p.ingredients[k]) || 0));
        });
      }
      const pots = { ...defaults.potions };
      if (p.potions && typeof p.potions === 'object') {
        Object.keys(pots).forEach((k) => {
          pots[k] = Math.max(0, Math.floor(Number(p.potions[k]) || 0));
        });
      }
      const eq = Array.from({ length: maxSlots }, (_, i) => {
        const id = Array.isArray(p.equipped) ? p.equipped[i] : null;
        return POTION_RECIPES.some((r) => r.id === id) ? id : null;
      });
      return { ingredients: ings, potions: pots, equipped: eq, maxSlots };
    } catch {
      return defaults;
    }
  }

  function normalizeAlchemyLoadout() {
    while (S.alchemy.equipped.length < S.alchemy.maxSlots) S.alchemy.equipped.push(null);
    if (S.alchemy.equipped.length > S.alchemy.maxSlots) S.alchemy.equipped.length = S.alchemy.maxSlots;
    const used = {};
    for (let i = 0; i < S.alchemy.equipped.length; i++) {
      const id = S.alchemy.equipped[i];
      if (!id) continue;
      used[id] = (used[id] || 0) + 1;
      if (used[id] > (S.alchemy.potions[id] || 0)) {
        S.alchemy.equipped[i] = null;
      }
    }
  }

  function saveAlchemy() {
    normalizeAlchemyLoadout();
    try {
      localStorage.setItem(STORAGE_ALCHEMY_KEY, JSON.stringify(S.alchemy));
    } catch {
      // Игнорируем ошибку квоты
    }
  }

  function flaskSvg(liquid, accent, innerGlyph, inkTheme = false) {
    const stroke = inkTheme ? '#2b1d12' : '#f8f3e6';
    const glass = inkTheme ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.16)';
    return `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="13" y="3" width="6" height="4" rx="1" fill="#c9974c" stroke="${stroke}" stroke-width="1.2"/>
      <path d="M13 7h6v3.5l6.2 7.8A5 5 0 0 1 21.3 27H10.7a5 5 0 0 1-3.9-8.7L13 10.5V7z" fill="${glass}" stroke="${stroke}" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M9.4 19.8a4 4 0 0 0 3.1 4.9h7a4 4 0 0 0 3.1-4.9c-2.5 1.1-4.8-1.2-6.6 0-1.8 1.2-4.1-1.1-6.6 0z" fill="${liquid}"/>
      ${innerGlyph.replace(/__ACC__/g, accent).replace(/__STR__/g, stroke)}
    </svg>`;
  }

  function getAlchemyIconSvg(id, inkTheme = false) {
    const s = inkTheme ? '#2b1d12' : '#f8f3e6';
    switch (id) {
      case 'lightning_clot':
        return `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="11" fill="${inkTheme ? '#bae6fd' : 'rgba(0,229,255,0.22)'}" stroke="${s}" stroke-width="1.8"/><path d="M18 5L10 17h6l-2 10 9-13h-6l1-9z" fill="#0284c7" stroke="#fff" stroke-width="1"/></svg>`;
      case 'hailstone':
        return `<svg viewBox="0 0 32 32" fill="none"><polygon points="16,4 25,11 22,25 10,25 7,11" fill="#7dd3fc" stroke="${s}" stroke-width="1.8" stroke-linejoin="round"/><path d="M16 4v21M10 14l12 4" stroke="#f0f9ff" stroke-width="1.4"/></svg>`;
      case 'sapper_powder':
        return `<svg viewBox="0 0 32 32" fill="none"><path d="M6 25l6-12h8l6 12H6z" fill="#475569" stroke="${s}" stroke-width="1.8" stroke-linejoin="round"/><circle cx="13" cy="20" r="1.7" fill="#f59e0b"/><circle cx="18" cy="18" r="1.5" fill="#fbbf24"/><circle cx="16" cy="22" r="1.8" fill="#ea580c"/></svg>`;
      case 'ash':
        return `<svg viewBox="0 0 32 32" fill="none"><ellipse cx="16" cy="21" rx="10" ry="6" fill="#78716c" stroke="${s}" stroke-width="1.7"/><circle cx="13" cy="18" r="2" fill="#a8a29e"/><circle cx="19" cy="17" r="1.6" fill="#fb923c"/><circle cx="15" cy="12" r="1.3" fill="#d6d3d1"/></svg>`;
      case 'meteor_shard':
        return `<svg viewBox="0 0 32 32" fill="none"><polygon points="18,4 26,12 22,26 8,24 6,13" fill="#57534e" stroke="${s}" stroke-width="1.8"/><path d="M11 15l5 5 6-7" stroke="#fb923c" stroke-width="2.2" stroke-linecap="round"/></svg>`;
      case 'golden_crumb':
        return `<svg viewBox="0 0 32 32" fill="none"><circle cx="13" cy="19" r="5" fill="#facc15" stroke="${s}" stroke-width="1.6"/><circle cx="21" cy="15" r="4" fill="#fde047" stroke="${s}" stroke-width="1.6"/><circle cx="15" cy="10" r="2.6" fill="#eab308" stroke="${s}" stroke-width="1.4"/></svg>`;
      case 'stopped_hand':
        return `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="11" fill="#fef08a" stroke="${s}" stroke-width="1.8"/><path d="M16 8v8l5 3" stroke="#854d0e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="16" r="2" fill="${s}"/></svg>`;
      case 'deathnote_page':
        return `<svg viewBox="0 0 32 32" fill="none"><rect x="7" y="4" width="18" height="24" rx="2" fill="#f1f5f9" stroke="${s}" stroke-width="1.8"/><path d="M11 10h10M11 14h10M11 18h6" stroke="#334155" stroke-width="1.6" stroke-linecap="round"/><path d="M10 23l12-3" stroke="#dc2626" stroke-width="1.5"/></svg>`;
      case 'eye_retina':
        return `<svg viewBox="0 0 32 32" fill="none"><path d="M3 16c3.2-6 8.2-9 13-9s9.8 3 13 9c-3.2 6-8.2 9-13 9s-9.8-3-13-9z" fill="${inkTheme ? '#fecdd3' : 'rgba(255,59,92,0.24)'}" stroke="${s}" stroke-width="1.8"/><circle cx="16" cy="16" r="5.5" fill="#dc2626" stroke="#ffd60a" stroke-width="1.2"/><circle cx="16" cy="16" r="2.2" fill="#0f0710"/></svg>`;
      case 'bone_dust':
        return `<svg viewBox="0 0 32 32" fill="none"><path d="M9 11a3 3 0 1 1 3-3l9 9a3 3 0 1 1-3 3l-9-9z" fill="#e2e8f0" stroke="${s}" stroke-width="1.6"/><circle cx="23" cy="9" r="2.2" fill="#93c5fd"/><circle cx="9" cy="23" r="2" fill="#cbd5e1"/></svg>`;
      case 'minos_crown':
        return `<svg viewBox="0 0 32 32" fill="none"><path d="M6 24V11l5 5 5-10 5 10 5-5v13H6z" fill="#e0f2fe" stroke="${s}" stroke-width="1.8" stroke-linejoin="round"/><rect x="6" y="21" width="20" height="4" fill="#38bdf8" stroke="${s}" stroke-width="1.2"/></svg>`;
      case 'detonator_fuse':
        return `<svg viewBox="0 0 32 32" fill="none"><rect x="6" y="12" width="20" height="8" rx="3" fill="#22c55e" stroke="${s}" stroke-width="1.8"/><rect x="4" y="13" width="5" height="6" fill="#94a3b8" stroke="${s}" stroke-width="1.4"/><rect x="23" y="13" width="5" height="6" fill="#94a3b8" stroke="${s}" stroke-width="1.4"/><path d="M12 16h8" stroke="#fef08a" stroke-width="2"/></svg>`;
      case 'dark_crystal':
        return `<svg viewBox="0 0 32 32" fill="none"><polygon points="16,3 25,14 16,29 7,14" fill="#3b0764" stroke="${inkTheme ? '#1e1b4b' : '#f8fafc'}" stroke-width="1.8" stroke-linejoin="round"/><path d="M16 7l4 7-4 10" stroke="#e9d5ff" stroke-width="1.6" stroke-linecap="round"/></svg>`;
      case 'red_scale':
        return `<svg viewBox="0 0 32 32" fill="none"><path d="M16 6l8 5-2.5 11.5L16 26l-5.5-3.5L8 11l8-5z" fill="#ef4444" stroke="${s}" stroke-width="1.8"/></svg>`;
      case 'random_chip':
        return `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="11" fill="#ec4899" stroke="${s}" stroke-width="1.8"/><circle cx="16" cy="16" r="7" fill="#fff1f2" stroke="#831843" stroke-width="1.2"/><text x="16" y="20" text-anchor="middle" font-size="11" font-weight="900" fill="#9d174d">?</text></svg>`;
      case 'crimson_scale':
        return `<svg viewBox="0 0 32 32" fill="none"><path d="M16 4l9 6-3 14-6 4-6-4-3-14 9-6z" fill="#be123c" stroke="${s}" stroke-width="1.8"/><path d="M16 8l5 4-5 12-5-12 5-4z" fill="#fb7185" opacity="0.7"/></svg>`;
      case 'rainbow_scale':
        return `<svg viewBox="0 0 32 32" fill="none"><defs><linearGradient id="rb${inkTheme ? 'i' : 'd'}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff3b30"/><stop offset="33%" stop-color="#ffd60a"/><stop offset="66%" stop-color="#30d158"/><stop offset="100%" stop-color="#8b5cf6"/></linearGradient></defs><path d="M16 4l9 6-3 14-6 4-6-4-3-14 9-6z" fill="url(#rb${inkTheme ? 'i' : 'd'})" stroke="${s}" stroke-width="1.8"/></svg>`;
      case 'cosmilite_bar':
        return `<img class="ing-sprite-icon is-pixel" src="assets/cosmilite_bar.png" alt="Космолитовый слиток" style="width:24px;height:24px;object-fit:contain;image-rendering:pixelated;" draggable="false"/>`;

      case 'fire_resist':
        return flaskSvg('#0284c7', '#e0f2fe', '<polygon points="16,12 20,16 18,21 14,21 12,16" fill="__ACC__"/>', inkTheme);
      case 'phoenix_elixir':
        return flaskSvg('#ea580c', '#fde047', '<path d="M16 12v8M12 16h8" stroke="__ACC__" stroke-width="2.4" stroke-linecap="round"/>', inkTheme);
      case 'focus_mode':
        return flaskSvg('#ca8a04', '#fef9c3', '<circle cx="16" cy="17" r="3.6" stroke="__ACC__" stroke-width="1.6"/><path d="M16 14.5v2.6l2 1.1" stroke="__ACC__" stroke-width="1.4" stroke-linecap="round"/>', inkTheme);
      case 'rewind_totem':
        return flaskSvg('#7e22ce', '#f3e8ff', '<path d="M12 17a4.5 4.5 0 1 1 1.4 3.2M12 14v3h3" stroke="__ACC__" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>', inkTheme);
      case 'endurance_serum':
        return flaskSvg('#16a34a', '#bbf7d0', '<path d="M16 20l-3.2-3a2.2 2.2 0 1 1 3.2-3 2.2 2.2 0 1 1 3.2 3l-3.2 3z" fill="__ACC__"/>', inkTheme);
      case 'random_cocktail':
        return flaskSvg('#db2777', '#fde047', '<text x="16" y="20.5" text-anchor="middle" font-size="10" font-weight="900" fill="__ACC__">?</text>', inkTheme);
      case 'risk_potion':
        return flaskSvg('#be123c', '#ffe4e6', '<path d="M13 13.5l6 6M19 13.5l-6 6" stroke="__ACC__" stroke-width="2.2" stroke-linecap="round"/>', inkTheme);
      case 'cosmilite_aegis':
        return flaskSvg('#9333ea', '#38bdf8', '<polygon points="16,11 20,16 16,21 12,16" fill="__ACC__"/>', inkTheme);
      default:
        return '';
    }
  }

  function canBrewRecipe(recipe) {
    return Object.entries(recipe.cost).every(([ingId, need]) => (S.alchemy.ingredients[ingId] || 0) >= need);
  }

  function updateAlchemyReadyBadge() {
    if (!craftReadyPillEl) return;
    let brewable = 0;
    POTION_RECIPES.forEach((r) => {
      if (canBrewRecipe(r)) brewable++;
    });
    if (brewable > 0) {
      craftReadyPillEl.textContent = String(brewable);
      craftReadyPillEl.classList.remove('hidden');
    } else {
      craftReadyPillEl.classList.add('hidden');
    }
  }

  function renderHudPotions(now = getGameNow()) {
    if (!potionHudBarEl) return;
    normalizeAlchemyLoadout();
    potionHudBarEl.innerHTML = '';
    for (let i = 0; i < S.alchemy.maxSlots; i++) {
      const pid = S.alchemy.equipped[i];
      const recipe = pid ? POTION_RECIPES.find((r) => r.id === pid) : null;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'potion-slot-btn' + (recipe ? ' filled' : '') + (i === 3 ? ' risk-slot' : '');
      btn.dataset.slot = String(i);
      const slotKey = (S.settings && S.settings.keybinds && S.settings.keybinds['slot' + (i + 1)]) || String(i + 1);
      btn.title = recipe ? `${recipe.name} (${slotKey.toUpperCase()})` : `Пустой слот ${i + 1}`;
      btn.innerHTML =
        (recipe ? getAlchemyIconSvg(recipe.id, true) : '') +
        `<span class="potion-slot-key">${slotKey.toUpperCase().replace('ARROW', '')}</span>`;
      potionHudBarEl.appendChild(btn);
    }
    syncActiveBuffsStrip(now);
  }

  function syncActiveBuffsStrip(now = getGameNow()) {
    if (!activeBuffsBarEl) return;
    const pills = [];
    if (S.goldenHearts > 0) pills.push({ cls: 'buff-shield', text: `💛 ×${S.goldenHearts}` });
    if (isFireResistActive(now)) pills.push({ cls: 'buff-speed', text: `🧊 ЖАРОСТ. ${Math.ceil((S.fireResistUntil - now) / 1000)}с` });
    if (isFocusPotionActive(now)) pills.push({ cls: 'buff-chrono', text: `⏳ ФОКУС ${Math.ceil((S.chronoPotionUntil - now) / 1000)}с` });
    if (isRewindTotemActive(now)) pills.push({ cls: 'buff-phantom', text: `⏪ ТОТЕМ ${Math.ceil((S.rewindTotemUntil - now) / 1000)}с` });
    if (isRegenPotionActive(now)) pills.push({ cls: 'buff-regen', text: `💚 СТОЙК. ${Math.ceil((S.regenPotionUntil - now) / 1000)}с` });
    if (isSpeedPotionActive(now)) {
      const rem = Math.max(S.speedPotionUntil, S.randomSpeedBoostUntil) - now;
      pills.push({ cls: 'buff-speed', text: `⚡ СКОРОСТЬ ${Math.ceil(rem / 1000)}с` });
    }
    if (U.isCosmiliteAegisActive && U.isCosmiliteAegisActive(now)) {
      pills.push({ cls: 'buff-shield', text: `🔥 ЭГИДА ${Math.ceil((S.cosmiliteAegisUntil - now) / 1000)}с` });
    }
    if (S.riskPactActive) pills.push({ cls: 'buff-risk', text: '☠ ПАКТ РИСКА ×1.35' });

    if (pills.length === 0) {
      activeBuffsBarEl.classList.add('hidden');
      activeBuffsBarEl.innerHTML = '';
      return;
    }
    activeBuffsBarEl.classList.remove('hidden');
    activeBuffsBarEl.innerHTML = pills.map((p) => `<span class="buff-pill ${p.cls}">${p.text}</span>`).join('');
  }

  function isFocusPotionActive(now = getGameNow()) {
    return now < S.chronoPotionUntil;
  }

  function updatePotionHudTimers(now = getGameNow()) {
    if (now - S.lastPotionTimerSyncAt < 180) return;
    S.lastPotionTimerSyncAt = now;
    syncActiveBuffsStrip(now);
  }

  function getEquippedCount(id) {
    return S.alchemy.equipped.filter((x) => x === id).length;
  }

  function equipPotionToSlot(id, preferredSlot = -1) {
    const owned = S.alchemy.potions[id] || 0;
    if (getEquippedCount(id) >= owned) return false;
    const target = preferredSlot >= 0 ? preferredSlot : S.alchemy.equipped.indexOf(null);
    if (target < 0 || target >= S.alchemy.maxSlots) return false;
    S.alchemy.equipped[target] = id;
    saveAlchemy();
    renderHudPotions();
    return true;
  }

  function isIngredientRevealed(ing) {
    if (!ing || !ing.spoilerReq) return true;
    if ((S.alchemy.ingredients[ing.id] || 0) > 0) return true;
    return Boolean(Fn.hasSeenAny && Fn.hasSeenAny(ing.spoilerReq));
  }

  function getRecipeDisplayDesc(rec) {
    if (!rec) return '';
    if (rec.safeDesc && rec.spoilerReq && (S.alchemy.potions[rec.id] || 0) === 0 && !(Fn.hasSeenAny && Fn.hasSeenAny(rec.spoilerReq))) {
      return rec.safeDesc;
    }
    return rec.effectDesc;
  }

  function renderCraftModal(flashRecipeId = null) {
    if (!craftOverlayEl) return;
    normalizeAlchemyLoadout();
    updateAlchemyReadyBadge();

    const isBag = uiCraft.leftTab === 'bag';
    if (craftTabRecipesBtn) craftTabRecipesBtn.classList.toggle('active', !isBag);
    if (craftTabBagBtn) craftTabBagBtn.classList.toggle('active', isBag);
    if (craftLeftRecipesView) craftLeftRecipesView.classList.toggle('hidden', isBag);
    if (craftLeftBagView) craftLeftBagView.classList.toggle('hidden', !isBag);

    const allIngs = Object.values(INGREDIENTS);
    if (craftTabBagBtn) craftTabBagBtn.textContent = `Сумка (${allIngs.reduce((s, i) => s + (S.alchemy.ingredients[i.id] || 0), 0)})`;

    if (craftBagFullEl) {
      craftBagFullEl.innerHTML = allIngs
        .map((ing) => {
          const cnt = S.alchemy.ingredients[ing.id] || 0;
          const rev = isIngredientRevealed(ing);
          return `<div class="grimoire-bag-row${rev ? '' : ' locked'}">
            ${getAlchemyIconSvg(ing.id, true)}
            <div class="grimoire-bag-info">
              <div class="grimoire-bag-name">${rev ? ing.name : '🔒 ???'}</div>
              <div class="grimoire-bag-src">${rev ? ing.source : 'Неизвестный источник'}</div>
            </div>
            <div class="grimoire-bag-qty">${cnt}</div>
          </div>`;
        })
        .join('');
    }

    if (craftIngredientsListEl) {
      craftIngredientsListEl.innerHTML = allIngs
        .slice(0, 12)
        .map((ing) => {
          const cnt = S.alchemy.ingredients[ing.id] || 0;
          const rev = isIngredientRevealed(ing);
          return `<button type="button" class="grimoire-stamp${cnt === 0 ? ' empty' : ''}${rev ? '' : ' spoiler-hidden'}" data-ing-info="${ing.id}" title="${rev ? `${ing.name} — ${ing.source}` : '??? — Неизвестный источник'}">
            ${getAlchemyIconSvg(ing.id, true)}<span>${cnt}</span>
          </button>`;
        })
        .join('');
    }

    const filtered = uiCraft.onlyAvail ? POTION_RECIPES.filter(canBrewRecipe) : POTION_RECIPES;
    const totalPages = Math.max(1, Math.ceil(filtered.length / uiCraft.pageSize));
    uiCraft.page = clamp(uiCraft.page, 0, totalPages - 1);
    const pageItems = filtered.slice(uiCraft.page * uiCraft.pageSize, (uiCraft.page + 1) * uiCraft.pageSize);

    if (craftFilterAvailBtn) {
      craftFilterAvailBtn.classList.toggle('active', uiCraft.onlyAvail);
      craftFilterAvailBtn.textContent = uiCraft.onlyAvail ? '☑ Можно сварить' : '☐ Можно сварить';
    }
    if (craftPageNumEl) craftPageNumEl.textContent = `${uiCraft.page + 1}/${totalPages}`;
    if (craftPrevPageBtn) craftPrevPageBtn.disabled = uiCraft.page <= 0;
    if (craftNextPageBtn) craftNextPageBtn.disabled = uiCraft.page >= totalPages - 1;

    if (!filtered.some((r) => r.id === uiCraft.selectedRecipeId)) {
      uiCraft.selectedRecipeId = pageItems[0] ? pageItems[0].id : (POTION_RECIPES[0] ? POTION_RECIPES[0].id : null);
    }

    if (craftRecipesListEl) {
      if (pageItems.length === 0) {
        craftRecipesListEl.innerHTML = '<div class="grimoire-empty-note">Нет зелий, готовых к варке.<br/>Собери ингредиенты или сними фильтр!</div>';
      } else {
        craftRecipesListEl.innerHTML = pageItems
          .map((rec) => {
            const can = canBrewRecipe(rec);
            const owned = S.alchemy.potions[rec.id] || 0;
            const sel = rec.id === uiCraft.selectedRecipeId;
            return `<button type="button" class="grimoire-entry${sel ? ' selected' : ''}${rec.isRisk ? ' risk-entry' : ''}" data-select-recipe="${rec.id}">
              <span class="grimoire-entry-left">${getAlchemyIconSvg(rec.id, true)}<span class="grimoire-entry-name">${rec.name}</span></span>
              <span class="grimoire-entry-meta">${can ? '<span class="grimoire-ready-dot" title="Можно сварить"></span>' : ''}<span>×${owned}</span></span>
            </button>`;
          })
          .join('');
      }
    }

    const activeRec = POTION_RECIPES.find((r) => r.id === uiCraft.selectedRecipeId) || POTION_RECIPES[0];
    if (activeRec && craftRecipeDetailEl) {
      const recIdx = POTION_RECIPES.indexOf(activeRec) + 1;
      const owned = S.alchemy.potions[activeRec.id] || 0;
      const can = canBrewRecipe(activeRec);
      const canEquipMore = getEquippedCount(activeRec.id) < owned && S.alchemy.equipped.includes(null);

      if (craftDetailNumEl) craftDetailNumEl.textContent = `СХЕМА #${String(recIdx).padStart(2, '0')}`;
      if (craftCauldronStatusEl) {
        craftCauldronStatusEl.textContent = flashRecipeId === activeRec.id ? `✨ СВАРЕНО! (×${owned})` : `×${owned} В СУМКЕ`;
      }

      const nodesHtml = Object.entries(activeRec.cost)
        .map(([ingId, need]) => {
          const have = S.alchemy.ingredients[ingId] || 0;
          const ok = have >= need;
          const ing = INGREDIENTS[ingId];
          const rev = isIngredientRevealed(ing);
          return `<div class="grimoire-node" title="${rev ? `${ing ? ing.name : ingId}: ${have}/${need}` : `???: ${have}/${need}`}">
            ${getAlchemyIconSvg(ingId, true)}
            <span class="grimoire-node-qty ${ok ? 'ok' : 'miss'}">${have}/${need}</span>
          </div>`;
        })
        .join('<span class="grimoire-sym">+</span>');

      craftRecipeDetailEl.innerHTML = `
        <div class="grimoire-detail-title">${activeRec.name}</div>
        <div class="grimoire-diagram">
          ${nodesHtml}
          <span class="grimoire-sym">═►</span>
          <div class="grimoire-node res" title="${activeRec.name}">${getAlchemyIconSvg(activeRec.id, true)}</div>
        </div>
        <div class="grimoire-effect-note">${getRecipeDisplayDesc(activeRec)}</div>
        <div class="grimoire-actions">
          <button type="button" class="grimoire-seal-btn${flashRecipeId === activeRec.id ? ' wax-pop' : ''}" data-brew="${activeRec.id}" ${can ? '' : 'disabled'}>🔴 СМЕШАТЬ</button>
          <button type="button" class="grimoire-equip-ink" data-equip="${activeRec.id}" ${canEquipMore ? '' : 'disabled'}>+ В ПОЯС</button>
        </div>
      `;
    }

    if (craftLoadoutSlotsEl) {
      const filled = S.alchemy.equipped.filter(Boolean).length;
      if (craftSlotsCounterEl) {
        craftSlotsCounterEl.textContent = `${filled} / ${S.alchemy.maxSlots} · кл. 1–${S.alchemy.maxSlots}`;
      }
      craftLoadoutSlotsEl.innerHTML = S.alchemy.equipped
        .map((pid, idx) => {
          const rec = pid ? POTION_RECIPES.find((r) => r.id === pid) : null;
          return `<button type="button" class="grimoire-wax-slot${rec ? ' filled' : ''}" data-unequip="${idx}">
            ${rec ? `${getAlchemyIconSvg(rec.id, false)}<span>[${idx + 1}]</span>` : `<span>[${idx + 1}] —</span>`}
          </button>`;
        })
        .join('');
    }
  }

  function brewPotion(recipeId) {
    const rec = POTION_RECIPES.find((r) => r.id === recipeId);
    if (!rec || !canBrewRecipe(rec)) return false;
    Object.entries(rec.cost).forEach(([ingId, need]) => {
      S.alchemy.ingredients[ingId] = Math.max(0, (S.alchemy.ingredients[ingId] || 0) - need);
    });
    S.alchemy.potions[rec.id] = (S.alchemy.potions[rec.id] || 0) + 1;
    if (!S.isPractice && S.profile) {
      S.profile.potionsBrewed = (S.profile.potionsBrewed || 0) + 1;
      if (Fn.saveProfile) Fn.saveProfile();
      if (S.profile.potionsBrewed >= 5 && Fn.unlockAchievement) {
        Fn.unlockAchievement('alchemy_5');
      }
    }
    equipPotionToSlot(rec.id);
    saveAlchemy();
    window.SnakeAudio.playBrewPotion();
    renderHudPotions();
    renderCraftModal(rec.id);
    return true;
  }

  function tryDropIngredient(ingId, wx, wy, chance) {
    if (S.isPractice || S.sandboxAdminUsed) return false;
    const ing = INGREDIENTS[ingId];
    const finalChance = Math.min(1, chance * getDifficultyDropMult());
    if (!ing || Math.random() > finalChance) return false;
    if (Fn.consumeSaveDupeDrop && !Fn.consumeSaveDupeDrop(ingId)) {
      Fn.showEventToast('🔒 Защита от дюпа', `Ресурс «${ing.name}» уже получен в этом SAVE`, '#94a3b8');
      return false;
    }
    S.alchemy.ingredients[ingId] = (S.alchemy.ingredients[ingId] || 0) + 1;
    S.runLoot[ingId] = (S.runLoot[ingId] || 0) + 1;
    saveAlchemy();
    updateAlchemyReadyBadge();
    if (craftOverlayEl && !craftOverlayEl.classList.contains('hidden')) {
      renderCraftModal();
    }
    const px = clamp(wx, 18, S.chaosMode ? 12000 : CANVAS_W - 18);
    const py = clamp(wy, 18, S.chaosMode ? 12000 : CANVAS_H - 18);
    S.worldDrops.push({
      id: ingId,
      x: px,
      y: py,
      startX: px,
      startY: py,
      bornAt: getWorldNow(),
      durationMs: 1450,
      color: ing.color,
      glow: ing.glow,
      label: `+1 ${ing.name}`,
    });
    Fn.spawnParticles(px, py, ing.color, 18, 175, 3.6);
    Fn.spawnParticles(px, py, '#ffffff', 8, 130, 2.8);
    Fn.spawnRing(px, py, ing.color, S.cellSize * 2.4);
    window.SnakeAudio.playIngredientPickup();
    Fn.showEventToast(`🧪 РЕСУРС: ${ing.name.toUpperCase()}`, `В сумке: ${S.alchemy.ingredients[ingId]} шт.`, ing.color);
    return true;
  }

  function triggerRandomCocktail(gNow, wNow) {
    const roll = Math.random();
    const maxH = getMaxHearts();
    if (roll < 0.34) {
      // Лёгкий ролл: Метеориты + +2 скорость
      S.randomSpeedBoostUntil = gNow + 12000;
      S.tickMs = Fn.getEffectiveTickMs();
      if (!S.disaster && Fn.startDisasterEvent) {
        S.disasterBag = ['meteors'];
        Fn.startDisasterEvent(wNow, false);
      }
      Fn.showEventToast('🎲 Коктель Рандома!', 'Метеориты + ускорение ×2 на 12 с!', '#ec4899');
    } else if (roll < 0.65) {
      // Средний: Санс + 1 золотое ❤️ и Фокус
      S.goldenHearts = (S.goldenHearts || 0) + 1;
      S.chronoPotionUntil = gNow + 8000;
      if (!S.sansEvent && Fn.startSansEvent) Fn.startSansEvent(wNow, false);
      Fn.updateHeartsUI();
      Fn.showEventToast('🎲 Коктель Рандома!', 'Санс + 1 Золотое ❤️ и Фокус (8 с)!', '#facc15');
    } else if (roll < 0.88) {
      // Средний: Глаз Ктулху + +1 ❤️ и Жаростойкость
      if (Fn.healPlayerHearts) Fn.healPlayerHearts(1);
      else S.hearts = Math.min(maxH, S.hearts + 1);
      S.fireResistUntil = gNow + 18000;
      S.burnDebuffUntil = 0;
      if (!S.eyeEvent && Fn.startEyeEvent) Fn.startEyeEvent(wNow, false);
      Fn.updateHeartsUI();
      Fn.showEventToast('🎲 Коктель Рандома!', 'Глаз Ктулху + +1 ❤️ и Жаростойкость!', '#38bdf8');
    } else {
      // ЭПИЧНЫЙ ролл: Рокочущий Рыцарь + 3 ЗОЛОТЫХ СЕРДЦА!
      S.goldenHearts = (S.goldenHearts || 0) + 3;
      if (!S.redGauntlet4 && Fn.startRedGauntlet4) Fn.startRedGauntlet4(wNow);
      Fn.updateHeartsUI();
      S.flashColor = '#a855f7';
      S.flashAlpha = 0.48;
      S.shakeIntensity = Math.max(S.shakeIntensity, 14);
      Fn.showEventToast('🎲 ДЖЕКПОТ ХАОСА!', 'РОКОЧУЩИЙ РЫЦАРЬ + +3 ЗОЛОТЫХ СЕРДЦА!', '#fde047');
    }
    window.SnakeAudio.playPotionDrink();
  }

  function usePotionSlot(slotIdx) {
    if (S.state !== 'playing' || S.isPaused) return false;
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
    if (isBossCut || (S.timeStop && S.timeStop.phase === 'frozen')) return false;
    const pid = S.alchemy.equipped[slotIdx];
    if (!pid || (S.alchemy.potions[pid] || 0) <= 0) return false;
    const rec = POTION_RECIPES.find((r) => r.id === pid);
    if (!rec) return false;

    const gNow = getGameNow();
    const wNow = getWorldNow();
    S.alchemy.potions[pid] = Math.max(0, (S.alchemy.potions[pid] || 0) - 1);
    S.alchemy.equipped[slotIdx] = null;
    saveAlchemy();
    updateAlchemyReadyBadge();

    const head = S.snake[0];
    const hx = head ? (head.x + 0.5) * S.cellSize : CANVAS_W / 2;
    const hy = head ? (head.y + 0.5) * S.cellSize : CANVAS_H / 2;

    if (pid === 'fire_resist') {
      S.fireResistUntil = gNow + rec.durationMs;
      S.burnDebuffUntil = 0;
      S.flashColor = '#38bdf8';
      S.flashAlpha = 0.25;
      Fn.spawnParticles(hx, hy, '#7dd3fc', 20, 175, 3.6);
      Fn.spawnRing(hx, hy, '#38bdf8', S.cellSize * 2.8);
      window.SnakeAudio.playPotionDrink();
      Fn.showEventToast('🧊 Жаростойкость!', '18 с иммунитета к огню и Ожогу!', '#38bdf8');
    } else if (pid === 'phoenix_elixir') {
      const maxH = getMaxHearts();
      if (Fn.healPlayerHearts) Fn.healPlayerHearts(1);
      else S.hearts = Math.min(maxH, S.hearts + 1);
      S.goldenHearts = (S.goldenHearts || 0) + 1;
      S.invulnUntil = Math.max(S.invulnUntil, wNow + 3000);
      Fn.updateHeartsUI();
      S.flashColor = '#f97316';
      S.flashAlpha = 0.36;
      Fn.spawnParticles(hx, hy, '#fde047', 24, 195, 4);
      Fn.spawnRing(hx, hy, '#f97316', S.cellSize * 3);
      window.SnakeAudio.playPotionDrink();
      Fn.showEventToast('🔥 Эликсир Феникса!', '+1 ❤️, 3 с защиты и +1 Золотое сердце!', '#f97316');
    } else if (pid === 'focus_mode') {
      S.chronoPotionUntil = gNow + rec.durationMs;
      S.flashColor = '#fde047';
      S.flashAlpha = 0.28;
      Fn.spawnRing(hx, hy, '#eab308', S.cellSize * 4);
      window.SnakeAudio.playChronoWarp();
      Fn.showEventToast('⏳ Сфокусируйся!', 'Враги и снаряды на 45% медленнее (8 с)!', '#eab308');
    } else if (pid === 'rewind_totem') {
      S.rewindTotemUntil = gNow + rec.durationMs;
      S.rewindAnchor = {
        snake: S.snake.map((s) => ({ ...s })),
        prevSnake: S.prevSnake.map((s) => ({ ...s })),
        dir: { ...S.dir },
        room: S.currentRoom,
        camX: S.camX,
        camY: S.camY,
      };
      S.flashColor = '#a855f7';
      S.flashAlpha = 0.3;
      Fn.spawnParticles(hx, hy, '#e9d5ff', 20, 165, 3.4);
      Fn.spawnRing(hx, hy, '#a855f7', S.cellSize * 3);
      window.SnakeAudio.playChronoWarp();
      Fn.showEventToast('⏪ Тотем Перемотки!', 'Смертельный удар вернёт тебя сюда (14 с)!', '#a855f7');
    } else if (pid === 'endurance_serum') {
      S.regenPotionUntil = gNow + rec.durationMs;
      S.burnDebuffUntil = 0;
      Fn.updateHeartsUI();
      S.flashColor = '#22c55e';
      S.flashAlpha = 0.24;
      Fn.spawnParticles(hx, hy, '#4ade80', 18, 160, 3.2);
      Fn.spawnRing(hx, hy, '#22c55e', S.cellSize * 2.6);
      window.SnakeAudio.playPotionDrink();
      Fn.showEventToast('💚 Сыворотка стойкости!', 'Реген +85% и +0.8 с защиты после удара (20 с)!', '#22c55e');
    } else if (pid === 'random_cocktail') {
      triggerRandomCocktail(gNow, wNow);
    } else if (pid === 'risk_potion') {
      S.riskPactActive = true;
      S.flashColor = '#be123c';
      S.flashAlpha = 0.45;
      S.shakeIntensity = Math.max(S.shakeIntensity, 12);
      Fn.spawnParticles(hx, hy, '#fb7185', 26, 220, 4);
      Fn.spawnRing(hx, hy, '#be123c', S.cellSize * 3.6);
      window.SnakeAudio.playLightning();
      Fn.showEventToast('☠ Пакт Риска', 'Достоин ли ты принять испытания ради высшей награды?!', '#be123c');
    } else if (pid === 'cosmilite_aegis') {
      S.goldenHearts = (S.goldenHearts || 0) + 3;
      S.cosmiliteAegisUntil = Math.max(S.cosmiliteAegisUntil || 0, gNow + rec.durationMs);
      S.cosmiliteAuraTickAt = gNow;
      Fn.updateHeartsUI();
      S.flashColor = '#f97316';
      S.flashAlpha = 0.36;
      Fn.spawnParticles(hx, hy, '#f97316', 24, 200, 3.8);
      Fn.spawnRing(hx, hy, '#c084fc', S.cellSize * 3.4);
      window.SnakeAudio.playPotionDrink();
      Fn.showEventToast('🔥 Космолитовый Эликсир!', '+3 Золотых ❤️, −33% урона и Инферно-аура на 15 с!', '#f97316');
    }

    renderHudPotions(gNow);
    return true;
  }

  function openCraftOverlay() {
    if (!craftOverlayEl) return;
    renderCraftModal();
    craftOverlayEl.classList.remove('hidden');
  }

  function closeCraftOverlay() {
    if (!craftOverlayEl) return;
    craftOverlayEl.classList.add('hidden');
  }

  if (overlayCraftBtn) {
    overlayCraftBtn.addEventListener('click', () => {
      if (Fn.openItemsMenu) Fn.openItemsMenu();
      else openCraftOverlay();
    });
  }
  if (craftCloseBtn) craftCloseBtn.addEventListener('click', closeCraftOverlay);
  if (potionHudBarEl) {
    potionHudBarEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.potion-slot-btn');
      if (!btn) return;
      usePotionSlot(Number(btn.dataset.slot));
      btn.blur();
    });
  }
  if (craftRecipesListEl) {
    craftRecipesListEl.addEventListener('click', (e) => {
      const selBtn = e.target.closest('[data-select-recipe]');
      if (selBtn) {
        uiCraft.selectedRecipeId = selBtn.dataset.selectRecipe;
        renderCraftModal();
      }
    });
  }
  if (craftRecipeDetailEl) {
    craftRecipeDetailEl.addEventListener('click', (e) => {
      const brewBtn = e.target.closest('[data-brew]');
      if (brewBtn) {
        brewPotion(brewBtn.dataset.brew);
        return;
      }
      const eqBtn = e.target.closest('[data-equip]');
      if (eqBtn) {
        equipPotionToSlot(eqBtn.dataset.equip);
        renderCraftModal();
      }
    });
  }
  if (craftTabRecipesBtn) {
    craftTabRecipesBtn.addEventListener('click', () => {
      uiCraft.leftTab = 'recipes';
      renderCraftModal();
    });
  }
  if (craftTabBagBtn) {
    craftTabBagBtn.addEventListener('click', () => {
      uiCraft.leftTab = 'bag';
      renderCraftModal();
    });
  }
  if (craftFilterAvailBtn) {
    craftFilterAvailBtn.addEventListener('click', () => {
      uiCraft.onlyAvail = !uiCraft.onlyAvail;
      uiCraft.page = 0;
      renderCraftModal();
    });
  }
  if (craftPrevPageBtn) {
    craftPrevPageBtn.addEventListener('click', () => {
      if (uiCraft.page > 0) {
        uiCraft.page--;
        renderCraftModal();
      }
    });
  }
  if (craftNextPageBtn) {
    craftNextPageBtn.addEventListener('click', () => {
      uiCraft.page++;
      renderCraftModal();
    });
  }
  if (craftIngredientsListEl) {
    const showIngHint = (e) => {
      const st = e.target.closest('[data-ing-info]');
      if (!st || !craftIngHintEl) return;
      const ing = INGREDIENTS[st.dataset.ingInfo];
      if (ing) {
        craftIngHintEl.textContent = isIngredientRevealed(ing) ? `${ing.name}: ${ing.source}` : '???: Неизвестный источник';
      }
    };
    craftIngredientsListEl.addEventListener('mouseover', showIngHint);
    craftIngredientsListEl.addEventListener('click', showIngHint);
  }
  if (craftLoadoutSlotsEl) {
    craftLoadoutSlotsEl.addEventListener('click', (e) => {
      const slotBtn = e.target.closest('[data-unequip]');
      if (!slotBtn) return;
      const idx = Number(slotBtn.dataset.unequip);
      if (S.alchemy.equipped[idx]) {
        S.alchemy.equipped[idx] = null;
        saveAlchemy();
        renderHudPotions();
        renderCraftModal();
      }
    });
  }

  S.alchemy = loadAlchemy();
  normalizeAlchemyLoadout();
  renderHudPotions();
  updateAlchemyReadyBadge();

  Object.assign(Fn, {
    loadAlchemy,
    normalizeAlchemyLoadout,
    saveAlchemy,
    getAlchemyIconSvg,
    canBrewRecipe,
    updateAlchemyReadyBadge,
    renderHudPotions,
    syncActiveBuffsStrip,
    updatePotionHudTimers,
    getEquippedCount,
    equipPotionToSlot,
    renderCraftModal,
    brewPotion,
    tryDropIngredient,
    triggerRandomCocktail,
    usePotionSlot,
    openCraftOverlay,
    closeCraftOverlay,
  });
})(window.SnakeApp);

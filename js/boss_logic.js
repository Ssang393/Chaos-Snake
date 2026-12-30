((App) => {
  'use strict';
  const { C, DOM, S, U, Fn, Bake } = App;
  const { BOSS_CENTER_XMIN, BOSS_CENTER_XMAX, BOSS_CENTER_YMIN, BOSS_CENTER_YMAX, BOSS_XMIN, BOSS_XMAX, BOSS_YMIN, BOSS_YMAX, CANVAS_W, CANVAS_H, FINAL_XMIN, FINAL_XMAX, FINAL_YMIN, FINAL_YMAX, ESCAPE_YMIN, ESCAPE_YMAX, ESCAPE_XMIN, ESCAPE_XMAX } = C;
  const { bossBarEl, bossAppleIconEl, bossScoreEl, bossBestScoreEl, bossHeartsDisplayEl, bossPhaseBadgeEl, bossGoalPillEl, bossGoalLabelEl, bossGoalValEl, bossMeterWrapEl, bossMeterLabelEl, bossMeterFillEl, boardFrame, phaseBadge, eventTimerBadge } = DOM;
  const { clamp, getWorldNow, getBossNow, getGameNow, getDifficulty, lerp, distToSegment, easeInOutCubic, easeOutCubic } = U;

  function syncBossHUD() {
    if (!bossBarEl) return;
    if (!S.snakeBoss || !S.snakeBoss.hudVisible) {
      bossBarEl.classList.add('hidden');
      bossBarEl.classList.remove('powered', 'crimson');
      return;
    }

    bossBarEl.classList.remove('hidden');
    bossBarEl.classList.toggle('powered', S.snakeBoss.form === 'powered');
    bossBarEl.classList.toggle('crimson', S.snakeBoss.form === 'crimson');
    if (bossAppleIconEl) {
      bossAppleIconEl.classList.toggle('powered', S.snakeBoss.form === 'powered' || S.snakeBoss.form === 'crimson');
    }

    bossScoreEl.textContent = String(S.snakeBoss.bossScore);
    if (S.snakeBoss.bossScore > S.bossBestScore) {
      S.bossBestScore = S.snakeBoss.bossScore;
    }
    bossBestScoreEl.textContent = String(S.bossBestScore);

    const heartEls = bossHeartsDisplayEl.querySelectorAll('.heart');
    heartEls.forEach((el, idx) => {
      el.classList.toggle('lost', idx >= S.snakeBoss.hearts);
    });

    const badgeMap = {
      intro: 'ПОЯВЛЕНИЕ',
      prologue: 'ПРОЛОГ',
      rainbow_cutscene: 'ЯБЛОКО!',
      pizza_intro: 'VS!',
      powerup: 'УСИЛЕНИЕ',
      phase1: `ФАЗА 1 · ${S.snakeBoss.cycle}`,
      transition1to2: '💢 ТАРАН!',
      shell_crack: '💥 ПРОБИТИЕ',
      phase2:
        S.snakeBoss.p2 && S.snakeBoss.p2.cycleStage === 'clamp_window'
          ? 'УЯЗВИМА!'
          : S.snakeBoss.p2 && S.snakeBoss.p2.miniWon
            ? '💢 ЯРОСТЬ 1.5×'
            : 'МАЛИНОВАЯ · Ф2',
      phase3_1: '🔥 3.1 ТАРАН',
      phase3_2_intro: '💥 ГЛИТЧ!',
      phase3_2: '🌀 3.2 ПОБЕГ',
      phase3_3_wait: '🦴 3.3 ЖДЁТ',
      phase3_3: '💀 3.3 ФИНАЛ',
      phase3_dissolve: 'ФИНИШ!',
    };
    bossPhaseBadgeEl.textContent = badgeMap[S.snakeBoss.subState] || 'БОСС';

    if (S.snakeBoss.subState === 'phase1') {
      bossGoalPillEl.classList.remove('hidden');
      bossGoalLabelEl.textContent = 'ЯБЛОКИ';
      bossGoalValEl.textContent = `${Math.min(10, S.snakeBoss.playerGoalScore)}/10`;
    } else if (S.snakeBoss.subState === 'transition1to2') {
      bossGoalPillEl.classList.remove('hidden');
      bossGoalLabelEl.textContent = 'ШТУРМ';
      bossGoalValEl.textContent = 'ПОДРЕЖЬ!';
    } else if (S.snakeBoss.subState === 'phase2' && S.snakeBoss.p2) {
      bossGoalPillEl.classList.remove('hidden');
      if (S.snakeBoss.p2.cycleStage === 'clamp_window') {
        bossGoalLabelEl.textContent = 'ОГЛУШЕНА';
        bossGoalValEl.textContent = 'ЗАЖИМАЙ!';
      } else if (S.snakeBoss.p2.cycleStage === 'mega_charge') {
        bossGoalLabelEl.textContent = 'ВНИМАНИЕ';
        bossGoalValEl.textContent = 'ВЗРЫВ!';
      } else if (S.snakeBoss.p2.miniWon) {
        bossGoalLabelEl.textContent = 'СКОРО';
        bossGoalValEl.textContent = 'МЕГА-ВЗРЫВ';
      } else {
        bossGoalLabelEl.textContent = 'ЦЕЛЬ';
        bossGoalValEl.textContent = 'ШАР «?»';
      }
    } else if (S.snakeBoss.subState === 'phase3_1' && S.snakeBoss.p3) {
      bossGoalPillEl.classList.remove('hidden');
      if (S.snakeBoss.p3.miniWon) {
        bossGoalLabelEl.textContent = 'УЯЗВИМА';
        bossGoalValEl.textContent = 'В РЕАКТОР!';
      } else {
        bossGoalLabelEl.textContent = 'ТАРАН';
        bossGoalValEl.textContent = 'ШАР «?»';
      }
    } else if (S.snakeBoss.subState === 'phase3_2' && S.snakeBoss.p3) {
      bossGoalPillEl.classList.remove('hidden');
      bossGoalLabelEl.textContent = 'ИГРЫ';
      bossGoalValEl.textContent = `${S.snakeBoss.p3.escapeWins}/${S.snakeBoss.p3.escapeTotal}`;
    } else if (S.snakeBoss.subState === 'phase3_3_wait') {
      bossGoalPillEl.classList.remove('hidden');
      bossGoalLabelEl.textContent = 'ВХОД';
      bossGoalValEl.textContent = 'ИДИ НАПРАВО';
    } else if (S.snakeBoss.subState === 'phase3_3' && S.snakeBoss.p3) {
      bossGoalPillEl.classList.remove('hidden');
      bossGoalLabelEl.textContent = S.snakeBoss.p3.bhStage === 'barrage' ? 'ВЫЖИВИ' : 'РЫВОК!';
      bossGoalValEl.textContent = S.snakeBoss.p3.bhStage === 'barrage' ? `${Math.max(1, Math.ceil(S.snakeBoss.p3.stamina))}%` : 'ХВОСТ!';
    } else if (S.snakeBoss.subState === 'phase3_dissolve') {
      bossGoalPillEl.classList.remove('hidden');
      bossGoalLabelEl.textContent = 'ФИНАЛ';
      bossGoalValEl.textContent = '🌈 ЯБЛОКО!';
    } else {
      bossGoalPillEl.classList.add('hidden');
    }

    if (S.snakeBoss.subState === 'phase3_3' && S.snakeBoss.p3) {
      bossMeterWrapEl.classList.remove('hidden');
      const pct = clamp(S.snakeBoss.p3.stamina, 1, 100);
      bossMeterLabelEl.textContent = `СТАМИНА ${Math.round(pct)}%`;
      bossMeterFillEl.style.width = `${pct}%`;
    } else {
      bossMeterWrapEl.classList.add('hidden');
    }
  }

  function isBossCenterCell(x, y) {
    return x >= BOSS_CENTER_XMIN && x <= BOSS_CENTER_XMAX && y >= BOSS_CENTER_YMIN && y <= BOSS_CENTER_YMAX;
  }

  function isInBossInterior(x, y) {
    return x >= BOSS_XMIN && x <= BOSS_XMAX && y >= BOSS_YMIN && y <= BOSS_YMAX;
  }

  function findFreeBossCell(b, minDistFromPlayer = 4, padding = 2) {
    const head = S.snake[0];
    const occupied = new Set();
    S.snake.forEach((s) => occupied.add(`${s.x},${s.y}`));
    if (b) {
      b.segments.forEach((s) => occupied.add(`${s.x},${s.y}`));
      b.clones.forEach((c) => c.segments.forEach((s) => occupied.add(`${s.x},${s.y}`)));
      b.grayApples.forEach((a) => occupied.add(`${a.x},${a.y}`));
      if (b.rainbowApple) occupied.add(`${b.rainbowApple.x},${b.rainbowApple.y}`);
      if (b.reactor) occupied.add(`${b.reactor.x},${b.reactor.y}`);
      b.bombs.forEach((bm) => occupied.add(`${bm.x},${bm.y}`));
    }

    const x0 = BOSS_XMIN + padding;
    const x1 = BOSS_XMAX - padding;
    const y0 = BOSS_YMIN + padding;
    const y1 = BOSS_YMAX - padding;
    for (let attempt = 0; attempt < 90; attempt++) {
      const cx = x0 + Math.floor(Math.random() * (x1 - x0 + 1));
      const cy = y0 + Math.floor(Math.random() * (y1 - y0 + 1));
      if (occupied.has(`${cx},${cy}`)) continue;
      if (head && Math.hypot(cx - head.x, cy - head.y) < minDistFromPlayer) continue;
      return { x: cx, y: cy };
    }
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (!occupied.has(`${cx},${cy}`)) return { x: cx, y: cy };
      }
    }
    return { x: Math.floor((BOSS_XMIN + BOSS_XMAX) / 2), y: Math.floor((BOSS_YMIN + BOSS_YMAX) / 2) };
  }

  function spawnBossGrayApple(b) {
    const pos = findFreeBossCell(b, 4, 2);
    b.grayApples.push({ x: pos.x, y: pos.y, spawnedAt: getBossNow() });
  }

  function createSnakeBossState(now) {
    const bx = BOSS_XMAX - 3;
    const by = 15;
    const bossSegs = [];
    for (let i = 0; i < 7; i++) {
      bossSegs.push({ x: bx + i, y: by });
    }
    return {
      subState: 'intro',
      subStartAt: now,
      form: 'normal', // 'normal' | 'powered' | 'crimson'
      powered: false,
      hudVisible: false,
      hearts: 3,
      maxHearts: 3,
      bossScore: 0,
      playerGoalScore: 0,
      prologueApplesEaten: 0,
      interceptingRainbow: false,
      rainbowApple: null,
      grayApples: [],
      segments: bossSegs,
      prevSegments: bossSegs.map((s) => ({ ...s })),
      dir: { x: -1, y: 0 },
      growQueue: 0,
      lastMoveAt: now,
      moveTickMs: 115,
      hurtCooldownUntil: 0,
      bossTimeBonusMs: 0,

      // Интро-анимация с режиссурой
      introStage: 'approach',
      knockCount: 0,
      wallBreakTriggered: false,
      wallHoleAlpha: 0,
      wallDebris: [],
      wallCracks: [
        Fn.generateLightningBolt((BOSS_XMAX + 1) * S.cellSize, 15.5 * S.cellSize, (BOSS_XMAX + 0.35) * S.cellSize, 13.7 * S.cellSize),
        Fn.generateLightningBolt((BOSS_XMAX + 1) * S.cellSize, 15.5 * S.cellSize, (BOSS_XMAX + 0.2) * S.cellSize, 15.6 * S.cellSize),
        Fn.generateLightningBolt((BOSS_XMAX + 1) * S.cellSize, 15.5 * S.cellSize, (BOSS_XMAX + 0.4) * S.cellSize, 17.3 * S.cellSize),
      ],
      clashBolt: [],
      clashTriggered: false,
      clashHitstopPlayed: false,
      roarPlayed: false,
      chargeSfxPlayed: false,
      pullbackSfxPlayed: false,
      clashStartPlayer: null,
      // Катсцена появления и кражи Радужного яблока
      rbPlayerChain: [],
      rbBossChain: [],
      rbPlayerAngle: 0,
      rbBossAngle: Math.PI,
      rbTargetPos: null,
      rbBoltFired: false,
      rbChaseStarted: false,
      rbSurgeStarted: false,
      rbEaten: false,
      rbEatenAt: 0,
      playerDirOverride: null,
      bossDirOverride: null,
      clashStartBoss: null,
      playerPxOverride: null,
      bossPxOverride: null,
      camOverride: { x: (BOSS_XMAX - 8) * S.cellSize, y: 15.5 * S.cellSize },
      camZoom: 1,

      // Фаза 1: циклические атаки
      cycle: 1,
      attackOrder: ['swords', 'ricochet_laser', 'bombs_reactor', 'clones'],
      attackCursor: 0,
      activeAttack: null,
      nextAttackAt: now + 1000,
      swords: [],
      lasers: [],
      ricochets: [],
      bombs: [],
      reactor: null,
      clones: [],
      reactorBlastUntil: 0,

      // Переход 1 -> 2
      ramPhase: 'aim', // 'aim' | 'dash' | 'recover'
      ramPhaseAt: now,
      ramPx: { x: 0, y: 0 },
      ramDir: { x: -1, y: 0 },
      ramTrail: [],
      shellShards: [],
      powerBolts: [],
      bossTrail: [],
    };
  }

  function startSnakeBossIntro(now) {
    if (Fn.markEventSeen) Fn.markEventSeen('boss_p1');
    if (S.portalMomentum >= 4) S.enteredBossAtMaxPortal = true;
    if (Fn.unlockAchievement) {
      Fn.unlockAchievement('rival');
      if (S.hasPortalGun) Fn.unlockAchievement('well_well_well');
    }
    S.apples = [];
    S.portals = null;
    S.portalMomentum = 0;
    const b = createSnakeBossState(now);
    S.snakeBoss = b;
    boardFrame.classList.add('cutscene-active');
    phaseBadge.textContent = '🟥⚔️ ЗМЕЯ 2';
    eventTimerBadge.classList.add('hidden');
    window.SnakeAudio.playCutsceneCharge();
    syncBossHUD();
  }

  function startBossPhase1Direct(now, withGoal = 0) {
    if (Fn.markEventSeen) Fn.markEventSeen('boss_p1');
    if (Fn.unlockAchievement) {
      Fn.unlockAchievement('rival');
      if (S.hasPortalGun) Fn.unlockAchievement('well_well_well');
    }
    const b = createSnakeBossState(now);
    S.snakeBoss = b;
    b.subState = 'phase1';
    b.subStartAt = now;
    b.form = 'powered';
    b.powered = true;
    b.hudVisible = true;
    b.wallHoleAlpha = 1;
    b.bossScore = 3;
    b.playerGoalScore = withGoal;
    b.camOverride = null;
    b.camZoom = 1;
    b.playerPxOverride = null;
    b.bossPxOverride = null;
    b.segments = Array.from({ length: 10 }, (_, i) => ({ x: 117 + Math.min(4, i), y: 10 + Math.max(0, i - 4) }));
    b.prevSegments = b.segments.map((s) => ({ ...s }));
    b.dir = { x: -1, y: 0 };
    b.grayApples = [];
    spawnBossGrayApple(b);
    spawnBossGrayApple(b);
    b.nextAttackAt = now + 900;
    boardFrame.classList.remove('cutscene-active');
    syncBossHUD();
    Fn.showEventToast(
      withGoal > 0 ? '💢 Почти 10 очков!' : '🔥 ФАЗА 1: ЗМЕЯ 2',
      'Собери 10 серых яблок, уклоняясь от её атак!',
      '#ff3b30'
    );
  }

  function bfsFreeSpace(sx, sy, blockedSet, maxSteps = 22) {
    const queue = [{ x: sx, y: sy }];
    const visited = new Set([`${sx},${sy}`]);
    let count = 0;
    let qi = 0;
    while (qi < queue.length && count < maxSteps) {
      const cur = queue[qi++];
      count++;
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (!isInBossInterior(nx, ny)) continue;
        const key = `${nx},${ny}`;
        if (visited.has(key) || blockedSet.has(key)) continue;
        visited.add(key);
        queue.push({ x: nx, y: ny });
      }
    }
    return count;
  }

  function chooseBossSnakeDir(segs, curDir, targetCell, b, isClone = false) {
    const head = segs[0];
    const allDirs = [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 },
    ];
    const valid = allDirs.filter((d) => !(d.x === -curDir.x && d.y === -curDir.y));

    const blocked = new Set();
    for (let i = 0; i < segs.length - 1; i++) {
      blocked.add(`${segs[i].x},${segs[i].y}`);
    }
    const pHead = S.snake[0];
    const isSloppyClamp =
      b && b.subState === 'phase2' && b.p2 && (b.p2.cycleStage === 'clamp_window' || b.p2.cycleStage === 'enraged');
    if (!isClone) {
      // В Фазе 2 после победы в мини-игре босс теряет бдительность и перестаёт избегать хвоста игрока!
      if (!isSloppyClamp) {
        S.snake.forEach((s) => blocked.add(`${s.x},${s.y}`));
        if (pHead) {
          blocked.add(`${pHead.x + S.dir.x},${pHead.y + S.dir.y}`);
        }
      } else if (b.p2.cycleStage === 'enraged') {
        // Во время 1.5x до взрыва — избегает только самой головы
        if (pHead) blocked.add(`${pHead.x},${pHead.y}`);
      }
      if (b && b.clones) {
        b.clones.forEach((c) => {
          for (let i = 0; i < c.segments.length - 1; i++) blocked.add(`${c.segments[i].x},${c.segments[i].y}`);
        });
      }
    } else if (isClone && b) {
      for (let i = 0; i < b.segments.length - 1; i++) blocked.add(`${b.segments[i].x},${b.segments[i].y}`);
    }

    const now = getBossNow();
    const bombDanger = new Set();
    if (b && b.bombs) {
      b.bombs.forEach((bm) => {
        if (!bm.exploded && bm.explodeAt - now < 750) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              bombDanger.add(`${bm.x + dx},${bm.y + dy}`);
            }
          }
        }
      });
    }

    let bestDir = valid[0];
    let bestDirScore = -Infinity;

    for (const d of valid) {
      const nx = head.x + d.x;
      const ny = head.y + d.y;
      if (!isInBossInterior(nx, ny)) continue;
      if (blocked.has(`${nx},${ny}`)) continue;

      const space = bfsFreeSpace(nx, ny, blocked, 22);
      let scoreVal = space * 4.5;

      if (space < Math.min(8, segs.length)) {
        scoreVal -= 480;
      }

      if (targetCell) {
        const dist = Math.abs(nx - targetCell.x) + Math.abs(ny - targetCell.y);
        scoreVal -= dist * 6.2;
      }

      if (!isClone && pHead) {
        const distToPlayerHead = Math.abs(nx - pHead.x) + Math.abs(ny - pHead.y);
        if (b && b.subState === 'phase2' && !isSloppyClamp) {
          // В обычной Фазе 2 Змея старается держаться на дистанции 10–15 клеток от игрока!
          scoreVal += Math.min(distToPlayerHead, 15) * 5.2;
          if (distToPlayerHead < 8) scoreVal -= (8 - distToPlayerHead) * 32;
        } else if (!isSloppyClamp) {
          if (distToPlayerHead <= 1) scoreVal -= 220;
          else if (distToPlayerHead === 2) scoreVal -= 45;
          for (let pi = 1; pi < S.snake.length; pi++) {
            if (Math.abs(nx - S.snake[pi].x) + Math.abs(ny - S.snake[pi].y) <= 1) {
              scoreVal -= 35;
              break;
            }
          }
        }
      }

      if (!isClone && b && b.subState === 'phase2' && b.p2) {
        const nowAI = getBossNow();
        const centerDangerous =
          nowAI < b.p2.scorchedUntil || (b.p2.centerBurn && b.p2.centerBurn.phase === 'charge');
        if (centerDangerous) {
          const headInCenter = isBossCenterCell(head.x, head.y);
          if (isBossCenterCell(nx, ny)) {
            if (headInCenter) {
              // Находясь внутри опасного квадрата, стремимся к ближайшему внешнему краю
              const curDistEdge = Math.min(
                head.x - BOSS_CENTER_XMIN,
                BOSS_CENTER_XMAX - head.x,
                head.y - BOSS_CENTER_YMIN,
                BOSS_CENTER_YMAX - head.y
              );
              const nextDistEdge = Math.min(
                nx - BOSS_CENTER_XMIN,
                BOSS_CENTER_XMAX - nx,
                ny - BOSS_CENTER_YMIN,
                BOSS_CENTER_YMAX - ny
              );
              scoreVal += nextDistEdge < curDistEdge ? 140 : -260;
            } else {
              scoreVal -= nowAI < b.p2.scorchedUntil ? 650 : 420;
            }
          } else if (headInCenter) {
            scoreVal += 320;
          }
        }
      }

      if (!isClone && bombDanger.has(`${nx},${ny}`)) {
        scoreVal -= 45;
      }

      // Не жмёмся вплотную к краям арены без причины
      if (nx === BOSS_XMIN || nx === BOSS_XMAX || ny === BOSS_YMIN || ny === BOSS_YMAX) {
        scoreVal -= 4;
      }

      // Минимальный шум чтобы не зацикливаться
      scoreVal += (Math.random() - 0.5) * 1.4;

      if (scoreVal > bestDirScore) {
        bestDirScore = scoreVal;
        bestDir = d;
      }
    }

    if (bestDirScore === -Infinity) {
      // Ищем любой безопасный шаг без игрока и собственных сегментов
      for (const d of valid) {
        const nx = head.x + d.x;
        const ny = head.y + d.y;
        if (isInBossInterior(nx, ny) && !blocked.has(`${nx},${ny}`)) return d;
      }
      // Если босс окружён — избегаем хотя бы игрока
      for (const d of valid) {
        const nx = head.x + d.x;
        const ny = head.y + d.y;
        if (isInBossInterior(nx, ny) && !S.snake.some((s) => s.x === nx && s.y === ny)) return d;
      }
      return null;
    }
    return bestDir;
  }

  function stepGenericBossSnake(segs, prevSegs, curDir, targetCell, growRef, b, isClone = false) {
    const nextDir = chooseBossSnakeDir(segs, curDir, targetCell, b, isClone);
    if (!nextDir) {
      // Окружена игроком: делает аккуратный отскок на свободную клетку с искрами, а не проходит сквозь!
      if (!isClone && b) {
        const escape = findFreeBossCell(b, 4, 2);
        const h = segs[0];
        Fn.spawnRing((h.x + 0.5) * S.cellSize, (h.y + 0.5) * S.cellSize, '#ff3b30', 26);
        window.SnakeAudio.playBossParry();
        prevSegs.length = 0;
        segs.forEach((s) => prevSegs.push({ ...s }));
        segs.unshift({ x: escape.x, y: escape.y });
        segs.pop();
        Fn.spawnRing((escape.x + 0.5) * S.cellSize, (escape.y + 0.5) * S.cellSize, '#ff3b30', 26);
      }
      return curDir;
    }
    const nx = clamp(segs[0].x + nextDir.x, BOSS_XMIN, BOSS_XMAX);
    const ny = clamp(segs[0].y + nextDir.y, BOSS_YMIN, BOSS_YMAX);
    prevSegs.length = 0;
    segs.forEach((s) => prevSegs.push({ ...s }));
    segs.unshift({ x: nx, y: ny });
    if (growRef.count > 0) {
      growRef.count--;
    } else {
      segs.pop();
    }
    return nextDir;
  }

  function getClosestGrayApple(b, fromHead) {
    if (!b.grayApples || b.grayApples.length === 0) return null;
    let best = b.grayApples[0];
    let bestD = Infinity;
    for (const a of b.grayApples) {
      const d = Math.abs(a.x - fromHead.x) + Math.abs(a.y - fromHead.y);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  }

  function moveChainSteeredPx(chain, angleObj, tx, ty, speedPx, dt, spacing, turnRate = 10) {
    if (!chain || chain.length === 0) return { x: 1, y: 0 };
    const head = chain[0];
    const desired = Math.atan2(ty - head.y, tx - head.x);
    let diff = desired - angleObj.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const maxTurn = turnRate * dt;
    angleObj.angle += clamp(diff, -maxTurn, maxTurn);
    const ux = Math.cos(angleObj.angle);
    const uy = Math.sin(angleObj.angle);
    const dist = Math.hypot(tx - head.x, ty - head.y);
    const moveStep = Math.min(dist, speedPx * dt);
    head.x += ux * moveStep;
    head.y += uy * moveStep;
    for (let i = 1; i < chain.length; i++) {
      const prev = chain[i - 1];
      const cur = chain[i];
      const sdx = prev.x - cur.x;
      const sdy = prev.y - cur.y;
      const sd = Math.hypot(sdx, sdy);
      if (sd > spacing && sd > 0.001) {
        const pull = sd - spacing;
        cur.x += (sdx / sd) * pull;
        cur.y += (sdy / sd) * pull;
      }
    }
    return { x: ux, y: uy };
  }

  function startBossRainbowCutscene(now, b) {
    b.subState = 'rainbow_cutscene';
    b.subStartAt = now;
    b.grayApples = [];
    b.interceptingRainbow = false;
    b.rainbowApple = null;
    b.rbBoltFired = false;
    b.rbChaseStarted = false;
    b.rbSurgeStarted = false;
    b.rbEaten = false;
    b.rbEatenAt = 0;

    // Выбираем эффектное открытое место (подальше от углов, чтобы оба к нему красиво ползли)
    const pHead = S.snake[0];
    const bHead = b.segments[0];
    let bestCell = { x: 104, y: 10 };
    let bestAppleScore = -Infinity;
    for (let cy = BOSS_YMIN + 6; cy <= BOSS_YMAX - 6; cy += 2) {
      for (let cx = BOSS_XMIN + 7; cx <= BOSS_XMAX - 7; cx += 2) {
        const dp = Math.hypot(cx - pHead.x, cy - pHead.y);
        const db = Math.hypot(cx - bHead.x, cy - bHead.y);
        if (dp < 6 || db < 6) continue;
        // Лучше, когда яблоко чуть ближе или сравнимо с игроком — создаёт иллюзию, что игрок успеет первым!
        const balanceScore = -Math.abs(dp - db) * 1.4 - Math.abs(cx - 104) * 0.5 - Math.abs(cy - 13) * 0.4;
        if (balanceScore > bestAppleScore) {
          bestAppleScore = balanceScore;
          bestCell = { x: cx, y: cy };
        }
      }
    }
    b.rbTargetPos = bestCell;
    b.rbPlayerChain = S.snake.map((s) => ({ x: (s.x + 0.5) * S.cellSize, y: (s.y + 0.5) * S.cellSize }));
    b.rbBossChain = b.segments.map((s) => ({ x: (s.x + 0.5) * S.cellSize, y: (s.y + 0.5) * S.cellSize }));
    b.rbPlayerAngleObj = { angle: Math.atan2(S.dir.y, S.dir.x) };
    b.rbBossAngleObj = { angle: Math.atan2(b.dir.y, b.dir.x) };
    b.playerPxOverride = b.rbPlayerChain;
    b.bossPxOverride = b.rbBossChain;
    boardFrame.classList.add('cutscene-active');
    window.SnakeAudio.playCutsceneCharge();
    syncBossHUD();
  }

  function triggerBossPowerUp(now, b) {
    b.subState = 'powerup';
    b.subStartAt = now;
    b.rainbowApple = null;
    b.interceptingRainbow = false;
    b.growQueue += 3;
    const bh = b.segments[0];
    const px = (bh.x + 0.5) * S.cellSize;
    const py = (bh.y + 0.5) * S.cellSize;
    b.camOverride = {
      x: clamp(px, BOSS_XMIN * S.cellSize + CANVAS_W / 2, (BOSS_XMAX + 1) * S.cellSize - CANVAS_W / 2),
      y: clamp(py, BOSS_YMIN * S.cellSize + CANVAS_H / 2, (BOSS_YMAX + 1) * S.cellSize - CANVAS_H / 2),
    };
    b.camZoom = 1.18;
    b.powerBolts = [
      Fn.generateLightningBolt(px - 60, BOSS_YMIN * S.cellSize, px, py),
      Fn.generateLightningBolt(px + 65, BOSS_YMIN * S.cellSize, px, py),
    ];
    S.flashColor = '#ff3b30';
    S.flashAlpha = 0.5;
    S.shakeIntensity = Math.max(S.shakeIntensity, 14);
    S.impactFrameUntil = getGameNow() + 125;
    Fn.spawnParticles(px, py, '#ffd60a', 26, 230, 4.5);
    Fn.spawnParticles(px, py, '#ff2a85', 22, 210, 4.2);
    Fn.spawnRing(px, py, '#ffffff', 56);
    window.SnakeAudio.playBossPowerUp();
    syncBossHUD();
    Fn.showEventToast('🌈⚡ РАДУЖНОЕ ЯБЛОКО УКРАДЕНО!', 'Красная Змея поглотила его силу!', '#ff3b30');
  }

  function destroyBossClone(clone, now, reason = 'attack') {
    if (!clone || clone.dead) return;
    clone.dead = true;
    clone.segments.forEach((seg, idx) => {
      if (idx % 2 === 0 || idx === 0) {
        Fn.spawnParticles((seg.x + 0.5) * S.cellSize, (seg.y + 0.5) * S.cellSize, '#ff3b5c', 6, 130, 3);
      }
    });
    const h = clone.segments[0];
    Fn.spawnRing((h.x + 0.5) * S.cellSize, (h.y + 0.5) * S.cellSize, '#ffffff', 28);
    window.SnakeAudio.playBossCloneDeath();
    Fn.triggerHealAction('dodge', now);
    if (reason === 'cut') {
      Fn.showEventToast('✂️ Клон подрезан!', '+комбо к лечению!', '#ff9500');
    }
  }

  function spawnBossPhase1Swords(b, now) {
    const diff = getDifficulty();
    const isUltraEasy = S.settings.difficulty === 'ultra_easy';
    const minWaves = isUltraEasy ? 1 : 2;
    const totalWaves = clamp((isUltraEasy ? 1 : 2) + Math.floor(b.cycle * 0.65) + (S.settings.difficulty === 'hell' ? 2 : S.settings.difficulty === 'pain' ? 1 : 0), minWaves, 6);
    const warnMs = Math.max(460, Math.round(860 / (isUltraEasy ? diff.attackSpeedMult : Math.sqrt(diff.attackSpeedMult))));
    const sides = ['top', 'left', 'bottom', 'right'];
    const pHead = S.snake[0];

    b.activeAttack = {
      kind: 'swords',
      startAt: now,
      wavesSpawned: 0,
      totalWaves,
      waveInterval: Math.max(460, Math.round(780 / diff.attackSpeedMult)),
      nextWaveAt: now + 150,
    };

    b._spawnSwordWave = (waveNow, waveIdx) => {
      const side = sides[(waveIdx + Math.floor(Math.random() * 2)) % 4];
      const horizontal = side === 'left' || side === 'right';
      const minCoord = horizontal ? BOSS_YMIN + 1 : BOSS_XMIN + 1;
      const maxCoord = horizontal ? BOSS_YMAX - 1 : BOSS_XMAX - 1;
      const targetAlign = horizontal ? pHead.y : pHead.x;

      // 2 гарантированных безопасных проёма по 4 клетки
      const gap1 = clamp(targetAlign + (Math.random() < 0.5 ? -4 : 2), minCoord + 2, maxCoord - 5);
      let gap2 = minCoord + 2 + Math.floor(Math.random() * (maxCoord - minCoord - 7));
      if (Math.abs(gap2 - gap1) < 6) {
        gap2 = gap1 > (minCoord + maxCoord) / 2 ? minCoord + 3 : maxCoord - 6;
      }

      const laneStep = S.settings.difficulty === 'hell' || b.cycle >= 3 ? 2 : S.settings.difficulty === 'ultra_easy' ? 4 : 3;
      const startOffset = waveIdx % 2;
      for (let c = minCoord + startOffset; c <= maxCoord; c += laneStep) {
        if ((c >= gap1 && c <= gap1 + 3) || (c >= gap2 && c <= gap2 + 3)) continue;
        const fixedPx = (c + 0.5) * S.cellSize;
        const bx1 = side === 'left' ? BOSS_XMIN * S.cellSize - 24 : side === 'right' ? (BOSS_XMAX + 1) * S.cellSize + 24 : fixedPx;
        const by1 = side === 'top' ? BOSS_YMIN * S.cellSize - 24 : side === 'bottom' ? (BOSS_YMAX + 1) * S.cellSize + 24 : fixedPx;
        const bx2 = side === 'left' ? (BOSS_XMAX + 1) * S.cellSize + 24 : side === 'right' ? BOSS_XMIN * S.cellSize - 24 : fixedPx;
        const by2 = side === 'top' ? (BOSS_YMAX + 1) * S.cellSize + 24 : side === 'bottom' ? BOSS_YMIN * S.cellSize - 24 : fixedPx;
        const ang = Math.atan2(by2 - by1, bx2 - bx1);
        b.swords.push({
          x1: bx1,
          y1: by1,
          x2: bx2,
          y2: by2,
          angle: ang,
          spawnAt: waveNow,
          warnMs,
          travelMs: Math.max(480, Math.round(740 / diff.attackSpeedMult)),
          slashed: false,
          hitPlayer: false,
        });
      }
      window.SnakeAudio.playBossSwordWarn();
    };
  }

  function spawnBossPhase1RicochetAndLasers(b, now) {
    const diff = getDifficulty();
    const bh = b.segments[0];
    const bx = (bh.x + 0.5) * S.cellSize;
    const by = (bh.y + 0.5) * S.cellSize;
    const pHead = S.snake[0];
    const realPx = (pHead.x + 0.5) * S.cellSize;
    const realPy = (pHead.y + 0.5) * S.cellSize;
    const pAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(realPx, realPy, 'random') : { x: realPx, y: realPy };
    const px = pAim.x;
    const py = pAim.y;

    const isUltraEasy = S.settings.difficulty === 'ultra_easy';
    const ricCount = clamp(Math.round((2 + Math.min(2, b.cycle - 1)) * diff.countMult), isUltraEasy ? 1 : 2, 7);
    const orbSpeed = 235 * (isUltraEasy ? diff.attackSpeedMult : Math.sqrt(diff.attackSpeedMult)) + b.cycle * 18;
    const baseAng = Math.atan2(py - by, px - bx);

    for (let i = 0; i < ricCount; i++) {
      const spread = (i - (ricCount - 1) / 2) * 0.55 + (Math.random() - 0.5) * 0.25;
      const a = baseAng + spread;
      b.ricochets.push({
        x: bx,
        y: by,
        vx: Math.cos(a) * orbSpeed,
        vy: Math.sin(a) * orbSpeed,
        radius: S.cellSize * 0.44,
        bounces: 0,
        maxBounces: 4 + Math.min(3, b.cycle),
        trail: [],
        spawnAt: now,
      });
    }
    window.SnakeAudio.playMinosOrbLaunch();

    const laserBursts = S.settings.difficulty === 'ultra_easy' ? 1 : b.cycle >= 2 || S.settings.difficulty === 'hell' || S.settings.difficulty === 'pain' ? 3 : 2;
    b.activeAttack = {
      kind: 'ricochet_laser',
      startAt: now,
      burstsFired: 0,
      totalBursts: laserBursts,
      burstInterval: Math.max(680, Math.round(1050 / Math.sqrt(diff.attackSpeedMult))),
      nextBurstAt: now + 180,
    };
  }

  function fireBossLaserBurst(b, now) {
    const diff = getDifficulty();
    const bh = b.segments[0];
    const bx = (bh.x + 0.5) * S.cellSize;
    const by = (bh.y + 0.5) * S.cellSize;
    const pHead = S.snake[0];
    const realPx = (pHead.x + 0.5) * S.cellSize;
    const realPy = (pHead.y + 0.5) * S.cellSize;
    const pAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(realPx, realPy, 'random') : { x: realPx, y: realPy, hidden: false };
    const px = pAim.hidden ? pAim.x : pAim.x + S.dir.x * S.cellSize * 2.5;
    const py = pAim.hidden ? pAim.y : pAim.y + S.dir.y * S.cellSize * 2.5;
    const aim = Math.atan2(py - by, px - bx);

    const beamCount = S.settings.difficulty === 'hell' || b.cycle >= 3 ? 5 : S.settings.difficulty === 'pain' || b.cycle === 2 ? 4 : S.settings.difficulty === 'ultra_easy' ? 2 : 3;
    const warnMs = Math.max(440, Math.round(760 / Math.sqrt(diff.attackSpeedMult)));
    const fireMs = 280;

    for (let i = 0; i < beamCount; i++) {
      const ang = aim + ((i - Math.floor(beamCount / 2)) * (Math.PI * 2)) / beamCount;
      b.lasers.push({
        x1: bx,
        y1: by,
        x2: bx + Math.cos(ang) * 1100,
        y2: by + Math.sin(ang) * 1100,
        spawnAt: now,
        warnMs,
        fireMs,
        playedFire: false,
      });
    }
    window.SnakeAudio.playLaserCharge();
  }

  function spawnBossPhase1BombsAndReactor(b, now) {
    const diff = getDifficulty();
    const pHead = S.snake[0];
    const rPos = findFreeBossCell(b, 6, 4);
    const reactorDur = Math.max(3600, Math.round(5600 / Math.sqrt(diff.attackSpeedMult)));
    b.reactor = {
      x: rPos.x,
      y: rPos.y,
      spawnedAt: now,
      duration: reactorDur,
      defused: false,
      blastUntil: 0,
    };

    const bombCount = clamp(Math.round((4 + b.cycle) * diff.countMult), S.settings.difficulty === 'ultra_easy' ? 2 : 3, 11);
    const fuseMs = Math.max(1500, Math.round(2300 / Math.sqrt(diff.attackSpeedMult)));
    for (let i = 0; i < bombCount; i++) {
      const pos = findFreeBossCell(b, 3, 2);
      if (Math.abs(pos.x - rPos.x) <= 2 && Math.abs(pos.y - rPos.y) <= 2) continue;
      if (pHead && Math.abs(pos.x - pHead.x) <= 2 && Math.abs(pos.y - pHead.y) <= 2) continue;
      b.bombs.push({
        x: pos.x,
        y: pos.y,
        spawnedAt: now,
        explodeAt: now + fuseMs + (i % 3) * 180,
        exploded: false,
        blastUntil: 0,
      });
    }
    window.SnakeAudio.playTimerTick(false);
    b.activeAttack = {
      kind: 'bombs_reactor',
      startAt: now,
      until: now + reactorDur + 450,
    };
    Fn.showEventToast('☢️ РЕАКТОР И БОМБЫ!', 'Обезвредь реактор и избегай бомб!', '#ffd60a');
  }

  function spawnBossPhase1Clones(b, now) {
    const diff = getDifficulty();
    const cloneCount = clamp(1 + Math.floor((b.cycle - 1) * 0.7) + (S.settings.difficulty === 'hell' ? 2 : S.settings.difficulty === 'pain' || S.settings.difficulty === 'hard' ? 1 : 0), 1, 4);
    const cloneTick = Math.max(82, Math.round(132 / diff.speedMult));

    for (let i = 0; i < cloneCount; i++) {
      const pos = findFreeBossCell(b, 9, 4);
      const d = pos.x > BOSS_XMIN + 20 ? { x: -1, y: 0 } : { x: 1, y: 0 };
      const segs = [];
      for (let s = 0; s < 6; s++) {
        segs.push({
          x: clamp(pos.x - d.x * s, BOSS_XMIN + 1, BOSS_XMAX - 1),
          y: pos.y,
        });
      }
      b.clones.push({
        segments: segs,
        prevSegments: segs.map((sg) => ({ ...sg })),
        dir: d,
        lastMoveAt: now,
        tickMs: cloneTick,
        growQueue: 0,
        spawnedAt: now,
        dead: false,
      });
      Fn.spawnRing((pos.x + 0.5) * S.cellSize, (pos.y + 0.5) * S.cellSize, '#ff3b5c', 32);
    }
    window.SnakeAudio.playBossRoar(false);
    // Во время волны клонов босс также пускает поддержку лазерами, чтобы игрок мог заманивать клонов в атаки!
    b.activeAttack = {
      kind: 'clones',
      startAt: now,
      nextLaserAt: now + 1100,
      lasersLeft: 2,
      until: now + 5200,
    };
    Fn.showEventToast('🐍 КЛОНЫ ЗМЕИ 2!', 'Подрежь их телом или замани в атаки!', '#ff3b5c');
  }

  function startNextPhase1Attack(b, now) {
    const kind = b.attackOrder[b.attackCursor % b.attackOrder.length];
    b.attackCursor++;
    if (b.attackCursor > 0 && b.attackCursor % b.attackOrder.length === 0) {
      b.cycle++;
      syncBossHUD();
    }
    if (kind === 'swords') spawnBossPhase1Swords(b, now);
    else if (kind === 'ricochet_laser') spawnBossPhase1RicochetAndLasers(b, now);
    else if (kind === 'bombs_reactor') spawnBossPhase1BombsAndReactor(b, now);
    else if (kind === 'clones') spawnBossPhase1Clones(b, now);
  }

  function startBossTransition1to2(now, b) {
    b.subState = 'transition1to2';
    b.subStartAt = now;
    b.grayApples = [];
    b.activeAttack = null;
    b.swords = [];
    b.lasers = [];
    b.ricochets = [];
    b.bombs = [];
    b.reactor = null;
    b.clones.forEach((c) => destroyBossClone(c, now, 'phase'));
    b.clones = [];
    b.ramPhase = 'aim';
    b.ramPhaseAt = now;
    const bh = b.segments[0];
    b.ramPx = { x: (bh.x + 0.5) * S.cellSize, y: (bh.y + 0.5) * S.cellSize };
    S.flashColor = '#ff2a55';
    S.flashAlpha = 0.45;
    S.shakeIntensity = Math.max(S.shakeIntensity, 13);
    window.SnakeAudio.playBossRoar(true);
    Fn.tryDropIngredient('red_scale', b.ramPx.x, b.ramPx.y, 1.0);
    syncBossHUD();
    Fn.showEventToast('💢 10/10! ЗМЕЯ 2 В ЯРОСТИ!', 'Она идёт на таран — ПОДРЕЖЬ её своим телом!', '#ff2a85');
  }

  function triggerBossShellCrack(now, b) {
    b.subState = 'shell_crack';
    b.subStartAt = now;
    const hx = b.ramPx.x;
    const hy = b.ramPx.y;
    S.impactFrameUntil = getGameNow() + 145;
    S.flashColor = '#ffffff';
    S.flashAlpha = 0.72;
    S.shakeIntensity = 18;
    window.SnakeAudio.playBossShellCrack();
    Fn.spawnRing(hx, hy, '#ff1e8a', 68);
    Fn.spawnParticles(hx, hy, '#ff3b30', 28, 250, 4.5);
    Fn.spawnParticles(hx, hy, '#ff1e8a', 26, 230, 4.2);

    // Осколки старой оболочки с каждого сегмента змеи
    b.shellShards = [];
    b.segments.forEach((seg) => {
      const sx = (seg.x + 0.5) * S.cellSize;
      const sy = (seg.y + 0.5) * S.cellSize;
      for (let k = 0; k < 3; k++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 85 + Math.random() * 190;
        b.shellShards.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 14,
          size: 4 + Math.random() * 6,
          until: now + 1500,
        });
      }
    });

    b.form = 'crimson';
    b.camOverride = {
      x: clamp(hx, BOSS_XMIN * S.cellSize + CANVAS_W / 2, (BOSS_XMAX + 1) * S.cellSize - CANVAS_W / 2),
      y: clamp(hy, BOSS_YMIN * S.cellSize + CANVAS_H / 2, (BOSS_YMAX + 1) * S.cellSize - CANVAS_H / 2),
    };
    b.camZoom = 1.22;
    Fn.triggerHealAction('boss_hit', now);
    syncBossHUD();
  }

  function spawnBossPhase2Apple(b) {
    const avoidCenter =
      b && b.p2 && (getBossNow() < b.p2.scorchedUntil || (b.p2.centerBurn && b.p2.centerBurn.phase === 'charge'));
    let pos = findFreeBossCell(b, 4, 2);
    if (avoidCenter) {
      for (let attempt = 0; attempt < 12 && isBossCenterCell(pos.x, pos.y); attempt++) {
        pos = findFreeBossCell(b, 3, 1);
      }
    }
    const hasDecoy = b.grayApples.some((a) => a.isDecoy);
    const decoyChance = S.settings.difficulty === 'hell' ? 0.36 : S.settings.difficulty === 'ultra_easy' ? 0.1 : S.settings.difficulty === 'easy' ? 0.16 : 0.24;
    const isDecoy = !hasDecoy && Math.random() < decoyChance;
    b.grayApples.push({ x: pos.x, y: pos.y, spawnedAt: getBossNow(), isDecoy, burning: false });
  }

  function spawnPhase2MysteryOrb(now, b) {
    if (!b.p2) return;
    const pos = findFreeBossCell(b, 8, 5);
    const speed = 155 * Math.sqrt(getDifficulty().speedMult);
    const ang = Math.random() * Math.PI * 2;
    b.p2.mysteryOrb = {
      x: (pos.x + 0.5) * S.cellSize,
      y: (pos.y + 0.5) * S.cellSize,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      radius: S.cellSize * 0.72,
      trail: [],
    };
    Fn.spawnRing((pos.x + 0.5) * S.cellSize, (pos.y + 0.5) * S.cellSize, '#ffffff', 42);
    window.SnakeAudio.playMysteryOrbOpen();
  }

  function createBossPhase2State(now) {
    const diff = getDifficulty();
    return {
      miniWon: false,
      cycleStage: 'normal', // 'normal' | 'enraged' | 'mega_charge' | 'clamp_window'
      cycleStartAt: now,
      nextOrbAt: now + 1500,
      mysteryOrb: null,
      megaChargeAt: 0,
      megaChargeVisual: null,
      clampUntil: 0,
      cycleFailDeadline: now + 22000,

      lightningWaves: [],
      meteors: [],
      hotZones: [],
      nextStormMeteorAt: now + Math.max(700, Math.round(1300 / diff.attackSpeedMult)),
      stormToggle: false,

      centerBurn: null,
      nextCenterBurnAt: now + 7000,
      scorchedUntil: 0,

      eyeBeams: [],
      burnedEmbers: [],
      selfBlasts: [],
      orbitals: [],
      nextOrbitalSelfAt: now + 4200,

      wallThrows: [],
      nextWallThrowAt: now + 5600,
      knockback: null,

      punishLasers: [],
      lastPunishAt: 0,
    };
  }

  function startBossPhase2(now, b) {
    if (Fn.recordStageClear) Fn.recordStageClear('boss_p1');
    if (Fn.markEventSeen) Fn.markEventSeen('boss_p2');
    b.subState = 'phase2';
    b.subStartAt = now;
    b.form = 'crimson';
    b.hearts = 3;
    b.grayApples = [];
    b.p2 = createBossPhase2State(now);
    spawnBossPhase2Apple(b);
    spawnBossPhase2Apple(b);
    spawnBossPhase2Apple(b);
    b.lastMoveAt = now;
    S.lastTickTime = getGameNow();
    syncBossHUD();
    Fn.showEventToast('💎 ФАЗА 2: МАЛИНОВАЯ!', 'Лови шар «?», уклоняйся от телекинеза и жги ловушки!', '#ff1e8a');
  }

  function startBossPhase2Direct(now) {
    const b = createSnakeBossState(now);
    S.snakeBoss = b;
    b.form = 'crimson';
    b.powered = true;
    b.hudVisible = true;
    b.wallBreakTriggered = true;
    b.bossScore = 6;
    b.camOverride = null;
    b.camZoom = 1;
    b.playerPxOverride = null;
    b.bossPxOverride = null;
    b.segments = Array.from({ length: 11 }, (_, i) => ({ x: 115 + Math.min(4, i), y: 10 + Math.max(0, i - 4) }));
    b.prevSegments = b.segments.map((s) => ({ ...s }));
    b.dir = { x: -1, y: 0 };
    boardFrame.classList.remove('cutscene-active');
    startBossPhase2(now, b);
  }

  function triggerBossPunishLaser(now, b, reason) {
    if (!b.p2 || now - b.p2.lastPunishAt < 900) return;
    b.p2.lastPunishAt = now;
    const bh = b.segments[0];
    const pHead = S.snake[0];
    b.p2.punishLasers.push({
      x1: (bh.x + 0.5) * S.cellSize,
      y1: (bh.y + 0.5) * S.cellSize,
      x2: (pHead.x + 0.5) * S.cellSize,
      y2: (pHead.y + 0.5) * S.cellSize,
      spawnAt: now,
      until: now + 380,
    });
    window.SnakeAudio.playLaserBeam();
    S.shakeIntensity = Math.max(S.shakeIntensity, 12);
    Fn.damagePlayer(now, 1);
    Fn.applyPlayerBurn(now, 10000);
    if (reason) Fn.showEventToast('🔫 НАКАЗАНИЕ ЛАЗЕРОМ!', reason, '#ff3b30');
  }

  function triggerBossPhase2ClampHit(now, b) {
    if (!b.p2 || b.subState !== 'phase2') return;
    const bh = b.segments[0];
    const hx = (bh.x + 0.5) * S.cellSize;
    const hy = (bh.y + 0.5) * S.cellSize;

    b.hearts = Math.max(1, b.hearts - 1);
    S.impactFrameUntil = getGameNow() + 160;
    S.flashColor = '#ff1e8a';
    S.flashAlpha = 0.68;
    S.shakeIntensity = 20;
    Fn.spawnRing(hx, hy, '#ffffff', 72);
    Fn.spawnRing(hx, hy, '#ff1e8a', 52);
    Fn.spawnParticles(hx, hy, '#ff1e8a', 28, 250, 4.5);
    Fn.spawnParticles(hx, hy, '#ffd60a', 20, 210, 4);
    window.SnakeAudio.playBossShellCrack();
    Fn.triggerHealAction('boss_hit', now);

    // Отбрасываем босса в дальний угол от игрока
    const pHead = S.snake[0];
    const farX = pHead.x > 104 ? BOSS_XMIN + 4 : BOSS_XMAX - 8;
    const farY = pHead.y > 15 ? BOSS_YMIN + 4 : BOSS_YMAX - 6;
    b.segments = b.segments.map((_, idx) => ({
      x: clamp(farX + Math.min(4, idx), BOSS_XMIN + 1, BOSS_XMAX - 1),
      y: clamp(farY + Math.max(0, idx - 4), BOSS_YMIN + 1, BOSS_YMAX - 1),
    }));
    b.prevSegments = b.segments.map((s) => ({ ...s }));
    b.dir = { x: pHead.x > 104 ? 1 : -1, y: 0 };

    if (b.hearts <= 1) {
      startBossStage31(now, b);
      return;
    }

    // Второй цикл до 1 ХП
    b.p2.miniWon = false;
    b.p2.cycleStage = 'normal';
    b.p2.cycleStartAt = now;
    b.p2.megaChargeAt = 0;
    b.p2.megaChargeVisual = null;
    b.p2.clampUntil = 0;
    b.p2.nextOrbAt = now + 2200;
    b.p2.cycleFailDeadline = now + 24000;
    syncBossHUD();
    Fn.showEventToast('💥 ТОЧНЫЙ ЗАЖИМ! (-1 ❤️ боссу)', 'Осталось ещё 1 попадание до 1 ХП!', '#ff1e8a');
  }

  function spawnD20OrbitalBarrage(wNow, p2) {
    const diff = getDifficulty();
    const colsN = diff.id === 'pain' || diff.id === 'hell' ? 6 : diff.id === 'ultra_easy' || diff.id === 'easy' ? 4 : 5;
    const rowsN = diff.id === 'ultra_easy' || diff.id === 'easy' ? 3 : 4;
    const warnMs = clamp(Math.round(diff.stormWarnMs * 1.05 + 180), 660, 1080);
    const stepMs = clamp(Math.round(230 / Math.sqrt(diff.attackSpeedMult)), 145, 290);
    const radiusScale = clamp(1.0 + diff.countMult * 0.22, 1.0, 1.38);
    const beamScale = radiusScale * 1.15;

    // Змейковый проход по всей арене слева-направо / справа-налево
    const pts = [];
    for (let r = 0; r < rowsN; r++) {
      const ty = Math.round(lerp(BOSS_YMIN + 4, BOSS_YMAX - 4, (r + 0.5) / rowsN));
      const leftToRight = r % 2 === 0;
      for (let ci = 0; ci < colsN; ci++) {
        const c = leftToRight ? ci : colsN - 1 - ci;
        const tx = Math.round(lerp(BOSS_XMIN + 4, BOSS_XMAX - 4, (c + 0.5) / colsN));
        pts.push({ tx, ty });
      }
    }

    pts.forEach((pt, idx) => {
      p2.orbitals.push({
        tx: clamp(pt.tx + Math.floor((Math.random() - 0.5) * 2), BOSS_XMIN + 3, BOSS_XMAX - 3),
        ty: clamp(pt.ty + Math.floor((Math.random() - 0.5) * 2), BOSS_YMIN + 3, BOSS_YMAX - 3),
        skyY: BOSS_YMIN * S.cellSize - 90,
        startTime: wNow + idx * stepMs,
        warnMs,
        fired: false,
        fireUntil: 0,
        radiusScale,
        beamScale,
        blastDur: 440,
        isD20Barrage: true,
      });
    });

    const totalMs = pts.length * stepMs + warnMs;
    if (p2.nextOrbitalSelfAt !== undefined) {
      p2.nextOrbitalSelfAt = Math.max(p2.nextOrbitalSelfAt, wNow + totalMs + 600);
    }
    if (p2.nextCenterBurnAt !== undefined) {
      p2.nextCenterBurnAt = Math.max(p2.nextCenterBurnAt, wNow + totalMs + 1500);
    }
    window.SnakeAudio.playBossRoar(true);
    window.SnakeAudio.playLaserCharge();
    Fn.showEventToast('💀 НАТ-1 НА КУБЕ D20!', 'Орбитальные пушки накрывают всю карту по очереди!', '#ff2a55');
  }

  function getBossArenaBounds(b) {
    if (b && (b.subState === 'phase3_3' || b.subState === 'phase3_3_wait' || b.subState === 'phase3_dissolve')) {
      return { xMin: FINAL_XMIN, xMax: FINAL_XMAX, yMin: FINAL_YMIN, yMax: FINAL_YMAX };
    }
    return { xMin: BOSS_XMIN, xMax: BOSS_XMAX, yMin: BOSS_YMIN, yMax: BOSS_YMAX };
  }

  function updateBossOrbitalsList(orbitals, now, hx, hy, onHitPlayer) {
    orbitals.forEach((o) => {
      if (now < o.startTime) return;
      if (!o.fired && now - o.startTime >= o.warnMs) {
        o.fired = true;
        o.fireUntil = now + (o.blastDur || 480);
        const ox = o.px !== undefined ? o.px : (o.tx + 0.5) * S.cellSize;
        const oy = o.py !== undefined ? o.py : (o.ty + 0.5) * S.cellSize;
        const sc = o.radiusScale || 1;
        Fn.spawnParticles(ox, oy, '#ff9500', 22, 220, 4.2);
        Fn.spawnRing(ox, oy, '#ffd60a', S.cellSize * 2.8 * sc);
        S.shakeIntensity = Math.max(S.shakeIntensity, 10);
        window.SnakeAudio.playMeteorImpact();
        window.SnakeAudio.playLaserBeam();
        if (Math.hypot(hx - ox, hy - oy) <= S.cellSize * 2.55 * sc) {
          onHitPlayer(ox, oy);
        }
      }
    });
    return orbitals.filter((o) => !o.fired || now < o.fireUntil);
  }

  function clearPhase3Hazards(b, p3) {
    if (b) {
      b.swords = [];
      b.lasers = [];
      b.ricochets = [];
    }
    if (!p3) return;
    p3.boneFence = [];
    p3.blasters = [];
    p3.bones = [];
    p3.knives = [];
    p3.meteors = [];
    p3.hotZones = [];
    p3.orbitals = [];
    p3.lightningWaves = [];
    p3.fireStrips = [];
    p3.hailDrops = [];
    p3.mines = [];
    p3.judgements = [];
    p3.knightSlashes = [];
    p3.knightStars = [];
    p3.flameCones = [];
    p3.voidZones = [];
    p3.eyeSweeps = [];
    p3.snipers = [];
    p3.midasCells = [];
    p3.tetrisBlocks = [];
    p3.glitchStrips = [];
    p3.virusWorms = [];
    p3.blackHoles = [];
    p3.rifts = [];
    p3.floweyRings = [];
    p3.pvzZombies = [];
    p3.jcCuts = [];
    p3.jcShards = [];
    p3.shockwaves = [];
    p3.shadowClones = [];
  }

  function updateBossCommonProjectiles(b, now, dt, hx, hy) {
    // Обновление мечей
    b.swords.forEach((s) => {
      const el = now - s.spawnAt;
      if (el >= s.warnMs && !s.slashed) {
        s.slashed = true;
        window.SnakeAudio.playBossSwordSlash();
      }
      if (s.slashed && el < s.warnMs + s.travelMs) {
        const st = clamp((el - s.warnMs) / s.travelMs, 0, 1);
        const sx = lerp(s.x1, s.x2, st);
        const sy = lerp(s.y1, s.y2, st);
        if (!s.hitPlayer && Math.hypot(hx - sx, hy - sy) <= S.cellSize * 0.72) {
          s.hitPlayer = true;
          Fn.damagePlayer(now, 1, { parryable: true });
        }
      }
    });
    if (!S.snakeBoss || S.state !== 'playing') return;
    b.swords = b.swords.filter((s) => now - s.spawnAt < s.warnMs + s.travelMs);

    // Обновление лазеров (с поддержкой обманного доворота на сложности АД)
    b.lasers.forEach((l) => {
      const el = now - l.spawnAt;
      if (el < 0) return;
      if (l.feintSwitchAt && !l.feinted && now >= l.feintSwitchAt && el < l.warnMs) {
        l.feinted = true;
        const lead = l.feintLeadCells !== undefined ? l.feintLeadCells : 2.5;
        const fAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'random') : { x: hx, y: hy, hidden: false };
        const tx = fAim.hidden ? fAim.x : fAim.x + S.dir.x * S.cellSize * lead;
        const ty = fAim.hidden ? fAim.y : fAim.y + S.dir.y * S.cellSize * lead;
        const ang = Math.atan2(ty - l.y1, tx - l.x1) + (l.feintOffset || 0);
        l.x2 = l.x1 + Math.cos(ang) * 1250;
        l.y2 = l.y1 + Math.sin(ang) * 1250;
        Fn.spawnRing(l.x1, l.y1, '#ffd60a', S.cellSize * 1.1);
        if (window.SnakeAudio.playSniperLock) window.SnakeAudio.playSniperLock();
      }
      if (el >= l.warnMs && !l.playedFire) {
        l.playedFire = true;
        window.SnakeAudio.playLaserBeam();
        S.shakeIntensity = Math.max(S.shakeIntensity, 5);
      }
      if (el >= l.warnMs && el < l.warnMs + l.fireMs) {
        if (distToSegment(hx, hy, l.x1, l.y1, l.x2, l.y2) <= S.cellSize * 0.56) {
          Fn.damagePlayer(now, 1, { parryable: true });
        }
      }
    });
    if (!S.snakeBoss || S.state !== 'playing') return;
    b.lasers = b.lasers.filter((l) => now - l.spawnAt < l.warnMs + l.fireMs);

    // Обновление красных рикошетов (на текущей активной арене — BOSS или игровая зона Финала)
    const ab =
      b.subState === 'phase3_3' && b.p3
        ? (() => {
            const pb = getPhase3PlayableBounds(b.p3);
            return { xMin: pb.xL, xMax: pb.xR, yMin: pb.yT, yMax: pb.yB };
          })()
        : getBossArenaBounds(b);
    const xMinPx = ab.xMin * S.cellSize + S.cellSize * 0.45;
    const xMaxPx = (ab.xMax + 1) * S.cellSize - S.cellSize * 0.45;
    const yMinPx = ab.yMin * S.cellSize + S.cellSize * 0.45;
    const yMaxPx = (ab.yMax + 1) * S.cellSize - S.cellSize * 0.45;
    b.ricochets.forEach((r) => {
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 8) r.trail.shift();
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      let bounced = false;
      if (r.x <= xMinPx) {
        r.x = xMinPx;
        r.vx = Math.abs(r.vx);
        bounced = true;
      } else if (r.x >= xMaxPx) {
        r.x = xMaxPx;
        r.vx = -Math.abs(r.vx);
        bounced = true;
      }
      if (r.y <= yMinPx) {
        r.y = yMinPx;
        r.vy = Math.abs(r.vy);
        bounced = true;
      } else if (r.y >= yMaxPx) {
        r.y = yMaxPx;
        r.vy = -Math.abs(r.vy);
        bounced = true;
      }
      if (bounced) {
        r.bounces++;
        window.SnakeAudio.playPinballBounce();
        Fn.spawnParticles(r.x, r.y, '#ff3b30', 5, 95, 2.5);
      }
      if (Math.hypot(hx - r.x, hy - r.y) <= r.radius + S.cellSize * 0.4) {
        Fn.damagePlayer(now, 1);
      }
    });
    if (!S.snakeBoss || S.state !== 'playing') return;
    b.ricochets = b.ricochets.filter((r) => r.bounces < r.maxBounces);
  }

  function spawnPhase3BulletHellWave(now, b, p3, pHead) {
    const diff = getDifficulty();
    const diffId = S.settings.difficulty;
    if (!p3.patternDeck || p3.patternDeck.length === 0) {
      const fresh = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
      for (let i = fresh.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
      }
      if (p3.lastWaveKind !== undefined && fresh[fresh.length - 1] === p3.lastWaveKind && fresh.length > 1) {
        [fresh[0], fresh[fresh.length - 1]] = [fresh[fresh.length - 1], fresh[0]];
      }
      p3.patternDeck = fresh;
    }
    const kind = p3.patternDeck.pop();
    p3.lastWaveKind = kind;
    p3.waveIndex++;
    const pb = getPhase3PlayableBounds(p3);
    const xL = pb.xL;
    const xR = pb.xR;
    const yT = pb.yT;
    const yB = pb.yB;
    const px = (pHead.x + 0.5) * S.cellSize;
    const py = (pHead.y + 0.5) * S.cellSize;
    const bx = b.segments[0] ? (b.segments[0].x + 0.5) * S.cellSize : (FINAL_XMAX - 3) * S.cellSize;
    const by = b.segments[0] ? (b.segments[0].y + 0.5) * S.cellSize : 15 * S.cellSize;
    const pt = getPhase3DiffTuning();
    const tier = p3.escalationTier || 0;
    const speedScale = Math.min(pt.speedCap, pt.speedBase + tier * pt.speedStep);
    const cntScale = Math.min(pt.waveCountCap, pt.countScaleBase + tier * pt.countScaleStep);
    const warnMult = pt.warnMult || 1.0;
    const isUltraEasy = pt.comboLevel === 0;
    const isEasyPlus = pt.comboLevel >= 1;
    const isNormalPlus = pt.comboLevel >= 2;
    const isHardPlus = pt.comboLevel >= 3;
    const isPainPlus = pt.comboLevel >= 4;
    const isHell = pt.comboLevel >= 5;
    const calcWarn = (baseMs, floorMs = 360) =>
      Math.max(floorMs, Math.round((baseMs * warnMult) / Math.max(0.85, 1 + (speedScale - 1) * 0.45)));
    const leadStep = isHell ? 3 : isHardPlus ? 2 : isNormalPlus ? 1 : 0;
    const perpX = -S.dir.y;
    const perpY = S.dir.x;
    const ricCap = isHell ? 6 : 5;

    if (kind === 0) {
      // 1) Минос Прайм: "JUDGEMENT!" + лазеры (на Аду: ловит оба поворота + доворот лазеров!)
      const jCount = isUltraEasy ? 1 : isHell ? 4 : isHardPlus ? 3 : isNormalPlus ? 2 : 1;
      const jWarnMs = calcWarn(760, 420);
      for (let i = 0; i < jCount; i++) {
        let tx;
        let ty;
        if (i === 0) {
          tx = clamp(pHead.x + S.dir.x * leadStep, xL + 2, xR - 2);
          ty = clamp(pHead.y + S.dir.y * leadStep, yT + 2, yB - 2);
        } else if (isHell && (i === 1 || i === 2)) {
          // Закрывает боковые отвороты вокруг точки упреждения
          const sideSign = i === 1 ? 1 : -1;
          tx = clamp(pHead.x + S.dir.x * 2 + perpX * 3 * sideSign, xL + 2, xR - 2);
          ty = clamp(pHead.y + S.dir.y * 2 + perpY * 3 * sideSign, yT + 2, yB - 2);
        } else {
          tx = clamp(xL + 2 + Math.floor(Math.random() * Math.max(4, xR - xL - 4)), xL + 2, xR - 2);
          ty = clamp(yT + 2 + Math.floor(Math.random() * Math.max(4, yB - yT - 4)), yT + 2, yB - 2);
        }
        p3.judgements.push({
          cx: (tx + 0.5) * S.cellSize,
          cy: (ty + 0.5) * S.cellSize,
          startTime: now + i * (isHell ? 110 : 160),
          warnMs: jWarnMs,
          radius: S.cellSize * (isUltraEasy ? 2.15 : 2.55),
          boomed: false,
        });
      }
      const laserHalfSpan = isUltraEasy ? -1 : isNormalPlus ? 1 : 0; // на ЛЕГКО 1 луч, на УЛЬТРА 0, на НОРМ+ веер
      if (laserHalfSpan >= 0) {
        const lWarnMs = isHell ? 740 : calcWarn(720, 420);
        for (let k = -laserHalfSpan; k <= laserHalfSpan; k++) {
          const initAng = Math.atan2(py - by, px - bx) + (isHell ? k * 0.42 : k * 0.25);
          b.lasers.push({
            x1: bx,
            y1: by,
            x2: bx + Math.cos(initAng) * 1250,
            y2: by + Math.sin(initAng) * 1250,
            spawnAt: now + 80,
            warnMs: lWarnMs,
            fireMs: isUltraEasy ? 200 : 260,
            playedFire: false,
            feintSwitchAt: isHell ? now + 330 : 0,
            feintLeadCells: 2.5,
            feintOffset: k * 0.22,
          });
        }
        if (isHell) {
          // Дополнительный 4-й луч прямо в спину/зазор
          const extraAng = Math.atan2(py - by, px - bx) - 0.14;
          b.lasers.push({
            x1: bx,
            y1: by,
            x2: bx + Math.cos(extraAng) * 1250,
            y2: by + Math.sin(extraAng) * 1250,
            spawnAt: now + 80,
            warnMs: lWarnMs,
            fireMs: 260,
            playedFire: false,
            feintSwitchAt: now + 350,
            feintLeadCells: 3.5,
            feintOffset: 0.12,
          });
        }
      }
      window.SnakeAudio.playMinosJudgementCharge();
    } else if (kind === 1) {
      // 2) Рокочущий Рыцарь: разрезы + мечи-звёзды (на Аду: узкий коридор + самонаводящаяся звезда!)
      const sCount = isUltraEasy ? 2 : clamp(Math.round(3.5 * cntScale), 2, 6);
      const warnMs = calcWarn(680, 390);
      for (let i = 0; i < sCount; i++) {
        let cx = i === 0
          ? clamp(px + (Math.random() - 0.5) * S.cellSize * 3, (xL + 2) * S.cellSize, (xR - 2) * S.cellSize)
          : (xL + 2 + Math.random() * Math.max(4, xR - xL - 4)) * S.cellSize;
        let cy = i === 0
          ? clamp(py + (Math.random() - 0.5) * S.cellSize * 3, (yT + 2) * S.cellSize, (yB - 2) * S.cellSize)
          : (yT + 2 + Math.random() * Math.max(4, yB - yT - 4)) * S.cellSize;
        const ang = (Math.PI * i) / sCount + (Math.random() - 0.5) * 0.28;
        if (isUltraEasy && Math.hypot(px - cx, py - cy) < S.cellSize * 1.4) {
          cx += -Math.sin(ang) * S.cellSize * 1.6;
          cy += Math.cos(ang) * S.cellSize * 1.6;
        }
        p3.knightSlashes.push({
          x1: cx - Math.cos(ang) * 650,
          y1: cy - Math.sin(ang) * 650,
          x2: cx + Math.cos(ang) * 650,
          y2: cy + Math.sin(ang) * 650,
          startTime: now + i * (isUltraEasy ? 140 : 75),
          warnMs,
          cutMs: 220,
          slashed: false,
        });
      }
      const starCnt = isUltraEasy ? 2 : isHell ? 8 : clamp(Math.round(5.5 * cntScale), 3, 9);
      for (let i = 0; i < starCnt; i++) {
        const fromTopBottom = i % 3 !== 0;
        const sx = fromTopBottom
          ? (xL + 1 + Math.random() * Math.max(4, xR - xL - 2)) * S.cellSize
          : (xR - 0.5) * S.cellSize;
        const sy = fromTopBottom
          ? (i % 2 === 0 ? yT - 0.5 : yB + 0.5) * S.cellSize
          : (yT + 1 + Math.random() * Math.max(4, yB - yT - 2)) * S.cellSize;
        const aimSpread = isUltraEasy ? 0.85 : isHell ? 0.38 : 0.55;
        const aimAng = Math.atan2(py - sy, px - sx) + (Math.random() - 0.5) * aimSpread;
        const spd = (185 + Math.random() * 65) * speedScale;
        p3.knightStars.push({
          x: sx,
          y: sy,
          vx: Math.cos(aimAng) * spd,
          vy: Math.sin(aimAng) * spd,
          size: S.cellSize * 0.72,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() < 0.5 ? 1 : -1) * 5,
          crimson: i % 2 === 1,
          bornAt: now,
          homingTurnAt: isHell && i < 2 ? now + 520 : 0,
        });
      }
      window.SnakeAudio.playBossSwordWarn();
    } else if (kind === 2) {
      // 3) Санс: Гастер-Бластеры + стена костей (на Аду: бластеры с финтом + ножницы из 2 стен костей!)
      const bCount = isUltraEasy ? 1 : clamp(Math.round(3 * cntScale), 2, 5);
      const chargeDur = isHell ? 760 : calcWarn(700, 420);
      for (let i = 0; i < bCount; i++) {
        const edge = i % 4;
        const gbx =
          edge === 0 ? (xL - 1) * S.cellSize :
          edge === 1 ? (xR + 1) * S.cellSize :
          (xL + 2 + Math.random() * Math.max(4, xR - xL - 4)) * S.cellSize;
        const gby =
          edge === 2 ? (yT - 1) * S.cellSize :
          edge === 3 ? (yB + 2) * S.cellSize :
          (yT + 2 + Math.random() * Math.max(4, yB - yT - 4)) * S.cellSize;
        const useLead = isHardPlus && i % 2 === 1;
        const fakeOffset = isHell && i < 2 ? (i % 2 === 0 ? 0.36 : -0.36) : 0;
        const gbAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(px, py, 'random') : { x: px, y: py, hidden: false };
        const leadX = gbAim.hidden ? gbAim.x : gbAim.x + S.dir.x * S.cellSize * (useLead ? 2.5 : 0);
        const leadY = gbAim.hidden ? gbAim.y : gbAim.y + S.dir.y * S.cellSize * (useLead ? 2.5 : 0);
        p3.blasters.push({
          x: gbx,
          y: gby,
          angle: Math.atan2(leadY - gby, leadX - gbx) + fakeOffset,
          spawnedAt: now + i * 130,
          chargeDuration: chargeDur,
          beamDuration: isUltraEasy ? 240 : 320,
          fired: false,
          feintSwitchAt: isHell && i < 2 ? now + i * 130 + Math.round(chargeDur * 0.5) : 0,
          feintLeadCells: 2.8,
          feintOffset: 0,
        });
      }
      const horiz = Math.random() < 0.5;
      const bSpeed = (isUltraEasy ? 175 : 220) * speedScale;
      const gapHalf = isUltraEasy ? 3.5 : isEasyPlus && !isNormalPlus ? 3.0 : isPainPlus ? 2.0 : 2.3;
      const gapCenter = horiz ? yT + 4 + Math.random() * Math.max(2, yB - yT - 8) : xL + 4 + Math.random() * Math.max(2, xR - xL - 8);
      p3.bones.push({
        horizontal: horiz,
        x: horiz ? xL * S.cellSize - 14 : xL * S.cellSize,
        y: horiz ? yT * S.cellSize : yT * S.cellSize - 14,
        vx: horiz ? bSpeed : 0,
        vy: horiz ? 0 : bSpeed,
        gapMin: (gapCenter - gapHalf) * S.cellSize,
        gapMax: (gapCenter + gapHalf) * S.cellSize,
        xMinPx: xL * S.cellSize,
        xMaxPx: (xR + 1) * S.cellSize,
        yMinPx: yT * S.cellSize,
        yMaxPx: (yB + 1) * S.cellSize,
        startAt: now,
      });
      if (isPainPlus) {
        // Вторая перпендикулярная стена костей ("ножницы")
        const horiz2 = !horiz;
        const gapCenter2 = horiz2 ? yT + 4 + Math.random() * Math.max(2, yB - yT - 8) : xL + 4 + Math.random() * Math.max(2, xR - xL - 8);
        p3.bones.push({
          horizontal: horiz2,
          x: horiz2 ? xL * S.cellSize - 14 : xL * S.cellSize,
          y: horiz2 ? yT * S.cellSize : yT * S.cellSize - 14,
          vx: horiz2 ? bSpeed * 0.92 : 0,
          vy: horiz2 ? 0 : bSpeed * 0.92,
          gapMin: (gapCenter2 - gapHalf) * S.cellSize,
          gapMax: (gapCenter2 + gapHalf) * S.cellSize,
          xMinPx: xL * S.cellSize,
          xMaxPx: (xR + 1) * S.cellSize,
          yMinPx: yT * S.cellSize,
          yMaxPx: (yB + 1) * S.cellSize,
          startAt: now + (isHell ? 480 : 620),
        });
      }
      window.SnakeAudio.playGasterCharge();
    } else if (kind === 3) {
      // 4) Дио ZA WARUDO: кольцо ножей (на Аду: Бетоноукладчик + ножи перехватывают выход из кольца!)
      const kCount = isUltraEasy ? 4 : clamp(Math.round(7 * cntScale), 5, 11);
      const centerX = clamp(px, (xL + 2) * S.cellSize, (xR - 2) * S.cellSize);
      const centerY = clamp(py, (yT + 2) * S.cellSize, (yB - 2) * S.cellSize);
      const gapAng = Math.atan2(((yT + yB) * 0.5 + 0.5) * S.cellSize - centerY, ((xL + xR) * 0.5 + 0.5) * S.cellSize - centerX);
      const gapWidth = isUltraEasy ? 0.95 : !isNormalPlus ? 0.78 : isPainPlus ? 0.44 : 0.52;
      const ringDist = isUltraEasy ? 205 : 185;
      const kWarnMs = calcWarn(540, 340);
      for (let i = 0; i < kCount; i++) {
        const angFromPlayer = (Math.PI * 2 * i) / kCount;
        const diffGap = Math.abs(Math.atan2(Math.sin(angFromPlayer - gapAng), Math.cos(angFromPlayer - gapAng)));
        if (diffGap < gapWidth) continue;
        const kx = clamp(centerX + Math.cos(angFromPlayer) * ringDist, (xL + 0.5) * S.cellSize, (xR + 0.5) * S.cellSize);
        const ky = clamp(centerY + Math.sin(angFromPlayer) * ringDist, (yT + 0.5) * S.cellSize, (yB + 0.5) * S.cellSize);
        const isRoller = !isHell && isNormalPlus && i === 0 && (isPainPlus || (isHardPlus ? Math.random() < 0.75 : Math.random() < 0.4));
        const spd = (isRoller ? 270 : 480) * speedScale;
        const aim = Math.atan2(centerY - ky, centerX - kx);
        p3.knives.push({
          x: kx,
          y: ky,
          vx: Math.cos(aim) * spd,
          vy: Math.sin(aim) * spd,
          angle: aim,
          spawnedAt: now,
          warnMs: kWarnMs,
          isRoller,
          bouncesLeft: isRoller ? 3 : 0,
        });
      }
      if (isHell) {
        // Каверзный Роллер-перехватчик прямо по вектору побега из кольца + 2 ножа вдогонку!
        const trapX = clamp(centerX + Math.cos(gapAng) * 210, (xL + 1) * S.cellSize, (xR - 1) * S.cellSize);
        const trapY = clamp(centerY + Math.sin(gapAng) * 210, (yT + 1) * S.cellSize, (yB - 1) * S.cellSize);
        const trapAim = Math.atan2(centerY - trapY, centerX - trapX);
        const rollerSpd = 295 * speedScale;
        p3.knives.push({
          x: trapX,
          y: trapY,
          vx: Math.cos(trapAim) * rollerSpd,
          vy: Math.sin(trapAim) * rollerSpd,
          angle: trapAim,
          spawnedAt: now,
          warnMs: kWarnMs + 220,
          isRoller: true,
          bouncesLeft: 3,
        });
        for (const sideAng of [-0.28, 0.28]) {
          const a2 = gapAng + sideAng;
          const kx2 = clamp(centerX + Math.cos(a2) * 195, (xL + 0.5) * S.cellSize, (xR + 0.5) * S.cellSize);
          const ky2 = clamp(centerY + Math.sin(a2) * 195, (yT + 0.5) * S.cellSize, (yB + 0.5) * S.cellSize);
          const aim2 = Math.atan2(centerY - ky2, centerX - kx2);
          p3.knives.push({
            x: kx2,
            y: ky2,
            vx: Math.cos(aim2) * 510 * speedScale,
            vy: Math.sin(aim2) * 510 * speedScale,
            angle: aim2,
            spawnedAt: now,
            warnMs: kWarnMs + 260,
            isRoller: false,
            bouncesLeft: 0,
          });
        }
      }
      window.SnakeAudio.playKnifeSpawn();
    } else if (kind === 4) {
      // 5) Огненные линии + Орбиталки (на Аду: 2-я волна поперёк на свободные зоны!)
      const fCount = isUltraEasy ? 1 : clamp(Math.round(3 * cntScale), 2, 5);
      const horiz = Math.random() < 0.5;
      const used = new Set();
      const playerLine = horiz ? clamp(pHead.y, yT, yB) : clamp(pHead.x, xL, xR);
      const fWarnMs = calcWarn(720, 420);
      for (let i = 0; i < fCount; i++) {
        let cellCoord =
          i === 0
            ? playerLine
            : horiz
            ? yT + 1 + Math.floor(Math.random() * Math.max(3, yB - yT - 1))
            : xL + 1 + Math.floor(Math.random() * Math.max(3, xR - xL - 1));
        while (used.has(cellCoord)) cellCoord = horiz ? clamp(cellCoord + 2, yT, yB) : clamp(cellCoord + 2, xL, xR);
        used.add(cellCoord);
        p3.fireStrips.push({
          horizontal: horiz,
          posCell: cellCoord,
          xMin: xL,
          xMax: xR,
          yMin: yT,
          yMax: yB,
          startAt: now + i * 95,
          warnMs: fWarnMs,
          activeMs: isUltraEasy ? 850 : 1100,
          played: false,
        });
      }
      if (isHell) {
        // Ложная передышка: вторая волна перпендикулярно с задержкой
        for (let s = 0; s < 2; s++) {
          const crossCoord = s === 0
            ? clamp(horiz ? pHead.x + perpX * 2 : pHead.y + perpY * 2, horiz ? xL : yT, horiz ? xR : yB)
            : clamp(horiz ? pHead.x - perpX * 3 : pHead.y - perpY * 3, horiz ? xL : yT, horiz ? xR : yB);
          p3.fireStrips.push({
            horizontal: !horiz,
            posCell: crossCoord,
            xMin: xL,
            xMax: xR,
            yMin: yT,
            yMax: yB,
            startAt: now + 420 + s * 90,
            warnMs: fWarnMs,
            activeMs: 1050,
            played: false,
          });
        }
      }
      if (isNormalPlus) {
        const orbCnt = isHell ? 3 : isHardPlus ? 2 : 1;
        for (let oi = 0; oi < orbCnt; oi++) {
          p3.orbitals.push({
            tx: oi === 0 ? clamp(pHead.x + S.dir.x * leadStep, xL + 1, xR - 1) : clamp(xL + 2 + Math.floor(Math.random() * Math.max(4, xR - xL - 4)), xL + 1, xR - 1),
            ty: oi === 0 ? clamp(pHead.y + S.dir.y * leadStep, yT + 1, yB - 1) : clamp(yT + 2 + Math.floor(Math.random() * Math.max(4, yB - yT - 4)), yT + 1, yB - 1),
            skyY: FINAL_YMIN * S.cellSize - 90,
            startTime: now + 150 + oi * 180,
            warnMs: calcWarn(860, 480),
            fired: false,
            fireUntil: 0,
            radiusScale: isHardPlus ? 1.12 : 0.96,
            beamScale: 1.25,
            blastDur: 400,
          });
        }
      }
      window.SnakeAudio.playSpikeWarn();
      window.SnakeAudio.playLaserCharge();
    } else if (kind === 5) {
      // 6) Молниевый шторм + рикошеты (на Аду: + и сразу следом ×, чтобы не стоять рядом!)
      const cells = [];
      const cx = clamp(pHead.x + S.dir.x * (isHardPlus ? 2 : 0), xL + 1, xR - 1);
      const cy = clamp(pHead.y + S.dir.y * (isHardPlus ? 2 : 0), yT + 1, yB - 1);
      const span = isUltraEasy ? 2 : !isNormalPlus ? 3 : 5;
      for (let d = -span; d <= span; d += 2) {
        if (cx + d >= xL && cx + d <= xR && cy >= yT && cy <= yB) cells.push({ x: cx + d, y: cy });
        if (d !== 0 && cx >= xL && cx <= xR && cy + d >= yT && cy + d <= yB) cells.push({ x: cx, y: cy + d });
      }
      const lWarnMs = Math.round(diff.stormWarnMs * (isUltraEasy ? 1.25 : 1.0));
      p3.lightningWaves.push({ cells, startTime: now, warnMs: lWarnMs, struck: false, bolts: [] });
      if (isHell) {
        const diagCells = [];
        for (let d = -4; d <= 4; d += 2) {
          if (cx + d >= xL && cx + d <= xR && cy + d >= yT && cy + d <= yB) diagCells.push({ x: cx + d, y: cy + d });
          if (d !== 0 && cx + d >= xL && cx + d <= xR && cy - d >= yT && cy - d <= yB) diagCells.push({ x: cx + d, y: cy - d });
        }
        p3.lightningWaves.push({ cells: diagCells, startTime: now + 420, warnMs: lWarnMs, struck: false, bolts: [] });
      }
      const ricCnt = isUltraEasy ? 0 : !isNormalPlus ? 1 : isHell ? 4 : isHardPlus ? 3 : 2;
      for (let ri = 0; ri < ricCnt && b.ricochets.length < ricCap; ri++) {
        const ang = Math.atan2(py - by, px - bx) + (ri - (ricCnt - 1) * 0.5) * 0.45;
        const spd = 265 * speedScale;
        b.ricochets.push({
          x: (xR - 1) * S.cellSize,
          y: (yT + 3 + Math.random() * Math.max(4, yB - yT - 6)) * S.cellSize,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: S.cellSize * 0.45,
          bounces: 0,
          maxBounces: isUltraEasy || !isNormalPlus ? 3 : 5,
          trail: [],
        });
      }
      window.SnakeAudio.playTimerTick(true);
    } else if (kind === 6) {
      // 7) Ледяной град + метеоры (на Аду: добор по боковым поворотам от линии курса!)
      const hCount = isUltraEasy ? 3 : clamp(Math.round(6 * cntScale), 4, 10);
      const hWarnMs = calcWarn(540, 320);
      for (let i = 0; i < hCount; i++) {
        const hxCell = clamp(xL + Math.floor(((i + 0.5) / hCount) * (xR - xL + 1)) + Math.floor((Math.random() - 0.5) * 2), xL, xR);
        const hyCell = clamp(yT + 1 + Math.floor(Math.random() * Math.max(3, yB - yT - 1)), yT + 1, yB - 1);
        p3.hailDrops.push({
          x: (hxCell + 0.5) * S.cellSize,
          y: (yT - 2) * S.cellSize,
          targetY: (hyCell + 0.5) * S.cellSize,
          tx: hxCell,
          ty: hyCell,
          vy: (490 + Math.random() * 130) * speedScale,
          startAt: now + i * (isUltraEasy ? 130 : 65),
          warnMs: hWarnMs,
          impacted: false,
        });
      }
      if (isHell) {
        [1, -1].forEach((side, idx) => {
          const tx = clamp(pHead.x + S.dir.x * 3 + perpX * 2 * side, xL + 1, xR - 1);
          const ty = clamp(pHead.y + S.dir.y * 3 + perpY * 2 * side, yT + 1, yB - 1);
          p3.hailDrops.push({
            x: (tx + 0.5) * S.cellSize,
            y: (yT - 2) * S.cellSize,
            targetY: (ty + 0.5) * S.cellSize,
            tx,
            ty,
            vy: 640 * speedScale,
            startAt: now + 380 + idx * 80,
            warnMs: 360,
            impacted: false,
          });
        });
      }
      const mCount = isUltraEasy ? 1 : !isNormalPlus ? 2 : isHell ? 5 : clamp(Math.round(3 * cntScale), 2, 5);
      const fallDur = calcWarn(740, 420);
      for (let i = 0; i < mCount; i++) {
        p3.meteors.push({
          tx: i === 0 ? clamp(pHead.x + S.dir.x * leadStep, xL + 1, xR - 1) : clamp(xL + 1 + Math.floor(Math.random() * Math.max(3, xR - xL - 1)), xL + 1, xR - 1),
          ty: i === 0 ? clamp(pHead.y + S.dir.y * leadStep, yT + 1, yB - 1) : clamp(yT + 1 + Math.floor(Math.random() * Math.max(3, yB - yT - 1)), yT + 1, yB - 1),
          skyY: FINAL_YMIN * S.cellSize - 80,
          startTime: now + i * 115,
          fallDuration: fallDur,
          impacted: false,
        });
      }
      window.SnakeAudio.playIceHail();
      window.SnakeAudio.playMeteorFall();
    } else if (kind === 7) {
      // 8) Клинки Змеи 2 (на Аду: закрывающий продольный клинок-ловушка сбоку с задержкой!)
      const count = isUltraEasy ? 2 : !isNormalPlus ? 3 : clamp(Math.round(5.5 * cntScale), 4, 9);
      const warnMs = calcWarn(580, 340);
      const travelMs = Math.max(260, Math.round(420 / speedScale));
      for (let i = 0; i < count; i++) {
        const horiz = i % 2 === 0;
        const fromA = Math.random() < 0.5;
        const slot =
          i === 0
            ? (clamp(pHead.y + S.dir.y * leadStep, yT, yB) + 0.5) * S.cellSize
            : i === 1
            ? (clamp(pHead.x + S.dir.x * leadStep, xL, xR) + 0.5) * S.cellSize
            : horiz
            ? (yT + Math.floor(Math.random() * Math.max(3, yB - yT + 1)) + 0.5) * S.cellSize
            : (xL + Math.floor(Math.random() * Math.max(3, xR - xL + 1)) + 0.5) * S.cellSize;
        const px1 = horiz ? (fromA ? xL * S.cellSize - 18 : (xR + 1) * S.cellSize + 18) : slot;
        const py1 = horiz ? slot : (fromA ? yT * S.cellSize - 18 : (yB + 1) * S.cellSize + 18);
        const px2 = horiz ? (fromA ? (xR + 1) * S.cellSize + 18 : xL * S.cellSize - 18) : slot;
        const py2 = horiz ? slot : (fromA ? (yB + 1) * S.cellSize + 18 : yT * S.cellSize - 18);
        b.swords.push({
          x1: px1,
          y1: py1,
          x2: px2,
          y2: py2,
          angle: Math.atan2(py2 - py1, px2 - px1),
          spawnAt: now + i * (isUltraEasy ? 200 : 70),
          warnMs,
          travelMs,
          hitPlayer: false,
          slashed: false,
        });
      }
      if (isHell) {
        // Ловушка: подрезает параллельные полосы на 2 клетки в обе стороны с задержкой
        for (const offset of [-2, 2]) {
          const isH = Math.abs(S.dir.x) >= Math.abs(S.dir.y);
          const coord = isH
            ? (clamp(pHead.y + offset, yT, yB) + 0.5) * S.cellSize
            : (clamp(pHead.x + offset, xL, xR) + 0.5) * S.cellSize;
          const x1 = isH ? xL * S.cellSize - 18 : coord;
          const y1 = isH ? coord : yT * S.cellSize - 18;
          const x2 = isH ? (xR + 1) * S.cellSize + 18 : coord;
          const y2 = isH ? coord : (yB + 1) * S.cellSize + 18;
          b.swords.push({
            x1, y1, x2, y2,
            angle: Math.atan2(y2 - y1, x2 - x1),
            spawnAt: now + 320,
            warnMs: Math.max(400, warnMs + 80),
            travelMs,
            hitPlayer: false,
            slashed: false,
          });
        }
      }
      window.SnakeAudio.playBossSwordWarn();
    } else if (kind === 8) {
      // 9) Бомбы Сапёра 3x3 + лазеры (на Аду: кольцо бомб вокруг путей отхода + финт лазеров!)
      const bCount = isUltraEasy ? 1 : !isNormalPlus ? 2 : clamp(Math.round(3.5 * cntScale), 2, 5);
      const fuseMs = calcWarn(1180, 680);
      for (let i = 0; i < bCount; i++) {
        let tx = i === 0 ? clamp(pHead.x + S.dir.x * (leadStep + 1), xL + 1, xR - 1) : xL + 1 + Math.floor(Math.random() * Math.max(4, xR - xL - 2));
        let ty = i === 0 ? clamp(pHead.y + S.dir.y * (leadStep + 1), yT + 1, yB - 1) : yT + 1 + Math.floor(Math.random() * Math.max(4, yB - yT - 2));
        if (isHell && i > 0 && i <= 2) {
          const s = i === 1 ? 1 : -1;
          tx = clamp(pHead.x + S.dir.x * 2 + perpX * 3 * s, xL + 1, xR - 1);
          ty = clamp(pHead.y + S.dir.y * 2 + perpY * 3 * s, yT + 1, yB - 1);
        }
        p3.mines.push({ tx, ty, startAt: now + i * (isHell ? 140 : 80), fuseMs, exploded: false });
      }
      const laserSpan = isUltraEasy ? -1 : !isNormalPlus ? 0 : 1;
      if (laserSpan >= 0) {
        const fanAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(px, py, 'random') : { x: px, y: py };
        const aim = Math.atan2(fanAim.y - by, fanAim.x - bx);
        const lWarnMs = isHell ? 720 : calcWarn(700, 410);
        for (let k = -laserSpan; k <= laserSpan; k++) {
          const a = aim + (isHell ? k * 0.42 : k * 0.24);
          b.lasers.push({
            x1: bx,
            y1: by,
            x2: bx + Math.cos(a) * 1250,
            y2: by + Math.sin(a) * 1250,
            spawnAt: now + 90,
            warnMs: lWarnMs,
            fireMs: 260,
            playedFire: false,
            feintSwitchAt: isHell ? now + 340 : 0,
            feintLeadCells: 2.8,
            feintOffset: k * 0.18,
          });
        }
      }
      window.SnakeAudio.playLaserCharge();
    } else if (kind === 9) {
      // 10) Близнецы: проклятое зелёное пламя + рикошеты (на Аду: догон второй струёй огня!)
      const ox = bx - S.cellSize;
      const oy = by;
      const flAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(px, py, 'random') : { x: px, y: py };
      const aim = Math.atan2(flAim.y - oy, flAim.x - ox);
      const warnMs = calcWarn(600, 360);
      p3.flameCones.push({
        ox,
        oy,
        angle: aim,
        spread: isUltraEasy ? 0.21 : isHardPlus ? 0.30 : 0.26,
        length: S.cellSize * 27,
        startAt: now,
        warnMs,
        activeMs: isUltraEasy ? 500 : 650,
        played: false,
      });
      if (isHell) {
        // Второй веер огня с небольшой задержкой под уворот
        const dodgeBias = py > ((yT + yB) * 0.5 + 0.5) * S.cellSize ? -0.34 : 0.34;
        p3.flameCones.push({
          ox,
          oy,
          angle: aim + dodgeBias,
          spread: 0.24,
          length: S.cellSize * 27,
          startAt: now + 360,
          warnMs: Math.max(380, warnMs),
          activeMs: 600,
          played: false,
        });
      }
      const ricCount = isUltraEasy ? 0 : !isNormalPlus ? 1 : isPainPlus ? 3 : 2;
      for (let ri = 0; ri < ricCount && b.ricochets.length < ricCap; ri++) {
        const ang = aim + (ri === 0 ? -0.42 : ri === 1 ? 0.42 : 0.08);
        const spd = 270 * speedScale;
        b.ricochets.push({
          x: ox,
          y: oy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: S.cellSize * 0.44,
          bounces: 0,
          maxBounces: !isNormalPlus ? 3 : 4,
          trail: [],
        });
      }
      window.SnakeAudio.playEyeRoar(true);
    } else if (kind === 10) {
      // 11) 🎯 Снайпер + След Мидаса (на Аду: 3-й подстерегающий выстрел + квадрат 3×3 золота!)
      const shots = isHell ? 3 : isHardPlus ? 2 : 1;
      const trackMs = calcWarn(680, 380);
      const lockMs = calcWarn(420, 260);
      const midasOffsets = isUltraEasy
        ? [[0, 0]]
        : !isNormalPlus
        ? [[0, 0], [1, 0], [-1, 0]]
        : isHell
        ? [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]
        : [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let i = 0; i < shots; i++) {
        const ammo = isUltraEasy ? 'standard' : !isNormalPlus ? 'standard' : i === 1 ? 'railgun' : isHardPlus ? 'explosive' : 'standard';
        const stAt = now + i * (isHell ? 290 : 320);
        p3.snipers.push({
          subPhase: 'track',
          startAt: stAt,
          phaseAt: stAt,
          trackMs: i === 2 ? Math.max(320, Math.round(trackMs * 0.85)) : trackMs,
          lockMs,
          trackSpeed: (isUltraEasy ? 3.8 : 7.2) * speedScale,
          currentAmmo: ammo,
          specialAmmo: !isUltraEasy,
          isHell: diffId === 'hell',
          midasOffsets,
          rx: clamp(px + (Math.random() - 0.5) * 90, (xL + 1) * S.cellSize, (xR - 1) * S.cellSize),
          ry: clamp(py + (Math.random() - 0.5) * 90, (yT + 1) * S.cellSize, (yB - 1) * S.cellSize),
          ox: (Math.random() < 0.5 ? xL - 1 : xR + 1) * S.cellSize,
          oy: clamp(py + (Math.random() - 0.5) * 160, yT * S.cellSize, yB * S.cellSize),
          tracers: [],
          rails: [],
          explosions: [],
          bullets: [],
        });
      }
      window.SnakeAudio.playSniperLock();
    } else if (kind === 11) {
      // 12) 🟦 Тетрис-обвал (на Аду: 2 шахматных эшелона, 2-й бьёт в карманы между 1-ми!)
      const colSpan = Math.max(6, xR - xL + 1);
      const count = isUltraEasy ? 2 : !isNormalPlus ? 3 : isHell ? 6 : clamp(Math.round(4.5 * cntScale), 3, 6);
      const colors = ['#00c7ff', '#ffd60a', '#bf5af2', '#30d158', '#ff9500', '#4e7cf6'];
      const usedCols = new Set();
      const warnMs = calcWarn(680, 390);
      const dropMs = Math.max(260, Math.round((isUltraEasy ? 640 : 440) / speedScale));
      for (let i = 0; i < count; i++) {
        const w = isUltraEasy ? 2 : i % 2 === 0 ? 3 : 2;
        const h = !isUltraEasy && w === 2 ? 2 : 1;
        let x = i === 0
          ? clamp(pHead.x - Math.floor(w / 2), xL, xR - w + 1)
          : xL + Math.floor(Math.random() * Math.max(1, colSpan - w));
        let tries = 0;
        while (tries < 6 && ([...Array(w)].some((_, dx) => usedCols.has(x + dx)))) {
          x = xL + Math.floor(Math.random() * Math.max(1, colSpan - w));
          tries++;
        }
        for (let dx = 0; dx < w; dx++) usedCols.add(x + dx);
        const landY = i === 0
          ? clamp(pHead.y + S.dir.y * leadStep, yT + 2, yB - h)
          : clamp(yT + 3 + Math.floor(Math.random() * Math.max(3, yB - yT - 4)), yT + 2, yB - h);
        const waveDelay = isHell ? (i >= 3 ? 340 + (i - 3) * 65 : i * 65) : i * 85;
        p3.tetrisBlocks.push({
          x,
          w,
          h,
          startY: yT - h - 1,
          curY: yT - h - 1,
          landY,
          color: colors[i % colors.length],
          startAt: now + waveDelay,
          warnMs,
          dropMs,
          holdMs: isUltraEasy ? 750 : 1050,
          landed: false,
          hitSet: new Set(),
        });
      }
      window.SnakeAudio.playTimerTick(false);
    } else if (kind === 12) {
      // 13) 👾 Битые пиксели + Червь-вирус (на Аду: доп. полосы + умный перехват у червей!)
      const stripCnt = isUltraEasy ? 1 : !isNormalPlus ? 1 : isHardPlus ? 3 : 2;
      const warnMs = calcWarn(680, 400);
      const horiz = Math.random() < 0.5;
      const used = new Set();
      for (let i = 0; i < stripCnt; i++) {
        let pos = i === 0 && !isUltraEasy
          ? (horiz ? clamp(pHead.y, yT, yB) : clamp(pHead.x, xL, xR))
          : (horiz ? yT + Math.floor(Math.random() * (yB - yT + 1)) : xL + Math.floor(Math.random() * (xR - xL + 1)));
        if (used.has(pos) || (isUltraEasy && Math.abs(pos - (horiz ? pHead.y : pHead.x)) < 2)) {
          pos = horiz ? clamp(pos + 3, yT, yB) : clamp(pos + 3, xL, xR);
        }
        used.add(pos);
        const cells = [];
        if (horiz) {
          for (let x = xL; x <= xR; x++) cells.push({ x, y: pos, seed: Math.random() * 100 });
        } else {
          for (let y = yT; y <= yB; y++) cells.push({ x: pos, y, seed: Math.random() * 100 });
        }
        p3.glitchStrips.push({ cells, startAt: now + i * 110, warnMs, activeMs: isUltraEasy ? 700 : 880, played: false });
      }
      if (isHell) {
        // Ловушка на соседних линиях с задержкой
        for (const delta of [-2, 2]) {
          const pos2 = horiz ? clamp(pHead.y + delta, yT, yB) : clamp(pHead.x + delta, xL, xR);
          if (used.has(pos2)) continue;
          used.add(pos2);
          const cells2 = [];
          if (horiz) {
            for (let x = xL; x <= xR; x++) cells2.push({ x, y: pos2, seed: Math.random() * 100 });
          } else {
            for (let y = yT; y <= yB; y++) cells2.push({ x: pos2, y, seed: Math.random() * 100 });
          }
          p3.glitchStrips.push({ cells: cells2, startAt: now + 350, warnMs, activeMs: 880, played: false });
        }
      }
      const wCnt = isUltraEasy ? 0 : isHardPlus ? 2 : 1;
      for (let wi = 0; wi < wCnt && p3.virusWorms.length < 4; wi++) {
        const fromRight = wi % 2 === 0;
        const wy = wi === 0 ? clamp(pHead.y, yT + 1, yB - 1) : yT + 2 + Math.floor(Math.random() * Math.max(3, yB - yT - 4));
        const len = !isNormalPlus ? 5 : isHell ? 9 : 7;
        const startX = fromRight ? xR + 1 : xL - 1;
        const dirX = fromRight ? -1 : 1;
        p3.virusWorms.push({
          segs: Array.from({ length: len }, (_, idx) => ({ x: startX - dirX * idx, y: wy })),
          ghosts: [],
          stunUntil: 0,
          stepCount: 0,
          dir: { x: dirX, y: 0 },
          tickMs: Math.max(44, Math.round((!isNormalPlus ? 96 : 68) / speedScale)),
          steerChance: !isNormalPlus ? 0.08 : isHell ? 0.72 : isHardPlus ? 0.42 : 0.25,
          leadSteps: isHell ? 3 : isHardPlus ? 1 : 0,
          lastMoveAt: now + 180,
          dead: false,
        });
      }
      window.SnakeAudio.playGlitchWarn();
    } else if (kind === 13) {
      // 14) 🕳️ Чёрная дыра + Разлом (на УЛЬТРА только дыра; на Аду крест-разлом + камни по отходу!)
      const cxCell = Math.round((xL + xR) * 0.5);
      const cyCell = Math.round((yT + yB) * 0.5);
      const bhXpx = (cxCell + 0.5) * S.cellSize;
      const bhYpx = (cyCell + 0.5) * S.cellSize;
      const debrisCount = isUltraEasy ? 2 : !isNormalPlus ? 3 : isHell ? 8 : isHardPlus ? 7 : 5;
      const voidDebris = [];
      for (let i = 0; i < debrisCount; i++) {
        const ang = (Math.PI * 2 * i) / debrisCount + Math.random() * 0.35;
        const rDist = S.cellSize * (10 + Math.random() * 3);
        voidDebris.push({
          sx: clamp(bhXpx + Math.cos(ang) * rDist, xL * S.cellSize, (xR + 1) * S.cellSize),
          sy: clamp(bhYpx + Math.sin(ang) * rDist, yT * S.cellSize, (yB + 1) * S.cellSize),
          x: bhXpx,
          y: bhYpx,
          rad: S.cellSize * 0.28,
          bornAt: now + 260 + i * 95,
          travelMs: calcWarn(980, 560),
          hit: false,
        });
      }
      const dust = Array.from({ length: isUltraEasy ? 14 : 24 }, () => ({
        angle: Math.random() * Math.PI * 2,
        dist: Math.random() * 2.8,
        speed: 1.4 + Math.random() * 1.8,
        size: 2 + Math.random() * 2.5,
      }));
      if (p3.blackHoles.length < 2) {
        p3.blackHoles.push({
          bhX: cxCell,
          bhY: cyCell,
          bhPhase: 'warn',
          bhPhaseAt: now,
          warnMs: calcWarn(360, 240),
          activeMs: isUltraEasy ? 1100 : 1350,
          collapseWarnMs: calcWarn(320, 220),
          pullWarnMs: 420,
          nextPullAt: now + 680,
          maxRingR: S.cellSize * (isUltraEasy ? 4.4 : isHell ? 7.0 : 6.4),
          ringThickness: S.cellSize * 1.15,
          dust,
          voidDebris,
          blastWaves: [],
          blastRays: [],
        });
      }
      if (isEasyPlus) {
        // Горизонтальный разлом (на Аду ещё и вертикальный!)
        const riftCells = [];
        const polyline = [];
        let ry = clamp(pHead.y, yT + 1, yB - 1);
        for (let rx = xL; rx <= xR; rx++) {
          riftCells.push({ x: rx, y: ry });
          polyline.push({ x: (rx + 0.5) * S.cellSize, y: (ry + 0.5) * S.cellSize });
          if (rx % 3 === 0) ry = clamp(ry + (Math.random() < 0.5 ? -1 : 1), yT + 1, yB - 1);
        }
        const rockCount = !isNormalPlus ? 1 : isHell ? 5 : isHardPlus ? 4 : 3;
        const rocks = [];
        const warnMs = calcWarn(760, 440);
        const fallDur = calcWarn(720, 420);
        for (let rk = 0; rk < rockCount; rk++) {
          const srcCell = riftCells[Math.floor(Math.random() * riftCells.length)];
          const tx = rk === 0 ? clamp(pHead.x + S.dir.x * leadStep, xL + 1, xR - 1) : clamp(xL + 1 + Math.floor(Math.random() * Math.max(3, xR - xL - 2)), xL + 1, xR - 1);
          const ty = rk === 0 ? clamp(pHead.y + S.dir.y * leadStep, yT + 1, yB - 1) : clamp(yT + 1 + Math.floor(Math.random() * Math.max(3, yB - yT - 2)), yT + 1, yB - 1);
          rocks.push({
            sx: (srcCell.x + 0.5) * S.cellSize,
            sy: (srcCell.y + 0.5) * S.cellSize,
            tx,
            ty,
            startTime: now + 120 + warnMs + rk * 95,
            fallDuration: fallDur,
            arcHeight: 64 + Math.random() * 24,
            rot: Math.random() * Math.PI * 2,
            impacted: false,
          });
        }
        p3.rifts.push({
          cells: riftCells,
          polyline,
          rocks,
          startAt: now + 120,
          warnMs,
          activeMs: 920,
          cracked: false,
        });
        if (isHell) {
          const vCells = [];
          const vPoly = [];
          let rxV = clamp(pHead.x + S.dir.x * 2, xL + 1, xR - 1);
          for (let ryV = yT; ryV <= yB; ryV++) {
            vCells.push({ x: rxV, y: ryV });
            vPoly.push({ x: (rxV + 0.5) * S.cellSize, y: (ryV + 0.5) * S.cellSize });
            if (ryV % 3 === 0) rxV = clamp(rxV + (Math.random() < 0.5 ? -1 : 1), xL + 1, xR - 1);
          }
          p3.rifts.push({
            cells: vCells,
            polyline: vPoly,
            rocks: [],
            startAt: now + 380,
            warnMs,
            activeMs: 900,
            cracked: false,
          });
        }
      }
      window.SnakeAudio.playBlackHoleOpen();
      if (isEasyPlus) window.SnakeAudio.playRiftWarn();
    } else if (kind === 14) {
      // 15) 🌻 Флауи (на Аду: спиральная закрутка лепестков — выход крутится!)
      const ringCount = isHardPlus ? 2 : 1;
      for (let rIdx = 0; rIdx < ringCount; rIdx++) {
        const cx = clamp(px, (xL + 2) * S.cellSize, (xR - 2) * S.cellSize);
        const cy = clamp(py, (yT + 2) * S.cellSize, (yB - 2) * S.cellSize);
        const arenaMidX = ((xL + xR) * 0.5 + 0.5) * S.cellSize;
        const arenaMidY = ((yT + yB) * 0.5 + 0.5) * S.cellSize;
        const gapAng = Math.atan2(arenaMidY - cy, arenaMidX - cx) + (rIdx === 1 ? (isHell ? 2.2 : 1.1) : 0);
        const totalPetals = isUltraEasy ? 8 : !isNormalPlus ? 10 : isHell ? 15 : isHardPlus ? 14 : 11;
        const gapRad = isUltraEasy ? 0.96 : !isNormalPlus ? 0.78 : isHell ? 0.48 : 0.56;
        const startR = S.cellSize * (isUltraEasy ? 5.2 : 4.8);
        const holdMs = calcWarn(500, 310);
        const stAt = now + rIdx * 460;
        const petals = [];
        for (let i = 0; i < totalPetals; i++) {
          const ang = (Math.PI * 2 * i) / totalPetals;
          const dGap = Math.abs(Math.atan2(Math.sin(ang - gapAng), Math.cos(ang - gapAng)));
          if (dGap < gapRad) continue;
          petals.push({
            ang,
            x: cx + Math.cos(ang) * startR,
            y: cy + Math.sin(ang) * startR,
            rad: S.cellSize * 0.34,
            spinOffset: i * 0.6,
            spawnedAt: stAt,
            moveAt: stAt + holdMs,
            mode: 'ring',
            hit: false,
          });
        }
        p3.floweyRings.push({
          cx,
          cy,
          startR,
          curR: startR,
          speed: (isUltraEasy ? 145 : 230) * speedScale,
          spinSpeed: isHell ? (rIdx % 2 === 0 ? 1.38 : -1.38) : 0,
          startAt: stAt,
          holdMs,
          petals,
          laughed: false,
        });
      }
      window.SnakeAudio.playFloweyAppear();
    } else if (kind === 15) {
      // 16) 🧟 PvZ (на ЛЕГКИХ: 2-3 зомби; на Аду: перебегающие на соседнюю дорожку + спринтер в "чистой"!)
      const laneCount = 5;
      const arenaH = (yB - yT + 1) * S.cellSize;
      const laneH = arenaH / laneCount;
      const safeLane = Math.floor(Math.random() * laneCount);
      const secondSafe = !isNormalPlus ? (safeLane + 2) % laneCount : -1;
      const thirdSafe = isUltraEasy ? (safeLane + 4) % laneCount : -1;
      const kindsPool = isUltraEasy
        ? ['basic']
        : !isNormalPlus
        ? ['basic', 'cone']
        : isHardPlus
        ? ['football', 'bucket', 'cone', 'football']
        : ['basic', 'cone', 'bucket', 'football'];
      let spawned = 0;
      const midXpx = ((xL + xR) * 0.5 + 0.5) * S.cellSize;
      for (let lane = 0; lane < laneCount; lane++) {
        if (p3.pvzZombies.length >= 18) break;
        if (lane === safeLane || lane === secondSafe || lane === thirdSafe) {
          // На Аду по "чистой" дорожке с задержкой вылетает футболист-спринтер!
          if (isHell && lane === safeLane) {
            p3.pvzZombies.push({
              kind: 'football',
              lane,
              x: (xR + 1.4) * S.cellSize,
              y: yT * S.cellSize + (lane + 0.5) * laneH,
              speed: 310 * speedScale,
              animPhase: Math.random() * 900,
              hitCdUntil: 0,
              bornAt: now,
              startAt: now + 680,
            });
          }
          continue;
        }
        const wavesOnLane = isHell ? 2 : isHardPlus && lane % 2 === 0 ? 2 : 1;
        for (let w = 0; w < wavesOnLane; w++) {
          const zKind = kindsPool[(lane + w + spawned) % kindsPool.length];
          const baseSpd = zKind === 'football' ? 270 : zKind === 'cone' ? 190 : 175;
          const canHop = isHell && w === 0 && (lane === 1 || lane === 3);
          const hopLane = lane === 1 ? 2 : 2;
          p3.pvzZombies.push({
            kind: zKind,
            lane,
            x: (xR + 1.2 + w * 4.5 + Math.random() * 1.4) * S.cellSize,
            y: yT * S.cellSize + (lane + 0.5) * laneH,
            speed: baseSpd * speedScale,
            animPhase: Math.random() * 900,
            hitCdUntil: 0,
            bornAt: now,
            jumpAtX: canHop ? midXpx + (Math.random() - 0.5) * S.cellSize * 2 : undefined,
            jumpToY: canHop ? yT * S.cellSize + (hopLane + 0.5) * laneH : undefined,
            jumped: false,
            jumpWarned: false,
          });
          spawned++;
        }
      }
      if (window.SnakeAudio.playPvzGroan) window.SnakeAudio.playPvzGroan();
    } else {
      // 17) ⚡ Judgement Cut + Хоумлендер + Теневой Клон (на Аду: 2-й Ямато + 2 перехватывающих клона!)
      const jcCount = isUltraEasy ? 2 : !isNormalPlus ? 3 : isHell ? 7 : clamp(Math.round(5 * cntScale), 4, 7);
      const warnMs = calcWarn(780, 440);
      if (p3.jcCuts.length < 3) {
        const cutGroup = {
          phase: 'build',
          phaseAt: now,
          buildDuration: warnMs,
          shatterDuration: 540,
          grayAlpha: isUltraEasy ? 0.45 : 0.72,
          slashes: [],
          glassCracks: [],
          shards: [],
        };
        for (let i = 0; i < jcCount; i++) {
          const ang = (Math.PI * i) / jcCount + (Math.random() - 0.5) * 0.25;
          const cx = i === 0 && !isUltraEasy
            ? clamp(px + S.dir.x * S.cellSize * 2.5, (xL + 2) * S.cellSize, (xR - 2) * S.cellSize)
            : (xL + 2 + Math.random() * Math.max(4, xR - xL - 4)) * S.cellSize;
          const cy = i === 0 && !isUltraEasy
            ? clamp(py + S.dir.y * S.cellSize * 2.5, (yT + 2) * S.cellSize, (yB - 2) * S.cellSize)
            : (yT + 2 + Math.random() * Math.max(4, yB - yT - 4)) * S.cellSize;
          const nx = -Math.sin(ang);
          const ny = Math.cos(ang);
          const dHead = (px - cx) * nx + (py - cy) * ny;
          const safeShift = Math.abs(dHead) < S.cellSize * (isUltraEasy ? 2.2 : 1.35)
            ? (dHead >= 0 ? -S.cellSize * 2.0 : S.cellSize * 2.0)
            : 0;
          const scx = cx + nx * safeShift;
          const scy = cy + ny * safeShift;
          cutGroup.slashes.push({
            x1: scx - Math.cos(ang) * 700,
            y1: scy - Math.sin(ang) * 700,
            x2: scx + Math.cos(ang) * 700,
            y2: scy + Math.sin(ang) * 700,
            cx: scx,
            cy: scy,
            ang,
            spawnAt: now + i * (isUltraEasy ? 110 : 55),
            sfxPlayed: false,
          });
        }
        p3.jcCuts.push(cutGroup);
      }
      if (isHell && p3.jcCuts.length < 3) {
        // Второй сдвинутый заход Ямато вдогонку
        const cutGroup2 = {
          phase: 'build',
          phaseAt: now + 380,
          buildDuration: Math.max(420, Math.round(warnMs * 0.92)),
          shatterDuration: 500,
          grayAlpha: 0.45,
          slashes: [],
          glassCracks: [],
          shards: [],
        };
        for (let i = 0; i < 3; i++) {
          const ang = (Math.PI * i) / 3 + 0.4;
          const cx = clamp(px + S.dir.x * S.cellSize * (3 + i), (xL + 2) * S.cellSize, (xR - 2) * S.cellSize);
          const cy = clamp(py + S.dir.y * S.cellSize * (3 + i), (yT + 2) * S.cellSize, (yB - 2) * S.cellSize);
          const nx = -Math.sin(ang);
          const ny = Math.cos(ang);
          const dHead = (px - cx) * nx + (py - cy) * ny;
          const safeShift = Math.abs(dHead) < S.cellSize * 1.35 ? (dHead >= 0 ? -S.cellSize * 1.6 : S.cellSize * 1.6) : 0;
          cutGroup2.slashes.push({
            x1: (cx + nx * safeShift) - Math.cos(ang) * 700,
            y1: (cy + ny * safeShift) - Math.sin(ang) * 700,
            x2: (cx + nx * safeShift) + Math.cos(ang) * 700,
            y2: (cy + ny * safeShift) + Math.sin(ang) * 700,
            cx: cx + nx * safeShift,
            cy: cy + ny * safeShift,
            ang,
            spawnAt: now + 380 + i * 50,
            sfxPlayed: false,
          });
        }
        p3.jcCuts.push(cutGroup2);
      }
      if (isEasyPlus) {
        p3.shockwaves.push({
          x: bx,
          y: by,
          born: now + 100,
          life: calcWarn(980, 620),
          maxR: (xR - xL + 4) * S.cellSize,
          hit: false,
        });
        if (isHell) {
          p3.shockwaves.push({
            x: bx,
            y: by,
            born: now + 420,
            life: calcWarn(900, 580),
            maxR: (xR - xL + 4) * S.cellSize,
            hit: false,
          });
        }
      }
      if (isNormalPlus) {
        const cloneCnt = isHell ? 2 : 1;
        for (let ci = 0; ci < cloneCnt && p3.shadowClones.length < 4; ci++) {
          const fromLeftSide = ci === 0 ? pHead.x >= (xL + xR) * 0.5 : pHead.x < (xL + xR) * 0.5;
          const ox = clamp(fromLeftSide ? xL + 2 : xR - 2, xL + 1, xR - 1);
          const oy = clamp(ci === 0 ? pHead.y : (pHead.y < (yT + yB) * 0.5 ? yB - 2 : yT + 2), yT + 1, yB - 1);
          const dirX = ox <= (xL + xR) * 0.5 ? 1 : -1;
          const cloneLen = clamp(S.snake.length, 4, 8);
          const segs = Array.from({ length: cloneLen }, (_, idx) => ({
            x: clamp(ox - dirX * idx, xL, xR),
            y: oy,
          }));
          p3.shadowClones.push({
            emerged: false,
            delayUntil: now + (isHell ? 420 : 480) + ci * 140,
            delayMs: isHell ? 420 : 480,
            origin: { x: ox, y: oy },
            segs,
            prevSegs: segs.map((s) => ({ ...s })),
            cloneDir: { x: dirX, y: 0 },
            lastStepAt: now + (isHell ? 420 : 480) + ci * 140,
            stepDurMs: Math.max(50, Math.round(76 / speedScale)),
            stepsLeft: isHell ? 30 : 24,
            leadSteps: isHell ? 3 : isHardPlus ? 1 : 0,
            smoke: [],
          });
        }
      }
      if (window.SnakeAudio.playHomelanderLand) window.SnakeAudio.playHomelanderLand();
    }
  }

  function triggerBossStage3VictoryDissolve(now, b) {
    const p3 = b.p3;
    const segs = (b.bossPxOverride || b.segments.map((s) => ({ x: (s.x + 0.5) * S.cellSize, y: (s.y + 0.5) * S.cellSize })))
      .map((s) => ({ x: s.x, y: s.y }));
    b.hearts = 0;
    b.subState = 'phase3_dissolve';
    b.form = 'dissolve';
    b.bossPxOverride = segs;
    clearPhase3Hazards(b, p3);
    p3.bhStage = 'dissolved';
    p3.finalDash = null;
    p3.dissolveStartAt = now;
    p3.dissolvedCount = 0;
    p3.dissolveSegs = segs;
    p3.dissolveShards = [];
    p3.victoryApple = null;
    const centerPos = {
      x: Math.floor((FINAL_XMIN + FINAL_XMAX - 6) / 2),
      y: Math.floor((FINAL_YMIN + FINAL_YMAX) / 2),
    };
    const cpx = (centerPos.x + 0.5) * S.cellSize;
    const cpy = (centerPos.y + 0.5) * S.cellSize;
    b.camOverride = {
      x: lerp(segs[0].x, cpx, 0.35),
      y: lerp(segs[0].y, cpy, 0.35),
    };
    b.camZoom = 1.12;
    S.impactFrameUntil = getGameNow() + 240;
    S.flashColor = '#ffffff';
    S.flashAlpha = 0.92;
    S.shakeIntensity = 22;
    window.SnakeAudio.playBossShellCrack();
    window.SnakeAudio.playExplosion(true);
    syncBossHUD();
    Fn.showEventToast('✨ ПОСЛЕДНИЙ УДАР!', 'Змея 2 трескается: «НЕ... ВОЗМОЖНО...»', '#ffffff');
  }

  function updateBossPhase3(now, dt, b, hx, hy, pHead) {
    const p3 = b.p3;
    if (!p3) return;
    const diff = getDifficulty();
    const bh = b.segments[0];
    const bpx = bh ? (bh.x + 0.5) * S.cellSize : 0;
    const bpy = bh ? (bh.y + 0.5) * S.cellSize : 0;

    if (b.subState === 'phase3_1') {
      // Огненный след под змеёй
      p3.fireTrails = p3.fireTrails.filter((ft) => now < ft.until);
      if (p3.fireTrails.some((ft) => now - ft.createdAt >= 180 && ft.x === pHead.x && ft.y === pHead.y)) {
        Fn.damagePlayer(now, 1);
        Fn.applyPlayerBurn(now, 5000);
      }

      if (p3.miniWon && now >= p3.miniWonUntil) {
        p3.miniWon = false;
        p3.nextOrbAt = now + 1200;
        syncBossHUD();
      }

      // Шар «?» для снижения бдительности
      if (!p3.miniWon && !p3.mysteryOrb && !S.bossMinigame && now >= p3.nextOrbAt) {
        const pos = findFreeBossCell(b, 7, 4);
        const speed = 150 * Math.sqrt(diff.speedMult);
        const ang = Math.random() * Math.PI * 2;
        p3.mysteryOrb = {
          x: (pos.x + 0.5) * S.cellSize,
          y: (pos.y + 0.5) * S.cellSize,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          radius: S.cellSize * 0.72,
          trail: [],
        };
        window.SnakeAudio.playMysteryOrbOpen();
      }
      if (p3.mysteryOrb) {
        const orb = p3.mysteryOrb;
        orb.trail.push({ x: orb.x, y: orb.y });
        if (orb.trail.length > 7) orb.trail.shift();
        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;
        const xMin = BOSS_XMIN * S.cellSize + orb.radius;
        const xMax = (BOSS_XMAX + 1) * S.cellSize - orb.radius;
        const yMin = BOSS_YMIN * S.cellSize + orb.radius;
        const yMax = (BOSS_YMAX + 1) * S.cellSize - orb.radius;
        if (orb.x <= xMin) { orb.x = xMin; orb.vx = Math.abs(orb.vx); }
        else if (orb.x >= xMax) { orb.x = xMax; orb.vx = -Math.abs(orb.vx); }
        if (orb.y <= yMin) { orb.y = yMin; orb.vy = Math.abs(orb.vy); }
        else if (orb.y >= yMax) { orb.y = yMax; orb.vy = -Math.abs(orb.vy); }
        if (Math.hypot(hx - orb.x, hy - orb.y) <= orb.radius + S.cellSize * 0.45) {
          p3.mysteryOrb = null;
          p3.nextOrbAt = now + 4000;
          Fn.startBossMinigame(null, 0);
          return;
        }
      }

      // Подготовительные молнии перед тараном
      if (!p3.ram && now >= p3.nextPrepAt) {
        const isUE = S.settings.difficulty === 'ultra_easy';
        const isEz = S.settings.difficulty === 'easy';
        p3.nextPrepAt = now + (isUE ? 3100 : isEz ? 2500 : Math.max(1250, Math.round(2100 / Math.sqrt(diff.attackSpeedMult))));
        const cnt = isUE ? 1 : clamp(Math.round(diff.stormBolts * 0.5), 2, 6);
        const cells = [];
        for (let i = 0; i < cnt; i++) {
          cells.push({
            x: BOSS_XMIN + 2 + Math.floor(Math.random() * (BOSS_XMAX - BOSS_XMIN - 4)),
            y: BOSS_YMIN + 2 + Math.floor(Math.random() * (BOSS_YMAX - BOSS_YMIN - 4)),
          });
        }
        p3.lightningWaves.push({ cells, startTime: now, warnMs: diff.stormWarnMs, struck: false, bolts: [] });
      }
      p3.lightningWaves.forEach((lw) => {
        if (!lw.struck && now - lw.startTime >= lw.warnMs) {
          lw.struck = true;
          lw.strikeUntil = now + 340;
          lw.bolts = lw.cells.map((c) => {
            const tx = (c.x + 0.5) * S.cellSize;
            const ty = (c.y + 0.5) * S.cellSize;
            if (Math.abs(pHead.x - c.x) <= 1 && Math.abs(pHead.y - c.y) <= 1) Fn.damagePlayer(now, 1);
            return Fn.generateLightningBolt(tx + (Math.random() - 0.5) * 50, BOSS_YMIN * S.cellSize - 60, tx, ty);
          });
          window.SnakeAudio.playStormStrike();
          S.shakeIntensity = Math.max(S.shakeIntensity, 6);
        }
      });
      p3.lightningWaves = p3.lightningWaves.filter((lw) => !lw.struck || now < lw.strikeUntil);
      p3.orbitals = updateBossOrbitalsList(p3.orbitals, now, hx, hy, () => Fn.damagePlayer(now, 1));

      // Прицельный лазер из глаз
      if (!p3.ram && now >= p3.nextRamAt) {
        p3.ram = { phase: 'windup', startAt: now, aimX1: bpx, aimY1: bpy, aimX2: hx, aimY2: hy, locked: false };
        window.SnakeAudio.playBossRoar(false);
        Fn.showEventToast(
          p3.miniWon ? '⚡ ЛУЧ — ВЕДИ НА РЕАКТОР!' : '👁 ЛАЗЕР ИЗ ГЛАЗ!',
          p3.miniWon ? 'Отскочи в сторону перед самым выстрелом!' : 'Уклоняйся от прицела!',
          p3.miniWon ? '#00e5ff' : '#ff3b30'
        );
      }

      if (p3.ram) {
        b.lastMoveAt = now;
        const ram = p3.ram;
        const el = now - ram.startAt;
        if (ram.phase === 'windup' && el >= 650) {
          ram.phase = 'aim';
          ram.startAt = now;
          ram.aimX1 = bpx;
          ram.aimY1 = bpy;
          const rAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'boss_ram') : { x: hx, y: hy };
          const ang = Math.atan2(rAim.y - bpy, rAim.x - bpx);
          ram.ang = ang;
          ram.aimX2 = bpx + Math.cos(ang) * 1050;
          ram.aimY2 = bpy + Math.sin(ang) * 1050;
          window.SnakeAudio.playLaserCharge();
        } else if (ram.phase === 'aim') {
          if (!p3.miniWon || el < 220) {
            // Бдительная змея наводится точно до последнего; снизив бдительность — фиксирует луч за 480 мс до выстрела!
            ram.aimX1 = bpx;
            ram.aimY1 = bpy;
            const rAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'boss_ram') : { x: hx, y: hy };
            const ang = Math.atan2(rAim.y - bpy, rAim.x - bpx);
            ram.ang = ang;
            ram.aimX2 = bpx + Math.cos(ang) * 1050;
            ram.aimY2 = bpy + Math.sin(ang) * 1050;
          }
          if (el >= 700) {
            ram.phase = 'fire';
            ram.startAt = now;
            // Выстрел лазером из глаз по линии прицела (без рывка и телепортации)
            b.lasers.push({
              x1: ram.aimX1,
              y1: ram.aimY1,
              x2: ram.aimX2,
              y2: ram.aimY2,
              spawnAt: now,
              warnMs: 0,
              fireMs: 420,
              playedFire: true,
            });
            window.SnakeAudio.playLaserBeam();
            S.shakeIntensity = Math.max(S.shakeIntensity, 14);

            // Проверка попадания лазера в реактор при сниженной бдительности!
            if (p3.miniWon) {
              const hitReactor = p3.reactors.find(
                (r) => !r.destroyed && distToSegment((r.x + 0.5) * S.cellSize, (r.y + 0.5) * S.cellSize, ram.aimX1, ram.aimY1, ram.aimX2, ram.aimY2) <= S.cellSize * 1.65
              );
              if (hitReactor) {
                hitReactor.destroyed = true;
                startBossStage32Glitch(now, b, true);
                return;
              }
            }
          }
        } else if (ram.phase === 'fire') {
          if (el >= 420) {
            b.lastMoveAt = now;
            b.prevSegments = b.segments.map((s) => ({ ...s }));
            p3.ram = null;
            p3.nextRamAt = now + Math.max(2400, Math.round(3500 / Math.sqrt(diff.attackSpeedMult)));
          }
        }
      }
      return;
    }

    if (b.subState === 'phase3_2_intro') {
      const el = now - p3.glitchStartAt;
      const startPts = p3.breachStartPts || b.segments.map((s) => ({ x: (s.x + 0.5) * S.cellSize, y: (s.y + 0.5) * S.cellSize }));
      const breachX = (BOSS_XMAX + 0.5) * S.cellSize;
      const breachY = 14.5 * S.cellSize;

      p3.breachChunks.forEach((ch) => {
        ch.x += ch.vx * dt;
        ch.y += ch.vy * dt;
        ch.vx *= 0.985;
        ch.vy += 120 * dt;
        ch.rot += ch.vrot * dt;
      });
      p3.breachChunks = p3.breachChunks.filter((ch) => now - ch.bornAt < ch.lifeMs);

      if (el < 850) {
        // Фаза 1: сильные глитч-конвульсии на месте + фокус камеры
        const t = el / 850;
        const j = 3 + t * 8;
        b.bossDirOverride = { x: 1, y: 0 };
        b.bossPxOverride = startPts.map((pt, idx) => ({
          x: pt.x + Math.sin(now * 0.09 + idx * 1.9) * j,
          y: pt.y + Math.cos(now * 0.11 + idx * 2.3) * j,
        }));
        b.camOverride = {
          x: lerp(startPts[0].x, (BOSS_XMAX - 6) * S.cellSize, t * 0.65),
          y: lerp(startPts[0].y, breachY, t * 0.65),
        };
        b.camZoom = lerp(1.0, 1.15, t);
        if (Math.random() < 0.45) {
          b.bossTrail.push({
            x: startPts[0].x + (Math.random() - 0.5) * 28,
            y: startPts[0].y + (Math.random() - 0.5) * 28,
            life: 0.9,
          });
        }
      } else if (el < 1650) {
        // Фаза 2: стремительный рывок по арене прямо к правой стене
        const t = (el - 850) / 800;
        const ease = t * t * (1.2 - 0.2 * t);
        const hxCur = lerp(startPts[0].x, breachX, ease);
        const hyCur = lerp(startPts[0].y, breachY, Math.min(1, t * 1.15)) + Math.sin(t * Math.PI * 5) * (1 - t) * S.cellSize * 0.9;
        b.bossDirOverride = { x: 1, y: 0 };
        b.bossPxOverride = startPts.map((pt, idx) => {
          const lag = clamp(ease - idx * 0.048, 0, 1);
          const lx = lerp(pt.x, hxCur - idx * S.cellSize * 0.72, Math.max(lag, t * 0.5));
          const ly = lerp(pt.y, hyCur + Math.sin(now * 0.03 - idx * 0.6) * S.cellSize * 0.55, Math.min(1, t * 1.2));
          return { x: lx, y: ly };
        });
        b.camOverride = {
          x: lerp(startPts[0].x, (BOSS_XMAX - 3) * S.cellSize, clamp(t * 1.1, 0, 1)),
          y: breachY,
        };
        b.camZoom = lerp(1.15, 1.2, t);
        b.bossTrail.push({ x: hxCur, y: hyCur, life: 1.0 });
      } else {
        // Момент пробития стены!
        if (!p3.breachSmashed) {
          p3.breachSmashed = true;
          S.escapeDoorOpen = true;
          S.impactFrameUntil = getGameNow() + 170;
          S.flashColor = '#90e0ef';
          S.flashAlpha = 0.88;
          S.shakeIntensity = 26;
          window.SnakeAudio.playBossWallBreak();
          window.SnakeAudio.playBossRoar(true);
          for (let ci = 0; ci < 28; ci++) {
            const ang = (Math.random() - 0.5) * 1.45;
            const spd = 160 + Math.random() * 340;
            p3.breachChunks.push({
              x: (BOSS_XMAX + 0.8 + Math.random() * 0.6) * S.cellSize,
              y: (ESCAPE_YMIN + Math.random() * (ESCAPE_YMAX - ESCAPE_YMIN + 1)) * S.cellSize,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 50,
              rot: Math.random() * Math.PI * 2,
              vrot: (Math.random() - 0.5) * 12,
              size: 5 + Math.random() * 9,
              color: ci % 3 === 0 ? '#00e5ff' : ci % 3 === 1 ? '#5b8def' : '#ff2e63',
              bornAt: now,
              lifeMs: 1100 + Math.random() * 500,
            });
          }
        }
        // Фаза 3: прорыв в проход и уход вперёд перед началом погони
        const t2 = clamp((el - 1650) / 800, 0, 1);
        const ease2 = 1 - Math.pow(1 - t2, 2);
        const hxOut = lerp(breachX, (ESCAPE_XMIN + 18) * S.cellSize, ease2);
        const hyOut = breachY + Math.sin(t2 * Math.PI * 3) * S.cellSize * 0.7;
        b.bossDirOverride = { x: 1, y: 0 };
        b.bossPxOverride = startPts.map((_, idx) => ({
          x: hxOut - idx * S.cellSize * 0.82,
          y: hyOut + Math.sin(now * 0.025 - idx * 0.5) * S.cellSize * 0.6,
        }));
        b.camOverride = {
          x: lerp((BOSS_XMAX - 3) * S.cellSize, (pHead.x + 12) * S.cellSize, t2),
          y: breachY,
        };
        b.camZoom = lerp(1.2, 1.0, t2);
        if (Math.random() < 0.7) {
          b.bossTrail.push({ x: hxOut, y: hyOut, life: 0.95 });
        }
      }

      if (el >= 2450) {
        enterBossStage32Corridor(now, b);
      }
      return;
    }

    if (b.subState === 'phase3_2') {
      p3.breachChunks.forEach((ch) => {
        ch.x += ch.vx * dt;
        ch.y += ch.vy * dt;
        ch.vx *= 0.985;
        ch.vy += 110 * dt;
        ch.rot += ch.vrot * dt;
      });
      p3.breachChunks = p3.breachChunks.filter((ch) => now - ch.bornAt < ch.lifeMs);

      // Скоростные линии глитч-коридора
      if (p3.corridorStreaks.length < 22 && Math.random() < 0.55) {
        p3.corridorStreaks.push({
          x: (Math.min(ESCAPE_XMAX, pHead.x + 26 + Math.random() * 14)) * S.cellSize,
          y: (ESCAPE_YMIN + 0.3 + Math.random() * (ESCAPE_YMAX - ESCAPE_YMIN + 0.4)) * S.cellSize,
          len: 28 + Math.random() * 54,
          spd: 260 + Math.random() * 240,
          col: Math.random() < 0.5 ? 'rgba(255, 42, 109, 0.55)' : 'rgba(0, 229, 255, 0.48)',
        });
      }
      p3.corridorStreaks.forEach((st) => {
        st.x -= st.spd * dt;
      });
      p3.corridorStreaks = p3.corridorStreaks.filter((st) => st.x + st.len > ESCAPE_XMIN * S.cellSize);

      // Движение Красной Змеи далеко впереди игрока — она не даёт себя догнать
      const leadX = clamp(Math.max(pHead.x + 15, p3.chaseMinX), ESCAPE_XMIN + 14, ESCAPE_XMAX - 3);
      const curHeadPxX = b.bossPxOverride ? b.bossPxOverride[0].x : leadX * S.cellSize;
      const targetHeadPxX = (leadX + 0.5) * S.cellSize;
      const headX = lerp(curHeadPxX, targetHeadPxX, clamp(dt * 5.0, 0, 1));
      const headY = (14.5 + Math.sin(now * 0.0065) * 1.45) * S.cellSize;
      b.dir = { x: 1, y: 0 };
      b.bossPxOverride = b.segments.map((_, idx) => ({
        x: clamp(headX - idx * S.cellSize * 0.85, (ESCAPE_XMIN - 2) * S.cellSize, ESCAPE_XMAX * S.cellSize),
        y: (14.5 + Math.sin(now * 0.0065 - idx * 0.48) * 1.4) * S.cellSize,
      }));
      b.segments = b.bossPxOverride.map((pt) => ({
        x: clamp(Math.round(pt.x / S.cellSize), BOSS_XMIN, ESCAPE_XMAX),
        y: clamp(Math.round(pt.y / S.cellSize), ESCAPE_YMIN, ESCAPE_YMAX),
      }));

      // Глитч-импульс отталкивания, если игрок приблизился слишком близко
      if (!S.bossMinigame && headX - hx < S.cellSize * 11.5 && now >= p3.glitchPushUntil) {
        p3.glitchPushUntil = now + 950;
        p3.glitchShockUntil = now + 650;
        const pushCells = 5;
        S.snake = S.snake.map((s) => ({
          x: Math.max(ESCAPE_XMIN - 1, s.x - pushCells),
          y: clamp(s.y, ESCAPE_YMIN, ESCAPE_YMAX),
        }));
        S.prevSnake = S.snake.map((s) => ({ ...s }));
        S.dir = { x: 1, y: 0 };
        S.shakeIntensity = Math.max(S.shakeIntensity, 12);
        window.SnakeAudio.playTelekinesis();
        spawnPhase3CorridorOrb(now, p3, true);
        spawnPhase3CorridorOrb(now, p3, false);
        Fn.showEventToast('⚡ НЕ ПОДХОДИ!', 'Змея 2 отбросила тебя глитч-волной и мечет «?»!', '#00e5ff');
      }

      // Непрерывный поток шаров «?» со всех полос навстречу игроку
      const maxOrbs = diff.name === 'АД' || diff.name === 'БОЛЬ' ? 5 : 4;
      const orbCadence = Math.max(620, Math.round(920 / Math.sqrt(diff.attackSpeedMult)));
      if (!S.bossMinigame && p3.escapeOrbs.length < maxOrbs && now >= p3.nextEscapeOrbAt) {
        p3.nextEscapeOrbAt = now + orbCadence;
        spawnPhase3CorridorOrb(now, p3, false);
        const newest = p3.escapeOrbs[p3.escapeOrbs.length - 1];
        if (newest) {
          newest.x = clamp(headX - S.cellSize * 1.5, (pHead.x + 8) * S.cellSize, ESCAPE_XMAX * S.cellSize - S.cellSize);
          newest.vx = -(128 + Math.random() * 68) * Math.sqrt(diff.speedMult);
        }
      }
      for (let i = p3.escapeOrbs.length - 1; i >= 0; i--) {
        const orb = p3.escapeOrbs[i];
        orb.trail.push({ x: orb.x, y: orb.y });
        if (orb.trail.length > 8) orb.trail.shift();
        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;
        const yLo = (ESCAPE_YMIN + 0.65) * S.cellSize;
        const yHi = (ESCAPE_YMAX + 0.35) * S.cellSize;
        if (orb.y <= yLo) { orb.y = yLo; orb.vy = Math.abs(orb.vy); }
        else if (orb.y >= yHi) { orb.y = yHi; orb.vy = -Math.abs(orb.vy); }
        const minOrbX = Math.max((ESCAPE_XMIN - 1) * S.cellSize, (pHead.x - 4) * S.cellSize);
        const maxOrbX = ESCAPE_XMAX * S.cellSize - S.cellSize;
        if (orb.x <= minOrbX) { orb.x = minOrbX; orb.vx = Math.abs(orb.vx); }
        else if (orb.x >= maxOrbX) { orb.x = maxOrbX; orb.vx = -Math.abs(orb.vx); }

        if (!S.bossMinigame && Math.hypot(hx - orb.x, hy - orb.y) <= orb.radius + S.cellSize * 0.62) {
          p3.escapeOrbs.splice(i, 1);
          const nextKind = p3.escapeDeck.length > 0 ? p3.escapeDeck.pop() : null;
          p3.lastEscapeKind = nextKind;
          Fn.startBossMinigame(nextKind, p3.escapeWins);
          return;
        }
      }

      if (now >= p3.nextEscapeShotAt && headX > hx + S.cellSize * 4) {
        const diffId = S.settings.difficulty;
        const shotSpdMult = diffId === 'ultra_easy' ? 0.68 : diffId === 'easy' ? 0.82 : Math.sqrt(diff.attackSpeedMult);
        p3.nextEscapeShotAt = now + (diffId === 'ultra_easy' ? 1850 : diffId === 'easy' ? 1420 : diffId === 'hell' ? 760 : Math.max(650, Math.round(1150 / Math.sqrt(diff.attackSpeedMult))));
        const shotY = (ESCAPE_YMIN + 0.5 + Math.floor(Math.random() * (ESCAPE_YMAX - ESCAPE_YMIN + 1))) * S.cellSize;
        p3.escapeShots.push({
          x: headX - S.cellSize,
          y: shotY,
          vx: -245 * shotSpdMult,
          vy: 0,
          radius: S.cellSize * 0.36,
        });
        if (diffId === 'hell' && Math.random() < 0.45) {
          const altLane = clamp(pHead.y + (Math.random() < 0.5 ? 1 : -1), ESCAPE_YMIN, ESCAPE_YMAX);
          p3.escapeShots.push({
            x: headX + S.cellSize * 2,
            y: (altLane + 0.5) * S.cellSize,
            vx: -265 * shotSpdMult,
            vy: 0,
            radius: S.cellSize * 0.36,
          });
        }
      }
      p3.escapeShots.forEach((es) => {
        es.x += es.vx * dt;
        if (Math.hypot(hx - es.x, hy - es.y) <= es.radius + S.cellSize * 0.38) {
          Fn.damagePlayer(now, 1);
          es.dead = true;
        }
      });
      p3.escapeShots = p3.escapeShots.filter((es) => !es.dead && es.x > (ESCAPE_XMIN - 2) * S.cellSize);
      return;
    }

    if (b.subState === 'phase3_3_wait') {
      if (pHead.x >= FINAL_XMIN + 3) {
        startBossStage33Battle(now, b);
      }
      return;
    }

    if (b.subState === 'phase3_3') {
      // Стационарная ограда из костей Санса (нельзя пролезть за босса до рывка!)
      if (p3.boneFence.length > 0 && pHead.x >= p3.boneFence[0].x) {
        Fn.damagePlayer(now, 1);
        S.snake[0].x = p3.boneFence[0].x - 1;
        S.dir = { x: -1, y: 0 };
        S.prevSnake = S.snake.map((s) => ({ ...s }));
      }

      // Общие эффекты: гастер-бластеры (с финтом на Аду), кости, ножи, орбиталки, метеоры, молнии
      p3.blasters.forEach((gb) => {
        const el = now - gb.spawnedAt;
        if (el < 0) return;
        if (gb.feintSwitchAt && !gb.feinted && now >= gb.feintSwitchAt && el < gb.chargeDuration) {
          gb.feinted = true;
          const lead = gb.feintLeadCells !== undefined ? gb.feintLeadCells : 2.5;
          const bAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'random') : { x: hx, y: hy, hidden: false };
          const tx = bAim.hidden ? bAim.x : bAim.x + S.dir.x * S.cellSize * lead;
          const ty = bAim.hidden ? bAim.y : bAim.y + S.dir.y * S.cellSize * lead;
          gb.angle = Math.atan2(ty - gb.y, tx - gb.x) + (gb.feintOffset || 0);
          Fn.spawnRing(gb.x, gb.y, '#ffd60a', S.cellSize * 1.35);
          if (window.SnakeAudio.playSniperLock) window.SnakeAudio.playSniperLock();
        }
        if (el >= gb.chargeDuration && !gb.fired) {
          gb.fired = true;
          window.SnakeAudio.playGasterBlast();
          S.shakeIntensity = Math.max(S.shakeIntensity, 10);
        }
        if (el >= gb.chargeDuration && el < gb.chargeDuration + gb.beamDuration) {
          if (distToSegment(hx, hy, gb.x, gb.y, gb.x + Math.cos(gb.angle) * 900, gb.y + Math.sin(gb.angle) * 900) <= S.cellSize * 0.65) {
            Fn.damagePlayer(now, 1, { parryable: true });
          }
        }
      });
      p3.blasters = p3.blasters.filter((gb) => now - gb.spawnedAt < gb.chargeDuration + gb.beamDuration);

      p3.bones.forEach((bn) => {
        if (bn.startAt && now < bn.startAt) return;
        bn.x += bn.vx * dt;
        bn.y += bn.vy * dt;
        if (bn.horizontal) {
          if (Math.abs(hx - bn.x) <= S.cellSize * 0.48 && (hy < bn.gapMin || hy > bn.gapMax)) Fn.damagePlayer(now, 1);
        } else {
          if (Math.abs(hy - bn.y) <= S.cellSize * 0.48 && (hx < bn.gapMin || hx > bn.gapMax)) Fn.damagePlayer(now, 1);
        }
      });
      p3.bones = p3.bones.filter((bn) =>
        bn.horizontal ? bn.x <= bn.xMaxPx + 20 : bn.y <= bn.yMaxPx + 20
      );

      p3.knives.forEach((kn) => {
        if (now - kn.spawnedAt < kn.warnMs) return;
        kn.x += kn.vx * dt;
        kn.y += kn.vy * dt;
        if (kn.bouncesLeft > 0) {
          const xLo = FINAL_XMIN * S.cellSize + 10;
          const xHi = (FINAL_XMAX - 8) * S.cellSize;
          const yLo = FINAL_YMIN * S.cellSize + 10;
          const yHi = (FINAL_YMAX + 1) * S.cellSize - 10;
          if (kn.x <= xLo || kn.x >= xHi) { kn.vx = -kn.vx; kn.angle = Math.atan2(kn.vy, kn.vx); kn.bouncesLeft--; }
          if (kn.y <= yLo || kn.y >= yHi) { kn.vy = -kn.vy; kn.angle = Math.atan2(kn.vy, kn.vx); kn.bouncesLeft--; }
        }
        if (Math.hypot(hx - kn.x, hy - kn.y) <= (kn.isRoller ? S.cellSize * 1.1 : S.cellSize * 0.55)) {
          Fn.damagePlayer(now, kn.isRoller ? 2 : 1);
        }
      });
      p3.knives = p3.knives.filter(
        (kn) => kn.x >= (FINAL_XMIN - 4) * S.cellSize && kn.x <= (FINAL_XMAX + 4) * S.cellSize && kn.y >= (FINAL_YMIN - 4) * S.cellSize && kn.y <= (FINAL_YMAX + 4) * S.cellSize
      );

      p3.meteors.forEach((m) => {
        if (!m.impacted && now >= m.startTime && now - m.startTime >= m.fallDuration) {
          m.impacted = true;
          const mx = (m.tx + 0.5) * S.cellSize;
          const my = (m.ty + 0.5) * S.cellSize;
          window.SnakeAudio.playMeteorImpact();
          Fn.spawnParticles(mx, my, '#ff9500', 14, 170, 3.5);
          Fn.spawnRing(mx, my, '#ff3b30', S.cellSize * 2);
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const cx = m.tx + dx;
              const cy = m.ty + dy;
              if (Fn.isInFinalArena(cx, cy)) p3.hotZones.push({ x: cx, y: cy, until: now + 1350 });
            }
          }
          if (Math.abs(pHead.x - m.tx) <= 1 && Math.abs(pHead.y - m.ty) <= 1) Fn.damagePlayer(now, 1);
        }
      });
      p3.meteors = p3.meteors.filter((m) => !m.impacted);
      p3.hotZones = p3.hotZones.filter((z) => now < z.until);
      if (p3.hotZones.some((z) => z.x === pHead.x && z.y === pHead.y)) Fn.damagePlayer(now, 1);

      p3.lightningWaves.forEach((lw) => {
        if (!lw.struck && now - lw.startTime >= lw.warnMs) {
          lw.struck = true;
          lw.strikeUntil = now + 340;
          lw.bolts = lw.cells.map((c) => {
            const tx = (c.x + 0.5) * S.cellSize;
            const ty = (c.y + 0.5) * S.cellSize;
            if (Math.abs(pHead.x - c.x) <= 1 && Math.abs(pHead.y - c.y) <= 1) Fn.damagePlayer(now, 1);
            return Fn.generateLightningBolt(tx + (Math.random() - 0.5) * 50, FINAL_YMIN * S.cellSize - 60, tx, ty);
          });
          window.SnakeAudio.playStormStrike();
          S.shakeIntensity = Math.max(S.shakeIntensity, 6);
        }
      });
      p3.lightningWaves = p3.lightningWaves.filter((lw) => !lw.struck || now < lw.strikeUntil);
      p3.orbitals = updateBossOrbitalsList(p3.orbitals, now, hx, hy, () => Fn.damagePlayer(now, 1));

      // Дополнительные паттерны всех атак игры
      p3.judgements.forEach((j) => {
        if (!j.boomed && now - j.startTime >= j.warnMs) {
          j.boomed = true;
          j.boomUntil = now + 380;
          window.SnakeAudio.playMinosJudgementBoom();
          S.shakeIntensity = Math.max(S.shakeIntensity, 10);
          Fn.spawnRing(j.cx, j.cy, '#00e5ff', j.radius * 1.1);
          Fn.spawnParticles(j.cx, j.cy, '#ffd60a', 14, 180, 3.2);
          if (Math.hypot(hx - j.cx, hy - j.cy) <= j.radius) Fn.damagePlayer(now, 1);
        }
      });
      p3.judgements = p3.judgements.filter((j) => !j.boomed || now < j.boomUntil);

      p3.knightSlashes.forEach((ks) => {
        const el = now - ks.startTime;
        if (el >= ks.warnMs && !ks.slashed) {
          ks.slashed = true;
          window.SnakeAudio.playBossSwordSlash();
          S.shakeIntensity = Math.max(S.shakeIntensity, 7);
          if (distToSegment(hx, hy, ks.x1, ks.y1, ks.x2, ks.y2) <= S.cellSize * 0.58) Fn.damagePlayer(now, 1);
        }
      });
      p3.knightSlashes = p3.knightSlashes.filter((ks) => now - ks.startTime < ks.warnMs + ks.cutMs);

      p3.knightStars.forEach((st) => {
        if (st.homingTurnAt && !st.turned && now >= st.homingTurnAt) {
          st.turned = true;
          const spd = Math.hypot(st.vx, st.vy) || 260;
          const stAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'random') : { x: hx, y: hy, hidden: false };
          const tx = stAim.hidden ? stAim.x : stAim.x + S.dir.x * S.cellSize * 2;
          const ty = stAim.hidden ? stAim.y : stAim.y + S.dir.y * S.cellSize * 2;
          const nAng = Math.atan2(ty - st.y, tx - st.x);
          st.vx = Math.cos(nAng) * spd * 1.06;
          st.vy = Math.sin(nAng) * spd * 1.06;
          Fn.spawnRing(st.x, st.y, '#ff2a55', S.cellSize * 0.9);
        }
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        st.rot += st.vrot * dt;
        if (Math.hypot(hx - st.x, hy - st.y) <= S.cellSize * 0.52) {
          Fn.damagePlayer(now, 1);
          st.dead = true;
        }
      });
      p3.knightStars = p3.knightStars.filter(
        (st) => !st.dead && st.x >= (FINAL_XMIN - 4) * S.cellSize && st.x <= (FINAL_XMAX + 4) * S.cellSize && st.y >= (FINAL_YMIN - 4) * S.cellSize && st.y <= (FINAL_YMAX + 4) * S.cellSize
      );

      p3.fireStrips.forEach((fs) => {
        const el = now - fs.startAt;
        if (el >= fs.warnMs && !fs.played) {
          fs.played = true;
          window.SnakeAudio.playFireStrip();
        }
        if (el >= fs.warnMs && el < fs.warnMs + fs.activeMs) {
          if (fs.horizontal ? pHead.y === fs.posCell : pHead.x === fs.posCell) Fn.damagePlayer(now, 1);
        }
      });
      p3.fireStrips = p3.fireStrips.filter((fs) => now - fs.startAt < fs.warnMs + fs.activeMs);

      p3.hailDrops.forEach((hd) => {
        const el = now - hd.startAt;
        if (el >= hd.warnMs && !hd.impacted) {
          hd.y += hd.vy * dt;
          if (hd.y >= hd.targetY) {
            hd.impacted = true;
            Fn.spawnParticles(hd.x, hd.targetY, '#a8e6ff', 8, 120, 2.5);
            if (Math.abs(pHead.x - hd.tx) <= 1 && Math.abs(pHead.y - hd.ty) <= 1) Fn.damagePlayer(now, 1);
          }
        }
      });
      p3.hailDrops = p3.hailDrops.filter((hd) => !hd.impacted);

      p3.mines.forEach((mn) => {
        const el = now - mn.startAt;
        if (el >= mn.fuseMs && !mn.exploded) {
          mn.exploded = true;
          mn.blastUntil = now + 320;
          const mpx = (mn.tx + 0.5) * S.cellSize;
          const mpy = (mn.ty + 0.5) * S.cellSize;
          window.SnakeAudio.playExplosion(false);
          Fn.spawnParticles(mpx, mpy, '#ff5722', 12, 160, 3);
          Fn.spawnRing(mpx, mpy, '#ff9800', S.cellSize * 2);
          if (Math.abs(pHead.x - mn.tx) <= 1 && Math.abs(pHead.y - mn.ty) <= 1) Fn.damagePlayer(now, 1);
        }
      });
      p3.mines = p3.mines.filter((mn) => !mn.exploded || now < mn.blastUntil);

      p3.flameCones.forEach((fc) => {
        const el = now - fc.startAt;
        if (el >= fc.warnMs && !fc.played) {
          fc.played = true;
          window.SnakeAudio.playFireStrip();
        }
        if (el >= fc.warnMs && el < fc.warnMs + fc.activeMs) {
          const dx = hx - fc.ox;
          const dy = hy - fc.oy;
          const dist = Math.hypot(dx, dy);
          if (dist <= fc.length) {
            const ang = Math.atan2(dy, dx);
            const diffAng = Math.abs(Math.atan2(Math.sin(ang - fc.angle), Math.cos(ang - fc.angle)));
            if (diffAng <= fc.spread) Fn.damagePlayer(now, 1);
          }
        }
      });
      p3.flameCones = p3.flameCones.filter((fc) => now - fc.startAt < fc.warnMs + fc.activeMs);

      // Пепел финальной арены
      if (p3.arenaAsh.length < 28 && Math.random() < 0.45) {
        p3.arenaAsh.push({
          x: (FINAL_XMIN + Math.random() * (FINAL_XMAX - FINAL_XMIN + 1)) * S.cellSize,
          y: (FINAL_YMIN + Math.random() * (FINAL_YMAX - FINAL_YMIN + 1)) * S.cellSize,
          vx: -18 - Math.random() * 24,
          vy: -14 - Math.random() * 18,
          size: 1.5 + Math.random() * 2.5,
          alpha: 0.25 + Math.random() * 0.4,
          bornAt: now,
          lifeMs: 2600 + Math.random() * 1400,
        });
      }
      p3.arenaAsh.forEach((a) => {
        a.x += a.vx * dt;
        a.y += a.vy * dt;
      });
      p3.arenaAsh = p3.arenaAsh.filter((a) => now - a.bornAt < a.lifeMs);

      // Общие мечи, лазеры и рикошеты босса
      updateBossCommonProjectiles(b, now, dt, hx, hy);
      if (!S.snakeBoss || S.state !== 'playing') return;

      // Снайперы + След Мидаса (обновляем по оригинальной логике)
      if (p3.snipers && p3.snipers.length > 0) {
        const pb = getPhase3PlayableBounds(p3);
        p3.snipers.forEach((sn) => {
          if (now < sn.startAt) return;
          if (sn.subPhase === 'track') {
            const k = 1 - Math.exp(-sn.trackSpeed * dt);
            const snAim = Fn.getAimTargetPx
              ? Fn.getAimTargetPx(hx, hy, 'boss_sniper', { xMin: (pb.xL + 0.5) * S.cellSize, xMax: (pb.xR + 0.5) * S.cellSize, yMin: (pb.yT + 0.5) * S.cellSize, yMax: (pb.yB + 0.5) * S.cellSize })
              : { x: hx, y: hy, hidden: false };
            const aimX = snAim.hidden ? snAim.x : (sn.isHell ? snAim.x + S.dir.x * S.cellSize * 1.5 : snAim.x);
            const aimY = snAim.hidden ? snAim.y : (sn.isHell ? snAim.y + S.dir.y * S.cellSize * 1.5 : snAim.y);
            sn.rx = lerp(sn.rx, clamp(aimX, (pb.xL + 0.5) * S.cellSize, (pb.xR + 0.5) * S.cellSize), k);
            sn.ry = lerp(sn.ry, clamp(aimY, (pb.yT + 0.5) * S.cellSize, (pb.yB + 0.5) * S.cellSize), k);
            if (now - sn.phaseAt >= sn.trackMs) {
              sn.subPhase = 'lock';
              sn.phaseAt = now;
              if (window.SnakeAudio.playSniperLock) window.SnakeAudio.playSniperLock();
            }
          } else if (sn.subPhase === 'lock') {
            if (now - sn.phaseAt >= sn.lockMs) {
              sn.subPhase = 'done';
              sn.phaseAt = now;
              const dx = sn.rx - sn.ox;
              const dy = sn.ry - sn.oy;
              const len = Math.max(1, Math.hypot(dx, dy));
              const ux = dx / len;
              const uy = dy / len;
              const ammo = sn.currentAmmo;
              if (window.SnakeAudio.playSniperShot) window.SnakeAudio.playSniperShot(ammo);
              S.shakeIntensity = Math.max(S.shakeIntensity, ammo === 'explosive' || ammo === 'railgun' ? 8 : 5);
              if (ammo === 'railgun') {
                const ex = sn.ox + ux * 1500;
                const ey = sn.oy + uy * 1500;
                sn.rails.push({ x1: sn.ox, y1: sn.oy, x2: ex, y2: ey, born: now, life: 680 });
                if (distToSegment(hx, hy, sn.ox, sn.oy, ex, ey) <= S.cellSize * 0.65) {
                  Fn.damagePlayer(now, 1, { parryable: true });
                }
              } else if (ammo === 'explosive') {
                const blastR = sn.isHell ? S.cellSize * 3.0 : S.cellSize * 2.4;
                sn.tracers.push({ pts: [{ x: sn.ox, y: sn.oy }, { x: sn.rx, y: sn.ry }], col: '#f97316', width: 5, born: now, life: 300 });
                sn.explosions.push({ x: sn.rx, y: sn.ry, r: blastR, born: now, life: 480 });
                if (window.SnakeAudio.playBoom) window.SnakeAudio.playBoom();
                if (Math.hypot(hx - sn.rx, hy - sn.ry) <= blastR) Fn.damagePlayer(now, 1, { parryable: true });
              } else {
                sn.tracers.push({ pts: [{ x: sn.ox, y: sn.oy }, { x: sn.rx, y: sn.ry }], col: '#fbbf24', width: 4.5, born: now, life: 280 });
                Fn.spawnRing(sn.rx, sn.ry, '#fbbf24', S.cellSize * 1.8);
                if (Math.hypot(hx - sn.rx, hy - sn.ry) <= S.cellSize * 0.92) Fn.damagePlayer(now, 1, { parryable: true });
              }
              const txCell = clamp(Math.floor(sn.rx / S.cellSize), pb.xL, pb.xR);
              const tyCell = clamp(Math.floor(sn.ry / S.cellSize), pb.yT, pb.yB);
              const offsets = sn.midasOffsets || [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
              offsets.forEach(([ox, oy]) => {
                const gx = txCell + ox;
                const gy = tyCell + oy;
                if (gx >= pb.xL && gx <= pb.xR && gy >= pb.yT && gy <= pb.yB) {
                  p3.midasCells.push({ x: gx, y: gy, born: now, solidifyAt: now + 340, expiresAt: now + 2600 });
                }
              });
            }
          }
          sn.tracers = sn.tracers.filter((tr) => now - tr.born < tr.life);
          sn.explosions = sn.explosions.filter((ex) => now - ex.born < ex.life);
          sn.rails = sn.rails.filter((r) => now - r.born < r.life);
        });
        if (!S.snakeBoss || S.state !== 'playing') return;
        p3.snipers = p3.snipers.filter(
          (sn) => sn.subPhase !== 'done' || sn.tracers.length > 0 || sn.explosions.length > 0 || sn.rails.length > 0
        );
      }

      if (p3.midasCells && p3.midasCells.length > 0) {
        p3.midasCells = p3.midasCells.filter((mc) => now < mc.expiresAt);
        const hitGold = p3.midasCells.find((mc) => now >= mc.solidifyAt && mc.x === pHead.x && mc.y === pHead.y);
        if (hitGold) {
          hitGold.expiresAt = now;
          if (window.SnakeAudio.playMidasTouch) window.SnakeAudio.playMidasTouch();
          Fn.spawnRing(hx, hy, '#fbbf24', S.cellSize * 1.8);
          Fn.damagePlayer(now, 1);
          if (!S.snakeBoss || S.state !== 'playing') return;
        }
      }

      // Тетрис-обвал
      if (p3.tetrisBlocks && p3.tetrisBlocks.length > 0) {
        p3.tetrisBlocks.forEach((tb) => {
          const el = now - tb.startAt;
          if (el < tb.warnMs) return;
          const dropEl = el - tb.warnMs;
          const fallT = clamp(dropEl / tb.dropMs, 0, 1);
          tb.curY = lerp(tb.startY, tb.landY, fallT);
          if (fallT >= 1 && !tb.landed) {
            tb.landed = true;
            window.SnakeAudio.playRockImpact();
            S.shakeIntensity = Math.max(S.shakeIntensity, 5);
            Fn.spawnParticles((tb.x + tb.w * 0.5) * S.cellSize, (tb.landY + tb.h * 0.5) * S.cellSize, tb.color, 10, 140, 3);
          }
          const topY = tb.curY;
          if (pHead.x >= tb.x && pHead.x < tb.x + tb.w && pHead.y >= Math.floor(topY) && pHead.y < Math.ceil(topY + tb.h)) {
            const hk = `${pHead.x},${pHead.y}`;
            if (!tb.hitSet.has(hk)) {
              tb.hitSet.add(hk);
              Fn.damagePlayer(now, 1);
            }
          }
        });
        if (!S.snakeBoss || S.state !== 'playing') return;
        p3.tetrisBlocks = p3.tetrisBlocks.filter((tb) => now - tb.startAt < tb.warnMs + tb.dropMs + tb.holdMs);
      }

      // Глитч-полосы и Червь-вирус
      if (p3.glitchStrips && p3.glitchStrips.length > 0) {
        p3.glitchStrips.forEach((gs) => {
          const el = now - gs.startAt;
          if (el >= gs.warnMs && !gs.played) {
            gs.played = true;
            if (window.SnakeAudio.playGlitchLock) window.SnakeAudio.playGlitchLock();
          }
          if (el >= gs.warnMs && el < gs.warnMs + gs.activeMs) {
            if (gs.cells.some((c) => c.x === pHead.x && c.y === pHead.y)) {
              Fn.damagePlayer(now, 1);
            }
          }
        });
        if (!S.snakeBoss || S.state !== 'playing') return;
        p3.glitchStrips = p3.glitchStrips.filter((gs) => now - gs.startAt < gs.warnMs + gs.activeMs);
      }

      if (p3.virusWorms && p3.virusWorms.length > 0) {
        const pb = getPhase3PlayableBounds(p3);
        p3.virusWorms.forEach((vw) => {
          if (vw.dead) return;
          while (now - vw.lastMoveAt >= vw.tickMs) {
            vw.lastMoveAt += vw.tickMs;
            vw.stepCount++;
            if (vw.stepCount % 3 === 0) {
              vw.ghosts.push({
                segs: vw.segs.map((s) => ({ ...s })),
                dx: (Math.random() - 0.5) * 10,
                dy: (Math.random() - 0.5) * 6,
                until: now + 240,
              });
            }
            const wh = vw.segs[0];
            let ny = wh.y;
            const sc = vw.steerChance !== undefined ? vw.steerChance : 0.25;
            const targetY = clamp(pHead.y + S.dir.y * (vw.leadSteps || 0), pb.yT, pb.yB);
            if (Math.random() < sc && wh.x >= pb.xL && wh.x <= pb.xR) {
              ny = clamp(wh.y + Math.sign(targetY - wh.y), pb.yT, pb.yB);
            }
            vw.segs.unshift({ x: wh.x + vw.dir.x, y: ny });
            vw.segs.pop();
          }
          vw.ghosts = vw.ghosts.filter((gh) => now < gh.until);
          if (vw.segs.some((seg) => seg.x === pHead.x && seg.y === pHead.y)) {
            vw.dead = true;
            Fn.spawnParticles(hx, hy, '#00f0ff', 14, 160, 3.2);
            Fn.damagePlayer(now, 1);
          } else if (vw.segs.every((seg) => seg.x < pb.xL - 2 || seg.x > pb.xR + 2)) {
            vw.dead = true;
          }
        });
        if (!S.snakeBoss || S.state !== 'playing') return;
        p3.virusWorms = p3.virusWorms.filter((vw) => !vw.dead);
      }

      // Чёрная дыра и Разлом (оригинальная динамика)
      if (p3.blackHoles && p3.blackHoles.length > 0) {
        p3.blackHoles.forEach((bhObj) => {
          const el = now - bhObj.bhPhaseAt;
          const cxPx = (bhObj.bhX + 0.5) * S.cellSize;
          const cyPx = (bhObj.bhY + 0.5) * S.cellSize;
          if (bhObj.bhPhase === 'warn') {
            if (el >= bhObj.warnMs) {
              bhObj.bhPhase = 'active';
              bhObj.bhPhaseAt = now;
              Fn.spawnRing(cxPx, cyPx, '#a855f7', S.cellSize * 3.5);
            }
          } else if (bhObj.bhPhase === 'active') {
            if (Math.hypot(hx - cxPx, hy - cyPx) <= S.cellSize * 1.45) {
              Fn.damagePlayer(now, 1);
              if (!S.snakeBoss || S.state !== 'playing') return;
            }
            if (now >= bhObj.nextPullAt) bhObj.nextPullAt = now + 700;
            bhObj.voidDebris.forEach((db) => {
              if (db.hit || now < db.bornAt) return;
              const t = clamp((now - db.bornAt) / db.travelMs, 0, 1);
              const ang = Math.atan2(cyPx - db.sy, cxPx - db.sx);
              db.x = lerp(db.sx, cxPx, t * 0.85) + Math.cos(ang + Math.PI / 2) * Math.sin(t * Math.PI) * 22;
              db.y = lerp(db.sy, cyPx, t * 0.85) + Math.sin(ang + Math.PI / 2) * Math.sin(t * Math.PI) * 22;
              if (t < 0.94 && Math.hypot(hx - db.x, hy - db.y) <= S.cellSize * 0.58) {
                db.hit = true;
                Fn.spawnParticles(db.x, db.y, '#e879f9', 10, 140, 3);
                Fn.damagePlayer(now, 1, { parryable: true });
              }
            });
            if (!S.snakeBoss || S.state !== 'playing') return;
            if (el >= bhObj.activeMs) {
              bhObj.bhPhase = 'collapse_warn';
              bhObj.bhPhaseAt = now;
              bhObj.voidDebris = [];
            }
          } else if (bhObj.bhPhase === 'collapse_warn') {
            if (el >= bhObj.collapseWarnMs) {
              bhObj.bhPhase = 'explode';
              bhObj.bhPhaseAt = now;
              bhObj.blastWaves = [{ startAt: now, duration: 540, hit: false, fxPlayed: false }];
              bhObj.blastRays = Array.from({ length: 16 }, (_, idx) => ({
                angle: (idx / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.16,
                lenMult: 0.72 + Math.random() * 0.45,
                width: 2 + Math.random() * 3.2,
              }));
            }
          } else if (bhObj.bhPhase === 'explode') {
            bhObj.blastWaves.forEach((bw) => {
              if (!bw.fxPlayed) {
                bw.fxPlayed = true;
                if (window.SnakeAudio.playBlackHoleExplode) window.SnakeAudio.playBlackHoleExplode();
                S.shakeIntensity = Math.max(S.shakeIntensity, 12);
                Fn.spawnRing(cxPx, cyPx, '#e879f9', bhObj.maxRingR * 0.75);
                Fn.spawnParticles(cxPx, cyPx, '#f0abfc', 22, 220, 4);
              }
              const rt = clamp((now - bw.startAt) / bw.duration, 0, 1);
              const curR = lerp(S.cellSize * 0.6, bhObj.maxRingR, easeOutCubic(rt));
              if (!bw.hit && rt < 1 && Math.abs(Math.hypot(hx - cxPx, hy - cyPx) - curR) <= S.cellSize * 0.72) {
                bw.hit = true;
                Fn.damagePlayer(now, 1, { parryable: true });
              }
            });
          }
        });
        if (!S.snakeBoss || S.state !== 'playing') return;
        p3.blackHoles = p3.blackHoles.filter(
          (bhObj) => bhObj.bhPhase !== 'explode' || bhObj.blastWaves.some((bw) => now - bw.startAt < bw.duration)
        );
      }

      if (p3.rifts && p3.rifts.length > 0) {
        p3.rifts.forEach((rf) => {
          const el = now - rf.startAt;
          if (el < 0) return;
          if (el >= rf.warnMs && !rf.cracked) {
            rf.cracked = true;
            if (window.SnakeAudio.playRiftCrack) window.SnakeAudio.playRiftCrack();
            S.shakeIntensity = Math.max(S.shakeIntensity, 8);
          }
          if (el >= rf.warnMs && el < rf.warnMs + rf.activeMs) {
            if (rf.cells.some((c) => c.x === pHead.x && c.y === pHead.y)) {
              Fn.damagePlayer(now, 1);
              if (!S.snakeBoss || S.state !== 'playing') return;
            }
          }
          if (rf.rocks) {
            rf.rocks.forEach((rk) => {
              if (!rk.impacted && now - rk.startTime >= rk.fallDuration) {
                rk.impacted = true;
                window.SnakeAudio.playRockImpact();
                const rx = (rk.tx + 0.5) * S.cellSize;
                const ry = (rk.ty + 0.5) * S.cellSize;
                Fn.spawnParticles(rx, ry, '#f97316', 10, 150, 3);
                Fn.spawnRing(rx, ry, '#fb923c', S.cellSize * 1.8);
                if (Math.abs(pHead.x - rk.tx) <= 1 && Math.abs(pHead.y - rk.ty) <= 1) Fn.damagePlayer(now, 1);
              }
            });
            rf.rocks = rf.rocks.filter((rk) => !rk.impacted);
          }
        });
        if (!S.snakeBoss || S.state !== 'playing') return;
        p3.rifts = p3.rifts.filter((rf) => now - rf.startAt < rf.warnMs + rf.activeMs || (rf.rocks && rf.rocks.length > 0));
      }

      // Флауи («Дружелюбные лепестки» + закрутка спиралью на Аду)
      if (p3.floweyRings && p3.floweyRings.length > 0) {
        p3.floweyRings.forEach((fr) => {
          const el = now - fr.startAt;
          if (el < 0) return;
          if (el >= fr.holdMs) {
            if (!fr.laughed) {
              fr.laughed = true;
              if (window.SnakeAudio.playFloweyLaugh) window.SnakeAudio.playFloweyLaugh();
            }
            fr.curR -= fr.speed * dt;
            if (fr.spinSpeed) {
              fr.petals.forEach((pt) => {
                pt.ang += fr.spinSpeed * dt;
              });
            }
          }
          fr.petals.forEach((pt) => {
            if (pt.hit) return;
            pt.x = fr.cx + Math.cos(pt.ang) * Math.max(0, fr.curR);
            pt.y = fr.cy + Math.sin(pt.ang) * Math.max(0, fr.curR);
            if (Math.hypot(hx - pt.x, hy - pt.y) <= S.cellSize * 0.56) {
              pt.hit = true;
              Fn.spawnParticles(pt.x, pt.y, '#ffffff', 8, 120, 2.5);
              Fn.damagePlayer(now, 1, { parryable: true });
            }
          });
        });
        if (!S.snakeBoss || S.state !== 'playing') return;
        p3.floweyRings = p3.floweyRings.filter((fr) => fr.curR > 10);
      }

      // Зомби PvZ (на Аду: засада + прыжок на соседнюю дорожку)
      if (p3.pvzZombies && p3.pvzZombies.length > 0) {
        const pb = getPhase3PlayableBounds(p3);
        const minPx = (pb.xL - 1.5) * S.cellSize;
        p3.pvzZombies.forEach((z) => {
          if (z.startAt && now < z.startAt) return;
          z.x -= z.speed * dt;
          if (z.jumpToY !== undefined && !z.jumped) {
            if (!z.jumpWarned && z.x <= z.jumpAtX + 95) {
              z.jumpWarned = true;
            }
            if (z.x <= z.jumpAtX) {
              z.y = lerp(z.y, z.jumpToY, Math.min(1, dt * 12));
              if (Math.abs(z.y - z.jumpToY) < 2) {
                z.y = z.jumpToY;
                z.jumped = true;
              }
            }
          }
          if (now >= z.hitCdUntil && Math.abs(hx - z.x) <= S.cellSize * 1.15 && Math.abs(hy - z.y) <= S.cellSize * 1.25) {
            z.hitCdUntil = now + 700;
            Fn.damagePlayer(now, 1, { parryable: true });
          }
        });
        if (!S.snakeBoss || S.state !== 'playing') return;
        p3.pvzZombies = p3.pvzZombies.filter((z) => z.x >= minPx);
      }

      // Judgement Cut (оригинальные разрезы, паутина трещин и стеклянные осколки) + Волны Хоумлендера + Клон-змейка
      if (p3.jcCuts && p3.jcCuts.length > 0) {
        p3.jcCuts.forEach((jc) => {
          jc.slashes.forEach((sl) => {
            if (!sl.sfxPlayed && now >= sl.spawnAt) {
              sl.sfxPlayed = true;
              if (window.SnakeAudio.playJcSlash) window.SnakeAudio.playJcSlash();
            }
          });
          if (jc.phase === 'build' && now - jc.phaseAt >= jc.buildDuration) {
            jc.phase = 'shatter';
            jc.phaseAt = now;
            if (window.SnakeAudio.playJcShatter) window.SnakeAudio.playJcShatter();
            S.flashColor = '#e0f2fe';
            S.flashAlpha = Math.max(S.flashAlpha, 0.45);
            S.shakeIntensity = Math.max(S.shakeIntensity, 12);
            const gx = hx;
            const gy = hy;
            jc.glassCracks = [];
            for (let c = 0; c < 12; c++) {
              const ang = (c / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
              const pts = [{ x: gx, y: gy }];
              let cxp = gx;
              let cyp = gy;
              for (let s = 0; s < 3; s++) {
                cxp += Math.cos(ang + (Math.random() - 0.5) * 0.3) * (45 + Math.random() * 55);
                cyp += Math.sin(ang + (Math.random() - 0.5) * 0.3) * (45 + Math.random() * 55);
                pts.push({ x: cxp, y: cyp });
              }
              jc.glassCracks.push(pts);
            }
            for (let k = 0; k < 26; k++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 140 + Math.random() * 260;
              jc.shards.push({
                x: gx + (Math.random() - 0.5) * 220,
                y: gy + (Math.random() - 0.5) * 180,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                size: 8 + Math.random() * 14,
                skew: (Math.random() - 0.5) * 0.6,
                rot: Math.random() * Math.PI * 2,
                vrot: (Math.random() - 0.5) * 12,
                until: now + 540 + Math.random() * 220,
              });
            }
            const hitLine = jc.slashes.some((sl) => distToSegment(hx, hy, sl.x1, sl.y1, sl.x2, sl.y2) <= S.cellSize * 0.54);
            if (hitLine) Fn.damagePlayer(now, 1, { parryable: true });
          } else if (jc.phase === 'shatter') {
            jc.shards.forEach((sh) => {
              sh.x += sh.vx * dt;
              sh.y += sh.vy * dt;
              sh.vx *= Math.pow(0.28, dt);
              sh.vy *= Math.pow(0.28, dt);
              sh.rot += sh.vrot * dt;
            });
            jc.shards = jc.shards.filter((sh) => now < sh.until);
          }
        });
        if (!S.snakeBoss || S.state !== 'playing') return;
        p3.jcCuts = p3.jcCuts.filter((jc) => jc.phase === 'build' || now - jc.phaseAt < jc.shatterDuration);
      }

      if (p3.shockwaves && p3.shockwaves.length > 0) {
        p3.shockwaves.forEach((sw) => {
          const p = clamp((now - sw.born) / sw.life, 0, 1);
          if (p <= 0 || p >= 1) return;
          const curR = lerp(S.cellSize * 0.8, sw.maxR, easeOutCubic(p));
          if (!sw.hit && Math.abs(Math.hypot(hx - sw.x, hy - sw.y) - curR) <= S.cellSize * 0.82) {
            sw.hit = true;
            Fn.damagePlayer(now, 1, { parryable: true });
          }
        });
        if (!S.snakeBoss || S.state !== 'playing') return;
        p3.shockwaves = p3.shockwaves.filter((sw) => now - sw.born < sw.life);
      }

      if (p3.shadowClones && p3.shadowClones.length > 0) {
        const pb = getPhase3PlayableBounds(p3);
        p3.shadowClones.forEach((sc) => {
          if (Math.random() < 0.35 && sc.segs[0]) {
            sc.smoke.push({
              x: (sc.segs[0].x + 0.5) * S.cellSize,
              y: (sc.segs[0].y + 0.5) * S.cellSize,
              r: S.cellSize * (0.28 + Math.random() * 0.22),
              born: now,
              life: 420,
            });
          }
          sc.smoke = sc.smoke.filter((sm) => now - sm.born < sm.life);
          if (!sc.emerged) {
            if (now >= sc.delayUntil) {
              sc.emerged = true;
              sc.lastStepAt = now;
              if (window.SnakeAudio.playShadowEmerge) window.SnakeAudio.playShadowEmerge();
            }
            return;
          }
          while (sc.stepsLeft > 0 && now - sc.lastStepAt >= sc.stepDurMs) {
            sc.lastStepAt += sc.stepDurMs;
            sc.stepsLeft--;
            sc.prevSegs = sc.segs.map((s) => ({ ...s }));
            const ch = sc.segs[0];
            const tx = clamp(pHead.x + S.dir.x * (sc.leadSteps || 0), pb.xL, pb.xR);
            const ty = clamp(pHead.y + S.dir.y * (sc.leadSteps || 0), pb.yT, pb.yB);
            const dx = tx - ch.x;
            const dy = ty - ch.y;
            let cand = Math.abs(dx) >= Math.abs(dy)
              ? { x: Math.sign(dx) || 1, y: 0 }
              : { x: 0, y: Math.sign(dy) || 1 };
            if (cand.x === -sc.cloneDir.x && cand.y === -sc.cloneDir.y) {
              cand = cand.x !== 0 ? { x: 0, y: Math.sign(dy) || 1 } : { x: Math.sign(dx) || 1, y: 0 };
            }
            sc.cloneDir = cand;
            sc.segs.unshift({ x: clamp(ch.x + cand.x, pb.xL, pb.xR), y: clamp(ch.y + cand.y, pb.yT, pb.yB) });
            sc.segs.pop();
          }
          if (sc.segs.some((seg) => seg.x === pHead.x && seg.y === pHead.y)) {
            sc.stepsLeft = 0;
            Fn.damagePlayer(now, 1, { parryable: true });
          }
        });
        if (!S.snakeBoss || S.state !== 'playing') return;
        p3.shadowClones = p3.shadowClones.filter((sc) => !sc.emerged || sc.stepsLeft > 0);
      }

      // Эскалация от оставшейся стамины: зоны обрушения и лазеры из глаз по траектории
      p3.voidZones.forEach((vz) => {
        if (!vz.collapsed && now - vz.startAt >= vz.warnMs) {
          vz.collapsed = true;
          vz.collapsedAt = now;
          S.shakeIntensity = Math.max(S.shakeIntensity, 16);
          window.SnakeAudio.playFloorCollapse();
          const cx = ((vz.xMin + vz.xMax) * 0.5 + 0.5) * S.cellSize;
          const cy = ((vz.yMin + vz.yMax) * 0.5 + 0.5) * S.cellSize;
          Fn.spawnParticles(cx, cy, '#64748b', 18, 160, 4);
        }
        if (vz.collapsed && pHead.x >= vz.xMin && pHead.x <= vz.xMax && pHead.y >= vz.yMin && pHead.y <= vz.yMax) {
          Fn.damagePlayer(now, 1);
          Fn.spawnRing(hx, hy, '#ef4444', 36);
          S.snake[0].y = pHead.y < 14 ? vz.yMax + 1 : vz.yMin - 1;
          S.snake[0].x = clamp(S.snake[0].x, FINAL_XMIN + 1, (p3.boneFence.length ? p3.boneFence[0].x - 1 : FINAL_XMAX - 7));
          S.prevSnake = S.snake.map((s) => ({ ...s }));
        }
      });

      p3.eyeSweeps.forEach((es) => {
        const el = now - es.startAt;
        if (el >= es.warnMs && !es.played) {
          es.played = true;
          window.SnakeAudio.playHomelanderZap();
          S.shakeIntensity = Math.max(S.shakeIntensity, 6);
        }
        if (el >= es.warnMs && el < es.warnMs + es.fireMs) {
          const t = clamp((el - es.warnMs) / es.fireMs, 0, 1);
          const sweepPt = evalPhase3EyeSweepPos(es, t);
          if (distToSegment(hx, hy, bpx, bpy, sweepPt.x, sweepPt.y) <= S.cellSize * 0.65) {
            Fn.damagePlayer(now, 1, { parryable: true });
          }
          if (now - es.lastSparkAt >= 65) {
            es.lastSparkAt = now;
            Fn.spawnParticles(sweepPt.x, sweepPt.y, '#ff9500', 4, 95, 2.5);
          }
        }
      });
      p3.eyeSweeps = p3.eyeSweeps.filter((es) => now - es.startAt < es.warnMs + es.fireMs);

      if (p3.bhStage === 'barrage') {
        const pt = getPhase3DiffTuning();
        p3.stamina = Math.max(1, p3.stamina - (100 / p3.staminaDurationSec) * dt);
        if (p3.stamina <= 75 && p3.escalationTier < 1) {
          p3.escalationTier = 1;
          p3.nextEscalationEyeAt = now + 500;
          window.SnakeAudio.playBossRoar(false);
          if (pt.eyeMinTier <= 1) {
            Fn.showEventToast('⚡ СТАМИНА 75%: ТЕМП РАСТЁТ!', 'Змея 2 подключает лазеры из глаз по траектории!', '#ff9500');
          } else {
            Fn.showEventToast('⚡ СТАМИНА 75%: ВТОРОЕ ДЫХАНИЕ!', 'Держи ритм — волны чуть ускоряются!', '#ffd60a');
          }
        }
        if (p3.stamina <= 50 && p3.escalationTier < 2) {
          p3.escalationTier = 2;
          S.flashColor = '#ff3b30';
          S.flashAlpha = 0.28;
          S.shakeIntensity = pt.maxVoids > 0 ? 13 : 7;
          window.SnakeAudio.playBossShellCrack();
          window.SnakeAudio.playBossRoar(pt.maxVoids > 0);
          if (pt.maxVoids >= 1 && p3.voidZones.length < pt.maxVoids) {
            spawnPhase3EscalationVoid(now, b, p3, pHead);
          }
          if (pt.orbitalTier2Count > 0) {
            spawnPhase3EscalationOrbitals(now, b, p3, pHead, pt.orbitalTier2Count);
          }
          p3.nextWaveAt = Math.max(p3.nextWaveAt, now + (pt.comboLevel <= 1 ? 750 : 1050));
          p3.nextEscalationOrbitalAt = now + pt.orbitalTier2Cd;
          p3.nextEscalationEyeAt = Math.max(p3.nextEscalationEyeAt, now + 1550);
          if (pt.maxVoids >= 1) {
            Fn.showEventToast('🔥 СТАМИНА 50%: КРАХ ПЛИТ И ОРБИТАЛКИ!', 'Край арены обрушивается — следи за метками и залпами!', '#ff3b30');
          } else if (pt.eyeMinTier <= 2) {
            Fn.showEventToast('🔥 СТАМИНА 50%: ЛАЗЕРЫ ИЗ ГЛАЗ!', 'Появились редкие лазерные развёртки!', '#ff9500');
          } else {
            Fn.showEventToast('🔥 СТАМИНА 50%: ПОЛОВИНА ПОЗАДИ!', 'Продолжай уклоняться!', '#ffd60a');
          }
        }
        if (p3.stamina <= 25 && p3.escalationTier < 3) {
          p3.escalationTier = 3;
          S.impactFrameUntil = getGameNow() + 110;
          S.flashColor = '#ffffff';
          S.flashAlpha = 0.36;
          S.shakeIntensity = pt.maxVoids > 0 ? 18 : 9;
          window.SnakeAudio.playExplosion(pt.maxVoids > 0);
          window.SnakeAudio.playBossRoar(true);
          if (p3.voidZones.length < pt.maxVoids) {
            const firstWasTop = p3.voidZones.length > 0 && p3.voidZones[0].yMin === FINAL_YMIN;
            spawnPhase3EscalationVoid(now, b, p3, pHead, p3.voidZones.length > 0 ? !firstWasTop : undefined);
          }
          if (pt.orbitalTier3Count > 0) {
            spawnPhase3EscalationOrbitals(now, b, p3, pHead, pt.orbitalTier3Count);
          }
          p3.nextWaveAt = Math.max(p3.nextWaveAt, now + (pt.comboLevel <= 1 ? 800 : 1150));
          p3.nextEscalationOrbitalAt = now + pt.orbitalTier3Cd;
          p3.nextEscalationEyeAt = now + 1050;
          if (pt.maxVoids >= 2) {
            Fn.showEventToast(
              pt.zigzagEyeAt25 ? '☄️ СТАМИНА 25%: БЕЗУМИЕ АДА!' : '☄️ СТАМИНА 25%: ФИНАЛЬНАЯ ЭСКАЛАЦИЯ!',
              pt.zigzagEyeAt25 ? 'Зигзаг-лазеры, двойной обвал и шквал орбиталок!' : 'Обвал арены, орбиталки и прицельные лазеры из глаз!',
              '#ffd60a'
            );
          } else {
            Fn.showEventToast('✨ СТАМИНА 25%: ПОСЛЕДНИЙ НАТИСК!', 'Осталось совсем немного до рывка!', '#ffd60a');
          }
        }
        if (p3.escalationTier >= pt.eyeMinTier && now >= p3.nextEscalationEyeAt) {
          const eyeCd = p3.escalationTier >= 3 ? pt.eyeCd3 : p3.escalationTier === 2 ? pt.eyeCd2 : pt.eyeCd1;
          p3.nextEscalationEyeAt = now + eyeCd;
          const isDual = (p3.escalationTier >= 3 && pt.dualEyeAt25) || (p3.escalationTier === 2 && pt.dualEyeAt50);
          const isZigzag = p3.escalationTier >= 3 && pt.zigzagEyeAt25;
          spawnPhase3EyeSweep(now, b, p3, pHead, isDual, isZigzag);
        }
        if (p3.escalationTier >= 2 && now >= p3.nextEscalationOrbitalAt) {
          const orbCd = p3.escalationTier >= 3 ? pt.orbitalTier3Cd : pt.orbitalTier2Cd;
          const orbCnt = p3.escalationTier >= 3 ? pt.orbitalTier3Count : pt.orbitalTier2Count;
          p3.nextEscalationOrbitalAt = now + orbCd;
          if (orbCnt > 0) {
            spawnPhase3EscalationOrbitals(now, b, p3, pHead, orbCnt);
          }
        }
        syncBossHUD();
        if (now >= p3.nextWaveAt && !(b.empGlitchUntil && getGameNow() < b.empGlitchUntil)) {
          const mults = pt.waveTierMults || [1.0, 0.94, 0.88, 0.81];
          const tierMult = mults[clamp(p3.escalationTier, 0, mults.length - 1)];
          p3.nextWaveAt = now + Math.max(580, Math.round(pt.waveBaseMs * tierMult));
          spawnPhase3BulletHellWave(now, b, p3, pHead);
        }
        if (p3.stamina <= 1) {
          p3.stamina = 1;
          p3.bhStage = 'dash_warn';
          // Снимаем снаряды и костяную ограду для честного финального рывка!
          clearPhase3Hazards(b, p3);
          const ang = Math.atan2(hy - bpy, hx - bpx);
          p3.finalDash = {
            startAt: now,
            trackMs: pt.dashTrackMs,
            warnMs: pt.dashWarnMs,
            dashSpeed: pt.dashSpeed,
            feintAt: pt.dashFeint ? pt.dashFeintAt : 0,
            feinted: false,
            sx: bpx,
            sy: bpy,
            ex: FINAL_XMIN * S.cellSize + S.cellSize,
            ey: clamp(bpy + Math.tan(ang) * (FINAL_XMIN * S.cellSize - bpx), FINAL_YMIN * S.cellSize + S.cellSize * 2, FINAL_YMAX * S.cellSize - S.cellSize * 2),
          };
          window.SnakeAudio.playBossRoar(true);
          syncBossHUD();
          Fn.showEventToast('⚡ СТАМИНА 1% — ОТЧАЯННЫЙ РЫВОК!', 'ПОДСТАВЬ ХВОСТ ИЛИ ТЕЛО (НЕ ГОЛОВУ) НА ЛИНИЮ УДАРА!', '#ffd60a');
        }
      } else if (p3.bhStage === 'dash_warn' && p3.finalDash) {
        const fd = p3.finalDash;
        const el = now - fd.startAt;
        if (el < (fd.trackMs || 580)) {
          const fdAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'boss_ram') : { x: hx, y: hy };
          const dx = fdAim.x - bpx;
          const dy = fdAim.y - bpy;
          const dist = Math.hypot(dx, dy) || 1;
          fd.ex = clamp(bpx + (dx / dist) * (S.cellSize * 28), FINAL_XMIN * S.cellSize + S.cellSize, (FINAL_XMAX - 1) * S.cellSize);
          fd.ey = clamp(bpy + (dy / dist) * (S.cellSize * 28), FINAL_YMIN * S.cellSize + S.cellSize, FINAL_YMAX * S.cellSize - S.cellSize);
        } else if (fd.feintAt && !fd.feinted && el >= fd.feintAt) {
          // На Аду босс делает обманный финт, меняя угол за ~1с до удара!
          fd.feinted = true;
          const oldAng = Math.atan2(fd.ey - fd.sy, fd.ex - fd.sx);
          const fdAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'boss_ram') : { x: hx, y: hy, hidden: false };
          const leadTargetX = fdAim.hidden ? fdAim.x : fdAim.x + S.dir.x * S.cellSize * 4;
          const leadTargetY = fdAim.hidden ? fdAim.y : fdAim.y + S.dir.y * S.cellSize * 4;
          let newAng = Math.atan2(leadTargetY - bpy, leadTargetX - bpx);
          const diffAng = Math.atan2(Math.sin(newAng - oldAng), Math.cos(newAng - oldAng));
          if (Math.abs(diffAng) < 0.28) {
            const arenaMidY = ((FINAL_YMIN + FINAL_YMAX) * 0.5 + 0.5) * S.cellSize;
            newAng = oldAng + (hy < arenaMidY ? -0.45 : 0.45);
          }
          fd.ex = clamp(bpx + Math.cos(newAng) * (S.cellSize * 28), FINAL_XMIN * S.cellSize + S.cellSize, (FINAL_XMAX - 1) * S.cellSize);
          fd.ey = clamp(bpy + Math.sin(newAng) * (S.cellSize * 28), FINAL_YMIN * S.cellSize + S.cellSize, FINAL_YMAX * S.cellSize - S.cellSize);
          window.SnakeAudio.playGlitchWarn();
          Fn.spawnRing(fd.sx, fd.sy, '#bf5af2', S.cellSize * 2.2);
          Fn.showEventToast('🎭 ФИНТ РЫВКА!', 'Змея сменила направление удара — перехвати новую линию!', '#bf5af2');
        }
        if (el >= (fd.warnMs || 1750)) {
          p3.bhStage = 'dash_fly';
          fd.flyStartAt = now;
          window.SnakeAudio.playBossSwordSlash();
          S.shakeIntensity = 12;
        }
      } else if (p3.bhStage === 'dash_fly' && p3.finalDash) {
        const fd = p3.finalDash;
        const pt = getPhase3DiffTuning();
        const el = now - fd.flyStartAt;
        const totalDist = Math.hypot(fd.ex - fd.sx, fd.ey - fd.sy) || 1;
        const dashT = clamp((el * (fd.dashSpeed || 540)) / 1000 / totalDist, 0, 1);
        const cx = lerp(fd.sx, fd.ex, dashT);
        const cy = lerp(fd.sy, fd.ey, dashT);
        const prevCx = fd.prevX !== undefined ? fd.prevX : fd.sx;
        const prevCy = fd.prevY !== undefined ? fd.prevY : fd.sy;
        b.bossPxOverride = b.segments.map((_, idx) => ({
          x: lerp(cx, fd.sx, Math.min(1, idx * 0.12)),
          y: lerp(cy, fd.sy, Math.min(1, idx * 0.12)),
        }));

        // Проверяем перехват телом/хвостом (i >= 1) с защитой от проскока — ПОБЕДА!
        let tailCaught = false;
        for (let i = 1; i < S.snake.length; i++) {
          const sx = (S.snake[i].x + 0.5) * S.cellSize;
          const sy = (S.snake[i].y + 0.5) * S.cellSize;
          if (distToSegment(sx, sy, prevCx, prevCy, cx, cy) <= S.cellSize * 0.95) {
            tailCaught = true;
            break;
          }
        }
        fd.prevX = cx;
        fd.prevY = cy;
        if (tailCaught) {
          triggerBossStage3VictoryDissolve(now, b);
          return;
        }

        // Промах (удар в голову или вылет за арену): откидываем, ожог и короткий рывок обратно на 1%
        if (Math.hypot(cx - hx, cy - hy) <= S.cellSize * 0.78 || dashT >= 1) {
          b.bossPxOverride = null;
          p3.finalDash = null;
          p3.bhStage = 'barrage';
          p3.stamina = pt.missRecoverStamina || 22;
          p3.staminaDurationSec = pt.missRecoverSec || 6.5;
          p3.escalationTier = pt.maxVoids > 0 ? 2 : 1;
          p3.nextEscalationOrbitalAt = now + 950;
          p3.nextEscalationEyeAt = now + 1150;
          p3.boneFence = buildPhase3BoneFence();
          p3.nextWaveAt = now + (pt.comboLevel === 0 ? 750 : 480);
          S.snake[0].x = clamp(S.snake[0].x - 2, FINAL_XMIN + 1, p3.boneFence[0].x - 1);
          S.prevSnake = S.snake.map((s) => ({ ...s }));
          Fn.damagePlayer(now, 1);
          Fn.applyPlayerBurn(now, pt.missBurnMs || 6000);
          Fn.spawnRing(hx, hy, '#ff3b30', 48);
          window.SnakeAudio.playExplosion(false);
          S.shakeIntensity = 14;
          syncBossHUD();
          Fn.showEventToast('💥 ПРОМАХ В РЫВКЕ!', 'Змея отступила (-1 ❤️) — короткий натиск до нового рывка!', '#ff5722');
        }
      }
      return;
    }

    if (b.subState === 'phase3_dissolve') {
      const el = now - p3.dissolveStartAt;
      const segs = p3.dissolveSegs || [];
      const centerPos = {
        x: Math.floor((FINAL_XMIN + FINAL_XMAX - 6) / 2),
        y: Math.floor((FINAL_YMIN + FINAL_YMAX) / 2),
      };
      const cpx = (centerPos.x + 0.5) * S.cellSize;
      const cpy = (centerPos.y + 0.5) * S.cellSize;

      p3.dissolveShards.forEach((sh) => {
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.vx *= 0.965;
        sh.vy -= 26 * dt; // лёгкие угли и осколки уносятся вверх
        sh.rot += sh.vrot * dt;
      });
      p3.dissolveShards = p3.dissolveShards.filter((sh) => now - sh.bornAt < sh.lifeMs);

      if (el < 750 && segs.length > 0) {
        // Стадия A: тремор и белые трещины по всей змее
        const j = 2 + (el / 750) * 5;
        b.bossPxOverride = segs.map((pt, idx) => ({
          x: pt.x + Math.sin(now * 0.1 + idx * 1.7) * j,
          y: pt.y + Math.cos(now * 0.12 + idx * 2.1) * j,
        }));
      } else if (el < 2350) {
        // Стадия B: последовательный распад сегментов (от хвоста к голове или наоборот)
        const frac = clamp((el - 750) / 1500, 0, 1);
        const targetCount = Math.min(segs.length, Math.floor(frac * segs.length + 0.001));
        while (p3.dissolvedCount < targetCount && p3.dissolvedCount < segs.length) {
          const pt = segs[p3.dissolvedCount];
          p3.dissolvedCount++;
          for (let k = 0; k < 14; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 40 + Math.random() * 170;
            p3.dissolveShards.push({
              x: pt.x + (Math.random() - 0.5) * 10,
              y: pt.y + (Math.random() - 0.5) * 10,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 45,
              size: 4 + Math.random() * 7,
              col: k % 3 === 0 ? '#ffffff' : k % 3 === 1 ? '#ffd60a' : '#ff2a55',
              rot: Math.random() * Math.PI * 2,
              vrot: (Math.random() - 0.5) * 8,
              bornAt: now,
              lifeMs: 2100 + Math.random() * 500,
            });
          }
          Fn.spawnRing(pt.x, pt.y, p3.dissolvedCount >= segs.length ? '#ffffff' : '#ffd60a', p3.dissolvedCount >= segs.length ? 68 : 34);
          S.shakeIntensity = Math.max(S.shakeIntensity, p3.dissolvedCount >= segs.length ? 18 : 8);
          if (p3.dissolvedCount >= segs.length) {
            window.SnakeAudio.playExplosion(true);
            window.SnakeAudio.playBossShellCrack();
          } else {
            window.SnakeAudio.playBossCloneDeath();
          }
        }
        const remaining = segs.slice(p3.dissolvedCount);
        b.bossPxOverride = remaining.map((pt, idx) => ({
          x: pt.x + Math.sin(now * 0.14 + idx) * 4,
          y: pt.y + Math.cos(now * 0.14 + idx) * 4,
        }));
        b.camOverride = {
          x: lerp(segs[0].x, cpx, 0.35 + frac * 0.65),
          y: lerp(segs[0].y, cpy, 0.35 + frac * 0.65),
        };
        b.camZoom = lerp(1.12, 1.08, frac);
      } else if (!p3.victoryApple) {
        // Стадия C: радужный небесный столп сходится в центр и рождает финальное яблоко!
        b.bossPxOverride = [];
        b.camOverride = { x: cpx, y: cpy };
        const rayT = clamp((el - 2350) / 850, 0, 1);
        b.camZoom = lerp(1.08, 1.0, rayT);
        if (el >= 3200) {
          p3.victoryApple = { x: centerPos.x, y: centerPos.y, spawnedAt: now };
          // Открываем обратный проход 3.2 -> Синяя арена для опционального Пожирателя Богов
          S.snake2DefeatedInRun = true;
          S.finalSealed = false;
          S.escapeDoorOpen = true;
          S.surviveDoorOpen = true;
          b.camOverride = null;
          b.camZoom = 1;
          S.lastTickTime = getGameNow();
          S.flashColor = '#ffd60a';
          S.flashAlpha = 0.72;
          S.shakeIntensity = 14;
          Fn.spawnRing(cpx, cpy, '#ffd60a', 92);
          window.SnakeAudio.playBossPowerUp();
          window.SnakeAudio.playMinecraftApple();
          syncBossHUD();
          Fn.showEventToast(
            '🌈 ЗМЕЯ 2 РАССЫПАЛАСЬ В ПРАХ!',
            'Съешь яблоко для победы ИЛИ вернись на Синюю арену к секретному боссу!',
            '#ffd60a'
          );
        }
      }
    }
  }

  function spawnBossPhase3Reactors(b) {
    const anchors = [
      { x: 96, y: 6 },
      { x: 114, y: 8 },
      { x: 104, y: 24 },
    ];
    const pHead = S.snake[0] || { x: 100, y: 15 };
    return anchors.map((pt, idx) => {
      let rx = pt.x;
      let ry = pt.y;
      if (Math.hypot(rx - pHead.x, ry - pHead.y) < 4) {
        rx = clamp(rx + (rx < 104 ? 6 : -6), BOSS_XMIN + 4, BOSS_XMAX - 4);
      }
      return { x: rx, y: ry, destroyed: false, pulseOffset: idx * 1.4 };
    });
  }

  function getPhase3DiffTuning() {
    const table = {
      ultra_easy: {
        tierIdx: 0,
        waveBaseMs: 2500,
        waveTierMults: [1.0, 0.96, 0.93, 0.90],
        speedBase: 0.58, speedStep: 0.02, speedCap: 0.65,
        countScaleBase: 0.42, countScaleStep: 0.03, waveCountCap: 0.52,
        warnMult: 1.55,
        comboLevel: 0,
        voidRows: 0, maxVoids: 0,
        orbitalTier2Count: 0, orbitalTier3Count: 0, orbitalRadius: 0.85,
        orbitalTier2Cd: 6000, orbitalTier3Cd: 5000,
        eyeMinTier: 99, eyeCd1: 6500, eyeCd2: 5800, eyeCd3: 5200, eyeWarnMs: 1150, eyeFireMs: 1150,
        dualEyeAt50: false, dualEyeAt25: false, zigzagEyeAt25: false,
        dashTrackMs: 700, dashWarnMs: 2300, dashSpeed: 380, dashFeint: false, dashFeintAt: 0,
        missRecoverStamina: 14, missRecoverSec: 4.5, missBurnMs: 2500,
      },
      easy: {
        tierIdx: 1,
        waveBaseMs: 1980,
        waveTierMults: [1.0, 0.95, 0.91, 0.86],
        speedBase: 0.74, speedStep: 0.025, speedCap: 0.82,
        countScaleBase: 0.64, countScaleStep: 0.04, waveCountCap: 0.78,
        warnMult: 1.30,
        comboLevel: 1,
        voidRows: 0, maxVoids: 0,
        orbitalTier2Count: 0, orbitalTier3Count: 1, orbitalRadius: 0.90,
        orbitalTier2Cd: 5400, orbitalTier3Cd: 4400,
        eyeMinTier: 2, eyeCd1: 5800, eyeCd2: 5200, eyeCd3: 4400, eyeWarnMs: 1020, eyeFireMs: 1100,
        dualEyeAt50: false, dualEyeAt25: false, zigzagEyeAt25: false,
        dashTrackMs: 640, dashWarnMs: 2050, dashSpeed: 430, dashFeint: false, dashFeintAt: 0,
        missRecoverStamina: 18, missRecoverSec: 5.5, missBurnMs: 4000,
      },
      normal: {
        tierIdx: 2,
        waveBaseMs: 1460,
        waveTierMults: [1.0, 0.94, 0.88, 0.82],
        speedBase: 0.96, speedStep: 0.03, speedCap: 1.06,
        countScaleBase: 1.0, countScaleStep: 0.05, waveCountCap: 1.15,
        warnMult: 1.0,
        comboLevel: 2,
        voidRows: 3, maxVoids: 1,
        orbitalTier2Count: 1, orbitalTier3Count: 2, orbitalRadius: 1.0,
        orbitalTier2Cd: 4100, orbitalTier3Cd: 3000,
        eyeMinTier: 1, eyeCd1: 4500, eyeCd2: 3700, eyeCd3: 3050, eyeWarnMs: 840, eyeFireMs: 1060,
        dualEyeAt50: false, dualEyeAt25: false, zigzagEyeAt25: false,
        dashTrackMs: 580, dashWarnMs: 1800, dashSpeed: 510, dashFeint: false, dashFeintAt: 0,
        missRecoverStamina: 22, missRecoverSec: 6.5, missBurnMs: 6000,
      },
      hard: {
        tierIdx: 3,
        waveBaseMs: 1180,
        waveTierMults: [1.0, 0.93, 0.86, 0.78],
        speedBase: 1.12, speedStep: 0.035, speedCap: 1.24,
        countScaleBase: 1.24, countScaleStep: 0.06, waveCountCap: 1.42,
        warnMult: 0.88,
        comboLevel: 3,
        voidRows: 3, maxVoids: 2,
        orbitalTier2Count: 2, orbitalTier3Count: 3, orbitalRadius: 1.08,
        orbitalTier2Cd: 3400, orbitalTier3Cd: 2450,
        eyeMinTier: 1, eyeCd1: 3700, eyeCd2: 2950, eyeCd3: 2400, eyeWarnMs: 740, eyeFireMs: 980,
        dualEyeAt50: false, dualEyeAt25: false, zigzagEyeAt25: false,
        dashTrackMs: 550, dashWarnMs: 1650, dashSpeed: 580, dashFeint: false, dashFeintAt: 0,
        missRecoverStamina: 24, missRecoverSec: 7.0, missBurnMs: 7000,
      },
      pain: {
        tierIdx: 4,
        waveBaseMs: 970,
        waveTierMults: [1.0, 0.92, 0.84, 0.76],
        speedBase: 1.24, speedStep: 0.04, speedCap: 1.36,
        countScaleBase: 1.48, countScaleStep: 0.07, waveCountCap: 1.68,
        warnMult: 0.78,
        comboLevel: 4,
        voidRows: 4, maxVoids: 2,
        orbitalTier2Count: 2, orbitalTier3Count: 3, orbitalRadius: 1.14,
        orbitalTier2Cd: 3000, orbitalTier3Cd: 2150,
        eyeMinTier: 1, eyeCd1: 3250, eyeCd2: 2600, eyeCd3: 2100, eyeWarnMs: 680, eyeFireMs: 920,
        dualEyeAt50: false, dualEyeAt25: true, zigzagEyeAt25: false,
        dashTrackMs: 520, dashWarnMs: 1520, dashSpeed: 640, dashFeint: false, dashFeintAt: 0,
        missRecoverStamina: 25, missRecoverSec: 7.5, missBurnMs: 8000,
      },
      hell: {
        tierIdx: 5,
        waveBaseMs: 1050,
        waveTierMults: [1.0, 0.93, 0.87, 0.80],
        speedBase: 1.24, speedStep: 0.035, speedCap: 1.36,
        countScaleBase: 1.45, countScaleStep: 0.06, waveCountCap: 1.65,
        warnMult: 0.78,
        comboLevel: 5,
        voidRows: 3, maxVoids: 2,
        orbitalTier2Count: 2, orbitalTier3Count: 3, orbitalRadius: 1.10,
        orbitalTier2Cd: 3100, orbitalTier3Cd: 2300,
        eyeMinTier: 1, eyeCd1: 3300, eyeCd2: 2700, eyeCd3: 2250, eyeWarnMs: 700, eyeFireMs: 880,
        dualEyeAt50: true, dualEyeAt25: true, zigzagEyeAt25: true,
        dashTrackMs: 520, dashWarnMs: 2050, dashSpeed: 640, dashFeint: true, dashFeintAt: 1080,
        missRecoverStamina: 20, missRecoverSec: 6.5, missBurnMs: 7500,
      },
    };
    return table[S.settings.difficulty] || table.normal;
  }

  function evalPhase3EyeSweepPos(es, t) {
    const u = clamp(t, 0, 1);
    if (es.zigzag) {
      return {
        x: lerp(es.x1, es.x2, Math.sin(u * Math.PI * 0.85)) + Math.sin(u * Math.PI * 2) * es.sweepOffset * 0.72,
        y: lerp(es.y1, es.y2, u) + Math.sin(u * Math.PI * 2) * es.sweepOffset * 0.48,
      };
    }
    return {
      x: lerp(es.x1, es.x2, u) + Math.sin(u * Math.PI) * es.sweepOffset * 0.55,
      y: lerp(es.y1, es.y2, u) + Math.sin(u * Math.PI) * es.sweepOffset * 0.35,
    };
  }

  function getPhase3PlayableBounds(p3) {
    const xL = FINAL_XMIN;
    const xR = p3.boneFence && p3.boneFence.length > 0 ? p3.boneFence[0].x - 1 : FINAL_XMAX - 1;
    let yT = FINAL_YMIN;
    let yB = FINAL_YMAX;
    if (p3.voidZones) {
      p3.voidZones.forEach((vz) => {
        if (vz.yMin <= FINAL_YMIN + 1) yT = Math.max(yT, vz.yMax + 1);
        if (vz.yMax >= FINAL_YMAX - 1) yB = Math.min(yB, vz.yMin - 1);
      });
    }
    return { xL, xR, yT, yB };
  }

  function spawnPhase3EscalationVoid(now, b, p3, pHead, forceTop) {
    const pt = getPhase3DiffTuning();
    if (!pt.voidRows) return;
    const xL = FINAL_XMIN;
    const xR = (p3.boneFence.length > 0 ? p3.boneFence[0].x : FINAL_XMAX - 6) - 1;
    const collapseTop = forceTop !== undefined ? forceTop : pHead.y >= 15;
    const yMin = collapseTop ? FINAL_YMIN : FINAL_YMAX - (pt.voidRows - 1);
    const yMax = collapseTop ? FINAL_YMIN + (pt.voidRows - 1) : FINAL_YMAX;
    p3.voidZones.push({
      xMin: xL,
      xMax: xR,
      yMin,
      yMax,
      startAt: now,
      warnMs: 1450,
      collapsed: false,
      collapsedAt: 0,
    });
    window.SnakeAudio.playSpikeWarn();
  }

  function spawnPhase3EscalationOrbitals(now, b, p3, pHead, count) {
    if (!count || count <= 0) return;
    const pt = getPhase3DiffTuning();
    const pb = getPhase3PlayableBounds(p3);
    const xL = pb.xL + 2;
    const xR = pb.xR - 2;
    const yT = pb.yT + 2;
    const yB = pb.yB - 2;
    const isHell = pt.comboLevel >= 5;
    const horizontalLine = Math.random() < 0.5;
    const pxp = -S.dir.y;
    const pyp = S.dir.x;
    for (let i = 0; i < count; i++) {
      let tx;
      let ty;
      if (isHell) {
        if (i === 0) {
          tx = pHead.x + S.dir.x * 3;
          ty = pHead.y + S.dir.y * 3;
        } else if (i === 1 || i === 2) {
          const s = i === 1 ? 1 : -1;
          tx = pHead.x + S.dir.x * 2 + pxp * 3 * s;
          ty = pHead.y + S.dir.y * 2 + pyp * 3 * s;
        } else {
          tx = pHead.x - S.dir.x * 2;
          ty = pHead.y - S.dir.y * 2;
        }
      } else {
        const t = count === 1 ? 0.5 : i / (count - 1);
        tx = horizontalLine
          ? Math.round(lerp(xL + 2, xR - 2, t))
          : clamp(pHead.x + (i % 2 === 0 ? -3 : 3), xL, xR);
        ty = horizontalLine
          ? clamp(pHead.y + (i - Math.floor(count / 2)) * 2, yT, yB)
          : Math.round(lerp(yT + 2, yB - 2, t));
      }
      tx = clamp(tx, xL, xR);
      ty = clamp(ty, yT, yB);
      p3.orbitals.push({
        tx,
        ty,
        skyY: FINAL_YMIN * S.cellSize - 100,
        startTime: now + i * (isHell ? 190 : 240),
        warnMs: Math.max(580, Math.round(900 * (pt.warnMult || 1) / Math.max(0.9, pt.speedBase))),
        fired: false,
        fireUntil: 0,
        radiusScale: pt.orbitalRadius,
        beamScale: 1.35,
        blastDur: 400,
      });
    }
    window.SnakeAudio.playLaserCharge();
  }

  function spawnPhase3EyeSweep(now, b, p3, pHead, dual = false, zigzag = false) {
    const pt = getPhase3DiffTuning();
    const pb = getPhase3PlayableBounds(p3);
    const xL = (pb.xL + 2) * S.cellSize;
    const xR = (pb.xR - 2) * S.cellSize;
    const yT = (pb.yT + 2) * S.cellSize;
    const yB = (pb.yB - 2) * S.cellSize;
    const midY = ((pb.yT + pb.yB) * 0.5 + 0.5) * S.cellSize;
    const py = (pHead.y + 0.5) * S.cellSize;
    const sweepCount = dual ? 2 : 1;
    for (let i = 0; i < sweepCount; i++) {
      const topDown = (i === 0 && py < midY) || (i === 1 && py >= midY);
      const diag = Math.random() < 0.5;
      p3.eyeSweeps.push({
        x1: diag ? xR : (xL + xR) * 0.5,
        y1: topDown ? yT : yB,
        x2: diag ? xL : (xL + xR) * 0.5,
        y2: topDown ? yB : yT,
        sweepOffset: (i % 2 === 0 ? -1 : 1) * S.cellSize * (diag ? 3.8 : 5.2),
        zigzag: zigzag && i === 0,
        startAt: now + i * 480,
        warnMs: pt.eyeWarnMs,
        fireMs: pt.eyeFireMs,
        played: false,
        lastSparkAt: 0,
      });
    }
    window.SnakeAudio.playLaserCharge();
  }

  function spawnPhase3CorridorOrb(now, p3, nearPlayer = false) {
    const pHead = S.snake[0] || { x: 124, y: 15 };
    const spawnX = nearPlayer
      ? clamp((pHead.x + 8) * S.cellSize, (ESCAPE_XMIN + 1) * S.cellSize, (ESCAPE_XMAX - 6) * S.cellSize)
      : clamp((pHead.x + 15) * S.cellSize, (ESCAPE_XMIN + 2) * S.cellSize, (ESCAPE_XMAX - 4) * S.cellSize);
    const spawnY = (ESCAPE_YMIN + 1.5 + Math.random() * 3) * S.cellSize;
    p3.escapeOrbs.push({
      x: spawnX,
      y: spawnY,
      vx: -(125 + Math.random() * 65) * Math.sqrt(getDifficulty().speedMult),
      vy: (Math.random() < 0.5 ? 1 : -1) * (76 + Math.random() * 44),
      radius: S.cellSize * 0.72,
      trail: [],
      spawnAt: now,
    });
    window.SnakeAudio.playMysteryOrbOpen();
  }

  function createBossPhase3State(now) {
    const diff = getDifficulty();
    return {
      miniWon: false,
      miniWonUntil: 0,
      mysteryOrb: null,
      nextOrbAt: now + 900,
      fireTrails: [],
      reactors: [],
      lightningWaves: [],
      orbitals: [],
      nextPrepAt: now + 1300,
      ram: null,
      nextRamAt: now + Math.max(2400, Math.round(3600 / Math.sqrt(diff.attackSpeedMult))),

      glitchStartAt: 0,
      breachDone: false,
      breachStartPts: null,
      breachSmashed: false,
      breachChunks: [],
      corridorStreaks: [],
      escapeDeck: [],
      escapeWins: 0,
      escapeTotal: 8,
      lastEscapeKind: null,
      escapeOrbs: [],
      nextEscapeOrbAt: 0,
      chaseMinX: ESCAPE_XMIN + 14,
      glitchShockUntil: 0,
      glitchPushUntil: 0,
      escapeShots: [],
      nextEscapeShotAt: 0,

      bhStage: 'wait',
      stamina: 100,
      staminaDurationSec: 22,
      escalationTier: 0,
      voidZones: [],
      eyeSweeps: [],
      nextEscalationOrbitalAt: 0,
      nextEscalationEyeAt: 0,
      boneFence: [],
      blasters: [],
      bones: [],
      knives: [],
      meteors: [],
      hotZones: [],
      fireStrips: [],
      hailDrops: [],
      mines: [],
      judgements: [],
      knightSlashes: [],
      knightStars: [],
      flameCones: [],
      snipers: [],
      midasCells: [],
      tetrisBlocks: [],
      glitchStrips: [],
      virusWorms: [],
      blackHoles: [],
      rifts: [],
      floweyRings: [],
      pvzZombies: [],
      jcCuts: [],
      jcShards: [],
      shockwaves: [],
      shadowClones: [],
      patternDeck: [],
      arenaAsh: [],
      nextWaveAt: 0,
      waveIndex: 0,
      finalDash: null,
      dissolveStartAt: 0,
      dissolvedCount: 0,
      dissolveSegs: [],
      dissolveShards: [],
      victoryApple: null,
    };
  }

  function startBossStage31(now, b) {
    if (Fn.recordStageClear) Fn.recordStageClear('boss_p2');
    if (Fn.markEventSeen) Fn.markEventSeen('boss_p3_1');
    b.subState = 'phase3_1';
    b.subStartAt = now;
    b.hearts = 1;
    b.form = 'crimson';
    b.powered = true;
    b.p2 = null;
    b.grayApples = [];
    b.bombs = [];
    b.reactor = null;
    b.clones = [];
    b.swords = [];
    b.lasers = [];
    b.ricochets = [];
    b.bossDirOverride = null;
    b.bossPxOverride = null;
    b.camOverride = null;
    b.camZoom = 1;
    b.p3 = createBossPhase3State(now);
    b.p3.reactors = spawnBossPhase3Reactors(b);
    b.lastMoveAt = now;
    window.SnakeAudio.playBossRoar(true);
    Fn.tryDropIngredient('red_scale', b.ramPx.x, b.ramPx.y, 1.0);
    syncBossHUD();
    Fn.showEventToast(
      '🔥 ФАЗА 3.1: ОГНЕННЫЙ ТАРАН!',
      'Поймай «?», снизь бдительность Змеи и замань лазер тарана в неактивный реактор!',
      '#ff3b30'
    );
  }

  function startBossStage31Direct(now) {
    const b = createSnakeBossState(now);
    S.snakeBoss = b;
    b.form = 'crimson';
    b.powered = true;
    b.hudVisible = true;
    b.wallBreakTriggered = true;
    b.bossScore = 8;
    b.segments = Array.from({ length: 11 }, (_, i) => ({ x: 114 + Math.min(4, i), y: 15 + Math.max(0, i - 4) }));
    b.prevSegments = b.segments.map((s) => ({ ...s }));
    b.dir = { x: -1, y: 0 };
    boardFrame.classList.remove('cutscene-active');
    startBossStage31(now, b);
  }

  function startBossStage32Glitch(now, b, fromReactor = true) {
    if (Fn.recordStageClear) Fn.recordStageClear('boss_p3_1');
    if (Fn.markEventSeen) Fn.markEventSeen('boss_p3_2');
    b.subState = 'phase3_2_intro';
    b.subStartAt = now;
    b.form = 'glitch';
    b.swords = [];
    b.lasers = [];
    b.ricochets = [];
    b.bossPxOverride = null;
    b.bossDirOverride = { x: 1, y: 0 };
    if (!b.p3) b.p3 = createBossPhase3State(now);
    const p3 = b.p3;
    p3.fireTrails = [];
    p3.reactors = [];
    p3.lightningWaves = [];
    p3.orbitals = [];
    p3.ram = null;
    p3.mysteryOrb = null;
    p3.glitchStartAt = now;
    p3.breachDone = false;
    p3.breachSmashed = false;
    p3.breachChunks = [];
    p3.corridorStreaks = [];
    p3.breachStartPts = b.segments.map((s) => ({ x: (s.x + 0.5) * S.cellSize, y: (s.y + 0.5) * S.cellSize }));
    b.camOverride = { x: p3.breachStartPts[0].x, y: p3.breachStartPts[0].y };
    b.camZoom = 1;
    if (fromReactor) {
      S.impactFrameUntil = getGameNow() + 180;
      S.flashColor = '#ffffff';
      S.flashAlpha = 1.0;
      S.shakeIntensity = 24;
      window.SnakeAudio.playExplosion(true);
    }
    window.SnakeAudio.playBossShellCrack();
    syncBossHUD();
    Fn.showEventToast(
      fromReactor ? '💥 РЕАКТОР ВЗОРВАН!' : '⚡ ГЛИТЧ-ПРОРЫВ!',
      'Змея 2 срывается с цепи и пробивает стену!',
      '#ffffff'
    );
  }

  function enterBossStage32Corridor(now, b) {
    const p3 = b.p3;
    S.escapeDoorOpen = true;
    b.subState = 'phase3_2';
    b.subStartAt = now;
    b.form = 'glitch';
    b.camOverride = null;
    b.camZoom = 1;
    b.bossDirOverride = null;
    S.lastTickTime = getGameNow();
    const deck = ['chess', 'd20', 'tictactoe', 'timing', 'blackjack', 'cups', 'bomb', 'dilemma'];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    p3.escapeDeck = deck;
    p3.escapeWins = 0;
    p3.escapeTotal = deck.length;
    p3.escapeOrbs = [];
    p3.escapeShots = [];
    p3.chaseMinX = ESCAPE_XMIN + 14;
    p3.glitchPushUntil = 0;
    p3.nextEscapeOrbAt = now + 550;
    p3.nextEscapeShotAt = now + 700;
    b.dir = { x: 1, y: 0 };
    b.segments = Array.from({ length: 10 }, (_, i) => ({ x: ESCAPE_XMIN + 18 - Math.min(4, i), y: 14 }));
    b.prevSegments = b.segments.map((s) => ({ ...s }));
    spawnPhase3CorridorOrb(now, p3, true);
    spawnPhase3CorridorOrb(now, p3, false);
    S.shakeIntensity = 14;
    syncBossHUD();
    Fn.showEventToast('🌀 ЭТАП 3.2: ГЛИТЧ-ПОБЕГ!', 'Змея 2 не даст себя догнать — лови «?» и побеждай в 8 мини-играх!', '#ff6b81');
  }

  function startBossStage32Direct(now) {
    const b = createSnakeBossState(now);
    S.snakeBoss = b;
    b.form = 'glitch';
    b.powered = true;
    b.hudVisible = true;
    b.wallBreakTriggered = true;
    b.hearts = 1;
    b.bossScore = 8;
    b.segments = Array.from({ length: 10 }, (_, i) => ({ x: 113 - i, y: 15 }));
    b.prevSegments = b.segments.map((s) => ({ ...s }));
    b.dir = { x: 1, y: 0 };
    b.p3 = createBossPhase3State(now);
    boardFrame.classList.remove('cutscene-active');
    startBossStage32Glitch(now, b, false);
  }

  function startBossStage33Transition(now, b) {
    S.finalDoorOpen = true;
    S.finalSealed = false;
    b.subState = 'phase3_3_wait';
    b.subStartAt = now;
    b.form = 'glitch';
    b.bossPxOverride = null;
    b.camOverride = null;
    b.camZoom = 1;
    b.dir = { x: -1, y: 0 };
    b.segments = Array.from({ length: 10 }, (_, i) => ({
      x: FINAL_XMAX - 3,
      y: clamp(11 + i, FINAL_YMIN + 2, FINAL_YMAX - 2),
    }));
    b.prevSegments = b.segments.map((s) => ({ ...s }));
    if (!b.p3) b.p3 = createBossPhase3State(now);
    b.p3.escapeOrbs = [];
    b.p3.escapeShots = [];
    b.p3.bhStage = 'wait';
    window.SnakeAudio.playBossWallBreak();
    window.SnakeAudio.playBossRoar(true);
    S.shakeIntensity = 18;
    const bx = FINAL_XMIN * S.cellSize;
    const by = 15 * S.cellSize;
    Fn.spawnRing(bx, by, '#e2e8f0', 58);
    Fn.spawnParticles(bx, by, '#94a3b8', 24, 220, 4);
    syncBossHUD();
    Fn.showEventToast('🦴 ВЫХОД ПРОБИТ!', 'Зайди на светло-серую финальную арену — Змея ждёт!', '#e2e8f0');
  }

  function buildPhase3BoneFence() {
    const fenceX = FINAL_XMAX - 8;
    return [
      {
        x: fenceX,
        xPx: (fenceX + 0.5) * S.cellSize,
        y1: (FINAL_YMIN + 0.4) * S.cellSize,
        y2: (FINAL_YMAX + 0.6) * S.cellSize,
      },
    ];
  }

  function startBossStage33Battle(now, b) {
    if (Fn.markEventSeen) Fn.markEventSeen('boss_p3_3');
    S.finalDoorOpen = true;
    S.finalSealed = true;
    b.subState = 'phase3_3';
    b.subStartAt = now;
    b.form = 'crimson';
    b.swords = [];
    b.lasers = [];
    b.ricochets = [];
    b.bossPxOverride = null;
    b.camOverride = null;
    b.camZoom = 1;
    if (!b.p3) b.p3 = createBossPhase3State(now);
    const p3 = b.p3;
    const secMap = {
      ultra_easy: 15,
      easy: 18,
      normal: 23,
      hard: 27,
      pain: 31,
      hell: 30,
    };
    const baseSec = secMap[S.settings.difficulty] || 23;
    p3.bhStage = 'barrage';
    p3.stamina = 100;
    p3.staminaDurationSec = baseSec;
    clearPhase3Hazards(b, p3);
    p3.boneFence = buildPhase3BoneFence();
    p3.patternDeck = [];
    p3.arenaAsh = [];
    p3.escalationTier = 0;
    p3.nextEscalationOrbitalAt = now + 2200;
    p3.nextEscalationEyeAt = now + 2600;
    p3.nextWaveAt = now + 650;
    p3.waveIndex = 0;
    p3.finalDash = null;
    window.SnakeAudio.playBossRoar(true);
    window.SnakeAudio.playGasterCharge();
    S.shakeIntensity = 12;
    syncBossHUD();
    Fn.showEventToast('💀 ФИНАЛЬНЫЙ БУЛЛЕТ-ХЕЛЛ!', 'Переживи шквал всех атак, пока стамина Змеи не упадёт до 1%!', '#ff2a55');
  }

  function startBossStage33Direct(now) {
    const b = createSnakeBossState(now);
    S.snakeBoss = b;
    b.form = 'crimson';
    b.powered = true;
    b.hudVisible = true;
    b.wallBreakTriggered = true;
    b.hearts = 1;
    b.bossScore = 8;
    S.escapeDoorOpen = true;
    S.finalDoorOpen = true;
    b.dir = { x: -1, y: 0 };
    b.segments = Array.from({ length: 10 }, (_, i) => ({
      x: FINAL_XMAX - 3,
      y: clamp(11 + i, FINAL_YMIN + 2, FINAL_YMAX - 2),
    }));
    b.prevSegments = b.segments.map((s) => ({ ...s }));
    b.p3 = createBossPhase3State(now);
    boardFrame.classList.remove('cutscene-active');
    startBossStage33Battle(now, b);
  }

  function onBossMinigameClosed(outcome, wNow, opts = {}) {
    if (!S.snakeBoss) return;
    if (S.snakeBoss.subState === 'phase2' && S.snakeBoss.p2) {
      const p2 = S.snakeBoss.p2;
      if (outcome === 'win') {
        p2.miniWon = true;
        p2.cycleStage = 'enraged';
        p2.megaChargeAt = wNow + 3200;
        window.SnakeAudio.playBossRoar(true);
        syncBossHUD();
        Fn.showEventToast('💢 ЯРОСТЬ 1.5×!', 'Дождись огромного взрыва и перекрой Змее путь!', '#ff9500');
      } else {
        p2.nextOrbAt = wNow + 3400;
        if (opts && opts.orbitalBarrage) {
          spawnD20OrbitalBarrage(wNow, p2);
        }
        syncBossHUD();
      }
      return;
    }

    if (S.snakeBoss.subState === 'phase3_1' && S.snakeBoss.p3) {
      const p3 = S.snakeBoss.p3;
      if (outcome === 'win') {
        p3.miniWon = true;
        p3.miniWonUntil = wNow + 18000;
        window.SnakeAudio.playBossRoar(false);
        Fn.showEventToast('⚡ БДИТЕЛЬНОСТЬ СНИЖЕНА!', 'Встань рядом с неактивным реактором и подставь луч тарана!', '#00e5ff');
      } else {
        p3.nextOrbAt = wNow + 2800;
        if (opts && opts.orbitalBarrage) {
          spawnD20OrbitalBarrage(wNow, p3);
        }
      }
      syncBossHUD();
      return;
    }

    if (S.snakeBoss.subState === 'phase3_2' && S.snakeBoss.p3) {
      const p3 = S.snakeBoss.p3;
      if (outcome === 'win') {
        p3.escapeWins++;
        p3.chaseMinX = Math.min(ESCAPE_XMAX - 6, p3.chaseMinX + 6);
        p3.glitchShockUntil = wNow + 750;
        window.SnakeAudio.playBossShellCrack();
        if (p3.escapeWins >= p3.escapeTotal || p3.escapeDeck.length === 0) {
          startBossStage33Transition(wNow, S.snakeBoss);
          return;
        }
        spawnPhase3CorridorOrb(wNow, p3, true);
        Fn.showEventToast(`🌀 ПОБЕГ: ${p3.escapeWins}/${p3.escapeTotal}`, 'Догоняй Змею — следующая игра будет быстрее!', '#ff6b81');
      } else {
        if (p3.lastEscapeKind) {
          p3.escapeDeck.unshift(p3.lastEscapeKind);
        }
        spawnPhase3CorridorOrb(wNow, p3, true);
      }
      syncBossHUD();
    }
  }

  function isCellInHazard(cell, b, now) {
    const cx = (cell.x + 0.5) * S.cellSize;
    const cy = (cell.y + 0.5) * S.cellSize;
    for (const r of b.ricochets) {
      if (Math.hypot(cx - r.x, cy - r.y) <= r.radius + S.cellSize * 0.45) return true;
    }
    for (const l of b.lasers) {
      const el = now - l.spawnAt;
      if (el >= l.warnMs && el < l.warnMs + l.fireMs) {
        if (distToSegment(cx, cy, l.x1, l.y1, l.x2, l.y2) <= S.cellSize * 0.6) return true;
      }
    }
    for (const s of b.swords) {
      const el = now - s.spawnAt;
      if (el >= s.warnMs && el < s.warnMs + s.travelMs) {
        const st = (el - s.warnMs) / s.travelMs;
        const sx = lerp(s.x1, s.x2, st);
        const sy = lerp(s.y1, s.y2, st);
        if (Math.hypot(cx - sx, cy - sy) <= S.cellSize * 0.72) return true;
      }
    }
    for (const bm of b.bombs) {
      if (bm.exploded && now < bm.blastUntil) {
        if (Math.abs(cell.x - bm.x) <= 1 && Math.abs(cell.y - bm.y) <= 1) return true;
      }
    }
    if (now < b.reactorBlastUntil) return true;
    return false;
  }

  function updateSnakeBoss(now, dt) {
    if (!S.snakeBoss || S.state !== 'playing') return;
    const b = S.snakeBoss;
    const diff = getDifficulty();
    const pHead = S.snake[0];
    const hx = (pHead.x + 0.5) * S.cellSize;
    const hy = (pHead.y + 0.5) * S.cellSize;

    // Обновление осколков оболочки и следа
    b.bossTrail.forEach((t) => (t.life -= dt * 3));
    b.bossTrail = b.bossTrail.filter((t) => t.life > 0);
    if (b.shellShards.length > 0) {
      b.shellShards.forEach((sh) => {
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.vx *= 0.96;
        sh.vy *= 0.96;
        sh.rot += sh.vr * dt;
      });
      b.shellShards = b.shellShards.filter((sh) => sh.until > now);
    }
    if (b.empGlitchUntil && getGameNow() < b.empGlitchUntil) {
      b.lastMoveAt = now;
      b.prevSegments = b.segments.map((s) => ({ ...s }));
      updateBossCommonProjectiles(b, now, dt, hx, hy);
      if (b.subState === 'phase3_1' && b.p3) {
        const p3 = b.p3;
        p3.lightningWaves.forEach((lw) => {
          if (!lw.struck && now - lw.startTime >= lw.warnMs) {
            lw.struck = true;
            lw.strikeUntil = now + 340;
            lw.bolts = lw.cells.map((c) => {
              const tx = (c.x + 0.5) * S.cellSize;
              const ty = (c.y + 0.5) * S.cellSize;
              if (Math.abs(pHead.x - c.x) <= 1 && Math.abs(pHead.y - c.y) <= 1) Fn.damagePlayer(now, 1);
              return Fn.generateLightningBolt(tx + (Math.random() - 0.5) * 50, BOSS_YMIN * S.cellSize - 60, tx, ty);
            });
            window.SnakeAudio.playStormStrike();
            S.shakeIntensity = Math.max(S.shakeIntensity, 6);
          }
        });
        p3.lightningWaves = p3.lightningWaves.filter((lw) => !lw.struck || now < lw.strikeUntil);
        p3.orbitals = updateBossOrbitalsList(p3.orbitals, now, hx, hy, () => Fn.damagePlayer(now, 1));
      } else if (b.subState === 'phase3_3' && b.p3) {
        updateBossPhase3(now, dt, b, hx, hy, pHead);
      }
      return;
    }

    // --------------------------------------------------------
    // 1. ИНТРО-КАТСЦЕНА С РЕЖИССУРОЙ (~7.3 сек)
    // --------------------------------------------------------
    if (b.subState === 'intro') {
      const elapsed = now - b.subStartAt;
      if (!b.clashStartPlayer) {
        b.clashStartPlayer = S.snake.map((s) => ({
          x: (s.x + 0.5) * S.cellSize,
          y: (s.y + 0.5) * S.cellSize,
        }));
      }
      const wallX = (BOSS_XMAX + 1) * S.cellSize;
      const wallY = 15.5 * S.cellSize;

      // 0..1.05с: тревожная тишина, камера медленно подъезжает к правой стене
      if (elapsed < 1050) {
        const t = easeInOutCubic(elapsed / 1050);
        b.camOverride = { x: lerp(96 * S.cellSize, (BOSS_XMAX - 8) * S.cellSize, t), y: wallY };
        b.camZoom = lerp(1.0, 1.12, t);
        b.playerPxOverride = S.snake.map((_, idx) => {
          const sp = b.clashStartPlayer[idx] || b.clashStartPlayer[b.clashStartPlayer.length - 1];
          return {
            x: lerp(sp.x, (91 - idx) * S.cellSize, t * 0.55),
            y: lerp(sp.y, wallY, t * 0.55),
          };
        });
      }
      // 1.05..2.45с: ТРИ НАРАСТАЮЩИХ УДАРА ИЗ-ЗА СТЕНЫ
      else if (elapsed < 2450) {
        if (b.knockCount < 1 && elapsed >= 1050) {
          b.knockCount = 1;
          S.shakeIntensity = 7;
          window.SnakeAudio.playBossWallBreak();
          Fn.spawnParticles(wallX, wallY, '#4cc9ff', 10, 160, 3.5);
          Fn.spawnRing(wallX, wallY, '#4cc9ff', 32);
        }
        if (b.knockCount < 2 && elapsed >= 1750) {
          b.knockCount = 2;
          S.shakeIntensity = 12;
          S.flashColor = '#ff3b30';
          S.flashAlpha = 0.2;
          window.SnakeAudio.playBossWallBreak();
          Fn.spawnParticles(wallX, wallY, '#4cc9ff', 14, 200, 4);
          Fn.spawnParticles(wallX, wallY, '#ff3b30', 10, 170, 3.2);
          Fn.spawnRing(wallX, wallY, '#ff3b30', 44);
        }
        b.camOverride = { x: (BOSS_XMAX - 7) * S.cellSize, y: wallY };
        b.camZoom = lerp(1.12, 1.24, easeInOutCubic((elapsed - 1050) / 1400));
        // Достраиваем позицию игрока к точке противостояния
        const alignT = easeOutCubic(clamp((elapsed - 1050) / 800, 0, 1));
        b.playerPxOverride = S.snake.map((_, idx) => {
          const sp = b.clashStartPlayer[idx] || b.clashStartPlayer[b.clashStartPlayer.length - 1];
          return {
            x: lerp(lerp(sp.x, (91 - idx) * S.cellSize, 0.55), (91 - idx) * S.cellSize, alignT),
            y: lerp(lerp(sp.y, wallY, 0.55), wallY, alignT),
          };
        });
      }
      // 2.45..3.95с: ПРОЛОМ СТЕНЫ И МЕДЛЕННЫЙ УГРОЖАЮЩИЙ ВЫХОД + ПОЯВЛЕНИЕ ХУДА
      else if (elapsed < 3950) {
        if (!b.wallBreakTriggered) {
          b.wallBreakTriggered = true;
          b.knockCount = 3;
          b.wallHoleAlpha = 1;
          S.flashColor = '#ffffff';
          S.flashAlpha = 0.52;
          S.shakeIntensity = 17;
          window.SnakeAudio.playBossWallBreak();
          window.SnakeAudio.playExplosion(true);

          // Каменные обломки границы вокруг пролома (не на всю арену, а у кромки!)
          b.wallDebris = [];
          for (let k = 0; k < 14; k++) {
            const sideY = wallY + (Math.random() - 0.5) * S.cellSize * 4.2;
            const onBorder = Math.random() < 0.55;
            b.wallDebris.push({
              x: wallX - S.cellSize * (onBorder ? Math.random() * 0.65 : 0.7 + Math.random() * 1.1),
              y: sideY,
              size: 4 + Math.random() * 5.5,
              rot: Math.random() * Math.PI * 2,
              tone: Math.random() < 0.5 ? '#1c3d8f' : '#2a56c6',
            });
          }

          Fn.spawnParticles(wallX, wallY, '#4cc9ff', 28, 280, 4.8);
          Fn.spawnParticles(wallX, wallY, '#1a388a', 22, 230, 5.2);
          Fn.spawnParticles(wallX, wallY, '#ff3b30', 18, 220, 4);
          Fn.spawnRing(wallX, wallY, '#ffffff', 64);
        }

        if (!b.roarPlayed && elapsed >= 2950) {
          b.roarPlayed = true;
          b.hudVisible = true;
          syncBossHUD();
          window.SnakeAudio.playBossRoar(false);
          Fn.showEventToast('🐍 КРАСНАЯ ЗМЕЯ', 'Проломила стену арены и вызывает на дуэль!', '#ff3b30');
        }

        const emergeT = easeOutCubic((elapsed - 2450) / 1250);
        const panT = easeInOutCubic(clamp((elapsed - 2700) / 1250, 0, 1));
        b.camOverride = {
          x: lerp((BOSS_XMAX - 7) * S.cellSize, 103.5 * S.cellSize, panT),
          y: wallY,
        };
        b.camZoom = lerp(1.22, 0.96, panT);

        // Змея плавно выползает из-за края стены (x = 126.5 -> 115)
        const bxHead = lerp((BOSS_XMAX + 3.5) * S.cellSize, 115.5 * S.cellSize, emergeT);
        b.bossPxOverride = b.segments.map((_, idx) => ({
          x: bxHead + idx * S.cellSize * 0.9,
          y: wallY + (emergeT < 0.9 ? Math.sin(emergeT * Math.PI * 3 - idx * 0.5) * 3 : 0),
        }));
      }
      // 3.95..5.05с: ГЛЯДЕЛКИ (STAREDOWN) И ОТТЯЖКА ПЕРЕД РЫВКОМ
      else if (elapsed < 5050) {
        if (!b.chargeSfxPlayed) {
          b.chargeSfxPlayed = true;
          window.SnakeAudio.playCutsceneCharge();
        }
        b.camOverride = { x: 103.5 * S.cellSize, y: wallY };

        // Искры напряжения возле голов
        if (Math.random() < 0.45) {
          Fn.spawnParticles(91 * S.cellSize, wallY, '#4cc9ff', 1, 55, 2.5);
          Fn.spawnParticles(115.5 * S.cellSize, wallY, '#ff3b30', 1, 55, 2.5);
        }

        if (elapsed < 4480) {
          // Стойка друг напротив друга
          b.camZoom = lerp(0.96, 1.03, (elapsed - 3950) / 530);
          b.playerPxOverride = S.snake.map((_, idx) => ({
            x: (91 - idx * 0.9) * S.cellSize,
            y: wallY,
          }));
          b.bossPxOverride = b.segments.map((_, idx) => ({
            x: (115.5 + idx * 0.9) * S.cellSize,
            y: wallY,
          }));
        } else {
          // Резкая оттяжка назад на ~1.6 клетки (Anticipation!)
          if (!b.pullbackSfxPlayed) {
            b.pullbackSfxPlayed = true;
            window.SnakeAudio.playBossSwordWarn();
          }
          const pullT = easeOutCubic((elapsed - 4480) / 570);
          b.camZoom = lerp(1.03, 1.09, pullT);
          b.playerPxOverride = S.snake.map((_, idx) => ({
            x: lerp(91, 89.2, pullT) * S.cellSize - idx * S.cellSize * 0.85,
            y: wallY,
          }));
          b.bossPxOverride = b.segments.map((_, idx) => ({
            x: lerp(115.5, 117.3, pullT) * S.cellSize + idx * S.cellSize * 0.85,
            y: wallY,
          }));
        }
      }
      // 5.05..5.50с: ВЗРЫВНОЙ РЫВОК В ЦЕНТР!
      else if (elapsed < 5500) {
        const dashT = (elapsed - 5050) / 450;
        const accelT = dashT * dashT;
        b.camOverride = { x: 103.5 * S.cellSize, y: wallY };
        b.camZoom = lerp(1.09, 1.24, accelT);
        const pxHead = lerp(89.2 * S.cellSize, 102.9 * S.cellSize, accelT);
        const bxHead = lerp(117.3 * S.cellSize, 104.1 * S.cellSize, accelT);
        b.playerPxOverride = S.snake.map((_, idx) => ({
          x: pxHead - idx * S.cellSize * 0.88,
          y: wallY,
        }));
        b.bossPxOverride = b.segments.map((_, idx) => ({
          x: bxHead + idx * S.cellSize * 0.88,
          y: wallY,
        }));
        if (Math.random() < 0.7) {
          Fn.spawnParticles(pxHead - 8, wallY, '#4cc9ff', 2, 95, 2.8);
          Fn.spawnParticles(bxHead + 8, wallY, '#ff3b30', 2, 95, 2.8);
        }
      }
      // 5.50..5.82с: HITSTOP + ИМПАКТ-ФРЕЙМ + ДВОЙНОЙ РАЗРЯД МОЛНИИ!
      else if (elapsed < 5820) {
        const cx = 103.5 * S.cellSize;
        if (!b.clashTriggered) {
          b.clashTriggered = true;
          b.clashBolt = Fn.generateLightningBolt(cx + (Math.random() - 0.5) * 30, BOSS_YMIN * S.cellSize - 20, cx, wallY);
          S.impactFrameUntil = getGameNow() + 155;
          S.flashColor = '#ffffff';
          S.flashAlpha = 0.82;
          S.shakeIntensity = 22;
          Fn.spawnRing(cx, wallY, '#ffffff', 92);
          Fn.spawnRing(cx, wallY, '#4cc9ff', 68);
          Fn.spawnRing(cx, wallY, '#ff3b30', 54);
          Fn.spawnParticles(cx, wallY, '#4cc9ff', 32, 310, 4.6);
          Fn.spawnParticles(cx, wallY, '#ff3b30', 32, 310, 4.6);
          window.SnakeAudio.playStormStrike();
          window.SnakeAudio.playExplosion(true);
        }
        // Напряжённая микро-вибрация сжатых голов в центре (чистый hitstop!)
        const jx = (Math.random() - 0.5) * 3.5;
        const jy = (Math.random() - 0.5) * 3.5;
        b.camOverride = { x: cx, y: wallY };
        b.camZoom = 1.25;
        b.playerPxOverride = S.snake.map((_, idx) => ({
          x: 102.9 * S.cellSize - idx * S.cellSize * 0.85 + jx,
          y: wallY + jy,
        }));
        b.bossPxOverride = b.segments.map((_, idx) => ({
          x: 104.1 * S.cellSize + idx * S.cellSize * 0.85 - jx,
          y: wallY - jy,
        }));
      }
      // 5.82..6.80с: РАЗЛЁТ ПО ПРОТИВОПОЛОЖНЫМ УГЛАМ С ТОРМОЗНЫМИ ИСКРАМИ
      else if (elapsed < 6800) {
        const t = easeOutCubic((elapsed - 5820) / 980);
        b.camOverride = { x: 103.5 * S.cellSize, y: wallY };
        b.camZoom = lerp(1.24, 1.0, t);
        const arc = Math.sin(t * Math.PI) * S.cellSize * 2.2;
        const pxHead = lerp(102.9 * S.cellSize, 89 * S.cellSize, t);
        const pyHead = lerp(wallY, 26 * S.cellSize, t) + arc * 0.5;
        const bxHead = lerp(104.1 * S.cellSize, 116 * S.cellSize, t);
        const byHead = lerp(wallY, 3 * S.cellSize, t) - arc * 0.5;
        b.playerPxOverride = S.snake.map((_, idx) => ({
          x: pxHead - idx * S.cellSize * 0.82,
          y: pyHead,
        }));
        b.bossPxOverride = b.segments.map((_, idx) => ({
          x: bxHead + idx * S.cellSize * 0.82,
          y: byHead,
        }));
        if (t < 0.7 && Math.random() < 0.55) {
          Fn.spawnParticles(pxHead, pyHead, '#4cc9ff', 1, 70, 2.5);
          Fn.spawnParticles(bxHead, byHead, '#ff3b30', 1, 70, 2.5);
        }
      }
      // 6.80..7.30с: короткая передышка перед боем
      else if (elapsed < 7300) {
        const setT = easeOutCubic((elapsed - 6800) / 500);
        b.camOverride = {
          x: lerp(103.5 * S.cellSize, BOSS_XMIN * S.cellSize + CANVAS_W / 2, setT),
          y: lerp(wallY, BOSS_YMAX * S.cellSize - CANVAS_H / 2 + S.cellSize, setT),
        };
        b.camZoom = 1;
      }
      // 7.30с+: Завершение интро -> Пролог!
      else {
        b.playerPxOverride = null;
        b.bossPxOverride = null;
        b.camOverride = null;
        b.camZoom = 1;
        boardFrame.classList.remove('cutscene-active');

        const len = Math.max(4, S.snake.length);
        S.dir = { x: 1, y: 0 };
        S.inputQueue = [];
        S.snake = Array.from({ length: len }, (_, i) => ({
          x: i <= 3 ? 89 - i : 86,
          y: i <= 3 ? 26 : Math.min(BOSS_YMAX - 1, 26 + (i - 3)),
        }));
        S.prevSnake = S.snake.map((s) => ({ ...s }));

        b.dir = { x: -1, y: 0 };
        b.segments = Array.from({ length: 7 }, (_, i) => ({
          x: i <= 4 ? 116 + i : 120,
          y: i <= 4 ? 3 : 3 + (i - 4),
        }));
        b.prevSegments = b.segments.map((s) => ({ ...s }));
        b.lastMoveAt = now;
        S.lastTickTime = getGameNow();

        b.subState = 'prologue';
        b.subStartAt = now;
        b.grayApples = [];
        for (let i = 0; i < 3; i++) spawnBossGrayApple(b);
        syncBossHUD();
        Fn.showEventToast('🏁 ПРОЛОГ: ГОНКА!', 'Собирай серые яблоки, но берегись Красной Змеи!', '#ffd60a');
      }
      return;
    }

    // --------------------------------------------------------
    // 2. КАТСЦЕНА РАДУЖНОГО ЯБЛОКА (молния, лучи, гонка и белая вспышка)
    // --------------------------------------------------------
    if (b.subState === 'rainbow_cutscene') {
      const elapsed = now - b.subStartAt;
      const rx = (b.rbTargetPos.x + 0.5) * S.cellSize;
      const ry = (b.rbTargetPos.y + 0.5) * S.cellSize;
      const spacing = S.cellSize * 0.84;

      // 0..0.85с: камера наводится на точку, собираются искры
      if (elapsed < 850) {
        const t = easeInOutCubic(elapsed / 850);
        b.camOverride = {
          x: clamp(lerp((pHead.x + 0.5) * S.cellSize, rx, t), BOSS_XMIN * S.cellSize + CANVAS_W / 2, (BOSS_XMAX + 1) * S.cellSize - CANVAS_W / 2),
          y: clamp(lerp((pHead.y + 0.5) * S.cellSize, ry, t), BOSS_YMIN * S.cellSize + CANVAS_H / 2, (BOSS_YMAX + 1) * S.cellSize - CANVAS_H / 2),
        };
        b.camZoom = lerp(1.0, 1.24, t);
        if (Math.random() < 0.65) {
          const ang = Math.random() * Math.PI * 2;
          const r = 34 * (1 - t) + 6;
          Fn.spawnParticles(rx + Math.cos(ang) * r, ry + Math.sin(ang) * r, `hsl(${(now * 0.35) % 360}, 95%, 65%)`, 2, 45, 3);
        }
      }
      // 0.85..2.15с: УДАР МОЛНИИ, ПОЯВЛЕНИЕ ЯБЛОКА И ЛУЧЕЙ СВЕТА!
      else if (elapsed < 2150) {
        if (!b.rbBoltFired) {
          b.rbBoltFired = true;
          b.rainbowApple = { x: b.rbTargetPos.x, y: b.rbTargetPos.y, spawnedAt: now, boltUntil: now + 680 };
          b.clashBolt = Fn.generateLightningBolt(rx + (Math.random() - 0.5) * 40, BOSS_YMIN * S.cellSize - 24, rx, ry);
          S.impactFrameUntil = getGameNow() + 145;
          S.flashColor = '#ffffff';
          S.flashAlpha = 0.58;
          S.shakeIntensity = 15;
          Fn.spawnParticles(rx, ry, '#ffd60a', 28, 220, 4.2);
          Fn.spawnParticles(rx, ry, '#00e5ff', 22, 190, 3.8);
          Fn.spawnRing(rx, ry, '#ffffff', 68);
          window.SnakeAudio.playStormStrike();
          window.SnakeAudio.playMinecraftApple();
          Fn.showEventToast('🌈 РАДУЖНОЕ ЯБЛОКО!', 'Ослепительный свет пробуждает арену!', '#ffd60a');
        }
        b.camOverride = {
          x: clamp(rx, BOSS_XMIN * S.cellSize + CANVAS_W / 2, (BOSS_XMAX + 1) * S.cellSize - CANVAS_W / 2),
          y: clamp(ry, BOSS_YMIN * S.cellSize + CANVAS_H / 2, (BOSS_YMAX + 1) * S.cellSize - CANVAS_H / 2),
        };
        b.camZoom = lerp(1.24, 1.14, clamp((elapsed - 850) / 1300, 0, 1));
      }
      // 2.15..4.40с: ГОНКА В КАТСЦЕНЕ (оба ползут к яблоку, Красная обгоняет в последний миг!)
      else if (!b.rbEaten) {
        const chaseElapsed = elapsed - 2150;
        const pH = b.rbPlayerChain[0];
        const bH = b.rbBossChain[0];
        const distP = Math.hypot(rx - pH.x, ry - pH.y);
        const distB = Math.hypot(rx - bH.x, ry - bH.y);

        // Игрок ползёт вперёд к яблоку (замедляется слегка только в ~1.6 клетках от цели)
        const playerSpeed = distP > S.cellSize * 1.85 ? clamp(distP / 1.35, 105, 195) : 34;
        if (distP > S.cellSize * 1.45) {
          b.playerDirOverride = moveChainSteeredPx(b.rbPlayerChain, b.rbPlayerAngleObj, rx, ry, playerSpeed, dt, spacing, 11);
        }

        // На 1.15с гонки или когда игрок уже в ~4 клетках — Красная включается в рывок!
        let bossSpeed = clamp(distB / 1.65, 95, 175);
        if (chaseElapsed >= 1150 || distP <= S.cellSize * 4.2) {
          if (!b.rbSurgeStarted) {
            b.rbSurgeStarted = true;
            window.SnakeAudio.playBossRoar(false);
            Fn.spawnRing(bH.x, bH.y, '#ff3b30', 38);
            Fn.showEventToast('⚡ РЫВОК ЗМЕИ 2!', 'Она перехватывает Радужное яблоко!', '#ff3b30');
          }
          bossSpeed = Math.max(255, distB / 0.52);
          b.bossTrail.push({ x: bH.x, y: bH.y, life: 1 });
          if (Math.random() < 0.7) {
            Fn.spawnParticles(bH.x, bH.y, '#ff3b30', 2, 110, 3);
          }
        }
        b.bossDirOverride = moveChainSteeredPx(b.rbBossChain, b.rbBossAngleObj, rx, ry, bossSpeed, dt, spacing, 14);
        b.playerPxOverride = b.rbPlayerChain;
        b.bossPxOverride = b.rbBossChain;

        // Камера держит в кадре яблоко + обоих соперников
        const midX = (rx + pH.x + bH.x) / 3;
        const midY = (ry + pH.y + bH.y) / 3;
        b.camOverride = {
          x: clamp(lerp(b.camOverride.x, midX, clamp(dt * 4, 0, 1)), BOSS_XMIN * S.cellSize + CANVAS_W / 2, (BOSS_XMAX + 1) * S.cellSize - CANVAS_W / 2),
          y: clamp(lerp(b.camOverride.y, midY, clamp(dt * 4, 0, 1)), BOSS_YMIN * S.cellSize + CANVAS_H / 2, (BOSS_YMAX + 1) * S.cellSize - CANVAS_H / 2),
        };
        b.camZoom = lerp(b.camZoom, b.rbSurgeStarted ? 1.06 : 0.94, clamp(dt * 3.5, 0, 1));

        // Красная Змея схватила Радужное яблоко первой!
        if (Math.hypot(rx - bH.x, ry - bH.y) <= S.cellSize * 0.65 || chaseElapsed >= 2450) {
          b.rbEaten = true;
          b.rbEatenAt = now;
          b.rainbowApple = null;
          S.impactFrameUntil = getGameNow() + 145;
          S.shakeIntensity = 20;
          Fn.spawnParticles(rx, ry, '#ffffff', 30, 260, 4.8);
          Fn.spawnParticles(rx, ry, '#ffd60a', 26, 230, 4.4);
          Fn.spawnRing(rx, ry, '#ffffff', 84);
          window.SnakeAudio.playBossPowerUp();
          window.SnakeAudio.playExplosion(true);
        }
      }
      // 4.40..5.25с: ВСЁ БЕЛЕЕТ -> ВСПЫШКА ПЕРЕХОДА -> ФАЗА 1!
      else {
        const wEl = now - b.rbEatenAt;
        const whiteProgress = clamp(wEl / 580, 0, 1);
        S.flashColor = '#ffffff';
        S.flashAlpha = clamp(easeInOutCubic(whiteProgress), 0, 1);
        b.camZoom = lerp(b.camZoom, 1.28, dt * 3);

        if (wEl >= 820) {
          // Под чистым белым экраном запускаем вступительную заставку Pizza Tower!
          b.subState = 'pizza_intro';
          b.subStartAt = now;
          b.ptSil1Played = false;
          b.ptSil2Played = false;
          b.ptTitlePlayed = false;
          b.form = 'powered';
          b.powered = true;
          b.bossScore += 1;
          b.playerPxOverride = null;
          b.bossPxOverride = null;
          b.playerDirOverride = null;
          b.bossDirOverride = null;
          b.camOverride = null;
          b.camZoom = 1;
          b.growQueue += 3;
          boardFrame.classList.remove('cutscene-active');

          // Безопасно расставляем игрока и усиленную Красную Змею после ослепления
          const pSafeX = b.rbTargetPos.x > 104 ? b.rbTargetPos.x - 8 : b.rbTargetPos.x + 8;
          const pSafeY = clamp(b.rbTargetPos.y + 4, BOSS_YMIN + 4, BOSS_YMAX - 4);
          const pLen = Math.max(4, S.snake.length);
          S.dir = { x: b.rbTargetPos.x > 104 ? -1 : 1, y: 0 };
          S.inputQueue = [];
          S.snake = Array.from({ length: pLen }, (_, i) => ({
            x: clamp(pSafeX - S.dir.x * Math.min(4, i), BOSS_XMIN + 2, BOSS_XMAX - 2),
            y: i <= 4 ? pSafeY : clamp(pSafeY + (i - 4), BOSS_YMIN + 2, BOSS_YMAX - 2),
          }));
          S.prevSnake = S.snake.map((s) => ({ ...s }));

          b.dir = { x: b.rbTargetPos.x > 104 ? 1 : -1, y: 0 };
          b.segments = Array.from({ length: Math.max(8, b.segments.length) }, (_, i) => ({
            x: clamp(b.rbTargetPos.x - b.dir.x * Math.min(4, i), BOSS_XMIN + 2, BOSS_XMAX - 2),
            y: i <= 4 ? b.rbTargetPos.y : clamp(b.rbTargetPos.y - (i - 4), BOSS_YMIN + 2, BOSS_YMAX - 2),
          }));
          b.prevSegments = b.segments.map((s) => ({ ...s }));

          b.playerGoalScore = 0;
          b.grayApples = [];
          b.clashBolt = [];
          syncBossHUD();
        }
      }
      return;
    }

    // --------------------------------------------------------
    // 2A-2. ИНТРО В СТИЛЕ PIZZA TOWER (силуэты на белом фоне + VS-карточка)
    // --------------------------------------------------------
    if (b.subState === 'pizza_intro') {
      const elapsed = now - b.subStartAt;
      if (!b.ptSil1Played) {
        b.ptSil1Played = true;
        if (window.SnakeAudio.playPizzaTowerSil) window.SnakeAudio.playPizzaTowerSil(false);
      }
      if (!b.ptSil2Played && elapsed >= 550) {
        b.ptSil2Played = true;
        if (window.SnakeAudio.playPizzaTowerSil) window.SnakeAudio.playPizzaTowerSil(true);
      }
      if (!b.ptTitlePlayed && elapsed >= 1500) {
        b.ptTitlePlayed = true;
        if (window.SnakeAudio.playPizzaTowerTitle) window.SnakeAudio.playPizzaTowerTitle();
      }
      if (!b.ptSlamShook && elapsed >= 2250) {
        b.ptSlamShook = true;
        S.shakeIntensity = Math.max(S.shakeIntensity, 14);
      }
      if (elapsed >= 5300) {
        b.subState = 'phase1';
        b.subStartAt = now;
        b.grayApples = [];
        spawnBossGrayApple(b);
        spawnBossGrayApple(b);
        b.nextAttackAt = now + 950;
        b.lastMoveAt = now;
        S.lastTickTime = getGameNow();
        S.flashColor = '#ffffff';
        S.flashAlpha = 0.85;
        syncBossHUD();
        Fn.showEventToast('🔥 ФАЗА 1: СИЛА УКРАДЕНА!', 'Набери 10 серых яблок (0/10) и выживи!', '#ff3b30');
      }
      return;
    }

    // --------------------------------------------------------
    // 2B. АНИМАЦИЯ УСИЛЕНИЯ (резервная / если вызвана напрямую)
    // --------------------------------------------------------
    if (b.subState === 'powerup') {
      const elapsed = now - b.subStartAt;
      const bh = b.segments[0];
      const px = (bh.x + 0.5) * S.cellSize;
      const py = (bh.y + 0.5) * S.cellSize;
      if (Math.random() < 0.45) {
        const ang = Math.random() * Math.PI * 2;
        Fn.spawnParticles(px + Math.cos(ang) * 28, py + Math.sin(ang) * 28, Math.random() < 0.5 ? '#ff3b30' : '#ffd60a', 2, 70, 3);
      }
      if (elapsed >= 2100) {
        b.subState = 'phase1';
        b.subStartAt = now;
        b.form = 'powered';
        b.powered = true;
        b.camOverride = null;
        b.camZoom = 1;
        b.powerBolts = [];
        b.playerGoalScore = 0;
        b.grayApples = [];
        spawnBossGrayApple(b);
        spawnBossGrayApple(b);
        b.nextAttackAt = now + 1100;
        b.lastMoveAt = now;
        S.lastTickTime = getGameNow();
        syncBossHUD();
        Fn.showEventToast('🔥 ФАЗА 1 НАЧАЛАСЬ!', 'Набери 10 серых яблок (0/10) и выживай!', '#ff3b30');
      }
      return;
    }

    // --------------------------------------------------------
    // 3. АНИМАЦИЯ ТРЕСКА ОБОЛОЧКИ -> СТАРТ ФАЗЫ 2
    // --------------------------------------------------------
    if (b.subState === 'shell_crack') {
      const elapsed = now - b.subStartAt;
      if (elapsed >= 1900) {
        b.camOverride = null;
        b.camZoom = 1;
        S.lastTickTime = getGameNow();
        startBossPhase2(now, b);
      }
      return;
    }

    // Запускаем обновление Фазы 3 (3.1 / 3.2 / 3.3 / финал)
    if (b.subState === 'phase3_1' || b.subState === 'phase3_2_intro' || b.subState === 'phase3_2' || b.subState === 'phase3_3_wait' || b.subState === 'phase3_3' || b.subState === 'phase3_dissolve') {
      updateBossPhase3(now, dt, b, hx, hy, pHead);
    }

    // --------------------------------------------------------
    // 4. ИИ ДВИЖЕНИЯ КРАСНОЙ ЗМЕИ (Пролог, Фаза 1, Фаза 2, Фаза 3.1)
    // --------------------------------------------------------
    if (b.subState === 'prologue' || b.subState === 'phase1' || b.subState === 'phase2' || (b.subState === 'phase3_1' && (!b.p3 || !b.p3.ram))) {
      const prolTick = Math.max(78, Math.round(Fn.getEffectiveTickMs() * 1.02));
      const phase1Tick = Math.max(66, Math.round((Fn.getEffectiveTickMs() * 0.86) / (1 + (b.cycle - 1) * 0.06)));
      let currentTick = b.subState === 'prologue' ? prolTick : phase1Tick;
      if (b.subState === 'phase2' && b.p2) {
        currentTick = b.p2.miniWon ? Math.max(46, Math.round(phase1Tick / 1.5)) : phase1Tick;
      } else if (b.subState === 'phase3_1') {
        currentTick = Math.max(44, Math.round(phase1Tick * 0.72));
      }
      if (b.interceptingRainbow) {
        currentTick = Math.max(42, Math.round(prolTick * 0.44));
      }
      b.moveTickMs = currentTick;

      while (now - b.lastMoveAt >= currentTick) {
        b.lastMoveAt += currentTick;
        const bh = b.segments[0];
        let targetCell = getClosestGrayApple(b, bh);

        if (b.subState === 'prologue') {
          if (b.prologueApplesEaten >= 4 || now - b.subStartAt >= 10000) {
            startBossRainbowCutscene(now, b);
            return;
          }

          if (Math.hypot(bh.x - pHead.x, bh.y - pHead.y) < 7) {
            targetCell = {
              x: clamp(pHead.x + S.dir.x * 3, BOSS_XMIN + 1, BOSS_XMAX - 1),
              y: clamp(pHead.y + S.dir.y * 3, BOSS_YMIN + 1, BOSS_YMAX - 1),
            };
          }
        } else if (b.subState === 'phase1') {
          if (!targetCell || Math.floor(now / 2600) % 2 === 0) {
            targetCell = {
              x: clamp(pHead.x + S.dir.x * 4, BOSS_XMIN + 2, BOSS_XMAX - 2),
              y: clamp(pHead.y + S.dir.y * 4, BOSS_YMIN + 2, BOSS_YMAX - 2),
            };
          }
        } else if (b.subState === 'phase2' && b.p2) {
          const ringActive =
            now < b.p2.scorchedUntil || (b.p2.centerBurn && b.p2.centerBurn.phase === 'charge');
          if (ringActive) {
            // Во время заряда и горения центрального квадрата босс огибает арену по внешнему кольцу
            const ringWaypoints = [
              { x: BOSS_XMIN + 4, y: BOSS_YMIN + 2 },
              { x: BOSS_XMAX - 4, y: BOSS_YMIN + 2 },
              { x: BOSS_XMAX - 4, y: BOSS_YMAX - 2 },
              { x: BOSS_XMIN + 4, y: BOSS_YMAX - 2 },
            ];
            const wpIdx = Math.floor(now / 1500) % ringWaypoints.length;
            targetCell = ringWaypoints[wpIdx];
          } else if (b.p2.cycleStage === 'enraged' || b.p2.cycleStage === 'clamp_window') {
            // Бешеная погоня/метания без оглядки!
            targetCell = {
              x: clamp(Math.round(104 + Math.cos(now * 0.004) * 14), BOSS_XMIN + 2, BOSS_XMAX - 2),
              y: clamp(Math.round(15 + Math.sin(now * 0.005) * 11), BOSS_YMIN + 2, BOSS_YMAX - 2),
            };
          } else {
            // Держим дистанцию от игрока (выбираем угол подальше)
            targetCell = {
              x: pHead.x > 104 ? BOSS_XMIN + 5 : BOSS_XMAX - 5,
              y: pHead.y > 15 ? BOSS_YMIN + 5 : BOSS_YMAX - 5,
            };
          }
        } else if (b.subState === 'phase3_1') {
          if (b.p3 && Math.random() < (S.isTouchPerfMode ? 0.55 : 0.85)) {
            b.p3.fireTrails.push({ x: bh.x, y: bh.y, createdAt: now, until: now + 2200 });
            if (b.p3.fireTrails.length > (S.isTouchPerfMode ? 28 : 45)) b.p3.fireTrails.shift();
          }
          targetCell = {
            x: clamp(pHead.x + Math.round(Math.cos(now * 0.003) * 5), BOSS_XMIN + 2, BOSS_XMAX - 2),
            y: clamp(pHead.y + Math.round(Math.sin(now * 0.003) * 5), BOSS_YMIN + 2, BOSS_YMAX - 2),
          };
        }

        const growRef = { count: b.growQueue };
        b.dir = stepGenericBossSnake(b.segments, b.prevSegments, b.dir, targetCell, growRef, b, false);
        b.growQueue = growRef.count;

        const newBh = b.segments[0];
        if (b.powered || b.form === 'crimson' || b.interceptingRainbow) {
          b.bossTrail.push({
            x: (newBh.x + 0.5) * S.cellSize,
            y: (newBh.y + 0.5) * S.cellSize,
            life: 1,
          });
          if (b.bossTrail.length > (S.isTouchPerfMode ? 20 : 36)) b.bossTrail.shift();
        }

        // Съедание обычного серого яблока боссом (ловушки босс не трогает!)
        const gIdx = b.grayApples.findIndex((a) => !a.isDecoy && a.x === newBh.x && a.y === newBh.y);
        if (gIdx !== -1 && b.subState !== 'phase2') {
          const eaten = b.grayApples[gIdx];
          b.grayApples.splice(gIdx, 1);
          b.growQueue++;
          b.bossScore++;
          b.prologueApplesEaten++;
          Fn.spawnParticles((eaten.x + 0.5) * S.cellSize, (eaten.y + 0.5) * S.cellSize, '#b4bac6', 10, 120, 3);
          window.SnakeAudio.playEat(0.82);
          spawnBossGrayApple(b);
          syncBossHUD();
        }

        // Проверка в Фазе 2: врезалась ли неаккуратная Змея в тело игрока (ЗАЖИМ)!
        if (b.subState === 'phase2' && b.p2 && b.p2.cycleStage === 'clamp_window') {
          if (S.snake.some((s) => s.x === newBh.x && s.y === newBh.y)) {
            triggerBossPhase2ClampHit(now, b);
            return;
          }
        }
      }

      // Проверка столкновения игрока и Красной Змеи
      const bhNow = b.segments[0];
      const playerHitsBoss = b.segments.some((s) => s.x === pHead.x && s.y === pHead.y);
      const bossHitsPlayer = S.snake.some((s) => s.x === bhNow.x && s.y === bhNow.y);
      if ((playerHitsBoss || bossHitsPlayer) && !Fn.isInBlueCorridor(pHead.x, pHead.y)) {
        if ((S.portalMomentum >= 4 || S.enteredBossAtMaxPortal) && Fn.unlockAchievement) {
          Fn.unlockAchievement('terminal_velocity');
          S.enteredBossAtMaxPortal = false;
        }
        if (b.subState === 'phase2' && b.p2) {
          if (b.p2.cycleStage === 'clamp_window') {
            triggerBossPhase2ClampHit(now, b);
            return;
          }
          if (!b.p2.miniWon && now >= b.hurtCooldownUntil) {
            b.hurtCooldownUntil = now + 900;
            triggerBossPunishLaser(now, b, 'Попытка зажать без победы в шаре «?»!');
          } else if (now >= b.hurtCooldownUntil) {
            b.hurtCooldownUntil = now + 900;
            Fn.damagePlayer(now, 1, { parryable: true });
          }
        } else if (now >= b.hurtCooldownUntil) {
          b.hurtCooldownUntil = now + 900;
          const ix = (bhNow.x + 0.5) * S.cellSize;
          const iy = (bhNow.y + 0.5) * S.cellSize;
          Fn.spawnRing(ix, iy, '#ff3b30', 34);
          Fn.spawnParticles(ix, iy, '#ff4d6d', 14, 160, 3.5);
          window.SnakeAudio.playBossParry();
          Fn.damagePlayer(now, 1);
        }
      }
    }

    // --------------------------------------------------------
    // 4B. СПАМ АТАК И МЕХАНИК ФАЗЫ 2
    // --------------------------------------------------------
    if (b.subState === 'phase2' && b.p2) {
      const p2 = b.p2;
      const bh = b.segments[0];
      const bpx = (bh.x + 0.5) * S.cellSize;
      const bpy = (bh.y + 0.5) * S.cellSize;

      // 1) Скользящее отталкивание от телекинеза стен (удар о стену = -1 ХП без смерти!)
      if (p2.knockback && p2.knockback.remaining > 0 && now >= p2.knockback.nextStepAt) {
        p2.knockback.nextStepAt = now + 55;
        p2.knockback.remaining--;
        const nx = pHead.x + p2.knockback.dx;
        const ny = pHead.y + p2.knockback.dy;
        if (!isInBossInterior(nx, ny)) {
          // Удар о стену от телекинеза — снимает 1 ХП без мгновенной смерти!
          p2.knockback = null;
          S.shakeIntensity = 15;
          S.flashColor = '#4cc9ff';
          S.flashAlpha = 0.48;
          window.SnakeAudio.playEyeWallHit();
          Fn.spawnRing(hx, hy, '#4cc9ff', 42);
          Fn.spawnParticles(hx, hy, '#4cc9ff', 18, 190, 4);
          Fn.damagePlayer(now, 1);
          Fn.showEventToast('🧱 УДАР О СТЕНУ!', 'Телекинез впечатал в стену (-1 ❤️)!', '#4cc9ff');
        } else {
          S.prevSnake = S.snake.map((s) => ({ ...s }));
          const hitsNeck = S.snake.some((s, idx) => idx < S.snake.length - 1 && s.x === nx && s.y === ny);
          if (hitsNeck) {
            S.snake = S.snake.map((s) => ({
              x: clamp(s.x + p2.knockback.dx, BOSS_XMIN, BOSS_XMAX),
              y: clamp(s.y + p2.knockback.dy, BOSS_YMIN, BOSS_YMAX),
            }));
          } else {
            S.snake.unshift({ x: nx, y: ny });
            S.snake.pop();
          }
          Fn.spawnParticles(hx, hy, '#ff1e8a', 4, 80, 2.5);
        }
      }

      // 2) Переливающийся рикошетящий Шар «?»
      if (!p2.mysteryOrb && !p2.miniWon && now >= p2.nextOrbAt) {
        spawnPhase2MysteryOrb(now, b);
      }
      if (p2.mysteryOrb) {
        const orb = p2.mysteryOrb;
        orb.trail.push({ x: orb.x, y: orb.y });
        if (orb.trail.length > 9) orb.trail.shift();
        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;
        const xMin = BOSS_XMIN * S.cellSize + orb.radius;
        const xMax = (BOSS_XMAX + 1) * S.cellSize - orb.radius;
        const yMin = BOSS_YMIN * S.cellSize + orb.radius;
        const yMax = (BOSS_YMAX + 1) * S.cellSize - orb.radius;
        if (orb.x <= xMin) { orb.x = xMin; orb.vx = Math.abs(orb.vx); window.SnakeAudio.playPinballBounce(); }
        else if (orb.x >= xMax) { orb.x = xMax; orb.vx = -Math.abs(orb.vx); window.SnakeAudio.playPinballBounce(); }
        if (orb.y <= yMin) { orb.y = yMin; orb.vy = Math.abs(orb.vy); window.SnakeAudio.playPinballBounce(); }
        else if (orb.y >= yMax) { orb.y = yMax; orb.vy = -Math.abs(orb.vy); window.SnakeAudio.playPinballBounce(); }

        if (Math.hypot(hx - orb.x, hy - orb.y) <= orb.radius + S.cellSize * 0.6) {
          Fn.spawnRing(orb.x, orb.y, '#ffffff', 52);
          Fn.spawnParticles(orb.x, orb.y, '#ffd60a', 20, 190, 4);
          p2.mysteryOrb = null;
          Fn.startBossMinigame();
          return;
        }
      }

      // 3) Цикл огромного взрыва -> Окно зажима (или Наказание, если мини-игра не выиграна!)
      if (p2.cycleStage === 'enraged' && now >= p2.megaChargeAt) {
        p2.cycleStage = 'mega_charge';
        p2.megaChargeVisual = { x: bpx, y: bpy, startAt: now, warnMs: 1450, blasted: false, blastUntil: 0 };
        window.SnakeAudio.playMinosJudgementCharge();
        syncBossHUD();
        Fn.showEventToast('💥 ГИГАНТСКИЙ ВЗРЫВ!', 'Отбеги на 6 клеток, а затем ПЕРЕКРОЙ ЗМЕЕ ПУТЬ!', '#ff1e8a');
      } else if (p2.cycleStage === 'normal' && now >= p2.cycleFailDeadline && !p2.miniWon) {
        // Цикл завершён без победы в мини-игре!
        p2.cycleFailDeadline = now + 22000;
        triggerBossPunishLaser(now, b, 'Цикл прошёл без победы в шаре «?»!');
      }

      if (p2.megaChargeVisual) {
        const mv = p2.megaChargeVisual;
        if (p2.cycleStage === 'mega_charge') {
          mv.x = bpx;
          mv.y = bpy;
          if (!mv.blasted && now - mv.startAt >= mv.warnMs) {
            mv.blasted = true;
            mv.blastUntil = now + 450;
            S.impactFrameUntil = getGameNow() + 135;
            S.flashColor = '#ffffff';
            S.flashAlpha = 0.55;
            S.shakeIntensity = 18;
            Fn.spawnRing(mv.x, mv.y, '#ff1e8a', S.cellSize * 6.5);
            Fn.spawnParticles(mv.x, mv.y, '#ff9500', 30, 260, 4.8);
            window.SnakeAudio.playMinosJudgementBoom();
            if (Math.hypot(hx - mv.x, hy - mv.y) <= S.cellSize * 6.2) {
              Fn.damagePlayer(now, 1, { parryable: true });
            }
            p2.cycleStage = 'clamp_window';
            p2.clampUntil = now + 5200;
            syncBossHUD();
            Fn.showEventToast('⚡ ЗАЖИМАЙ СЕЙЧАС!', 'Перекрой путь неаккуратной Змее своей длиной (5с)!', '#ffd60a');
          }
        } else if (mv.blasted && now >= mv.blastUntil) {
          p2.megaChargeVisual = null;
        }
      }

      if (p2.cycleStage === 'clamp_window' && now >= p2.clampUntil) {
        p2.miniWon = false;
        p2.cycleStage = 'normal';
        p2.nextOrbAt = now + 1800;
        p2.cycleFailDeadline = now + 22000;
        syncBossHUD();
        triggerBossPunishLaser(now, b, 'Упустил момент зажима!');
      }

      // 4) Быстрый спам молниями и метеорами (общий рендер и единый формат startTime)
      if (now >= p2.nextStormMeteorAt && (!p2.centerBurn || p2.centerBurn.phase !== 'charge')) {
        const diffId = S.settings.difficulty;
        p2.nextStormMeteorAt = now + (diffId === 'ultra_easy' ? 2350 : diffId === 'easy' ? 1900 : Math.max(760, Math.round(1450 / Math.sqrt(diff.attackSpeedMult))));
        p2.stormToggle = !p2.stormToggle;
        if (p2.stormToggle) {
          const cnt = diffId === 'ultra_easy' ? 1 : clamp(Math.round(diff.stormBolts * 0.55), 2, 7);
          const cells = [];
          for (let i = 0; i < cnt; i++) {
            cells.push({
              x: BOSS_XMIN + 2 + Math.floor(Math.random() * (BOSS_XMAX - BOSS_XMIN - 4)),
              y: BOSS_YMIN + 2 + Math.floor(Math.random() * (BOSS_YMAX - BOSS_YMIN - 4)),
            });
          }
          p2.lightningWaves.push({ cells, startTime: now, warnMs: diff.stormWarnMs, struck: false, bolts: [] });
        } else {
          const mCount = clamp(Math.round(2 * diff.countMult), 1, 5);
          const fallDur = Math.max(460, Math.round(800 / Math.sqrt(diff.attackSpeedMult)));
          for (let i = 0; i < mCount; i++) {
            const tx = clamp(pHead.x + Math.floor((Math.random() - 0.5) * 14), BOSS_XMIN + 1, BOSS_XMAX - 1);
            const ty = clamp(pHead.y + Math.floor((Math.random() - 0.5) * 14), BOSS_YMIN + 1, BOSS_YMAX - 1);
            p2.meteors.push({
              tx,
              ty,
              skyY: BOSS_YMIN * S.cellSize - 80,
              startTime: now + i * 110,
              fallDuration: fallDur,
              impacted: false,
            });
          }
          window.SnakeAudio.playMeteorFall();
        }
      }

      p2.lightningWaves.forEach((lw) => {
        if (!lw.struck && now - lw.startTime >= lw.warnMs) {
          lw.struck = true;
          lw.strikeUntil = now + 340;
          lw.bolts = lw.cells.map((c) => {
            const tx = (c.x + 0.5) * S.cellSize;
            const ty = (c.y + 0.5) * S.cellSize;
            if (Math.abs(pHead.x - c.x) <= 1 && Math.abs(pHead.y - c.y) <= 1) Fn.damagePlayer(now, 1);
            return Fn.generateLightningBolt(tx + (Math.random() - 0.5) * 50, BOSS_YMIN * S.cellSize - 60, tx, ty);
          });
          window.SnakeAudio.playStormStrike();
          S.shakeIntensity = Math.max(S.shakeIntensity, 6);
        }
      });
      p2.lightningWaves = p2.lightningWaves.filter((lw) => !lw.struck || now < lw.strikeUntil);

      p2.meteors.forEach((m) => {
        if (!m.impacted && now >= m.startTime && now - m.startTime >= m.fallDuration) {
          m.impacted = true;
          const mx = (m.tx + 0.5) * S.cellSize;
          const my = (m.ty + 0.5) * S.cellSize;
          window.SnakeAudio.playMeteorImpact();
          Fn.spawnParticles(mx, my, '#ff9500', 14, 170, 3.5);
          Fn.spawnRing(mx, my, '#ff3b30', S.cellSize * 2);
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const cx = m.tx + dx;
              const cy = m.ty + dy;
              if (isInBossInterior(cx, cy)) p2.hotZones.push({ x: cx, y: cy, until: now + 1500 });
            }
          }
          if (Math.abs(pHead.x - m.tx) <= 1 && Math.abs(pHead.y - m.ty) <= 1) Fn.damagePlayer(now, 1);
        }
      });
      p2.meteors = p2.meteors.filter((m) => !m.impacted);
      p2.hotZones = p2.hotZones.filter((z) => now < z.until);
      if (p2.hotZones.some((z) => z.x === pHead.x && z.y === pHead.y)) {
        Fn.damagePlayer(now, 1);
      }

      // 5) Глобальный орбитальный удар по центру -> выжженный красный квадрат 24×24 на 10с (кольцевой бег)
      if (!p2.centerBurn && p2.cycleStage === 'normal' && now >= p2.nextCenterBurnAt && now >= p2.scorchedUntil) {
        p2.centerBurn = { phase: 'charge', startAt: now, chargeAt: now, warnMs: 1650 };
        p2.nextCenterBurnAt = now + 20500;
        p2.orbitals.push({
          px: 104 * S.cellSize,
          py: 15 * S.cellSize,
          skyY: BOSS_YMIN * S.cellSize - 90,
          startTime: now,
          warnMs: 1650,
          fired: false,
          fireUntil: 0,
          radiusScale: 4.4,
          beamScale: 3.8,
          blastDur: 780,
          isCenterColossal: true,
        });
        window.SnakeAudio.playMinosJudgementCharge();
        window.SnakeAudio.playLaserCharge();
        Fn.showEventToast('☄️ ОРБИТАЛЬНЫЙ УДАР ПО ЦЕНТРУ!', 'Беги на внешнее кольцо — центр станет лавой!', '#ff5722');
      }
      if (now < p2.scorchedUntil && isBossCenterCell(pHead.x, pHead.y) && !U.isFireResistActive()) {
        Fn.damagePlayer(now, 1);
        Fn.applyPlayerBurn(now, 8000);
      }

      // 6) Глаза Хоумлендера (двойные лучи прямо из зрачков + безвредный визуальный огонёк сгорания яблока)
      b.grayApples.forEach((a) => {
        if (a.isDecoy || a.burning) return;
        const distPlayer = Math.hypot(pHead.x - a.x, pHead.y - a.y);
        const distBoss = Math.hypot(bh.x - a.x, bh.y - a.y);
        if (distPlayer <= 4.6 && (!p2.miniWon || distBoss < 9.5)) {
          a.burning = true;
          const ax = (a.x + 0.5) * S.cellSize;
          const ay = (a.y + 0.5) * S.cellSize;
          p2.eyeBeams.push({
            bx: bpx,
            by: bpy,
            ax,
            ay,
            spawnAt: now,
            warnMs: 250,
            fireMs: 280,
            appleObj: a,
            burned: false,
          });
          window.SnakeAudio.playHomelanderZap();
        }
      });

      p2.eyeBeams.forEach((eb) => {
        const el = now - eb.spawnAt;
        if (el >= eb.warnMs && !eb.burned) {
          eb.burned = true;
          const idx = b.grayApples.indexOf(eb.appleObj);
          if (idx !== -1) {
            b.grayApples.splice(idx, 1);
            p2.burnedEmbers.push({ x: eb.ax, y: eb.ay, startAt: now, until: now + 550 });
            Fn.spawnParticles(eb.ax, eb.ay, '#ff3b30', 14, 150, 3.2);
            Fn.spawnParticles(eb.ax, eb.ay, '#ffd60a', 8, 110, 2.8);
            Fn.spawnRing(eb.ax, eb.ay, '#ff5722', 24);
            spawnBossPhase2Apple(b);
          }
        }
      });
      p2.eyeBeams = p2.eyeBeams.filter((eb) => now - eb.spawnAt < eb.warnMs + eb.fireMs);
      p2.burnedEmbers = p2.burnedEmbers.filter((em) => now < em.until);

      // 7) Взрывы возле себя + усиленные глобальные орбитальные атаки (общий рендер!)
      if (now >= p2.nextOrbitalSelfAt && p2.cycleStage === 'normal') {
        const diffId = S.settings.difficulty;
        p2.nextOrbitalSelfAt = now + (diffId === 'ultra_easy' ? 8600 : diffId === 'easy' ? 7200 : Math.max(3600, Math.round(5800 / Math.sqrt(diff.attackSpeedMult))));
        p2.selfBlasts.push({ x: bpx, y: bpy, radius: S.cellSize * 3.5, startAt: now, warnMs: 920, blasted: false, until: 0 });
        const oCount = diffId === 'ultra_easy' ? 1 : clamp(Math.round(2 * diff.countMult), 1, 4);
        for (let i = 0; i < oCount; i++) {
          const tx = clamp(pHead.x + Math.floor((Math.random() - 0.5) * 16), BOSS_XMIN + 2, BOSS_XMAX - 2);
          const ty = clamp(pHead.y + Math.floor((Math.random() - 0.5) * 16), BOSS_YMIN + 2, BOSS_YMAX - 2);
          p2.orbitals.push({
            tx,
            ty,
            skyY: BOSS_YMIN * S.cellSize - 90,
            startTime: now + i * 260,
            warnMs: 980,
            fired: false,
            fireUntil: 0,
            radiusScale: 1.35,
            beamScale: 1.5,
            blastDur: 480,
          });
        }
        window.SnakeAudio.playLaserCharge();
      }

      p2.selfBlasts.forEach((sb) => {
        if (!sb.blasted && now - sb.startAt >= sb.warnMs) {
          sb.blasted = true;
          sb.until = now + 380;
          Fn.spawnParticles(sb.x, sb.y, '#ff1e8a', 20, 200, 4);
          Fn.spawnRing(sb.x, sb.y, '#ffd60a', sb.radius);
          window.SnakeAudio.playExplosion(false);
          if (Math.hypot(hx - sb.x, hy - sb.y) <= sb.radius) Fn.damagePlayer(now, 1);
        }
      });
      p2.selfBlasts = p2.selfBlasts.filter((sb) => !sb.blasted || now < sb.until);

      p2.orbitals.forEach((o) => {
        if (now < o.startTime) return;
        if (!o.fired && now - o.startTime >= o.warnMs) {
          o.fired = true;
          const dur = o.blastDur || 480;
          o.fireUntil = now + dur;
          const ox = o.px !== undefined ? o.px : (o.tx + 0.5) * S.cellSize;
          const oy = o.py !== undefined ? o.py : (o.ty + 0.5) * S.cellSize;
          if (o.isCenterColossal) {
            p2.centerBurn = null;
            p2.scorchedUntil = now + 10000;
            S.impactFrameUntil = getGameNow() + 140;
            S.flashColor = '#ff5722';
            S.flashAlpha = 0.55;
            S.shakeIntensity = 22;
            Fn.spawnRing(ox, oy, '#ff3b30', S.cellSize * 11.5);
            Fn.spawnParticles(ox, oy, '#ff5722', 38, 300, 5.2);
            window.SnakeAudio.playExplosion(true);
            window.SnakeAudio.playLaserBeam();
            if (isBossCenterCell(pHead.x, pHead.y)) {
              Fn.damagePlayer(now, 1, { parryable: true });
              Fn.applyPlayerBurn(now, 10000);
            }
          } else {
            const sc = o.radiusScale || 1;
            Fn.spawnParticles(ox, oy, '#ff9500', 26, 240, 4.4);
            Fn.spawnRing(ox, oy, '#ffd60a', S.cellSize * 2.8 * sc);
            S.shakeIntensity = Math.max(S.shakeIntensity, 12);
            window.SnakeAudio.playMeteorImpact();
            window.SnakeAudio.playLaserBeam();
            if (Math.hypot(hx - ox, hy - oy) <= S.cellSize * 2.55 * sc) Fn.damagePlayer(now, 1);
          }
        }
      });
      p2.orbitals = p2.orbitals.filter((o) => !o.fired || now < o.fireUntil);

      // 8) Телекинез стен (бросает куски стен в игрока -> отталкивает; при ударе в стену -1 ХП без смерти!)
      if (now >= p2.nextWallThrowAt && !p2.knockback) {
        p2.nextWallThrowAt = now + Math.max(4600, Math.round(7400 / Math.sqrt(diff.attackSpeedMult)));
        const side = Math.floor(Math.random() * 4);
        const wx = side === 0 ? BOSS_XMIN + 0.5 : side === 1 ? BOSS_XMAX + 0.5 : clamp(pHead.x, BOSS_XMIN + 3, BOSS_XMAX - 3);
        const wy = side === 2 ? BOSS_YMIN + 0.5 : side === 3 ? BOSS_YMAX + 0.5 : clamp(pHead.y, BOSS_YMIN + 3, BOSS_YMAX - 3);
        p2.wallThrows.push({
          x: wx * S.cellSize,
          y: wy * S.cellSize,
          vx: 0,
          vy: 0,
          spawnAt: now,
          warnMs: 850,
          thrown: false,
          hit: false,
          rot: 0,
        });
        window.SnakeAudio.playTelekinesis();
      }

      p2.wallThrows.forEach((wt) => {
        const el = now - wt.spawnAt;
        if (!wt.thrown && el >= wt.warnMs) {
          wt.thrown = true;
          const ang = Math.atan2(hy - wt.y, hx - wt.x);
          const spd = 390 * Math.sqrt(diff.speedMult);
          wt.vx = Math.cos(ang) * spd;
          wt.vy = Math.sin(ang) * spd;
          window.SnakeAudio.playWallThrow();
        } else if (wt.thrown) {
          wt.x += wt.vx * dt;
          wt.y += wt.vy * dt;
          wt.rot += dt * 7;
          if (!wt.hit && Math.hypot(hx - wt.x, hy - wt.y) <= S.cellSize * 1.15) {
            wt.hit = true;
            // Определяем ортогональное направление отталкивания игрока
            const kdx = Math.abs(wt.vx) >= Math.abs(wt.vy) ? Math.sign(wt.vx) : 0;
            const kdy = Math.abs(wt.vy) > Math.abs(wt.vx) ? Math.sign(wt.vy) : 0;
            p2.knockback = { dx: kdx, dy: kdy, remaining: 5, nextStepAt: now };
            Fn.spawnRing(hx, hy, '#ff1e8a', 36);
            Fn.spawnParticles(hx, hy, '#4cc9ff', 14, 170, 3.5);
            S.shakeIntensity = Math.max(S.shakeIntensity, 9);
            window.SnakeAudio.playBossParry();
          }
        }
      });
      p2.wallThrows = p2.wallThrows.filter(
        (wt) =>
          !wt.hit &&
          wt.x > (BOSS_XMIN - 4) * S.cellSize &&
          wt.x < (BOSS_XMAX + 5) * S.cellSize &&
          wt.y > (BOSS_YMIN - 4) * S.cellSize &&
          wt.y < (BOSS_YMAX + 5) * S.cellSize
      );

      p2.punishLasers = p2.punishLasers.filter((pl) => now < pl.until);
    }

    // --------------------------------------------------------
    // 5. ЦИКЛИЧЕСКИЕ АТАКИ ФАЗЫ 1
    // --------------------------------------------------------
    if (b.subState === 'phase1') {
      // Запуск новой атаки после завершения предыдущей
      if (!b.activeAttack && now >= b.nextAttackAt) {
        startNextPhase1Attack(b, now);
      }

      if (b.activeAttack) {
        const atk = b.activeAttack;
        if (atk.kind === 'swords') {
          if (atk.wavesSpawned < atk.totalWaves && now >= atk.nextWaveAt) {
            b._spawnSwordWave(now, atk.wavesSpawned);
            atk.wavesSpawned++;
            atk.nextWaveAt = now + atk.waveInterval;
          } else if (atk.wavesSpawned >= atk.totalWaves && b.swords.length === 0) {
            b.activeAttack = null;
            b.nextAttackAt = now + Math.max(550, Math.round(950 / diff.attackSpeedMult));
          }
        } else if (atk.kind === 'ricochet_laser') {
          if (atk.burstsFired < atk.totalBursts && now >= atk.nextBurstAt) {
            fireBossLaserBurst(b, now);
            atk.burstsFired++;
            atk.nextBurstAt = now + atk.burstInterval;
          } else if (atk.burstsFired >= atk.totalBursts && b.lasers.length === 0 && now - atk.startAt > 1400) {
            b.activeAttack = null;
            b.nextAttackAt = now + Math.max(520, Math.round(880 / diff.attackSpeedMult));
          }
        } else if (atk.kind === 'bombs_reactor') {
          if (now >= atk.until && !b.reactor && b.bombs.length === 0) {
            b.activeAttack = null;
            b.nextAttackAt = now + Math.max(500, Math.round(850 / diff.attackSpeedMult));
          }
        } else if (atk.kind === 'clones') {
          if (atk.lasersLeft > 0 && now >= atk.nextLaserAt && b.clones.length > 0) {
            fireBossLaserBurst(b, now);
            atk.lasersLeft--;
            atk.nextLaserAt = now + 1500;
          }
          if (now >= atk.until || (b.clones.length === 0 && b.lasers.length === 0)) {
            b.clones.forEach((c) => destroyBossClone(c, now, 'timeout'));
            b.clones = [];
            b.activeAttack = null;
            b.nextAttackAt = now + Math.max(550, Math.round(920 / diff.attackSpeedMult));
          }
        }
      }

      updateBossCommonProjectiles(b, now, dt, hx, hy);
      if (!S.snakeBoss || S.state !== 'playing') return;

      // Обновление бомб
      b.bombs.forEach((bm) => {
        if (!bm.exploded && now >= bm.explodeAt) {
          bm.exploded = true;
          bm.blastUntil = now + 380;
          const bx = (bm.x + 0.5) * S.cellSize;
          const by = (bm.y + 0.5) * S.cellSize;
          Fn.spawnParticles(bx, by, '#ff9500', 18, 175, 4);
          Fn.spawnRing(bx, by, '#ff3b30', S.cellSize * 2.2);
          S.shakeIntensity = Math.max(S.shakeIntensity, 8);
          window.SnakeAudio.playExplosion(false);
          if (Math.abs(pHead.x - bm.x) <= 1 && Math.abs(pHead.y - bm.y) <= 1) {
            Fn.damagePlayer(now, 1, { parryable: true });
          }
        }
      });
      b.bombs = b.bombs.filter((bm) => !bm.exploded || now < bm.blastUntil);

      // Обновление реактора
      if (b.reactor) {
        const r = b.reactor;
        const rEl = now - r.spawnedAt;
        if (!r.defused && Math.abs(pHead.x - r.x) <= 1 && Math.abs(pHead.y - r.y) <= 1) {
          r.defused = true;
          const rx = (r.x + 0.5) * S.cellSize;
          const ry = (r.y + 0.5) * S.cellSize;
          Fn.spawnParticles(rx, ry, '#30d158', 22, 190, 4);
          Fn.spawnRing(rx, ry, '#98f5ae', 48);
          window.SnakeAudio.playMinecraftApple();
          Fn.triggerHealAction('boss_hit', now);
          S.runReactorsDefused = (S.runReactorsDefused || 0) + 1;
          Fn.tryDropIngredient('detonator_fuse', rx, ry, 0.45);
          // (reactor_master removed — achievements reworked)
          b.reactor = null;
          Fn.showEventToast('✅ Кнопка детонатора отключена!', 'Взрыв отменён!', '#30d158');
        } else if (!r.defused && rEl >= r.duration) {
          b.reactor = null;
          b.reactorBlastUntil = now + 420;
          S.flashColor = '#ff3b30';
          S.flashAlpha = 0.65;
          S.shakeIntensity = 17;
          window.SnakeAudio.playExplosion(true);
          Fn.damagePlayer(now, 1);
        }
      }

      // Обновление клонов Красной Змеи
      b.clones.forEach((c) => {
        if (c.dead) return;
        while (now - c.lastMoveAt >= c.tickMs) {
          c.lastMoveAt += c.tickMs;
          const target = {
            x: clamp(pHead.x + S.dir.x * 2, BOSS_XMIN + 1, BOSS_XMAX - 1),
            y: clamp(pHead.y + S.dir.y * 2, BOSS_YMIN + 1, BOSS_YMAX - 1),
          };
          const growRef = { count: c.growQueue };
          c.dir = stepGenericBossSnake(c.segments, c.prevSegments, c.dir, target, growRef, b, true);
          c.growQueue = growRef.count;

          const ch = c.segments[0];
          // 1) Подрезал ли игрок клона своим телом?
          const hitPlayerBody = S.snake.some((seg, idx) => idx >= 1 && seg.x === ch.x && seg.y === ch.y);
          if (hitPlayerBody) {
            destroyBossClone(c, now, 'cut');
            return;
          }
          // 2) Врезался ли клон головой в голову игрока
          if (ch.x === pHead.x && ch.y === pHead.y) {
            // Если игрок шёл поперёк — засчитываем подрез, иначе игрок получает урон!
            if (S.dir.x * c.dir.x + S.dir.y * c.dir.y === 0) {
              destroyBossClone(c, now, 'cut');
            } else {
              Fn.damagePlayer(now, 1, { parryable: true });
              destroyBossClone(c, now, 'crash');
            }
            return;
          }
        }

        // Проверка попадания клона под любую атаку на арене!
        if (c.segments.some((seg) => isCellInHazard(seg, b, now))) {
          destroyBossClone(c, now, 'attack');
          return;
        }
        // Если игрок сам головой врезался в корпус клона
        if (c.segments.some((seg, idx) => idx >= 1 && seg.x === pHead.x && seg.y === pHead.y)) {
          Fn.damagePlayer(now, 1);
        }
      });
      b.clones = b.clones.filter((c) => !c.dead);
    }

    // --------------------------------------------------------
    // 6. ПЕРЕХОД 1 -> 2 (Таран на игрока с возможностью подрезать!)
    // --------------------------------------------------------
    if (b.subState === 'transition1to2') {
      const rEl = now - b.ramPhaseAt;
      if (b.ramPhase === 'aim') {
        const bh = b.segments[0];
        b.ramPx = { x: (bh.x + 0.5) * S.cellSize, y: (bh.y + 0.5) * S.cellSize };
        const ramAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'boss_ram') : { x: hx, y: hy };
        const ang = Math.atan2(ramAim.y - b.ramPx.y, ramAim.x - b.ramPx.x);
        b.ramDir = { x: Math.cos(ang), y: Math.sin(ang) };
        const aimDur = Math.max(520, Math.round(860 / Math.sqrt(diff.attackSpeedMult)));
        if (rEl >= aimDur) {
          b.ramPhase = 'dash';
          b.ramPhaseAt = now;
          b.ramTrail = [];
          window.SnakeAudio.playMinosDash();
        }
      } else if (b.ramPhase === 'dash') {
        const dashSpeed = 370 * Math.sqrt(diff.speedMult);
        b.ramPx.x += b.ramDir.x * dashSpeed * dt;
        b.ramPx.y += b.ramDir.y * dashSpeed * dt;

        // Тянем сегменты змеи за таранящей головой плавно
        const cellX = clamp(Math.floor(b.ramPx.x / S.cellSize), BOSS_XMIN, BOSS_XMAX);
        const cellY = clamp(Math.floor(b.ramPx.y / S.cellSize), BOSS_YMIN, BOSS_YMAX);
        if (b.segments[0].x !== cellX || b.segments[0].y !== cellY) {
          b.prevSegments = b.segments.map((s) => ({ ...s }));
          b.segments.unshift({ x: cellX, y: cellY });
          b.segments.pop();
        }
        b.bossTrail.push({ x: b.ramPx.x, y: b.ramPx.y, life: 1 });

        // Проверка 1: Игрок подрезал босса (босс врезался головой в тело игрока i >= 1)!
        let cutBody = false;
        for (let i = 1; i < S.snake.length; i++) {
          const sx = (S.snake[i].x + 0.5) * S.cellSize;
          const sy = (S.snake[i].y + 0.5) * S.cellSize;
          if (Math.hypot(b.ramPx.x - sx, b.ramPx.y - sy) <= S.cellSize * 0.92) {
            cutBody = true;
            break;
          }
        }
        if (cutBody) {
          triggerBossShellCrack(now, b);
          return;
        }

        // Проверка 2: Игрок упустил момент и таран ударил прямо в голову игрока!
        if (Math.hypot(b.ramPx.x - hx, b.ramPx.y - hy) <= S.cellSize * 0.85) {
          Fn.damagePlayer(now, 1);
          b.ramPhase = 'recover';
          b.ramPhaseAt = now;
          // Отлетает в противоположный край арены!
          const farX = hx > (BOSS_XMIN + BOSS_XMAX) * S.cellSize * 0.5 ? BOSS_XMIN + 3 : BOSS_XMAX - 3;
          const farY = hy > (BOSS_YMIN + BOSS_YMAX) * S.cellSize * 0.5 ? BOSS_YMIN + 3 : BOSS_YMAX - 3;
          b.segments = b.segments.map((_, idx) => ({
            x: clamp(farX + (farX < 100 ? -idx : idx), BOSS_XMIN + 1, BOSS_XMAX - 1),
            y: farY,
          }));
          b.prevSegments = b.segments.map((s) => ({ ...s }));
          b.ramPx = { x: (farX + 0.5) * S.cellSize, y: (farY + 0.5) * S.cellSize };
          Fn.spawnRing(hx, hy, '#ff3b30', 44);
          return;
        }

        // Долетели до границы арены без попадания -> разворот на краю и повторный рывок
        const minPxX = (BOSS_XMIN + 1) * S.cellSize;
        const maxPxX = BOSS_XMAX * S.cellSize;
        const minPxY = (BOSS_YMIN + 1) * S.cellSize;
        const maxPxY = BOSS_YMAX * S.cellSize;
        if (b.ramPx.x <= minPxX || b.ramPx.x >= maxPxX || b.ramPx.y <= minPxY || b.ramPx.y >= maxPxY || rEl >= 1150) {
          b.ramPhase = 'recover';
          b.ramPhaseAt = now;
        }
      } else if (b.ramPhase === 'recover') {
        if (rEl >= 520) {
          b.ramPhase = 'aim';
          b.ramPhaseAt = now;
        }
      }
    }
  }

  function advanceBossPhaseByDice(now) {
    const b = S.snakeBoss;
    if (!b || b.subState === 'phase3_3' || b.subState === 'phase3_dissolve') return false;
    const sub = b.subState;
    if (S.bossMinigame && Fn.closeBossMinigame) Fn.closeBossMinigame();
    if (sub === 'prologue' || sub === 'rainbow_cutscene' || sub === 'powerup') {
      boardFrame.classList.remove('cutscene-active');
      b.camOverride = null;
      b.camZoom = 1;
      b.playerPxOverride = null;
      b.bossPxOverride = null;
      b.rainbowApple = null;
      startBossPhase1Direct(now, 0);
      Fn.showEventToast('🎲 6! ПРЫЖОК ФАЗЫ!', 'Начинается 1-я фаза Змеи 2!', '#facc15');
    } else if (sub === 'phase1' || sub === 'transition1to2' || sub === 'shell_crack') {
      b.activeAttack = null;
      b.swords = [];
      b.lasers = [];
      b.ricochets = [];
      b.bombs = [];
      b.reactor = null;
      b.clones = [];
      b.camOverride = null;
      b.camZoom = 1;
      b.bossPxOverride = null;
      b.playerPxOverride = null;
      b.powered = true;
      startBossPhase2(now, b);
      Fn.showEventToast('🎲 6! ПРЫЖОК ФАЗЫ!', 'Мгновенный переход на Фазу 2!', '#facc15');
    } else if (sub === 'phase2') {
      b.bossPxOverride = null;
      b.playerPxOverride = null;
      startBossStage31(now, b);
      Fn.showEventToast('🎲 6! ПРЫЖОК ФАЗЫ!', 'Мгновенный переход на Фазу 3.1!', '#facc15');
    } else if (sub === 'phase3_1') {
      b.bossPxOverride = null;
      startBossStage32Glitch(now, b, true);
      Fn.showEventToast('🎲 6! ПРЫЖОК ФАЗЫ!', 'Мгновенный прорыв в Фазу 3.2!', '#facc15');
    } else if (sub === 'phase3_2_intro' || sub === 'phase3_2') {
      S.escapeDoorOpen = true;
      S.finalDoorOpen = true;
      S.currentRoom = 'final';
      const len = Math.max(4, S.snake.length);
      S.dir = { x: 1, y: 0 };
      S.snake = Array.from({ length: len }, (_, i) => ({ x: FINAL_XMIN + 4 - Math.min(3, i), y: 15 + Math.max(0, i - 3) }));
      S.prevSnake = S.snake.map((s) => ({ ...s }));
      S.inputQueue = [];
      S.camX = FINAL_XMIN * S.cellSize + CANVAS_W / 2;
      S.camY = 15 * S.cellSize;
      b.camOverride = null;
      b.camZoom = 1;
      b.bossPxOverride = null;
      startBossStage33Transition(now, b);
      startBossStage33Battle(now, b);
      Fn.showEventToast('🎲 6! ПРЫЖОК ФАЗЫ!', 'Телепорт сразу в финальную битву 3.3!', '#facc15');
    } else if (sub === 'phase3_3_wait') {
      S.currentRoom = 'final';
      startBossStage33Battle(now, b);
      Fn.showEventToast('🎲 6! ПРЫЖОК ФАЗЫ!', 'Начинается финальная фаза 3.3!', '#facc15');
    }
    return true;
  }

  Fn.evalPhase3EyeSweepPos = evalPhase3EyeSweepPos;

  Object.assign(Fn, { syncBossHUD, isBossCenterCell, isInBossInterior, findFreeBossCell, spawnBossGrayApple, createSnakeBossState, startSnakeBossIntro, startBossPhase1Direct, bfsFreeSpace, chooseBossSnakeDir, stepGenericBossSnake, getClosestGrayApple, moveChainSteeredPx, startBossRainbowCutscene, triggerBossPowerUp, destroyBossClone, spawnBossPhase1Swords, spawnBossPhase1RicochetAndLasers, fireBossLaserBurst, spawnBossPhase1BombsAndReactor, spawnBossPhase1Clones, startNextPhase1Attack, startBossTransition1to2, triggerBossShellCrack, spawnBossPhase2Apple, spawnPhase2MysteryOrb, createBossPhase2State, startBossPhase2, startBossPhase2Direct, triggerBossPunishLaser, triggerBossPhase2ClampHit, spawnD20OrbitalBarrage, getBossArenaBounds, updateBossOrbitalsList, spawnPhase3BulletHellWave, triggerBossStage3VictoryDissolve, updateBossPhase3, spawnBossPhase3Reactors, getPhase3DiffTuning, getPhase3PlayableBounds, spawnPhase3EscalationVoid, spawnPhase3EscalationOrbitals, spawnPhase3EyeSweep, spawnPhase3CorridorOrb, createBossPhase3State, startBossStage31, startBossStage31Direct, startBossStage32Glitch, enterBossStage32Corridor, startBossStage32Direct, startBossStage33Transition, buildPhase3BoneFence, startBossStage33Battle, startBossStage33Direct, onBossMinigameClosed, isCellInHazard, updateSnakeBoss, advanceBossPhaseByDice });
})(window.SnakeApp);

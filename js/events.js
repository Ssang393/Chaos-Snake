((App) => {
  'use strict';
  const { C, DOM, S, U, Fn, Bake } = App;
  const { CANVAS_W, CANVAS_H, APPLE_TYPES } = C;
  const { eventTimerBadge, boardFrame } = DOM;
  const { getDifficulty, clamp, pointToSegmentDist, lerp, easeInOutCubic, getGameNow } = U;

  function computeMinesweeperNumbers(bombs) {
    const numbers = Array.from({ length: S.rows }, () => Array(S.cols).fill(0));
    for (let y = 0; y < S.rows; y++) {
      for (let x = 0; x < S.cols; x++) {
        if (bombs.has(`${x},${y}`)) continue;
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < S.cols && ny >= 0 && ny < S.rows && bombs.has(`${nx},${ny}`)) {
              count++;
            }
          }
        }
        numbers[y][x] = count;
      }
    }
    return numbers;
  }

  function startRedEvent(now, hard3x = false) {
    if (S.redAttackBag.length === 0) {
      S.redAttackBag = ['minesweeper', 'tetris', 'paint'];
      for (let i = S.redAttackBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [S.redAttackBag[i], S.redAttackBag[j]] = [S.redAttackBag[j], S.redAttackBag[i]];
      }
    }
    const kind = S.redAttackBag.pop();
    if (kind === 'minesweeper') startMinesweeperEvent(now, hard3x);
    else if (kind === 'tetris') startTetrisEvent(now, hard3x);
    else startPaintEvent(now, hard3x);
  }

  function startTetrisEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('red_apple');
    // Разбиваем нижние 2 ряда (34 колонки) на тетрис-блоки для гарантированного заполнения низа
    const colors = ['#00c7ff', '#ffd60a', '#bf5af2', '#30d158', '#ff9500', '#ff3b30', '#4e7cf6'];
    const pieces = [];
    let x = 0;
    let idx = 0;
    while (x < S.cols) {
      const rem = S.cols - x;
      const w = rem === 2 ? 2 : rem === 6 ? 2 : Math.random() < 0.65 ? 4 : 2;
      const h = w === 2 ? 2 : 1; // 4x1 полосы и 2x2 квадраты идеально закрывают 34 колонки
      pieces.push({
        x,
        y: -h - 1,
        w,
        h,
        targetY: S.rows - h,
        color: colors[idx % colors.length],
        active: false,
        landed: false,
        lastStepAt: 0,
      });
      x += w;
      idx++;
    }
    // Перемешиваем порядок падения
    for (let i = pieces.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
    }

    const diff = getDifficulty();
    S.tetrisEvent = {
      hard3x,
      pieces,
      queueIdx: 0,
      settled: new Set(), // 'x,y'
      settledColors: {},
      fallInterval: Math.max(40, Math.round((hard3x ? 75 : 120) / diff.attackSpeedMult)),
      nextSpawnAt: now + 300,
      spawnInterval: Math.max(180, Math.round((hard3x ? 350 : 620) / diff.attackSpeedMult)),
      phase: 'falling', // 'falling' | 'clearing'
      clearAt: 0,
    };

    eventTimerBadge.textContent = '🟦 ТЕТРИС';
    eventTimerBadge.classList.remove('hidden');
    Fn.showEventToast('🟦 Тетрис!', 'Уклоняйся от падающих блоков, пока низ не очистится!', '#00c7ff');
    window.SnakeAudio.playTetrisLand();
  }

  function updateTetrisEvent(now) {
    if (!S.tetrisEvent || S.state !== 'playing') return;

    const head = S.snake[0];

    if (S.tetrisEvent.phase === 'clearing') {
      if (now - S.tetrisEvent.clearAt >= 500) {
        if (Fn.grantEddi) Fn.grantEddi(200);
        S.tetrisEvent = null;
        eventTimerBadge.classList.add('hidden');
      }
      return;
    }

    // Спавним по 1–2 блока за раз (в БОЛЬ / АД чаще по 2 сразу)
    if (S.tetrisEvent.queueIdx < S.tetrisEvent.pieces.length && now >= S.tetrisEvent.nextSpawnAt) {
      const burst =
        (S.settings.difficulty === 'pain' || S.settings.difficulty === 'hell') &&
          S.tetrisEvent.queueIdx + 1 < S.tetrisEvent.pieces.length &&
          Math.random() < 0.55
          ? 2
          : 1;
      for (let b = 0; b < burst; b++) {
        const p = S.tetrisEvent.pieces[S.tetrisEvent.queueIdx++];
        p.active = true;
        p.lastStepAt = now;
      }
      S.tetrisEvent.nextSpawnAt = now + S.tetrisEvent.spawnInterval;
    }

    let allLanded = S.tetrisEvent.queueIdx >= S.tetrisEvent.pieces.length;

    S.tetrisEvent.pieces.forEach((p) => {
      if (!p.active || p.landed) return;
      allLanded = false;

      if (now - p.lastStepAt >= S.tetrisEvent.fallInterval) {
        p.lastStepAt = now;
        p.y += 1;

        // Проверка столкновения падающего блока с головой змейки
        if (head.x >= p.x && head.x < p.x + p.w && head.y >= p.y && head.y < p.y + p.h) {
          Fn.damagePlayer(now);
          if (!S.tetrisEvent || S.state !== 'playing') return;
        }

        if (p.y >= p.targetY) {
          p.y = p.targetY;
          p.landed = true;
          for (let dy = 0; dy < p.h; dy++) {
            for (let dx = 0; dx < p.w; dx++) {
              const key = `${p.x + dx},${p.y + dy}`;
              S.tetrisEvent.settled.add(key);
              S.tetrisEvent.settledColors[key] = p.color;
            }
          }
          window.SnakeAudio.playTetrisLand();
        }
      }
    });

    if (S.tetrisEvent.settled.has(`${head.x},${head.y}`)) {
      Fn.damagePlayer(now);
      if (!S.tetrisEvent || S.state !== 'playing') return;
    }

    // Проверяем, полностью ли заполнен нижний ряд
    let bottomFull = true;
    for (let cx = 0; cx < S.cols; cx++) {
      if (!S.tetrisEvent.settled.has(`${cx},${S.rows - 1}`)) {
        bottomFull = false;
        break;
      }
    }

    if (bottomFull && allLanded) {
      S.tetrisEvent.phase = 'clearing';
      S.tetrisEvent.clearAt = now;
      window.SnakeAudio.playTetrisClear();
      S.shakeIntensity = Math.max(S.shakeIntensity, 8);
      for (let cx = 0; cx < S.cols; cx += 3) {
        Fn.spawnParticles((cx + 0.5) * S.cellSize, (S.rows - 0.5) * S.cellSize, '#ffffff', 6, 150, 3);
      }
      Fn.showEventToast('🟦 Линия очищена!', 'Тетрис завершён!', '#30d158');
    }
  }

  function startPaintEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('red_apple');
    const diff = getDifficulty();
    S.paintEvent = {
      hard3x,
      startTime: now,
      duration: 12000,
      strokes: [], // { cells: [{x,y}], startTime, warnDuration: 480 }
      wallCells: new Set(),
      nextStrokeAt: now + 350,
      strokeInterval: Math.max(240, Math.round((hard3x ? 520 : 920) / diff.attackSpeedMult)),
      warnDuration: Math.max(220, Math.round((hard3x ? 300 : 480) / diff.attackSpeedMult)),
    };
    eventTimerBadge.textContent = '🎨 ПЕИНТ 12.0с';
    eventTimerBadge.classList.remove('hidden');
    Fn.updateMobileControlsVisibility();
    Fn.showEventToast('🎨 MS Paint!', 'Стирай чёрные стены курсором или пальцем!', '#ffffff');
    window.SnakeAudio.playPaintStroke();
  }

  function erasePaintAt(px, py) {
    if (!S.paintEvent || S.state !== 'playing') return false;
    const radius = S.cellSize * 1.65;
    let erased = false;
    S.paintEvent.wallCells.forEach((key) => {
      const [cx, cy] = key.split(',').map(Number);
      const cellPx = (cx + 0.5) * S.cellSize;
      const cellPy = (cy + 0.5) * S.cellSize;
      if (Math.hypot(cellPx - px, cellPy - py) <= radius) {
        S.paintEvent.wallCells.delete(key);
        erased = true;
      }
    });
    if (erased && Math.random() < 0.35) {
      Fn.spawnParticles(px, py, '#d0d0d0', 3, 60, 2.5);
    }
    return erased;
  }

  function updatePaintEvent(now) {
    if (!S.paintEvent || S.state !== 'playing') return;

    const elapsed = now - S.paintEvent.startTime;
    const rem = Math.max(0, (S.paintEvent.duration - elapsed) / 1000);
    eventTimerBadge.textContent = `🎨 ПЕИНТ ${rem.toFixed(1)}с`;

    const head = S.snake[0];

    // Периодически рисуем новые чёрные стены
    if (now >= S.paintEvent.nextStrokeAt && elapsed < S.paintEvent.duration - 1000) {
      S.paintEvent.nextStrokeAt = now + S.paintEvent.strokeInterval;
      let sx = 2 + Math.floor(Math.random() * (S.cols - 4));
      let sy = 2 + Math.floor(Math.random() * (S.rows - 4));
      if (Math.hypot(sx - head.x, sy - head.y) < 4) {
        sx = (sx + 10) % S.cols;
      }
      const len = 5 + Math.floor(Math.random() * 5);
      const dirs = [
        [1, 0],
        [0, 1],
        [1, 1],
        [1, -1],
      ];
      const [dx, dy] = dirs[Math.floor(Math.random() * dirs.length)];
      const cells = [];
      for (let i = 0; i < len; i++) {
        const cx = sx + dx * i;
        const cy = sy + dy * i;
        if (cx >= 0 && cx < S.cols && cy >= 0 && cy < S.rows) {
          cells.push({ x: cx, y: cy });
        }
      }
      // На высоких сложностях рисуем ещё и перекрестие (L/X-стену), чтобы сложнее было проскочить
      if ((S.settings.difficulty === 'pain' || S.settings.difficulty === 'hell') && Math.random() < 0.55) {
        const perpDx = -dy;
        const perpDy = dx;
        for (let i = -2; i <= 2; i++) {
          const cx = sx + dx * 2 + perpDx * i;
          const cy = sy + dy * 2 + perpDy * i;
          if (cx >= 0 && cx < S.cols && cy >= 0 && cy < S.rows) {
            cells.push({ x: cx, y: cy });
          }
        }
      }
      S.paintEvent.strokes.push({
        cells,
        startTime: now,
        warnDuration: S.paintEvent.warnDuration || (S.paintEvent.hard3x ? 300 : 480),
      });
      window.SnakeAudio.playPaintStroke();
    }

    S.paintEvent.strokes = S.paintEvent.strokes.filter((st) => {
      if (now - st.startTime >= st.warnDuration) {
        st.cells.forEach((c) => {
          if (c.x !== head.x || c.y !== head.y) {
            S.paintEvent.wallCells.add(`${c.x},${c.y}`);
          }
        });
        return false;
      }
      return true;
    });

    // Стирание курсором, если мышка удерживается/движется над полем
    if (S.mousePos) {
      erasePaintAt(S.mousePos.x, S.mousePos.y);
    }

    // Столкновение головы змейки с нарисованной чёрной стеной
    const headKey = `${head.x},${head.y}`;
    if (S.paintEvent.wallCells.has(headKey)) {
      S.paintEvent.wallCells.delete(headKey);
      Fn.damagePlayer(now);
      if (!S.paintEvent || S.state !== 'playing') return;
    }

    if (elapsed >= S.paintEvent.duration) {
      if (Fn.grantEddi) Fn.grantEddi(220);
      S.paintEvent = null;
      eventTimerBadge.classList.add('hidden');
      Fn.updateMobileControlsVisibility();
    }
  }

  function startMinesweeperEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('red_apple');
    // Гарантированная случайная безопасная зона 5x5 (без бомб и взрывов)
    const safeW = 5;
    const safeH = 5;
    const safeX = 1 + Math.floor(Math.random() * (S.cols - safeW - 2));
    const safeY = 1 + Math.floor(Math.random() * (S.rows - safeH - 2));
    const head = S.snake[0];

    const diff = getDifficulty();
    const bombChanceMap = {
      ultra_easy: 0.055,
      easy: 0.085,
      normal: 0.125,
      hard: 0.165,
      pain: 0.205,
      hell: 0.25,
    };
    const bombChance = bombChanceMap[S.settings.difficulty] ?? clamp(0.14 * diff.countMult, 0.06, 0.26);
    const bombs = new Set();
    for (let y = 0; y < S.rows; y++) {
      for (let x = 0; x < S.cols; x++) {
        // Не ставим бомбы в безопасную зону + буфер 1 клетка (чтобы взрыв 3x3 её не задел)
        const inSafeZone =
          x >= safeX - 1 && x <= safeX + safeW && y >= safeY - 1 && y <= safeY + safeH;
        // Оставляем свободное пространство 7x7 вокруг головы змейки, чтобы можно было вырулить
        const nearHead = Math.abs(x - head.x) <= 3 && Math.abs(y - head.y) <= 3;
        if (inSafeZone || nearHead) continue;

        if (Math.random() < bombChance) {
          bombs.add(`${x},${y}`);
        }
      }
    }

    S.inputQueue = [];
    boardFrame.classList.add('cutscene-active');

    S.minesweeper = {
      startTime: now,
      introDuration: Math.max(800, Math.round((hard3x ? 1200 : 2000) / diff.attackSpeedMult)),
      duration: Math.max(2000, Math.round((hard3x ? 2800 : 5000) / Math.sqrt(diff.attackSpeedMult))),
      hard3x,
      phase: 'intro', // 'intro' | 'countdown' | 'detonated'
      bombs,
      numbers: computeMinesweeperNumbers(bombs),
      lastSecondTick: 5,
      blastSet: new Set(),
      singleExplosions: [], // { x, y, until }
      detonatedAt: 0,
    };

    eventTimerBadge.textContent = '💣 ОСМОТР ПОЛЯ...';
    eventTimerBadge.classList.remove('hidden');
    // Спавним 1–2 флажка сапёра для крафта Лопатки сапёра
    if (S.artRun) {
      S.artRun.sapperFlags = [];
      const free = Fn.getFreeCells ? Fn.getFreeCells() : [];
      const flagCount = Math.min(2, free.length);
      for (let i = 0; i < flagCount; i++) {
        const fc = free[Math.floor(Math.random() * free.length)];
        if (fc) S.artRun.sapperFlags.push({ x: fc.x, y: fc.y });
      }
    }
    window.SnakeAudio.playTimerTick(false);
  }

  function explodeSingleBomb(bx, by, now) {
    if (!S.minesweeper) return;
    if (Fn.isMineImmune && Fn.isMineImmune()) {
      S.minesweeper.bombs.delete(`${bx},${by}`);
      S.minesweeper.numbers = computeMinesweeperNumbers(S.minesweeper.bombs);
      window.SnakeAudio.playSapperDisarm();
      const mx = (bx + 0.5) * S.cellSize;
      const my = (by + 0.5) * S.cellSize;
      S.flashColor = '#cbd5e1';
      S.flashAlpha = 0.14;
      Fn.spawnRing(mx, my, '#cbd5e1', 26);
      Fn.spawnParticles(mx, my, '#78350f', 7, 120, 3.2); // комья земли
      Fn.spawnParticles(mx, my, '#cbd5e1', 6, 85, 2.8);  // дымок
      Fn.spawnParticles(mx, my, '#fde047', 4, 140, 2);   // искра металла
      return;
    }
    S.minesweeper.hitBomb = true;
    S.minesweeper.bombs.delete(`${bx},${by}`);
    S.minesweeper.numbers = computeMinesweeperNumbers(S.minesweeper.bombs);

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = bx + dx;
        const ny = by + dy;
        if (nx >= 0 && nx < S.cols && ny >= 0 && ny < S.rows) {
          S.minesweeper.singleExplosions.push({ x: nx, y: ny, until: now + 450 });
        }
      }
    }

    const px = (bx + 0.5) * S.cellSize;
    const py = (by + 0.5) * S.cellSize;
    Fn.spawnParticles(px, py, '#ff9500', 18, 190, 4);
    Fn.spawnParticles(px, py, '#ff3b30', 14, 150, 3.5);
    Fn.spawnRing(px, py, '#ff9500', 42);
    window.SnakeAudio.playExplosion(false);
    Fn.damagePlayer(now);
  }

  function updateMinesweeper(now) {
    if (!S.minesweeper || S.state !== 'playing') return;

    S.minesweeper.singleExplosions = S.minesweeper.singleExplosions.filter((e) => e.until > now);

    if (S.minesweeper.phase === 'intro') {
      if (now - S.minesweeper.startTime >= S.minesweeper.introDuration) {
        S.minesweeper.phase = 'countdown';
        S.minesweeper.startTime = now;
        S.lastTickTime = U.getGameNow();
        boardFrame.classList.remove('cutscene-active');
        eventTimerBadge.textContent = '💣 5.0с';
        window.SnakeAudio.playTimerTick(false);
      }
      return;
    }

    if (S.minesweeper.phase === 'countdown') {
      const remaining = Math.max(0, S.minesweeper.duration - (now - S.minesweeper.startTime));
      const sec = remaining / 1000;
      eventTimerBadge.textContent = `💣 ${sec.toFixed(1)}с`;

      const wholeSec = Math.ceil(sec);
      if (wholeSec < S.minesweeper.lastSecondTick && wholeSec > 0) {
        S.minesweeper.lastSecondTick = wholeSec;
        window.SnakeAudio.playTimerTick(wholeSec <= 2);
      }

      if (remaining <= 0) {
        // Массовый взрыв всех оставшихся бомб!
        const blastSet = new Set();
        let sampleCount = 0;
        S.minesweeper.bombs.forEach((key) => {
          const [bx, by] = key.split(',').map(Number);
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = bx + dx;
              const ny = by + dy;
              if (nx >= 0 && nx < S.cols && ny >= 0 && ny < S.rows) {
                blastSet.add(`${nx},${ny}`);
              }
            }
          }
          if (sampleCount % 4 === 0) {
            Fn.spawnParticles(
              (bx + 0.5) * S.cellSize,
              (by + 0.5) * S.cellSize,
              '#ff9500',
              5,
              150,
              3.5
            );
          }
          sampleCount++;
        });

        S.minesweeper.blastSet = blastSet;
        S.minesweeper.phase = 'detonated';
        S.minesweeper.detonatedAt = now;
        eventTimerBadge.classList.add('hidden');

        S.flashColor = '#ff9500';
        S.flashAlpha = 0.65;
        S.shakeIntensity = 14;
        window.SnakeAudio.playExplosion(true);

        const head = S.snake[0];
        if (blastSet.has(`${head.x},${head.y}`)) {
          Fn.damagePlayer(now);
        }
      }
    } else if (S.minesweeper.phase === 'detonated') {
      if (now - S.minesweeper.detonatedAt >= 550) {
        const hx = S.snake[0] ? (S.snake[0].x + 0.5) * S.cellSize : CANVAS_W / 2;
        const hy = S.snake[0] ? (S.snake[0].y + 0.5) * S.cellSize : CANVAS_H / 2;
        const ch = S.minesweeper.hitBomb ? 0.20 : 0.40;
        Fn.tryDropIngredient('sapper_powder', hx, hy, ch);
        if (!S.minesweeper.hitBomb && ['pain', 'hell'].includes(S.settings.difficulty) && Fn.unlockAchievement) {
          Fn.unlockAchievement('true_sapper');
        }
        if (Fn.grantEddi) Fn.grantEddi(220);
        S.minesweeper = null;
      }
    }
  }

  function startGoldEvent(now, hard3x = false) {
    if (S.goldAttackBag.length === 0) {
      S.goldAttackBag = ['timestop', 'deathnote'];
      if (Math.random() < 0.5) S.goldAttackBag.reverse();
    }
    const kind = S.goldAttackBag.pop();
    if (kind === 'timestop') {
      startTimeStopEvent(now, hard3x);
    } else {
      startDeathNoteEvent(now, hard3x);
    }
  }

  function spawnSingleDeathNoteFeather(pool) {
    const free = Fn.getFreeCells();
    if (free.length === 0 || pool.length === 0) return [];
    // Исключаем область самой раскрытой Тетради Смерти снизу по центру (+ запас под имя над пером)
    const nbW = 236;
    const nbH = 74;
    const nbX = CANVAS_W / 2 - nbW / 2;
    const nbY = CANVAS_H - nbH - 10;
    const padX = S.cellSize * 0.8;
    const padTop = S.cellSize * 1.4;
    const padBot = S.cellSize * 0.6;
    const visibleFree = free.filter((c) => {
      const px = (c.x + 0.5) * S.cellSize;
      const py = (c.y + 0.5) * S.cellSize;
      const inBook =
        px >= nbX - padX &&
        px <= nbX + nbW + padX &&
        py >= nbY - padTop &&
        py <= nbY + nbH + padBot;
      return !inBook;
    });
    const candidates = visibleFree.length > 0 ? visibleFree : free;
    const cell = candidates[Math.floor(Math.random() * candidates.length)];
    const name = pool.pop(); // берём уникальное имя без повторов
    return [{ x: cell.x, y: cell.y, name }];
  }

  function spawnShinigamiEyes() {
    const sides = [0, 1, 2, 3];
    for (let i = sides.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [sides[i], sides[j]] = [sides[j], sides[i]];
    }
    return [sides[0], sides[1]].map((side, idx) => {
      let x = 0;
      let y = 0;
      let baseAngle = 0;
      if (side === 0) {
        x = 90 + Math.random() * (CANVAS_W - 180);
        y = 14;
        baseAngle = Math.PI / 2;
      } else if (side === 1) {
        x = CANVAS_W - 14;
        y = 80 + Math.random() * (CANVAS_H - 160);
        baseAngle = Math.PI;
      } else if (side === 2) {
        x = 90 + Math.random() * (CANVAS_W - 180);
        y = CANVAS_H - 14;
        baseAngle = -Math.PI / 2;
      } else {
        x = 14;
        y = 80 + Math.random() * (CANVAS_H - 160);
        baseAngle = 0;
      }
      return {
        x,
        y,
        baseAngle,
        angle: baseAngle,
        phase: idx * 2.1 + Math.random() * 2,
        radius: 380,
        halfAngle: 0.62, // ~71 градус широкий обзор!
      };
    });
  }

  function isPointInShinigamiEye(px, py) {
    if (!S.deathNote || !S.deathNote.shinigamiEyes || S.deathNote.shinigamiEyes.length === 0) {
      return false;
    }
    return S.deathNote.shinigamiEyes.some((eye) => {
      const dist = Math.hypot(px - eye.x, py - eye.y);
      if (dist > eye.radius) return false;
      let diff = Math.atan2(py - eye.y, px - eye.x) - eye.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return Math.abs(diff) <= eye.halfAngle;
    });
  }

  function startDeathNoteEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('gold_apple');
    const fakeNamesPool = ['Python', 'Elise', 'Hakita', 'Sanake', 'Ryuzaki', 'Ssang', 'John Pork'];
    for (let i = fakeNamesPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [fakeNamesPool[i], fakeNamesPool[j]] = [fakeNamesPool[j], fakeNamesPool[i]];
    }
    const feathers = spawnSingleDeathNoteFeather(fakeNamesPool);

    const diff = getDifficulty();
    const timeScale = 1 / Math.sqrt(diff.attackSpeedMult);
    const baseSchedule = hard3x ? [5800, 6500, 5000, 4000] : [6660, 8000, 6000, 5000];
    const schedule = baseSchedule.map((ms) => Math.max(2600, Math.round(ms * timeScale)));
    const eyeCount = hard3x ? 2 : S.settings.difficulty === 'pain' || S.settings.difficulty === 'hell' ? 1 : 0;
    const eyes = eyeCount > 0 ? spawnShinigamiEyes().slice(0, eyeCount) : [];
    S.deathNote = {
      hard3x,
      trueName: 'Snake',
      currentName: 'Snake',
      fakeNamesPool,
      feathers,
      nextFeatherMoveAt: now + Math.max(1500, Math.round(2600 / diff.attackSpeedMult)),
      schedule,
      round: 0, // 0..3 (всего 4 вписывания)
      roundStart: now,
      writtenNames: [],
      lastWriteAt: 0,
      lastWriteText: '',
      shinigamiEyes: eyes,
    };

    window.SnakeAudio.playDeathNoteAppear();
    eventTimerBadge.textContent = '📓 ТЕТРАДЬ: 6.7с';
    eventTimerBadge.classList.remove('hidden');
    Fn.showEventToast(
      hard3x ? '👁️ Тетрадь + Глаза Синигами!' : '📓 Тетрадь Смерти!',
      hard3x
        ? '2 сканирующих глаза видят твоё имя и срок жизни!'
        : 'Подбери перо, чтобы сменить имя Snake на фальшивое!',
      hard3x ? '#ff3b30' : '#ffd60a'
    );
  }

  function updateDeathNote(now) {
    if (!S.deathNote || S.state !== 'playing') return;

    const head = S.snake[0];

    // Глаза Синигами смотрят по сторонам!
    const eyeScanSpeed = 0.0022 * getDifficulty().attackSpeedMult;
    if (S.deathNote.shinigamiEyes && S.deathNote.shinigamiEyes.length > 0) {
      S.deathNote.shinigamiEyes.forEach((eye) => {
        eye.angle = eye.baseAngle + Math.sin(now * eyeScanSpeed + eye.phase) * 0.55;
      });
    }

    // В усложнённом режиме перо перелетает периодически, если его не подобрали
    if (S.deathNote.hard3x && S.deathNote.feathers.length > 0 && now >= S.deathNote.nextFeatherMoveAt) {
      const free = Fn.getFreeCells();
      if (free.length > 0) {
        const cell = free[Math.floor(Math.random() * free.length)];
        S.deathNote.feathers[0].x = cell.x;
        S.deathNote.feathers[0].y = cell.y;
        window.SnakeAudio.playTeleport();
      }
      S.deathNote.nextFeatherMoveAt = now + Math.max(1500, Math.round(2600 / getDifficulty().attackSpeedMult));
    }

    // Подбор пера на карте — меняет имя над головой!
    const fIdx = S.deathNote.feathers.findIndex((f) => f.x === head.x && f.y === head.y);
    if (fIdx !== -1) {
      const f = S.deathNote.feathers[fIdx];
      S.deathNote.currentName = f.name;
      S.deathNote.feathers.splice(fIdx, 1);
      const fx = (f.x + 0.5) * S.cellSize;
      const fy = (f.y + 0.5) * S.cellSize;
      Fn.spawnParticles(fx, fy, '#ffd60a', 14, 150, 3.5);
      Fn.spawnRing(fx, fy, '#ffffff', 26);
      window.SnakeAudio.playFeatherPickup();
      Fn.showEventToast(`🪶 Маскировка: ${f.name}`, 'Тетрадь впишет фальшивое имя!', '#8ceaff');
    }

    const limit = S.deathNote.schedule[S.deathNote.round] || 5000;
    const elapsed = now - S.deathNote.roundStart;
    const rem = Math.max(0, (limit - elapsed) / 1000);
    eventTimerBadge.textContent = `📓 ЗАПИСЬ (${S.deathNote.round + 1}/4): ${rem.toFixed(1)}с`;

    if (elapsed >= limit) {
      const hx = (head.x + 0.5) * S.cellSize;
      const hy = (head.y + 0.5) * S.cellSize;
      const seenByShinigami = isPointInShinigamiEye(hx, hy);
      const written = seenByShinigami ? S.deathNote.trueName : S.deathNote.currentName;
      if (written === S.deathNote.trueName && !S.godMode) {
        // Вписано настоящее имя — смерть!
        window.SnakeAudio.playDeathNoteWrite(true);
        S.flashColor = '#ff3b30';
        S.flashAlpha = 0.75;
        S.shakeIntensity = 14;
        if (Fn.grantEddi) Fn.grantEddi(320);
        S.deathNote = null;
        S.hearts = 0;
        Fn.updateHeartsUI();
        Fn.endGame(false);
        return;
      }

      // Вписано неправильное (или бессмертие) — уходит на перезарядку!
      window.SnakeAudio.playDeathNoteWrite(false);
      S.deathNote.writtenNames.push(written);
      S.deathNote.lastWriteAt = now;
      S.deathNote.lastWriteText = written;
      S.deathNote.currentName = S.deathNote.trueName;
      S.deathNote.round++;

      if (S.deathNote.round >= S.deathNote.schedule.length) {
        const hx = S.snake[0] ? (S.snake[0].x + 0.5) * S.cellSize : CANVAS_W / 2;
        const hy = S.snake[0] ? (S.snake[0].y + 0.5) * S.cellSize : CANVAS_H / 2;
        Fn.tryDropIngredient('deathnote_page', hx, hy, 0.30);
        if (Fn.grantEddi) Fn.grantEddi(320);
        S.deathNote = null;
        eventTimerBadge.classList.add('hidden');
        Fn.showEventToast('📓 Тетрадь Смерти исчезла!', 'Все 4 имени не сработали!', '#30d158');
        return;
      }

      S.deathNote.roundStart = now;
      S.deathNote.feathers = spawnSingleDeathNoteFeather(S.deathNote.fakeNamesPool);
      S.deathNote.nextFeatherMoveAt = now + 2600;
      if (S.deathNote.hard3x) {
        S.deathNote.shinigamiEyes = spawnShinigamiEyes();
      }
      const nextSec = (S.deathNote.schedule[S.deathNote.round] / 1000).toFixed(0);
      Fn.showEventToast(
        `✒️ Вписано: ${written} (мимо!)`,
        `Перерыв ${nextSec} сек — имя снова Snake!`,
        '#c77dff'
      );
    }
  }

  function startTimeStopEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('gold_apple');
    const head = S.snake[0];
    const originX = (head.x + 0.5) * S.cellSize;
    const originY = (head.y + 0.5) * S.cellSize;

    S.inputQueue = [];

    const isHell = S.settings.difficulty === 'hell';
    const rollerAllowed = ['normal', 'hard', 'pain', 'hell'].includes(S.settings.difficulty);
    const totalKnives = hard3x ? 30 : 10;
    // На сложности АД гарантированно появляются 3 бетоноукладчика!
    const rollerIndices = new Set();
    if (isHell) {
      while (rollerIndices.size < Math.min(3, totalKnives)) {
        rollerIndices.add(Math.floor(Math.random() * totalKnives));
      }
    }

    S.timeStop = {
      startTime: now,
      frozenDuration: 4500,
      armingDuration: 1500,
      phase: 'frozen', // 'frozen' -> 'arming' -> 'flying'
      armingStartTime: 0,
      originX,
      originY,
      knives: [],
      totalKnives,
      rollerAllowed,
      rollerIndices,
      spawnedCount: 0,
      nextKnifeAt: now + 350,
      knifeInterval: hard3x ? 115 : 330,
      nextTickAt: now + 500,
      tickToggle: false,
    };

    S.flashColor = '#ffd60a';
    S.flashAlpha = 0.5;
    S.shakeIntensity = 9;
    window.SnakeAudio.playTimeStopStart();

    eventTimerBadge.textContent = '⏱ СТОП 4.5с';
    eventTimerBadge.classList.remove('hidden');
  }

  function spawnTimeStopKnife(now) {
    if (!S.timeStop) return;
    const head = S.snake[0];
    const targetX = (head.x + 0.5) * S.cellSize + (Math.random() - 0.5) * 140;
    const targetY = (head.y + 0.5) * S.cellSize + (Math.random() - 0.5) * 140;

    // Спавним нож с разных сторон/углов поля (с отступом от края, чтобы его было видно)
    const side = Math.floor(Math.random() * 4);
    let sx = 0;
    let sy = 0;
    const margin = 24;
    if (side === 0) {
      sx = margin + Math.random() * (CANVAS_W - margin * 2);
      sy = margin;
    } else if (side === 1) {
      sx = CANVAS_W - margin;
      sy = margin + Math.random() * (CANVAS_H - margin * 2);
    } else if (side === 2) {
      sx = margin + Math.random() * (CANVAS_W - margin * 2);
      sy = CANVAS_H - margin;
    } else {
      sx = margin;
      sy = margin + Math.random() * (CANVAS_H - margin * 2);
    }

    // Не спавним нож прямо на голове змейки
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;
    if (Math.hypot(sx - hx, sy - hy) < 90) {
      sx = CANVAS_W - sx;
      sy = CANVAS_H - sy;
    }

    const idx = S.timeStop.spawnedCount++;
    const isRoller =
      (S.timeStop.rollerIndices && S.timeStop.rollerIndices.has(idx)) ||
      (S.timeStop.rollerAllowed && S.settings.difficulty !== 'hell' && Math.random() < 0.05);

    const angle = Math.atan2(targetY - sy, targetX - sx) + (Math.random() - 0.5) * 0.35;
    const speed = isRoller ? 520 : 1150;

    S.timeStop.knives.push({
      x: sx,
      y: sy,
      angle,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      spawnedAt: now,
      active: true,
      isRoller,
      bouncesLeft: isRoller ? 3 : 0,
      hitRadius: isRoller ? S.cellSize * 1.45 : S.cellSize * 0.7,
      damage: isRoller ? 2 : 1,
    });

    Fn.spawnParticles(sx, sy, isRoller ? '#ff9500' : '#ffd60a', isRoller ? 14 : 6, 90, isRoller ? 3.5 : 2.5);
    Fn.spawnRing(sx, sy, isRoller ? '#ffd60a' : '#ffffff', isRoller ? 28 : 16);
    window.SnakeAudio.playKnifeSpawn();
    if (isRoller) {
      S.shakeIntensity = Math.max(S.shakeIntensity, 5);
    }
  }

  function updateTimeStop(now, dt) {
    if (!S.timeStop || S.state !== 'playing') return;

    if (S.timeStop.phase === 'frozen') {
      const elapsed = now - S.timeStop.startTime;
      const remaining = Math.max(0, S.timeStop.frozenDuration - elapsed);
      eventTimerBadge.textContent = `⏱ СТОП ${(remaining / 1000).toFixed(1)}с`;

      // Механическое тиканье часов каждые 0.5 сек
      if (now >= S.timeStop.nextTickAt && remaining > 200) {
        S.timeStop.tickToggle = !S.timeStop.tickToggle;
        window.SnakeAudio.playClockTick(S.timeStop.tickToggle);
        S.timeStop.nextTickAt = now + 500;
      }

      // Последовательное появление ножей
      if (S.timeStop.knives.length < S.timeStop.totalKnives && now >= S.timeStop.nextKnifeAt) {
        spawnTimeStopKnife(now);
        S.timeStop.nextKnifeAt = now + S.timeStop.knifeInterval;
      }

      // Время возобновляет свой ход -> даём 1.5 сек на уклонение!
      if (elapsed >= S.timeStop.frozenDuration) {
        S.timeStop.phase = 'arming';
        S.timeStop.armingStartTime = now;
        S.lastTickTime = now;
        S.flashColor = '#ffffff';
        S.flashAlpha = 0.35;
        window.SnakeAudio.playTimeResume();
        eventTimerBadge.textContent = '🔪 УВОРОТ 1.5с';
      }
    } else if (S.timeStop.phase === 'arming') {
      const armingElapsed = now - S.timeStop.armingStartTime;
      const remaining = Math.max(0, S.timeStop.armingDuration - armingElapsed);
      eventTimerBadge.textContent = `🔪 УВОРОТ ${(remaining / 1000).toFixed(1)}с`;

      if (armingElapsed >= S.timeStop.armingDuration) {
        S.timeStop.phase = 'flying';
        eventTimerBadge.classList.add('hidden');
        S.shakeIntensity = 7;
        window.SnakeAudio.playKnifeThrow();
      }
    } else if (S.timeStop.phase === 'flying') {
      const head = S.snake[0];
      const hx = (head.x + 0.5) * S.cellSize;
      const hy = (head.y + 0.5) * S.cellSize;

      let anyActive = false;
      S.timeStop.knives.forEach((k) => {
        if (!k.active) return;

        const prevX = k.x;
        const prevY = k.y;
        k.x += k.vx * dt;
        k.y += k.vy * dt;

        // Бетоноукладчик 3 раза отскакивает от стен!
        if (k.isRoller && k.bouncesLeft > 0) {
          const pad = 26;
          let bounced = false;
          if (k.x <= pad && k.vx < 0) {
            k.x = pad;
            k.vx = -k.vx;
            bounced = true;
          } else if (k.x >= CANVAS_W - pad && k.vx > 0) {
            k.x = CANVAS_W - pad;
            k.vx = -k.vx;
            bounced = true;
          }
          if (k.y <= pad && k.vy < 0) {
            k.y = pad;
            k.vy = -k.vy;
            bounced = true;
          } else if (k.y >= CANVAS_H - pad && k.vy > 0) {
            k.y = CANVAS_H - pad;
            k.vy = -k.vy;
            bounced = true;
          }
          if (bounced) {
            k.bouncesLeft--;
            k.angle = Math.atan2(k.vy, k.vx);
            Fn.spawnParticles(k.x, k.y, '#ffd60a', 10, 140, 3);
            S.shakeIntensity = Math.max(S.shakeIntensity, 6);
            window.SnakeAudio.playSpikeHit();
          }
        }

        // Проверка столкновения (проверяем текущую и среднюю точку, чтобы быстрый снаряд не проскочил)
        const hitRadius = k.hitRadius || S.cellSize * 0.7;
        const midX = (prevX + k.x) * 0.5;
        const midY = (prevY + k.y) * 0.5;
        if (
          Math.hypot(k.x - hx, k.y - hy) < hitRadius ||
          Math.hypot(midX - hx, midY - hy) < hitRadius
        ) {
          k.active = false;
          Fn.spawnParticles(k.x, k.y, k.isRoller ? '#ffd60a' : '#ff3b30', k.isRoller ? 24 : 14, 190, 4);
          if (S.timeStop) S.timeStop.tookDamage = true;
          Fn.damagePlayer(now, k.damage || 1, { parryable: true });
          return;
        }

        if (k.x < -60 || k.x > CANVAS_W + 60 || k.y < -60 || k.y > CANVAS_H + 60) {
          k.active = false;
        } else {
          anyActive = true;
        }
      });

      if (!anyActive) {
        const hx = S.snake[0] ? (S.snake[0].x + 0.5) * S.cellSize : CANVAS_W / 2;
        const hy = S.snake[0] ? (S.snake[0].y + 0.5) * S.cellSize : CANVAS_H / 2;
        const chance = S.timeStop && S.timeStop.ateApple ? 0.45 : 0.25;
        Fn.tryDropIngredient('stopped_hand', hx, hy, chance);
        if (!S.timeStop.tookDamage && ['normal', 'hard', 'pain', 'hell'].includes(S.settings.difficulty) && Fn.unlockAchievement) {
          Fn.unlockAchievement('the_world');
        }
        if (Fn.grantEddi) Fn.grantEddi(350);
        S.timeStop = null;
      }
    }
  }

  function startDisasterEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('purple_green');
    if (S.disasterBag.length === 0) {
      S.disasterBag = ['meteors', 'lasers', 'spikes', 'storm', 'hail'];
      for (let i = S.disasterBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [S.disasterBag[i], S.disasterBag[j]] = [S.disasterBag[j], S.disasterBag[i]];
      }
    }
    const kind = S.disasterBag.pop();

    const titles = {
      meteors: ['☄️ Метеоритный дождь!', 'Остерегайся красных и горячих клеток'],
      lasers: ['⚡ Лазерная зачистка!', 'Обходи лазеры через край поля'],
      spikes: ['🔺 Шипы из-под земли!', 'Следи за краснеющими клетками'],
      storm: ['⛈️ Грозовой шторм!', 'Сложно: молнии бьют по зонам 3×3'],
      hail: ['❄️ Ледяной град', 'Лёгкое: уклоняйся от падающих льдин'],
    };

    Fn.showEventToast(
      hard3x ? `⚠️ 3× ${titles[kind][0]}` : titles[kind][0],
      titles[kind][1],
      '#bf5af2'
    );

    S.disaster = {
      kind,
      hard3x,
      startTime: now,
      meteors: [],
      hotZones: [],
      nextSpawnAt: now,
      spawnedCount: 0,
      lasers: [],
      wave: 0,
      wavePhase: 'init',
      wavePhaseAt: now,
      cells: [],
    };

    const diff = getDifficulty();
    if (kind === 'meteors') {
      S.disaster.totalMeteors = Math.max(2, Math.round((hard3x ? 12 : 5) * diff.countMult));
    } else if (kind === 'lasers') {
      S.disaster.totalLasers = Math.max(2, Math.round((hard3x ? 5 : 3) * diff.countMult));
    } else if (kind === 'spikes') {
      S.disaster.totalWaves = Math.max(2, Math.round((hard3x ? 6 : 3) * diff.countMult));
    } else if (kind === 'storm') {
      S.disaster.totalWaves = Math.max(2, Math.round((hard3x ? 7 : 4) * diff.countMult));
      S.disaster.stormBoltsCount = clamp(Math.round(diff.stormBolts * (hard3x ? 1.35 : 1)), 1, 20);
      S.disaster.stormWarnMs = Math.max(300, Math.round(diff.stormWarnMs / (hard3x ? 1.15 : 1)));
    } else if (kind === 'hail') {
      S.disaster.totalWaves = Math.max(2, Math.round((hard3x ? 6 : 3) * diff.countMult));
    }
  }

  function spawnMeteor(now) {
    const tx = 1 + Math.floor(Math.random() * (S.cols - 2));
    const ty = 1 + Math.floor(Math.random() * (S.rows - 2));
    const fallDuration = Math.max(400, Math.round(850 / getDifficulty().attackSpeedMult));
    S.disaster.meteors.push({
      tx,
      ty,
      startTime: now,
      fallDuration,
      impacted: false,
    });
    // Редкий Золотой метеорит — оставляет Загадочный материал для Стрелы Стенда!
    if (S.artRun && !S.artRun.goldenMeteor && Math.random() < 0.08) {
      const gx = (1 + Math.floor(Math.random() * (S.cols - 2)) + 0.5) * S.cellSize;
      const gy = (1 + Math.floor(Math.random() * (S.rows - 2)) + 0.5) * S.cellSize;
      S.artRun.goldenMeteor = {
        tx: gx,
        ty: gy,
        startAt: getGameNow(),
        fallMs: fallDuration,
        landed: false,
        matUntil: getGameNow() + 14000,
      };
      Fn.showEventToast('🌠 ЗОЛОТОЙ МЕТЕОРИТ!', 'Подбери осколок после падения!', '#facc15');
    }
    window.SnakeAudio.playMeteorFall();
  }

  function spawnNextLaser(now) {
    const horizontalSweep = Math.random() < 0.5;
    const reverse = Math.random() < 0.5;
    const gapAtStart = Math.random() < 0.5;
    const gapCells = 3;
    const spd = getDifficulty().attackSpeedMult;

    S.disaster.lasers.push({
      horizontalSweep, // true = вертикальный луч едет слева-направо/справа-налево
      reverse,
      gapAtStart,
      gapCells,
      startTime: now,
      warnDuration: Math.max(550, Math.round(1100 / spd)),
      sweepDuration: Math.max(1600, Math.round(3400 / spd)),
      chargedSound: false,
      beamSound: false,
    });
    window.SnakeAudio.playLaserCharge();
  }

  function pickRandomCells(count, avoidHead = true) {
    const head = S.snake[0];
    const picked = new Set();
    const list = [];
    let attempts = 0;
    while (list.length < count && attempts < count * 8) {
      attempts++;
      const x = Math.floor(Math.random() * S.cols);
      const y = Math.floor(Math.random() * S.rows);
      if (avoidHead && x === head.x && y === head.y) continue;
      const key = `${x},${y}`;
      if (!picked.has(key)) {
        picked.add(key);
        list.push({ x, y });
      }
    }
    return list;
  }

  function updateDisaster(now) {
    if (!S.disaster || S.state !== 'playing') return;

    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;

    if (S.disaster.kind === 'meteors') {
      if (S.disaster.spawnedCount < S.disaster.totalMeteors && now >= S.disaster.nextSpawnAt) {
        spawnMeteor(now);
        S.disaster.spawnedCount++;
        S.disaster.nextSpawnAt = now + Math.max(400, Math.round(950 / getDifficulty().attackSpeedMult));
      }

      S.disaster.meteors.forEach((m) => {
        if (m.impacted) return;
        if (now - m.startTime >= m.fallDuration) {
          m.impacted = true;
          const px = (m.tx + 0.5) * S.cellSize;
          const py = (m.ty + 0.5) * S.cellSize;
          Fn.spawnParticles(px, py, '#ff3b30', 18, 190, 4);
          Fn.spawnParticles(px, py, '#ff9500', 14, 150, 3.5);
          Fn.spawnRing(px, py, '#ff9500', 44);
          S.shakeIntensity = Math.max(S.shakeIntensity, 8);
          window.SnakeAudio.playMeteorImpact();

          // Урон при прямом попадании (3x3 вокруг центра)
          if (Math.abs(head.x - m.tx) <= 1 && Math.abs(head.y - m.ty) <= 1) {
            Fn.damagePlayer(now);
            if (!S.disaster || S.state !== 'playing') return;
          }

          // Красная точка (10 сек) + оранжевые соседние (5 сек)
          S.disaster.hotZones.push({ x: m.tx, y: m.ty, type: 'core', until: now + 10000 });
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].forEach(([dx, dy]) => {
            const nx = m.tx + dx;
            const ny = m.ty + dy;
            if (nx >= 0 && nx < S.cols && ny >= 0 && ny < S.rows) {
              S.disaster.hotZones.push({ x: nx, y: ny, type: 'hot', until: now + 5000 });
            }
          });
        }
      });

      S.disaster.hotZones = S.disaster.hotZones.filter((z) => z.until > now);
      if (S.disaster.hotZones.some((z) => z.x === head.x && z.y === head.y)) {
        Fn.damagePlayer(now);
        if (!S.disaster || S.state !== 'playing') return;
      }

      if (
        S.disaster.spawnedCount >= S.disaster.totalMeteors &&
        S.disaster.meteors.every((m) => m.impacted) &&
        S.disaster.hotZones.length === 0
      ) {
        const hx = S.snake[0] ? (S.snake[0].x + 0.5) * S.cellSize : CANVAS_W / 2;
        const hy = S.snake[0] ? (S.snake[0].y + 0.5) * S.cellSize : CANVAS_H / 2;
        Fn.tryDropIngredient('meteor_shard', hx, hy, 0.22);
        if (Fn.grantEddi) Fn.grantEddi(260);
        S.disaster = null;
      }
    } else if (S.disaster.kind === 'lasers') {
      if (S.disaster.lasers.length === 0 || now >= S.disaster.nextSpawnAt) {
        if (S.disaster.spawnedCount < S.disaster.totalLasers) {
          const activeLaser = S.disaster.lasers[S.disaster.lasers.length - 1];
          const prevDone =
            !activeLaser ||
            now - activeLaser.startTime >= activeLaser.warnDuration + activeLaser.sweepDuration;
          if (prevDone) {
            spawnNextLaser(now);
            S.disaster.spawnedCount++;
            S.disaster.nextSpawnAt = now + 2800;
          }
        }
      }

      let anyActive = false;
      S.disaster.lasers.forEach((l) => {
        const elapsed = now - l.startTime;
        const total = l.warnDuration + l.sweepDuration;
        if (elapsed >= total) return;
        anyActive = true;

        if (elapsed >= l.warnDuration) {
          if (!l.beamSound) {
            l.beamSound = true;
            window.SnakeAudio.playLaserBeam();
          }
          const t = clamp((elapsed - l.warnDuration) / l.sweepDuration, 0, 1);
          const sweepPos = l.reverse ? 1 - t : t;

          if (l.horizontalSweep) {
            const lx = sweepPos * CANVAS_W;
            const yMin = l.gapAtStart ? l.gapCells * S.cellSize : 0;
            const yMax = l.gapAtStart ? CANVAS_H : CANVAS_H - l.gapCells * S.cellSize;
            if (Math.abs(hx - lx) < S.cellSize * 0.65 && hy >= yMin && hy <= yMax) {
              Fn.damagePlayer(now);
              if (!S.disaster || S.state !== 'playing') return;
            }
          } else {
            const ly = sweepPos * CANVAS_H;
            const xMin = l.gapAtStart ? l.gapCells * S.cellSize : 0;
            const xMax = l.gapAtStart ? CANVAS_W : CANVAS_W - l.gapCells * S.cellSize;
            if (Math.abs(hy - ly) < S.cellSize * 0.65 && hx >= xMin && hx <= xMax) {
              Fn.damagePlayer(now);
              if (!S.disaster || S.state !== 'playing') return;
            }
          }
        }
      });

      if (S.disaster.spawnedCount >= S.disaster.totalLasers && !anyActive) {
        if (Fn.grantEddi) Fn.grantEddi(260);
        S.disaster = null;
      }
    } else if (S.disaster.kind === 'spikes') {
      const diff = getDifficulty();
      if (S.disaster.wavePhase === 'init') {
        S.disaster.cells = pickRandomCells(clamp(Math.round(26 * diff.countMult), 10, 58), true);
        S.disaster.wavePhase = 'warn';
        S.disaster.wavePhaseAt = now;
        window.SnakeAudio.playSpikeWarn();
      } else if (
        S.disaster.wavePhase === 'warn' &&
        now - S.disaster.wavePhaseAt >= Math.max(500, Math.round(1050 / diff.attackSpeedMult))
      ) {
        S.disaster.wavePhase = 'active';
        S.disaster.wavePhaseAt = now;
        S.shakeIntensity = Math.max(S.shakeIntensity, 5);
        window.SnakeAudio.playSpikeHit();
      } else if (S.disaster.wavePhase === 'active') {
        if (S.disaster.cells.some((c) => c.x === head.x && c.y === head.y)) {
          Fn.damagePlayer(now);
          if (!S.disaster || S.state !== 'playing') return;
        }
        if (now - S.disaster.wavePhaseAt >= 800) {
          S.disaster.wave++;
          if (S.disaster.wave >= S.disaster.totalWaves) {
            const hx = S.snake[0] ? (S.snake[0].x + 0.5) * S.cellSize : CANVAS_W / 2;
            const hy = S.snake[0] ? (S.snake[0].y + 0.5) * S.cellSize : CANVAS_H / 2;
            Fn.tryDropIngredient('hailstone', hx, hy, 0.35);
            if (Fn.grantEddi) Fn.grantEddi(260);
        S.disaster = null;
          } else {
            S.disaster.wavePhase = 'init';
          }
        }
      }
    } else if (S.disaster.kind === 'storm') {
      if (S.disaster.wavePhase === 'init') {
        S.disaster.cells = pickRandomCells(S.disaster.stormBoltsCount || getDifficulty().stormBolts, true);
        S.disaster.wavePhase = 'warn';
        S.disaster.wavePhaseAt = now;
        window.SnakeAudio.playTimerTick(true);
      } else if (
        S.disaster.wavePhase === 'warn' &&
        now - S.disaster.wavePhaseAt >= (S.disaster.stormWarnMs || getDifficulty().stormWarnMs)
      ) {
        S.disaster.wavePhase = 'active';
        S.disaster.wavePhaseAt = now;
        S.flashColor = '#00e5ff';
        S.flashAlpha = 0.55;
        S.shakeIntensity = Math.max(S.shakeIntensity, 14);
        window.SnakeAudio.playStormStrike();
        S.disaster.stormBolts = S.disaster.cells.map((c) => {
          const tx = (c.x + 0.5) * S.cellSize;
          const ty = (c.y + 0.5) * S.cellSize;
          Fn.spawnParticles(tx, ty, '#00e5ff', 18, 220, 4);
          Fn.spawnParticles(tx, ty, '#ffffff', 10, 170, 3);
          Fn.spawnRing(tx, ty, '#00e5ff', S.cellSize * 2.2);
          return Fn.generateLightningBolt(tx + (Math.random() - 0.5) * 90, -10, tx, ty);
        });
      } else if (S.disaster.wavePhase === 'active') {
        if (S.disaster.cells.some((c) => Math.abs(c.x - head.x) <= 1 && Math.abs(c.y - head.y) <= 1)) {
          Fn.damagePlayer(now);
          if (!S.disaster || S.state !== 'playing') return;
        }
        if (now - S.disaster.wavePhaseAt >= 360) {
          S.disaster.wave++;
          if (S.disaster.wave >= S.disaster.totalWaves) {
            const dropCell = (S.disaster.cells && S.disaster.cells[0]) || { x: Math.floor(S.cols / 2), y: Math.floor(S.rows / 2) };
            Fn.tryDropIngredient('lightning_clot', (dropCell.x + 0.5) * S.cellSize, (dropCell.y + 0.5) * S.cellSize, 0.15);
            if (Fn.grantEddi) Fn.grantEddi(260);
        S.disaster = null;
          } else {
            S.disaster.wavePhase = 'init';
          }
        }
      }
    } else if (S.disaster.kind === 'hail') {
      const diff = getDifficulty();
      if (S.disaster.wavePhase === 'init') {
        S.disaster.hailWarnMs = Math.max(440, Math.round(1150 / diff.attackSpeedMult));
        const total = clamp(Math.round(5 * diff.countMult), 2, 16);
        const cells = [];
        const picked = new Set();
        const addHailCell = (cx, cy) => {
          if (cx < 0 || cx >= S.cols || cy < 0 || cy >= S.rows) return;
          const key = `${cx},${cy}`;
          if (!picked.has(key)) {
            picked.add(key);
            cells.push({ x: cx, y: cy });
          }
        };

        // На ТЯЖКО / БОЛЬ / АД град становится точным и реакционным: бьёт на опережение по траектории змейки!
        if (['hard', 'pain', 'hell'].includes(S.settings.difficulty)) {
          const leadSteps = S.settings.difficulty === 'hell' ? [2, 3, 4, 5] : [2, 4];
          leadSteps.forEach((stepAhead) => {
            addHailCell(head.x + S.dir.x * stepAhead, head.y + S.dir.y * stepAhead);
          });
          // В АД подрезаем и боковые повороты рядом с точкой упреждения
          if (S.settings.difficulty === 'hell') {
            const px = -S.dir.y;
            const py = S.dir.x;
            addHailCell(head.x + S.dir.x * 3 + px, head.y + S.dir.y * 3 + py);
            addHailCell(head.x + S.dir.x * 3 - px, head.y + S.dir.y * 3 - py);
          }
        }

        while (cells.length < total) {
          const rnd = pickRandomCells(1, true)[0];
          if (!rnd) break;
          addHailCell(rnd.x, rnd.y);
        }
        S.disaster.cells = cells;
        S.disaster.reactiveSpawned = false;
        S.disaster.wavePhase = 'warn';
        S.disaster.wavePhaseAt = now;
      } else if (S.disaster.wavePhase === 'warn' && now - S.disaster.wavePhaseAt >= (S.disaster.hailWarnMs || 1150)) {
        S.disaster.wavePhase = 'active';
        S.disaster.wavePhaseAt = now;
        window.SnakeAudio.playIceHail();
        S.disaster.cells.forEach((c) => {
          Fn.spawnParticles((c.x + 0.5) * S.cellSize, (c.y + 0.5) * S.cellSize, '#8ceaff', 8, 110, 3);
        });
        if (S.disaster.cells.some((c) => c.x === head.x && c.y === head.y)) {
          Fn.damagePlayer(now);
          if (!S.disaster || S.state !== 'playing') return;
        }
      } else if (S.disaster.wavePhase === 'active' && now - S.disaster.wavePhaseAt >= 260) {
        // Реакционный добой в БОЛЬ / АД: сразу после удара волны летит быстрый прицельный ледяной выстрел под текущее направление!
        if (
          (S.settings.difficulty === 'pain' || S.settings.difficulty === 'hell') &&
          !S.disaster.reactiveSpawned
        ) {
          S.disaster.reactiveSpawned = true;
          const reactCells = [];
          const steps = S.settings.difficulty === 'hell' ? [1, 2, 3] : [2, 3];
          steps.forEach((st) => {
            const rx = clamp(head.x + S.dir.x * st, 0, S.cols - 1);
            const ry = clamp(head.y + S.dir.y * st, 0, S.rows - 1);
            reactCells.push({ x: rx, y: ry });
          });
          S.disaster.cells = reactCells;
          S.disaster.wavePhase = 'warn';
          S.disaster.wavePhaseAt = now;
          S.disaster.hailWarnMs = S.settings.difficulty === 'hell' ? 360 : 460;
          window.SnakeAudio.playTimerTick(true);
        } else {
          S.disaster.wave++;
          if (S.disaster.wave >= S.disaster.totalWaves) {
            const hx = S.snake[0] ? (S.snake[0].x + 0.5) * S.cellSize : CANVAS_W / 2;
            const hy = S.snake[0] ? (S.snake[0].y + 0.5) * S.cellSize : CANVAS_H / 2;
            Fn.tryDropIngredient('hailstone', hx, hy, 0.35);
            if (Fn.grantEddi) Fn.grantEddi(260);
        S.disaster = null;
          } else {
            S.disaster.wavePhase = 'init';
          }
        }
      }
    }
  }

  function isCellInCollapsedHalf(x, collapseSide) {
    const half = Math.floor(S.cols / 2);
    return collapseSide === 'left' ? x < half : x >= half;
  }

  function startGreenCataclysm(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('purple_green');
    const collapseSide = Math.random() < 0.5 ? 'left' : 'right';
    S.greenEvent = {
      hard3x,
      phase: 'floor_warn', // 'floor_warn' -> 'falling_floor' -> 'spikes_half' -> 'fire_strips'
      phaseStart: now,
      collapseSide,
      meteors: [],
      fallingApples: [],
      hotZones: [],
      nextMeteorAt: now + 1500,
      stormStrikes: [],
      nextStormAt: 0,
      stripsLeft: Math.max(
        4,
        Math.round((hard3x ? 12 + Math.floor(Math.random() * 4) : 6 + Math.floor(Math.random() * 4)) * getDifficulty().countMult)
      ),
      activeStrips: [],
      stripWavePhase: 'init',
      stripWaveAt: now,
    };
    eventTimerBadge.textContent = '⚠️ ОБВАЛ ПОЛА!';
    eventTimerBadge.classList.remove('hidden');
    window.SnakeAudio.playSpikeWarn();
  }

  function spawnMinecraftGoldenApple(now) {
    const free = Fn.getFreeCells();
    if (free.length === 0) return;
    const cell = free[Math.floor(Math.random() * free.length)];
    S.mcGoldenApple = { x: cell.x, y: cell.y, spawnedAt: now };
    Fn.spawnParticles((cell.x + 0.5) * S.cellSize, (cell.y + 0.5) * S.cellSize, '#ffd60a', 18, 160, 4);
    Fn.spawnRing((cell.x + 0.5) * S.cellSize, (cell.y + 0.5) * S.cellSize, '#bf5af2', 36);
    Fn.showEventToast('🍎 Золотое яблоко Minecraft!', 'Подбери: +1 ❤️ и Портальная пушка!', '#ffd60a');
  }

  function updateGreenCataclysm(now) {
    if (!S.greenEvent || S.state !== 'playing') return;

    const head = S.snake[0];
    const half = Math.floor(S.cols / 2);

    if (S.greenEvent.phase === 'floor_warn') {
      if (now - S.greenEvent.phaseStart >= 1400) {
        S.greenEvent.phase = 'falling_floor';
        S.greenEvent.phaseStart = now;
        S.shakeIntensity = 10;
        window.SnakeAudio.playFloorCollapse();

        // Яблоки на провалившейся половине тоже падают в бездну!
        const fallen = [];
        S.apples = S.apples.filter((a) => {
          if (isCellInCollapsedHalf(a.x, S.greenEvent.collapseSide)) {
            fallen.push({
              x: (a.x + 0.5) * S.cellSize,
              y: (a.y + 0.5) * S.cellSize,
              typeIndex: a.typeIndex,
              startTime: now,
            });
            return false;
          }
          return true;
        });
        S.greenEvent.fallingApples = fallen;
        for (let i = 0; i < fallen.length; i++) {
          const minX = S.greenEvent.collapseSide === 'left' ? half : 0;
          const maxX = S.greenEvent.collapseSide === 'left' ? S.cols - 1 : half - 1;
          const tx = minX + Math.floor(Math.random() * (maxX - minX + 1));
          const ty = Math.floor(Math.random() * S.rows);
          S.apples.push({
            x: tx,
            y: ty,
            typeIndex: fallen[i].typeIndex,
            spawnedAt: now,
            teleportAt: Infinity,
          });
        }
      }
    } else if (S.greenEvent.phase === 'falling_floor') {
      const elapsed = now - S.greenEvent.phaseStart;
      const rem = Math.max(0, (10000 - elapsed) / 1000);
      eventTimerBadge.textContent = `🕳️ ПОЛ ${rem.toFixed(1)}с`;

      if (isCellInCollapsedHalf(head.x, S.greenEvent.collapseSide)) {
        Fn.damagePlayer(now);
        if (!S.greenEvent || S.state !== 'playing') return;
      }

      // Если какое-то яблоко оказалось над пустотой — оно падает!
      let droppedCount = 0;
      S.apples = S.apples.filter((a) => {
        if (isCellInCollapsedHalf(a.x, S.greenEvent.collapseSide)) {
          S.greenEvent.fallingApples.push({
            x: (a.x + 0.5) * S.cellSize,
            y: (a.y + 0.5) * S.cellSize,
            typeIndex: a.typeIndex,
            startTime: now,
          });
          droppedCount++;
          return false;
        }
        return true;
      });
      for (let i = 0; i < droppedCount; i++) {
        Fn.spawnChaosApple(null, now);
      }

      if (now >= S.greenEvent.nextMeteorAt && elapsed < 9000) {
        const minX = S.greenEvent.collapseSide === 'left' ? half : 0;
        const maxX = S.greenEvent.collapseSide === 'left' ? S.cols - 1 : half - 1;
        const tx = minX + Math.floor(Math.random() * (maxX - minX + 1));
        const ty = 1 + Math.floor(Math.random() * (S.rows - 2));
        const spd = getDifficulty().attackSpeedMult;
        S.greenEvent.meteors.push({
          tx,
          ty,
          startTime: now,
          fallDuration: Math.max(320, Math.round((S.greenEvent.hard3x ? 500 : 850) / spd)),
          impacted: false,
        });
        S.greenEvent.nextMeteorAt = now + Math.max(260, Math.round((S.greenEvent.hard3x ? 420 : 1150) / spd));
        window.SnakeAudio.playMeteorFall();
      }

      S.greenEvent.meteors.forEach((m) => {
        if (!m.impacted && now - m.startTime >= m.fallDuration) {
          m.impacted = true;
          const px = (m.tx + 0.5) * S.cellSize;
          const py = (m.ty + 0.5) * S.cellSize;
          Fn.spawnParticles(px, py, '#ff3b30', 16, 180, 4);
          Fn.spawnRing(px, py, '#ff9500', 38);
          S.shakeIntensity = Math.max(S.shakeIntensity, 7);
          window.SnakeAudio.playMeteorImpact();

          if (Math.abs(head.x - m.tx) <= 1 && Math.abs(head.y - m.ty) <= 1) {
            Fn.damagePlayer(now);
            if (!S.greenEvent || S.state !== 'playing') return;
          }
          S.greenEvent.hotZones.push({ x: m.tx, y: m.ty, type: 'core', until: now + 4000 });
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].forEach(([dx, dy]) => {
            const nx = m.tx + dx;
            const ny = m.ty + dy;
            if (nx >= 0 && nx < S.cols && ny >= 0 && ny < S.rows) {
              S.greenEvent.hotZones.push({ x: nx, y: ny, type: 'hot', until: now + 2500 });
            }
          });
        }
      });

      S.greenEvent.hotZones = S.greenEvent.hotZones.filter((z) => z.until > now);
      if (S.greenEvent.hotZones.some((z) => z.x === head.x && z.y === head.y)) {
        Fn.damagePlayer(now);
        if (!S.greenEvent || S.state !== 'playing') return;
      }

      if (elapsed >= 10000) {
        S.greenEvent.phase = 'spikes_warn';
        S.greenEvent.phaseStart = now;
        S.greenEvent.meteors = [];
        S.greenEvent.hotZones = [];
        S.greenEvent.fallingApples = [];
        eventTimerBadge.textContent = '⚠️ ШИПЫ НА ТОЙ ПОЛОВИНЕ!';
        window.SnakeAudio.playSpikeWarn();
      }
    } else if (S.greenEvent.phase === 'spikes_warn') {
      if (now - S.greenEvent.phaseStart >= 1400) {
        S.greenEvent.phase = 'spikes_half';
        S.greenEvent.phaseStart = now;
        S.greenEvent.nextStormAt = now + 600;
        S.shakeIntensity = 7;
        window.SnakeAudio.playSpikeHit();
      }
    } else if (S.greenEvent.phase === 'spikes_half') {
      const elapsed = now - S.greenEvent.phaseStart;
      const rem = Math.max(0, (8000 - elapsed) / 1000);
      eventTimerBadge.textContent = `🔺⚡ ШИПЫ ${rem.toFixed(1)}с`;

      // Шипы появляются на ДРУГОЙ половине (где НЕ было пустоты!)
      if (!isCellInCollapsedHalf(head.x, S.greenEvent.collapseSide)) {
        Fn.damagePlayer(now);
        if (!S.greenEvent || S.state !== 'playing') return;
      }

      // На свободной (восстановленной) половине бьют молнии!
      if (now >= S.greenEvent.nextStormAt && elapsed < 7000) {
        const diff = getDifficulty();
        const minX = S.greenEvent.collapseSide === 'left' ? 0 : half;
        const maxX = S.greenEvent.collapseSide === 'left' ? half - 1 : S.cols - 1;
        const strikeCount = clamp(Math.round((S.greenEvent.hard3x ? 5 : 3) * diff.countMult), 1, 10);
        const cells = [];
        for (let i = 0; i < strikeCount; i++) {
          cells.push({
            x: minX + Math.floor(Math.random() * (maxX - minX + 1)),
            y: 1 + Math.floor(Math.random() * (S.rows - 2)),
          });
        }
        S.greenEvent.stormStrikes.push({
          cells,
          startTime: now,
          warnDuration: Math.max(320, Math.round((S.greenEvent.hard3x ? 480 : 750) / diff.attackSpeedMult)),
          struck: false,
          bolts: [],
        });
        S.greenEvent.nextStormAt = now + Math.max(380, Math.round((S.greenEvent.hard3x ? 650 : 1550) / diff.attackSpeedMult));
        window.SnakeAudio.playTimerTick(true);
      }

      S.greenEvent.stormStrikes.forEach((s) => {
        const sElapsed = now - s.startTime;
        if (!s.struck && sElapsed >= s.warnDuration) {
          s.struck = true;
          S.flashColor = '#00e5ff';
          S.flashAlpha = 0.4;
          S.shakeIntensity = Math.max(S.shakeIntensity, 10);
          window.SnakeAudio.playStormStrike();
          s.bolts = s.cells.map((c) => {
            const tx = (c.x + 0.5) * S.cellSize;
            const ty = (c.y + 0.5) * S.cellSize;
            Fn.spawnParticles(tx, ty, '#00e5ff', 14, 190, 3.5);
            Fn.spawnRing(tx, ty, '#00e5ff', S.cellSize * 2);
            if (Math.abs(c.x - head.x) <= 1 && Math.abs(c.y - head.y) <= 1) {
              Fn.damagePlayer(now);
              if (!S.greenEvent || S.state !== 'playing') return;
            }
            return Fn.generateLightningBolt(tx + (Math.random() - 0.5) * 80, -10, tx, ty);
          });
        }
      });
      S.greenEvent.stormStrikes = S.greenEvent.stormStrikes.filter(
        (s) => now - s.startTime < s.warnDuration + 360
      );

      if (elapsed >= 8000) {
        S.greenEvent.phase = 'fire_strips';
        S.greenEvent.phaseStart = now;
        S.greenEvent.stormStrikes = [];
        S.greenEvent.stripWavePhase = 'init';
        eventTimerBadge.textContent = `🔥 ПОЛОСЫ: ${S.greenEvent.stripsLeft}`;
      }
    } else if (S.greenEvent.phase === 'fire_strips') {
      if (S.greenEvent.stripWavePhase === 'init') {
        if (S.greenEvent.stripsLeft <= 0) {
          const hx = S.snake[0] ? (S.snake[0].x + 0.5) * S.cellSize : CANVAS_W / 2;
          const hy = S.snake[0] ? (S.snake[0].y + 0.5) * S.cellSize : CANVAS_H / 2;
          Fn.tryDropIngredient('ash', hx, hy, 0.22);
          if (Fn.unlockAchievement) {
            Fn.unlockAchievement('green_event');
            if (S.greenEvent.hard3x) Fn.unlockAchievement('whatsapp');
          }
          if (Fn.grantEddi) Fn.grantEddi(450);
          S.greenEvent = null;
          eventTimerBadge.classList.add('hidden');
          spawnMinecraftGoldenApple(now);
          return;
        }
        const diff = getDifficulty();
        // Одновременно поджигаем 2-5 полос (на высоких сложностях первые полосы целятся в змейку!)
        const baseMax = S.settings.difficulty === 'hell' ? 5 : S.settings.difficulty === 'pain' ? 4 : 3;
        const minStrips = S.settings.difficulty === 'ultra_easy' ? 1 : 2;
        const count = Math.min(S.greenEvent.stripsLeft, minStrips + Math.floor(Math.random() * (baseMax - minStrips + 1)));
        S.greenEvent.activeStrips = [];
        const isSmart = ['hard', 'pain', 'hell'].includes(S.settings.difficulty);
        for (let i = 0; i < count; i++) {
          const axis = i % 2 === 0 ? 'row' : 'col';
          let index;
          if (isSmart && i === 0) {
            index = axis === 'row' ? head.y : head.x;
          } else if (isSmart && i === 1 && (S.settings.difficulty === 'pain' || S.settings.difficulty === 'hell')) {
            index = axis === 'row' ? head.y : head.x;
          } else {
            index = axis === 'row' ? Math.floor(Math.random() * S.rows) : Math.floor(Math.random() * S.cols);
          }
          S.greenEvent.activeStrips.push({ axis, index });
        }
        S.greenEvent.stripsLeft -= count;
        S.greenEvent.stripWavePhase = 'warn';
        S.greenEvent.stripWaveAt = now;
        eventTimerBadge.textContent = `🔥 ПОЛОС: ${Math.max(0, S.greenEvent.stripsLeft)}`;
        window.SnakeAudio.playSpikeWarn();
      } else if (
        S.greenEvent.stripWavePhase === 'warn' &&
        now - S.greenEvent.stripWaveAt >=
        Math.max(280, Math.round((S.greenEvent.hard3x ? 450 : 850) / getDifficulty().attackSpeedMult))
      ) {
        S.greenEvent.stripWavePhase = 'burn';
        S.greenEvent.stripWaveAt = now;
        S.shakeIntensity = Math.max(S.shakeIntensity, 6);
        window.SnakeAudio.playFireStrip();

        // Яблоки на горящих полосах сгорают!
        let burned = 0;
        S.apples = S.apples.filter((a) => {
          const onFire = S.greenEvent.activeStrips.some(
            (st) => (st.axis === 'row' && a.y === st.index) || (st.axis === 'col' && a.x === st.index)
          );
          if (onFire) {
            burned++;
            const ax = (a.x + 0.5) * S.cellSize;
            const ay = (a.y + 0.5) * S.cellSize;
            Fn.spawnParticles(ax, ay, '#ff9500', 14, 150, 3.5);
            Fn.spawnParticles(ax, ay, '#333333', 10, 90, 3);
            return false;
          }
          return true;
        });
        for (let i = 0; i < burned; i++) {
          Fn.spawnChaosApple(null, now + 400);
        }
      } else if (S.greenEvent.stripWavePhase === 'burn') {
        const hit = S.greenEvent.activeStrips.some(
          (st) =>
            (st.axis === 'row' && head.y === st.index) ||
            (st.axis === 'col' && head.x === st.index)
        );
        if (hit && !U.isFireResistActive()) {
          Fn.damagePlayer(now);
          if (!S.greenEvent || S.state !== 'playing') return;
        }
        if (now - S.greenEvent.stripWaveAt >= Math.max(550, Math.round(1150 / Math.sqrt(getDifficulty().attackSpeedMult)))) {
          S.greenEvent.stripWavePhase = 'init';
        }
      }
    }
  }

  function startSansEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('sans');
    if (S.sansAttackBag.length === 0) {
      S.sansAttackBag = ['blasters', 'bones'];
      if (Math.random() < 0.5) S.sansAttackBag.reverse();
    }
    const attack = S.sansAttackBag.pop();

    const diff = getDifficulty();
    S.sansEvent = {
      attack, // 'blasters' | 'bones'
      hard3x,
      startTime: now,
      introDuration: Math.max(300, Math.round((hard3x ? 450 : 850) / diff.attackSpeedMult)),
      phase: 'intro', // 'intro' -> 'active'
      blasters: [],
      blasterIndex: 0,
      finalSalvoSpawned: false,
      nextBlasterAt: now + Math.max(450, Math.round(900 / diff.attackSpeedMult)),
      boneWaves: [],
      boneWaveIndex: 0,
      totalBoneWaves: Math.max(2, Math.round(3 * diff.countMult)),
      nextBoneWaveAt: now + Math.max(450, Math.round(900 / diff.attackSpeedMult)),
    };

    window.SnakeAudio.playSansIntro();
    eventTimerBadge.textContent =
      attack === 'blasters' ? '💀 ГАСТЕР-БЛАСТЕРЫ' : '🦴 КОСТИ САНСА';
    eventTimerBadge.classList.remove('hidden');
  }

  function spawnGasterBlaster(now, chargeDuration, aimAtPlayer = true) {
    if (!S.sansEvent) return;
    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;

    const side = Math.floor(Math.random() * 4);
    const margin = 34;
    let sx = 0;
    let sy = 0;
    if (side === 0) {
      sx = margin + Math.random() * (CANVAS_W - margin * 2);
      sy = margin;
    } else if (side === 1) {
      sx = CANVAS_W - margin;
      sy = margin + Math.random() * (CANVAS_H - margin * 2);
    } else if (side === 2) {
      sx = margin + Math.random() * (CANVAS_W - margin * 2);
      sy = CANVAS_H - margin;
    } else {
      sx = margin;
      sy = margin + Math.random() * (CANVAS_H - margin * 2);
    }

    const canLock = aimAtPlayer && !(Fn.isInvisActive && Fn.isInvisActive(getGameNow()));
    const tx = canLock
      ? hx + S.dir.x * S.cellSize * 1.4 + (Math.random() - 0.5) * 24
      : 70 + Math.random() * (CANVAS_W - 140);
    const ty = canLock
      ? hy + S.dir.y * S.cellSize * 1.4 + (Math.random() - 0.5) * 24
      : 70 + Math.random() * (CANVAS_H - 140);

    const angle = Math.atan2(ty - sy, tx - sx);
    S.sansEvent.blasters.push({
      x: sx,
      y: sy,
      angle,
      spawnedAt: now,
      chargeDuration,
      beamDuration: 360,
      fired: false,
    });
    window.SnakeAudio.playGasterCharge();
  }

  function spawnBoneWave(now) {
    if (!S.sansEvent) return;
    const safeSize = 6;
    const safeX = 2 + Math.floor(Math.random() * (S.cols - safeSize - 4));
    const safeY = 2 + Math.floor(Math.random() * (S.rows - safeSize - 4));

    const walls = [
      {
        horizontalSweep: true,
        reverse: Math.random() < 0.5,
        gapStart: safeY,
        gapEnd: safeY + safeSize - 1,
      },
      {
        horizontalSweep: false,
        reverse: Math.random() < 0.5,
        gapStart: safeX,
        gapEnd: safeX + safeSize - 1,
      },
    ];
    if (Math.random() < 0.55 || S.settings.difficulty === 'pain' || S.settings.difficulty === 'hell') {
      walls.push({
        horizontalSweep: true,
        reverse: !walls[0].reverse,
        gapStart: safeY,
        gapEnd: safeY + safeSize - 1,
      });
    }
    if (S.settings.difficulty === 'hell' || (S.settings.difficulty === 'pain' && Math.random() < 0.6)) {
      walls.push({
        horizontalSweep: false,
        reverse: !walls[1].reverse,
        gapStart: safeX,
        gapEnd: safeX + safeSize - 1,
      });
    }

    // Кости двигаются ОЧЕНЬ МЕДЛЕННО на БОЛЬ/АД, чтобы игрок уклонялся от выстрелов и готовился к проходу!
    const sweepMap = {
      ultra_easy: 3400,
      easy: 3100,
      normal: 2700,
      hard: 3200,
      pain: 4500,
      hell: 5400,
    };
    const warnDuration = 950;
    const sweepDuration = sweepMap[S.settings.difficulty] || 2700;

    S.sansEvent.boneWaves.push({
      safeX,
      safeY,
      safeSize,
      walls,
      startTime: now,
      warnDuration,
      sweepDuration,
      soundPlayed: false,
    });

    window.SnakeAudio.playSpikeWarn();
    return warnDuration + sweepDuration;
  }

  function updateSansEvent(now) {
    if (!S.sansEvent || S.state !== 'playing') return;

    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;

    if (S.sansEvent.phase === 'intro') {
      if (now - S.sansEvent.startTime >= S.sansEvent.introDuration) {
        S.sansEvent.phase = 'active';
      }
      return;
    }

    if (S.sansEvent.attack === 'blasters') {
      const spd = getDifficulty().attackSpeedMult;
      const totalBlasters = clamp(Math.round(10 * Math.sqrt(getDifficulty().countMult)), 6, 16);
      // Быстрые перекрывающие друг друга бластеры с точным прицелом
      if (S.sansEvent.blasterIndex < totalBlasters && now >= S.sansEvent.nextBlasterAt) {
        const baseCharge = Math.max(460, 780 - S.sansEvent.blasterIndex * 32) / spd;
        const charge = Math.max(240, Math.round(S.sansEvent.hard3x ? baseCharge / 1.8 : baseCharge));
        spawnGasterBlaster(now, charge, true);
        S.sansEvent.blasterIndex++;
        const gap = Math.max(210, 380 - S.sansEvent.blasterIndex * 18) / spd;
        S.sansEvent.nextBlasterAt = now + Math.max(120, Math.round(S.sansEvent.hard3x ? gap / 1.8 : gap));
      } else if (
        S.sansEvent.blasterIndex >= totalBlasters &&
        !S.sansEvent.finalSalvoSpawned &&
        now >= S.sansEvent.nextBlasterAt + (S.sansEvent.hard3x ? 260 : 480)
      ) {
        // Финальный залп: 8–12 бластеров одновременно со всех углов и сторон!
        S.sansEvent.finalSalvoSpawned = true;
        const salvoCount = S.settings.difficulty === 'hell' ? 12 : S.settings.difficulty === 'pain' ? 10 : 8;
        const salvoCharge = Math.max(360, Math.round((S.sansEvent.hard3x ? 540 : 880) / spd));
        for (let i = 0; i < salvoCount; i++) {
          spawnGasterBlaster(now, salvoCharge, i < 4);
        }
      }

      S.sansEvent.blasters.forEach((b) => {
        const elapsed = now - b.spawnedAt;
        if (elapsed >= b.chargeDuration && elapsed < b.chargeDuration + b.beamDuration) {
          if (!b.fired) {
            b.fired = true;
            S.shakeIntensity = Math.max(S.shakeIntensity, 8);
            window.SnakeAudio.playGasterBlast();
          }
          const bx2 = b.x + Math.cos(b.angle) * 900;
          const by2 = b.y + Math.sin(b.angle) * 900;
          if (pointToSegmentDist(hx, hy, b.x, b.y, bx2, by2) < S.cellSize * 0.92) {
            Fn.damagePlayer(now);
            if (!S.sansEvent || S.state !== 'playing') return;
          }
        }
      });

      S.sansEvent.blasters = S.sansEvent.blasters.filter(
        (b) => now - b.spawnedAt < b.chargeDuration + b.beamDuration + 180
      );

      if (S.sansEvent.finalSalvoSpawned && S.sansEvent.blasters.length === 0) {
        Fn.tryDropIngredient('bone_dust', CANVAS_W / 2, CANVAS_H / 2, S.runTookDamageInSans ? 0.50 : 1.0);
        if (!S.runTookDamageInSans && ['normal', 'hard', 'pain', 'hell'].includes(S.settings.difficulty) && Fn.unlockAchievement) {
          Fn.unlockAchievement('stronger_than_you');
        }
        if (Fn.recordStageClear) Fn.recordStageClear('sans', 'Санс');
        if (Fn.grantEddi) Fn.grantEddi(600);
        S.sansEvent = null;
        eventTimerBadge.classList.add('hidden');
      }
    } else if (S.sansEvent.attack === 'bones') {
      if (S.sansEvent.boneWaveIndex < S.sansEvent.totalBoneWaves && now >= S.sansEvent.nextBoneWaveAt) {
        const waveDur = spawnBoneWave(now) || 3700;
        S.sansEvent.boneWaveIndex++;
        S.sansEvent.nextBoneWaveAt = now + Math.round(waveDur * 0.88);
      }

      // Пока медленные кости ползут по арене, Санс периодически стреляет бластерами (ТЯЖКО / БОЛЬ / АД)
      if (
        ['hard', 'pain', 'hell'].includes(S.settings.difficulty) &&
        S.sansEvent.boneWaves.length > 0 &&
        now >= S.sansEvent.nextBlasterAt
      ) {
        const chargeMs = S.settings.difficulty === 'hell' ? 950 : S.settings.difficulty === 'pain' ? 1020 : 1080;
        const shotGap = S.settings.difficulty === 'hell' ? 1750 : S.settings.difficulty === 'pain' ? 1950 : 2200;
        spawnGasterBlaster(now, chargeMs, true);
        S.sansEvent.nextBlasterAt = now + shotGap;
      }

      // Обновляем и бластеры, если Санс подкидывает их во время костей
      S.sansEvent.blasters.forEach((b) => {
        const elapsed = now - b.spawnedAt;
        if (elapsed >= b.chargeDuration && elapsed < b.chargeDuration + b.beamDuration) {
          if (!b.fired) {
            b.fired = true;
            S.shakeIntensity = Math.max(S.shakeIntensity, 7);
            window.SnakeAudio.playGasterBlast();
          }
          const bx2 = b.x + Math.cos(b.angle) * 900;
          const by2 = b.y + Math.sin(b.angle) * 900;
          if (pointToSegmentDist(hx, hy, b.x, b.y, bx2, by2) < S.cellSize * 0.92) {
            Fn.damagePlayer(now);
            if (!S.sansEvent || S.state !== 'playing') return;
          }
        }
      });
      S.sansEvent.blasters = S.sansEvent.blasters.filter(
        (b) => now - b.spawnedAt < b.chargeDuration + b.beamDuration + 180
      );

      S.sansEvent.boneWaves.forEach((w) => {
        const elapsed = now - w.startTime;
        if (elapsed >= w.warnDuration && elapsed < w.warnDuration + w.sweepDuration) {
          if (!w.soundPlayed) {
            w.soundPlayed = true;
            window.SnakeAudio.playBoneWave();
          }
          const t = clamp((elapsed - w.warnDuration) / w.sweepDuration, 0, 1);
          w.walls.forEach((wall) => {
            const sweepPos = wall.reverse ? 1 - t : t;
            if (wall.horizontalSweep) {
              const lx = sweepPos * CANVAS_W;
              const inGap = hy >= wall.gapStart * S.cellSize && hy <= (wall.gapEnd + 1) * S.cellSize;
              if (!inGap && Math.abs(hx - lx) < S.cellSize * 0.65) {
                Fn.damagePlayer(now);
                if (!S.sansEvent || S.state !== 'playing') return;
              }
            } else {
              const ly = sweepPos * CANVAS_H;
              const inGap = hx >= wall.gapStart * S.cellSize && hx <= (wall.gapEnd + 1) * S.cellSize;
              if (!inGap && Math.abs(hy - ly) < S.cellSize * 0.65) {
                Fn.damagePlayer(now);
                if (!S.sansEvent || S.state !== 'playing') return;
              }
            }
          });
        }
      });

      S.sansEvent.boneWaves = S.sansEvent.boneWaves.filter(
        (w) => now - w.startTime < w.warnDuration + w.sweepDuration
      );

      if (S.sansEvent.boneWaveIndex >= S.sansEvent.totalBoneWaves && S.sansEvent.boneWaves.length === 0) {
        Fn.tryDropIngredient('bone_dust', CANVAS_W / 2, CANVAS_H / 2, S.runTookDamageInSans ? 0.50 : 1.0);
        if (!S.runTookDamageInSans && ['normal', 'hard', 'pain', 'hell'].includes(S.settings.difficulty) && Fn.unlockAchievement) {
          Fn.unlockAchievement('stronger_than_you');
        }
        if (Fn.recordStageClear) Fn.recordStageClear('sans', 'Санс');
        if (Fn.grantEddi) Fn.grantEddi(600);
        S.sansEvent = null;
        eventTimerBadge.classList.add('hidden');
      }
    }
  }

  function startBlueReferenceEvent(now, hard3x = false) {
    if (S.blueBossBag.length === 0) {
      S.blueBossBag = ['sans', 'minos', 'eye'];
      for (let i = S.blueBossBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [S.blueBossBag[i], S.blueBossBag[j]] = [S.blueBossBag[j], S.blueBossBag[i]];
      }
    }
    const boss = S.blueBossBag.pop();
    const mult = hard3x ? '3× ' : '';
    if (boss === 'sans') {
      Fn.showEventToast(`💀 ${mult}САНС (Undertale)`, 'Уклоняйся от атак!', '#00c7ff');
      startSansEvent(now, hard3x);
    } else if (boss === 'minos') {
      Fn.showEventToast(`👑 ${mult}МИНОС ПРАЙМ (ULTRAKILL)`, 'Приготовься к атакам!', '#8ceaff');
      startMinosEvent(now, hard3x);
    } else {
      if (hard3x || S.settings.difficulty === 'hell') {
        Fn.showEventToast(
          `👀 ${mult}БЛИЗНЕЦЫ (Terraria)`,
          'Спазматизм и Ретинайзер! Уклоняйся и подставляй их под удары!',
          '#30d158'
        );
        startTwinsEvent(now, hard3x);
      } else {
        Fn.showEventToast(`👁️ ${mult}ГЛАЗ КТУЛХУ (Terraria)`, 'Заставь его врезаться в стены 6 раз!', '#ff3b30');
        startEyeEvent(now, hard3x);
      }
    }
  }

  function startMinosEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('minos');
    S.minosEvent = {
      hard3x,
      x: CANVAS_W / 2,
      y: CANVAS_H / 2 - 40,
      phase: 'intro', // 'intro' -> 'attack_warn' -> 'attack_active' -> 'orb_charge' -> 'orb_fly' -> 'recover'
      phaseStart: now,
      attacksLeft: Math.max(
        2,
        Math.round((3 + Math.floor(Math.random() * 2) + (hard3x ? 1 : 0)) * Math.sqrt(getDifficulty().countMult))
      ), // масштабируется от сложности
      attackType: '',
      dashIndex: 0,
      dashTotal: 0,
      dashStart: { x: 0, y: 0 },
      dashEnd: { x: 0, y: 0 },
      target: { x: 0, y: 0 },
      blastRadius: S.cellSize * 2.75, // ~5.5 клеток в диаметре
      orb: null,
      afterimages: [],
      judgementBolts: [], // молнии после JUDGEMENT на высоких сложностях
    };
    window.SnakeAudio.playMinosAppear();
    eventTimerBadge.textContent = '👑 МИНОС ПРАЙМ';
    eventTimerBadge.classList.remove('hidden');
  }

  function setupMinosDash(now) {
    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize + S.dir.x * S.cellSize * 1.1;
    const hy = (head.y + 0.5) * S.cellSize + S.dir.y * S.cellSize * 1.1;
    const angle = Math.random() * Math.PI * 2;
    const sx = clamp(hx - Math.cos(angle) * 125, 32, CANVAS_W - 32);
    const sy = clamp(hy - Math.sin(angle) * 125, 32, CANVAS_H - 32);
    const dashAngle = Math.atan2(hy - sy, hx - sx);
    const ex = sx + Math.cos(dashAngle) * 290;
    const ey = sy + Math.sin(dashAngle) * 290;

    S.minosEvent.x = sx;
    S.minosEvent.y = sy;
    S.minosEvent.dashStart = { x: sx, y: sy };
    S.minosEvent.dashEnd = { x: ex, y: ey };
    S.minosEvent.phase = 'dash_warn';
    S.minosEvent.phaseStart = now;
  }

  function startNextMinosAttack(now) {
    if (!S.minosEvent) return;
    if (S.minosEvent.attacksLeft <= 0) {
      Fn.tryDropIngredient('minos_crown', S.minosEvent.x, S.minosEvent.y, 0.50);
      if (['pain', 'hell'].includes(S.settings.difficulty) && Fn.unlockAchievement) {
        Fn.unlockAchievement('is_that_minos');
      }
      if (Fn.recordStageClear) Fn.recordStageClear('minos', 'Минос Прайм');
      if (Fn.grantEddi) Fn.grantEddi(700);
      S.minosEvent = null;
      eventTimerBadge.classList.add('hidden');
      return;
    }
    S.minosEvent.attacksLeft--;

    const attacks = ['judgement', 'thy_end', 'prepare'];
    const kind = attacks[Math.floor(Math.random() * attacks.length)];
    S.minosEvent.attackType = kind;

    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;

    if (kind === 'judgement') {
      S.minosEvent.target = {
        x: clamp(hx + S.dir.x * S.cellSize * 1.2, 24, CANVAS_W - 24),
        y: clamp(hy + S.dir.y * S.cellSize * 1.2, 24, CANVAS_H - 24),
      };
      S.minosEvent.x = S.minosEvent.target.x;
      S.minosEvent.y = S.minosEvent.target.y - 18;
      S.minosEvent.phase = 'judgement_warn';
      S.minosEvent.phaseStart = now;
      eventTimerBadge.textContent = '👑 JUDGEMENT!';
      window.SnakeAudio.playMinosJudgementCharge();
    } else if (kind === 'thy_end') {
      S.minosEvent.dashIndex = 0;
      S.minosEvent.dashTotal = 4;
      eventTimerBadge.textContent = '👑 THY END IS NOW!';
      setupMinosDash(now);
    } else {
      S.minosEvent.dashIndex = 0;
      S.minosEvent.dashTotal = 3;
      eventTimerBadge.textContent = '👑 PREPARE THYSELF!';
      setupMinosDash(now);
    }
  }

  function updateMinosEvent(now, dt) {
    if (!S.minosEvent || S.state !== 'playing') return;

    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;

    S.minosEvent.afterimages = S.minosEvent.afterimages.filter((a) => a.until > now);

    // Независимое преследование синей змеи после THY END IS NOW (3 секунды)
    if (S.minosEvent.blueSnake) {
      const bs = S.minosEvent.blueSnake;
      bs.trail.push({ x: bs.x, y: bs.y, until: now + 260 });
      bs.trail = bs.trail.filter((tr) => tr.until > now);

      const desiredAngle = Math.atan2(hy - bs.y, hx - bs.x);
      let diff = desiredAngle - bs.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const maxTurn = 3.2 * dt;
      bs.angle += clamp(diff, -maxTurn, maxTurn);

      bs.x += Math.cos(bs.angle) * bs.speed * dt;
      bs.y += Math.sin(bs.angle) * bs.speed * dt;

      if (Math.hypot(hx - bs.x, hy - bs.y) < S.cellSize * 0.78) {
        Fn.spawnParticles(bs.x, bs.y, '#00c7ff', 16, 160, 3.5);
        window.SnakeAudio.playMinosOrbBreak();
        S.minosEvent.blueSnake = null;
        Fn.damagePlayer(now, 1, { parryable: true });
        if (!S.minosEvent || S.state !== 'playing') return;
      } else if (now >= bs.until) {
        Fn.spawnParticles(bs.x, bs.y, '#00c7ff', 12, 120, 3);
        S.minosEvent.blueSnake = null;
      }
    }

    // Молнии после JUDGEMENT на высоких сложностях (ТЯЖКО / БОЛЬ / АД)
    if (S.minosEvent.judgementBolts && S.minosEvent.judgementBolts.length > 0) {
      S.minosEvent.judgementBolts.forEach((jb) => {
        const jElapsed = now - jb.startTime;
        if (!jb.struck && jElapsed >= jb.warnDuration) {
          jb.struck = true;
          S.flashColor = '#00e5ff';
          S.flashAlpha = Math.max(S.flashAlpha, 0.3);
          S.shakeIntensity = Math.max(S.shakeIntensity, 9);
          window.SnakeAudio.playStormStrike();
          jb.bolt = Fn.generateLightningBolt(jb.tx + (Math.random() - 0.5) * 80, -10, jb.tx, jb.ty);
          Fn.spawnParticles(jb.tx, jb.ty, '#00e5ff', 14, 180, 3.5);
          Fn.spawnRing(jb.tx, jb.ty, '#00e5ff', S.cellSize * 2);
          if (Math.abs(jb.cx - head.x) <= 1 && Math.abs(jb.cy - head.y) <= 1) {
            Fn.damagePlayer(now);
            if (!S.minosEvent || S.state !== 'playing') return;
          }
        }
      });
      S.minosEvent.judgementBolts = S.minosEvent.judgementBolts.filter(
        (jb) => now - jb.startTime < jb.warnDuration + 340
      );
    }

    if (S.minosEvent.phase === 'intro') {
      if (now - S.minosEvent.phaseStart >= 1000) {
        startNextMinosAttack(now);
      }
    } else if (S.minosEvent.phase === 'judgement_warn') {
      const jWarnMs = Math.max(
        340,
        Math.round((S.minosEvent.hard3x ? 420 : 760) / Math.sqrt(getDifficulty().attackSpeedMult))
      );
      if (now - S.minosEvent.phaseStart >= jWarnMs) {
        // Взрыв JUDGEMENT!
        const tx = S.minosEvent.target.x;
        const ty = S.minosEvent.target.y;
        Fn.spawnParticles(tx, ty, '#ffd60a', 24, 220, 4.5);
        Fn.spawnParticles(tx, ty, '#00e5ff', 18, 190, 4);
        Fn.spawnRing(tx, ty, '#ffd60a', S.minosEvent.blastRadius * 1.3);
        S.flashColor = '#ffd60a';
        S.flashAlpha = 0.42;
        S.shakeIntensity = 14;
        window.SnakeAudio.playMinosJudgementBoom();

        if (Math.hypot(hx - tx, hy - ty) <= S.minosEvent.blastRadius) {
          Fn.damagePlayer(now);
          if (!S.minosEvent || S.state !== 'playing') return;
        }

        // На ТЯЖКО / БОЛЬ / АД после взрыва JUDGEMENT по арене бьют молнии!
        const boltCountMap = { hard: 3, pain: 5, hell: 8 };
        const boltCount = boltCountMap[S.settings.difficulty] || (S.minosEvent.hard3x ? 3 : 0);
        if (boltCount > 0) {
          const warnMs = Math.max(380, Math.round(640 / Math.sqrt(getDifficulty().attackSpeedMult)));
          const cells = pickRandomCells(boltCount, false);
          // Первая молния целится чуть вперёд по ходу змейки!
          if (cells.length > 0) {
            cells[0] = {
              x: clamp(head.x + S.dir.x * 3, 1, S.cols - 2),
              y: clamp(head.y + S.dir.y * 3, 1, S.rows - 2),
            };
          }
          cells.forEach((c) => {
            S.minosEvent.judgementBolts.push({
              cx: c.x,
              cy: c.y,
              tx: (c.x + 0.5) * S.cellSize,
              ty: (c.y + 0.5) * S.cellSize,
              startTime: now,
              warnDuration: warnMs,
              struck: false,
              bolt: null,
            });
          });
          window.SnakeAudio.playTimerTick(true);
        }

        S.minosEvent.phase = 'recover';
        S.minosEvent.phaseStart = now;
      }
    } else if (S.minosEvent.phase === 'dash_warn') {
      const dWarnMs = Math.max(
        200,
        Math.round((S.minosEvent.hard3x ? 250 : 480) / Math.sqrt(getDifficulty().attackSpeedMult))
      );
      if (now - S.minosEvent.phaseStart >= dWarnMs) {
        S.minosEvent.phase = 'dash_fly';
        S.minosEvent.phaseStart = now;
        S.minosEvent.dashHit = false;
        window.SnakeAudio.playMinosDash();
      }
    } else if (S.minosEvent.phase === 'dash_fly') {
      const t = clamp((now - S.minosEvent.phaseStart) / 140, 0, 1);
      S.minosEvent.x = lerp(S.minosEvent.dashStart.x, S.minosEvent.dashEnd.x, t);
      S.minosEvent.y = lerp(S.minosEvent.dashStart.y, S.minosEvent.dashEnd.y, t);
      S.minosEvent.afterimages.push({ x: S.minosEvent.x, y: S.minosEvent.y, until: now + 220 });

      if (
        !S.minosEvent.dashHit &&
        pointToSegmentDist(
          hx,
          hy,
          S.minosEvent.dashStart.x,
          S.minosEvent.dashStart.y,
          S.minosEvent.dashEnd.x,
          S.minosEvent.dashEnd.y
        ) <
        S.cellSize * 0.72
      ) {
        S.minosEvent.dashHit = true;
        Fn.damagePlayer(now, 1, { parryable: true });
        if (!S.minosEvent || S.state !== 'playing') return;
      }

      if (t >= 1) {
        S.minosEvent.dashIndex++;
        if (S.minosEvent.dashIndex < S.minosEvent.dashTotal) {
          setupMinosDash(now);
        } else if (S.minosEvent.attackType === 'prepare') {
          S.minosEvent.phase = 'orb_charge';
          S.minosEvent.phaseStart = now;
          window.SnakeAudio.playMinosOrbLaunch();
        } else if (S.minosEvent.attackType === 'thy_end') {
          // После THY END IS NOW запускает синюю змею на 3 секунды!
          const angle = Math.atan2(hy - S.minosEvent.y, hx - S.minosEvent.x);
          S.minosEvent.blueSnake = {
            x: S.minosEvent.x,
            y: S.minosEvent.y,
            angle,
            speed: 175,
            until: now + 3000,
            trail: [],
          };
          window.SnakeAudio.playMinosOrbLaunch();
          S.minosEvent.phase = 'recover';
          S.minosEvent.phaseStart = now;
        } else {
          S.minosEvent.phase = 'recover';
          S.minosEvent.phaseStart = now;
        }
      }
    } else if (S.minosEvent.phase === 'orb_charge') {
      // Минос стоит 1.5 секунды и заряжает жёлтый снаряд
      if (now - S.minosEvent.phaseStart >= 1500) {
        const angle = Math.atan2(hy - S.minosEvent.y, hx - S.minosEvent.x);
        S.minosEvent.orb = {
          x: S.minosEvent.x,
          y: S.minosEvent.y,
          angle,
          speed: 275,
          homing: true,
        };
        S.minosEvent.phase = 'orb_fly';
        S.minosEvent.phaseStart = now;
        window.SnakeAudio.playMinosOrbLaunch();
      }
    } else if (S.minosEvent.phase === 'orb_fly' && S.minosEvent.orb) {
      const orb = S.minosEvent.orb;
      const distToHead = Math.hypot(hx - orb.x, hy - orb.y);

      if (orb.homing) {
        const desiredAngle = Math.atan2(hy - orb.y, hx - orb.x);
        let diff = desiredAngle - orb.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        // Если игрок резко свернул перед снарядом — снаряд теряет наведение и летит по инерции!
        if (distToHead < 95 && Math.abs(diff) > 1.25) {
          orb.homing = false;
          orb.speed = 320;
        } else {
          const maxTurn = 3.1 * dt;
          orb.angle += clamp(diff, -maxTurn, maxTurn);
        }
      }

      orb.x += Math.cos(orb.angle) * orb.speed * dt;
      orb.y += Math.sin(orb.angle) * orb.speed * dt;

      if (Math.hypot(hx - orb.x, hy - orb.y) < S.cellSize * 0.72) {
        Fn.spawnParticles(orb.x, orb.y, '#ffd60a', 16, 170, 3.5);
        window.SnakeAudio.playMinosOrbBreak();
        S.minosEvent.orb = null;
        Fn.damagePlayer(now, 1, { parryable: true });
        if (!S.minosEvent || S.state !== 'playing') return;
        S.minosEvent.phase = 'recover';
        S.minosEvent.phaseStart = now;
        return;
      }

      // Столкновение со стеной — разбивается!
      if (orb.x <= 6 || orb.x >= CANVAS_W - 6 || orb.y <= 6 || orb.y >= CANVAS_H - 6) {
        Fn.spawnParticles(orb.x, orb.y, '#ffd60a', 18, 180, 3.5);
        Fn.spawnRing(orb.x, orb.y, '#ffd60a', 28);
        window.SnakeAudio.playMinosOrbBreak();
        S.minosEvent.orb = null;
        S.minosEvent.phase = 'recover';
        S.minosEvent.phaseStart = now;
      }
    } else if (S.minosEvent.phase === 'recover') {
      if (now - S.minosEvent.phaseStart >= 260) {
        startNextMinosAttack(now);
      }
    }
  }

  function startEyeEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('eye');
    const startLeft = Math.random() < 0.5;
    const eyeHp = Math.max(4, Math.round(6 * Math.sqrt(getDifficulty().countMult)));
    S.eyeEvent = {
      hard3x,
      x: startLeft ? 54 : CANVAS_W - 54,
      y: 54,
      vx: 0,
      vy: 0,
      angle: 0,
      hp: eyeHp,
      maxHp: eyeHp,
      phase: 'intro', // 'intro' -> 'hover' -> 'dash_warn' -> 'dash'
      phaseStart: now,
      dashAngle: 0,
      dashTraveled: 0,
      maxDashDist: 235,
      chainDashesLeft: 0,
      afterimages: [],
      hitThisDash: false,
    };
    window.SnakeAudio.playEyeRoar(false);
    eventTimerBadge.textContent = `👁️ ГЛАЗ: ${eyeHp}/${eyeHp} HP`;
    eventTimerBadge.classList.remove('hidden');
  }

  function updateEyeEvent(now, dt) {
    if (!S.eyeEvent || S.state !== 'playing') return;

    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;
    const isPhase2 = S.eyeEvent.hp <= Math.ceil(S.eyeEvent.maxHp / 2);
    const rage = S.eyeEvent.maxHp - S.eyeEvent.hp; // 0..5

    S.eyeEvent.afterimages = S.eyeEvent.afterimages.filter((a) => a.until > now);

    if (S.eyeEvent.phase === 'intro') {
      S.eyeEvent.angle = Math.atan2(hy - S.eyeEvent.y, hx - S.eyeEvent.x);
      if (now - S.eyeEvent.phaseStart >= 900) {
        S.eyeEvent.phase = 'hover';
        S.eyeEvent.phaseStart = now;
      }
    } else if (S.eyeEvent.phase === 'hover') {
      const spd = Math.sqrt(getDifficulty().attackSpeedMult);
      const hoverDuration = Math.max(450, Math.round((1200 - rage * 100) / spd));
      const hoverSpeed = (105 + rage * 13) * spd;
      const targetAngle = Math.atan2(hy - S.eyeEvent.y, hx - S.eyeEvent.x);
      S.eyeEvent.angle = targetAngle;
      S.eyeEvent.x += Math.cos(targetAngle) * hoverSpeed * dt;
      S.eyeEvent.y += Math.sin(targetAngle) * hoverSpeed * dt;

      if (Math.hypot(hx - S.eyeEvent.x, hy - S.eyeEvent.y) < S.cellSize * 0.9) {
        Fn.damagePlayer(now, 1, { parryable: true });
        if (!S.eyeEvent || S.state !== 'playing') return;
      }

      if (now - S.eyeEvent.phaseStart >= hoverDuration) {
        S.eyeEvent.dashAngle = Math.atan2(hy - S.eyeEvent.y, hx - S.eyeEvent.x);
        S.eyeEvent.angle = S.eyeEvent.dashAngle;
        S.eyeEvent.chainDashesLeft = isPhase2
          ? S.settings.difficulty === 'pain' || S.settings.difficulty === 'hell'
            ? 4
            : 3
          : 1;
        S.eyeEvent.phase = 'dash_warn';
        S.eyeEvent.phaseStart = now;
      }
    } else if (S.eyeEvent.phase === 'dash_warn') {
      S.eyeEvent.dashAngle = Math.atan2(hy - S.eyeEvent.y, hx - S.eyeEvent.x);
      S.eyeEvent.angle = S.eyeEvent.dashAngle;
      const warnDuration = S.eyeEvent.hard3x
        ? 180
        : isPhase2
          ? 320
          : Math.max(380, 520 - rage * 40);
      if (now - S.eyeEvent.phaseStart >= warnDuration) {
        S.eyeEvent.phase = 'dash';
        S.eyeEvent.phaseStart = now;
        S.eyeEvent.hitThisDash = false;
        S.eyeEvent.dashTraveled = 0;
        S.eyeEvent.maxDashDist = isPhase2 ? 255 : 230;
        const dashSpeed = (400 + rage * 40) * (S.eyeEvent.hard3x ? 1.65 : 1);
        S.eyeEvent.vx = Math.cos(S.eyeEvent.dashAngle) * dashSpeed;
        S.eyeEvent.vy = Math.sin(S.eyeEvent.dashAngle) * dashSpeed;
        window.SnakeAudio.playEyeDash();
      }
    } else if (S.eyeEvent.phase === 'dash') {
      const stepX = S.eyeEvent.vx * dt;
      const stepY = S.eyeEvent.vy * dt;
      S.eyeEvent.x += stepX;
      S.eyeEvent.y += stepY;
      S.eyeEvent.dashTraveled += Math.hypot(stepX, stepY);
      S.eyeEvent.afterimages.push({
        x: S.eyeEvent.x,
        y: S.eyeEvent.y,
        angle: S.eyeEvent.angle,
        until: now + 200,
      });

      if (!S.eyeEvent.hitThisDash && Math.hypot(hx - S.eyeEvent.x, hy - S.eyeEvent.y) < S.cellSize * 0.95) {
        S.eyeEvent.hitThisDash = true;
        Fn.damagePlayer(now, 1, { parryable: true });
        if (!S.eyeEvent || S.state !== 'playing') return;
      }

      // Удар об стену — Глаз теряет 1 HP!
      const margin = 24;
      const hitWall =
        S.eyeEvent.x <= margin ||
        S.eyeEvent.x >= CANVAS_W - margin ||
        S.eyeEvent.y <= margin ||
        S.eyeEvent.y >= CANVAS_H - margin;

      if (hitWall) {
        S.eyeEvent.x = clamp(S.eyeEvent.x, margin + 4, CANVAS_W - margin - 4);
        S.eyeEvent.y = clamp(S.eyeEvent.y, margin + 4, CANVAS_H - margin - 4);
        S.eyeEvent.hp--;
        Fn.triggerHealAction('boss_hit', now);
        S.shakeIntensity = Math.max(S.shakeIntensity, 12);
        Fn.spawnParticles(S.eyeEvent.x, S.eyeEvent.y, '#ff3b30', 18, 190, 4);
        Fn.spawnRing(S.eyeEvent.x, S.eyeEvent.y, '#ffffff', 36);
        window.SnakeAudio.playEyeWallHit();

        if (S.eyeEvent.hp <= 0) {
          const ex = S.eyeEvent.x;
          const ey = S.eyeEvent.y;
          Fn.spawnParticles(ex, ey, '#ff3b30', 32, 240, 5);
          Fn.spawnParticles(ex, ey, '#ffffff', 20, 200, 4);
          window.SnakeAudio.playEyeRoar(true);
          Fn.tryDropIngredient('eye_retina', ex, ey, 0.50);
          if (Fn.unlockAchievement) Fn.unlockAchievement('glaziki');
          if (Fn.recordStageClear) Fn.recordStageClear('eye');
          if (Fn.grantEddi) Fn.grantEddi(550);
          S.eyeEvent = null;
          eventTimerBadge.classList.add('hidden');
          Fn.showEventToast('🏆 Глаз Ктулху повержен!', 'Отличное уклонение!', '#30d158');
          return;
        }

        eventTimerBadge.textContent = `👁️ ГЛАЗ: ${S.eyeEvent.hp}/${S.eyeEvent.maxHp} HP`;

        // Переход во 2-ю фазу ярости на <= 3 HP!
        if (S.eyeEvent.hp === 3) {
          S.flashColor = '#ff3b30';
          S.flashAlpha = 0.45;
          window.SnakeAudio.playEyeRoar(true);
          Fn.showEventToast('👁️ ФАЗА 2: ЯРОСТЬ КТУЛХУ!', 'Зубастая пасть и серия из 3 рывков!', '#ff3b30');
        }

        S.eyeEvent.chainDashesLeft = 0;
        S.eyeEvent.phase = 'hover';
        S.eyeEvent.phaseStart = now;
      } else if (S.eyeEvent.dashTraveled >= S.eyeEvent.maxDashDist) {
        // Игрок слишком далеко от стены — Глаз плавно притормаживает перед разворотом!
        S.eyeEvent.phase = 'brake';
        S.eyeEvent.phaseStart = now;
      }
    } else if (S.eyeEvent.phase === 'brake') {
      const damping = Math.pow(0.015, dt);
      S.eyeEvent.vx *= damping;
      S.eyeEvent.vy *= damping;
      S.eyeEvent.x = clamp(S.eyeEvent.x + S.eyeEvent.vx * dt, 26, CANVAS_W - 26);
      S.eyeEvent.y = clamp(S.eyeEvent.y + S.eyeEvent.vy * dt, 26, CANVAS_H - 26);

      // Плавный разворот взгляда к игроку
      const targetAngle = Math.atan2(hy - S.eyeEvent.y, hx - S.eyeEvent.x);
      let diff = targetAngle - S.eyeEvent.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      S.eyeEvent.angle += diff * Math.min(1, dt * 8);

      if (now - S.eyeEvent.phaseStart >= 220) {
        S.eyeEvent.chainDashesLeft--;
        if (S.eyeEvent.chainDashesLeft > 0) {
          S.eyeEvent.phase = 'dash_warn';
          S.eyeEvent.phaseStart = now;
        } else {
          S.eyeEvent.phase = 'hover';
          S.eyeEvent.phaseStart = now;
        }
      }
    }
  }

  function updateTwinsBadge() {
    if (!S.twinsEvent) return;
    const s = S.twinsEvent.spaz.alive ? `${S.twinsEvent.spaz.hp}` : '💀';
    const r = S.twinsEvent.ret.alive ? `${S.twinsEvent.ret.hp}` : '💀';
    eventTimerBadge.textContent = `👀 СПАЗ:${s} | РЕТ:${r}`;
  }

  function startTwinsEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('twins');
    S.twinsEvent = {
      hard3x,
      startTime: now,
      spaz: {
        x: 64,
        y: 64,
        vx: 0,
        vy: 0,
        angle: 0,
        hp: 8,
        maxHp: 8,
        alive: true,
        enraged: false,
        phase: 'intro', // 'intro' | 'hover' | 'dash_warn' | 'dash' | 'brake' | 'flame_breath'
        phaseStart: now,
        dashAngle: 0,
        dashTraveled: 0,
        maxDashDist: 240,
        chainDashesLeft: 0,
        combosDone: 0,
        nextFlameTickAt: 0,
        hitThisDash: false,
        afterimages: [],
      },
      ret: {
        x: CANVAS_W - 64,
        y: 64,
        vx: 0,
        vy: 0,
        angle: Math.PI,
        hp: 8,
        maxHp: 8,
        alive: true,
        enraged: false,
        phase: 'intro', // 'intro' | 'hover' | 'dash_warn' | 'dash' | 'brake' | 'laser_hover'
        phaseStart: now,
        dashAngle: 0,
        dashTraveled: 0,
        maxDashDist: 335,
        hitThisDash: false,
        afterimages: [],
        nextVolleyAt: now + 1500,
        volleyShotsLeft: 0,
        nextShotAt: 0,
        beamPhase: 'idle', // 'idle' | 'charge' | 'fire'
        beamStart: 0,
        beamAngle: 0,
        nextBeamAt: now + 3200,
      },
      flames: [], // { x, y, vx, vy, until }
      bolts: [],  // { x, y, vx, vy, bouncesLeft, bouncesMade, spawnedAt, until }
    };
    window.SnakeAudio.playEyeRoar(false);
    updateTwinsBadge();
    eventTimerBadge.classList.remove('hidden');
  }

  function updateTwinsEvent(now, dt) {
    if (!S.twinsEvent || S.state !== 'playing') return;

    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;
    const spaz = S.twinsEvent.spaz;
    const ret = S.twinsEvent.ret;
    const spdScale = Math.sqrt(getDifficulty().attackSpeedMult);
    const margin = 24;

    const checkVictory = () => {
      if (!spaz.alive && !ret.alive) {
        const dropX = ret.hp <= 0 ? ret.x : spaz.x;
        const dropY = ret.hp <= 0 ? ret.y : spaz.y;
        window.SnakeAudio.playEyeRoar(true);
        Fn.tryDropIngredient('eye_retina', dropX, dropY, 0.70);
        if (Fn.recordStageClear) Fn.recordStageClear('twins');
        if (Fn.grantEddi) Fn.grantEddi(900);
        S.twinsEvent = null;
        eventTimerBadge.classList.add('hidden');
        Fn.showEventToast('🏆 Близнецы повержены!', 'Спазматизм и Ретинайзер уничтожены!', '#30d158');
        return true;
      }
      return false;
    };

    // --- 1. СПАЗМАТИЗМ (Зелёный глаз, 8 HP) ---
    if (spaz.alive) {
      spaz.afterimages = spaz.afterimages.filter((a) => a.until > now);
      const isP2 = spaz.hp <= 4;
      const rage = spaz.maxHp - spaz.hp; // 0..7
      const enrageMult = spaz.enraged ? 1.24 : 1;

      if (spaz.phase === 'intro') {
        spaz.angle = Math.atan2(hy - spaz.y, hx - spaz.x);
        if (now - spaz.phaseStart >= 900) {
          spaz.phase = 'hover';
          spaz.phaseStart = now;
        }
      } else if (spaz.phase === 'hover') {
        const hoverDur = Math.max(420, Math.round((1050 - rage * 65) / (spdScale * enrageMult)));
        const hoverSpd = (130 + rage * 14) * spdScale * enrageMult;
        const targetAngle = Math.atan2(hy - spaz.y, hx - spaz.x);
        spaz.angle = targetAngle;
        spaz.x = clamp(spaz.x + Math.cos(targetAngle) * hoverSpd * dt, margin, CANVAS_W - margin);
        spaz.y = clamp(spaz.y + Math.sin(targetAngle) * hoverSpd * dt, margin, CANVAS_H - margin);

        if (Math.hypot(hx - spaz.x, hy - spaz.y) < S.cellSize * 0.9) {
          Fn.damagePlayer(now, 1, { parryable: true });
          if (!S.twinsEvent || S.state !== 'playing') return;
        }

        if (now - spaz.phaseStart >= hoverDur) {
          spaz.dashAngle = Math.atan2(hy - spaz.y, hx - spaz.x);
          spaz.angle = spaz.dashAngle;
          spaz.chainDashesLeft = isP2 ? (spaz.enraged ? 4 : 3) : 1;
          spaz.phase = 'dash_warn';
          spaz.phaseStart = now;
        }
      } else if (spaz.phase === 'dash_warn') {
        spaz.dashAngle = Math.atan2(hy - spaz.y, hx - spaz.x);
        spaz.angle = spaz.dashAngle;
        const warnDur = Math.max(180, Math.round((isP2 ? 320 : 440) / (spdScale * enrageMult)));
        if (now - spaz.phaseStart >= warnDur) {
          spaz.phase = 'dash';
          spaz.phaseStart = now;
          spaz.hitThisDash = false;
          spaz.dashTraveled = 0;
          spaz.maxDashDist = isP2 ? 295 : 235;
          const dashSpd = (430 + rage * 34) * (S.twinsEvent.hard3x ? 1.2 : 1) * enrageMult;
          spaz.vx = Math.cos(spaz.dashAngle) * dashSpd;
          spaz.vy = Math.sin(spaz.dashAngle) * dashSpd;
          window.SnakeAudio.playEyeDash();
        }
      } else if (spaz.phase === 'dash') {
        const sx = spaz.x;
        const sy = spaz.y;
        spaz.x += spaz.vx * dt;
        spaz.y += spaz.vy * dt;
        spaz.dashTraveled += Math.hypot(spaz.x - sx, spaz.y - sy);
        spaz.afterimages.push({ x: spaz.x, y: spaz.y, angle: spaz.angle, until: now + 200 });

        if (!spaz.hitThisDash && Math.hypot(hx - spaz.x, hy - spaz.y) < S.cellSize * 0.92) {
          spaz.hitThisDash = true;
          Fn.damagePlayer(now, 1, { parryable: true });
          if (!S.twinsEvent || S.state !== 'playing') return;
        }

        const hitWall =
          spaz.x <= margin || spaz.x >= CANVAS_W - margin || spaz.y <= margin || spaz.y >= CANVAS_H - margin;
        if (hitWall) {
          spaz.x = clamp(spaz.x, margin + 4, CANVAS_W - margin - 4);
          spaz.y = clamp(spaz.y, margin + 4, CANVAS_H - margin - 4);
          spaz.hp--;
          Fn.triggerHealAction('boss_hit', now);
          S.shakeIntensity = Math.max(S.shakeIntensity, 10);
          Fn.spawnParticles(spaz.x, spaz.y, '#30d158', 16, 180, 3.8);
          Fn.spawnRing(spaz.x, spaz.y, '#aaff00', 32);
          window.SnakeAudio.playEyeWallHit();

          if (spaz.hp === 4) {
            S.flashColor = '#30d158';
            S.flashAlpha = 0.35;
            window.SnakeAudio.playEyeRoar(true);
            Fn.showEventToast('👁️ СПАЗМАТИЗМ — ФАЗА 2!', 'Пасть открыта: длинные рывки и проклятое пламя!', '#30d158');
          }

          if (spaz.hp <= 0) {
            spaz.alive = false;
            Fn.spawnParticles(spaz.x, spaz.y, '#30d158', 30, 230, 5);
            window.SnakeAudio.playEyeRoar(true);
            updateTwinsBadge();
            if (checkVictory()) return;
            if (ret.alive && !ret.enraged) {
              ret.enraged = true;
              Fn.showEventToast('👁️⚡ РЕТИНАЙЗЕР В ЯРОСТИ!', 'Теперь стреляет ещё и смертельным лазером!', '#ff3b30');
            }
          } else {
            updateTwinsBadge();
            spaz.chainDashesLeft--;
            if (spaz.chainDashesLeft > 0) {
              spaz.phase = 'dash_warn';
              spaz.phaseStart = now;
            } else {
              spaz.combosDone++;
              if (spaz.hp <= 4 && (spaz.enraged || spaz.combosDone % 2 === 0)) {
                spaz.phase = 'flame_breath';
                spaz.phaseStart = now;
                spaz.nextFlameTickAt = now;
              } else {
                spaz.phase = 'hover';
                spaz.phaseStart = now;
              }
            }
          }
        } else if (spaz.dashTraveled >= spaz.maxDashDist) {
          spaz.phase = 'brake';
          spaz.phaseStart = now;
        }
      } else if (spaz.phase === 'brake') {
        const damping = Math.pow(0.015, dt);
        spaz.vx *= damping;
        spaz.vy *= damping;
        spaz.x = clamp(spaz.x + spaz.vx * dt, margin, CANVAS_W - margin);
        spaz.y = clamp(spaz.y + spaz.vy * dt, margin, CANVAS_H - margin);
        if (now - spaz.phaseStart >= 180) {
          spaz.chainDashesLeft--;
          if (spaz.chainDashesLeft > 0) {
            spaz.phase = 'dash_warn';
            spaz.phaseStart = now;
          } else {
            spaz.combosDone++;
            if (spaz.hp <= 4 && (spaz.enraged || spaz.combosDone % 2 === 0)) {
              spaz.phase = 'flame_breath';
              spaz.phaseStart = now;
              spaz.nextFlameTickAt = now;
            } else {
              spaz.phase = 'hover';
              spaz.phaseStart = now;
            }
          }
        }
      } else if (spaz.phase === 'flame_breath') {
        // Непрерывная струя проклятого зелёного огня, пока Спазматизм медленно ползёт к игроку!
        const desired = Math.atan2(hy - spaz.y, hx - spaz.x);
        let diff = desired - spaz.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnRate = (spaz.enraged ? 2.4 : 1.75) * dt;
        spaz.angle += clamp(diff, -turnRate, turnRate);

        const creepSpd = (spaz.enraged ? 105 : 75) * spdScale;
        spaz.x = clamp(spaz.x + Math.cos(spaz.angle) * creepSpd * dt, margin, CANVAS_W - margin);
        spaz.y = clamp(spaz.y + Math.sin(spaz.angle) * creepSpd * dt, margin, CANVAS_H - margin);

        const breathElapsed = now - spaz.phaseStart;
        const maxLen = spaz.enraged ? 235 : 185;
        const curLen = maxLen * clamp(breathElapsed / 180, 0, 1);
        const mx = spaz.x + Math.cos(spaz.angle) * 24;
        const my = spaz.y + Math.sin(spaz.angle) * 24;
        const ex = mx + Math.cos(spaz.angle) * curLen;
        const ey = my + Math.sin(spaz.angle) * curLen;
        spaz.flameStream = { mx, my, ex, ey, len: curLen };

        if (now >= spaz.nextFlameTickAt) {
          spaz.nextFlameTickAt = now + 110;
          const midPx = lerp(mx, ex, 0.75);
          const midPy = lerp(my, ey, 0.75);
          Fn.spawnParticles(midPx, midPy, '#30d158', 3, 95, 2.8);
          window.SnakeAudio.playFireStrip();
        }

        if (pointToSegmentDist(hx, hy, mx, my, ex, ey) < S.cellSize * 0.85) {
          Fn.damagePlayer(now);
          if (!S.twinsEvent || S.state !== 'playing') return;
        }

        if (breathElapsed >= (spaz.enraged ? 1350 : 1150)) {
          spaz.flameStream = null;
          spaz.phase = 'hover';
          spaz.phaseStart = now;
        }
      }
    }

    // --- 2. РЕТИНАЙЗЕР (Красный глаз, 8 HP) ---
    if (ret.alive) {
      ret.afterimages = ret.afterimages.filter((a) => a.until > now);
      const isP2 = ret.hp <= 4;

      if (ret.phase === 'intro') {
        ret.angle = Math.atan2(hy - ret.y, hx - ret.x);
        if (now - ret.phaseStart >= 900) {
          ret.phase = isP2 ? 'laser_hover' : 'hover';
          ret.phaseStart = now;
        }
      } else if (!isP2) {
        // Фаза 1: держится на дистанции и делает редкие длинные рывки (стена сносит 2 HP!)
        if (ret.phase === 'hover') {
          const toPlayerAngle = Math.atan2(hy - ret.y, hx - ret.x);
          ret.angle = toPlayerAngle;
          const dist = Math.hypot(hx - ret.x, hy - ret.y);
          const moveSpd = 120 * spdScale;
          let moveAngle = toPlayerAngle + Math.PI * 0.45;
          if (dist < 165) moveAngle = toPlayerAngle + Math.PI;
          else if (dist > 255) moveAngle = toPlayerAngle;
          ret.x = clamp(ret.x + Math.cos(moveAngle) * moveSpd * dt, margin, CANVAS_W - margin);
          ret.y = clamp(ret.y + Math.sin(moveAngle) * moveSpd * dt, margin, CANVAS_H - margin);

          if (now - ret.phaseStart >= 2100) {
            ret.dashAngle = Math.atan2(hy - ret.y, hx - ret.x);
            ret.angle = ret.dashAngle;
            ret.phase = 'dash_warn';
            ret.phaseStart = now;
          }
        } else if (ret.phase === 'dash_warn') {
          ret.dashAngle = Math.atan2(hy - ret.y, hx - ret.x);
          ret.angle = ret.dashAngle;
          if (now - ret.phaseStart >= 540) {
            ret.phase = 'dash';
            ret.phaseStart = now;
            ret.hitThisDash = false;
            ret.dashTraveled = 0;
            ret.maxDashDist = 335;
            const dashSpd = 490;
            ret.vx = Math.cos(ret.dashAngle) * dashSpd;
            ret.vy = Math.sin(ret.dashAngle) * dashSpd;
            window.SnakeAudio.playEyeDash();
          }
        } else if (ret.phase === 'dash') {
          const rx = ret.x;
          const ry = ret.y;
          ret.x += ret.vx * dt;
          ret.y += ret.vy * dt;
          ret.dashTraveled += Math.hypot(ret.x - rx, ret.y - ry);
          ret.afterimages.push({ x: ret.x, y: ret.y, angle: ret.angle, until: now + 200 });

          if (!ret.hitThisDash && Math.hypot(hx - ret.x, hy - ret.y) < S.cellSize * 0.92) {
            ret.hitThisDash = true;
            Fn.damagePlayer(now, 1, { parryable: true });
            if (!S.twinsEvent || S.state !== 'playing') return;
          }

          const hitWall =
            ret.x <= margin || ret.x >= CANVAS_W - margin || ret.y <= margin || ret.y >= CANVAS_H - margin;
          if (hitWall) {
            ret.x = clamp(ret.x, margin + 4, CANVAS_W - margin - 4);
            ret.y = clamp(ret.y, margin + 4, CANVAS_H - margin - 4);
            ret.hp = Math.max(0, ret.hp - 2); // Стена сносит 2 HP Ретинайзеру!
            Fn.triggerHealAction('boss_hit', now);
            S.shakeIntensity = Math.max(S.shakeIntensity, 12);
            Fn.spawnParticles(ret.x, ret.y, '#ff3b30', 20, 200, 4);
            Fn.spawnRing(ret.x, ret.y, '#ffffff', 36);
            window.SnakeAudio.playEyeWallHit();

            if (ret.hp <= 4 && ret.hp > 0) {
              S.flashColor = '#ff3b30';
              S.flashAlpha = 0.35;
              window.SnakeAudio.playEyeRoar(true);
              Fn.showEventToast('👁️ РЕТИНАЙЗЕР — ФАЗА 2!', 'Лазерная пушка! Заставь рикошеты бить по нему!', '#ff3b30');
              ret.phase = 'laser_hover';
              ret.phaseStart = now;
              ret.nextVolleyAt = now + 1200;
            } else if (ret.hp <= 0) {
              ret.alive = false;
              Fn.spawnParticles(ret.x, ret.y, '#ff3b30', 30, 230, 5);
              window.SnakeAudio.playEyeRoar(true);
              updateTwinsBadge();
              if (checkVictory()) return;
              if (spaz.alive && !spaz.enraged) {
                spaz.enraged = true;
                Fn.showEventToast('👁️🔥 СПАЗМАТИЗМ В ЯРОСТИ!', 'Стал быстрее, чаще дышит огнём и длиннее комбо!', '#30d158');
              }
            } else {
              ret.phase = 'hover';
              ret.phaseStart = now;
            }
            updateTwinsBadge();
          } else if (ret.dashTraveled >= ret.maxDashDist) {
            ret.phase = 'hover';
            ret.phaseStart = now;
          }
        }
      } else {
        // Фаза 2 Ретинайзера: держит дистанцию, не боится стен, стреляет рикошетящими выстрелами (и лазером в ярости!)
        const toPlayerAngle = Math.atan2(hy - ret.y, hx - ret.x);
        if (ret.beamPhase === 'idle') {
          ret.angle = toPlayerAngle;
        }
        const dist = Math.hypot(hx - ret.x, hy - ret.y);
        const keepSpd = (ret.enraged ? 155 : 130) * spdScale;
        let moveAngle = toPlayerAngle + Math.PI * 0.48;
        if (dist < 200) moveAngle = toPlayerAngle + Math.PI;
        else if (dist > 310) moveAngle = toPlayerAngle;
        ret.x = clamp(ret.x + Math.cos(moveAngle) * keepSpd * dt, 34, CANVAS_W - 34);
        ret.y = clamp(ret.y + Math.sin(moveAngle) * keepSpd * dt, 34, CANVAS_H - 34);

        // Очередь из 1–3 рикошетящих выстрелов
        if (ret.beamPhase === 'idle' && ret.volleyShotsLeft <= 0 && now >= ret.nextVolleyAt) {
          ret.volleyShotsLeft = 1 + Math.floor(Math.random() * 3);
          ret.nextShotAt = now;
          ret.nextVolleyAt = now + (ret.enraged ? 1550 : spaz.alive ? 2450 : 1800);
        }

        if (ret.volleyShotsLeft > 0 && now >= ret.nextShotAt) {
          ret.volleyShotsLeft--;
          ret.nextShotAt = now + 280;
          const bAngle = Math.atan2(hy - ret.y, hx - ret.x) + (Math.random() - 0.5) * 0.14;
          const bSpd = ret.enraged ? 380 : 330;
          S.twinsEvent.bolts.push({
            x: ret.x + Math.cos(bAngle) * 26,
            y: ret.y + Math.sin(bAngle) * 26,
            vx: Math.cos(bAngle) * bSpd,
            vy: Math.sin(bAngle) * bSpd,
            bouncesLeft: 3,
            bouncesMade: 0,
            spawnedAt: now,
            until: now + 5500,
          });
          window.SnakeAudio.playLaserCharge();
        }

        // В ярости (когда Спазматизм умер) периодически заряжает и бьёт сплошным лазером!
        if (ret.enraged) {
          if (ret.beamPhase === 'idle' && now >= ret.nextBeamAt) {
            ret.beamPhase = 'charge';
            ret.beamStart = now;
            ret.beamAngle = toPlayerAngle;
            ret.angle = ret.beamAngle;
            window.SnakeAudio.playLaserCharge();
          } else if (ret.beamPhase === 'charge') {
            // Плавно доводит прицел первые 500 мс, затем фиксируется
            if (now - ret.beamStart < 500) {
              ret.beamAngle = Math.atan2(hy - ret.y, hx - ret.x);
              ret.angle = ret.beamAngle;
            }
            if (now - ret.beamStart >= 850) {
              ret.beamPhase = 'fire';
              ret.beamStart = now;
              S.shakeIntensity = Math.max(S.shakeIntensity, 9);
              window.SnakeAudio.playLaserBeam();
            }
          } else if (ret.beamPhase === 'fire') {
            const lx2 = ret.x + Math.cos(ret.beamAngle) * 900;
            const ly2 = ret.y + Math.sin(ret.beamAngle) * 900;
            if (pointToSegmentDist(hx, hy, ret.x, ret.y, lx2, ly2) < S.cellSize * 0.78) {
              Fn.damagePlayer(now);
              if (!S.twinsEvent || S.state !== 'playing') return;
            }
            if (now - ret.beamStart >= 420) {
              ret.beamPhase = 'idle';
              ret.nextBeamAt = now + 2600;
            }
          }
        }
      }
    }

    // --- 3. ПРОКЛЯТОЕ ЗЕЛЁНОЕ ПЛАМЯ СПАЗМАТИЗМА ---
    S.twinsEvent.flames = S.twinsEvent.flames.filter((f) => {
      if (now >= f.until) return false;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.x < -20 || f.x > CANVAS_W + 20 || f.y < -20 || f.y > CANVAS_H + 20) return false;
      if (Math.hypot(hx - f.x, hy - f.y) < S.cellSize * 0.75) {
        Fn.spawnParticles(f.x, f.y, '#30d158', 10, 140, 3);
        Fn.damagePlayer(now, 1, { parryable: true });
        return false;
      }
      return true;
    });

    // --- 4. РИКОШЕТЯЩИЕ ВЫСТРЕЛЫ РЕТИНАЙЗЕРА (ранят и Ретинайзера после отскока!) ---
    S.twinsEvent.bolts = S.twinsEvent.bolts.filter((b) => {
      if (!S.twinsEvent || now >= b.until) return false;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      const pad = 10;
      let bounced = false;
      if (b.x <= pad && b.vx < 0) {
        b.x = pad;
        b.vx = -b.vx;
        bounced = true;
      } else if (b.x >= CANVAS_W - pad && b.vx > 0) {
        b.x = CANVAS_W - pad;
        b.vx = -b.vx;
        bounced = true;
      }
      if (b.y <= pad && b.vy < 0) {
        b.y = pad;
        b.vy = -b.vy;
        bounced = true;
      } else if (b.y >= CANVAS_H - pad && b.vy > 0) {
        b.y = CANVAS_H - pad;
        b.vy = -b.vy;
        bounced = true;
      }
      if (bounced) {
        if (b.bouncesLeft <= 0) return false;
        b.bouncesLeft--;
        b.bouncesMade++;
        Fn.spawnParticles(b.x, b.y, '#ff3b30', 6, 100, 2.5);
      }

      // Попадание по змейке
      if (Math.hypot(hx - b.x, hy - b.y) < S.cellSize * 0.65) {
        Fn.spawnParticles(b.x, b.y, '#ff3b30', 12, 150, 3);
        Fn.damagePlayer(now, 1, { parryable: true });
        return false;
      }

      // Попадание по самому Ретинайзеру после рикошета!
      if (ret.alive && b.bouncesMade >= 1 && Math.hypot(ret.x - b.x, ret.y - b.y) < 26) {
        ret.hp = Math.max(0, ret.hp - 1);
        Fn.triggerHealAction('boss_hit', now);
        S.shakeIntensity = Math.max(S.shakeIntensity, 8);
        Fn.spawnParticles(ret.x, ret.y, '#ff3b30', 16, 180, 3.5);
        Fn.spawnRing(ret.x, ret.y, '#ffffff', 30);
        window.SnakeAudio.playEyeWallHit();
        updateTwinsBadge();
        if (ret.hp <= 0) {
          ret.alive = false;
          Fn.spawnParticles(ret.x, ret.y, '#ff3b30', 30, 230, 5);
          window.SnakeAudio.playEyeRoar(true);
          updateTwinsBadge();
          if (checkVictory()) return false;
          if (spaz.alive && !spaz.enraged) {
            spaz.enraged = true;
            Fn.showEventToast('👁️🔥 Спазматизм вошел в ярость', 'Стал быстрее, чаще дышит огнём и усилились аттаки !', '#30d158');
          }
        }
        return false;
      }

      return true;
    });
  }

  function checkRandomEffectTrigger(now) {
    if (!S.chaosMode || S.state !== 'playing' || S.currentRoom !== 'main' || S.apples.length === 0) return;
    if (
      S.minesweeper ||
      S.timeStop ||
      S.disaster ||
      S.greenEvent ||
      S.sansEvent ||
      S.minosEvent ||
      S.eyeEvent ||
      S.twinsEvent ||
      S.deathNote ||
      S.tetrisEvent ||
      S.paintEvent ||
      S.randomEffect
    ) {
      return;
    }

    if (now >= S.nextRandomEffectAt || S.score >= S.nextEffectScore) {
      S.nextRandomEffectAt = now + 10000;
      if (S.score >= S.nextEffectScore) {
        S.nextEffectScore = S.score + 5;
      }
      startRandomEffect(now);
    }
  }

  function startRandomEffect(now) {
    if (S.randomEffectBag.length === 0) {
      S.randomEffectBag = [
        'spinner',
        'arena_pulse',
        'fake_apples',
        'world_rotate',
        'fog_sonar',
        'pinball',
      ];
      for (let i = S.randomEffectBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [S.randomEffectBag[i], S.randomEffectBag[j]] = [S.randomEffectBag[j], S.randomEffectBag[i]];
      }
    }
    const kind = S.randomEffectBag.pop();

    if (kind === 'spinner') {
      S.randomEffect = {
        kind: 'spinner',
        startTime: now,
        warnDuration: 1000,
        duration: 10000,
        angle: 0,
        rotSpeed: 0.92,
        radius: 235,
      };
      eventTimerBadge.textContent = '🌀 ЛАЗЕР-КРУТИЛКА 10.0с';
      eventTimerBadge.classList.remove('hidden');
      Fn.showEventToast('🌀 Лазерная крутилка!', '', '#ff2a85');
      window.SnakeAudio.playLaserCharge();
    } else if (kind === 'arena_pulse') {
      const pickAll = Math.random() < 0.45;
      const sides = ['left', 'right', 'top', 'bottom'];
      const activeSides = pickAll ? sides : [sides[Math.floor(Math.random() * sides.length)]];
      S.randomEffect = {
        kind: 'arena_pulse',
        startTime: now,
        duration: 20000,
        subPhase: 'warn', // 'warn' -> 'shrunk' -> 'restored'
        subStart: now,
        shrinkCells: 2,
        activeSides,
      };
      eventTimerBadge.textContent = '🧱 Сжимание арены 20.0с';
      eventTimerBadge.classList.remove('hidden');
      Fn.showEventToast('🧱 Сжимание арены!', 'Стены сжимаются на 4 секунды!', '#ff3b30');
      window.SnakeAudio.playSpikeWarn();
    } else if (kind === 'fake_apples') {
      // Молния + белый экран + катсцена напёрстков!
      S.flashColor = '#ffffff';
      S.flashAlpha = 1.0;
      S.shakeIntensity = 12;
      window.SnakeAudio.playLightning();
      boardFrame.classList.add('cutscene-active');
      S.inputQueue = [];

      const items = [];
      const usedKeys = new Set([
        ...S.snake.map((s) => `${s.x},${s.y}`),
        ...S.apples.map((a) => `${a.x},${a.y}`),
      ]);

      S.apples.forEach((a, i) => {
        const pairId = i + 1;
        // Оригинал остаётся на своей клетке на карте
        items.push({
          gridX: a.x,
          gridY: a.y,
          x: (a.x + 0.5) * S.cellSize,
          y: (a.y + 0.5) * S.cellSize,
          typeIndex: a.typeIndex,
          isFake: false,
          pairId,
        });

        // Фальшивый двойник появляется рядом на карте (в радиусе 1–3 клеток)
        let fx = a.x;
        let fy = a.y;
        let found = false;
        for (let r = 1; r <= 4 && !found; r++) {
          for (let dy = -r; dy <= r && !found; dy++) {
            for (let dx = -r; dx <= r && !found; dx++) {
              const cx = a.x + dx;
              const cy = a.y + dy;
              if (cx >= 0 && cx < S.cols && cy >= 0 && cy < S.rows && !usedKeys.has(`${cx},${cy}`)) {
                fx = cx;
                fy = cy;
                usedKeys.add(`${cx},${cy}`);
                found = true;
              }
            }
          }
        }
        items.push({
          gridX: fx,
          gridY: fy,
          x: (fx + 0.5) * S.cellSize,
          y: (fy + 0.5) * S.cellSize,
          typeIndex: a.typeIndex,
          isFake: true,
          pairId,
        });
      });

      // Генерируем 7 плавных обменов позициями прямо на карте (включая обмен пар одного цвета)
      const swaps = [];
      for (let s = 0; s < 7; s++) {
        let a = Math.floor(Math.random() * items.length);
        let b = Math.floor(Math.random() * items.length);
        // Чаще меняем местами яблоки одного цвета (оригинал <-> фальшивка)
        if (s % 2 === 0) {
          const pairIdx = Math.floor(Math.random() * S.apples.length);
          a = pairIdx * 2;
          b = pairIdx * 2 + 1;
        } else if (b === a) {
          b = (a + 1) % items.length;
        }
        swaps.push({ a, b, startTime: now + 1000 + s * 360, duration: 320, done: false });
      }

      S.randomEffect = {
        kind: 'fake_apples',
        startTime: now,
        cutsceneDuration: 3700,
        phase: 'cutscene',
        items,
        swaps,
      };
      Fn.showEventToast('🎭 Фальшивые яблоки!', 'Следи за перемешиванием  на карте!', '#ffd60a');
    } else if (kind === 'world_rotate') {
      const angles = [Math.PI / 2, -Math.PI / 2, Math.PI];
      const targetAngle = angles[Math.floor(Math.random() * angles.length)];
      S.randomEffect = {
        kind: 'world_rotate',
        startTime: now,
        warnDuration: 1000,
        duration: 12000,
        targetAngle,
      };
      eventTimerBadge.textContent = '🔄 ПОВОРОТ МИРА';
      eventTimerBadge.classList.remove('hidden');
      Fn.showEventToast('🔄 Поворот мира!', 'Камера переворачивается на 12 секунд!', '#00c7ff');
      window.SnakeAudio.playTimeStopStart();
    } else if (kind === 'fog_sonar') {
      S.randomEffect = {
        kind: 'fog_sonar',
        startTime: now,
        duration: 12000,
        nextPingAt: now + 300,
        pings: [], // { x, y, color, startTime }
      };
      eventTimerBadge.textContent = '🌑 ТУМАН ВОЙНЫ 12.0с';
      eventTimerBadge.classList.remove('hidden');
      Fn.showEventToast('🌑Туман !', 'Следи за импульсациями в темноте!', '#8ceaff');
      window.SnakeAudio.playSonarPing();
    } else if (kind === 'pinball') {
      const balls = [
        {
          x: 70,
          y: 70,
          vx: 220,
          vy: 220,
          trail: [],
        },
        {
          x: CANVAS_W - 70,
          y: CANVAS_H - 70,
          vx: -220,
          vy: -220,
          trail: [],
        },
      ];
      S.randomEffect = {
        kind: 'pinball',
        startTime: now,
        warnDuration: 900,
        duration: 12000,
        balls,
      };
      eventTimerBadge.textContent = '🔮 ПИНБОЛ 12.0с';
      eventTimerBadge.classList.remove('hidden');
      Fn.showEventToast('🔮 Пинбол-рикошет!', 'Уворачивайся от рикошетов!', '#bf5af2');
      window.SnakeAudio.playPinballBounce();
    }
  }

  function updateRandomEffect(now, dt) {
    if (!S.randomEffect || S.state !== 'playing') return;

    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;

    if (S.randomEffect.kind === 'spinner') {
      const elapsed = now - S.randomEffect.startTime;
      if (elapsed < S.randomEffect.warnDuration) {
        eventTimerBadge.textContent = '🌀 ЗАРЯДКА...';
        return;
      }
      const activeElapsed = elapsed - S.randomEffect.warnDuration;
      const rem = Math.max(0, (S.randomEffect.duration - activeElapsed) / 1000);
      eventTimerBadge.textContent = `🌀 КРУТИЛКА ${rem.toFixed(1)}с`;

      S.randomEffect.angle += S.randomEffect.rotSpeed * dt;
      const cx = CANVAS_W / 2;
      const cy = CANVAS_H / 2;

      for (let k = 0; k < 4; k++) {
        const a = S.randomEffect.angle + (k * Math.PI) / 2;
        const bx = cx + Math.cos(a) * S.randomEffect.radius;
        const by = cy + Math.sin(a) * S.randomEffect.radius;
        if (pointToSegmentDist(hx, hy, cx, cy, bx, by) < S.cellSize * 0.68) {
          Fn.damagePlayer(now);
          if (!S.randomEffect || S.state !== 'playing') return;
        }
      }

      if (activeElapsed >= S.randomEffect.duration) {
        S.randomEffect = null;
        eventTimerBadge.classList.add('hidden');
      }
    } else if (S.randomEffect.kind === 'arena_pulse') {
      const totalElapsed = now - S.randomEffect.startTime;
      const rem = Math.max(0, (S.randomEffect.duration - totalElapsed) / 1000);
      eventTimerBadge.textContent = `🧱 АРЕНА ${rem.toFixed(1)}с`;

      const subElapsed = now - S.randomEffect.subStart;
      if (S.randomEffect.subPhase === 'warn' && subElapsed >= 1200) {
        S.randomEffect.subPhase = 'shrunk';
        S.randomEffect.subStart = now;
        S.shakeIntensity = Math.max(S.shakeIntensity, 8);
        window.SnakeAudio.playFloorCollapse();
      } else if (S.randomEffect.subPhase === 'shrunk') {
        const s = S.randomEffect.shrinkCells;
        const hitLeft = S.randomEffect.activeSides.includes('left') && head.x < s;
        const hitRight = S.randomEffect.activeSides.includes('right') && head.x >= S.cols - s;
        const hitTop = S.randomEffect.activeSides.includes('top') && head.y < s;
        const hitBottom = S.randomEffect.activeSides.includes('bottom') && head.y >= S.rows - s;

        if (hitLeft || hitRight || hitTop || hitBottom) {
          Fn.damagePlayer(now);
          if (!S.randomEffect || S.state !== 'playing') return;
          // Выталкиваем голову внутрь безопасной зоны, чтобы не застрять в стене
          if (hitLeft) S.snake[0].x = s;
          if (hitRight) S.snake[0].x = S.cols - s - 1;
          if (hitTop) S.snake[0].y = s;
          if (hitBottom) S.snake[0].y = S.rows - s - 1;
          S.prevSnake[0] = { ...S.snake[0] };
        }

        if (subElapsed >= 4000) {
          S.randomEffect.subPhase = 'restored';
          S.randomEffect.subStart = now;
        }
      } else if (S.randomEffect.subPhase === 'restored' && subElapsed >= 1200) {
        if (totalElapsed >= S.randomEffect.duration) {
          S.randomEffect = null;
          eventTimerBadge.classList.add('hidden');
          return;
        }
        const pickAll = Math.random() < 0.45;
        const sides = ['left', 'right', 'top', 'bottom'];
        S.randomEffect.activeSides = pickAll ? sides : [sides[Math.floor(Math.random() * sides.length)]];
        S.randomEffect.subPhase = 'warn';
        S.randomEffect.subStart = now;
        window.SnakeAudio.playSpikeWarn();
      }

      if (totalElapsed >= S.randomEffect.duration && S.randomEffect.subPhase !== 'shrunk') {
        S.randomEffect = null;
        eventTimerBadge.classList.add('hidden');
      }
    } else if (S.randomEffect.kind === 'fake_apples') {
      const elapsed = now - S.randomEffect.startTime;
      S.randomEffect.swaps.forEach((sw) => {
        if (now >= sw.startTime && !sw.done) {
          const t = clamp((now - sw.startTime) / sw.duration, 0, 1);
          const itemA = S.randomEffect.items[sw.a];
          const itemB = S.randomEffect.items[sw.b];
          if (!sw.originA) {
            sw.originA = { x: itemA.x, y: itemA.y, gx: itemA.gridX, gy: itemA.gridY };
            sw.originB = { x: itemB.x, y: itemB.y, gx: itemB.gridX, gy: itemB.gridY };
            itemA.gridX = sw.originB.gx;
            itemA.gridY = sw.originB.gy;
            itemB.gridX = sw.originA.gx;
            itemB.gridY = sw.originA.gy;
            window.SnakeAudio.playTurn();
          }
          const eased = easeInOutCubic(t);
          itemA.x = lerp(sw.originA.x, sw.originB.x, eased);
          itemA.y = lerp(sw.originA.y, sw.originB.y, eased);
          itemB.x = lerp(sw.originB.x, sw.originA.x, eased);
          itemB.y = lerp(sw.originB.y, sw.originA.y, eased);
          if (t >= 1) {
            sw.done = true;
          }
        }
      });

      if (elapsed >= S.randomEffect.cutsceneDuration) {
        // Конец катсцены: оставляем яблоки ровно в тех клетках карты, где они оказались!
        boardFrame.classList.remove('cutscene-active');
        S.lastTickTime = getGameNow();
        S.apples = S.randomEffect.items.map((item) => ({
          x: item.gridX,
          y: item.gridY,
          typeIndex: item.typeIndex,
          isFake: item.isFake,
          pairId: item.pairId,
          spawnedAt: now,
          teleportAt: now + 18000, // даём время добежать по памяти до телепортации
        }));
        S.randomEffect = null;
      }
    } else if (S.randomEffect.kind === 'world_rotate') {
      const elapsed = now - S.randomEffect.startTime;
      if (elapsed < S.randomEffect.warnDuration) {
        eventTimerBadge.textContent = '🔄 ПОВОРОТ...';
        return;
      }
      const rem = Math.max(0, (S.randomEffect.duration - (elapsed - S.randomEffect.warnDuration)) / 1000);
      eventTimerBadge.textContent = `🔄 ПОВОРОТ ${rem.toFixed(1)}с`;
      if (elapsed >= S.randomEffect.warnDuration + S.randomEffect.duration) {
        S.randomEffect = null;
        eventTimerBadge.classList.add('hidden');
      }
    } else if (S.randomEffect.kind === 'fog_sonar') {
      const elapsed = now - S.randomEffect.startTime;
      const rem = Math.max(0, (S.randomEffect.duration - elapsed) / 1000);
      eventTimerBadge.textContent = `🌑 ТУМАН ${rem.toFixed(1)}с`;

      if (now >= S.randomEffect.nextPingAt) {
        S.randomEffect.nextPingAt = now + 1350;
        S.apples.forEach((a) => {
          S.randomEffect.pings.push({
            x: (a.x + 0.5) * S.cellSize,
            y: (a.y + 0.5) * S.cellSize,
            color: APPLE_TYPES[a.typeIndex].body,
            startTime: now,
          });
        });
        window.SnakeAudio.playSonarPing();
      }
      S.randomEffect.pings = S.randomEffect.pings.filter((p) => now - p.startTime < 900);

      if (elapsed >= S.randomEffect.duration) {
        S.randomEffect = null;
        eventTimerBadge.classList.add('hidden');
      }
    } else if (S.randomEffect.kind === 'pinball') {
      const elapsed = now - S.randomEffect.startTime;
      if (elapsed < S.randomEffect.warnDuration) {
        eventTimerBadge.textContent = '🔮 ЗАПУСК...';
        return;
      }
      const activeElapsed = elapsed - S.randomEffect.warnDuration;
      const rem = Math.max(0, (S.randomEffect.duration - activeElapsed) / 1000);
      eventTimerBadge.textContent = `🔮 ПИНБОЛ ${rem.toFixed(1)}с`;

      const margin = 12;
      S.randomEffect.balls.forEach((b) => {
        b.trail.push({ x: b.x, y: b.y, until: now + 220 });
        b.trail = b.trail.filter((t) => t.until > now);

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        let bounced = false;
        if (b.x <= margin) {
          b.x = margin;
          b.vx = Math.abs(b.vx);
          bounced = true;
        } else if (b.x >= CANVAS_W - margin) {
          b.x = CANVAS_W - margin;
          b.vx = -Math.abs(b.vx);
          bounced = true;
        }
        if (b.y <= margin) {
          b.y = margin;
          b.vy = Math.abs(b.vy);
          bounced = true;
        } else if (b.y >= CANVAS_H - margin) {
          b.y = CANVAS_H - margin;
          b.vy = -Math.abs(b.vy);
          bounced = true;
        }
        if (bounced) {
          const spd = Math.hypot(b.vx, b.vy);
          if (spd < 360) {
            b.vx *= 1.04;
            b.vy *= 1.04;
          }
          Fn.spawnParticles(b.x, b.y, '#bf5af2', 5, 80, 2.5);
          window.SnakeAudio.playPinballBounce();
        }

        if (Math.hypot(hx - b.x, hy - b.y) < S.cellSize * 0.72) {
          Fn.damagePlayer(now, 1, { parryable: true });
          if (!S.randomEffect || S.state !== 'playing') return;
        }
      });

      if (activeElapsed >= S.randomEffect.duration) {
        S.randomEffect = null;
        eventTimerBadge.classList.add('hidden');
      }
    }
  }

  Object.assign(Fn, { computeMinesweeperNumbers, startRedEvent, startTetrisEvent, updateTetrisEvent, startPaintEvent, erasePaintAt, updatePaintEvent, startMinesweeperEvent, explodeSingleBomb, updateMinesweeper, startGoldEvent, spawnSingleDeathNoteFeather, spawnShinigamiEyes, isPointInShinigamiEye, startDeathNoteEvent, updateDeathNote, startTimeStopEvent, spawnTimeStopKnife, updateTimeStop, startDisasterEvent, spawnMeteor, spawnNextLaser, pickRandomCells, updateDisaster, isCellInCollapsedHalf, startGreenCataclysm, spawnMinecraftGoldenApple, updateGreenCataclysm, startSansEvent, spawnGasterBlaster, spawnBoneWave, updateSansEvent, startBlueReferenceEvent, startMinosEvent, setupMinosDash, startNextMinosAttack, updateMinosEvent, startEyeEvent, updateEyeEvent, updateTwinsBadge, startTwinsEvent, updateTwinsEvent, checkRandomEffectTrigger, startRandomEffect, updateRandomEffect });
})(window.SnakeApp);

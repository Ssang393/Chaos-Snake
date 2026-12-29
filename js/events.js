((App) => {
  'use strict';
  const { C, DOM, S, U, Fn, Bake } = App;
  const { CANVAS_W, CANVAS_H, APPLE_TYPES } = C;
  const { eventTimerBadge, boardFrame } = DOM;
  const { getDifficulty, clamp, pointToSegmentDist, lerp, easeInOutCubic, easeOutCubic, getGameNow, isPhantomPotionActive } = U;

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
      S.redAttackBag = ['minesweeper', 'tetris', 'paint', 'glitch', 'worm', 'captcha'];
      for (let i = S.redAttackBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [S.redAttackBag[i], S.redAttackBag[j]] = [S.redAttackBag[j], S.redAttackBag[i]];
      }
    }
    const kind = S.redAttackBag.pop();
    if (kind === 'minesweeper') startMinesweeperEvent(now, hard3x);
    else if (kind === 'tetris') startTetrisEvent(now, hard3x);
    else if (kind === 'paint') startPaintEvent(now, hard3x);
    else if (kind === 'glitch') startGlitchEvent(now, hard3x);
    else if (kind === 'worm') startWormEvent(now, hard3x);
    else startCaptchaEvent(now, hard3x);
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

  function spawnGlitchWave(g, now) {
    const head = S.snake[0];
    const diff = getDifficulty();
    const shapes = [
      [[0, 0], [1, 0], [0, 1], [1, 1]],
      [[0, 0], [1, 0], [2, 0], [0, 1]],
      [[0, 0], [0, 1], [1, 1], [1, 2]],
      [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
    ];
    const cells = [];
    const seen = new Set();
    const palette = ['#ff0044', '#00ffaa', '#38bdf8', '#facc15', '#e879f9'];

    for (let c = 0; c < g.clustersPerWave; c++) {
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      const bx = 1 + Math.floor(Math.random() * Math.max(1, S.cols - 4));
      const by = 1 + Math.floor(Math.random() * Math.max(1, S.rows - 4));
      const clusterOk = shape.every(([dx, dy]) => {
        const cx = bx + dx;
        const cy = by + dy;
        if (cx < 0 || cx >= S.cols || cy < 0 || cy >= S.rows) return false;
        if (head && Math.abs(cx - head.x) + Math.abs(cy - head.y) <= 2) return false;
        return true;
      });
      if (!clusterOk) continue;
      shape.forEach(([dx, dy]) => {
        const cx = bx + dx;
        const cy = by + dy;
        const k = `${cx},${cy}`;
        if (!seen.has(k)) {
          seen.add(k);
          cells.push({
            x: cx,
            y: cy,
            color: palette[Math.floor(Math.random() * palette.length)],
            seed: Math.random() * 100,
          });
        }
      });
    }

    g.cells = cells;
    g.solidSet = new Set();
    g.phase = 'warn';
    g.phaseAt = now;
    g.warnMs = g.isHell ? 720 : g.isPain ? 820 : Math.max(680, Math.round(1050 / diff.attackSpeedMult));
    g.solidMs = g.hard3x ? 2800 : 2350;
    if (window.SnakeAudio.playGlitchWarn) window.SnakeAudio.playGlitchWarn();
  }

  function startGlitchEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('red_apple');
    const diffId = S.settings.difficulty;
    const isPain = diffId === 'pain';
    const isHell = diffId === 'hell';
    const baseClusters =
      diffId === 'ultra_easy'
        ? 3
        : diffId === 'easy'
        ? 4
        : diffId === 'normal'
        ? 5
        : diffId === 'hard'
        ? 6
        : isPain
        ? 8
        : 10;

    const g = {
      startTime: now,
      wave: 0,
      totalWaves: isHell || isPain || diffId === 'hard' || hard3x ? 4 : 3,
      clustersPerWave: hard3x ? Math.round(baseClusters * 1.4) : baseClusters,
      isPain,
      isHell,
      hard3x,
      phase: 'warn',
      phaseAt: now,
      cells: [],
      solidSet: new Set(),
    };
    S.glitchEvent = g;
    spawnGlitchWave(g, now);
    Fn.showEventToast(
      hard3x ? '👾 3× БИТЫЕ ПИКСЕЛИ' : '👾 БИТЫЕ ПИКСЕЛИ',
      'Мигающие клетки скоро станут стенами!',
      '#ff3b30'
    );
    eventTimerBadge.textContent = `👾 ПИКСЕЛИ 1/${g.totalWaves}`;
    eventTimerBadge.classList.remove('hidden');
  }

  function updateGlitchEvent(now) {
    const g = S.glitchEvent;
    if (!g || S.state !== 'playing') return;

    const head = S.snake[0];
    const cs = S.cellSize;

    if (g.phase === 'warn') {
      const rem = Math.max(0, (g.warnMs - (now - g.phaseAt)) / 1000);
      eventTimerBadge.textContent = `👾 ПИКСЕЛИ ${g.wave + 1}/${g.totalWaves} · ${rem.toFixed(1)}с`;
      if (now - g.phaseAt >= g.warnMs) {
        g.phase = 'solid';
        g.phaseAt = now;
        g.solidSet = new Set(g.cells.map((c) => `${c.x},${c.y}`));
        if (window.SnakeAudio.playGlitchLock) window.SnakeAudio.playGlitchLock();
        S.shakeIntensity = Math.max(S.shakeIntensity, 4.5);
      }
      return;
    }

    if (g.phase === 'solid') {
      if (head && Fn.isInMain && Fn.isInMain(head.x, head.y)) {
        const hKey = `${head.x},${head.y}`;
        if (g.solidSet.has(hKey)) {
          g.solidSet.delete(hKey);
          g.cells = g.cells.filter((c) => c.x !== head.x || c.y !== head.y);
          Fn.spawnParticles((head.x + 0.5) * cs, (head.y + 0.5) * cs, '#ff0044', 12, 150, 3.2);
          Fn.damagePlayer(now, 1);
          if (!S.glitchEvent || S.state !== 'playing') return;
        }
      }

      const rem = Math.max(0, (g.solidMs - (now - g.phaseAt)) / 1000);
      eventTimerBadge.textContent = `👾 СТЕНЫ ${g.wave + 1}/${g.totalWaves} · ${rem.toFixed(1)}с`;
      if (now - g.phaseAt >= g.solidMs) {
        g.wave++;
        if (g.wave >= g.totalWaves) {
          if (Fn.grantEddi) Fn.grantEddi(g.isHell ? 320 : g.isPain ? 280 : 230);
          if (Fn.triggerHealAction) Fn.triggerHealAction('dodge', now);
          S.glitchEvent = null;
          eventTimerBadge.classList.add('hidden');
        } else {
          spawnGlitchWave(g, now);
        }
      }
    }
  }

  function startWormEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('red_apple');
    const diffId = S.settings.difficulty;
    const isPain = diffId === 'pain';
    const isHell = diffId === 'hell';
    const head = S.snake[0];

    // Ставим червя-вируса в угол, наиболее удалённый от игрока
    const spawnLeft = !head || head.x >= S.cols / 2;
    const spawnTop = !head || head.y >= S.rows / 2;
    const wx = spawnLeft ? 2 : S.cols - 3;
    const wy = spawnTop ? 2 : S.rows - 3;
    const dir = { x: spawnLeft ? 1 : -1, y: 0 };

    const length =
      (isHell ? 11 : isPain ? 9 : diffId === 'hard' ? 8 : diffId === 'normal' || diffId === 'easy' ? 7 : 6) + (hard3x ? 2 : 0);
    const segs = [];
    for (let i = 0; i < length; i++) {
      segs.push({ x: clamp(wx - dir.x * i, 0, S.cols - 1), y: wy });
    }
    const stepMs =
      diffId === 'ultra_easy'
        ? 235
        : diffId === 'easy'
        ? 210
        : diffId === 'normal'
        ? 180
        : diffId === 'hard'
        ? 152
        : isPain
        ? 130
        : 112;

    S.wormEvent = {
      startTime: now,
      duration: hard3x ? 17000 : 15000,
      isPain,
      isHell,
      hard3x,
      segs,
      prevSegs: segs.map((s) => ({ ...s })),
      dir,
      stepMs: hard3x ? Math.round(stepMs * 0.9) : stepMs,
      lastStepAt: now,
      stunUntil: 0,
      hitCdUntil: 0,
      bsodUntil: 0,
      bsodTriggered: false,
      turnsSinceChange: 0,
      lagFreezeUntil: 0,
      doubleStepNext: false,
      ghosts: [],
    };

    Fn.showEventToast(
      hard3x ? '🐛 3× ЧЕРВЬ-ВИРУС (BSOD)' : '🐛 ЧЕРВЬ-ВИРУС (BSOD)',
      'Не дай вирусу коснуться тебя!',
      '#ff3b30'
    );
    eventTimerBadge.textContent = `🐛 ВИРУС ${((hard3x ? 17000 : 15000) / 1000).toFixed(1)}с`;
    eventTimerBadge.classList.remove('hidden');
    if (window.SnakeAudio.playGlitchWarn) window.SnakeAudio.playGlitchWarn();
  }

  function updateWormEvent(now) {
    const w = S.wormEvent;
    if (!w || S.state !== 'playing') return;

    const elapsed = now - w.startTime;
    const rem = Math.max(0, (w.duration - elapsed) / 1000);
    eventTimerBadge.textContent = `🐛 ВИРУС ${rem.toFixed(1)}с`;

    if (elapsed >= w.duration && now >= w.bsodUntil) {
      if (!w.bsodTriggered && Fn.triggerHealAction) Fn.triggerHealAction('dodge', now);
      if (Fn.grantEddi) Fn.grantEddi(w.isHell ? 340 : w.isPain ? 290 : 240);
      S.wormEvent = null;
      eventTimerBadge.classList.add('hidden');
      return;
    }

    const head = S.snake[0];
    const cs = S.cellSize;
    const inMain = head && Fn.isInMain && Fn.isInMain(head.x, head.y);

    // Очищаем старые глитч-фантомы червя
    if (w.ghosts && w.ghosts.length > 0) {
      w.ghosts = w.ghosts.filter((gh) => gh.until > now);
    }

    // Движение медленного ЛАГАННОГО червя (зависает, дёргается, делает рывки-телепорты)
    if (now >= w.stunUntil && now >= w.bsodUntil && now >= (w.lagFreezeUntil || 0) && now - w.lastStepAt >= w.stepMs) {
      w.lastStepAt = now;
      w.prevSegs = w.segs.map((s) => ({ ...s }));

      // С вероятностью 28% червь «подвисает» и на следующем кадре делает лаг-скачок на 2 клетки!
      if (!w.doubleStepNext && Math.random() < 0.28) {
        w.lagFreezeUntil = now + 145 + Math.random() * 95;
        w.doubleStepNext = true;
        if (w.ghosts) {
          w.ghosts.push({
            segs: w.segs.map((s) => ({ ...s })),
            dx: (Math.random() - 0.5) * 10,
            dy: (Math.random() - 0.5) * 4,
            until: now + 240,
          });
        }
        if (window.SnakeAudio.playWormMove) window.SnakeAudio.playWormMove(true);
      } else {
        const stepsToTake = w.doubleStepNext ? 2 : 1;
        if (w.doubleStepNext && w.ghosts) {
          w.ghosts.push({
            segs: w.segs.map((s) => ({ ...s })),
            dx: (Math.random() - 0.5) * 12,
            dy: (Math.random() - 0.5) * 5,
            until: now + 260,
          });
        }
        w.doubleStepNext = false;

        for (let st = 0; st < stepsToTake; st++) {
          const wh = w.segs[0];
          const dirs = [
            { x: 1, y: 0 },
            { x: -1, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: -1 },
          ];
          const valid = dirs.filter((d) => {
            if (d.x === -w.dir.x && d.y === -w.dir.y) return false;
            const nx = wh.x + d.x;
            const ny = wh.y + d.y;
            return nx >= 0 && nx < S.cols && ny >= 0 && ny < S.rows;
          });

          let chosen = w.dir;
          const straightOk = valid.some((d) => d.x === w.dir.x && d.y === w.dir.y);
          w.turnsSinceChange++;

          if (!straightOk || (w.turnsSinceChange >= 2 && Math.random() < 0.65)) {
            w.turnsSinceChange = 0;
            if (valid.length > 0) {
              if (head && Math.random() < 0.82) {
                valid.sort((a, b) => {
                  const da = Math.hypot(wh.x + a.x - head.x, wh.y + a.y - head.y);
                  const db = Math.hypot(wh.x + b.x - head.x, wh.y + b.y - head.y);
                  return da - db;
                });
                chosen = valid[0];
              } else {
                chosen = valid[Math.floor(Math.random() * valid.length)];
              }
            }
          }
          w.dir = chosen;
          const nextWh = {
            x: clamp(wh.x + w.dir.x, 0, S.cols - 1),
            y: clamp(wh.y + w.dir.y, 0, S.rows - 1),
          };
          w.segs.unshift(nextWh);
          w.segs.pop();
        }
        if (Math.random() < 0.45 && window.SnakeAudio.playWormMove) window.SnakeAudio.playWormMove(stepsToTake > 1);
      }
    }

    // Проверка касания змейки и червя -> BSOD + -1 сердце!
    if (inMain && now >= w.hitCdUntil && now >= w.stunUntil) {
      const touched = w.segs.some((s) => s.x === head.x && s.y === head.y);
      if (touched) {
        w.hitCdUntil = now + 1800;
        const prevH = S.hearts;
        const prevGH = S.goldenHearts;
        const prevGS = S.goldenShield;
        Fn.damagePlayer(now, 1, { parryable: true });
        if (!S.wormEvent || S.state !== 'playing') return;

        if (S.hearts < prevH || S.goldenHearts < prevGH || S.goldenShield !== prevGS) {
          // Настоящее попадание: вылезает BSOD на 850 мс!
          w.bsodUntil = now + 850;
          w.bsodTriggered = true;
          if (window.SnakeAudio.playBsodError) window.SnakeAudio.playBsodError();
          S.shakeIntensity = Math.max(S.shakeIntensity, 12);
          Fn.showEventToast('🟦 BSOD // CRITICAL_WORM', 'Вирус вызвал синий экран! -1 сердце!', '#38bdf8');
        } else {
          // Парировано или проигнорировано (Feedbacker / Невидимость) -> оглушаем червя
          w.stunUntil = now + 1600;
          Fn.spawnParticles((head.x + 0.5) * cs, (head.y + 0.5) * cs, '#38bdf8', 12, 160, 3);
        }
      }
    }
  }

  function buildCaptchaWave(c, now) {
    const use4x4 =
      c.isHell ||
      (c.isPain && c.wave >= 1) ||
      (c.hard3x && c.wave >= 1);
    const gridN = use4x4 ? 4 : 3;

    const colRanges = use4x4
      ? [
          [0, 7],
          [8, 16],
          [17, 25],
          [26, 33],
        ]
      : [
          [0, 10],
          [11, 22],
          [23, 33],
        ];
    const rowRanges = use4x4
      ? [
          [3, 9],
          [10, 16],
          [17, 22],
          [23, 29],
        ]
      : [
          [3, 11],
          [12, 20],
          [21, 29],
        ];

    const head = S.snake[0];
    const tiles = [];
    const candidateIndices = [];
    for (let gy = 0; gy < gridN; gy++) {
      for (let gx = 0; gx < gridN; gx++) {
        const idx = gy * gridN + gx;
        const [x0, x1] = colRanges[gx];
        const [y0, y1] = rowRanges[gy];
        const headInside = head && head.x >= x0 && head.x <= x1 && head.y >= y0 && head.y <= y1;
        if (!headInside) candidateIndices.push(idx);
        tiles.push({
          idx,
          gx,
          gy,
          x0,
          x1,
          y0,
          y1,
          isTarget: false,
          checked: false,
          checkedAt: 0,
          motoStyle: (idx + Math.floor(Math.random() * 4)) % 4,
          motoFlip: Math.random() < 0.5 ? -1 : 1,
          decoyType: ['car', 'tree', 'sign', 'hydrant', 'lamp', 'busstop'][(idx + Math.floor(Math.random() * 6)) % 6],
          seed: Math.random() * 1000,
        });
      }
    }

    // Перемешиваем кандидатов и выбираем нужное количество мотоциклов
    for (let i = candidateIndices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidateIndices[i], candidateIndices[j]] = [candidateIndices[j], candidateIndices[i]];
    }

    const baseTargets = use4x4
      ? c.isHell
        ? 6 + (c.wave > 0 ? 1 : 0)
        : 6
      : c.diffId === 'ultra_easy' || c.diffId === 'easy'
      ? 3
      : c.diffId === 'normal'
      ? 4
      : c.diffId === 'hard'
      ? 4 + (c.wave > 0 ? 1 : 0)
      : 5;
    const targetCount = clamp(baseTargets + (c.hard3x ? 1 : 0), 2, candidateIndices.length);
    for (let i = 0; i < targetCount; i++) {
      tiles[candidateIndices[i]].isTarget = true;
    }

    // Перемешиваем реальные фотографии мотоциклов и обычных улиц без повторов
    const shuffleIdx = (len) => {
      const arr = Array.from({ length: len }, (_, k) => k);
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };
    const motoOrder = shuffleIdx((C.SPRITES && C.SPRITES.captchaMotos ? C.SPRITES.captchaMotos.length : 10) || 10);
    const decoyOrder = shuffleIdx((C.SPRITES && C.SPRITES.captchaDecoys ? C.SPRITES.captchaDecoys.length : 12) || 12);
    let mCursor = 0;
    let dCursor = 0;
    tiles.forEach((t) => {
      if (t.isTarget) {
        t.photoIdx = motoOrder[mCursor % motoOrder.length];
        mCursor++;
      } else {
        t.photoIdx = decoyOrder[dCursor % decoyOrder.length];
        dCursor++;
      }
    });

    const baseDuration =
      c.diffId === 'ultra_easy'
        ? 11000
        : c.diffId === 'easy'
        ? 9500
        : c.diffId === 'normal'
        ? 8200
        : c.diffId === 'hard'
        ? 7600
        : c.isPain
        ? use4x4
          ? 8500
          : 7300
        : 7600;

    c.gridN = gridN;
    c.tiles = tiles;
    c.totalTargets = targetCount;
    c.checkedCount = 0;
    c.phase = 'active';
    c.waveStartAt = now;
    c.phaseAt = now;
    c.durationMs = c.hard3x ? Math.round(baseDuration * 0.88) : baseDuration;
  }

  function startCaptchaEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('red_apple');
    const diffId = S.settings.difficulty;
    const isPain = diffId === 'pain';
    const isHell = diffId === 'hell';
    const totalWaves = isHell || isPain || diffId === 'hard' || hard3x ? 2 : 1;

    const c = {
      diffId,
      isPain,
      isHell,
      hard3x,
      wave: 0,
      totalWaves,
      gridN: 3,
      tiles: [],
      totalTargets: 0,
      checkedCount: 0,
      phase: 'active',
      waveStartAt: now,
      phaseAt: now,
      durationMs: 8000,
    };
    buildCaptchaWave(c, now);
    S.captchaEvent = c;

    if (window.SnakeAudio.playCaptchaClick) window.SnakeAudio.playCaptchaClick();
    Fn.showEventToast(
      hard3x ? '🤖 3× GOOGLE КАПЧА' : '🤖 GOOGLE КАПЧА',
      `Отметь все МОТОЦИКЛЫ (${c.totalTargets}) за ${(c.durationMs / 1000).toFixed(1)}с!`,
      '#1a73e8'
    );
    eventTimerBadge.textContent = `🤖 КАПЧА 0/${c.totalTargets} · ${(c.durationMs / 1000).toFixed(1)}с`;
    eventTimerBadge.classList.remove('hidden');
  }

  function updateCaptchaEvent(now) {
    const c = S.captchaEvent;
    if (!c || S.state !== 'playing') return;

    const cs = S.cellSize;
    if (c.phase === 'wave_done') {
      if (now - c.phaseAt >= 450) {
        c.wave++;
        buildCaptchaWave(c, now);
        if (window.SnakeAudio.playCaptchaClick) window.SnakeAudio.playCaptchaClick();
        Fn.showEventToast(
          `🤖 РАУНД ${c.wave + 1}/${c.totalWaves}`,
          `Снова выбери все МОТОЦИКЛЫ (${c.totalTargets})!`,
          '#1a73e8'
        );
      }
      return;
    }

    if (c.phase === 'verified') {
      if (now - c.phaseAt >= 620) {
        if (Fn.grantEddi) Fn.grantEddi(c.isHell ? 360 : c.isPain ? 300 : 240);
        if (Fn.triggerHealAction) Fn.triggerHealAction('dodge', now);
        S.captchaEvent = null;
        eventTimerBadge.classList.add('hidden');
      }
      return;
    }

    if (c.phase === 'fail') {
      if (now - c.phaseAt >= 850) {
        S.captchaEvent = null;
        eventTimerBadge.classList.add('hidden');
      }
      return;
    }

    // phase === 'active'
    const head = S.snake[0];
    if (head && Fn.isInMain && Fn.isInMain(head.x, head.y)) {
      for (let i = 0; i < c.tiles.length; i++) {
        const t = c.tiles[i];
        if (
          !t.checked &&
          t.isTarget &&
          head.x >= t.x0 &&
          head.x <= t.x1 &&
          head.y >= t.y0 &&
          head.y <= t.y1
        ) {
          t.checked = true;
          t.checkedAt = now;
          c.checkedCount++;
          if (window.SnakeAudio.playCaptchaClick) window.SnakeAudio.playCaptchaClick();
          const tcx = ((t.x0 + t.x1 + 1) * 0.5) * cs;
          const tcy = ((t.y0 + t.y1 + 1) * 0.5) * cs;
          Fn.spawnRing(tcx, tcy, '#1a73e8', cs * 2.5);
          Fn.spawnParticles((head.x + 0.5) * cs, (head.y + 0.5) * cs, '#1a73e8', 10, 140, 3);
          break;
        }
      }
    }

    if (c.checkedCount >= c.totalTargets) {
      c.phaseAt = now;
      if (c.wave + 1 < c.totalWaves) {
        c.phase = 'wave_done';
        if (window.SnakeAudio.playCaptchaSuccess) window.SnakeAudio.playCaptchaSuccess();
        eventTimerBadge.textContent = `🤖 РАУНД ${c.wave + 1} ПРОЙДЕН ✓`;
      } else {
        c.phase = 'verified';
        if (window.SnakeAudio.playCaptchaSuccess) window.SnakeAudio.playCaptchaSuccess();
        Fn.showEventToast('✓ Я НЕ РОБОТ', 'Google reCAPTCHA пройдена!', '#22c55e');
        eventTimerBadge.textContent = '✓ Я НЕ РОБОТ';
      }
      return;
    }

    const rem = Math.max(0, (c.durationMs - (now - c.waveStartAt)) / 1000);
    eventTimerBadge.textContent = `🤖 КАПЧА ${c.checkedCount}/${c.totalTargets} · ${rem.toFixed(1)}с`;

    if (now - c.waveStartAt >= c.durationMs) {
      c.phase = 'fail';
      c.phaseAt = now;
      if (window.SnakeAudio.playCaptchaFail) window.SnakeAudio.playCaptchaFail();
      S.shakeIntensity = Math.max(S.shakeIntensity, 10);
      Fn.showEventToast('🤖 ПРОВЕРКА ПРОВАЛЕНА', 'Вы не успели отметить мотоциклы! -1 ❤️', '#ef4444');
      eventTimerBadge.textContent = '✕ РОБОТ ОБНАРУЖЕН';
      Fn.damagePlayer(now, 1);
      if (!S.captchaEvent || S.state !== 'playing') return;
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

  function startGoldEvent(now, hard3x = false, worldNow = null) {
    const wNow = worldNow !== null ? worldNow : now;
    if (S.goldAttackBag.length === 0) {
      S.goldAttackBag = ['timestop', 'deathnote', 'shadow_clone', 'sniper', 'midas'];
      for (let i = S.goldAttackBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [S.goldAttackBag[i], S.goldAttackBag[j]] = [S.goldAttackBag[j], S.goldAttackBag[i]];
      }
    }
    const kind = S.goldAttackBag.pop();
    if (kind === 'timestop') startTimeStopEvent(now, hard3x);
    else if (kind === 'deathnote') startDeathNoteEvent(wNow, hard3x);
    else if (kind === 'shadow_clone') startShadowCloneEvent(wNow, hard3x);
    else if (kind === 'sniper') startSniperEvent(wNow, hard3x);
    else startMidasEvent(wNow, hard3x);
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
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;
    const aim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'random') : { x: hx, y: hy, hidden: false };
    const targetX = aim.hidden ? aim.x : aim.x + (Math.random() - 0.5) * 140;
    const targetY = aim.hidden ? aim.y : aim.y + (Math.random() - 0.5) * 140;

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

  function startShadowCloneEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('gold_apple');
    const diffId = S.settings.difficulty;
    const isPain = diffId === 'pain';
    const isHell = diffId === 'hell';
    const offsetMap = {
      ultra_easy: -3,
      easy: -1,
      normal: 0,
      hard: 1,
      pain: 3,
      hell: 5,
    };
    const lenOffset = (offsetMap[diffId] ?? 0) + (hard3x ? 2 : 0);
    const delayMs =
      diffId === 'ultra_easy'
        ? 1850
        : diffId === 'easy'
        ? 1650
        : diffId === 'normal'
        ? 1500
        : diffId === 'hard'
        ? 1400
        : isPain
        ? 1250
        : 1120;

    const head = S.snake[0] || { x: Math.floor(S.cols / 2), y: Math.floor(S.rows / 2) };
    const startHead = { x: head.x, y: head.y, t: now, dir: { ...S.dir } };

    S.shadowCloneEvent = {
      startTime: now,
      duration: hard3x ? 14500 : 12500,
      delayMs,
      delayUntil: now + delayMs,
      lenOffset,
      isPain,
      isHell,
      hard3x,
      origin: { x: head.x, y: head.y },
      recordedPath: [startHead],
      lastHeadKey: `${head.x},${head.y}`,
      cursor: 0,
      cloneHistory: [{ x: head.x, y: head.y, dir: { ...S.dir } }],
      segs: [{ x: head.x, y: head.y }],
      prevSegs: [{ x: head.x, y: head.y }],
      cloneDir: { ...S.dir },
      lastStepAt: now,
      stepDurMs: Math.max(45, S.tickMs),
      emerged: false,
      hitCdUntil: 0,
      smoke: [],
      lastSmokeAt: now,
    };

    if (window.SnakeAudio.playShadowEmerge) window.SnakeAudio.playShadowEmerge();
    Fn.showEventToast(
      hard3x ? '👤 3× ТЕНЕВОЙ КЛОН' : '👤 ТЕНЕВОЙ КЛОН',
      'Тёмный двойник повторяет твой маршрут — не врезайся в него!',
      '#64748b'
    );
    eventTimerBadge.textContent = `👤 ТЕНЬ · ${(delayMs / 1000).toFixed(1)}с`;
    eventTimerBadge.classList.remove('hidden');
  }

  function updateShadowCloneEvent(now, dt) {
    const w = S.shadowCloneEvent;
    if (!w || S.state !== 'playing') return;

    const elapsed = now - w.startTime;
    const rem = Math.max(0, (w.duration - elapsed) / 1000);
    const cs = S.cellSize;
    const head = S.snake[0];

    // Записываем маршрут головы игрока
    if (head && Fn.isInMain && Fn.isInMain(head.x, head.y)) {
      const hKey = `${head.x},${head.y}`;
      if (hKey !== w.lastHeadKey) {
        w.lastHeadKey = hKey;
        w.recordedPath.push({ x: head.x, y: head.y, t: now, dir: { ...S.dir } });
      }
    }

    // Обновляем тёмный дым вокруг теневого клона
    w.smoke = w.smoke.filter((p) => now - p.born < p.life);
    for (let i = 0; i < w.smoke.length; i++) {
      const p = w.smoke[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    if (now < w.delayUntil) {
      const waitRem = Math.max(0, (w.delayUntil - now) / 1000);
      eventTimerBadge.textContent = `👤 ТЕНЬ · выход ${waitRem.toFixed(1)}с`;
      if (now - w.lastSmokeAt >= 90) {
        w.lastSmokeAt = now;
        const ox = (w.origin.x + 0.5 + (Math.random() - 0.5) * 0.8) * cs;
        const oy = (w.origin.y + 0.5 + (Math.random() - 0.5) * 0.8) * cs;
        w.smoke.push({
          x: ox,
          y: oy,
          vx: (Math.random() - 0.5) * 18,
          vy: -12 - Math.random() * 18,
          r: 3 + Math.random() * 3.5,
          born: now,
          life: 520,
        });
      }
      return;
    }

    if (!w.emerged) {
      w.emerged = true;
      w.lastStepAt = now;
      if (window.SnakeAudio.playShadowEmerge) window.SnakeAudio.playShadowEmerge();
      Fn.spawnRing((w.origin.x + 0.5) * cs, (w.origin.y + 0.5) * cs, '#475569', cs * 2.8);
    }

    eventTimerBadge.textContent = `👤 ТЕНЬ ${w.segs.length} сегм. · ${rem.toFixed(1)}с`;

    // Воспроизводим записанный маршрут с задержкой w.delayMs
    const targetPlayTime = now - w.delayMs;
    while (
      w.cursor + 1 < w.recordedPath.length &&
      w.recordedPath[w.cursor + 1].t <= targetPlayTime
    ) {
      w.cursor++;
      const pt = w.recordedPath[w.cursor];
      w.prevSegs = w.segs.map((s) => ({ ...s }));
      w.cloneHistory.unshift({ x: pt.x, y: pt.y, dir: pt.dir });
      if (w.cloneHistory.length > 160) w.cloneHistory.length = 160;
      w.cloneDir = pt.dir || w.cloneDir;

      const prevPt = w.recordedPath[w.cursor - 1];
      w.stepDurMs = clamp(pt.t - (prevPt ? prevPt.t : pt.t - S.tickMs), 35, 220);
      w.lastStepAt = now;
    }

    // Длина клона пропорциональна текущей длине змейки +- сложность
    const targetLen = Math.max(3, S.snake.length + w.lenOffset);
    const nextSegs = [];
    for (let i = 0; i < targetLen; i++) {
      const src = w.cloneHistory[Math.min(i, w.cloneHistory.length - 1)];
      nextSegs.push({ x: src.x, y: src.y });
    }
    w.segs = nextSegs;
    while (w.prevSegs.length < w.segs.length) {
      w.prevSegs.push({ ...w.segs[Math.min(w.prevSegs.length, w.segs.length - 1)] });
    }
    if (w.prevSegs.length > w.segs.length) w.prevSegs.length = w.segs.length;

    // Небольшой эффект тёмного дыма от тела клона
    if (now - w.lastSmokeAt >= 68 && w.segs.length > 0) {
      w.lastSmokeAt = now;
      const seg = w.segs[Math.floor(Math.random() * w.segs.length)];
      w.smoke.push({
        x: (seg.x + 0.5 + (Math.random() - 0.5) * 0.6) * cs,
        y: (seg.y + 0.5 + (Math.random() - 0.5) * 0.6) * cs,
        vx: (Math.random() - 0.5) * 16,
        vy: -10 - Math.random() * 18,
        r: 2.8 + Math.random() * 3.4,
        born: now,
        life: 520,
      });
    }

    // Столкновение головы игрока с теневым клоном
    if (head && Fn.isInMain && Fn.isInMain(head.x, head.y) && now >= w.hitCdUntil) {
      const hit = w.segs.some((s) => s.x === head.x && s.y === head.y);
      if (hit) {
        w.hitCdUntil = now + 900;
        Fn.spawnParticles((head.x + 0.5) * cs, (head.y + 0.5) * cs, '#334155', 14, 150, 3.4);
        Fn.spawnParticles((head.x + 0.5) * cs, (head.y + 0.5) * cs, '#0f172a', 10, 120, 3.0);
        Fn.damagePlayer(now, 1, { parryable: true });
        if (!S.shadowCloneEvent || S.state !== 'playing') return;
      }
    }

    if (elapsed >= w.duration) {
      if (Fn.grantEddi) Fn.grantEddi(w.isHell ? 360 : w.isPain ? 300 : 250);
      if (Fn.triggerHealAction) Fn.triggerHealAction('dodge', now);
      S.shadowCloneEvent = null;
      eventTimerBadge.classList.add('hidden');
    }
  }

  function pickSniperAmmo(s) {
    if (!s.specialAmmo) return 'standard';
    const pool = ['explosive', 'ricochet', 'cluster', 'railgun'];
    const choice = pool[s.shotsFired % pool.length];
    return choice;
  }

  function getSniperAimTarget(s, cs, hx, hy) {
    if (Fn.getAimTargetPx && Fn.isTargetHidden && Fn.isTargetHidden()) {
      const decoy = Fn.getAimTargetPx(hx, hy, 'sniper', { xMin: cs, xMax: CANVAS_W - cs, yMin: cs, yMax: CANVAS_H - cs });
      return { x: decoy.x, y: decoy.y };
    }
    // Предугадываем будущую траекторию пропорционально скорости игрока и сложности
    const speedRatio = clamp(85 / Math.max(40, S.tickMs), 0.75, 1.45);
    const leadPx = s.leadCells * cs * speedRatio;
    const rawX = hx + S.dir.x * leadPx;
    const rawY = hy + S.dir.y * leadPx;
    return {
      x: clamp(rawX, cs, CANVAS_W - cs),
      y: clamp(rawY, cs, CANVAS_H - cs),
    };
  }

  function fireSniperRound(s, now) {
    const cs = S.cellSize;
    const tx = s.rx;
    const ty = s.ry;
    const head = S.snake[0];
    const hx = head ? (head.x + 0.5) * cs : -999;
    const hy = head ? (head.y + 0.5) * cs : -999;
    const inMain = head && Fn.isInMain && Fn.isInMain(head.x, head.y);

    // Определяем точку вылета трассера от ближайшего края арены
    const dists = [
      { d: tx, x: -20, y: ty },
      { d: CANVAS_W - tx, x: CANVAS_W + 20, y: ty },
      { d: ty, x: tx, y: -20 },
      { d: CANVAS_H - ty, x: tx, y: CANVAS_H + 20 },
    ];
    dists.sort((a, b) => a.d - b.d);
    const origin = dists[Math.floor(Math.random() * 2)];
    const ox = origin.x;
    const oy = origin.y;
    const dx = tx - ox;
    const dy = ty - oy;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;

    const ammo = s.currentAmmo;
    if (window.SnakeAudio.playSniperShot) window.SnakeAudio.playSniperShot(ammo);
    S.shakeIntensity = Math.max(S.shakeIntensity, ammo === 'explosive' || ammo === 'railgun' ? 8 : 5);

    if (ammo === 'railgun') {
      // Мгновенный хитскан-луч электро-рельсы через всю арену + ионный след
      const ex = ox + ux * (CANVAS_W + CANVAS_H);
      const ey = oy + uy * (CANVAS_W + CANVAS_H);
      s.rails.push({
        x1: ox,
        y1: oy,
        x2: ex,
        y2: ey,
        born: now,
        life: 950,
        hitPlayer: false,
      });
      if (inMain && pointToSegmentDist(hx, hy, ox, oy, ex, ey) <= cs * 0.72) {
        Fn.spawnParticles(hx, hy, '#38bdf8', 16, 170, 3.2);
        Fn.damagePlayer(now, 1, { parryable: true });
      }
      return;
    }

    if (ammo === 'ricochet') {
      // Мгновенный хитскан с серией рикошетов от стен (3-4 отскока сразу в момент выстрела)
      const bounces = s.isHell ? 4 : 3;
      const pts = [{ x: ox, y: oy }, { x: tx, y: ty }];
      let cx = tx;
      let cy = ty;
      // Выбираем чуть диагональное направление рикошета через точку прицела
      let rdx = ux;
      let rdy = uy;
      if (Math.abs(rdx) < 0.28 || Math.abs(rdy) < 0.28) {
        const ang = Math.atan2(uy, ux) + (Math.random() < 0.5 ? 0.52 : -0.52);
        rdx = Math.cos(ang);
        rdy = Math.sin(ang);
      }
      const pad = cs * 0.5;
      for (let b = 0; b <= bounces; b++) {
        let minT = Infinity;
        let hitAxis = 'x';
        if (rdx > 0.001) {
          const tEdge = (CANVAS_W - pad - cx) / rdx;
          if (tEdge > 2 && tEdge < minT) { minT = tEdge; hitAxis = 'x'; }
        } else if (rdx < -0.001) {
          const tEdge = (pad - cx) / rdx;
          if (tEdge > 2 && tEdge < minT) { minT = tEdge; hitAxis = 'x'; }
        }
        if (rdy > 0.001) {
          const tEdge = (CANVAS_H - pad - cy) / rdy;
          if (tEdge > 2 && tEdge < minT) { minT = tEdge; hitAxis = 'y'; }
        } else if (rdy < -0.001) {
          const tEdge = (pad - cy) / rdy;
          if (tEdge > 2 && tEdge < minT) { minT = tEdge; hitAxis = 'y'; }
        }
        if (!Number.isFinite(minT) || minT > 1600) break;
        const nx = clamp(cx + rdx * minT, pad, CANVAS_W - pad);
        const ny = clamp(cy + rdy * minT, pad, CANVAS_H - pad);
        pts.push({ x: nx, y: ny });
        Fn.spawnParticles(nx, ny, '#38bdf8', 6, 110, 2.4);
        cx = nx;
        cy = ny;
        if (hitAxis === 'x') rdx = -rdx;
        else rdy = -rdy;
      }

      s.tracers.push({ pts, col: '#38bdf8', width: 4.5, born: now, life: 360 });
      if (window.SnakeAudio.playPinballBounce) window.SnakeAudio.playPinballBounce();

      if (inMain) {
        for (let k = 0; k < pts.length - 1; k++) {
          if (pointToSegmentDist(hx, hy, pts[k].x, pts[k].y, pts[k + 1].x, pts[k + 1].y) <= cs * 0.65) {
            Fn.spawnParticles(hx, hy, '#38bdf8', 16, 170, 3.2);
            Fn.damagePlayer(now, 1, { parryable: true });
            break;
          }
        }
      }
      return;
    }

    if (ammo === 'explosive') {
      // Мгновенный хитскан + немедленный взрыв в точке прицела
      s.tracers.push({ pts: [{ x: ox, y: oy }, { x: tx, y: ty }], col: '#f97316', width: 5, born: now, life: 280 });
      const blastR = s.isHell ? cs * 3.1 : cs * 2.5;
      s.explosions.push({ x: tx, y: ty, r: blastR, born: now, life: 480 });
      if (window.SnakeAudio.playBoom) window.SnakeAudio.playBoom();
      Fn.spawnParticles(tx, ty, '#f97316', 20, 210, 4);
      if (inMain && Math.hypot(hx - tx, hy - ty) <= blastR) {
        Fn.damagePlayer(now, 1, { parryable: true });
      }
      return;
    }

    if (ammo === 'cluster') {
      // Мгновенный хитскан + немедленный разлёт быстрой шрапнели
      s.tracers.push({ pts: [{ x: ox, y: oy }, { x: tx, y: ty }], col: '#c084fc', width: 4.5, born: now, life: 280 });
      Fn.spawnRing(tx, ty, '#c084fc', cs * 2.2);
      Fn.spawnParticles(tx, ty, '#e879f9', 14, 170, 3.2);
      if (inMain && Math.hypot(hx - tx, hy - ty) <= cs * 0.95) {
        Fn.damagePlayer(now, 1, { parryable: true });
        if (!S.sniperEvent || S.state !== 'playing') return;
      }
      const shards = s.isHell ? 8 : 6;
      const baseAng = Math.random() * Math.PI * 2;
      for (let k = 0; k < shards; k++) {
        const ang = baseAng + (k * Math.PI * 2) / shards;
        const shSpd = s.isHell ? 580 : 490;
        s.bullets.push({
          kind: 'shard',
          x: tx,
          y: ty,
          vx: Math.cos(ang) * shSpd,
          vy: Math.sin(ang) * shSpd,
          tx: -999,
          ty: -999,
          bouncesLeft: 0,
          born: now,
          active: true,
        });
      }
      return;
    }

    // Обычная снайперская пуля: мгновенный ХИТСКАН в зафиксированную точку!
    s.tracers.push({ pts: [{ x: ox, y: oy }, { x: tx, y: ty }], col: '#fbbf24', width: 4.5, born: now, life: 260 });
    Fn.spawnRing(tx, ty, '#fbbf24', cs * 1.8);
    Fn.spawnParticles(tx, ty, '#fde047', 12, 160, 3);
    if (inMain && Math.hypot(hx - tx, hy - ty) <= cs * 0.92) {
      Fn.damagePlayer(now, 1, { parryable: true });
    }
  }

  function startSniperEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('gold_apple');
    const diffId = S.settings.difficulty;
    const isPain = diffId === 'pain';
    const isHell = diffId === 'hell';
    const cfgMap = {
      ultra_easy: { trackSpeed: 3.0, leadCells: 0.0, trackMs: 1550, lockMs: 650, shots: 4 },
      easy: { trackSpeed: 4.2, leadCells: 0.6, trackMs: 1400, lockMs: 560, shots: 5 },
      normal: { trackSpeed: 5.8, leadCells: 1.5, trackMs: 1200, lockMs: 470, shots: 6 },
      hard: { trackSpeed: 7.8, leadCells: 2.6, trackMs: 1020, lockMs: 400, shots: 7 },
      pain: { trackSpeed: 10.6, leadCells: 3.8, trackMs: 880, lockMs: 350, shots: 8 },
      hell: { trackSpeed: 13.8, leadCells: 5.0, trackMs: 740, lockMs: 300, shots: 10 },
    };
    const cfg = cfgMap[diffId] || cfgMap.normal;
    const specialAmmo = isPain || isHell || hard3x;
    const head = S.snake[0] || { x: Math.floor(S.cols / 2), y: Math.floor(S.rows / 2) };
    const startRx = clamp((head.x + 0.5) * S.cellSize + (Math.random() < 0.5 ? -140 : 140), 40, CANVAS_W - 40);
    const startRy = clamp((head.y + 0.5) * S.cellSize + (Math.random() < 0.5 ? -110 : 110), 40, CANVAS_H - 40);

    const s = {
      startTime: now,
      isPain,
      isHell,
      hard3x,
      trackSpeed: cfg.trackSpeed * (hard3x ? 1.15 : 1),
      leadCells: cfg.leadCells,
      trackMs: hard3x ? Math.round(cfg.trackMs * 0.88) : cfg.trackMs,
      lockMs: cfg.lockMs,
      totalShots: cfg.shots + (hard3x ? 2 : 0),
      shotsFired: 0,
      specialAmmo,
      currentAmmo: specialAmmo ? 'explosive' : 'standard',
      subPhase: 'track', // 'track' | 'lock' | 'done'
      phaseAt: now,
      rx: startRx,
      ry: startRy,
      stunUntil: 0,
      bullets: [],
      tracers: [],
      explosions: [],
      rails: [],
    };
    S.sniperEvent = s;

    Fn.showEventToast(
      hard3x ? '🎯 3× СНАЙПЕР' : '🎯 СНАЙПЕРСКИЙ ПРИЦЕЛ',
      specialAmmo ? 'Мгновенный хитскан и особые заряды — не стой в прицеле!' : 'Прицел фиксируется и бьёт мгновенно — уводи змейку!',
      '#eab308'
    );
    eventTimerBadge.textContent = `🎯 СНАЙПЕР 1/${s.totalShots}`;
    eventTimerBadge.classList.remove('hidden');
  }

  function updateSniperEvent(now, dt) {
    const s = S.sniperEvent;
    if (!s || S.state !== 'playing') return;

    const cs = S.cellSize;
    const head = S.snake[0];
    const hx = head ? (head.x + 0.5) * cs : CANVAS_W / 2;
    const hy = head ? (head.y + 0.5) * cs : CANVAS_H / 2;

    if (now < s.stunUntil) {
      s.phaseAt += dt * 1000;
    } else if (s.subPhase === 'track') {
      const aim = getSniperAimTarget(s, cs, hx, hy);
      const k = 1 - Math.exp(-s.trackSpeed * dt);
      s.rx = lerp(s.rx, aim.x, k);
      s.ry = lerp(s.ry, aim.y, k);

      if (now - s.phaseAt >= s.trackMs) {
        s.subPhase = 'lock';
        s.phaseAt = now;
        if (window.SnakeAudio.playSniperLock) window.SnakeAudio.playSniperLock();
      }
    } else if (s.subPhase === 'lock') {
      // На высокой сложности чуть корректирует упреждение в начале фиксации, затем замирает перед выстрелом
      const lockPreMs = s.isHell ? 130 : s.isPain ? 110 : s.hard3x ? 85 : 0;
      if (lockPreMs > 0 && now - s.phaseAt < lockPreMs) {
        const aim = getSniperAimTarget(s, cs, hx, hy);
        const k = 1 - Math.exp(-s.trackSpeed * 0.55 * dt);
        s.rx = lerp(s.rx, aim.x, k);
        s.ry = lerp(s.ry, aim.y, k);
      }

      if (now - s.phaseAt >= s.lockMs) {
        fireSniperRound(s, now);
        s.shotsFired++;
        if (s.shotsFired >= s.totalShots) {
          s.subPhase = 'done';
        } else {
          s.subPhase = 'track';
          s.phaseAt = now;
          s.currentAmmo = pickSniperAmmo(s);
        }
      }
    }

    // Осколки шрапнели (единственные долетающие элементы после хитскана)
    for (let i = s.bullets.length - 1; i >= 0; i--) {
      const b = s.bullets[i];
      if (!b.active) {
        s.bullets.splice(i, 1);
        continue;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (head && Fn.isInMain && Fn.isInMain(head.x, head.y) && Math.hypot(hx - b.x, hy - b.y) <= cs * 0.68) {
        b.active = false;
        Fn.spawnParticles(b.x, b.y, '#e879f9', 12, 160, 3.2);
        Fn.damagePlayer(now, 1, { parryable: true });
        if (!S.sniperEvent || S.state !== 'playing') return;
      }

      if (b.x < -60 || b.x > CANVAS_W + 60 || b.y < -60 || b.y > CANVAS_H + 60) {
        b.active = false;
      }
    }

    // Хитскан-трассеры, взрывы и ионные следы
    if (Array.isArray(s.tracers)) {
      s.tracers = s.tracers.filter((tr) => now - tr.born < tr.life);
    }
    s.explosions = s.explosions.filter((e) => now - e.born < e.life);
    s.rails = s.rails.filter((r) => {
      const age = now - r.born;
      if (age >= r.life) return false;
      if (
        !r.hitPlayer &&
        age > 110 &&
        age < r.life * 0.85 &&
        head &&
        Fn.isInMain &&
        Fn.isInMain(head.x, head.y) &&
        pointToSegmentDist(hx, hy, r.x1, r.y1, r.x2, r.y2) <= cs * 0.62
      ) {
        r.hitPlayer = true;
        Fn.damagePlayer(now, 1, { parryable: true });
      }
      return true;
    });

    if (s.subPhase !== 'done') {
      eventTimerBadge.textContent = `🎯 СНАЙПЕР ${Math.min(s.totalShots, s.shotsFired + 1)}/${s.totalShots}`;
    } else {
      eventTimerBadge.textContent = '🎯 ЗАЧИСТКА...';
      if (s.bullets.length === 0 && s.explosions.length === 0 && s.rails.length === 0 && (!s.tracers || s.tracers.length === 0)) {
        if (Fn.grantEddi) Fn.grantEddi(s.isHell ? 360 : s.isPain ? 300 : 240);
        if (Fn.triggerHealAction) Fn.triggerHealAction('dodge', now);
        S.sniperEvent = null;
        eventTimerBadge.classList.add('hidden');
      }
    }
  }

  function startMidasEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('gold_apple');
    const diffId = S.settings.difficulty;
    const isPain = diffId === 'pain';
    const isHell = diffId === 'hell';
    const lifeMap = {
      ultra_easy: 2200,
      easy: 3000,
      normal: 4000,
      hard: 5200,
      pain: 6800,
      hell: 8800,
    };
    const baseLife = lifeMap[diffId] || 4000;
    const cellLifeMs = hard3x ? Math.round(baseLife * 1.25) : baseLife;
    const duration =
      (diffId === 'ultra_easy'
        ? 11000
        : diffId === 'easy'
        ? 12000
        : diffId === 'normal'
        ? 13000
        : diffId === 'hard'
        ? 14000
        : isPain
        ? 15000
        : 16000) + (hard3x ? 1800 : 0);

    const tail = S.snake[S.snake.length - 1] || { x: 0, y: 0 };
    S.midasEvent = {
      startTime: now,
      duration,
      cellLifeMs,
      isPain,
      isHell,
      hard3x,
      cells: [], // { x, y, born, solidifyAt, expiresAt }
      solidSet: new Set(),
      lastTail: { x: tail.x, y: tail.y },
    };

    if (window.SnakeAudio.playMidasTouch) window.SnakeAudio.playMidasTouch();
    Fn.showEventToast(
      hard3x ? '👑 3× СЛЕД МИДАСА' : '👑 СЛЕД МИДАСА',
      `Хвост оставляет твёрдое золото на ${(cellLifeMs / 1000).toFixed(1)}с — касание смертельно!`,
      '#f59e0b'
    );
    eventTimerBadge.textContent = `👑 МИДАС ${(duration / 1000).toFixed(1)}с`;
    eventTimerBadge.classList.remove('hidden');
  }

  function updateMidasEvent(now) {
    const m = S.midasEvent;
    if (!m || S.state !== 'playing') return;

    const elapsed = now - m.startTime;
    const cs = S.cellSize;
    const head = S.snake[0];
    const tail = S.snake[S.snake.length - 1];

    // Пока событие активно — освободившаяся за хвостом клетка превращается в золото
    if (elapsed < m.duration && tail && (tail.x !== m.lastTail.x || tail.y !== m.lastTail.y)) {
      const ox = m.lastTail.x;
      const oy = m.lastTail.y;
      m.lastTail = { x: tail.x, y: tail.y };
      const occupiedBySnake = S.snake.some((s) => s.x === ox && s.y === oy);
      if (!occupiedBySnake && Fn.isInMain && Fn.isInMain(ox, oy)) {
        const existing = m.cells.find((c) => c.x === ox && c.y === oy);
        if (existing) {
          existing.born = now;
          existing.solidifyAt = now + 320;
          existing.expiresAt = now + m.cellLifeMs;
        } else {
          m.cells.push({
            x: ox,
            y: oy,
            born: now,
            solidifyAt: now + 320,
            expiresAt: now + m.cellLifeMs,
          });
        }
      }
    } else if (tail) {
      m.lastTail = { x: tail.x, y: tail.y };
    }

    // Удаляем истёкшие клетки и обновляем набор твёрдых клеток
    m.cells = m.cells.filter((c) => now < c.expiresAt);
    m.solidSet.clear();
    m.cells.forEach((c) => {
      if (now >= c.solidifyAt) m.solidSet.add(`${c.x},${c.y}`);
    });

    // Коснулся золотого следа -> красивое превращение в золото и моментальная смерть!
    if (head && Fn.isInMain && Fn.isInMain(head.x, head.y) && m.solidSet.has(`${head.x},${head.y}`)) {
      if (!S.godMode && !isPhantomPotionActive(getGameNow())) {
        if (window.SnakeAudio.playMidasTouch) window.SnakeAudio.playMidasTouch();
        S.hearts = 0;
        if (Fn.updateHeartsUI) Fn.updateHeartsUI();
        S.lastDamageSource = 'След Мидаса (обращён в золото)';
        S.flashColor = '#fbbf24';
        S.flashAlpha = 0.58;
        S.shakeIntensity = Math.max(S.shakeIntensity, 12);
        S.snake.forEach((seg) => {
          Fn.spawnParticles((seg.x + 0.5) * cs, (seg.y + 0.5) * cs, '#fde047', 4, 130, 3);
        });
        Fn.spawnRing((head.x + 0.5) * cs, (head.y + 0.5) * cs, '#fbbf24', cs * 3.2);
        Fn.showEventToast('👑 ОБРАЩЁН В ЗОЛОТО!', 'Прикосновение к следу Мидаса мгновенно превратило змею в золото!', '#fbbf24');
        S.midasDeath = { startTime: getGameNow(), duration: 380 };
        eventTimerBadge.classList.add('hidden');
        return;
      }
    }

    if (elapsed < m.duration) {
      const rem = Math.max(0, (m.duration - elapsed) / 1000);
      eventTimerBadge.textContent = `👑 МИДАС ${rem.toFixed(1)}с`;
    } else {
      eventTimerBadge.textContent = '👑 ЗОЛОТО ТАЕТ...';
      if (m.cells.length === 0) {
        if (Fn.grantEddi) Fn.grantEddi(m.isHell ? 340 : m.isPain ? 290 : 240);
        if (Fn.triggerHealAction) Fn.triggerHealAction('dodge', now);
        S.midasEvent = null;
        eventTimerBadge.classList.add('hidden');
      }
    }
  }

  function startDisasterEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('purple_green');
    if (S.disasterBag.length === 0) {
      S.disasterBag = ['meteors', 'lasers', 'spikes', 'storm', 'hail', 'black_hole', 'rift', 'flowey'];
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
      black_hole: ['🕳️ Чёрная дыра!', 'Затягивает к центру и взрывается кольцом!'],
      rift: ['🌋 Землетрясение!', 'Обходи зигзаг-разлом и падающие камни!'],
      flowey: ['🌻 Флауи (Undertale)!', 'Лови баффы, обходи шипы и «дружелюбные пули»!'],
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
    } else if (kind === 'black_hole') {
      initBlackHoleDisaster(S.disaster, now, hard3x, diff);
    } else if (kind === 'rift') {
      initRiftDisaster(S.disaster, now, hard3x, diff);
    } else if (kind === 'flowey') {
      initFloweyDisaster(S.disaster, now, hard3x, diff);
    }
  }

  function initFloweyDisaster(d, now, hard3x, diff) {
    const diffId = S.settings.difficulty;
    const isHard = diffId === 'hard';
    const isPain = diffId === 'pain';
    const isHell = diffId === 'hell';
    const head = S.snake[0];

    let fx = Math.floor(S.cols / 2);
    let fy = Math.floor(S.rows / 2);
    if (head && Math.hypot(head.x - fx, head.y - fy) < 3) {
      fx = head.x < S.cols / 2 ? fx + 4 : fx - 4;
    }

    d.fx = fx;
    d.fy = fy;
    d.isHard = isHard;
    d.isPain = isPain;
    d.isHell = isHell;
    d.phase = 'emerge';
    d.phaseAt = now;
    d.emergeMs = 620;
    d.activeMs = isHell ? 12800 : isPain ? 11800 : hard3x ? 12200 : 10500;
    d.retreatMs = 520;

    // Баффов всегда немного, но на больших сложностях они сильнее!
    d.healBonus = isHell ? 0.22 : isPain ? 0.17 : isHard ? 0.13 : 0.10;
    d.speedMult = isHell ? 1.42 : isPain ? 1.34 : isHard ? 1.26 : 1.22;
    d.speedDurMs = isHell ? 4400 : isPain ? 4000 : isHard ? 3600 : 3200;

    // Плохих цветов заметно больше на больших сложностях, и они опаснее
    const baseBad = isHell ? 32 : isPain ? 24 : isHard ? 17 : diffId === 'normal' ? 12 : 8;
    d.badPerWave = hard3x ? Math.round(baseBad * 1.35) : baseBad;
    d.poisonBurnMs = isHell ? 4500 : isPain ? 3500 : isHard ? 2400 : 0;
    d.poisonThornCount = isHell ? 6 : isPain ? 4 : 0;

    d.flowers = [];
    d.petals = [];
    d.thorns = [];
    d.spores = [];
    d.patternBag = ['ring', 'spiral', 'cross_diag', 'diamond_grid'];
    d.waveIdx = 0;
    d.maxFlowerWaves = isHell || isPain || hard3x ? 3 : 2;
    d.flowerWaveInterval = isHell ? 3700 : isPain ? 3900 : 4500;
    d.nextFlowerWaveAt = now + d.emergeMs + 250;

    d.petalInterval = isHell ? 1250 : isPain ? 1520 : isHard ? 1850 : 2250;
    d.nextPetalAt = now + d.emergeMs + 950;
    d.petalKindToggle = 0;
    d.evilUntil = now + 500;

    if (window.SnakeAudio.playFloweyAppear) window.SnakeAudio.playFloweyAppear();
  }

  function buildFloweyPatternCells(d, patternKind) {
    const raw = [];
    const seen = new Set();
    const head = S.snake[0];
    const add = (x, y) => {
      if (x < 1 || x >= S.cols - 1 || y < 1 || y >= S.rows - 1) return;
      if (Math.abs(x - d.fx) <= 1 && Math.abs(y - d.fy) <= 1) return;
      if (head && Math.abs(x - head.x) + Math.abs(y - head.y) <= 2) return;
      const k = `${x},${y}`;
      if (!seen.has(k)) {
        seen.add(k);
        raw.push({ x, y });
      }
    };

    if (patternKind === 'ring') {
      const radii = [4.5, 8.5, 11.5];
      radii.forEach((r, rIdx) => {
        const steps = Math.round(r * 5);
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2 + rIdx * 0.4;
          add(Math.round(d.fx + Math.cos(a) * r), Math.round(d.fy + Math.sin(a) * r * 0.88));
        }
      });
    } else if (patternKind === 'spiral') {
      const arms = 4;
      for (let arm = 0; arm < arms; arm++) {
        const baseA = (arm / arms) * Math.PI * 2 + Math.random() * 0.3;
        for (let r = 3; r <= 13; r += 1.45) {
          const a = baseA + r * 0.24;
          add(Math.round(d.fx + Math.cos(a) * r), Math.round(d.fy + Math.sin(a) * r * 0.88));
        }
      }
    } else if (patternKind === 'cross_diag') {
      for (let t = -13; t <= 13; t += 2) {
        add(d.fx + t, d.fy + Math.round(t * 0.85));
        add(d.fx + t, d.fy - Math.round(t * 0.85));
      }
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        add(Math.round(d.fx + Math.cos(ang) * 5), Math.round(d.fy + Math.sin(ang) * 5));
      }
    } else {
      for (let y = 2; y < S.rows - 2; y += 3) {
        for (let x = 2 + ((y / 3) % 2) * 2; x < S.cols - 2; x += 4) {
          add(x, y);
        }
      }
    }
    return raw;
  }

  function spawnFloweyFlowerWave(d, now) {
    if (d.patternBag.length === 0) d.patternBag = ['ring', 'spiral', 'cross_diag', 'diamond_grid'];
    const pIdx = Math.floor(Math.random() * d.patternBag.length);
    const patternKind = d.patternBag.splice(pIdx, 1)[0];
    let candidates = buildFloweyPatternCells(d, patternKind);

    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    // Строго ограничиваем количество бафф-цветов (1-2 за волну, суммарно 2-4 за событие)
    const buffCount = d.waveIdx === 0 ? 2 : d.waveIdx === 1 ? 1 : Math.random() < 0.55 ? 1 : 0;
    const totalNeeded = Math.min(candidates.length, d.badPerWave + buffCount);
    const sproutMs = d.isHell ? 620 : d.isPain ? 680 : 820;
    const newFlowers = [];

    for (let i = 0; i < totalNeeded; i++) {
      const c = candidates[i];
      let kind = 'poison';
      if (i < buffCount) {
        kind = (d.waveIdx + i) % 2 === 0 ? 'heal' : 'speed';
      }
      newFlowers.push({
        x: c.x,
        y: c.y,
        kind,
        sproutAt: now,
        bloomAt: now + sproutMs,
        phase: Math.random() * Math.PI * 2,
      });
    }
    d.flowers = newFlowers;
    d.waveIdx++;
  }

  function spawnFloweyPetalAttack(d, now, head) {
    const cs = S.cellSize;
    const cx = (d.fx + 0.5) * cs;
    const cy = (d.fy + 0.5) * cs;
    d.evilUntil = now + 1000;
    if (window.SnakeAudio.playFloweyLaugh) window.SnakeAudio.playFloweyLaugh();
    if (window.SnakeAudio.playFloweyPellet) window.SnakeAudio.playFloweyPellet();

    const mode = d.petalKindToggle % 2;
    d.petalKindToggle++;

    if (mode === 0) {
      // Веер / спираль белых лепестков из центра от Флауи
      const count = d.isHell ? 16 : d.isPain ? 13 : d.isHard ? 10 : 8;
      const spd = d.isHell ? 215 : d.isPain ? 185 : d.isHard ? 160 : 138;
      const baseAngle = Math.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const a = baseAngle + (i / count) * Math.PI * 2;
        d.petals.push({
          mode: 'radial',
          x: cx,
          y: cy,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          spawnedAt: now,
          lastUpdateAt: now,
          spinOffset: Math.random() * 6,
          rad: cs * 0.34,
          hit: false,
        });
      }
      if (d.isPain || d.isHell) {
        const spinDelay = 190;
        for (let i = 0; i < Math.round(count * 0.75); i++) {
          const a = baseAngle + (i / Math.round(count * 0.75)) * Math.PI * 2 + 0.25;
          d.petals.push({
            mode: 'radial',
            x: cx,
            y: cy,
            vx: Math.cos(a) * (spd * 0.9),
            vy: Math.sin(a) * (spd * 0.9),
            spawnedAt: now + spinDelay,
            lastUpdateAt: now + spinDelay,
            spinOffset: Math.random() * 6,
            rad: cs * 0.34,
            hit: false,
          });
        }
      }
    } else if (head) {
      // Кольцо «дружелюбных пуль» вокруг змейки с широким проходом для побега!
      const tx = (head.x + 0.5) * cs;
      const ty = (head.y + 0.5) * cs;
      const count = d.isHell ? 14 : d.isPain ? 12 : 10;
      const gapCenter = Math.atan2(S.dir.y, S.dir.x) + (Math.random() - 0.5) * 0.7;
      const gapHalf = d.isHell ? 0.58 : 0.72;
      const ringR = cs * 4.3;
      const holdMs = d.isHell ? 560 : d.isPain ? 640 : 760;
      const closeSpd = d.isHell ? 175 : d.isPain ? 145 : 118;

      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const angleDiff = Math.abs(Math.atan2(Math.sin(a - gapCenter), Math.cos(a - gapCenter)));
        if (angleDiff <= gapHalf) continue;
        const px = tx + Math.cos(a) * ringR;
        const py = ty + Math.sin(a) * ringR;
        d.petals.push({
          mode: 'ring',
          x: px,
          y: py,
          tx,
          ty,
          vx: -Math.cos(a) * closeSpd,
          vy: -Math.sin(a) * closeSpd,
          spawnedAt: now,
          moveAt: now + holdMs,
          lastUpdateAt: now,
          spinOffset: i * 0.6,
          rad: cs * 0.33,
          hit: false,
        });
      }
    }
  }

  function initBlackHoleDisaster(d, now, hard3x, diff) {
    const head = S.snake[0] || { x: Math.floor(S.cols / 2), y: Math.floor(S.rows / 2) };
    const diffId = S.settings.difficulty;
    const isPain = diffId === 'pain';
    const isHell = diffId === 'hell';

    const marginX = Math.min(6, Math.floor(S.cols / 4));
    const marginY = Math.min(6, Math.floor(S.rows / 4));
    let best = null;
    let bestDist = -1;
    for (let i = 0; i < 40; i++) {
      const cx = marginX + Math.floor(Math.random() * Math.max(1, S.cols - marginX * 2));
      const cy = marginY + Math.floor(Math.random() * Math.max(1, S.rows - marginY * 2));
      const dist = Math.hypot(cx - head.x, cy - head.y);
      if (dist >= 6) {
        best = { x: cx, y: cy };
        break;
      }
      if (dist > bestDist) {
        bestDist = dist;
        best = { x: cx, y: cy };
      }
    }
    const bh = best || { x: Math.floor(S.cols / 2), y: Math.floor(S.rows / 2) };
    const pullInterval = isHell
      ? Math.max(380, hard3x ? 420 : 520)
      : isPain
      ? Math.max(520, hard3x ? 580 : 720)
      : Math.max(850, Math.round((hard3x ? 1050 : 1420) / diff.attackSpeedMult));

    d.bhX = bh.x;
    d.bhY = bh.y;
    d.bhPhase = 'warn';
    d.bhPhaseAt = now;
    d.isPain = isPain;
    d.isHell = isHell;
    d.warnMs = isHell ? 520 : isPain ? 640 : Math.max(600, Math.round(940 / diff.attackSpeedMult));
    d.activeMs = isHell ? 10800 : isPain ? 9400 : hard3x ? 9600 : 7800;
    d.collapseWarnMs = isHell ? 480 : isPain ? 580 : Math.max(560, Math.round(820 / diff.attackSpeedMult));
    d.explodeMs = isHell ? 880 : isPain ? 760 : 640;
    d.pullInterval = pullInterval;
    d.pullCells = isHell ? 2 : 1;
    d.pullCount = 0;
    d.coreKillDist = isHell ? 1.6 : isPain ? 1.45 : 1.15;
    d.pullWarnMs = Math.min(isHell ? 260 : isPain ? 320 : 440, Math.round(pullInterval * 0.44));
    d.nextPullAt = now + d.warnMs + pullInterval;
    d.maxRingR = (isHell ? (hard3x ? 14 : 12) : isPain ? (hard3x ? 12.2 : 10.2) : hard3x ? 10.5 : 8.5) * S.cellSize;
    d.ringThickness = (isHell || isPain ? 2.05 : 1.85) * S.cellSize;
    d.blastTotal = isHell ? 3 : isPain || hard3x ? 2 : 1;
    d.blastWaves = [];
    d.blastRays = [];
    d.voidDebris = [];
    d.debrisInterval = isHell ? 580 : isPain ? 880 : 0;
    d.nextDebrisAt = now + d.warnMs + 450;
    d.dust = Array.from({ length: isHell ? 36 : isPain ? 30 : 24 }, (_, idx) => ({
      angle: (idx / (isHell ? 36 : isPain ? 30 : 24)) * Math.PI * 2,
      dist: 0.4 + Math.random() * 2.8,
      speed: (isHell ? 2.2 : 1.4) + Math.random() * 1.8,
      size: 1.5 + Math.random() * 2,
    }));
    if (window.SnakeAudio.playBlackHoleOpen) window.SnakeAudio.playBlackHoleOpen();
  }

  function buildFullArenaRift(head, prevAngle) {
    const cs = S.cellSize;
    let angle = Math.random() * Math.PI;
    if (prevAngle !== null && prevAngle !== undefined) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const cand = Math.random() * Math.PI;
        const diff = Math.abs(Math.atan2(Math.sin(cand - prevAngle), Math.cos(cand - prevAngle)));
        if (diff >= 0.48) {
          angle = cand;
          break;
        }
      }
    }

    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const nx = -uy;
    const ny = ux;

    // Выбираем опорную точку разлома так, чтобы трещина не легла прямо под голову змейки
    let ax = CANVAS_W * (0.32 + Math.random() * 0.36);
    let ay = CANVAS_H * (0.32 + Math.random() * 0.36);
    if (head) {
      const hx = (head.x + 0.5) * cs;
      const hy = (head.y + 0.5) * cs;
      const signedDist = (hx - ax) * nx + (hy - ay) * ny;
      if (Math.abs(signedDist) < cs * 2.6) {
        const shift = (signedDist >= 0 ? -1 : 1) * cs * 3.2;
        ax = clamp(ax + nx * shift, cs * 3, CANVAS_W - cs * 3);
        ay = clamp(ay + ny * shift, cs * 3, CANVAS_H - cs * 3);
      }
    }

    const maxSpan = Math.hypot(CANVAS_W, CANVAS_H) * 0.72;
    const stepPx = Math.max(10, cs * 0.58);
    const polyline = [];
    const cells = [];
    const seen = new Set();
    let jag = 0;

    for (let t = -maxSpan; t <= maxSpan; t += stepPx) {
      jag = clamp(jag + (Math.random() - 0.5) * cs * 1.15, -cs * 0.85, cs * 0.85);
      const px = ax + ux * t + nx * jag;
      const py = ay + uy * t + ny * jag;
      if (px < -cs * 0.5 || px > CANVAS_W + cs * 0.5 || py < -cs * 0.5 || py > CANVAS_H + cs * 0.5) {
        continue;
      }
      polyline.push({ x: clamp(px, 0, CANVAS_W), y: clamp(py, 0, CANVAS_H) });
      const cx = Math.floor(px / cs);
      const cy = Math.floor(py / cs);
      if (cx >= 0 && cx < S.cols && cy >= 0 && cy < S.rows) {
        const k = `${cx},${cy}`;
        if (!seen.has(k)) {
          seen.add(k);
          cells.push({ x: cx, y: cy });
        }
      }
    }

    return { angle, polyline, cells };
  }

  function rebuildRiftCells(d) {
    const unionSet = new Set();
    const unionCells = [];
    d.activeRifts.forEach((rf) => {
      rf.cells.forEach((c) => {
        const k = `${c.x},${c.y}`;
        if (!unionSet.has(k)) {
          unionSet.add(k);
          unionCells.push(c);
        }
      });
    });
    d.riftSet = unionSet;
    d.cells = unionCells;
  }

  function startNextRiftWave(d, now) {
    const diff = getDifficulty();
    const head = S.snake[0];
    d.pendingRifts = [];
    let prevAngle = d.lastAngle;
    for (let i = 0; i < d.spawnPerWave; i++) {
      const built = buildFullArenaRift(head, prevAngle);
      prevAngle = built.angle;
      d.pendingRifts.push({
        angle: built.angle,
        polyline: built.polyline,
        cells: built.cells,
      });
    }
    d.lastAngle = prevAngle;
    // Для индикатора предсказания угроз показываем клетки текущих предупреждений
    d.warnCells = d.pendingRifts.flatMap((rf) => rf.cells);
    if (d.activeRifts.length === 0) d.cells = d.warnCells;
    d.burst2Spawned = false;
    d.wavePhase = 'warn';
    d.wavePhaseAt = now;
    d.warnMs = d.isHell ? 620 : d.isPain ? 720 : Math.max(600, Math.round(980 / diff.attackSpeedMult));
    d.eruptMs = d.isHell ? 1050 : 1120;
    S.shakeIntensity = Math.max(S.shakeIntensity, 4);
    if (window.SnakeAudio.playRiftWarn) window.SnakeAudio.playRiftWarn();
  }

  function spawnRiftRocksBurstFrom(polyline, d, now, count) {
    if (!polyline || polyline.length === 0) return;
    const diff = getDifficulty();
    const head = S.snake[0];
    const fallDuration = Math.max(480, Math.round((d.isHell ? 680 : d.isPain ? 740 : 860) / diff.attackSpeedMult));
    for (let i = 0; i < count; i++) {
      const origin = polyline[Math.floor(Math.random() * polyline.length)];
      let tx = 1 + Math.floor(Math.random() * Math.max(1, S.cols - 2));
      let ty = 1 + Math.floor(Math.random() * Math.max(1, S.rows - 2));
      if (head && i === 0 && Math.random() < 0.55) {
        tx = clamp(head.x + S.dir.x * 2 + Math.floor(Math.random() * 3) - 1, 1, S.cols - 2);
        ty = clamp(head.y + S.dir.y * 2 + Math.floor(Math.random() * 3) - 1, 1, S.rows - 2);
      }
      if (d.riftSet && d.riftSet.has(`${tx},${ty}`)) continue;
      d.rocks.push({
        sx: origin.x,
        sy: origin.y,
        tx,
        ty,
        startTime: now + i * 32,
        fallDuration,
        arcHeight: 52 + Math.random() * 54,
        impacted: false,
        rot: Math.random() * Math.PI * 2,
      });
    }
  }

  function initRiftDisaster(d, now, hard3x, diff) {
    const diffId = S.settings.difficulty;
    const isPain = diffId === 'pain';
    const isHell = diffId === 'hell';
    d.isPain = isPain;
    d.isHell = isHell;
    d.wave = 0;
    d.maxActiveRifts = isHell ? 4 : 3;
    d.spawnPerWave = isHell || hard3x ? 2 : 1;
    d.totalWaves = isHell ? 3 : hard3x ? 3 : diffId === 'ultra_easy' || diffId === 'easy' ? 2 : 3;
    d.lastAngle = null;
    d.activeRifts = [];
    d.pendingRifts = [];
    d.warnCells = [];
    d.polyline = [];
    d.cells = [];
    d.riftSet = new Set();
    d.rocks = [];
    startNextRiftWave(d, now);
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

  function updateDisaster(now, dt = 0.016) {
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
    } else if (S.disaster.kind === 'black_hole') {
      updateBlackHoleDisaster(S.disaster, now, dt, head);
    } else if (S.disaster.kind === 'rift') {
      updateRiftDisaster(S.disaster, now, head);
    } else if (S.disaster.kind === 'flowey') {
      updateFloweyDisaster(S.disaster, now, head);
    }
  }

  function applyBlackHoleGravityPull(d, now, head) {
    if (window.SnakeAudio.playBlackHolePull) window.SnakeAudio.playBlackHolePull();
    const cxPx = (d.bhX + 0.5) * S.cellSize;
    const cyPx = (d.bhY + 0.5) * S.cellSize;
    Fn.spawnRing(cxPx, cyPx, '#c084fc', S.cellSize * 3.8);

    // Слегка подтягиваем яблоки, мины, метеориты, перья, клонов, червя и падающие блоки к воронке
    const occ = new Set([
      ...S.snake.map((s) => `${s.x},${s.y}`),
      ...S.apples.map((a) => `${a.x},${a.y}`),
    ]);
    const stepTowardBh = (gx, gy, allowCenter = false) => {
      const dx = d.bhX - gx;
      const dy = d.bhY - gy;
      if (Math.abs(dx) + Math.abs(dy) <= (allowCenter ? 0 : 1)) return null;
      const sx = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
      const sy = sx === 0 ? Math.sign(dy) : 0;
      const nx = gx + sx;
      const ny = gy + sy;
      if (!Fn.isInMain || !Fn.isInMain(nx, ny)) return null;
      return { x: nx, y: ny };
    };

    S.apples.forEach((a) => {
      if (!Fn.isInMain || !Fn.isInMain(a.x, a.y)) return;
      const dx = d.bhX - a.x;
      const dy = d.bhY - a.y;
      if (Math.abs(dx) + Math.abs(dy) <= 2) return;
      const next = stepTowardBh(a.x, a.y, false);
      if (next && !occ.has(`${next.x},${next.y}`)) {
        occ.delete(`${a.x},${a.y}`);
        a.x = next.x;
        a.y = next.y;
        occ.add(`${next.x},${next.y}`);
        Fn.spawnParticles((next.x + 0.5) * S.cellSize, (next.y + 0.5) * S.cellSize, '#e879f9', 4, 70, 2);
      }
    });

    if (S.mcGoldenApple && Fn.isInMain && Fn.isInMain(S.mcGoldenApple.x, S.mcGoldenApple.y)) {
      const next = stepTowardBh(S.mcGoldenApple.x, S.mcGoldenApple.y, false);
      if (next && !occ.has(`${next.x},${next.y}`)) {
        S.mcGoldenApple.x = next.x;
        S.mcGoldenApple.y = next.y;
      }
    }

    // Червь-вирус сдвигается к чёрной дыре вместе с телом
    if (S.wormEvent && Array.isArray(S.wormEvent.segs) && S.wormEvent.segs.length > 0) {
      const wh = S.wormEvent.segs[0];
      const next = stepTowardBh(wh.x, wh.y, true);
      if (next) {
        const dx = next.x - wh.x;
        const dy = next.y - wh.y;
        if (S.wormEvent.segs.every((seg) => Fn.isInMain(seg.x + dx, seg.y + dy))) {
          S.wormEvent.segs.forEach((seg) => { seg.x += dx; seg.y += dy; });
          if (Array.isArray(S.wormEvent.prevSegs)) {
            S.wormEvent.prevSegs.forEach((seg) => { seg.x += dx; seg.y += dy; });
          }
        }
      }
    }

    // Теневой клон сдвигается к чёрной дыре
    if (S.shadowCloneEvent && S.shadowCloneEvent.emerged && Array.isArray(S.shadowCloneEvent.segs) && S.shadowCloneEvent.segs.length > 0) {
      const sh = S.shadowCloneEvent.segs[0];
      const next = stepTowardBh(sh.x, sh.y, false);
      if (next) {
        const dx = next.x - sh.x;
        const dy = next.y - sh.y;
        if (S.shadowCloneEvent.segs.every((seg) => Fn.isInMain(seg.x + dx, seg.y + dy))) {
          S.shadowCloneEvent.segs.forEach((seg) => { seg.x += dx; seg.y += dy; });
          if (Array.isArray(S.shadowCloneEvent.prevSegs)) {
            S.shadowCloneEvent.prevSegs.forEach((seg) => { seg.x += dx; seg.y += dy; });
          }
        }
      }
    }

    // Перья Тетради Смерти притягиваются к центру
    if (S.deathNote && Array.isArray(S.deathNote.feathers)) {
      S.deathNote.feathers.forEach((f) => {
        const next = stepTowardBh(f.x, f.y, false);
        if (next) { f.x = next.x; f.y = next.y; }
      });
    }

    // Сапёр: неразорвавшиеся мины сползают к дыре!
    if (S.minesweeper && S.minesweeper.phase === 'countdown' && S.minesweeper.bombs) {
      const nextBombs = new Set();
      S.minesweeper.bombs.forEach((key) => {
        const [bx, by] = key.split(',').map(Number);
        const next = stepTowardBh(bx, by, false);
        if (next && !occ.has(`${next.x},${next.y}`) && !nextBombs.has(`${next.x},${next.y}`)) {
          nextBombs.add(`${next.x},${next.y}`);
        } else {
          nextBombs.add(key);
        }
      });
      S.minesweeper.bombs = nextBombs;
      S.minesweeper.numbers = computeMinesweeperNumbers(nextBombs);
    }

    // Падающие блоки Тетриса затягивает по горизонтали
    if (S.tetrisEvent && Array.isArray(S.tetrisEvent.pieces)) {
      S.tetrisEvent.pieces.forEach((p) => {
        if (!p.active || p.landed) return;
        const pcx = p.x + p.w * 0.5;
        const sx = Math.sign(d.bhX - pcx);
        if (sx !== 0 && p.x + sx >= 0 && p.x + p.w + sx <= S.cols) {
          p.x += sx;
        }
      });
    }

    // Неупавшие метеориты (Зелёный катаклизм, Красная арена 1 и 3) смещаются к чёрной дыре!
    const pullMeteorsList = (arr) => {
      if (!Array.isArray(arr)) return;
      arr.forEach((m) => {
        if (m.impacted) return;
        const next = stepTowardBh(m.tx, m.ty, true);
        if (next) { m.tx = next.x; m.ty = next.y; }
      });
    };
    if (S.greenEvent) pullMeteorsList(S.greenEvent.meteors);
    if (S.redGauntlet) pullMeteorsList(S.redGauntlet.meteors);
    if (S.redGauntlet3) pullMeteorsList(S.redGauntlet3.meteors);

    // Отрезанные части змейки из Judgement Cut тоже затягиваются к дыре
    if (S.jcEvent && Array.isArray(S.jcEvent.severedChains) && S.jcEvent.severedChains.length > 0) {
      S.jcEvent.severedChains.forEach((ch) => {
        if (!ch.segs || ch.segs.length === 0) return;
        const next = stepTowardBh(ch.segs[0].x, ch.segs[0].y, false);
        if (!next) return;
        const dx = next.x - ch.segs[0].x;
        const dy = next.y - ch.segs[0].y;
        if (ch.segs.every((s) => Fn.isInMain(s.x + dx, s.y + dy))) {
          ch.segs.forEach((s) => { s.x += dx; s.y += dy; });
        }
      });
      rebuildJcSeveredLookup(S.jcEvent);
    }

    if (!head || !Fn.isInMain || !Fn.isInMain(head.x, head.y)) return;
    if (Fn.isInRickPocketArena && Fn.isInRickPocketArena()) return;
    if (isPhantomPotionActive && isPhantomPotionActive(getGameNow())) return;

    // Каменная кожа (Сыворотка V) полностью сопротивляется гравитационному сдвигу!
    if (S.artRun && S.artRun.superpower === 'stone_skin' && S.artRun.stoneArmor > 0 && S.artRun.stoneArmorActive) {
      Fn.spawnParticles((head.x + 0.5) * S.cellSize, (head.y + 0.5) * S.cellSize, '#94a3b8', 8, 95, 2.5);
      return;
    }

    d.pullCount = (d.pullCount || 0) + 1;
    const stepsCount = d.isHell ? 2 : d.isPain && d.pullCount % 2 === 0 ? 2 : 1;

    for (let stepIdx = 0; stepIdx < stepsCount; stepIdx++) {
      const curHead = S.snake[0];
      if (!curHead) break;
      const dx = d.bhX - curHead.x;
      const dy = d.bhY - curHead.y;
      const minStopDist = d.isHell || d.isPain ? 1 : 2;
      if (Math.abs(dx) + Math.abs(dy) <= minStopDist) break;

      const candidates = [];
      if (Math.abs(dx) >= Math.abs(dy)) {
        if (dx !== 0) candidates.push({ x: Math.sign(dx), y: 0 });
        if (dy !== 0) candidates.push({ x: 0, y: Math.sign(dy) });
      } else {
        if (dy !== 0) candidates.push({ x: 0, y: Math.sign(dy) });
        if (dx !== 0) candidates.push({ x: Math.sign(dx), y: 0 });
      }

      let moved = false;
      for (const stepDir of candidates) {
        const allInside = S.snake.every((seg) => Fn.isInMain(seg.x + stepDir.x, seg.y + stepDir.y));
        if (!allInside) continue;
        const nx = curHead.x + stepDir.x;
        const ny = curHead.y + stepDir.y;
        if (d.bhX === nx && d.bhY === ny) continue;

        S.snake.forEach((seg) => {
          seg.x += stepDir.x;
          seg.y += stepDir.y;
        });
        if (Array.isArray(S.prevSnake)) {
          S.prevSnake.forEach((seg) => {
            seg.x += stepDir.x;
            seg.y += stepDir.y;
          });
        }
        moved = true;
        break;
      }
      if (!moved) break;
    }

    const hx = (S.snake[0].x + 0.5) * S.cellSize;
    const hy = (S.snake[0].y + 0.5) * S.cellSize;
    Fn.spawnParticles(hx, hy, '#c084fc', stepsCount > 1 ? 14 : 10, 130, 3);
    S.shakeIntensity = Math.max(S.shakeIntensity, stepsCount > 1 ? 5 : 3.5);
  }

  function spawnBlackHoleDebris(d, now, count) {
    const cxPx = (d.bhX + 0.5) * S.cellSize;
    const cyPx = (d.bhY + 0.5) * S.cellSize;
    for (let i = 0; i < count; i++) {
      const side = Math.floor(Math.random() * 4);
      let sx = 0;
      let sy = 0;
      if (side === 0) {
        sx = Math.random() * CANVAS_W;
        sy = -12;
      } else if (side === 1) {
        sx = CANVAS_W + 12;
        sy = Math.random() * CANVAS_H;
      } else if (side === 2) {
        sx = Math.random() * CANVAS_W;
        sy = CANVAS_H + 12;
      } else {
        sx = -12;
        sy = Math.random() * CANVAS_H;
      }
      const dist = Math.hypot(cxPx - sx, cyPx - sy);
      const travelMs = Math.max(1050, Math.round(dist / (d.isHell ? 0.25 : 0.19)));
      d.voidDebris.push({
        sx,
        sy,
        startTime: now,
        travelMs,
        curveSign: Math.random() < 0.5 ? 1 : -1,
        rad: S.cellSize * (d.isHell ? 0.42 : 0.36),
        hit: false,
      });
    }
  }

  function applyBlackHoleUniversalGravity(d, now, dt) {
    if (!dt || dt <= 0) return;
    const cs = S.cellSize;
    const cxPx = (d.bhX + 0.5) * cs;
    const cyPx = (d.bhY + 0.5) * cs;
    const basePull = d.isHell ? 148 : d.isPain ? 122 : 96;

    const pullXY = (obj, xKey, yKey, rate, swallowDist = 0, clampMargin = 0) => {
      if (!obj || typeof obj[xKey] !== 'number' || typeof obj[yKey] !== 'number') return false;
      const dx = cxPx - obj[xKey];
      const dy = cyPx - obj[yKey];
      const dist = Math.hypot(dx, dy);
      if (dist > 820) return false;
      if (swallowDist > 0 && dist <= swallowDist) return true;
      if (dist <= 3) return false;
      const ux = dx / dist;
      const uy = dy / dist;
      const proximity = 0.72 + 0.85 * (1 - clamp(dist / 420, 0, 1));
      const step = Math.min(dist - 2, rate * proximity * dt);
      // Лёгкое закручивание по спирали + притяжение к центру
      const swirl = 0.16;
      obj[xKey] += (ux - uy * swirl) * step;
      obj[yKey] += (uy + ux * swirl) * step;
      if (clampMargin > 0) {
        obj[xKey] = clamp(obj[xKey], clampMargin, CANVAS_W - clampMargin);
        obj[yKey] = clamp(obj[yKey], clampMargin, CANVAS_H - clampMargin);
      }
      return false;
    };

    // 1. Зомби и газонокосилки из PvZ
    if (S.pvzEvent) {
      if (Array.isArray(S.pvzEvent.zombies)) {
        for (let i = S.pvzEvent.zombies.length - 1; i >= 0; i--) {
          const z = S.pvzEvent.zombies[i];
          if (pullXY(z, 'x', 'y', basePull * 0.92, cs * 0.85, 0)) {
            Fn.spawnParticles(cxPx, cyPx, '#84cc16', 8, 120, 2.8);
            S.pvzEvent.zombies.splice(i, 1);
          }
        }
      }
      if (Array.isArray(S.pvzEvent.flyingZombies)) {
        S.pvzEvent.flyingZombies.forEach((fz) => pullXY(fz, 'x', 'y', basePull * 1.35, 0, 0));
      }
      if (Array.isArray(S.pvzEvent.mowers)) {
        S.pvzEvent.mowers.forEach((mw) => {
          if (mw.state === 'racing') pullXY(mw, 'x', 'y', basePull * 0.55, 0, 0);
        });
      }
    }

    // 2. Все мини-боссы и их снаряды (Минос, Глаз Ктулху, Близнецы, Санс, Рыцарь, Арена 2)
    if (S.minosEvent) {
      pullXY(S.minosEvent, 'x', 'y', basePull * 0.82, 0, 20);
      if (S.minosEvent.orb) pullXY(S.minosEvent.orb, 'x', 'y', basePull * 1.15, 0, 0);
      if (S.minosEvent.blueSnake) pullXY(S.minosEvent.blueSnake, 'x', 'y', basePull * 1.1, 0, 0);
      if (Array.isArray(S.minosEvent.judgementBolts)) {
        S.minosEvent.judgementBolts.forEach((jb) => {
          pullXY(jb, 'tx', 'ty', basePull * 1.05, 0, cs);
          jb.cx = clamp(Math.floor(jb.tx / cs), 0, S.cols - 1);
          jb.cy = clamp(Math.floor(jb.ty / cs), 0, S.rows - 1);
          if (Array.isArray(jb.bolt)) {
            jb.bolt.forEach((pt, idx) => {
              if (idx > 0) pullXY(pt, 'x', 'y', basePull * 1.4, 0, 0);
            });
          }
        });
      }
    }
    if (S.eyeEvent) pullXY(S.eyeEvent, 'x', 'y', basePull * 0.82, 0, 22);
    if (S.twinsEvent) {
      if (S.twinsEvent.spaz && S.twinsEvent.spaz.alive) pullXY(S.twinsEvent.spaz, 'x', 'y', basePull * 0.82, 0, 22);
      if (S.twinsEvent.ret && S.twinsEvent.ret.alive) pullXY(S.twinsEvent.ret, 'x', 'y', basePull * 0.82, 0, 22);
      if (Array.isArray(S.twinsEvent.fireballs)) S.twinsEvent.fireballs.forEach((fb) => pullXY(fb, 'x', 'y', basePull * 1.15, 0, 0));
      if (Array.isArray(S.twinsEvent.bolts)) S.twinsEvent.bolts.forEach((bt) => pullXY(bt, 'x', 'y', basePull * 1.15, 0, 0));
    }
    if (S.sansEvent && Array.isArray(S.sansEvent.blasters)) {
      S.sansEvent.blasters.forEach((b) => pullXY(b, 'x', 'y', basePull * 0.85, 0, 0));
    }
    if (S.redGauntlet) {
      if (Array.isArray(S.redGauntlet.orbitals)) S.redGauntlet.orbitals.forEach((o) => pullXY(o, 'x', 'y', basePull * 0.9, 0, 0));
    }
    if (S.redGauntlet2) {
      if (Array.isArray(S.redGauntlet2.rollers)) S.redGauntlet2.rollers.forEach((r) => pullXY(r, 'x', 'y', basePull * 0.65, 0, 0));
      if (Array.isArray(S.redGauntlet2.blasters)) S.redGauntlet2.blasters.forEach((b) => pullXY(b, 'x', 'y', basePull * 0.85, 0, 0));
      if (Array.isArray(S.redGauntlet2.ricochets)) S.redGauntlet2.ricochets.forEach((rc) => pullXY(rc, 'x', 'y', basePull * 1.15, 0, 0));
    }
    if (S.redGauntlet3 && Array.isArray(S.redGauntlet3.ricochets)) {
      S.redGauntlet3.ricochets.forEach((rc) => pullXY(rc, 'x', 'y', basePull * 1.15, 0, 0));
    }
    if (S.redGauntlet4) {
      pullXY(S.redGauntlet4, 'kx', 'ky', basePull * 0.78, 0, 20);
      if (Array.isArray(S.redGauntlet4.stars)) S.redGauntlet4.stars.forEach((st) => pullXY(st, 'x', 'y', basePull * 1.15, 0, 0));
      if (Array.isArray(S.redGauntlet4.shards)) S.redGauntlet4.shards.forEach((sh) => pullXY(sh, 'x', 'y', basePull * 1.25, 0, 0));
    }
    if (S.homelanderEvent) {
      pullXY(S.homelanderEvent, 'x', 'y', basePull * 0.78, 0, 24);
      if (Array.isArray(S.homelanderEvent.punches)) {
        S.homelanderEvent.punches.forEach((pn) => pullXY(pn, 'x', 'y', basePull * 1.25, 0, 0));
      }
      if (Array.isArray(S.homelanderEvent.bolts)) {
        S.homelanderEvent.bolts.forEach((jb) => {
          pullXY(jb, 'tx', 'ty', basePull * 1.05, 0, cs);
          jb.cx = clamp(Math.floor(jb.tx / cs), 0, S.cols - 1);
          jb.cy = clamp(Math.floor(jb.ty / cs), 0, S.rows - 1);
          if (Array.isArray(jb.bolt)) {
            jb.bolt.forEach((pt, idx) => { if (idx > 0) pullXY(pt, 'x', 'y', basePull * 1.4, 0, 0); });
          }
        });
      }
    }

    // 3. Ножи Тайм-стопа, Снайпер (прицел и шрапнель), осколки стекла JC, Пинбол, Улитка
    if (S.timeStop && S.timeStop.phase === 'flying' && Array.isArray(S.timeStop.knives)) {
      S.timeStop.knives.forEach((k) => { if (k.active && !k.isRoller) pullXY(k, 'x', 'y', basePull * 1.05, 0, 0); });
    }
    if (S.sniperEvent) {
      if (S.sniperEvent.subPhase === 'track') pullXY(S.sniperEvent, 'rx', 'ry', basePull * 0.72, 0, cs);
      if (Array.isArray(S.sniperEvent.bullets)) {
        S.sniperEvent.bullets.forEach((b) => { if (b.active) pullXY(b, 'x', 'y', basePull * 1.25, 0, 0); });
      }
      if (Array.isArray(S.sniperEvent.explosions)) {
        S.sniperEvent.explosions.forEach((e) => pullXY(e, 'x', 'y', basePull * 0.65, 0, 0));
      }
    }
    if (S.jcEvent && Array.isArray(S.jcEvent.shards)) {
      S.jcEvent.shards.forEach((sh) => pullXY(sh, 'x', 'y', basePull * 1.45, 0, 0));
    }
    if (S.randomEffect && S.randomEffect.kind === 'pinball' && Array.isArray(S.randomEffect.balls)) {
      S.randomEffect.balls.forEach((b) => pullXY(b, 'x', 'y', basePull * 1.15, 0, 0));
    }
    if (S.greenEvent && Array.isArray(S.greenEvent.stormBolts)) {
      S.greenEvent.stormBolts.forEach((bolt) => {
        if (Array.isArray(bolt)) {
          bolt.forEach((pt, idx) => { if (idx > 0) pullXY(pt, 'x', 'y', basePull * 1.4, 0, 0); });
        }
      });
    }
    if (S.artRun) {
      if (S.artRun.snail && S.artifacts && S.artifacts.snailActive) pullXY(S.artRun.snail, 'x', 'y', basePull * 0.9, 0, 12);
      if (S.artRun.goldenMeteor && !S.artRun.goldenMeteor.landed) pullXY(S.artRun.goldenMeteor, 'tx', 'ty', basePull * 0.9, 0, cs);
    }

    // 4. Незакреплённые лут-ингредиенты, частицы и кольца эффектов затягиваются внутрь!
    if (Array.isArray(S.worldDrops)) {
      S.worldDrops.forEach((wd) => pullXY(wd, 'x', 'y', basePull * 0.55, 0, cs));
    }
    if (Array.isArray(S.particles)) {
      S.particles.forEach((pt) => pullXY(pt, 'x', 'y', basePull * 1.55, 0, 0));
    }
    if (Array.isArray(S.rings)) {
      S.rings.forEach((rg) => pullXY(rg, 'x', 'y', basePull * 0.75, 0, 0));
    }
  }

  function updateBlackHoleDisaster(d, now, dt, head) {
    const cxPx = (d.bhX + 0.5) * S.cellSize;
    const cyPx = (d.bhY + 0.5) * S.cellSize;

    if (d.bhPhase === 'warn') {
      if (now - d.bhPhaseAt >= d.warnMs) {
        d.bhPhase = 'active';
        d.bhPhaseAt = now;
        Fn.spawnRing(cxPx, cyPx, '#a855f7', S.cellSize * 3.5);
      }
      return;
    }

    if (d.bhPhase === 'active') {
      // Непрерывное притяжение всего незакреплённого в мире к чёрной дыре!
      applyBlackHoleUniversalGravity(d, now, dt);
      if (head && Fn.isInMain && Fn.isInMain(head.x, head.y)) {
        if (Math.hypot(head.x - d.bhX, head.y - d.bhY) <= (d.coreKillDist || 1.15)) {
          Fn.damagePlayer(now, 1);
          if (!S.disaster || S.state !== 'playing') return;
        }
      }

      if (now >= d.nextPullAt) {
        applyBlackHoleGravityPull(d, now, head);
        d.nextPullAt = now + d.pullInterval;
      }

      // На БОЛЬ и АД к воронке с краёв арены затягивает опасные осколки пустоты
      if (d.debrisInterval > 0 && now >= d.nextDebrisAt && now - d.bhPhaseAt < d.activeMs - 900) {
        d.nextDebrisAt = now + d.debrisInterval;
        spawnBlackHoleDebris(d, now, d.isHell ? 3 : 2);
      }

      if (d.voidDebris && d.voidDebris.length > 0) {
        d.voidDebris.forEach((db) => {
          if (db.hit) return;
          const t = clamp((now - db.startTime) / db.travelMs, 0, 1);
          const ang = Math.atan2(cyPx - db.sy, cxPx - db.sx) + db.curveSign * (1 - t) * 0.45;
          const px = lerp(db.sx, cxPx, t * t * 0.35 + t * 0.65) + Math.cos(ang + Math.PI / 2) * Math.sin(t * Math.PI) * 26 * db.curveSign;
          const py = lerp(db.sy, cyPx, t * t * 0.35 + t * 0.65) + Math.sin(ang + Math.PI / 2) * Math.sin(t * Math.PI) * 26 * db.curveSign;
          db.x = px;
          db.y = py;
          if (t < 0.96 && head && Fn.isInMain && Fn.isInMain(head.x, head.y)) {
            const hx = (head.x + 0.5) * S.cellSize;
            const hy = (head.y + 0.5) * S.cellSize;
            if (Math.hypot(hx - px, hy - py) <= db.rad + S.cellSize * 0.32) {
              db.hit = true;
              Fn.spawnParticles(px, py, '#e879f9', 10, 140, 3);
              Fn.damagePlayer(now, 1, { parryable: true });
            }
          }
        });
        if (!S.disaster || S.state !== 'playing') return;
        d.voidDebris = d.voidDebris.filter((db) => !db.hit && now - db.startTime < db.travelMs);
      }

      if (now - d.bhPhaseAt >= d.activeMs) {
        d.bhPhase = 'collapse_warn';
        d.bhPhaseAt = now;
        d.voidDebris = [];
        if (window.SnakeAudio.playTimerTick) window.SnakeAudio.playTimerTick(true);
      }
      return;
    }

    if (d.bhPhase === 'collapse_warn') {
      if (now - d.bhPhaseAt >= d.collapseWarnMs) {
        d.bhPhase = 'explode';
        d.bhPhaseAt = now;
        d.blastWaves = [];
        const waveGap = d.isHell ? 145 : 175;
        for (let w = 0; w < (d.blastTotal || 1); w++) {
          d.blastWaves.push({
            startAt: now + w * waveGap,
            duration: d.isHell ? 560 : 600,
            hit: false,
            fxPlayed: false,
          });
        }
        d.blastRays = Array.from({ length: d.isHell ? 22 : 16 }, (_, idx) => ({
          angle: (idx / (d.isHell ? 22 : 16)) * Math.PI * 2 + (Math.random() - 0.5) * 0.16,
          lenMult: 0.72 + Math.random() * 0.48,
          width: 2 + Math.random() * 3.5,
        }));
      }
      return;
    }

    if (d.bhPhase === 'explode') {
      let anyHit = false;
      d.blastWaves.forEach((bw) => {
        if (now < bw.startAt) return;
        if (!bw.fxPlayed) {
          bw.fxPlayed = true;
          if (window.SnakeAudio.playBlackHoleExplode) window.SnakeAudio.playBlackHoleExplode();
          S.impactFrameUntil = getGameNow() + 145;
          S.shakeIntensity = Math.max(S.shakeIntensity, d.isHell ? 18 : 16);
          S.flashColor = '#f0abfc';
          S.flashAlpha = 0.58;
          Fn.spawnParticles(cxPx, cyPx, '#e879f9', 40, 280, 4.5);
          Fn.spawnParticles(cxPx, cyPx, '#ffffff', 22, 320, 3.5);
          Fn.spawnParticles(cxPx, cyPx, '#818cf8', 18, 220, 3.8);
          Fn.spawnRing(cxPx, cyPx, '#ffffff', d.maxRingR * 0.55);
          Fn.spawnRing(cxPx, cyPx, '#a855f7', d.maxRingR * 0.85);
        }
        const t = clamp((now - bw.startAt) / bw.duration, 0, 1);
        const ringR = lerp(S.cellSize * 0.6, d.maxRingR, easeOutCubic(t));
        const halfBand = d.ringThickness * 0.5;
        if (!bw.hit && t < 1 && head && Fn.isInMain && Fn.isInMain(head.x, head.y)) {
          const hx = (head.x + 0.5) * S.cellSize;
          const hy = (head.y + 0.5) * S.cellSize;
          const distPx = Math.hypot(hx - cxPx, hy - cyPx);
          if (distPx >= ringR - halfBand && distPx <= ringR + halfBand) {
            bw.hit = true;
            anyHit = true;
            Fn.damagePlayer(now, 1, { parryable: true });
          }
        }
      });
      if (!S.disaster || S.state !== 'playing') return;

      const allDone = d.blastWaves.every((bw) => now - bw.startAt >= bw.duration);
      if (allDone) {
        if (!anyHit && Fn.triggerHealAction) Fn.triggerHealAction('dodge', now);
        Fn.tryDropIngredient('dark_crystal', cxPx, cyPx, 0.28);
        if (Fn.grantEddi) Fn.grantEddi(d.isHell ? 360 : d.isPain ? 320 : 280);
        S.disaster = null;
      }
    }
  }

  function updateRiftDisaster(d, now, head) {
    // Постоянная проверка столкновения с любым из оставшихся открытых разломов!
    if (head && Fn.isInMain && Fn.isInMain(head.x, head.y) && d.riftSet && d.riftSet.size > 0) {
      const hKey = `${head.x},${head.y}`;
      if (d.riftSet.has(hKey)) {
        d.riftSet.delete(hKey);
        d.activeRifts.forEach((rf) => {
          rf.cells = rf.cells.filter((c) => c.x !== head.x || c.y !== head.y);
          rf.keySet.delete(hKey);
        });
        rebuildRiftCells(d);
        Fn.spawnParticles((head.x + 0.5) * S.cellSize, (head.y + 0.5) * S.cellSize, '#f97316', 14, 150, 3.5);
        Fn.damagePlayer(now, 1);
        if (!S.disaster || S.state !== 'playing') return;
      }
    }

    // Обновляем летящие камни
    if (d.rocks && d.rocks.length > 0) {
      d.rocks.forEach((rk) => {
        if (!rk.impacted && now >= rk.startTime && now - rk.startTime >= rk.fallDuration) {
          rk.impacted = true;
          const rx = (rk.tx + 0.5) * S.cellSize;
          const ry = (rk.ty + 0.5) * S.cellSize;
          if (window.SnakeAudio.playRockImpact) window.SnakeAudio.playRockImpact();
          Fn.spawnParticles(rx, ry, '#a8a29e', 10, 145, 3.2);
          Fn.spawnParticles(rx, ry, '#fb923c', 5, 95, 2.3);
          Fn.spawnRing(rx, ry, '#fed7aa', S.cellSize * 1.25);
          if (head && head.x === rk.tx && head.y === rk.ty) {
            Fn.damagePlayer(now, 1, { parryable: true });
          } else if (head && Math.hypot(head.x - rk.tx, head.y - rk.ty) <= 1.6 && Fn.triggerHealAction) {
            Fn.triggerHealAction('dodge', now);
          }
        }
      });
      if (!S.disaster || S.state !== 'playing') return;
    }

    if (d.wavePhase === 'warn') {
      if (now - d.wavePhaseAt >= d.warnMs) {
        d.wavePhase = 'erupt';
        d.wavePhaseAt = now;
        if (window.SnakeAudio.playRiftCrack) window.SnakeAudio.playRiftCrack();
        S.shakeIntensity = Math.max(S.shakeIntensity, d.isHell ? 15 : 13);
        S.flashColor = '#fb923c';
        S.flashAlpha = 0.28;

        const newlyCracked = [];
        d.pendingRifts.forEach((pr) => {
          const rf = {
            polyline: pr.polyline,
            cells: pr.cells,
            keySet: new Set(pr.cells.map((c) => `${c.x},${c.y}`)),
          };
          d.activeRifts.push(rf);
          newlyCracked.push(rf);
        });
        d.pendingRifts = [];
        d.warnCells = [];

        // Ограничиваем число одновременных разломов (3 обычно, 4 на Аду)
        while (d.activeRifts.length > d.maxActiveRifts) {
          d.activeRifts.shift();
        }
        rebuildRiftCells(d);

        // Запускаем камни и осколки из каждого нового разлома
        const rocksPerRift = d.isHell ? 5 : d.isPain ? 5 : 4;
        newlyCracked.forEach((rf) => {
          spawnRiftRocksBurstFrom(rf.polyline, d, now, rocksPerRift);
          if (rf.polyline) {
            rf.polyline.forEach((pt, idx) => {
              if (idx % 3 === 0) {
                Fn.spawnParticles(pt.x, pt.y, '#fb923c', 5, 140, 2.8);
                Fn.spawnParticles(pt.x, pt.y, '#78716c', 4, 110, 2.4);
              }
            });
          }
        });
        d.lastNewlyCracked = newlyCracked;
      }
      return;
    }

    if (d.wavePhase === 'erupt') {
      const elapsed = now - d.wavePhaseAt;
      if (!d.burst2Spawned && elapsed >= 250) {
        d.burst2Spawned = true;
        const rocksPerRift2 = d.isHell ? 3 : 2;
        (d.lastNewlyCracked || []).forEach((rf) => {
          spawnRiftRocksBurstFrom(rf.polyline, d, now, rocksPerRift2);
        });
      }

      if (elapsed >= d.eruptMs && d.rocks.every((rk) => rk.impacted)) {
        d.wave++;
        if (d.wave >= d.totalWaves) {
          const drop = d.cells[Math.floor(d.cells.length / 2)] || head || { x: Math.floor(S.cols / 2), y: Math.floor(S.rows / 2) };
          Fn.tryDropIngredient('meteor_shard', (drop.x + 0.5) * S.cellSize, (drop.y + 0.5) * S.cellSize, 0.3);
          if (Fn.grantEddi) Fn.grantEddi(d.isHell ? 360 : d.isPain ? 320 : 290);
          S.disaster = null;
        } else {
          startNextRiftWave(d, now);
        }
      }
    }
  }

  function updateFloweyDisaster(d, now, head) {
    const cs = S.cellSize;
    const fxPx = (d.fx + 0.5) * cs;
    const fyPx = (d.fy + 0.5) * cs;

    if (d.phase === 'emerge') {
      if (now - d.phaseAt >= d.emergeMs) {
        d.phase = 'active';
        d.phaseAt = now;
        Fn.spawnRing(fxPx, fyPx, '#fde047', cs * 2.6);
        Fn.spawnParticles(fxPx, fyPx, '#854d0e', 12, 130, 3);
      }
      return;
    }

    if (d.phase === 'retreat') {
      if (now - d.phaseAt >= d.retreatMs) {
        Fn.tryDropIngredient('dark_crystal', fxPx, fyPx, 0.25);
        if (Fn.grantEddi) Fn.grantEddi(d.isHell ? 360 : d.isPain ? 320 : 280);
        S.disaster = null;
      }
      return;
    }

    // Проверка наезда прямо на самого Флауи в центре
    if (head && Fn.isInMain && Fn.isInMain(head.x, head.y) && head.x === d.fx && head.y === d.fy) {
      Fn.damagePlayer(now, 1);
      if (!S.disaster || S.state !== 'playing') return;
    }

    // Смена узоров цветов
    if (d.waveIdx < d.maxFlowerWaves && now >= d.nextFlowerWaveAt) {
      d.nextFlowerWaveAt = now + d.flowerWaveInterval;
      spawnFloweyFlowerWave(d, now);
    }

    // Атаки белыми лепестками («дружелюбные пули»)
    if (now >= d.nextPetalAt && now - d.phaseAt < d.activeMs - 1100) {
      d.nextPetalAt = now + d.petalInterval;
      spawnFloweyPetalAttack(d, now, head);
    }

    // Обработка контакта змейки с расцветшими цветами на поле
    if (head && Fn.isInMain && Fn.isInMain(head.x, head.y)) {
      const fIdx = d.flowers.findIndex((f) => f.x === head.x && f.y === head.y && now >= f.bloomAt);
      if (fIdx !== -1) {
        const fl = d.flowers[fIdx];
        d.flowers.splice(fIdx, 1);
        const px = (fl.x + 0.5) * cs;
        const py = (fl.y + 0.5) * cs;

        if (fl.kind === 'heal') {
          if (window.SnakeAudio.playFloweyBuff) window.SnakeAudio.playFloweyBuff();
          Fn.spawnParticles(px, py, '#4ade80', 14, 150, 3.5);
          Fn.spawnRing(px, py, '#bbf7d0', cs * 2.2);
          const pct = Math.round(d.healBonus * 100);
          if (S.hearts < U.getMaxHearts()) {
            S.healProgress = Math.min(1, S.healProgress + d.healBonus);
            Fn.showEventToast('🌿 Целебный цветок!', `+${pct}% к шкале хила!`, '#4ade80');
          } else {
            const pts = Math.round(80 * getDifficulty().scoreMult);
            S.score += pts;
            Fn.showEventToast('🌿 Целебный цветок!', `Полное HP! +${pts} очков`, '#4ade80');
          }
        } else if (fl.kind === 'speed') {
          if (window.SnakeAudio.playFloweyBuff) window.SnakeAudio.playFloweyBuff();
          Fn.spawnParticles(px, py, '#38bdf8', 14, 150, 3.5);
          Fn.spawnRing(px, py, '#bae6fd', cs * 2.2);
          S.floweySpeedUntil = getGameNow() + d.speedDurMs;
          S.floweySpeedMult = d.speedMult;
          if (Fn.getEffectiveTickMs) S.tickMs = Fn.getEffectiveTickMs();
          Fn.showEventToast('💠 Цветок скорости!', `Ускорение ×${d.speedMult.toFixed(2)} на ${(d.speedDurMs / 1000).toFixed(1)}с!`, '#38bdf8');
        } else {
          // Ядовитый / шипастый цветок
          if (window.SnakeAudio.playFloweyPoison) window.SnakeAudio.playFloweyPoison();
          Fn.spawnParticles(px, py, '#a855f7', 14, 160, 3.5);
          Fn.spawnParticles(px, py, '#f43f5e', 10, 140, 3);
          Fn.spawnRing(px, py, '#be123c', cs * 2.0);
          if (d.poisonBurnMs > 0 && Fn.applyPlayerBurn) {
            Fn.applyPlayerBurn(now, d.poisonBurnMs);
          }
          // На Боль и Ад ядовитый цветок выпускает веер шипов!
          if (d.poisonThornCount > 0) {
            const tSpd = d.isHell ? 195 : 155;
            for (let ti = 0; ti < d.poisonThornCount; ti++) {
              const ta = (ti / d.poisonThornCount) * Math.PI * 2 + (d.poisonThornCount === 4 ? 0 : Math.PI / 6);
              d.thorns.push({
                x: px,
                y: py,
                vx: Math.cos(ta) * tSpd,
                vy: Math.sin(ta) * tSpd,
                spawnedAt: now,
                lastUpdateAt: now,
                hit: false,
              });
            }
          }
          // На Аду остаётся ядовитая лужа
          if (d.isHell) {
            d.spores.push({ x: fl.x, y: fl.y, until: now + 2100 });
          }
          Fn.damagePlayer(now, 1);
          if (!S.disaster || S.state !== 'playing') return;
        }
      }
    }

    // Проверка ядовитых спор (на Аду)
    if (d.spores.length > 0) {
      d.spores = d.spores.filter((sp) => sp.until > now);
      if (head && Fn.isInMain && Fn.isInMain(head.x, head.y) && d.spores.some((sp) => sp.x === head.x && sp.y === head.y)) {
        Fn.damagePlayer(now, 1);
        if (!S.disaster || S.state !== 'playing') return;
      }
    }

    // Движение белых лепестков
    const hx = head ? (head.x + 0.5) * cs : -999;
    const hy = head ? (head.y + 0.5) * cs : -999;
    const hitR = cs * 0.48;

    d.petals.forEach((p) => {
      if (p.hit || now < p.spawnedAt) return;
      const dt = Math.min(0.06, Math.max(0, (now - p.lastUpdateAt) / 1000));
      p.lastUpdateAt = now;
      if (p.mode === 'radial' || now >= (p.moveAt || 0)) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      if (p.mode === 'ring' && now >= (p.moveAt || 0)) {
        if (Math.hypot(p.x - p.tx, p.y - p.ty) <= cs * 0.35) {
          p.hit = true;
          return;
        }
      }
      if (head && Fn.isInMain && Fn.isInMain(head.x, head.y) && Math.hypot(hx - p.x, hy - p.y) <= hitR) {
        p.hit = true;
        Fn.spawnParticles(p.x, p.y, '#ffffff', 8, 120, 2.5);
        Fn.damagePlayer(now, 1, { parryable: true });
      }
    });
    if (!S.disaster || S.state !== 'playing') return;
    d.petals = d.petals.filter((p) => !p.hit && p.x >= -30 && p.x <= CANVAS_W + 30 && p.y >= -30 && p.y <= CANVAS_H + 30);

    // Движение шипов (на Боль и Ад)
    d.thorns.forEach((th) => {
      if (th.hit) return;
      const dt = Math.min(0.06, Math.max(0, (now - th.lastUpdateAt) / 1000));
      th.lastUpdateAt = now;
      th.x += th.vx * dt;
      th.y += th.vy * dt;
      if (head && Fn.isInMain && Fn.isInMain(head.x, head.y) && Math.hypot(hx - th.x, hy - th.y) <= cs * 0.44) {
        th.hit = true;
        Fn.damagePlayer(now, 1, { parryable: true });
      }
    });
    if (!S.disaster || S.state !== 'playing') return;
    d.thorns = d.thorns.filter((th) => !th.hit && th.x >= -24 && th.x <= CANVAS_W + 24 && th.y >= -24 && th.y <= CANVAS_H + 24);

    if (now - d.phaseAt >= d.activeMs) {
      d.phase = 'retreat';
      d.phaseAt = now;
      d.evilUntil = now + d.retreatMs;
      d.flowers = [];
      d.petals = [];
      d.thorns = [];
      d.spores = [];
      if (window.SnakeAudio.playFloweyLaugh) window.SnakeAudio.playFloweyLaugh();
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

    const hidden = Boolean(Fn.isTargetHidden ? Fn.isTargetHidden(getGameNow()) : (Fn.isInvisActive && Fn.isInvisActive(getGameNow())));
    const canLock = aimAtPlayer && !hidden;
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

  function completeSansEvent(toastText = '💀 Санс отступил!') {
    if (!S.sansEvent) return;
    Fn.tryDropIngredient('bone_dust', CANVAS_W / 2, CANVAS_H / 2, S.runTookDamageInSans ? 0.50 : 1.0);
    if (!S.runTookDamageInSans && ['normal', 'hard', 'pain', 'hell'].includes(S.settings.difficulty) && Fn.unlockAchievement) {
      Fn.unlockAchievement('stronger_than_you');
    }
    if (Fn.recordStageClear) Fn.recordStageClear('sans', 'Санс');
    if (Fn.grantEddi) Fn.grantEddi(600);
    S.sansEvent = null;
    eventTimerBadge.classList.add('hidden');
    if (toastText) Fn.showEventToast('🏆 Санс повержен!', toastText, '#38bdf8');
  }

  function completeMinosEvent() {
    if (!S.minosEvent) return;
    Fn.tryDropIngredient('minos_crown', S.minosEvent.x, S.minosEvent.y, 0.50);
    if (['pain', 'hell'].includes(S.settings.difficulty) && Fn.unlockAchievement) {
      Fn.unlockAchievement('is_that_minos');
    }
    if (Fn.recordStageClear) Fn.recordStageClear('minos', 'Минос Прайм');
    if (Fn.grantEddi) Fn.grantEddi(700);
    S.minosEvent = null;
    eventTimerBadge.classList.add('hidden');
  }

  function completeEyeEvent() {
    if (!S.eyeEvent) return;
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
  }

  function killTwinsEye(side) {
    if (!S.twinsEvent) return true;
    const spaz = S.twinsEvent.spaz;
    const ret = S.twinsEvent.ret;
    const victim = side === 'spaz' ? spaz : ret;
    const other = side === 'spaz' ? ret : spaz;
    if (!victim || !victim.alive) return false;
    victim.alive = false;
    victim.hp = 0;
    victim.combatHp = 0;
    Fn.spawnParticles(victim.x, victim.y, side === 'spaz' ? '#30d158' : '#ff3b30', 30, 230, 5);
    window.SnakeAudio.playEyeRoar(true);
    updateTwinsBadge();
    if (!spaz.alive && !ret.alive) {
      Fn.tryDropIngredient('eye_retina', victim.x, victim.y, 0.70);
      if (Fn.recordStageClear) Fn.recordStageClear('twins');
      if (Fn.grantEddi) Fn.grantEddi(900);
      S.twinsEvent = null;
      eventTimerBadge.classList.add('hidden');
      Fn.showEventToast('🏆 Близнецы повержены!', 'Спазматизм и Ретинайзер уничтожены!', '#30d158');
      return true;
    }
    if (other && other.alive && !other.enraged) {
      other.enraged = true;
      Fn.showEventToast(
        side === 'spaz' ? '👁️⚡ РЕТИНАЙЗЕР В ЯРОСТИ!' : '👁️🔥 СПАЗМАТИЗМ В ЯРОСТИ!',
        side === 'spaz' ? 'Теперь стреляет ещё и смертельным лазером!' : 'Стал быстрее, чаще дышит огнём и усилились атаки!',
        side === 'spaz' ? '#ff3b30' : '#30d158'
      );
    }
    return false;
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
        completeSansEvent('');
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
        completeSansEvent('');
      }
    }
  }

  function startBlueReferenceEvent(now, hard3x = false) {
    if (S.blueBossBag.length === 0) {
      S.blueBossBag = ['sans', 'minos', 'eye', 'pvz', 'judgement_cut', 'homelander'];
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
    } else if (boss === 'pvz') {
      Fn.showEventToast(`🧟 ${mult}PLANTS VS ZOMBIES`, 'Зомби идут справа налево — газонокосилки спасут ряд!', '#4ade80');
      startPvzEvent(now, hard3x);
    } else if (boss === 'judgement_cut') {
      Fn.showEventToast(`⚡ ${mult}JUDGEMENT CUT END (DMC5)`, 'Время замедляется! Уйди с линий разрезов Ямато!', '#38bdf8');
      startJudgementCutEvent(now, hard3x);
    } else if (boss === 'homelander') {
      Fn.showEventToast(`🦸 ${mult}ХОУМЛЕНДЕР (The Boys)`, 'Уклоняйся от атак и бей его, когда он красуется бицепсами!', '#ef4444');
      startHomelanderEvent(now, hard3x);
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
    const realHx = (head.x + 0.5) * S.cellSize;
    const realHy = (head.y + 0.5) * S.cellSize;
    const aim = Fn.getAimTargetPx ? Fn.getAimTargetPx(realHx, realHy, 'random') : { x: realHx, y: realHy, hidden: false };
    const hx = aim.hidden ? aim.x : aim.x + S.dir.x * S.cellSize * 1.1;
    const hy = aim.hidden ? aim.y : aim.y + S.dir.y * S.cellSize * 1.1;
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
      completeMinosEvent();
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
      const aimJ = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'random') : { x: hx, y: hy, hidden: false };
      S.minosEvent.target = {
        x: clamp(aimJ.hidden ? aimJ.x : aimJ.x + S.dir.x * S.cellSize * 1.2, 24, CANVAS_W - 24),
        y: clamp(aimJ.hidden ? aimJ.y : aimJ.y + S.dir.y * S.cellSize * 1.2, 24, CANVAS_H - 24),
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
    const mAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'minos') : { x: hx, y: hy, hidden: false };
    const mAx = mAim.x;
    const mAy = mAim.y;

    S.minosEvent.afterimages = S.minosEvent.afterimages.filter((a) => a.until > now);

    // Независимое преследование синей змеи после THY END IS NOW (3 секунды)
    if (S.minosEvent.blueSnake) {
      const bs = S.minosEvent.blueSnake;
      bs.trail.push({ x: bs.x, y: bs.y, until: now + 260 });
      bs.trail = bs.trail.filter((tr) => tr.until > now);

      const desiredAngle = Math.atan2(mAy - bs.y, mAx - bs.x);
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
          const angle = Math.atan2(mAy - S.minosEvent.y, mAx - S.minosEvent.x);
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
        const angle = Math.atan2(mAy - S.minosEvent.y, mAx - S.minosEvent.x);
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
        const desiredAngle = Math.atan2(mAy - orb.y, mAx - orb.x);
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
    const eyeAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'eye') : { x: hx, y: hy, hidden: false };
    const ax = eyeAim.x;
    const ay = eyeAim.y;
    const isPhase2 = S.eyeEvent.hp <= Math.ceil(S.eyeEvent.maxHp / 2);
    const rage = S.eyeEvent.maxHp - S.eyeEvent.hp; // 0..5

    S.eyeEvent.afterimages = S.eyeEvent.afterimages.filter((a) => a.until > now);

    if (S.eyeEvent.phase === 'intro') {
      S.eyeEvent.angle = Math.atan2(ay - S.eyeEvent.y, ax - S.eyeEvent.x);
      if (now - S.eyeEvent.phaseStart >= 900) {
        S.eyeEvent.phase = 'hover';
        S.eyeEvent.phaseStart = now;
      }
    } else if (S.eyeEvent.phase === 'hover') {
      const spd = Math.sqrt(getDifficulty().attackSpeedMult);
      const hoverDuration = Math.max(450, Math.round((1200 - rage * 100) / spd));
      const hoverSpeed = (105 + rage * 13) * spd;
      const targetAngle = Math.atan2(ay - S.eyeEvent.y, ax - S.eyeEvent.x);
      S.eyeEvent.angle = targetAngle;
      S.eyeEvent.x += Math.cos(targetAngle) * hoverSpeed * dt;
      S.eyeEvent.y += Math.sin(targetAngle) * hoverSpeed * dt;

      if (Math.hypot(hx - S.eyeEvent.x, hy - S.eyeEvent.y) < S.cellSize * 0.9) {
        Fn.damagePlayer(now, 1, { parryable: true });
        if (!S.eyeEvent || S.state !== 'playing') return;
      }

      if (now - S.eyeEvent.phaseStart >= hoverDuration) {
        S.eyeEvent.dashAngle = Math.atan2(ay - S.eyeEvent.y, ax - S.eyeEvent.x);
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
      S.eyeEvent.dashAngle = Math.atan2(ay - S.eyeEvent.y, ax - S.eyeEvent.x);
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
        if (typeof S.eyeEvent.combatHp === 'number') {
          S.eyeEvent.combatHp = Math.max(0, Math.min(S.eyeEvent.combatHp, (S.eyeEvent.hp / Math.max(1, S.eyeEvent.maxHp)) * (S.eyeEvent.combatMaxHp || 50)));
        }
        Fn.triggerHealAction('boss_hit', now);
        S.shakeIntensity = Math.max(S.shakeIntensity, 12);
        Fn.spawnParticles(S.eyeEvent.x, S.eyeEvent.y, '#ff3b30', 18, 190, 4);
        Fn.spawnRing(S.eyeEvent.x, S.eyeEvent.y, '#ffffff', 36);
        window.SnakeAudio.playEyeWallHit();

        if (S.eyeEvent.hp <= 0) {
          completeEyeEvent();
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
      const spazAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'spaz') : { x: hx, y: hy, hidden: false };
      const sxAim = spazAim.x;
      const syAim = spazAim.y;
      const isP2 = spaz.hp <= 4;
      const rage = spaz.maxHp - spaz.hp; // 0..7
      const enrageMult = spaz.enraged ? 1.24 : 1;

      if (spaz.phase === 'intro') {
        spaz.angle = Math.atan2(syAim - spaz.y, sxAim - spaz.x);
        if (now - spaz.phaseStart >= 900) {
          spaz.phase = 'hover';
          spaz.phaseStart = now;
        }
      } else if (spaz.phase === 'hover') {
        const hoverDur = Math.max(420, Math.round((1050 - rage * 65) / (spdScale * enrageMult)));
        const hoverSpd = (130 + rage * 14) * spdScale * enrageMult;
        const targetAngle = Math.atan2(syAim - spaz.y, sxAim - spaz.x);
        spaz.angle = targetAngle;
        spaz.x = clamp(spaz.x + Math.cos(targetAngle) * hoverSpd * dt, margin, CANVAS_W - margin);
        spaz.y = clamp(spaz.y + Math.sin(targetAngle) * hoverSpd * dt, margin, CANVAS_H - margin);

        if (Math.hypot(hx - spaz.x, hy - spaz.y) < S.cellSize * 0.9) {
          Fn.damagePlayer(now, 1, { parryable: true });
          if (!S.twinsEvent || S.state !== 'playing') return;
        }

        if (now - spaz.phaseStart >= hoverDur) {
          spaz.dashAngle = Math.atan2(syAim - spaz.y, sxAim - spaz.x);
          spaz.angle = spaz.dashAngle;
          spaz.chainDashesLeft = isP2 ? (spaz.enraged ? 4 : 3) : 1;
          spaz.phase = 'dash_warn';
          spaz.phaseStart = now;
        }
      } else if (spaz.phase === 'dash_warn') {
        spaz.dashAngle = Math.atan2(syAim - spaz.y, sxAim - spaz.x);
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
          if (typeof spaz.combatHp === 'number') {
            spaz.combatHp = Math.max(0, Math.min(spaz.combatHp, (spaz.hp / Math.max(1, spaz.maxHp)) * (spaz.combatMaxHp || 50)));
          }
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
            if (killTwinsEye('spaz')) return;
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

      const retAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'ret') : { x: hx, y: hy, hidden: false };
      const rxAim = retAim.x;
      const ryAim = retAim.y;
      if (ret.phase === 'intro') {
        ret.angle = Math.atan2(ryAim - ret.y, rxAim - ret.x);
        if (now - ret.phaseStart >= 900) {
          ret.phase = isP2 ? 'laser_hover' : 'hover';
          ret.phaseStart = now;
        }
      } else if (!isP2) {
        // Фаза 1: держится на дистанции и делает редкие длинные рывки (стена сносит 2 HP!)
        if (ret.phase === 'hover') {
          const toPlayerAngle = Math.atan2(ryAim - ret.y, rxAim - ret.x);
          ret.angle = toPlayerAngle;
          const dist = Math.hypot(rxAim - ret.x, ryAim - ret.y);
          const moveSpd = 120 * spdScale;
          let moveAngle = toPlayerAngle + Math.PI * 0.45;
          if (dist < 165) moveAngle = toPlayerAngle + Math.PI;
          else if (dist > 255) moveAngle = toPlayerAngle;
          ret.x = clamp(ret.x + Math.cos(moveAngle) * moveSpd * dt, margin, CANVAS_W - margin);
          ret.y = clamp(ret.y + Math.sin(moveAngle) * moveSpd * dt, margin, CANVAS_H - margin);

          if (now - ret.phaseStart >= 2100) {
            ret.dashAngle = Math.atan2(ryAim - ret.y, rxAim - ret.x);
            ret.angle = ret.dashAngle;
            ret.phase = 'dash_warn';
            ret.phaseStart = now;
          }
        } else if (ret.phase === 'dash_warn') {
          ret.dashAngle = Math.atan2(ryAim - ret.y, rxAim - ret.x);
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
            if (typeof ret.combatHp === 'number') {
              ret.combatHp = Math.max(0, Math.min(ret.combatHp, (ret.hp / Math.max(1, ret.maxHp)) * (ret.combatMaxHp || 50)));
            }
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
              if (killTwinsEye('ret')) return;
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
        const toPlayerAngle = Math.atan2(ryAim - ret.y, rxAim - ret.x);
        if (ret.beamPhase === 'idle') {
          ret.angle = toPlayerAngle;
        }
        const dist = Math.hypot(rxAim - ret.x, ryAim - ret.y);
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
          const bAngle = Math.atan2(ryAim - ret.y, rxAim - ret.x) + (Math.random() - 0.5) * 0.14;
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
              ret.beamAngle = Math.atan2(ryAim - ret.y, rxAim - ret.x);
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
        if (typeof ret.combatHp === 'number') {
          ret.combatHp = Math.max(0, Math.min(ret.combatHp, (ret.hp / Math.max(1, ret.maxHp)) * (ret.combatMaxHp || 50)));
        }
        Fn.triggerHealAction('boss_hit', now);
        S.shakeIntensity = Math.max(S.shakeIntensity, 8);
        Fn.spawnParticles(ret.x, ret.y, '#ff3b30', 16, 180, 3.5);
        Fn.spawnRing(ret.x, ret.y, '#ffffff', 30);
        window.SnakeAudio.playEyeWallHit();
        updateTwinsBadge();
        if (ret.hp <= 0) {
          if (killTwinsEye('ret')) return false;
        }
        return false;
      }

      return true;
    });
  }

  function startPvzEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('pvz');
    const diffId = S.settings.difficulty;
    const isPain = diffId === 'pain';
    const isHell = diffId === 'hell';
    const diff = getDifficulty();
    const cs = S.cellSize;
    const laneCount = 5;
    const laneH = CANVAS_H / laneCount;

    const mowers = Array.from({ length: laneCount }, (_, lane) => ({
      lane,
      x: cs * 1.15,
      y: (lane + 0.5) * laneH,
      state: 'idle', // 'idle' | 'racing' | 'cooldown'
      respawnAt: 0,
      speed: 520,
    }));

    const duration = hard3x ? 16500 : isHell ? 15500 : 14000;
    const spawnInterval = isHell
      ? hard3x ? 310 : 400
      : isPain
      ? hard3x ? 420 : 540
      : Math.max(480, Math.round((hard3x ? 620 : 880) / diff.attackSpeedMult));

    S.pvzEvent = {
      startTime: now,
      duration,
      hard3x,
      isPain,
      isHell,
      laneCount,
      laneH,
      mowers,
      zombies: [],
      flyingZombies: [],
      nextSpawnAt: now + 900,
      spawnInterval,
      nextGroanAt: now + 1800,
      mowedCount: 0,
      lastLane: -1,
    };

    eventTimerBadge.textContent = `🧟 PvZ ${(duration / 1000).toFixed(1)}с`;
    eventTimerBadge.classList.remove('hidden');
    if (window.SnakeAudio.playPvzStart) window.SnakeAudio.playPvzStart();
  }

  function spawnPvzZombie(p, now) {
    const diffId = S.settings.difficulty;
    const diff = getDifficulty();
    let lane = Math.floor(Math.random() * p.laneCount);
    if (lane === p.lastLane && Math.random() < 0.65) {
      lane = (lane + 1 + Math.floor(Math.random() * (p.laneCount - 1))) % p.laneCount;
    }
    p.lastLane = lane;

    const r = Math.random();
    let kind = 'basic';
    if (p.isHell && r < 0.34) kind = 'football';
    else if ((p.isPain || diffId === 'hard') && r < 0.24) kind = 'football';
    else if (r < 0.48) kind = 'bucket';
    else if (r < 0.76) kind = 'cone';

    const baseSpd =
      kind === 'football'
        ? p.isHell ? 168 : p.isPain ? 148 : 132
        : kind === 'cone'
        ? p.isHell ? 98 : 82
        : kind === 'bucket'
        ? p.isHell ? 92 : 76
        : p.isHell ? 105 : 86;

    const speed = baseSpd * Math.sqrt(diff.attackSpeedMult) * (p.hard3x ? 1.12 : 1);
    const laneY = (lane + 0.5) * p.laneH + (Math.random() - 0.5) * (p.laneH * 0.22);

    p.zombies.push({
      kind,
      lane,
      x: CANVAS_W + 28,
      y: laneY,
      speed,
      animPhase: Math.random() * 1000,
      hitCdUntil: 0,
    });
  }

  function updatePvzEvent(now, dt) {
    const p = S.pvzEvent;
    if (!p || S.state !== 'playing') return;

    const elapsed = now - p.startTime;
    const rem = Math.max(0, (p.duration - elapsed) / 1000);
    eventTimerBadge.textContent = `🧟 PvZ ${rem.toFixed(1)}с`;

    // Спавн зомби справа
    if (elapsed < p.duration - 1800 && now >= p.nextSpawnAt) {
      p.nextSpawnAt = now + p.spawnInterval;
      spawnPvzZombie(p, now);
      if ((p.isHell || p.hard3x) && Math.random() < 0.45) {
        spawnPvzZombie(p, now);
      }
    }

    if (now >= p.nextGroanAt && p.zombies.length > 0) {
      p.nextGroanAt = now + 2200 + Math.random() * 1800;
      if (window.SnakeAudio.playPvzGroan) window.SnakeAudio.playPvzGroan();
    }

    const head = S.snake[0];
    const cs = S.cellSize;
    const hx = head ? (head.x + 0.5) * cs : -999;
    const hy = head ? (head.y + 0.5) * cs : -999;
    const inMain = head && Fn.isInMain && Fn.isInMain(head.x, head.y);

    // Обновление зомби (идут справа налево)
    const remainingZombies = [];
    for (let i = 0; i < p.zombies.length; i++) {
      const z = p.zombies[i];
      z.x -= z.speed * dt;

      // Если зомби дошёл до косилки слева — запускает газонокосилку этой линии!
      const mower = p.mowers[z.lane];
      if (mower && mower.state === 'idle' && z.x <= mower.x + cs * 1.1) {
        mower.state = 'racing';
        if (window.SnakeAudio.playPvzMower) window.SnakeAudio.playPvzMower();
        S.shakeIntensity = Math.max(S.shakeIntensity, 5.5);
      }

      // Проверка столкновения с едущей косилкой
      if (mower && mower.state === 'racing' && Math.abs(z.x - mower.x) <= cs * 1.55) {
        p.mowedCount++;
        if (window.SnakeAudio.playPvzSplat) window.SnakeAudio.playPvzSplat();
        Fn.spawnParticles(z.x, z.y, '#84cc16', 10, 140, 3);
        Fn.spawnParticles(z.x, z.y, '#78350f', 6, 120, 2.5);
        p.flyingZombies.push({
          kind: z.kind,
          x: z.x,
          y: z.y,
          vx: 140 + Math.random() * 140,
          vy: -240 - Math.random() * 110,
          rot: 0,
          vRot: (Math.random() < 0.5 ? 1 : -1) * 11,
          until: now + 720,
        });
        const pts = Math.round(12 * getDifficulty().scoreMult);
        S.score += pts;
        continue;
      }

      if (z.x < -40) continue;

      // Контакт зомби со змейкой (косилки игрока НЕ трогают, а вот зомби — да!)
      if (inMain && now >= z.hitCdUntil) {
        const hitW = z.kind === 'football' ? cs * 1.55 : cs * 1.25;
        const hitH = cs * 1.65;
        if (Math.abs(hx - z.x) <= hitW && Math.abs(hy - z.y) <= hitH) {
          z.hitCdUntil = now + 700;
          Fn.damagePlayer(now, 1, { parryable: true });
          if (!S.pvzEvent || S.state !== 'playing') return;
        }
      }

      remainingZombies.push(z);
    }
    p.zombies = remainingZombies;

    // Обновление газонокосилок (НИКОГДА не трогают игрока)
    p.mowers.forEach((m) => {
      if (m.state === 'racing') {
        m.x += m.speed * dt;
        if (Math.random() < 0.45) {
          Fn.spawnParticles(m.x - cs * 0.8, m.y + cs * 0.2, '#4ade80', 2, 70, 2);
        }
        if (m.x > CANVAS_W + 46) {
          m.state = 'cooldown';
          m.respawnAt = now + 2600;
        }
      } else if (m.state === 'cooldown' && now >= m.respawnAt) {
        m.state = 'idle';
        m.x = cs * 1.15;
        Fn.spawnRing(m.x, m.y, '#86efac', cs * 1.6);
      }
    });

    // Анимация сбитых зомби
    p.flyingZombies = p.flyingZombies.filter((fz) => {
      if (now >= fz.until) return false;
      fz.x += fz.vx * dt;
      fz.y += fz.vy * dt;
      fz.vy += 680 * dt;
      fz.rot += fz.vRot * dt;
      return true;
    });

    if (elapsed >= p.duration && p.zombies.length === 0 && p.flyingZombies.length === 0) {
      if (Fn.grantEddi) Fn.grantEddi(p.isHell ? 420 : p.isPain ? 360 : 300);
      if (Fn.triggerHealAction) Fn.triggerHealAction('dodge', now);
      S.pvzEvent = null;
      eventTimerBadge.classList.add('hidden');
      Fn.showEventToast('🌻 Волна зомби отбита!', `Снесено косилками: ${p.mowedCount}`, '#4ade80');
    }
  }

  function spawnJcWave(jc, now) {
    const diff = getDifficulty();
    const cs = S.cellSize;
    const head = S.snake[0];
    const hx = head ? (head.x + 0.5) * cs : CANVAS_W / 2;
    const hy = head ? (head.y + 0.5) * cs : CANVAS_H / 2;

    const count = jc.slashesPerWave;
    const staggerMs = jc.isHell ? 62 : jc.isPain ? 72 : 88;
    const slashes = [];

    for (let i = 0; i < count; i++) {
      let cx = 65 + Math.random() * (CANVAS_W - 130);
      let cy = 55 + Math.random() * (CANVAS_H - 110);
      const ang = (i * (Math.PI / count)) + (Math.random() - 0.5) * 0.42;
      const nx = -Math.sin(ang);
      const ny = Math.cos(ang);

      // Сдвигаем разрезы в сторону от головы, чтобы всегда оставался честный коридор для уворота
      if (head && (i < 5 || !jc.isHell)) {
        const dHead = (hx - cx) * nx + (hy - cy) * ny;
        const safeMargin = jc.isHell ? cs * 1.35 : jc.isPain ? cs * 1.55 : cs * 1.95;
        if (Math.abs(dHead) < safeMargin) {
          cx += nx * (dHead >= 0 ? -(safeMargin + cs * 0.4) : safeMargin + cs * 0.4);
        }
      }

      const span = Math.hypot(CANVAS_W, CANVAS_H) * 0.9;
      slashes.push({
        x1: cx - Math.cos(ang) * span,
        y1: cy - Math.sin(ang) * span,
        x2: cx + Math.cos(ang) * span,
        y2: cy + Math.sin(ang) * span,
        cx,
        cy,
        ang,
        spawnAt: now + i * staggerMs,
        sfxPlayed: false,
      });
    }

    jc.slashes = slashes;
    jc.phase = 'build';
    jc.phaseAt = now;
    const graceMs = jc.isHell ? 880 : jc.isPain ? 980 : jc.diffId === 'hard' ? 1150 : 1380;
    jc.buildDuration = count * staggerMs + Math.max(760, Math.round(graceMs / Math.sqrt(diff.attackSpeedMult)));
    jc.shatterDuration = 760;
    jc.sheathFlash = 0;
  }

  function startJudgementCutEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('judgement_cut');
    const diffId = S.settings.difficulty;
    const isPain = diffId === 'pain';
    const isHell = diffId === 'hell';
    const baseCount =
      diffId === 'ultra_easy'
        ? 4
        : diffId === 'easy'
        ? 5
        : diffId === 'normal'
        ? 6
        : diffId === 'hard'
        ? 8
        : isPain
        ? 10
        : 13;

    const jc = {
      startTime: now,
      wave: 0,
      diffId,
      totalWaves: isHell || isPain || diffId === 'hard' || hard3x ? 3 : 2,
      slashesPerWave: hard3x ? Math.round(baseCount * 1.3) : baseCount,
      isPain,
      isHell,
      hard3x,
      phase: 'build',
      phaseAt: now,
      slashes: [],
      shards: [],
      glassCracks: [],
      severed: [],
      severedChains: [],
      nextChainId: 1,
      lingerUntil: 0,
      grayAlpha: 0,
    };
    S.jcEvent = jc;
    spawnJcWave(jc, now);
    if (Fn.getEffectiveTickMs) S.tickMs = Fn.getEffectiveTickMs();
    eventTimerBadge.textContent = `⚡ JUDGEMENT CUT 1/${jc.totalWaves}`;
    eventTimerBadge.classList.remove('hidden');
    if (window.SnakeAudio.playJcSlow) window.SnakeAudio.playJcSlow();
  }

  function rebuildJcSeveredLookup(jc) {
    const flat = [];
    jc.severedChains.forEach((ch) => {
      ch.segs.forEach((s) => {
        flat.push({ x: s.x, y: s.y, until: ch.until, chainId: ch.id });
      });
    });
    jc.severed = flat;
  }

  function updateJudgementCutEvent(now, dt) {
    const jc = S.jcEvent;
    if (!jc || S.state !== 'playing') return;

    const head = S.snake[0];
    const cs = S.cellSize;
    const hx = head ? (head.x + 0.5) * cs : -999;
    const hy = head ? (head.y + 0.5) * cs : -999;
    const inMain = head && Fn.isInMain && Fn.isInMain(head.x, head.y);

    // Плавный переход серого фильтра и проверка столкновения с отрезанными частями змейки
    const targetGray = jc.phase === 'linger' ? 0 : 1;
    jc.grayAlpha = lerp(jc.grayAlpha, targetGray, Math.min(1, dt * 8));

    if (jc.severedChains && jc.severedChains.length > 0) {
      const beforeLen = jc.severedChains.length;
      jc.severedChains = jc.severedChains.filter((ch) => ch.until > now && ch.segs.length > 0);
      if (jc.severedChains.length !== beforeLen) rebuildJcSeveredLookup(jc);

      if (inMain && jc.severed.length > 0) {
        const hitIdx = jc.severed.findIndex((sv) => sv.x === head.x && sv.y === head.y);
        if (hitIdx !== -1) {
          const hit = jc.severed[hitIdx];
          // Удаляем задетый сегмент из его серой цепочки (при ударе в середину — делим цепочку)
          const nextChains = [];
          jc.severedChains.forEach((ch) => {
            if (ch.id !== hit.chainId) {
              nextChains.push(ch);
              return;
            }
            const idxInChain = ch.segs.findIndex((s) => s.x === hit.x && s.y === hit.y);
            if (idxInChain === -1) {
              nextChains.push(ch);
              return;
            }
            const left = ch.segs.slice(0, idxInChain);
            const right = ch.segs.slice(idxInChain + 1);
            if (left.length > 0) nextChains.push({ id: jc.nextChainId++, segs: left, until: ch.until });
            if (right.length > 0) nextChains.push({ id: jc.nextChainId++, segs: right, until: ch.until });
          });
          jc.severedChains = nextChains;
          rebuildJcSeveredLookup(jc);
          Fn.spawnParticles((hit.x + 0.5) * cs, (hit.y + 0.5) * cs, '#94a3b8', 12, 150, 3);
          Fn.damagePlayer(now, 1);
          if (!S.jcEvent || S.state !== 'playing') return;
        }
      }
    }

    // Осколки разбитого стекла
    if (jc.shards.length > 0) {
      jc.shards = jc.shards.filter((sh) => {
        if (now >= sh.until) return false;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.vx *= Math.pow(0.28, dt);
        sh.vy *= Math.pow(0.28, dt);
        sh.rot += sh.vRot * dt;
        return true;
      });
    }

    if (jc.phase === 'build') {
      jc.slashes.forEach((sl) => {
        if (!sl.sfxPlayed && now >= sl.spawnAt) {
          sl.sfxPlayed = true;
          if (window.SnakeAudio.playJcSlash) window.SnakeAudio.playJcSlash();
          for (let k = -2; k <= 2; k++) {
            const px = sl.cx + Math.cos(sl.ang) * (k * 72);
            const py = sl.cy + Math.sin(sl.ang) * (k * 72);
            if (px >= 0 && px <= CANVAS_W && py >= 0 && py <= CANVAS_H) {
              Fn.spawnParticles(px, py, '#bae6fd', 2, 70, 2);
            }
          }
        }
      });

      const rem = Math.max(0, (jc.buildDuration - (now - jc.phaseAt)) / 1000);
      eventTimerBadge.textContent = `⚡ JUDGEMENT CUT ${jc.wave + 1}/${jc.totalWaves} · ${rem.toFixed(1)}с`;

      if (now - jc.phaseAt >= jc.buildDuration) {
        // ДЕТОНАЦИЯ РАЗРЕЗОВ (SHEATH SNAP + GLASS SHATTER!)
        jc.phase = 'shatter';
        jc.phaseAt = now;
        if (window.SnakeAudio.playJcShatter) window.SnakeAudio.playJcShatter();
        S.impactFrameUntil = getGameNow() + 145;
        S.shakeIntensity = Math.max(S.shakeIntensity, 17);
        S.flashColor = '#e0f2fe';
        S.flashAlpha = 0.62;

        // Паутина трещин стекла от центра вспышки
        const gx = CANVAS_W * (0.4 + Math.random() * 0.2);
        const gy = CANVAS_H * (0.4 + Math.random() * 0.2);
        jc.glassCracks = [];
        for (let c = 0; c < 18; c++) {
          const ang = (c / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
          const pts = [{ x: gx, y: gy }];
          let curX = gx;
          let curY = gy;
          for (let seg = 0; seg < 4; seg++) {
            const stepLen = 55 + Math.random() * 75;
            const bend = ang + (Math.random() - 0.5) * 0.35;
            curX += Math.cos(bend) * stepLen;
            curY += Math.sin(bend) * stepLen;
            pts.push({ x: curX, y: curY });
          }
          jc.glassCracks.push(pts);
        }

        // Осколки разбитого стекла (треугольные стеклянные фрагменты с бликами)
        const shardCount = jc.isHell ? 64 : 46;
        for (let i = 0; i < shardCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 150 + Math.random() * 340;
          const sx = gx + (Math.random() - 0.5) * 260;
          const sy = gy + (Math.random() - 0.5) * 220;
          jc.shards.push({
            x: sx,
            y: sy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: 8 + Math.random() * 18,
            skew: (Math.random() - 0.5) * 0.6,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 14,
            until: now + 760 + Math.random() * 360,
          });
        }

        // Проверка урона по голове
        let hitHead = false;
        if (inMain) {
          for (const sl of jc.slashes) {
            if (pointToSegmentDist(hx, hy, sl.x1, sl.y1, sl.x2, sl.y2) < cs * 0.56) {
              hitHead = true;
              break;
            }
          }
        }
        if (hitHead) {
          Fn.damagePlayer(now, 1, { parryable: true });
          if (!S.jcEvent || S.state !== 'playing') return;
        } else if (inMain && Fn.triggerHealAction) {
          Fn.triggerHealAction('dodge', now);
        }

        // Проверка отрезания тела/хвоста змейки (начиная с индекса 1)
        if (inMain && S.snake.length >= 2) {
          let cutIdx = -1;
          for (let si = 1; si < S.snake.length; si++) {
            const seg = S.snake[si];
            const sx = (seg.x + 0.5) * cs;
            const sy = (seg.y + 0.5) * cs;
            for (const sl of jc.slashes) {
              if (pointToSegmentDist(sx, sy, sl.x1, sl.y1, sl.x2, sl.y2) < cs * 0.5) {
                cutIdx = si;
                break;
              }
            }
            if (cutIdx !== -1) break;
          }

          if (cutIdx !== -1) {
            const cutSegs = S.snake.splice(cutIdx);
            if (Array.isArray(S.prevSnake) && S.prevSnake.length > S.snake.length) {
              S.prevSnake.splice(S.snake.length);
            }
            cutSegs.forEach((seg) => {
              const px = (seg.x + 0.5) * cs;
              const py = (seg.y + 0.5) * cs;
              Fn.spawnParticles(px, py, '#94a3b8', 8, 120, 2.8);
              Fn.spawnRing(px, py, '#e0f2fe', cs * 1.4);
            });
            jc.severedChains.push({
              id: jc.nextChainId++,
              segs: cutSegs.map((s) => ({ x: s.x, y: s.y })),
              until: now + (jc.isPain || jc.isHell ? 8000 : 5800),
            });
            rebuildJcSeveredLookup(jc);

            // Если у змеи осталось 3 или меньше сегментов — мгновенная смерть!
            if (S.snake.length <= 3) {
              S.snake.forEach((seg) => {
                Fn.spawnParticles((seg.x + 0.5) * cs, (seg.y + 0.5) * cs, '#ff3b30', 14, 170, 3.5);
              });
              Fn.showEventToast('💀 СМЕРТЕЛЬНОЕ РАССЕЧЕНИЕ!', 'У змеи осталось ≤ 3 сегментов!', '#ff3b30');
              S.lastDamageSource = 'Judgement Cut End (Смертельный разрез)';
              S.hearts = 0;
              if (Fn.updateHeartsUI) Fn.updateHeartsUI();
              if (!Fn.triggerRewindTotemSave || !Fn.triggerRewindTotemSave(now)) {
                Fn.endGame(false);
              }
              return;
            }

            Fn.showEventToast('⚔️ ХВОСТ ОТСЕЧЁН!', 'Отрезанная часть окаменела на поле!', '#94a3b8');
          }
        }
      }
      return;
    }

    if (jc.phase === 'shatter') {
      if (now - jc.phaseAt >= jc.shatterDuration) {
        jc.glassCracks = [];
        jc.wave++;
        if (jc.wave < jc.totalWaves) {
          spawnJcWave(jc, now);
        } else {
          jc.phase = 'linger';
          jc.slashes = [];
          eventTimerBadge.classList.add('hidden');
          if (Fn.getEffectiveTickMs) S.tickMs = Fn.getEffectiveTickMs();
          if (Fn.grantEddi) Fn.grantEddi(jc.isHell ? 440 : jc.isPain ? 380 : 320);
          Fn.tryDropIngredient('dark_crystal', hx > 0 ? hx : CANVAS_W / 2, hy > 0 ? hy : CANVAS_H / 2, 0.35);
          if (jc.severed.length === 0 && jc.shards.length === 0) {
            S.jcEvent = null;
          }
        }
      }
      return;
    }

    if (jc.phase === 'linger') {
      if (jc.severed.length === 0 && jc.shards.length === 0) {
        S.jcEvent = null;
      }
    }
  }

  function startHomelanderNextMove(h, now, hx, hy) {
    const cs = S.cellSize;
    if (h.hp === 1 && !h.finalStandDone) {
      h.state = 'final_laser_move';
      h.stateAt = now;
      h.anim = 'fly_up';
      return;
    }
    if (h.comboLeft <= 0) {
      h.state = 'flex';
      h.stateAt = now;
      h.anim = 'flex';
      h.vx = 0;
      h.vy = 0;
      if (window.SnakeAudio.playHomelanderFlex) window.SnakeAudio.playHomelanderFlex();
      Fn.showEventToast('💪 ОН КРАСУЕТСЯ!', 'Бей Хоумлендера головой прямо сейчас!', '#facc15');
      return;
    }

    h.comboLeft--;
    const dist = Math.hypot(hx - h.x, hy - h.y);
    let kind;
    if (dist < cs * 5.4 && h.lastAttack !== 'rapid_punch' && Math.random() < 0.65) {
      kind = 'rapid_punch';
    } else {
      if (!h.attackBag || h.attackBag.length === 0) {
        h.attackBag = ['ground_slam', 'eye_laser', 'heavy_punch', 'dash_kick'];
        for (let i = h.attackBag.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [h.attackBag[i], h.attackBag[j]] = [h.attackBag[j], h.attackBag[i]];
        }
      }
      kind = h.attackBag.pop();
    }
    h.lastAttack = kind;
    h.subState = 'init';
    h.stateAt = now;
    const hAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'homelander') : { x: hx, y: hy, hidden: false };
    const hAx = hAim.x;
    const hAy = hAim.y;
    h.facing = hAx >= h.x ? 1 : -1;

    if (kind === 'ground_slam') {
      h.state = 'ground_slam';
      h.subState = 'up';
      h.anim = 'fly_up';
      h.tx = clamp(hAx, 38, CANVAS_W - 38);
      h.ty = clamp(hAy, 44, CANVAS_H - 36);
      if (window.SnakeAudio.playHomelanderKick) window.SnakeAudio.playHomelanderKick();
    } else if (kind === 'eye_laser') {
      h.state = 'eye_laser';
      h.subState = 'windup';
      h.anim = 'laser';
      const ex = h.x + h.facing * 14;
      const ey = h.y - 19;
      h.laserAngle = Math.atan2(hAy - ey, hAx - ex);
      h.laserLocked = false;
      h.laserDmgAt = 0;
    } else if (kind === 'rapid_punch') {
      h.state = 'rapid_punch';
      h.subState = 'windup';
      h.anim = 'rapid_windup';
      h.punchAngle = Math.atan2(hAy - h.y, hAx - h.x);
      h.nextPunchAt = now;
    } else if (kind === 'heavy_punch') {
      h.state = 'heavy_punch';
      h.subState = 'charge';
      h.anim = 'heavy_charge';
      h.dashAngle = Math.atan2(hAy - h.y, hAx - h.x);
      h.heavyHit = false;
      if (window.SnakeAudio.playHomelanderHeavyCharge) window.SnakeAudio.playHomelanderHeavyCharge();
    } else {
      h.state = 'dash_kick';
      h.subState = 'run';
      h.anim = 'run';
      h.kicksLeft = h.isPain || h.isHell ? 2 : 1;
      h.kickHit = false;
    }
  }

  function refillHomelanderCombo(h) {
    const rage = h.hp <= 2 ? 1 : 0;
    if (h.diffId === 'ultra_easy') {
      h.comboLeft = 2;
    } else if (h.diffId === 'easy') {
      h.comboLeft = rage ? 3 : 2;
    } else if (h.diffId === 'normal') {
      h.comboLeft = h.hp <= 3 ? 3 : 2;
    } else if (h.diffId === 'hard') {
      h.comboLeft = 3;
    } else if (h.diffId === 'pain') {
      h.comboLeft = h.hp <= 3 ? 4 : 3;
    } else {
      h.comboLeft = 4;
    }
    if (h.hard3x) h.comboLeft++;
    h.stamina = h.maxStamina;
  }

  function startHomelanderEvent(now, hard3x = false) {
    if (Fn.markEventSeen) Fn.markEventSeen('homelander');
    const diffId = S.settings.difficulty;
    const isHard = diffId === 'hard';
    const isPain = diffId === 'pain';
    const isHell = diffId === 'hell';
    const stamMap = {
      ultra_easy: 1.0,
      easy: 1.2,
      normal: 1.45,
      hard: 1.85,
      pain: 2.45,
      hell: 3.2,
    };
    const staminaMult = (stamMap[diffId] || 1.45) * (hard3x ? 1.3 : 1);
    const maxStamina = Math.round(100 * staminaMult);
    const spd = (0.85 + 0.16 * staminaMult) * (hard3x ? 1.12 : 1);

    const h = {
      startTime: now,
      diffId,
      isPain,
      isHell,
      hard3x,
      hp: 5,
      maxHp: 5,
      staminaMult,
      maxStamina,
      stamina: maxStamina,
      spd: clamp(spd, 0.85, 1.75),
      x: CANVAS_W / 2,
      y: -50,
      startX: CANVAS_W / 2,
      startY: -50,
      landX: CANVAS_W / 2,
      landY: CANVAS_H * 0.36,
      vx: 0,
      vy: 0,
      facing: 1,
      scale: 1,
      state: 'intro_drop',
      subState: 'drop',
      stateAt: now,
      anim: 'dive',
      animStartAt: now,
      comboLeft: 1,
      attackBag: [],
      lastAttack: '',
      finalStandDone: false,
      shockwaves: [],
      punches: [],
      explosions: [],
      bolts: [],
      afterimages: [],
      hurtFlashUntil: 0,
      koLandAt: 0,
      laserAngle: 0,
      laserDmgAt: 0,
      spinAngle: 0,
      spinSpeed: isHell ? 1.85 : isPain ? 1.55 : isHard ? 1.32 : 1.08,
      spinBeams: 2,
      spinDmgAt: 0,
    };
    refillHomelanderCombo(h);
    S.homelanderEvent = h;
    eventTimerBadge.textContent = `🦸 ХОУМЛЕНДЕР 5/5 HP`;
    eventTimerBadge.classList.remove('hidden');
  }

  function updateHomelanderEvent(now, dt) {
    const h = S.homelanderEvent;
    if (!h || S.state !== 'playing') return;

    const cs = S.cellSize;
    const head = S.snake[0];
    const hx = head ? (head.x + 0.5) * cs : CANVAS_W / 2;
    const hy = head ? (head.y + 0.5) * cs : CANVAS_H / 2;
    const inMain = head && Fn.isInMain && Fn.isInMain(head.x, head.y);
    const rageBonus = h.hp <= 2 ? 1.14 : 1;
    const spd = h.spd * rageBonus;

    h.afterimages = h.afterimages.filter((a) => a.until > now);

    // Обновляем ударные волны приземления
    for (let i = h.shockwaves.length - 1; i >= 0; i--) {
      const sw = h.shockwaves[i];
      const p = (now - sw.born) / sw.life;
      if (p >= 1) {
        h.shockwaves.splice(i, 1);
        continue;
      }
      const curR = lerp(cs * 0.8, sw.maxR, easeOutCubic(p));
      if (!sw.hit && inMain && Math.abs(Math.hypot(hx - sw.x, hy - sw.y) - curR) <= cs * 0.85) {
        sw.hit = true;
        Fn.damagePlayer(now, 1, { parryable: true });
        if (!S.homelanderEvent || S.state !== 'playing') return;
      }
    }

    // Обновляем кулачки от быстрых ударов (ORA barrage)
    for (let i = h.punches.length - 1; i >= 0; i--) {
      const pn = h.punches[i];
      pn.x += pn.vx * dt;
      pn.y += pn.vy * dt;
      if (now >= pn.until || pn.x < -30 || pn.x > CANVAS_W + 30 || pn.y < -30 || pn.y > CANVAS_H + 30) {
        h.punches.splice(i, 1);
        continue;
      }
      if (inMain && Math.hypot(hx - pn.x, hy - pn.y) <= cs * 0.78) {
        h.punches.splice(i, 1);
        Fn.spawnParticles(pn.x, pn.y, '#ef4444', 10, 150, 3);
        Fn.damagePlayer(now, 1, { parryable: true });
        if (!S.homelanderEvent || S.state !== 'playing') return;
      }
    }

    // Обновляем взрывы и молнии от промаха сильного удара
    h.explosions = h.explosions.filter((ex) => now - ex.born < ex.life);
    h.bolts = h.bolts.filter((jb) => {
      const age = now - jb.startTime;
      if (!jb.struck && age >= jb.warnDuration) {
        jb.struck = true;
        S.flashColor = '#fde047';
        S.flashAlpha = Math.max(S.flashAlpha, 0.28);
        S.shakeIntensity = Math.max(S.shakeIntensity, 8);
        if (window.SnakeAudio.playStormStrike) window.SnakeAudio.playStormStrike();
        jb.bolt = Fn.generateLightningBolt(jb.tx + (Math.random() - 0.5) * 70, -10, jb.tx, jb.ty);
        Fn.spawnParticles(jb.tx, jb.ty, '#38bdf8', 12, 160, 3);
        if (inMain && Math.abs(jb.cx - head.x) <= 1 && Math.abs(jb.cy - head.y) <= 1) {
          Fn.damagePlayer(now, 1);
          if (!S.homelanderEvent || S.state !== 'playing') return false;
        }
      }
      return age < jb.warnDuration + 420;
    });

    eventTimerBadge.textContent = `🦸 ХОУМЛЕНДЕР ${h.hp}/${h.maxHp} HP`;

    // --- 0. ПОБЕДА / ПОРАЖЕНИЕ БОССА ---
    if (h.state === 'defeat') {
      const elapsed = now - h.stateAt;
      if (elapsed < 480) {
        h.anim = 'ko_tumble';
        h.y = Math.min(CANVAS_H - 36, h.y + 85 * dt);
      } else {
        h.anim = 'ko_flat';
      }
      if (elapsed >= 1200) {
        Fn.spawnParticles(h.x, h.y, '#ef4444', 28, 220, 4.5);
        Fn.spawnParticles(h.x, h.y, '#facc15', 22, 190, 4);
        Fn.tryDropIngredient('dark_crystal', h.x, h.y, 0.55);
        if (Fn.grantEddi) Fn.grantEddi(h.isHell ? 950 : h.isPain ? 800 : 650);
        if (['normal', 'hard', 'pain', 'hell'].includes(S.settings.difficulty)) {
          if (Fn.unlockAchievement) Fn.unlockAchievement('excuse_me_sir');
          if (!S.isPractice && !S.sandboxAdminUsed && S.artifacts && S.artifacts.consumables && Math.random() < 0.5) {
            S.artifacts.consumables.compound_v = (S.artifacts.consumables.compound_v || 0) + 1;
            if (Fn.saveArtifacts) Fn.saveArtifacts();
            if (window.SnakeAudio.playSerumInject) window.SnakeAudio.playSerumInject();
            Fn.showEventToast('🧪 +1 СЫВОРОТКА V!', 'Выпала с Хоумлендера!', '#38bdf8');
          }
        }
        Fn.showEventToast('🏆 ХОУМЛЕНДЕР ПОВЕРЖЕН!', 'Ты пережил ярость Семёрки!', '#22c55e');
        S.homelanderEvent = null;
        eventTimerBadge.classList.add('hidden');
      }
      return;
    }

    // --- 1. ПОЯВЛЕНИЕ (ПРИЗЕМЛЕНИЕ НА АРЕНУ) ---
    if (h.state === 'intro_drop') {
      const elapsed = now - h.stateAt;
      if (h.subState === 'drop') {
        const p = clamp(elapsed / 520, 0, 1);
        h.y = lerp(-50, h.landY, easeInOutCubic(p));
        h.anim = 'dive';
        if (p >= 1) {
          h.subState = 'kneel';
          h.stateAt = now;
          h.anim = 'kneel';
          if (window.SnakeAudio.playHomelanderLand) window.SnakeAudio.playHomelanderLand();
          S.shakeIntensity = Math.max(S.shakeIntensity, 12);
          Fn.spawnParticles(h.x, h.y + 18, '#e2e8f0', 18, 170, 3.5);
          Fn.spawnRing(h.x, h.y + 14, '#facc15', cs * 4.5);
        }
      } else {
        if (elapsed >= 420) {
          refillHomelanderCombo(h);
          startHomelanderNextMove(h, now, hx, hy);
        }
      }
      return;
    }

    // --- 2. ОТДАЧА ОТ ПОПАДАНИЯ ИГРОКОМ ---
    if (h.state === 'hurt') {
      h.x = clamp(h.x + h.vx * dt, 34, CANVAS_W - 34);
      h.y = clamp(h.y + h.vy * dt, 40, CANVAS_H - 36);
      h.vx *= Math.pow(0.05, dt);
      h.vy *= Math.pow(0.05, dt);
      if (now - h.stateAt >= 360) {
        h.vx = 0;
        h.vy = 0;
        refillHomelanderCombo(h);
        startHomelanderNextMove(h, now, hx, hy);
      }
      return;
    }

    // --- 3. ОКНО УЯЗВИМОСТИ: КРАСУЕТСЯ БИЦЕПСАМИ ---
    if (h.state === 'flex') {
      h.facing = hx >= h.x ? 1 : -1;
      h.anim = 'flex';
      const flexDur = (h.isHell ? 1900 : h.isPain ? 2150 : h.diffId === 'hard' ? 2450 : 2850) + (h.finalStandDone ? 650 : 0);
      eventTimerBadge.textContent = `💪 БЕЙ ХОУМЛЕНДЕРА! · ${Math.max(0, (flexDur - (now - h.stateAt)) / 1000).toFixed(1)}с`;

      if (inMain && Math.hypot(hx - h.x, hy - h.y) <= cs * 1.85) {
        h.hp--;
        h.hurtFlashUntil = now + 260;
        Fn.triggerHealAction('boss_hit', now);
        Fn.spawnParticles(h.x, h.y, '#ef4444', 22, 210, 4);
        Fn.spawnRing(h.x, h.y, '#facc15', cs * 3.5);
        S.shakeIntensity = Math.max(S.shakeIntensity, 11);

        if (h.hp <= 0) {
          h.state = 'defeat';
          h.stateAt = now;
          h.anim = 'ko_tumble';
          if (window.SnakeAudio.playHomelanderDefeat) window.SnakeAudio.playHomelanderDefeat();
        } else {
          if (window.SnakeAudio.playHomelanderHurt) window.SnakeAudio.playHomelanderHurt();
          const pushAng = Math.atan2(h.y - hy, h.x - hx);
          h.vx = Math.cos(pushAng) * 260;
          h.vy = Math.sin(pushAng) * 260;
          h.state = 'hurt';
          h.stateAt = now;
          h.anim = 'hurt';
          Fn.showEventToast(`💥 УДАР! (${h.hp}/${h.maxHp} HP)`, h.hp === 1 ? 'ЯРОСТЬ! Он летит в центр!' : 'Отличный удар по бицепсам!', '#30d158');
        }
        return;
      }

      if (now - h.stateAt >= flexDur) {
        refillHomelanderCombo(h);
        startHomelanderNextMove(h, now, hx, hy);
      }
      return;
    }

    // --- 4. ПОСЛЕДНЕЕ ХП: В ЦЕНТР + ЛАЗЕРЫ ВО ВСЕ СТОРОНЫ ДО ПОТЕРИ СТАМИНЫ ---
    if (h.state === 'final_laser_move') {
      const cx = CANVAS_W / 2;
      const cy = CANVAS_H / 2;
      const dx = cx - h.x;
      const dy = cy - h.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        h.x = cx;
        h.y = cy;
        h.state = 'final_laser_spin';
        h.subState = 'charge';
        h.stateAt = now;
        h.stamina = h.maxStamina;
        h.anim = 'laser_float';
        h.spinAngle = Math.atan2(hy - cy, hx - cx) + 0.45;
        Fn.showEventToast('🔴 ПОСЛЕДНЕЕ ХП!', 'Лазеры во все стороны — держись пока не кончится стамина!', '#ef4444');
      } else {
        const moveSpd = 380 * spd;
        h.x += (dx / dist) * Math.min(dist, moveSpd * dt);
        h.y += (dy / dist) * Math.min(dist, moveSpd * dt);
        h.facing = cx >= h.x ? 1 : -1;
        h.anim = 'fly_up';
      }
      return;
    }

    if (h.state === 'final_laser_spin') {
      h.anim = 'laser_float';
      h.facing = Math.cos(h.spinAngle) >= 0 ? 1 : -1;
      if (h.subState === 'charge') {
        if (now - h.stateAt >= 900) {
          h.subState = 'spin';
          h.stateAt = now;
          if (window.SnakeAudio.playLaserEyes) window.SnakeAudio.playLaserEyes();
        }
        return;
      }

      const drainRate = 34; // stamina единиц в секунду: ~2.9с (ультра) -> ~9.4с (ад)!
      h.stamina = Math.max(0, h.stamina - drainRate * dt);
      const frac = h.stamina / Math.max(1, h.maxStamina);
      h.spinAngle += h.spinSpeed * (1.18 - frac * 0.22) * dt;
      h.facing = Math.cos(h.spinAngle) >= 0 ? 1 : -1;
      eventTimerBadge.textContent = `🔴 ЛАЗЕРНЫЙ ШТОРМ · ${Math.ceil(frac * 100)}%`;

      // Стреляет из обоих своих глаз по кругу (вращаясь на 360°)
      const eyeX = h.x + h.facing * 9;
      const eyeY = h.y - 22;
      if (inMain && now >= h.spinDmgAt) {
        const bx2 = eyeX + Math.cos(h.spinAngle) * 760;
        const by2 = eyeY + Math.sin(h.spinAngle) * 760;
        if (pointToSegmentDist(hx, hy, eyeX, eyeY, bx2, by2) < cs * 0.7) {
          h.spinDmgAt = now + 450;
          Fn.damagePlayer(now, 1, { parryable: true });
          if (!S.homelanderEvent || S.state !== 'playing') return;
        }
      }

      if (h.stamina <= 0) {
        h.finalStandDone = true;
        h.comboLeft = 0;
        startHomelanderNextMove(h, now, hx, hy);
      }
      return;
    }

    // --- 5. АТАКА: ПОДЛЁТ ВВЕРХ И ПРИЗЕМЛЕНИЕ С УДАРНОЙ ВОЛНОЙ ---
    if (h.state === 'ground_slam') {
      const elapsed = now - h.stateAt;
      if (h.subState === 'up') {
        const upMs = Math.round(420 / spd);
        const p = clamp(elapsed / upMs, 0, 1);
        h.anim = 'fly_up';
        h.y -= 360 * dt;
        h.scale = lerp(1, 0.6, p);
        h.tx = lerp(h.tx, clamp(hx, 38, CANVAS_W - 38), Math.min(1, dt * 6));
        h.ty = lerp(h.ty, clamp(hy, 44, CANVAS_H - 36), Math.min(1, dt * 6));
        if (p >= 1) {
          h.subState = 'down';
          h.stateAt = now;
          h.x = h.tx;
          h.y = h.ty - 280;
        }
      } else if (h.subState === 'down') {
        const downMs = Math.round(250 / spd);
        const p = clamp(elapsed / downMs, 0, 1);
        h.anim = 'dive';
        h.scale = lerp(0.75, 1.05, p);
        h.y = lerp(h.ty - 280, h.ty, p * p);
        if (p >= 1) {
          h.scale = 1;
          h.y = h.ty;
          h.subState = 'recover';
          h.stateAt = now;
          h.anim = 'kneel';
          if (window.SnakeAudio.playHomelanderLand) window.SnakeAudio.playHomelanderLand();
          S.shakeIntensity = Math.max(S.shakeIntensity, 12);
          Fn.spawnParticles(h.x, h.y + 16, '#fbbf24', 18, 190, 3.5);
          h.shockwaves.push({ x: h.x, y: h.y, maxR: cs * (h.isHell ? 6.2 : 5.0), born: now, life: 540, hit: false });
          if (inMain && Math.hypot(hx - h.x, hy - h.y) <= cs * 2.0) {
            Fn.damagePlayer(now, 1, { parryable: true });
            if (!S.homelanderEvent || S.state !== 'playing') return;
          }
        }
      } else {
        if (elapsed >= Math.round(260 / spd)) {
          startHomelanderNextMove(h, now, hx, hy);
        }
      }
      return;
    }

    // --- 6. АТАКА: ЛАЗЕРЫ ИЗ ГЛАЗ В СТОРОНУ ЗМЕЙКИ ---
    if (h.state === 'eye_laser') {
      const elapsed = now - h.stateAt;
      const eyeX = h.x + h.facing * 14;
      const eyeY = h.y - 19;
      const hAimL = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'homelander') : { x: hx, y: hy };
      if (h.subState === 'windup') {
        const windMs = h.isHell ? 720 : h.isPain ? 820 : 950;
        const lockFrac = elapsed / windMs;
        // Первые 58% времени наводится, последние 42% фиксируется линия предупреждения, чтобы игрок успел уйти!
        if (lockFrac < 0.58) {
          h.facing = hAimL.x >= h.x ? 1 : -1;
          const curEyeX = h.x + h.facing * 14;
          h.laserAngle = Math.atan2(hAimL.y - eyeY, hAimL.x - curEyeX);
          h.laserLocked = false;
        } else {
          h.laserLocked = true;
        }
        h.anim = 'laser';
        if (elapsed >= windMs) {
          h.subState = 'fire';
          h.stateAt = now;
          if (window.SnakeAudio.playLaserEyes) window.SnakeAudio.playLaserEyes();
        }
      } else {
        const fireDur = clamp(850 * Math.sqrt(h.staminaMult), 780, 2100);
        const targetAng = Math.atan2(hAimL.y - eyeY, hAimL.x - eyeX);
        let diff = targetAng - h.laserAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnRate = (h.isHell ? 1.15 : h.isPain ? 0.95 : 0.72) * spd;
        h.laserAngle += clamp(diff, -turnRate * dt, turnRate * dt);
        h.facing = Math.cos(h.laserAngle) >= 0 ? 1 : -1;

        const ex = eyeX + Math.cos(h.laserAngle) * 760;
        const ey = eyeY + Math.sin(h.laserAngle) * 760;
        if (inMain && now >= h.laserDmgAt && pointToSegmentDist(hx, hy, eyeX, eyeY, ex, ey) < cs * 0.68) {
          h.laserDmgAt = now + 480;
          Fn.damagePlayer(now, 1, { parryable: true });
          if (!S.homelanderEvent || S.state !== 'playing') return;
        }
        if (elapsed >= fireDur) {
          startHomelanderNextMove(h, now, hx, hy);
        }
      }
      return;
    }

    // --- 7. АТАКА: БЫСТРЫЕ УДАРЫ РУКАМИ ВБЛИЗИ (ORA BARRAGE) ---
    if (h.state === 'rapid_punch') {
      const hAimP = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'homelander') : { x: hx, y: hy };
      const elapsed = now - h.stateAt;
      if (h.subState === 'windup') {
        h.facing = hAimP.x >= h.x ? 1 : -1;
        h.punchAngle = Math.atan2(hAimP.y - h.y, hAimP.x - h.x);
        h.anim = 'rapid_windup';
        if (elapsed >= Math.round(280 / spd)) {
          h.subState = 'flurry';
          h.stateAt = now;
          h.nextPunchAt = now;
        }
      } else {
        h.anim = 'rapid';
        const flurryDur = Math.round(920 * Math.min(1.4, Math.sqrt(h.staminaMult)));
        const targetAng = Math.atan2(hAimP.y - h.y, hAimP.x - h.x);
        let diff = targetAng - h.punchAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        h.punchAngle += clamp(diff, -2.4 * dt, 2.4 * dt);
        h.facing = Math.cos(h.punchAngle) >= 0 ? 1 : -1;

        if (now >= h.nextPunchAt) {
          h.nextPunchAt = now + Math.max(70, Math.round(115 / spd));
          if (window.SnakeAudio.playHomelanderPunch) window.SnakeAudio.playHomelanderPunch();
          const ang = h.punchAngle + (Math.random() - 0.5) * 0.42;
          const pSpd = 380 * spd;
          h.punches.push({
            x: h.x + Math.cos(ang) * 18,
            y: h.y + Math.sin(ang) * 18,
            vx: Math.cos(ang) * pSpd,
            vy: Math.sin(ang) * pSpd,
            until: now + 380,
          });
        }
        if (elapsed >= flurryDur) {
          startHomelanderNextMove(h, now, hx, hy);
        }
      }
      return;
    }

    // --- 8. АТАКА: ЗАРЯЖЕННЫЙ СИЛЬНЫЙ УДАР (2 УРОНА + ОТКИД, ИЛИ ВЗРЫВ И МОЛНИИ ПРИ ПРОМАХЕ) ---
    if (h.state === 'heavy_punch') {
      const hAimH = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'homelander') : { x: hx, y: hy };
      const elapsed = now - h.stateAt;
      if (h.subState === 'charge') {
        const chargeMs = Math.round(660 / spd);
        h.facing = hAimH.x >= h.x ? 1 : -1;
        h.dashAngle = Math.atan2(hAimH.y - h.y, hAimH.x - h.x);
        h.anim = 'heavy_charge';
        if (elapsed >= chargeMs) {
          h.subState = 'swing';
          h.stateAt = now;
          h.anim = 'heavy_swing';
          h.vx = Math.cos(h.dashAngle) * (390 * spd);
          h.vy = Math.sin(h.dashAngle) * (390 * spd);
          if (window.SnakeAudio.playHomelanderKick) window.SnakeAudio.playHomelanderKick();
        }
      } else if (h.subState === 'swing') {
        h.x = clamp(h.x + h.vx * dt, 34, CANVAS_W - 34);
        h.y = clamp(h.y + h.vy * dt, 40, CANVAS_H - 36);
        h.afterimages.push({ x: h.x, y: h.y, facing: h.facing, anim: h.anim, until: now + 180 });

        if (!h.heavyHit && inMain && Math.hypot(hx - h.x, hy - h.y) <= cs * 1.95) {
          h.heavyHit = true;
          h.subState = 'recover';
          h.stateAt = now;
          h.vx = 0;
          h.vy = 0;
          if (window.SnakeAudio.playHomelanderHeavyBoom) window.SnakeAudio.playHomelanderHeavyBoom();
          S.shakeIntensity = Math.max(S.shakeIntensity, 15);
          Fn.spawnParticles(hx, hy, '#ff3b30', 24, 240, 4.5);
          Fn.spawnRing(hx, hy, '#fde047', cs * 4);

          // Откидываем змейку в сторону от удара (до 3 клеток внутри арены)
          const kdx = Math.round(Math.cos(h.dashAngle));
          const kdy = Math.round(Math.sin(h.dashAngle));
          const stepX = kdx !== 0 ? Math.sign(kdx) : (Math.abs(hx - h.x) >= Math.abs(hy - h.y) ? Math.sign(hx - h.x) : 0);
          const stepY = stepX === 0 ? (kdy !== 0 ? Math.sign(kdy) : Math.sign(hy - h.y)) : 0;
          for (let push = 0; push < 3; push++) {
            if (S.snake.every((seg) => Fn.isInMain(seg.x + stepX, seg.y + stepY))) {
              S.snake.forEach((seg) => { seg.x += stepX; seg.y += stepY; });
              if (Array.isArray(S.prevSnake)) S.prevSnake.forEach((seg) => { seg.x += stepX; seg.y += stepY; });
            }
          }
          Fn.damagePlayer(now, 2, { parryable: true });
          if (!S.homelanderEvent || S.state !== 'playing') return;
          return;
        }

        if (elapsed >= 290) {
          // ПРОМАХ! Огромный взрыв по земле и молнии по арене!
          h.subState = 'recover';
          h.stateAt = now;
          h.vx = 0;
          h.vy = 0;
          if (window.SnakeAudio.playHomelanderHeavyBoom) window.SnakeAudio.playHomelanderHeavyBoom();
          S.shakeIntensity = Math.max(S.shakeIntensity, 16);
          const blastR = cs * (h.isHell ? 4.3 : 3.6);
          h.explosions.push({ x: h.x, y: h.y, r: blastR, born: now, life: 560 });
          Fn.spawnParticles(h.x, h.y, '#f97316', 28, 250, 4.5);
          Fn.spawnRing(h.x, h.y, '#ef4444', blastR);

          if (inMain && Math.hypot(hx - h.x, hy - h.y) <= blastR) {
            Fn.damagePlayer(now, 1, { parryable: true });
            if (!S.homelanderEvent || S.state !== 'playing') return;
          }

          // Молнии по арене
          const boltCount = h.isHell ? 5 : h.isPain ? 4 : 3;
          for (let b = 0; b < boltCount; b++) {
            const bx = 2 + Math.floor(Math.random() * (S.cols - 4));
            const by = 2 + Math.floor(Math.random() * (S.rows - 4));
            h.bolts.push({
              cx: bx,
              cy: by,
              tx: (bx + 0.5) * cs,
              ty: (by + 0.5) * cs,
              startTime: now + b * 90,
              warnDuration: h.isHell ? 480 : 640,
              struck: false,
              bolt: null,
            });
          }
        }
      } else {
        if (elapsed >= Math.round(320 / spd)) {
          startHomelanderNextMove(h, now, hx, hy);
        }
      }
      return;
    }

    // --- 9. АТАКА: БЕГ ПО АРЕНЕ И УДАР НОГОЙ ---
    if (h.state === 'dash_kick') {
      const hAimK = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'homelander') : { x: hx, y: hy };
      const elapsed = now - h.stateAt;
      if (h.subState === 'run') {
        const ang = Math.atan2(hAimK.y - h.y, hAimK.x - h.x);
        const runSpd = 215 * spd;
        h.x = clamp(h.x + Math.cos(ang) * runSpd * dt, 30, CANVAS_W - 30);
        h.y = clamp(h.y + Math.sin(ang) * runSpd * dt, 38, CANVAS_H - 36);
        h.facing = hAimK.x >= h.x ? 1 : -1;
        h.anim = 'run';

        const dist = Math.hypot(hAimK.x - h.x, hAimK.y - h.y);
        if (dist <= cs * 4.2 || elapsed >= Math.round(850 / spd)) {
          h.subState = 'kick';
          h.stateAt = now;
          h.anim = 'kick';
          h.kickHit = false;
          h.dashAngle = ang;
          h.vx = Math.cos(ang) * (410 * spd);
          h.vy = Math.sin(ang) * (410 * spd);
          if (window.SnakeAudio.playHomelanderKick) window.SnakeAudio.playHomelanderKick();
        }
      } else if (h.subState === 'kick') {
        h.x = clamp(h.x + h.vx * dt, 30, CANVAS_W - 30);
        h.y = clamp(h.y + h.vy * dt, 38, CANVAS_H - 36);
        h.afterimages.push({ x: h.x, y: h.y, facing: h.facing, anim: 'kick', until: now + 170 });

        if (!h.kickHit && inMain && Math.hypot(hx - h.x, hy - h.y) <= cs * 1.55) {
          h.kickHit = true;
          Fn.spawnParticles(hx, hy, '#facc15', 14, 170, 3.2);
          Fn.damagePlayer(now, 1, { parryable: true });
          if (!S.homelanderEvent || S.state !== 'playing') return;
        }
        if (elapsed >= 310) {
          h.kicksLeft--;
          if (h.kicksLeft > 0) {
            h.subState = 'run';
            h.stateAt = now;
          } else {
            startHomelanderNextMove(h, now, hx, hy);
          }
        }
      }
    }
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
      S.pvzEvent ||
      S.jcEvent ||
      S.homelanderEvent ||
      S.deathNote ||
      S.shadowCloneEvent ||
      S.sniperEvent ||
      S.midasEvent ||
      S.tetrisEvent ||
      S.paintEvent ||
      S.glitchEvent ||
      S.wormEvent ||
      S.captchaEvent ||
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

  Object.assign(Fn, { computeMinesweeperNumbers, startRedEvent, startTetrisEvent, updateTetrisEvent, startPaintEvent, erasePaintAt, updatePaintEvent, startGlitchEvent, updateGlitchEvent, startWormEvent, updateWormEvent, startCaptchaEvent, updateCaptchaEvent, startMinesweeperEvent, explodeSingleBomb, updateMinesweeper, startGoldEvent, startShadowCloneEvent, updateShadowCloneEvent, startSniperEvent, updateSniperEvent, startMidasEvent, updateMidasEvent, spawnSingleDeathNoteFeather, spawnShinigamiEyes, isPointInShinigamiEye, startDeathNoteEvent, updateDeathNote, startTimeStopEvent, spawnTimeStopKnife, updateTimeStop, startDisasterEvent, spawnMeteor, spawnNextLaser, pickRandomCells, updateDisaster, isCellInCollapsedHalf, startGreenCataclysm, spawnMinecraftGoldenApple, updateGreenCataclysm, startSansEvent, spawnGasterBlaster, spawnBoneWave, completeSansEvent, updateSansEvent, startBlueReferenceEvent, startMinosEvent, setupMinosDash, startNextMinosAttack, completeMinosEvent, updateMinosEvent, startEyeEvent, completeEyeEvent, updateEyeEvent, updateTwinsBadge, killTwinsEye, startTwinsEvent, updateTwinsEvent, startPvzEvent, updatePvzEvent, startJudgementCutEvent, updateJudgementCutEvent, startHomelanderEvent, updateHomelanderEvent, checkRandomEffectTrigger, startRandomEffect, updateRandomEffect });
})(window.SnakeApp);

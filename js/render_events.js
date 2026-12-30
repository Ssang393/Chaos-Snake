((App) => {
  'use strict';
  const { C, DOM, S, U, Fn, Bake } = App;
  const { CANVAS_W, CANVAS_H, ctx, GREEN_BOARD, PURPLE_BOARD, FROZEN_BOARD, BASE_CELL, APPLE_TYPES, GRAY_APPLE_TYPE, SPRITES, BOSS_XMIN, BOSS_XMAX, BOSS_YMIN, BOSS_YMAX, FINAL_XMIN, FINAL_XMAX, FINAL_YMIN, FINAL_YMAX } = C;
  const { mixRgb, clamp, easeOutCubic, lerp, areApplesMuted, setShadow, isSpeedPotionActive, isPhantomPotionActive, getWorldNow, getGameNow, easeInOutCubic } = U;

  const MINESWEEPER_NUM_COLORS = [
    '',
    '#1976d2',
    '#388e3c',
    '#d32f2f',
    '#303f9f',
    '#7b1fa2',
    '#00796b',
    '#212121',
    '#616161',
  ];

  const boardCacheCanvas = document.createElement('canvas');
  boardCacheCanvas.width = CANVAS_W;
  boardCacheCanvas.height = CANVAS_H;
  const boardCacheCtx = boardCacheCanvas.getContext('2d');
  let boardCacheKey = '';

  const trailColorPrefixCache = new Map();
  function getTrailColorPrefix(trailStr) {
    if (!trailStr) return 'rgba(199, 125, 255, ';
    if (trailColorPrefixCache.has(trailStr)) return trailColorPrefixCache.get(trailStr);
    const idx = trailStr.lastIndexOf(',');
    const pref = idx >= 0 ? trailStr.slice(0, idx + 1) + ' ' : 'rgba(199, 125, 255, ';
    trailColorPrefixCache.set(trailStr, pref);
    return pref;
  }

  const msCacheCanvas = document.createElement('canvas');
  msCacheCanvas.width = CANVAS_W;
  msCacheCanvas.height = CANVAS_H;
  const msCacheCtx = msCacheCanvas.getContext('2d');
  let msCacheKey = '';

  function drawMinesweeperBoard(now) {
    const ms = S.minesweeper;
    const key = `${ms.startTime}|${S.cols}|${S.rows}|${S.cellSize}|${ms.phase}|${ms.bombs.size}|${ms.singleExplosions.length}|${ms.blastSet.size}`;
    if (key !== msCacheKey) {
      msCacheKey = key;
      const singleExpSet = new Set(ms.singleExplosions.map((e) => `${e.x},${e.y}`));
      msCacheCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      msCacheCtx.textAlign = 'center';
      msCacheCtx.textBaseline = 'middle';
      msCacheCtx.font = `bold ${Math.floor(S.cellSize * 0.65)}px "Segoe UI", Arial, sans-serif`;

      for (let y = 0; y < S.rows; y++) {
        for (let x = 0; x < S.cols; x++) {
          const cellKey = `${x},${y}`;
          const px = x * S.cellSize;
          const py = y * S.cellSize;
          const isBomb = ms.bombs.has(cellKey);
          const num = ms.numbers[y][x];
          const isDetonated = ms.phase === 'detonated' && ms.blastSet.has(cellKey);
          const isSingleExp = singleExpSet.has(cellKey);

          if (isDetonated || isSingleExp) {
            msCacheCtx.fillStyle = isBomb ? '#ff3b30' : '#ff9500';
            msCacheCtx.fillRect(px, py, S.cellSize, S.cellSize);
          } else {
            msCacheCtx.fillStyle = num === 0 && !isBomb ? '#d6d6d6' : '#c0c0c0';
            msCacheCtx.fillRect(px, py, S.cellSize, S.cellSize);
          }

          msCacheCtx.strokeStyle = '#9a9a9a';
          msCacheCtx.lineWidth = 1;
          msCacheCtx.strokeRect(px + 0.5, py + 0.5, S.cellSize - 1, S.cellSize - 1);

          if (isBomb && ms.phase === 'countdown') {
            msCacheCtx.fillStyle = 'rgba(255, 59, 48, 0.28)';
            msCacheCtx.fillRect(px + 1, py + 1, S.cellSize - 2, S.cellSize - 2);
          } else if (!isBomb && num > 0 && !isDetonated) {
            msCacheCtx.fillStyle = MINESWEEPER_NUM_COLORS[num] || '#212121';
            msCacheCtx.fillText(String(num), px + S.cellSize / 2, py + S.cellSize / 2 + 1);
          }
        }
      }
    }

    ctx.drawImage(msCacheCanvas, 0, 0);

    if (ms.phase === 'countdown') {
      const pulse = 1 + Math.sin(now * 0.015) * 0.12;
      const bombSp = Bake.getBombSprite(S.cellSize, 0.28, '#222222');
      const sparkR = S.cellSize * 0.1;
      ms.bombs.forEach((bKey) => {
        const [bx, by] = bKey.split(',').map(Number);
        const cx = bx * S.cellSize + S.cellSize / 2;
        const cy = by * S.cellSize + S.cellSize / 2;
        const w = bombSp.canvas.width * pulse;
        const h = bombSp.canvas.height * pulse;
        ctx.drawImage(bombSp.canvas, cx - w / 2, cy - h / 2, w, h);
        ctx.fillStyle = '#ff9500';
        ctx.beginPath();
        ctx.arc(cx + S.cellSize * 0.16, cy - S.cellSize * 0.2, sparkR, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  function drawBoard(now) {
    if (S.minesweeper) {
      drawMinesweeperBoard(now);
      return;
    }

    if (S.tetrisEvent) {
      ctx.fillStyle = '#0c0e16';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= S.cols; x++) {
        ctx.moveTo(x * S.cellSize, 0);
        ctx.lineTo(x * S.cellSize, CANVAS_H);
      }
      for (let y = 0; y <= S.rows; y++) {
        ctx.moveTo(0, y * S.cellSize);
        ctx.lineTo(CANVAS_W, y * S.cellSize);
      }
      ctx.stroke();
      return;
    }

    if (S.paintEvent) {
      ctx.fillStyle = '#f8f9fa';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= S.cols; x++) {
        ctx.moveTo(x * S.cellSize, 0);
        ctx.lineTo(x * S.cellSize, CANVAS_H);
      }
      for (let y = 0; y <= S.rows; y++) {
        ctx.moveTo(0, y * S.cellSize);
        ctx.lineTo(CANVAS_W, y * S.cellSize);
      }
      ctx.stroke();
      return;
    }

    const mixQ = Math.round(S.boardPurpleMix * 16) / 16;
    let lightColor = mixRgb(GREEN_BOARD.light, PURPLE_BOARD.light, mixQ);
    let darkColor = mixRgb(GREEN_BOARD.dark, PURPLE_BOARD.dark, mixQ);

    if (S.timeStop && S.timeStop.phase === 'frozen') {
      lightColor = `rgb(${FROZEN_BOARD.light[0]}, ${FROZEN_BOARD.light[1]}, ${FROZEN_BOARD.light[2]})`;
      darkColor = `rgb(${FROZEN_BOARD.dark[0]}, ${FROZEN_BOARD.dark[1]}, ${FROZEN_BOARD.dark[2]})`;
    }

    // Тёмная пустота вокруг комнат в режиме непрерывной карты или при отдалении камеры
    const zCur = (S.settings && S.settings.zoom ? S.settings.zoom : 100) / 100;
    if (S.chaosMode || zCur < 1) {
      ctx.fillStyle = '#090612';
      ctx.fillRect(S.camX - CANVAS_W * 1.5, S.camY - CANVAS_H * 1.5, CANVAS_W * 3, CANVAS_H * 3);
    }

    const key = `${S.cols}|${S.rows}|${lightColor}|${darkColor}`;
    if (key !== boardCacheKey) {
      boardCacheKey = key;
      boardCacheCtx.fillStyle = lightColor;
      boardCacheCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      boardCacheCtx.fillStyle = darkColor;
      for (let y = 0; y < S.rows; y++) {
        for (let x = 0; x < S.cols; x++) {
          if ((x + y) % 2 !== 0) {
            boardCacheCtx.fillRect(x * S.cellSize, y * S.cellSize, S.cellSize, S.cellSize);
          }
        }
      }
    }
    ctx.drawImage(boardCacheCanvas, 0, 0);
  }

  function drawSingleApple(cx, cy, radius, type, now, teleportSoonRatio = 0, scale = 1) {
    // Предупреждение о скором телепорте (динамическое кольцо)
    if (teleportSoonRatio > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.3 + Math.sin(now * 0.03) * 0.35})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * scale * (1.35 + (1 - teleportSoonRatio) * 0.5), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Запекаем базовый радиус ОДИН раз и пульсируем через drawImage scale (0 лишних canvas!)
    const baseR = Math.round(radius);
    const sp = Bake.getAppleSprite(type.id || type.name || 'apple', {
      radius: baseR,
      withGlow: Boolean(S.chaosMode || type.id !== 'red'),
      body: type.body,
      highlight: type.highlight,
      glow: type.glow,
    });
    if (scale === 1) {
      ctx.drawImage(sp.canvas, cx - sp.cx, cy - sp.cy);
    } else {
      const dw = sp.canvas.width * scale;
      const dh = sp.canvas.height * scale;
      ctx.drawImage(sp.canvas, cx - dw / 2, cy - dh / 2, dw, dh);
    }
  }

  function drawApples(now) {
    if (S.state === 'cutscene' && S.cutscene) {
      const elapsed = now - S.cutscene.startTime;

      // Парящее первое яблоко до взрыва
      if (!S.cutscene.burstTriggered) {
        const liftT = clamp(elapsed / 1150, 0, 1);
        const yLift = easeOutCubic(liftT) * 56;
        const glowPulse = 1 + Math.sin(now * 0.025) * 0.2;
        const x = S.cutscene.appleX + (elapsed > 650 ? (Math.random() - 0.5) * 3 : 0);
        const y = S.cutscene.appleY - yLift;

        // Сияние вокруг яблока
        const grad = ctx.createRadialGradient(x, y, 2, x, y, 36 * glowPulse);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        grad.addColorStop(0.5, 'rgba(255, 214, 10, 0.55)');
        grad.addColorStop(1, 'rgba(255, 214, 10, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, 36 * glowPulse, 0, Math.PI * 2);
        ctx.fill();

        drawSingleApple(x, y, BASE_CELL * 0.38 * (1 + liftT * 0.25), APPLE_TYPES[0], now);
      }

      // Разлетающиеся и падающие цветные яблоки
      if (S.cutscene.flyingApples.length > 0) {
        const flightElapsed = elapsed - 1850;
        S.cutscene.flyingApples.forEach((fa) => {
          const t = clamp((flightElapsed - fa.delay) / 680, 0, 1);
          const eased = easeOutCubic(t);
          const x = lerp(fa.startX, fa.targetX, eased);
          const arc = Math.sin(t * Math.PI) * 95;
          const y = lerp(fa.startY, fa.targetY, eased) - arc;
          const type = APPLE_TYPES[fa.typeIndex];
          drawSingleApple(x, y, S.cellSize * 0.4, type, now);
        });
      }
      return;
    }

    // Обычная отрисовка яблок (скрываем во время катсцены перемешивания на карте)
    if (S.randomEffect && S.randomEffect.kind === 'fake_apples') return;
    const muted = areApplesMuted();
    const baseRadius = S.cellSize * (S.chaosMode ? 0.42 : 0.36);
    S.apples.forEach((apple) => {
      const cx = (apple.x + 0.5) * S.cellSize;
      const cy = (apple.y + 0.5) * S.cellSize;
      const pulse = S.isTouchPerfMode ? 1 : (1 + Math.sin(now * 0.006 + apple.x) * 0.06);
      const type = muted ? GRAY_APPLE_TYPE : APPLE_TYPES[apple.typeIndex];

      let teleportSoonRatio = 0;
      if (S.chaosMode && Number.isFinite(apple.teleportAt)) {
        const remaining = apple.teleportAt - now;
        if (remaining < 900) {
          teleportSoonRatio = clamp(remaining / 900, 0, 1);
        }
      }
      drawSingleApple(cx, cy, baseRadius, type, now, teleportSoonRatio, pulse);
    });

    // Зачарованное Золотое яблоко из Minecraft (пиксель-арт)
    if (S.mcGoldenApple) {
      const mx = (S.mcGoldenApple.x + 0.5) * S.cellSize;
      const my = (S.mcGoldenApple.y + 0.5) * S.cellSize;
      const bob = Math.sin(now * 0.007) * 2.5;
      const p = S.cellSize * 0.095; // размер пикселя

      ctx.save();
      ctx.translate(mx, my + bob);
      ctx.shadowColor = '#bf5af2';
      setShadow(14);

      // Тёмно-золотая обводка
      ctx.fillStyle = '#9e6b00';
      ctx.fillRect(-4 * p, -2 * p, 8 * p, 5 * p);
      ctx.fillRect(-3 * p, -3 * p, 6 * p, 7 * p);

      // Основное золотое тело
      ctx.fillStyle = '#ffd60a';
      ctx.fillRect(-3 * p, -2 * p, 6 * p, 5 * p);
      ctx.fillRect(-2 * p, -2.5 * p, 4 * p, 6 * p);

      // Светлый блик как в оригинале
      ctx.fillStyle = '#fff9c4';
      ctx.fillRect(-2.5 * p, -1.5 * p, 1.5 * p, 1.5 * p);
      ctx.fillRect(-1.5 * p, -2 * p, p, p);

      // Коричневый пиксельный черенок и лист
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(-0.5 * p, -4.5 * p, p, 2 * p);
      ctx.fillRect(0.5 * p, -5 * p, p, p);

      // Сияние зачарования
      const glint = 0.25 + Math.abs(Math.sin(now * 0.008)) * 0.35;
      ctx.fillStyle = `rgba(191, 90, 242, ${glint})`;
      ctx.fillRect(-3 * p, -2 * p, 6 * p, 5 * p);
      ctx.restore();
    }
  }

  function drawSnake(progress, now) {
    // 📦 В Картонной Коробке (MGS) змейка полностью спрятана внутри коробки
    if (Fn.isBoxStealthActive && Fn.isBoxStealthActive(getGameNow())) {
      return;
    }
    // Мигание при неуязвимости после урона
    const isInvuln = now < S.invulnUntil;
    if (isInvuln && Math.floor(now / 80) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.45;
    }

    // Динамичный след скорости в режиме хаоса и под Зельем скорости
    const gNow = getGameNow();
    const hasSpeedBuff = isSpeedPotionActive(gNow);
    const hasPhantomBuff = isPhantomPotionActive(gNow);
    const skin = Fn.getEquippedSkin ? Fn.getEquippedSkin() : null;
    if ((S.chaosMode || hasSpeedBuff) && S.speedTrail.length > 0) {
      const trailPref = getTrailColorPrefix(skin && skin.trail);
      const stride = S.isTouchPerfMode ? 2 : 1;
      for (let ti = 0; ti < S.speedTrail.length; ti += stride) {
        const pt = S.speedTrail[ti];
        ctx.fillStyle = pt.potion
          ? `rgba(0, 229, 255, ${pt.life * 0.44})`
          : `${trailPref}${pt.life * 0.3})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, S.cellSize * (pt.potion ? 0.44 : 0.35) * pt.life, 0, Math.PI * 2);
        ctx.fill();
        if (pt.potion && !S.isTouchPerfMode) {
          ctx.fillStyle = `rgba(255, 214, 10, ${pt.life * 0.5})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, S.cellSize * 0.18 * pt.life, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    const t = S.state === 'playing' ? progress : 1;
    const points =
      S.snakeBoss && S.snakeBoss.playerPxOverride
        ? S.snakeBoss.playerPxOverride
        : S.snake.map((seg, idx) => {
          const rawPrev = S.prevSnake[idx] || S.prevSnake[S.prevSnake.length - 1] || seg;
          const wrapped = Math.abs(seg.x - rawPrev.x) > 1 || Math.abs(seg.y - rawPrev.y) > 1;
          const prev = wrapped ? seg : rawPrev;
          return {
            x: (lerp(prev.x, seg.x, t) + 0.5) * S.cellSize,
            y: (lerp(prev.y, seg.y, t) + 0.5) * S.cellSize,
          };
        });

    if (points.length === 0) return;

    const baseWidth = S.cellSize * (S.chaosMode ? 0.78 : 0.72);
    const bodyColor = hasPhantomBuff
      ? '#a855f7'
      : hasSpeedBuff
        ? '#00b4d8'
        : S.chaosMode
          ? (skin ? skin.chaosBody : '#6c5ce7')
          : (skin ? skin.body : '#4e7cf6');
    const headColor = hasPhantomBuff
      ? '#d8b4fe'
      : hasSpeedBuff
        ? '#00e5ff'
        : S.chaosMode
          ? (skin ? skin.chaosHead : '#5f27cd')
          : (skin ? skin.head : '#4674e9');

    if (hasPhantomBuff) {
      ctx.save();
      ctx.globalAlpha = 0.55;
    }
    if (S.chaosMode || hasSpeedBuff || hasPhantomBuff) {
      ctx.save();
      ctx.shadowColor = hasPhantomBuff
        ? 'rgba(168, 85, 247, 0.85)'
        : hasSpeedBuff
          ? 'rgba(0, 229, 255, 0.85)'
          : 'rgba(0, 229, 255, 0.45)';
      setShadow(hasSpeedBuff || hasPhantomBuff ? 14 : 8);
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const midasSpread = S.midasDeath
      ? clamp((gNow - S.midasDeath.startTime) / (S.midasDeath.duration * 0.52), 0, 1) * (points.length + 1)
      : -1;
    const victorySpread =
      S.state === 'victory_cutscene' && S.victoryCutscene
        ? clamp((gNow - S.victoryCutscene.startTime - 220) / 1700, 0, 1) * (points.length + 1)
        : -1;
    const isFinalDashCatchHint = Boolean(
      S.snakeBoss &&
      S.snakeBoss.subState === 'phase3_3' &&
      S.snakeBoss.p3 &&
      S.snakeBoss.p3.bhStage === 'dash_warn'
    );

    for (let i = points.length - 1; i > 0; i--) {
      const p1 = points[i];
      const p2 = points[i - 1];
      if (Math.hypot(p1.x - p2.x, p1.y - p2.y) > S.cellSize * 2.5) continue;
      const ratio = 1 - i / (points.length + 2);
      const width = baseWidth * (0.62 + 0.38 * ratio);
      const segGold = midasSpread > 0 && i <= midasSpread;
      const segRainbow = victorySpread > 0 && i <= victorySpread;

      if (segRainbow) {
        const hue = (gNow * 0.42 + i * 26) % 360;
        ctx.strokeStyle = `hsl(${hue}, 95%, 56%)`;
        ctx.lineWidth = width + 4;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        ctx.strokeStyle = `hsl(${(hue + 40) % 360}, 100%, 76%)`;
        ctx.lineWidth = Math.max(2, width * 0.45);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        continue;
      }

      if (segGold) {
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = width + 3;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        ctx.strokeStyle = i % 2 === 0 ? '#fbbf24' : '#f59e0b';
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(254, 249, 195, 0.75)';
        ctx.lineWidth = Math.max(1.5, width * 0.28);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        continue;
      }

      if (isFinalDashCatchHint) {
        const pulse = 0.55 + Math.abs(Math.sin(gNow * 0.015)) * 0.45;
        ctx.strokeStyle = `rgba(74, 222, 128, ${pulse})`;
        ctx.lineWidth = width + 5;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      } else if (skin && skin.outline && !hasPhantomBuff && !hasSpeedBuff) {
        ctx.strokeStyle = skin.outline;
        ctx.lineWidth = width + 3;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }

      ctx.strokeStyle = bodyColor;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      if (hasSpeedBuff) {
        ctx.strokeStyle = '#ffd60a';
        ctx.lineWidth = Math.max(1.5, width * 0.25);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }

    const head = points[0];
    const headGold = midasSpread >= 0;
    const headRainbow = victorySpread >= 0;
    if (headRainbow) {
      const hue = (gNow * 0.42) % 360;
      ctx.fillStyle = `hsl(${hue}, 95%, 60%)`;
      ctx.beginPath();
      ctx.arc(head.x, head.y, baseWidth * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(head.x, head.y, baseWidth * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (headGold) {
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(head.x, head.y, baseWidth * 0.55 + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(head.x, head.y, baseWidth * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(254, 249, 195, 0.8)';
      ctx.beginPath();
      ctx.arc(head.x - baseWidth * 0.14, head.y - baseWidth * 0.14, baseWidth * 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      if (skin && skin.outline && !hasPhantomBuff && !hasSpeedBuff) {
        ctx.fillStyle = skin.outline;
        ctx.beginPath();
        ctx.arc(head.x, head.y, baseWidth * 0.55 + 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = headColor;
      ctx.beginPath();
      ctx.arc(head.x, head.y, baseWidth * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    if (S.goldenShield) {
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(head.x, head.y, baseWidth * 0.72 + Math.sin(gNow * 0.01) * 1.6, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (S.chaosMode || hasSpeedBuff || hasPhantomBuff) {
      ctx.restore();
    }
    if (hasPhantomBuff) {
      ctx.restore();
    }

    // Глаза сразу смотрят в сторону запланированного поворота (мгновенный отклик как в Google Snake)
    const eyeDir =
      S.snakeBoss && S.snakeBoss.playerDirOverride
        ? S.snakeBoss.playerDirOverride
        : S.inputQueue && S.inputQueue.length > 0
          ? S.inputQueue[0]
          : S.dir;
    const eyeOffsetForward = S.cellSize * 0.14;
    const eyeOffsetSide = S.cellSize * 0.19;
    const perpX = -eyeDir.y;
    const perpY = eyeDir.x;

    const leftEye = {
      x: head.x + eyeDir.x * eyeOffsetForward + perpX * eyeOffsetSide,
      y: head.y + eyeDir.y * eyeOffsetForward + perpY * eyeOffsetSide,
    };
    const rightEye = {
      x: head.x + eyeDir.x * eyeOffsetForward - perpX * eyeOffsetSide,
      y: head.y + eyeDir.y * eyeOffsetForward - perpY * eyeOffsetSide,
    };

    const eyeRadius = Math.max(2.4, S.cellSize * 0.13);
    const pupilRadius = Math.max(1.2, S.cellSize * 0.065);

    [leftEye, rightEye].forEach((eye) => {
      if (S.state === 'gameover') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, S.cellSize * 0.07);
        const r = eyeRadius * 0.85;
        ctx.beginPath();
        ctx.moveTo(eye.x - r, eye.y - r);
        ctx.lineTo(eye.x + r, eye.y + r);
        ctx.moveTo(eye.x + r, eye.y - r);
        ctx.lineTo(eye.x - r, eye.y + r);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(eye.x, eye.y, eyeRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = S.chaosMode ? '#ff2a85' : '#1a237e';
        ctx.beginPath();
        ctx.arc(
          eye.x + eyeDir.x * (eyeRadius * 0.35),
          eye.y + eyeDir.y * (eyeRadius * 0.35),
          pupilRadius,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    });

    // Эффект молнии на змейке сразу после удара
    if (S.state === 'cutscene' && S.cutscene && S.cutscene.lightningTriggered) {
      const boltAge = now - S.cutscene.startTime - 1850;
      if (boltAge < 380 && S.cutscene.lightningBolt.length > 1) {
        const alpha = 1 - boltAge / 380;
        ctx.save();
        ctx.strokeStyle = `rgba(224, 170, 255, ${alpha})`;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        S.cutscene.lightningBolt.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    if (isInvuln && Math.floor(now / 80) % 2 === 0) {
      ctx.restore();
    }

    // Портальная пушка, закреплённая возле лица змейки
    if (S.hasPortalGun) {
      const gunX = head.x + S.dir.x * (S.cellSize * 0.42) + perpX * (S.cellSize * 0.42);
      const gunY = head.y + S.dir.y * (S.cellSize * 0.42) + perpY * (S.cellSize * 0.42);
      const angle = Math.atan2(S.dir.y, S.dir.x);
      ctx.save();
      ctx.translate(gunX, gunY);
      ctx.rotate(angle);
      ctx.fillStyle = '#f8f9fa';
      ctx.fillRect(-5, -3, 11, 6);
      ctx.fillStyle = '#222222';
      ctx.fillRect(4, -2, 3, 4);
      ctx.fillStyle = '#00c7ff';
      ctx.fillRect(-2, -1.5, 5, 3);
      ctx.restore();
    }
  }

  function drawEffects() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Двойные ударные волны
    S.rings.forEach((r) => {
      const alpha = clamp(r.life, 0, 1);
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4 * alpha + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.65;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius * 0.88, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Жёсткие искры-стрелы (вытянутые по вектору скорости + горячее белое ядро)
    S.particles.forEach((p) => {
      const alpha = clamp(p.life, 0, 1);
      const spd = Math.hypot(p.vx, p.vy);
      const tailLen = Math.min(18, Math.max(4, spd * 0.065));
      const nx = spd > 1 ? p.vx / spd : 1;
      const ny = spd > 1 ? p.vy / spd : 0;

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.8, p.size * 0.9);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - nx * tailLen, p.y - ny * tailLen);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, p.size * 0.4);
      ctx.beginPath();
      ctx.moveTo(p.x - nx * (tailLen * 0.5), p.y - ny * (tailLen * 0.5));
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    });

    ctx.restore();

    // Скоростные линии по краям экрана (хаос или Зелье скорости)
    const speedActive = isSpeedPotionActive(getWorldNow());
    if ((S.chaosMode || speedActive) && S.state === 'playing' && (!S.timeStop || S.timeStop.phase !== 'frozen')) {
      ctx.save();
      ctx.strokeStyle = speedActive ? 'rgba(0, 229, 255, 0.36)' : 'rgba(224, 170, 255, 0.22)';
      ctx.lineWidth = speedActive ? 2.5 : 2;
      const t = getGameNow() * (speedActive ? 0.022 : 0.012);
      for (let i = 0; i < 8; i++) {
        const y = ((i * 73 + t * 55) % CANVAS_H);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(24, y);
        ctx.moveTo(CANVAS_W - 24, CANVAS_H - y);
        ctx.lineTo(CANVAS_W, CANVAS_H - y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Выпадающие кристаллы-ингредиенты с боссов и фиолетовых молний
    if (S.worldDrops.length > 0) {
      const wNow = getWorldNow();
      S.worldDrops.forEach((wd) => {
        const el = wNow - wd.bornAt;
        const t = clamp(el / wd.durationMs, 0, 1);
        const rad = S.cellSize * (0.58 + Math.sin(wNow * 0.025) * 0.08);
        ctx.save();
        if (S.settings.glowEffects) {
          const gd = Bake.getGlowDisc(wd.color, rad * 1.6);
          ctx.drawImage(gd.canvas, wd.x - gd.cx, wd.y - gd.cy);
        }
        ctx.fillStyle = '#0c1222';
        ctx.strokeStyle = wd.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(wd.x, wd.y, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (wd.id === 'lightning_clot') {
          ctx.fillStyle = '#ffd60a';
          ctx.beginPath();
          ctx.moveTo(wd.x + 2, wd.y - rad * 0.65);
          ctx.lineTo(wd.x - rad * 0.45, wd.y + 1);
          ctx.lineTo(wd.x + 0.5, wd.y + 1);
          ctx.lineTo(wd.x - 1.5, wd.y + rad * 0.65);
          ctx.lineTo(wd.x + rad * 0.45, wd.y - 1);
          ctx.lineTo(wd.x - 0.5, wd.y - 1);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = '#ff3b5c';
          ctx.beginPath();
          ctx.arc(wd.x, wd.y, rad * 0.46, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(wd.x - 1.5, wd.y - 1.5, rad * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.shadowBlur = 0;
        ctx.globalAlpha = clamp(1.25 - t, 0, 1);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(wd.label, wd.x, wd.y - rad - 6);
        ctx.restore();
      });
    }

    // Тёмная виньетка при сильной тряске / ударе (запечённый кэш!)
    if (S.shakeIntensity > 5) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.35, (S.shakeIntensity - 5) * 0.03);
      ctx.drawImage(Bake.getShakeVignette(CANVAS_W, CANVAS_H), 0, 0);
      ctx.restore();
    }
  }

  function drawRoadRollerBody(isFlying) {
    if (isFlying) {
      ctx.strokeStyle = 'rgba(255, 179, 0, 0.55)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(-54, 0);
      ctx.lineTo(-26, 0);
      ctx.stroke();
    }
    const rr = Bake.getRoadRollerSprite();
    ctx.drawImage(rr.canvas, -rr.cx, -rr.cy);
  }

  function drawTimeStopOverlayAndKnives(now) {
    if (!S.timeStop) return;

    if (S.timeStop.phase === 'frozen') {
      const elapsed = now - S.timeStop.startTime;

      // Эффект расширения сферы инверсии "ZA WARUDO"
      if (elapsed < 650) {
        const t = easeOutCubic(clamp(elapsed / 650, 0, 1));
        const maxR = Math.hypot(CANVAS_W, CANVAS_H);
        const r = t * maxR;
        ctx.save();
        ctx.globalCompositeOperation = 'difference';
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(S.timeStop.originX, S.timeStop.originY, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = `rgba(255, 214, 10, ${1 - t})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(S.timeStop.originX, S.timeStop.originY, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Виньетка остановленного времени
      const grad = ctx.createRadialGradient(
        CANVAS_W / 2,
        CANVAS_H / 2,
        CANVAS_H * 0.28,
        CANVAS_W / 2,
        CANVAS_H / 2,
        CANVAS_W * 0.65
      );
      grad.addColorStop(0, 'rgba(15, 10, 30, 0)');
      grad.addColorStop(1, 'rgba(15, 10, 30, 0.45)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    // Отрисовка траекторий (пока время остановлено или за 1.5 сек до залпа) и самих ножей
    const showWarning = S.timeStop.phase === 'frozen' || S.timeStop.phase === 'arming';
    const warningPulse =
      S.timeStop.phase === 'arming'
        ? 0.45 + Math.abs(Math.sin(now * 0.025)) * 0.5
        : 0.35 + Math.abs(Math.sin(now * 0.01)) * 0.3;

    S.timeStop.knives.forEach((k) => {
      if (!k.active) return;

      if (showWarning) {
        ctx.save();
        ctx.strokeStyle = k.isRoller
          ? `rgba(255, 214, 10, ${warningPulse + 0.15})`
          : `rgba(255, 45, 45, ${warningPulse})`;
        ctx.lineWidth = k.isRoller ? 4 : 2.2;
        ctx.setLineDash(k.isRoller ? [12, 6] : [8, 6]);
        ctx.beginPath();
        ctx.moveTo(k.x, k.y);
        ctx.lineTo(k.x + Math.cos(k.angle) * 900, k.y + Math.sin(k.angle) * 900);
        ctx.stroke();
        ctx.restore();
      }

      // Появление ножа / бетоноукладчика (плавный масштаб)
      const age = Math.min(1, (now - k.spawnedAt) / 140);
      const scale = easeOutCubic(age);

      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.rotate(k.angle);
      ctx.scale(scale, scale);

      if (k.isRoller) {
        drawRoadRollerBody(S.timeStop.phase === 'flying');
        ctx.restore();
        return;
      }

      // След полёта
      if (S.timeStop.phase === 'flying') {
        ctx.strokeStyle = 'rgba(255, 214, 10, 0.6)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-36, 0);
        ctx.lineTo(-10, 0);
        ctx.stroke();
      }

      // Клинок ножа (серебристый)
      ctx.fillStyle = '#e8eef5';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-4, -4);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fill();

      // Тёмная грань клинка
      ctx.fillStyle = '#9aa8b8';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fill();

      // Гарда и рукоять (золотые, как у Дио)
      ctx.fillStyle = '#ffd60a';
      ctx.fillRect(-6, -5.5, 2.5, 11);
      ctx.fillStyle = '#b58900';
      ctx.fillRect(-13, -2, 7, 4);

      ctx.restore();
    });
  }

  function getCameraTransform(now) {
    let zoom = 1;
    let cx = S.camX;
    let cy = S.camY;
    let angle = 0;

    if (S.state === 'victory_cutscene' && S.victoryCutscene) {
      const vc = S.victoryCutscene;
      const elapsed = getGameNow() - vc.startTime;
      const arenaCx = vc.hadDefeatedDog
        ? ((BOSS_XMIN + BOSS_XMAX) * 0.5 + 0.5) * S.cellSize
        : ((FINAL_XMIN + FINAL_XMAX - 3) * 0.5 + 0.5) * S.cellSize;
      const arenaCy = vc.hadDefeatedDog
        ? ((BOSS_YMIN + BOSS_YMAX) * 0.5 + 0.5) * S.cellSize
        : ((FINAL_YMIN + FINAL_YMAX) * 0.5 + 0.5) * S.cellSize;
      if (elapsed < 1200) {
        const t = easeInOutCubic(clamp(elapsed / 900, 0, 1));
        zoom = lerp(1, 1.24, t);
        cx = lerp(S.camX, vc.ax, t * 0.65);
        cy = lerp(S.camY, vc.ay, t * 0.65);
      } else {
        const t = easeOutCubic(clamp((elapsed - 1200) / 2200, 0, 1));
        zoom = lerp(1.24, 1.02, t);
        cx = lerp(vc.ax, arenaCx, t * 0.7);
        cy = lerp(vc.ay, arenaCy, t * 0.7);
      }
    } else if (S.state === 'cutscene' && S.cutscene) {
      const elapsed = now - S.cutscene.startTime;
      if (elapsed < 1850) {
        const zoomInT = clamp(elapsed / 700, 0, 1);
        zoom = lerp(1, 1.48, easeInOutCubic(zoomInT));
        cx = lerp(CANVAS_W / 2, S.cutscene.focusX, easeInOutCubic(zoomInT));
        cy = lerp(CANVAS_H / 2, S.cutscene.focusY - 18, easeInOutCubic(zoomInT));
      } else {
        const zoomOutT = clamp((elapsed - 1850) / 1100, 0, 1);
        zoom = lerp(1.48, 1, easeOutCubic(zoomOutT));
        cx = lerp(S.cutscene.focusX, CANVAS_W / 2, easeOutCubic(zoomOutT));
        cy = lerp(S.cutscene.focusY - 18, CANVAS_H / 2, easeOutCubic(zoomOutT));
      }
    } else if (S.snakeBoss && S.snakeBoss.camZoom && S.snakeBoss.camZoom !== 1) {
      zoom = S.snakeBoss.camZoom;
    } else if (S.randomEffect && S.randomEffect.kind === 'world_rotate') {
      const elapsed = now - S.randomEffect.startTime;
      if (elapsed >= S.randomEffect.warnDuration) {
        const active = elapsed - S.randomEffect.warnDuration;
        const dur = S.randomEffect.duration;
        let rotProgress = 1;
        if (active < 650) {
          rotProgress = easeInOutCubic(active / 650);
        } else if (active > dur - 650) {
          rotProgress = easeInOutCubic(clamp((dur - active) / 650, 0, 1));
        }
        angle = S.randomEffect.targetAngle * rotProgress;
        if (Math.abs(Math.abs(S.randomEffect.targetAngle) - Math.PI / 2) < 0.1) {
          zoom = lerp(1, 0.86, rotProgress);
        }
      }
    }

    // Пользовательская настройка приближения/масштаба (70%–130%) — работает вживую
    const userZoom = clamp((S.settings && S.settings.zoom ? S.settings.zoom : 100) / 100, 0.7, 1.3);
    if (userZoom !== 1 && S.state !== 'cutscene') {
      zoom *= userZoom;
    }

    const activeShake = S.settings.screenShake ? S.shakeIntensity : 0;
    const shakeX = activeShake > 0 ? (Math.random() - 0.5) * activeShake * 2 : 0;
    const shakeY = activeShake > 0 ? (Math.random() - 0.5) * activeShake * 2 : 0;

    return { zoom, cx, cy, angle, shakeX, shakeY };
  }

  function drawDisasterGround(now) {
    if (!S.disaster) return;

    if (S.disaster.kind === 'meteors') {
      // Горячие клетки после падения метеоритов
      S.disaster.hotZones.forEach((z) => {
        const px = z.x * S.cellSize;
        const py = z.y * S.cellSize;
        const pulse = 0.72 + Math.sin(now * 0.015 + z.x) * 0.18;
        ctx.save();
        ctx.fillStyle = z.type === 'core' ? `rgba(255, 45, 45, ${pulse})` : `rgba(255, 149, 0, ${pulse * 0.85})`;
        ctx.fillRect(px + 1, py + 1, S.cellSize - 2, S.cellSize - 2);
        ctx.restore();
      });

      // Цели падения метеоритов
      S.disaster.meteors.forEach((m) => {
        if (m.impacted) return;
        const t = clamp((now - m.startTime) / m.fallDuration, 0, 1);
        const cx = (m.tx + 0.5) * S.cellSize;
        const cy = (m.ty + 0.5) * S.cellSize;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 59, 48, ${0.4 + t * 0.6})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, S.cellSize * (1.2 - t * 0.7), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });
    } else if (S.disaster.kind === 'spikes') {
      const isWarn = S.disaster.wavePhase === 'warn';
      const isActive = S.disaster.wavePhase === 'active';
      S.disaster.cells.forEach((c) => {
        const px = c.x * S.cellSize;
        const py = c.y * S.cellSize;
        const cx = px + S.cellSize / 2;
        const cy = py + S.cellSize / 2;
        if (isWarn) {
          const alpha = 0.28 + Math.abs(Math.sin(now * 0.02)) * 0.45;
          ctx.fillStyle = `rgba(255, 45, 45, ${alpha})`;
          ctx.fillRect(px + 1, py + 1, S.cellSize - 2, S.cellSize - 2);
          ctx.strokeStyle = 'rgba(255, 214, 10, 0.65)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(cx - 4, cy - 4);
          ctx.lineTo(cx + 4, cy + 4);
          ctx.moveTo(cx + 4, cy - 4);
          ctx.lineTo(cx - 4, cy + 4);
          ctx.stroke();
        } else if (isActive) {
          ctx.fillStyle = 'rgba(40, 10, 18, 0.75)';
          ctx.fillRect(px + 1, py + 1, S.cellSize - 2, S.cellSize - 2);
        }
      });
    } else if (S.disaster.kind === 'storm') {
      S.disaster.cells.forEach((c) => {
        const cx = (c.x + 0.5) * S.cellSize;
        const cy = (c.y + 0.5) * S.cellSize;
        if (S.disaster.wavePhase === 'warn') {
          const alpha = 0.25 + Math.abs(Math.sin(now * 0.025)) * 0.35;
          ctx.fillStyle = `rgba(15, 25, 55, ${alpha + 0.15})`;
          ctx.fillRect((c.x - 1) * S.cellSize, (c.y - 1) * S.cellSize, S.cellSize * 3, S.cellSize * 3);
          ctx.strokeStyle = `rgba(0, 229, 255, ${alpha + 0.2})`;
          ctx.lineWidth = 2;
          ctx.strokeRect((c.x - 1) * S.cellSize + 1, (c.y - 1) * S.cellSize + 1, S.cellSize * 3 - 2, S.cellSize * 3 - 2);
          ctx.beginPath();
          ctx.arc(cx, cy, S.cellSize * 0.6, 0, Math.PI * 2);
          ctx.stroke();
        } else if (S.disaster.wavePhase === 'active') {
          ctx.fillStyle = 'rgba(0, 229, 255, 0.5)';
          ctx.fillRect((c.x - 1) * S.cellSize, (c.y - 1) * S.cellSize, S.cellSize * 3, S.cellSize * 3);
        }
      });
    } else if (S.disaster.kind === 'hail' && S.disaster.wavePhase === 'warn') {
      const t = clamp((now - S.disaster.wavePhaseAt) / (S.disaster.hailWarnMs || 1150), 0, 1);
      S.disaster.cells.forEach((c) => {
        const cx = (c.x + 0.5) * S.cellSize;
        const cy = (c.y + 0.5) * S.cellSize;
        ctx.fillStyle = `rgba(140, 234, 255, ${0.25 + t * 0.45})`;
        ctx.beginPath();
        ctx.arc(cx, cy, S.cellSize * (0.2 + t * 0.25), 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (S.disaster.kind === 'black_hole') {
      drawSharedBlackHoleGround(S.disaster, now);
    } else if (S.disaster.kind === 'rift') {
      drawSharedRiftGround(S.disaster, now);
    } else if (S.disaster.kind === 'flowey') {
      const d = S.disaster;
      const cs = S.cellSize;
      const fxPx = (d.fx + 0.5) * cs;
      const fyPx = (d.fy + 0.5) * cs;

      // Клумба/земля под Флауи в центре
      ctx.save();
      ctx.fillStyle = 'rgba(42, 24, 14, 0.85)';
      ctx.beginPath();
      ctx.ellipse(fxPx, fyPx + cs * 0.25, cs * 0.9, cs * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Ядовитые споры на земле (на Аду)
      if (d.spores && d.spores.length > 0) {
        d.spores.forEach((sp) => {
          const sx = (sp.x + 0.5) * cs;
          const sy = (sp.y + 0.5) * cs;
          const a = clamp((sp.until - now) / 2100, 0.15, 0.75);
          ctx.fillStyle = `rgba(147, 51, 234, ${a * 0.55})`;
          ctx.beginPath();
          ctx.arc(sx, sy, cs * 0.55, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Цветы узоров на поле
      if (d.flowers && d.flowers.length > 0) {
        d.flowers.forEach((fl) => {
          const cx = (fl.x + 0.5) * cs;
          const cy = (fl.y + 0.5) * cs;
          const isBloomed = now >= fl.bloomAt;
          const sproutT = clamp((now - fl.sproutAt) / Math.max(1, fl.bloomAt - fl.sproutAt), 0, 1);
          const bob = Math.sin(now * 0.006 + fl.phase) * 1.4;

          if (!isBloomed) {
            const col = fl.kind === 'poison' ? 'rgba(156, 163, 175, 0.7)' : fl.kind === 'speed' ? 'rgba(56, 189, 248, 0.75)' : 'rgba(250, 204, 21, 0.8)';
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(cx, cy, cs * (0.18 + sproutT * 0.25), 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = fl.kind === 'poison' ? '#6b7280' : '#4ade80';
            ctx.fillRect(cx - 1.5, cy - cs * 0.2 * sproutT, 3, cs * 0.28 * sproutT);
            return;
          }

          const spr =
            fl.kind === 'poison'
              ? SPRITES.flowerBadGrey
              : fl.kind === 'speed'
              ? SPRITES.flowerGoodSpeed
              : SPRITES.flowerGoodHeal;

          // Мягкая аура под хорошими цветными цветами и серая тень под плохими
          if (fl.kind === 'poison') {
            ctx.fillStyle = 'rgba(24, 24, 27, 0.42)';
            ctx.beginPath();
            ctx.arc(cx, cy + cs * 0.12, cs * 0.45, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = fl.kind === 'speed' ? 'rgba(56, 189, 248, 0.34)' : 'rgba(250, 204, 21, 0.34)';
            ctx.beginPath();
            ctx.arc(cx, cy, cs * 0.56, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.save();
          ctx.translate(cx, cy + bob);
          ctx.imageSmoothingEnabled = false;
          if (spr && spr.complete && spr.naturalWidth > 0) {
            const sz = cs * 1.15;
            if (fl.kind !== 'poison') {
              ctx.shadowColor = fl.kind === 'speed' ? '#38bdf8' : '#fde047';
              setShadow(7);
            }
            ctx.drawImage(spr, -sz / 2, -sz * 0.54, sz, sz);
          } else {
            ctx.fillStyle = fl.kind === 'poison' ? '#9ca3af' : fl.kind === 'speed' ? '#38bdf8' : '#facc15';
            ctx.beginPath();
            ctx.arc(0, 0, cs * 0.32, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });
      }
      ctx.restore();
    }
  }

  function drawSharedBlackHoleGround(d, now) {
    const cx = (d.bhX + 0.5) * S.cellSize;
    const cy = (d.bhY + 0.5) * S.cellSize;
    const cs = S.cellSize;

    if (d.bhPhase !== 'explode') {
      const wellR = d.bhPhase === 'warn' ? cs * 2.5 : cs * 4.4;
      const grad = ctx.createRadialGradient(cx, cy, cs * 0.3, cx, cy, wellR);
      grad.addColorStop(0, 'rgba(5, 0, 14, 0.88)');
      grad.addColorStop(0.45, 'rgba(88, 28, 135, 0.42)');
      grad.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, wellR, 0, Math.PI * 2);
      ctx.fill();
    }

    if (d.bhPhase === 'active') {
      const timeToPull = d.nextPullAt - now;
      if (timeToPull > 0 && timeToPull <= d.pullWarnMs) {
        const pt = clamp(1 - timeToPull / d.pullWarnMs, 0, 1);
        const pullR = lerp(cs * 5.2, cs * 0.9, pt);
        ctx.save();
        ctx.strokeStyle = `rgba(232, 121, 249, ${0.25 + pt * 0.65})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, pullR, 0, Math.PI * 2);
        ctx.stroke();

        const head = S.snake[0];
        if (head && Math.abs(d.bhX - head.x) + Math.abs(d.bhY - head.y) > 2) {
          const hx = (head.x + 0.5) * cs;
          const hy = (head.y + 0.5) * cs;
          ctx.strokeStyle = `rgba(240, 171, 252, ${0.35 + pt * 0.55})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(lerp(hx, cx, 0.35 + pt * 0.25), lerp(hy, cy, 0.35 + pt * 0.25));
          ctx.stroke();
        }
        ctx.restore();
      }
    } else if (d.bhPhase === 'collapse_warn') {
      const ct = clamp((now - d.bhPhaseAt) / d.collapseWarnMs, 0, 1);
      ctx.save();
      ctx.strokeStyle = `rgba(232, 121, 249, ${0.4 + Math.abs(Math.sin(now * 0.03)) * 0.5})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, d.maxRingR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(192, 132, 252, ${0.08 + ct * 0.14})`;
      ctx.beginPath();
      ctx.arc(cx, cy, d.maxRingR * ct, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSharedBlackHoleAir(d, now) {
    const cx = (d.bhX + 0.5) * S.cellSize;
    const cy = (d.bhY + 0.5) * S.cellSize;
    const cs = S.cellSize;

    if (d.bhPhase === 'explode') {
      const waves = d.blastWaves && d.blastWaves.length > 0 ? d.blastWaves : [{ startAt: d.bhPhaseAt, duration: d.explodeMs }];
      ctx.save();
      waves.forEach((bw, wIdx) => {
        if (now < bw.startAt) return;
        const t = clamp((now - bw.startAt) / bw.duration, 0, 1);
        if (t >= 1) return;
        const ringR = lerp(cs * 0.6, d.maxRingR, easeOutCubic(t));
        const alpha = clamp(1 - t * 0.82, 0, 1);

        if (wIdx === 0 && t < 0.45) {
          const coreAlpha = (1 - t / 0.45) * 0.88;
          const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, ringR * 0.65);
          grad.addColorStop(0, `rgba(255, 255, 255, ${coreAlpha})`);
          grad.addColorStop(0.4, `rgba(232, 121, 249, ${coreAlpha * 0.7})`);
          grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, ringR * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }

        if (wIdx === 0 && d.blastRays) {
          d.blastRays.forEach((ray) => {
            const rLen = ringR * ray.lenMult;
            ctx.strokeStyle = `rgba(240, 171, 252, ${alpha * 0.85})`;
            ctx.lineWidth = ray.width * (1 - t * 0.5);
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ray.angle) * (ringR * 0.18), cy + Math.sin(ray.angle) * (ringR * 0.18));
            ctx.lineTo(cx + Math.cos(ray.angle) * rLen, cy + Math.sin(ray.angle) * rLen);
            ctx.stroke();
          });
        }

        const innerR = ringR * 0.62;
        ctx.shadowBlur = 0;
        ctx.strokeStyle = `rgba(129, 140, 248, ${alpha * 0.55})`;
        ctx.lineWidth = Math.max(2, d.ringThickness * 0.45);
        ctx.beginPath();
        ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = wIdx % 2 === 1 ? `rgba(232, 121, 249, ${alpha * 0.8})` : `rgba(168, 85, 247, ${alpha * 0.75})`;
        ctx.lineWidth = d.ringThickness;
        ctx.shadowColor = '#e879f9';
        setShadow(24);
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = Math.max(2.5, d.ringThickness * 0.34);
        ctx.stroke();
      });
      ctx.restore();
      return;
    }

    if (d.voidDebris && d.voidDebris.length > 0) {
      ctx.save();
      d.voidDebris.forEach((db) => {
        if (db.hit || db.x === undefined) return;
        ctx.fillStyle = '#090214';
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#c084fc';
        setShadow(10);
        ctx.beginPath();
        ctx.arc(db.x, db.y, db.rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();
    }

    const warnT = d.bhPhase === 'warn' ? easeOutCubic(clamp((now - d.bhPhaseAt) / d.warnMs, 0, 1)) : 1;
    const collapseT =
      d.bhPhase === 'collapse_warn' ? clamp((now - d.bhPhaseAt) / d.collapseWarnMs, 0, 1) : 0;
    const coreScale = d.bhPhase === 'warn' ? warnT : 1 - collapseT * 0.62;
    const coreR = cs * 0.92 * coreScale;

    ctx.save();
    if (d.dust && d.bhPhase !== 'warn') {
      d.dust.forEach((pt) => {
        const ang = pt.angle + now * 0.003 * pt.speed;
        const rMod = ((pt.dist - (now * 0.0014 * pt.speed)) % 2.8 + 2.8) % 2.8;
        const rPx = (0.9 + rMod) * cs * (1 - collapseT * 0.55);
        const dx = cx + Math.cos(ang) * rPx;
        const dy = cy + Math.sin(ang) * rPx;
        ctx.fillStyle = rMod < 1.2 ? 'rgba(240, 171, 252, 0.85)' : 'rgba(168, 85, 247, 0.65)';
        ctx.fillRect(dx - pt.size / 2, dy - pt.size / 2, pt.size, pt.size);
      });
    }

    const spin = now * 0.0055;
    for (let i = 0; i < 3; i++) {
      const arcR = coreR * (1.35 + i * 0.34);
      ctx.strokeStyle = i === 0 ? 'rgba(240, 171, 252, 0.85)' : i === 1 ? 'rgba(168, 85, 247, 0.7)' : 'rgba(99, 102, 241, 0.55)';
      ctx.lineWidth = Math.max(1.8, 3.4 - i * 0.7);
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, spin * (i % 2 === 0 ? 1 : -1) + i * 2.1, spin * (i % 2 === 0 ? 1 : -1) + i * 2.1 + Math.PI * 1.15);
      ctx.stroke();
    }

    ctx.shadowColor = collapseT > 0 ? '#ffffff' : '#c084fc';
    setShadow(collapseT > 0 ? 22 : 16);
    ctx.fillStyle = '#030108';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(3, coreR), 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = collapseT > 0 ? '#ffffff' : '#e879f9';
    ctx.lineWidth = 2.5 + collapseT * 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawSharedRiftGround(d, now) {
    const cs = S.cellSize;
    const glow = 0.72 + Math.sin(now * 0.018) * 0.24;

    if (d.activeRifts && d.activeRifts.length > 0) {
      ctx.save();
      d.activeRifts.forEach((rf) => {
        rf.cells.forEach((c) => {
          ctx.fillStyle = 'rgba(24, 10, 18, 0.88)';
          ctx.fillRect(c.x * cs, c.y * cs, cs, cs);
        });
        if (rf.polyline && rf.polyline.length >= 2) {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#12060c';
          ctx.lineWidth = cs * 1.02;
          ctx.beginPath();
          rf.polyline.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();

          ctx.strokeStyle = `rgba(249, 115, 22, ${glow})`;
          ctx.lineWidth = cs * 0.42;
          ctx.shadowColor = '#fb923c';
          setShadow(12);
          ctx.stroke();

          ctx.strokeStyle = `rgba(254, 240, 138, ${glow})`;
          ctx.lineWidth = Math.max(2, cs * 0.16);
          ctx.stroke();
        }
      });
      ctx.restore();
    }

    if (d.wavePhase === 'warn' && d.pendingRifts && d.pendingRifts.length > 0) {
      const alpha = 0.22 + Math.abs(Math.sin(now * 0.028)) * 0.42;
      ctx.save();
      d.pendingRifts.forEach((rf) => {
        rf.cells.forEach((c) => {
          ctx.fillStyle = `rgba(249, 115, 22, ${alpha * 0.65})`;
          ctx.fillRect(c.x * cs + 1, c.y * cs + 1, cs - 2, cs - 2);
        });
        if (rf.polyline && rf.polyline.length >= 2) {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = `rgba(251, 146, 60, ${alpha + 0.25})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          rf.polyline.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();

          ctx.strokeStyle = `rgba(254, 240, 138, ${alpha + 0.3})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      });
      ctx.restore();
    }

    if (d.rocks && d.rocks.length > 0) {
      ctx.save();
      d.rocks.forEach((rk) => {
        if (rk.impacted || now < rk.startTime) return;
        const t = clamp((now - rk.startTime) / rk.fallDuration, 0, 1);
        const rx = (rk.tx + 0.5) * cs;
        const ry = (rk.ty + 0.5) * cs;
        ctx.fillStyle = `rgba(10, 6, 12, ${0.22 + t * 0.48})`;
        ctx.beginPath();
        ctx.ellipse(rx, ry + cs * 0.1, cs * (0.18 + t * 0.28), cs * (0.1 + t * 0.16), 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(251, 146, 60, ${0.38 + t * 0.55})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(rx, ry, cs * (0.9 - t * 0.45), 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();
    }
  }

  function drawSharedRiftAir(rocks, now) {
    if (!rocks || rocks.length === 0) return;
    const cs = S.cellSize;
    rocks.forEach((rk) => {
      if (rk.impacted || now < rk.startTime) return;
      const t = clamp((now - rk.startTime) / rk.fallDuration, 0, 1);
      const tx = (rk.tx + 0.5) * cs;
      const ty = (rk.ty + 0.5) * cs;
      const sx = rk.sx !== undefined ? rk.sx : tx;
      const sy = rk.sy !== undefined ? rk.sy : ty - 180;
      const arcLift = Math.sin(t * Math.PI) * (rk.arcHeight || 72);
      const rx = lerp(sx, tx, t);
      const ry = lerp(sy, ty, t) - arcLift;
      const heightScale = 1 + Math.sin(t * Math.PI) * 0.52;
      const rad = cs * 0.42 * heightScale;

      ctx.save();
      const prevT = Math.max(0, t - 0.08);
      const prevLift = Math.sin(prevT * Math.PI) * (rk.arcHeight || 72);
      const px = lerp(sx, tx, prevT);
      const py = lerp(sy, ty, prevT) - prevLift;
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
      ctx.lineWidth = rad * 0.85;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(rx, ry);
      ctx.stroke();

      ctx.translate(rx, ry);
      ctx.rotate(rk.rot + t * 5.2);
      ctx.fillStyle = '#78716c';
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-rad, -rad * 0.25);
      ctx.lineTo(-rad * 0.3, -rad * 0.95);
      ctx.lineTo(rad * 0.65, -rad * 0.7);
      ctx.lineTo(rad, rad * 0.25);
      ctx.lineTo(rad * 0.25, rad * 0.9);
      ctx.lineTo(-rad * 0.7, rad * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#d6d3d1';
      ctx.beginPath();
      ctx.moveTo(-rad * 0.3, -rad * 0.95);
      ctx.lineTo(rad * 0.65, -rad * 0.7);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  function drawSharedFloweyPetals(petals, now) {
    if (!petals || petals.length === 0) return;
    const cs = S.cellSize;
    ctx.save();
    petals.forEach((p) => {
      if (p.hit || now < p.spawnedAt) return;
      const isHolding = p.mode === 'ring' && now < (p.moveAt || 0);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(now * 0.012 + (p.spinOffset || 0));
      ctx.shadowColor = isHolding ? '#fde047' : '#ffffff';
      setShadow(isHolding ? 9 : 6);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      const r = p.rad || cs * 0.34;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.55, -r * 0.25, r * 0.85, 0);
      ctx.quadraticCurveTo(r * 0.4, r * 0.55, 0, r);
      ctx.quadraticCurveTo(-r * 0.4, r * 0.55, -r * 0.85, 0);
      ctx.quadraticCurveTo(-r * 0.55, -r * 0.25, 0, -r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  }

  function drawDisasterAir(now) {
    if (!S.disaster) return;

    if (S.disaster.kind === 'meteors') {
      S.disaster.meteors.forEach((m) => {
        if (m.impacted) return;
        const t = clamp((now - m.startTime) / m.fallDuration, 0, 1);
        const tx = (m.tx + 0.5) * S.cellSize;
        const ty = (m.ty + 0.5) * S.cellSize;
        const sx = tx + 130;
        const sy = ty - 260;
        const mx = lerp(sx, tx, t * t);
        const my = lerp(sy, ty, t * t);

        // Огненный хвост
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 149, 0, 0.75)';
        ctx.lineWidth = S.cellSize * 0.45;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(mx + 26, my - 52);
        ctx.lineTo(mx, my);
        ctx.stroke();

        // Камень метеорита
        ctx.fillStyle = '#ff3b30';
        ctx.beginPath();
        ctx.arc(mx, my, S.cellSize * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    } else if (S.disaster.kind === 'lasers') {
      S.disaster.lasers.forEach((l) => {
        const elapsed = now - l.startTime;
        const total = l.warnDuration + l.sweepDuration;
        if (elapsed >= total) return;

        const isWarn = elapsed < l.warnDuration;
        const t = isWarn ? 0 : clamp((elapsed - l.warnDuration) / l.sweepDuration, 0, 1);
        const sweepPos = l.reverse ? 1 - t : t;

        ctx.save();
        if (l.horizontalSweep) {
          const lx = sweepPos * CANVAS_W;
          const yMin = l.gapAtStart ? l.gapCells * S.cellSize : 0;
          const yMax = l.gapAtStart ? CANVAS_H : CANVAS_H - l.gapCells * S.cellSize;
          ctx.strokeStyle = isWarn ? 'rgba(255, 42, 133, 0.5)' : '#ff2a85';
          ctx.lineWidth = isWarn ? 4 : S.cellSize * 0.7;
          ctx.shadowColor = '#ff2a85';
          setShadow(isWarn ? 6 : 16);
          ctx.beginPath();
          ctx.moveTo(lx, yMin);
          ctx.lineTo(lx, yMax);
          ctx.stroke();

          if (!isWarn) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = S.cellSize * 0.22;
            ctx.stroke();
          }
        } else {
          const ly = sweepPos * CANVAS_H;
          const xMin = l.gapAtStart ? l.gapCells * S.cellSize : 0;
          const xMax = l.gapAtStart ? CANVAS_W : CANVAS_W - l.gapCells * S.cellSize;
          ctx.strokeStyle = isWarn ? 'rgba(255, 42, 133, 0.5)' : '#ff2a85';
          ctx.lineWidth = isWarn ? 4 : S.cellSize * 0.7;
          ctx.shadowColor = '#ff2a85';
          setShadow(isWarn ? 6 : 16);
          ctx.beginPath();
          ctx.moveTo(xMin, ly);
          ctx.lineTo(xMax, ly);
          ctx.stroke();

          if (!isWarn) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = S.cellSize * 0.22;
            ctx.stroke();
          }
        }
        ctx.restore();
      });
    } else if (S.disaster.kind === 'spikes' && S.disaster.wavePhase === 'active') {
      const elapsed = now - S.disaster.wavePhaseAt;
      let pop = 1;
      if (elapsed < 120) pop = easeOutCubic(elapsed / 120);
      else if (elapsed > 650) pop = clamp(1 - (elapsed - 650) / 150, 0, 1);

      S.disaster.cells.forEach((c) => {
        const cx = (c.x + 0.5) * S.cellSize;
        const by = (c.y + 0.92) * S.cellSize;
        const h = S.cellSize * 0.92 * pop;
        const w = S.cellSize * 0.36;

        // Левая светлая грань шипа
        ctx.fillStyle = '#f0f4f8';
        ctx.beginPath();
        ctx.moveTo(cx, by - h);
        ctx.lineTo(cx - w, by);
        ctx.lineTo(cx, by);
        ctx.closePath();
        ctx.fill();

        // Правая теневая грань шипа
        ctx.fillStyle = '#8d99ae';
        ctx.beginPath();
        ctx.moveTo(cx, by - h);
        ctx.lineTo(cx, by);
        ctx.lineTo(cx + w, by);
        ctx.closePath();
        ctx.fill();

        // Красное свечение у основания
        ctx.fillStyle = 'rgba(255, 59, 48, 0.7)';
        ctx.fillRect(cx - w, by - 2, w * 2, 2.5);
      });
    } else if (S.disaster.kind === 'storm' && S.disaster.wavePhase === 'active' && S.disaster.stormBolts) {
      const elapsed = now - S.disaster.wavePhaseAt;
      const alpha = clamp(1 - elapsed / 360, 0, 1);
      if (alpha > 0.01 && S.disaster.stormBolts.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        S.disaster.stormBolts.forEach((bolt) => {
          if (bolt.length < 2) return;
          for (let idx = 0; idx < bolt.length; idx++) {
            const p = bolt[idx];
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
        });
        if (S.settings.glowEffects) {
          ctx.strokeStyle = `rgba(0, 229, 255, ${alpha * 0.28})`;
          ctx.lineWidth = 13;
          ctx.stroke();
        }
        ctx.strokeStyle = `rgba(0, 229, 255, ${alpha})`;
        ctx.lineWidth = 5.5;
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }
    } else if (S.disaster.kind === 'black_hole') {
      drawSharedBlackHoleAir(S.disaster, now);
    } else if (S.disaster.kind === 'rift') {
      drawSharedRiftAir(S.disaster.rocks, now);
    } else if (S.disaster.kind === 'flowey') {
      const d = S.disaster;
      const cs = S.cellSize;
      const fxPx = (d.fx + 0.5) * cs;
      const fyPx = (d.fy + 0.5) * cs;

      // 1. Спрайт Флауи в центре поля
      let popScale = 1;
      if (d.phase === 'emerge') popScale = easeOutCubic(clamp((now - d.phaseAt) / d.emergeMs, 0, 1));
      else if (d.phase === 'retreat') popScale = clamp(1 - (now - d.phaseAt) / d.retreatMs, 0, 1);

      const isEvil = now < (d.evilUntil || 0);
      const evilSpr = Math.floor(now / 110) % 2 === 0 ? SPRITES.floweyEvil0 : SPRITES.floweyEvil1;
      const spr = isEvil ? evilSpr : SPRITES.floweyOverworld;

      if (popScale > 0.02) {
        ctx.save();
        ctx.translate(fxPx, fyPx - cs * 0.15 + Math.sin(now * 0.008) * 1.8);
        ctx.scale(popScale, popScale);
        ctx.imageSmoothingEnabled = false;
        if (spr && spr.complete && spr.naturalWidth > 0) {
          const drawH = isEvil ? cs * 2.5 : cs * 2.1;
          const drawW = drawH * (spr.naturalWidth / spr.naturalHeight);
          ctx.shadowColor = isEvil ? '#f43f5e' : '#fde047';
          setShadow(10);
          ctx.drawImage(spr, -drawW / 2, -drawH * 0.65, drawW, drawH);
        } else {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(0, 0, cs * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Белые вращающиеся лепестки («дружелюбные пули» из Undertale)
      drawSharedFloweyPetals(d.petals, now);

      // 3. Летящие шипы от ядовитых цветов (на Боль и Ад)
      if (d.thorns && d.thorns.length > 0) {
        ctx.save();
        d.thorns.forEach((th) => {
          if (th.hit) return;
          const ang = Math.atan2(th.vy, th.vx);
          ctx.save();
          ctx.translate(th.x, th.y);
          ctx.rotate(ang);
          ctx.fillStyle = '#be123c';
          ctx.strokeStyle = '#fda4af';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(cs * 0.42, 0);
          ctx.lineTo(-cs * 0.26, -cs * 0.16);
          ctx.lineTo(-cs * 0.16, 0);
          ctx.lineTo(-cs * 0.26, cs * 0.16);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });
        ctx.restore();
      }
    }
  }

  function drawGreenCataclysmGround(now) {
    if (!S.greenEvent) return;
    const half = Math.floor(S.cols / 2);
    const collapsedStartCol = S.greenEvent.collapseSide === 'left' ? 0 : half;
    const spikesStartCol = S.greenEvent.collapseSide === 'left' ? half : 0;
    const widthPx = half * S.cellSize;
    const collapsedStartPx = collapsedStartCol * S.cellSize;
    const spikesStartPx = spikesStartCol * S.cellSize;

    if (S.greenEvent.phase === 'floor_warn') {
      const alpha = 0.25 + Math.abs(Math.sin(now * 0.02)) * 0.4;
      ctx.fillStyle = `rgba(255, 59, 48, ${alpha})`;
      ctx.fillRect(collapsedStartPx, 0, widthPx, CANVAS_H);
    } else if (S.greenEvent.phase === 'falling_floor') {
      // Провалившаяся бездна
      ctx.fillStyle = '#09060e';
      ctx.fillRect(collapsedStartPx, 0, widthPx, CANVAS_H);

      // Анимация падения плиток пола вниз
      const fallElapsed = now - S.greenEvent.phaseStart;
      if (fallElapsed < 750) {
        const ft = clamp(fallElapsed / 750, 0, 1);
        const dropY = ft * ft * 160;
        const scale = 1 - ft * 0.35;
        ctx.save();
        ctx.globalAlpha = 1 - ft;
        for (let y = 0; y < S.rows; y++) {
          for (let x = collapsedStartCol; x < collapsedStartCol + half; x++) {
            const cx = (x + 0.5) * S.cellSize;
            const cy = (y + 0.5) * S.cellSize + dropY + (x % 3) * 6 * ft;
            ctx.fillStyle = (x + y) % 2 === 0 ? '#6a359c' : '#5d2d8a';
            const s = S.cellSize * scale;
            ctx.fillRect(cx - s / 2, cy - s / 2, s - 1, s - 1);
          }
        }
        ctx.restore();
      }

      // Падающие яблоки в бездне
      S.greenEvent.fallingApples.forEach((fa) => {
        const ft = clamp((now - fa.startTime) / 700, 0, 1);
        if (ft >= 1) return;
        ctx.save();
        ctx.globalAlpha = 1 - ft;
        drawSingleApple(
          fa.x,
          fa.y + ft * ft * 180,
          S.cellSize * 0.4 * (1 - ft * 0.5),
          APPLE_TYPES[fa.typeIndex],
          now
        );
        ctx.restore();
      });

      // Горячие клетки от метеоритов на оставшейся половине
      S.greenEvent.hotZones.forEach((z) => {
        ctx.fillStyle =
          z.type === 'core' ? 'rgba(255, 45, 45, 0.85)' : 'rgba(255, 149, 0, 0.68)';
        ctx.fillRect(z.x * S.cellSize + 1, z.y * S.cellSize + 1, S.cellSize - 2, S.cellSize - 2);
      });

      S.greenEvent.meteors.forEach((m) => {
        if (m.impacted) return;
        const t = clamp((now - m.startTime) / m.fallDuration, 0, 1);
        ctx.strokeStyle = `rgba(255, 59, 48, ${0.4 + t * 0.6})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(
          (m.tx + 0.5) * S.cellSize,
          (m.ty + 0.5) * S.cellSize,
          S.cellSize * (1.2 - t * 0.7),
          0,
          Math.PI * 2
        );
        ctx.stroke();
      });
    } else if (S.greenEvent.phase === 'spikes_warn') {
      const alpha = 0.25 + Math.abs(Math.sin(now * 0.025)) * 0.42;
      ctx.fillStyle = `rgba(255, 59, 48, ${alpha})`;
      ctx.fillRect(spikesStartPx, 0, widthPx, CANVAS_H);
    } else if (S.greenEvent.phase === 'spikes_half') {
      // Шипы на ДРУГОЙ половине (где НЕ было пустоты)
      ctx.fillStyle = 'rgba(40, 10, 18, 0.72)';
      ctx.fillRect(spikesStartPx, 0, widthPx, CANVAS_H);
      for (let y = 0; y < S.rows; y++) {
        for (let x = spikesStartCol; x < spikesStartCol + half; x++) {
          const cx = (x + 0.5) * S.cellSize;
          const by = (y + 0.9) * S.cellSize;
          ctx.fillStyle = '#f0f4f8';
          ctx.beginPath();
          ctx.moveTo(cx, by - S.cellSize * 0.78);
          ctx.lineTo(cx - S.cellSize * 0.3, by);
          ctx.lineTo(cx, by);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#8d99ae';
          ctx.beginPath();
          ctx.moveTo(cx, by - S.cellSize * 0.78);
          ctx.lineTo(cx, by);
          ctx.lineTo(cx + S.cellSize * 0.3, by);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Предупреждения и вспышки молний на свободной половине (как в фиолетовом яблоке!)
      S.greenEvent.stormStrikes.forEach((s) => {
        s.cells.forEach((c) => {
          const cx = (c.x + 0.5) * S.cellSize;
          const cy = (c.y + 0.5) * S.cellSize;
          if (!s.struck) {
            const alpha = 0.25 + Math.abs(Math.sin(now * 0.025)) * 0.35;
            ctx.fillStyle = `rgba(15, 25, 55, ${alpha + 0.15})`;
            ctx.fillRect((c.x - 1) * S.cellSize, (c.y - 1) * S.cellSize, S.cellSize * 3, S.cellSize * 3);
            ctx.strokeStyle = `rgba(0, 229, 255, ${alpha + 0.2})`;
            ctx.lineWidth = 2;
            ctx.strokeRect((c.x - 1) * S.cellSize + 1, (c.y - 1) * S.cellSize + 1, S.cellSize * 3 - 2, S.cellSize * 3 - 2);
            ctx.beginPath();
            ctx.arc(cx, cy, S.cellSize * 0.6, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.fillStyle = 'rgba(0, 229, 255, 0.5)';
            ctx.fillRect((c.x - 1) * S.cellSize, (c.y - 1) * S.cellSize, S.cellSize * 3, S.cellSize * 3);
          }
        });
      });
    } else if (S.greenEvent.phase === 'fire_strips' && S.greenEvent.activeStrips.length > 0) {
      const isWarn = S.greenEvent.stripWavePhase === 'warn';
      S.greenEvent.activeStrips.forEach((st) => {
        if (isWarn) {
          const alpha = 0.28 + Math.abs(Math.sin(now * 0.025)) * 0.35;
          ctx.fillStyle = `rgba(255, 149, 0, ${alpha})`;
          if (st.axis === 'row') ctx.fillRect(0, st.index * S.cellSize, CANVAS_W, S.cellSize);
          else ctx.fillRect(st.index * S.cellSize, 0, S.cellSize, CANVAS_H);
        } else {
          // Флипбук-кэш слоистого пламени по всей полосе
          const count = st.axis === 'row' ? S.cols : S.rows;
          const fireFrames = Bake.getFireTileFrames(S.cellSize);
          const fBase = Math.floor(now * 0.02);
          for (let i = 0; i < count; i++) {
            const xPx = (st.axis === 'row' ? i : st.index) * S.cellSize;
            const yPx = (st.axis === 'row' ? st.index : i) * S.cellSize;
            ctx.drawImage(fireFrames[(fBase + i * 2) & 7], xPx, yPx);
          }
        }
      });
    }
  }

  function drawGreenCataclysmAir(now) {
    if (!S.greenEvent) return;
    if (S.greenEvent.phase === 'falling_floor') {
      S.greenEvent.meteors.forEach((m) => {
        if (m.impacted) return;
        const t = clamp((now - m.startTime) / m.fallDuration, 0, 1);
        const tx = (m.tx + 0.5) * S.cellSize;
        const ty = (m.ty + 0.5) * S.cellSize;
        const mx = lerp(tx + 120, tx, t * t);
        const my = lerp(ty - 240, ty, t * t);
        ctx.fillStyle = '#ff3b30';
        ctx.beginPath();
        ctx.arc(mx, my, S.cellSize * 0.4, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (S.greenEvent.phase === 'spikes_half') {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowBlur = 0;
      S.greenEvent.stormStrikes.forEach((s) => {
        if (!s.struck || !s.bolts || s.bolts.length === 0) return;
        const alpha = clamp(1 - (now - s.startTime - s.warnDuration) / 360, 0, 1);
        if (alpha <= 0.01) return;
        ctx.beginPath();
        s.bolts.forEach((bolt) => {
          if (bolt.length < 2) return;
          for (let idx = 0; idx < bolt.length; idx++) {
            const p = bolt[idx];
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
        });
        if (S.settings.glowEffects) {
          ctx.strokeStyle = `rgba(0, 229, 255, ${alpha * 0.28})`;
          ctx.lineWidth = 13;
          ctx.stroke();
        }
        ctx.strokeStyle = `rgba(0, 229, 255, ${alpha})`;
        ctx.lineWidth = 5.5;
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      });
      ctx.restore();
    }
  }

  function drawPortalsAndOrbs(now) {
    if (!S.portals) return;
    const isRick = Boolean(Fn.isRickPortalGunActive && Fn.isRickPortalGunActive());
    const colA = isRick ? '#22c55e' : '#00c7ff';
    const colB = isRick ? '#4ade80' : '#ff9500';
    const inA = isRick ? '#dcfce7' : '#b8f2ff';
    const inB = isRick ? '#bbf7d0' : '#ffe0a3';
    const orbT = clamp((now - S.portals.firedAt) / S.portals.orbDuration, 0, 1);

    if (orbT < 1) {
      // Летящие орбы из портальной пушки в обе стороны
      const bx = lerp(S.portals.gunOrigin.x, S.portals.entryPx.x, orbT);
      const by = lerp(S.portals.gunOrigin.y, S.portals.entryPx.y, orbT);
      const ox = lerp(S.portals.gunOrigin.x, S.portals.exitPx.x, orbT);
      const oy = lerp(S.portals.gunOrigin.y, S.portals.exitPx.y, orbT);

      ctx.save();
      ctx.fillStyle = colA;
      ctx.shadowColor = colA;
      setShadow(10);
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = colB;
      ctx.shadowColor = colB;
      ctx.beginPath();
      ctx.arc(ox, oy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Постоянные овальные порталы на стенах (синий/оранжевый или кислотно-зелёные у Рика)
      const isVert = S.portals.wallSide === 'left' || S.portals.wallSide === 'right';
      const rx = isVert ? 4.5 : S.cellSize * 0.55;
      const ry = isVert ? S.cellSize * 0.55 : 4.5;
      const pulse = 1 + Math.sin(now * 0.01) * 0.1;

      [
        { pos: S.portals.entryPx, color: colA, inner: inA },
        { pos: S.portals.exitPx, color: colB, inner: inB },
      ].forEach((p) => {
        ctx.save();
        ctx.shadowColor = p.color;
        setShadow(12);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(p.pos.x, p.pos.y, rx * pulse, ry * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = p.inner;
        ctx.globalAlpha = 0.7;
        ctx.fill();
        ctx.restore();
      });
    }
  }

  function drawBoneSegment(x1, y1, x2, y2, horizontal) {
    ctx.save();
    ctx.lineCap = 'round';
    if (S.settings.glowEffects) {
      ctx.strokeStyle = 'rgba(0, 199, 255, 0.28)';
      ctx.lineWidth = S.cellSize * 0.72;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = S.cellSize * 0.45;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Костяные утолщения (объединены в один путь!)
    ctx.fillStyle = '#e8f7ff';
    const len = horizontal ? Math.abs(x2 - x1) : Math.abs(y2 - y1);
    const steps = Math.max(2, Math.floor(len / (S.cellSize * 1.4)));
    const r = S.cellSize * 0.3;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bx = lerp(x1, x2, t);
      const by = lerp(y1, y2, t);
      ctx.moveTo(bx + r, by);
      ctx.arc(bx, by, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  function drawSansEvent(now) {
    if (!S.sansEvent) return;

    // Спрайт Санса сверху по центру с лёгким парением
    if (SPRITES.sans.complete && SPRITES.sans.naturalWidth > 0) {
      const bob = Math.sin(now * 0.006) * 4;
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.shadowColor = '#00c7ff';
      setShadow(12);
      ctx.drawImage(SPRITES.sans, CANVAS_W / 2 - 26, 8 + bob, 52, 74);
      ctx.restore();
    }

    if (S.sansEvent.blasters && S.sansEvent.blasters.length > 0) {
      S.sansEvent.blasters.forEach((b) => {
        const elapsed = now - b.spawnedAt;
        const isCharging = elapsed < b.chargeDuration;
        const isFiring = elapsed >= b.chargeDuration && elapsed < b.chargeDuration + b.beamDuration;

        // Линия прицела во время зарядки
        if (isCharging) {
          const chargeT = elapsed / b.chargeDuration;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 59, 48, ${0.35 + chargeT * 0.55})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(b.x + Math.cos(b.angle) * 900, b.y + Math.sin(b.angle) * 900);
          ctx.stroke();
          ctx.restore();
        }

        // Луч Гастер-бластера
        if (isFiring) {
          const beamT = 1 - (elapsed - b.chargeDuration) / b.beamDuration;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.strokeStyle = `rgba(0, 199, 255, ${beamT})`;
          ctx.lineWidth = S.cellSize * 1.45 * (0.6 + 0.4 * beamT);
          ctx.shadowColor = '#00c7ff';
          setShadow(18);
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(b.x + Math.cos(b.angle) * 900, b.y + Math.sin(b.angle) * 900);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${beamT})`;
          ctx.lineWidth = S.cellSize * 0.72 * (0.6 + 0.4 * beamT);
          ctx.stroke();
          ctx.restore();
        }

        // Спрайт Гастер-бластера
        const pop = easeOutCubic(clamp(elapsed / 160, 0, 1));
        const recoil = isFiring ? -6 : 0;
        ctx.save();
        ctx.translate(b.x + Math.cos(b.angle) * recoil, b.y + Math.sin(b.angle) * recoil);
        ctx.rotate(b.angle);
        ctx.scale(pop, pop);
        if (SPRITES.gasterBlaster.complete && SPRITES.gasterBlaster.naturalWidth > 0) {
          ctx.drawImage(SPRITES.gasterBlaster, -24, -22, 48, 44);
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-16, -14, 32, 28);
        }
        ctx.restore();
      });
    }
    if (S.sansEvent.attack === 'bones') {
      S.sansEvent.boneWaves.forEach((w) => {
        const elapsed = now - w.startTime;
        const isWarn = elapsed < w.warnDuration;
        const t = isWarn ? 0 : clamp((elapsed - w.warnDuration) / w.sweepDuration, 0, 1);

        // Подсвечиваем безопасную слепую зону!
        const sz = w.safeSize || 6;
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 199, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(
          w.safeX * S.cellSize,
          w.safeY * S.cellSize,
          S.cellSize * sz,
          S.cellSize * sz
        );
        ctx.restore();

        w.walls.forEach((wall) => {
          const sweepPos = wall.reverse ? 1 - t : t;
          if (wall.horizontalSweep) {
            const lx = sweepPos * CANVAS_W;
            const g1 = wall.gapStart * S.cellSize;
            const g2 = (wall.gapEnd + 1) * S.cellSize;
            if (isWarn) {
              ctx.fillStyle = 'rgba(0, 199, 255, 0.45)';
              ctx.fillRect(lx - 2, 0, 4, g1);
              ctx.fillRect(lx - 2, g2, 4, CANVAS_H - g2);
            } else {
              if (g1 > 4) drawBoneSegment(lx, 0, lx, g1 - 4, false);
              if (g2 < CANVAS_H - 4) drawBoneSegment(lx, g2 + 4, lx, CANVAS_H, false);
            }
          } else {
            const ly = sweepPos * CANVAS_H;
            const g1 = wall.gapStart * S.cellSize;
            const g2 = (wall.gapEnd + 1) * S.cellSize;
            if (isWarn) {
              ctx.fillStyle = 'rgba(0, 199, 255, 0.45)';
              ctx.fillRect(0, ly - 2, g1, 4);
              ctx.fillRect(g2, ly - 2, CANVAS_W - g2, 4);
            } else {
              if (g1 > 4) drawBoneSegment(0, ly, g1 - 4, ly, true);
              if (g2 < CANVAS_W - 4) drawBoneSegment(g2 + 4, ly, CANVAS_W, ly, true);
            }
          }
        });
      });
    }
  }

  function drawMinosEvent(now) {
    if (!S.minosEvent) return;

    // Молнии после JUDGEMENT
    if (S.minosEvent.judgementBolts && S.minosEvent.judgementBolts.length > 0) {
      S.minosEvent.judgementBolts.forEach((jb) => {
        const jElapsed = now - jb.startTime;
        if (!jb.struck) {
          const pulse = 0.35 + Math.abs(Math.sin(now * 0.03)) * 0.45;
          ctx.save();
          ctx.fillStyle = `rgba(0, 229, 255, ${pulse * 0.35})`;
          ctx.fillRect((jb.cx - 1) * S.cellSize, (jb.cy - 1) * S.cellSize, S.cellSize * 3, S.cellSize * 3);
          ctx.strokeStyle = `rgba(255, 214, 10, ${pulse + 0.2})`;
          ctx.lineWidth = 2;
          ctx.strokeRect((jb.cx - 1) * S.cellSize + 1, (jb.cy - 1) * S.cellSize + 1, S.cellSize * 3 - 2, S.cellSize * 3 - 2);
          ctx.restore();
        } else if (jb.bolt && jb.bolt.length >= 2) {
          const alpha = clamp(1 - (jElapsed - jb.warnDuration) / 340, 0, 1);
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = `rgba(0, 229, 255, ${alpha})`;
          ctx.lineWidth = 6;
          ctx.shadowColor = '#00e5ff';
          setShadow(14);
          ctx.beginPath();
          jb.bolt.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.restore();
        }
      });
    }

    // Предупреждение JUDGEMENT (круг радиусом ~2 клетки = 4 клетки в диаметре)
    if (S.minosEvent.phase === 'judgement_warn') {
      const t = clamp((now - S.minosEvent.phaseStart) / 760, 0, 1);
      ctx.save();
      ctx.fillStyle = `rgba(255, 214, 10, ${0.18 + t * 0.28})`;
      ctx.beginPath();
      ctx.arc(S.minosEvent.target.x, S.minosEvent.target.y, S.minosEvent.blastRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 59, 48, ${0.5 + Math.abs(Math.sin(now * 0.03)) * 0.5})`;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(S.minosEvent.target.x, S.minosEvent.target.y, S.minosEvent.blastRadius * (1 - t), 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // Предупреждение направления рывка (THY END IS NOW / PREPARE THYSELF)
    if (S.minosEvent.phase === 'dash_warn') {
      const pulse = 0.4 + Math.abs(Math.sin(now * 0.03)) * 0.55;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 59, 48, ${pulse})`;
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.moveTo(S.minosEvent.dashStart.x, S.minosEvent.dashStart.y);
      ctx.lineTo(S.minosEvent.dashEnd.x, S.minosEvent.dashEnd.y);
      ctx.stroke();
      ctx.restore();
    }

    // Выбор спрайта позы Миноса в зависимости от атаки
    let activeSprite = SPRITES.minos;
    let sprW = 54;
    let sprH = 88;
    if (
      S.minosEvent.phase === 'judgement_warn' ||
      S.minosEvent.phase === 'dash_warn' ||
      S.minosEvent.phase === 'dash_fly'
    ) {
      activeSprite = SPRITES.minosKick;
      sprW = 78;
      sprH = 60;
    } else if (S.minosEvent.phase === 'orb_charge' || S.minosEvent.phase === 'orb_fly') {
      activeSprite = SPRITES.minosCharge;
      sprW = 58;
      sprH = 88;
    }

    // Следы рывка Миноса (в позе удара)
    S.minosEvent.afterimages.forEach((a) => {
      const alpha = clamp((a.until - now) / 220, 0, 1) * 0.45;
      if (SPRITES.minosKick.complete && SPRITES.minosKick.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(SPRITES.minosKick, a.x - 36, a.y - 28, 72, 56);
        ctx.restore();
      }
    });

    // Спрайт самого Миноса Прайма с разворотом к цели
    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const facingLeft =
      S.minosEvent.phase === 'dash_warn' || S.minosEvent.phase === 'dash_fly'
        ? S.minosEvent.dashEnd.x < S.minosEvent.dashStart.x
        : hx < S.minosEvent.x;
    const bob =
      S.minosEvent.phase === 'intro' || S.minosEvent.phase === 'orb_charge'
        ? Math.sin(now * 0.008) * 4
        : 0;

    ctx.save();
    ctx.translate(S.minosEvent.x, S.minosEvent.y + bob);
    if (facingLeft) ctx.scale(-1, 1);
    ctx.shadowColor = '#8ceaff';
    setShadow(16);
    if (activeSprite.complete && activeSprite.naturalWidth > 0) {
      ctx.drawImage(activeSprite, -sprW / 2, -sprH / 2, sprW, sprH);
    } else {
      ctx.fillStyle = '#8ceaff';
      ctx.fillRect(-16, -30, 32, 60);
    }
    ctx.restore();

    // Подпись атаки над Миносом
    if (S.minosEvent.phase !== 'intro' && S.minosEvent.attackType) {
      const label =
        S.minosEvent.attackType === 'judgement'
          ? 'JUDGEMENT!'
          : S.minosEvent.attackType === 'thy_end'
            ? 'THY END IS NOW!'
            : 'PREPARE THYSELF!';
      ctx.save();
      ctx.font = '900 13px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd60a';
      ctx.shadowColor = '#000000';
      setShadow(6);
      ctx.fillText(label, S.minosEvent.x, S.minosEvent.y - sprH / 2 - 8 + bob);
      ctx.restore();
    }

    // Заряжающийся или летящий жёлтый снаряд (PREPARE THYSELF)
    if (S.minosEvent.phase === 'orb_charge') {
      const t = clamp((now - S.minosEvent.phaseStart) / 1500, 0, 1);
      ctx.save();
      ctx.fillStyle = '#ffd60a';
      ctx.shadowColor = '#ffd60a';
      setShadow(16);
      ctx.beginPath();
      ctx.arc(S.minosEvent.x, S.minosEvent.y, 4 + t * 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (S.minosEvent.orb) {
      // Жёлтый снаряд PREPARE THYSELF в виде головы змеи
      const o = S.minosEvent.orb;
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.angle);
      ctx.shadowColor = '#ffd60a';
      setShadow(14);

      // Энергетический хвост
      ctx.fillStyle = o.homing ? 'rgba(255, 214, 10, 0.55)' : 'rgba(255, 149, 0, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(-22, 0);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();

      // Голова золотой змеи
      ctx.fillStyle = o.homing ? '#ffd60a' : '#ff9500';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(3, -8);
      ctx.lineTo(-7, -6);
      ctx.lineTo(-7, 6);
      ctx.lineTo(3, 8);
      ctx.closePath();
      ctx.fill();

      // Глаза и клыки
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(1, -4.5, 3.5, 2.5);
      ctx.fillRect(1, 2, 3.5, 2.5);
      ctx.fillStyle = '#fff9c4';
      ctx.fillRect(9, -3, 3, 1.5);
      ctx.fillRect(9, 1.5, 3, 1.5);
      ctx.restore();
    }

    // Синяя змея после THY END IS NOW
    if (S.minosEvent.blueSnake) {
      const bs = S.minosEvent.blueSnake;
      bs.trail.forEach((tr) => {
        const alpha = clamp((tr.until - now) / 260, 0, 1) * 0.65;
        ctx.fillStyle = `rgba(0, 199, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, 6 * alpha + 2, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.save();
      ctx.translate(bs.x, bs.y);
      ctx.rotate(bs.angle);
      ctx.shadowColor = '#00c7ff';
      setShadow(14);
      ctx.fillStyle = '#00c7ff';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(2, -8);
      ctx.lineTo(-7, -6);
      ctx.lineTo(-7, 6);
      ctx.lineTo(2, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(1, -4.5, 3.5, 2.5);
      ctx.fillRect(1, 2, 3.5, 2.5);
      ctx.restore();
    }
  }

  function drawEyeEvent(now) {
    if (!S.eyeEvent) return;

    const isPhase2 = S.eyeEvent.hp <= 3;
    const sprite = isPhase2 ? SPRITES.eyePhase2 : SPRITES.eyePhase1;

    // Предупреждение линии рывка
    if (S.eyeEvent.phase === 'dash_warn') {
      const pulse = 0.45 + Math.abs(Math.sin(now * 0.035)) * 0.5;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 59, 48, ${pulse})`;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(S.eyeEvent.x, S.eyeEvent.y);
      ctx.lineTo(
        S.eyeEvent.x + Math.cos(S.eyeEvent.dashAngle) * 750,
        S.eyeEvent.y + Math.sin(S.eyeEvent.dashAngle) * 750
      );
      ctx.stroke();
      ctx.restore();
    }

    // Послеобразы при рывке
    S.eyeEvent.afterimages.forEach((a) => {
      const alpha = clamp((a.until - now) / 200, 0, 1) * 0.45;
      if (sprite.complete && sprite.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle);
        ctx.drawImage(sprite, -34, -23, 68, 46);
        ctx.restore();
      }
    });

    // Спрайт Глаза Ктулху
    ctx.save();
    ctx.translate(S.eyeEvent.x, S.eyeEvent.y);
    ctx.rotate(S.eyeEvent.angle);
    if (isPhase2) {
      ctx.shadowColor = '#ff3b30';
      setShadow(16);
    }
    if (sprite.complete && sprite.naturalWidth > 0) {
      ctx.drawImage(sprite, -36, -24, 72, 48);
    } else {
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Полоска HP над Глазом Ктулху
    const barW = 46;
    const barH = 5;
    const bx = S.eyeEvent.x - barW / 2;
    const by = S.eyeEvent.y - 34;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    ctx.fillStyle = isPhase2 ? '#ff3b30' : '#30d158';
    ctx.fillRect(bx, by, barW * (S.eyeEvent.hp / S.eyeEvent.maxHp), barH);
  }

  function drawTwinsEvent(now) {
    if (!S.twinsEvent) return;
    const spaz = S.twinsEvent.spaz;
    const ret = S.twinsEvent.ret;

    // Соединительная жила между Близнецами, пока оба живы
    if (spaz.alive && ret.alive) {
      ctx.save();
      ctx.strokeStyle = '#b71c1c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      const midX = (spaz.x + ret.x) * 0.5 + Math.sin(now * 0.008) * 14;
      const midY = (spaz.y + ret.y) * 0.5 + Math.cos(now * 0.008) * 14;
      ctx.moveTo(spaz.x, spaz.y);
      ctx.quadraticCurveTo(midX, midY, ret.x, ret.y);
      ctx.stroke();
      ctx.strokeStyle = '#ff5252';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // Непрерывная струя проклятого зелёного огня Спазматизма
    if (spaz.alive && spaz.phase === 'flame_breath' && spaz.flameStream) {
      const { mx, my, len } = spaz.flameStream;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(spaz.angle);
      ctx.shadowColor = '#30d158';
      setShadow(16);

      // Внешний конус зелёного пламени
      const grad = ctx.createLinearGradient(0, 0, len, 0);
      grad.addColorStop(0, 'rgba(212, 255, 0, 0.95)');
      grad.addColorStop(0.35, 'rgba(48, 209, 88, 0.9)');
      grad.addColorStop(1, 'rgba(48, 209, 88, 0.12)');
      ctx.fillStyle = grad;

      const wobble = Math.sin(now * 0.045) * 4;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.quadraticCurveTo(len * 0.5, -18 + wobble, len, -22 - wobble);
      ctx.lineTo(len + 10, wobble * 0.6);
      ctx.lineTo(len, 22 + wobble);
      ctx.quadraticCurveTo(len * 0.5, 18 - wobble, 0, 7);
      ctx.closePath();
      ctx.fill();

      // Яркое ядро струи
      ctx.fillStyle = 'rgba(235, 255, 150, 0.85)';
      ctx.beginPath();
      ctx.moveTo(0, -3.5);
      ctx.lineTo(len * 0.78, -9 + wobble * 0.5);
      ctx.lineTo(len * 0.85, 0);
      ctx.lineTo(len * 0.78, 9 - wobble * 0.5);
      ctx.lineTo(0, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Рикошетящие выстрелы Ретинайзера
    S.twinsEvent.bolts.forEach((b) => {
      const ang = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      ctx.fillStyle = '#ff3b30';
      ctx.shadowColor = '#ff3b30';
      setShadow(12);
      ctx.beginPath();
      ctx.roundRect(-10, -3.5, 20, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-5, -1.5, 11, 3);
      ctx.restore();
    });

    // Сплошной лазер Ретинайзера в ярости
    if (ret.alive && ret.beamPhase !== 'idle') {
      const lx2 = ret.x + Math.cos(ret.beamAngle) * 900;
      const ly2 = ret.y + Math.sin(ret.beamAngle) * 900;
      ctx.save();
      if (ret.beamPhase === 'charge') {
        const pulse = 0.4 + Math.abs(Math.sin(now * 0.03)) * 0.5;
        ctx.strokeStyle = `rgba(255, 59, 48, ${pulse})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(ret.x, ret.y);
        ctx.lineTo(lx2, ly2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#ff2a55';
        ctx.lineWidth = S.cellSize * 0.85;
        ctx.shadowColor = '#ff2a55';
        setShadow(16);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ret.x, ret.y);
        ctx.lineTo(lx2, ly2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = S.cellSize * 0.28;
        ctx.stroke();
      }
      ctx.restore();
    }

    const drawTwin = (twin, sprite, glowColor, dashWarnColor) => {
      if (!twin.alive) return;
      if (twin.phase === 'dash_warn') {
        const pulse = 0.45 + Math.abs(Math.sin(now * 0.035)) * 0.5;
        ctx.save();
        ctx.strokeStyle = dashWarnColor(pulse);
        ctx.lineWidth = 3.2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(twin.x, twin.y);
        ctx.lineTo(
          twin.x + Math.cos(twin.dashAngle) * 750,
          twin.y + Math.sin(twin.dashAngle) * 750
        );
        ctx.stroke();
        ctx.restore();
      }

      twin.afterimages.forEach((a) => {
        const alpha = clamp((a.until - now) / 200, 0, 1) * 0.42;
        if (sprite.complete && sprite.naturalWidth > 0) {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(a.x, a.y);
          ctx.rotate(a.angle + Math.PI);
          ctx.drawImage(sprite, -34, -26, 68, 52);
          ctx.restore();
        }
      });

      ctx.save();
      ctx.translate(twin.x, twin.y);
      ctx.rotate(twin.angle + Math.PI);
      if (twin.hp <= 4 || twin.enraged) {
        ctx.shadowColor = glowColor;
        setShadow(twin.enraged ? 18 : 12);
      }
      if (sprite.complete && sprite.naturalWidth > 0) {
        ctx.drawImage(sprite, -35, -27, 70, 54);
      } else {
        ctx.fillStyle = glowColor;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const barW = 46;
      const barH = 5;
      const bx = twin.x - barW / 2;
      const by = twin.y - 35;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.fillStyle = glowColor;
      ctx.fillRect(bx, by, barW * (twin.hp / twin.maxHp), barH);
    };

    drawTwin(
      spaz,
      spaz.hp <= 4 ? SPRITES.spazP2 : SPRITES.spazP1,
      '#30d158',
      (p) => `rgba(48, 209, 88, ${p})`
    );
    drawTwin(
      ret,
      ret.hp <= 4 ? SPRITES.retP2 : SPRITES.retP1,
      '#ff3b30',
      (p) => `rgba(255, 59, 48, ${p})`
    );
  }

  const PVZ_ZOMBIE_SPRITE_INFO = {
    basic: { key: 'pvzZombieSheet', frames: 22, fw: 87, fh: 124, scaleH: 4.15 },
    cone: { key: 'pvzConeSheet', frames: 21, fw: 87, fh: 144, scaleH: 4.65 },
    bucket: { key: 'pvzBucketSheet', frames: 15, fw: 94, fh: 142, scaleH: 4.55 },
    football: { key: 'pvzFootballSheet', frames: 11, fw: 154, fh: 160, scaleH: 4.75 },
  };

  function drawPvzGround(now) {
    const p = S.pvzEvent;
    if (!p) return;
    ctx.save();
    for (let lane = 0; lane < p.laneCount; lane++) {
      ctx.fillStyle = lane % 2 === 0 ? 'rgba(74, 222, 128, 0.14)' : 'rgba(22, 163, 74, 0.14)';
      ctx.fillRect(0, lane * p.laneH, CANVAS_W, p.laneH);
    }
    // Пунктирные разделители дорожек
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 8]);
    for (let lane = 1; lane < p.laneCount; lane++) {
      ctx.beginPath();
      ctx.moveTo(0, lane * p.laneH);
      ctx.lineTo(CANVAS_W, lane * p.laneH);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPvzSpriteFrame(kind, x, y, animTimeMs, rot = 0, alpha = 1) {
    const info = PVZ_ZOMBIE_SPRITE_INFO[kind] || PVZ_ZOMBIE_SPRITE_INFO.basic;
    const sheet = SPRITES[info.key];
    const cs = S.cellSize;
    const drawH = cs * info.scaleH;
    const drawW = drawH * (info.fw / info.fh);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);

    if (sheet && sheet.complete && sheet.naturalWidth > 0) {
      const fps = kind === 'football' ? 16 : 13;
      const frame = Math.floor((animTimeMs / 1000) * fps) % info.frames;
      ctx.drawImage(
        sheet,
        frame * info.fw,
        0,
        info.fw,
        info.fh,
        -drawW * 0.5,
        -drawH * 0.56,
        drawW,
        drawH
      );
    } else {
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(-cs * 0.5, -cs * 0.8, cs, cs * 1.6);
    }
    ctx.restore();
  }

  function drawPvzEvent(now) {
    const p = S.pvzEvent;
    if (!p) return;
    const cs = S.cellSize;

    // 1. Газонокосилки слева по каждой дорожке
    p.mowers.forEach((m) => {
      if (m.state === 'cooldown') return;
      const vib = m.state === 'racing' ? Math.sin(now * 0.09) * 1.8 : 0;
      ctx.save();
      // Тень под косилкой
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(m.x, m.y + cs * 0.95, cs * 1.25, cs * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(m.x, m.y + vib);
      if (SPRITES.pvzLawnmower && SPRITES.pvzLawnmower.complete && SPRITES.pvzLawnmower.naturalWidth > 0) {
        const mh = cs * 2.65;
        const mw = mh * (SPRITES.pvzLawnmower.naturalWidth / SPRITES.pvzLawnmower.naturalHeight);
        ctx.drawImage(SPRITES.pvzLawnmower, -mw * 0.5, -mh * 0.5, mw, mh);
      } else {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-cs * 0.9, -cs * 0.7, cs * 1.8, cs * 1.4);
      }
      ctx.restore();
    });

    // 2. Идущие зомби (сортируем сверху вниз по Y для корректной глубины)
    const sortedZ = p.zombies.slice().sort((a, b) => a.y - b.y);
    sortedZ.forEach((z) => {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(z.x, z.y + cs * 1.45, cs * 1.05, cs * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawPvzSpriteFrame(z.kind, z.x, z.y, now + z.animPhase, 0, 1);
    });

    // 3. Сбитые косилкой зомби, улетающие с экрана
    p.flyingZombies.forEach((fz) => {
      const a = clamp((fz.until - now) / 720, 0, 1);
      drawPvzSpriteFrame(fz.kind, fz.x, fz.y, now, fz.rot, a);
    });

    // 4. Классическая надпись на старте волны
    const elapsed = now - p.startTime;
    if (elapsed < 1500) {
      const alpha = elapsed < 1000 ? 1 : clamp(1 - (elapsed - 1000) / 500, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 24px serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#052e16';
      ctx.strokeText('THE ZOMBIES ARE COMING...', CANVAS_W / 2, 46);
      ctx.fillStyle = '#86efac';
      ctx.fillText('THE ZOMBIES ARE COMING...', CANVAS_W / 2, 46);
      ctx.restore();
    }
  }

  function drawSharedJudgementCutGround(jc, now) {
    const cs = S.cellSize;
    if (jc.phase === 'build' && jc.slashes && jc.slashes.length > 0) {
      ctx.save();
      jc.slashes.forEach((sl) => {
        if (now < sl.spawnAt) return;
        const age = now - sl.spawnAt;
        const pulse = 0.14 + Math.abs(Math.sin(now * 0.018 + sl.cx)) * 0.14;
        ctx.strokeStyle = `rgba(56, 189, 248, ${age < 120 ? 0.32 : pulse})`;
        ctx.lineWidth = cs * 0.95;
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1);
        ctx.lineTo(sl.x2, sl.y2);
        ctx.stroke();
      });
      ctx.restore();
    }
  }

  function drawSharedJudgementCutAir(jc, now, areaX = 0, areaY = 0, areaW = CANVAS_W, areaH = CANVAS_H) {
    const cs = S.cellSize;

    if (jc.grayAlpha > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'saturation';
      ctx.fillStyle = `rgba(128, 128, 128, ${clamp(jc.grayAlpha, 0, 1)})`;
      ctx.fillRect(areaX, areaY, areaW, areaH);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = `rgba(8, 14, 28, ${jc.grayAlpha * 0.24})`;
      ctx.fillRect(areaX, areaY, areaW, areaH);
      ctx.restore();
    }

    if ((jc.phase === 'build' || jc.phase === 'shatter') && jc.slashes && jc.slashes.length > 0) {
      const isShatter = jc.phase === 'shatter';
      const shatterT = isShatter ? clamp((now - jc.phaseAt) / jc.shatterDuration, 0, 1) : 0;
      const shatterAlpha = isShatter ? clamp(1 - shatterT * 0.92, 0, 1) : 1;

      ctx.save();
      jc.slashes.forEach((sl, slIdx) => {
        if (now < sl.spawnAt) return;
        const age = now - sl.spawnAt;
        const flashNew = !isShatter && age < 150 ? 1 - age / 150 : 0;
        const nx = -Math.sin(sl.ang);
        const ny = Math.cos(sl.ang);
        const ux = Math.cos(sl.ang);
        const uy = Math.sin(sl.ang);
        const wobble = Math.sin(now * 0.04 + slIdx * 2.1) * (isShatter ? 4.5 : 2.2);

        ctx.shadowBlur = 0;
        ctx.strokeStyle = `rgba(244, 63, 94, ${(isShatter ? shatterAlpha : 0.65) * 0.52})`;
        ctx.lineWidth = isShatter ? 3.5 : 2;
        ctx.beginPath();
        ctx.moveTo(sl.x1 + nx * (3 + wobble), sl.y1 + ny * (3 + wobble));
        ctx.lineTo(sl.x2 + nx * (3 + wobble), sl.y2 + ny * (3 + wobble));
        ctx.stroke();

        ctx.strokeStyle = `rgba(34, 211, 238, ${(isShatter ? shatterAlpha : 0.75) * 0.68})`;
        ctx.beginPath();
        ctx.moveTo(sl.x1 - nx * (3 - wobble), sl.y1 - ny * (3 - wobble));
        ctx.lineTo(sl.x2 - nx * (3 - wobble), sl.y2 - ny * (3 - wobble));
        ctx.stroke();

        ctx.strokeStyle = `rgba(224, 242, 254, ${(isShatter ? shatterAlpha : 0.55) * 0.75})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let step = -7; step <= 7; step++) {
          const distAlong = step * 58;
          const jag = step === 0 ? 0 : Math.sin(now * 0.05 + step * 3.7 + slIdx) * (isShatter ? 7 : 3.5);
          const px = sl.cx + ux * distAlong + nx * jag;
          const py = sl.cy + uy * distAlong + ny * jag;
          if (step === -7) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        if (isShatter) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${shatterAlpha * 0.88})`;
          ctx.lineWidth = cs * 1.25 * shatterAlpha + 3;
          ctx.shadowColor = '#38bdf8';
          setShadow(22);
          ctx.beginPath();
          ctx.moveTo(sl.x1, sl.y1);
          ctx.lineTo(sl.x2, sl.y2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${shatterAlpha})`;
          ctx.lineWidth = Math.max(2, cs * 0.5 * shatterAlpha);
          ctx.stroke();

          ctx.shadowBlur = 0;
          ctx.strokeStyle = `rgba(2, 6, 23, ${shatterAlpha * 0.92})`;
          ctx.lineWidth = Math.max(1, cs * 0.2 * shatterAlpha);
          ctx.stroke();
        } else {
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.76 + flashNew * 0.24})`;
          ctx.lineWidth = 4.5 + flashNew * 8;
          ctx.shadowColor = '#7dd3fc';
          setShadow(14 + flashNew * 14);
          ctx.beginPath();
          ctx.moveTo(sl.x1, sl.y1);
          ctx.lineTo(sl.x2, sl.y2);
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6 + flashNew * 3.5;
          ctx.stroke();

          if (flashNew > 0.05) {
            ctx.fillStyle = `rgba(255, 255, 255, ${flashNew * 0.92})`;
            ctx.beginPath();
            ctx.arc(sl.cx, sl.cy, 6 + flashNew * 14, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
      ctx.restore();
    }

    if (jc.phase === 'shatter' && jc.glassCracks && jc.glassCracks.length > 0) {
      const t = clamp((now - jc.phaseAt) / jc.shatterDuration, 0, 1);
      const crackAlpha = clamp(1 - t * 0.85, 0, 1);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      jc.glassCracks.forEach((pts) => {
        ctx.strokeStyle = `rgba(255, 255, 255, ${crackAlpha * 0.82})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();

        ctx.strokeStyle = `rgba(56, 189, 248, ${crackAlpha * 0.45})`;
        ctx.lineWidth = 3.2;
        ctx.stroke();
      });
      ctx.restore();
    }

    if (jc.shards && jc.shards.length > 0) {
      ctx.save();
      jc.shards.forEach((sh) => {
        const a = clamp((sh.until - now) / 760, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        const s = sh.size;
        const grad = ctx.createLinearGradient(-s, -s, s, s);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        grad.addColorStop(0.5, 'rgba(186, 230, 253, 0.58)');
        grad.addColorStop(1, 'rgba(15, 23, 42, 0.72)');
        ctx.fillStyle = grad;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.75);
        ctx.lineTo(s * (0.55 + (sh.skew || 0) * 0.3), s * 0.25);
        ctx.lineTo(-s * 0.5, s * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
    }
  }

  function drawJudgementCutGround(now) {
    const jc = S.jcEvent;
    if (!jc) return;
    const cs = S.cellSize;

    // 1. Отрезанные части змеи — рисуются как настоящие серые окаменевшие сегменты змейки!
    if (jc.severedChains && jc.severedChains.length > 0) {
      ctx.save();
      jc.severedChains.forEach((ch) => {
        if (!ch.segs || ch.segs.length === 0) return;
        const rem = ch.until - now;
        const alpha = rem < 1200 ? clamp(rem / 1200, 0, 1) : 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const pts = ch.segs.map((s) => ({ x: (s.x + 0.5) * cs, y: (s.y + 0.5) * cs }));
        // Внешний тёмно-серый контур соединяющегося тела
        for (let i = pts.length - 1; i >= 0; i--) {
          const t = i / Math.max(1, pts.length);
          const r = cs * (0.43 - t * 0.13);
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.arc(pts[i].x, pts[i].y, r + 1.5, 0, Math.PI * 2);
          ctx.fill();
          if (i > 0) {
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = (r + 1.5) * 2;
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[i - 1].x, pts[i - 1].y);
            ctx.stroke();
          }
        }
        // Внутренняя серая чешуя змейки
        for (let i = pts.length - 1; i >= 0; i--) {
          const t = i / Math.max(1, pts.length);
          const r = cs * (0.41 - t * 0.13);
          const bodyCol = i % 2 === 0 ? '#64748b' : '#475569';
          ctx.fillStyle = bodyCol;
          ctx.beginPath();
          ctx.arc(pts[i].x, pts[i].y, r, 0, Math.PI * 2);
          ctx.fill();
          if (i > 0) {
            ctx.strokeStyle = bodyCol;
            ctx.lineWidth = r * 2;
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[i - 1].x, pts[i - 1].y);
            ctx.stroke();
          }
        }
        // Свежий голубоватый срез на месте рассечения первого отпавшего сегмента
        const cutPt = pts[0];
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cutPt.x, cutPt.y, cs * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
    }

    drawSharedJudgementCutGround(jc, now);
  }

  function drawJudgementCutAir(now) {
    const jc = S.jcEvent;
    if (!jc) return;
    drawSharedJudgementCutAir(jc, now, 0, 0, CANVAS_W, CANVAS_H);
  }

  function drawDeathNote(now, progress) {
    if (!S.deathNote) return;

    // 0. Глаза Бога Смерти (при фальшивом жёлтом яблоке)
    if (S.deathNote.shinigamiEyes && S.deathNote.shinigamiEyes.length > 0) {
      S.deathNote.shinigamiEyes.forEach((eye) => {
        const pulse = 0.2 + Math.abs(Math.sin(now * 0.01)) * 0.12;
        ctx.save();
        ctx.fillStyle = `rgba(255, 30, 50, ${pulse})`;
        ctx.strokeStyle = 'rgba(255, 59, 48, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(eye.x, eye.y);
        ctx.arc(eye.x, eye.y, eye.radius, eye.angle - eye.halfAngle, eye.angle + eye.halfAngle);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Красный глаз Синигами
        ctx.translate(eye.x, eye.y);
        ctx.rotate(eye.angle);
        ctx.shadowColor = '#ff2d2d';
        setShadow(14);
        ctx.fillStyle = '#140507';
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff2d2d';
        ctx.beginPath();
        ctx.arc(3, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(5, -2, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    // 1. Перо на карте с именем
    S.deathNote.feathers.forEach((f) => {
      const fx = (f.x + 0.5) * S.cellSize;
      const fy = (f.y + 0.5) * S.cellSize;
      const bob = Math.sin(now * 0.006 + f.x) * 2.5;

      ctx.save();
      ctx.translate(fx, fy + bob);
      ctx.rotate(-0.45);
      ctx.shadowColor = '#ffd60a';
      setShadow(10);
      ctx.fillStyle = '#f8f9fa';
      ctx.beginPath();
      ctx.ellipse(0, 0, S.cellSize * 0.48, S.cellSize * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-S.cellSize * 0.55, 0);
      ctx.lineTo(S.cellSize * 0.45, 0);
      ctx.stroke();
      ctx.restore();

      // Имя над пером
      ctx.save();
      ctx.font = '700 10px "Chakra Petch", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd60a';
      ctx.shadowColor = '#000000';
      setShadow(4);
      ctx.fillText(f.name, fx, fy - S.cellSize * 0.72 + bob);
      ctx.restore();
    });

    // 2. Единая раскрытая Тетрадь Смерти (снизу по центру, чтобы тосты сверху не перекрывали)
    const nbW = 236;
    const nbH = 74;
    const nbX = CANVAS_W / 2 - nbW / 2;
    const nbY = CANVAS_H - nbH - 10;
    const midX = CANVAS_W / 2;

    ctx.save();
    // Тень под тетрадью
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(nbX + 4, nbY + 5, nbW, nbH);

    // Единая чёрная обложка + белая кромка страниц
    ctx.fillStyle = '#050505';
    ctx.fillRect(nbX, nbY, nbW, nbH);
    ctx.fillStyle = '#e0dcd3';
    ctx.fillRect(nbX + 3, nbY + nbH - 3, nbW - 6, 2);

    // Левая и правая белые страницы (единый разворот)
    const pageW = (nbW - 14) / 2;
    ctx.fillStyle = '#f7f4ec';
    ctx.fillRect(nbX + 5, nbY + 4, pageW, nbH - 9);
    ctx.fillRect(midX + 2, nbY + 4, pageW, nbH - 9);

    // Мягкая тень в центре переплёта
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(midX - 2, nbY + 4, 4, nbH - 9);

    // Левая страница: заголовок DEATH NO†E и правила
    ctx.fillStyle = '#111111';
    ctx.font = '800 11px "Chakra Petch", serif';
    ctx.textAlign = 'center';
    ctx.fillText('DEATH NO†E', nbX + 5 + pageW / 2, nbY + 20);
    ctx.fillRect(nbX + 35, nbY + 15, 2, 2);
    ctx.fillRect(nbX + 61, nbY + 15, 2, 2);

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(nbX + 14, nbY + 26);
    ctx.lineTo(nbX + pageW - 4, nbY + 26);
    ctx.stroke();

    ctx.fillStyle = '#444444';
    ctx.font = '600 8.5px monospace';
    ctx.fillText('The snake whose', nbX + 5 + pageW / 2, nbY + 39);
    ctx.fillText('name is written', nbX + 5 + pageW / 2, nbY + 50);
    ctx.fillText('shall die.', nbX + 5 + pageW / 2, nbY + 61);

    // Правая страница: линованная бумага со списком имён
    const pageX = midX + 2;
    ctx.strokeStyle = 'rgba(120, 100, 80, 0.28)';
    ctx.lineWidth = 1;
    for (let r = 1; r <= 4; r++) {
      const ly = nbY + 6 + r * 14;
      ctx.beginPath();
      ctx.moveTo(pageX + 4, ly);
      ctx.lineTo(pageX + pageW - 4, ly);
      ctx.stroke();
    }

    // Список вписанных имён (до 4 строк)
    ctx.textAlign = 'left';
    ctx.font = '700 10px "Chakra Petch", monospace';
    for (let i = 0; i < 4; i++) {
      const ly = nbY + 17 + i * 14;
      const wName = S.deathNote.writtenNames[i];
      if (wName) {
        ctx.fillStyle = '#222222';
        ctx.fillText(`${i + 1}. ${wName}`, pageX + 7, ly);
        ctx.strokeStyle = '#d32f2f';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(pageX + 20, ly - 3);
        ctx.lineTo(pageX + pageW - 10, ly - 3);
        ctx.stroke();
      } else if (i === S.deathNote.round) {
        ctx.fillStyle = '#8b0000';
        const dots = '.'.repeat(1 + (Math.floor(now / 260) % 3));
        ctx.fillText(`${i + 1}. ${dots}`, pageX + 7, ly);

        // Анимированное перо, которое пишет в тетрадь
        const qx = pageX + 34 + Math.sin(now * 0.02) * 5;
        const qy = ly - 3 + Math.cos(now * 0.03) * 1.5;
        ctx.strokeStyle = '#ffd60a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(qx, qy);
        ctx.lineTo(qx + 10, qy - 12);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 3. Текущее имя над головой змейки (с плавной интерполяцией!)
    const head = S.snake[0];
    const rawPrev = S.prevSnake[0] || head;
    const wrapped = Math.abs(head.x - rawPrev.x) > 1 || Math.abs(head.y - rawPrev.y) > 1;
    const prev = wrapped ? head : rawPrev;
    const t = S.state === 'playing' ? progress : 1;
    const hx = (lerp(prev.x, head.x, t) + 0.5) * S.cellSize;
    const hy = (lerp(prev.y, head.y, t) + 0.5) * S.cellSize;
    const seenByShinigami = Fn.isPointInShinigamiEye(hx, hy);
    const shownName = seenByShinigami ? S.deathNote.trueName : S.deathNote.currentName;
    const isTrue = shownName === S.deathNote.trueName;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = '#000000';
    setShadow(5);

    if (seenByShinigami) {
      // В аниме буквы имени и цифры срока жизни плавают и мерцают!
      ctx.font = '800 12px "Chakra Petch", monospace';
      ctx.fillStyle = '#ff3b30';
      const letters = shownName.split('');
      const stepX = 8.5;
      const baseX = hx - ((letters.length - 1) * stepX) / 2;
      letters.forEach((ch, idx) => {
        const ox = Math.cos(now * 0.009 + idx * 1.3) * 1.4;
        const oy = Math.sin(now * 0.014 + idx * 1.1) * 2.8;
        ctx.fillText(ch, baseX + idx * stepX + ox, hy - S.cellSize * 1.1 + oy);
      });

      // Случайные летающие цифры срока жизни под именем
      ctx.font = '700 9px monospace';
      ctx.fillStyle = '#ff9500';
      const tick = Math.floor(now / 120);
      for (let d = 0; d < 6; d++) {
        const digit = String((tick * 7 + d * 3) % 10);
        const dx = hx - 20 + d * 8 + Math.sin(now * 0.015 + d * 2) * 1.8;
        const dy = hy - S.cellSize * 0.55 + Math.cos(now * 0.018 + d * 1.7) * 2.2;
        ctx.fillText(digit, dx, dy);
      }
    } else {
      ctx.font = '800 11px "Chakra Petch", monospace';
      ctx.fillStyle = isTrue ? '#ff453a' : '#30d158';
      ctx.fillText(shownName, hx, hy - S.cellSize * 0.9);
    }
    ctx.restore();
  }

  function drawTetrisAndPaint(now) {
    if (S.tetrisEvent) {
      // Упавшие блоки
      S.tetrisEvent.settled.forEach((key) => {
        const [x, y] = key.split(',').map(Number);
        const px = x * S.cellSize;
        const py = y * S.cellSize;
        const isClearing = S.tetrisEvent.phase === 'clearing' && y >= S.rows - 2;
        ctx.fillStyle = isClearing ? '#ffffff' : S.tetrisEvent.settledColors[key] || '#00c7ff';
        ctx.fillRect(px + 1, py + 1, S.cellSize - 2, S.cellSize - 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.fillRect(px + 1, py + 1, S.cellSize - 2, 3);
      });

      // Падающие блоки
      S.tetrisEvent.pieces.forEach((p) => {
        if (!p.active || p.landed) return;
        for (let dy = 0; dy < p.h; dy++) {
          for (let dx = 0; dx < p.w; dx++) {
            const px = (p.x + dx) * S.cellSize;
            const py = (p.y + dy) * S.cellSize;
            ctx.fillStyle = p.color;
            ctx.fillRect(px + 1, py + 1, S.cellSize - 2, S.cellSize - 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.fillRect(px + 1, py + 1, S.cellSize - 2, 3);
          }
        }
      });
    }

    if (S.paintEvent) {
      // Предупреждения рисуемых штрихов
      S.paintEvent.strokes.forEach((st) => {
        const alpha = 0.25 + Math.abs(Math.sin(now * 0.03)) * 0.35;
        ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
        st.cells.forEach((c) => {
          ctx.fillRect(c.x * S.cellSize, c.y * S.cellSize, S.cellSize, S.cellSize);
        });
      });

      // Чёрные нарисованные стены
      ctx.fillStyle = '#111111';
      S.paintEvent.wallCells.forEach((key) => {
        const [x, y] = key.split(',').map(Number);
        ctx.fillRect(x * S.cellSize, y * S.cellSize, S.cellSize, S.cellSize);
      });

      // Ластик-курсор
      if (S.mousePos) {
        ctx.save();
        ctx.strokeStyle = '#ff3b30';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 2;
        const r = S.cellSize * 1.65;
        ctx.beginPath();
        ctx.arc(S.mousePos.x, S.mousePos.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawSharedGlitchCells(cells, isWarn, now) {
    if (!cells || cells.length === 0) return;
    const cs = S.cellSize;
    const lagTick = Math.floor(now / 85);
    const fastTick = Math.floor(now / 42);
    const glitchCols = ['#ff003c', '#00f0ff', '#00ff55', '#ff00cc', '#ffffff', '#05050a'];

    ctx.save();
    if (isWarn) {
      const blink = Math.floor(now / 70) % 2 === 0;
      cells.forEach((c, idx) => {
        const px = c.x * cs;
        const py = c.y * cs;
        const seed = Math.sin(lagTick * 17.3 + idx * 9.7 + (c.seed || 0)) * 10000;
        const rnd = seed - Math.floor(seed);
        const tearX = rnd > 0.65 ? (rnd - 0.8) * 14 : 0;

        ctx.fillStyle = blink ? 'rgba(5, 5, 12, 0.45)' : 'rgba(255, 0, 60, 0.28)';
        ctx.fillRect(px + tearX, py + 1, cs, cs - 2);

        for (let s = 0; s < 3; s++) {
          const r2 = Math.abs(Math.sin(fastTick * 7.1 + idx * 3 + s * 11));
          const sy = py + Math.floor(r2 * (cs - 3));
          const sw = 4 + Math.floor(r2 * (cs - 2));
          ctx.fillStyle = glitchCols[(idx + s + fastTick) % glitchCols.length];
          ctx.globalAlpha = 0.78;
          ctx.fillRect(px + tearX - 2, sy, sw, 2);
        }
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 7px monospace';
        if ((idx + lagTick) % 4 === 0) {
          ctx.fillText('ERR', px + 2 + tearX, py + cs * 0.62);
        }
      });
    } else {
      cells.forEach((c, idx) => {
        const px = c.x * cs;
        const py = c.y * cs;
        const seed = Math.sin(lagTick * 13.7 + idx * 19.3 + (c.seed || 0)) * 10000;
        const rnd = seed - Math.floor(seed);
        const bigGlitch = rnd > 0.82;
        const shiftX = bigGlitch ? (rnd - 0.9) * 28 : Math.sin(lagTick * 3.1 + idx) * 1.8;

        if (bigGlitch) {
          ctx.globalAlpha = 0.48;
          ctx.fillStyle = '#00f0ff';
          ctx.fillRect(px - 6, py + 2, cs, cs * 0.45);
          ctx.fillStyle = '#ff003c';
          ctx.fillRect(px + 6, py + cs * 0.5, cs, cs * 0.45);
        }

        ctx.globalAlpha = 1;
        const slices = 4;
        const sliceH = cs / slices;
        for (let sl = 0; sl < slices; sl++) {
          const sRnd = Math.abs(Math.sin(lagTick * 23.1 + idx * 7.3 + sl * 5.9));
          const sx = px + shiftX + (sRnd > 0.6 ? (sRnd - 0.8) * 12 : 0);
          const sy = py + sl * sliceH;
          const sw = cs + (sRnd > 0.72 ? 4 : -1);

          ctx.fillStyle = sRnd < 0.25 ? '#040408' : sRnd < 0.5 ? '#180412' : glitchCols[(idx + sl + lagTick) % glitchCols.length];
          ctx.fillRect(sx, sy, sw, Math.ceil(sliceH));

          if (sRnd > 0.42) {
            ctx.fillStyle = sRnd > 0.76 ? '#ffffff' : '#000000';
            ctx.fillRect(sx + 2, sy + 1, Math.max(3, sw * 0.55), 1.5);
          }
        }

        if ((idx + lagTick) % 3 === 0) {
          ctx.fillStyle = '#00ff55';
          ctx.fillRect(px + cs * 0.2, py + cs * 0.2, 3, 3);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + cs * 0.65, py + cs * 0.65, 3, 2);
        }
      });
    }
    ctx.restore();
  }

  function drawGlitchPixels(now) {
    const g = S.glitchEvent;
    if (!g || !g.cells || g.cells.length === 0) return;
    drawSharedGlitchCells(g.cells, g.phase === 'warn', now);
  }

  function drawSharedVirusWorm(w, now) {
    if (!w || !w.segs || w.segs.length === 0) return;
    const cs = S.cellSize;
    const isStunned = now < (w.stunUntil || 0);
    const lagTick = Math.floor(now / 65);
    const glitchCols = isStunned
      ? ['#38bdf8', '#e0f2fe', '#0284c7', '#0f172a']
      : ['#ff003c', '#00f0ff', '#ffffff', '#140208', '#ff007f'];

    if (w.ghosts && w.ghosts.length > 0) {
      ctx.save();
      w.ghosts.forEach((gh) => {
        const a = clamp((gh.until - now) / 260, 0, 1) * 0.55;
        ctx.globalAlpha = a;
        gh.segs.forEach((seg, idx) => {
          const gx = seg.x * cs + gh.dx + (idx % 2 === 0 ? -2 : 2);
          const gy = seg.y * cs + gh.dy;
          ctx.fillStyle = idx % 2 === 0 ? '#00f0ff' : '#ff003c';
          ctx.fillRect(gx + 1, gy + 2, cs - 2, cs - 4);
        });
      });
      ctx.restore();
    }

    ctx.save();
    for (let i = w.segs.length - 1; i >= 0; i--) {
      const seg = w.segs[i];
      const seed = Math.sin(lagTick * 19.1 + i * 7.7) * 10000;
      const rnd = seed - Math.floor(seed);
      const jitterX = rnd > 0.72 ? (rnd - 0.85) * 14 : Math.sin(lagTick * 4 + i * 1.9) * 1.6;
      const jitterY = rnd > 0.85 ? (rnd - 0.9) * 8 : 0;

      const px = seg.x * cs + jitterX;
      const py = seg.y * cs + jitterY;
      const ratio = i / Math.max(1, w.segs.length);
      const pad = 1 + ratio * 2.5;
      const wBox = cs - pad * 2;
      const hBox = cs - pad * 2;

      ctx.globalAlpha = 0.72;
      ctx.fillStyle = isStunned ? '#bae6fd' : '#00f0ff';
      ctx.fillRect(px + pad - 3.5, py + pad, wBox, hBox * 0.45);
      ctx.fillStyle = isStunned ? '#0284c7' : '#ff003c';
      ctx.fillRect(px + pad + 3.5, py + pad + hBox * 0.45, wBox, hBox * 0.5);

      ctx.globalAlpha = 1;
      for (let sl = 0; sl < 3; sl++) {
        const slRnd = Math.abs(Math.sin(lagTick * 31.3 + i * 5.1 + sl * 9.2));
        const slOff = slRnd > 0.65 ? (slRnd - 0.8) * 10 : 0;
        const sy = py + pad + sl * (hBox / 3);
        ctx.fillStyle =
          slRnd < 0.2
            ? '#080208'
            : i === 0
            ? isStunned ? '#38bdf8' : '#ff003c'
            : glitchCols[(i + sl + lagTick) % glitchCols.length];
        ctx.fillRect(px + pad + slOff, sy, wBox, Math.ceil(hBox / 3) + 0.5);
      }

      if ((i + lagTick) % 2 === 0) {
        ctx.fillStyle = isStunned ? '#e0f2fe' : '#ff0044';
        ctx.fillRect(px - 2, py + cs * 0.35, 3, 3);
        ctx.fillRect(px + cs - 1, py + cs * 0.55, 3, 3);
      }
    }

    const headSeg = w.segs[0];
    const hSeed = Math.sin(lagTick * 29.7) * 10000;
    const hRnd = hSeed - Math.floor(hSeed);
    const hx = headSeg.x * cs + (hRnd > 0.7 ? (hRnd - 0.85) * 10 : 0);
    const hy = headSeg.y * cs;

    ctx.fillStyle = '#05050a';
    ctx.fillRect(hx + 2, hy + 2, cs - 4, cs - 4);
    ctx.fillStyle = isStunned ? '#e0f2fe' : '#ffffff';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const faceGlyph = lagTick % 5 === 0 ? 'ERR' : lagTick % 2 === 0 ? 'X_X' : '>_<';
    ctx.fillText(faceGlyph, hx + cs / 2, hy + cs / 2 + 0.5);

    const tailSeg = w.segs[w.segs.length - 1];
    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = lagTick % 2 === 0 ? '#ff003c' : '#00f0ff';
    ctx.fillText(lagTick % 3 === 0 ? '0xDEAD' : 'VIRUS!', hx + cs / 2, hy - 5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fillText(lagTick % 2 === 0 ? '0101' : '#$%!', (tailSeg.x + 0.5) * cs, tailSeg.y * cs - 3);
    ctx.restore();
  }

  function drawVirusWorm(now) {
    drawSharedVirusWorm(S.wormEvent, now);
  }

  function drawBsodOverlay(now) {
    const w = S.wormEvent;
    if (!w || now >= w.bsodUntil) return;

    const rem = clamp((w.bsodUntil - now) / 850, 0, 1);
    const pct = Math.min(100, Math.round((1 - rem) * 100));

    ctx.save();
    ctx.fillStyle = '#0078d7';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Небольшой сбой-разрыв строки в верхней части BSOD
    if (Math.floor(now / 55) % 2 === 0) {
      ctx.fillStyle = '#005a9e';
      ctx.fillRect(0, 88 + (Math.floor(now / 30) % 40), CANVAS_W, 10);
    }

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = 'bold 88px sans-serif';
    ctx.fillText(':(', 54, 154);

    ctx.font = '20px sans-serif';
    ctx.fillText('Your snake ran into a virus problem and needs', 54, 218);
    ctx.fillText('to restart. We lost -1 heart from this error.', 54, 246);

    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`${pct}% complete`, 54, 302);

    // QR-заглушка в углу как на настоящем Windows BSOD
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(54, 344, 64, 64);
    ctx.fillStyle = '#0078d7';
    for (let qy = 0; qy < 6; qy++) {
      for (let qx = 0; qx < 6; qx++) {
        if ((qx + qy * 3) % 2 === 0) ctx.fillRect(60 + qx * 9, 350 + qy * 9, 7, 7);
      }
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = '13px monospace';
    ctx.fillText('Stop code: WORM_VIRUS_CORRUPTION_0xDEAD', 134, 372);
    ctx.fillText('If you call support, give them this: SNAKE_BSOD', 134, 396);
    ctx.restore();
  }

  function drawCaptchaMotorcycle(cx, cy, scale, styleIdx, flip) {
    const paintColors = ['#ef4444', '#38bdf8', '#f97316', '#eab308'];
    const bodyCol = paintColors[styleIdx % paintColors.length];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(flip * scale, scale);

    // Тень под мотоциклом
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 17, 32, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Конусный свет фары
    ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
    ctx.beginPath();
    ctx.moveTo(22, -7);
    ctx.lineTo(54, -18);
    ctx.lineTo(54, 14);
    ctx.closePath();
    ctx.fill();

    // Заднее и переднее колёса
    [-20, 20].forEach((wx) => {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(wx, 9, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(wx, 9, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = '#334155';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(wx, 9, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Выхлопная труба
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-24, 9);
    ctx.lineTo(-4, 8);
    ctx.stroke();

    // Двигатель и рама
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-12, -2, 22, 12, 3);
    ctx.fill();

    // Передняя вилка и руль
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, 9);
    ctx.lineTo(12, -16);
    ctx.lineTo(7, -18);
    ctx.stroke();

    // Хвост, сиденье и бак спортбайка
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.moveTo(-27, -5);
    ctx.lineTo(-10, -4);
    ctx.lineTo(2, -12);
    ctx.lineTo(18, -11);
    ctx.lineTo(23, -3);
    ctx.lineTo(11, 4);
    ctx.lineTo(-15, 2);
    ctx.closePath();
    ctx.fill();

    // Сиденье и ветровое стекло
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(-2, -6);
    ctx.lineTo(1, -11);
    ctx.lineTo(-12, -8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
    ctx.beginPath();
    ctx.moveTo(13, -12);
    ctx.lineTo(21, -17);
    ctx.lineTo(20, -10);
    ctx.closePath();
    ctx.fill();

    // Фара
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(22, -6, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Шлем/силуэт байкера для мгновенной узнаваемости
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(-2, -15, 7, 5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.arc(3, -21, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(3, -23, 5, 3);

    ctx.restore();
  }

  function drawCaptchaDecoy(cx, cy, scale, decoyType) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.globalAlpha *= 0.85;

    if (decoyType === 'car') {
      // Силуэт легкового авто (чётко 4-колёсный короб, не похож на мотоцикл)
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-28, 12, 56, 6);
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.roundRect(-27, -2, 54, 15, 4);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-17, -2);
      ctx.lineTo(-10, -14);
      ctx.lineTo(11, -14);
      ctx.lineTo(19, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(-10, -11, 9, 7);
      ctx.fillRect(2, -11, 10, 7);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-16, 13, 6.5, 0, Math.PI * 2);
      ctx.arc(16, 13, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (decoyType === 'tree') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-4, -2, 8, 20);
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(0, -11, 15, 0, Math.PI * 2);
      ctx.arc(-11, -5, 10, 0, Math.PI * 2);
      ctx.arc(11, -5, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (decoyType === 'sign') {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-2, -6, 4, 24);
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.arc(0, -13, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6, -15, 12, 4);
    } else if (decoyType === 'hydrant') {
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(-6, -6, 12, 20);
      ctx.fillRect(-10, -2, 20, 5);
      ctx.beginPath();
      ctx.arc(0, -7, 6.5, Math.PI, 0);
      ctx.fill();
    } else if (decoyType === 'lamp') {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(-2, -20, 4, 38);
      ctx.fillRect(-2, -20, 14, 3);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(10, -16, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Остановка
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-18, -14, 36, 28);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.fillRect(-18, -14, 36, 28);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-14, 6, 28, 4);
    }
    ctx.restore();
  }

  function drawCaptchaGround(now) {
    const c = S.captchaEvent;
    if (!c) return;
    const cs = S.cellSize;

    ctx.save();
    // Светлая подложка сетки Google reCAPTCHA
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Верхняя полоса под заголовок (клетки y=0..2 игровые, фон сдержанный)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, CANVAS_W, 3 * cs);

    const tileScale = c.gridN === 4 ? 0.8 : 1.08;

    c.tiles.forEach((t) => {
      const rx = t.x0 * cs;
      const ry = t.y0 * cs;
      const rw = (t.x1 - t.x0 + 1) * cs;
      const rh = (t.y1 - t.y0 + 1) * cs;

      const checkAnim = t.checked ? Math.min(1, (now - t.checkedAt) / 140) : 0;
      const pad = 2.5 + checkAnim * 4.5;
      const tx = rx + pad;
      const ty = ry + pad;
      const tw = rw - pad * 2;
      const th = rh - pad * 2;

      ctx.save();
      // Белая рамка-карточка
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(rx, ry, rw, rh);

      ctx.beginPath();
      ctx.rect(tx, ty, tw, th);
      ctx.clip();

      // Реальное фото reCAPTCHA (обрезка cover, чтобы заполняло квадрат ровно без искажений)
      const bank = t.isTarget ? C.SPRITES.captchaMotos : C.SPRITES.captchaDecoys;
      const photo = Array.isArray(bank) && bank[t.photoIdx % bank.length];
      if (photo && photo.complete && photo.naturalWidth > 0) {
        const iw = photo.naturalWidth;
        const ih = photo.naturalHeight;
        const scale = Math.max(tw / iw, th / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        ctx.drawImage(photo, tx + (tw - dw) * 0.5, ty + (th - dh) * 0.5, dw, dh);
        // Лёгкое затемнение для читаемости змейки и яблок поверх реальных фото
        ctx.fillStyle = 'rgba(10, 15, 28, 0.16)';
        ctx.fillRect(tx, ty, tw, th);
      } else {
        // Резервная отрисовка, если картинка ещё не прогрузилась
        const skyH = th * 0.42;
        ctx.fillStyle = t.isTarget ? '#1e3a5f' : '#23354d';
        ctx.fillRect(tx, ty, tw, skyH);
        ctx.fillStyle = '#293548';
        ctx.fillRect(tx, ty + skyH, tw, th - skyH);
        const ocx = tx + tw * 0.5;
        const ocy = ty + skyH + (th - skyH) * 0.45;
        if (t.isTarget) drawCaptchaMotorcycle(ocx, ocy, tileScale, t.motoStyle, t.motoFlip);
        else drawCaptchaDecoy(ocx, ocy, tileScale * 0.92, t.decoyType);
      }

      // Подсветка выбранного квадрата reCAPTCHA
      if (t.checked) {
        ctx.fillStyle = 'rgba(26, 115, 232, 0.28)';
        ctx.fillRect(tx, ty, tw, th);
        ctx.strokeStyle = '#1a73e8';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(tx + 1.5, ty + 1.5, tw - 3, th - 3);
      }

      ctx.restore();

      // Синяя галочка reCAPTCHA в левом верхнем углу квадрата
      if (t.checked) {
        const r = c.gridN === 4 ? 10 : 12;
        const bx = rx + 6 + r;
        const by = ry + 6 + r;
        ctx.fillStyle = '#1a73e8';
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(bx - r * 0.42, by + r * 0.02);
        ctx.lineTo(bx - r * 0.1, by + r * 0.35);
        ctx.lineTo(bx + r * 0.46, by - r * 0.32);
        ctx.stroke();
      }
    });

    ctx.restore();
  }

  function drawCaptchaOverlay(now) {
    const c = S.captchaEvent;
    if (!c) return;
    const cs = S.cellSize;

    // Если голова змеи или яблоко в верхних 3 строках — делаем шапку полупрозрачной, чтобы не мешать обзору
    const head = S.snake[0];
    const headInTop = head && head.y <= 3;
    const appleInTop = S.apples.some((a) => a.y <= 3);
    const barAlpha = headInTop || appleInTop ? 0.42 : 0.92;

    ctx.save();
    ctx.globalAlpha = barAlpha;

    // Синяя шапка Google reCAPTCHA
    const grad = ctx.createLinearGradient(0, 0, CANVAS_W, 0);
    grad.addColorStop(0, '#1a73e8');
    grad.addColorStop(1, '#2b6cb0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, 3 * cs);

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'left';
    ctx.font = '12px sans-serif';
    ctx.fillText('Выберите все квадраты, на которых изображены:', 14, 18);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText('МОТОЦИКЛЫ', 14, 42);

    // Счётчик + кнопка ПОДТВЕРДИТЬ справа в шапке
    const rem = c.phase === 'active' ? Math.max(0, (c.durationMs - (now - c.waveStartAt)) / 1000) : 0;
    const pillW = 148;
    const pillX = CANVAS_W - pillW - 12;
    const pillColor =
      c.phase === 'verified' || c.phase === 'wave_done'
        ? '#16a34a'
        : c.phase === 'fail'
        ? '#dc2626'
        : rem < 2.2
        ? '#ef4444'
        : '#0f172a';
    ctx.fillStyle = pillColor;
    ctx.beginPath();
    ctx.roundRect(pillX, 8, pillW, 38, 6);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px sans-serif';
    if (c.phase === 'verified') {
      ctx.fillText('✓ Я НЕ РОБОТ', pillX + pillW / 2, 31);
    } else if (c.phase === 'wave_done') {
      ctx.fillText('✓ РАУНД ПРОЙДЕН', pillX + pillW / 2, 31);
    } else if (c.phase === 'fail') {
      ctx.fillText('✕ ВЫ РОБОТ!', pillX + pillW / 2, 31);
    } else {
      ctx.fillText(`${c.checkedCount}/${c.totalTargets} · ${rem.toFixed(1)}с`, pillX + pillW / 2, 24);
      ctx.font = '10px sans-serif';
      ctx.fillStyle = '#93c5fd';
      ctx.fillText(c.totalWaves > 1 ? `РАУНД ${c.wave + 1}/${c.totalWaves}` : 'ПОДТВЕРДИТЬ', pillX + pillW / 2, 39);
    }

    // Полоска таймера внизу шапки
    if (c.phase === 'active') {
      const frac = clamp((c.durationMs - (now - c.waveStartAt)) / c.durationMs, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(0, 3 * cs - 4, CANVAS_W, 4);
      ctx.fillStyle = rem < 2.2 ? '#fef08a' : '#38bdf8';
      ctx.fillRect(0, 3 * cs - 4, CANVAS_W * frac, 4);
    }

    // Финальная вспышка победы / провала
    if (c.phase === 'verified' || c.phase === 'fail') {
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = c.phase === 'verified' ? 'rgba(22, 163, 74, 0.22)' : 'rgba(220, 38, 38, 0.28)';
      ctx.fillRect(0, 3 * cs, CANVAS_W, CANVAS_H - 3 * cs);

      const boxW = 330;
      const boxH = 68;
      const bx = (CANVAS_W - boxW) / 2;
      const by = (CANVAS_H - boxH) / 2;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 10);
      ctx.fill();
      ctx.strokeStyle = c.phase === 'verified' ? '#16a34a' : '#dc2626';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = c.phase === 'verified' ? '#15803d' : '#b91c1c';
      ctx.textAlign = 'center';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(
        c.phase === 'verified' ? '✓ Проверка пройдена! Я не робот' : '✕ Ошибка проверки! Вы робот (-1 ❤️)',
        CANVAS_W / 2,
        by + 41
      );
    }

    ctx.restore();
  }

  function drawSharedMidasCells(cells, now) {
    if (!Array.isArray(cells) || cells.length === 0) return;
    const cs = S.cellSize;

    ctx.save();
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const rem = c.expiresAt - now;
      const isSolid = now >= c.solidifyAt;
      const formP = isSolid ? 1 : clamp((now - c.born) / Math.max(1, c.solidifyAt - c.born), 0, 1);
      const fadeP = rem < 420 ? clamp(rem / 420, 0, 1) : 1;

      const px = c.x * cs;
      const py = c.y * cs;
      const pad = 1.5;
      const size = Math.max(2, cs - pad * 2);

      ctx.globalAlpha = (isSolid ? 0.92 : 0.38 + 0.32 * formP) * fadeP;
      ctx.fillStyle = isSolid ? '#f59e0b' : '#fde047';
      ctx.fillRect(px + pad, py + pad, size, size);

      if (isSolid) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(px + pad + 1.5, py + pad + 1.5, size - 3, 3);
      }
    }
    ctx.restore();
  }

  function drawMidasTrail(now) {
    const m = S.midasEvent;
    if (!m || !Array.isArray(m.cells) || m.cells.length === 0) return;
    drawSharedMidasCells(m.cells, now);
  }

  function drawSharedShadowClone(w, now) {
    if (!w) return;
    const cs = S.cellSize;

    ctx.save();

    if (Array.isArray(w.smoke)) {
      for (let i = 0; i < w.smoke.length; i++) {
        const p = w.smoke[i];
        const age = (now - p.born) / p.life;
        if (age < 0 || age >= 1) continue;
        const alpha = (1 - age) * 0.38;
        ctx.fillStyle = `rgba(15, 23, 42, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.9 + age * 0.9), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (!w.emerged) {
      const ox = (w.origin.x + 0.5) * cs;
      const oy = (w.origin.y + 0.5) * cs;
      const waitFrac = clamp(1 - (w.delayUntil - now) / Math.max(1, w.delayMs), 0, 1);
      ctx.globalAlpha = 0.35 + waitFrac * 0.55;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.75)';
      ctx.beginPath();
      ctx.arc(ox, oy, cs * (0.65 + 0.3 * Math.sin(now * 0.02)), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oy, cs * (1.2 - waitFrac * 0.65), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (!w.segs || w.segs.length === 0) {
      ctx.restore();
      return;
    }

    const t = clamp((now - w.lastStepAt) / Math.max(40, w.stepDurMs || S.tickMs), 0, 1);
    const pts = w.segs.map((seg, idx) => {
      const rawPrev = w.prevSegs[idx] || w.prevSegs[w.prevSegs.length - 1] || seg;
      const wrapped = Math.abs(seg.x - rawPrev.x) > 1 || Math.abs(seg.y - rawPrev.y) > 1;
      const prev = wrapped ? seg : rawPrev;
      return {
        x: (lerp(prev.x, seg.x, t) + 0.5) * cs,
        y: (lerp(prev.y, seg.y, t) + 0.5) * cs,
      };
    });

    const baseWidth = cs * (S.chaosMode ? 0.78 : 0.72);
    const ghostAlpha = 0.6 + 0.07 * Math.sin(now * 0.01);

    ctx.globalAlpha = ghostAlpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(15, 23, 42, 0.85)';
    setShadow(10);

    for (let i = pts.length - 1; i > 0; i--) {
      const p1 = pts[i];
      const p2 = pts[i - 1];
      if (Math.hypot(p1.x - p2.x, p1.y - p2.y) > cs * 2.5) continue;
      const ratio = 1 - i / (pts.length + 2);
      const width = baseWidth * (0.62 + 0.38 * ratio);

      ctx.strokeStyle = '#020617';
      ctx.lineWidth = width + 3;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    const head = pts[0];
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(head.x, head.y, baseWidth * 0.55 + 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(head.x, head.y, baseWidth * 0.55, 0, Math.PI * 2);
    ctx.fill();

    const dir = w.cloneDir || { x: 1, y: 0 };
    const perpX = -dir.y;
    const perpY = dir.x;
    const eyeF = cs * 0.14;
    const eyeS = cs * 0.19;
    const eyeR = Math.max(2.2, cs * 0.12);
    [
      { x: head.x + dir.x * eyeF + perpX * eyeS, y: head.y + dir.y * eyeF + perpY * eyeS },
      { x: head.x + dir.x * eyeF - perpX * eyeS, y: head.y + dir.y * eyeF - perpY * eyeS },
    ].forEach((eye) => {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.beginPath();
      ctx.arc(eye.x, eye.y, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(eye.x + dir.x * eyeR * 0.35, eye.y + dir.y * eyeR * 0.35, eyeR * 0.52, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  function drawShadowClone(now) {
    drawSharedShadowClone(S.shadowCloneEvent, now);
  }

  function drawSharedSniper(s, now) {
    if (!s) return;
    const cs = S.cellSize;

    ctx.save();

    if (Array.isArray(s.explosions)) {
      s.explosions.forEach((e) => {
        const p = clamp((now - e.born) / e.life, 0, 1);
        const curR = e.r * (0.35 + 0.65 * Math.min(1, p * 2.4));
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.85;
        const grad = ctx.createRadialGradient(e.x, e.y, 2, e.x, e.y, curR);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.45, '#f97316');
        grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(e.x, e.y, curR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      });
    }

    if (Array.isArray(s.tracers)) {
      s.tracers.forEach((tr) => {
        const p = clamp((now - tr.born) / tr.life, 0, 1);
        if (!tr.pts || tr.pts.length < 2) return;
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = tr.col || '#fbbf24';
        ctx.lineWidth = (tr.width || 4) * (1 - p * 0.5);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        tr.pts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.2, (tr.width || 4) * 0.35 * (1 - p));
        ctx.stroke();
        ctx.restore();
      });
    }

    if (Array.isArray(s.rails)) {
      s.rails.forEach((r) => {
        const p = clamp((now - r.born) / r.life, 0, 1);
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = (p < 0.14 ? 10 : 4.5) * (1 - p * 0.4);
        ctx.beginPath();
        ctx.moveTo(r.x1, r.y1);
        ctx.lineTo(r.x2, r.y2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = p < 0.14 ? 4 : 1.5;
        ctx.beginPath();
        ctx.moveTo(r.x1, r.y1);
        ctx.lineTo(r.x2, r.y2);
        ctx.stroke();
        ctx.restore();
      });
    }

    if (Array.isArray(s.bullets)) {
      s.bullets.forEach((b) => {
        if (!b.active) return;
        const ang = Math.atan2(b.vy, b.vx);
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(ang);

        const colMap = {
          standard: '#fbbf24',
          explosive: '#f97316',
          ricochet: '#38bdf8',
          cluster: '#c084fc',
          shard: '#e879f9',
        };
        const col = colMap[b.kind] || '#fbbf24';

        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = b.kind === 'explosive' ? 5 : 3;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.fillStyle = col;
        if (b.kind === 'ricochet') {
          ctx.beginPath();
          ctx.moveTo(9, 0);
          ctx.lineTo(0, 4.5);
          ctx.lineTo(-9, 0);
          ctx.lineTo(0, -4.5);
          ctx.closePath();
          ctx.fill();
        } else if (b.kind === 'cluster' || b.kind === 'shard') {
          ctx.beginPath();
          ctx.arc(0, 0, b.kind === 'cluster' ? 6.5 : 4.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.roundRect(-8, -3.5, 16, 7, 3);
          ctx.fill();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(2, 0, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    if (s.subPhase !== 'done') {
      const isLock = s.subPhase === 'lock';
      const p = isLock
        ? clamp((now - s.phaseAt) / Math.max(1, s.lockMs), 0, 1)
        : clamp((now - s.phaseAt) / Math.max(1, s.trackMs), 0, 1);

      const ammoColorMap = {
        standard: '#facc15',
        explosive: '#f97316',
        ricochet: '#38bdf8',
        cluster: '#c084fc',
        railgun: '#22d3ee',
      };
      const baseCol = isLock
        ? Math.floor(now / 65) % 2 === 0
          ? '#ef4444'
          : '#fef08a'
        : ammoColorMap[s.currentAmmo] || '#facc15';

      const r = isLock ? cs * (1.45 - p * 0.45) : cs * (2.25 - p * 0.65);

      ctx.save();
      ctx.translate(s.rx, s.ry);

      if (s.currentAmmo === 'explosive') {
        const br = s.isHell ? cs * 3.1 : cs * 2.45;
        ctx.strokeStyle = isLock ? 'rgba(249, 115, 22, 0.72)' : 'rgba(249, 115, 22, 0.35)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, br, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.save();
      ctx.rotate(now * (isLock ? 0.008 : 0.003));
      ctx.strokeStyle = baseCol;
      ctx.lineWidth = isLock ? 2.8 : 2;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = baseCol;
      ctx.lineWidth = 1.6;
      const gap = 5;
      const span = r + 10;
      ctx.beginPath();
      ctx.moveTo(-span, 0);
      ctx.lineTo(-gap, 0);
      ctx.moveTo(gap, 0);
      ctx.lineTo(span, 0);
      ctx.moveTo(0, -span);
      ctx.lineTo(0, -gap);
      ctx.moveTo(0, gap);
      ctx.lineTo(0, span);
      ctx.stroke();

      ctx.fillStyle = isLock ? '#ef4444' : baseCol;
      ctx.beginPath();
      ctx.arc(0, 0, isLock ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();

      if (s.specialAmmo) {
        const tagMap = {
          explosive: '💥 ВЗРЫВ',
          ricochet: '🔁 РИКОШЕТ',
          cluster: '✴️ ШРАПНЕЛЬ',
          railgun: '⚡ РЕЛЬСА',
        };
        const label = tagMap[s.currentAmmo];
        if (label) {
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
          ctx.beginPath();
          ctx.roundRect(-36, -r - 22, 72, 16, 4);
          ctx.fill();
          ctx.fillStyle = baseCol;
          ctx.fillText(label, 0, -r - 11);
        }
      }

      ctx.restore();
    }

    ctx.restore();
  }

  function drawSniperEvent(now) {
    drawSharedSniper(S.sniperEvent, now);
  }

  const HOMELANDER_FRAMES = {
    hover: [[8, 8, 41, 63], [57, 8, 41, 61], [106, 8, 41, 60], [155, 8, 53, 60]],
    kneel: [[8, 79, 48, 52], [64, 79, 43, 47]],
    dive: [[8, 139, 36, 63]],
    fly_up: [[8, 210, 53, 51], [69, 210, 58, 60], [135, 210, 51, 71], [194, 210, 50, 56]],
    flex: [[8, 289, 58, 59], [74, 289, 53, 59], [135, 289, 53, 59], [196, 289, 52, 60], [256, 289, 50, 61], [314, 289, 55, 62]],
    heavy_charge: [[8, 359, 58, 53], [74, 359, 58, 53]],
    heavy_swing: [[8, 420, 62, 53], [78, 420, 64, 50], [150, 420, 61, 54]],
    kick: [[8, 482, 60, 56], [76, 482, 54, 56], [138, 482, 42, 57], [188, 482, 64, 50]],
    rapid_windup: [[8, 547, 47, 53]],
    rapid: [[8, 608, 99, 59], [115, 608, 99, 63], [222, 608, 101, 61], [331, 608, 102, 61]],
    run: [[8, 679, 55, 56], [71, 679, 66, 56], [145, 679, 61, 57]],
    laser: [[8, 744, 60, 59, 13.8, -19.7, 18.0, -19.7], [76, 744, 53, 59, 10.0, -19.5, 14.2, -19.5]],
    laser_float: [[8, 811, 53, 65, 7.0, -23.5, 12.0, -23.5]],
    hurt: [[8, 890, 42, 57], [58, 890, 63, 57]],
    ko_tumble: [[8, 955, 58, 56]],
    ko_flat: [[8, 1019, 71, 15]],
  };

  function getHomelanderEyeWorldPositions(h, now, fps = 9) {
    const frames = HOMELANDER_FRAMES[h.anim] || HOMELANDER_FRAMES.laser;
    const frameIdx = Math.floor((now / 1000) * fps) % frames.length;
    const fr = frames[frameIdx];
    const drawScale = 0.96 * h.scale;
    const dir = h.facing >= 0 ? 1 : -1;
    const ex1 = (fr.length >= 8 ? fr[4] : 11) * dir * drawScale;
    const ey1 = (fr.length >= 8 ? fr[5] : -20) * drawScale;
    const ex2 = (fr.length >= 8 ? fr[6] : 15.5) * dir * drawScale;
    const ey2 = (fr.length >= 8 ? fr[7] : -20) * drawScale;
    return [
      { x: h.x + ex1, y: h.y + ey1 },
      { x: h.x + ex2, y: h.y + ey2 },
    ];
  }

  function drawHomelanderSprite(anim, x, y, facing, scale, now, fps = 10, tintWhite = false) {
    const sheet = C.SPRITES && C.SPRITES.homelanderSheet;
    const frames = HOMELANDER_FRAMES[anim] || HOMELANDER_FRAMES.hover;
    const frameIdx = Math.floor((now / 1000) * fps) % frames.length;
    const fr = frames[frameIdx];
    const sx = fr[0];
    const sy = fr[1];
    const sw = fr[2];
    const sh = fr[3];

    if (!sheet || !sheet.complete || sheet.naturalWidth === 0) {
      ctx.fillStyle = tintWhite ? '#ffffff' : '#1d4ed8';
      ctx.beginPath();
      ctx.arc(x, y, 18 * scale, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const drawScale = 0.96 * scale;
    const dw = sw * drawScale;
    const dh = sh * drawScale;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing >= 0 ? 1 : -1, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet, sx, sy, sw, sh, -dw * 0.5, -dh * 0.5, dw, dh);
    if (tintWhite) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(-dw * 0.5, -dh * 0.5, dw, dh);
    }
    ctx.restore();
  }

  function drawHomelanderBeam(x1, y1, ang, len, thick, alpha = 1, isWarn = false, isLocked = false) {
    const x2 = x1 + Math.cos(ang) * len;
    const y2 = y1 + Math.sin(ang) * len;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    if (isWarn) {
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = isLocked ? '#fef08a' : '#ef4444';
      ctx.lineWidth = isLocked ? 2.6 : 1.6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.45)';
      ctx.lineWidth = thick * 2.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = thick;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.8, thick * 0.34);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHomelanderEyeGlow(eyes, pulse) {
    eyes.forEach((e) => {
      const grad = ctx.createRadialGradient(e.x, e.y, 0.5, e.x, e.y, 7 + pulse * 4);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.4, '#ef4444');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 7 + pulse * 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawSharedHomelanderShockwaves(shockwaves, now) {
    if (!Array.isArray(shockwaves) || shockwaves.length === 0) return;
    const cs = S.cellSize;
    shockwaves.forEach((sw) => {
      const p = clamp((now - sw.born) / sw.life, 0, 1);
      if (p < 0 || p >= 1) return;
      const curR = lerp(cs * 0.8, sw.maxR, easeOutCubic(p));
      ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - p) * 0.9})`;
      ctx.lineWidth = 5 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, curR, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  function drawHomelanderEvent(now) {
    const h = S.homelanderEvent;
    if (!h) return;
    const cs = S.cellSize;

    ctx.save();

    // 1. Телеграф точки падения ground_slam и ударные волны
    if (h.state === 'ground_slam' && (h.subState === 'up' || h.subState === 'down')) {
      const pulse = 0.45 + 0.35 * Math.sin(now * 0.02);
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(h.tx, h.ty, cs * 2.0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse * 0.25})`;
      ctx.fill();
    }

    drawSharedHomelanderShockwaves(h.shockwaves, now);

    // 2. Взрывы и молнии от промаха сильного удара
    if (Array.isArray(h.explosions)) {
      h.explosions.forEach((e) => {
        const p = clamp((now - e.born) / e.life, 0, 1);
        const curR = e.r * (0.35 + 0.65 * Math.min(1, p * 2.2));
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.85;
        const grad = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, curR);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.5, '#ef4444');
        grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(e.x, e.y, curR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    if (Array.isArray(h.bolts)) {
      h.bolts.forEach((jb) => {
        const age = now - jb.startTime;
        if (!jb.struck) {
          const p = clamp(age / jb.warnDuration, 0, 1);
          ctx.fillStyle = `rgba(56, 189, 248, ${0.18 + p * 0.35})`;
          ctx.fillRect((jb.cx - 1) * cs, (jb.cy - 1) * cs, cs * 3, cs * 3);
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.strokeRect((jb.cx - 1) * cs + 1, (jb.cy - 1) * cs + 1, cs * 3 - 2, cs * 3 - 2);
        } else if (Array.isArray(jb.bolt) && jb.bolt.length > 1) {
          const fade = clamp(1 - (age - jb.warnDuration) / 420, 0, 1);
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 6;
          ctx.beginPath();
          jb.bolt.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.restore();
        }
      });
    }

    // 3. Телеграф сильного удара (heavy_punch charge)
    if (h.state === 'heavy_punch' && h.subState === 'charge') {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.dashAngle);
      const pulse = 0.35 + 0.35 * Math.sin(now * 0.025);
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse * 0.35})`;
      ctx.fillRect(0, -cs * 1.4, cs * 6.5, cs * 2.8);
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(0, -cs * 1.4, cs * 6.5, cs * 2.8);
      ctx.restore();
    }

    // 4. (Перенесено поверх спрайта для точного выхода лучей из глаз)

    // 5. Кулачки быстрых ударов (ORA barrage)
    if (Array.isArray(h.punches)) {
      h.punches.forEach((pn) => {
        ctx.save();
        ctx.translate(pn.x, pn.y);
        ctx.rotate(Math.atan2(pn.vy, pn.vx));
        ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.beginPath();
        ctx.moveTo(-16, -4);
        ctx.lineTo(4, -5);
        ctx.lineTo(4, 5);
        ctx.lineTo(-16, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(4, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      });
    }

    // 6. Остаточные тени от рывков
    if (Array.isArray(h.afterimages)) {
      h.afterimages.forEach((a) => {
        const alpha = clamp((a.until - now) / 180, 0, 1) * 0.35;
        ctx.save();
        ctx.globalAlpha = alpha;
        drawHomelanderSprite(a.anim, a.x, a.y, a.facing, h.scale, now, 10, false);
        ctx.restore();
      });
    }

    // 7. Тень на земле
    if (h.state !== 'defeat') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + 26 * h.scale, 20 * h.scale, 6 * h.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 8. Ореол уязвимости, когда красуется бицепсами!
    if (h.state === 'flex') {
      const pulse = 0.65 + 0.35 * Math.sin(now * 0.018);
      ctx.save();
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(h.x, h.y, cs * 1.9, now * 0.004, now * 0.004 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.fillText('💪 УДАРЬ ЕГО!', h.x, h.y - 46);
      ctx.restore();
    }

    // 9. Сам спрайт Хоумлендера
    const fps = h.anim === 'rapid' ? 18 : h.anim === 'flex' ? 8 : h.anim === 'run' ? 12 : 9;
    drawHomelanderSprite(h.anim, h.x, h.y, h.facing, h.scale, now, fps, now < h.hurtFlashUntil);

    // 9b. Лазеры из ДВУХ реальных глаз поверх спрайта, чтобы выходили точно из глаз!
    if (h.state === 'eye_laser' || h.state === 'final_laser_spin') {
      const eyes = getHomelanderEyeWorldPositions(h, now, fps);
      const isWarn = h.state === 'eye_laser' ? h.subState === 'windup' : h.subState === 'charge';
      const ang = h.state === 'eye_laser' ? h.laserAngle : h.spinAngle;
      const blink = Math.floor(now / 70) % 2 === 0;
      const eyePulse = 0.5 + 0.5 * Math.sin(now * 0.03);
      drawHomelanderEyeGlow(eyes, eyePulse);

      if (isWarn) {
        const locked = h.state === 'eye_laser' ? h.laserLocked : true;
        const alpha = locked ? (blink ? 0.92 : 0.45) : 0.55;
        drawHomelanderBeam(eyes[0].x, eyes[0].y, ang, 760, 2, alpha, true, locked);
        drawHomelanderBeam(eyes[1].x, eyes[1].y, ang, 760, 2, alpha, true, locked);
      } else {
        drawHomelanderBeam(eyes[0].x, eyes[0].y, ang, 760, 6.2, 0.96, false, false);
        drawHomelanderBeam(eyes[1].x, eyes[1].y, ang, 760, 6.2, 0.96, false, false);
      }
    }

    // 10. Мини-панель HP + Стамина над головой
    if (h.state !== 'defeat') {
      const barY = h.y - 36;
      for (let i = 0; i < h.maxHp; i++) {
        const px = h.x - (h.maxHp * 11) / 2 + i * 11 + 4;
        ctx.fillStyle = i < h.hp ? '#ef4444' : 'rgba(15, 23, 42, 0.75)';
        ctx.fillRect(px, barY, 8, 5);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(px, barY, 8, 5);
      }
      if (h.state === 'final_laser_spin') {
        const sw = 54;
        const frac = clamp(h.stamina / Math.max(1, h.maxStamina), 0, 1);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.fillRect(h.x - sw / 2, barY + 7, sw, 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(h.x - sw / 2, barY + 7, sw * frac, 4);
      }
    }

    ctx.restore();
  }

  function drawRandomEffectGround(now) {
    if (!S.randomEffect) return;

    if (S.randomEffect.kind === 'arena_pulse') {
      const sPx = S.randomEffect.shrinkCells * S.cellSize;
      const isWarn = S.randomEffect.subPhase === 'warn';
      const isShrunk = S.randomEffect.subPhase === 'shrunk';
      if (!isWarn && !isShrunk) return;

      const alpha = isWarn
        ? 0.28 + Math.abs(Math.sin(now * 0.025)) * 0.38
        : 0.85;
      ctx.save();
      ctx.fillStyle = isWarn ? `rgba(255, 59, 48, ${alpha})` : '#ff3b30';
      if (S.randomEffect.activeSides.includes('left')) ctx.fillRect(0, 0, sPx, CANVAS_H);
      if (S.randomEffect.activeSides.includes('right')) ctx.fillRect(CANVAS_W - sPx, 0, sPx, CANVAS_H);
      if (S.randomEffect.activeSides.includes('top')) ctx.fillRect(0, 0, CANVAS_W, sPx);
      if (S.randomEffect.activeSides.includes('bottom')) ctx.fillRect(0, CANVAS_H - sPx, CANVAS_W, sPx);
      ctx.restore();
    }
  }

  function drawRandomEffectAir(now) {
    if (!S.randomEffect) return;

    if (S.randomEffect.kind === 'spinner') {
      const elapsed = now - S.randomEffect.startTime;
      const isWarn = elapsed < S.randomEffect.warnDuration;
      const cx = CANVAS_W / 2;
      const cy = CANVAS_H / 2;

      ctx.save();
      for (let k = 0; k < 4; k++) {
        const a = S.randomEffect.angle + (k * Math.PI) / 2;
        const bx = cx + Math.cos(a) * S.randomEffect.radius;
        const by = cy + Math.sin(a) * S.randomEffect.radius;

        if (isWarn) {
          ctx.strokeStyle = 'rgba(255, 42, 133, 0.5)';
          ctx.lineWidth = 3;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(bx, by);
          ctx.stroke();
        } else {
          ctx.setLineDash([]);
          ctx.strokeStyle = '#ff2a85';
          ctx.lineWidth = S.cellSize * 0.72;
          ctx.shadowColor = '#ff2a85';
          setShadow(16);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(bx, by);
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = S.cellSize * 0.22;
          ctx.stroke();
        }
      }

      // Центральный генератор лазера
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, S.cellSize * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (S.randomEffect.kind === 'fake_apples') {
      const elapsed = now - S.randomEffect.startTime;
      const becomeSame = elapsed >= 950;
      const r = S.cellSize * 0.44;
      S.randomEffect.items.forEach((item) => {
        const type = APPLE_TYPES[item.typeIndex];
        drawSingleApple(item.x, item.y, r, type, now, 0);
        // До 950 мс фальшивые яблоки на карте заметно темнее
        if (item.isFake && !becomeSame) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
          ctx.beginPath();
          ctx.arc(item.x, item.y + 1, r, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    } else if (S.randomEffect.kind === 'fog_sonar') {
      const head = S.snake[0];
      const hx = (head.x + 0.5) * S.cellSize;
      const hy = (head.y + 0.5) * S.cellSize;

      // Тёмный туман войны с фонариком вокруг головы змейки
      const grad = ctx.createRadialGradient(hx, hy, 42, hx, hy, 128);
      grad.addColorStop(0, 'rgba(6, 4, 12, 0)');
      grad.addColorStop(0.65, 'rgba(6, 4, 12, 0.85)');
      grad.addColorStop(1, 'rgba(6, 4, 12, 0.97)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Импульсы сонара от яблок поверх темноты
      S.randomEffect.pings.forEach((p) => {
        const t = clamp((now - p.startTime) / 900, 0, 1);
        ctx.save();
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = 1 - t;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6 + t * 34, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = p.color;
        ctx.globalAlpha = (1 - t) * 0.75;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    } else if (S.randomEffect.kind === 'pinball') {
      const isWarn = now - S.randomEffect.startTime < S.randomEffect.warnDuration;
      S.randomEffect.balls.forEach((b) => {
        if (isWarn) {
          const pulse = 0.4 + Math.abs(Math.sin(now * 0.025)) * 0.5;
          ctx.save();
          ctx.strokeStyle = `rgba(191, 90, 242, ${pulse})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else {
          // Шлейф сферы
          b.trail.forEach((tr) => {
            const alpha = clamp((tr.until - now) / 220, 0, 1) * 0.45;
            ctx.fillStyle = `rgba(191, 90, 242, ${alpha})`;
            ctx.beginPath();
            ctx.arc(tr.x, tr.y, 6 * (alpha + 0.3), 0, Math.PI * 2);
            ctx.fill();
          });

          if (S.settings.glowEffects) {
            const glow = Bake.getGlowDisc('#bf5af2', 24);
            ctx.drawImage(glow.canvas, b.x - glow.cx, b.y - glow.cy);
          }
          ctx.fillStyle = '#bf5af2';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }
  }

  function updateCamera(dt) {
    const userZoom = clamp((S.settings && S.settings.zoom ? S.settings.zoom : 100) / 100, 0.7, 1.3);
    if (S.snake.length === 0) {
      S.camX = CANVAS_W / 2;
      S.camY = CANVAS_H / 2;
      return;
    }
    const head = S.snake[0];
    let tx = CANVAS_W / 2;
    let ty = CANVAS_H / 2;
    if (!S.chaosMode) {
      if (userZoom > 1.01) {
        const halfW = (CANVAS_W / 2) / userZoom;
        const halfH = (CANVAS_H / 2) / userZoom;
        tx = clamp((head.x + 0.5) * S.cellSize, halfW, CANVAS_W - halfW);
        ty = clamp((head.y + 0.5) * S.cellSize, halfH, CANVAS_H - halfH);
      }
      const k = Math.min(1, dt * 8);
      S.camX = lerp(S.camX, tx, k);
      S.camY = lerp(S.camY, ty, k);
      return;
    }
    if (S.snakeBoss && S.snakeBoss.camOverride) {
      tx = S.snakeBoss.camOverride.x;
      ty = S.snakeBoss.camOverride.y;
    } else if (Fn.isInMain(head.x, head.y)) {
      if (userZoom > 1.01) {
        const halfW = (CANVAS_W / 2) / userZoom;
        const halfH = (CANVAS_H / 2) / userZoom;
        tx = clamp((head.x + 0.5) * S.cellSize, halfW, CANVAS_W - halfW);
        ty = clamp((head.y + 0.5) * S.cellSize, halfH, CANVAS_H - halfH);
      } else {
        tx = CANVAS_W / 2;
        ty = CANVAS_H / 2;
      }
    } else if (Fn.isInSurvive(head.x, head.y)) {
      if (userZoom > 1.01) {
        const baseL = 38 * S.cellSize;
        const halfW = (CANVAS_W / 2) / userZoom;
        const halfH = (CANVAS_H / 2) / userZoom;
        tx = clamp((head.x + 0.5) * S.cellSize, baseL + halfW, baseL + CANVAS_W - halfW);
        ty = clamp((head.y + 0.5) * S.cellSize, halfH, CANVAS_H - halfH);
      } else {
        tx = 38 * S.cellSize + CANVAS_W / 2;
        ty = CANVAS_H / 2;
      }
    } else if (Fn.isInBoss(head.x, head.y)) {
      const halfW = (CANVAS_W / 2) / Math.max(1, userZoom);
      const halfH = (CANVAS_H / 2) / Math.max(1, userZoom);
      const minX = 84 * S.cellSize + halfW;
      const maxX = 124 * S.cellSize - halfW;
      const minY = -3 * S.cellSize + halfH;
      const maxY = 33 * S.cellSize - halfH;
      tx = clamp((head.x + 0.5) * S.cellSize, minX, maxX);
      ty = clamp((head.y + 0.5) * S.cellSize, minY, maxY);
    } else if (Fn.isInEscapeCorridor(head.x, head.y)) {
      tx = clamp((head.x + 4) * S.cellSize, (BOSS_XMAX + 1) * S.cellSize - CANVAS_W / 2, FINAL_XMIN * S.cellSize + CANVAS_W / 2);
      ty = 15 * S.cellSize;
    } else if (Fn.isInFinalArena(head.x, head.y)) {
      const halfW = (CANVAS_W / 2) / Math.max(1, userZoom);
      const halfH = (CANVAS_H / 2) / Math.max(1, userZoom);
      const minX = FINAL_XMIN * S.cellSize + halfW;
      const maxX = (FINAL_XMAX + 1) * S.cellSize - halfW;
      const minY = FINAL_YMIN * S.cellSize + halfH;
      const maxY = (FINAL_YMAX + 1) * S.cellSize - halfH;
      tx = clamp((head.x + 0.5) * S.cellSize, minX, maxX);
      ty = clamp((head.y + 0.5) * S.cellSize, minY, maxY);
    } else {
      tx = (head.x + 0.5) * S.cellSize;
      ty = (head.y + 0.5) * S.cellSize;
    }
    const k = Math.min(1, dt * 8);
    S.camX = lerp(S.camX, tx, k);
    S.camY = lerp(S.camY, ty, k);
  }

  function drawVictoryCutsceneOverlay(now) {
    if (S.state !== 'victory_cutscene' || !S.victoryCutscene) return;
    const vc = S.victoryCutscene;
    const el = Math.max(0, now - vc.startTime);

    // Праздничное золотое свечение по краям кадра
    const glowA = clamp(el / 900, 0, 1) * 0.22;
    ctx.save();
    const grad = ctx.createRadialGradient(
      CANVAS_W / 2,
      CANVAS_H / 2,
      CANVAS_H * 0.22,
      CANVAS_W / 2,
      CANVAS_H / 2,
      CANVAS_W * 0.75
    );
    grad.addColorStop(0, 'rgba(255, 214, 10, 0)');
    grad.addColorStop(1, `rgba(255, 214, 10, ${glowA})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Триумфальная плашка во второй половине катсцены
    if (el >= 1650 && !vc.hadDefeatedDog) {
      const p = easeOutCubic(clamp((el - 1650) / 550, 0, 1));
      const boxY = lerp(52, 74, p);
      ctx.globalAlpha = p;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(CANVAS_W / 2 - 190, boxY - 26, 380, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd60a';
      ctx.font = '800 18px "Chakra Petch", sans-serif';
      ctx.fillText('🏆 ЗМЕЯ 2 ПОВЕРЖЕНА!', CANVAS_W / 2, boxY);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 11.5px "Inter", sans-serif';
      ctx.fillText(
        vc.hadRiskPact ? 'Пакт Риска выполнен · Финальная победа!' : 'Финальная арена очищена!',
        CANVAS_W / 2,
        boxY + 18
      );
    }
    ctx.restore();
  }

  Object.assign(Fn, { drawMinesweeperBoard, drawBoard, drawSingleApple, drawApples, drawSnake, drawEffects, drawRoadRollerBody, drawTimeStopOverlayAndKnives, getCameraTransform, drawDisasterGround, drawDisasterAir, drawGreenCataclysmGround, drawGreenCataclysmAir, drawPortalsAndOrbs, drawBoneSegment, drawSansEvent, drawMinosEvent, drawEyeEvent, drawTwinsEvent, drawPvzGround, drawPvzSpriteFrame, drawPvzEvent, drawJudgementCutGround, drawJudgementCutAir, drawHomelanderEvent, drawDeathNote, drawTetrisAndPaint, drawGlitchPixels, drawVirusWorm, drawBsodOverlay, drawCaptchaGround, drawCaptchaOverlay, drawMidasTrail, drawShadowClone, drawSniperEvent, drawRandomEffectGround, drawRandomEffectAir, updateCamera, drawVictoryCutsceneOverlay, drawSharedBlackHoleGround, drawSharedBlackHoleAir, drawSharedRiftGround, drawSharedRiftAir, drawSharedFloweyPetals, drawSharedJudgementCutGround, drawSharedJudgementCutAir, drawSharedGlitchCells, drawSharedVirusWorm, drawSharedMidasCells, drawSharedShadowClone, drawSharedSniper, drawSharedHomelanderShockwaves });
})(window.SnakeApp);

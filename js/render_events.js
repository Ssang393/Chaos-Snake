((App) => {
  'use strict';
  const { C, DOM, S, U, Fn, Bake } = App;
  const { CANVAS_W, CANVAS_H, ctx, GREEN_BOARD, PURPLE_BOARD, FROZEN_BOARD, BASE_CELL, APPLE_TYPES, GRAY_APPLE_TYPE, SPRITES, BOSS_XMAX, FINAL_XMIN, FINAL_XMAX, FINAL_YMIN, FINAL_YMAX } = C;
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

    for (let i = points.length - 1; i > 0; i--) {
      const p1 = points[i];
      const p2 = points[i - 1];
      if (Math.hypot(p1.x - p2.x, p1.y - p2.y) > S.cellSize * 2.5) continue;
      const ratio = 1 - i / (points.length + 2);
      const width = baseWidth * (0.62 + 0.38 * ratio);

      if (skin && skin.outline && !hasPhantomBuff && !hasSpeedBuff) {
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

    if (S.state === 'cutscene' && S.cutscene) {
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
    }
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

  Object.assign(Fn, { drawMinesweeperBoard, drawBoard, drawSingleApple, drawApples, drawSnake, drawEffects, drawRoadRollerBody, drawTimeStopOverlayAndKnives, getCameraTransform, drawDisasterGround, drawDisasterAir, drawGreenCataclysmGround, drawGreenCataclysmAir, drawPortalsAndOrbs, drawBoneSegment, drawSansEvent, drawMinosEvent, drawEyeEvent, drawTwinsEvent, drawDeathNote, drawTetrisAndPaint, drawRandomEffectGround, drawRandomEffectAir, updateCamera });
})(window.SnakeApp);

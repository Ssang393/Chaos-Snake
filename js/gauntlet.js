((App) => {
  'use strict';
  const { C, DOM, S, U, Fn, Bake } = App;
  const { ctx, CANVAS_H, CANVAS_W, SPRITES } = C;
  const { eventTimerBadge } = DOM;
  const { getDifficulty, clamp, pointToSegmentDist, setShadow, lerp, getGameNow } = U;

  const starSpriteCache = { normal: null, crimson: null };

  function startRedGauntlet(now) {
    if (Fn.markEventSeen) Fn.markEventSeen('s2_p1');
    const diff = getDifficulty();
    S.shakeIntensity = Math.max(S.shakeIntensity, 12);
    S.redGauntlet = {
      startTime: now,
      duration: 30000,
      phase: 1, // 1: молнии (0..10с), 2: огонь+метеоры (10..20с), 3: крутилка+мины (20..30с)
      // Фаза 1: красивый последовательный паттерн молний
      patternStep: 0,
      nextPatternAt: now + 250,
      lightningWaves: [], // { cells, startTime, warnMs, struck, bolts }
      // Фаза 2: огненные линии + метеоры
      stripPhase: 'init',
      stripPhaseAt: 0,
      activeStrips: [],
      meteors: [],
      hotZones: [],
      nextMeteorAt: 0,
      // Фаза 3: крутилка + мины Сапёра
      spinnerInit: false,
      spinnerAngle: 0,
      spinnerBeams: S.settings.difficulty === 'hell' || S.settings.difficulty === 'pain' ? 4 : S.settings.difficulty === 'hard' ? 3 : 2,
      spinnerWarnMs: Math.max(550, Math.round(950 / Math.sqrt(diff.attackSpeedMult))),
      spinnerStart: 0,
      mines: new Set(),
      mineNumbers: new Map(),
      mineExplosions: [],
    };
    Fn.showEventToast('Начало испытания(30с)!', 'Фаза 1: Узор из молний!', '#00e5ff');
  }

  function updateRedGauntlet(now, dt) {
    if (S.redEntryBolt && now >= S.redEntryBolt.until) {
      S.redEntryBolt = null;
    }
    if (!S.redGauntlet || S.state !== 'playing') return;

    const elapsed = now - S.redGauntlet.startTime;
    if (elapsed >= S.redGauntlet.duration) {
      if (Fn.recordStageClear) Fn.recordStageClear('s2_p1', 'Арена 2 · Этап 1');
      if (Fn.grantEddi) Fn.grantEddi(650);
      S.redGauntlet = null;
      // Сразу после 1-й фазы бьёт молния в центр и появляется радужное яблоко для 2-й фазы!
      const rcx = 55;
      const rcy = 15;
      const rpx = (rcx + 0.5) * S.cellSize;
      const rpy = (rcy + 0.5) * S.cellSize;
      Fn.tryDropIngredient('sapper_powder', rpx - 24, rpy, 0.20);
      Fn.tryDropIngredient('meteor_shard', rpx + 24, rpy, 0.20);
      Fn.tryDropIngredient('ash', rpx, rpy + 20, 0.20);
      S.redEntryBolt = {
        points: Fn.generateLightningBolt(rpx + (Math.random() - 0.5) * 60, -20, rpx, rpy),
        startTime: now,
        until: now + 520,
      };
      S.rainbowApple = { x: rcx, y: rcy, spawnedAt: now, stage: 2 };
      S.flashColor = '#ffffff';
      S.flashAlpha = 0.4;
      S.shakeIntensity = Math.max(S.shakeIntensity, 10);
      Fn.spawnParticles(rpx, rpy, '#00e5ff', 20, 200, 4);
      Fn.spawnRing(rpx, rpy, '#ffd60a', 42);
      window.SnakeAudio.playStormStrike();
      Fn.showEventToast('Фаза 2 готова!', 'Коснись радужного яблока в центре красной арены!', '#ffd60a');
      return;
    }

    const diff = getDifficulty();
    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;
    const sx0 = 38;
    const sx1 = 71;
    const centerX = 55;
    const centerY = 15;

    // Показываем оставшееся время 30-сек испытания рядом с таймером выживания
    const remG = Math.max(0, (S.redGauntlet.duration - elapsed) / 1000).toFixed(1);
    if (S.surviveTimer) {
      const remS = Math.max(0, S.surviveTimer.duration - (now - S.surviveTimer.startTime));
      const sec = Math.ceil(remS / 1000);
      eventTimerBadge.textContent = `⏱️ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} | ⚡ ${remG}с`;
    }

    // --- ФАЗА 1 (0–10с): Красивый последовательный паттерн молний + лёгкая тряска ---
    if (elapsed < 10000) {
      if (Math.random() < 0.2) S.shakeIntensity = Math.max(S.shakeIntensity, 2.5);
      const stepMs = Math.max(280, Math.round(620 / diff.attackSpeedMult));
      const warnMs = Math.max(400, Math.round(800 / diff.attackSpeedMult));

      if (now >= S.redGauntlet.nextPatternAt && elapsed < 9000) {
        S.redGauntlet.nextPatternAt = now + stepMs;
        const patStep = S.redGauntlet.patternStep++;
        const cells = [];

        if (patStep % 10 < 5) {
          // Расходящиеся ромбы-кольца от центра арены
          const radius = 2 + (patStep % 5) * 3;
          for (let y = 0; y < S.rows; y++) {
            for (let x = sx0; x <= sx1; x++) {
              const dist = Math.abs(x - centerX) + Math.abs(y - centerY);
              if (dist === radius) {
                cells.push({ x, y });
              }
            }
          }
        } else {
          // Перекрёстная X-волна от углов
          const offset = (patStep % 5) * 3;
          for (let i = -14; i <= 14; i++) {
            const x1 = centerX + i;
            const y1 = centerY + i + (offset - 6);
            const x2 = centerX + i;
            const y2 = centerY - i - (offset - 6);
            if (x1 >= sx0 && x1 <= sx1 && y1 >= 0 && y1 < S.rows) cells.push({ x: x1, y: y1 });
            if (x2 >= sx0 && x2 <= sx1 && y2 >= 0 && y2 < S.rows) cells.push({ x: x2, y: y2 });
          }
        }

        if (cells.length > 0) {
          S.redGauntlet.lightningWaves.push({
            cells,
            startTime: now,
            warnMs,
            struck: false,
            bolts: [],
          });
          window.SnakeAudio.playTimerTick(true);
        }
      }
    }

    // Обновление активных волн молний (догоняют и в начале 2-й фазы)
    S.redGauntlet.lightningWaves.forEach((w) => {
      const wEl = now - w.startTime;
      if (!w.struck && wEl >= w.warnMs) {
        w.struck = true;
        S.shakeIntensity = Math.max(S.shakeIntensity, 7);
        window.SnakeAudio.playStormStrike();
        // Рисуем молнии к репрезентативным точкам узора (меньше сегментов на телефонах)
        const maxBolts = S.isTouchPerfMode ? 5 : 8;
        const stride = Math.max(1, Math.floor(w.cells.length / maxBolts));
        w.bolts = [];
        for (let i = 0; i < w.cells.length; i += stride) {
          const c = w.cells[i];
          const tx = (c.x + 0.5) * S.cellSize;
          const ty = (c.y + 0.5) * S.cellSize;
          w.bolts.push(Fn.generateLightningBolt(tx + (Math.random() - 0.5) * 60, -10, tx, ty));
          Fn.spawnParticles(tx, ty, '#00e5ff', S.isTouchPerfMode ? 3 : 5, 130, 2.5);
        }
      }
      if (w.struck) {
        if (w.cells.some((c) => c.x === head.x && c.y === head.y)) {
          Fn.damagePlayer(now);
          if (!S.redGauntlet || S.state !== 'playing') return;
        }
      }
    });
    S.redGauntlet.lightningWaves = S.redGauntlet.lightningWaves.filter(
      (w) => now - w.startTime < w.warnMs + 300
    );

    // --- ФАЗА 2 (10–20с): Одновременные огненные линии + бомбардировка метеоритами ---
    if (elapsed >= 10000 && elapsed < 20000) {
      if (S.redGauntlet.phase === 1) {
        S.redGauntlet.phase = 2;
        S.redGauntlet.stripPhase = 'init';
        S.redGauntlet.nextMeteorAt = now + 200;
        Fn.showEventToast('Фаза 2', 'Уворачивайся от полос и падающих метеоров!', '#ff9500');
      }

      // Огненные линии по SURVIVE
      if (S.redGauntlet.stripPhase === 'init' && elapsed < 18500) {
        const count = clamp(Math.round(2 * diff.countMult), 1, 5);
        S.redGauntlet.activeStrips = [];
        for (let i = 0; i < count; i++) {
          const axis = i % 2 === 0 ? 'row' : 'col';
          let index;
          if (i === 0 && ['hard', 'pain', 'hell'].includes(S.settings.difficulty)) {
            index = axis === 'row' ? head.y : clamp(head.x, sx0, sx1);
          } else {
            index =
              axis === 'row'
                ? Math.floor(Math.random() * S.rows)
                : sx0 + Math.floor(Math.random() * (sx1 - sx0 + 1));
          }
          S.redGauntlet.activeStrips.push({ axis, index });
        }
        S.redGauntlet.stripPhase = 'warn';
        S.redGauntlet.stripPhaseAt = now;
        window.SnakeAudio.playSpikeWarn();
      } else if (
        S.redGauntlet.stripPhase === 'warn' &&
        now - S.redGauntlet.stripPhaseAt >= Math.max(360, Math.round(800 / diff.attackSpeedMult))
      ) {
        S.redGauntlet.stripPhase = 'burn';
        S.redGauntlet.stripPhaseAt = now;
        S.shakeIntensity = Math.max(S.shakeIntensity, 6);
        window.SnakeAudio.playFireStrip();
      } else if (S.redGauntlet.stripPhase === 'burn') {
        const hitStrip = S.redGauntlet.activeStrips.some(
          (st) =>
            (st.axis === 'row' && head.y === st.index) ||
            (st.axis === 'col' && head.x === st.index)
        );
        if (hitStrip && !U.isFireResistActive()) {
          Fn.damagePlayer(now);
          if (!S.redGauntlet || S.state !== 'playing') return;
        }
        if (now - S.redGauntlet.stripPhaseAt >= Math.max(520, Math.round(950 / Math.sqrt(diff.attackSpeedMult)))) {
          S.redGauntlet.stripPhase = 'init';
          S.redGauntlet.activeStrips = [];
        }
      }

      // Метеоритная бомбардировка по SURVIVE
      if (now >= S.redGauntlet.nextMeteorAt && elapsed < 18800) {
        const mCount = S.settings.difficulty === 'hell' ? 2 : 1;
        for (let i = 0; i < mCount; i++) {
          const tx = sx0 + 1 + Math.floor(Math.random() * (sx1 - sx0 - 1));
          const ty = 1 + Math.floor(Math.random() * (S.rows - 2));
          S.redGauntlet.meteors.push({
            tx,
            ty,
            startTime: now,
            fallDuration: Math.max(420, Math.round(820 / diff.attackSpeedMult)),
            impacted: false,
          });
        }
        S.redGauntlet.nextMeteorAt = now + Math.max(320, Math.round(820 / diff.attackSpeedMult));
        window.SnakeAudio.playMeteorFall();
      }
    } else if (S.redGauntlet.phase === 2 && elapsed >= 20000) {
      S.redGauntlet.activeStrips = [];
    }

    // Обновление метеоритов и горячих зон Фазы 2
    S.redGauntlet.meteors.forEach((m) => {
      if (m.impacted) return;
      if (now - m.startTime >= m.fallDuration) {
        m.impacted = true;
        const px = (m.tx + 0.5) * S.cellSize;
        const py = (m.ty + 0.5) * S.cellSize;
        Fn.spawnParticles(px, py, '#ff3b30', 14, 170, 3.5);
        Fn.spawnRing(px, py, '#ff9500', 38);
        S.shakeIntensity = Math.max(S.shakeIntensity, 7);
        window.SnakeAudio.playMeteorImpact();
        if (Math.abs(head.x - m.tx) <= 1 && Math.abs(head.y - m.ty) <= 1) {
          Fn.damagePlayer(now);
          if (!S.redGauntlet || S.state !== 'playing') return;
        }
        S.redGauntlet.hotZones.push({ x: m.tx, y: m.ty, until: now + 1500 });
      }
    });
    S.redGauntlet.hotZones = S.redGauntlet.hotZones.filter((z) => z.until > now);
    if (S.redGauntlet.hotZones.some((z) => z.x === head.x && z.y === head.y)) {
      Fn.damagePlayer(now);
      if (!S.redGauntlet || S.state !== 'playing') return;
    }

    // --- ФАЗА 3 (20–30с): Одновременная Крутилка + Мины из Сапёра ---
    if (elapsed >= 20000) {
      if (S.redGauntlet.phase !== 3) {
        S.redGauntlet.phase = 3;
        S.redGauntlet.spinnerInit = true;
        S.redGauntlet.spinnerStart = now;
        S.redGauntlet.spinnerAngle = Math.random() * Math.PI * 2;
        // Генерируем мины по удалению от центра крутилки: чем дальше от центра, тем плотнее!
        const mineCount = clamp(Math.round(24 * diff.countMult), 10, 48);
        let attempts = 0;
        while (S.redGauntlet.mines.size < mineCount && attempts < mineCount * 16) {
          attempts++;
          const mx = sx0 + Math.floor(Math.random() * (sx1 - sx0 + 1));
          const my = Math.floor(Math.random() * S.rows);
          if (Math.abs(mx - head.x) <= 2 && Math.abs(my - head.y) <= 2) continue;
          const distFromCenter = Math.hypot(mx - centerX, my - centerY);
          if (distFromCenter <= 3.5) continue;
          const radialChance = Math.pow(clamp((distFromCenter - 3.5) / 14, 0, 1), 1.75);
          if (Math.random() > radialChance) continue;
          S.redGauntlet.mines.add(`${mx},${my}`);
        }
        // Считаем цифры Сапёра вокруг мин
        for (let y = 0; y < S.rows; y++) {
          for (let x = sx0; x <= sx1; x++) {
            if (S.redGauntlet.mines.has(`${x},${y}`)) continue;
            let n = 0;
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue;
                if (S.redGauntlet.mines.has(`${x + dx},${y + dy}`)) n++;
              }
            }
            if (n > 0) S.redGauntlet.mineNumbers.set(`${x},${y}`, n);
          }
        }
        Fn.showEventToast('Фаза 3', 'Обходи лазер и не наступай на мины!', '#ff2a85');
      }

      // Крутилка в центре SURVIVE
      const spElapsed = now - S.redGauntlet.spinnerStart;
      if (spElapsed >= S.redGauntlet.spinnerWarnMs) {
        const rotSpd = 1.65 + (diff.attackSpeedMult - 1) * 0.75;
        S.redGauntlet.spinnerAngle += rotSpd * dt;
        const scx = (centerX + 0.5) * S.cellSize;
        const scy = (centerY + 0.5) * S.cellSize;
        for (let i = 0; i < S.redGauntlet.spinnerBeams; i++) {
          const ang = S.redGauntlet.spinnerAngle + (i * Math.PI * 2) / S.redGauntlet.spinnerBeams;
          const bx = scx + Math.cos(ang) * 420;
          const by = scy + Math.sin(ang) * 420;
          if (pointToSegmentDist(hx, hy, scx, scy, bx, by) < S.cellSize * 0.72) {
            Fn.damagePlayer(now);
            if (!S.redGauntlet || S.state !== 'playing') return;
          }
        }
      }

      // Наступание на мину Сапёра
      const headKey = `${head.x},${head.y}`;
      if (S.redGauntlet.mines.has(headKey)) {
        S.redGauntlet.mines.delete(headKey);
        const mxPx = (head.x + 0.5) * S.cellSize;
        const myPx = (head.y + 0.5) * S.cellSize;
        Fn.spawnParticles(mxPx, myPx, '#ff3b30', 22, 200, 4);
        Fn.spawnRing(mxPx, myPx, '#ff9500', S.cellSize * 2.2);
        S.shakeIntensity = Math.max(S.shakeIntensity, 10);
        window.SnakeAudio.playMineExplosion();
        Fn.damagePlayer(now);
        if (!S.redGauntlet || S.state !== 'playing') return;
      }
    }
  }

  function drawRedArenaGround(now) {
    // 1. Радужное яблоко в центре красной арены
    if (S.rainbowApple) {
      const cx = (S.rainbowApple.x + 0.5) * S.cellSize;
      const cy = (S.rainbowApple.y + 0.5) * S.cellSize;
      const hue = (now * 0.22) % 360;
      const r = S.cellSize * 0.48 + Math.sin(now * 0.008) * 1.4;
      ctx.save();
      ctx.fillStyle = `hsla(${hue}, 100%, 60%, 0.35)`;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.75, 0, Math.PI * 2);
      ctx.fill();

      const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.2, cx, cy, r);
      grad.addColorStop(0, `hsl(${(hue + 50) % 360}, 100%, 82%)`);
      grad.addColorStop(0.55, `hsl(${hue}, 100%, 55%)`);
      grad.addColorStop(1, `hsl(${(hue + 140) % 360}, 95%, 42%)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Черенок и листик
      ctx.strokeStyle = '#5c3c16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.8);
      ctx.lineTo(cx + 2, cy - r * 1.25);
      ctx.stroke();
      ctx.fillStyle = '#30d158';
      ctx.beginPath();
      ctx.ellipse(cx + 4, cy - r * 1.1, 4, 2.2, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (!S.redGauntlet) return;

    // Фаза 1: предупреждения и активные клетки молний (батчинг без лишних stroke!)
    const lWaves = S.redGauntlet.lightningWaves;
    if (lWaves.length > 0) {
      ctx.save();
      ctx.lineWidth = 1.6;
      const warnPulse = Math.abs(Math.sin(now * 0.025)) * 0.35;
      const cs = S.cellSize;
      lWaves.forEach((w) => {
        const dense = w.cells.length > 24;
        if (!w.struck) {
          const alpha = 0.25 + warnPulse;
          ctx.fillStyle = `rgba(15, 25, 55, ${alpha + 0.15})`;
          ctx.strokeStyle = `rgba(0, 229, 255, ${alpha + 0.2})`;
          ctx.beginPath();
          w.cells.forEach((c) => {
            const x0 = c.x * cs;
            const y0 = c.y * cs;
            ctx.rect(x0, y0, cs, cs);
          });
          ctx.fill();
          ctx.stroke();
          if (!dense) {
            ctx.beginPath();
            w.cells.forEach((c) => {
              const cx = (c.x + 0.5) * cs;
              const cy = (c.y + 0.5) * cs;
              ctx.moveTo(cx + cs * 0.32, cy);
              ctx.arc(cx, cy, cs * 0.32, 0, Math.PI * 2);
            });
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = 'rgba(0, 229, 255, 0.5)';
          ctx.beginPath();
          w.cells.forEach((c) => {
            ctx.rect(c.x * cs, c.y * cs, cs, cs);
          });
          ctx.fill();
        }
      });
      ctx.restore();
    }

    // Фаза 2: огненные полосы (такой же многослойный анимированный огонь, как в зелёном яблоке!)
    if (S.redGauntlet.activeStrips.length > 0) {
      const sx0Px = 38 * S.cellSize;
      const sWidthPx = 34 * S.cellSize;
      const isWarn = S.redGauntlet.stripPhase === 'warn';
      S.redGauntlet.activeStrips.forEach((st) => {
        if (isWarn) {
          const alpha = 0.28 + Math.abs(Math.sin(now * 0.025)) * 0.35;
          ctx.fillStyle = `rgba(255, 149, 0, ${alpha})`;
          if (st.axis === 'row') ctx.fillRect(sx0Px, st.index * S.cellSize, sWidthPx, S.cellSize);
          else ctx.fillRect(st.index * S.cellSize, 0, S.cellSize, CANVAS_H);
        } else {
          const count = st.axis === 'row' ? S.cols : S.rows;
          for (let i = 0; i < count; i++) {
            const cellX = st.axis === 'row' ? 38 + i : st.index;
            const cellY = st.axis === 'row' ? st.index : i;
            const cx = (cellX + 0.5) * S.cellSize;
            const cy = (cellY + 0.5) * S.cellSize;
            const flicker = Math.sin(now * 0.03 + i * 1.7) * 3;

            ctx.fillStyle = 'rgba(255, 59, 48, 0.75)';
            ctx.fillRect(cx - S.cellSize / 2, cy - S.cellSize / 2, S.cellSize, S.cellSize);

            ctx.fillStyle = '#ff9500';
            ctx.beginPath();
            ctx.arc(cx, cy + 2 - Math.abs(flicker), S.cellSize * 0.42, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffd60a';
            ctx.beginPath();
            ctx.arc(cx, cy + 3 - Math.abs(flicker) * 0.7, S.cellSize * 0.22, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
    }

    S.redGauntlet.hotZones.forEach((z) => {
      const fade = clamp((z.until - now) / 1500, 0.25, 1);
      ctx.fillStyle = `rgba(255, 214, 10, ${0.78 * fade})`;
      ctx.fillRect(z.x * S.cellSize + 1, z.y * S.cellSize + 1, S.cellSize - 2, S.cellSize - 2);
      ctx.strokeStyle = `rgba(255, 245, 160, ${0.9 * fade})`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(z.x * S.cellSize + 1.5, z.y * S.cellSize + 1.5, S.cellSize - 3, S.cellSize - 3);
    });

    // Фаза 3: мины и цифры Сапёра (точный спрайт бомбы Сапёра!)
    if (S.redGauntlet.phase === 3) {
      ctx.save();
      ctx.font = 'bold 11px "Chakra Petch", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      S.redGauntlet.mineNumbers.forEach((num, key) => {
        if (S.redGauntlet.mines.has(key)) return;
        const [x, y] = key.split(',').map(Number);
        ctx.fillStyle = num === 1 ? '#64d2ff' : num === 2 ? '#30d158' : '#ffd60a';
        ctx.fillText(String(num), (x + 0.5) * S.cellSize, (y + 0.5) * S.cellSize + 0.5);
      });
      const pulse = 1 + Math.sin(now * 0.015) * 0.12;
      const bombSp = Bake.getBombSprite(S.cellSize, 0.28, '#222222');
      const bw = bombSp.canvas.width * pulse;
      const bh = bombSp.canvas.height * pulse;
      S.redGauntlet.mines.forEach((key) => {
        const [x, y] = key.split(',').map(Number);
        const px = x * S.cellSize;
        const py = y * S.cellSize;
        const mx = px + S.cellSize * 0.5;
        const my = py + S.cellSize * 0.5;

        ctx.fillStyle = 'rgba(255, 59, 48, 0.28)';
        ctx.fillRect(px + 1, py + 1, S.cellSize - 2, S.cellSize - 2);

        ctx.drawImage(bombSp.canvas, mx - bw / 2, my - bh / 2, bw, bh);

        ctx.fillStyle = '#ff9500';
        ctx.beginPath();
        ctx.arc(mx + S.cellSize * 0.16, my - S.cellSize * 0.2, S.cellSize * 0.1, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }
  }

  function drawRedArenaAir(now) {
    // Входная молния в центр SURVIVE
    if (S.redEntryBolt && S.redEntryBolt.points.length >= 2) {
      const alpha = clamp(1 - (now - S.redEntryBolt.startTime) / 520, 0, 1);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(0, 229, 255, ${alpha})`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      S.redEntryBolt.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    if (!S.redGauntlet) return;

    // Фаза 1: молнии (3-проходное свечение без тяжёлого shadowBlur — 60 FPS на телефонах!)
    drawSharedLightningAir(S.redGauntlet.lightningWaves, now, 300);

    // Фаза 2: падающие метеоры (точный дизайн как в фиолетовом бедствии)
    S.redGauntlet.meteors.forEach((m) => {
      if (m.impacted) return;
      const t = clamp((now - m.startTime) / m.fallDuration, 0, 1);
      const tx = (m.tx + 0.5) * S.cellSize;
      const ty = (m.ty + 0.5) * S.cellSize;
      const mx = lerp(tx + 120, tx, t * t);
      const my = lerp(-60, ty, t * t);

      ctx.save();
      ctx.strokeStyle = `rgba(255, 59, 48, ${0.4 + t * 0.5})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, ty, S.cellSize * (1.1 - t * 0.55), 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 149, 0, 0.7)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mx + 22, my - 36);
      ctx.lineTo(mx, my);
      ctx.stroke();

      if (S.settings.glowEffects) {
        const mg = Bake.getGlowDisc('#ff9500', 18);
        ctx.drawImage(mg.canvas, mx - mg.cx, my - mg.cy);
      }
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd60a';
      ctx.beginPath();
      ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Фаза 3: Крутилка в центре SURVIVE
    if (S.redGauntlet.phase === 3) {
      const scx = 55.5 * S.cellSize;
      const scy = 15.5 * S.cellSize;
      const isWarn = now - S.redGauntlet.spinnerStart < S.redGauntlet.spinnerWarnMs;
      ctx.save();
      for (let i = 0; i < S.redGauntlet.spinnerBeams; i++) {
        const ang = S.redGauntlet.spinnerAngle + (i * Math.PI * 2) / S.redGauntlet.spinnerBeams;
        const bx = scx + Math.cos(ang) * 420;
        const by = scy + Math.sin(ang) * 420;
        if (isWarn) {
          ctx.strokeStyle = 'rgba(255, 42, 133, 0.5)';
          ctx.lineWidth = 3;
          ctx.setLineDash([7, 5]);
        } else {
          ctx.setLineDash([]);
          ctx.strokeStyle = '#ff2a85';
          ctx.lineWidth = S.cellSize * 0.7;
          ctx.shadowColor = '#ff2a85';
          setShadow(14);
        }
        ctx.beginPath();
        ctx.moveTo(scx, scy);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(scx, scy, S.cellSize * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function startRedGauntlet2(now) {
    if (Fn.markEventSeen) Fn.markEventSeen('s2_p2');
    const diff = getDifficulty();
    const rollerCountMap = { ultra_easy: 2, easy: 2, normal: 3, hard: 5, pain: 5, hell: 6 };
    const rollerTotal = rollerCountMap[S.settings.difficulty] || 3;
    const ricochetMap = { ultra_easy: 3, easy: 3, normal: 4, hard: 5, pain: 6, hell: 7 };

    S.redGauntlet2 = {
      startTime: now,
      duration: 30000,
      subphase: 'rollers', // 'rollers' -> 'edge_blasters' -> 'circle_blasters' -> 'bones_ricochet'
      subphaseStart: now,
      // 1. Бетоноукладчики (3–6)
      rollerTotal,
      rollersSpawned: 0,
      nextRollerAt: now + 250,
      rollers: [],
      // 2. Краевые бластеры -> Круговой залп бластеров (как у Санса)
      edgeBlastersSpawned: 0,
      edgeBlastersTotal: clamp(Math.round(5 * Math.sqrt(diff.countMult)), 4, 8),
      nextEdgeBlasterAt: 0,
      blasters: [],
      circleSlots: [],
      circleFireIdx: 0,
      circleInterval: 390,
      nextCircleFireAt: 0,
      // 3. Финал: кости + 3–7 рикошетов
      ricochetCount: ricochetMap[S.settings.difficulty] || 4,
      ricochets: [],
      boneWaves: [],
      nextBoneAt: 0,
    };
    Fn.showEventToast('ФАЗА 2 (30с)!', 'Уклоняйся от бетоноукладчиков!', '#ffd60a');
  }

  function spawnStage2BlasterAt(sx, sy, tx, ty, chargeMs, now) {
    if (!S.redGauntlet2) return;
    let aimX = tx;
    let aimY = ty;
    const isHidden = Boolean(Fn.isTargetHidden ? Fn.isTargetHidden(getGameNow()) : (Fn.isInvisActive && Fn.isInvisActive(getGameNow())));
    if (isHidden) {
      const xMin = 38 * S.cellSize;
      aimX = xMin + 40 + Math.random() * (CANVAS_W - 80);
      aimY = 40 + Math.random() * (CANVAS_H - 80);
    }
    S.redGauntlet2.blasters.push({
      x: sx,
      y: sy,
      angle: Math.atan2(aimY - sy, aimX - sx),
      spawnedAt: now,
      chargeDuration: chargeMs,
      beamDuration: 340,
      fired: false,
    });
    window.SnakeAudio.playGasterCharge();
  }

  function updateRedGauntlet2(now, dt) {
    if (!S.redGauntlet2 || S.state !== 'playing') return;
    const g2 = S.redGauntlet2;
    const elapsed = now - g2.startTime;

    if (elapsed >= g2.duration) {
      if (Fn.recordStageClear) Fn.recordStageClear('s2_p2', 'Арена 2 · Этап 2');
      if (Fn.grantEddi) Fn.grantEddi(850);
      S.redGauntlet2 = null;
      // Спавним радужное яблоко для 3-й фазы выживания!
      const rcx = 55;
      const rcy = 15;
      const rpx = (rcx + 0.5) * S.cellSize;
      const rpy = (rcy + 0.5) * S.cellSize;
      Fn.tryDropIngredient('ash', rpx, rpy, 0.18);
      S.redEntryBolt = {
        points: Fn.generateLightningBolt(rpx + (Math.random() - 0.5) * 60, -20, rpx, rpy),
        startTime: now,
        until: now + 520,
      };
      S.rainbowApple = { x: rcx, y: rcy, spawnedAt: now, stage: 3 };
      S.flashColor = '#ffffff';
      S.flashAlpha = 0.4;
      S.shakeIntensity = Math.max(S.shakeIntensity, 10);
      Fn.spawnParticles(rpx, rpy, '#00e5ff', 20, 200, 4);
      Fn.spawnRing(rpx, rpy, '#ffd60a', 42);
      window.SnakeAudio.playStormStrike();
      Fn.showEventToast('Фаза 3 готова!', 'Коснись радужного яблока в центре красной арены!', '#ffd60a');
      return;
    }

    const diff = getDifficulty();
    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;
    const xMin = 38 * S.cellSize;
    const xMax = 72 * S.cellSize;
    const yMin = 0;
    const yMax = CANVAS_H;
    const scx = 55.5 * S.cellSize;
    const scy = 15 * S.cellSize;

    // Обновляем HUD таймер
    const remG = Math.max(0, (g2.duration - elapsed) / 1000).toFixed(1);
    if (S.surviveTimer) {
      const remS = Math.max(0, S.surviveTimer.duration - (now - S.surviveTimer.startTime));
      const sec = Math.ceil(remS / 1000);
      eventTimerBadge.textContent = `⏱️ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} | 💀 ${remG}с`;
    }

    // 1. БЕТОНОУКЛАДЧИКИ (на нормале и ниже — меньше, медленнее, с большим предупреждением и меньшим числом отскоков)
    if (g2.subphase === 'rollers') {
      const dk = S.settings.difficulty;
      const rollerGapMap = { ultra_easy: 920, easy: 820, normal: 720 };
      const rollerWarnMap = { ultra_easy: 1150, easy: 1050, normal: 950 };
      const rollerBounceMap = { ultra_easy: 1, easy: 1, normal: 2 };
      const rollerSpdBaseMap = { ultra_easy: 295, easy: 325, normal: 360 };
      if (g2.rollersSpawned < g2.rollerTotal && now >= g2.nextRollerAt) {
        g2.rollersSpawned++;
        g2.nextRollerAt = now + (rollerGapMap[dk] || 520);
        const side = Math.floor(Math.random() * 4);
        let sx, sy;
        if (side === 0) {
          sx = xMin + 30 + Math.random() * (CANVAS_W - 60);
          sy = 26;
        } else if (side === 1) {
          sx = xMax - 26;
          sy = 30 + Math.random() * (CANVAS_H - 60);
        } else if (side === 2) {
          sx = xMin + 30 + Math.random() * (CANVAS_W - 60);
          sy = CANVAS_H - 26;
        } else {
          sx = xMin + 26;
          sy = 30 + Math.random() * (CANVAS_H - 60);
        }
        const rAim = Fn.getAimTargetPx ? Fn.getAimTargetPx(hx, hy, 'random', { xMin: xMin + 30, xMax: xMax - 30, yMin: 30, yMax: CANVAS_H - 30 }) : { x: hx, y: hy };
        const angle = Math.atan2(rAim.y - sy, rAim.x - sx) + (Math.random() - 0.5) * 0.25;
        const spd = (rollerSpdBaseMap[dk] || 470) * Math.sqrt(diff.attackSpeedMult);
        g2.rollers.push({
          x: sx,
          y: sy,
          angle,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          spawnedAt: now,
          warnMs: rollerWarnMap[dk] || 750,
          bouncesLeft: rollerBounceMap[dk] !== undefined ? rollerBounceMap[dk] : 3,
          active: true,
        });
        window.SnakeAudio.playKnifeSpawn();
      }

      let anyRollerActive = false;
      g2.rollers.forEach((r) => {
        if (!r.active) return;
        anyRollerActive = true;
        if (now - r.spawnedAt < r.warnMs) return;

        r.x += r.vx * dt;
        r.y += r.vy * dt;

        if (r.bouncesLeft > 0) {
          const pad = 26;
          let bounced = false;
          if (r.x <= xMin + pad && r.vx < 0) {
            r.x = xMin + pad;
            r.vx = -r.vx;
            bounced = true;
          } else if (r.x >= xMax - pad && r.vx > 0) {
            r.x = xMax - pad;
            r.vx = -r.vx;
            bounced = true;
          }
          if (r.y <= yMin + pad && r.vy < 0) {
            r.y = yMin + pad;
            r.vy = -r.vy;
            bounced = true;
          } else if (r.y >= yMax - pad && r.vy > 0) {
            r.y = yMax - pad;
            r.vy = -r.vy;
            bounced = true;
          }
          if (bounced) {
            r.bouncesLeft--;
            r.angle = Math.atan2(r.vy, r.vx);
            Fn.spawnParticles(r.x, r.y, '#ffd60a', 10, 140, 3);
            S.shakeIntensity = Math.max(S.shakeIntensity, 6);
            window.SnakeAudio.playSpikeHit();
          }
        }

        if (Math.hypot(r.x - hx, r.y - hy) < S.cellSize * 1.45) {
          r.active = false;
          Fn.spawnParticles(r.x, r.y, '#ffd60a', 22, 180, 4);
          Fn.damagePlayer(now, 2, { parryable: true });
          if (!S.redGauntlet2 || S.state !== 'playing') return;
        }

        if (r.x < xMin - 60 || r.x > xMax + 60 || r.y < -60 || r.y > CANVAS_H + 60) {
          r.active = false;
        }
      });

      if (g2.rollersSpawned >= g2.rollerTotal && !anyRollerActive) {
        g2.subphase = 'edge_blasters';
        g2.subphaseStart = now;
        g2.nextEdgeBlasterAt = now + 150;
        Fn.showEventToast('Гастер бласты!', 'Уклоняйся от выстрелов с краёв арены!', '#00c7ff');
      }
    }

    // 2A. КРАЕВЫЕ ГАСТЕР-БЛАСТЕРЫ
    if (g2.subphase === 'edge_blasters') {
      if (g2.edgeBlastersSpawned < g2.edgeBlastersTotal && now >= g2.nextEdgeBlasterAt) {
        g2.edgeBlastersSpawned++;
        g2.nextEdgeBlasterAt = now + Math.max(280, Math.round(520 / diff.attackSpeedMult));
        const side = Math.floor(Math.random() * 4);
        let sx, sy;
        if (side === 0) {
          sx = xMin + 34 + Math.random() * (CANVAS_W - 68);
          sy = 34;
        } else if (side === 1) {
          sx = xMax - 34;
          sy = 34 + Math.random() * (CANVAS_H - 68);
        } else if (side === 2) {
          sx = xMin + 34 + Math.random() * (CANVAS_W - 68);
          sy = CANVAS_H - 34;
        } else {
          sx = xMin + 34;
          sy = 34 + Math.random() * (CANVAS_H - 68);
        }
        spawnStage2BlasterAt(
          sx,
          sy,
          hx + S.dir.x * S.cellSize,
          hy + S.dir.y * S.cellSize,
          Math.max(460, Math.round(760 / diff.attackSpeedMult)),
          now
        );
      }

      if (g2.edgeBlastersSpawned >= g2.edgeBlastersTotal && g2.blasters.length === 0) {
        g2.subphase = 'circle_blasters';
        g2.subphaseStart = now;
        g2.circleInterval = Math.max(150, Math.round(240 / Math.sqrt(diff.attackSpeedMult)));
        g2.nextCircleFireAt = now + 150;
        // Плотный наслоённый круг из 36 бластеров по самому краю видимой арены SURVIVE
        const slots = 36;
        g2.circleSlots = [];
        for (let i = 0; i < slots; i++) {
          const ang = (i * Math.PI * 2) / slots;
          const bx = scx + Math.cos(ang) * 284;
          const by = scy + Math.sin(ang) * 246;
          g2.circleSlots.push({ x: bx, y: by, angle: ang + Math.PI, readyAt: now });
        }
        Fn.showEventToast('Крутилка из бластеров!', 'THE WORLD REVOLVING!', '#00e5ff');
      }
    }

    // 2B. КРУТИЛКА ИЗ ГАСТЕР-БЛАСТЕРОВ (выстрелившие пополняются новыми, скорость растёт!)
    if (g2.subphase === 'circle_blasters') {
      const cElapsed = now - g2.subphaseStart;
      if (cElapsed < 9500 && elapsed < 20000) {
        if (now >= g2.nextCircleFireAt && g2.circleSlots.length > 0) {
          const slotsLen = g2.circleSlots.length;
          const idx1 = g2.circleFireIdx % slotsLen;
          const slot = g2.circleSlots[idx1];
          g2.circleFireIdx++;
          const chargeMs = Math.max(300, Math.round(560 - cElapsed * 0.028));
          spawnStage2BlasterAt(slot.x, slot.y, scx, scy, chargeMs, now);
          slot.readyAt = now + chargeMs + 320;

          // На высоких сложностях во второй половине круга стреляет и противоположный бластер!
          if (cElapsed > 4000 && ['hard', 'pain', 'hell'].includes(S.settings.difficulty)) {
            const oppSlot = g2.circleSlots[(idx1 + Math.floor(slotsLen / 2)) % slotsLen];
            spawnStage2BlasterAt(oppSlot.x, oppSlot.y, scx, scy, chargeMs, now);
            oppSlot.readyAt = now + chargeMs + 320;
          }

          // Быстрое ускорение круга бластеров
          g2.circleInterval = Math.max(75, g2.circleInterval * 0.92);
          g2.nextCircleFireAt = now + g2.circleInterval;
        }
      } else {
        g2.subphase = 'bones_ricochet';
        g2.subphaseStart = now;
        g2.nextBoneAt = now + 200;
        // Спавним 3–7 рикошетящих снарядов!
        for (let i = 0; i < g2.ricochetCount; i++) {
          const ang = (i * Math.PI * 2) / g2.ricochetCount + 0.4;
          const bSpd = 340 + (diff.attackSpeedMult - 1) * 85;
          g2.ricochets.push({
            x: i % 2 === 0 ? xMin + 30 : xMax - 30,
            y: 40 + ((i * 80) % (CANVAS_H - 80)),
            vx: Math.cos(ang) * bSpd,
            vy: Math.sin(ang) * bSpd,
          });
        }
        Fn.showEventToast(
          '🦴💥 ФИНАЛ: КОСТИ И РИКОШЕТЫ!',
          `Уклоняйся от костей и ${g2.ricochetCount} рикошетов!`,
          '#bf5af2'
        );
      }
    }

    // Переход в финальную фазу по времени (~последние 10 сек), если предыдущие затянулись
    if (g2.subphase !== 'bones_ricochet' && elapsed >= 20000) {
      g2.subphase = 'bones_ricochet';
      g2.subphaseStart = now;
      g2.nextBoneAt = now + 200;
      for (let i = 0; i < g2.ricochetCount; i++) {
        const ang = (i * Math.PI * 2) / g2.ricochetCount + 0.4;
        const bSpd = 340 + (diff.attackSpeedMult - 1) * 85;
        g2.ricochets.push({
          x: i % 2 === 0 ? xMin + 30 : xMax - 30,
          y: 40 + ((i * 80) % (CANVAS_H - 80)),
          vx: Math.cos(ang) * bSpd,
          vy: Math.sin(ang) * bSpd,
        });
      }
      Fn.showEventToast(
        '🦴💥 ФИНАЛ: КОСТИ И РИКОШЕТЫ!',
        `Уклоняйся от костей и ${g2.ricochetCount} рикошетов!`,
        '#bf5af2'
      );
    }

    // Обновление всех активных Гастер-Бластеров 2-й фазы
    g2.blasters.forEach((b) => {
      const bEl = now - b.spawnedAt;
      if (bEl >= b.chargeDuration && bEl < b.chargeDuration + b.beamDuration) {
        if (!b.fired) {
          b.fired = true;
          S.shakeIntensity = Math.max(S.shakeIntensity, 7);
          window.SnakeAudio.playGasterBlast();
        }
        const bx2 = b.x + Math.cos(b.angle) * 900;
        const by2 = b.y + Math.sin(b.angle) * 900;
        if (pointToSegmentDist(hx, hy, b.x, b.y, bx2, by2) < S.cellSize * 0.88) {
          Fn.damagePlayer(now);
          if (!S.redGauntlet2 || S.state !== 'playing') return;
        }
      }
    });
    g2.blasters = g2.blasters.filter((b) => now - b.spawnedAt < b.chargeDuration + b.beamDuration + 160);

    // 3. ФИНАЛ: КОСТИ + 3–7 РИКОШЕТОВ
    if (g2.subphase === 'bones_ricochet') {
      const dk = S.settings.difficulty;
      const isSoftBone = dk === 'ultra_easy' || dk === 'easy' || dk === 'normal';
      if (now >= g2.nextBoneAt && elapsed < 27500) {
        const safeSizeMap = { ultra_easy: 9, easy: 8, normal: 7 };
        const warnMap = { ultra_easy: 1200, easy: 1050, normal: 900 };
        const sweepMap = { ultra_easy: 3500, easy: 3100, normal: 2750 };
        const gapMap = { ultra_easy: 4400, easy: 3900, normal: 3400 };
        const safeSize = safeSizeMap[dk] || 6;
        const safeX = 38 + 2 + Math.floor(Math.random() * (S.cols - safeSize - 4));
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
        g2.boneWaves.push({
          safeX,
          safeY,
          safeSize,
          walls,
          startTime: now,
          warnDuration: warnMap[dk] || 680,
          sweepDuration: sweepMap[dk] || 2200,
          soundPlayed: false,
        });
        g2.nextBoneAt = now + (gapMap[dk] || 2600);
        window.SnakeAudio.playSpikeWarn();
      }

      const boneHitHalf = S.cellSize * (isSoftBone ? 0.52 : 0.65);
      g2.boneWaves.forEach((w) => {
        const wEl = now - w.startTime;
        if (wEl >= w.warnDuration && wEl < w.warnDuration + w.sweepDuration) {
          if (!w.soundPlayed) {
            w.soundPlayed = true;
            window.SnakeAudio.playBoneWave();
          }
          const t = clamp((wEl - w.warnDuration) / w.sweepDuration, 0, 1);
          w.walls.forEach((wall) => {
            const sweepPos = wall.reverse ? 1 - t : t;
            if (wall.horizontalSweep) {
              const lx = xMin + sweepPos * CANVAS_W;
              const inGap = hy >= wall.gapStart * S.cellSize && hy <= (wall.gapEnd + 1) * S.cellSize;
              if (!inGap && Math.abs(hx - lx) < boneHitHalf) {
                Fn.damagePlayer(now);
                if (!S.redGauntlet2 || S.state !== 'playing') return;
              }
            } else {
              const ly = sweepPos * CANVAS_H;
              const inGap = hx >= wall.gapStart * S.cellSize && hx <= (wall.gapEnd + 1) * S.cellSize;
              if (!inGap && Math.abs(hy - ly) < boneHitHalf) {
                Fn.damagePlayer(now);
                if (!S.redGauntlet2 || S.state !== 'playing') return;
              }
            }
          });
        }
      });
      g2.boneWaves = g2.boneWaves.filter((w) => now - w.startTime < w.warnDuration + w.sweepDuration);

      // Обновление 3–7 рикошетов
      g2.ricochets.forEach((r) => {
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        const pad = 10;
        if (r.x <= xMin + pad && r.vx < 0) {
          r.x = xMin + pad;
          r.vx = -r.vx;
          Fn.spawnParticles(r.x, r.y, '#bf5af2', 5, 90, 2.5);
        } else if (r.x >= xMax - pad && r.vx > 0) {
          r.x = xMax - pad;
          r.vx = -r.vx;
          Fn.spawnParticles(r.x, r.y, '#bf5af2', 5, 90, 2.5);
        }
        if (r.y <= pad && r.vy < 0) {
          r.y = pad;
          r.vy = -r.vy;
          Fn.spawnParticles(r.x, r.y, '#bf5af2', 5, 90, 2.5);
        } else if (r.y >= CANVAS_H - pad && r.vy > 0) {
          r.y = CANVAS_H - pad;
          r.vy = -r.vy;
          Fn.spawnParticles(r.x, r.y, '#bf5af2', 5, 90, 2.5);
        }
        if (Math.hypot(hx - r.x, hy - r.y) < S.cellSize * 0.72) {
          Fn.damagePlayer(now, 1, { parryable: true });
          if (!S.redGauntlet2 || S.state !== 'playing') return;
        }
      });
    }
  }

  function drawRedArenaStage2(now) {
    if (!S.redGauntlet2) return;
    const g2 = S.redGauntlet2;
    const xMin = 38 * S.cellSize;

    // 1. Бетоноукладчики
    g2.rollers.forEach((r) => {
      if (!r.active) return;
      const elapsed = now - r.spawnedAt;
      if (elapsed < r.warnMs) {
        const pulse = 0.45 + Math.abs(Math.sin(now * 0.03)) * 0.5;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 214, 10, ${pulse})`;
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x + Math.cos(r.angle) * 650, r.y + Math.sin(r.angle) * 650);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.angle);
      Fn.drawRoadRollerBody(elapsed >= r.warnMs);
      ctx.restore();
    });

    // 2. Круг слотов-бластеров вокруг арены
    if (g2.subphase === 'circle_blasters') {
      g2.circleSlots.forEach((slot) => {
        if (now < slot.readyAt) return;
        ctx.save();
        ctx.translate(slot.x, slot.y);
        ctx.rotate(slot.angle - Math.PI / 2);
        if (SPRITES.gasterBlaster.complete && SPRITES.gasterBlaster.naturalWidth > 0) {
          ctx.globalAlpha = 0.72;
          ctx.drawImage(SPRITES.gasterBlaster, -20, -22, 40, 44);
        }
        ctx.restore();
      });
    }

    // Бластеры и лучи
    g2.blasters.forEach((b) => {
      const bEl = now - b.spawnedAt;
      const isCharging = bEl < b.chargeDuration;
      const isFiring = bEl >= b.chargeDuration && bEl < b.chargeDuration + b.beamDuration;
      if (isCharging) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 59, 48, ${0.35 + (bEl / b.chargeDuration) * 0.55})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x + Math.cos(b.angle) * 900, b.y + Math.sin(b.angle) * 900);
        ctx.stroke();
        ctx.restore();
      } else if (isFiring) {
        const beamAlpha = 1 - (bEl - b.chargeDuration) / b.beamDuration;
        ctx.save();
        ctx.strokeStyle = `rgba(0, 199, 255, ${beamAlpha})`;
        ctx.lineWidth = S.cellSize * 1.15;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x + Math.cos(b.angle) * 900, b.y + Math.sin(b.angle) * 900);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${beamAlpha})`;
        ctx.lineWidth = S.cellSize * 0.45;
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle - Math.PI / 2);
      if (SPRITES.gasterBlaster.complete && SPRITES.gasterBlaster.naturalWidth > 0) {
        ctx.drawImage(SPRITES.gasterBlaster, -22, -24, 44, 48);
      }
      ctx.restore();
    });

    // 3. Кости + 3–7 рикошетов
    if (g2.subphase === 'bones_ricochet') {
      g2.boneWaves.forEach((w) => {
        const wEl = now - w.startTime;
        const isWarn = wEl < w.warnDuration;
        const t = isWarn ? 0 : clamp((wEl - w.warnDuration) / w.sweepDuration, 0, 1);
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 199, 255, 0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(w.safeX * S.cellSize, w.safeY * S.cellSize, w.safeSize * S.cellSize, w.safeSize * S.cellSize);
        ctx.restore();
        w.walls.forEach((wall) => {
          const sweepPos = wall.reverse ? 1 - t : t;
          if (wall.horizontalSweep) {
            const lx = xMin + sweepPos * CANVAS_W;
            const g1 = wall.gapStart * S.cellSize;
            const g2y = (wall.gapEnd + 1) * S.cellSize;
            if (isWarn) {
              ctx.fillStyle = 'rgba(0, 199, 255, 0.45)';
              ctx.fillRect(lx - 2, 0, 4, g1);
              ctx.fillRect(lx - 2, g2y, 4, CANVAS_H - g2y);
            } else {
              if (g1 > 4) Fn.drawBoneSegment(lx, 0, lx, g1 - 4, false);
              if (g2y < CANVAS_H - 4) Fn.drawBoneSegment(lx, g2y + 4, lx, CANVAS_H, false);
            }
          } else {
            const ly = sweepPos * CANVAS_H;
            const g1 = (wall.gapStart - 38) * S.cellSize + xMin;
            const g2x = (wall.gapEnd - 38 + 1) * S.cellSize + xMin;
            if (isWarn) {
              ctx.fillStyle = 'rgba(0, 199, 255, 0.45)';
              ctx.fillRect(xMin, ly - 2, g1 - xMin, 4);
              ctx.fillRect(g2x, ly - 2, xMin + CANVAS_W - g2x, 4);
            } else {
              if (g1 > xMin + 4) Fn.drawBoneSegment(xMin, ly, g1 - 4, ly, true);
              if (g2x < xMin + CANVAS_W - 4) Fn.drawBoneSegment(g2x + 4, ly, xMin + CANVAS_W, ly, true);
            }
          }
        });
      });

      // Рикошеты (точный дизайн как в случайном эффекте Пинбол со шлейфом!)
      g2.ricochets.forEach((r) => {
        if (!r.trail) r.trail = [];
        r.trail.push({ x: r.x, y: r.y, until: now + 220 });
        r.trail = r.trail.filter((tr) => tr.until > now);
        r.trail.forEach((tr) => {
          const alpha = clamp((tr.until - now) / 220, 0, 1) * 0.45;
          ctx.fillStyle = `rgba(191, 90, 242, ${alpha})`;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, 6 * (alpha + 0.3), 0, Math.PI * 2);
          ctx.fill();
        });

        if (S.settings.glowEffects) {
          const glow = Bake.getGlowDisc('#bf5af2', 24);
          ctx.drawImage(glow.canvas, r.x - glow.cx, r.y - glow.cy);
        }
        ctx.fillStyle = '#bf5af2';
        ctx.beginPath();
        ctx.arc(r.x, r.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(r.x, r.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  function startRedGauntlet3(now) {
    if (Fn.markEventSeen) Fn.markEventSeen('s2_p3');
    const diff = getDifficulty();
    const reactorTimeMap = {
      ultra_easy: 7500,
      easy: 6800,
      normal: 6000,
      hard: 5400,
      pain: 4900,
      hell: 4400,
    };
    const orbitalGapMap = {
      ultra_easy: 4400,
      easy: 3900,
      normal: 3300,
      hard: 2900,
      pain: 2500,
      hell: 2200,
    };

    S.redGauntlet3 = {
      startTime: now,
      duration: 30000,
      reactorDuration: reactorTimeMap[S.settings.difficulty] || 6000,
      activeReactor: null,
      nextReactorAt: now + 300,
      defusedCount: 0,
      reactorBlastUntil: 0,
      orbitalInterval: orbitalGapMap[S.settings.difficulty] || 3300,
      nextOrbitalAt: now + 1100,
      orbitals: [], // { tx, ty, startTime, warnMs, fired, fireUntil }
      fireStrips: [], // { axis, index, until }
      lightningWaves: [],
      meteors: [],
      hotZones: [],
      redRicochets: [],
    };
    Fn.showEventToast(
      '☢️🛰️ ФАЗА 3 (30с): РЕАКТОРЫ И ОРБИТАЛКА!',
      'Успевай гасить реакторы и уходи от орбитальных ударов!',
      '#30d158'
    );
  }

  function spawnStage3Reactor(now) {
    if (!S.redGauntlet3 || S.snake.length === 0) return;
    const head = S.snake[0];
    const sx0 = 39;
    const sx1 = 70;
    let best = { x: 55, y: 15 };
    for (let attempt = 0; attempt < 60; attempt++) {
      const rx = sx0 + Math.floor(Math.random() * (sx1 - sx0 + 1));
      const ry = 1 + Math.floor(Math.random() * (S.rows - 2));
      if (Math.hypot(rx - head.x, ry - head.y) < 5) continue;
      // Не ставим реактор внутрь активных огненных полос или орбитальной цели
      const inFire = S.redGauntlet3.fireStrips.some(
        (st) => (st.axis === 'row' && Math.abs(ry - st.index) <= 1) || (st.axis === 'col' && Math.abs(rx - st.index) <= 1)
      );
      const inOrbital = S.redGauntlet3.orbitals.some(
        (o) => Math.abs(rx - o.tx) <= 2 && Math.abs(ry - o.ty) <= 2
      );
      if (!inFire && !inOrbital) {
        best = { x: rx, y: ry };
        break;
      }
    }
    S.redGauntlet3.activeReactor = {
      x: best.x,
      y: best.y,
      spawnedAt: now,
      duration: S.redGauntlet3.reactorDuration,
    };
    const px = (best.x + 0.5) * S.cellSize;
    const py = (best.y + 0.5) * S.cellSize;
    Fn.spawnRing(px, py, '#30d158', 36);
    window.SnakeAudio.playSpikeWarn();
  }

  function updateRedGauntlet3(now, dt) {
    if (!S.redGauntlet3 || S.state !== 'playing') return;
    const g3 = S.redGauntlet3;
    const elapsed = now - g3.startTime;

    if (elapsed >= g3.duration) {
      if (Fn.recordStageClear) Fn.recordStageClear('s2_p3', 'Кнопки · Этап 3');
      if (Fn.grantEddi) Fn.grantEddi(1100);
      S.redGauntlet3 = null;
      // Спавним радужное яблоко для финальной 4-й фазы выживания!
      const rcx = 55;
      const rcy = 15;
      const rpx = (rcx + 0.5) * S.cellSize;
      const rpy = (rcy + 0.5) * S.cellSize;
      S.redEntryBolt = {
        points: Fn.generateLightningBolt(rpx + (Math.random() - 0.5) * 60, -20, rpx, rpy),
        startTime: now,
        until: now + 520,
      };
      S.rainbowApple = { x: rcx, y: rcy, spawnedAt: now, stage: 4 };
      S.flashColor = '#ffffff';
      S.flashAlpha = 0.4;
      S.shakeIntensity = Math.max(S.shakeIntensity, 10);
      Fn.spawnParticles(rpx, rpy, '#00e5ff', 20, 200, 4);
      Fn.spawnRing(rpx, rpy, '#ffd60a', 42);
      window.SnakeAudio.playStormStrike();
      Fn.showEventToast('🌑 Финальная Фаза 4!', 'Коснись радужного яблока в центре!', '#bf5af2');
      return;
    }

    const diff = getDifficulty();
    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;

    if (S.surviveTimer) {
      const remS = Math.max(0, S.surviveTimer.duration - (now - S.surviveTimer.startTime));
      const sec = Math.ceil(remS / 1000);
      const remG = Math.max(0, (g3.duration - elapsed) / 1000).toFixed(1);
      eventTimerBadge.textContent = `⏱️ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} | ☢️ ${remG}с`;
    }

    // 1. Поочерёдный спавн и проверка реакторов
    if (!g3.activeReactor && now >= g3.nextReactorAt && elapsed < g3.duration - 1800) {
      spawnStage3Reactor(now);
    }

    if (g3.activeReactor) {
      const r = g3.activeReactor;
      const rEl = now - r.spawnedAt;
      // Дефюз реактора при контакте (радиус 1 клетка для чёткого срабатывания)
      if (Math.abs(head.x - r.x) <= 1 && Math.abs(head.y - r.y) <= 1) {
        const px = (r.x + 0.5) * S.cellSize;
        const py = (r.y + 0.5) * S.cellSize;
        Fn.spawnParticles(px, py, '#30d158', 22, 190, 4);
        Fn.spawnRing(px, py, '#98f5ae', 46);
        window.SnakeAudio.playMinecraftApple();
        Fn.triggerHealAction('boss_hit', now);
        g3.defusedCount++;
        S.runReactorsDefused = (S.runReactorsDefused || 0) + 1;
        Fn.tryDropIngredient('detonator_fuse', px, py, 0.45);
        Fn.tryDropIngredient('metal_scrap', px + 16, py, 0.55);
        // (reactor_master removed — achievements reworked)
        g3.activeReactor = null;
        g3.nextReactorAt = now + 380;
      } else if (rEl >= r.duration) {
        // Реактор взорвался — сносит всю арену и -1 HP!
        g3.activeReactor = null;
        g3.nextReactorAt = now + 700;
        g3.reactorBlastUntil = now + 450;
        S.flashColor = '#ff3b30';
        S.flashAlpha = 0.65;
        S.shakeIntensity = 16;
        window.SnakeAudio.playMineExplosion();
        Fn.damagePlayer(now, 1);
        if (!S.redGauntlet3 || S.state !== 'playing') return;
      }
    }

    // 2. Орбитальная пушка по разным частям карты (не перекрывая доступ к активному реактору!)
    if (now >= g3.nextOrbitalAt && elapsed < g3.duration - 1600) {
      g3.nextOrbitalAt = now + g3.orbitalInterval;
      let tx = 42 + Math.floor(Math.random() * 26);
      let ty = 3 + Math.floor(Math.random() * (S.rows - 6));
      if (g3.activeReactor) {
        for (let a = 0; a < 25; a++) {
          const cx = 41 + Math.floor(Math.random() * 28);
          const cy = 2 + Math.floor(Math.random() * (S.rows - 4));
          if (Math.hypot(cx - g3.activeReactor.x, cy - g3.activeReactor.y) >= 4) {
            tx = cx;
            ty = cy;
            break;
          }
        }
      }
      g3.orbitals.push({
        tx,
        ty,
        startTime: now,
        warnMs: Math.max(580, Math.round(1050 / Math.sqrt(diff.attackSpeedMult))),
        fired: false,
        fireUntil: 0,
      });
      window.SnakeAudio.playLaserCharge();
    }

    g3.orbitals.forEach((o) => {
      const oEl = now - o.startTime;
      if (!o.fired && oEl >= o.warnMs) {
        o.fired = true;
        o.fireUntil = now + 460;
        const px = (o.tx + 0.5) * S.cellSize;
        const py = (o.ty + 0.5) * S.cellSize;
        S.impactFrameUntil = getGameNow() + 95;
        Fn.spawnParticles(px, py, '#ff9500', 26, 230, 4.5);
        Fn.spawnParticles(px, py, '#ff3b30', 18, 190, 4);
        Fn.spawnRing(px, py, '#ffd60a', S.cellSize * 3.5);
        S.shakeIntensity = Math.max(S.shakeIntensity, 13);
        window.SnakeAudio.playMeteorImpact();

        // Массивный взрыв (радиус 2.65 клетки)
        if (Math.hypot(hx - px, hy - py) <= S.cellSize * 2.65) {
          Fn.damagePlayer(now, 1);
          if (!S.redGauntlet3 || S.state !== 'playing') return;
        }

        // Полоски огня при выстреле — проверяем, чтобы не закрывали активный реактор!
        const stripDur = Math.max(1200, Math.round(1900 / Math.sqrt(diff.attackSpeedMult)));
        const rCell = g3.activeReactor;
        if (!rCell || o.ty !== rCell.y) {
          g3.fireStrips.push({ axis: 'row', index: o.ty, until: now + stripDur });
        }
        if (!rCell || o.tx !== rCell.x) {
          g3.fireStrips.push({ axis: 'col', index: o.tx, until: now + stripDur });
        }

        // Дополнительные эффекты выстрела орбиталки: на обычных сложностях 1–2 из списка, на АД — всё сразу!
        let pickedEffects = [];
        if (S.settings.difficulty === 'hell') {
          pickedEffects = ['lightning', 'meteors', 'ricochets'];
        } else {
          const pool = ['lightning', 'meteors', 'ricochets'];
          const count = S.settings.difficulty === 'hard' || S.settings.difficulty === 'pain' ? 2 : 1;
          for (let i = 0; i < count; i++) {
            const idx = Math.floor(Math.random() * pool.length);
            pickedEffects.push(pool.splice(idx, 1)[0]);
          }
        }

        if (pickedEffects.includes('lightning')) {
          const lCount = S.settings.difficulty === 'hell' ? 4 : 2;
          const lCells = [];
          for (let i = 0; i < lCount; i++) {
            const lx = 40 + Math.floor(Math.random() * 30);
            const ly = 2 + Math.floor(Math.random() * (S.rows - 4));
            if (rCell && Math.abs(lx - rCell.x) <= 1 && Math.abs(ly - rCell.y) <= 1) continue;
            lCells.push({ x: lx, y: ly });
          }
          if (lCells.length > 0) {
            g3.lightningWaves.push({
              cells: lCells,
              startTime: now,
              warnMs: Math.max(460, Math.round(780 / Math.sqrt(diff.attackSpeedMult))),
              struck: false,
              bolts: [],
            });
          }
        }

        if (pickedEffects.includes('meteors')) {
          const mCount = S.settings.difficulty === 'hell' ? 3 : 2;
          for (let i = 0; i < mCount; i++) {
            const mx = 40 + Math.floor(Math.random() * 30);
            const my = 2 + Math.floor(Math.random() * (S.rows - 4));
            if (rCell && Math.abs(mx - rCell.x) <= 1 && Math.abs(my - rCell.y) <= 1) continue;
            g3.meteors.push({
              tx: mx,
              ty: my,
              startTime: now,
              fallDuration: Math.max(450, Math.round(780 / Math.sqrt(diff.attackSpeedMult))),
              impacted: false,
            });
          }
        }

        if (pickedEffects.includes('ricochets')) {
          const rCount = S.settings.difficulty === 'hell' ? 2 : 1;
          for (let i = 0; i < rCount; i++) {
            const ang = Math.random() * Math.PI * 2;
            const rSpd = S.settings.difficulty === 'hell' ? 590 : 490;
            g3.redRicochets.push({
              x: px,
              y: py,
              vx: Math.cos(ang) * rSpd,
              vy: Math.sin(ang) * rSpd,
              until: now + 3400,
              trail: [],
            });
          }
        }
      }
    });
    g3.orbitals = g3.orbitals.filter((o) => !o.fired || now < o.fireUntil);

    // Молнии орбиталки (3x3)
    g3.lightningWaves.forEach((w) => {
      const wEl = now - w.startTime;
      if (!w.struck && wEl >= w.warnMs) {
        w.struck = true;
        S.shakeIntensity = Math.max(S.shakeIntensity, 8);
        window.SnakeAudio.playStormStrike();
        w.bolts = w.cells.map((c) => {
          const cx = (c.x + 0.5) * S.cellSize;
          const cy = (c.y + 0.5) * S.cellSize;
          Fn.spawnParticles(cx, cy, '#00e5ff', 12, 180, 3.5);
          Fn.spawnRing(cx, cy, '#00e5ff', S.cellSize * 2);
          return Fn.generateLightningBolt(cx + (Math.random() - 0.5) * 70, -10, cx, cy);
        });
      }
      if (w.struck) {
        if (w.cells.some((c) => Math.abs(c.x - head.x) <= 1 && Math.abs(c.y - head.y) <= 1)) {
          Fn.damagePlayer(now, 1);
          if (!S.redGauntlet3 || S.state !== 'playing') return;
        }
      }
    });
    g3.lightningWaves = g3.lightningWaves.filter((w) => now - w.startTime < w.warnMs + 320);

    // Метеориты орбиталки
    g3.meteors.forEach((m) => {
      if (m.impacted) return;
      if (now - m.startTime >= m.fallDuration) {
        m.impacted = true;
        const mpx = (m.tx + 0.5) * S.cellSize;
        const mpy = (m.ty + 0.5) * S.cellSize;
        Fn.spawnParticles(mpx, mpy, '#ff3b30', 14, 170, 3.5);
        Fn.spawnRing(mpx, mpy, '#ff9500', 36);
        window.SnakeAudio.playMeteorImpact();
        if (Math.abs(head.x - m.tx) <= 1 && Math.abs(head.y - m.ty) <= 1) {
          Fn.damagePlayer(now, 1);
          if (!S.redGauntlet3 || S.state !== 'playing') return;
        }
        g3.hotZones.push({ x: m.tx, y: m.ty, until: now + 1500 });
      }
    });
    g3.hotZones = g3.hotZones.filter((z) => z.until > now);
    if (g3.hotZones.some((z) => z.x === head.x && z.y === head.y)) {
      Fn.damagePlayer(now, 1);
      if (!S.redGauntlet3 || S.state !== 'playing') return;
    }

    // Быстрые красные рикошеты (мало штук, высокая скорость!)
    const xMin = 38 * S.cellSize;
    const xMax = 72 * S.cellSize;
    g3.redRicochets = g3.redRicochets.filter((r) => {
      if (now >= r.until) return false;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      const pad = 10;
      if (r.x <= xMin + pad && r.vx < 0) {
        r.x = xMin + pad;
        r.vx = -r.vx;
      } else if (r.x >= xMax - pad && r.vx > 0) {
        r.x = xMax - pad;
        r.vx = -r.vx;
      }
      if (r.y <= pad && r.vy < 0) {
        r.y = pad;
        r.vy = -r.vy;
      } else if (r.y >= CANVAS_H - pad && r.vy > 0) {
        r.y = CANVAS_H - pad;
        r.vy = -r.vy;
      }
      if (Math.hypot(hx - r.x, hy - r.y) < S.cellSize * 0.72) {
        Fn.spawnParticles(r.x, r.y, '#ff3b30', 12, 160, 3);
        Fn.damagePlayer(now, 1, { parryable: true });
        return false;
      }
      return true;
    });

    // Активные полосы огня после орбиталки
    g3.fireStrips = g3.fireStrips.filter((st) => st.until > now);
    if (
      !U.isFireResistActive() &&
      g3.fireStrips.some(
        (st) => (st.axis === 'row' && head.y === st.index) || (st.axis === 'col' && head.x === st.index)
      )
    ) {
      Fn.damagePlayer(now, 1);
      if (!S.redGauntlet3 || S.state !== 'playing') return;
    }
  }

  function drawSharedOrbitalsGround(orbitals, now) {
    orbitals.forEach((o) => {
      if (now < o.startTime) return;
      const sc = o.radiusScale || 1;
      const px = o.px !== undefined ? o.px : (o.tx + 0.5) * S.cellSize;
      const py = o.py !== undefined ? o.py : (o.ty + 0.5) * S.cellSize;
      const radius = S.cellSize * 2.55 * sc;
      if (!o.fired) {
        const t = clamp((now - o.startTime) / o.warnMs, 0, 1);
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = `rgba(255, 59, 48, ${0.14 + t * 0.28})`;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.rotate(now * 0.004);
        ctx.strokeStyle = `rgba(255, 149, 0, ${0.65 + t * 0.35})`;
        ctx.lineWidth = 2.6 * Math.min(1.8, Math.sqrt(sc));
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = '#ffd60a';
        ctx.lineWidth = 2 * Math.min(1.8, Math.sqrt(sc));
        ctx.beginPath();
        ctx.arc(0, 0, radius * (1 - t), 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 214, 10, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.45, 0);
        ctx.lineTo(radius * 0.45, 0);
        ctx.moveTo(0, -radius * 0.45);
        ctx.lineTo(0, radius * 0.45);
        ctx.stroke();
        ctx.restore();
      } else {
        const alpha = clamp((o.fireUntil - now) / (o.blastDur || 460), 0, 1);
        const blastR = radius * (1.35 - alpha * 0.35);
        ctx.save();
        ctx.globalAlpha = alpha;
        const outer = Bake.getGlowDisc('#ff5014', blastR);
        ctx.drawImage(outer.canvas, px - outer.cx, py - outer.cy);
        ctx.fillStyle = 'rgba(255, 232, 130, 0.85)';
        ctx.beginPath();
        ctx.arc(px, py, blastR * 0.42, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(255, 240, 160, ${alpha})`;
        ctx.lineWidth = 3 * Math.min(2, sc);
        ctx.beginPath();
        ctx.arc(px, py, radius * (1.45 - alpha * 0.65), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    });
  }

  function drawSharedOrbitalsAir(orbitals, now, skyOffset = 30) {
    orbitals.forEach((o) => {
      if (now < o.startTime) return;
      const bSc = o.beamScale || 1;
      const px = o.px !== undefined ? o.px : (o.tx + 0.5) * S.cellSize;
      const py = o.py !== undefined ? o.py : (o.ty + 0.5) * S.cellSize;
      const topY = o.skyY !== undefined ? o.skyY : -skyOffset;
      ctx.save();
      if (!o.fired) {
        const t = clamp((now - o.startTime) / o.warnMs, 0, 1);
        ctx.strokeStyle = `rgba(255, 214, 10, ${0.25 + t * 0.65})`;
        ctx.lineWidth = (1.5 + t * 2) * Math.min(2.2, bSc);
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(px, topY);
        ctx.lineTo(px, py);
        ctx.stroke();
      } else {
        const alpha = clamp((o.fireUntil - now) / (o.blastDur || 460), 0, 1);
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(255, 60, 20, ${alpha * 0.52})`;
        ctx.lineWidth = S.cellSize * 3.4 * bSc * alpha;
        ctx.shadowColor = '#ff5500';
        setShadow(20);
        ctx.beginPath();
        ctx.moveTo(px, topY);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 175, 40, ${alpha * 0.9})`;
        ctx.lineWidth = S.cellSize * 1.7 * bSc * alpha;
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = S.cellSize * 0.7 * bSc * alpha;
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 240, 180, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, S.cellSize * 1.4 * bSc * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawSharedHotZones(hotZones, now, fadeMs = 1500) {
    hotZones.forEach((z) => {
      const fade = clamp((z.until - now) / fadeMs, 0.25, 1);
      ctx.fillStyle = `rgba(255, 214, 10, ${0.78 * fade})`;
      ctx.fillRect(z.x * S.cellSize + 1, z.y * S.cellSize + 1, S.cellSize - 2, S.cellSize - 2);
      ctx.strokeStyle = `rgba(255, 245, 160, ${0.9 * fade})`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(z.x * S.cellSize + 1.5, z.y * S.cellSize + 1.5, S.cellSize - 3, S.cellSize - 3);
    });
  }

  function drawSharedLightningGround(waves, now) {
    waves.forEach((w) => {
      ctx.save();
      w.cells.forEach((c) => {
        const cx = (c.x + 0.5) * S.cellSize;
        const cy = (c.y + 0.5) * S.cellSize;
        if (!w.struck) {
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
      ctx.restore();
    });
  }

  function drawSharedLightningAir(waves, now, dur = 320) {
    if (!waves || waves.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowBlur = 0;
    waves.forEach((w) => {
      if (!w.struck || !w.bolts || w.bolts.length === 0) return;
      const alpha = clamp(1 - (now - w.startTime - w.warnMs) / dur, 0, 1);
      if (alpha <= 0.01) return;
      ctx.beginPath();
      w.bolts.forEach((bolt) => {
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

  function drawSharedMeteorsAir(meteors, now, skyOffset = 60) {
    meteors.forEach((m) => {
      if (m.impacted || now < m.startTime) return;
      const t = clamp((now - m.startTime) / m.fallDuration, 0, 1);
      const tx = (m.tx + 0.5) * S.cellSize;
      const ty = (m.ty + 0.5) * S.cellSize;
      const startY = m.skyY !== undefined ? m.skyY : -skyOffset;
      const mx = lerp(tx + 120, tx, t * t);
      const my = lerp(startY, ty, t * t);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 59, 48, ${0.4 + t * 0.5})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, ty, S.cellSize * (1.1 - t * 0.55), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 149, 0, 0.7)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mx + 22, my - 36);
      ctx.lineTo(mx, my);
      ctx.stroke();
      if (S.settings.glowEffects) {
        const mg = Bake.getGlowDisc('#ff9500', 18);
        ctx.drawImage(mg.canvas, mx - mg.cx, my - mg.cy);
      }
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd60a';
      ctx.beginPath();
      ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawRedArenaStage3Ground(now) {
    if (!S.redGauntlet3) return;
    const g3 = S.redGauntlet3;
    const sx0Px = 38 * S.cellSize;
    const sWidthPx = 34 * S.cellSize;

    // Вспышка взрыва всей арены от реактора
    if (now < g3.reactorBlastUntil) {
      const alpha = clamp((g3.reactorBlastUntil - now) / 450, 0, 1) * 0.55;
      ctx.fillStyle = `rgba(255, 59, 48, ${alpha})`;
      ctx.fillRect(sx0Px, 0, sWidthPx, CANVAS_H);
    }

    // Огненные полосы от орбитальной пушки (флипбук-кэш слоистого пламени!)
    if (g3.fireStrips.length > 0) {
      const fireFrames = Bake.getFireTileFrames(S.cellSize);
      const fBase = Math.floor(now * 0.02);
      g3.fireStrips.forEach((st) => {
        const count = st.axis === 'row' ? S.cols : S.rows;
        for (let i = 0; i < count; i++) {
          const cellX = st.axis === 'row' ? 38 + i : st.index;
          const cellY = st.axis === 'row' ? st.index : i;
          ctx.drawImage(fireFrames[(fBase + i * 2) & 7], cellX * S.cellSize, cellY * S.cellSize);
        }
      });
    }

    // Прицел орбитальной пушки на земле + жёлтые горячие зоны + 3x3 предупреждения молний (общий рендер!)
    drawSharedOrbitalsGround(g3.orbitals, now);
    drawSharedHotZones(g3.hotZones, now, 1500);
    drawSharedLightningGround(g3.lightningWaves, now);

    // Активный Реактор-бомба с кнопкой дефюза
    if (g3.activeReactor) {
      const r = g3.activeReactor;
      const rx = (r.x + 0.5) * S.cellSize;
      const ry = (r.y + 0.5) * S.cellSize;
      const t = clamp((now - r.spawnedAt) / r.duration, 0, 1);
      const remSec = Math.max(0, (r.duration - (now - r.spawnedAt)) / 1000).toFixed(1);
      const urgent = t > 0.65;
      const blink = Math.sin(now * (urgent ? 0.032 : 0.012)) > 0;
      const col = urgent ? '#ff3b30' : '#30d158';

      ctx.save();
      // Внешнее кольцо-таймер
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(rx, ry, S.cellSize * 1.35, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rx, ry, S.cellSize * 1.35, -Math.PI / 2, -Math.PI / 2 + (1 - t) * Math.PI * 2);
      ctx.stroke();

      // Запечённый корпус реактора + живая мигающая кнопка дефюза
      const ch = Bake.getReactorChassisSprite(S.cellSize);
      ctx.drawImage(ch.canvas, rx - ch.cx, ry - ch.cy);

      const btnR = S.cellSize * 0.48;
      if (S.settings.glowEffects) {
        const rg = Bake.getGlowDisc(col, blink ? btnR * 2.1 : btnR * 1.45);
        ctx.drawImage(rg.canvas, rx - rg.cx, ry - rg.cy);
      }
      ctx.fillStyle = blink ? '#98f5ae' : col;
      ctx.beginPath();
      ctx.arc(rx, ry, btnR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.arc(rx - btnR * 0.25, ry - btnR * 0.25, btnR * 0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Chakra Petch", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${remSec}с`, rx, ry - S.cellSize * 1.75);
      ctx.restore();
    }
  }

  function drawRedArenaStage3Air(now) {
    if (!S.redGauntlet3) return;
    const g3 = S.redGauntlet3;

    // Молнии и метеориты орбиталки (общие рендеры!)
    drawSharedLightningAir(g3.lightningWaves, now, 320);
    drawSharedMeteorsAir(g3.meteors, now, 60);

    // Быстрые красные рикошеты
    g3.redRicochets.forEach((r) => {
      if (!r.trail) r.trail = [];
      r.trail.push({ x: r.x, y: r.y, until: now + 220 });
      r.trail = r.trail.filter((tr) => tr.until > now);
      r.trail.forEach((tr) => {
        const alpha = clamp((tr.until - now) / 220, 0, 1) * 0.5;
        ctx.fillStyle = `rgba(255, 59, 48, ${alpha})`;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, 6.5 * (alpha + 0.3), 0, Math.PI * 2);
        ctx.fill();
      });
      if (S.settings.glowEffects) {
        const rg = Bake.getGlowDisc('#ff3b30', 19);
        ctx.drawImage(rg.canvas, r.x - rg.cx, r.y - rg.cy);
      }
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    drawSharedOrbitalsAir(g3.orbitals, now, 30);
  }

  function startRedGauntlet4(now, opts = null) {
    const fromDice = Boolean(opts && opts.noReward);
    if (!fromDice && Fn.markEventSeen) Fn.markEventSeen('s2_p4');
    const diff = getDifficulty();
    const head = S.snake[0];
    const bounds = Fn.getRoomBounds && head ? Fn.getRoomBounds(head.x, head.y) : null;
    const camCols = Math.max(20, Math.round(CANVAS_W / S.cellSize));
    const camRows = Math.max(16, Math.round(CANVAS_H / S.cellSize));
    const camMinX = Math.floor((S.camX - CANVAS_W / 2) / S.cellSize);
    const camMinY = Math.floor((S.camY - CANVAS_H / 2) / S.cellSize);
    const xMinCells = bounds ? bounds.xMin : fromDice ? camMinX : 38;
    const xMaxCells = bounds ? bounds.xMax : fromDice ? camMinX + camCols - 1 : 71;
    const yMinCells = bounds ? bounds.yMin : fromDice ? camMinY : 0;
    const yMaxCells = bounds ? bounds.yMax : fromDice ? camMinY + camRows - 1 : 29;
    const xMinPx = xMinCells * S.cellSize;
    const xMaxPx = (xMaxCells + 1) * S.cellSize;
    const yMinPx = yMinCells * S.cellSize;
    const yMaxPx = (yMaxCells + 1) * S.cellSize;
    const wPx = xMaxPx - xMinPx;
    const hPx = yMaxPx - yMinPx;

    const knightCount = Math.max(1, (opts && opts.knightCount) || 1);
    const mainKx = xMinPx + wPx * 0.5;
    const mainKy = yMinPx + 105;
    const extraKnights = [];
    if (knightCount >= 3) {
      extraKnights.push({ kx: xMinPx + wPx * 0.22, ky: yMinPx + 135 });
      extraKnights.push({ kx: xMinPx + wPx * 0.78, ky: yMinPx + 135 });
    }

    S.redGauntlet4 = {
      startTime: now,
      duration: (opts && opts.duration) || 30000,
      noReward: fromDice,
      room: S.currentRoom,
      xMinPx,
      xMaxPx,
      yMinPx,
      yMaxPx,
      wPx,
      hPx,
      kx: mainKx,
      ky: mainKy,
      extraKnights,
      stars: [],   // { x, y, vx, vy, size, rot, crimson, trail }
      shards: [],  // { x, y, vx, vy, rot, until }
      slashes: [], // { x1, y1, x2, y2, startTime, warnMs, slashed, slashUntil }
      nextRingAt: now + (fromDice ? 1050 : 1800),
      vortexAngle: 0,
      nextVortexAt: 0,
      shattered: false,
      slashesSpawned: 0,
      nextSlashAt: 0,
      lastSlashWaveAt: 0,
      splitFlashUntil: 0,
      knightAfterimages: [],
      vacuumSoundPlayed: false,
      ringWaveIdx: 0,
    };
    S.flashColor = '#000000';
    S.flashAlpha = 0.85;
    window.SnakeAudio.playKnightRoar();
    if (!fromDice) {
      Fn.showEventToast(
        '🌑⚔️ ФИНАЛ: РЁВ РЫЦАРЯ (30с)',
        'Переживи звёздный шторм и рассечение арены!',
        '#ffffff'
      );
    }
  }

  function updateRedGauntlet4(now, dt) {
    if (!S.redGauntlet4 || S.state !== 'playing') return;
    const g4 = S.redGauntlet4;
    const rawElapsed = now - g4.startTime;

    if (rawElapsed >= g4.duration) {
      const dropX = g4.xMinPx !== undefined ? g4.xMinPx + g4.wPx * 0.5 : 55 * S.cellSize;
      const dropY = g4.yMinPx !== undefined ? g4.yMinPx + g4.hPx * 0.5 : 15 * S.cellSize;
      const noReward = Boolean(g4.noReward);
      S.redGauntlet4 = null;
      S.flashColor = '#ffffff';
      S.flashAlpha = 0.7;
      if (!noReward) {
        if (S.surviveTimer) {
          S.surviveTimer.startTime = now - S.surviveTimer.duration;
        }
        Fn.tryDropIngredient('dark_crystal', dropX, dropY, 1.0);
        if (S.settings.difficulty === 'hell') {
          Fn.tryDropIngredient('dark_crystal', dropX + S.cellSize, dropY, 0.55);
        }
        if (Fn.unlockAchievement) Fn.unlockAchievement('roaring');
        if (Fn.recordStageClear) Fn.recordStageClear('s2_p4');
        if (Fn.grantEddi) Fn.grantEddi(1800);
        Fn.showEventToast('🏆 РЁВ РЫЦАРЯ ПЕРЕЖИТ!', 'Все 4 фазы красной арены пройдены!', '#30d158');
      } else {
        Fn.spawnParticles(dropX, dropY, '#a855f7', 26, 200, 4);
        Fn.showEventToast('🏆 ТРИО РЫЦАРЕЙ ПЕРЕЖИТО!', 'Ты выстоял против 3 Рыцарей!', '#30d158');
      }
      return;
    }

    // Нормируем тайминг фаз к 30 с, чтобы укороченные вызовы от D6 проходили все 4 фазы целиком
    const elapsed = g4.duration === 30000 ? rawElapsed : (rawElapsed / g4.duration) * 30000;
    const knights = Array.isArray(g4.extraKnights) && g4.extraKnights.length > 0
      ? [{ kx: g4.kx, ky: g4.ky }, ...g4.extraKnights]
      : [{ kx: g4.kx, ky: g4.ky }];
    const multiScale = knights.length > 1 ? 0.58 : 1;

    const diff = getDifficulty();
    const spd = Math.sqrt(diff.attackSpeedMult);
    const head = S.snake[0];
    const hx = (head.x + 0.5) * S.cellSize;
    const hy = (head.y + 0.5) * S.cellSize;
    const xMin = g4.xMinPx !== undefined ? g4.xMinPx : 38 * S.cellSize;
    const xMax = g4.xMaxPx !== undefined ? g4.xMaxPx : 72 * S.cellSize;
    const yMin = g4.yMinPx !== undefined ? g4.yMinPx : 0;
    const yMax = g4.yMaxPx !== undefined ? g4.yMaxPx : CANVAS_H;
    const wSpan = g4.wPx !== undefined ? g4.wPx : CANVAS_W;
    const hSpan = g4.hPx !== undefined ? g4.hPx : CANVAS_H;

    if (S.surviveTimer && !g4.noReward) {
      const remS = Math.max(0, S.surviveTimer.duration - (now - S.surviveTimer.startTime));
      const sec = Math.ceil(remS / 1000);
      const remG = Math.max(0, (g4.duration - rawElapsed) / 1000).toFixed(1);
      eventTimerBadge.textContent = `⏱️ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} | ⚔️ ${remG}с`;
    }

    // 1. 1.5–8.5с: Чёткие вращающиеся кольца 6-конечных звёзд (от каждого Рыцаря)
    if (elapsed >= 1500 && elapsed < 8500) {
      if (now >= g4.nextRingAt) {
        const ringInterval = Math.max(540, Math.round((920 * (knights.length > 1 ? 1.25 : 1)) / spd));
        g4.nextRingAt = now + ringInterval;
        const count = clamp(Math.round(8 * diff.countMult * multiScale), 4, 14);
        const baseAng = g4.ringWaveIdx * 0.35;
        g4.ringWaveIdx++;
        knights.forEach((kn, ki) => {
          for (let i = 0; i < count; i++) {
            const ang = baseAng + ki * 0.4 + (i * Math.PI * 2) / count;
            const v = 225 * spd;
            g4.stars.push({
              x: kn.kx + Math.cos(ang) * 26,
              y: kn.ky + Math.sin(ang) * 26,
              vx: Math.cos(ang) * v,
              vy: Math.sin(ang) * v,
              size: 16,
              rot: ang,
              crimson: false,
            });
          }
        });
        window.SnakeAudio.playKnifeSpawn();
      }
    }

    // 2. 8.5–15.5с: Противоположные спиральные ленты звёзд
    if (elapsed >= 8500 && elapsed < 15500) {
      if (now >= g4.nextVortexAt) {
        const dk = S.settings.difficulty;
        const isSoft = dk === 'ultra_easy' || dk === 'easy' || dk === 'normal';
        const vInterval =
          (dk === 'ultra_easy' ? 260 : dk === 'easy' ? 215 : dk === 'normal' ? 190 : Math.max(85, Math.round(135 / spd))) *
          (knights.length > 1 ? 1.45 : 1);
        g4.nextVortexAt = now + vInterval;
        g4.vortexAngle += dk === 'ultra_easy' ? 0.34 : isSoft ? 0.3 : 0.24;
        const arms = knights.length > 1 ? 1 : (dk === 'hell' ? 3 : dk === 'ultra_easy' || dk === 'easy' ? 1 : 2);
        const starBase = dk === 'ultra_easy' ? 175 : dk === 'easy' ? 190 : dk === 'normal' ? 200 : 250;
        knights.forEach((kn, ki) => {
          for (let a = 0; a < arms; a++) {
            const ang = g4.vortexAngle * (ki % 2 === 0 ? 1 : -1) + ki * 1.1 + (a * Math.PI * 2) / arms;
            const v = starBase * spd;
            g4.stars.push({
              x: kn.kx + Math.cos(ang) * 18,
              y: kn.ky + Math.sin(ang) * 18,
              vx: Math.cos(ang) * v,
              vy: Math.sin(ang) * v,
              size: 14,
              rot: ang,
              crimson: false,
            });
          }
        });
      }
    }

    // 3. 15.5–22.2с: Грудное Око (вакуум + взрыв осколками)
    if (elapsed >= 15500 && elapsed < 22200) {
      if (!g4.vacuumSoundPlayed) {
        g4.vacuumSoundPlayed = true;
        window.SnakeAudio.playKnightVacuum();
      }
      if (now >= g4.nextVortexAt) {
        const dk = S.settings.difficulty;
        const vacGap = (dk === 'ultra_easy' ? 1050 : dk === 'easy' ? 920 : dk === 'normal' ? 840 : Math.max(460, Math.round(740 / spd))) *
          (knights.length > 1 ? 1.25 : 1);
        g4.nextVortexAt = now + vacGap;
        const ringCount = clamp(Math.round((dk === 'hell' ? 10 : dk === 'ultra_easy' ? 4 : dk === 'easy' ? 5 : dk === 'normal' ? 6 : 7) * multiScale), 3, 10);
        const baseA = (g4.ringWaveIdx++) * 0.28;
        knights.forEach((kn, ki) => {
          for (let i = 0; i < ringCount; i++) {
            const ang = baseA + ki * 0.4 + (i * Math.PI * 2) / ringCount;
            const rx = kn.kx + Math.cos(ang) * 350;
            const ry = kn.ky + Math.sin(ang) * 290;
            const pullAng = Math.atan2(kn.ky - ry, kn.kx - rx);
            const v = 240 * spd;
            g4.stars.push({
              x: rx,
              y: ry,
              vx: Math.cos(pullAng) * v,
              vy: Math.sin(pullAng) * v,
              size: 17,
              rot: pullAng,
              crimson: true,
              inhaleState: 'in',
              outDist: 0,
              outAngle: ang + Math.PI,
              targetKx: kn.kx,
              targetKy: kn.ky,
            });
          }
        });
      }
      g4.stars.forEach((s) => {
        s.crimson = true;
        const tkx = s.targetKx !== undefined ? s.targetKx : g4.kx;
        const tky = s.targetKy !== undefined ? s.targetKy : g4.ky;
        if (s.inhaleState !== 'out') {
          const pa = Math.atan2(tky - s.y, tkx - s.x);
          s.vx = lerp(s.vx, Math.cos(pa) * 245 * spd, dt * 4);
          s.vy = lerp(s.vy, Math.sin(pa) * 245 * spd, dt * 4);
          if (Math.hypot(tkx - s.x, tky - s.y) < 28) {
            s.inhaleState = 'out';
            const outAng = s.outAngle !== undefined ? s.outAngle : Math.atan2(s.y - tky, s.x - tkx);
            const outSpd = 265 * spd;
            s.vx = Math.cos(outAng) * outSpd;
            s.vy = Math.sin(outAng) * outSpd;
            s.outDist = 0;
            s.shatterAtDist = 115;
          }
        } else {
          s.outDist += Math.hypot(s.vx * dt, s.vy * dt);
          if (s.outDist >= s.shatterAtDist) {
            s.deadShatter = true;
            const baseRot = Math.random() * Math.PI * 2;
            const fragCnt = knights.length > 1 ? 2 : 3;
            for (let k = 0; k < fragCnt; k++) {
              const sang = baseRot + (k * Math.PI * 2) / fragCnt + (Math.random() - 0.5) * 0.8;
              const sv = (195 + Math.random() * 145) * spd;
              g4.shards.push({
                x: s.x + Math.cos(sang) * 10,
                y: s.y + Math.sin(sang) * 10,
                vx: Math.cos(sang) * sv,
                vy: Math.sin(sang) * sv,
                rot: sang,
                until: now + 2200,
              });
            }
          }
        }
      });
    } else if (elapsed >= 22200 && !g4.shattered) {
      g4.shattered = true;
      S.impactFrameUntil = getGameNow() + 110;
      S.shakeIntensity = 15;
      window.SnakeAudio.playMineExplosion();
      g4.stars.forEach((s) => {
        for (let k = 0; k < 2; k++) {
          const sang = Math.random() * Math.PI * 2;
          const sv = (185 + Math.random() * 155) * spd;
          g4.shards.push({
            x: s.x + Math.cos(sang) * 12,
            y: s.y + Math.sin(sang) * 12,
            vx: Math.cos(sang) * sv,
            vy: Math.sin(sang) * sv,
            rot: sang,
            until: now + 2500,
          });
        }
      });
      const shardCount = clamp(Math.round(14 * diff.countMult * multiScale), 6, 24);
      knights.forEach((kn) => {
        for (let i = 0; i < shardCount; i++) {
          const ang = (i * Math.PI * 2) / shardCount + (Math.random() - 0.5) * 0.35;
          const v = (200 + Math.random() * 140) * spd;
          g4.shards.push({
            x: kn.kx + Math.cos(ang) * 18,
            y: kn.ky + 20 + Math.sin(ang) * 18,
            vx: Math.cos(ang) * v,
            vy: Math.sin(ang) * v,
            rot: ang,
            until: now + 2700,
          });
        }
      });
      g4.stars = [];
      g4.nextSlashAt = now + (g4.noReward ? 750 : 1100);
    }

    // 4. 23.2–28.5с: Диагональное Рассечение Мира гигантским мечом до конца фазы!
    if (elapsed >= 23200 && elapsed < 28500 && now >= g4.nextSlashAt) {
      g4.slashesSpawned++;
      g4.lastSlashWaveAt = now;
      const slashGap = (S.settings.difficulty === 'hell' ? 1200 : S.settings.difficulty === 'pain' ? 1350 : S.settings.difficulty === 'hard' ? 1500 : 1650) *
        (knights.length > 1 ? 1.15 : 1);
      g4.nextSlashAt = now + slashGap;
      const extraPerWave =
        (S.settings.difficulty === 'hell' ? 3 : S.settings.difficulty === 'pain' ? 2 : S.settings.difficulty === 'hard' ? 1 : 0) +
        (knights.length > 1 ? 2 : 0);
      const warnMs = Math.max(680, Math.round(1050 / spd));

      // Главный разрез через точку рядом со змейкой (или случайную точку, если змейка спрятана!)
      const mainAng = (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 4) + (Math.random() - 0.5) * 0.25;
      const slAim = Fn.getAimTargetPx
        ? Fn.getAimTargetPx(hx, hy, 'random', { xMin: xMin + 80, xMax: xMax - 80, yMin: yMin + 80, yMax: yMax - 80 })
        : { x: hx, y: hy, hidden: false };
      const cx = clamp(slAim.hidden ? slAim.x : slAim.x + (Math.random() - 0.5) * 50, xMin + 80, xMax - 80);
      const cy = clamp(slAim.hidden ? slAim.y : slAim.y + (Math.random() - 0.5) * 40, yMin + 80, yMax - 80);
      g4.slashes.push({
        x1: cx - Math.cos(mainAng) * 520,
        y1: cy - Math.sin(mainAng) * 520,
        x2: cx + Math.cos(mainAng) * 520,
        y2: cy + Math.sin(mainAng) * 520,
        ang: mainAng,
        cx,
        cy,
        isMain: true,
        startTime: now,
        warnMs,
        slashed: false,
        slashUntil: 0,
      });

      // На высоких сложностях — дополнительные разрезы в разных направлениях!
      for (let e = 0; e < extraPerWave; e++) {
        const ang = mainAng + ((e + 1) * Math.PI) / (extraPerWave + 1) + (Math.random() - 0.5) * 0.22;
        const ex = xMin + 90 + Math.random() * Math.max(80, wSpan - 180);
        const ey = yMin + 70 + Math.random() * Math.max(80, hSpan - 140);
        g4.slashes.push({
          x1: ex - Math.cos(ang) * 520,
          y1: ey - Math.sin(ang) * 520,
          x2: ex + Math.cos(ang) * 520,
          y2: ey + Math.sin(ang) * 520,
          ang,
          cx: ex,
          cy: ey,
          isMain: false,
          startTime: now + e * 90,
          warnMs,
          slashed: false,
          slashUntil: 0,
        });
      }
      window.SnakeAudio.playLaserCharge();
    }

    // Обновление звёзд
    g4.stars = g4.stars.filter((s) => {
      if (s.deadShatter) return false;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += dt * 5.5;
      if (s.x < xMin - 150 || s.x > xMax + 150 || s.y < yMin - 150 || s.y > yMax + 150) return false;
      if (Math.hypot(hx - s.x, hy - s.y) < S.cellSize * 0.72) {
        Fn.damagePlayer(now, 1, { parryable: true });
        return false;
      }
      return true;
    });

    // Обновление осколков
    g4.shards = g4.shards.filter((sh) => {
      if (now >= sh.until) return false;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += dt * 7;
      if (sh.x < xMin - 40 || sh.x > xMax + 40 || sh.y < yMin - 40 || sh.y > yMax + 40) return false;
      if (Math.hypot(hx - sh.x, hy - sh.y) < S.cellSize * 0.62) {
        Fn.damagePlayer(now, 1, { parryable: true });
        return false;
      }
      return true;
    });

    // Обновление разрезов меча
    g4.slashes.forEach((sl) => {
      const sEl = now - sl.startTime;
      if (!sl.slashed && sEl >= sl.warnMs) {
        sl.slashed = true;
        sl.slashUntil = now + 380;
        if (sl.isMain) {
          g4.splitFlashUntil = now + 180;
          S.impactFrameUntil = getGameNow() + 115;
          S.shakeIntensity = 18;
          // Шлейф силуэтов Рыцаря при рассечении (как на 0:38)
          for (let k = 1; k <= 6; k++) {
            g4.knightAfterimages.push({ x: g4.kx + k * 14, y: g4.ky, until: now + 450 });
          }
          // Из главного разреза вылетают тёмные осколки!
          const darkCount = S.settings.difficulty === 'hell' ? 18 : 12;
          for (let d = 0; d < darkCount; d++) {
            const along = (d / (darkCount - 1) - 0.5) * 340;
            const sx = clamp(sl.cx + Math.cos(sl.ang) * along, xMin + 20, xMax - 20);
            const sy = clamp(sl.cy + Math.sin(sl.ang) * along, yMin + 20, yMax - 20);
            const side = d % 2 === 0 ? 1 : -1;
            const outAng = sl.ang + side * (Math.PI / 2) + (Math.random() - 0.5) * 0.55;
            const outSpd = (180 + Math.random() * 140) * spd;
            g4.shards.push({
              x: sx,
              y: sy,
              vx: Math.cos(outAng) * outSpd,
              vy: Math.sin(outAng) * outSpd,
              rot: outAng,
              dark: true,
              until: now + 2400,
            });
          }
          window.SnakeAudio.playKnightCut();
          window.SnakeAudio.playKnightSwoon();
        } else {
          S.shakeIntensity = Math.max(S.shakeIntensity, 10);
          window.SnakeAudio.playKnightCut();
        }
      }
      if (sl.slashed && now < sl.slashUntil) {
        if (pointToSegmentDist(hx, hy, sl.x1, sl.y1, sl.x2, sl.y2) < S.cellSize * 0.85) {
          Fn.damagePlayer(now, 1, { parryable: true });
          if (!S.redGauntlet4 || S.state !== 'playing') return;
        }
      }
    });
    g4.slashes = g4.slashes.filter((sl) => !sl.slashed || now < sl.slashUntil);
  }

  function getStarSpriteCanvas(crimson) {
    const key = crimson ? 'crimson' : 'normal';
    if (starSpriteCache[key]) return starSpriteCache[key];
    const sz = 44;
    const c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    const g = c.getContext('2d');
    const cx = sz / 2;
    const cy = sz / 2;

    // 12-вершинная зазубренная 6-конечная звезда-снежинка как в Deltarune
    const traceStar = (rOuter, rNotch, rMid) => {
      g.beginPath();
      const pts = 12;
      for (let i = 0; i < pts; i++) {
        const ang = (i * Math.PI * 2) / pts - Math.PI / 2;
        const r = i % 2 === 0 ? rOuter : rNotch;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
        // Дополнительный ступенчатый зубец на боковых крыльях
        if (i % 2 === 0) {
          const a1 = ang + 0.19;
          g.lineTo(cx + Math.cos(a1) * rMid, cy + Math.sin(a1) * rMid);
        }
      }
      g.closePath();
    };

    // Внешняя белая/алая кайма
    traceStar(19, 8.5, 13.5);
    g.fillStyle = crimson ? '#ff8fa3' : '#ffffff';
    g.fill();

    // Тёмная внутренняя полость
    traceStar(13.5, 5.5, 9.2);
    g.fillStyle = crimson ? '#2a0812' : '#0b0a14';
    g.fill();

    // Белый ромб в самом центре
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(cx, cy - 4.5);
    g.lineTo(cx + 4.5, cy);
    g.lineTo(cx, cy + 4.5);
    g.lineTo(cx - 4.5, cy);
    g.closePath();
    g.fill();

    starSpriteCache[key] = c;
    return c;
  }

  function drawStarSword(x, y, size, rot, crimson) {
    const sprite = getStarSpriteCanvas(crimson);
    ctx.save();
    ctx.translate(x, y);
    // Пиксельный шлейф движения
    ctx.fillStyle = crimson ? 'rgba(255, 70, 95, 0.32)' : 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(-size * 1.8, -5, size * 3.6, 3);
    ctx.fillRect(-size * 1.4, 2, size * 2.8, 3);
    ctx.rotate(rot);
    const d = size * 2.1;
    ctx.drawImage(sprite, -d / 2, -d / 2, d, d);
    ctx.restore();
  }

  function drawRoaringKnight(x, y, elapsed, now) {
    const hover = Math.sin(now * 0.0055) * 5;
    const isRoar = elapsed < 1500 || (elapsed >= 15500 && elapsed < 22200);
    const isSwordRaise = elapsed >= 22500;
    const ky = y + hover;

    // Настоящий спрайт Рокочущего Рыцаря (в зависимости от фазы атаки!)
    ctx.save();
    ctx.translate(x, ky);
    ctx.imageSmoothingEnabled = false;

    if (isSwordRaise && SPRITES.knightSlash.complete && SPRITES.knightSlash.naturalWidth > 0) {
      const waveAge = S.redGauntlet4 && S.redGauntlet4.lastSlashWaveAt ? now - S.redGauntlet4.lastSlashWaveAt : elapsed - 22500;
      const slFrame = Math.min(4, Math.max(0, Math.floor(waveAge / 140)));
      ctx.drawImage(SPRITES.knightSlash, slFrame * 234, 0, 234, 230, -64, -64, 128, 126);
    } else if (isRoar && SPRITES.knightRoar.complete && SPRITES.knightRoar.naturalWidth > 0) {
      const rFrame = Math.floor(now / 110) % 2;
      ctx.drawImage(SPRITES.knightRoar, rFrame * 140, 0, 140, 160, -44, -50, 88, 100);
    } else if (SPRITES.knightFront.complete && SPRITES.knightFront.naturalWidth > 0) {
      ctx.drawImage(SPRITES.knightFront, -44, -50, 88, 100);
    } else if (SPRITES.roaringKnight.complete && SPRITES.roaringKnight.naturalWidth > 0) {
      ctx.drawImage(SPRITES.roaringKnight, -42, -48, 84, 96);
    }
    ctx.restore();
  }

  function drawRedArenaStage4Ground(now) {
    if (!S.redGauntlet4) return;
    const g4 = S.redGauntlet4;
    const rawElapsed = now - g4.startTime;
    const elapsed = g4.duration === 30000 ? rawElapsed : (rawElapsed / g4.duration) * 30000;
    const sx0Px = g4.xMinPx !== undefined ? g4.xMinPx : 38 * S.cellSize;
    const sy0Px = g4.yMinPx !== undefined ? g4.yMinPx : 0;
    const sWidthPx = g4.wPx !== undefined ? g4.wPx : 34 * S.cellSize;
    const sHeightPx = g4.hPx !== undefined ? g4.hPx : CANVAS_H;
    const knights = Array.isArray(g4.extraKnights) && g4.extraKnights.length > 0
      ? [{ kx: g4.kx, ky: g4.ky }, ...g4.extraKnights]
      : [{ kx: g4.kx, ky: g4.ky }];

    // 1. Тёмный фон с переливающейся аурой (РИСУЕТСЯ ДО ЗМЕЙКИ, чтобы змейку было идеально видно!)
    const hue = (now * 0.06) % 360;
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx0Px, sy0Px, sWidthPx, sHeightPx);
    ctx.clip();
    ctx.fillStyle = 'rgba(6, 3, 14, 0.82)';
    ctx.fillRect(sx0Px, sy0Px, sWidthPx, sHeightPx);

    knights.forEach((kn, ki) => {
      const kHue = (hue + ki * 55) % 360;
      const aura = ctx.createRadialGradient(kn.kx, kn.ky, 15, kn.kx, kn.ky, knights.length > 1 ? 220 : 320);
      aura.addColorStop(0, `hsla(${kHue}, 95%, 52%, ${knights.length > 1 ? 0.34 : 0.45})`);
      aura.addColorStop(0.55, `hsla(${(kHue + 40) % 360}, 85%, 35%, 0.18)`);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(sx0Px, sy0Px, sWidthPx, sHeightPx);

      // Лучи света от Рыцаря (god-rays)
      const rayCnt = knights.length > 1 ? 5 : 8;
      for (let r = 0; r < rayCnt; r++) {
        const ang = (r * Math.PI * 2) / rayCnt + Math.sin(now * 0.0015 + r + ki) * 0.12;
        ctx.fillStyle = `hsla(${kHue}, 90%, 60%, 0.08)`;
        ctx.beginPath();
        ctx.moveTo(kn.kx, kn.ky);
        ctx.lineTo(kn.kx + Math.cos(ang - 0.12) * 380, kn.ky + Math.sin(ang - 0.12) * 380);
        ctx.lineTo(kn.kx + Math.cos(ang + 0.12) * 380, kn.ky + Math.sin(ang + 0.12) * 380);
        ctx.closePath();
        ctx.fill();
      }

      // Радиальные линии втягивания во время Грудного Ока
      if (elapsed >= 15500 && elapsed < 22200) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1.6;
        const pullLines = knights.length > 1 ? 8 : 18;
        for (let i = 0; i < pullLines; i++) {
          const ang = (i * Math.PI * 2) / pullLines + Math.sin(now * 0.004 + i) * 0.08;
          const r1 = 55 + ((now * 0.28 + i * 37) % 190);
          const r2 = r1 + 45;
          ctx.beginPath();
          ctx.moveTo(kn.kx + Math.cos(ang) * r2, kn.ky + Math.sin(ang) * r2);
          ctx.lineTo(kn.kx + Math.cos(ang) * r1, kn.ky + Math.sin(ang) * r1);
          ctx.stroke();
        }
      }
    });
    ctx.restore();
  }

  function drawRedArenaStage4(now) {
    if (!S.redGauntlet4) return;
    const g4 = S.redGauntlet4;
    const rawElapsed = now - g4.startTime;
    const elapsed = g4.duration === 30000 ? rawElapsed : (rawElapsed / g4.duration) * 30000;
    const sx0Px = g4.xMinPx !== undefined ? g4.xMinPx : 38 * S.cellSize;
    const sy0Px = g4.yMinPx !== undefined ? g4.yMinPx : 0;
    const sWidthPx = g4.wPx !== undefined ? g4.wPx : 34 * S.cellSize;
    const sHeightPx = g4.hPx !== undefined ? g4.hPx : CANVAS_H;
    const knights = Array.isArray(g4.extraKnights) && g4.extraKnights.length > 0
      ? [{ kx: g4.kx, ky: g4.ky }, ...g4.extraKnights]
      : [{ kx: g4.kx, ky: g4.ky }];

    // 2. Рокочущий Рыцарь (или трио Рыцарей!) + шлейф при рассечении
    g4.knightAfterimages = g4.knightAfterimages.filter((a) => a.until > now);
    g4.knightAfterimages.forEach((a) => {
      if (SPRITES.knightFront.complete && SPRITES.knightFront.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = clamp((a.until - now) / 450, 0, 1) * 0.35;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(SPRITES.knightFront, a.x - 44, a.y - 50, 88, 100);
        ctx.restore();
      }
    });
    knights.forEach((kn, ki) => drawRoaringKnight(kn.kx, kn.ky, elapsed, now + ki * 210));

    // 3. Звёзды-клинки (перед самым взрывом на 21.6–22.2с вспыхивают белым!) и белые осколки
    const flashWhite = elapsed >= 21600 && elapsed < 22200;
    g4.stars.forEach((s) => drawStarSword(s.x, s.y, s.size, s.rot, flashWhite ? false : s.crimson));

    ctx.save();
    g4.shards.forEach((sh) => {
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.beginPath();
      ctx.moveTo(0, sh.dark ? -10 : -8);
      ctx.lineTo(sh.dark ? 6 : 5, 4);
      ctx.lineTo(sh.dark ? -5 : -4, 6);
      ctx.closePath();
      if (sh.dark) {
        ctx.fillStyle = '#07070c';
        ctx.fill();
        ctx.strokeStyle = '#ff3b5c';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      ctx.restore();
    });
    ctx.restore();

    // 4. Диагональное Рассечение Мира!
    g4.slashes.forEach((sl) => {
      ctx.save();
      if (!sl.slashed) {
        const pulse = 0.45 + Math.abs(Math.sin(now * 0.035)) * 0.5;
        ctx.strokeStyle = `rgba(255, 40, 60, ${pulse})`;
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1);
        ctx.lineTo(sl.x2, sl.y2);
        ctx.stroke();
      } else {
        const alpha = clamp((sl.slashUntil - now) / 380, 0, 1);
        ctx.strokeStyle = `rgba(255, 30, 50, ${alpha})`;
        ctx.lineWidth = S.cellSize * 1.45 * alpha;
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1);
        ctx.lineTo(sl.x2, sl.y2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(0, 0, 0, ${alpha})`;
        ctx.lineWidth = S.cellSize * 0.7 * alpha;
        ctx.stroke();
      }
      ctx.restore();
    });

    if (now < g4.splitFlashUntil) {
      const a = clamp((g4.splitFlashUntil - now) / 180, 0, 1) * 0.75;
      ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
      ctx.fillRect(sx0Px, sy0Px, sWidthPx, sHeightPx);
    }
  }

  Object.assign(Fn, { startRedGauntlet, updateRedGauntlet, drawRedArenaGround, drawRedArenaAir, startRedGauntlet2, spawnStage2BlasterAt, updateRedGauntlet2, drawRedArenaStage2, startRedGauntlet3, spawnStage3Reactor, updateRedGauntlet3, drawSharedOrbitalsGround, drawSharedOrbitalsAir, drawSharedHotZones, drawSharedLightningGround, drawSharedLightningAir, drawSharedMeteorsAir, drawRedArenaStage3Ground, drawRedArenaStage3Air, startRedGauntlet4, updateRedGauntlet4, getStarSpriteCanvas, drawStarSword, drawRoaringKnight, drawRedArenaStage4Ground, drawRedArenaStage4 });
})(window.SnakeApp);

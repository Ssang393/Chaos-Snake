((App) => {
  'use strict';
  const { C, DOM, S, U, Fn, Bake } = App;
  const { ctx, CANVAS_W, CANVAS_H, BOSS_XMAX, BOSS_XMIN, BOSS_YMIN, BOSS_YMAX, GRAY_APPLE_TYPE, BOSS_CENTER_XMIN, BOSS_CENTER_YMIN, BOSS_CENTER_XMAX, BOSS_CENTER_YMAX, SPRITES, FINAL_XMIN, FINAL_YMIN, FINAL_XMAX, FINAL_YMAX } = C;
  const { lerp, setShadow, clamp, easeOutCubic } = U;

  function drawBossSnakeEntity(segs, prevSegs, entDir, moveProgress, opts, now) {
    if (!segs || segs.length === 0) return;
    const points = opts.pxOverride
      ? opts.pxOverride
      : segs.map((seg, idx) => {
        const rawPrev = prevSegs[idx] || prevSegs[prevSegs.length - 1] || seg;
        const wrapped = Math.abs(seg.x - rawPrev.x) > 1 || Math.abs(seg.y - rawPrev.y) > 1;
        const prev = wrapped ? seg : rawPrev;
        return {
          x: (lerp(prev.x, seg.x, moveProgress) + 0.5) * S.cellSize,
          y: (lerp(prev.y, seg.y, moveProgress) + 0.5) * S.cellSize,
        };
      });

    const baseWidth = S.cellSize * (opts.scale || 0.78);
    ctx.save();
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    if (opts.glowColor) {
      ctx.shadowColor = opts.glowColor;
      setShadow(opts.shadowBlur || 10);
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = points.length - 1; i > 0; i--) {
      const p1 = points[i];
      const p2 = points[i - 1];
      if (Math.hypot(p1.x - p2.x, p1.y - p2.y) > S.cellSize * 3) continue;
      const ratio = 1 - i / (points.length + 2);
      ctx.strokeStyle = opts.bodyColor;
      ctx.lineWidth = baseWidth * (0.62 + 0.38 * ratio);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      if (opts.innerStripeColor && i % 2 === 0) {
        ctx.strokeStyle = opts.innerStripeColor;
        ctx.lineWidth = baseWidth * 0.24;
        ctx.stroke();
      }
    }

    // Плавная светящаяся линия силы вдоль хребта (без чешуи/рогов дракона — чистый стиль игрока)
    if (opts.energySpine) {
      ctx.save();
      ctx.strokeStyle = opts.energySpine;
      ctx.lineWidth = Math.max(2, baseWidth * 0.22);
      ctx.beginPath();
      for (let i = points.length - 1; i >= 0; i--) {
        if (i === points.length - 1) ctx.moveTo(points[i].x, points[i].y);
        else if (Math.hypot(points[i].x - points[i + 1].x, points[i].y - points[i + 1].y) <= S.cellSize * 3) {
          ctx.lineTo(points[i].x, points[i].y);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    const head = points[0];
    ctx.fillStyle = opts.headColor;
    ctx.beginPath();
    ctx.arc(head.x, head.y, baseWidth * 0.56, 0, Math.PI * 2);
    ctx.fill();

    // Внутренний блик головы усиленной формы (как заряженный игрок!)
    if (opts.energySpine) {
      ctx.fillStyle = opts.energySpine;
      ctx.beginPath();
      ctx.arc(head.x, head.y, baseWidth * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }

    const dLen = Math.hypot(entDir.x, entDir.y) || 1;
    const fx = entDir.x / dLen;
    const fy = entDir.y / dLen;
    const px = -fy;
    const py = fx;

    // Чистые выразительные глаза как у игрока (чуть увереннее/прищуреннее в сильной форме)
    const eyeF = S.cellSize * 0.14;
    const eyeS = S.cellSize * 0.19 * (opts.scale ? opts.scale / 0.78 : 1);
    const eyeR = Math.max(2.3, S.cellSize * 0.13 * (opts.scale ? opts.scale / 0.78 : 1));
    const pupR = Math.max(1.2, eyeR * 0.52);

    [1, -1].forEach((side) => {
      const ex = head.x + fx * eyeF + px * eyeS * side;
      const ey = head.y + fy * eyeF + py * eyeS * side;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = opts.pupilColor || '#5f0f1b';
      ctx.beginPath();
      ctx.arc(ex + fx * eyeR * 0.35, ey + fy * eyeR * 0.35, pupR, 0, Math.PI * 2);
      ctx.fill();

      if (opts.browColor) {
        ctx.strokeStyle = opts.browColor;
        ctx.lineWidth = Math.max(1.3, S.cellSize * 0.07);
        ctx.beginPath();
        ctx.moveTo(ex - fx * eyeR * 0.65 + px * side * eyeR, ey - fy * eyeR * 0.65 + py * side * eyeR);
        ctx.lineTo(ex + fx * eyeR * 0.85 - px * side * eyeR * 0.5, ey + fy * eyeR * 0.85 - py * side * eyeR * 0.5);
        ctx.stroke();
      }
    });

    // Визуал трещин при сбрасывании оболочки
    if (opts.cracking) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      points.slice(0, 4).forEach((pt, idx) => {
        ctx.beginPath();
        ctx.moveTo(pt.x - 4, pt.y - 3);
        ctx.lineTo(pt.x + 2, pt.y + 1);
        ctx.lineTo(pt.x + 5, pt.y - 2 + idx);
        ctx.stroke();
      });
    }

    ctx.restore();
  }

  function drawSnakeBossGround(now) {
    if (!S.snakeBoss) return;
    const b = S.snakeBoss;

    // Трещины строго на самой кромке правой стены до пролома + каменные осколки после пролома
    const rightWallX = (BOSS_XMAX + 1) * S.cellSize;
    if (b.wallBreakTriggered) {
      // Угловатые обломки синей стенки вдоль края дыры (никаких чёрных квадратов на полу!)
      if (b.wallDebris && b.wallDebris.length > 0) {
        ctx.save();
        b.wallDebris.forEach((d) => {
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rot);
          ctx.fillStyle = d.tone;
          ctx.strokeStyle = '#4cc9ff';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-d.size, -d.size * 0.5);
          ctx.lineTo(d.size * 0.7, -d.size * 0.8);
          ctx.lineTo(d.size, d.size * 0.4);
          ctx.lineTo(-d.size * 0.4, d.size * 0.7);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });
        ctx.restore();
      }
    } else if (b.subState === 'intro' && b.knockCount > 0) {
      // Трещины на самой правой стене, разрастающиеся от 1-го ко 2-му удару
      const maxCracks = b.knockCount >= 2 ? 3 : 1;
      const glow = b.knockCount >= 2 ? 0.85 : 0.45;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 70, 95, ${glow})`;
      ctx.lineWidth = b.knockCount >= 2 ? 2.4 : 1.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < maxCracks; i++) {
        const bolt = b.wallCracks[i];
        if (!bolt) continue;
        ctx.beginPath();
        bolt.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
      }
      // Красно-синий разлом прямо в линии бортика стены
      ctx.fillStyle = `rgba(255, 59, 48, ${glow * 0.7})`;
      ctx.fillRect(rightWallX - 2.5, 14.3 * S.cellSize, 5, 2.4 * S.cellSize);
      ctx.restore();
    }

    // Вспышка взрыва реактора
    if (now < b.reactorBlastUntil) {
      const a = clamp((b.reactorBlastUntil - now) / 420, 0, 1) * 0.55;
      ctx.fillStyle = `rgba(255, 59, 48, ${a})`;
      ctx.fillRect(BOSS_XMIN * S.cellSize, BOSS_YMIN * S.cellSize, (BOSS_XMAX - BOSS_XMIN + 1) * S.cellSize, (BOSS_YMAX - BOSS_YMIN + 1) * S.cellSize);
    }

    // Предупреждающие зоны бомб (3x3) и сами бомбы Сапёра
    b.bombs.forEach((bm) => {
      if (!bm.exploded) {
        const pulse = 0.2 + Math.abs(Math.sin(now * 0.02)) * 0.25;
        ctx.fillStyle = `rgba(255, 59, 48, ${pulse})`;
        ctx.fillRect((bm.x - 1) * S.cellSize + 1, (bm.y - 1) * S.cellSize + 1, S.cellSize * 3 - 2, S.cellSize * 3 - 2);
        ctx.strokeStyle = 'rgba(255, 80, 70, 0.7)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect((bm.x - 1) * S.cellSize + 1, (bm.y - 1) * S.cellSize + 1, S.cellSize * 3 - 2, S.cellSize * 3 - 2);

        const cx = (bm.x + 0.5) * S.cellSize;
        const cy = (bm.y + 0.5) * S.cellSize;
        const bSp = Bake.getBombSprite(S.cellSize, 0.32, '#1b1d24');
        ctx.drawImage(bSp.canvas, cx - bSp.cx, cy - bSp.cy);
        ctx.fillStyle = Math.sin(now * 0.03) > 0 ? '#ffd60a' : '#ff9500';
        ctx.beginPath();
        ctx.arc(cx + S.cellSize * 0.16, cy - S.cellSize * 0.2, S.cellSize * 0.11, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const a = clamp((bm.blastUntil - now) / 380, 0, 1);
        ctx.fillStyle = `rgba(255, 110, 30, ${a * 0.78})`;
        ctx.fillRect((bm.x - 1) * S.cellSize, (bm.y - 1) * S.cellSize, S.cellSize * 3, S.cellSize * 3);
      }
    });

    // Реактор Фазы 1 (корпус с болтами и круговым таймером)
    if (b.reactor && !b.reactor.defused) {
      const r = b.reactor;
      const rx = (r.x + 0.5) * S.cellSize;
      const ry = (r.y + 0.5) * S.cellSize;
      const t = clamp((now - r.spawnedAt) / r.duration, 0, 1);
      const remSec = Math.max(0, (r.duration - (now - r.spawnedAt)) / 1000).toFixed(1);
      const urgent = t > 0.65;
      const blink = Math.sin(now * (urgent ? 0.032 : 0.012)) > 0;
      const col = urgent ? '#ff3b30' : '#30d158';

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(rx, ry, S.cellSize * 1.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rx, ry, S.cellSize * 1.35, -Math.PI / 2, -Math.PI / 2 + (1 - t) * Math.PI * 2);
      ctx.stroke();

      const ch = Bake.getReactorChassisSprite(S.cellSize);
      ctx.drawImage(ch.canvas, rx - ch.cx, ry - ch.cy);

      ctx.fillStyle = blink ? '#98f5ae' : col;
      ctx.beginPath();
      ctx.arc(rx, ry, S.cellSize * 0.44, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Chakra Petch", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${remSec}с`, rx, ry - S.cellSize * 1.75);
      ctx.restore();
    }

    // Серые и тёмные (ловушки) яблоки босс-арены (запечённые спрайты!)
    b.grayApples.forEach((a) => {
      const cx = (a.x + 0.5) * S.cellSize;
      const cy = (a.y + 0.5) * S.cellSize;
      const r = S.cellSize * 0.37 * (1 + Math.sin(now * 0.006 + a.x) * 0.04);
      const sp = a.isDecoy
        ? Bake.getAppleSprite('boss_decoy', {
            radius: r,
            withGlow: false,
            shadow: false,
            bodyOffsetY: 0,
            body: '#33151d',
            stroke: 'rgba(255, 59, 48, 0.55)',
            highlight: '#8c2236',
            stem: null,
            leaf: '#5e1422',
            leafDx: 0.25,
            leafDy: 0.95,
            leafRx: 0.28,
            leafRy: 0.14,
            leafRot: -0.5,
          })
        : Bake.getAppleSprite('boss_gray', {
            radius: r,
            withGlow: false,
            shadow: false,
            bodyOffsetY: 0,
            body: GRAY_APPLE_TYPE.body,
            highlight: GRAY_APPLE_TYPE.highlight,
            stem: null,
            leaf: '#525866',
            leafDx: 0.25,
            leafDy: 0.95,
            leafRx: 0.28,
            leafRy: 0.14,
            leafRot: -0.5,
          });
      ctx.drawImage(sp.canvas, cx - sp.cx, cy - sp.cy);
    });

    // Земляные опасности Фазы 2 (Квадратный выжженный центр 24×24, общий рендер орбиталок/горячих зон/молний)
    if (b.subState === 'phase2' && b.p2) {
      const p2 = b.p2;
      const cX0 = BOSS_CENTER_XMIN * S.cellSize;
      const cY0 = BOSS_CENTER_YMIN * S.cellSize;
      const cW = (BOSS_CENTER_XMAX - BOSS_CENTER_XMIN + 1) * S.cellSize;
      const cH = (BOSS_CENTER_YMAX - BOSS_CENTER_YMIN + 1) * S.cellSize;

      // Выжженный центральный квадрат 24×24 (запечённая сетка вместо 576 fillRect в кадр!)
      if (now < p2.scorchedUntil) {
        const remRatio = clamp((p2.scorchedUntil - now) / 10000, 0, 1);
        const pulse = 0.8 + Math.sin(now * 0.012) * 0.14;
        const scGrid = Bake.getScorchedGridCanvas(
          BOSS_CENTER_XMAX - BOSS_CENTER_XMIN + 1,
          BOSS_CENTER_YMAX - BOSS_CENTER_YMIN + 1,
          S.cellSize
        );
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.drawImage(scGrid, cX0, cY0);
        ctx.globalAlpha = 1;

        // Светящаяся кайма и диагональные жилы лавы внутри квадрата
        ctx.strokeStyle = `rgba(255, 190, 40, ${0.5 + remRatio * 0.45})`;
        ctx.lineWidth = 3.5;
        ctx.strokeRect(cX0 + 1.5, cY0 + 1.5, cW - 3, cH - 3);

        ctx.beginPath();
        ctx.rect(cX0, cY0, cW, cH);
        ctx.clip();
        ctx.strokeStyle = `rgba(255, 175, 25, ${0.35 + remRatio * 0.25})`;
        ctx.lineWidth = 2;
        const shift = (now * 0.03) % 36;
        for (let d = -cH + shift; d < cW + cH; d += 36) {
          ctx.beginPath();
          ctx.moveTo(cX0 + d, cY0);
          ctx.lineTo(cX0 + d - cH * 0.45, cY0 + cH);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (p2.centerBurn && p2.centerBurn.phase === 'charge') {
        const ct = clamp((now - p2.centerBurn.chargeAt) / (p2.centerBurn.warnMs || 1650), 0, 1);
        const blink = 0.2 + Math.abs(Math.sin(now * 0.02)) * 0.28 + ct * 0.25;
        ctx.save();
        ctx.fillStyle = `rgba(255, 42, 32, ${blink * 0.55})`;
        ctx.fillRect(cX0, cY0, cW, cH);
        ctx.strokeStyle = `rgba(255, 214, 10, ${0.55 + ct * 0.45})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]);
        ctx.strokeRect(cX0 + 2, cY0 + 2, cW - 4, cH - 4);
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffd60a';
        ctx.font = 'bold 13px "Chakra Petch", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('⚠ ЗОНА ОПАСНОСТИ: НА ВНЕШНЕЕ КОЛЬЦО!', cX0 + cW / 2, cY0 + 20);
        ctx.restore();
      }

      // Единый рендер орбиталок, горячих зон метеоров и предупреждений молний (без дублей!)
      Fn.drawSharedOrbitalsGround(p2.orbitals, now);
      Fn.drawSharedHotZones(p2.hotZones, now, 1500);
      Fn.drawSharedLightningGround(p2.lightningWaves, now);

      p2.selfBlasts.forEach((sb) => {
        ctx.save();
        if (!sb.blasted) {
          const t = clamp((now - sb.startAt) / sb.warnMs, 0, 1);
          ctx.fillStyle = `rgba(255, 30, 138, ${0.12 + t * 0.28})`;
          ctx.beginPath();
          ctx.arc(sb.x, sb.y, sb.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ff1e8a';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(sb.x, sb.y, sb.radius * (1 - t * 0.8), 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const a = clamp((sb.until - now) / 380, 0, 1);
          ctx.fillStyle = `rgba(255, 80, 120, ${a * 0.7})`;
          ctx.beginPath();
          ctx.arc(sb.x, sb.y, sb.radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      if (p2.megaChargeVisual) {
        const mv = p2.megaChargeVisual;
        ctx.save();
        if (!mv.blasted) {
          const t = clamp((now - mv.startAt) / mv.warnMs, 0, 1);
          ctx.fillStyle = `rgba(255, 30, 138, ${0.1 + t * 0.3})`;
          ctx.beginPath();
          ctx.arc(mv.x, mv.y, S.cellSize * 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(mv.x, mv.y, S.cellSize * 6.2 * (1 - t * 0.82), 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const a = clamp((mv.blastUntil - now) / 450, 0, 1);
          ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.85})`;
          ctx.beginPath();
          ctx.arc(mv.x, mv.y, S.cellSize * 6.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Земляные опасности Фазы 3 (Огненный след, реакторы 3.1, огненные линии/мины/зоны/пепел 3.3)
    if (b.p3 && (b.subState === 'phase3_1' || b.subState === 'phase3_3_wait' || b.subState === 'phase3_3' || b.subState === 'phase3_dissolve')) {
      const p3 = b.p3;
      if (b.subState === 'phase3_1') {
        if (p3.fireTrails.length > 0) {
          const fireFrames = Bake.getFireTileFrames(S.cellSize);
          const fBase = Math.floor(now * 0.02);
          ctx.save();
          p3.fireTrails.forEach((ft) => {
            ctx.globalAlpha = clamp((ft.until - now) / 2200, 0, 1);
            ctx.drawImage(fireFrames[(fBase + ft.x + ft.y) & 7], ft.x * S.cellSize, ft.y * S.cellSize);
          });
          ctx.restore();
        }

        p3.reactors.forEach((r) => {
          if (r.destroyed) return;
          const rx = (r.x + 0.5) * S.cellSize;
          const ry = (r.y + 0.5) * S.cellSize;
          const rad = S.cellSize * 0.95;
          const p = 0.5 + Math.sin(now * 0.008 + r.pulseOffset) * 0.3;
          ctx.save();
          if (p3.miniWon) {
            ctx.strokeStyle = `rgba(0, 229, 255, ${0.5 + p * 0.5})`;
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.arc(rx, ry, rad * 1.65, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.fillStyle = '#334155';
          ctx.strokeStyle = p3.miniWon ? '#00e5ff' : '#94a3b8';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(rx, ry, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = p3.miniWon ? '#38bdf8' : '#64748b';
          ctx.beginPath();
          ctx.arc(rx, ry, rad * 0.42, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = p3.miniWon ? '#00e5ff' : '#cbd5e1';
          ctx.font = 'bold 10px "Chakra Petch", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(p3.miniWon ? '💥 ЗАМАНЬ ЛУЧ!' : '⚙ РЕАКТОР', rx, ry - rad - 6);
          ctx.restore();
        });
      }

      // Пепел финальной светло-серой арены
      if (p3.arenaAsh && p3.arenaAsh.length > 0) {
        p3.arenaAsh.forEach((a) => {
          const life = 1 - clamp((now - a.bornAt) / a.lifeMs, 0, 1);
          ctx.fillStyle = `rgba(71, 85, 105, ${a.alpha * life})`;
          ctx.fillRect(a.x, a.y, a.size, a.size);
        });
      }

      // Обрушение частей финальной арены (от стамины <= 50% и <= 25%)
      if (p3.voidZones && p3.voidZones.length > 0) {
        p3.voidZones.forEach((vz) => {
          const vx = vz.xMin * S.cellSize;
          const vy = vz.yMin * S.cellSize;
          const vw = (vz.xMax - vz.xMin + 1) * S.cellSize;
          const vh = (vz.yMax - vz.yMin + 1) * S.cellSize;
          ctx.save();
          if (!vz.collapsed) {
            const wt = clamp((now - vz.startAt) / vz.warnMs, 0, 1);
            const blink = 0.22 + Math.abs(Math.sin(now * 0.025)) * 0.35;
            ctx.fillStyle = `rgba(239, 68, 68, ${blink})`;
            ctx.fillRect(vx, vy, vw, vh);
            ctx.strokeStyle = `rgba(220, 38, 38, ${0.6 + wt * 0.4})`;
            ctx.lineWidth = 2.5;
            ctx.setLineDash([8, 6]);
            ctx.strokeRect(vx + 2, vy + 2, vw - 4, vh - 4);
            ctx.setLineDash([]);
            ctx.fillStyle = '#fef2f2';
            ctx.font = 'bold 12px "Chakra Petch", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('⚠️ ОБВАЛ ЧАСТИ АРЕНЫ!', vx + vw / 2, vy + vh / 2 + 4);
          } else {
            ctx.fillStyle = '#09060e';
            ctx.fillRect(vx, vy, vw, vh);
            ctx.strokeStyle = `rgba(239, 68, 68, ${0.4 + Math.abs(Math.sin(now * 0.01)) * 0.3})`;
            ctx.lineWidth = 2.5;
            ctx.strokeRect(vx + 1, vy + 1, vw - 2, vh - 2);
            const fallEl = now - vz.collapsedAt;
            if (fallEl < 750) {
              const ft = clamp(fallEl / 750, 0, 1);
              const dropY = ft * ft * 140;
              const sc = 1 - ft * 0.4;
              ctx.globalAlpha = 1 - ft;
              for (let yy = vz.yMin; yy <= vz.yMax; yy++) {
                for (let xx = vz.xMin; xx <= vz.xMax; xx++) {
                  const tx = (xx + 0.5) * S.cellSize;
                  const ty = (yy + 0.5) * S.cellSize + dropY + (xx % 3) * 5 * ft;
                  ctx.fillStyle = (xx + yy) % 2 === 0 ? '#cbd5e1' : '#94a3b8';
                  const sz = S.cellSize * sc;
                  ctx.fillRect(tx - sz / 2, ty - sz / 2, sz - 1, sz - 1);
                }
              }
            }
          }
          ctx.restore();
        });
      }

      // Руническая опора под стационарной костяной оградой Санса
      if (p3.boneFence && p3.boneFence.length > 0) {
        const bf = p3.boneFence[0];
        const fx = bf.xPx;
        ctx.save();
        ctx.fillStyle = 'rgba(0, 229, 255, 0.16)';
        ctx.fillRect(fx - 7, bf.y1, 14, bf.y2 - bf.y1);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(fx, bf.y1);
        ctx.lineTo(fx, bf.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Огненные полосы зелёного яблока (3.3, флипбук-кэш пламени!)
      if (p3.fireStrips && p3.fireStrips.length > 0) {
        const fireFrames = Bake.getFireTileFrames(S.cellSize);
        const fBase = Math.floor(now * 0.02);
        p3.fireStrips.forEach((fs) => {
          const el = now - fs.startAt;
          if (el < 0) return;
          const xPx = fs.xMin * S.cellSize;
          const yPx = fs.yMin * S.cellSize;
          const wPx = (fs.xMax - fs.xMin + 1) * S.cellSize;
          const hPx = (fs.yMax - fs.yMin + 1) * S.cellSize;
          if (el < fs.warnMs) {
            const p = 0.25 + (el / fs.warnMs) * 0.45;
            ctx.fillStyle = `rgba(255, 145, 0, ${p * 0.45})`;
            if (fs.horizontal) ctx.fillRect(xPx, fs.posCell * S.cellSize + 2, wPx, S.cellSize - 4);
            else ctx.fillRect(fs.posCell * S.cellSize + 2, yPx, S.cellSize - 4, hPx);
          } else {
            const act = clamp(1 - (el - fs.warnMs) / fs.activeMs, 0.2, 1);
            ctx.save();
            ctx.globalAlpha = act;
            if (fs.horizontal) {
              const cnt = fs.xMax - fs.xMin + 1;
              for (let i = 0; i < cnt; i++) {
                ctx.drawImage(fireFrames[(fBase + i * 2) & 7], (fs.xMin + i) * S.cellSize, fs.posCell * S.cellSize);
              }
            } else {
              const cnt = fs.yMax - fs.yMin + 1;
              for (let i = 0; i < cnt; i++) {
                ctx.drawImage(fireFrames[(fBase + i * 2) & 7], fs.posCell * S.cellSize, (fs.yMin + i) * S.cellSize);
              }
            }
            ctx.restore();
          }
        });
      }

      // Тени града и бомбы Сапёра 3x3 (3.3)
      if (p3.hailDrops) {
        p3.hailDrops.forEach((hd) => {
          const el = now - hd.startAt;
          if (el < 0) return;
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc((hd.tx + 0.5) * S.cellSize, (hd.ty + 0.5) * S.cellSize, S.cellSize * 1.1, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
      }
      if (p3.mines) {
        p3.mines.forEach((mn) => {
          const el = now - mn.startAt;
          if (el < 0 || mn.exploded) return;
          const t = clamp(el / mn.fuseMs, 0, 1);
          const mpx = (mn.tx + 0.5) * S.cellSize;
          const mpy = (mn.ty + 0.5) * S.cellSize;
          ctx.save();
          ctx.fillStyle = `rgba(239, 68, 68, ${0.12 + t * 0.28})`;
          ctx.fillRect((mn.tx - 1) * S.cellSize, (mn.ty - 1) * S.cellSize, S.cellSize * 3, S.cellSize * 3);
          ctx.strokeStyle = `rgba(220, 38, 38, ${0.4 + t * 0.5})`;
          ctx.lineWidth = 1.5;
          ctx.strokeRect((mn.tx - 1) * S.cellSize, (mn.ty - 1) * S.cellSize, S.cellSize * 3, S.cellSize * 3);
          const bSp = Bake.getBombSprite(S.cellSize, 0.46, '#0f172a');
          ctx.drawImage(bSp.canvas, mpx - bSp.cx, mpy - bSp.cy);
          ctx.fillStyle = Math.sin(now * 0.04) > 0 ? '#ef4444' : '#ffd60a';
          ctx.beginPath();
          ctx.arc(mpx + 4, mpy - 5, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }

      Fn.drawSharedOrbitalsGround(p3.orbitals, now);
      Fn.drawSharedHotZones(p3.hotZones, now, 1350);
      Fn.drawSharedLightningGround(p3.lightningWaves, now);

      // Общие оригинальные рендеры земли для новых атак в 3.3
      if (p3.midasCells && p3.midasCells.length > 0 && Fn.drawSharedMidasCells) {
        Fn.drawSharedMidasCells(p3.midasCells, now);
      }

      if (p3.glitchStrips && p3.glitchStrips.length > 0 && Fn.drawSharedGlitchCells) {
        p3.glitchStrips.forEach((gs) => {
          const el = now - gs.startAt;
          if (el >= 0) Fn.drawSharedGlitchCells(gs.cells, el < gs.warnMs, now);
        });
      }

      if (p3.blackHoles && p3.blackHoles.length > 0 && Fn.drawSharedBlackHoleGround) {
        p3.blackHoles.forEach((bhObj) => Fn.drawSharedBlackHoleGround(bhObj, now));
      }

      if (p3.rifts && p3.rifts.length > 0 && Fn.drawSharedRiftGround) {
        p3.rifts.forEach((rf) => {
          const el = now - rf.startAt;
          if (el < 0) return;
          const isWarn = el < rf.warnMs;
          Fn.drawSharedRiftGround(
            {
              pendingRifts: isWarn ? [rf] : [],
              activeRifts: isWarn ? [] : [rf],
              wavePhase: isWarn ? 'warn' : 'active',
              rocks: rf.rocks || [],
            },
            now
          );
        });
      }

      if (p3.jcCuts && p3.jcCuts.length > 0 && Fn.drawSharedJudgementCutGround) {
        p3.jcCuts.forEach((jc) => {
          if (jc.phase === 'build' && now < jc.phaseAt) return;
          Fn.drawSharedJudgementCutGround(jc, now);
        });
      }

      // Тень приземления фигур Тетриса (3.3)
      if (p3.tetrisBlocks && p3.tetrisBlocks.length > 0) {
        p3.tetrisBlocks.forEach((tb) => {
          const el = now - tb.startAt;
          if (el < 0 || tb.landed) return;
          const x = tb.x * S.cellSize;
          const y = tb.landY * S.cellSize;
          const w = tb.w * S.cellSize;
          const h = tb.h * S.cellSize;
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
          ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
          ctx.strokeStyle = tb.color;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
          ctx.restore();
        });
      }
    }

    // Заряд и финальный выброс лучей перед ослепляющим белым экраном
    if (b.subState === 'rainbow_cutscene' && b.rbTargetPos) {
      const rx = (b.rbTargetPos.x + 0.5) * S.cellSize;
      const ry = (b.rbTargetPos.y + 0.5) * S.cellSize;
      if (!b.rbBoltFired) {
        const t = clamp((now - b.subStartAt) / 850, 0, 1);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 214, 10, ${0.35 + t * 0.65})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(rx, ry, S.cellSize * (2.2 - t * 1.6), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (b.rbEaten) {
        const wT = clamp((now - b.rbEatenAt) / 550, 0, 1);
        ctx.save();
        const rayCount = 12;
        for (let i = 0; i < rayCount; i++) {
          const ang = (i * Math.PI * 2) / rayCount + now * 0.0025;
          const len = lerp(160, 460, wT);
          const spread = lerp(0.14, 0.32, wT);
          ctx.fillStyle = `rgba(255, 255, 255, ${0.42 + wT * 0.45})`;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx + Math.cos(ang - spread) * len, ry + Math.sin(ang - spread) * len);
          ctx.lineTo(rx + Math.cos(ang + spread) * len, ry + Math.sin(ang + spread) * len);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    if (b.rainbowApple) {
      const rx = (b.rainbowApple.x + 0.5) * S.cellSize;
      const ry = (b.rainbowApple.y + 0.5) * S.cellSize;
      const hue = (now * 0.28) % 360;
      const age = now - b.rainbowApple.spawnedAt;
      const rayStrength = clamp(age / 450, 0, 1);
      const pulse = 1 + Math.sin(now * 0.01) * 0.1;
      const rad = S.cellSize * 0.48 * pulse;

      // Вращающиеся радужные лучи света из яблока!
      ctx.save();
      const rayCount = 10;
      for (let i = 0; i < rayCount; i++) {
        const ang = (i * Math.PI * 2) / rayCount + now * 0.0012;
        const len = (b.subState === 'rainbow_cutscene' ? 230 : 120) * rayStrength;
        const rHue = (hue + i * 36) % 360;
        const rayGrad = ctx.createRadialGradient(rx, ry, 2, rx, ry, len);
        rayGrad.addColorStop(0, `hsla(${rHue}, 100%, 72%, 0.42)`);
        rayGrad.addColorStop(1, `hsla(${rHue}, 100%, 60%, 0)`);
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + Math.cos(ang - 0.14) * len, ry + Math.sin(ang - 0.14) * len);
        ctx.lineTo(rx + Math.cos(ang + 0.14) * len, ry + Math.sin(ang + 0.14) * len);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.shadowColor = `hsl(${hue}, 100%, 60%)`;
      setShadow(16);
      const grad = ctx.createRadialGradient(rx - 2, ry - 2, 1, rx, ry, rad);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, `hsl(${hue}, 95%, 60%)`);
      grad.addColorStop(1, `hsl(${(hue + 80) % 360}, 95%, 48%)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSnakeBossAir(now) {
    if (!S.snakeBoss) return;
    const b = S.snakeBoss;

    // Шлейф усиленной/таранной Красной Змеи
    b.bossTrail.forEach((pt) => {
      ctx.fillStyle =
        b.form === 'crimson'
          ? `rgba(255, 30, 138, ${pt.life * 0.35})`
          : b.powered || b.interceptingRainbow
            ? `rgba(255, 59, 48, ${pt.life * 0.3})`
            : `rgba(230, 57, 70, ${pt.life * 0.2})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, S.cellSize * 0.36 * pt.life, 0, Math.PI * 2);
      ctx.fill();
    });

    // Телеграф тарана в Переходе 1 -> 2
    if (b.subState === 'transition1to2' && b.ramPhase === 'aim') {
      const pulse = 0.45 + Math.abs(Math.sin(now * 0.03)) * 0.5;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 42, 133, ${pulse})`;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(b.ramPx.x, b.ramPx.y);
      ctx.lineTo(b.ramPx.x + b.ramDir.x * 800, b.ramPx.y + b.ramDir.y * 800);
      ctx.stroke();
      ctx.restore();
    }

    // Клоны Фазы 1
    b.clones.forEach((c) => {
      const cProg = clamp((now - c.lastMoveAt) / c.tickMs, 0, 1);
      drawBossSnakeEntity(
        c.segments,
        c.prevSegments,
        c.dir,
        cProg,
        {
          scale: 0.65,
          alpha: 0.78,
          bodyColor: '#d92644',
          headColor: '#ff3b5c',
          pupilColor: '#ffccd5',
          glowColor: 'rgba(255, 59, 92, 0.4)',
          shadowBlur: 6,
        },
        now
      );
    });

    // Сама Красная Змея («ЗМЕЯ 2») — появляется только после пролома стены в интро
    const isDissolveVisible =
      b.subState === 'phase3_dissolve' && b.bossPxOverride && b.bossPxOverride.length > 0;
    if ((b.subState !== 'intro' || b.wallBreakTriggered) && (b.form !== 'dissolve' || isDissolveVisible)) {
      const moveProg =
        b.subState === 'prologue' ||
          b.subState === 'phase1' ||
          b.subState === 'phase2' ||
          b.subState === 'phase3_1'
          ? clamp((now - b.lastMoveAt) / b.moveTickMs, 0, 1)
          : 1;
      let bodyCol = '#e63946';
      let headCol = '#c9182b';
      let glowCol = 'rgba(255, 59, 48, 0.35)';
      let energySpine = null;
      let pupilCol = '#4a0610';
      let browCol = '#5c0a18';
      if (b.form === 'dissolve') {
        const pulse = Math.sin(now * 0.08) > 0;
        bodyCol = pulse ? '#fff5f7' : '#ff2a55';
        headCol = '#ffffff';
        glowCol = 'rgba(255, 214, 10, 0.92)';
        energySpine = '#ffd60a';
        pupilCol = '#ffd60a';
        browCol = '#750026';
      } else if (b.form === 'powered') {
        bodyCol = '#e61c34';
        headCol = '#ff2e4c';
        glowCol = 'rgba(255, 85, 35, 0.78)';
        energySpine = 'rgba(255, 224, 130, 0.55)';
        pupilCol = '#ffd60a';
        browCol = '#42030d';
      } else if (b.form === 'crimson') {
        bodyCol = '#d9046c';
        headCol = '#ff1e8a';
        glowCol = 'rgba(255, 30, 138, 0.85)';
        energySpine = 'rgba(255, 195, 230, 0.65)';
        pupilCol = '#ffffff';
        browCol = '#4a0024';
      } else if (b.form === 'glitch') {
        const flicker = Math.sin(now * 0.05) > 0;
        bodyCol = flicker ? '#ff758f' : '#ff9aa2';
        headCol = '#ffb3c1';
        glowCol = 'rgba(255, 120, 145, 0.9)';
        energySpine = 'rgba(255, 255, 255, 0.78)';
        pupilCol = flicker ? '#00e5ff' : '#ffffff';
        browCol = '#750026';
      }
      const bossPxOverride =
        b.subState === 'transition1to2' && b.ramPhase === 'dash'
          ? b.segments.map((seg, idx) =>
            idx === 0
              ? { x: b.ramPx.x, y: b.ramPx.y }
              : {
                x: lerp(b.ramPx.x, (seg.x + 0.5) * S.cellSize, clamp(idx * 0.25, 0.25, 1)),
                y: lerp(b.ramPx.y, (seg.y + 0.5) * S.cellSize, clamp(idx * 0.25, 0.25, 1)),
              }
          )
          : b.bossPxOverride;

      // Хроматические глитч-отражения в форме 'glitch'
      if (b.form === 'glitch') {
        const jAmt = (b.p3 && now < b.p3.glitchShockUntil) || b.subState === 'phase3_2_intro' ? 7 : 3.5;
        const gx = (Math.random() - 0.5) * jAmt * 2;
        const gy = (Math.random() - 0.5) * jAmt * 2;
        drawBossSnakeEntity(
          b.segments,
          b.prevSegments,
          b.dir,
          moveProg,
          {
            scale: 0.82,
            alpha: 0.42,
            bodyColor: '#00e5ff',
            headColor: '#00e5ff',
            pxOverride: (bossPxOverride || b.segments.map((s) => ({ x: (s.x + 0.5) * S.cellSize, y: (s.y + 0.5) * S.cellSize }))).map((p) => ({ x: p.x + gx, y: p.y + gy })),
          },
          now
        );
      }

      drawBossSnakeEntity(
        b.segments,
        b.prevSegments,
        b.subState === 'transition1to2'
          ? b.ramDir
          : b.bossDirOverride
            ? b.bossDirOverride
            : b.dir,
        moveProg,
        {
          scale: b.powered || b.form === 'crimson' ? 0.82 : 0.78,
          bodyColor: bodyCol,
          headColor: headCol,
          glowColor: glowCol,
          shadowBlur: b.form === 'crimson' ? 16 : b.powered ? 13 : 6,
          energySpine,
          pupilColor: pupilCol,
          browColor: browCol,
          pxOverride: bossPxOverride,
          cracking: b.subState === 'shell_crack',
        },
        now
      );
    }

    // Осколки оболочки при переходе в Малиновую форму
    b.shellShards.forEach((sh) => {
      const a = clamp((sh.until - now) / 1500, 0, 1);
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#c9182b';
      ctx.strokeStyle = '#ff758f';
      ctx.lineWidth = 1;
      ctx.fillRect(-sh.size / 2, -sh.size / 2, sh.size, sh.size * 0.7);
      ctx.strokeRect(-sh.size / 2, -sh.size / 2, sh.size, sh.size * 0.7);
      ctx.restore();
    });

    // Мечи со сторон
    b.swords.forEach((s) => {
      const el = now - s.spawnAt;
      if (el < s.warnMs) {
        const pulse = 0.35 + Math.abs(Math.sin(now * 0.03)) * 0.5;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 59, 48, ${pulse})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();

        // Острие меча у края арены
        ctx.setLineDash([]);
        ctx.translate(s.x1 + Math.cos(s.angle) * 28, s.y1 + Math.sin(s.angle) * 28);
        ctx.rotate(s.angle);
        ctx.fillStyle = '#ff4d6d';
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-8, -6);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-8, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        const st = clamp((el - s.warnMs) / s.travelMs, 0, 1);
        const sx = lerp(s.x1, s.x2, st);
        const sy = lerp(s.y1, s.y2, st);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(s.angle);
        // Пиксельно-резкий стальной клинок с алой аурой
        ctx.fillStyle = 'rgba(255, 59, 48, 0.38)';
        ctx.fillRect(-38, -5, 40, 10);
        ctx.fillStyle = '#e8eef5';
        ctx.strokeStyle = '#ff2a55';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-14, -7);
        ctx.lineTo(-9, 0);
        ctx.lineTo(-14, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Рукоять
        ctx.fillStyle = '#360a14';
        ctx.fillRect(-20, -2.5, 11, 5);
        ctx.restore();
      }
    });

    // Красные лазеры
    b.lasers.forEach((l) => {
      const el = now - l.spawnAt;
      if (el < 0) return;
      const isWarn = el < l.warnMs;
      ctx.save();
      if (isWarn) {
        const wt = el / l.warnMs;
        ctx.strokeStyle = l.feinted
          ? `rgba(255, 214, 10, ${0.55 + wt * 0.45})`
          : `rgba(255, 59, 48, ${0.3 + wt * 0.55})`;
        ctx.lineWidth = l.feinted ? 3.2 : 2 + wt * 1.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(l.x1, l.y1);
        ctx.lineTo(l.x2, l.y2);
        ctx.stroke();
      } else {
        const alpha = clamp(1 - (el - l.warnMs) / l.fireMs, 0, 1);
        ctx.strokeStyle = `rgba(255, 30, 60, ${alpha})`;
        ctx.lineWidth = S.cellSize * 0.9 * alpha;
        ctx.lineCap = 'round';
        ctx.shadowColor = '#ff2a55';
        setShadow(14);
        ctx.beginPath();
        ctx.moveTo(l.x1, l.y1);
        ctx.lineTo(l.x2, l.y2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = S.cellSize * 0.34 * alpha;
        ctx.stroke();
      }
      ctx.restore();
    });

    // Красные рикошетящие орбы
    b.ricochets.forEach((r) => {
      r.trail.forEach((pt, idx) => {
        const ratio = (idx + 1) / r.trail.length;
        ctx.fillStyle = `rgba(255, 59, 48, ${ratio * 0.45})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r.radius * ratio * 0.78, 0, Math.PI * 2);
        ctx.fill();
      });
      if (S.settings.glowEffects) {
        const glow = Bake.getGlowDisc('#ff3b30', r.radius + 10);
        ctx.drawImage(glow.canvas, r.x - glow.cx, r.y - glow.cy);
      }
      ctx.fillStyle = '#ff2a55';
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
    });

    // Молния столкновения в интро, радужном яблоке и при усилении
    const bolts = [];
    if (b.subState === 'intro' && b.clashTriggered && now - b.subStartAt < 6050 && b.clashBolt.length > 1) {
      bolts.push({ pts: b.clashBolt, alpha: clamp(1 - (now - b.subStartAt - 5500) / 550, 0, 1) });
    }
    if (b.subState === 'rainbow_cutscene' && b.rainbowApple && now < b.rainbowApple.boltUntil && b.clashBolt.length > 1) {
      bolts.push({ pts: b.clashBolt, alpha: clamp((b.rainbowApple.boltUntil - now) / 680, 0, 1) });
    }
    if (b.subState === 'powerup' && now - b.subStartAt < 500) {
      b.powerBolts.forEach((pb) => bolts.push({ pts: pb, alpha: clamp(1 - (now - b.subStartAt) / 500, 0, 1) }));
    }
    bolts.forEach((bt) => {
      if (bt.alpha <= 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(255, 80, 100, ${bt.alpha})`;
      ctx.lineWidth = 7;
      ctx.shadowColor = '#ff3b30';
      setShadow(16);
      ctx.beginPath();
      bt.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${bt.alpha})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    });

    // Воздушные эффекты Фазы 2: Шар «?», общие метеоры/молнии/орбиталки, глаза Хоумлендера, огонёк сгорания, телекинез стен
    if (b.subState === 'phase2' && b.p2) {
      const p2 = b.p2;

      if (p2.cycleStage === 'clamp_window' && b.segments.length > 0) {
        const bh = b.segments[0];
        const bx = (bh.x + 0.5) * S.cellSize;
        const by = (bh.y + 0.5) * S.cellSize;
        const pulse = 1 + Math.sin(now * 0.02) * 0.14;
        ctx.save();
        ctx.strokeStyle = '#ffd60a';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(bx, by, S.cellSize * 1.4 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffd60a';
        ctx.font = 'bold 11px "Chakra Petch", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('⚡ ПЕРЕКРОЙ!', bx, by - S.cellSize * 1.75);
        ctx.restore();
      }

      // Общие метеоры, молнии и орбитальные лучи с неба (включая глобальный удар по центру)
      Fn.drawSharedMeteorsAir(p2.meteors, now, 80);
      Fn.drawSharedLightningAir(p2.lightningWaves, now, 340);
      Fn.drawSharedOrbitalsAir(p2.orbitals, now, 40);

      // Безвредный визуальный огонёк догорающего серого яблока (не ранит игрока)
      p2.burnedEmbers.forEach((em) => {
        const life = clamp((em.until - now) / 550, 0, 1);
        const flicker = Math.sin(now * 0.045 + em.x) * 2.5;
        ctx.save();
        ctx.globalAlpha = life;
        // Пепельное яблоко + слоистое пламя
        ctx.fillStyle = `rgba(30, 18, 22, ${0.8 * life})`;
        ctx.beginPath();
        ctx.arc(em.x, em.y + 2, S.cellSize * 0.28 * (0.4 + life * 0.6), 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff3b30';
        ctx.shadowColor = '#ff5722';
        setShadow(10);
        ctx.beginPath();
        ctx.ellipse(em.x + flicker * 0.35, em.y - (1 - life) * 7, S.cellSize * 0.38 * life, S.cellSize * 0.56 * life, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff9500';
        ctx.beginPath();
        ctx.ellipse(em.x - flicker * 0.25, em.y - (1 - life) * 9, S.cellSize * 0.24 * life, S.cellSize * 0.4 * life, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffd60a';
        ctx.beginPath();
        ctx.arc(em.x, em.y - (1 - life) * 8, S.cellSize * 0.14 * life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Глаза Хоумлендера — парные сфокусированные лучи прямо из зрачков головы Красной Змеи
      const headLive = b.segments[0];
      const headPrev = b.prevSegments[0] || headLive;
      const moveProgLive = clamp((now - b.lastMoveAt) / b.moveTickMs, 0, 1);
      const liveBx = headLive ? (lerp(headPrev.x, headLive.x, moveProgLive) + 0.5) * S.cellSize : 0;
      const liveBy = headLive ? (lerp(headPrev.y, headLive.y, moveProgLive) + 0.5) * S.cellSize : 0;
      const dLen = Math.hypot(b.dir.x, b.dir.y) || 1;
      const fx = b.dir.x / dLen;
      const fy = b.dir.y / dLen;
      const ppx = -fy;
      const ppy = fx;
      const eyeF = S.cellSize * 0.14;
      const eyeScale = 0.82 / 0.78;
      const eyeS = S.cellSize * 0.19 * eyeScale;
      const eyeR = Math.max(2.3, S.cellSize * 0.13 * eyeScale);

      p2.eyeBeams.forEach((eb) => {
        const el = now - eb.spawnAt;
        const isWarn = el < eb.warnMs;
        const originX = headLive ? liveBx : eb.bx;
        const originY = headLive ? liveBy : eb.by;
        ctx.save();
        [1, -1].forEach((side) => {
          const sx = originX + fx * (eyeF + eyeR * 0.35) + ppx * eyeS * side;
          const sy = originY + fy * (eyeF + eyeR * 0.35) + ppy * eyeS * side;
          if (isWarn) {
            const wt = clamp(el / eb.warnMs, 0, 1);
            ctx.fillStyle = `rgba(255, 69, 58, ${0.5 + wt * 0.5})`;
            ctx.shadowColor = '#ff3b30';
            setShadow(10 + wt * 8);
            ctx.beginPath();
            ctx.arc(sx, sy, eyeR * (0.9 + wt * 0.6), 0, Math.PI * 2);
            ctx.fill();

            ctx.shadowBlur = 0;
            ctx.strokeStyle = `rgba(255, 214, 10, ${0.4 + wt * 0.45})`;
            ctx.lineWidth = 1.6;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(eb.ax, eb.ay);
            ctx.stroke();
            ctx.setLineDash([]);
          } else {
            const a = clamp(1 - (el - eb.warnMs) / eb.fireMs, 0, 1);
            ctx.lineCap = 'round';
            // 1) Внешнее алое свечение
            ctx.strokeStyle = `rgba(255, 30, 50, ${a * 0.62})`;
            ctx.lineWidth = 10 * a;
            ctx.shadowColor = '#ff2a55';
            setShadow(18);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(eb.ax, eb.ay);
            ctx.stroke();

            // 2) Огненно-золотой внутренний слой
            ctx.strokeStyle = `rgba(255, 195, 45, ${a * 0.92})`;
            ctx.lineWidth = 5 * a;
            ctx.stroke();

            // 3) Слепящее белое ядро
            ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
            ctx.lineWidth = 2.1 * a;
            ctx.stroke();

            // Вспышка прямо на зрачке и на цели
            ctx.fillStyle = `rgba(255, 240, 170, ${a})`;
            ctx.beginPath();
            ctx.arc(sx, sy, eyeR * (1.2 + a * 0.6), 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(eb.ax, eb.ay, S.cellSize * 0.55 * a, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        ctx.restore();
      });

      // Наказывающие лазеры
      p2.punishLasers.forEach((pl) => {
        const a = clamp((pl.until - now) / 380, 0, 1);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 30, 60, ${a})`;
        ctx.lineWidth = S.cellSize * 0.95 * a;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pl.x1, pl.y1);
        ctx.lineTo(pl.x2, pl.y2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
        ctx.lineWidth = S.cellSize * 0.35 * a;
        ctx.stroke();
        ctx.restore();
      });

      // Куски стен от телекинеза (запечённый спрайт!)
      if (p2.wallThrows.length > 0) {
        const wcSp = Bake.getWallChunkSprite(S.cellSize);
        p2.wallThrows.forEach((wt) => {
          ctx.save();
          ctx.translate(wt.x, wt.y);
          ctx.rotate(wt.rot);
          ctx.drawImage(wcSp.canvas, -wcSp.cx, -wcSp.cy);
          ctx.restore();
        });
      }

      // Переливающийся рикошетящий Шар «?» (Фаза 2)
      if (p2.mysteryOrb) {
        drawMysteryOrbEntity(p2.mysteryOrb, now);
      }
    }

    // Воздушные эффекты Фазы 3 (3.1, 3.2, 3.3, распад и финальное яблоко)
    if (b.p3) {
      drawBossPhase3Air(now, b);
    }
  }

  function drawMysteryOrbEntity(orb, now) {
    const hue = (now * 0.35) % 360;
    ctx.save();
    if (orb.trail) {
      orb.trail.forEach((pt, idx) => {
        const r = (idx + 1) / orb.trail.length;
        ctx.fillStyle = `hsla(${(hue + idx * 25) % 360}, 95%, 60%, ${r * 0.32})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, orb.radius * r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    const orbData = Bake.getMysteryOrbFrames(orb.radius);
    const frameIdx = Math.floor(hue / 22.5) & 15;
    ctx.drawImage(orbData.frames[frameIdx], orb.x - orbData.cx, orb.y - orbData.cy);
    ctx.restore();
  }

  function drawBossPhase3Air(now, b) {
    const p3 = b.p3;
    if (!p3) return;

    // Летящие обломки пробитой стены при глитч-прорыве и в коридоре
    if (p3.breachChunks && p3.breachChunks.length > 0) {
      p3.breachChunks.forEach((ch) => {
        const a = clamp(1 - (now - ch.bornAt) / ch.lifeMs, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(ch.x, ch.y);
        ctx.rotate(ch.rot);
        ctx.fillStyle = ch.color;
        ctx.fillRect(-ch.size / 2, -ch.size / 2, ch.size, ch.size * 0.8);
        ctx.restore();
      });
    }

    if (b.subState === 'phase3_2_intro') {
      const el = now - p3.glitchStartAt;
      const headPt = b.bossPxOverride && b.bossPxOverride[0];
      if (headPt) {
        ctx.save();
        for (let k = 0; k < 4; k++) {
          const ang = (now * 0.02 + (Math.PI * 2 * k) / 4) % (Math.PI * 2);
          ctx.strokeStyle = k % 2 === 0 ? '#00e5ff' : '#ff2e63';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(headPt.x, headPt.y);
          ctx.lineTo(headPt.x + Math.cos(ang) * 28, headPt.y + Math.sin(ang) * 28);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (el >= 1650 && el < 2150) {
        const t = (el - 1650) / 500;
        ctx.save();
        ctx.strokeStyle = `rgba(0, 229, 255, ${(1 - t) * 0.85})`;
        ctx.lineWidth = 4 * (1 - t);
        ctx.beginPath();
        ctx.arc((BOSS_XMAX + 0.8) * S.cellSize, 15 * S.cellSize, 20 + t * 140, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (b.subState === 'phase3_1') {
      if (p3.mysteryOrb) drawMysteryOrbEntity(p3.mysteryOrb, now);
      Fn.drawSharedLightningAir(p3.lightningWaves, now, 340);
      Fn.drawSharedOrbitalsAir(p3.orbitals, now, 40);

      if (p3.ram && (p3.ram.phase === 'windup' || p3.ram.phase === 'aim')) {
        const ram = p3.ram;
        ctx.save();
        if (ram.phase === 'windup' && b.segments[0]) {
          const rx = (b.segments[0].x + 0.5) * S.cellSize;
          const ry = (b.segments[0].y + 0.5) * S.cellSize;
          ctx.strokeStyle = p3.miniWon ? '#00e5ff' : '#ff3b30';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(rx, ry, S.cellSize * (1.5 - clamp((now - ram.startAt) / 650, 0, 1)), 0, Math.PI * 2);
          ctx.stroke();
        } else if (ram.phase === 'aim') {
          ctx.strokeStyle = p3.miniWon ? 'rgba(0, 229, 255, 0.85)' : 'rgba(255, 59, 48, 0.85)';
          ctx.lineWidth = 3.5;
          ctx.setLineDash([10, 6]);
          ctx.beginPath();
          ctx.moveTo(ram.aimX1, ram.aimY1);
          ctx.lineTo(ram.aimX2, ram.aimY2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    if (b.subState === 'phase3_2') {
      if (p3.corridorStreaks) {
        p3.corridorStreaks.forEach((st) => {
          ctx.strokeStyle = st.col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(st.x, st.y);
          ctx.lineTo(st.x + st.len, st.y);
          ctx.stroke();
        });
      }
      if (now < p3.glitchPushUntil && S.snake[0]) {
        const p = clamp((p3.glitchPushUntil - now) / 950, 0, 1);
        ctx.save();
        ctx.strokeStyle = `rgba(0, 229, 255, ${p * 0.85})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc((S.snake[0].x + 0.5) * S.cellSize, (S.snake[0].y + 0.5) * S.cellSize, (1 - p) * 110 + 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      p3.escapeOrbs.forEach((orb) => drawMysteryOrbEntity(orb, now));
      p3.escapeShots.forEach((es) => {
        ctx.save();
        ctx.fillStyle = '#ff2a55';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(es.x - es.radius * 1.6, es.y);
        ctx.lineTo(es.x + es.radius, es.y - es.radius * 0.85);
        ctx.lineTo(es.x + es.radius, es.y + es.radius * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
      const headPx = b.bossPxOverride ? b.bossPxOverride[0] : b.segments[0] ? { x: (b.segments[0].x + 0.5) * S.cellSize, y: (b.segments[0].y + 0.5) * S.cellSize } : null;
      if (headPx) {
        ctx.save();
        ctx.fillStyle = '#00e5ff';
        ctx.font = 'bold 12px "Chakra Petch", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`ИГРЫ: ${p3.escapeWins}/${p3.escapeTotal}`, headPx.x, headPx.y - S.cellSize * 1.45);
        ctx.restore();
      }
    }

    if (b.subState === 'phase3_3') {
      // Стационарные кости Санса (ограда перед боссом) + наконечники пилонов
      p3.boneFence.forEach((bf) => {
        Fn.drawBoneSegment(bf.xPx, bf.y1, bf.xPx, bf.y2, false);
        ctx.save();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(bf.xPx - 6, bf.y1 - 2, 12, 5);
        ctx.fillRect(bf.xPx - 6, bf.y2 - 3, 12, 5);
        ctx.restore();
      });

      // Подвижные кости Санса
      p3.bones.forEach((bn) => {
        if (bn.startAt && now < bn.startAt) return;
        if (bn.horizontal) {
          if (bn.gapMin > bn.yMinPx + 4) Fn.drawBoneSegment(bn.x, bn.yMinPx, bn.x, bn.gapMin, false);
          if (bn.gapMax < bn.yMaxPx - 4) Fn.drawBoneSegment(bn.x, bn.gapMax, bn.x, bn.yMaxPx, false);
        } else {
          if (bn.gapMin > bn.xMinPx + 4) Fn.drawBoneSegment(bn.xMinPx, bn.y, bn.gapMin, bn.y, true);
          if (bn.gapMax < bn.xMaxPx - 4) Fn.drawBoneSegment(bn.gapMax, bn.y, bn.xMaxPx, bn.y, true);
        }
      });

      // Минос Прайм: "JUDGEMENT!"
      if (p3.judgements) {
        p3.judgements.forEach((j) => {
          const el = now - j.startTime;
          if (el < 0) return;
          ctx.save();
          if (!j.boomed) {
            const p = clamp(el / j.warnMs, 0, 1);
            ctx.strokeStyle = '#00e5ff';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.arc(j.cx, j.cy, j.radius * (1.2 - p * 0.2), 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 11px "Chakra Petch", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('JUDGEMENT!', j.cx, j.cy - j.radius - 6);
          } else {
            const bt = clamp((j.boomUntil - now) / 380, 0, 1);
            ctx.fillStyle = `rgba(0, 229, 255, ${bt * 0.45})`;
            ctx.beginPath();
            ctx.arc(j.cx, j.cy, j.radius, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });
      }

      // Рокочущий Рыцарь: разрезы экрана + мечи-звёзды
      if (p3.knightSlashes) {
        p3.knightSlashes.forEach((ks) => {
          const el = now - ks.startTime;
          if (el < 0) return;
          ctx.save();
          if (el < ks.warnMs) {
            ctx.strokeStyle = 'rgba(255, 42, 85, 0.72)';
            ctx.lineWidth = 2;
            ctx.setLineDash([9, 6]);
            ctx.beginPath();
            ctx.moveTo(ks.x1, ks.y1);
            ctx.lineTo(ks.x2, ks.y2);
            ctx.stroke();
          } else {
            const ct = clamp(1 - (el - ks.warnMs) / ks.cutMs, 0, 1);
            ctx.strokeStyle = `rgba(255, 255, 255, ${ct})`;
            ctx.lineWidth = 8 * ct;
            ctx.beginPath();
            ctx.moveTo(ks.x1, ks.y1);
            ctx.lineTo(ks.x2, ks.y2);
            ctx.stroke();
            ctx.strokeStyle = `rgba(255, 42, 85, ${ct})`;
            ctx.lineWidth = 3;
            ctx.stroke();
          }
          ctx.restore();
        });
      }
      if (p3.knightStars) {
        p3.knightStars.forEach((st) => Fn.drawStarSword(st.x, st.y, st.size, st.rot, st.crimson));
      }

      // Падающие ледяные осколки града
      if (p3.hailDrops) {
        p3.hailDrops.forEach((hd) => {
          const el = now - hd.startAt;
          if (el < hd.warnMs) return;
          ctx.save();
          ctx.translate(hd.x, hd.y);
          ctx.fillStyle = '#38bdf8';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, 12);
          ctx.lineTo(-5, -8);
          ctx.lineTo(5, -8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });
      }

      // Проклятое зелёное пламя Спазматизма (3.3)
      if (p3.flameCones) {
        p3.flameCones.forEach((fc) => {
          const el = now - fc.startAt;
          if (el < 0) return;
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(fc.ox, fc.oy);
          ctx.arc(fc.ox, fc.oy, fc.length, fc.angle - fc.spread, fc.angle + fc.spread);
          ctx.closePath();
          if (el < fc.warnMs) {
            ctx.strokeStyle = 'rgba(34, 197, 94, 0.78)';
            ctx.lineWidth = 2;
            ctx.setLineDash([7, 5]);
            ctx.stroke();
          } else {
            const act = clamp(1 - (el - fc.warnMs) / fc.activeMs, 0.25, 1);
            ctx.fillStyle = `rgba(34, 197, 94, ${0.52 * act})`;
            ctx.fill();
            ctx.strokeStyle = `rgba(187, 247, 208, ${0.85 * act})`;
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
          ctx.restore();
        });
      }

      // Гастер-бластеры (общий спрайт и луч; на Аду — подсветка смены угла)
      p3.blasters.forEach((gb) => {
        const el = now - gb.spawnedAt;
        if (el < 0) return;
        const isCharging = el < gb.chargeDuration;
        const isFiring = el >= gb.chargeDuration && el < gb.chargeDuration + gb.beamDuration;
        if (isCharging) {
          ctx.save();
          ctx.strokeStyle = gb.feinted
            ? `rgba(255, 214, 10, ${0.55 + (el / gb.chargeDuration) * 0.45})`
            : `rgba(255, 59, 48, ${0.35 + (el / gb.chargeDuration) * 0.55})`;
          ctx.lineWidth = gb.feinted ? 3 : 2;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(gb.x, gb.y);
          ctx.lineTo(gb.x + Math.cos(gb.angle) * 900, gb.y + Math.sin(gb.angle) * 900);
          ctx.stroke();
          ctx.restore();
        } else if (isFiring) {
          const beamT = 1 - (el - gb.chargeDuration) / gb.beamDuration;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.strokeStyle = `rgba(0, 199, 255, ${beamT})`;
          ctx.lineWidth = S.cellSize * 1.35 * (0.6 + 0.4 * beamT);
          ctx.beginPath();
          ctx.moveTo(gb.x, gb.y);
          ctx.lineTo(gb.x + Math.cos(gb.angle) * 900, gb.y + Math.sin(gb.angle) * 900);
          ctx.stroke();
          ctx.strokeStyle = `rgba(255, 255, 255, ${beamT})`;
          ctx.lineWidth = S.cellSize * 0.65 * (0.6 + 0.4 * beamT);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.translate(gb.x, gb.y);
        ctx.rotate(gb.angle);
        if (SPRITES.gasterBlaster.complete && SPRITES.gasterBlaster.naturalWidth > 0) {
          ctx.drawImage(SPRITES.gasterBlaster, -22, -20, 44, 40);
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-15, -13, 30, 26);
        }
        ctx.restore();
      });

      // Ножи и бетоноукладчик остановки времени
      p3.knives.forEach((kn) => {
        ctx.save();
        if (now - kn.spawnedAt < kn.warnMs) {
          ctx.strokeStyle = kn.isRoller ? 'rgba(255, 214, 10, 0.7)' : 'rgba(255, 45, 45, 0.6)';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(kn.x, kn.y);
          ctx.lineTo(kn.x + Math.cos(kn.angle) * 500, kn.y + Math.sin(kn.angle) * 500);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.translate(kn.x, kn.y);
        ctx.rotate(kn.angle);
        if (kn.isRoller) {
          Fn.drawRoadRollerBody(true);
        } else {
          ctx.fillStyle = '#e8eef5';
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(-4, -4);
          ctx.lineTo(-4, 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      });

      Fn.drawSharedMeteorsAir(p3.meteors, now, 80);
      Fn.drawSharedLightningAir(p3.lightningWaves, now, 340);
      Fn.drawSharedOrbitalsAir(p3.orbitals, now, 40);

      // Лазеры из глаз Хоумлендера по заданной траектории (эскалация <= 75% / 50% / 25%)
      if (p3.eyeSweeps && p3.eyeSweeps.length > 0 && b.segments[0]) {
        const originX = b.bossPxOverride && b.bossPxOverride[0] ? b.bossPxOverride[0].x : (b.segments[0].x + 0.5) * S.cellSize;
        const originY = b.bossPxOverride && b.bossPxOverride[0] ? b.bossPxOverride[0].y : (b.segments[0].y + 0.5) * S.cellSize;
        const dLen = Math.hypot(b.dir.x, b.dir.y) || 1;
        const fx = b.dir.x / dLen;
        const fy = b.dir.y / dLen;
        const ppx = -fy;
        const ppy = fx;
        const eyeF = S.cellSize * 0.14;
        const eyeS = S.cellSize * 0.2;
        const eyeR = Math.max(2.4, S.cellSize * 0.14);

        p3.eyeSweeps.forEach((es) => {
          const el = now - es.startAt;
          if (el < 0) return;
          const isWarn = el < es.warnMs;
          ctx.save();
          // Пунктирная кривая траектории развёртки лазера (вкл. зигзаг-возврат на Аду!)
          ctx.strokeStyle = es.zigzag
            ? (isWarn ? 'rgba(191, 90, 242, 0.72)' : 'rgba(191, 90, 242, 0.28)')
            : (isWarn ? 'rgba(255, 214, 10, 0.55)' : 'rgba(255, 69, 58, 0.22)');
          ctx.lineWidth = isWarn ? 2.2 : 1.2;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          const steps = es.zigzag ? 24 : 16;
          for (let s = 0; s <= steps; s++) {
            const st = s / steps;
            const pt = Fn.evalPhase3EyeSweepPos
              ? Fn.evalPhase3EyeSweepPos(es, st)
              : {
                  x: lerp(es.x1, es.x2, st) + Math.sin(st * Math.PI) * es.sweepOffset * 0.55,
                  y: lerp(es.y1, es.y2, st) + Math.sin(st * Math.PI) * es.sweepOffset * 0.35,
                };
            if (s === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.stroke();
          ctx.setLineDash([]);

          if (isWarn) {
            const wt = clamp(el / es.warnMs, 0, 1);
            ctx.strokeStyle = es.zigzag ? `rgba(191, 90, 242, ${0.55 + wt * 0.45})` : `rgba(255, 59, 48, ${0.5 + wt * 0.5})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(es.x1, es.y1, S.cellSize * 0.7, 0, Math.PI * 2);
            ctx.stroke();
            [1, -1].forEach((side) => {
              const sx = originX + fx * (eyeF + eyeR * 0.35) + ppx * eyeS * side;
              const sy = originY + fy * (eyeF + eyeR * 0.35) + ppy * eyeS * side;
              ctx.fillStyle = `rgba(255, 59, 48, ${0.55 + wt * 0.45})`;
              ctx.beginPath();
              ctx.arc(sx, sy, eyeR * (0.9 + wt * 0.6), 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = `rgba(255, 214, 10, ${0.35 + wt * 0.45})`;
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(sx, sy);
              ctx.lineTo(es.x1, es.y1);
              ctx.stroke();
            });
          } else {
            const ft = clamp((el - es.warnMs) / es.fireMs, 0, 1);
            const curPt = Fn.evalPhase3EyeSweepPos
              ? Fn.evalPhase3EyeSweepPos(es, ft)
              : {
                  x: lerp(es.x1, es.x2, ft) + Math.sin(ft * Math.PI) * es.sweepOffset * 0.55,
                  y: lerp(es.y1, es.y2, ft) + Math.sin(ft * Math.PI) * es.sweepOffset * 0.35,
                };
            const curTx = curPt.x;
            const curTy = curPt.y;
            [1, -1].forEach((side) => {
              const sx = originX + fx * (eyeF + eyeR * 0.35) + ppx * eyeS * side;
              const sy = originY + fy * (eyeF + eyeR * 0.35) + ppy * eyeS * side;
              ctx.lineCap = 'round';
              ctx.strokeStyle = 'rgba(255, 30, 50, 0.72)';
              ctx.lineWidth = 10;
              ctx.beginPath();
              ctx.moveTo(sx, sy);
              ctx.lineTo(curTx, curTy);
              ctx.stroke();
              ctx.strokeStyle = 'rgba(255, 195, 45, 0.94)';
              ctx.lineWidth = 5;
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2.1;
              ctx.stroke();
            });
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(curTx, curTy, S.cellSize * 0.36, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });
      }

      // Блоки Тетриса (3.3)
      if (p3.tetrisBlocks && p3.tetrisBlocks.length > 0) {
        p3.tetrisBlocks.forEach((tb) => {
          if (now < tb.startAt + tb.warnMs) return;
          const px = tb.x * S.cellSize;
          const py = tb.curY * S.cellSize;
          ctx.save();
          for (let dy = 0; dy < tb.h; dy++) {
            for (let dx = 0; dx < tb.w; dx++) {
              const cx = px + dx * S.cellSize;
              const cy = py + dy * S.cellSize;
              ctx.fillStyle = tb.color;
              ctx.fillRect(cx + 1, cy + 1, S.cellSize - 2, S.cellSize - 2);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
              ctx.fillRect(cx + 1, cy + 1, S.cellSize - 2, 3);
            }
          }
          ctx.restore();
        });
      }

      // Червь-вирус (оригинальная отрисовка из render_events)
      if (p3.virusWorms && p3.virusWorms.length > 0 && Fn.drawSharedVirusWorm) {
        p3.virusWorms.forEach((vw) => Fn.drawSharedVirusWorm(vw, now));
      }

      // Чёрная дыра и камни разлома (оригинальная отрисовка из render_events)
      if (p3.blackHoles && p3.blackHoles.length > 0 && Fn.drawSharedBlackHoleAir) {
        p3.blackHoles.forEach((bhObj) => Fn.drawSharedBlackHoleAir(bhObj, now));
      }
      if (p3.rifts && p3.rifts.length > 0 && Fn.drawSharedRiftAir) {
        p3.rifts.forEach((rf) => Fn.drawSharedRiftAir(rf.rocks, now));
      }

      // Лепестки Флауи (оригинальная отрисовка + знак спиральной закрутки на Аду)
      if (p3.floweyRings && p3.floweyRings.length > 0 && Fn.drawSharedFloweyPetals) {
        p3.floweyRings.forEach((fr) => {
          if (now < fr.startAt) return;
          if (now - fr.startAt < fr.holdMs) {
            ctx.save();
            ctx.strokeStyle = fr.spinSpeed ? 'rgba(249, 115, 22, 0.72)' : 'rgba(253, 224, 71, 0.55)';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.arc(fr.cx, fr.cy, fr.curR, 0, Math.PI * 2);
            ctx.stroke();
            if (fr.spinSpeed) {
              ctx.setLineDash([]);
              const spinDir = Math.sign(fr.spinSpeed);
              for (let k = 0; k < 2; k++) {
                const a0 = now * 0.004 * spinDir + k * Math.PI;
                const a1 = a0 + 0.45 * spinDir;
                ctx.strokeStyle = '#fb923c';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(fr.cx, fr.cy, fr.curR * 0.78, Math.min(a0, a1), Math.max(a0, a1));
                ctx.stroke();
              }
            }
            ctx.restore();
          }
          Fn.drawSharedFloweyPetals(fr.petals, now);
        });
      }

      // Зомби PvZ (оригинальный спрайтовый рендер + телеграф смены дорожки на Аду)
      if (p3.pvzZombies && p3.pvzZombies.length > 0 && Fn.drawPvzSpriteFrame) {
        const sortedZ = p3.pvzZombies.slice().sort((a, b) => a.y - b.y);
        sortedZ.forEach((z) => {
          if (z.startAt && now < z.startAt) return;
          ctx.save();
          ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
          ctx.beginPath();
          ctx.ellipse(z.x, z.y + S.cellSize * 1.35, S.cellSize * 0.95, S.cellSize * 0.32, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          Fn.drawPvzSpriteFrame(z.kind, z.x, z.y, now + z.animPhase, 0, 1);
          if (z.jumpToY !== undefined && !z.jumped && z.jumpWarned) {
            const dirSign = z.jumpToY > z.y ? 1 : -1;
            ctx.save();
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(z.x, z.y);
            ctx.lineTo(z.x, z.jumpToY);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = '#ffd60a';
            ctx.font = 'bold 13px "Chakra Petch", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(dirSign > 0 ? '! ▼' : '! ▲', z.x, z.y - S.cellSize * 1.35);
            ctx.restore();
          }
        });
      }

      // Judgement Cut (оригинальные разрезы Ямато, трещины и осколки стекла)
      if (p3.jcCuts && p3.jcCuts.length > 0 && Fn.drawSharedJudgementCutAir) {
        const fx = FINAL_XMIN * S.cellSize;
        const fy = FINAL_YMIN * S.cellSize;
        const fw = (FINAL_XMAX - FINAL_XMIN + 1) * S.cellSize;
        const fh = (FINAL_YMAX - FINAL_YMIN + 1) * S.cellSize;
        p3.jcCuts.forEach((jc) => {
          if (jc.phase === 'build' && now < jc.phaseAt) return;
          Fn.drawSharedJudgementCutAir(jc, now, fx, fy, fw, fh);
        });
      }

      // Ударные волны Хоумлендера (оригинальная отрисовка)
      if (p3.shockwaves && p3.shockwaves.length > 0 && Fn.drawSharedHomelanderShockwaves) {
        Fn.drawSharedHomelanderShockwaves(p3.shockwaves, now);
      }

      // Теневой клон-змейка (оригинальная отрисовка с дымом и глазами)
      if (p3.shadowClones && p3.shadowClones.length > 0 && Fn.drawSharedShadowClone) {
        p3.shadowClones.forEach((sc) => Fn.drawSharedShadowClone(sc, now));
      }

      // Снайперский прицел, рельса и взрывы (оригинальная отрисовка)
      if (p3.snipers && p3.snipers.length > 0 && Fn.drawSharedSniper) {
        p3.snipers.forEach((sn) => {
          if (now >= sn.startAt) Fn.drawSharedSniper(sn, now);
        });
      }

      // Тревожное свечение по краям финальной арены при Стамине < 25%
      if (p3.stamina < 25 && p3.bhStage === 'barrage') {
        const pulse = 0.08 + Math.abs(Math.sin(now * 0.012)) * 0.14;
        ctx.save();
        ctx.strokeStyle = `rgba(225, 29, 72, ${pulse * 3})`;
        ctx.lineWidth = 10;
        ctx.strokeRect(
          FINAL_XMIN * S.cellSize + 5,
          FINAL_YMIN * S.cellSize + 5,
          (FINAL_XMAX - FINAL_XMIN + 1) * S.cellSize - 10,
          (FINAL_YMAX - FINAL_YMIN + 1) * S.cellSize - 10
        );
        ctx.restore();
      }

      // Полоса прицела последнего отчаянного рывка на 1% стамины
      if (p3.bhStage === 'dash_warn' && p3.finalDash) {
        const fd = p3.finalDash;
        const el = now - fd.startAt;
        const locked = el >= (fd.trackMs || 580);
        const pulse = 0.55 + Math.abs(Math.sin(now * 0.032)) * 0.45;
        ctx.save();
        ctx.strokeStyle = fd.feinted
          ? `rgba(191, 90, 242, ${0.7 + pulse * 0.3})`
          : locked
          ? `rgba(74, 222, 128, ${pulse * 0.9})`
          : `rgba(255, 214, 10, ${pulse})`;
        ctx.lineWidth = S.cellSize * 0.98;
        ctx.lineCap = 'round';
        ctx.setLineDash([14, 8]);
        ctx.lineDashOffset = -(now * 0.08);
        ctx.beginPath();
        ctx.moveTo(fd.sx, fd.sy);
        ctx.lineTo(fd.ex, fd.ey);
        ctx.stroke();
        ctx.setLineDash([]);

        const midX = (fd.sx + fd.ex) / 2;
        const midY = (fd.sy + fd.ey) / 2;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = fd.feinted ? '#d946ef' : locked ? '#4ade80' : '#ffd60a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(midX - 140, midY - 46, 280, 36, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = fd.feinted ? '#f0abfc' : locked ? '#86efac' : '#ffd60a';
        ctx.font = '800 12.5px "Chakra Petch", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(fd.feinted ? '🎭 ФИНТ! ПОДСТАВЬ ХВОСТ!' : '⚡ ПОДСТАВЬ ХВОСТ / ТЕЛО!', midX, midY - 29);
        ctx.fillStyle = '#fca5a5';
        ctx.font = '700 10.5px "Chakra Petch", monospace';
        ctx.fillText('БЕРЕГИ ГОЛОВУ!', midX, midY - 15);
        ctx.restore();
      }

      // Над-боссовая шкала стамины в мире игры
      if (b.segments[0]) {
        const bx = b.bossPxOverride ? b.bossPxOverride[0].x : (b.segments[0].x + 0.5) * S.cellSize;
        const by = (b.bossPxOverride ? b.bossPxOverride[0].y : (b.segments[0].y + 0.5) * S.cellSize) - S.cellSize * 1.9;
        const w = 68;
        const pct = clamp(p3.stamina / 100, 0.01, 1);
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(bx - w / 2, by, w, 9);
        ctx.fillStyle = pct <= 0.12 ? '#ffd60a' : '#ff2a55';
        ctx.fillRect(bx - w / 2 + 1.5, by + 1.5, (w - 3) * pct, 6);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - w / 2, by, w, 9);
        if (p3.escalationTier >= 1) {
          ctx.fillStyle = p3.escalationTier >= 3 ? '#ffd60a' : p3.escalationTier === 2 ? '#ff6b6b' : '#ffb703';
          ctx.font = 'bold 10px "Chakra Petch", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(p3.escalationTier >= 3 ? '☄️ КРАХ!' : p3.escalationTier === 2 ? '🔥 50%' : '⚡ 75%', bx, by - 4);
        }
        ctx.restore();
      }
    }

    if (b.subState === 'phase3_dissolve') {
      const el = now - p3.dissolveStartAt;
      // Вспышки трещин на распадающемся сегменте + финальная фраза босса
      if (b.bossPxOverride && b.bossPxOverride.length > 0 && el < 2350) {
        const headPt = b.bossPxOverride[0];
        ctx.save();
        if (el >= 750) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(headPt.x, headPt.y, S.cellSize * (0.75 + Math.sin(now * 0.05) * 0.25), 0, Math.PI * 2);
          ctx.stroke();
        }
        const quote = el < 1300 ? 'НЕ... ВОЗМОЖНО...' : 'ЭТО... КОНЕЦ?..';
        ctx.textAlign = 'center';
        ctx.font = '800 13px "Chakra Petch", monospace';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(quote, headPt.x + 1, headPt.y - S.cellSize * 1.45 + 1);
        ctx.fillStyle = el < 1300 ? '#ffffff' : '#ffd60a';
        ctx.fillText(quote, headPt.x, headPt.y - S.cellSize * 1.45);
        ctx.restore();
      }

      p3.dissolveShards.forEach((sh) => {
        const a = clamp(1 - (now - sh.bornAt) / sh.lifeMs, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = sh.col;
        ctx.beginPath();
        ctx.moveTo(0, -sh.size * 0.65);
        ctx.lineTo(sh.size * 0.5, 0);
        ctx.lineTo(0, sh.size * 0.65);
        ctx.lineTo(-sh.size * 0.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      const centerPos = {
        x: Math.floor((FINAL_XMIN + FINAL_XMAX - 6) / 2),
        y: Math.floor((FINAL_YMIN + FINAL_YMAX) / 2),
      };
      const ax = ((p3.victoryApple ? p3.victoryApple.x : centerPos.x) + 0.5) * S.cellSize;
      const ay = ((p3.victoryApple ? p3.victoryApple.y : centerPos.y) + 0.5) * S.cellSize;

      // Стадия C: небесный радужный столб света перед появлением яблока
      if (el >= 2350 && !p3.victoryApple) {
        const rayT = clamp((el - 2350) / 850, 0, 1);
        const hue = (now * 0.35) % 360;
        ctx.save();
        const pillarW = S.cellSize * (3.6 - rayT * 2.2);
        const pGrad = ctx.createLinearGradient(ax - pillarW, 0, ax + pillarW, 0);
        pGrad.addColorStop(0, 'rgba(255,255,255,0)');
        pGrad.addColorStop(0.5, `hsla(${hue}, 100%, 72%, ${0.65 * rayT})`);
        pGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = pGrad;
        ctx.fillRect(ax - pillarW, FINAL_YMIN * S.cellSize, pillarW * 2, (FINAL_YMAX - FINAL_YMIN + 1) * S.cellSize);
        for (let r = 0; r < 6; r++) {
          const ang = now * 0.002 + (Math.PI * 2 * r) / 6;
          ctx.strokeStyle = `hsla(${(hue + r * 40) % 360}, 100%, 70%, ${0.6 * rayT})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax + Math.cos(ang) * 95 * (1.2 - rayT * 0.5), ay + Math.sin(ang) * 95 * (1.2 - rayT * 0.5));
          ctx.stroke();
        }
        ctx.restore();
      }

      if (p3.victoryApple) {
        const hue = (now * 0.25) % 360;
        const rad = S.cellSize * 0.56 + Math.sin(now * 0.008) * 2.2;
        ctx.save();
        for (let r = 0; r < 8; r++) {
          const ang = now * 0.0012 + (Math.PI * 2 * r) / 8;
          ctx.strokeStyle = `hsla(${(hue + r * 45) % 360}, 95%, 65%, 0.32)`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax + Math.cos(ang) * S.cellSize * 3.4, ay + Math.sin(ang) * S.cellSize * 3.4);
          ctx.stroke();
        }
        ctx.shadowColor = `hsl(${hue}, 100%, 60%)`;
        setShadow(20);
        const grad = ctx.createRadialGradient(ax - 2, ay - 2, 1, ax, ay, rad);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, `hsl(${hue}, 95%, 60%)`);
        grad.addColorStop(1, `hsl(${(hue + 90) % 360}, 95%, 45%)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ax, ay, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 12px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🌈 СЪЕШЬ ДЛЯ ПОБЕДЫ!', ax, ay - rad - 11);
        ctx.restore();
      }
    }
  }

  function drawBossPizzaIntro(now) {
    if (!S.snakeBoss || S.snakeBoss.subState !== 'pizza_intro') return;
    const b = S.snakeBoss;
    const el = Math.max(0, now - b.subStartAt);

    ctx.save();
    if (el < 2250) {
      // Белый фон Pizza Tower + выдвигающиеся чёрные силуэты (постепенно растворяются в серый/белый)
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      const silFade = el < 1150 ? 1 : clamp(1 - (el - 1150) / 1000, 0, 1);

      // Силуэт игрока слева (0..500 мс)
      if (SPRITES.ptPlayerSil && SPRITES.ptPlayerSil.complete && SPRITES.ptPlayerSil.naturalWidth > 0) {
        const t1 = clamp(el / 480, 0, 1);
        const slideX = lerp(-CANVAS_W * 0.42, 0, U.easeOutCubic(t1));
        const ih = SPRITES.ptPlayerSil.naturalHeight;
        const iw = SPRITES.ptPlayerSil.naturalWidth;
        const dh = (ih / iw) * CANVAS_W;
        const dy = (CANVAS_H - dh) / 2;
        ctx.save();
        ctx.globalAlpha = silFade;
        ctx.drawImage(SPRITES.ptPlayerSil, slideX, dy, CANVAS_W, dh);
        ctx.restore();
      }

      // Силуэт Красной змеи справа (550..1050 мс)
      if (el >= 550 && SPRITES.ptBossSil && SPRITES.ptBossSil.complete && SPRITES.ptBossSil.naturalWidth > 0) {
        const t2 = clamp((el - 550) / 480, 0, 1);
        const slideX = lerp(CANVAS_W * 0.46, 0, U.easeOutCubic(t2));
        const ih = SPRITES.ptBossSil.naturalHeight;
        const iw = SPRITES.ptBossSil.naturalWidth;
        const dh = (ih / iw) * CANVAS_W;
        const dy = (CANVAS_H - dh) / 2;
        ctx.save();
        ctx.globalAlpha = silFade;
        ctx.drawImage(SPRITES.ptBossSil, slideX, dy, CANVAS_W, dh);
        ctx.restore();
      }
    } else {
      // 2250..5300 мс: яркая заставка Pizza Tower VS Red Snake с ударом масштаба и лёгким дрожанием
      const cardEl = el - 2250;
      const slamT = clamp(cardEl / 190, 0, 1);
      const scale = lerp(1.16, 1.0, U.easeOutCubic(slamT));
      const jitX = Math.sin(now * 0.055) * 2.2;
      const jitY = Math.cos(now * 0.073) * 1.8;

      ctx.fillStyle = '#d9381e';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      if (SPRITES.ptTitleCard && SPRITES.ptTitleCard.complete && SPRITES.ptTitleCard.naturalWidth > 0) {
        const iw = SPRITES.ptTitleCard.naturalWidth;
        const ih = SPRITES.ptTitleCard.naturalHeight;
        // Подгоняем по ширине, чтобы весь арт и текст были видны полностью без обрезки
        const dw = CANVAS_W * scale;
        const dh = (ih / iw) * dw;
        ctx.drawImage(
          SPRITES.ptTitleCard,
          (CANVAS_W - dw) / 2 + jitX,
          (CANVAS_H - dh) / 2 + jitY,
          dw,
          dh
        );
      }

      // Белая вспышка в момент появления карточки (первые 280 мс)
      if (cardEl < 280) {
        ctx.fillStyle = `rgba(255, 255, 255, ${1 - cardEl / 280})`;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }
      // Короткий fade-out перед началом боя (последние 250 мс)
      if (el > 5050) {
        ctx.fillStyle = `rgba(255, 255, 255, ${clamp((el - 5050) / 250, 0, 1)})`;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }
    }
    ctx.restore();
  }

  Object.assign(Fn, { drawBossSnakeEntity, drawSnakeBossGround, drawSnakeBossAir, drawMysteryOrbEntity, drawBossPhase3Air, drawBossPizzaIntro });
})(window.SnakeApp);

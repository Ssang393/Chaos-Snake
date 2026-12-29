((App) => {
  'use strict';
  const { C, S, U, Fn } = App;
  const { ctx, SPRITES, BOSS_XMIN, BOSS_XMAX, BOSS_YMIN, BOSS_YMAX, CANVAS_W, CANVAS_H } = C;
  const { clamp, getWorldNow, getGameNow } = U;

  function getArenaBoundsPx() {
    const cs = S.cellSize || 18;
    const x0 = BOSS_XMIN * cs;
    const y0 = BOSS_YMIN * cs;
    const x1 = (BOSS_XMAX + 1) * cs;
    const y1 = (BOSS_YMAX + 1) * cs;
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) * 0.5, cy: (y0 + y1) * 0.5 };
  }

  function isSpriteReady(img) {
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }

  function getWormSprites(w, role, segIdx) {
    const p2 = w.phase >= 2;
    let useCyan = w.glowMode === 'cyan';
    if (w.glowMode === 'dual') {
      useCyan = segIdx % 2 === 0;
    }

    if (role === 'head') {
      // Используем полноценную голову со жвалами (dogHeadP2) во всех фазах, т.к. у dog_head_p1 обрезаны жвалы
      return {
        base: SPRITES.dogHeadP2,
        glow: useCyan ? SPRITES.dogHeadP2GlowCyan : SPRITES.dogHeadP2GlowPurple,
        isP1Head: false,
      };
    }
    if (role === 'tail') {
      return {
        base: p2 ? SPRITES.dogTailP2 : SPRITES.dogTailP1,
        glow: p2
          ? (useCyan ? SPRITES.dogTailP2GlowCyan : SPRITES.dogTailP2GlowPurple)
          : (useCyan ? SPRITES.dogTailP1GlowCyan : SPRITES.dogTailP1GlowPurple),
      };
    }
    return {
      base: p2 ? SPRITES.dogBodyP2 : SPRITES.dogBodyP1,
      glow: p2
        ? (useCyan ? SPRITES.dogBodyP2GlowCyan : SPRITES.dogBodyP2GlowPurple)
        : SPRITES.dogBodyP1Glow,
    };
  }

  const COSMIC_ORB_CACHE = {};
  const DARK_SILHOUETTE_CACHE = new WeakMap();

  function getCosmicOrbSprite(kind) {
    if (COSMIC_ORB_CACHE[kind]) return COSMIC_ORB_CACHE[kind];
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const g = c.getContext('2d');
    const palettes = {
      cyan: ['rgba(165, 243, 252, 0.72)', 'rgba(34, 211, 238, 0.34)', 'rgba(6, 182, 212, 0.10)'],
      teal: ['rgba(153, 246, 228, 0.68)', 'rgba(45, 212, 191, 0.30)', 'rgba(14, 165, 233, 0.09)'],
      purple: ['rgba(233, 213, 255, 0.70)', 'rgba(192, 132, 252, 0.32)', 'rgba(126, 34, 206, 0.10)'],
      magenta: ['rgba(251, 207, 232, 0.68)', 'rgba(244, 114, 182, 0.30)', 'rgba(192, 38, 211, 0.09)'],
    };
    const pal = palettes[kind] || palettes.cyan;
    // Мягкий размытый градиент без резкого шарика в центре
    const grad = g.createRadialGradient(48, 48, 0, 48, 48, 46);
    grad.addColorStop(0, pal[0]);
    grad.addColorStop(0.32, pal[1]);
    grad.addColorStop(0.68, pal[2]);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 96, 96);
    COSMIC_ORB_CACHE[kind] = c;
    return c;
  }

  function getDarkSilhouetteSprite(img) {
    if (!isSpriteReady(img)) return null;
    if (DARK_SILHOUETTE_CACHE.has(img)) return DARK_SILHOUETTE_CACHE.get(img);
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#0f172a';
    g.fillRect(0, 0, c.width, c.height);
    DARK_SILHOUETTE_CACHE.set(img, c);
    return c;
  }

  function wrapCoord(val, span) {
    return ((val % span) + span) % span;
  }

  function drawCalamityCosmicBackdrop(arena, wNow, blend, flashPower, defeatWhiteFrac) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(arena.x0, arena.y0, arena.w, arena.h);
    ctx.clip();

    // Базовое ночное пространство Инфернума + светлая подсветка при выпрыгивании из портала
    const rCenter = Math.round(14 * blend.cyan + 78 * blend.purple + 38 * blend.dark + 115 * (blend.crimson || 0));
    const gCenter = Math.round(92 * blend.cyan + 22 * blend.purple + 14 * blend.dark + 16 * (blend.crimson || 0));
    const bCenter = Math.round(156 * blend.cyan + 125 * blend.purple + 84 * blend.dark + 62 * (blend.crimson || 0));

    const lit = clamp(flashPower || 0, 0, 1);
    const baseSky = ctx.createLinearGradient(arena.x0, arena.y0, arena.x0, arena.y1);
    baseSky.addColorStop(0, `rgba(${Math.round(4 + lit * 38)}, ${Math.round(4 + lit * 84)}, ${Math.round(16 + lit * 125)}, 0.95)`);
    baseSky.addColorStop(0.55, `rgba(${Math.round(rCenter * 0.28 + lit * 55)}, ${Math.round(gCenter * 0.30 + lit * 118)}, ${Math.round(bCenter * 0.40 + lit * 145)}, 0.92)`);
    baseSky.addColorStop(1, `rgba(${Math.round(6 + lit * 42)}, ${Math.round(10 + lit * 92)}, ${Math.round(22 + lit * 110)}, 0.96)`);
    ctx.fillStyle = baseSky;
    ctx.fillRect(arena.x0, arena.y0, arena.w, arena.h);

    // Плавные облака туманности (также текут бесконечно по горизонтали)
    const nebulaClouds = [
      { speedX: 0.022, yFrac: 0.28, rx: 240, ry: 130, rgb: '34, 211, 238', alpha: 0.11 + 0.07 * blend.cyan + lit * 0.15 },
      { speedX: 0.032, yFrac: 0.56, rx: 260, ry: 135, rgb: '192, 132, 252', alpha: 0.12 + 0.06 * blend.purple + lit * 0.11 },
      { speedX: 0.018, yFrac: 0.78, rx: 250, ry: 120, rgb: blend.crimson > 0.3 ? '244, 63, 94' : '236, 72, 153', alpha: 0.10 + lit * 0.1 },
    ];
    const cloudSpan = arena.w + 480;
    if (!S.isTouchPerfMode) {
      nebulaClouds.forEach((nc, idx) => {
        const cx = arena.x0 - 240 + wrapCoord(idx * 270 - wNow * nc.speedX, cloudSpan);
        const cy = arena.y0 + arena.h * nc.yFrac + Math.sin(wNow * 0.0008 + idx * 1.9) * 26;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, nc.ry / nc.rx);
        const ng = ctx.createRadialGradient(0, 0, 8, 0, 0, nc.rx);
        ng.addColorStop(0, `rgba(${nc.rgb}, ${nc.alpha})`);
        ng.addColorStop(0.55, `rgba(${nc.rgb}, ${nc.alpha * 0.4})`);
        ng.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(0, 0, nc.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    // Хаотичные размытые огоньки разного размера, плотно покрывающие почти весь фон Инфернума
    const orbKinds = ['cyan', 'teal', 'purple', 'magenta'];
    const pad = 100;
    const spanW = arena.w + pad * 2;
    const spanH = arena.h + pad * 2;
    const hash01 = (n) => {
      const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
      return s - Math.floor(s);
    };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const orbCount = S.settings && S.settings.lowPerfMode ? 40 : S.isTouchPerfMode ? 90 : !S.settings.glowEffects ? 160 : 420;
    for (let i = 0; i < orbCount; i++) {
      const layer = i % 4;
      const h1 = hash01(i + 1.13);
      const h2 = hash01(i * 1.73 + 5.7);
      const h3 = hash01(i * 2.41 + 9.1);
      const vx = -(0.015 + layer * 0.018 + h3 * 0.018);
      const vy = -(0.004 + layer * 0.010 + (h1 - 0.5) * 0.018);
      const ox = arena.x0 - pad + wrapCoord(h1 * spanW + wNow * vx, spanW);
      const oy = arena.y0 - pad + wrapCoord(h2 * spanH + wNow * vy, spanH);
      const sz = layer === 0
        ? 12 + h3 * 12
        : layer === 1
          ? 24 + h3 * 18
          : layer === 2
            ? 42 + h3 * 24
            : 66 + h3 * 30;
      const twinkle = 0.40 + 0.60 * Math.abs(Math.sin(wNow * (0.0016 + h3 * 0.0018) + i * 2.13));
      const baseAlpha = layer === 3 ? 0.34 : layer === 2 ? 0.45 : 0.64;
      ctx.globalAlpha = clamp(twinkle * (baseAlpha + lit * 0.44), 0, 1);
      const orbImg = getCosmicOrbSprite(orbKinds[(i + Math.floor(h3 * 4)) % orbKinds.length]);
      const drawSz = sz + lit * 12;
      ctx.drawImage(orbImg, ox - drawSz * 0.5, oy - drawSz * 0.5, drawSz, drawSz);
    }
    ctx.restore();

    // Силуэты космического горизонта у самого низа
    ctx.fillStyle = `rgba(4, 3, 14, ${0.58 - lit * 0.25})`;
    ctx.beginPath();
    ctx.moveTo(arena.x0, arena.y1);
    const peaks = [0, 0.14, 0.28, 0.44, 0.62, 0.79, 0.92, 1.0];
    const heights = [0.08, 0.15, 0.10, 0.18, 0.11, 0.16, 0.10, 0.09];
    peaks.forEach((px, i) => {
      ctx.lineTo(arena.x0 + arena.w * px, arena.y1 - arena.h * heights[i]);
    });
    ctx.lineTo(arena.x1, arena.y1);
    ctx.closePath();
    ctx.fill();

    // Светлая вспышка всего неба при вылете из портала
    if (lit > 0.01) {
      ctx.fillStyle = `rgba(125, 211, 252, ${lit * 0.34})`;
      ctx.fillRect(arena.x0, arena.y0, arena.w, arena.h);
      ctx.fillStyle = `rgba(224, 242, 254, ${lit * 0.22})`;
      ctx.fillRect(arena.x0, arena.y0, arena.w, arena.h);
    }

    // Белое просветление всего заднего фона в катсцене победы над Догом (как в видео 1:14-1:20)
    if (defeatWhiteFrac > 0.005) {
      const cyanWash = clamp(defeatWhiteFrac * 1.4, 0, 1);
      const pureWhite = clamp((defeatWhiteFrac - 0.22) / 0.78, 0, 1);
      ctx.fillStyle = `rgba(186, 230, 253, ${cyanWash * 0.75})`;
      ctx.fillRect(arena.x0, arena.y0, arena.w, arena.h);
      ctx.fillStyle = `rgba(248, 250, 252, ${pureWhite * 0.96})`;
      ctx.fillRect(arena.x0, arena.y0, arena.w, arena.h);
    }

    ctx.restore();
  }

  function drawCosmicPortal(rf, wNow) {
    const openFrac = clamp((wNow - rf.startAt) / Math.max(1, rf.openAt - rf.startAt), 0, 1);
    const fadeFrac = rf.until - wNow < 340 ? clamp((rf.until - wNow) / 340, 0, 1) : 1;
    const rad = rf.r * (0.42 + 0.68 * openFrac) * fadeFrac;
    if (rad <= 2) return;

    const isEntry = rf.kind === 'entry';
    const rot = wNow * (rf.isFake ? -0.0045 : 0.0055);

    ctx.save();
    ctx.translate(rf.x, rf.y);

    // 1. Внешнее галактическое свечение портала
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const outerGlow = ctx.createRadialGradient(0, 0, rad * 0.08, 0, 0, rad * 1.65);
    if (isEntry) {
      outerGlow.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
      outerGlow.addColorStop(0.28, 'rgba(56, 189, 248, 0.65)');
      outerGlow.addColorStop(0.65, 'rgba(99, 102, 241, 0.26)');
      outerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      outerGlow.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      outerGlow.addColorStop(0.25, 'rgba(232, 121, 249, 0.72)');
      outerGlow.addColorStop(0.6, 'rgba(126, 34, 206, 0.32)');
      outerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // 2. Реальная спиральная галактика-воронка (4 закручивающихся рукава портала, как в видео 1:00)
    const arms = 4;
    for (let i = 0; i < arms; i++) {
      const a0 = rot + (i / arms) * Math.PI * 2;
      const aMid = a0 + 0.75;
      const aTip = a0 + 1.45;
      const rMid = rad * 0.68;
      const rTip = rad * 1.28;

      ctx.strokeStyle = isEntry ? 'rgba(103, 232, 249, 0.72)' : 'rgba(240, 171, 252, 0.75)';
      ctx.lineWidth = Math.max(3, rad * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * rad * 0.12, Math.sin(a0) * rad * 0.12);
      ctx.quadraticCurveTo(Math.cos(aMid) * rMid, Math.sin(aMid) * rMid, Math.cos(aTip) * rTip, Math.sin(aTip) * rTip);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = Math.max(1.4, rad * 0.06);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * rad * 0.1, Math.sin(a0) * rad * 0.1);
      ctx.quadraticCurveTo(Math.cos(aMid) * rMid * 0.9, Math.sin(aMid) * rMid * 0.9, Math.cos(aTip) * rTip * 0.85, Math.sin(aTip) * rTip * 0.85);
      ctx.stroke();
    }

    // 3. Звёздные лучи при раскрытии (скриншот 2)
    if (!rf.isFake && (openFrac > 0.5 || rf.opened)) {
      const flareAlpha = rf.opened ? fadeFrac * 0.7 : (openFrac - 0.5) * 1.2;
      const rays = 8;
      const rLen = rad * (rf.opened ? 2.5 : 1.8);
      for (let i = 0; i < rays; i++) {
        const a = -rot * 0.5 + (i / rays) * Math.PI * 2;
        ctx.strokeStyle = `rgba(245, 208, 254, ${flareAlpha * 0.6})`;
        ctx.lineWidth = i % 2 === 0 ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * rLen, Math.sin(a) * rLen);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 4. Яркое белое ядро воронки + втягивающиеся искорки
    const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, rad * 0.42);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.5, isEntry ? '#a5f3fc' : '#f5d0fe');
    coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.42, 0, Math.PI * 2);
    ctx.fill();

    // 5. Чёткий бирюзово-белый луч направления рывка Дога (как в видео 0:58 и на скриншоте 2)
    if (!rf.isFake && !rf.opened && !isEntry) {
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const rayEnd = 480;
      const ex = rf.x + Math.cos(rf.angle) * rayEnd;
      const ey = rf.y + Math.sin(rf.angle) * rayEnd;

      ctx.strokeStyle = `rgba(56, 189, 248, ${0.42 + openFrac * 0.45})`;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(rf.x, rf.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${0.72 + openFrac * 0.25})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rf.x, rf.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDogBossGround(wNow) {
    const db = S.dogBoss;
    if (!db || !ctx) return;
    wNow = wNow || getWorldNow();
    const arena = getArenaBoundsPx();
    const blend = db.bgBlend || { cyan: 1, purple: 0, dark: 0, crimson: 0 };

    ctx.save();
    let defeatWhiteFrac = 0;
    if (db.victoryReady) {
      defeatWhiteFrac = clamp(1 - (wNow - db.victoryReadyAt) / 650, 0, 1);
    } else if (db.defeated) {
      defeatWhiteFrac = clamp((wNow - db.defeatStartedAt) / 680, 0, 1);
    }
    drawCalamityCosmicBackdrop(arena, wNow, blend, db.bgFlashPower || 0, defeatWhiteFrac);

    // Периметр запечатанной арены в цвет текущей фазы
    const pulse = 0.58 + Math.sin(wNow * 0.006) * 0.32;
    const borderRgb = blend.crimson > 0.45 || db.isInfernum
      ? '244, 63, 94'
      : blend.cyan > 0.55
        ? '56, 189, 248'
        : '217, 70, 239';
    ctx.strokeStyle = `rgba(${borderRgb}, ${pulse})`;
    ctx.lineWidth = 4;
    ctx.strokeRect(arena.x0 + 2, arena.y0 + 2, arena.w - 4, arena.h - 4);

    // Межпространственные порталы-воронки
    db.rifts.forEach((rf) => drawCosmicPortal(rf, wNow));

    // Телеграфы и лучи лазерных квадратов / Dimensional Drive
    db.lasers.forEach((lz) => {
      const isActive = wNow >= lz.warnUntil;
      ctx.save();
      if (!isActive) {
        const warnProg = clamp((wNow - lz.startAt) / Math.max(1, lz.warnUntil - lz.startAt), 0, 1);
        if (lz.isDimensionalDrive) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.18 + warnProg * 0.3})`;
          ctx.lineWidth = (lz.width || 24) * 1.1;
          ctx.beginPath();
          ctx.moveTo(lz.x1, lz.y1);
          ctx.lineTo(lz.x2, lz.y2);
          ctx.stroke();
        }
        ctx.strokeStyle = lz.isDimensionalDrive ? '#67e8f9' : (lz.color || '#38bdf8');
        ctx.globalAlpha = 0.28 + warnProg * 0.58;
        ctx.lineWidth = lz.isDimensionalDrive ? 3.2 : (1.5 + warnProg * 1.5);
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.moveTo(lz.x1, lz.y1);
        ctx.lineTo(lz.x2, lz.y2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        const remFrac = clamp((lz.until - wNow) / Math.max(1, lz.until - lz.warnUntil), 0, 1);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, remFrac * 1.35);

        ctx.strokeStyle = lz.isDimensionalDrive ? '#06b6d4' : (lz.color || '#e879f9');
        ctx.lineWidth = (lz.width || 10) * (lz.isDimensionalDrive ? 1.85 : 1.65);
        ctx.beginPath();
        ctx.moveTo(lz.x1, lz.y1);
        ctx.lineTo(lz.x2, lz.y2);
        ctx.stroke();

        if (lz.isDimensionalDrive) {
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = (lz.width || 24) * 1.1;
          ctx.beginPath();
          ctx.moveTo(lz.x1, lz.y1);
          ctx.lineTo(lz.x2, lz.y2);
          ctx.stroke();
        }

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(3, (lz.width || 10) * 0.48);
        ctx.beginPath();
        ctx.moveTo(lz.x1, lz.y1);
        ctx.lineTo(lz.x2, lz.y2);
        ctx.stroke();
      }
      ctx.restore();
    });

    if (Array.isArray(db.heartDrops)) {
      db.heartDrops.forEach((hd) => {
        const bob = Math.sin((wNow - hd.bornAt) * 0.008) * 3;
        ctx.save();
        ctx.translate(hd.x, hd.y + bob);
        ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💚', 0, 1);
        ctx.restore();
      });
    }

    ctx.restore();
  }

  function drawSingleWormSegment(seg, spr, scale, isHead, isP2, hitFlash, meltGlow, bodyShield, jawFlare, isSecond, wNow, darkFrac = 0) {
    ctx.save();
    ctx.translate(seg.x, seg.y);
    ctx.rotate((seg.angle || 0) + Math.PI / 2);

    if (isSpriteReady(spr.base)) {
      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      const headScale = isHead
        ? (isP2 ? scale * 1.18 : scale * 0.98)
        : scale;
      const w = spr.base.naturalWidth * headScale;
      const h = spr.base.naturalHeight * headScale;
      const yOffset = isHead ? -h * 0.72 : -h * 0.5;
      if (darkFrac < 0.98) {
        ctx.drawImage(spr.base, -w * 0.5, yOffset, w, h);
      }

      if (darkFrac < 0.98 && isSpriteReady(spr.glow)) {
        const glowBase = (jawFlare && isHead) ? 1 : (0.78 + Math.sin(wNow * 0.012) * 0.22);
        ctx.globalAlpha = glowBase * (1 - darkFrac);
        ctx.drawImage(spr.glow, -w * 0.5, yOffset, w, h);
        ctx.globalAlpha = 1;
      }

      if (darkFrac > 0.01) {
        const sil = getDarkSilhouetteSprite(spr.base);
        if (sil) {
          ctx.globalAlpha = darkFrac;
          ctx.drawImage(sil, -w * 0.5, yOffset, w, h);
          ctx.globalAlpha = 1;
        }
      }
      ctx.imageSmoothingEnabled = prevSmooth;

      if (darkFrac < 0.2) {
        if (jawFlare && isHead) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(240, 171, 252, 0.38)';
          ctx.beginPath();
          ctx.arc(0, -h * 0.18, Math.max(w, h) * 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
        }

        if (bodyShield && !isHead) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.42 + Math.sin(wNow * 0.02) * 0.22})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(w, h) * 0.34, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (meltGlow) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = `rgba(251, 146, 60, ${0.32 + Math.sin(wNow * 0.018) * 0.14})`;
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(w, h) * 0.36, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
        } else if (hitFlash) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(w, h) * 0.32, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
        } else if (isSecond) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(w, h) * 0.28, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
        }
      }
    } else {
      ctx.fillStyle = darkFrac > 0.5 ? '#0f172a' : meltGlow ? '#fb923c' : isHead ? '#c084fc' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 0, isHead ? 22 : 15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDogBossAir(wNow) {
    const db = S.dogBoss;
    if (!db || !ctx) return;
    wNow = wNow || getWorldNow();
    if (db.intro && wNow < db.intro.endAt) return;
    const gNow = getGameNow();
    const darkFrac = db.defeated ? clamp((wNow - db.defeatStartedAt) / 520, 0, 1) : 0;
    const worms = [];
    if (db.secondWorm && (db.secondWorm.hp > 0 || db.defeated)) worms.push(db.secondWorm);
    if (db.mainWorm && (db.mainWorm.hp > 0 || db.defeated)) worms.push(db.mainWorm);

    ctx.save();

    // Откалывающиеся тёмные обломки Дога на белом фоне при победе
    if (Array.isArray(db.shatteredFragments) && db.shatteredFragments.length > 0) {
      db.shatteredFragments.forEach((fr) => {
        const ageFrac = clamp((wNow - fr.bornAt) / Math.max(1, fr.until - fr.bornAt), 0, 1);
        const alpha = 1 - ageFrac;
        if (alpha <= 0.02) return;
        const isP2 = fr.phase >= 2;
        const scale = (isP2 ? 0.44 : 0.52) * (1 - ageFrac * 0.25);
        const spr = getWormSprites({ phase: fr.phase, glowMode: 'cyan' }, fr.role, 0);
        ctx.save();
        ctx.globalAlpha = alpha;
        drawSingleWormSegment(fr, spr, scale, fr.role === 'head', isP2, false, false, false, false, false, wNow, 1);
        ctx.restore();
      });
    }

    worms.forEach((w) => {
      const segs = w.segments || [];
      if (segs.length === 0) return;
      const head = segs[0];
      const isP2 = w.phase >= 2;
      const scale = isP2 ? 0.44 : 0.52;
      const hitFlash = gNow - (w.combatHitAt || 0) < 110;
      const meltGlow = gNow < (w.armorMeltUntil || 0);
      const bodyShield = wNow < (w.bodyInvulnUntil || 0);
      const jawFlare = wNow < (w.dashEndAt || 0);

      if (w.dashTarget && wNow < w.dashWarnUntil) {
        const a = Math.atan2(w.dashTarget.y - head.y, w.dashTarget.x - head.x);
        ctx.save();
        ctx.strokeStyle = w.isInfernum ? 'rgba(244, 63, 94, 0.78)' : 'rgba(232, 121, 249, 0.72)';
        ctx.lineWidth = w.isInfernum ? 3.2 : 2.4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(head.x, head.y);
        ctx.lineTo(head.x + Math.cos(a) * 720, head.y + Math.sin(a) * 720);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      const ghostAlpha = w.isIntangible ? (0.34 + Math.sin(wNow * 0.015) * 0.08) : 0;
      if (!db.defeated) {
        if (w.transitionInvuln && (w.transitionStage === 'charging_vortex' || w.transitionStage === 'portal_hidden')) {
          return;
        } else if (w.mode === 'p3_portal' && w.ramPhase === 'portal_wait') {
          return;
        } else if (w.mode === 'p4_hop' && (w.ramPhase === 'hop_wait' || w.ramPhase === 'hop_hidden')) {
          return;
        }
      }
      if (ghostAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = ghostAlpha;
      }

      for (let i = segs.length - 1; i >= 0; i--) {
        const seg = segs[i];
        if (!seg || seg.dead) continue;
        if (!db.defeated && (seg.inPortal || seg.emerged === false)) continue;
        const role = i === 0 ? 'head' : i === segs.length - 1 ? 'tail' : 'body';
        const spr = getWormSprites(w, role, i);
        drawSingleWormSegment(seg, spr, scale, i === 0, isP2, hitFlash, meltGlow, bodyShield, jawFlare, w.isSecond, wNow, darkFrac);
      }

      if (ghostAlpha > 0) {
        ctx.restore();
      }
    });

    db.projectiles.forEach((pr) => {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.rotate(ang);
      if (pr.kind === 'needle') {
        ctx.fillStyle = pr.color || '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-8, -4.5);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-8, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-4, -1.2, 10, 2.4);
      } else if (S.isTouchPerfMode) {
        ctx.fillStyle = pr.color || '#e879f9';
        ctx.beginPath();
        ctx.arc(0, 0, pr.r * 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, pr.r * 0.52, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const rg = ctx.createRadialGradient(0, 0, 1, 0, 0, pr.r * 1.45);
        rg.addColorStop(0, '#ffffff');
        rg.addColorStop(0.45, pr.color || '#e879f9');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r * 1.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // Космическое победное яблоко после гибели Дога (игрок сам подбирает его на Синей арене!)
    if (db.victoryApple) {
      const cs = S.cellSize || 18;
      const ax = (db.victoryApple.x + 0.5) * cs;
      const ay = (db.victoryApple.y + 0.5) * cs;
      const bob = Math.sin(wNow * 0.006) * 3;
      const hue = (wNow * 0.14) % 360;
      ctx.save();
      ctx.translate(ax, ay + bob);
      const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, 34);
      aura.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      aura.addColorStop(0.45, `hsla(${hue}, 95%, 65%, 0.55)`);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `hsla(${(hue + 60) % 360}, 95%, 72%, 0.8)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 17 + Math.sin(wNow * 0.01) * 3, 0, Math.PI * 2);
      ctx.stroke();

      const ag = ctx.createRadialGradient(-3, -3, 1, 0, 0, 11);
      ag.addColorStop(0, '#ffffff');
      ag.addColorStop(0.4, `hsl(${hue}, 92%, 62%)`);
      ag.addColorStop(1, `hsl(${(hue + 45) % 360}, 88%, 42%)`);
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(0, 1, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.ellipse(3, -10, 4.5, 2.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawOffscreenScreenArrow(wx, wy, color, label, cam) {
    const sx = (wx - cam.cx) * cam.zoom + CANVAS_W * 0.5;
    const sy = (wy - cam.cy) * cam.zoom + CANVAS_H * 0.5;
    if (sx >= 14 && sx <= CANVAS_W - 14 && sy >= 14 && sy <= CANVAS_H - 14) return;

    const pad = 22;
    const ix = clamp(sx, pad, CANVAS_W - pad);
    const iy = clamp(sy, pad, CANVAS_H - pad);
    const ang = Math.atan2(sy - CANVAS_H * 0.5, sx - CANVAS_W * 0.5);

    ctx.save();
    ctx.translate(ix, iy);
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-9, -9);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-9, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (label) {
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, -Math.cos(ang) * 16, -Math.sin(ang) * 16);
    }
    ctx.restore();
  }

  // Босс-бар в стиле Metal Gear Rising (компактный, в углу: имя + процент + тонкая голубая полоса + золотая шкала HP)
  function drawSingleBossBar(w, x, y, wPx, gNow) {
    const pct = clamp(w.hp / Math.max(1, w.maxHp), 0, 1);
    const ghostPct = clamp(w.hudGhostPct !== undefined ? w.hudGhostPct : pct, pct, 1);
    const isMelt = gNow < (w.armorMeltUntil || 0);
    const isInf = Boolean(w.isInfernum);
    const wNow = getWorldNow();
    const shieldOn = wNow < (w.bodyInvulnUntil || 0);

    ctx.save();

    // Крошечный тактический квадратик МГР над левым краем имени (как в MG EXCELSUS)
    const sqY = y - 23;
    ctx.strokeStyle = '#e5a922';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, sqY + 0.5, 6, 6);
    ctx.fillStyle = '#e5a922';
    ctx.fillRect(x + 2.5, sqY + 2.5, 2, 2);

    const titleText = w.isSecond ? 'SHADOW OF THE DEVOURER' : 'DEVOURER OF GODS';
    ctx.font = '600 10px "Inter", "Chakra Petch", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
    U.setShadow(2);
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 1;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(titleText, x, y - 4);

    // Процент справа в тёплом золотом цвете МГР (100.0%)
    const pctText = `${(pct * 100).toFixed(1)}%`;
    ctx.font = '600 13.5px "JetBrains Mono", "Inter", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = isMelt ? '#fb923c' : '#f2b838';
    ctx.fillText(pctText, x + wPx, y - 3);

    // 1. Тонкая верхняя голубовато-серебристая полоска МГР
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    const subY = y;
    const subH = 2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fillRect(x, subY, wPx, subH);
    const subPct = shieldOn ? clamp((w.bodyInvulnUntil - wNow) / 2500, 0, 1) : 1;
    ctx.fillStyle = shieldOn ? '#7dd3fc' : '#c4d5e3';
    ctx.fillRect(x, subY, wPx * subPct, subH);

    // 2. Основная узкая шкала HP МГР без лишних рамок и неона
    const barY = subY + subH + 2;
    const barH = 5.5;
    ctx.fillStyle = 'rgba(8, 10, 16, 0.62)';
    ctx.fillRect(x, barY, wPx, barH);

    if (ghostPct > pct + 0.002) {
      ctx.fillStyle = 'rgba(220, 68, 55, 0.72)';
      ctx.fillRect(x, barY, wPx * ghostPct, barH);
    }

    if (pct > 0) {
      const fw = Math.max(2, wPx * pct);
      ctx.fillStyle = isMelt ? '#f97316' : '#e4a422';
      ctx.fillRect(x, barY, fw, barH);
      ctx.fillStyle = isMelt ? '#fed7aa' : '#fde68a';
      ctx.fillRect(x, barY, fw, 1.3);
    }

    ctx.restore();
  }

  function drawWrappedPurpleQuote(text, centerX, startY, maxWidth, color) {
    ctx.font = '700 20px "Cormorant Garamond", "Georgia", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    U.setShadow(3.5);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1.5;
    ctx.fillStyle = color;

    const words = String(text).split(/\s+/);
    const lines = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const test = cur ? `${cur} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = words[i];
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);

    const lineH = 23;
    lines.slice(0, 2).forEach((ln, idx) => {
      ctx.fillText(ln, centerX, startY + idx * lineH);
    });
  }

  function drawSpacedCosmicText(text, centerX, centerY, tracking, grad) {
    const chars = Array.from(text);
    const widths = chars.map((ch) => (ch === ' ' ? ctx.measureText(' ').width + tracking * 0.45 : ctx.measureText(ch).width));
    let totalW = 0;
    for (let i = 0; i < chars.length; i++) {
      totalW += widths[i] + (i < chars.length - 1 ? tracking : 0);
    }
    let curX = centerX - totalW * 0.5;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = grad;
    for (let i = 0; i < chars.length; i++) {
      if (chars[i] !== ' ') {
        ctx.fillText(chars[i], curX, centerY);
      }
      curX += widths[i] + tracking;
    }
  }

  function drawDogIntroOverlay(intr, wNow) {
    const startAt = intr.startAt;
    const blackOutAt = intr.blackOutAt;
    const titleStartAt = intr.titleStartAt;
    const titleFadeOutAt = intr.titleFadeOutAt;
    const endAt = intr.endAt;

    ctx.save();

    if (wNow < blackOutAt) {
      // Фаза 1: быстро расширяющаяся чёрная сфера пустоты поглощает небо (0.00 -> 0.46с)
      const p = clamp((wNow - startAt) / Math.max(1, blackOutAt - startAt), 0, 1);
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
      ctx.restore();
      return;
    }

    // Фаза 2 и 3: чистый чёрный экран и плавное открытие в конце (2.16 -> 2.60с)
    const bgAlpha = wNow >= titleFadeOutAt
      ? 1 - clamp((wNow - titleFadeOutAt) / Math.max(1, endAt - titleFadeOutAt), 0, 1)
      : 1;
    if (bgAlpha > 0.01) {
      ctx.globalAlpha = bgAlpha;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    if (wNow >= titleStartAt && wNow < endAt - 120) {
      const fadeIn = clamp((wNow - titleStartAt) / 230, 0, 1);
      const fadeOut = wNow >= titleFadeOutAt - 140
        ? 1 - clamp((wNow - (titleFadeOutAt - 140)) / 320, 0, 1)
        : 1;
      const titleAlpha = fadeIn * fadeOut;

      if (titleAlpha > 0.01) {
        const sweepP = clamp((wNow - titleStartAt) / Math.max(1, titleFadeOutAt - titleStartAt), 0, 1);
        // Движущийся сине-голубой-пурпурный космический перелив ровно как в интро Infernum
        const span = CANVAS_W * 1.45;
        const offset = (sweepP - 0.5) * CANVAS_W * 0.65;
        const grad = ctx.createLinearGradient(-span * 0.35 + offset, 0, CANVAS_W + span * 0.35 + offset, 0);
        grad.addColorStop(0.00, '#1e3a8a');
        grad.addColorStop(0.20, '#38bdf8');
        grad.addColorStop(0.36, '#a855f7');
        grad.addColorStop(0.52, '#f0abfc');
        grad.addColorStop(0.68, '#22d3ee');
        grad.addColorStop(0.84, '#6366f1');
        grad.addColorStop(1.00, '#e879f9');

        ctx.globalAlpha = titleAlpha;
        ctx.shadowColor = 'rgba(168, 85, 247, 0.32)';
        U.setShadow(10);

        // Верхняя строка: THE CONCEITED
        ctx.font = '700 10.5px "Michroma", "Syncopate", "Chakra Petch", sans-serif';
        drawSpacedCosmicText('THE CONCEITED', CANVAS_W * 0.5, CANVAS_H * 0.435, 4.5, grad);

        // Нижняя строка: DEVOURER OF GODS
        ctx.font = '700 22px "Michroma", "Syncopate", "Chakra Petch", sans-serif';
        drawSpacedCosmicText('DEVOURER OF GODS', CANVAS_W * 0.5, CANVAS_H * 0.505, 7, grad);
      }
    }

    ctx.restore();
  }

  function drawDogBossHud(wNow) {
    const db = S.dogBoss;
    if (!db || !ctx) return;
    wNow = wNow || getWorldNow();
    if (db.intro && wNow < db.intro.endAt) {
      drawDogIntroOverlay(db.intro, wNow);
      return;
    }
    const gNow = getGameNow();

    if (!db.defeated) {
      const cam = Fn.getCameraTransform ? Fn.getCameraTransform(wNow) : { cx: S.camX, cy: S.camY, zoom: 1 };
      [db.mainWorm, db.secondWorm].forEach((w) => {
        if (!w || w.hp <= 0 || w.transitionStage === 'charging_vortex' || w.transitionStage === 'portal_hidden') return;
        if ((w.mode === 'p3_portal' && w.ramPhase === 'portal_wait') || (w.mode === 'p4_hop' && (w.ramPhase === 'hop_wait' || w.ramPhase === 'hop_hidden'))) return;
        const h = w.segments && w.segments[0];
        if (!h) return;
        const arrowColor = w.phase === 1 ? '#38bdf8' : w.isInfernum ? '#fb7185' : '#e879f9';
        drawOffscreenScreenArrow(h.x, h.y, arrowColor, '🐉', cam);
      });
      if (Array.isArray(db.rifts)) {
        db.rifts.forEach((rf) => {
          if (!rf.isFake && !rf.opened && rf.kind === 'vortex') {
            drawOffscreenScreenArrow(rf.x, rf.y, '#c084fc', '🌀', cam);
          }
        });
      }
    } else if (db.victoryApple) {
      const cam = Fn.getCameraTransform ? Fn.getCameraTransform(wNow) : { cx: S.camX, cy: S.camY, zoom: 1 };
      const cs = S.cellSize || 18;
      drawOffscreenScreenArrow((db.victoryApple.x + 0.5) * cs, (db.victoryApple.y + 0.5) * cs, '#fde047', '🍎', cam);
    }

    // Компактный босс-бар МГР в правом нижнем углу
    const barW = 224;
    const bx = CANVAS_W - barW - 14;
    const curY = CANVAS_H - 18;
    if (db.secondWorm && db.secondWorm.hp > 0) {
      drawSingleBossBar(db.secondWorm, bx, curY - 36, barW, gNow);
    }
    if (db.mainWorm && (db.mainWorm.hp > 0 || (db.defeated && !db.victoryReady))) {
      drawSingleBossBar(db.mainWorm, bx, curY, barW, gNow);
    }

    if (db.desperationBannerUntil && wNow < db.desperationBannerUntil) {
      const rem = clamp((db.desperationBannerUntil - wNow) / 500, 0, 1);
      ctx.save();
      ctx.globalAlpha = rem;
      ctx.font = '700 16px "Cormorant Garamond", "Georgia", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      U.setShadow(3);
      ctx.shadowOffsetY = 1;
      ctx.fillStyle = '#e9d5ff';
      ctx.fillText('A GOD DOES NOT FEAR DEATH!', CANVAS_W * 0.5, 62);
      ctx.restore();
    }

    // Фразы Дога: чистый фиолетовый текст с красивым крупным шрифтом, без фона и лишних эффектов
    if (db.quote && wNow < db.quote.until) {
      const rem = clamp((db.quote.until - wNow) / 450, 0, 1);
      ctx.save();
      ctx.globalAlpha = rem;
      drawWrappedPurpleQuote(db.quote.text, CANVAS_W * 0.5, 22, 480, '#d8b4fe');
      ctx.restore();
    }
  }

  Object.assign(Fn, {
    drawDogBossGround,
    drawDogBossAir,
    drawDogBossHud,
  });
})(window.SnakeApp);

((App) => {
  'use strict';
  const { C, DOM, S, U, Fn, Bake } = App;
  const { MAX_HEARTS } = C;
  const { mgOverlayEl, mgBodyEl, mgStatusEl, mgTitleEl, mgSubtitleEl, mgTimerEl } = DOM;
  const { getWorldNow, clamp, lerp } = U;

  const CHESS_SHAPES = {
    K: '<path d="M22.5 5v6M19 8h7" stroke-linecap="round"/><path d="M13 31c-2-5-4-11 0-15 3.5-3 7.5-1 9.5 2 2-3 6-5 9.5-2 4 4 2 10 0 15z"/><rect x="11" y="32" width="23" height="6" rx="1"/>',
    Q: '<circle cx="8" cy="11.5" r="2"/><circle cx="14.5" cy="9.5" r="2"/><circle cx="22.5" cy="8" r="2.2"/><circle cx="30.5" cy="9.5" r="2"/><circle cx="37" cy="11.5" r="2"/><path d="M9 14l4 17h19l4-17-7.5 8L22.5 11l-6 11z"/><rect x="10.5" y="32" width="24" height="6" rx="1"/>',
    R: '<path d="M10 9h5v4h5V9h5v4h5V9h5v7l-4 3v12l3 3H11l3-3V19l-4-3z"/><rect x="9" y="34" width="27" height="4.5" rx="1"/>',
    B: '<circle cx="22.5" cy="7.5" r="2.5"/><path d="M22.5 10.5c-6.5 4-8 12-6 18.5h12c2-6.5.5-14.5-6-18.5z"/><path d="M19.5 16l6 6" stroke-linecap="round"/><rect x="11" y="31.5" width="23" height="6" rx="1"/>',
    N: '<path d="M14 32c1-5.5 3-7.5 7-10.5-3-.8-6 .5-8.5-1.2-2-1.4-2.5-4.4 0-6.4 2.5-2 6-4.5 8-6.9 3.5 0 8.5 2.5 11 8.5 2.4 5.8 2 12.2 0 16.5z"/><circle cx="17" cy="15.5" r="1.4"/><rect x="11" y="32.5" width="24" height="5.5" rx="1"/>',
    P: '<circle cx="22.5" cy="13.5" r="5.5"/><path d="M16.5 20h12c-1 5 1.5 8.5 3.5 12H13c2-3.5 4.5-7 3.5-12z"/><rect x="10.5" y="32.5" width="24" height="5.5" rx="1"/>',
  };

  function buildChessPieceSvg(code) {
    const color = code[0];
    const kind = code[1];
    const shape = CHESS_SHAPES[kind] || '';
    const fill = color === 'w' ? '#ffffff' : '#18131d';
    const stroke = color === 'w' ? '#0b0c12' : '#ff4778';
    return `<svg class="chess-svg" viewBox="0 0 45 45" aria-hidden="true"><g fill="${fill}" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round">${shape}</g></svg>`;
  }

  // Геометрия правильного 20-гранника (Icosahedron) для 3D D20
  const D20_ICO = (() => {
    const phi = (1 + Math.sqrt(5)) / 2;
    const rawVerts = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
    ].map(([x, y, z]) => {
      const len = Math.hypot(x, y, z);
      return { x: x / len, y: y / len, z: z / len };
    });
    const rawFaces = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
    ];
    const faceNums = [20, 4, 14, 8, 10, 12, 6, 18, 2, 16, 1, 17, 7, 11, 9, 13, 15, 3, 19, 5];
    const faces = rawFaces.map((tri, idx) => {
      let [i0, i1, i2] = tri;
      const a = rawVerts[i0];
      const b = rawVerts[i1];
      const c = rawVerts[i2];
      const cent = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3, z: (a.z + b.z + c.z) / 3 };
      const ux = b.x - a.x; const uy = b.y - a.y; const uz = b.z - a.z;
      const vx = c.x - a.x; const vy = c.y - a.y; const vz = c.z - a.z;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      if (nx * cent.x + ny * cent.y + nz * cent.z < 0) {
        [i1, i2] = [i2, i1];
        nx = -nx; ny = -ny; nz = -nz;
      }
      const nLen = Math.hypot(nx, ny, nz) || 1;
      const normal = { x: nx / nLen, y: ny / nLen, z: nz / nLen };
      const rxTarget = Math.atan2(normal.y, normal.z);
      const zAfterX = Math.hypot(normal.y, normal.z);
      const ryTarget = -Math.atan2(normal.x, zAfterX);
      return { verts: [i0, i1, i2], num: faceNums[idx], normal, rxTarget, ryTarget };
    });
    const numToFaceIdx = {};
    faces.forEach((f, idx) => {
      numToFaceIdx[f.num] = idx;
    });
    return { verts: rawVerts, faces, numToFaceIdx };
  })();

  const CHESS_PUZZLES = [
    {
      title: 'Линейный мат',
      hint: 'Отрежь чёрному королю последнюю линию',
      pieces: { '7,6': 'wK', '7,0': 'wR', '6,6': 'wP', '6,7': 'wP', '0,6': 'bK', '1,5': 'bP', '1,6': 'bP', '1,7': 'bP' },
    },
    {
      title: 'Спёртый мат конём',
      hint: 'Свои фигуры заперли короля в углу',
      pieces: { '7,6': 'wK', '3,4': 'wN', '0,7': 'bK', '0,6': 'bR', '1,6': 'bP', '1,7': 'bP' },
    },
    {
      title: 'Поцелуй королевы',
      hint: 'Подведи ферзя вплотную под защиту короля',
      pieces: { '1,5': 'wK', '5,6': 'wQ', '0,7': 'bK', '3,7': 'bP' },
    },
    {
      title: 'Батарея слон + ферзь',
      hint: 'Слон контролирует поле прорыва на h7',
      pieces: { '7,6': 'wK', '3,7': 'wQ', '6,2': 'wB', '0,6': 'bK', '0,5': 'bR', '1,5': 'bP', '1,6': 'bP' },
    },
    {
      title: 'Аравийский мат',
      hint: 'Связка ладьи и коня на краю доски',
      pieces: { '7,6': 'wK', '1,0': 'wR', '2,5': 'wN', '0,7': 'bK' },
    },
    {
      title: 'Диагональный пробой',
      hint: 'Возьми пешку на g7 под прикрытием слона с b2',
      pieces: { '7,6': 'wK', '5,6': 'wQ', '6,1': 'wB', '0,7': 'bK', '0,6': 'bB', '1,5': 'bP', '1,6': 'bP', '1,7': 'bP' },
    },
    {
      title: 'Двойная ладейная клетка',
      hint: 'Одна ладья держит 7-ю, вторая бьёт 8-ю',
      pieces: { '7,6': 'wK', '3,0': 'wR', '1,5': 'wR', '0,7': 'bK', '1,7': 'bP' },
    },
    {
      title: 'Рывок ферзя с конём',
      hint: 'Найди матовый прыжок на g7 под защиту коня',
      pieces: { '7,6': 'wK', '4,3': 'wQ', '2,4': 'wN', '0,6': 'bK', '0,5': 'bR', '0,7': 'bN', '1,5': 'bP', '1,7': 'bP' },
    },
  ];

  function buildChessPieceSvg(code) {
    const color = code[0];
    const kind = code[1];
    const shape = CHESS_SHAPES[kind] || '';
    const fill = color === 'w' ? '#ffffff' : '#18131d';
    const stroke = color === 'w' ? '#0b0c12' : '#ff4778';
    return `<svg class="chess-svg" viewBox="0 0 45 45" aria-hidden="true"><g fill="${fill}" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round">${shape}</g></svg>`;
  }

  function chessInBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  function getChessPseudoMoves(board, r, c) {
    const piece = board[r][c];
    if (!piece) return [];
    const color = piece[0];
    const kind = piece[1];
    const moves = [];
    const slide = (dirs) => {
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (chessInBounds(nr, nc)) {
          const target = board[nr][nc];
          if (!target) {
            moves.push({ r: nr, c: nc });
          } else {
            if (target[0] !== color) moves.push({ r: nr, c: nc });
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    };
    if (kind === 'R') slide([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    else if (kind === 'B') slide([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
    else if (kind === 'Q') slide([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
    else if (kind === 'N') {
      [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]].forEach(([dr, dc]) => {
        const nr = r + dr;
        const nc = c + dc;
        if (chessInBounds(nr, nc) && (!board[nr][nc] || board[nr][nc][0] !== color)) {
          moves.push({ r: nr, c: nc });
        }
      });
    } else if (kind === 'K') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (chessInBounds(nr, nc) && (!board[nr][nc] || board[nr][nc][0] !== color)) {
            moves.push({ r: nr, c: nc });
          }
        }
      }
    } else if (kind === 'P') {
      const forward = color === 'w' ? -1 : 1;
      if (chessInBounds(r + forward, c) && !board[r + forward][c]) {
        moves.push({ r: r + forward, c });
      }
      [-1, 1].forEach((dc) => {
        const nr = r + forward;
        const nc = c + dc;
        if (chessInBounds(nr, nc) && board[nr][nc] && board[nr][nc][0] !== color) {
          moves.push({ r: nr, c: nc });
        }
      });
    }
    return moves;
  }

  function isChessKingInCheck(board, color) {
    let kr = -1;
    let kc = -1;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r][c] === `${color}K`) {
          kr = r;
          kc = c;
        }
      }
    }
    if (kr === -1) return false;
    const enemy = color === 'w' ? 'b' : 'w';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r][c] && board[r][c][0] === enemy) {
          const moves = getChessPseudoMoves(board, r, c);
          if (moves.some((m) => m.r === kr && m.c === kc)) return true;
        }
      }
    }
    return false;
  }

  function applyChessMove(board, fr, fc, tr, tc) {
    const next = board.map((row) => row.slice());
    next[tr][tc] = next[fr][fc];
    next[fr][fc] = null;
    if (next[tr][tc] === 'wP' && tr === 0) next[tr][tc] = 'wQ';
    if (next[tr][tc] === 'bP' && tr === 7) next[tr][tc] = 'bQ';
    return next;
  }

  function getChessLegalMoves(board, r, c) {
    const piece = board[r][c];
    if (!piece) return [];
    const color = piece[0];
    return getChessPseudoMoves(board, r, c).filter((m) => {
      const next = applyChessMove(board, r, c, m.r, m.c);
      return !isChessKingInCheck(next, color);
    });
  }

  function isChessCheckmate(board, victimColor) {
    if (!isChessKingInCheck(board, victimColor)) return false;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r][c] && board[r][c][0] === victimColor) {
          if (getChessLegalMoves(board, r, c).length > 0) return false;
        }
      }
    }
    return true;
  }

  function closeBossMinigame(graceUntil = 0) {
    S.bossMinigame = null;
    S.minigameResumeFreezeUntil = graceUntil;
    if (mgOverlayEl) mgOverlayEl.classList.add('hidden');
    if (mgBodyEl) mgBodyEl.innerHTML = '';
    if (mgStatusEl) mgStatusEl.classList.add('hidden');
  }

  function resolveBossMinigame(outcome, message, opts = {}) {
    if (!S.bossMinigame || S.bossMinigame.resolved) return;
    S.bossMinigame.resolved = true;
    S.bossMinigame.outcome = outcome;
    S.bossMinigame.resolveOpts = opts;
    S.bossMinigame.closeAt = S.bossMinigame.nowMs + 1150;

    mgStatusEl.textContent = message;
    mgStatusEl.className = `mg-status ${outcome}`;

    if (outcome === 'win') {
      S.gambleLossStreak = 0;
      window.SnakeAudio.playMinigameWin();
      const maxH = U.getMaxHearts();
      if (opts.fullHeal) {
        if (Fn.healPlayerHp) Fn.healPlayerHp(U.getMaxHp ? U.getMaxHp() : 133);
        else { S.hearts = maxH; Fn.updateHeartsUI(); }
        S.healProgress = 0;
        window.SnakeAudio.playMinecraftApple();
      } else if (opts.healOne) {
        if (Fn.healPlayerHearts) Fn.healPlayerHearts(1);
        else { S.hearts = Math.min(maxH, S.hearts + 1); Fn.updateHeartsUI(); }
        window.SnakeAudio.playMinecraftApple();
      }
      const hx = S.snake[0] ? (S.snake[0].x + 0.5) * S.cellSize : 300;
      const hy = S.snake[0] ? (S.snake[0].y + 0.5) * S.cellSize : 270;
      Fn.tryDropIngredient('random_chip', hx, hy, 0.35);
    } else if (outcome === 'fail') {
      S.gambleLossStreak = (S.gambleLossStreak || 0) + 1;
      if (S.gambleLossStreak >= 5 && Fn.unlockAchievement) {
        Fn.unlockAchievement('casino_mouth');
      }
      window.SnakeAudio.playMinigameFail();
      if (opts.damage) {
        Fn.damagePlayer(getWorldNow(), opts.damage);
      }
      if (opts.burn) {
        Fn.applyPlayerBurn(getWorldNow(), 10000);
      }
    } else {
      window.SnakeAudio.playMinigameClick();
    }
  }

  function buildMiniChess(mg) {
    const puzzle = CHESS_PUZZLES[Math.floor(Math.random() * CHESS_PUZZLES.length)];
    mgTitleEl.textContent = `♟ ШАХМАТЫ: ${puzzle.title.toUpperCase()}`;
    mgSubtitleEl.textContent = `Белые ходят · Поставь МАТ в 1 ход! (${puzzle.hint})`;

    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    Object.entries(puzzle.pieces).forEach(([key, val]) => {
      const [r, c] = key.split(',').map(Number);
      board[r][c] = val;
    });

    let selected = null;
    let legalTargets = [];
    const wrapEl = document.createElement('div');
    wrapEl.className = 'chess-wrap';
    const gridEl = document.createElement('div');
    gridEl.className = 'chess-board';

    const renderBoard = () => {
      gridEl.innerHTML = '';
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const sq = document.createElement('button');
          sq.type = 'button';
          sq.className = `chess-sq ${(r + c) % 2 === 0 ? 'light' : 'dark'}`;
          const p = board[r][c];
          if (selected && selected.r === r && selected.c === c) sq.classList.add('selected');
          if (legalTargets.some((m) => m.r === r && m.c === c)) {
            sq.classList.add('legal');
            if (p) sq.classList.add('has-piece');
          }
          if (c === 0) {
            const rk = document.createElement('span');
            rk.className = 'chess-coord rank';
            rk.textContent = String(8 - r);
            sq.appendChild(rk);
          }
          if (r === 7) {
            const fl = document.createElement('span');
            fl.className = 'chess-coord file';
            fl.textContent = String.fromCharCode(97 + c);
            sq.appendChild(fl);
          }
          if (p) {
            sq.insertAdjacentHTML('beforeend', buildChessPieceSvg(p));
          }
          sq.addEventListener('click', () => {
            if (mg.resolved) return;
            if (selected && legalTargets.some((m) => m.r === r && m.c === c)) {
              const next = applyChessMove(board, selected.r, selected.c, r, c);
              for (let rr = 0; rr < 8; rr++) board[rr] = next[rr];
              selected = null;
              legalTargets = [];
              renderBoard();
              if (isChessCheckmate(board, 'b')) {
                resolveBossMinigame('win', '👑 МАТ! Красная Змея в бешенстве и теряет бдительность!');
              } else {
                resolveBossMinigame('fail', '❌ Не мат! Босс перехватывает инициативу (+ОЖОГ)!', { burn: true });
              }
              return;
            }
            if (p && p[0] === 'w') {
              selected = { r, c };
              legalTargets = getChessLegalMoves(board, r, c);
              window.SnakeAudio.playMinigameClick();
              renderBoard();
            } else {
              selected = null;
              legalTargets = [];
              renderBoard();
            }
          });
          gridEl.appendChild(sq);
        }
      }
    };
    renderBoard();
    wrapEl.appendChild(gridEl);
    mgBodyEl.appendChild(wrapEl);
  }

  function buildMiniD20(mg) {
    const needMap = { ultra_easy: 6, easy: 8, normal: 10, hard: 12, pain: 14, hell: 16 };
    const need = needMap[S.settings.difficulty] || 10;
    mgTitleEl.textContent = '🎲 20-ГРАННЫЙ КУБ (D20)';
    mgSubtitleEl.textContent = `Выброси ${need}+ чтобы выстоять · 20 = Хил · 1 = ОРБИТАЛКИ · < ${need} = -1 ❤️`;

    const stage = document.createElement('div');
    stage.className = 'd20-stage';
    const d20Cvs = document.createElement('canvas');
    d20Cvs.className = 'd20-canvas';
    d20Cvs.width = 220;
    d20Cvs.height = 175;
    const dctx = d20Cvs.getContext('2d');

    const rollBtn = document.createElement('button');
    rollBtn.type = 'button';
    rollBtn.className = 'mg-btn primary';
    rollBtn.textContent = 'БРОСИТЬ D20 (Пробел)';

    const nearestAngle = (current, target) => {
      const twoPi = Math.PI * 2;
      return current + ((((target - current) % twoPi) + twoPi * 1.5) % twoPi) - Math.PI;
    };

    const rotPoint = (v, rx, ry) => {
      const cx = Math.cos(rx);
      const sx = Math.sin(rx);
      const y1 = v.y * cx - v.z * sx;
      const z1 = v.y * sx + v.z * cx;
      const cy = Math.cos(ry);
      const sy = Math.sin(ry);
      return {
        x: v.x * cy + z1 * sy,
        y: y1,
        z: -v.x * sy + z1 * cy,
      };
    };

    let curRx = 0.45;
    let curRy = -0.35;
    let startRx = curRx;
    let startRy = curRy;
    let settleStartRx = curRx;
    let settleStartRy = curRy;
    let settleEndRx = curRx;
    let settleEndRy = curRy;
    let settlePrepDone = false;
    let spinVx = 0;
    let spinVy = 0;
    let lastTickSoundAt = 0;
    const rollDuration = 1280;

    const drawDie = (rx, ry, bounceY, accentCol, settledNum) => {
      const W = d20Cvs.width;
      const H = d20Cvs.height;
      dctx.clearRect(0, 0, W, H);

      // Диагональный полутоновый фон сцены
      dctx.fillStyle = '#08090f';
      dctx.fillRect(0, 0, W, H);
      dctx.fillStyle = 'rgba(0, 229, 255, 0.08)';
      for (let gx = 10; gx < W; gx += 16) {
        for (let gy = 10; gy < H; gy += 16) {
          dctx.fillRect(gx, gy, 2, 2);
        }
      }

      // Тень на полу под кубом
      const shadowScale = clamp(1 - bounceY / 70, 0.45, 1);
      dctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      dctx.beginPath();
      dctx.ellipse(W / 2, H - 18, 44 * shadowScale, 10 * shadowScale, 0, 0, Math.PI * 2);
      dctx.fill();

      const cx = W / 2;
      const cy = H / 2 - 4 - bounceY;
      const R = 56 * (1 + bounceY * 0.0022);
      const tVerts = D20_ICO.verts.map((v) => rotPoint(v, rx, ry));
      const lightDir = { x: -0.38, y: -0.58, z: 0.72 };

      const visible = [];
      D20_ICO.faces.forEach((f) => {
        const a = tVerts[f.verts[0]];
        const b = tVerts[f.verts[1]];
        const c = tVerts[f.verts[2]];
        const n = rotPoint(f.normal, rx, ry);
        if (n.z <= -0.04) return;
        const avgZ = (a.z + b.z + c.z) / 3;
        visible.push({ f, a, b, c, n, avgZ });
      });
      visible.sort((u, v) => u.avgZ - v.avgZ);

      visible.forEach(({ f, a, b, c, n }) => {
        const pts = [a, b, c].map((p) => {
          const persp = 320 / (320 - p.z * R * 0.9);
          return { x: cx + p.x * R * persp, y: cy + p.y * R * persp };
        });
        const lDot = clamp(n.x * lightDir.x + n.y * lightDir.y + n.z * lightDir.z, -0.35, 1);
        const shade = 0.45 + Math.max(0, lDot) * 0.55;
        const isWinner = settledNum !== null && f.num === settledNum;

        dctx.beginPath();
        dctx.moveTo(pts[0].x, pts[0].y);
        dctx.lineTo(pts[1].x, pts[1].y);
        dctx.lineTo(pts[2].x, pts[2].y);
        dctx.closePath();

        if (isWinner) {
          dctx.fillStyle = accentCol === '#ffd60a' ? '#523b00' : accentCol === '#30d158' ? '#0e3c20' : '#4a101b';
        } else {
          const baseR = Math.round(24 + shade * 28);
          const baseG = Math.round(28 + shade * 30);
          const baseB = Math.round(48 + shade * 46);
          dctx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
        }
        dctx.fill();
        dctx.strokeStyle = isWinner ? accentCol : n.z > 0.72 ? '#00e5ff' : 'rgba(255, 42, 85, 0.78)';
        dctx.lineWidth = isWinner ? 2.4 : 1.35;
        dctx.stroke();

        // Рисуем фиксированное число конкретной грани прямо в её перспективе
        if (n.z > 0.22) {
          const fcx = (pts[0].x + pts[1].x + pts[2].x) / 3;
          const fcy = (pts[0].y + pts[1].y + pts[2].y) / 3;
          const faceScale = Math.max(0.28, n.z);
          dctx.save();
          dctx.translate(fcx, fcy);
          dctx.scale(1, Math.sqrt(faceScale));
          dctx.font = `900 ${isWinner ? 18 : 13}px "Chakra Petch", monospace`;
          dctx.textAlign = 'center';
          dctx.textBaseline = 'middle';
          dctx.fillStyle = isWinner ? accentCol : `rgba(255, 255, 255, ${0.48 + n.z * 0.52})`;
          dctx.fillText(String(f.num), 0, 1);
          dctx.restore();
        }
      });
    };

    drawDie(curRx, curRy, 0, '#00e5ff', null);

    const startRoll = () => {
      if (mg.rolling || mg.resolved) return;
      mg.rolling = true;
      rollBtn.disabled = true;
      mg.rollStartAt = mg.nowMs;
      mg.finalRoll = 1 + Math.floor(Math.random() * 20);
      startRx = curRx;
      startRy = curRy;
      spinVx = (Math.random() < 0.5 ? 1 : -1) * (11.5 + Math.random() * 3.5);
      spinVy = (Math.random() < 0.5 ? 1 : -1) * (13.0 + Math.random() * 4.0);
      settlePrepDone = false;
      lastTickSoundAt = mg.nowMs;
      window.SnakeAudio.playDiceTick();
    };
    rollBtn.addEventListener('click', startRoll);
    mg.onSpace = startRoll;

    mg.onUpdate = (nowMs) => {
      if (!mg.rolling || mg.resolved) return;
      const el = nowMs - mg.rollStartAt;
      const t = clamp(el / rollDuration, 0, 1);

      if (t < 1) {
        const bounce = t < 0.52 ? Math.sin((t / 0.52) * Math.PI) * 34 : Math.abs(Math.sin(((t - 0.52) / 0.48) * Math.PI * 1.4)) * 12 * (1 - t);
        if (t < 0.58) {
          const pT = t / 0.58;
          curRx = startRx + spinVx * pT * 0.85;
          curRy = startRy + spinVy * pT * 0.85;
        } else {
          if (!settlePrepDone) {
            settlePrepDone = true;
            settleStartRx = curRx;
            settleStartRy = curRy;
            const targetFace = D20_ICO.faces[D20_ICO.numToFaceIdx[mg.finalRoll]];
            settleEndRx = nearestAngle(curRx, targetFace.rxTarget);
            settleEndRy = nearestAngle(curRy, targetFace.ryTarget);
          }
          const st = clamp((t - 0.58) / 0.42, 0, 1);
          const ease = 1 - Math.pow(1 - st, 3);
          curRx = lerp(settleStartRx, settleEndRx, ease);
          curRy = lerp(settleStartRy, settleEndRy, ease);
        }
        if (nowMs - lastTickSoundAt >= 85 + t * 90) {
          lastTickSoundAt = nowMs;
          window.SnakeAudio.playDiceTick();
        }
        drawDie(curRx, curRy, bounce, '#00e5ff', null);
      } else {
        const targetFace = D20_ICO.faces[D20_ICO.numToFaceIdx[mg.finalRoll]];
        curRx = targetFace.rxTarget;
        curRy = targetFace.ryTarget;
        const roll = mg.finalRoll;
        const winCol = roll === 20 ? '#ffd60a' : roll === 1 ? '#ff2a55' : roll >= need ? '#30d158' : '#ff453a';
        drawDie(curRx, curRy, 0, winCol, roll);
        if (roll === 20) {
          resolveBossMinigame('win', '✨ ВЫПАЛО 20! Полное восстановление ❤️ и победа!', { fullHeal: true });
        } else if (roll === 1) {
          resolveBossMinigame('fail', '💀 ВЫПАЛО 1! КРИТ-ПРОВАЛ — ОРБИТАЛКИ ПО ВСЕЙ КАРТЕ! -1 ❤️', {
            damage: 1,
            orbitalBarrage: true,
          });
        } else if (roll >= need) {
          resolveBossMinigame('win', `🎲 Выпало ${roll} (нужно ${need}+) — УСПЕХ!`);
        } else {
          resolveBossMinigame('fail', `💥 Выпало ${roll} (< ${need}) — Змея пробивает -1 ❤️!`, { damage: 1 });
        }
      }
    };

    stage.appendChild(d20Cvs);
    stage.appendChild(rollBtn);
    mgBodyEl.appendChild(stage);
  }

  function buildMiniTTT(mg) {
    mgTitleEl.textContent = '❌ КРЕСТИКИ-НОЛИКИ ⭕';
    mgSubtitleEl.textContent = 'Обыграй Змею: Победа = +1 ❤️ · Ничья = мир · Поражение = Ожог';

    const cells = Array(9).fill('');
    const grid = document.createElement('div');
    grid.className = 'ttt-grid';
    const wins = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6],
    ];
    const checkWinner = (sym) => wins.some((line) => line.every((i) => cells[i] === sym));
    const emptyIndices = () => cells.map((v, i) => (v === '' ? i : -1)).filter((i) => i >= 0);

    const pickAiMove = () => {
      const empties = emptyIndices();
      for (const i of empties) {
        cells[i] = 'O';
        if (checkWinner('O')) { cells[i] = ''; return i; }
        cells[i] = '';
      }
      const smartBlock = S.settings.difficulty === 'hard' || S.settings.difficulty === 'pain' || S.settings.difficulty === 'hell' || Math.random() < 0.7;
      if (smartBlock) {
        for (const i of empties) {
          cells[i] = 'X';
          if (checkWinner('X')) { cells[i] = ''; return i; }
          cells[i] = '';
        }
      }
      if (cells[4] === '' && Math.random() < 0.65) return 4;
      return empties[Math.floor(Math.random() * empties.length)];
    };

    const render = () => {
      grid.innerHTML = '';
      cells.forEach((val, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `ttt-cell ${val.toLowerCase()}`;
        btn.textContent = val;
        btn.disabled = val !== '' || mg.resolved;
        btn.addEventListener('click', () => {
          if (mg.resolved || cells[idx] !== '') return;
          cells[idx] = 'X';
          window.SnakeAudio.playMinigameClick();
          render();
          if (checkWinner('X')) {
            resolveBossMinigame('win', '💚 ПОБЕДА! +1 ❤️ и бдительность Змеи упала!', { healOne: true });
            return;
          }
          if (emptyIndices().length === 0) {
            resolveBossMinigame('draw', '🤝 НИЧЬЯ — расходитесь без урона.');
            return;
          }
          const ai = pickAiMove();
          cells[ai] = 'O';
          render();
          if (checkWinner('O')) {
            resolveBossMinigame('fail', '🔥 ЗМЕЯ ВЫИГРАЛА! Получен ОЖОГ!', { burn: true });
          } else if (emptyIndices().length === 0) {
            resolveBossMinigame('draw', '🤝 НИЧЬЯ — расходитесь без урона.');
          }
        });
        grid.appendChild(btn);
      });
    };
    render();
    mgBodyEl.appendChild(grid);
  }

  function buildMiniTiming(mg) {
    const esc = mg.escapeStage || 0;
    const needHits = S.settings.difficulty === 'hell' || S.settings.difficulty === 'pain' ? 3 : 2;
    const baseZone = S.settings.difficulty === 'hell' ? 14 : S.settings.difficulty === 'pain' ? 16 : S.settings.difficulty === 'hard' ? 20 : 24;
    const zoneWidth = clamp(baseZone - esc * 0.75, 10, 26);
    let hits = 0;
    let zoneStart = 20 + Math.random() * (60 - zoneWidth);
    let pos = 0;
    let spdDir = 1;
    const baseSpeed = S.settings.difficulty === 'hell' ? 155 : S.settings.difficulty === 'pain' ? 135 : 108;
    let speed = baseSpeed * (1 + esc * 0.085);

    mgTitleEl.textContent = '⚡ ШКАЛА ТАЙМИНГА';
    mgSubtitleEl.textContent = `Попади в зелёную зону ${needHits} раза подряд (Пробел или клик)`;

    const wrap = document.createElement('div');
    wrap.className = 'timing-wrap';
    const counter = document.createElement('div');
    counter.style.fontFamily = "'Chakra Petch', monospace";
    counter.style.fontWeight = '700';
    counter.textContent = `Удары: 0 / ${needHits}`;

    const track = document.createElement('div');
    track.className = 'timing-track';
    const zoneEl = document.createElement('div');
    zoneEl.className = 'timing-zone';
    zoneEl.style.left = `${zoneStart}%`;
    zoneEl.style.width = `${zoneWidth}%`;
    const cursorEl = document.createElement('div');
    cursorEl.className = 'timing-cursor';
    track.appendChild(zoneEl);
    track.appendChild(cursorEl);

    const strikeBtn = document.createElement('button');
    strikeBtn.type = 'button';
    strikeBtn.className = 'mg-btn primary';
    strikeBtn.textContent = 'УДАР! (Пробел)';

    const tryStrike = () => {
      if (mg.resolved) return;
      if (pos >= zoneStart - 1 && pos <= zoneStart + zoneWidth + 1) {
        hits++;
        window.SnakeAudio.playMinigameClick();
        counter.textContent = `Удары: ${hits} / ${needHits}`;
        if (hits >= needHits) {
          resolveBossMinigame('win', '⚡ ИДЕАЛЬНЫЙ ТАЙМИНГ! Змея в ярости!');
        } else {
          zoneStart = 12 + Math.random() * (76 - zoneWidth);
          zoneEl.style.left = `${zoneStart}%`;
          speed *= 1.18;
        }
      } else {
        resolveBossMinigame('fail', '💥 ПРОМАХ! Босс обжигает тебя лазером!', { burn: true });
      }
    };

    strikeBtn.addEventListener('click', tryStrike);
    track.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      tryStrike();
    });
    mg.onSpace = tryStrike;
    mg.onUpdate = (_nowMs, dt) => {
      if (mg.resolved) return;
      pos += spdDir * speed * dt;
      if (pos >= 100) { pos = 100; spdDir = -1; }
      else if (pos <= 0) { pos = 0; spdDir = 1; }
      cursorEl.style.left = `${pos}%`;
    };

    wrap.appendChild(counter);
    wrap.appendChild(track);
    wrap.appendChild(strikeBtn);
    mgBodyEl.appendChild(wrap);
  }

  function buildMiniBlackjack(mg) {
    mgTitleEl.textContent = '🃏 БЛЭКДЖЕК (21)';
    mgSubtitleEl.textContent = 'Набери ближе к 21 чем Красная Змея (без перебора)';

    const suits = ['♠', '♥', '♦', '♣'];
    const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    const deck = [];
    suits.forEach((s) => ranks.forEach((r) => deck.push({ s, r, red: s === '♥' || s === '♦' })));
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    const handVal = (cards) => {
      let sum = 0;
      let aces = 0;
      cards.forEach((c) => {
        if (c.r === 'A') { aces++; sum += 11; }
        else if (['K', 'Q', 'J'].includes(c.r)) sum += 10;
        else sum += Number(c.r);
      });
      while (sum > 21 && aces > 0) { sum -= 10; aces--; }
      return sum;
    };

    const pHand = [deck.pop(), deck.pop()];
    const dHand = [deck.pop(), deck.pop()];
    let revealDealer = false;

    const table = document.createElement('div');
    table.className = 'bj-table';
    const dBox = document.createElement('div');
    dBox.className = 'bj-hand';
    const pBox = document.createElement('div');
    pBox.className = 'bj-hand';
    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.gap = '8px';
    const hitBtn = document.createElement('button');
    hitBtn.type = 'button';
    hitBtn.className = 'mg-btn primary';
    hitBtn.textContent = 'ВЗЯТЬ ЕЩЁ';
    hitBtn.style.flex = '1';
    const standBtn = document.createElement('button');
    standBtn.type = 'button';
    standBtn.className = 'mg-btn safe';
    standBtn.textContent = 'ХВАТИТ';
    standBtn.style.flex = '1';

    const renderBJ = () => {
      const pSum = handVal(pHand);
      const dSum = revealDealer ? handVal(dHand) : handVal([dHand[0]]);
      dBox.innerHTML = `<div class="bj-hand-title"><span>🐍 Красная Змея</span><span>${revealDealer ? dSum : `${dSum}+?`}</span></div>`;
      const dCardsEl = document.createElement('div');
      dCardsEl.className = 'bj-cards';
      dHand.forEach((c, idx) => {
        const cardEl = document.createElement('div');
        if (!revealDealer && idx === 1) {
          cardEl.className = 'bj-card back';
          cardEl.textContent = '?';
        } else {
          cardEl.className = `bj-card ${c.red ? 'red' : ''}`;
          cardEl.innerHTML = `<span>${c.r}</span><span>${c.s}</span>`;
        }
        dCardsEl.appendChild(cardEl);
      });
      dBox.appendChild(dCardsEl);

      pBox.innerHTML = `<div class="bj-hand-title"><span>🐍 Ты</span><span>${pSum}</span></div>`;
      const pCardsEl = document.createElement('div');
      pCardsEl.className = 'bj-cards';
      pHand.forEach((c) => {
        const cardEl = document.createElement('div');
        cardEl.className = `bj-card ${c.red ? 'red' : ''}`;
        cardEl.innerHTML = `<span>${c.r}</span><span>${c.s}</span>`;
        pCardsEl.appendChild(cardEl);
      });
      pBox.appendChild(pCardsEl);
    };

    const doStand = () => {
      if (mg.resolved) return;
      revealDealer = true;
      hitBtn.disabled = true;
      standBtn.disabled = true;
      while (handVal(dHand) < 17) dHand.push(deck.pop());
      renderBJ();
      const ps = handVal(pHand);
      const ds = handVal(dHand);
      if (ds > 21 || ps > ds) {
        resolveBossMinigame('win', `🃏 ${ps} против ${ds} — ТЫ ОБЫГРАЛ ЗМЕЮ!`);
      } else if (ps === ds) {
        resolveBossMinigame('draw', `🤝 РОВНО ${ps}:${ds} — НИЧЬЯ!`);
      } else {
        resolveBossMinigame('fail', `🔥 ${ps} против ${ds} — Змея победила (+ОЖОГ)!`, { burn: true });
      }
    };

    hitBtn.addEventListener('click', () => {
      if (mg.resolved || revealDealer) return;
      pHand.push(deck.pop());
      window.SnakeAudio.playMinigameClick();
      renderBJ();
      const ps = handVal(pHand);
      if (ps > 21) {
        revealDealer = true;
        hitBtn.disabled = true;
        standBtn.disabled = true;
        renderBJ();
        resolveBossMinigame('fail', `💥 ПЕРЕБОР (${ps})! Получен ОЖОГ!`, { burn: true });
      } else if (ps === 21) {
        doStand();
      }
    });
    standBtn.addEventListener('click', doStand);
    mg.onSpace = () => standBtn.click();

    actions.appendChild(hitBtn);
    actions.appendChild(standBtn);
    table.appendChild(dBox);
    table.appendChild(pBox);
    table.appendChild(actions);
    mgBodyEl.appendChild(table);
    renderBJ();

    if (handVal(pHand) === 21) {
      revealDealer = true;
      hitBtn.disabled = true;
      standBtn.disabled = true;
      renderBJ();
      resolveBossMinigame('win', '✨ ЧИСТЫЙ БЛЭКДЖЕК 21! Мгновенная победа!');
    }
  }

  function buildMiniCups(mg) {
    mgTitleEl.textContent = '🥤 НАПЁРСТКИ';
    mgSubtitleEl.textContent = 'Проследи, под каким колпаком скрыто сердце!';

    const arena = document.createElement('div');
    arena.className = 'cups-arena';
    const slots = [20, 50, 80]; // проценты по горизонтали
    const ballCup = Math.floor(Math.random() * 3);
    const cupEls = [];
    const cupSlot = [0, 1, 2];

    const esc = mg.escapeStage || 0;
    const speedFactor = Math.max(0.58, 1 - esc * 0.055);
    const baseSwapMs = S.settings.difficulty === 'hell' ? 230 : S.settings.difficulty === 'pain' ? 270 : 340;
    const swapMs = Math.max(150, Math.round(baseSwapMs * speedFactor));

    for (let i = 0; i < 3; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cup-btn lifted';
      btn.style.left = `${slots[cupSlot[i]]}%`;
      btn.style.transition = `left ${swapMs}ms ease-in-out`;
      btn.innerHTML = `<div class="cup-shell"></div>${i === ballCup ? '<div class="cup-gem"></div>' : ''}`;
      btn.addEventListener('click', () => {
        if (!mg.canPick || mg.resolved) return;
        mg.canPick = false;
        cupEls.forEach((el) => el.classList.add('lifted'));
        if (i === ballCup) {
          resolveBossMinigame('win', '🎯 В ТОЧКУ! Ты раскрыл трюк Змеи!');
        } else {
          resolveBossMinigame('fail', '🔥 ПУСТО! Змея обжигает за промах!', { burn: true });
        }
      });
      cupEls.push(btn);
      arena.appendChild(btn);
    }

    mg.canPick = false;
    const baseTotalSwaps = S.settings.difficulty === 'hell' ? 8 : S.settings.difficulty === 'pain' ? 7 : 5;
    const baseInterval = S.settings.difficulty === 'hell' ? 260 : S.settings.difficulty === 'pain' ? 300 : 370;
    const totalSwaps = baseTotalSwaps + Math.floor(esc / 2);
    const swapInterval = Math.max(175, Math.round(baseInterval * speedFactor));
    mg.swapCount = 0;
    mg.phaseStart = mg.nowMs;
    mg.nextSwapAt = mg.nowMs + 1050;
    mg.lowered = false;

    mg.onUpdate = (nowMs) => {
      if (mg.resolved || mg.canPick) return;
      if (!mg.lowered && nowMs - mg.phaseStart >= 750) {
        mg.lowered = true;
        cupEls.forEach((el) => el.classList.remove('lifted'));
      }
      if (mg.lowered && mg.swapCount < totalSwaps && nowMs >= mg.nextSwapAt) {
        mg.nextSwapAt = nowMs + swapInterval;
        const a = Math.floor(Math.random() * 3);
        let bIdx = Math.floor(Math.random() * 3);
        while (bIdx === a) bIdx = Math.floor(Math.random() * 3);
        [cupSlot[a], cupSlot[bIdx]] = [cupSlot[bIdx], cupSlot[a]];
        cupEls.forEach((el, idx) => {
          el.style.left = `${slots[cupSlot[idx]]}%`;
        });
        window.SnakeAudio.playMinigameClick();
        mg.swapCount++;
        if (mg.swapCount >= totalSwaps) {
          mg.readyAt = nowMs + swapInterval + 60;
        }
      }
      if (mg.readyAt && nowMs >= mg.readyAt) {
        mg.canPick = true;
        mg.readyAt = 0;
        mgSubtitleEl.textContent = 'Нажми на напёрсток с шариком!';
      }
    };
    mgBodyEl.appendChild(arena);
  }

  function buildMiniBomb(mg) {
    mgTitleEl.textContent = '💣 БОМБА С ПРОВОДАМИ';
    mgSubtitleEl.textContent = 'Разгадай записку и перережь нужный провод!';

    const baseColors = [
      { id: 'red', name: 'КРАСНЫЙ', hex: '#ff3b30' },
      { id: 'blue', name: 'СИНИЙ', hex: '#00a8ff' },
      { id: 'yellow', name: 'ЖЁЛТЫЙ', hex: '#ffd60a' },
      { id: 'green', name: 'ЗЕЛЁНЫЙ', hex: '#30d158' },
    ];
    for (let i = baseColors.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [baseColors[i], baseColors[j]] = [baseColors[j], baseColors[i]];
    }

    // Генерируем 4 уникальных кода клеммы и однозначную загадку
    const riddleType = Math.floor(Math.random() * 4);
    const targetIdx = Math.floor(Math.random() * 4);
    const target = baseColors[targetIdx];
    const codes = [];
    let noteTitle = 'ЗАПИСКА САПЁРА';
    let noteText = '';

    if (riddleType === 0) {
      // Шифр Цезаря +1 по русскому алфавиту
      const alpha = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
      const shiftWord = (w) =>
        w
          .split('')
          .map((ch) => {
            const idx = alpha.indexOf(ch);
            return idx === -1 ? ch : alpha[(idx + 1) % alpha.length];
          })
          .join('');
      baseColors.forEach((_, idx) => codes.push(String(12 + idx * 17)));
      noteTitle = 'ШИФР СДВИГА (+1)';
      noteText = `Каждая буква цели сдвинута на 1 шаг вперёд по алфавиту:\n«${shiftWord(target.name)}»\nПерережь расшифрованный цвет!`;
    } else if (riddleType === 1) {
      // Перевёртыш + мусорные звёздочки
      baseColors.forEach((_, idx) => codes.push(String(20 + idx * 11)));
      const garbled = target.name.split('').reverse().join('*');
      noteTitle = 'ОБРАТНАЯ ЗАПИСЬ';
      noteText = `Я спрятала провод в зеркале и посыпала помехами:\n«${garbled}»\nПрочитай с конца без «*» и режь!`;
    } else if (riddleType === 2) {
      // Уникальная математика по числам на клемме
      const sums = [9, 6, 4, 11];
      const chosen = [
        [2, 7], // 9
        [1, 5], // 6
        [1, 3], // 4
        [4, 7], // 11
      ];
      const targetPair = chosen[0];
      const otherPairs = chosen.slice(1);
      let oi = 0;
      for (let i = 0; i < 4; i++) {
        const pair = i === targetIdx ? targetPair : otherPairs[oi++];
        codes.push(`${pair[0]}${pair[1]}`);
      }
      noteTitle = 'КОД КЛЕММЫ';
      noteText = `Не смотри на цвета — режь провод, у которого СУММА ЦИФР на клемме ровно ${sums[0]}!`;
    } else {
      // Живая логика по текущему расположению проводов 1..4 сверху вниз
      baseColors.forEach((_, idx) => codes.push(`#${idx + 1}`));
      const aboveName = targetIdx > 0 ? baseColors[targetIdx - 1].name : null;
      const belowName = targetIdx < 3 ? baseColors[targetIdx + 1].name : null;
      const altNot = baseColors.find((c, i) => i !== targetIdx && c.id !== 'red');
      noteTitle = 'ЛОГИЧЕСКАЯ СХЕМА';
      if (aboveName && belowName) {
        noteText = `1. Верный провод лежит СТРОГО МЕЖДУ «${aboveName}» и «${belowName}».\n2. «${altNot.name}» точно ведёт к детонатору.`;
      } else if (targetIdx === 0) {
        noteText = `1. Верный провод стоит СРАЗУ НАД «${belowName}».\n2. Он не ниже второй позиции.`;
      } else {
        noteText = `1. Верный провод стоит СРАЗУ ПОД «${aboveName}».\n2. Ниже него проводов уже нет.`;
      }
    }

    const layout = document.createElement('div');
    layout.className = 'bomb-layout';

    const panel = document.createElement('div');
    panel.className = 'bomb-panel';
    baseColors.forEach((c, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wire-btn';
      btn.innerHTML = `<span>✂️ ${c.name}</span><span class="wire-line" style="background:${c.hex}"></span><span class="wire-tag">${codes[idx]}</span>`;
      btn.addEventListener('click', () => {
        if (mg.resolved) return;
        if (idx === targetIdx) {
          resolveBossMinigame('win', `✅ ОБЕЗВРЕЖЕНО! Провод ${c.name} верный!`);
        } else {
          resolveBossMinigame('fail', `💥 НЕ ТОТ ПРОВОД! Взрыв сносит -1 ❤️ и Ожог!`, { damage: 1, burn: true });
        }
      });
      panel.appendChild(btn);
    });

    const note = document.createElement('div');
    note.className = 'note-paper';
    note.innerHTML = `<strong>📜 ${noteTitle}</strong><div style="white-space:pre-line">${noteText}</div>`;

    layout.appendChild(panel);
    layout.appendChild(note);
    mgBodyEl.appendChild(layout);
  }

  function buildMiniDilemma(mg) {
    mgTitleEl.textContent = '⚖️ ДИЛЕММА ЗМЕЙ';
    mgSubtitleEl.textContent = 'Отступить или Укусить? Прочитай настрой Красной Змеи!';

    let drawCount = 0;
    const moods = [
      { text: '😤 Змея напряжённо шипит и прищурилась... (вероятнее УКУСИТ)', biteProb: 0.72 },
      { text: '😒 Змея отводит взгляд к углу арены... (вероятнее ОТСТУПИТ)', biteProb: 0.25 },
      { text: '⚡ Напряжение на пределе: ухмылка блефа! (50 / 50)', biteProb: 0.5 },
    ];

    const box = document.createElement('div');
    box.className = 'dilemma-box';
    const moodEl = document.createElement('div');
    moodEl.className = 'dilemma-mood';

    const acts = document.createElement('div');
    acts.className = 'dilemma-actions';
    const retreatBtn = document.createElement('button');
    retreatBtn.type = 'button';
    retreatBtn.className = 'mg-btn safe';
    retreatBtn.textContent = '🛡️ ОТСТУПИТЬ';
    const biteBtn = document.createElement('button');
    biteBtn.type = 'button';
    biteBtn.className = 'mg-btn danger';
    biteBtn.textContent = '🦷 УКУСИТЬ';

    let currentMood = moods[Math.floor(Math.random() * moods.length)];
    moodEl.textContent = currentMood.text;

    const playRound = (playerChoice) => {
      if (mg.resolved) return;
      const bossBites = Math.random() < currentMood.biteProb;
      const bossChoice = bossBites ? 'bite' : 'retreat';

      if (playerChoice === 'bite' && bossChoice === 'retreat') {
        resolveBossMinigame('win', '🦷💥 ТЫ ПОЙМАЛ ЕЁ НА ОТСТУПЛЕНИИ! Чистая победа!');
      } else if (playerChoice === 'bite' && bossChoice === 'bite') {
        resolveBossMinigame('fail', '💥 ЛОБОВОЕ СТОЛКНОВЕНИЕ! Оба укусили (-1 ❤️)!', { damage: 1 });
      } else if (playerChoice === 'retreat' && bossChoice === 'bite') {
        resolveBossMinigame('fail', '🔥 Змея укусила вдогонку! Получен ОЖОГ!', { burn: true });
      } else {
        drawCount++;
        window.SnakeAudio.playMinigameClick();
        if (drawCount >= 2) {
          resolveBossMinigame('draw', '🤝 ОБА ОТСТУПИЛИ ДВАЖДЫ — разошлись без урона.');
        } else {
          currentMood = moods[Math.floor(Math.random() * moods.length)];
          moodEl.textContent = `🤝 Оба отступили! Решающий взгляд: ${currentMood.text}`;
        }
      }
    };

    retreatBtn.addEventListener('click', () => playRound('retreat'));
    biteBtn.addEventListener('click', () => playRound('bite'));
    acts.appendChild(retreatBtn);
    acts.appendChild(biteBtn);
    box.appendChild(moodEl);
    box.appendChild(acts);
    mgBodyEl.appendChild(box);
  }

  // ===== 1. РУССКАЯ РУЛЕТКА (Buckshot Roulette) =====
  function buildMiniRoulette(mg) {
    mgTitleEl.textContent = '🔫 РУССКАЯ РУЛЕТКА';
    mgSubtitleEl.textContent = 'Боевых и холостых видно заранее. Холостой в себя = ещё ход!';

    const liveCount = Math.random() < 0.5 ? 2 : 3;
    const shells = [];
    for (let i = 0; i < 6; i++) shells.push(i < liveCount ? 'live' : 'blank');
    for (let i = shells.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shells[i], shells[j]] = [shells[j], shells[i]];
    }

    let cursor = 0;
    let locked = false;

    const wrap = document.createElement('div');
    wrap.className = 'mg-stage-box';
    const infoEl = document.createElement('div');
    infoEl.className = 'mg-pill';
    const cylEl = document.createElement('div');
    cylEl.className = 'rl-chambers';
    const logEl = document.createElement('div');
    logEl.style.fontSize = '12px';
    logEl.style.fontWeight = '700';
    logEl.textContent = 'Твой ход: выбери цель!';

    const btns = document.createElement('div');
    btns.className = 'mg-row-btns';
    const shootBossBtn = document.createElement('button');
    shootBossBtn.type = 'button';
    shootBossBtn.className = 'mg-btn';
    shootBossBtn.textContent = '🔫 В Босса';
    const shootSelfBtn = document.createElement('button');
    shootSelfBtn.type = 'button';
    shootSelfBtn.className = 'mg-btn';
    shootSelfBtn.textContent = '🪞 В себя (доп. ход)';
    btns.append(shootBossBtn, shootSelfBtn);
    wrap.append(infoEl, cylEl, logEl, btns);
    mgBodyEl.appendChild(wrap);

    const render = () => {
      const rem = shells.slice(cursor);
      const rLive = rem.filter((s) => s === 'live').length;
      const rBlank = rem.length - rLive;
      infoEl.textContent = `В барабане: 🔴 Боевых ${rLive} · 🔵 Холостых ${rBlank}`;
      cylEl.innerHTML = '';
      shells.forEach((s, idx) => {
        const dot = document.createElement('div');
        dot.className = `rl-shell ${idx < cursor ? `spent ${s}` : ''}`;
        dot.textContent = idx < cursor ? (s === 'live' ? '💥' : '○') : '?';
        cylEl.appendChild(dot);
      });
    };
    render();

    const shoot = (target) => {
      if (mg.resolved || locked || cursor >= shells.length) return;
      const cur = shells[cursor++];
      render();

      if (cur === 'live') {
        if (window.SnakeAudio.playSniperShot) window.SnakeAudio.playSniperShot('standard');
        if (target === 'boss') {
          resolveBossMinigame('win', '💥 БОЕВОЙ! Прямо в Красную Змею! (+1 ❤️)', { healOne: true });
        } else {
          resolveBossMinigame('fail', '💥 БОЕВОЙ В СЕБЯ! Красная Змея смеётся (-1 ❤️)', { damage: 1 });
        }
        return;
      }

      if (window.SnakeAudio.playMinigameClick) window.SnakeAudio.playMinigameClick();
      if (cursor >= shells.length) {
        resolveBossMinigame('win', '🎲 Патроны вышли — смелость вознаграждена!');
        return;
      }

      if (target === 'self') {
        logEl.textContent = '🔵 Холостой в себя! Дополнительный ход — бей!';
      } else {
        locked = true;
        shootBossBtn.disabled = true;
        shootSelfBtn.disabled = true;
        logEl.textContent = '🔵 Холостой! Очередь Красной Змеи...';
        setTimeout(() => {
          if (!S.bossMinigame || mg.resolved || cursor >= shells.length) return;
          const bossTarget = Math.random() < 0.7 ? 'player' : 'boss';
          const bShell = shells[cursor++];
          render();
          if (bShell === 'live') {
            if (window.SnakeAudio.playSniperShot) window.SnakeAudio.playSniperShot('standard');
            if (bossTarget === 'player') {
              resolveBossMinigame('fail', '💥 Босс выстрелил боевым в тебя! (-1 ❤️)', { damage: 1 });
            } else {
              resolveBossMinigame('win', '💥 Босс случайно подстрелил сам себя! (+1 ❤️)', { healOne: true });
            }
          } else {
            if (window.SnakeAudio.playMinigameClick) window.SnakeAudio.playMinigameClick();
            locked = false;
            shootBossBtn.disabled = false;
            shootSelfBtn.disabled = false;
            if (cursor >= shells.length) {
              resolveBossMinigame('win', '🎲 Обойма пуста — ты уцелел!');
            } else {
              logEl.textContent = '🔵 У босса щёлкнул холостой! Снова твой ход!';
            }
          }
        }, 580);
      }
    };

    shootBossBtn.addEventListener('click', () => shoot('boss'));
    shootSelfBtn.addEventListener('click', () => shoot('self'));
  }

  // ===== 2. ДУЭЛЬ ДИКОГО ЗАПАДА (High Noon) =====
  function buildMiniDuel(mg) {
    mgTitleEl.textContent = '🤠 ДУЭЛЬ: HIGH NOON';
    mgSubtitleEl.textContent = 'Жди сигнала «ОГОНЬ!» и нажми Пробел/кнопку быстрее босса!';

    const wrap = document.createElement('div');
    wrap.className = 'mg-stage-box';
    const arena = document.createElement('div');
    arena.className = 'duel-arena';
    const p1 = document.createElement('div');
    p1.className = 'duel-fighter';
    p1.textContent = '🐍';
    const banner = document.createElement('div');
    banner.className = 'duel-banner';
    banner.textContent = 'ЖДИ...';
    const p2 = document.createElement('div');
    p2.className = 'duel-fighter';
    p2.textContent = '🐲';
    arena.append(p1, banner, p2);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mg-btn';
    btn.textContent = '🔫 ВЫСТРЕЛИТЬ (ПРОБЕЛ)';
    wrap.append(arena, btn);
    mgBodyEl.appendChild(wrap);

    const waitMs = 1500 + Math.random() * 2600;
    const bossReactMs = mg.escapeStage > 0 ? 370 : 470;
    let signaledAt = 0;

    mg.onUpdate = (nowMs) => {
      if (mg.resolved) return;
      const el = nowMs - mg.startAt;
      if (!signaledAt && el >= waitMs) {
        signaledAt = nowMs;
        banner.textContent = '🔥 ОГОНЬ!';
        banner.classList.add('fire');
        if (window.SnakeAudio.playSniperLock) window.SnakeAudio.playSniperLock();
      } else if (signaledAt && nowMs - signaledAt >= bossReactMs) {
        if (window.SnakeAudio.playSniperShot) window.SnakeAudio.playSniperShot('standard');
        resolveBossMinigame('fail', '💥 Босс выхватил пушку быстрее! (-1 ❤️)', { damage: 1 });
      }
    };

    const fire = () => {
      if (mg.resolved) return;
      if (!signaledAt) {
        resolveBossMinigame('fail', '⚡ ФАЛЬСТАРТ! Стрелял до сигнала! (+ОЖОГ)', { burn: true });
      } else {
        const react = Math.round(mg.nowMs - signaledAt);
        if (window.SnakeAudio.playSniperShot) window.SnakeAudio.playSniperShot('standard');
        resolveBossMinigame('win', `🤠 БАХ! Реакция ${react} мс — быстрее босса! (+1 ❤️)`, { healOne: true });
      }
    };
    btn.addEventListener('click', fire);
    mg.onSpace = fire;
  }

  // ===== 3. РИТМ-НОТЫ (FNF Style) =====
  function buildMiniRhythm(mg) {
    mgTitleEl.textContent = '🎵 РИТМ-НОТЫ';
    mgSubtitleEl.textContent = 'Жми стрелки ← ↓ ↑ → (или кнопки) в зоне цели! Набей 8 нот!';

    const goal = 8;
    let hits = 0;
    const labels = ['←', '↓', '↑', '→'];
    const colors = ['#f43f5e', '#38bdf8', '#22c55e', '#facc15'];

    const wrap = document.createElement('div');
    wrap.className = 'mg-stage-box';
    const stat = document.createElement('div');
    stat.className = 'mg-pill';
    stat.textContent = `Попадания: 0 / ${goal}`;

    const cvs = document.createElement('canvas');
    cvs.width = 280;
    cvs.height = 170;
    cvs.className = 'rhythm-canvas';
    const c2d = cvs.getContext('2d');

    const keysRow = document.createElement('div');
    keysRow.className = 'rhythm-keys';
    const keyBtns = labels.map((lbl, lane) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'rhythm-key';
      b.textContent = lbl;
      b.style.color = colors[lane];
      keysRow.appendChild(b);
      return b;
    });

    wrap.append(stat, cvs, keysRow);
    mgBodyEl.appendChild(wrap);

    const notes = [];
    const targetY = 142;
    const speed = mg.escapeStage > 0 ? 155 : 128;
    let nextSpawn = mg.startAt + 250;

    const triggerLane = (lane) => {
      if (mg.resolved) return;
      const idx = notes.findIndex((n) => !n.hit && n.lane === lane && Math.abs(n.y - targetY) <= 24);
      const b = keyBtns[lane];
      if (idx !== -1) {
        notes[idx].hit = true;
        hits++;
        stat.textContent = `Попадания: ${hits} / ${goal}`;
        if (window.SnakeAudio.playMinigameClick) window.SnakeAudio.playMinigameClick();
        b.classList.add('hit');
        setTimeout(() => b.classList.remove('hit'), 110);
        if (hits >= goal) {
          resolveBossMinigame('win', '🎵 ИДЕАЛЬНОЕ КОМБО! Ритм пройден!');
        }
      } else {
        b.classList.add('miss');
        setTimeout(() => b.classList.remove('miss'), 110);
      }
    };

    keyBtns.forEach((b, lane) => b.addEventListener('click', () => triggerLane(lane)));
    mg.onKey = (e) => {
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'a' || k === 'A' || k === 'ф' || k === 'Ф') { triggerLane(0); return true; }
      if (k === 'ArrowDown' || k === 's' || k === 'S' || k === 'ы' || k === 'Ы') { triggerLane(1); return true; }
      if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'ц' || k === 'Ц') { triggerLane(2); return true; }
      if (k === 'ArrowRight' || k === 'd' || k === 'D' || k === 'в' || k === 'В') { triggerLane(3); return true; }
      return false;
    };

    mg.onUpdate = (nowMs, dt) => {
      if (nowMs >= nextSpawn && !mg.resolved) {
        nextSpawn = nowMs + 480 + Math.random() * 240;
        notes.push({ lane: Math.floor(Math.random() * 4), y: -14, hit: false });
      }
      c2d.clearRect(0, 0, cvs.width, cvs.height);
      const colW = cvs.width / 4;
      for (let i = 0; i < 4; i++) {
        c2d.strokeStyle = 'rgba(148,163,184,0.16)';
        c2d.strokeRect(i * colW, 0, colW, cvs.height);
        c2d.strokeStyle = colors[i];
        c2d.lineWidth = 2;
        c2d.strokeRect(i * colW + 10, targetY - 12, colW - 20, 24);
      }
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i];
        n.y += speed * dt;
        if (n.hit || n.y > cvs.height + 20) {
          notes.splice(i, 1);
          continue;
        }
        const cx = n.lane * colW + colW / 2;
        c2d.fillStyle = colors[n.lane];
        c2d.beginPath();
        c2d.roundRect(cx - 18, n.y - 10, 36, 20, 5);
        c2d.fill();
        c2d.fillStyle = '#0f172a';
        c2d.font = 'bold 14px sans-serif';
        c2d.textAlign = 'center';
        c2d.fillText(labels[n.lane], cx, n.y + 5);
      }
    };
  }

  // ===== 4. МИНИ-АИМ (усложнённый: движущиеся цели) =====
  function buildMiniAim(mg) {
    mgTitleEl.textContent = '🎯 МИНИ-АИМ';
    mgSubtitleEl.textContent = 'Сбей 10 движущихся мишеней 🎯! Черепа 💀 отнимают прогресс!';

    const goal = 10;
    let hits = 0;
    const wrap = document.createElement('div');
    wrap.className = 'mg-stage-box';
    const stat = document.createElement('div');
    stat.className = 'mg-pill';
    stat.textContent = `Сбито: 0 / ${goal}`;
    const field = document.createElement('div');
    field.className = 'aim-field';
    wrap.append(stat, field);
    mgBodyEl.appendChild(wrap);

    const targets = [];
    const spawnOne = (isTrap) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `aim-target ${isTrap ? 'trap' : 'good'}`;
      el.style.width = isTrap ? '30px' : '26px';
      el.style.height = isTrap ? '30px' : '26px';
      el.style.fontSize = isTrap ? '15px' : '14px';
      el.textContent = isTrap ? '💀' : '🎯';
      const x = 24 + Math.random() * 292;
      const y = 24 + Math.random() * 127;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      const ang = Math.random() * Math.PI * 2;
      const spd = isTrap ? 52 : (mg.escapeStage > 0 ? 96 : 74);
      const obj = {
        el,
        isTrap,
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        until: mg.nowMs + (isTrap ? 2400 : 1280),
      };
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (mg.resolved) return;
        const i = targets.indexOf(obj);
        if (i !== -1) targets.splice(i, 1);
        el.remove();
        if (isTrap) {
          hits = Math.max(0, hits - 2);
          if (window.SnakeAudio.playMinigameFail) window.SnakeAudio.playMinigameFail();
          stat.textContent = `💀 Ловушка (-2)! Сбито: ${hits} / ${goal}`;
        } else {
          hits++;
          if (window.SnakeAudio.playMinigameClick) window.SnakeAudio.playMinigameClick();
          stat.textContent = `Сбито: ${hits} / ${goal}`;
          if (hits >= goal) {
            resolveBossMinigame('win', '🎯 СНАЙПЕРСКАЯ ТОЧНОСТЬ! Мишени сбиты!');
          } else {
            spawnOne(false);
          }
        }
      });
      field.appendChild(el);
      targets.push(obj);
    };

    spawnOne(false);
    spawnOne(false);
    spawnOne(true);
    spawnOne(true);
    if (mg.escapeStage > 0) spawnOne(true);

    mg.onUpdate = (nowMs, dt) => {
      for (let i = targets.length - 1; i >= 0; i--) {
        const t = targets[i];
        if (nowMs >= t.until) {
          const wasTrap = t.isTrap;
          t.el.remove();
          targets.splice(i, 1);
          spawnOne(wasTrap);
          continue;
        }
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        if (t.x < 18 || t.x > 322) { t.vx = -t.vx; t.x = clamp(t.x, 18, 322); }
        if (t.y < 18 || t.y > 157) { t.vy = -t.vy; t.y = clamp(t.y, 18, 157); }
        t.el.style.left = `${t.x}px`;
        t.el.style.top = `${t.y}px`;
      }
      if (targets.filter((t) => !t.isTrap).length < 2 && !mg.resolved) {
        spawnOne(false);
      }
    };
  }

  // ===== 5. СЛОТ-МАШИНА 777 =====
  function buildMiniSlots(mg) {
    mgTitleEl.textContent = '🎰 СЛОТ-МАШИНА 777';
    mgSubtitleEl.textContent = 'Останови 3 одинаковых значка или 2 семёрки 7️⃣! (Пробел/кнопка)';

    const icons = ['7️⃣', '🍎', '💎', '🍒', '⚡'];
    const wrap = document.createElement('div');
    wrap.className = 'mg-stage-box';
    const row = document.createElement('div');
    row.className = 'slots-row';
    const reels = [0, 1, 2].map(() => {
      const d = document.createElement('div');
      d.className = 'slot-reel';
      d.textContent = icons[0];
      row.appendChild(d);
      return d;
    });
    const info = document.createElement('div');
    info.className = 'mg-pill';
    info.textContent = 'Останови барабан #1';
    const stopBtn = document.createElement('button');
    stopBtn.type = 'button';
    stopBtn.className = 'mg-btn';
    stopBtn.textContent = '⏹ СТОП (ПРОБЕЛ)';
    wrap.append(row, info, stopBtn);
    mgBodyEl.appendChild(wrap);

    const locked = [false, false, false];
    const vals = [0, 1, 2];
    let activeIdx = 0;
    let lastTick = 0;
    let spinning = true;

    const resetSpin = () => {
      locked[0] = locked[1] = locked[2] = false;
      reels.forEach((r) => r.classList.remove('locked'));
      activeIdx = 0;
      spinning = true;
      info.textContent = 'Мимо! Крутим снова — останови #1';
    };

    mg.onUpdate = (nowMs) => {
      if (!spinning || mg.resolved) return;
      const stepMs = mg.escapeStage > 0 ? 155 : 195;
      if (nowMs - lastTick >= stepMs) {
        lastTick = nowMs;
        for (let i = 0; i < 3; i++) {
          if (!locked[i]) {
            vals[i] = (vals[i] + 1 + i) % icons.length;
            reels[i].textContent = icons[vals[i]];
          }
        }
      }
    };

    const stopCurrent = () => {
      if (mg.resolved || !spinning || activeIdx >= 3) return;
      locked[activeIdx] = true;
      reels[activeIdx].classList.add('locked');
      if (window.SnakeAudio.playMinigameClick) window.SnakeAudio.playMinigameClick();
      activeIdx++;

      if (activeIdx < 3) {
        info.textContent = `Останови барабан #${activeIdx + 1}`;
        return;
      }

      spinning = false;
      const res = vals.map((v) => icons[v]);
      const allSame = res[0] === res[1] && res[1] === res[2];
      const sevens = res.filter((x) => x === '7️⃣').length;
      if (allSame && sevens === 3) {
        resolveBossMinigame('win', '🎰 ДЖЕКПОТ 777! Полный хил! (+❤️❤️❤️)', { fullHeal: true });
      } else if (allSame || sevens >= 2) {
        resolveBossMinigame('win', `🎰 ВЫИГРЫШ! ${res.join(' ')} (+1 ❤️)`, { healOne: true });
      } else {
        if (window.SnakeAudio.playMinigameFail) window.SnakeAudio.playMinigameFail();
        info.textContent = `Мимо (${res.join(' ')})... Повтор!`;
        setTimeout(() => {
          if (S.bossMinigame && !mg.resolved) resetSpin();
        }, 420);
      }
    };

    stopBtn.addEventListener('click', stopCurrent);
    mg.onSpace = stopCurrent;
  }

  // ===== 6. СЕЙФ С КОДОМ (4 цифры из 1-6 + подсказка) =====
  function buildMiniSafe(mg) {
    mgTitleEl.textContent = '🔐 ВЗЛОМ СЕЙФА';
    mgSubtitleEl.textContent = 'Подбери 4-значный код (цифры 1–6). Зелёный = верно, Жёлтый = не там!';

    const digits = ['1', '2', '3', '4', '5', '6'];
    const secret = Array.from({ length: 4 }, () => digits[Math.floor(Math.random() * digits.length)]);
    const evalGuess = (g) => {
      const res = ['miss', 'miss', 'miss', 'miss'];
      const used = [false, false, false, false];
      for (let i = 0; i < 4; i++) {
        if (g[i] === secret[i]) {
          res[i] = 'exact';
          used[i] = true;
        }
      }
      for (let i = 0; i < 4; i++) {
        if (res[i] === 'exact') continue;
        for (let j = 0; j < 4; j++) {
          if (!used[j] && g[i] === secret[j]) {
            res[i] = 'near';
            used[j] = true;
            break;
          }
        }
      }
      return res;
    };

    // Одна стартовая попытка-подсказка, чтобы точно успеть за 24с
    const seedGuess = digits.slice().sort(() => Math.random() - 0.5).slice(0, 4);
    const history = [{ guess: seedGuess, states: evalGuess(seedGuess) }];
    if (history[0].states.every((s) => s === 'exact')) {
      seedGuess[0] = digits.find((d) => d !== secret[0]);
      history[0].states = evalGuess(seedGuess);
    }

    let current = [];
    const wrap = document.createElement('div');
    wrap.className = 'mg-stage-box';
    const rowsEl = document.createElement('div');
    rowsEl.className = 'safe-rows';
    const padEl = document.createElement('div');
    padEl.className = 'safe-pad';

    const render = () => {
      rowsEl.innerHTML = '';
      history.slice(-4).forEach((row) => {
        const rEl = document.createElement('div');
        rEl.className = 'safe-row';
        row.guess.forEach((ch, idx) => {
          const cEl = document.createElement('div');
          cEl.className = `safe-cell ${row.states[idx]}`;
          cEl.textContent = ch;
          rEl.appendChild(cEl);
        });
        rowsEl.appendChild(rEl);
      });
      const curRow = document.createElement('div');
      curRow.className = 'safe-row';
      for (let i = 0; i < 4; i++) {
        const cEl = document.createElement('div');
        cEl.className = 'safe-cell';
        cEl.textContent = current[i] || '·';
        curRow.appendChild(cEl);
      }
      rowsEl.appendChild(curRow);
    };

    const submit = () => {
      if (mg.resolved || current.length < 4) return;
      const g = current.slice();
      const states = evalGuess(g);
      history.push({ guess: g, states });
      current = [];
      render();
      if (states.every((s) => s === 'exact')) {
        resolveBossMinigame('win', `🔓 СЕЙФ ВСКРЫТ! Код: ${secret.join('')} (+1 ❤️)`, { healOne: true });
      } else {
        if (window.SnakeAudio.playMinigameClick) window.SnakeAudio.playMinigameClick();
      }
    };

    const pushDigit = (d) => {
      if (mg.resolved || current.length >= 4) return;
      current.push(d);
      if (window.SnakeAudio.playMinigameClick) window.SnakeAudio.playMinigameClick();
      render();
      if (current.length === 4) submit();
    };

    digits.forEach((d) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mg-btn safe-key';
      b.textContent = d;
      b.addEventListener('click', () => pushDigit(d));
      padEl.appendChild(b);
    });
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'mg-btn safe-key';
    backBtn.textContent = '⌫';
    backBtn.addEventListener('click', () => {
      if (!mg.resolved && current.length > 0) {
        current.pop();
        render();
      }
    });
    padEl.appendChild(backBtn);

    wrap.append(rowsEl, padEl);
    mgBodyEl.appendChild(wrap);
    render();

    mg.onKey = (e) => {
      if (digits.includes(e.key)) { pushDigit(e.key); return true; }
      if (e.key === 'Backspace') { if (current.length > 0) { current.pop(); render(); } return true; }
      if (e.key === 'Enter' || e.key === ' ') { submit(); return true; }
      return false;
    };
  }

  // ===== 7. НАЙДИ ЛИШНИЙ =====
  function buildMiniOddOne(mg) {
    mgTitleEl.textContent = '👀 НАЙДИ ЛИШНИЙ';
    mgSubtitleEl.textContent = 'Найди отличающийся значок на поле! 3 быстрых раунда!';

    const pairs = [
      ['🍎', '🍅'],
      ['🐍', '🦎'],
      ['💎', '🔷'],
      ['😈', '👿'],
      ['🌕', '🟡'],
      ['🍓', '🍒'],
    ];
    let round = 0;
    const totalRounds = 3;

    const wrap = document.createElement('div');
    wrap.className = 'mg-stage-box';
    const stat = document.createElement('div');
    stat.className = 'mg-pill';
    const grid = document.createElement('div');
    grid.className = 'mg-tile-grid';
    wrap.append(stat, grid);
    mgBodyEl.appendChild(wrap);

    const buildRound = () => {
      const cols = round === 0 ? 4 : 5;
      const rows = round === 0 ? 3 : 4;
      const total = cols * rows;
      const pair = pairs[(Math.floor(Math.random() * pairs.length) + round) % pairs.length];
      const oddIdx = Math.floor(Math.random() * total);
      stat.textContent = `Раунд ${round + 1} / ${totalRounds}`;
      grid.style.gridTemplateColumns = `repeat(${cols}, 44px)`;
      grid.innerHTML = '';

      for (let i = 0; i < total; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mg-tile-btn';
        b.textContent = i === oddIdx ? pair[1] : pair[0];
        b.addEventListener('click', () => {
          if (mg.resolved) return;
          if (i === oddIdx) {
            round++;
            if (window.SnakeAudio.playMinigameClick) window.SnakeAudio.playMinigameClick();
            if (round >= totalRounds) {
              resolveBossMinigame('win', '👁️ ЗОРКИЙ ГЛАЗ! Все отличия найдены!');
            } else {
              buildRound();
            }
          } else {
            if (window.SnakeAudio.playMinigameFail) window.SnakeAudio.playMinigameFail();
            b.classList.add('bad-card');
            mg.startAt -= 700; // небольшой штраф времени за промах
          }
        });
        grid.appendChild(b);
      }
    };
    buildRound();
  }

  // ===== 8. БЫСТРОЕ МЕМОРИ =====
  function buildMiniMemory(mg) {
    mgTitleEl.textContent = '🃏 БЫСТРОЕ МЕМОРИ';
    mgSubtitleEl.textContent = 'Запомни 4 золотых яблока 🍎 и не открой бомбы 💣!';

    const cards = ['🍎', '🍎', '🍎', '🍎', '💣', '💣', '🛡️', '🛡️', '🪙', '🪙', '🍀', '🍀'];
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }

    const wrap = document.createElement('div');
    wrap.className = 'mg-stage-box';
    const stat = document.createElement('div');
    stat.className = 'mg-pill';
    stat.textContent = 'Запоминай расположение...';
    const grid = document.createElement('div');
    grid.className = 'mg-tile-grid';
    grid.style.gridTemplateColumns = 'repeat(4, 48px)';
    wrap.append(stat, grid);
    mgBodyEl.appendChild(wrap);

    let revealed = true;
    let foundGold = 0;
    const opened = Array(12).fill(false);

    const btns = cards.map((sym, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mg-tile-btn';
      b.style.width = '48px';
      b.textContent = sym;
      b.addEventListener('click', () => {
        if (mg.resolved || revealed || opened[idx]) return;
        opened[idx] = true;
        b.classList.remove('hidden-card');
        b.textContent = sym;
        if (sym === '💣') {
          b.classList.add('bad-card');
          if (window.SnakeAudio.playExplosion) window.SnakeAudio.playExplosion(false);
          resolveBossMinigame('fail', '💣 БУМ! Открыл бомбу в памяти! (-1 ❤️)', { damage: 1 });
        } else if (sym === '🍎') {
          b.classList.add('good-card');
          foundGold++;
          if (window.SnakeAudio.playMinigameClick) window.SnakeAudio.playMinigameClick();
          stat.textContent = `Найдено яблок: ${foundGold} / 4`;
          if (foundGold >= 4) {
            resolveBossMinigame('win', '🧠 ОТЛИЧНАЯ ПАМЯТЬ! Все 4 яблока найдены!');
          }
        } else {
          if (window.SnakeAudio.playMinigameClick) window.SnakeAudio.playMinigameClick();
        }
      });
      grid.appendChild(b);
      return b;
    });

    const peekMs = mg.escapeStage > 0 ? 1500 : 1900;
    mg.onUpdate = (nowMs) => {
      if (revealed && nowMs - mg.startAt >= peekMs) {
        revealed = false;
        stat.textContent = 'Открой все 4 🍎 (найдено: 0/4)';
        btns.forEach((b) => {
          b.classList.add('hidden-card');
          b.textContent = '?';
        });
      }
    };
  }

  // ===== 9. МИНИ-РАННЕР (Dino-Змейка) =====
  function buildMiniRunner(mg) {
    mgTitleEl.textContent = '🦖 МИНИ-РАННЕР';
    mgSubtitleEl.textContent = 'Прыгай через шипы на Пробел или кликом! Выживи 10 секунд!';
    mg.winOnTimeout = true;
    mg.winOnTimeoutMsg = '🦖 КРАСАВА! Все препятствия пройдены!';

    const wrap = document.createElement('div');
    wrap.className = 'mg-stage-box';
    const stat = document.createElement('div');
    stat.className = 'mg-pill';
    stat.textContent = 'Пробел / Клик = Прыжок!';

    const cvs = document.createElement('canvas');
    cvs.width = 400;
    cvs.height = 140;
    cvs.className = 'runner-canvas';
    const c2d = cvs.getContext('2d');

    const jumpBtn = document.createElement('button');
    jumpBtn.type = 'button';
    jumpBtn.className = 'mg-btn';
    jumpBtn.textContent = '⬆️ ПРЫГНУТЬ (ПРОБЕЛ)';
    wrap.append(stat, cvs, jumpBtn);
    mgBodyEl.appendChild(wrap);

    const groundY = 112;
    const px = 64;
    let py = groundY;
    let vy = 0;
    const speed = mg.escapeStage > 0 ? 295 : 252;
    const spikes = [];
    let nextSpawn = mg.startAt + 520;

    const jump = () => {
      if (mg.resolved) return;
      if (py >= groundY - 2) {
        vy = -420;
        if (window.SnakeAudio.playMinigameClick) window.SnakeAudio.playMinigameClick();
      }
    };
    jumpBtn.addEventListener('click', jump);
    cvs.addEventListener('click', jump);
    mg.onSpace = jump;
    mg.onKey = (e) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'ц' || e.key === 'Ц') {
        jump();
        return true;
      }
      return false;
    };

    mg.onUpdate = (nowMs, dt) => {
      if (mg.resolved) return;
      const el = (nowMs - mg.startAt) / 1000;
      stat.textContent = `Продержался: ${el.toFixed(1)} / 10.0с`;
      if (el >= 10.0) {
        resolveBossMinigame('win', '🦖 КРАСАВА! Все шипы перепрыгнуты!');
        return;
      }

      vy += 1460 * dt;
      py = Math.min(groundY, py + vy * dt);
      if (py >= groundY) vy = 0;

      if (nowMs >= nextSpawn) {
        nextSpawn = nowMs + (mg.escapeStage > 0 ? 540 : 620) + Math.random() * 340;
        const r = Math.random();
        if (r < 0.28 && el > 2.0) {
          // Летящий верхний шип-лезвие: перепрыгнуть нельзя, надо пробежать снизу!
          spikes.push({ kind: 'fly', x: cvs.width + 20, y: groundY - 34, w: 28, h: 16 });
        } else if (r < 0.62) {
          // Двойной шип
          spikes.push({ kind: 'ground', x: cvs.width + 20, w: 18, h: 26 });
          spikes.push({ kind: 'ground', x: cvs.width + 40, w: 18, h: 24 });
        } else {
          // Высокий одиночный кристалл
          spikes.push({ kind: 'ground', x: cvs.width + 20, w: 22, h: 32 });
        }
      }

      c2d.clearRect(0, 0, cvs.width, cvs.height);
      c2d.fillStyle = '#334155';
      c2d.fillRect(0, groundY + 12, cvs.width, 4);

      // Змейка-бегун
      c2d.fillStyle = '#22c55e';
      c2d.beginPath();
      c2d.roundRect(px - 22, py - 12, 24, 14, 4);
      c2d.fill();
      c2d.fillStyle = '#4ade80';
      c2d.beginPath();
      c2d.arc(px + 6, py - 6, 11, 0, Math.PI * 2);
      c2d.fill();
      c2d.fillStyle = '#0f172a';
      c2d.fillRect(px + 9, py - 9, 4, 4);

      for (let i = spikes.length - 1; i >= 0; i--) {
        const sp = spikes[i];
        sp.x -= speed * dt;
        if (sp.x < -40) {
          spikes.splice(i, 1);
          continue;
        }
        if (sp.kind === 'fly') {
          c2d.fillStyle = '#f97316';
          c2d.beginPath();
          c2d.roundRect(sp.x - sp.w / 2, sp.y - sp.h / 2, sp.w, sp.h, 4);
          c2d.fill();
          c2d.fillStyle = '#fef08a';
          c2d.fillRect(sp.x - sp.w / 2 + 4, sp.y - 2, sp.w - 8, 4);

          if (Math.abs(sp.x - px) < sp.w * 0.44 + 8 && Math.abs((py - 6) - sp.y) < sp.h * 0.5 + 8) {
            resolveBossMinigame('fail', '💥 ВРЕЗАЛСЯ В ВЕРХНИЙ ДРОН! (-1 ❤️)', { damage: 1 });
            return;
          }
        } else {
          const topY = groundY + 12 - sp.h;
          c2d.fillStyle = '#ef4444';
          c2d.beginPath();
          c2d.moveTo(sp.x - sp.w / 2, groundY + 12);
          c2d.lineTo(sp.x, topY);
          c2d.lineTo(sp.x + sp.w / 2, groundY + 12);
          c2d.closePath();
          c2d.fill();

          if (Math.abs(sp.x - px) < sp.w * 0.42 + 8 && py + 10 > topY + 4) {
            resolveBossMinigame('fail', '💥 НАТКНУЛСЯ НА ШИП! Красная Змея смеётся (-1 ❤️)', { damage: 1 });
            return;
          }
        }
      }
    };
  }

  // ===== 10. ПЕРЕТЯГИВАНИЕ КАНАТА =====
  function buildMiniTug(mg) {
    mgTitleEl.textContent = '💪 ПЕРЕТЯГИВАНИЕ КАНАТА';
    mgSubtitleEl.textContent = 'Кликай или жми ПРОБЕЛ изо всех сил, перетяни канат к себе!';

    let pos = 44; // 0 = босс слева, 100 = игрок справа
    const pullForce = mg.escapeStage > 0 ? 30.5 : 25.5;

    const wrap = document.createElement('div');
    wrap.className = 'mg-stage-box';
    const heads = document.createElement('div');
    heads.style.cssText = 'width:100%;display:flex;justify-content:space-between;font-weight:800;font-size:13px;';
    heads.innerHTML = '<span>🐲 Красная Змея</span><span>🐍 Ты</span>';

    const bar = document.createElement('div');
    bar.className = 'tug-bar';
    const knot = document.createElement('div');
    knot.className = 'tug-knot';
    knot.style.left = `${pos}%`;
    bar.appendChild(knot);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mg-btn';
    btn.textContent = '💪 ТЯНУТЬ! (ПРОБЕЛ / КЛИК)';
    wrap.append(heads, bar, btn);
    mgBodyEl.appendChild(wrap);

    const tug = () => {
      if (mg.resolved) return;
      pos = Math.min(100, pos + 6.6);
      knot.style.left = `${pos}%`;
      if (window.SnakeAudio.playMinigameClick) window.SnakeAudio.playMinigameClick();
      if (pos >= 95) {
        resolveBossMinigame('win', '💪 ЧИСТАЯ СИЛА! Перетянул Красную Змею! (+1 ❤️)', { healOne: true });
      }
    };
    btn.addEventListener('click', tug);
    mg.onSpace = tug;

    mg.onUpdate = (_nowMs, dt) => {
      if (mg.resolved) return;
      pos = Math.max(0, pos - pullForce * dt);
      knot.style.left = `${pos}%`;
      if (pos <= 5) {
        resolveBossMinigame('fail', '🐲 БОСС ПЕРЕТЯНУЛ КАНАТ! (+ОЖОГ)', { burn: true });
      }
    };
  }

  function startBossMinigame(forcedKind = null, escapeStage = 0) {
    if (!mgOverlayEl) return;
    if (!forcedKind) {
      if (S.minigameBag.length === 0) {
        S.minigameBag = [
          'chess', 'd20', 'tictactoe', 'timing', 'blackjack', 'cups', 'bomb', 'dilemma',
          'roulette', 'duel', 'rhythm', 'aim', 'slots', 'safe', 'oddone', 'memory', 'runner', 'tug',
        ];
        for (let i = S.minigameBag.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [S.minigameBag[i], S.minigameBag[j]] = [S.minigameBag[j], S.minigameBag[i]];
        }
      }
    }
    const kind = forcedKind || S.minigameBag.pop();
    const nowMs = performance.now() - S.totalPausedMs;
    const durMap = {
      chess: 20000, bomb: 19000, blackjack: 22000, d20: 12000, tictactoe: 18000, timing: 14000, cups: 14000, dilemma: 14000,
      roulette: 18000, duel: 12000, rhythm: 18000, aim: 14000, slots: 15000, safe: 24000, oddone: 14000, memory: 17000, runner: 11200, tug: 11000,
    };
    const durMult = escapeStage > 0 ? Math.max(0.56, 1 - escapeStage * 0.06) : 1;

    S.minigameResumeFreezeUntil = 0;
    S.inputQueue = [];
    S.lastTickTime = nowMs;
    S.prevSnake = S.snake.map((s) => ({ ...s }));
    S.bossMinigame = {
      kind,
      escapeStage,
      startAt: nowMs,
      nowMs,
      duration: Math.round((durMap[kind] || 16000) * durMult),
      resolved: false,
      outcome: null,
      closeAt: 0,
      resolveOpts: {},
      onUpdate: null,
      onSpace: null,
      onKey: null,
      winOnTimeout: false,
      winOnTimeoutMsg: '',
    };

    mgBodyEl.innerHTML = '';
    mgStatusEl.className = 'mg-status hidden';
    mgStatusEl.textContent = '';
    mgOverlayEl.classList.remove('hidden');
    window.SnakeAudio.playMysteryOrbOpen();

    if (kind === 'chess') buildMiniChess(S.bossMinigame);
    else if (kind === 'd20') buildMiniD20(S.bossMinigame);
    else if (kind === 'tictactoe') buildMiniTTT(S.bossMinigame);
    else if (kind === 'timing') buildMiniTiming(S.bossMinigame);
    else if (kind === 'blackjack') buildMiniBlackjack(S.bossMinigame);
    else if (kind === 'cups') buildMiniCups(S.bossMinigame);
    else if (kind === 'bomb') buildMiniBomb(S.bossMinigame);
    else if (kind === 'dilemma') buildMiniDilemma(S.bossMinigame);
    else if (kind === 'roulette') buildMiniRoulette(S.bossMinigame);
    else if (kind === 'duel') buildMiniDuel(S.bossMinigame);
    else if (kind === 'rhythm') buildMiniRhythm(S.bossMinigame);
    else if (kind === 'aim') buildMiniAim(S.bossMinigame);
    else if (kind === 'slots') buildMiniSlots(S.bossMinigame);
    else if (kind === 'safe') buildMiniSafe(S.bossMinigame);
    else if (kind === 'oddone') buildMiniOddOne(S.bossMinigame);
    else if (kind === 'memory') buildMiniMemory(S.bossMinigame);
    else if (kind === 'runner') buildMiniRunner(S.bossMinigame);
    else if (kind === 'tug') buildMiniTug(S.bossMinigame);
  }

  function updateBossMinigame(nowMs, dt) {
    if (!S.bossMinigame) return;
    const mg = S.bossMinigame;
    mg.nowMs = nowMs;

    if (!mg.resolved) {
      const rem = Math.max(0, (mg.duration - (nowMs - mg.startAt)) / 1000);
      mgTimerEl.textContent = `${rem.toFixed(1)}с`;
      if (mg.onUpdate) mg.onUpdate(nowMs, dt);
      if (!mg.resolved && rem <= 0) {
        if (mg.winOnTimeout) {
          resolveBossMinigame('win', mg.winOnTimeoutMsg || '🏆 УСПЕХ! Дожил до конца!');
        } else {
          resolveBossMinigame('fail', '⏱️ ВРЕМЯ ВЫШЛО! Красная Змея наказывает (+ОЖОГ)!', {
            damage: mg.kind === 'bomb' || mg.kind === 'd20' ? 1 : 0,
            burn: true,
          });
        }
      }
    } else if (nowMs >= mg.closeAt) {
      const outcome = mg.outcome;
      const resolveOpts = mg.resolveOpts || {};
      closeBossMinigame(nowMs + 200);
      const wNow = getWorldNow();
      if (S.snakeBoss && typeof Fn.onBossMinigameClosed === 'function') {
        Fn.onBossMinigameClosed(outcome, wNow, resolveOpts);
      }
    }
  }

  // ===== ТРОЛЛИНГ-ОКНО WINDOWS XP: "YOU ARE AN IDIOT" (10 с ожидания) =====
  let idiotTimer = null;
  let idiotUnlockAt = 0;

  function openIdiotPopup() {
    const overlay = document.getElementById('idiot-overlay');
    const closeBtn = document.getElementById('idiot-close-btn');
    const winEl = document.getElementById('idiot-window');
    if (!overlay || !closeBtn) return;

    idiotUnlockAt = Date.now() + 10000;
    closeBtn.disabled = true;
    closeBtn.textContent = 'Закрыть (10с)';
    overlay.classList.remove('hidden');
    if (window.SnakeAudio.playIdiotLaugh) window.SnakeAudio.playIdiotLaugh();

    if (idiotTimer) clearInterval(idiotTimer);
    idiotTimer = setInterval(() => {
      const rem = Math.ceil((idiotUnlockAt - Date.now()) / 1000);
      if (rem <= 0) {
        clearInterval(idiotTimer);
        idiotTimer = null;
        closeBtn.disabled = false;
        closeBtn.textContent = 'Закрыть';
      } else {
        closeBtn.textContent = `Закрыть (${rem}с)`;
      }
    }, 200);

    if (winEl) {
      winEl.classList.remove('shake');
      void winEl.offsetWidth;
      winEl.classList.add('shake');
    }
  }

  function tryCloseIdiotPopup() {
    const overlay = document.getElementById('idiot-overlay');
    const winEl = document.getElementById('idiot-window');
    if (!overlay || overlay.classList.contains('hidden')) return;
    if (Date.now() < idiotUnlockAt) {
      if (window.SnakeAudio.playMinigameFail) window.SnakeAudio.playMinigameFail();
      if (winEl) {
        winEl.classList.remove('shake');
        void winEl.offsetWidth;
        winEl.classList.add('shake');
      }
      return;
    }
    if (idiotTimer) {
      clearInterval(idiotTimer);
      idiotTimer = null;
    }
    overlay.classList.add('hidden');
    if (window.SnakeAudio.playMinigameClick) window.SnakeAudio.playMinigameClick();
    if (Fn.unlockAchievement) Fn.unlockAchievement('loh_ne_mamont');
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-xp-troll="1"]')) {
      openIdiotPopup();
      return;
    }
    if (e.target.closest('#idiot-close-btn') || e.target.closest('#idiot-x-btn')) {
      tryCloseIdiotPopup();
    }
  });

  Object.assign(Fn, { buildChessPieceSvg, chessInBounds, getChessPseudoMoves, isChessKingInCheck, applyChessMove, getChessLegalMoves, isChessCheckmate, closeBossMinigame, resolveBossMinigame, buildMiniChess, buildMiniD20, buildMiniTTT, buildMiniTiming, buildMiniBlackjack, buildMiniCups, buildMiniBomb, buildMiniDilemma, buildMiniRoulette, buildMiniDuel, buildMiniRhythm, buildMiniAim, buildMiniSlots, buildMiniSafe, buildMiniOddOne, buildMiniMemory, buildMiniRunner, buildMiniTug, startBossMinigame, updateBossMinigame });
})(window.SnakeApp);

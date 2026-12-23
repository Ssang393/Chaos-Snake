// Синтезатор звуковых эффектов на Web Audio API
window.SnakeAudio = (() => {
  let audioCtx = null;
  let enabled = true;
  let masterVolume = 0.85;

  function ensureCtx() {
    if (!enabled) return null;
    try {
      if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContext();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playTone(freq, duration, type = 'sine', volume = 0.08, slideTo = null, delay = 0) {
    const ctx = ensureCtx();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume * masterVolume), start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function playNoise(duration, volume = 0.15, filterFreq = 800, delay = 0) {
    const ctx = ensureCtx();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, start);
    filter.frequency.exponentialRampToValueAtTime(120, start + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0002, volume * masterVolume), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start(start);
    noise.stop(start + duration + 0.02);
  }

  function playSfxFile(filename, volume = 0.72, fallbackFn = null, maxMs = 0) {
    if (!enabled) return;
    try {
      const a = new Audio(`assets/sfx/${filename}`);
      a.volume = Math.max(0, Math.min(1, volume * masterVolume));
      const p = a.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => { if (fallbackFn) fallbackFn(); });
      }
      if (maxMs > 0) {
        setTimeout(() => {
          try {
            a.pause();
            a.currentTime = 0;
          } catch {}
        }, maxMs);
      }
    } catch {
      if (fallbackFn) fallbackFn();
    }
  }

  return {
    setEnabled(val) {
      enabled = Boolean(val);
    },
    isEnabled() {
      return enabled;
    },
    setVolume(val) {
      const num = Number(val);
      masterVolume = Number.isFinite(num) ? Math.max(0, Math.min(1, num)) : 0.85;
    },
    getVolume() {
      return masterVolume;
    },
    playEat(pitchMultiplier = 1) {
      playTone(520 * pitchMultiplier, 0.09, 'sine', 0.1, 780 * pitchMultiplier);
    },
    playTurn() {
      playTone(240, 0.04, 'triangle', 0.035, 280);
    },
    playGameOver() {
      playTone(220, 0.28, 'sawtooth', 0.09, 85);
    },
    playWin() {
      [523, 659, 784, 1046].forEach((f, i) => {
        playTone(f, 0.18, 'triangle', 0.1, null, i * 0.08);
      });
    },
    // Катсцена: начало / левитация яблока
    playCutsceneCharge() {
      playTone(220, 0.7, 'sine', 0.08, 660);
      playTone(330, 0.7, 'triangle', 0.05, 880, 0.05);
    },
    // Катсцена: взрыв яблока на 5 цветных яблок
    playAppleBurst() {
      [440, 554, 659, 880, 1108].forEach((f, i) => {
        playTone(f, 0.16, 'sine', 0.08, f * 1.15, i * 0.045);
      });
    },
    // Катсцена: удар молнии + гром + трансформация арены
    playLightning() {
      playNoise(0.55, 0.24, 2400);
      playTone(150, 0.45, 'sawtooth', 0.12, 42);
      playTone(920, 0.12, 'square', 0.07, 180);
    },
    // Катсцена: приземление яблок на новую арену
    playAppleLand(delay = 0) {
      playTone(360 + Math.random() * 180, 0.07, 'sine', 0.05, 540, delay);
    },
    // Фаза 2: телепортация яблока
    playTeleport() {
      playTone(740, 0.09, 'sine', 0.05, 1320);
      playTone(1100, 0.08, 'triangle', 0.035, 520, 0.05);
    },
    // Фаза 2: поедание цветного яблока
    playColorApple(colorIndex) {
      const notes = [523, 587, 659, 740, 880];
      const base = notes[colorIndex % notes.length];
      playTone(base, 0.1, 'triangle', 0.09, base * 1.25);
      playTone(base * 1.5, 0.12, 'sine', 0.06, base * 1.8, 0.04);
    },
    // Сапёр: тик таймера
    playTimerTick(urgent = false) {
      playTone(urgent ? 880 : 620, 0.05, 'square', urgent ? 0.06 : 0.035);
    },
    // Сапёр: взрыв бомбы
    playExplosion(big = false) {
      playNoise(big ? 0.65 : 0.35, big ? 0.28 : 0.18, big ? 1600 : 1200);
      playTone(big ? 110 : 140, big ? 0.45 : 0.25, 'sawtooth', big ? 0.14 : 0.09, 32);
    },
    // Мина на арене выживания
    playMineExplosion() {
      playNoise(0.32, 0.2, 1300);
      playTone(150, 0.22, 'sawtooth', 0.1, 38);
    },
    // Потеря сердца
    playHurt() {
      playTone(300, 0.12, 'sawtooth', 0.1, 130);
      playTone(200, 0.18, 'square', 0.07, 90, 0.08);
    },
    // Тайм-стоп (ZA WARUDO): мощный бас-дроп + фильтр-свип
    playTimeStopStart() {
      const ctx = ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;

      // 1. Вводный щелчок / разлом времени
      playNoise(0.14, 0.22, 3200, 0);
      playTone(880, 0.12, 'sawtooth', 0.08, 120, 0);

      // 2. Глубокий суб-бас дроп (115Hz -> 28Hz)
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(115, now + 0.03);
      subOsc.frequency.exponentialRampToValueAtTime(28, now + 0.85);
      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.28, now + 0.06);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);
      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start(now);
      subOsc.stop(now + 0.95);

      // 3. Варп-гул через lowpass фильтр
      const warpOsc = ctx.createOscillator();
      const warpFilter = ctx.createBiquadFilter();
      const warpGain = ctx.createGain();
      warpOsc.type = 'sawtooth';
      warpOsc.frequency.setValueAtTime(140, now + 0.02);
      warpOsc.frequency.exponentialRampToValueAtTime(36, now + 0.85);
      warpFilter.type = 'lowpass';
      warpFilter.Q.value = 5;
      warpFilter.frequency.setValueAtTime(1200, now + 0.02);
      warpFilter.frequency.exponentialRampToValueAtTime(75, now + 0.85);
      warpGain.gain.setValueAtTime(0.001, now);
      warpGain.gain.linearRampToValueAtTime(0.14, now + 0.05);
      warpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.88);
      warpOsc.connect(warpFilter);
      warpFilter.connect(warpGain);
      warpGain.connect(ctx.destination);
      warpOsc.start(now);
      warpOsc.stop(now + 0.9);
    },
    // Механическое тиканье часов (тик / так)
    playClockTick(isTock = false) {
      const ctx = ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;

      // Короткий импульс шума через узкий bandpass (звук анкерного механизма)
      const dur = 0.022;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.25));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = isTock ? 2100 : 2900;
      bp.Q.value = 4.5;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);

      // Лёгкий металлический призвук шестерёнки
      playTone(isTock ? 1350 : 1750, 0.018, 'triangle', 0.045, isTock ? 900 : 1150, 0);
    },
    // Металлический звон лезвия ножа (shing!)
    playKnifeSpawn() {
      const ctx = ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;

      // Негармонические стальные обертоны
      [2350, 3690, 5140].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.18);
        g.gain.setValueAtTime(0.055 / (idx + 1), now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19 - idx * 0.03);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.2);
      });

      // Свист стали (highpass noise)
      const dur = 0.11;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3200, now);
      hp.frequency.exponentialRampToValueAtTime(6800, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(hp);
      hp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
    },
    // Возобновление времени (резкий щелчок + обратный вдох)
    playTimeResume() {
      playTone(55, 0.22, 'sine', 0.18, 190, 0);
      playTone(220, 0.16, 'triangle', 0.1, 880, 0.02);
      playNoise(0.18, 0.15, 2800, 0.04);
    },
    // Залп / свист летящих ножей
    playKnifeThrow() {
      const ctx = ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const dur = 0.18;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2600, now);
      bp.frequency.exponentialRampToValueAtTime(520, now + dur);
      bp.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      playTone(1800, 0.12, 'triangle', 0.05, 520, 0);
    },
    // Метеорит: свист падения и удар
    playMeteorFall() {
      playTone(950, 0.45, 'sine', 0.06, 220);
    },
    playMeteorImpact() {
      playNoise(0.45, 0.25, 1100);
      playTone(110, 0.35, 'sawtooth', 0.13, 32);
    },
    // Лазер: заряд и гул
    playLaserCharge() {
      playTone(320, 0.35, 'sine', 0.06, 760);
    },
    playLaserBeam() {
      playTone(180, 0.4, 'sawtooth', 0.06, 160);
      playTone(540, 0.4, 'triangle', 0.04, 520);
    },
    // Шипы: предупреждение и удар
    playSpikeWarn() {
      playTone(520, 0.08, 'square', 0.04, 620);
    },
    playSpikeHit() {
      playNoise(0.14, 0.16, 3600);
      playTone(980, 0.12, 'sawtooth', 0.08, 240);
    },
    // Град (лёгкое)
    playIceHail() {
      playTone(1650, 0.09, 'sine', 0.06, 920);
      playNoise(0.08, 0.08, 4200);
    },
    // Грозовой шторм: резкий разряд + раскат грома
    playStormStrike() {
      playNoise(0.55, 0.28, 1900, 0);
      playTone(1100, 0.09, 'sawtooth', 0.09, 180, 0);
      playTone(95, 0.45, 'sawtooth', 0.14, 34, 0.03);
    },
    // Зелёное яблоко: обвал пола
    playFloorCollapse() {
      playNoise(0.6, 0.24, 700, 0);
      playTone(130, 0.55, 'sawtooth', 0.12, 38, 0);
    },
    // Восстановление пола / огонь
    playFireStrip() {
      playNoise(0.28, 0.16, 1800, 0);
      playTone(260, 0.25, 'sawtooth', 0.07, 420, 0);
    },
    // Золотое яблоко из Майнкрафта (+1 HP и портальная пушка)
    playMinecraftApple() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => {
        playTone(f, 0.14, 'triangle', 0.09, f * 1.05, i * 0.055);
      });
    },
    // Телепорт через портальную пушку
    playPortalWarp(pitch = 1) {
      playTone(320 * pitch, 0.14, 'sine', 0.1, 980 * pitch, 0);
      playTone(980 * pitch, 0.14, 'triangle', 0.08, 440 * pitch, 0.06);
    },
    // Санс: узнаваемый 4-нотный рифф
    playSansIntro() {
      const notes = [293.66, 293.66, 587.33, 440]; // D4 D4 D5 A4
      notes.forEach((f, i) => {
        playTone(f, 0.09, 'square', 0.06, null, i * 0.11);
      });
    },
    // Гастер-бластер: заряд и мощный луч
    playGasterCharge() {
      playTone(180, 0.45, 'sawtooth', 0.05, 620, 0);
      playTone(360, 0.45, 'sine', 0.04, 1240, 0);
    },
    playGasterBlast() {
      playNoise(0.35, 0.25, 2400, 0);
      playTone(140, 0.32, 'sawtooth', 0.14, 48, 0);
      playTone(420, 0.22, 'square', 0.07, 110, 0);
    },
    // Кости Санса
    playBoneWave() {
      playNoise(0.18, 0.12, 3200, 0);
      playTone(620, 0.12, 'triangle', 0.06, 380, 0);
    },
    // Минос Прайм: появление
    playMinosAppear() {
      [220, 277.18, 329.63, 440].forEach((f, i) => {
        playTone(f, 0.45, 'triangle', 0.06, f * 0.98, i * 0.04);
      });
      playTone(110, 0.5, 'sine', 0.12, 82, 0);
    },
    // Минос Прайм: JUDGEMENT! (заряд и взрыв)
    playMinosJudgementCharge() {
      playTone(260, 0.75, 'sawtooth', 0.06, 680, 0);
    },
    playMinosJudgementBoom() {
      playNoise(0.55, 0.3, 1800, 0);
      playTone(130, 0.45, 'sawtooth', 0.16, 32, 0);
      playTone(65, 0.5, 'sine', 0.18, 28, 0);
    },
    // Минос Прайм: рывок-удар
    playMinosDash() {
      playNoise(0.16, 0.18, 2600, 0);
      playTone(320, 0.14, 'sawtooth', 0.09, 95, 0);
    },
    // Минос Прайм: запуск жёлтого снаряда и его разрушение
    playMinosOrbLaunch() {
      playTone(440, 0.2, 'sine', 0.1, 880, 0);
      playTone(660, 0.18, 'triangle', 0.07, 1100, 0.04);
    },
    playMinosOrbBreak() {
      playNoise(0.22, 0.18, 2800, 0);
      playTone(520, 0.15, 'square', 0.07, 140, 0);
    },
    // Глаз Ктулху: рёв босса, рывок и удар об стену
    playEyeRoar(enraged = false) {
      playNoise(0.5, 0.22, enraged ? 1600 : 1100, 0);
      playTone(enraged ? 180 : 140, 0.48, 'sawtooth', 0.14, enraged ? 75 : 55, 0);
      playTone(enraged ? 240 : 190, 0.42, 'square', 0.06, 90, 0.04);
    },
    playEyeDash() {
      playNoise(0.18, 0.15, 2200, 0);
      playTone(260, 0.16, 'sawtooth', 0.08, 120, 0);
    },
    playEyeWallHit() {
      playNoise(0.32, 0.25, 1300, 0);
      playTone(120, 0.26, 'sawtooth', 0.14, 38, 0);
    },
    // Сонар (туман войны) и пинбол-рикошет
    playSonarPing() {
      playTone(1180, 0.22, 'sine', 0.06, 860, 0);
    },
    playPinballBounce() {
      playTone(680, 0.07, 'triangle', 0.06, 980, 0);
    },
    // Тетрадь Смерти: появление, подбор пера и вписывание имени
    playDeathNoteAppear() {
      playTone(110, 0.55, 'sine', 0.14, 73.4, 0);
      playTone(164.8, 0.5, 'triangle', 0.06, 110, 0.06);
      playNoise(0.18, 0.08, 1200, 0);
    },
    playFeatherPickup() {
      playTone(660, 0.09, 'sine', 0.08, 990, 0);
      playTone(1320, 0.12, 'triangle', 0.05, 1560, 0.04);
    },
    playDeathNoteWrite(isFatal = false) {
      // Шуршание пера по бумаге
      playNoise(0.22, 0.12, 3400, 0);
      if (isFatal) {
        playTone(98, 0.7, 'sawtooth', 0.18, 42, 0.12);
        playTone(196, 0.65, 'square', 0.08, 55, 0.14);
      } else {
        playTone(392, 0.15, 'triangle', 0.07, 330, 0.12);
      }
    },
    // Тетрис: приземление блока и очистка линии
    playTetrisLand() {
      playTone(160, 0.06, 'square', 0.06, 95, 0);
    },
    playTetrisClear() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        playTone(f, 0.12, 'square', 0.06, null, i * 0.06);
      });
    },
    // Пеинт: рисование стены и стирание
    playPaintStroke() {
      playNoise(0.08, 0.07, 1800, 0);
    },
    // Рокочущий Рыцарь (оригинальные SFX из Deltarune)
    playKnightRoar() {
      if (!enabled) return;
      try {
        const a = new Audio('assets/sfx/knight_roar.mp3');
        a.volume = 0.65;
        a.play().catch(() => {});
      } catch {}
    },
    playKnightVacuum() {
      if (!enabled) return;
      try {
        const a = new Audio('assets/sfx/knight_vacuum.mp3');
        a.volume = 0.6;
        a.play().catch(() => {});
      } catch {}
    },
    playKnightCut() {
      if (!enabled) return;
      try {
        const a = new Audio('assets/sfx/knight_cut.mp3');
        a.volume = 0.75;
        a.play().catch(() => {});
      } catch {}
    },
    playKnightSwoon() {
      if (!enabled) return;
      try {
        const a = new Audio('assets/sfx/knight_swoon.mp3');
        a.volume = 0.7;
        a.play().catch(() => {});
      } catch {}
    },
    // Босс ЗМЕЯ 2: пролом стены, столкновение, усиление, мечи, лазеры и треск оболочки
    playBossWallBreak() {
      playNoise(0.55, 0.3, 950, 0);
      playTone(95, 0.42, 'sawtooth', 0.16, 32, 0);
      playTone(170, 0.25, 'square', 0.08, 48, 0.04);
      playNoise(0.28, 0.14, 2600, 0.08);
    },
    playBossRoar(intense = false) {
      playNoise(intense ? 0.65 : 0.45, intense ? 0.28 : 0.22, intense ? 1900 : 1400, 0);
      playTone(intense ? 170 : 135, 0.5, 'sawtooth', 0.15, intense ? 62 : 48, 0);
      playTone(intense ? 255 : 202, 0.44, 'square', 0.07, intense ? 84 : 68, 0.03);
    },
    playBossPowerUp() {
      [261.6, 329.6, 392, 523.2, 659.2, 784, 1046.5].forEach((f, i) => {
        playTone(f, 0.22, 'sawtooth', 0.06, f * 1.12, i * 0.065);
      });
      playTone(110, 0.65, 'sine', 0.16, 220, 0);
      playNoise(0.35, 0.18, 2200, 0.42);
    },
    playBossSwordWarn() {
      playTone(1180, 0.08, 'triangle', 0.045, 1650, 0);
    },
    playBossSwordSlash() {
      playNoise(0.14, 0.18, 4200, 0);
      playTone(920, 0.12, 'sawtooth', 0.08, 260, 0);
    },
    playBossCloneDeath() {
      playNoise(0.18, 0.18, 2200, 0);
      playTone(420, 0.16, 'square', 0.07, 110, 0);
    },
    playBossShellCrack() {
      playNoise(0.45, 0.28, 3200, 0);
      playNoise(0.5, 0.25, 1100, 0.05);
      playTone(620, 0.12, 'square', 0.1, 180, 0);
      playTone(130, 0.45, 'sawtooth', 0.16, 36, 0.06);
      [480, 390, 310].forEach((f, i) => {
        playTone(f, 0.1, 'triangle', 0.08, f * 0.6, 0.08 + i * 0.07);
      });
    },
    playBossParry() {
      playTone(760, 0.08, 'triangle', 0.09, 1280, 0);
      playNoise(0.08, 0.12, 3400, 0);
    },
    // Фаза 2 и мини-игры шара «?»
    playMysteryOrbOpen() {
      // Windows XP Balloon / Exclamation Pop
      playTone(698.46, 0.08, 'sine', 0.1, 880, 0);
      playTone(1046.5, 0.18, 'triangle', 0.09, 1046.5, 0.06);
    },
    playMinigameClick() {
      // Классический короткий клик навигации Windows XP
      playNoise(0.022, 0.09, 2600, 0);
      playTone(980, 0.025, 'triangle', 0.05, 520, 0);
    },
    playMinigameWin() {
      // Культовый Windows XP Tada / успешный аккорд
      playTone(523.25, 0.12, 'triangle', 0.1, 523.25, 0);
      playTone(659.25, 0.12, 'triangle', 0.1, 659.25, 0.05);
      playTone(783.99, 0.14, 'triangle', 0.11, 783.99, 0.1);
      playTone(1046.5, 0.34, 'sine', 0.13, 1046.5, 0.15);
    },
    playMinigameFail() {
      // Культовый Windows XP Critical Stop ("БОНК!")
      playTone(196, 0.16, 'sawtooth', 0.12, 165, 0);
      playTone(146.83, 0.22, 'triangle', 0.14, 110, 0);
      playNoise(0.09, 0.1, 900, 0);
    },
    playIdiotLaugh() {
      // Мотив "You are an idiot!" (Ha-ha-ha-ha!)
      [523.25, 659.25, 587.33, 523.25, 440, 523.25].forEach((f, i) => {
        playTone(f, 0.14, 'square', 0.08, f * 0.98, i * 0.14);
      });
    },
    playPizzaTowerSil(isBoss = false) {
      playNoise(0.09, 0.08, isBoss ? 1100 : 1600, 0);
      playTone(isBoss ? 92 : 138, 0.14, 'sine', 0.09, isBoss ? 54 : 78, 0);
    },
    playPizzaTowerTitle() {
      // Реальный звук босс-интро из Pizza Tower (свист + удар заставки)
      playSfxFile('pizza_tower_intro.mp3', 0.92, () => {
        playNoise(0.24, 0.22, 2400, 0);
        [110, 164.81, 220, 277.18, 329.63, 440].forEach((f, i) => {
          playTone(f, 0.72, i < 2 ? 'sawtooth' : 'square', 0.09, f * 0.995, 0.015);
        });
      });
    },
    playDiceTick() {
      playTone(760 + Math.random() * 240, 0.03, 'square', 0.04);
    },
    playTelekinesis() {
      playTone(130, 0.42, 'sine', 0.1, 240, 0);
      playTone(260, 0.38, 'triangle', 0.05, 190, 0.05);
    },
    playWallThrow() {
      playNoise(0.24, 0.2, 1600, 0);
      playTone(220, 0.22, 'sawtooth', 0.1, 80, 0);
    },
    playHomelanderZap() {
      playTone(880, 0.16, 'sawtooth', 0.09, 340, 0);
      playNoise(0.14, 0.15, 3200, 0);
    },
    // Алхимия: выпадение ресурса, варка зелья и использование
    playIngredientPickup() {
      [587.33, 880, 1174.66].forEach((f, i) => {
        playTone(f, 0.12, 'sine', 0.08, f * 1.12, i * 0.055);
      });
    },
    playBrewPotion() {
      playNoise(0.22, 0.12, 1800, 0.05);
      [392, 493.88, 587.33, 783.99, 1046.5].forEach((f, i) => {
        playTone(f, 0.16, 'triangle', 0.085, f * 1.06, i * 0.055);
      });
    },
    playPotionDrink() {
      playTone(440, 0.16, 'sine', 0.09, 980, 0);
      playTone(660, 0.18, 'triangle', 0.07, 1320, 0.05);
      playNoise(0.14, 0.1, 2800, 0.02);
    },
    playShieldBreak() {
      playTone(980, 0.14, 'triangle', 0.1, 420, 0);
      playNoise(0.22, 0.16, 3600, 0.02);
      playTone(640, 0.18, 'sine', 0.08, 220, 0.04);
    },
    playChronoWarp() {
      playTone(720, 0.34, 'sine', 0.1, 180, 0);
      playTone(360, 0.38, 'triangle', 0.08, 120, 0.06);
    },
    playPulseWave() {
      playNoise(0.32, 0.2, 2400, 0);
      playTone(260, 0.28, 'sawtooth', 0.12, 720, 0);
      playTone(540, 0.22, 'triangle', 0.09, 110, 0.08);
    },
    playAchievement() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        playTone(f, 0.18, 'triangle', 0.095, f * 1.03, i * 0.07);
      });
    },
    playUiClick() {
      playTone(540, 0.04, 'triangle', 0.05, 720, 0);
    },
    // ===== АРТЕФАКТЫ (реальные MP3 из интернета в assets/sfx/ + Web Audio fallback) =====
    playSandevistan(activate = true) {
      const file = activate ? 'sandevistan_on.mp3' : 'sandevistan_off.mp3';
      playSfxFile(file, activate ? 0.85 : 0.78, () => {
        if (activate) {
          playTone(2400, 0.045, 'square', 0.08 * masterVolume, 680, 0);
          playTone(220, 0.45, 'sawtooth', 0.12 * masterVolume, 48, 0.04);
        } else {
          playTone(46, 0.34, 'sine', 0.16 * masterVolume, 185, 0);
        }
      });
    },
    playCyberpsychosis() {
      playNoise(0.22, 0.18, 5200, 0);
      playTone(960, 0.07, 'sawtooth', 0.1, 160, 0);
      playTone(1680, 0.055, 'square', 0.07, 290, 0.05);
      playTone(2440, 0.04, 'square', 0.045, 510, 0.09);
      playTone(130, 0.18, 'sawtooth', 0.12, 62, 0.07);
    },
    playParrySwing() {
      playNoise(0.11, 0.11, 2800, 0);
      playTone(420, 0.09, 'triangle', 0.07, 160, 0);
    },
    playParry() {
      // Реальный звук парирования из ULTRAKILL
      playSfxFile('ultrakill_parry.mp3', 0.9, () => {
        playTone(195, 0.13, 'sawtooth', 0.18, 58, 0);
        playTone(2180, 0.28, 'triangle', 0.16, 2100, 0);
      });
    },
    playParryOverheat() {
      playNoise(0.42, 0.16, 1800, 0);
      playTone(620, 0.28, 'sawtooth', 0.1, 110, 0.04);
      playTone(310, 0.32, 'triangle', 0.08, 90, 0.09);
    },
    playRickPortal() {
      // Реальный звук портальной пушки Rick and Morty
      playSfxFile('rick_portal.mp3', 0.85, () => {
        [420, 660, 520, 880].forEach((f, i) => {
          playTone(f, 0.085, 'sine', 0.065, f * 1.45, 0.05 + i * 0.055);
        });
      });
    },
    playSapperDisarm() {
      playTone(760, 0.055, 'triangle', 0.09, 1080, 0);
      playTone(1240, 0.085, 'sine', 0.075, 920, 0.035);
      playNoise(0.09, 0.08, 1100, 0.015);
    },
    playSerumInject() {
      playNoise(0.2, 0.14, 3800, 0);
      playTone(260, 0.28, 'sawtooth', 0.11, 980, 0.04);
      playTone(580, 0.34, 'sine', 0.1, 1340, 0.12);
      playTone(880, 0.2, 'triangle', 0.06, 1760, 0.22);
    },
    playLaserEyes() {
      // Реальный звук лазерных глаз Хоумлендера (The Boys)
      playSfxFile('homelander_laser.mp3', 0.85, () => {
        playTone(168, 0.58, 'sawtooth', 0.12, 138, 0);
        playTone(520, 0.52, 'square', 0.05, 440, 0.02);
        playNoise(0.55, 0.15, 3400, 0);
      });
    },
    playSonicScream() {
      playTone(1120, 0.36, 'sawtooth', 0.14, 190, 0);
      playTone(760, 0.32, 'triangle', 0.11, 140, 0.02);
      playNoise(0.38, 0.2, 4200, 0);
      playTone(2100, 0.32, 'sine', 0.05, 2020, 0.05);
    },
    playEmpBlast() {
      playTone(280, 0.4, 'sawtooth', 0.16, 36, 0);
      playTone(140, 0.46, 'sine', 0.18, 28, 0.01);
      playNoise(0.3, 0.2, 5400, 0);
      playTone(1480, 0.14, 'square', 0.07, 240, 0.03);
      playTone(980, 0.12, 'square', 0.05, 190, 0.09);
    },
    playStandArrow() {
      playTone(440, 0.3, 'triangle', 0.12, 880, 0);
      playTone(659.25, 0.34, 'sine', 0.1, 1318.5, 0.08);
      playTone(880, 0.24, 'sine', 0.08, 1760, 0.16);
      playNoise(0.18, 0.13, 3000, 0.03);
    },
    playZaWarudo() {
      // Реальный звук ZA WARUDO (JoJo)
      playSfxFile('za_warudo.wav', 0.88, () => {
        this.playTimeStopStart();
      });
    },
    playStarPlatinum() {
      // Один хлёсткий удар ORA! (обрезаем длинную серию из файла до первого удара + плотный бас)
      playTone(115, 0.14, 'sawtooth', 0.16, 44, 0);
      playNoise(0.08, 0.15, 2400, 0);
      playSfxFile('star_platinum.mp3', 0.85, () => {
        playTone(280, 0.11, 'sawtooth', 0.13, 620, 0);
        playTone(1680, 0.2, 'triangle', 0.14, 960, 0.015);
      }, 420);
    },
    playKingCrimson() {
      // Реальный звук King Crimson Time Erase (JoJo)
      playSfxFile('king_crimson.mp3', 0.88, () => {
        playTone(140, 0.48, 'sawtooth', 0.16, 36, 0);
        playNoise(0.28, 0.2, 2800, 0.02);
      });
    },
    playGerCancel() {
      // Реальный звук Golden Experience Requiem (JoJo)
      playSfxFile('ger_cancel.mp3', 0.88, () => {
        [1567.98, 1318.5, 1046.5, 880, 659.25, 523.25].forEach((f, i) => {
          playTone(f, 0.34, 'sine', 0.11, f * 1.07, i * 0.055);
        });
      });
    },
  };
})();

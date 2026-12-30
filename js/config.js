(() => {
  'use strict';

  const BASE_COLS = 17;
  const BASE_ROWS = 15;
  const BASE_CELL = 36;
  const CANVAS_W = BASE_COLS * BASE_CELL; // 612
  const CANVAS_H = BASE_ROWS * BASE_CELL; // 540

  const CLASSIC_TICK_MS = 125;
  const CHAOS_TICK_MS = 85;
  const STORAGE_BEST_KEY = 'google_snake_best_score';
  const STORAGE_CHANGELOG_KEY = 'snake_chaos_changelog_seen_v1';
  const CHANGELOG_VERSION = '0.5';
  const CHANGELOG_ENTRIES = [
    {
      version: '0.5',
      tag: 'БЕТА',
      title: 'Баланс, награды, оптимизация и фиксы',
      sections: [
        {
          label: '⚔ Оружие и стенды',
          tone: 'blue',
          items: [
            '<b>Гастер-бластер:</b> урон 5, откат 0.85 с, накладывает Карму (+2 ур./с) и имеет ульту «Мегало-залп» при зажатии (45 ур. + чистка пуль).',
            '<b>Ямато:</b> урон 8, КД 0.75 с, крит 18%, ульта 80 ур. (КД 24 с) и авто-удары при зажатии.',
            '<b>Стенды:</b> у Тайм Стопа добавлен КД 10 с; Кинг Кримсон показывает все атаки на 10 с.',
          ],
        },
        {
          label: '💰 Награды и предметы',
          tone: 'gold',
          items: [
            '<b>Боссы:</b> деньги за Красную Змею (до 16 000 €$) и Пожирателя Богов (15 000–65 000 €$) теперь зависят от сложности.',
            '<b>Сыворотка V:</b> падает с Хоумлендера (50% на Нормально+).',
            '<b>Звезда SAVE:</b> цена снижена до 150 000 €$.',
            '<b>Космолитовый Эликсир:</b> +3 золотых сердца, −33% урона и Инферно-аура (−25% скорость врагов, 5 ур./с).',
          ],
        },
        {
          label: '⚙ Настройки и оптимизация',
          tone: 'green',
          items: [
            '<b>Слабые устройства:</b> новая кнопка в настройках отключает тяжёлые эффекты и частицы.',
            '<b>Звук и музыка:</b> добавлено отключение музыки, управление громкостью кнопками и перенос зелий в режим свайпа.',
            '<b>DoG и боссы:</b> оптимизирован фон и свечение для плавной игры на телефонах.',
          ],
        },
        {
          label: '🛠 Исправления',
          tone: 'red',
          items: [
            '<b>Арена 2:</b> проходы закрыты до конца всех фаз, а таймер заморожен до поедания радужного яблока.',
            '<b>Красная Змея:</b> исправлен лазер из глаз на 3.1, убраны телепорты после атак и оглушения, иммунитет к стану на 3.2.',
            '<b>Хил:</b> работает на 3-й фазе и в измерении Рика; зелёное кольцо снова плавно заполняет сердце.',
          ],
        },
      ],
    },
  ];
  const STORAGE_SETTINGS_KEY = 'snake_chaos_settings_v1';
  const STORAGE_ALCHEMY_KEY = 'snake_alchemy_v1';
  const STORAGE_PROFILE_KEY = 'snake_chaos_profile_v1';
  const STORAGE_ARTIFACTS_KEY = 'snake_chaos_artifacts_v1';
  const STORAGE_SAVE_KEY = 'snake_chaos_save_v1';

  const DIFFICULTIES = {
    ultra_easy: {
      id: 'ultra_easy',
      label: 'УЛЬТРАЛЕГКО',
      color: '#64d2ff',
      desc: 'Невероятно легко, пройдет даже твоя бабушка, 0.5× очки',
      speedMult: 0.78,
      attackSpeedMult: 0.65,
      countMult: 0.55,
      stormBolts: 1,
      stormWarnMs: 1150,
      invulnMs: 1800,
      applePoints: 1,
      scoreMult: 0.5,
      healRequiredSec: 12,
      healActionMult: 0.85,
      healGraceSec: 5.5,
    },
    easy: {
      id: 'easy',
      label: 'ЛЕГКО',
      color: '#30d158',
      desc: 'легко, для тех кто не любит получать веселье, 0.75× очки',
      speedMult: 0.9,
      attackSpeedMult: 0.8,
      countMult: 0.75,
      stormBolts: 2,
      stormWarnMs: 950,
      invulnMs: 1450,
      applePoints: 1,
      scoreMult: 0.75,
      healRequiredSec: 16,
      healActionMult: 0.95,
      healGraceSec: 4.5,
    },
    normal: {
      id: 'normal',
      label: 'НОРМАЛЬНО',
      color: '#ffd60a',
      desc: 'Стандартный баланс, рекомендованно тем кто никогда не играл в змейку, 1× очки',
      speedMult: 1.0,
      attackSpeedMult: 1.0,
      countMult: 1.0,
      stormBolts: 4,
      stormWarnMs: 850,
      invulnMs: 1100,
      applePoints: 1,
      scoreMult: 1.0,
      healRequiredSec: 22,
      healActionMult: 1.0,
      healGraceSec: 3.5,
    },
    hard: {
      id: 'hard',
      label: 'ТЯЖКО',
      color: '#ff9500',
      desc: 'Хороший темп, рекомендованно для тех кто просто хочет веселиться, +2 очка/яблоко',
      speedMult: 1.12,
      attackSpeedMult: 1.22,
      countMult: 1.25,
      stormBolts: 6,
      stormWarnMs: 700,
      invulnMs: 950,
      applePoints: 2,
      scoreMult: 1.35,
      healRequiredSec: 28,
      healActionMult: 1.3,
      healGraceSec: 3.0,
    },
    pain: {
      id: 'pain',
      label: 'БОЛЬ',
      color: '#ff3b30',
      desc: 'Жёсткое испытание, гемлпей приносит боль +2 очка/яблоко',
      speedMult: 1.24,
      attackSpeedMult: 1.45,
      countMult: 1.55,
      stormBolts: 8,
      stormWarnMs: 560,
      invulnMs: 800,
      applePoints: 2,
      scoreMult: 1.75,
      healRequiredSec: 35,
      healActionMult: 1.65,
      healGraceSec: 2.5,
    },
    hell: {
      id: 'hell',
      label: 'АД',
      color: '#bf5af2',
      desc: 'Т̴̋ыͩ̓ У̣͎̦͌̈В̘̯̅Е̴͌ͬ͐Р̩͚͔Е̴͎̮̊Н̵̙̄̇ ч̟̮т̶̬̼о̣͙̦ С̧̫ͬМ̵̤̱̼̈ͦО̵͙̳Ж̼Е͇Ш̶͕͇̤̀̏Ь̧̬͇ͦ͌ В̷̙͗̎ͥЫ̜̻̯Д̵͋͂Е̵̉Р̨͇̎Ж̶А̨̞̠̓͐Т̨͓Ь̴͚͑̇͆?̶̖͑ͥ̈  +3 очка/яблоко',
      speedMult: 1.38,
      attackSpeedMult: 1.72,
      countMult: 2.0,
      stormBolts: 13,
      stormWarnMs: 440,
      invulnMs: 700,
      applePoints: 3,
      scoreMult: 2.5,
      healRequiredSec: 42,
      healActionMult: 2.15,
      healGraceSec: 2.0,
    },
  };

  const APPLE_TYPES = [
    {
      id: 'red',
      name: 'Красное яблоко',
      effectName: 'Сбой системы!',
      body: '#ff3b30',
      highlight: '#ff8a80',
      glow: 'rgba(255, 59, 48, 0.55)',
    },
    {
      id: 'blue',
      name: 'Синее яблоко',
      effectName: 'Яблоко Отсылок!',
      body: '#00c7ff',
      highlight: '#8ceaff',
      glow: 'rgba(0, 199, 255, 0.55)',
    },
    {
      id: 'gold',
      name: 'Золотое яблоко',
      effectName: 'Внезапный поворот!',
      body: '#ffd60a',
      highlight: '#fff3a1',
      glow: 'rgba(255, 214, 10, 0.6)',
    },
    {
      id: 'purple',
      name: 'Фиолетовое яблоко',
      effectName: 'Случайное бедствие!',
      body: '#bf5af2',
      highlight: '#eabaff',
      glow: 'rgba(191, 90, 242, 0.6)',
    },
    {
      id: 'emerald',
      name: 'Зелёное яблоко',
      effectName: 'Челлендж !',
      body: '#30d158',
      highlight: '#98f5ae',
      glow: 'rgba(48, 209, 88, 0.55)',
    },
  ];

  const GREEN_BOARD = { light: [170, 215, 81], dark: [162, 209, 73] };
  const PURPLE_BOARD = { light: [106, 53, 156], dark: [93, 45, 138] };
  const RED_BOARD = { light: [158, 36, 46], dark: [134, 28, 37] };
  const BLUE_BOARD = { light: [34, 72, 168], dark: [26, 56, 138] };
  const LIGHT_GRAY_BOARD = { light: [208, 213, 221], dark: [188, 194, 204] };
  const FROZEN_BOARD = { light: [74, 68, 92], dark: [63, 57, 80] };

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;

  const INGREDIENTS = {
    lightning_clot: {
      id: 'lightning_clot',
      name: 'Сгусток молнии',
      source: 'Молнии Фиолетового яблока · 15%',
      color: '#00b4d8',
      glow: '#bf5af2',
      rarity: 'common',
    },
    hailstone: {
      id: 'hailstone',
      name: 'Градина',
      source: 'Град Фиолетового яблока · 35%',
      color: '#7dd3fc',
      glow: '#bae6fd',
      rarity: 'common',
    },
    sapper_powder: {
      id: 'sapper_powder',
      name: 'Порох сапёра',
      source: 'Сапёр · 20% (40% без подрыва)',
      color: '#d97706',
      glow: '#f59e0b',
      rarity: 'common',
    },
    ash: {
      id: 'ash',
      name: 'Пепел',
      source: 'Огненные полосы (Катаклизм / Арена 2) · 22%',
      color: '#78716c',
      glow: '#fb923c',
      rarity: 'common',
    },
    meteor_shard: {
      id: 'meteor_shard',
      name: 'Осколок метеорита',
      source: 'Метеориты (Фиолет. яблоко / Арена 2) · 22%',
      color: '#ea580c',
      glow: '#fdba74',
      rarity: 'uncommon',
    },
    golden_crumb: {
      id: 'golden_crumb',
      name: 'Золотая крошка',
      source: 'Золотое яблоко Minecraft · 65%',
      color: '#eab308',
      glow: '#fef08a',
      rarity: 'uncommon',
    },
    stopped_hand: {
      id: 'stopped_hand',
      name: 'Остановившаяся стрелка',
      source: 'Тайм-стоп Дио · 25% (45% с яблоком)',
      color: '#facc15',
      glow: '#fde68a',
      rarity: 'uncommon',
    },
    deathnote_page: {
      id: 'deathnote_page',
      name: 'Страница Тетради',
      source: 'Тетрадь Смерти · 30%',
      color: '#94a3b8',
      glow: '#e2e8f0',
      rarity: 'uncommon',
    },
    eye_retina: {
      id: 'eye_retina',
      name: 'Сетчатка глаза',
      source: 'Глаз Ктулху 50% / Близнецы 70%',
      color: '#e0314b',
      glow: '#ff9500',
      rarity: 'uncommon',
    },
    bone_dust: {
      id: 'bone_dust',
      name: 'Костяная пыль',
      source: 'Только Санс · 50% (100% без урона)',
      spoilerReq: ['sans'],
      color: '#cbd5e1',
      glow: '#60a5fa',
      rarity: 'uncommon',
    },
    minos_crown: {
      id: 'minos_crown',
      name: 'Корона Миноса',
      source: 'Только Минос Прайм · 50%',
      spoilerReq: ['minos'],
      color: '#38bdf8',
      glow: '#e0f2fe',
      rarity: 'rare',
    },
    detonator_fuse: {
      id: 'detonator_fuse',
      name: 'Предохранитель',
      source: 'Кнопки детонатора (Этап 3 / Змея 2) · 45%',
      spoilerReq: ['s2_p3', 'boss_p3_1'],
      color: '#22c55e',
      glow: '#86efac',
      rarity: 'rare',
    },
    dark_crystal: {
      id: 'dark_crystal',
      name: 'Тёмный кристалл',
      source: 'Рокочущий Рыцарь (Этап 4) · 100%',
      spoilerReq: ['s2_p4'],
      color: '#7c3aed',
      glow: '#e9d5ff',
      rarity: 'epic',
    },
    red_scale: {
      id: 'red_scale',
      name: 'Красная чешуйка',
      source: 'Змея 2 · Переход Фаза 1→2 · 100%',
      spoilerReq: ['boss_p1'],
      color: '#ef4444',
      glow: '#fca5a5',
      rarity: 'rare',
    },
    random_chip: {
      id: 'random_chip',
      name: 'Фишка рандома',
      source: 'Змея 2 · Победа в «?»-миниигре · 35%',
      spoilerReq: ['boss_p2'],
      color: '#ec4899',
      glow: '#f9a8d4',
      rarity: 'rare',
    },
    crimson_scale: {
      id: 'crimson_scale',
      name: 'Багровая чешуя',
      source: 'Змея 2 · Победа · 100%',
      spoilerReq: ['boss_p1'],
      color: '#be123c',
      glow: '#fda4af',
      rarity: 'epic',
    },
    rainbow_scale: {
      id: 'rainbow_scale',
      name: 'Радужная чешуя',
      source: 'Змея 2 · Победа на БОЛЬ / АД · 100%',
      spoilerReq: ['boss_p1'],
      color: '#a855f7',
      glow: '#fde047',
      rarity: 'legendary',
    },
    metal_scrap: {
      id: 'metal_scrap',
      name: 'Металлический скрап',
      source: 'Кнопки детонатора (Этап 3 / Змея 2) · 55%',
      spoilerReq: ['s2_p3', 'boss_p3_1'],
      color: '#64748b',
      glow: '#cbd5e1',
      rarity: 'rare',
    },
    rick_flask: {
      id: 'rick_flask',
      name: 'Колба Рика',
      source: 'Перегрузка порталов x4 · 100% (поймай из щели)',
      spoilerReq: ['boss_p1'],
      color: '#22c55e',
      glow: '#86efac',
      rarity: 'epic',
    },
    sapper_flag: {
      id: 'sapper_flag',
      name: 'Флажок сапёра',
      source: 'Появляется на арене Сапёра — подбери до взрыва!',
      color: '#ef4444',
      glow: '#fca5a5',
      rarity: 'rare',
    },
    mystery_mat: {
      id: 'mystery_mat',
      name: 'Загадочный материал',
      source: 'Редкий золотой метеорит (Метеоритный дождь)',
      color: '#facc15',
      glow: '#fde68a',
      rarity: 'legendary',
    },
    cosmilite_bar: {
      id: 'cosmilite_bar',
      name: 'Космолитовый слиток',
      source: 'Секретный босс Devourer of Gods · 100%',
      spoilerReq: ['boss_p1'],
      color: '#c084fc',
      glow: '#38bdf8',
      rarity: 'legendary',
    },
  };

  const ARTIFACTS = [
    {
      id: 'sandevistan',
      name: 'Сандевистан',
      ref: 'Cyberpunk',
      type: 'active',
      rarity: 'legendary',
      desc: '5 с замедляет мир на 60%, сохраняя твою скорость. Спам вызывает киберпсихоз и потерю хп!',
      obtainText: 'Квест Рипердока: 10 000 Эдди (или кредит)',
      priceEddi: 10000,
    },
    {
      id: 'feedbacker',
      name: 'Feedbacker',
      ref: 'ULTRAKILL',
      type: 'active',
      rarity: 'epic',
      desc: 'Окно парирования 0.5–1 с: отбивает снаряды и рывки с hitstop!',
      obtainText: 'Ачивка «IS THAT MINOS PRIME?» + 6 Метал. скрапа',
      reqAch: 'is_that_minos',
      cost: { metal_scrap: 6 },
    },
    {
      id: 'rick_portal',
      name: 'Пушка Рика',
      ref: 'Rick & Morty',
      type: 'hybrid',
      rarity: 'epic',
      desc: 'Зелёные порталы + разлом 3 клетки в изолированную лечащую комнату на 10 с (КД 10 с, 3 заряда).',
      obtainText: 'Ачивка «Так Так Так..» + 1 Колба Рика',
      reqAch: 'well_well_well',
      cost: { rick_flask: 1 },
    },
    {
      id: 'compound_v',
      name: 'Сыворотка V',
      ref: 'The Boys',
      type: 'consumable',
      rarity: 'legendary',
      desc: 'Дает супер силу! Гарантированно???.',
      obtainText: 'Редкий чёрный кейс на Арене 2 (1 к 100) или Хоумлендер (50% на Нормально+)',
    },
    {
      id: 'sapper_shovel',
      name: 'Лопатка сапёра',
      ref: 'Сапёр',
      type: 'passive',
      rarity: 'rare',
      desc: 'Полный иммунитет ко всем минам Сапёра. Пока в руке — нельзя использовать другие артефакты.',
      obtainText: 'Ачивка «Истинный сапер.» + 5 Флажков + 15 Пороха',
      reqAch: 'true_sapper',
      cost: { sapper_flag: 5, sapper_powder: 15 },
    },
    {
      id: 'stand_arrow',
      name: 'Стрела Стенда',
      ref: 'JoJo',
      type: 'consumable',
      rarity: 'legendary',
      desc: 'Дает стенд, колоть себя незнакомой стрелой кажется странной идеей!',
      obtainText: '1 Остановившаяся стрелка + 1 Загадочный материал',
      cost: { stopped_hand: 1, mystery_mat: 1 },
    },
    {
      id: 'cardboard_box',
      name: 'Картонная Коробка',
      ref: 'Metal Gear Solid',
      type: 'active',
      rarity: 'epic',
      desc: 'На 4.5 с полностью прячет змейку: нельзя двигаться, а прицельные атаки летят наугад. При выходе — MGS-алерт «!» (КД 12 с).',
      obtainText: '4 Страницы Тетради + 2 Флажка сапёра + 10 000 Эдди',
      cost: { deathnote_page: 4, sapper_flag: 2 },
      costEddi: 10000,
    },
    {
      id: 'dice_d6',
      name: 'Кубик D6',
      ref: 'The Binding of Isaac',
      type: 'active',
      rarity: 'epic',
      desc: 'Бросает кубик на арену (КД 25 с). На каждой арене свои эффекты: 2–5 переролл/бафф-дебафф, 6 — спасение, 1 — подстава!',
      obtainText: 'Ачивка «Еб%нный рот этого казино» + 6 Фишек рандома + 1 Коктейль Рандома + 77 777 Эдди',
      reqAch: 'casino_mouth',
      cost: { random_chip: 6 },
      costPotions: { random_cocktail: 1 },
      costEddi: 77777,
    },
    {
      id: 'admin_access',
      name: 'Admin Access',
      ref: 'Аксессуар · Песочница',
      type: 'accessory',
      rarity: 'legendary',
      desc: 'Добавляет кнопку песочницы на корпус консоли.(ачивки отключаются).',
      obtainText: '420 Предохранителей + 1 000 000 Эдди',
      cost: { detonator_fuse: 420 },
      costEddi: 1000000,
    },
    {
      id: 'yamato',
      name: 'Ямато',
      ref: 'Devil May Cry 5',
      type: 'active',
      rarity: 'legendary',
      isWeapon: true,
      hasHoldUlt: true,
      desc: 'Серьёзный разрез (8 ур., КД 0.75 с, крит 18%, дальний). Зажатие замедляет время → Judgement Cut End (80 ур., КД 24 с).',
      obtainText: '1 Тёмный кристалл + 2 Красные чешуйки + 1 Багровая чешуя + 50 Метал. скрапа',
      cost: { dark_crystal: 1, red_scale: 2, crimson_scale: 1, metal_scrap: 50 },
    },
    {
      id: 'black_shard',
      name: 'Чёрный осколок',
      ref: 'Deltarune',
      type: 'active',
      rarity: 'legendary',
      isWeapon: true,
      hasHoldUlt: true,
      desc: 'Средние частые резы (2 ур., КД 0.2 с, крит 1%). Зажатие → SWOON(100 ур. и −20% скорость врагов на 20 с, КД 60 с).',
      obtainText: '10 Тёмных кристаллов + 100 000 Эдди',
      cost: { dark_crystal: 10 },
      costEddi: 100000,
    },
    {
      id: 'crowbar',
      name: 'Монтировка',
      ref: 'Half-Life 2',
      type: 'passive',
      rarity: 'epic',
      isWeapon: true,
      isAutoWeapon: true,
      desc: 'True melee: если держаться рядом с врагом, сама колотит каждые 0.65 с на 10 урона (крит 7%).',
      obtainText: 'Ачивка «Excuse me sir!» + 33 Метал. скрапа',
      reqAch: 'excuse_me_sir',
      cost: { metal_scrap: 33 },
    },
    {
      id: 'gaster_blaster',
      name: 'Гастер-бластер',
      ref: 'Undertale',
      type: 'active',
      rarity: 'epic',
      isWeapon: true,
      hasHoldUlt: true,
      desc: 'Луч через всю арену (5 ур., крит 6%, Карма +2 ур./с 3 с, снос пуль, 1 заряд/0.85 с). Зажатие → Мегало-залп (45 ур., КД 30 с).',
      obtainText: 'Ачивка «Stronger than You.» + 50 Костяной пыли + 1 Тёмный кристалл',
      reqAch: 'stronger_than_you',
      cost: { bone_dust: 50, dark_crystal: 1 },
    },
    {
      id: 'maw_of_infinity',
      name: 'Пасть Бесконечности',
      ref: 'Terraria · DoG Infernum',
      type: 'active',
      rarity: 'legendary',
      isWeapon: true,
      reqSpecialWill: true,
      desc: 'Особый трофей (8 ур.,КД 0.5 с,~35 ДПС). Комбо 3 ударов: 1) взмах; 2) 3 огненных шара; 3) челюсти в курсор (200% ур.). Снаряды вешают «Божественное Адское Пламя». Без ульты.',
      obtainText: 'Особая Воля · 3 Космолитовых слитка · 1 Радужная чешуя · 13 Тёмных кристаллов',
      cost: { cosmilite_bar: 3, rainbow_scale: 1, dark_crystal: 13 },
    },
    {
      id: 'save_star',
      name: 'Звезда SAVE',
      ref: 'Undertale · Determination',
      type: 'active',
      rarity: 'legendary',
      reqNormalPlusWin: true,
      desc: 'Ставит точку сохранения \и даёт возвращаться в неё сколько угодно раз. Не работает в катсценах, на боссах и секретных боссах. Загрузка блокирует хардкорные ачивки и дюп.',
      obtainText: 'Победа на Нормально+ · 42 Предохранителя · 5 Красных · 5 Тёмных крист. · 5 Стрелок · 10 Золотых крошек · 150 000 Эдди',
      cost: { detonator_fuse: 42, red_scale: 5, dark_crystal: 5, stopped_hand: 5, golden_crumb: 10 },
      costEddi: 150000,
    },
    {
      id: 'cosmic_worm',
      name: 'Космический Червь',
      ref: 'Terraria Calamity',
      type: 'active',
      rarity: 'legendary',
      desc: 'Призыв... Активируется только на Синей арене после победы над Змеёй 2 (не ешь победное яблоко!).',
      obtainText: '2 Радужных чешуи · 10 Тёмных кристаллов · 5 Багровых · 5 Красных чешуек · 142 Предохранителя · 142 000 Эдди',
      cost: { rainbow_scale: 2, dark_crystal: 10, crimson_scale: 5, red_scale: 5, detonator_fuse: 142 },
      costEddi: 142000,
    },
  ];

  const POTION_RECIPES = [
    {
      id: 'fire_resist',
      name: 'Жаростойкий отвар',
      effectDesc: '18 с иммунитета к огненным полосам, пламени Спазматизма, центру 24×24 и Ожогу',
      safeDesc: '18 с иммунитета к огненным полосам, ожогам и пламенным зонам',
      spoilerReq: ['twins', 'boss_p2'],
      durationMs: 18000,
      color: '#38bdf8',
      accent: '#bae6fd',
      cost: { hailstone: 1, ash: 1 },
    },
    {
      id: 'phoenix_elixir',
      name: 'Эликсир Феникса',
      effectDesc: '+1 ❤️, 3 с защиты и +1 Золотое сердце сверху (сгорает вместо обычного!)',
      durationMs: 0,
      color: '#f97316',
      accent: '#fde047',
      cost: { golden_crumb: 1, ash: 1, meteor_shard: 1 },
    },
    {
      id: 'focus_mode',
      name: 'Режим Фокуса',
      effectDesc: 'На 8 с замедляет врагов, боссов и снаряды на 45%, змейка остаётся быстрой',
      durationMs: 8000,
      color: '#eab308',
      accent: '#fef08a',
      cost: { stopped_hand: 1, eye_retina: 1 },
    },
    {
      id: 'rewind_totem',
      name: 'Тотем Перемотки',
      effectDesc: '14 с: смертельный удар отматывает змейку назад с 1 ❤️, чистит снаряды и даёт 2 с защиты',
      durationMs: 14000,
      color: '#a855f7',
      accent: '#e9d5ff',
      cost: { stopped_hand: 1, deathnote_page: 1, dark_crystal: 1 },
    },
    {
      id: 'endurance_serum',
      name: 'Сыворотка Стойкости',
      effectDesc: 'На 20 с ускоряет зелёный круг самохила на +85%, снимает Ожог и даёт +0.8 с защиты после удара',
      durationMs: 20000,
      color: '#22c55e',
      accent: '#86efac',
      cost: { bone_dust: 1, lightning_clot: 1 },
    },
    {
      id: 'random_cocktail',
      name: 'Коктейль Рандома',
      effectDesc: 'Запускает случайную пару: бафф + угроза! (от метеоритов и +скорости до Рыцаря и +3 золотых ❤️)',
      safeDesc: 'Запускает случайную пару: сильный бафф + опасная угроза!',
      spoilerReq: ['s2_p4'],
      durationMs: 0,
      color: '#ec4899',
      accent: '#fde047',
      cost: { random_chip: 1, eye_retina: 1 },
    },
    {
      id: 'risk_potion',
      name: 'Зелье Риска',
      effectDesc: 'До конца забега угрозы ×1.35 опаснее. Победа над Змеёй 2 навсегда даст 4-й слот и 4-е ❤️!',
      safeDesc: 'До конца забега угрозы ×1.35 опаснее. Победа в финале навсегда даст 4-й слот и 4-е ❤️!',
      spoilerReq: ['boss_p1'],
      durationMs: 0,
      color: '#be123c',
      accent: '#fda4af',
      cost: { deathnote_page: 1, dark_crystal: 1, crimson_scale: 1 },
      isRisk: true,
    },
    {
      id: 'cosmilite_aegis',
      name: 'Космолитовый Эликсир',
      effectDesc: '+3 Золотых ❤️, −33% всего урона и постоянная Инферно-аура (−25% скорость боссов/врагов, 5 ур./с) до конца забега',
      safeDesc: 'Мощный космический эликсир постоянной защиты и инферно-ауры',
      spoilerReq: ['dog'],
      color: '#a855f7',
      accent: '#38bdf8',
      cost: { cosmilite_bar: 1, dark_crystal: 1, ash: 1 },
    },
  ];

  const SNAKE_SKINS = [
    {
      id: 'classic',
      name: 'Классика',
      desc: 'Фирменная синяя змейка',
      body: '#4e7cf6',
      head: '#4674e9',
      chaosBody: '#6c5ce7',
      chaosHead: '#5f27cd',
      trail: 'rgba(199, 125, 255, 0.28)',
      unlockHint: 'Доступен сразу',
    },
    {
      id: 'cyber',
      name: 'Циан-Релиз',
      desc: 'Яркий бирюзовый корпус',
      body: '#0891b2',
      head: '#06b6d4',
      chaosBody: '#0284c7',
      chaosHead: '#22d3ee',
      trail: 'rgba(34, 211, 238, 0.34)',
      unlockHint: 'Счёт 25+ за забег',
    },
    {
      id: 'emerald_venom',
      name: 'Лесной Яд',
      desc: 'Оттенок картриджа GBA',
      body: '#3f7d3a',
      head: '#5e9e4c',
      chaosBody: '#15803d',
      chaosHead: '#4ade80',
      trail: 'rgba(74, 222, 128, 0.32)',
      unlockHint: 'Победить Близнецов или Ктулху',
      spoilerReq: ['eye', 'twins'],
    },
    {
      id: 'knight',
      name: 'Рыцарь Тьмы',
      desc: 'Контраст белой каймы и ночи',
      body: '#1e1b29',
      head: '#0b0910',
      chaosBody: '#27233a',
      chaosHead: '#110f1a',
      outline: '#f8fafc',
      trail: 'rgba(226, 232, 240, 0.32)',
      unlockHint: 'Пережить Этап 4 (Рыцарь)',
      spoilerReq: ['s2_p4'],
    },
    {
      id: 'crimson_boss',
      name: 'Змея 2',
      desc: 'Трофей за финал',
      body: '#be123c',
      head: '#e11d48',
      chaosBody: '#9f1239',
      chaosHead: '#f43f5e',
      outline: '#fde68a',
      trail: 'rgba(244, 63, 94, 0.38)',
      unlockHint: 'Победить Змею 2',
      spoilerReq: ['boss_p1'],
    },
  ];

  const ACHIEVEMENT_RARITIES = {
    common: { label: 'ОБЫЧНАЯ', color: '#64748b' },
    uncommon: { label: 'НЕОБЫЧНАЯ', color: '#16a34a' },
    rare: { label: 'РЕДКАЯ', color: '#2563eb' },
    epic: { label: 'ЭПИЧЕСКАЯ', color: '#9333ea' },
    legendary: { label: 'ЛЕГЕНДАРНАЯ', color: '#d97706' },
  };

  const ACHIEVEMENTS = [
    // Без награды (7)
    {
      id: 'what_the_hell',
      tier: 'plain',
      rarity: 'common',
      title: 'что за черт?',
      desc: 'яблоки плодятся',
    },
    {
      id: 'green_event',
      tier: 'plain',
      rarity: 'common',
      title: 'Зеленый',
      desc: 'зеленый',
      greenText: true,
    },
    {
      id: 'the_world',
      tier: 'plain',
      rarity: 'uncommon',
      title: 'The WORLD',
      desc: 'Мне показалось или тут появились ножи?',
    },
    {
      id: 'true_sapper',
      tier: 'plain',
      rarity: 'rare',
      title: 'Истинный сапер.',
      desc: 'Мины? да пошли они к черту',
    },
    {
      id: 'glaziki',
      tier: 'plain',
      rarity: 'uncommon',
      title: 'Glaziki.',
      desc: 'к черту эти glaza',
      spoilerReq: ['eye'],
    },
    {
      id: 'roaring',
      tier: 'plain',
      rarity: 'rare',
      title: 'Рокот.',
      desc: "DON'T MAKE ANOTHER FOUNTAIN!!!",
      spoilerReq: ['s2_p4'],
    },
    {
      id: 'rival',
      tier: 'plain',
      rarity: 'rare',
      title: 'Неприятель.',
      desc: 'А мы похожи.',
      spoilerReq: ['boss_p1'],
    },
    // С будущей наградой (7) — пока без самих наград
    {
      id: 'hell_pain',
      tier: 'reward',
      rarity: 'epic',
      title: 'Адская боль.',
      desc: 'Рот болит и Хвосту больно',
      spoilerReq: ['boss_p1'],
    },
    {
      id: 'hell_hell',
      tier: 'reward',
      rarity: 'legendary',
      title: 'Адский черт его возьми АД.',
      desc: 'khgdslghlkdhgkhsd.',
      spoilerReq: ['boss_p1'],
    },
    {
      id: 'stronger_than_you',
      tier: 'reward',
      rarity: 'epic',
      title: 'Stronger than You.',
      desc: 'Вы любите Кетчуп?',
      spoilerReq: ['sans'],
    },
    {
      id: 'well_well_well',
      tier: 'reward',
      rarity: 'epic',
      title: 'Так Так Так..',
      desc: 'Знаешь что хуже всего в Изобретение Телепортации? Ты вдруг Можешь перемещаться по всей галактике и первое что ты узнаешь что ты изобрел телепортацию позже всех, К счастью скоро ты изобретешь кое-что во много раз мощнее.',
      spoilerReq: ['boss_p1'],
    },
    {
      id: 'terminal_velocity',
      tier: 'reward',
      rarity: 'legendary',
      title: 'Терминальная скорость.',
      desc: 'Не гоняйте пацаны',
      spoilerReq: ['boss_p1'],
    },
    {
      id: 'alchemy_5',
      tier: 'reward',
      rarity: 'uncommon',
      title: 'Алхимия.',
      desc: 'Finally тархун.',
    },
    {
      id: 'is_that_minos',
      tier: 'reward',
      rarity: 'rare',
      title: 'IS THAT MINOS PRIME?',
      desc: 'Победить Миноса Прайма на сложности Боль и выше',
      spoilerReq: ['minos'],
    },
    {
      id: 'base_implant',
      tier: 'plain',
      rarity: 'rare',
      title: 'Базовый Имплант',
      desc: 'У тебя тоже Сандевистан?',
    },
    {
      id: 'same_type_stand',
      tier: 'plain',
      rarity: 'rare',
      title: 'Стенды одного типа',
      desc: 'Можешь меня видеть?',
    },
    {
      id: 'nowhere_to_run',
      tier: 'plain',
      rarity: 'uncommon',
      title: 'Бежать некуда чумба',
      desc: 'Я слышу как смерть зовет меня',
    },
    {
      id: 'whatsapp',
      tier: 'plain',
      rarity: 'rare',
      greenText: true,
      title: 'Вацап',
      desc: 'вацап',
    },
    {
      id: 'casino_mouth',
      tier: 'plain',
      rarity: 'epic',
      title: 'Еб%нный рот этого казино',
      desc: '99% Игроков уходят перед их большим выйгрышом',
    },
    {
      id: 'i_stink',
      tier: 'plain',
      rarity: 'rare',
      title: 'я воняю',
      desc: 'я не моюсь',
    },
    {
      id: 'loh_ne_mamont',
      tier: 'plain',
      rarity: 'rare',
      title: 'Лох не мамонт',
      desc: 'Мамонт не лох тоже',
    },
    {
      id: 'welcome_underground',
      tier: 'plain',
      rarity: 'legendary',
      title: 'Welcome To the Underground',
      desc: 'How was the fall?',
    },
    {
      id: 'excuse_me_sir',
      tier: 'plain',
      rarity: 'epic',
      title: 'Excuse me sir!',
      desc: 'Хомлендер Монтировка Победа',
    },
    {
      id: 'dog_slayer',
      tier: 'reward',
      rarity: 'epic',
      title: 'A God Does Not Fear Death',
      desc: 'Победить кого-то сильнее самих богов',
      spoilerReq: ['boss_p1'],
    },
    {
      id: 'dog_infernum',
      tier: 'reward',
      rarity: 'legendary',
      title: 'Infernal Devourer',
      desc: 'Победить Пожирателя богов на сложности Ад',
      spoilerReq: ['boss_p1'],
    },
  ];

  const PRACTICE_TARGETS = [
    { id: 'sans', icon: '💀', name: 'Санс', lockedLabel: 'Босс 1 · ???' },
    { id: 'minos', icon: '👑', name: 'Минос Прайм', lockedLabel: 'Босс 1 · ???' },
    { id: 'eye', icon: '👁', name: 'Глаз Ктулху', lockedLabel: 'Босс 1 · ???' },
    { id: 'twins', icon: '👀', name: 'Близнецы', lockedLabel: 'Босс 1 · ???' },
    { id: 's2_p1', icon: '⚡', name: 'Арена 2 · Этап 1', lockedLabel: 'Арена 2 · Этап 1' },
    { id: 's2_p2', icon: '🚜', name: 'Арена 2 · Этап 2', lockedLabel: 'Арена 2 · Этап 2' },
    { id: 's2_p3', icon: '☢', name: 'Кнопки · Этап 3', lockedLabel: 'Арена 2 · Этап 3' },
    { id: 's2_p4', icon: '🌑', name: 'Рыцарь · Этап 4', lockedLabel: 'Арена 2 · Этап 4' },
    { id: 'boss_p1', icon: '🐍', name: 'Змея 2 · Фаза 1', lockedLabel: 'Финал · ???' },
    { id: 'boss_p2', icon: '❓', name: 'Змея 2 · Фаза 2', lockedLabel: 'Финал · ???' },
    { id: 'boss_p3_1', icon: '🔥', name: 'Змея 2 · Таран', lockedLabel: 'Финал · ???' },
    { id: 'boss_p3_3', icon: '🦴', name: 'Змея 2 · Финал', lockedLabel: 'Финал · ???' },
    { id: 'dog', icon: '🐉', name: 'Пожиратель Богов', lockedLabel: 'Секрет · ???' },
  ];

  const BESTIARY_ENTRIES = [
    {
      id: 'red_apple',
      cat: 'Арена 1',
      lockedCat: 'Арена 1',
      reqSeen: ['red_apple'],
      name: 'Красное яблоко (Сапёр / Тетрис / Paint / Пиксели / Червь)',
      tag: 'СОБЫТИЕ',
      desc: 'Запускает мины Сапёра, блоки Тетриса, стены MS Paint, битые пиксели или медленного червя-вируса с BSOD.',
      drop: 'Порох сапёра — 18% (Сапёр)',
    },
    {
      id: 'gold_apple',
      cat: 'Арена 1',
      lockedCat: 'Арена 1',
      reqSeen: ['gold_apple'],
      name: 'Золотое яблоко (Тайм-стоп / Тетрадь)',
      tag: 'СОБЫТИЕ',
      desc: 'Останавливает время с ножами и бетоноукладчиками или призывает Тетрадь Смерти. Старайся двигаться к свободным клеткам.',
      drop: 'Хроно-осколок — 25% (40% если съел яблоко во время стопа)',
    },
    {
      id: 'purple_green',
      cat: 'Арена 1',
      lockedCat: 'Арена 1',
      reqSeen: ['purple_green'],
      name: 'Фиолетовое / Зелёное яблоко',
      tag: 'БЕДСТВИЕ',
      desc: 'Фиолетовое вызывает шторм, метеориты, лазеры, шипы, чёрную дыру, разлом или Флауи. Зелёное запускает Катаклизм с огненными полосами и падением половины поля.',
      drop: 'Сгусток молнии — 15% · Огненное ядро — 20%',
    },
    {
      id: 'sans_minos',
      cat: 'Боссы 1',
      lockedCat: 'Секрет',
      reqSeen: ['sans', 'minos'],
      name: 'Санс / Минос Прайм',
      tag: 'ОТСЫЛКИ',
      desc: 'Санс атакует гастер-бластерами и волнами костей. Минос делает рывки, JUDGEMENT-взрывы и запускает сферу.',
      drop: 'Костяная пыль — 50–100% (только Санс) · Корона Миноса — 50% (только Минос)',
    },
    {
      id: 'eye_twins',
      cat: 'Боссы 1',
      lockedCat: 'Секрет',
      reqSeen: ['eye', 'twins'],
      name: 'Глаз Ктулху / Близнецы',
      tag: 'ТЕРРАРИЯ',
      desc: 'Глаз бьётся о стены. Близнецы (Спазматизм + Ретинайзер) появляются на фальшивках и сложности АД: Ретинайзер получает урон от своих рикошетов.',
      drop: 'Сетчатка глаза — 50% (Близнецы 70%)',
    },
    {
      id: 'pvz',
      cat: 'Боссы 1',
      lockedCat: 'Секрет',
      reqSeen: ['pvz'],
      name: 'Plants vs. Zombies',
      tag: 'ОТСЫЛКИ',
      desc: 'Зомби маршируют по 5 дорожкам справа налево, а газонокосилки у левого края сносят целые ряды. Косилки не трогают игрока!',
      drop: 'Очки и эдди за уворот',
    },
    {
      id: 'judgement_cut',
      cat: 'Боссы 1',
      lockedCat: 'Секрет',
      reqSeen: ['judgement_cut'],
      name: 'Final Judgement Cut (DMC5)',
      tag: 'ОТСЫЛКИ',
      desc: 'Время замедляется, всё сереет, а по арене ложатся разрезы Ямато. Отрезанные сегменты хвоста падают как твёрдые препятствия!',
      drop: 'Тёмный кристалл — 35%',
    },
    {
      id: 'gauntlet_12',
      cat: 'Арена 2',
      lockedCat: 'Арена 2',
      reqSeen: ['s2_p1', 's2_p2'],
      name: 'Красная арена: Этапы 1–2',
      tag: 'ВЫЖИВАНИЕ',
      desc: 'Этап 1: молнии, огонь, метеориты, крутилка и мины Сапёра. Этап 2: бетоноукладчики, кольцо гастер-бластеров и быстрые кости с рикошетами.',
      drop: 'Порох сапёра · Осколок метеорита · Пепел (20%)',
    },
    {
      id: 'gauntlet_3',
      cat: 'Арена 2',
      lockedCat: 'Арена 2',
      reqSeen: ['s2_p3'],
      name: 'Этап 3: Кнопки детонатора и Орбиталка',
      tag: 'ОПАСНО',
      desc: 'Нажимай на кнопки детонатора до взрыва всей арены, уклоняясь от орбитальных ударов, молний, метеоритов и рикошетов.',
      drop: 'Предохранитель — 45% за каждую отключённую кнопку',
    },
    {
      id: 'knight',
      cat: 'Арена 2',
      lockedCat: 'Арена 2',
      reqSeen: ['s2_p4'],
      name: 'Этап 4: Рокочущий Рыцарь',
      tag: 'ФИНАЛ АРЕНЫ 2',
      desc: 'Звёздный шквал, разлёты белых осколков и разрезы клинком с разных сторон. Во второй части звёзды возвращаются к центру и взрываются.',
      drop: 'Тёмный кристалл — 100% (на АД: шанс 2 шт.)',
    },
    {
      id: 'snake2',
      cat: 'Финал',
      lockedCat: '???',
      reqSeen: ['boss_p1'],
      name: 'ЗМЕЯ 2 (Фазы 1–3)',
      tag: 'ФИНАЛЬНЫЙ БОСС',
      desc: 'Фаза 1: дуэль за яблоки и мечи. Фаза 2: ожоги, выжженный центр 24×24, телекинез и 8 «?»-миниигр. Фаза 3: таран, побег и финальный буллет-хелл.',
      drop: 'Красная чешуйка (1→2) · Фишка рандома (35%) · Багровая чешуя (победа) · Радужная чешуя (БОЛЬ/АД)',
    },
    {
      id: 'dog',
      cat: 'Секрет',
      lockedCat: '???',
      reqSeen: ['dog'],
      name: 'Devourer of Gods (Пожиратель Богов)',
      tag: 'СЕКРЕТНЫЙ БОСС',
      desc: 'Призывается Космическим Червём на Синей арене после победы над Змеёй 2. Бей в голову и хвост (тело режет урон; лазер Хоумлендера плавит броню!). На 65% уходит в разлом Ф2, на 25% выпускает гигантский луч и серии Вихрей.',
      drop: 'Космолитовый слиток — 100% · 15 000 €$',
    },
  ];

  const DEFAULT_KEYBINDS = {
    up: 'ArrowUp',
    down: 'ArrowDown',
    left: 'ArrowLeft',
    right: 'ArrowRight',
    restart: 'r',
    pause: 'p',
    slot1: '1',
    slot2: '2',
    slot3: '3',
    slot4: '4',
    art1: 'f',
    art2: 'e',
    art3: 'q',
  };

  const CONSOLE_THEMES = [
    { id: 'indigo', name: 'Индиго', dot: '#5c58b3', win: '#f6f4fb', go: '#3b9c5c' },
    { id: 'onyx', name: 'Оникс', dot: '#2f343d', win: '#1b2232', go: '#3f9c60' },
    { id: 'sage', name: 'Олива', dot: '#617556', win: '#f7f3e8', go: '#c9563c' },
    { id: 'famicom', name: 'Бордо', dot: '#8f2634', win: '#faf2e3', go: '#2c7a5f' },
    { id: 'teal', name: 'Тил', dot: '#1e7c85', win: '#f9f5eb', go: '#e06045' },
    { id: 'spice', name: 'Закат', dot: '#cf632d', win: '#fbf4e6', go: '#3d8c4f' },
    { id: 'beige', name: 'Крем 3Б', dot: '#d6cdb9', win: '#f8f3e6', go: '#4e8a43' },
  ];

  const STAGE_TIPS = {
    'Стена арены': 'Жми поворот чуть заранее или получи портальную пушку из зеленого яблока',
    'Свой хвост': 'Единственное что нельзя покороить никакими артефактами это твой собвственный хвост!',
    'Сапёр': 'Старайся придерживаться безопастных клеток, держись подальше от цифр и бомб',
    'Тетрис': 'Смотри наверх!.',
    'MS Paint': 'Не давай себя окружить стирай линии своим же курсором(пальцем).',
    'Тайм-стоп': 'Во время остановки времени запоминай линии ножей и заранее отойди с траектории бетоноукладчика.',
    'Тетрадь Смерти': 'Подбирай фальшивые имена и скрой свое настоящее!',
    'Внезапное бедствие': 'Чтобы не умирать не теряй хп)',
    'Зелёный катаклизм': 'не стой на месте будь на чеку!.',
    'Санс': 'В волне костей ищи просвет заранее, а от гастер-бластеров уходи перпендикулярно лучу.',
    'Минос Прайм': 'От рывков Миноса уходи вбок, а не назад — взрыв JUDGEMENT накрывает большой круг вокруг цели.',
    'Глаз Ктулху': 'Двигайся вдоль стен арены: Глаз сам будет влетать в них при рывках и терять ХП.',
    'Близнецы (Террария)': 'Сначала держи дистанцию от зелёного огня Спазматизма; Ретинайзер сам бьёт себя рикошетами!',
    'Красная арена (Этап 1)': 'Во время крутилки держись ближе к центру — мины Сапёра сильнее кучкуются у краёв.',
    'Красная арена (Этап 2)': 'Кольцо гастер-бластеров идёт по кругу — смещайся синхронно с волной, а не беги поперёк.',
    'Реакторы и Орбиталка (Этап 3)': 'Не тяни с кнопкой детонатора: сначала добеги до неё через промежуток между огненными полосами.',
    'Рокочущий Рыцарь (Этап 4)': 'Двигайся короткими дугами, чтобы не запереть себя. Во 2-й части звёзды летят обратно — держи центр свободным!',
    'Змея 2 (Фаза 1)': 'Собирай серые яблоки по краям и сразу убегай, когда босс спавнит меч или лазер.',
    'Змея 2 (Фаза 2)': 'Центр 24×24 выжигается - бегай по внешнему кольцу. Побеждай в «?»-миниигре, потом бей босса!',
    'Змея 2 (Таран)': 'Чтобы сломать таран, подставься у детонатора — лазер босса должен попасть именно в него.',
    'Змея 2 (Погоня)': 'Не стой на месте в коридоре: собирай «?»-шары, чтобы сбить скорость и управление Красной Змеи.',
    'Змея 2 (Финальный шторм)': 'Чем меньше стамины у Красной змеи тем отчаянее она будет пытаться убить тебя!',
    'Пожиратель Богов': 'Целься в голову или хвост — броня тела режет урон! На бирюзовой фазе следи за крутыми поворотами, в лазерной уходи из сетки, на 65% и 25% берегись колец из портала.',
    'Пожиратель Богов (Инфернум)': 'Не стой перед порталами — вылет идёт с серией рывков! Парируй голову Feedbacker-ом и плавь броню лазером Хоумлендера.',
  };

  const bestScoreEl = document.getElementById('best-score');
  const overlayEl = document.getElementById('overlay');
  const overlayTitleEl = document.getElementById('overlay-title');
  const overlayStatsEl = document.getElementById('overlay-stats');
  const overlayHintEl = document.getElementById('overlay-hint');
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');
  const playBtn = document.getElementById('play-btn');
  const loadSaveBtn = document.getElementById('load-save-btn');
  const loadSaveMetaEl = document.getElementById('load-save-meta');
  const soundBtn = document.getElementById('sound-btn');
  const pauseBtn = document.getElementById('pause-btn');
  const pauseOverlay = document.getElementById('pause-overlay');
  const resumeBtn = document.getElementById('resume-btn');
  const pauseLoadSaveBtn = document.getElementById('pause-load-save-btn');
  const adminPanel = document.getElementById('admin-panel');
  const adminPanelTitleEl = document.getElementById('admin-panel-title');
  const adminCloseBtn = document.getElementById('admin-close-btn');
  const admGodBtn = document.getElementById('adm-god-btn');
  const hwAdminBtn = document.getElementById('hw-admin-btn');
  const adminPinOverlayEl = document.getElementById('admin-pin-overlay');
  const adminPinDisplayEl = document.getElementById('admin-pin-display');
  const adminPinErrEl = document.getElementById('admin-pin-err');
  const adminPinCancelBtn = document.getElementById('admin-pin-cancel');
  const diffBadgeEl = document.getElementById('diff-badge');
  const settingsBtn = document.getElementById('settings-btn');
  const settingsOverlay = document.getElementById('settings-overlay');
  const settingsCloseBtn = document.getElementById('settings-close-btn');
  const settingsDoneBtn = document.getElementById('settings-done-btn');
  const overlaySettingsBtn = document.getElementById('overlay-settings-btn');
  const overlayChangelogBtn = document.getElementById('overlay-changelog-btn');
  const changelogOverlay = document.getElementById('changelog-overlay');
  const changelogBodyEl = document.getElementById('changelog-body');
  const changelogCloseBtn = document.getElementById('changelog-close-btn');
  const changelogDoneBtn = document.getElementById('changelog-done-btn');
  const overlayCraftBtn = document.getElementById('overlay-craft-btn');
  const craftReadyPillEl = document.getElementById('craft-ready-pill');
  const craftOverlayEl = document.getElementById('craft-overlay');
  const craftCloseBtn = document.getElementById('craft-close-btn');
  const craftIngredientsListEl = document.getElementById('craft-ingredients-list');
  const craftRecipesListEl = document.getElementById('craft-recipes-list');
  const craftLoadoutSlotsEl = document.getElementById('craft-loadout-slots');
  const craftCauldronStatusEl = document.getElementById('craft-cauldron-status');
  const craftSlotsCounterEl = document.getElementById('craft-slots-counter');
  const craftTabRecipesBtn = document.getElementById('craft-tab-recipes');
  const craftTabBagBtn = document.getElementById('craft-tab-bag');
  const craftLeftRecipesView = document.getElementById('craft-left-recipes-view');
  const craftLeftBagView = document.getElementById('craft-left-bag-view');
  const craftBagFullEl = document.getElementById('craft-bag-full');
  const craftFilterAvailBtn = document.getElementById('craft-filter-avail');
  const craftPrevPageBtn = document.getElementById('craft-prev-page');
  const craftNextPageBtn = document.getElementById('craft-next-page');
  const craftPageNumEl = document.getElementById('craft-page-num');
  const craftIngHintEl = document.getElementById('craft-ing-hint');
  const craftDetailNumEl = document.getElementById('craft-detail-num');
  const craftRecipeDetailEl = document.getElementById('craft-recipe-detail');
  const pauseSettingsBtn = document.getElementById('pause-settings-btn');
  const difficultyGrid = document.getElementById('difficulty-grid');
  const difficultyDescEl = document.getElementById('difficulty-desc');
  const mobileModeGrid = document.getElementById('mobile-mode-grid');
  const toggleGlowEl = document.getElementById('toggle-glow');
  const toggleShakeEl = document.getElementById('toggle-shake');
  const toggleSoundEl = document.getElementById('toggle-sound');
  const mobileControlsEl = document.getElementById('mobile-controls');
  const mobileContextHintEl = document.getElementById('mobile-context-hint');
  const mobileDashBtn = document.getElementById('mobile-dash-btn');
  const mobilePauseBtn = document.getElementById('mobile-pause-btn');

  // Элементы нижнего ХУДа босса «ЗМЕЯ 2»
  const bossBarEl = document.getElementById('boss-bar');
  const bossAppleIconEl = document.getElementById('boss-apple-icon');
  const bossScoreEl = document.getElementById('boss-score');
  const bossBestScoreEl = document.getElementById('boss-best-score');
  const bossHeartsDisplayEl = document.getElementById('boss-hearts-display');
  const bossNameBadgeEl = document.getElementById('boss-name-badge');
  const bossPhaseBadgeEl = document.getElementById('boss-phase-badge');
  const bossGoalPillEl = document.getElementById('boss-goal-pill');
  const bossGoalLabelEl = document.getElementById('boss-goal-label');
  const bossGoalValEl = document.getElementById('boss-goal-val');
  const bossMeterWrapEl = document.getElementById('boss-meter-wrap');
  const bossMeterLabelEl = document.getElementById('boss-meter-label');
  const bossMeterFillEl = document.getElementById('boss-meter-fill');
  const burnBadgeEl = document.getElementById('burn-badge');

  // Элементы оверлея мини-игр шара «?»
  const mgOverlayEl = document.getElementById('minigame-overlay');
  const mgTitleEl = document.getElementById('mg-title');
  const mgSubtitleEl = document.getElementById('mg-subtitle');
  const mgTimerEl = document.getElementById('mg-timer');
  const mgBodyEl = document.getElementById('mg-body');
  const mgStatusEl = document.getElementById('mg-status');

  const eventToastEl = document.getElementById('event-toast');
  const eventToastDotEl = document.getElementById('event-toast-dot');
  const eventToastTitleEl = document.getElementById('event-toast-title');
  const eventToastDescEl = document.getElementById('event-toast-desc');


  const gameWrapper = document.getElementById('game-wrapper');
  const boardFrame = document.querySelector('.board-frame');
  const phaseBadge = document.getElementById('phase-badge') || {
    textContent: '',
    classList: { add() { }, remove() { }, toggle() { } },
  };
  const potionHudBarEl = document.getElementById('potion-hud-bar');
  const eventTimerBadge = document.getElementById('event-timer-badge');
  const heartsDisplay = document.getElementById('hearts-display');
  const scoreEl = document.getElementById('score');

  const MAX_HEARTS = 3;

  const healComboBadge = document.getElementById('heal-combo-badge');
  const activeBuffsBarEl = document.getElementById('active-buffs-bar');
  const stageBadgeEl = document.getElementById('stage-badge');
  const powerLedEl = document.getElementById('power-led');
  const handheldStatusEl = document.getElementById('handheld-status');
  const overlayBestiaryBtn = document.getElementById('overlay-bestiary-btn');
  const overlayProfileBtn = document.getElementById('overlay-profile-btn');
  const overlayPracticeBtn = document.getElementById('overlay-practice-btn');
  const overlayDiffBadgeBtn = document.getElementById('overlay-diff-badge');
  const bestiaryOverlayEl = document.getElementById('bestiary-overlay');
  const bestiaryCloseBtn = document.getElementById('bestiary-close-btn');
  const bestiaryListEl = document.getElementById('bestiary-list');
  const bestiaryDetailEl = document.getElementById('bestiary-detail');
  const profileOverlayEl = document.getElementById('profile-overlay');
  const profileCloseBtn = document.getElementById('profile-close-btn');
  const skinsListEl = document.getElementById('skins-list');
  const achievementsListEl = document.getElementById('achievements-list');
  const profileStatsEl = document.getElementById('profile-stats');
  const practiceOverlayEl = document.getElementById('practice-overlay');
  const practiceCloseBtn = document.getElementById('practice-close-btn');
  const practiceGridEl = document.getElementById('practice-grid');
  const practiceProgressEl = document.getElementById('practice-progress');
  const itemsOverlayEl = document.getElementById('items-overlay');
  const itemsCloseBtn = document.getElementById('items-close-btn');
  const itemsOpenCraftBtn = document.getElementById('items-open-craft-btn');
  const itemsOpenArtifactsBtn = document.getElementById('items-open-artifacts-btn');
  const artifactsOverlayEl = document.getElementById('artifacts-overlay');
  const artifactsCloseBtn = document.getElementById('artifacts-close-btn');
  const artifactsEddiValEl = document.getElementById('artifacts-eddi-val');
  const artifactsRipperBoxEl = document.getElementById('artifacts-ripper-box');
  const artifactsSlotsEl = document.getElementById('artifacts-slots');
  const artifactsGridEl = document.getElementById('artifacts-grid');
  const artifactHudBarEl = document.getElementById('artifact-hud-bar');
  const pauseRestartBtn = document.getElementById('pause-restart-btn');
  const pauseMenuBtn = document.getElementById('pause-menu-btn');
  const runSummaryMetaEl = document.getElementById('run-summary-meta');
  const runSummaryKillerEl = document.getElementById('run-summary-killer');
  const finalTimeEl = document.getElementById('final-time');
  const finalComboEl = document.getElementById('final-combo');
  const runLootLineEl = document.getElementById('run-loot-line');
  const overlayMenuBtn = document.getElementById('overlay-menu-btn');
  const volumeSliderEl = document.getElementById('volume-slider');
  const volumeMinusBtn = document.getElementById('volume-minus-btn');
  const volumePlusBtn = document.getElementById('volume-plus-btn');
  const volumeValEl = document.getElementById('volume-val');
  const zoomMinusBtn = document.getElementById('zoom-minus-btn');
  const zoomPlusBtn = document.getElementById('zoom-plus-btn');
  const zoomValEl = document.getElementById('zoom-val');
  const toggleCrtEl = document.getElementById('toggle-crt');
  const toggleLowPerfEl = document.getElementById('toggle-low-perf');
  const toggleMusicEl = document.getElementById('toggle-music');
  const keybindsGridEl = document.getElementById('keybinds-grid');
  const keybindsResetBtn = document.getElementById('keybinds-reset-btn');
  const themeGridEl = document.getElementById('theme-grid');
  const eventHudBarEl = document.getElementById('event-hud-bar');
  const eventHudCatEl = document.getElementById('event-hud-cat');
  const eventHudNameEl = document.getElementById('event-hud-name');
  const eventHudStatEl = document.getElementById('event-hud-stat');
  const tipStickerEl = document.getElementById('tip-sticker');
  const tipStickerTitleEl = document.getElementById('tip-sticker-title');
  const tipStickerBodyEl = document.getElementById('tip-sticker-body');
  const tipStickerMetaEl = document.getElementById('tip-sticker-meta');
  const tipStickerCloseEl = document.getElementById('tip-sticker-close');
  const overlayBestLineEl = document.getElementById('overlay-best-line');
  const overlayWinsLineEl = document.getElementById('overlay-wins-line');
  const goldenShieldBadgeEl = document.getElementById('golden-shield-badge');
  const riskPactBadgeEl = document.getElementById('risk-pact-badge');
  const menuSnackBannerEl = document.getElementById('menu-snack-banner');

  const BOSS_XMIN = 84;
  const BOSS_XMAX = 123;
  const BOSS_YMIN = -3;
  const BOSS_YMAX = 32;
  // Коридор побега Фазы 3.2 (x: 124..185, y: 12..17) и Финальная светло-серая арена (186..219, -1..30)
  const ESCAPE_XMIN = 124;
  const ESCAPE_XMAX = 205;
  const ESCAPE_YMIN = 12;
  const ESCAPE_YMAX = 17;
  const FINAL_XMIN = 206;
  const FINAL_XMAX = 239;
  const FINAL_YMIN = -1;
  const FINAL_YMAX = 30;

  const BOSS_CENTER_XMIN = 92;
  const BOSS_CENTER_XMAX = 115;
  const BOSS_CENTER_YMIN = 3;
  const BOSS_CENTER_YMAX = 26;

  const GRAY_APPLE_TYPE = {
    id: 'gray',
    name: 'Серое яблоко',
    body: '#7c828d',
    highlight: '#b4bac6',
    glow: 'rgba(124, 130, 141, 0.25)',
  };

  const SPRITES = {
    sans: new Image(),
    gasterBlaster: new Image(),
    playerGasterBlaster: new Image(),
    weaponMawOfInfinity: new Image(),
    crowbar: new Image(),
    swoonFrame: new Image(),
    saveStar: new Image(),
    cosmicWorm: new Image(),
    cosmiliteBar: new Image(),
    dogHeadP1: new Image(),
    dogHeadP1GlowCyan: new Image(),
    dogHeadP1GlowPurple: new Image(),
    dogBodyP1: new Image(),
    dogBodyP1Glow: new Image(),
    dogTailP1: new Image(),
    dogTailP1GlowCyan: new Image(),
    dogTailP1GlowPurple: new Image(),
    dogHeadP2: new Image(),
    dogHeadP2GlowCyan: new Image(),
    dogHeadP2GlowPurple: new Image(),
    dogBodyP2: new Image(),
    dogBodyP2GlowCyan: new Image(),
    dogBodyP2GlowPurple: new Image(),
    dogTailP2: new Image(),
    dogTailP2GlowCyan: new Image(),
    dogTailP2GlowPurple: new Image(),
    minos: new Image(),
    minosKick: new Image(),
    minosCharge: new Image(),
    eyePhase1: new Image(),
    eyePhase2: new Image(),
    spazP1: new Image(),
    spazP2: new Image(),
    retP1: new Image(),
    retP2: new Image(),
    roaringKnight: new Image(),
    knightFront: new Image(),
    knightRoar: new Image(),
    knightSlash: new Image(),
    snail: new Image(),
    ptTitleCard: new Image(),
    ptPlayerSil: new Image(),
    ptBossSil: new Image(),
    floweyOverworld: new Image(),
    floweyEvil0: new Image(),
    floweyEvil1: new Image(),
    flowerGoodHeal: new Image(),
    flowerGoodSpeed: new Image(),
    flowerBadGrey: new Image(),
    pvzZombieSheet: new Image(),
    pvzConeSheet: new Image(),
    pvzBucketSheet: new Image(),
    pvzFootballSheet: new Image(),
    pvzLawnmower: new Image(),
    homelanderSheet: new Image(),
    captchaMotos: Array.from({ length: 10 }, () => new Image()),
    captchaDecoys: Array.from({ length: 12 }, () => new Image()),
  };
  SPRITES.sans.src = 'assets/sans.png';
  SPRITES.weaponMawOfInfinity.src = 'assets/weapon_maw_of_infinity.png';
  SPRITES.gasterBlaster.src = 'assets/gaster_blaster.png';
  SPRITES.playerGasterBlaster.src = 'assets/weapon_gaster_blaster.png';
  SPRITES.crowbar.src = 'assets/weapon_crowbar.png';
  SPRITES.swoonFrame.src = 'assets/swoon_frame.png';
  SPRITES.saveStar.src = 'assets/artifact_save_star.png';
  SPRITES.cosmicWorm.src = 'assets/cosmic_worm.png';
  SPRITES.cosmiliteBar.src = 'assets/cosmilite_bar.png';
  SPRITES.dogHeadP1.src = 'assets/dog_head_p1.png';
  SPRITES.dogHeadP1GlowCyan.src = 'assets/dog_head_p1_glow_cyan.png';
  SPRITES.dogHeadP1GlowPurple.src = 'assets/dog_head_p1_glow_purple.png';
  SPRITES.dogBodyP1.src = 'assets/dog_body_p1.png';
  SPRITES.dogBodyP1Glow.src = 'assets/dog_body_p1_glow.png';
  SPRITES.dogTailP1.src = 'assets/dog_tail_p1.png';
  SPRITES.dogTailP1GlowCyan.src = 'assets/dog_tail_p1_glow_cyan.png';
  SPRITES.dogTailP1GlowPurple.src = 'assets/dog_tail_p1_glow_purple.png';
  SPRITES.dogHeadP2.src = 'assets/dog_head_p2.png';
  SPRITES.dogHeadP2GlowCyan.src = 'assets/dog_head_p2_glow_cyan.png';
  SPRITES.dogHeadP2GlowPurple.src = 'assets/dog_head_p2_glow_purple.png';
  SPRITES.dogBodyP2.src = 'assets/dog_body_p2.png';
  SPRITES.dogBodyP2GlowCyan.src = 'assets/dog_body_p2_glow_cyan.png';
  SPRITES.dogBodyP2GlowPurple.src = 'assets/dog_body_p2_glow_purple.png';
  SPRITES.dogTailP2.src = 'assets/dog_tail_p2.png';
  SPRITES.dogTailP2GlowCyan.src = 'assets/dog_tail_p2_glow_cyan.png';
  SPRITES.dogTailP2GlowPurple.src = 'assets/dog_tail_p2_glow_purple.png';
  SPRITES.minos.src = 'assets/minos_prime.png';
  SPRITES.minosKick.src = 'assets/minos_kick.png';
  SPRITES.minosCharge.src = 'assets/minos_charge.png';
  SPRITES.eyePhase1.src = 'assets/eye_phase1.png';
  SPRITES.eyePhase2.src = 'assets/eye_phase2.png';
  SPRITES.spazP1.src = 'assets/spazmatism_p1.png';
  SPRITES.spazP2.src = 'assets/spazmatism_p2.png';
  SPRITES.retP1.src = 'assets/retinazer_p1.png';
  SPRITES.retP2.src = 'assets/retinazer_p2.png';
  SPRITES.roaringKnight.src = 'assets/roaring_knight.png';
  SPRITES.knightFront.src = 'assets/knight_front.png';
  SPRITES.knightRoar.src = 'assets/knight_roaring_sheet.png';
  SPRITES.knightSlash.src = 'assets/knight_slash_sheet.png';
  SPRITES.snail.src = 'assets/snail.png';
  SPRITES.ptTitleCard.src = 'assets/pt_titlecard.jpg';
  SPRITES.ptPlayerSil.src = 'assets/pt_player_sil.png';
  SPRITES.ptBossSil.src = 'assets/pt_boss_sil.png';
  SPRITES.floweyOverworld.src = 'assets/flowey_overworld.png';
  SPRITES.floweyEvil0.src = 'assets/flowey_evil_0.png';
  SPRITES.floweyEvil1.src = 'assets/flowey_evil_1.png';
  SPRITES.flowerGoodHeal.src = 'assets/flower_good_heal.png';
  SPRITES.flowerGoodSpeed.src = 'assets/flower_good_speed.png';
  SPRITES.flowerBadGrey.src = 'assets/flower_bad_grey.png';
  SPRITES.pvzZombieSheet.src = 'assets/pvz_zombie_sheet.png';
  SPRITES.pvzConeSheet.src = 'assets/pvz_cone_sheet.png';
  SPRITES.pvzBucketSheet.src = 'assets/pvz_bucket_sheet.png';
  SPRITES.pvzFootballSheet.src = 'assets/pvz_football_sheet.png';
  SPRITES.pvzLawnmower.src = 'assets/pvz_lawnmower.png';
  SPRITES.homelanderSheet.src = 'assets/homelander_atlas.png';
  SPRITES.captchaMotos.forEach((img, idx) => {
    img.src = `assets/captcha_moto_${idx}.png`;
  });
  SPRITES.captchaDecoys.forEach((img, idx) => {
    img.src = `assets/captcha_decoy_${idx}.png`;
  });

  const S = {
    settings: null,
    alchemy: null,
    profile: null,
    speedPotionUntil: 0,
    speedPotionSlotIdx: -1,
    regenPotionUntil: 0,
    chronoPotionUntil: 0,
    phantomPotionUntil: 0,
    greedPotionUntil: 0,
    fireResistUntil: 0,
    rewindTotemUntil: 0,
    floweySpeedUntil: 0,
    floweySpeedMult: 1,
    rewindAnchor: null,
    randomSpeedBoostUntil: 0,
    goldenHearts: 0,
    cosmiliteAegisActive: false,
    cosmiliteAuraTickAt: 0,
    riskPactActive: false,
    goldenShield: false,
    runStartedAt: 0,
    runMaxCombo: 1,
    runLoot: {},
    lastDamageSource: 'Стена арены',
    isPractice: false,
    runReactorsDefused: 0,
    runTookDamageInSans: false,
    bindingAction: null,
    worldDrops: [],
    lastPotionTimerSyncAt: 0,
    state: 'idle',
    chaosMode: false,
    cols: BASE_COLS,
    rows: BASE_ROWS,
    cellSize: BASE_CELL,
    tickMs: CLASSIC_TICK_MS,
    snake: [],
    prevSnake: [],
    dir: { x: 1, y: 0 },
    inputQueue: [],
    apples: [],
    score: 0,
    bestScore: Number(localStorage.getItem(STORAGE_BEST_KEY) || 0),
    lastTickTime: 0,
    touchStart: null,
    toastTimeout: null,
    particles: [],
    rings: [],
    speedTrail: [],
    shakeIntensity: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',
    boardPurpleMix: 0,
    hearts: MAX_HEARTS,
    hp: 100,
    invulnUntil: 0,
    healProgress: 0,
    healCombo: 1,
    healComboUntil: 0,
    lastThreatAt: 0,
    lastDodgeBoostAt: 0,
    minesweeper: null,
    timeStop: null,
    disaster: null,
    disasterBag: [],
    greenEvent: null,
    mcGoldenApple: null,
    hasPortalGun: false,
    portals: null,
    portalMomentum: 0,
    portalBoostUntil: 0,
    lastPortalPairKey: '',
    sansEvent: null,
    sansAttackBag: [],
    minosEvent: null,
    eyeEvent: null,
    twinsEvent: null,
    pvzEvent: null,
    jcEvent: null,
    homelanderEvent: null,
    blueBossBag: [],
    deathNote: null,
    shadowCloneEvent: null,
    sniperEvent: null,
    midasEvent: null,
    midasDeath: null,
    goldAttackBag: [],
    tetrisEvent: null,
    paintEvent: null,
    glitchEvent: null,
    wormEvent: null,
    captchaEvent: null,
    redAttackBag: [],
    mousePos: null,
    randomEffect: null,
    randomEffectBag: [],
    nextRandomEffectAt: 0,
    nextEffectScore: 5,
    currentRoom: 'main',
    mainDoorOpen: false,
    surviveDoorOpen: false,
    escapeDoorOpen: false,
    finalDoorOpen: false,
    finalSealed: false,
    surviveTimer: null,
    camX: CANVAS_W / 2,
    camY: CANVAS_H / 2,
    rainbowApple: null,
    redEntryBolt: null,
    redGauntlet: null,
    redGauntlet2: null,
    redGauntlet3: null,
    redGauntlet4: null,
    impactFrameUntil: 0,
    snakeBoss: null,
    bossBestScore: 99,
    burnDebuffUntil: 0,
    bossMinigame: null,
    minigameResumeFreezeUntil: 0,
    minigameBag: [],
    isPaused: false,
    totalPausedMs: 0,
    totalTimeStopFrozenMs: 0,
    pauseStartedAt: 0,
    godMode: false,
    adminUnlocked: false,
    devAdminAuthed: false,
    sandboxAdminUsed: false,
    adminIsSandbox: false,
    adminSpeedMult: 1,
    konamiPos: 0,
    cutscene: null,
    victoryCutscene: null,
  };

  bestScoreEl.textContent = String(S.bestScore);

  function loadSettings() {
    const defaultMobile = detectTouchPerfMode() ? 'dpad' : 'off';
    const defaults = {
      difficulty: 'normal',
      mobileControls: defaultMobile, // 'dpad' | 'swipe' | 'off'
      glowEffects: true,
      lowPerfMode: false,
      screenShake: true,
      soundEnabled: true,
      musicEnabled: true,
      sfxVolume: 0.85,
      zoom: 100,
      crtScanlines: true,
      theme: 'indigo',
      keybinds: { ...DEFAULT_KEYBINDS },
    };
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      const kb = { ...DEFAULT_KEYBINDS };
      if (parsed.keybinds && typeof parsed.keybinds === 'object') {
        Object.keys(DEFAULT_KEYBINDS).forEach((k) => {
          if (typeof parsed.keybinds[k] === 'string' && parsed.keybinds[k].length > 0) {
            kb[k] = parsed.keybinds[k];
          }
        });
      }
      const vol = Number(parsed.sfxVolume);
      const zm = Number(parsed.zoom);
      let mc = parsed.mobileControls;
      if (mc === 'on') mc = 'dpad';
      else if (mc === 'auto') mc = defaultMobile;
      else if (!['dpad', 'swipe', 'off'].includes(mc)) mc = defaultMobile;
      return {
        difficulty: DIFFICULTIES[parsed.difficulty] ? parsed.difficulty : 'normal',
        mobileControls: mc,
        glowEffects: parsed.glowEffects !== false,
        lowPerfMode: parsed.lowPerfMode === true,
        screenShake: parsed.screenShake !== false,
        soundEnabled: parsed.soundEnabled !== false,
        musicEnabled: parsed.musicEnabled !== false,
        sfxVolume: Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 0.85,
        zoom: Number.isFinite(zm) ? Math.max(70, Math.min(130, Math.round(zm / 5) * 5)) : 100,
        crtScanlines: parsed.crtScanlines !== false,
        theme: CONSOLE_THEMES.some((t) => t.id === parsed.theme) ? parsed.theme : 'indigo',
        keybinds: kb,
      };
    } catch {
      return defaults;
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(S.settings));
    } catch {
      // Игнорируем ошибку квоты/приватного режима
    }
  }

  function getDifficulty() {
    return DIFFICULTIES[S.settings.difficulty] || DIFFICULTIES.normal;
  }

  function detectTouchPerfMode() {
    try {
      return Boolean(
        (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
        window.innerWidth <= 920 ||
        navigator.maxTouchPoints > 0
      );
    } catch {
      return false;
    }
  }

  S.isTouchPerfMode = detectTouchPerfMode();

  function setShadow(blur, color) {
    if (!S.settings.glowEffects || S.isTouchPerfMode) {
      ctx.shadowBlur = 0;
      return;
    }
    ctx.shadowBlur = Math.min(blur, 18);
    if (color !== undefined) ctx.shadowColor = color;
  }

  function areApplesMuted() {
    return Boolean(S.greenEvent || S.minesweeper);
  }

  function getGameNow() {
    const base = S.isPaused ? S.pauseStartedAt : performance.now();
    return base - S.totalPausedMs;
  }

  function getWorldNow() {
    return getGameNow() - S.totalTimeStopFrozenMs;
  }

  function getBossNow() {
    return getWorldNow() + (S.snakeBoss ? S.snakeBoss.bossTimeBonusMs || 0 : 0);
  }

  function isSpeedPotionActive(now = getGameNow()) {
    return now < S.speedPotionUntil || now < S.randomSpeedBoostUntil;
  }

  function isFireResistActive(now = getGameNow()) {
    return now < S.fireResistUntil;
  }

  function isRewindTotemActive(now = getGameNow()) {
    return now < S.rewindTotemUntil;
  }

  function isRegenPotionActive(now = getGameNow()) {
    return now < S.regenPotionUntil;
  }

  function isChronoPotionActive(now = getGameNow()) {
    return now < S.chronoPotionUntil;
  }

  function isPhantomPotionActive(now = getGameNow()) {
    return now < S.phantomPotionUntil;
  }

  function isGreedPotionActive(now = getGameNow()) {
    return now < S.greedPotionUntil;
  }

  function isCosmiliteAegisActive() {
    return Boolean(S.cosmiliteAegisActive);
  }

  function getMaxHearts() {
    return S.profile && S.profile.permMaxHearts === 4 ? 4 : MAX_HEARTS;
  }

  function getMaxHp() {
    return getMaxHearts() === 4 ? 133 : 100;
  }

  function getDifficultyDropMult() {
    const d = S.settings ? S.settings.difficulty : 'normal';
    const base = d === 'hell' ? 1.6 : d === 'pain' ? 1.3 : d === 'hard' ? 1.15 : 1.0;
    return base * (isGreedPotionActive() ? 2.0 : 1.0);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function mixRgb(c1, c2, t) {
    const r = Math.round(lerp(c1[0], c2[0], t));
    const g = Math.round(lerp(c1[1], c2[1], t));
    const b = Math.round(lerp(c1[2], c2[2], t));
    return `rgb(${r}, ${g}, ${b})`;
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const lenSq = vx * vx + vy * vy;
    if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
    const t = clamp(((px - x1) * vx + (py - y1) * vy) / lenSq, 0, 1);
    return Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t));
  }

  S.settings = loadSettings();

  const C = {
    BASE_COLS, BASE_ROWS, BASE_CELL, CANVAS_W, CANVAS_H, CLASSIC_TICK_MS, CHAOS_TICK_MS, STORAGE_BEST_KEY, STORAGE_CHANGELOG_KEY, CHANGELOG_VERSION, CHANGELOG_ENTRIES, STORAGE_SETTINGS_KEY, STORAGE_ALCHEMY_KEY, STORAGE_PROFILE_KEY, STORAGE_ARTIFACTS_KEY, STORAGE_SAVE_KEY, DIFFICULTIES, APPLE_TYPES, GREEN_BOARD, PURPLE_BOARD, RED_BOARD, BLUE_BOARD, LIGHT_GRAY_BOARD, FROZEN_BOARD, canvas, ctx, INGREDIENTS, POTION_RECIPES, ARTIFACTS, SNAKE_SKINS, ACHIEVEMENT_RARITIES, ACHIEVEMENTS, PRACTICE_TARGETS, BESTIARY_ENTRIES, DEFAULT_KEYBINDS, CONSOLE_THEMES, STAGE_TIPS, MAX_HEARTS, BOSS_XMIN, BOSS_XMAX, BOSS_YMIN, BOSS_YMAX, ESCAPE_XMIN, ESCAPE_XMAX, ESCAPE_YMIN, ESCAPE_YMAX, FINAL_XMIN, FINAL_XMAX, FINAL_YMIN, FINAL_YMAX, BOSS_CENTER_XMIN, BOSS_CENTER_XMAX, BOSS_CENTER_YMIN, BOSS_CENTER_YMAX, GRAY_APPLE_TYPE, SPRITES,
  };
  const DOM = {
    gameWrapper, boardFrame, phaseBadge, potionHudBarEl, eventTimerBadge, heartsDisplay, scoreEl, bestScoreEl, overlayEl, overlayTitleEl, overlayStatsEl, overlayHintEl, finalScoreEl, finalBestEl, playBtn, loadSaveBtn, loadSaveMetaEl, soundBtn, pauseBtn, pauseOverlay, resumeBtn, pauseLoadSaveBtn, adminPanel, adminPanelTitleEl, adminCloseBtn, admGodBtn, hwAdminBtn, adminPinOverlayEl, adminPinDisplayEl, adminPinErrEl, adminPinCancelBtn, diffBadgeEl, settingsBtn, settingsOverlay, settingsCloseBtn, settingsDoneBtn, overlaySettingsBtn, overlayChangelogBtn, changelogOverlay, changelogBodyEl, changelogCloseBtn, changelogDoneBtn, overlayCraftBtn, craftReadyPillEl, craftOverlayEl, craftCloseBtn, craftIngredientsListEl, craftRecipesListEl, craftLoadoutSlotsEl, craftCauldronStatusEl, craftSlotsCounterEl, craftTabRecipesBtn, craftTabBagBtn, craftLeftRecipesView, craftLeftBagView, craftBagFullEl, craftFilterAvailBtn, craftPrevPageBtn, craftNextPageBtn, craftPageNumEl, craftIngHintEl, craftDetailNumEl, craftRecipeDetailEl, pauseSettingsBtn, difficultyGrid, difficultyDescEl, mobileModeGrid, toggleGlowEl, toggleShakeEl, toggleSoundEl, mobileControlsEl, mobileContextHintEl, mobileDashBtn, mobilePauseBtn, bossBarEl, bossAppleIconEl, bossScoreEl, bossBestScoreEl, bossHeartsDisplayEl, bossNameBadgeEl, bossPhaseBadgeEl, bossGoalPillEl, bossGoalLabelEl, bossGoalValEl, bossMeterWrapEl, bossMeterLabelEl, bossMeterFillEl, burnBadgeEl, mgOverlayEl, mgTitleEl, mgSubtitleEl, mgTimerEl, mgBodyEl, mgStatusEl, eventToastEl, eventToastDotEl, eventToastTitleEl, eventToastDescEl, healComboBadge, activeBuffsBarEl, stageBadgeEl, powerLedEl, handheldStatusEl, overlayBestiaryBtn, overlayProfileBtn, overlayPracticeBtn, overlayDiffBadgeBtn, bestiaryOverlayEl, bestiaryCloseBtn, bestiaryListEl, bestiaryDetailEl, profileOverlayEl, profileCloseBtn, skinsListEl, achievementsListEl, profileStatsEl, practiceOverlayEl, practiceCloseBtn, practiceGridEl, practiceProgressEl, itemsOverlayEl, itemsCloseBtn, itemsOpenCraftBtn, itemsOpenArtifactsBtn, artifactsOverlayEl, artifactsCloseBtn, artifactsEddiValEl, artifactsRipperBoxEl, artifactsSlotsEl, artifactsGridEl, artifactHudBarEl, pauseRestartBtn, pauseMenuBtn, runSummaryMetaEl, runSummaryKillerEl, finalTimeEl, finalComboEl, runLootLineEl, overlayMenuBtn, volumeSliderEl, volumeMinusBtn, volumePlusBtn, volumeValEl, zoomMinusBtn, zoomPlusBtn, zoomValEl, toggleCrtEl, toggleLowPerfEl, toggleMusicEl, keybindsGridEl, keybindsResetBtn, themeGridEl, eventHudBarEl, eventHudCatEl, eventHudNameEl, eventHudStatEl, tipStickerEl, tipStickerTitleEl, tipStickerBodyEl, tipStickerMetaEl, tipStickerCloseEl, overlayBestLineEl, overlayWinsLineEl, goldenShieldBadgeEl, riskPactBadgeEl, menuSnackBannerEl,
  };
  const U = {
    loadSettings, saveSettings, getDifficulty, setShadow, areApplesMuted, getGameNow, getWorldNow, getBossNow, isSpeedPotionActive, isRegenPotionActive, isChronoPotionActive, isPhantomPotionActive, isGreedPotionActive, isFireResistActive, isRewindTotemActive, isCosmiliteAegisActive, getMaxHearts, getMaxHp, getDifficultyDropMult, lerp, clamp, easeOutCubic, easeInOutCubic, mixRgb, distToSegment, pointToSegmentDist,
  };
  const Bake = (() => {
    const cache = new Map();

    function makeCanvas(w, h) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(w));
      c.height = Math.max(1, Math.ceil(h));
      const g = c.getContext('2d');
      return { canvas: c, ctx: g };
    }

    const MAX_CACHE = 240;

    function memo(key, builder) {
      if (cache.has(key)) return cache.get(key);
      if (cache.size >= MAX_CACHE) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey !== undefined) cache.delete(oldestKey);
      }
      const val = builder();
      cache.set(key, val);
      return val;
    }

    function getGlowDisc(color, radiusPx) {
      const r = Math.max(6, Math.round(radiusPx));
      return memo(`glow|${color}|${r}`, () => {
        const sz = r * 2 + 4;
        const cx = sz / 2;
        const { canvas: c, ctx: g } = makeCanvas(sz, sz);
        const grad = g.createRadialGradient(cx, cx, 0, cx, cx, r);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.36)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(cx, cx, r, 0, Math.PI * 2);
        g.fill();
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = color;
        g.fillRect(0, 0, sz, sz);
        return { canvas: c, cx, cy: cx };
      });
    }

    function getShakeVignette(w, h) {
      return memo(`vig|${w}|${h}`, () => {
        const { canvas: c, ctx: g } = makeCanvas(w, h);
        const vg = g.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.7);
        vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vg.addColorStop(1, 'rgba(255, 30, 50, 1)');
        g.fillStyle = vg;
        g.fillRect(0, 0, w, h);
        return c;
      });
    }

    function getAppleSprite(key, opts) {
      const r = Math.max(4, Math.round(opts.radius * 2) / 2);
      const wg = opts.withGlow ? 1 : 0;
      return memo(`apple|${key}|${r}|${wg}`, () => {
        const sz = Math.ceil(r * 4) + 6;
        const cx = sz / 2;
        const cy = sz / 2;
        const { canvas: c, ctx: g } = makeCanvas(sz, sz);

        if (opts.withGlow && opts.glow) {
          g.fillStyle = opts.glow;
          g.beginPath();
          g.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
          g.fill();
        }
        if (opts.shadow !== false) {
          g.fillStyle = 'rgba(0, 0, 0, 0.16)';
          g.beginPath();
          g.ellipse(cx, cy + r * 0.85, r * 0.75, r * 0.28, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = opts.body;
        g.beginPath();
        g.arc(cx, cy + (opts.bodyOffsetY ?? 1), r, 0, Math.PI * 2);
        g.fill();
        if (opts.stroke) {
          g.strokeStyle = opts.stroke;
          g.lineWidth = 1.3;
          g.stroke();
        }
        g.fillStyle = opts.highlight;
        g.beginPath();
        g.arc(cx - r * 0.3, cy - r * 0.25, r * 0.26, 0, Math.PI * 2);
        g.fill();

        if (opts.stem !== null) {
          g.strokeStyle = opts.stem || '#6d4c41';
          g.lineWidth = Math.max(1.5, r * 0.18);
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(cx, cy - r * 0.72);
          g.quadraticCurveTo(cx + 2, cy - r * 1.12, cx + 3, cy - r * 1.18);
          g.stroke();
        }
        g.fillStyle = opts.leaf || '#6bc43b';
        g.beginPath();
        g.ellipse(
          cx + r * (opts.leafDx ?? 0.34),
          cy - r * (opts.leafDy ?? 0.92),
          r * (opts.leafRx ?? 0.32),
          r * (opts.leafRy ?? 0.16),
          opts.leafRot ?? -0.45,
          0,
          Math.PI * 2
        );
        g.fill();
        return { canvas: c, cx, cy };
      });
    }

    function getRoadRollerSprite() {
      return memo('road_roller', () => {
        const w = 68;
        const h = 48;
        const cx = 34;
        const cy = 24;
        const { canvas: c, ctx: g } = makeCanvas(w, h);
        g.translate(cx, cy);

        g.fillStyle = 'rgba(0, 0, 0, 0.38)';
        g.beginPath();
        g.roundRect(-30, -19, 60, 38, 6);
        g.fill();

        const drumGrad = g.createLinearGradient(0, -18, 0, 18);
        drumGrad.addColorStop(0, '#5a6068');
        drumGrad.addColorStop(0.25, '#9ea6b0');
        drumGrad.addColorStop(0.5, '#c7ced6');
        drumGrad.addColorStop(0.75, '#7c838c');
        drumGrad.addColorStop(1, '#444950');

        [-18, 17].forEach((dx) => {
          g.fillStyle = drumGrad;
          g.beginPath();
          g.roundRect(dx - 8, -18, 16, 36, 3);
          g.fill();
          g.strokeStyle = '#23262b';
          g.lineWidth = 1.6;
          g.stroke();

          g.fillStyle = '#e5b942';
          g.fillRect(dx - 4, -20, 8, 4);
          g.fillRect(dx - 4, 16, 8, 4);
          g.strokeStyle = '#6e5211';
          g.lineWidth = 1;
          g.strokeRect(dx - 4, -20, 8, 4);
          g.strokeRect(dx - 4, 16, 8, 4);
        });

        const bodyGrad = g.createLinearGradient(0, -15, 0, 15);
        bodyGrad.addColorStop(0, '#f7d360');
        bodyGrad.addColorStop(0.5, '#e8bc43');
        bodyGrad.addColorStop(1, '#c49622');

        g.fillStyle = bodyGrad;
        g.beginPath();
        g.roundRect(4, -15, 22, 30, 3);
        g.fill();
        g.strokeStyle = '#5c430d';
        g.lineWidth = 1.5;
        g.stroke();

        g.fillStyle = '#d9ac36';
        g.fillRect(23, -14, 4, 28);
        g.strokeRect(23, -14, 4, 28);

        g.fillStyle = '#2c2f33';
        g.fillRect(11, -7, 8, 14);
        g.strokeStyle = '#9aa2ac';
        g.lineWidth = 1;
        for (let vy = -5; vy <= 5; vy += 2.5) {
          g.beginPath();
          g.moveTo(12, vy);
          g.lineTo(18, vy);
          g.stroke();
        }

        g.fillStyle = '#d4a632';
        g.fillRect(-10, -13, 15, 26);
        g.strokeStyle = '#5c430d';
        g.lineWidth = 1.4;
        g.strokeRect(-10, -13, 15, 26);

        g.fillStyle = '#1f2226';
        g.beginPath();
        g.roundRect(-6, -6, 8, 12, 2);
        g.fill();
        g.fillStyle = '#383c42';
        g.fillRect(-6, -5, 3, 10);
        g.strokeStyle = '#181a1d';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(2, -4);
        g.lineTo(2, 4);
        g.stroke();

        g.fillStyle = bodyGrad;
        g.beginPath();
        g.roundRect(-25, -15, 16, 30, 3);
        g.fill();
        g.strokeStyle = '#5c430d';
        g.lineWidth = 1.5;
        g.stroke();

        g.fillStyle = '#785a16';
        for (let vy = -11; vy <= 11; vy += 4) {
          g.fillRect(-16, vy - 1, 4, 2);
        }

        g.strokeStyle = '#d4dce6';
        g.lineWidth = 2.6;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(-21, -12);
        g.lineTo(-14, -12);
        g.lineTo(-14, 12);
        g.lineTo(-21, 12);
        g.stroke();
        g.strokeStyle = '#5c6470';
        g.lineWidth = 0.8;
        g.stroke();

        return { canvas: c, cx, cy };
      });
    }

    function getFireTileFrames(cellPx) {
      const sz = Math.max(12, Math.round(cellPx));
      return memo(`fire8|${sz}`, () => {
        const frames = [];
        const cx = sz / 2;
        const cy = sz / 2;
        for (let f = 0; f < 8; f++) {
          const { canvas: c, ctx: g } = makeCanvas(sz, sz);
          const fl = Math.abs(Math.sin((f / 8) * Math.PI * 2)) * (sz * 0.085);
          g.fillStyle = 'rgba(255, 59, 48, 0.75)';
          g.fillRect(0, 0, sz, sz);
          g.fillStyle = '#ff9500';
          g.beginPath();
          g.arc(cx, cy + 2 - fl, sz * 0.42, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#ffd60a';
          g.beginPath();
          g.arc(cx, cy + 3 - fl * 0.7, sz * 0.22, 0, Math.PI * 2);
          g.fill();
          frames.push(c);
        }
        return frames;
      });
    }

    function getMysteryOrbFrames(radiusPx) {
      const r = Math.max(8, Math.round(radiusPx));
      return memo(`morb16|${r}`, () => {
        const frames = [];
        const sz = r * 2 + 16;
        const cx = sz / 2;
        const cy = sz / 2;
        for (let f = 0; f < 16; f++) {
          const hue = f * 22.5;
          const { canvas: c, ctx: g } = makeCanvas(sz, sz);
          const halo = g.createRadialGradient(cx, cy, r * 0.5, cx, cy, r + 7);
          halo.addColorStop(0, `hsla(${hue}, 100%, 62%, 0.55)`);
          halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
          g.fillStyle = halo;
          g.beginPath();
          g.arc(cx, cy, r + 7, 0, Math.PI * 2);
          g.fill();

          const grad = g.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, r);
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.5, `hsl(${hue}, 95%, 56%)`);
          grad.addColorStop(1, `hsl(${(hue + 90) % 360}, 95%, 42%)`);
          g.fillStyle = grad;
          g.beginPath();
          g.arc(cx, cy, r, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#ffffff';
          g.lineWidth = 2;
          g.stroke();

          g.fillStyle = '#11131a';
          g.font = `bold ${Math.round(r * 1.35)}px "Chakra Petch", monospace`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('?', cx, cy + 1);
          frames.push(c);
        }
        return { frames, cx, cy };
      });
    }

    function getScorchedGridCanvas(colsCount, rowsCount, cellPx) {
      const sz = Math.max(8, Math.round(cellPx));
      return memo(`scorched|${colsCount}|${rowsCount}|${sz}`, () => {
        const w = colsCount * sz;
        const h = rowsCount * sz;
        const { canvas: c, ctx: g } = makeCanvas(w, h);
        g.fillStyle = 'rgba(90, 12, 20, 0.85)';
        g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(255, 45, 32, 0.48)';
        for (let gy = 0; gy < rowsCount; gy++) {
          for (let gx = 0; gx < colsCount; gx++) {
            g.fillRect(gx * sz + 1.5, gy * sz + 1.5, sz - 3, sz - 3);
          }
        }
        return c;
      });
    }

    function getReactorChassisSprite(cellPx) {
      const cs = Math.max(10, Math.round(cellPx));
      return memo(`reactor|${cs}`, () => {
        const bw = cs * 1.45;
        const sz = Math.ceil(bw + 10);
        const cx = sz / 2;
        const cy = sz / 2;
        const { canvas: c, ctx: g } = makeCanvas(sz, sz);
        g.fillStyle = '#252830';
        g.strokeStyle = '#68707d';
        g.lineWidth = 1.8;
        g.beginPath();
        g.roundRect(cx - bw / 2, cy - bw / 2, bw, bw, 5);
        g.fill();
        g.stroke();

        g.fillStyle = '#9aa2af';
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([bx, by]) => {
          g.beginPath();
          g.arc(cx + bx * (bw * 0.34), cy + by * (bw * 0.34), 2, 0, Math.PI * 2);
          g.fill();
        });

        const btnR = cs * 0.48;
        g.fillStyle = '#111317';
        g.beginPath();
        g.arc(cx, cy, btnR + 2, 0, Math.PI * 2);
        g.fill();
        return { canvas: c, cx, cy };
      });
    }

    function getBombSprite(cellPx, ratio = 0.32, bodyCol = '#1b1d24') {
      const cs = Math.max(10, Math.round(cellPx));
      const rKey = Math.round(ratio * 100);
      return memo(`bomb|${cs}|${rKey}|${bodyCol}`, () => {
        const rad = cs * ratio;
        const sz = Math.ceil(rad * 2.8) + 6;
        const cx = sz / 2;
        const cy = sz / 2;
        const { canvas: c, ctx: g } = makeCanvas(sz, sz);
        g.fillStyle = bodyCol;
        g.beginPath();
        g.arc(cx, cy + 1, rad, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255, 255, 255, 0.22)';
        g.beginPath();
        g.arc(cx - rad * 0.3, cy - rad * 0.25, Math.max(1.5, rad * 0.24), 0, Math.PI * 2);
        g.fill();
        return { canvas: c, cx, cy };
      });
    }

    function getWallChunkSprite(cellPx) {
      const cs = Math.max(10, Math.round(cellPx));
      return memo(`wallchunk|${cs}`, () => {
        const s = cs * 1.45;
        const pad = 8;
        const sz = Math.ceil(s + pad * 2);
        const cx = sz / 2;
        const cy = sz / 2;
        const { canvas: c, ctx: g } = makeCanvas(sz, sz);
        const halo = getGlowDisc('#ff1e8a', s * 0.72);
        g.globalAlpha = 0.55;
        g.drawImage(halo.canvas, cx - halo.cx, cy - halo.cy);
        g.globalAlpha = 1;
        g.fillStyle = '#1b3e91';
        g.strokeStyle = '#ff4dff';
        g.lineWidth = 2.5;
        g.fillRect(cx - s / 2, cy - s / 2, s, s);
        g.strokeRect(cx - s / 2, cy - s / 2, s, s);
        g.strokeStyle = '#4cc9ff';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(cx - s * 0.3, cy - s * 0.3);
        g.lineTo(cx + s * 0.25, cy + s * 0.3);
        g.stroke();
        return { canvas: c, cx, cy };
      });
    }

    return {
      getGlowDisc,
      getShakeVignette,
      getAppleSprite,
      getRoadRollerSprite,
      getFireTileFrames,
      getMysteryOrbFrames,
      getScorchedGridCanvas,
      getReactorChassisSprite,
      getBombSprite,
      getWallChunkSprite,
    };
  })();

  window.SnakeApp = { C, DOM, S, U, Fn: {}, Bake };
})();

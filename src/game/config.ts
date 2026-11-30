// ============================================================================
// MODULE: CONFIG — SHAMABOND 7000x7000 Metropolis, Expansion, Plots & Heroes
// ============================================================================

export type HeroClassId = 'tank' | 'shooter' | 'speedster' | 'control';

export interface HeroClassDef {
  id: HeroClassId;
  nameBg: string;
  roleSummaryBg: string;
  accent: string;
  powerIndex: number;
}

export interface HeroDef {
  id: string;
  nameBg: string;
  classId: HeroClassId;
  playable: boolean;
  comingInStep2?: boolean;
  unlockTrophies: number;
  unlockHouseStage: number;
  weaponNameBg: string;
  superNameBg: string;
  descriptionBg: string;
  maxHp: number;
  speed: number;
  range: number;
  damage: number;
  reloadTime: number;
  projectileSpeed: number;
  projectileColor: string;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    skin: string;
    shoes: string;
  };
}

export interface ResourceBag {
  coins: number;
  wood: number;      // Дъски
  bricks: number;    // Тухли
  metal: number;     // Метал
  chips: number;     // Неонови чипове
  food: number;      // Улична храна (възстановява Глад)
  barter: number;    // Бартер предмети
}

export type BuildingId =
  | 'fire_station'
  | 'police_station'
  | 'bank'
  | 'neon_tower'
  | 'courier_center'
  | 'market'
  | 'orders_board'
  | 'portal'
  | 'house'
  | 'night_merchant'
  | 'metro_center'
  | 'metro_neon_hills'
  | 'metro_airport'
  | 'op_hq';

export interface BuildingDef {
  id: BuildingId;
  nameBg: string;
  shortNameBg: string;
  descriptionBg: string;
  x: number;
  y: number;
  w: number;
  h: number;
  facadeH: number;
  interactX: number;
  interactY: number;
  roofColor: string;
  wallColor: string;
  accentColor: string;
  nightOnly?: boolean;
  minTier?: 1 | 2 | 3;
  spriteKey: string;
}

export interface GraffitiWallDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  labelBg: string;
}

export interface DistrictDef {
  id: string;
  nameBg: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  minTier: 1 | 2 | 3;
}

export interface OperationDef {
  id: 'op_1_factory' | 'op_2_convoy' | 'op_3_dock' | 'op_4_highway' | 'op_5_bunker';
  number: number;
  titleBg: string;
  subtitleBg: string;
  minTier: 1 | 2 | 3;
  phasesBg: string[];
  reward: Partial<ResourceBag>;
  startX: number;
  startY: number;
  coopAiAllies?: boolean;
}

export interface VillagerDef {
  id: 'chef' | 'builder' | 'alchemist' | 'collector';
  nameBg: string;
  roleBg: string;
  accent: string;
  trades: Array<{
    id: string;
    labelBg: string;
    cost: Partial<ResourceBag>;
    reward: Partial<ResourceBag>;
    effect?: 'heal' | 'hunger' | 'speed_boost';
  }>;
}

export interface EmergencyOrderDef {
  id: string;
  titleBg: string;
  descBg: string;
  cost: Partial<ResourceBag>;
  reward: Partial<ResourceBag>;
}

// Offset from original 2400x1800 plaza center (1200, 940) to new 7000x7000 center (3500, 3500)
const OX = 2300;
const OY = 2560;

export const CONFIG = {
  APP_VERSION: '1.2',
  STORAGE_KEY: 'shamabond_save_v1',

  // Full Expandable Metropolis Bounds: 7000 x 7000 px
  // Base Tier 1 Zone (<= 10 players): [1000..6000] x [1000..6000] = 5000 x 5000 px
  // Tier 2 (11–20 players): Unlocks North (y: 0..1000) & East (x: 6000..7000) — Неонови Хълмове
  // Tier 3 (21+ players): Unlocks West (x: 0..1000) & South (y: 6000..7000) — Старото Летище и Бункерът
  WORLD_W: 7000,
  WORLD_H: 7000,
  BASE_MIN: 1000,
  BASE_MAX: 6000,

  PLAZA_OFFSET_X: OX,
  PLAZA_OFFSET_Y: OY,
  FOUNTAIN_X: 1200 + OX, // 3500
  FOUNTAIN_Y: 940 + OY,  // 3500
  FOUNTAIN_RADIUS: 112,

  // 7 min Day (420s) + 7 min Neon Night (420s) = 14 min (840s) full cycle
  DAY_DURATION: 420,
  NIGHT_DURATION: 420,
  FULL_DAY_CYCLE: 840,
  NIGHT_REWARD_MULTIPLIER: 1.5,

  // Dynamic city events every 4 minutes (240s)
  CITY_EVENT_INTERVAL: 240,
  NEON_BLACKOUT_DURATION: 60,
  BANK_HEIST_DURATION: 65,

  // Hunger & Death mechanics (City only; disabled in Battle Arena)
  HUNGER_DRAIN_PER_SEC: 100 / 480,
  STARVATION_HP_RATIO_PER_CYCLE: 0.20,
  CITY_RESPAWN_SECONDS: 5,
  CITY_DEATH_LOSS_RATIO: 0.30,

  // Combat & movement feel
  SUPER_HITS_REQUIRED: 5,
  SPRINT_MULTIPLIER: 1.38,
  HOVERBOARD_MULTIPLIER: 1.72,
  OUTLINE_WIDTH: 1.5,
  HERO_VIEWPORT_HEIGHT_RATIO: 1 / 9,

  // Combat Arena Base Sizes
  ARENA_SIZE: 1900,
  CLAN_ARENA_W: 3200,
  CLAN_ARENA_H: 1800,
  ARENA_TOTAL_COMBATANTS: 16,

  // Population presets for solo testing
  POPULATION_PRESETS: [8, 15, 25] as const,

  DISTRICTS: [
    // 5 Base Districts inside 5000 x 5000 core
    {
      id: 'plaza',
      nameBg: 'Централен Площад',
      x: 2560,
      y: 2680,
      w: 1880,
      h: 1640,
      color: '#4c5666',
      minTier: 1,
    },
    {
      id: 'residential',
      nameBg: 'Жилищен квартал',
      x: 4520,
      y: 2350,
      w: 1400,
      h: 2450,
      color: '#34413c',
      minTier: 1,
    },
    {
      id: 'industrial',
      nameBg: 'Индустриална зона',
      x: 1120,
      y: 2500,
      w: 1360,
      h: 1960,
      color: '#3f3d42',
      minTier: 1,
    },
    {
      id: 'financial',
      nameBg: 'Финансов квартал',
      x: 1600,
      y: 1140,
      w: 3800,
      h: 1200,
      color: '#2e3847',
      minTier: 1,
    },
    {
      id: 'docks',
      nameBg: 'Южен Док и Пазар',
      x: 1600,
      y: 4620,
      w: 2800,
      h: 1260,
      color: '#2b3b44',
      minTier: 1,
    },
    // Tier 2 Sector (11–20 players)
    {
      id: 'neon_hills_n',
      nameBg: 'Сектор: Неонови Хълмове (Север)',
      x: 1000,
      y: 0,
      w: 6000,
      h: 1000,
      color: '#1e322a',
      minTier: 2,
    },
    {
      id: 'neon_hills_e',
      nameBg: 'Сектор: Неонови Хълмове (Изток)',
      x: 6000,
      y: 1000,
      w: 1000,
      h: 5000,
      color: '#1f332c',
      minTier: 2,
    },
    // Tier 3 Sector (21+ players)
    {
      id: 'airport_w',
      nameBg: 'Старото Летище (Писта)',
      x: 0,
      y: 0,
      w: 1000,
      h: 7000,
      color: '#2d2b35',
      minTier: 3,
    },
    {
      id: 'bunker_s',
      nameBg: 'Сектор: Подземният Бункер',
      x: 1000,
      y: 6000,
      w: 6000,
      h: 1000,
      color: '#312b29',
      minTier: 3,
    },
  ] as DistrictDef[],

  // 3 Base Operations + Operation 4 (Tier 2) + Operation 5 (Tier 3 Co-op)
  OPERATIONS: [
    {
      id: 'op_1_factory',
      number: 1,
      titleBg: 'Операция 1: Заводски Пожар',
      subtitleBg: 'Индустриална зона · Базова операция',
      minTier: 1,
      phasesBg: ['Потуши пожара в цеха', 'Обезвреди саботьорите', 'Евакуирай контейнера'],
      reward: { wood: 10, bricks: 9, coins: 120 },
      startX: 1850,
      startY: 3480,
    },
    {
      id: 'op_2_convoy',
      number: 2,
      titleBg: 'Операция 2: Конвой на Банката',
      subtitleBg: 'Финансов квартал · Базова операция',
      minTier: 1,
      phasesBg: ['Пресечи пътя на бандитите', 'Защити инкасо колата', 'Прибери пратката'],
      reward: { metal: 9, coins: 165 },
      startX: 3500,
      startY: 1820,
    },
    {
      id: 'op_3_dock',
      number: 3,
      titleBg: 'Операция 3: Контрабандно Пристанище',
      subtitleBg: 'Южен Док · Базова операция',
      minTier: 1,
      phasesBg: ['Провери доковете', 'Спри охранителните дронове', 'Конфискувай чиповете'],
      reward: { chips: 7, coins: 150 },
      startX: 3000,
      startY: 5180,
    },
    {
      id: 'op_4_highway',
      number: 4,
      titleBg: 'Операция 4: Блокада на Магистралата',
      subtitleBg: 'Сектор Неонови Хълмове (11+ играчи) · 3 фази',
      minTier: 2,
      phasesBg: [
        'Фаза 1: Посрещни бронирания камион на магистралата',
        'Фаза 2: Защитавай камиона от 2 вълни бандити по пътя',
        'Фаза 3: Разтовари ресурсите в базата за голям бонус',
      ],
      reward: { metal: 14, wood: 16, coins: 240 },
      startX: 3500,
      startY: 520,
    },
    {
      id: 'op_5_bunker',
      number: 5,
      titleBg: 'Операция 5: Щурм на Бункера',
      subtitleBg: 'Старото Летище и Бункерът (21+ играчи) · Кооперативна с AI герои',
      minTier: 3,
      phasesBg: [
        'Фаза 1: Пробий външната охрана на пистата със съюзни AI герои',
        'Фаза 2: Активирай 2 синхронни ключалки пред входа на Бункера',
        'Фаза 3: Победи Мега-Дрона Пазител за огромен дял Чипове и Тухли',
      ],
      reward: { chips: 16, bricks: 18, coins: 380 },
      startX: 540,
      startY: 5400,
      coopAiAllies: true,
    },
  ] as OperationDef[],

  CLASSES: {
    tank: {
      id: 'tank',
      nameBg: 'Танк',
      roleSummaryBg: 'Много живот · къс обсег',
      accent: '#22c55e',
      powerIndex: 100,
    },
    shooter: {
      id: 'shooter',
      nameBg: 'Стрелец',
      roleSummaryBg: 'Дълъг обсег · висока точност',
      accent: '#f97316',
      powerIndex: 100,
    },
    speedster: {
      id: 'speedster',
      nameBg: 'Бързак',
      roleSummaryBg: 'Висока скорост · бързо презареждане',
      accent: '#ef4444',
      powerIndex: 100,
    },
    control: {
      id: 'control',
      nameBg: 'Контрол',
      roleSummaryBg: 'Забавяне · площни удари',
      accent: '#38bdf8',
      powerIndex: 100,
    },
  } as Record<HeroClassId, HeroClassDef>,

  // 5 Fully Playable Original Streetwear Archetypes + 25 Locked Step-2 Catalog Cards
  HEROES: [
    {
      id: 'bubble_cube',
      nameBg: 'Бабъл Куб',
      classId: 'control',
      playable: true,
      unlockTrophies: 0,
      unlockHouseStage: 0,
      weaponNameBg: 'Мехурен Бластер',
      superNameBg: 'Гигантски сапунен взрив',
      descriptionBg:
        'Квадратно жълто поресто тяло със сини очи, очила за гмуркане, бяла риза с червена вратовръзка, дънков елек и червени скейт кецове.',
      maxHp: 460,
      speed: 225,
      range: 340,
      damage: 44,
      reloadTime: 0.42,
      projectileSpeed: 540,
      projectileColor: '#38bdf8',
      palette: {
        primary: '#facc15',
        secondary: '#2563eb',
        accent: '#ef4444',
        skin: '#fde047',
        shoes: '#dc2626',
      },
    },
    {
      id: 'kaio_sai',
      nameBg: 'Кайо Сай',
      classId: 'shooter',
      playable: true,
      unlockTrophies: 20,
      unlockHouseStage: 0,
      weaponNameBg: 'Ки Бластер',
      superNameBg: 'Соларен Лъч',
      descriptionBg:
        'Атлетичен войн с остра стърчаща черна коса, оранжево техуеър яке без ръкави, сини накитници и черни джогъри.',
      maxHp: 390,
      speed: 235,
      range: 430,
      damage: 56,
      reloadTime: 0.46,
      projectileSpeed: 700,
      projectileColor: '#fb923c',
      palette: {
        primary: '#f97316',
        secondary: '#1d4ed8',
        accent: '#facc15',
        skin: '#f1c29b',
        shoes: '#1e293b',
      },
    },
    {
      id: 'web_street',
      nameBg: 'Уеб Стрийт',
      classId: 'speedster',
      playable: true,
      unlockTrophies: 45,
      unlockHouseStage: 2,
      weaponNameBg: 'Копринен Стрелец',
      superNameBg: 'Копринен Капан',
      descriptionBg:
        'Гъвкав паркур боец с червено-черна геометрична маска с бели LED лещи, отворено черно-червено худи и баскетболни кецове.',
      maxHp: 410,
      speed: 270,
      range: 325,
      damage: 36,
      reloadTime: 0.27,
      projectileSpeed: 650,
      projectileColor: '#e2e8f0',
      palette: {
        primary: '#dc2626',
        secondary: '#18181b',
        accent: '#ffffff',
        skin: '#dc2626',
        shoes: '#f8fafc',
      },
    },
    {
      id: 'dark_knight_x',
      nameBg: 'Тъмния Рицар-X',
      classId: 'control',
      playable: true,
      unlockTrophies: 80,
      unlockHouseStage: 4,
      weaponNameBg: 'Сенчести Крила',
      superNameBg: 'Димна Завеса и Рояк Остриета',
      descriptionBg:
        'Масивен нощен боец с тактически шлем с остри уши и открита челюст, тъмносиво дълго палто и черни карго панталони.',
      maxHp: 495,
      speed: 222,
      range: 350,
      damage: 42,
      reloadTime: 0.44,
      projectileSpeed: 590,
      projectileColor: '#94a3b8',
      palette: {
        primary: '#334155',
        secondary: '#0f172a',
        accent: '#facc15',
        skin: '#e2bfa3',
        shoes: '#090d16',
      },
    },
    {
      id: 'grog_ogre',
      nameBg: 'Грог Огър',
      classId: 'tank',
      playable: true,
      unlockTrophies: 120,
      unlockHouseStage: 6,
      weaponNameBg: 'Блатно Оръдие',
      superNameBg: 'Земен Трус',
      descriptionBg:
        'Едър зелен огър с широка челюст и къси тръбовидни уши, голямо кафяво кожено стрийт яке, карго шорти и кубинки.',
      maxHp: 620,
      speed: 205,
      range: 255,
      damage: 66,
      reloadTime: 0.56,
      projectileSpeed: 490,
      projectileColor: '#84cc16',
      palette: {
        primary: '#65a30d',
        secondary: '#78350f',
        accent: '#a3e635',
        skin: '#7cb342',
        shoes: '#292524',
      },
    },
    // --- Heroes #6 to #30: Fully Playable Streetwear Roster ---
    ...([
      [
        'mixer_mouse', 'Миксър Маус', 'shooter', 'Тоун Бластер', 'Звукова Ремикс Вълна',
        'Уличен диджей-мишок с огромни неонови слушалки, черно худи с графити щампа и бели хай-топ кецове.',
        15, 1, '#38bdf8', ['#1e293b', '#facc15', '#38bdf8', '#f5d0c5', '#f8fafc'],
      ],
      [
        'volty', 'Волти', 'speedster', 'Електро Оръдие', 'Светкавичен Тласък',
        'Електрически паркур бегач със светещо жълто яке, черни мълнии по качулката и гумени изолационни маратонки.',
        35, 2, '#facc15', ['#eab308', '#18181b', '#38bdf8', '#fde047', '#0f172a'],
      ],
      [
        'marco_flame', 'Марко Флейм', 'control', 'Огнен Цвят', 'Пламтящ Кръг',
        'Пиро-стрийтуеър майстор с червено-оранжево яке-бомбър, огнени очила и подсилени работни боти.',
        60, 3, '#f97316', ['#ea580c', '#1c1917', '#fde047', '#f1c29b', '#292524'],
      ],
      [
        'kitty_punk', 'Кити Пънк', 'shooter', 'Пулс Лазер', 'Неонов Котешки Залп',
        'Пънк-котка с кожено яке с шипове, розова коса под шапка с котешки уши и платформени боти.',
        90, 4, '#ec4899', ['#db2777', '#18181b', '#a3ff12', '#f8fafc', '#0f172a'],
      ],
      [
        'naro_shinobi', 'Наро Шиноби', 'speedster', 'Вихрова Сфера', 'Троен Сенчест Клон',
        'Модерен уличен шиноби с оранжево-черно тактическо худи, челна лента с метална плочка и нинджа кецове.',
        110, 5, '#fb923c', ['#f97316', '#0f172a', '#38bdf8', '#f1c29b', '#1e293b'],
      ],
      [
        'bunny_bucks', 'Бъни Бъкс', 'shooter', 'Ракетна Пушка', 'Морковен Ракетен Бараж',
        'Хип-хоп заек с дълги уши, сребрист пуфер елек, златна верига и баскетболни кецове.',
        140, 6, '#f59e0b', ['#94a3b8', '#f97316', '#facc15', '#e2e8f0', '#ea580c'],
      ],
      [
        'blue_dash', 'Блу Даш', 'speedster', 'Турбо Диск', 'Свръхзвуков Спринт',
        'Светкавично син спринтьор с аеродинамични очила, кобалтово ветроустойчиво яке и червени бегачески маратонки.',
        175, 7, '#3b82f6', ['#2563eb', '#0f172a', '#ef4444', '#60a5fa', '#dc2626'],
      ],
      [
        'jax_and_mini', 'Джакс и Мини', 'control', 'Взривен Снаряд', 'Синхронен Мега-Взрив',
        'Градски тандем — едър стрийт инженер и малък дрон-партньор в жълто-черни работни гащеризони.',
        210, 8, '#facc15', ['#ca8a04', '#1f2937', '#f97316', '#e2bfa3', '#111827'],
      ],
      [
        'mecho_honey', 'Мечо Хани', 'tank', 'Кехлибарен Бластер', 'Лепкав Меден Трус',
        'Здрав градски мечок с червен суитшърт без ръкави, златна раница-кошер и тежки туристически боти.',
        250, 9, '#f59e0b', ['#dc2626', '#d97706', '#fde047', '#f59e0b', '#451a03'],
      ],
      [
        'frostia', 'Фростия', 'control', 'Леден Кристал', 'Арктическа Виелица',
        'Крио-скейтърка с ледено синьо пухено палто, бели кристални очила и сребристи зимни ботуши.',
        290, 10, '#67e8f9', ['#06b6d4', '#e2e8f0', '#bae6fd', '#f1f5f9', '#334155'],
      ],
      [
        'donut_dave', 'Донът Дейв', 'tank', 'Глазурен Бластер', 'Захарна Ударна Вълна',
        'Добродушен великан с бяла стрийт тениска, карирана риза и широки сини дънки.',
        330, 10, '#f472b6', ['#f472b6', '#2563eb', '#fde047', '#fde047', '#1e293b'],
      ],
      [
        'prof_rift', 'Професор Рифт', 'shooter', 'Пространствен Портал', 'Разлом на Измеренията',
        'Луд гений с разрошена синя коса, бяла престилка върху черно стрийт худи и портален бластер.',
        820, 16, '#a3ff12', ['#f1f5f9', '#0f766e', '#a3ff12', '#e2e8f0', '#1e293b'],
      ],
      [
        'sky_pup', 'Скай Пъп', 'shooter', 'Призмен Бластер', 'Въздушен Прожектор',
        'Авиатор-герой с розови пилотски очила, джет-раница с крила и бели спортни кецове.',
        890, 16, '#f472b6', ['#ec4899', '#e2e8f0', '#38bdf8', '#e5c199', '#f8fafc'],
      ],
      [
        'assassin_enzo', 'Асасин Енцо', 'speedster', 'Скрито Острие', 'Фантомен Удар от Сянка',
        'Паркур асасин с бяло-червено палто с остра качулка, тактически колан и безшумни боти.',
        960, 17, '#e2e8f0', ['#f8fafc', '#991b1b', '#facc15', '#e2bfa3', '#1c1917'],
      ],
      [
        'lara_raid', 'Лара Рейд', 'shooter', 'Двойни Пистолети', 'Акробатичен Кръстосан Огън',
        'Изследователка с тюркоазен спортен потник, тактически карго панталони, двоен кобур и туристически боти.',
        1040, 18, '#fbbf24', ['#0d9488', '#44403c', '#f59e0b', '#f1c29b', '#292524'],
      ],
      [
        'vector_pride', 'Вектор Прайд', 'shooter', 'Галактически Залп', 'Орбитална Фотонова Буря',
        'Космически командир в бяло-зелена скафандър-куртка с лилав визьор и реактивни боти.',
        1180, 19, '#a3ff12', ['#f8fafc', '#16a34a', '#a855f7', '#e2bfa3', '#4c1d95'],
      ],
      [
        'kailana_wave', 'Кайлана Вейв', 'control', 'Океанска Вълна', 'Приливна Цунами Стена',
        'Морска сърф-защитничка с коралов стрийт топ, плетен колан, океански медальон и аква-маратонки.',
        1350, 20, '#22d3ee', ['#0891b2', '#f97316', '#22d3ee', '#d4a373', '#0e7490'],
      ],
    ] as Array<[string, string, HeroClassId, string, string, string, number, number, string, [string, string, string, string, string]]>).map(
      ([
        id,
        nameBg,
        classId,
        weaponNameBg,
        superNameBg,
        descriptionBg,
        unlockTrophies,
        unlockHouseStage,
        projectileColor,
        [primary, secondary, accent, skin, shoes],
      ], idx): HeroDef => {
        // Balanced class stats (equal powerIndex = 100 across all 30 heroes, zero house combat advantage)
        const baseByClass: Record<HeroClassId, { hp: number; spd: number; rng: number; dmg: number; rel: number; pSpd: number }> = {
          tank: { hp: 610, spd: 206, rng: 260, dmg: 64, rel: 0.54, pSpd: 500 },
          shooter: { hp: 395, spd: 234, rng: 430, dmg: 55, rel: 0.45, pSpd: 700 },
          speedster: { hp: 412, spd: 268, rng: 325, dmg: 36, rel: 0.27, pSpd: 650 },
          control: { hp: 472, spd: 224, rng: 350, dmg: 43, rel: 0.43, pSpd: 565 },
        };
        const st = baseByClass[classId];
        const nudge = (idx % 3) - 1; // subtle ±2% flavor variance while maintaining equal powerIndex
        return {
          id,
          nameBg,
          classId,
          playable: true,
          unlockTrophies,
          unlockHouseStage,
          weaponNameBg,
          superNameBg,
          descriptionBg,
          maxHp: st.hp + nudge * 10,
          speed: st.spd - nudge * 3,
          range: st.rng + nudge * 8,
          damage: st.dmg + nudge * 2,
          reloadTime: Number((st.rel + nudge * 0.01).toFixed(2)),
          projectileSpeed: st.pSpd,
          projectileColor,
          palette: { primary, secondary, accent, skin, shoes },
        };
      }
    ),
  ] as HeroDef[],

  // Interactive City Buildings anchored around Central Square (3500, 3500) + Expansion Metro Stations
  BUILDINGS: [
    {
      id: 'fire_station',
      nameBg: 'Пожарна станция',
      shortNameBg: 'Пожарна',
      descriptionBg: 'Гаси пожари и разбивай горящи греди за Дъски и Тухли.',
      x: 420 + OX,
      y: 470 + OY,
      w: 230,
      h: 130,
      facadeH: 85,
      interactX: 535 + OX,
      interactY: 635 + OY,
      roofColor: '#7f1d1d',
      wallColor: '#991b1b',
      accentColor: '#f59e0b',
      spriteKey: 'bld_fire',
    },
    {
      id: 'police_station',
      nameBg: 'Полицейски участък',
      shortNameBg: 'Полиция',
      descriptionBg: 'Преследвай улични крадци през препятствия за Метал и Монети.',
      x: 860 + OX,
      y: 440 + OY,
      w: 240,
      h: 135,
      facadeH: 92,
      interactX: 980 + OX,
      interactY: 610 + OY,
      roofColor: '#1e3a5f',
      wallColor: '#25436b',
      accentColor: '#38bdf8',
      spriteKey: 'bld_police',
    },
    {
      id: 'bank',
      nameBg: 'Централна банка',
      shortNameBg: 'Централна банка',
      descriptionBg: 'Финансовият трезор на SHAMABOND — прегледай наличностите и стартирай Операция 2: Конвой на Банката.',
      x: 3110,
      y: 1700,
      w: 240,
      h: 150,
      facadeH: 96,
      interactX: 3230,
      interactY: 1888,
      roofColor: '#273142',
      wallColor: '#334155',
      accentColor: '#34d399',
      minTier: 1,
      spriteKey: 'bld_bank',
    },
    {
      id: 'neon_tower',
      nameBg: 'Кула за неонова поддръжка',
      shortNameBg: 'Неонова кула',
      descriptionBg: 'Поправяй повредени билбордове под атака на дронове за Неонови чипове.',
      x: 1340 + OX,
      y: 430 + OY,
      w: 210,
      h: 140,
      facadeH: 130,
      interactX: 1445 + OX,
      interactY: 605 + OY,
      roofColor: '#1c2530',
      wallColor: '#283444',
      accentColor: '#4ade80',
      spriteKey: 'bld_neon_tower',
    },
    {
      id: 'courier_center',
      nameBg: 'Куриерски център',
      shortNameBg: 'Куриер',
      descriptionBg: 'Доставяй крехки пратки през трафика за Монети, Храна и Бартер.',
      x: 1740 + OX,
      y: 470 + OY,
      w: 230,
      h: 130,
      facadeH: 80,
      interactX: 1855 + OX,
      interactY: 635 + OY,
      roofColor: '#78350f',
      wallColor: '#92400e',
      accentColor: '#fbbf24',
      spriteKey: 'bld_courier',
    },
    {
      id: 'market',
      nameBg: 'Градски Пазар',
      shortNameBg: 'Пазар',
      descriptionBg: '4 вилиджъри: Готвач (храна), Строител (материали), Алхимик и Колекционер.',
      x: 420 + OX,
      y: 1255 + OY,
      w: 270,
      h: 120,
      facadeH: 64,
      interactX: 555 + OX,
      interactY: 1068 + OY,
      roofColor: '#3f6212',
      wallColor: '#475569',
      accentColor: '#a3e635',
      spriteKey: 'bld_market',
    },
    {
      id: 'orders_board',
      nameBg: 'Табло за Спешни поръчки',
      shortNameBg: 'Поръчки',
      descriptionBg: 'Изпълнявай спешни доставки на ресурси за бонус Монети и Чипове.',
      x: 840 + OX,
      y: 1275 + OY,
      w: 165,
      h: 95,
      facadeH: 52,
      interactX: 922 + OX,
      interactY: 1180 + OY,
      roofColor: '#334155',
      wallColor: '#475569',
      accentColor: '#facc15',
      spriteKey: 'bld_orders',
    },
    {
      id: 'portal',
      nameBg: 'Боен Портал (Бойно Лоби)',
      shortNameBg: 'Боен Портал',
      descriptionBg: 'Отвори Бойното Лоби: Battle Royale Соло/Дуо, 3v3 Арена и 12v12 Кланова Война!',
      x: 1105 + OX,
      y: 1265 + OY,
      w: 190,
      h: 115,
      facadeH: 74,
      interactX: 1200 + OX,
      interactY: 1160 + OY,
      roofColor: '#1e1b4b',
      wallColor: '#312e81',
      accentColor: '#22d3ee',
      spriteKey: 'bld_portal',
    },
    {
      id: 'op_hq',
      nameBg: 'Щаб за Големи Операции',
      shortNameBg: 'Операции',
      descriptionBg: 'Стартирай 3-те базови операции, Операция 4 (Неонови Хълмове) и кооперативната Операция 5 (Бункерът).',
      x: 1580 + OX,
      y: 1255 + OY,
      w: 240,
      h: 118,
      facadeH: 78,
      interactX: 1700 + OX,
      interactY: 1102 + OY,
      roofColor: '#1e293b',
      wallColor: '#334155',
      accentColor: '#f97316',
      spriteKey: 'bld_ops',
    },
    {
      id: 'house',
      nameBg: 'Твоята Къща (Парцел #1)',
      shortNameBg: 'Парцел #1 · Твоята Къща',
      descriptionBg: '20-етапен ремонт, интериор, Сейф, CCTV камера, Кухня, Легло и Телепорт.',
      x: 4580,
      y: 3420,
      w: 300,
      h: 155,
      facadeH: 76,
      interactX: 4730,
      interactY: 3612,
      roofColor: '#4b5563',
      wallColor: '#64748b',
      accentColor: '#4ade80',
      spriteKey: 'bld_house',
    },
    {
      id: 'night_merchant',
      nameBg: 'Таен Нощен Търговец',
      shortNameBg: 'Нощен търговец',
      descriptionBg: 'Появява се само през Неоновата нощ в тъмната уличка зад площада.',
      x: 420 + OX,
      y: 150 + OY,
      w: 165,
      h: 95,
      facadeH: 64,
      interactX: 502 + OX,
      interactY: 270 + OY,
      roofColor: '#18181b',
      wallColor: '#27272a',
      accentColor: '#a3ff12',
      nightOnly: true,
      spriteKey: 'bld_night_merchant',
    },
    // Metro Network (1 Base + 1 Tier 2 Neon Hills + 1 Tier 3 Old Airport)
    {
      id: 'metro_center',
      nameBg: 'Метро: Централен Площад',
      shortNameBg: 'Метро Център',
      descriptionBg: 'Бърз градски транспорт между площада, Жилищния квартал и отключените сектори.',
      x: 3740,
      y: 3300,
      w: 150,
      h: 92,
      facadeH: 52,
      interactX: 3815,
      interactY: 3430,
      roofColor: '#0f172a',
      wallColor: '#1e3a5f',
      accentColor: '#38bdf8',
      minTier: 1,
      spriteKey: 'bld_metro_center',
    },
    {
      id: 'metro_neon_hills',
      nameBg: 'Метро: Неонови Хълмове',
      shortNameBg: 'Метро Хълмове',
      descriptionBg: 'Отключва се при 11+ играчи · Бърз достъп до Неонови Хълмове и Операция 4.',
      x: 3720,
      y: 660,
      w: 170,
      h: 96,
      facadeH: 56,
      interactX: 3805,
      interactY: 795,
      roofColor: '#064e3b',
      wallColor: '#065f46',
      accentColor: '#a3ff12',
      minTier: 2,
      spriteKey: 'bld_metro_hills',
    },
    {
      id: 'metro_airport',
      nameBg: 'Метро: Старото Летище',
      shortNameBg: 'Метро Летище',
      descriptionBg: 'Отключва се при 21+ играчи · Бърз достъп до Старото Летище, Бункера и Операция 5.',
      x: 680,
      y: 5980,
      w: 170,
      h: 96,
      facadeH: 56,
      interactX: 765,
      interactY: 6115,
      roofColor: '#3b0764',
      wallColor: '#581c87',
      accentColor: '#facc15',
      minTier: 3,
      spriteKey: 'bld_metro_airport',
    },
  ] as BuildingDef[],

  // Night Graffiti Tagging Walls in the back alley & side streets
  GRAFFITI_WALLS: [
    { id: 'tag_north_1', x: 960 + OX, y: 185 + OY, w: 140, h: 42, labelBg: 'Стена: Северен тунел' },
    { id: 'tag_north_2', x: 1560 + OX, y: 185 + OY, w: 140, h: 42, labelBg: 'Стена: Неонов пасаж' },
    { id: 'tag_west_1', x: 205 + OX, y: 860 + OY, w: 46, h: 130, labelBg: 'Стена: Западна алея' },
  ] as GraffitiWallDef[],

  // 4 Specialized Market Villagers
  MARKET_VILLAGERS: [
    {
      id: 'chef',
      nameBg: 'Готвачът Борис',
      roleBg: 'Улична кухня и енергия',
      accent: '#f59e0b',
      trades: [
        {
          id: 'chef_burger',
          labelBg: 'Шама-Бургер (+45% Глад)',
          cost: { coins: 25 },
          reward: {},
          effect: 'hunger',
        },
        {
          id: 'chef_pack',
          labelBg: 'Пакет Улична храна (+2 Храна)',
          cost: { coins: 45 },
          reward: { food: 2 },
        },
        {
          id: 'chef_feast',
          labelBg: 'Топла супа (+100% Живот)',
          cost: { coins: 30 },
          reward: {},
          effect: 'heal',
        },
      ],
    },
    {
      id: 'builder',
      nameBg: 'Строителят Марко',
      roleBg: 'Дъски и Тухли за къщата',
      accent: '#d97706',
      trades: [
        {
          id: 'builder_wood',
          labelBg: 'Сноп Дъски (+6 Дъски)',
          cost: { coins: 40 },
          reward: { wood: 6 },
        },
        {
          id: 'builder_bricks',
          labelBg: 'Пале Тухли (+5 Тухли)',
          cost: { coins: 55 },
          reward: { bricks: 5 },
        },
        {
          id: 'builder_barter',
          labelBg: 'Бартер за Строителен комплект (+5 Дъски, +4 Тухли)',
          cost: { barter: 1 },
          reward: { wood: 5, bricks: 4 },
        },
      ],
    },
    {
      id: 'alchemist',
      nameBg: 'Алхимикът Вера',
      roleBg: 'Еликсири и Метал',
      accent: '#10b981',
      trades: [
        {
          id: 'alch_boost',
          labelBg: 'Неонов Стим (+Скорост 25с)',
          cost: { coins: 35 },
          reward: {},
          effect: 'speed_boost',
        },
        {
          id: 'alch_metal',
          labelBg: 'Пречистен Метал (+4 Метал)',
          cost: { coins: 65 },
          reward: { metal: 4 },
        },
        {
          id: 'alch_barter',
          labelBg: 'Бартер за Метал (+6 Метал)',
          cost: { barter: 1 },
          reward: { metal: 6 },
        },
      ],
    },
    {
      id: 'collector',
      nameBg: 'Колекционерът Ник',
      roleBg: 'Неонови чипове и редки обмени',
      accent: '#38bdf8',
      trades: [
        {
          id: 'col_chips',
          labelBg: 'Микро-Чип (+3 Неонови чипа)',
          cost: { coins: 85 },
          reward: { chips: 3 },
        },
        {
          id: 'col_barter_chips',
          labelBg: 'Бартер за Неонови чипове (+4 Чипа)',
          cost: { barter: 1 },
          reward: { chips: 4 },
        },
        {
          id: 'col_sell_wood',
          labelBg: 'Изкупува Дъски (+55 Монети)',
          cost: { wood: 8 },
          reward: { coins: 55 },
        },
      ],
    },
  ] as VillagerDef[],

  NIGHT_MERCHANT_TRADES: [
    {
      id: 'nm_chips_discount',
      labelBg: 'Контрабандни чипове (+5 Неонови чипа)',
      cost: { coins: 90 },
      reward: { chips: 5 },
    },
    {
      id: 'nm_metal_bundle',
      labelBg: 'Нощен скрап пакет (+8 Метал)',
      cost: { coins: 85 },
      reward: { metal: 8 },
    },
    {
      id: 'nm_barter_jackpot',
      labelBg: 'Обмен на рядка пратка (+160 Монети, +3 Чипа)',
      cost: { barter: 2 },
      reward: { coins: 160, chips: 3 },
    },
    {
      id: 'nm_night_ration',
      labelBg: 'Нощна дажба (+3 Храна)',
      cost: { coins: 50 },
      reward: { food: 3 },
    },
  ],

  EMERGENCY_ORDERS: [
    {
      id: 'order_timber',
      titleBg: 'Ремонт на светофари',
      descBg: 'Предай 6 Дъски и 4 Тухли за градската поддръжка.',
      cost: { wood: 6, bricks: 4 },
      reward: { coins: 130, chips: 2 },
    },
    {
      id: 'order_metal',
      titleBg: 'Подсилване на бариери',
      descBg: 'Предай 5 Метал за площадната охрана.',
      cost: { metal: 5 },
      reward: { coins: 145, bricks: 4 },
    },
    {
      id: 'order_barter',
      titleBg: 'Експресна пратка за кметството',
      descBg: 'Предай 1 Бартер предмет за щедра награда.',
      cost: { barter: 1 },
      reward: { coins: 120, metal: 3, chips: 2 },
    },
  ] as EmergencyOrderDef[],

  INITIAL_BAG: {
    coins: 120,
    wood: 8,
    bricks: 6,
    metal: 4,
    chips: 2,
    food: 2,
    barter: 1,
  } as ResourceBag,

  EMPTY_BAG: {
    coins: 0,
    wood: 0,
    bricks: 0,
    metal: 0,
    chips: 0,
    food: 0,
    barter: 0,
  } as ResourceBag,
};

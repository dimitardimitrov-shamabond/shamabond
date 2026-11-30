// ============================================================================
// MODULE: HOUSE — 20-Stage House Repair, Style Choices, Appliances & Safe
// ============================================================================

import { ResourceBag } from './config';
import { canAfford, spendResources } from './rules';

export type StyleSlotId =
  | 'door_windows'  // Stage 3
  | 'floor'         // Stage 5
  | 'facade'        // Stage 8
  | 'yard'          // Stage 10
  | 'showcase'      // Stage 13
  | 'pool'          // Stage 16
  | 'graffiti'      // Stage 19
  | 'mansion';      // Stage 20

export interface StyleOption {
  id: string;
  labelBg: string;
  color: string;
  accent: string;
  descBg: string;
}

export interface HouseStageDef {
  stage: number;
  titleBg: string;
  descBg: string;
  reqTrophies: number;
  cost: Partial<ResourceBag>;
  unlocksStyleSlot?: StyleSlotId;
  unlocksAppliance?: 'bed' | 'kitchen' | 'safe_12' | 'cctv' | 'safe_32' | 'teleport' | 'generator';
  unlocksHeroSlot?: boolean;
}

export interface HouseState {
  stage: number; // 0..20
  styles: Record<StyleSlotId, string>;
  safe: ResourceBag;
  generatorCoins: number;
  generatorChips: number;
}

export const HOUSE_STYLE_CHOICES: Record<StyleSlotId, { titleBg: string; stage: number; options: StyleOption[] }> = {
  door_windows: {
    titleBg: 'Врата и прозорци',
    stage: 3,
    options: [
      { id: 'steel', labelBg: 'Индустриална стомана', color: '#475569', accent: '#94a3b8', descBg: 'Подсилена рамка и решетки' },
      { id: 'neon_glass', labelBg: 'Неоново стъкло', color: '#0f766e', accent: '#4ade80', descBg: 'Светещи рамки в лайм-зелено' },
      { id: 'classic_comic', labelBg: 'Класически комикс', color: '#92400e', accent: '#fbbf24', descBg: 'Топло дърво и кехлибарено стъкло' },
    ],
  },
  floor: {
    titleBg: 'Под на интериора',
    stage: 5,
    options: [
      { id: 'dark_parquet', labelBg: 'Тъмен паркет', color: '#451a03', accent: '#92400e', descBg: 'Класически рибена кост' },
      { id: 'polished_concrete', labelBg: 'Полиран бетон', color: '#334155', accent: '#64748b', descBg: 'Лофт мегаполис усещане' },
      { id: 'checker_marble', labelBg: 'Шахматен мрамор', color: '#1e293b', accent: '#cbd5e1', descBg: 'Контрастни плочки' },
    ],
  },
  facade: {
    titleBg: 'Външна фасада',
    stage: 8,
    options: [
      { id: 'red_brick', labelBg: 'Червена тухла', color: '#7f1d1d', accent: '#b91c1c', descBg: 'Нюйоркски комиксов стил' },
      { id: 'graphite_concrete', labelBg: 'Графитен бетон', color: '#27272a', accent: '#52525b', descBg: 'Модерен тъмен брутализъм' },
      { id: 'emerald_metal', labelBg: 'Изумруден металик', color: '#064e3b', accent: '#10b981', descBg: 'Метални панели с неон' },
    ],
  },
  yard: {
    titleBg: 'Дворна зона',
    stage: 10,
    options: [
      { id: 'basketball', labelBg: 'Баскетболно игрище', color: '#9a3412', accent: '#f97316', descBg: 'Уличен кош и маркировка' },
      { id: 'street_gym', labelBg: 'Уличен фитнес', color: '#334155', accent: '#38bdf8', descBg: 'Лостове и тежести' },
      { id: 'neon_garden', labelBg: 'Неонова градина', color: '#14532d', accent: '#4ade80', descBg: 'Светещи бонсаи и пейка' },
    ],
  },
  showcase: {
    titleBg: 'Витрина за трофеи',
    stage: 13,
    options: [
      { id: 'streetwear', labelBg: 'Стрийтуеър витрина', color: '#7c2d12', accent: '#fb923c', descBg: 'Кецове и якета под прожектори' },
      { id: 'trophies', labelBg: 'Трофейна галерия', color: '#713f12', accent: '#facc15', descBg: 'Златни купи на пиедестал' },
      { id: 'arsenal', labelBg: 'Хай-тек арсенал', color: '#164e63', accent: '#22d3ee', descBg: 'Стойка за бластери и чипове' },
    ],
  },
  pool: {
    titleBg: 'Басейн / Релакс зона',
    stage: 16,
    options: [
      { id: 'neon_pool', labelBg: 'Неоново-зелен басейн', color: '#065f46', accent: '#4ade80', descBg: 'Изумрудена вода с LED дъно' },
      { id: 'lava_jacuzzi', labelBg: 'Лава-джакузи', color: '#7c2d12', accent: '#f97316', descBg: 'Горещи мехурчета с магмен блясък' },
    ],
  },
  graffiti: {
    titleBg: 'Личен неонов графит',
    stage: 19,
    options: [
      { id: 'king', labelBg: 'SHAMABOND КИНГ', color: '#4ade80', accent: '#a3ff12', descBg: 'Корона и лайм-зелени пръски' },
      { id: 'phantom', labelBg: 'НЕОН ФАНТОМ', color: '#22d3ee', accent: '#38bdf8', descBg: 'Кибер маска с електрически линии' },
      { id: 'legend', labelBg: 'УЛИЧНА ЛЕГЕНДА', color: '#facc15', accent: '#f97316', descBg: 'Златен таг с огнен контур' },
    ],
  },
  mansion: {
    titleBg: 'Финален облик на мега-имението',
    stage: 20,
    options: [
      { id: 'emerald_citadel', labelBg: 'Изумрудена Цитадела', color: '#064e3b', accent: '#4ade80', descBg: 'Неонова кула и стъклен купол' },
      { id: 'neon_penthouse', labelBg: 'Неонов Пентхаус', color: '#1e1b4b', accent: '#38bdf8', descBg: 'Луксозни тераси и панорамни светлини' },
      { id: 'dark_fortress', labelBg: 'Тъмен Бункер-Дворец', color: '#18181b', accent: '#f59e0b', descBg: 'Брониран комиксов бастион' },
    ],
  },
};

// Complete 20-Stage House Progression (Stage 1..20, Trophies 5 -> 1600)
export const HOUSE_STAGES: HouseStageDef[] = [
  {
    stage: 0,
    titleBg: 'Счупена къща',
    descBg: 'Спукани стени, заковани прозорци и разбит покрив. Готова за ремонт.',
    reqTrophies: 0,
    cost: {},
  },
  {
    stage: 1,
    titleBg: 'Разчистване и основи',
    descBg: 'Премахване на отломките и укрепване на фундамента.',
    reqTrophies: 5,
    cost: { coins: 40, wood: 4, bricks: 2 },
  },
  {
    stage: 2,
    titleBg: 'Носещи стени',
    descBg: 'Зидане на външните стени и стабилизиране на конструкцията.',
    reqTrophies: 15,
    cost: { coins: 70, wood: 5, bricks: 5 },
  },
  {
    stage: 3,
    titleBg: 'Врата и прозорци',
    descBg: 'Отключва избор на стил за входната врата и прозорците.',
    reqTrophies: 30,
    cost: { coins: 110, wood: 7, bricks: 6, metal: 2 },
    unlocksStyleSlot: 'door_windows',
  },
  {
    stage: 4,
    titleBg: 'Покрив и първи бонус слот',
    descBg: 'Затворен покрив + отключва Бонус слот за герой #1.',
    reqTrophies: 50,
    cost: { coins: 150, wood: 10, bricks: 8, metal: 3 },
    unlocksHeroSlot: true,
  },
  {
    stage: 5,
    titleBg: 'Вътрешна настилка',
    descBg: 'Отключва избор на стил за пода в интериора.',
    reqTrophies: 80,
    cost: { coins: 190, wood: 12, bricks: 10, metal: 4, chips: 1 },
    unlocksStyleSlot: 'floor',
  },
  {
    stage: 6,
    titleBg: 'Спалня и Легло',
    descBg: 'Добавя функционално Легло — възстановява 100% живот мигновено.',
    reqTrophies: 120,
    cost: { coins: 240, wood: 14, bricks: 12, metal: 5, chips: 2 },
    unlocksAppliance: 'bed',
  },
  {
    stage: 7,
    titleBg: 'Оборудвана Кухня',
    descBg: 'Добавя функционална Кухня — готвиш и възстановяваш Глад у дома.',
    reqTrophies: 170,
    cost: { coins: 300, wood: 16, bricks: 14, metal: 7, chips: 3 },
    unlocksAppliance: 'kitchen',
  },
  {
    stage: 8,
    titleBg: 'Дизайнерска фасада + Слот #2',
    descBg: 'Избор на външна фасада + Бонус слот за герой #2.',
    reqTrophies: 230,
    cost: { coins: 370, wood: 18, bricks: 18, metal: 9, chips: 4 },
    unlocksStyleSlot: 'facade',
    unlocksHeroSlot: true,
  },
  {
    stage: 9,
    titleBg: 'Втори етаж и тераса',
    descBg: 'Разширение нагоре с панорамна градска тераса.',
    reqTrophies: 300,
    cost: { coins: 450, wood: 22, bricks: 22, metal: 12, chips: 5 },
  },
  {
    stage: 10,
    titleBg: 'Оформяне на двора',
    descBg: 'Избери Баскетбол, Уличен фитнес или Неонова градина за двора.',
    reqTrophies: 380,
    cost: { coins: 540, wood: 26, bricks: 24, metal: 15, chips: 7 },
    unlocksStyleSlot: 'yard',
  },
  {
    stage: 11,
    titleBg: 'Биометричен Сейф (12 слота)',
    descBg: '100% защита на прибраните ресурси и монети при смърт в града.',
    reqTrophies: 470,
    cost: { coins: 640, wood: 24, bricks: 28, metal: 20, chips: 9 },
    unlocksAppliance: 'safe_12',
  },
  {
    stage: 12,
    titleBg: 'CCTV Камера + Слот #3',
    descBg: 'Наблюдавай целия площад в реално време с джойстика + Бонус слот #3.',
    reqTrophies: 570,
    cost: { coins: 760, wood: 28, bricks: 30, metal: 24, chips: 12 },
    unlocksAppliance: 'cctv',
    unlocksHeroSlot: true,
  },
  {
    stage: 13,
    titleBg: 'Колекционерска витрина',
    descBg: 'Отключва персонализирана витрина за стрийтуеър, трофеи или арсенал.',
    reqTrophies: 680,
    cost: { coins: 890, wood: 32, bricks: 34, metal: 28, chips: 15 },
    unlocksStyleSlot: 'showcase',
  },
  {
    stage: 14,
    titleBg: 'Неонова енергийна мрежа',
    descBg: 'Подсилено осветление и защитни сензори по периметъра.',
    reqTrophies: 800,
    cost: { coins: 1020, wood: 36, bricks: 38, metal: 32, chips: 18 },
  },
  {
    stage: 15,
    titleBg: 'Мега-Сейф (32 слота)',
    descBg: 'Разширява Биометричния Сейф до 32 слота с огромен капацитет.',
    reqTrophies: 930,
    cost: { coins: 1180, wood: 40, bricks: 42, metal: 38, chips: 22 },
    unlocksAppliance: 'safe_32',
  },
  {
    stage: 16,
    titleBg: 'Басейн / Джакузи + Слот #4',
    descBg: 'Неоново-зелен басейн или Лава-джакузи + Бонус слот за герой #4.',
    reqTrophies: 1070,
    cost: { coins: 1350, wood: 44, bricks: 48, metal: 42, chips: 26 },
    unlocksStyleSlot: 'pool',
    unlocksHeroSlot: true,
  },
  {
    stage: 17,
    titleBg: 'Пентхаус и покривна площадка',
    descBg: 'Архитектурно надграждане с неонови рамки и защитно стъкло.',
    reqTrophies: 1200,
    cost: { coins: 1550, wood: 48, bricks: 54, metal: 48, chips: 30 },
  },
  {
    stage: 18,
    titleBg: 'Градски Телепорт',
    descBg: 'Мигновено телепортиране от къщата до всяка ключова сграда на площада.',
    reqTrophies: 1340,
    cost: { coins: 1780, wood: 52, bricks: 58, metal: 54, chips: 36 },
    unlocksAppliance: 'teleport',
  },
  {
    stage: 19,
    titleBg: 'Личен неонов графит',
    descBg: 'Огромен светещ авторски графит върху фасадата на твоята база.',
    reqTrophies: 1470,
    cost: { coins: 2050, wood: 58, bricks: 64, metal: 60, chips: 42 },
    unlocksStyleSlot: 'graffiti',
  },
  {
    stage: 20,
    titleBg: 'Мега-Имение SHAMABOND + Слот #5',
    descBg: '3 финални облика + Пасивен генератор на Монети и Чипове + Слот #5!',
    reqTrophies: 1600,
    cost: { coins: 2400, wood: 65, bricks: 72, metal: 68, chips: 50 },
    unlocksStyleSlot: 'mansion',
    unlocksAppliance: 'generator',
    unlocksHeroSlot: true,
  },
];

export const HOUSE = {
  createInitialState(): HouseState {
    return {
      stage: 0,
      styles: {
        door_windows: 'steel',
        floor: 'dark_parquet',
        facade: 'red_brick',
        yard: 'basketball',
        showcase: 'trophies',
        pool: 'neon_pool',
        graffiti: 'king',
        mansion: 'emerald_citadel',
      },
      safe: { coins: 0, wood: 0, bricks: 0, metal: 0, chips: 0, food: 0, barter: 0 },
      generatorCoins: 0,
      generatorChips: 0,
    };
  },

  getNextStage(stage: number): HouseStageDef | null {
    if (stage >= 20) return null;
    return HOUSE_STAGES[stage + 1] ?? null;
  },

  getUnlockedHeroSlots(stage: number): number {
    let slots = 1; // Base starter slot
    for (const s of [4, 8, 12, 16, 20]) {
      if (stage >= s) slots++;
    }
    return slots;
  },

  getSafeSlots(stage: number): number {
    if (stage >= 15) return 32;
    if (stage >= 11) return 12;
    return 0;
  },

  getSafeMaxPerResource(stage: number): number {
    if (stage >= 15) return 5000;
    if (stage >= 11) return 600;
    return 0;
  },

  canUpgrade(stage: number, totalTrophies: number, bag: ResourceBag): { ok: boolean; reasonBg?: string } {
    const next = this.getNextStage(stage);
    if (!next) return { ok: false, reasonBg: 'Къщата е на максимален Етап 20!' };
    if (totalTrophies < next.reqTrophies) {
      return { ok: false, reasonBg: `Нужни са ${next.reqTrophies} Общи Купи` };
    }
    if (!canAfford(bag, next.cost)) {
      return { ok: false, reasonBg: 'Недостатъчно ресурси или монети' };
    }
    return { ok: true };
  },

  upgrade(
    house: HouseState,
    totalTrophies: number,
    bag: ResourceBag
  ): { house: HouseState; bag: ResourceBag; upgraded: boolean; stageDef?: HouseStageDef } {
    const check = this.canUpgrade(house.stage, totalTrophies, bag);
    if (!check.ok) return { house, bag, upgraded: false };
    const next = this.getNextStage(house.stage)!;
    return {
      house: {
        ...house,
        stage: next.stage,
      },
      bag: spendResources(bag, next.cost),
      upgraded: true,
      stageDef: next,
    };
  },

  depositToSafe(
    house: HouseState,
    bag: ResourceBag,
    key: 'coins' | 'wood' | 'bricks' | 'metal' | 'chips',
    amount: number
  ): { house: HouseState; bag: ResourceBag } {
    const maxCap = this.getSafeMaxPerResource(house.stage);
    if (maxCap <= 0) return { house, bag };
    const available = bag[key];
    const room = Math.max(0, maxCap - house.safe[key]);
    const move = Math.min(available, amount, room);
    if (move <= 0) return { house, bag };
    return {
      house: {
        ...house,
        safe: { ...house.safe, [key]: house.safe[key] + move },
      },
      bag: { ...bag, [key]: bag[key] - move },
    };
  },

  withdrawFromSafe(
    house: HouseState,
    bag: ResourceBag,
    key: 'coins' | 'wood' | 'bricks' | 'metal' | 'chips',
    amount: number
  ): { house: HouseState; bag: ResourceBag } {
    const move = Math.min(house.safe[key], amount);
    if (move <= 0) return { house, bag };
    return {
      house: {
        ...house,
        safe: { ...house.safe, [key]: house.safe[key] - move },
      },
      bag: { ...bag, [key]: bag[key] + move },
    };
  },

  tickPassiveGenerator(house: HouseState, dtSeconds: number): HouseState {
    if (house.stage < 20 || dtSeconds <= 0) return house;
    const nextCoins = Math.min(500, house.generatorCoins + dtSeconds * 1.5);
    const nextChips = Math.min(25, house.generatorChips + dtSeconds * 0.08);
    return { ...house, generatorCoins: nextCoins, generatorChips: nextChips };
  },
};

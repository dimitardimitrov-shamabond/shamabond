// ============================================================================
// MODULE: TUTORIAL — 4-Step Onboarding & Automated Camera Tour
// ============================================================================

import { BuildingId, CONFIG } from './config';

export type TutorialStep = 1 | 2 | 3 | 4 | 'done';

export interface CameraTourStop {
  buildingId: BuildingId;
  titleBg: string;
  descBg: string;
  x: number;
  y: number;
}

export interface TutorialState {
  step: TutorialStep;
  tourIndex: number;
  tourTimer: number;
}

const TOUR_ORDER: BuildingId[] = [
  'fire_station',
  'police_station',
  'neon_tower',
  'courier_center',
  'market',
  'house',
  'portal',
];

export const TUTORIAL = {
  TOUR_STOP_DURATION: 4.8, // Auto-advances every 4.8s, or player clicks Следваща / Пропусни

  createInitialState(completed = false): TutorialState {
    return {
      step: completed ? 'done' : 1,
      tourIndex: 0,
      tourTimer: 0,
    };
  },

  getTourStops(): CameraTourStop[] {
    return TOUR_ORDER.map((id) => {
      const b = CONFIG.BUILDINGS.find((item) => item.id === id)!;
      return {
        buildingId: id,
        titleBg: b.nameBg,
        descBg: b.descriptionBg,
        x: b.x + b.w / 2,
        y: b.y + b.h / 2,
      };
    });
  },

  getStepBanner(state: TutorialState): {
    stepLabelBg: string;
    titleBg: string;
    instructionBg: string;
    targetX?: number;
    targetY?: number;
    targetLabelBg?: string;
    isCameraTour: boolean;
    tourStopIndex?: number;
    tourTotal?: number;
  } | null {
    if (state.step === 'done') return null;

    if (state.step === 1) {
      const house = CONFIG.BUILDINGS.find((b) => b.id === 'house')!;
      return {
        stepLabelBg: 'Водач 1 / 4',
        titleBg: 'Огледай счупената си къща',
        instructionBg: 'Следвай неоновата стрелка до Твоята Къща и натисни „Действие“ (E), за да отвориш таблото за ремонт.',
        targetX: house.interactX,
        targetY: house.interactY,
        targetLabelBg: 'ТВОЯТА КЪЩА',
        isCameraTour: false,
      };
    }

    if (state.step === 2) {
      const fire = CONFIG.BUILDINGS.find((b) => b.id === 'fire_station')!;
      return {
        stepLabelBg: 'Водач 2 / 4',
        titleBg: 'Изпълни 1 градска мисия',
        instructionBg: 'Отиди до Пожарната (или друга станция на площада), приеми мисия и я завърши за ресурси.',
        targetX: fire.interactX,
        targetY: fire.interactY,
        targetLabelBg: 'ГРАДСКА МИСИЯ',
        isCameraTour: false,
      };
    }

    if (state.step === 3) {
      const portal = CONFIG.BUILDINGS.find((b) => b.id === 'portal')!;
      return {
        stepLabelBg: 'Водач 3 / 4',
        titleBg: 'Първи Battle Royale мач',
        instructionBg: 'Влез в Портала на площада, за да изиграеш първата си тестова Battle Royale битка за Купи.',
        targetX: portal.interactX,
        targetY: portal.interactY,
        targetLabelBg: 'ПОРТАЛ',
        isCameraTour: false,
      };
    }

    const stops = this.getTourStops();
    const stop = stops[Math.min(state.tourIndex, stops.length - 1)];
    return {
      stepLabelBg: `Камера-обиколка ${state.tourIndex + 1} / ${stops.length}`,
      titleBg: stop.titleBg,
      instructionBg: stop.descBg,
      targetX: stop.x,
      targetY: stop.y,
      targetLabelBg: stop.titleBg.toUpperCase(),
      isCameraTour: true,
      tourStopIndex: state.tourIndex,
      tourTotal: stops.length,
    };
  },

  advanceTour(state: TutorialState): TutorialState {
    if (state.step !== 4) return state;
    const stops = this.getTourStops();
    if (state.tourIndex + 1 >= stops.length) {
      return { step: 'done', tourIndex: 0, tourTimer: 0 };
    }
    return {
      step: 4,
      tourIndex: state.tourIndex + 1,
      tourTimer: 0,
    };
  },

  skip(state: TutorialState): TutorialState {
    if (state.step === 'done') return state;
    return { step: 'done', tourIndex: 0, tourTimer: 0 };
  },
};

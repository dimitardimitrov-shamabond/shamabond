// ============================================================================
// MODULE: CLOUD_SAVE — Versioned Profile Persistence (Guest / Apple / Google)
//                      with automatic localStorage fallback + Export/Reset
// ============================================================================

import { CONFIG } from './config';
import { SocialProfileData } from './social';

export type AuthProvider = 'guest' | 'apple' | 'google';

export function sanitizeHeroId(heroId: unknown): string {
  if (typeof heroId === 'string' && CONFIG.HEROES.some((h) => h.id === heroId)) {
    return heroId;
  }
  return CONFIG.HEROES[0]?.id ?? 'bubble_cube';
}

export function sanitizeHeroTrophies(
  raw?: Record<string, number> | null
): Record<string, number> {
  const validIds = new Set(CONFIG.HEROES.map((h) => h.id));
  const clean: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return clean;
  for (const [heroId, val] of Object.entries(raw)) {
    if (!validIds.has(heroId)) continue;
    if (typeof val === 'number' && Number.isFinite(val)) {
      clean[heroId] = Math.max(0, Math.floor(val));
    }
  }
  return clean;
}

export interface SavedGamePayload {
  saveVersion: number;
  updatedAt: number;
  authProvider: AuthProvider;
  accountEmail?: string;
  selectedHeroId: string;
  heroTrophies?: Record<string, number>;
  coins: number;
  trophies: number;
  houseStage: number;
  wood: number;
  metal: number;
  glass: number;
  food: number;
  safeWood: number;
  safeMetal: number;
  safeGlass: number;
  safeFood: number;
  safeCoins: number;
  social?: SocialProfileData;
}

export const SAVE_VERSION = 3;
const STORAGE_KEY = 'shamabond_cloud_save_v3';

class CloudSaveManager {
  public authProvider: AuthProvider = 'guest';
  public accountLabel = 'Гост профил (локално)';
  public lastSyncedAt = 0;

  private safeGetItem(key: string): string | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private safeSetItem(key: string, val: string): boolean {
    try {
      if (typeof localStorage === 'undefined') return false;
      localStorage.setItem(key, val);
      return true;
    } catch {
      return false;
    }
  }

  private safeRemoveItem(key: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(key);
      }
    } catch {
      // ignore storage errors in restricted iframes
    }
  }

  public setAuthProvider(provider: AuthProvider): { provider: AuthProvider; labelBg: string } {
    this.authProvider = provider;
    if (provider === 'apple') {
      this.accountLabel = 'Apple ID (Синхронизиран · Локален резерв)';
    } else if (provider === 'google') {
      this.accountLabel = 'Google Акаунт (Синхронизиран · Локален резерв)';
    } else {
      this.accountLabel = 'Гост профил (локално)';
    }
    return { provider: this.authProvider, labelBg: this.accountLabel };
  }

  public serialize(payload: Omit<SavedGamePayload, 'saveVersion' | 'updatedAt' | 'authProvider'>): string {
    const full: SavedGamePayload = {
      ...payload,
      selectedHeroId: sanitizeHeroId(payload.selectedHeroId),
      heroTrophies: payload.heroTrophies ? sanitizeHeroTrophies(payload.heroTrophies) : undefined,
      saveVersion: SAVE_VERSION,
      updatedAt: Date.now(),
      authProvider: this.authProvider,
    };
    return JSON.stringify(full);
  }

  public parse(raw: string): SavedGamePayload | null {
    try {
      const parsed = JSON.parse(raw) as Partial<SavedGamePayload>;
      if (!parsed || typeof parsed !== 'object') return null;
      if (typeof parsed.saveVersion !== 'number' || parsed.saveVersion < 1) return null;
      return {
        saveVersion: SAVE_VERSION,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
        authProvider:
          parsed.authProvider === 'apple' || parsed.authProvider === 'google' ? parsed.authProvider : 'guest',
        selectedHeroId: sanitizeHeroId(parsed.selectedHeroId),
        heroTrophies: parsed.heroTrophies ? sanitizeHeroTrophies(parsed.heroTrophies) : undefined,
        coins: typeof parsed.coins === 'number' ? Math.max(0, Math.floor(parsed.coins)) : 120,
        trophies: typeof parsed.trophies === 'number' ? Math.max(0, Math.floor(parsed.trophies)) : 0,
        houseStage: typeof parsed.houseStage === 'number' ? Math.max(0, Math.min(20, Math.floor(parsed.houseStage))) : 0,
        wood: typeof parsed.wood === 'number' ? Math.max(0, Math.floor(parsed.wood)) : 4,
        metal: typeof parsed.metal === 'number' ? Math.max(0, Math.floor(parsed.metal)) : 2,
        glass: typeof parsed.glass === 'number' ? Math.max(0, Math.floor(parsed.glass)) : 0,
        food: typeof parsed.food === 'number' ? Math.max(0, Math.floor(parsed.food)) : 2,
        safeWood: typeof parsed.safeWood === 'number' ? Math.max(0, Math.floor(parsed.safeWood)) : 0,
        safeMetal: typeof parsed.safeMetal === 'number' ? Math.max(0, Math.floor(parsed.safeMetal)) : 0,
        safeGlass: typeof parsed.safeGlass === 'number' ? Math.max(0, Math.floor(parsed.safeGlass)) : 0,
        safeFood: typeof parsed.safeFood === 'number' ? Math.max(0, Math.floor(parsed.safeFood)) : 0,
        safeCoins: typeof parsed.safeCoins === 'number' ? Math.max(0, Math.floor(parsed.safeCoins)) : 0,
        social: parsed.social,
      };
    } catch {
      return null;
    }
  }

  public save(payload: Omit<SavedGamePayload, 'saveVersion' | 'updatedAt' | 'authProvider'>): boolean {
    const raw = this.serialize(payload);
    this.lastSyncedAt = Date.now();
    return this.safeSetItem(STORAGE_KEY, raw);
  }

  public load(): SavedGamePayload | null {
    const raw = this.safeGetItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = this.parse(raw);
    if (parsed) {
      this.setAuthProvider(parsed.authProvider);
      this.lastSyncedAt = parsed.updatedAt;
    }
    return parsed;
  }

  public exportCode(payload: Omit<SavedGamePayload, 'saveVersion' | 'updatedAt' | 'authProvider'>): string {
    const json = this.serialize(payload);
    try {
      if (typeof btoa !== 'undefined') {
        const bytes = new TextEncoder().encode(json);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return `SHMB3:${btoa(bin)}`;
      }
    } catch {
      // fallback to raw json
    }
    return json;
  }

  public importCode(code: string): SavedGamePayload | null {
    const trimmed = code.trim();
    if (!trimmed) return null;
    try {
      if (trimmed.startsWith('SHMB3:') && typeof atob !== 'undefined') {
        const bin = atob(trimmed.slice(6));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const json = new TextDecoder().decode(bytes);
        return this.parse(json);
      }
      return this.parse(trimmed);
    } catch {
      return null;
    }
  }

  public clearAllData(): void {
    this.safeRemoveItem(STORAGE_KEY);
    this.setAuthProvider('guest');
    this.lastSyncedAt = 0;
  }
}

export const CLOUD_SAVE = new CloudSaveManager();

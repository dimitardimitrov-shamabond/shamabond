// ============================================================================
// MODULE: SOCIAL — Profile (#ID), Friends, Party, Clan, Inbox, 7-Day Bonus,
//                  Leaderboards, Quick Emotes, House Privacy & App Store Safety
// ============================================================================

import { CONFIG } from './config';

export type HousePrivacy = 'all' | 'friends' | 'locked';

export interface FriendEntry {
  id: string;
  nickname: string;
  tagId: string; // e.g. "#4821"
  heroIdx: number;
  trophies: number;
  houseStage: number;
  online: boolean;
  inParty: boolean;
  ready: boolean;
  clanTag?: string;
}

export interface PartyState {
  active: boolean;
  roomCode: string;
  leaderId: string;
  playerReady: boolean;
  memberIds: string[]; // friend IDs currently in party
}

export interface ClanMember {
  id: string;
  name: string;
  role: 'Лидер' | 'Офицер' | 'Боец';
  trophies: number;
  online: boolean;
}

export interface ClanState {
  id: string;
  name: string;
  tag: string; // 2..5 uppercase chars shown as [TAG]
  iconId: number;
  trophies: number;
  members: ClanMember[];
}

export interface InboxMessage {
  id: string;
  type: 'party_invite' | 'friend_request' | 'clan_invite' | 'system';
  fromId: string;
  fromName: string;
  textBg: string;
  timestamp: number;
  read: boolean;
  handled: boolean;
}

export interface DailyRewardDef {
  day: number; // 1..7
  labelBg: string;
  coins: number;
  wood: number;
  metal: number;
  glass: number;
  trophies?: number;
}

export interface QuickEmoteDef {
  id: string;
  icon: string;
  textBg: string;
  color: string;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  clanTag?: string;
  trophies: number;
  houseStage: number;
  isPlayer: boolean;
  isFriend: boolean;
}

export interface SocialProfileData {
  nickname: string;
  tagId: string;
  housePrivacy: HousePrivacy;
  dailyStreak: number; // 0..7 claimed count
  lastDailyClaimDate: string; // YYYY-MM-DD
  friends: FriendEntry[];
  party: PartyState;
  clan: ClanState | null;
  inbox: InboxMessage[];
  blockedIds: string[];
  reportedIds: string[];
}

export const QUICK_EMOTES: QuickEmoteDef[] = [
  { id: 'hi', icon: '👋', textBg: 'Привет', color: '#38bdf8' },
  { id: 'arena', icon: '⚔️', textBg: 'За Арена!', color: '#f97316' },
  { id: 'help', icon: '🔥', textBg: 'Помощ!', color: '#ef4444' },
  { id: 'trade', icon: '🤝', textBg: 'Трейд', color: '#facc15' },
  { id: 'gg', icon: '😎', textBg: 'Браво', color: '#a3ff12' },
  { id: 'lol', icon: '😂', textBg: 'Хаха!', color: '#c084fc' },
];

export const DAILY_REWARDS: DailyRewardDef[] = [
  { day: 1, labelBg: 'Ден 1', coins: 250, wood: 10, metal: 6, glass: 2 },
  { day: 2, labelBg: 'Ден 2', coins: 400, wood: 16, metal: 12, glass: 4 },
  { day: 3, labelBg: 'Ден 3', coins: 600, wood: 22, metal: 18, glass: 8 },
  { day: 4, labelBg: 'Ден 4', coins: 850, wood: 28, metal: 24, glass: 12 },
  { day: 5, labelBg: 'Ден 5', coins: 1100, wood: 35, metal: 30, glass: 16 },
  { day: 6, labelBg: 'Ден 6', coins: 1500, wood: 45, metal: 40, glass: 22 },
  { day: 7, labelBg: 'Ден 7 · VIP', coins: 2500, wood: 65, metal: 55, glass: 35, trophies: 15 },
];

export const CLAN_ICONS = ['⚡', '🔥', '👑', '🐺', '💀', '🛡️', '🎯', '🚀'];

export const SIMULATED_FRIENDS: FriendEntry[] = [
  {
    id: 'fr_1',
    nickname: 'НеонВиктор',
    tagId: '#7124',
    heroIdx: 1,
    trophies: 142,
    houseStage: 12,
    online: true,
    inParty: false,
    ready: true,
    clanTag: 'NEO',
  },
  {
    id: 'fr_2',
    nickname: 'СкейтМира',
    tagId: '#3390',
    heroIdx: 2,
    trophies: 118,
    houseStage: 10,
    online: true,
    inParty: false,
    ready: true,
    clanTag: 'NEO',
  },
  {
    id: 'fr_3',
    nickname: 'КиберДани',
    tagId: '#8841',
    heroIdx: 4,
    trophies: 196,
    houseStage: 15,
    online: true,
    inParty: false,
    ready: true,
    clanTag: 'BGX',
  },
  {
    id: 'fr_4',
    nickname: 'ГрафитиЕма',
    tagId: '#5519',
    heroIdx: 7,
    trophies: 89,
    houseStage: 8,
    online: true,
    inParty: false,
    ready: false,
  },
  {
    id: 'fr_5',
    nickname: 'ТурбоЖоро',
    tagId: '#2048',
    heroIdx: 11,
    trophies: 234,
    houseStage: 17,
    online: true,
    inParty: false,
    ready: true,
    clanTag: 'SHM',
  },
  {
    id: 'fr_6',
    nickname: 'СянкаКатя',
    tagId: '#6673',
    heroIdx: 15,
    trophies: 165,
    houseStage: 13,
    online: true,
    inParty: false,
    ready: true,
    clanTag: 'SHM',
  },
];

export const AVAILABLE_CLANS: Array<{ id: string; name: string; tag: string; iconId: number; trophies: number; memberCount: number }> = [
  { id: 'clan_shm', name: 'Шамабонд Ултрас', tag: 'SHM', iconId: 0, trophies: 2840, memberCount: 18 },
  { id: 'clan_neo', name: 'Неон Квартал', tag: 'NEO', iconId: 1, trophies: 2190, memberCount: 15 },
  { id: 'clan_bgx', name: 'Мегаполис Отряд', tag: 'BGX', iconId: 3, trophies: 1950, memberCount: 12 },
];

// App Store Safety: Bulgarian & English profanity / slur filter
const BANNED_WORDS = [
  'fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole', 'nigger', 'nigga', 'faggot', 'whore', 'slut', 'nazi', 'hitler',
  'кур', 'кура', 'путка', 'педал', 'педераст', 'шибан', 'еба', 'ебач', 'майка ти', 'курва', 'гъз', 'лайна', 'копеле', 'мръсник',
];

export function containsProfanity(text: string): boolean {
  const lower = text.toLowerCase().trim();
  if (!lower) return false;
  const compact = lower.replace(/[^a-zа-я0-9]/gi, '');
  for (const word of BANNED_WORDS) {
    const cleanWord = word.replace(/\s+/g, '');
    if (lower.includes(word) || compact.includes(cleanWord)) {
      return true;
    }
  }
  return false;
}

export function sanitizeUserText(raw: string, fallback: string, maxLen = 16): { value: string; rejected: boolean } {
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, maxLen);
  if (trimmed.length < 2) {
    return { value: fallback, rejected: true };
  }
  if (containsProfanity(trimmed)) {
    return { value: fallback, rejected: true };
  }
  return { value: trimmed, rejected: false };
}

export function generateTagId(seed = Math.random): string {
  const num = 1000 + Math.floor(seed() * 9000);
  return `#${num}`;
}

export function generateRoomCode(seed = Math.random): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'SB-';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(seed() * chars.length) % chars.length];
  }
  return out;
}

export function getTodayKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDefaultSocialState(): SocialProfileData {
  return {
    nickname: 'УличенГерой',
    tagId: generateTagId(),
    housePrivacy: 'all',
    dailyStreak: 0,
    lastDailyClaimDate: '',
    friends: SIMULATED_FRIENDS.map((f) => ({ ...f })),
    party: {
      active: false,
      roomCode: generateRoomCode(),
      leaderId: 'player',
      playerReady: true,
      memberIds: [],
    },
    clan: null,
    inbox: [
      {
        id: 'msg_welcome_party',
        type: 'party_invite',
        fromId: 'fr_1',
        fromName: 'НеонВиктор#7124',
        textBg: 'Ела в групата за Battle Royale: Дуо или 3v3 Арена!',
        timestamp: Date.now() - 120_000,
        read: false,
        handled: false,
      },
      {
        id: 'msg_clan_inv',
        type: 'clan_invite',
        fromId: 'fr_5',
        fromName: 'ТурбоЖоро#2048',
        textBg: 'Покана за клан [SHM] Шамабонд Ултрас — готвим се за 12v12!',
        timestamp: Date.now() - 360_000,
        read: false,
        handled: false,
      },
    ],
    blockedIds: [],
    reportedIds: [],
  };
}

class SocialManager {
  public data: SocialProfileData = createDefaultSocialState();

  public loadFromSaved(saved?: Partial<SocialProfileData> | null): void {
    const def = createDefaultSocialState();
    if (!saved) {
      this.data = def;
      return;
    }
    this.data = {
      nickname: typeof saved.nickname === 'string' && saved.nickname.trim().length >= 2 && !containsProfanity(saved.nickname)
        ? saved.nickname.trim().slice(0, 16)
        : def.nickname,
      tagId: typeof saved.tagId === 'string' && /^#\d{4}$/.test(saved.tagId) ? saved.tagId : def.tagId,
      housePrivacy: saved.housePrivacy === 'friends' || saved.housePrivacy === 'locked' ? saved.housePrivacy : 'all',
      dailyStreak: typeof saved.dailyStreak === 'number' ? Math.max(0, Math.min(7, saved.dailyStreak)) : 0,
      lastDailyClaimDate: typeof saved.lastDailyClaimDate === 'string' ? saved.lastDailyClaimDate : '',
      friends: Array.isArray(saved.friends) && saved.friends.length > 0 ? saved.friends : def.friends,
      party: saved.party && typeof saved.party.roomCode === 'string' ? saved.party : def.party,
      clan: saved.clan ?? null,
      inbox: Array.isArray(saved.inbox) ? saved.inbox : def.inbox,
      blockedIds: Array.isArray(saved.blockedIds) ? saved.blockedIds : [],
      reportedIds: Array.isArray(saved.reportedIds) ? saved.reportedIds : [],
    };
  }

  public getDisplayTag(): string {
    return `${this.data.nickname}${this.data.tagId}`;
  }

  public getDisplayWithClan(): string {
    return this.data.clan ? `[${this.data.clan.tag}] ${this.data.nickname}` : this.data.nickname;
  }

  public setNickname(raw: string): { ok: boolean; reasonBg: string } {
    const res = sanitizeUserText(raw, this.data.nickname, 16);
    if (res.rejected) {
      return {
        ok: false,
        reasonBg: containsProfanity(raw)
          ? 'Името съдържа непозволени думи! Избери друго.'
          : 'Името трябва да е между 2 и 16 символа.',
      };
    }
    this.data.nickname = res.value;
    if (this.data.clan) {
      const me = this.data.clan.members.find((m) => m.id === 'player');
      if (me) me.name = this.getDisplayTag();
    }
    return { ok: true, reasonBg: `Профилът е обновен: ${this.getDisplayTag()}` };
  }

  public setHousePrivacy(privacy: HousePrivacy): void {
    this.data.housePrivacy = privacy;
  }

  public canClaimDaily(nowMs = Date.now()): boolean {
    const today = getTodayKey(nowMs);
    return this.data.lastDailyClaimDate !== today;
  }

  public getNextDailyReward(): DailyRewardDef {
    const nextIdx = this.data.dailyStreak % 7;
    return DAILY_REWARDS[nextIdx];
  }

  public claimDailyReward(nowMs = Date.now()): DailyRewardDef | null {
    if (!this.canClaimDaily(nowMs)) return null;
    const reward = this.getNextDailyReward();
    this.data.dailyStreak = (this.data.dailyStreak % 7) + 1;
    this.data.lastDailyClaimDate = getTodayKey(nowMs);
    return reward;
  }

  public getVisibleFriends(): FriendEntry[] {
    return this.data.friends.filter((f) => !this.data.blockedIds.includes(f.id));
  }

  public getPartyFriends(): FriendEntry[] {
    return this.getVisibleFriends().filter((f) => this.data.party.memberIds.includes(f.id));
  }

  public addFriendByQuery(rawQuery: string): { ok: boolean; messageBg: string } {
    const clean = rawQuery.trim();
    if (clean.length < 2) return { ok: false, messageBg: 'Въведи Никнейм или #ID код.' };
    if (containsProfanity(clean)) return { ok: false, messageBg: 'Недопустимо име при търсене.' };

    const parts = clean.split('#');
    const nick = (parts[0] || 'Приятел').trim().slice(0, 14) || 'Приятел';
    const tag = parts[1] && /^\d{4}$/.test(parts[1]) ? `#${parts[1]}` : generateTagId();

    const exists = this.data.friends.find(
      (f) => f.nickname.toLowerCase() === nick.toLowerCase() || f.tagId === tag
    );
    if (exists) {
      return { ok: false, messageBg: `${exists.nickname}${exists.tagId} вече е в списъка ти!` };
    }

    const added: FriendEntry = {
      id: `fr_custom_${Date.now()}`,
      nickname: nick,
      tagId: tag,
      heroIdx: Math.floor(Math.random() * CONFIG.HEROES.length),
      trophies: 60 + Math.floor(Math.random() * 140),
      houseStage: 4 + Math.floor(Math.random() * 12),
      online: true,
      inParty: false,
      ready: true,
    };
    this.data.friends.unshift(added);
    return { ok: true, messageBg: `Добави ${added.nickname}${added.tagId} като приятел!` };
  }

  public createParty(): string {
    this.data.party.active = true;
    this.data.party.roomCode = generateRoomCode();
    this.data.party.leaderId = 'player';
    this.data.party.playerReady = true;
    return this.data.party.roomCode;
  }

  public joinPartyByCode(code: string): { ok: boolean; messageBg: string } {
    const norm = code.trim().toUpperCase();
    if (norm.length < 3) return { ok: false, messageBg: 'Въведи валиден Код за стая (напр. SB-7K9P).' };
    this.data.party.active = true;
    this.data.party.roomCode = norm;
    // Simulate joining an online friend's room
    const avail = this.getVisibleFriends().slice(0, 2);
    for (const f of avail) {
      if (!this.data.party.memberIds.includes(f.id)) {
        this.data.party.memberIds.push(f.id);
        f.inParty = true;
        f.ready = true;
      }
    }
    return { ok: true, messageBg: `Влезе в група ${norm} (${this.data.party.memberIds.length + 1} играчи)!` };
  }

  public inviteFriendToParty(friendId: string): { ok: boolean; messageBg: string } {
    const f = this.data.friends.find((x) => x.id === friendId);
    if (!f) return { ok: false, messageBg: 'Приятелят не е намерен.' };
    if (this.data.blockedIds.includes(f.id)) return { ok: false, messageBg: 'Този играч е блокиран.' };
    if (!this.data.party.active) this.createParty();
    if (this.data.party.memberIds.includes(f.id)) {
      return { ok: false, messageBg: `${f.nickname} вече е в групата!` };
    }
    if (this.data.party.memberIds.length >= 3) {
      return { ok: false, messageBg: 'Групата е пълна (макс. 4 играчи).' };
    }
    this.data.party.memberIds.push(f.id);
    f.inParty = true;
    f.ready = true;
    return { ok: true, messageBg: `${f.nickname}${f.tagId} прие поканата и влезе в групата!` };
  }

  public removeFriendFromParty(friendId: string): void {
    this.data.party.memberIds = this.data.party.memberIds.filter((id) => id !== friendId);
    const f = this.data.friends.find((x) => x.id === friendId);
    if (f) f.inParty = false;
  }

  public togglePlayerReady(): boolean {
    this.data.party.playerReady = !this.data.party.playerReady;
    return this.data.party.playerReady;
  }

  public leaveParty(): void {
    for (const f of this.data.friends) f.inParty = false;
    this.data.party.memberIds = [];
    this.data.party.active = false;
    this.data.party.playerReady = true;
  }

  public createClan(rawName: string, rawTag: string, iconId: number, playerTrophies: number): { ok: boolean; messageBg: string } {
    const cleanName = sanitizeUserText(rawName, '', 20);
    if (cleanName.rejected) {
      return {
        ok: false,
        messageBg: containsProfanity(rawName)
          ? 'Името на клана съдържа непозволени думи!'
          : 'Името на клана трябва да е между 2 и 20 символа.',
      };
    }
    const tagTrim = rawTag.trim().toUpperCase().replace(/[^A-ZА-Я0-9]/g, '').slice(0, 5);
    if (tagTrim.length < 2 || containsProfanity(tagTrim)) {
      return { ok: false, messageBg: 'Тагът на клана трябва да е 2–5 чисти символа (напр. SHM).' };
    }
    this.data.clan = {
      id: `clan_${Date.now()}`,
      name: cleanName.value,
      tag: tagTrim,
      iconId: iconId % CLAN_ICONS.length,
      trophies: playerTrophies + 380,
      members: [
        { id: 'player', name: this.getDisplayTag(), role: 'Лидер', trophies: playerTrophies, online: true },
        { id: 'fr_1', name: 'НеонВиктор#7124', role: 'Офицер', trophies: 142, online: true },
        { id: 'fr_2', name: 'СкейтМира#3390', role: 'Боец', trophies: 118, online: true },
      ],
    };
    return { ok: true, messageBg: `Клан [${tagTrim}] ${cleanName.value} е създаден!` };
  }

  public joinPresetClan(clanId: string, playerTrophies: number): { ok: boolean; messageBg: string } {
    const preset = AVAILABLE_CLANS.find((c) => c.id === clanId);
    if (!preset) return { ok: false, messageBg: 'Кланът не е намерен.' };
    this.data.clan = {
      id: preset.id,
      name: preset.name,
      tag: preset.tag,
      iconId: preset.iconId,
      trophies: preset.trophies + playerTrophies,
      members: [
        { id: 'fr_5', name: 'ТурбоЖоро#2048', role: 'Лидер', trophies: 234, online: true },
        { id: 'fr_3', name: 'КиберДани#8841', role: 'Офицер', trophies: 196, online: true },
        { id: 'fr_6', name: 'СянкаКатя#6673', role: 'Боец', trophies: 165, online: true },
        { id: 'player', name: this.getDisplayTag(), role: 'Боец', trophies: playerTrophies, online: true },
      ],
    };
    return { ok: true, messageBg: `Присъедини се към [${preset.tag}] ${preset.name}!` };
  }

  public leaveClan(): void {
    this.data.clan = null;
  }

  public handleInboxMessage(id: string, accept: boolean, playerTrophies: number): string {
    const msg = this.data.inbox.find((m) => m.id === id);
    if (!msg) return '';
    msg.read = true;
    msg.handled = true;
    if (!accept) return 'Поканата е отказана.';
    if (msg.type === 'party_invite') {
      const res = this.inviteFriendToParty(msg.fromId);
      return res.messageBg;
    }
    if (msg.type === 'clan_invite') {
      const res = this.joinPresetClan('clan_shm', playerTrophies);
      return res.messageBg;
    }
    return 'Съобщението е потвърдено.';
  }

  public getUnreadInboxCount(): number {
    return this.data.inbox.filter((m) => !m.handled).length + (this.canClaimDaily() ? 1 : 0);
  }

  public reportPlayer(playerId: string, playerName: string): string {
    if (!this.data.reportedIds.includes(playerId)) {
      this.data.reportedIds.push(playerId);
    }
    return `Доклад за ${playerName} е изпратен за проверка.`;
  }

  public blockPlayer(playerId: string, playerName: string): string {
    if (!this.data.blockedIds.includes(playerId)) {
      this.data.blockedIds.push(playerId);
    }
    this.removeFriendFromParty(playerId);
    return `${playerName} е блокиран и скрит от твоите списъци.`;
  }

  public getLeaderboards(playerTrophies: number, playerHouseStage: number): {
    byTrophies: LeaderboardEntry[];
    byHouses: LeaderboardEntry[];
  } {
    const pool: LeaderboardEntry[] = [
      {
        id: 'player',
        name: this.getDisplayTag(),
        clanTag: this.data.clan?.tag,
        trophies: playerTrophies,
        houseStage: playerHouseStage,
        isPlayer: true,
        isFriend: false,
      },
      ...this.getVisibleFriends().map((f) => ({
        id: f.id,
        name: `${f.nickname}${f.tagId}`,
        clanTag: f.clanTag,
        trophies: f.trophies,
        houseStage: f.houseStage,
        isPlayer: false,
        isFriend: true,
      })),
      { id: 'lb_1', name: 'ХромКрал#9012', clanTag: 'SHM', trophies: 345, houseStage: 20, isPlayer: false, isFriend: false },
      { id: 'lb_2', name: 'МегаРонин#4410', clanTag: 'BGX', trophies: 298, houseStage: 19, isPlayer: false, isFriend: false },
      { id: 'lb_3', name: 'НеонПризма#1189', clanTag: 'NEO', trophies: 262, houseStage: 18, isPlayer: false, isFriend: false },
      { id: 'lb_4', name: 'УличенВолт#5032', clanTag: 'SHM', trophies: 215, houseStage: 16, isPlayer: false, isFriend: false },
    ].filter((e) => !this.data.blockedIds.includes(e.id));

    return {
      byTrophies: [...pool].sort((a, b) => b.trophies - a.trophies).slice(0, 10),
      byHouses: [...pool].sort((a, b) => b.houseStage - a.houseStage || b.trophies - a.trophies).slice(0, 10),
    };
  }
}

export const SOCIAL = new SocialManager();

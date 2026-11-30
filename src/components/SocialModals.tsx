import React, { useState } from 'react';
import {
  Award,
  Backpack,
  Ban,
  Check,
  Coins,
  Crown,
  Flag,
  Gift,
  Mail,
  Shield,
  Swords,
  Trophy,
  UserPlus,
  Users,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import { COMBAT_MAPS, COMBAT_MODES } from '../game/combat';
import { HudSnapshot, MAIN } from '../game/main';
import {
  AVAILABLE_CLANS,
  CLAN_ICONS,
  DAILY_REWARDS,
  SOCIAL,
} from '../game/social';

// ----------------------------------------------------------------------------
// 1. PROFILE MODAL (Nickname#ID, Profanity Filter, Stats)
// ----------------------------------------------------------------------------
export const ProfileModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const [nickInput, setNickInput] = useState(snap.social.nickname);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = MAIN.updateNickname(nickInput);
    setFeedback({ ok: res.ok, msg: res.reasonBg });
  };

  return (
    <div
      data-testid="profile-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="comic-panel w-full max-w-md rounded-xl p-5">
        <div className="mb-4 flex items-center justify-between border-b border-slate-700 pb-3">
          <div>
            <h2 className="font-display text-lg text-[#a3ff12]">ПРОФИЛ НА ИГРАЧА</h2>
            <p className="font-mono-num text-xs text-slate-300">
              {snap.social.clan ? `[${snap.social.clan.tag}] ` : ''}
              {snap.social.nickname}
              <span className="text-[#a3ff12]">{snap.social.tagId}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори профил"
            className="comic-btn flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label htmlFor="nickname-input" className="mb-1 block text-xs font-bold text-slate-300">
              Никнейм (показва се на Парцел #1, Кил-фийда и Класацията)
            </label>
            <div className="flex gap-2">
              <input
                id="nickname-input"
                type="text"
                maxLength={16}
                value={nickInput}
                onChange={(e) => setNickInput(e.target.value)}
                placeholder="Въведи никнейм..."
                className="flex-1 rounded-lg border border-slate-600 bg-[#0d1118] px-3 py-2 text-sm font-bold text-white outline-none focus:border-[#a3ff12]"
              />
              <button
                type="submit"
                className="comic-btn rounded-lg bg-[#a3ff12] px-4 py-2 font-display text-xs text-[#090d12]"
              >
                ЗАПАЗИ
              </button>
            </div>
            {feedback && (
              <p className={`mt-1.5 text-xs font-bold ${feedback.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                {feedback.msg}
              </p>
            )}
          </div>
        </form>

        <div className="mt-4 grid grid-cols-3 gap-2 font-mono-num text-center">
          <div className="rounded-lg border border-slate-700 bg-[#141a24] p-2.5">
            <div className="text-[10px] text-slate-400">ОБЩО КУПИ</div>
            <div className="mt-0.5 text-base font-extrabold text-[#facc15]">{snap.totalTrophies}</div>
          </div>
          <div className="rounded-lg border border-slate-700 bg-[#141a24] p-2.5">
            <div className="text-[10px] text-slate-400">КЪЩА</div>
            <div className="mt-0.5 text-base font-extrabold text-[#a3ff12]">
              Ет. {snap.profile.house.stage}/20
            </div>
          </div>
          <div className="rounded-lg border border-slate-700 bg-[#141a24] p-2.5">
            <div className="text-[10px] text-slate-400">ПРИЯТЕЛИ</div>
            <div className="mt-0.5 text-base font-extrabold text-sky-400">
              {SOCIAL.getVisibleFriends().length}
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-slate-700 bg-[#10151f] p-3 text-xs text-slate-300">
          <div className="font-bold text-white">Статус на акаунта</div>
          <div className="mt-0.5 text-[11px] text-slate-400">{snap.authLabelBg}</div>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 2. FRIENDS & PARTY MODAL (6 Online Friends, Add #ID, Room Code, Report/Block)
// ----------------------------------------------------------------------------
export const FriendsPartyModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const visibleFriends = SOCIAL.getVisibleFriends();
  const partyFriends = SOCIAL.getPartyFriends();
  const party = snap.social.party;

  return (
    <div
      data-testid="friends-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3"
    >
      <div className="comic-panel flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border-teal-400">
        <div className="flex items-center justify-between border-b border-slate-700 bg-[#101621] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-teal-400" />
            <div>
              <h2 className="font-display text-lg text-teal-300">ПРИЯТЕЛИ И ГРУПА (PARTY)</h2>
              <p className="text-xs text-slate-400">
                Приятелите в групата ти заемат съседни парцели (#2, #3...) в града и влизат в твоя отбор в Дуо / 3v3 / 12v12!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори приятели"
            className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="custom-scroll grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-12">
          {/* Left: Active Party & Room Code */}
          <div className="space-y-3 lg:col-span-5">
            <div className="rounded-xl border border-teal-500/50 bg-[#111c24] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm text-teal-300">АКТИВНА ГРУПА</span>
                <span className="font-mono-num text-xs font-extrabold text-[#a3ff12]">
                  {1 + partyFriends.length} / 4
                </span>
              </div>

              {party.active ? (
                <div className="mt-2.5 space-y-2.5">
                  <div className="flex items-center justify-between rounded-lg border border-slate-700 bg-[#0d121a] px-3 py-2">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">КОД ЗА СТАЯ</div>
                      <div className="font-mono-num text-base font-extrabold text-[#a3ff12]">
                        {party.roomCode}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => MAIN.togglePartyReady()}
                      className={`comic-btn rounded-lg px-3 py-1.5 text-xs font-extrabold ${
                        party.playerReady
                          ? 'bg-[#22c55e] text-[#06140a]'
                          : 'bg-amber-500 text-slate-950'
                      }`}
                    >
                      {party.playerReady ? 'ГОТОВ ✓' : 'НЕ СЪМ ГОТОВ'}
                    </button>
                  </div>

                  {/* Party Members List */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between rounded-lg border border-[#a3ff12]/40 bg-[#16221c] px-3 py-1.5 text-xs">
                      <span className="font-bold text-white">
                        👑 {snap.social.nickname}
                        {snap.social.tagId} (Ти)
                      </span>
                      <span className="text-[10px] font-bold text-[#a3ff12]">
                        {party.playerReady ? 'ГОТОВ' : 'ЧАКА'}
                      </span>
                    </div>
                    {partyFriends.map((pf, idx) => (
                      <div
                        key={pf.id}
                        className="flex items-center justify-between rounded-lg border border-teal-500/40 bg-[#132229] px-3 py-1.5 text-xs"
                      >
                        <div>
                          <span className="font-bold text-teal-200">
                            ★ {pf.nickname}
                            {pf.tagId}
                          </span>
                          <span className="ml-2 font-mono-num text-[10px] text-slate-400">
                            Парцел #{idx + 2}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => MAIN.removeFriendFromParty(pf.id)}
                          className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-red-300 hover:bg-red-900/60"
                        >
                          Премахни
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => MAIN.openCombatLobby()}
                      className="comic-btn flex-1 rounded-lg bg-[#dc2626] py-2 font-display text-xs text-white"
                    >
                      КЪМ БОЙНО ЛОБИ
                    </button>
                    <button
                      type="button"
                      onClick={() => MAIN.leaveParty()}
                      className="comic-btn rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-700"
                    >
                      Излез
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-2.5 space-y-2.5">
                  <p className="text-xs text-slate-300">
                    Създай група с Код за стая или покани онлайн приятели от списъка вдясно.
                  </p>
                  <button
                    type="button"
                    data-testid="create-party-btn"
                    onClick={() => MAIN.createParty()}
                    className="comic-btn w-full rounded-lg bg-teal-400 py-2.5 font-display text-xs text-slate-950"
                  >
                    СЪЗДАЙ ГРУПА (КОД ЗА СТАЯ)
                  </button>
                </div>
              )}
            </div>

            {/* Join Room by Code */}
            <div className="rounded-xl border border-slate-700 bg-[#141a24] p-3.5">
              <div className="mb-1.5 text-xs font-bold text-slate-200">Влез с Код за стая</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder="Напр. SB-7K9P"
                  className="flex-1 rounded-lg border border-slate-600 bg-[#0d1118] px-3 py-1.5 font-mono-num text-xs font-bold text-white outline-none focus:border-teal-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    MAIN.joinPartyByCode(roomCodeInput);
                    setRoomCodeInput('');
                  }}
                  className="comic-btn rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-600"
                >
                  Влез
                </button>
              </div>
            </div>

            {/* Add Friend by Nick / #ID */}
            <div className="rounded-xl border border-slate-700 bg-[#141a24] p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-200">
                <UserPlus className="h-3.5 w-3.5 text-[#a3ff12]" />
                Добави приятел по Ник или #ID
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Напр. Макс#4520"
                  className="flex-1 rounded-lg border border-slate-600 bg-[#0d1118] px-3 py-1.5 text-xs font-bold text-white outline-none focus:border-[#a3ff12]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const res = MAIN.addFriend(searchQuery);
                    if (res.ok) setSearchQuery('');
                  }}
                  className="comic-btn rounded-lg bg-[#a3ff12] px-3 py-1.5 text-xs font-extrabold text-[#090d12]"
                >
                  Добави
                </button>
              </div>
            </div>
          </div>

          {/* Right: 6+ Online Friends List */}
          <div className="space-y-2 lg:col-span-7">
            <div className="flex items-center justify-between text-xs font-bold text-slate-300">
              <span>ОНЛАЙН ПРИЯТЕЛИ ({visibleFriends.length})</span>
              <span className="text-[11px] text-teal-400">Готови за град и арена</span>
            </div>

            <div className="space-y-2">
              {visibleFriends.map((f) => {
                const inParty = party.memberIds.includes(f.id);
                return (
                  <div
                    key={f.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 ${
                      inParty ? 'border-teal-400/70 bg-[#12232b]' : 'border-slate-700 bg-[#141a24]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                        <span className="font-display text-sm text-white">
                          {f.clanTag ? `[${f.clanTag}] ` : ''}
                          {f.nickname}
                        </span>
                        <span className="font-mono-num text-xs text-slate-400">{f.tagId}</span>
                      </div>
                      <div className="mt-0.5 font-mono-num text-[11px] text-slate-400">
                        🏆 {f.trophies} Купи · Къща Етап {f.houseStage}/20
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {inParty ? (
                        <button
                          type="button"
                          onClick={() => MAIN.removeFriendFromParty(f.id)}
                          className="comic-btn rounded-lg bg-slate-700 px-2.5 py-1.5 text-[11px] font-bold text-teal-300"
                        >
                          В групата ✓
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid={`invite-friend-${f.id}`}
                          onClick={() => MAIN.inviteFriendToParty(f.id)}
                          className="comic-btn rounded-lg bg-teal-400 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-950"
                        >
                          Покани в група
                        </button>
                      )}
                      <button
                        type="button"
                        title="Докладвай играч"
                        onClick={() => MAIN.reportPlayer(f.id, `${f.nickname}${f.tagId}`)}
                        className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:border-amber-400 hover:text-amber-300"
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Блокирай играч"
                        onClick={() => MAIN.blockPlayer(f.id, `${f.nickname}${f.tagId}`)}
                        className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:border-red-500 hover:text-red-400"
                      >
                        <Ban className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 3. CLAN MODAL (Create / Join Clan, Name, [TAG], Icon, Member List)
// ----------------------------------------------------------------------------
export const ClanModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const [clanName, setClanName] = useState('');
  const [clanTag, setClanTag] = useState('');
  const [iconId, setIconId] = useState(0);
  const clan = snap.social.clan;

  return (
    <div
      data-testid="clan-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3"
    >
      <div className="comic-panel flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border-amber-400">
        <div className="flex items-center justify-between border-b border-slate-700 bg-[#121620] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Crown className="h-5 w-5 text-[#facc15]" />
            <div>
              <h2 className="font-display text-lg text-[#facc15]">КЛАН SHAMABOND</h2>
              <p className="text-xs text-slate-400">
                Създай свой клан или се присъедини за Кланова Война 12v12!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори клан"
            className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="custom-scroll flex-1 overflow-y-auto p-5">
          {clan ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/50 bg-[#1a1812] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#facc15] bg-[#0d1118] text-2xl">
                    {CLAN_ICONS[clan.iconId % CLAN_ICONS.length]}
                  </div>
                  <div>
                    <div className="font-display text-lg text-white">
                      <span className="text-[#facc15]">[{clan.tag}]</span> {clan.name}
                    </div>
                    <div className="font-mono-num text-xs text-slate-300">
                      🏆 {clan.trophies} Кланови Купи · {clan.members.length} членове
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => MAIN.openCombatLobby()}
                    className="comic-btn rounded-lg bg-[#dc2626] px-3.5 py-2 font-display text-xs text-white"
                  >
                    12v12 ВОЙНА
                  </button>
                  <button
                    type="button"
                    onClick={() => MAIN.leaveClan()}
                    className="comic-btn rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-red-300 hover:bg-red-950"
                  >
                    Напусни клана
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold uppercase text-slate-400">Списък с членове</div>
                <div className="space-y-1.5">
                  {clan.members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-lg border border-slate-700 bg-[#141a24] px-3.5 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${m.online ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                        <span className="font-bold text-white">{m.name}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-[#a3ff12]">
                          {m.role}
                        </span>
                      </div>
                      <span className="font-mono-num font-bold text-[#facc15]">🏆 {m.trophies}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Create Clan */}
              <div className="rounded-xl border border-slate-700 bg-[#141a24] p-4">
                <h3 className="font-display text-sm text-[#a3ff12]">СЪЗДАЙ НОВ КЛАН</h3>
                <div className="mt-3 space-y-2.5">
                  <input
                    type="text"
                    maxLength={20}
                    value={clanName}
                    onChange={(e) => setClanName(e.target.value)}
                    placeholder="Име на клана (напр. Улични Лъвове)"
                    className="w-full rounded-lg border border-slate-600 bg-[#0d1118] px-3 py-2 text-xs font-bold text-white outline-none focus:border-[#a3ff12]"
                  />
                  <input
                    type="text"
                    maxLength={5}
                    value={clanTag}
                    onChange={(e) => setClanTag(e.target.value.toUpperCase())}
                    placeholder="Таг [TAG] (2-5 букви, напр. LION)"
                    className="w-full rounded-lg border border-slate-600 bg-[#0d1118] px-3 py-2 font-mono-num text-xs font-bold text-white outline-none focus:border-[#a3ff12]"
                  />
                  <div>
                    <div className="mb-1 text-[11px] font-bold text-slate-400">Избери икона:</div>
                    <div className="flex flex-wrap gap-1.5">
                      {CLAN_ICONS.map((ic, idx) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => setIconId(idx)}
                          className={`flex h-9 w-9 items-center justify-center rounded-lg border text-lg ${
                            iconId === idx
                              ? 'border-[#a3ff12] bg-[#1a291f]'
                              : 'border-slate-700 bg-[#0d1118]'
                          }`}
                        >
                          {ic}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const res = MAIN.createClan(clanName, clanTag, iconId);
                      if (res.ok) {
                        setClanName('');
                        setClanTag('');
                      }
                    }}
                    className="comic-btn w-full rounded-lg bg-[#a3ff12] py-2.5 font-display text-xs text-[#090d12]"
                  >
                    СЪЗДАЙ КЛАН
                  </button>
                </div>
              </div>

              {/* Join Existing Clans */}
              <div className="space-y-2.5">
                <h3 className="font-display text-sm text-[#facc15]">ПРИСЪЕДИНИ СЕ КЪМ КЛАН</h3>
                {AVAILABLE_CLANS.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-700 bg-[#141a24] p-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0d1118] text-xl">
                        {CLAN_ICONS[c.iconId % CLAN_ICONS.length]}
                      </span>
                      <div>
                        <div className="font-display text-xs text-white">
                          <span className="text-[#facc15]">[{c.tag}]</span> {c.name}
                        </div>
                        <div className="font-mono-num text-[11px] text-slate-400">
                          🏆 {c.trophies} Купи · {c.memberCount} бойци
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => MAIN.joinPresetClan(c.id)}
                      className="comic-btn rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950"
                    >
                      Влез
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 4. INBOX + 7-DAY DAILY LOGIN BONUS MODAL
// ----------------------------------------------------------------------------
export const InboxDailyModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const claimedCount = snap.social.dailyStreak;
  const nextDayIdx = claimedCount % 7;

  return (
    <div
      data-testid="inbox-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3"
    >
      <div className="comic-panel flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border-[#a3ff12]">
        <div className="flex items-center justify-between border-b border-slate-700 bg-[#10151f] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Mail className="h-5 w-5 text-[#a3ff12]" />
            <div>
              <h2 className="font-display text-lg text-[#a3ff12]">ПОЩА И 7-ДНЕВЕН БОНУС</h2>
              <p className="text-xs text-slate-400">
                Взимай награда всеки ден и управлявай покани за група и клан!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори поща"
            className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="custom-scroll flex-1 space-y-5 overflow-y-auto p-5">
          {/* 7-Day Daily Bonus Strip */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-sm text-[#facc15]">
                <Gift className="h-4 w-4" />
                <span>7-ДНЕВЕН БОНУС ЗА ВХОД (ДЕН {claimedCount}/7)</span>
              </div>
              <button
                type="button"
                data-testid="claim-daily-btn"
                disabled={!snap.canClaimDaily}
                onClick={() => MAIN.claimDailyBonus()}
                className={`comic-btn rounded-lg px-4 py-2 font-display text-xs ${
                  snap.canClaimDaily
                    ? 'bg-[#a3ff12] text-[#090d12] hover:bg-lime-300'
                    : 'cursor-not-allowed bg-slate-800 text-slate-400'
                }`}
              >
                {snap.canClaimDaily ? `ВЗЕМИ ДЕН ${nextDayIdx + 1}` : 'ВЗЕТ ЗА ДНЕС ✓'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {DAILY_REWARDS.map((dr, idx) => {
                const isClaimed = idx < claimedCount;
                const isToday = snap.canClaimDaily && idx === nextDayIdx;
                return (
                  <div
                    key={dr.day}
                    className={`rounded-lg border p-2.5 text-center ${
                      isToday
                        ? 'border-[#a3ff12] bg-[#17261b]'
                        : isClaimed
                        ? 'border-emerald-700/60 bg-emerald-950/30 opacity-80'
                        : 'border-slate-700 bg-[#141a24]'
                    }`}
                  >
                    <div className="font-display text-[11px] text-white">{dr.labelBg}</div>
                    <div className="mt-1 font-mono-num text-xs font-extrabold text-[#facc15]">
                      +{dr.coins} 💰
                    </div>
                    <div className="mt-0.5 font-mono-num text-[10px] text-slate-300">
                      Д:{dr.wood} · М:{dr.metal} · Ч:{dr.glass}
                    </div>
                    {dr.trophies && (
                      <div className="mt-0.5 font-mono-num text-[10px] font-bold text-[#a3ff12]">
                        +{dr.trophies} 🏆
                      </div>
                    )}
                    {isClaimed && (
                      <div className="mt-1 flex justify-center text-emerald-400">
                        <Check className="h-3.5 w-3.5" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Inbox Invites & System Messages */}
          <div>
            <h3 className="mb-2 font-display text-sm text-white">ПОКАНИ И СЪОБЩЕНИЯ</h3>
            <div className="space-y-2">
              {snap.social.inbox.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 ${
                    m.handled ? 'border-slate-800 bg-[#10141c] opacity-65' : 'border-slate-700 bg-[#141a24]'
                  }`}
                >
                  <div>
                    <div className="text-xs font-extrabold text-[#a3ff12]">{m.fromName}</div>
                    <div className="mt-0.5 text-xs text-slate-200">{m.textBg}</div>
                  </div>
                  {!m.handled ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => MAIN.handleInboxMessage(m.id, true)}
                        className="comic-btn rounded-lg bg-[#22c55e] px-3 py-1.5 text-xs font-extrabold text-[#06140a]"
                      >
                        Приеми
                      </button>
                      <button
                        type="button"
                        onClick={() => MAIN.handleInboxMessage(m.id, false)}
                        className="comic-btn rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300"
                      >
                        Откажи
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] font-bold text-slate-500">Обработено</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 5. LEADERBOARD MODAL (Top Trophies & Top Houses + Report/Block)
// ----------------------------------------------------------------------------
export const LeaderboardModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const [tab, setTab] = useState<'trophies' | 'houses'>('trophies');
  const boards = SOCIAL.getLeaderboards(snap.totalTrophies, snap.profile.house.stage);
  const rows = tab === 'trophies' ? boards.byTrophies : boards.byHouses;

  return (
    <div
      data-testid="leaderboard-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3"
    >
      <div className="comic-panel flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border-[#facc15]">
        <div className="flex items-center justify-between border-b border-slate-700 bg-[#10151f] px-5 py-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#facc15]" />
            <h2 className="font-display text-lg text-[#facc15]">КЛАСАЦИЯ НА МЕГАПОЛИСА</h2>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори класация"
            className="comic-btn flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-slate-800 bg-[#0f131b] px-5 py-2.5">
          <button
            type="button"
            onClick={() => setTab('trophies')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-extrabold ${
              tab === 'trophies' ? 'bg-[#facc15] text-[#090d12]' : 'bg-slate-800 text-slate-300'
            }`}
          >
            Топ Купи 🏆
          </button>
          <button
            type="button"
            onClick={() => setTab('houses')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-extrabold ${
              tab === 'houses' ? 'bg-[#a3ff12] text-[#090d12]' : 'bg-slate-800 text-slate-300'
            }`}
          >
            Топ Къщи 🏠
          </button>
        </div>

        <div className="custom-scroll flex-1 space-y-1.5 overflow-y-auto p-4">
          {rows.map((entry, idx) => (
            <div
              key={entry.id}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
                entry.isPlayer
                  ? 'border-[#a3ff12] bg-[#16261b]'
                  : 'border-slate-700 bg-[#141a24]'
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`font-display text-sm ${
                    idx === 0
                      ? 'text-[#facc15]'
                      : idx === 1
                      ? 'text-slate-200'
                      : idx === 2
                      ? 'text-amber-500'
                      : 'text-slate-400'
                  }`}
                >
                  #{idx + 1}
                </span>
                <div>
                  <div className="font-bold text-white">
                    {entry.clanTag ? `[${entry.clanTag}] ` : ''}
                    {entry.name} {entry.isPlayer && <span className="text-[#a3ff12]">(Ти)</span>}
                  </div>
                  <div className="font-mono-num text-[10px] text-slate-400">
                    Къща Етап {entry.houseStage}/20 · 🏆 {entry.trophies} Купи
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono-num text-sm font-extrabold text-[#facc15]">
                  {tab === 'trophies' ? `🏆 ${entry.trophies}` : `Ет. ${entry.houseStage}/20`}
                </span>
                {!entry.isPlayer && (
                  <>
                    <button
                      type="button"
                      title="Докладвай"
                      onClick={() => MAIN.reportPlayer(entry.id, entry.name)}
                      className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-400 hover:text-amber-300"
                    >
                      <Flag className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Блокирай"
                      onClick={() => MAIN.blockPlayer(entry.id, entry.name)}
                      className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-400 hover:text-red-400"
                    >
                      <Ban className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 6. BACKPACK MODAL (2 Columns: At-Risk Backpack 30% vs 100% Protected Safe)
// ----------------------------------------------------------------------------
export const BackpackModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const bag = snap.profile.bag;
  const safe = snap.profile.house.safe;

  const items: Array<{ key: keyof typeof bag; labelBg: string; color: string }> = [
    { key: 'coins', labelBg: 'Монети', color: 'text-[#facc15]' },
    { key: 'wood', labelBg: 'Дъски', color: 'text-orange-300' },
    { key: 'bricks', labelBg: 'Тухли', color: 'text-rose-300' },
    { key: 'metal', labelBg: 'Метал', color: 'text-sky-300' },
    { key: 'chips', labelBg: 'Неонови чипове', color: 'text-[#a3ff12]' },
    { key: 'barter', labelBg: 'Бартерни предмети', color: 'text-purple-300' },
    { key: 'food', labelBg: 'Улична храна', color: 'text-amber-300' },
  ];

  return (
    <div
      data-testid="backpack-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3"
    >
      <div className="comic-panel flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border-amber-400">
        <div className="flex items-center justify-between border-b border-slate-700 bg-[#10151f] px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Backpack className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg text-amber-300">РАНИЦА И ЛИЧЕН СЕЙФ</h2>
              <p className="text-xs text-slate-400">
                Прибирай ценните материали в Биометричния Сейф в Къщата (Етап 11+), за да ги запазиш при смърт!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => MAIN.closeModal()}
            aria-label="Затвори раница"
            className="comic-btn flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="custom-scroll grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2">
          {/* Column 1: Backpack (30% Risk on Death) */}
          <div className="rounded-xl border-2 border-red-500/45 bg-[#1b1216] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-sm text-red-300">В РАНИЦАТА</span>
              <span className="rounded bg-red-950 px-2 py-0.5 text-[10px] font-extrabold text-red-300">
                30% риск при смърт
              </span>
            </div>
            <div className="space-y-2">
              {items.map((it) => (
                <div
                  key={it.key}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#12161f] px-3 py-2 text-xs"
                >
                  <span className="font-bold text-slate-200">{it.labelBg}</span>
                  <span className={`font-mono-num text-sm font-extrabold ${it.color}`}>
                    {bag[it.key]}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={bag.food <= 0}
              onClick={() => MAIN.eatStreetFood()}
              className={`comic-btn mt-3 flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-extrabold ${
                bag.food > 0
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'cursor-not-allowed bg-slate-800 text-slate-500'
              }`}
            >
              <Utensils className="h-4 w-4" />
              Изяж храна (+45% Глад · +60 HP) [{bag.food}]
            </button>
          </div>

          {/* Column 2: Personal Safe (100% Protected) */}
          <div className="rounded-xl border-2 border-emerald-500/45 bg-[#101c16] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-sm text-emerald-300">
                <Shield className="h-4 w-4" />
                В ЛИЧНИЯ СЕЙФ
              </span>
              <span className="rounded bg-emerald-950 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                100% защитени
              </span>
            </div>
            <div className="space-y-2">
              {items.map((it) => (
                <div
                  key={it.key}
                  className="flex items-center justify-between rounded-lg border border-emerald-900/50 bg-[#0f1713] px-3 py-2 text-xs"
                >
                  <span className="font-bold text-slate-200">{it.labelBg}</span>
                  <span className="font-mono-num text-sm font-extrabold text-emerald-400">
                    {safe[it.key]}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-slate-400">
              {snap.profile.house.stage >= 11
                ? 'Биометричният Сейф е активен в Къщата ти (Парцел #1).'
                : `Сейфът се отключва на Къща Етап 11 (сега: Етап ${snap.profile.house.stage}).`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// 7. MATCHMAKING QUEUE MODAL (10s Countdown + Auto-Fill Bots + Quick Start)
// ----------------------------------------------------------------------------
export const MatchQueueModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const q = snap.matchQueue;
  if (!q) return null;

  const modeDef = COMBAT_MODES[q.mode];
  const mapLabel =
    q.mode === 'clan12v12'
      ? COMBAT_MAPS.clan_war.nameBg
      : q.mapChoice === 'random'
      ? 'Случайна Карта'
      : COMBAT_MAPS[q.mapChoice].nameBg;
  const remaining = Math.max(0, Math.ceil(q.maxSeconds - q.elapsed));
  const pct = Math.min(100, Math.round((q.elapsed / q.maxSeconds) * 100));

  return (
    <div
      data-testid="match-queue-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
    >
      <div className="comic-panel w-full max-w-md rounded-xl border-[#a3ff12] p-6 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#a3ff12] bg-[#142019]">
          <Swords className="h-7 w-7 animate-pulse text-[#a3ff12]" />
        </div>
        <h2 className="font-display text-xl text-[#a3ff12]">ТЪРСЕНЕ НА МАЧ...</h2>
        <p className="mt-1 text-xs font-bold text-white">
          {modeDef.titleBg} · {mapLabel}
        </p>

        <div className="mt-4 rounded-xl border border-slate-700 bg-[#10151f] p-4">
          <div className="font-mono-num text-2xl font-extrabold text-white">
            {q.foundPlayers} / {q.targetPlayers}
          </div>
          <div className="text-[11px] text-slate-400">
            Намерени играчи · Старт с ботове след {remaining}с
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full border border-black bg-slate-900">
            <div className="h-full bg-[#a3ff12] transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            data-testid="quick-start-bots-btn"
            onClick={() => MAIN.quickStartWithBots()}
            className="comic-btn flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#a3ff12] py-3 font-display text-xs text-[#090d12] hover:bg-lime-300"
          >
            <Zap className="h-4 w-4" />
            БЪРЗ СТАРТ С БОТОВЕ
          </button>
          <button
            type="button"
            onClick={() => MAIN.cancelMatchmaking()}
            className="comic-btn rounded-lg bg-slate-800 px-4 py-3 text-xs font-bold text-slate-300 hover:bg-slate-700"
          >
            Отказ
          </button>
        </div>
      </div>
    </div>
  );
};

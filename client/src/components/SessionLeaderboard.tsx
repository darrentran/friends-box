import { useEffect, useState } from 'react';
import {
  GAME_MODES,
  GAME_MODE_MAP,
  MINIGAME_MAP,
  type GameMode,
  type HallOfFameData,
  type MinigameId,
  type RoomState,
  type SessionLeaderboardEntry,
} from '@friends-box/shared';
import { AvatarArt } from './AvatarArt';
import { MinigameIcon } from './MinigameIcon';

export function getModeEmoji(mode: GameMode): string {
  if (mode === 'blitz') return '⚡';
  if (mode === 'full') return '🏆';
  return '♾️';
}

export function isActiveMinigameOver(room: RoomState): boolean {
  if (room.phase !== 'in_game') return false;
  if (room.wordChain?.phase === 'game_over') return true;
  if (room.benchmark?.phase === 'game_over') return true;
  if (room.pokePrice?.phase === 'game_over') return true;
  if (room.edmontonTap?.phase === 'game_over') return true;
  if (room.perceptle?.phase === 'game_over') return true;
  if (room.dinoRun?.phase === 'game_over') return true;
  if (room.captchaDuel?.phase === 'game_over') return true;
  if (room.pictionary?.phase === 'game_over') return true;
  if (room.blackjack?.phase === 'game_over') return true;
  if (room.poker?.phase === 'game_over') return true;
  if (room.mines?.phase === 'game_over') return true;
  if (room.rocketCrash?.phase === 'game_over') return true;
  if (room.songBlitz?.phase === 'game_over') return true;
  if (room.higherLower?.phase === 'game_over') return true;
  if (room.colorMatch?.phase === 'game_over') return true;
  if (room.garticPhone?.phase === 'game_over') return true;
  if (room.bluffBox?.phase === 'game_over') return true;
  if (room.vibeCheck?.phase === 'game_over') return true;
  if (room.triviaShowdown?.phase === 'game_over') return true;
  if (room.knockoutArena?.phase === 'game_over') return true;
  return false;
}

export function getNextFullTourGame(room: RoomState): MinigameId | null {
  if (room.session.mode !== 'full') return null;
  return (
    room.session.queue.find((id) => !room.session.playedMinigameIds.includes(id)) ??
    null
  );
}

export function formatSessionBadge(room: RoomState): string {
  const { mode, gamesCompleted, targetGames } = room.session;
  const def = GAME_MODE_MAP[mode];
  const emoji = getModeEmoji(mode);
  if (targetGames !== null) {
    const currentDisplay =
      room.phase === 'in_game' && !room.session.currentGameRecorded
        ? Math.min(targetGames, gamesCompleted + 1)
        : gamesCompleted;
    return `${emoji} ${def.title.toUpperCase()} ${currentDisplay}/${targetGames}`;
  }
  return `${emoji} ${def.title.toUpperCase()} • ${gamesCompleted} PLAYED`;
}

interface GameModeSelectorProps {
  selectedMode: GameMode;
  canSelect: boolean;
  onSelect: (mode: GameMode) => void;
  compact?: boolean;
}

export function GameModeSelector({
  selectedMode,
  canSelect,
  onSelect,
  compact = false,
}: GameModeSelectorProps) {
  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#B9B4D9]">
          Game Mode
        </span>
        <span className="text-[11px] font-semibold text-[#9A93C2]">
          {canSelect ? 'Pick a session style' : 'Host or VIP chooses mode'}
        </span>
      </div>

      <div
        className={
          compact
            ? 'grid grid-cols-3 gap-2'
            : 'grid grid-cols-1 sm:grid-cols-3 gap-3'
        }
      >
        {GAME_MODES.map((mode) => {
          const isSelected = mode.id === selectedMode;
          return (
            <button
              key={mode.id}
              id={`game-mode-${mode.id}`}
              type="button"
              disabled={!canSelect}
              onClick={() => onSelect(mode.id)}
              aria-pressed={isSelected}
              className={`rounded-2xl transition-all duration-150 min-w-0 ${
                compact ? 'p-2 sm:p-2.5 text-center' : 'p-3.5 text-left'
              } ${canSelect ? 'cursor-pointer active:scale-[0.98]' : 'cursor-default'}`}
              style={{
                background: isSelected
                  ? `linear-gradient(145deg, ${mode.surface} 0%, #1F1B3E 100%)`
                  : 'rgba(21, 18, 43, 0.78)',
                border: isSelected
                  ? `2px solid ${mode.accent}`
                  : '1.5px solid rgba(255,255,255,0.1)',
                boxShadow: isSelected
                  ? `0 10px 24px rgba(0,0,0,0.35), 0 0 18px ${mode.accent}2E`
                  : 'none',
              }}
            >
              <div
                className={
                  compact
                    ? 'flex flex-col items-center text-center gap-1'
                    : 'flex items-center justify-between gap-2'
                }
              >
                <div
                  className={
                    compact
                      ? 'flex flex-col items-center text-center gap-0.5 min-w-0 w-full'
                      : 'flex items-center gap-1.5'
                  }
                >
                  <span className={compact ? 'text-lg leading-none' : 'text-xl'}>
                    {getModeEmoji(mode.id)}
                  </span>
                  <span
                    className={`font-display font-bold text-white leading-tight ${
                      compact ? 'text-xs sm:text-sm' : 'text-base sm:text-lg'
                    }`}
                  >
                    {mode.title}
                  </span>
                </div>
                <span
                  className={`rounded-full py-0.5 font-extrabold uppercase tracking-wider shrink-0 ${
                    compact ? 'px-1.5 text-[9px]' : 'px-2 text-[10px]'
                  }`}
                  style={{
                    backgroundColor: isSelected ? mode.accent : 'rgba(255,255,255,0.08)',
                    color: isSelected ? '#17122B' : '#C7C2E6',
                  }}
                >
                  {mode.subtitle}
                </span>
              </div>
              {!compact && (
                <p className="text-xs text-[#C7C2E6] mt-1.5 mb-0 leading-snug">
                  {mode.description}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export type LeaderboardTab = 'current' | GameMode | 'hall_of_fame';

interface SessionLeaderboardPanelProps {
  room: RoomState;
  highlightPlayerId?: string | null;
  compact?: boolean;
  showModeTabs?: boolean;
  showHistory?: boolean;
  defaultTab?: LeaderboardTab;
  refreshNonce?: number;
}

const RECORD_META: Array<{
  key: string;
  icon: string;
  label: string;
  accent: string;
}> = [
  { key: 'fastest_reaction', icon: '⚡', label: 'Fastest Reaction', accent: '#2CEAA3' },
  { key: 'highest_typing', icon: '⌨️', label: 'Fastest Typing', accent: '#4EA8FF' },
  { key: 'closest_yeg_pin', icon: '📍', label: 'Closest YEG Pin', accent: '#38BDF8' },
  { key: 'highest_perceptle', icon: '🎯', label: 'Top Perceptle', accent: '#A970FF' },
  { key: 'longest_dino', icon: '🦖', label: 'Longest Dino Run', accent: '#F59E0B' },
  { key: 'biggest_casino', icon: '🎰', label: 'Biggest Casino Profit', accent: '#FFC947' },
  { key: 'best_color_match', icon: '🎨', label: 'Top Color Match', accent: '#FF5C8A' },
  { key: 'best_bluff_box', icon: '🎭', label: 'Master Bluffer', accent: '#F43F5E' },
  { key: 'best_vibe_check', icon: '📡', label: 'Top Mind-Reader', accent: '#06B6D4' },
  { key: 'best_trivia_showdown', icon: '❓', label: 'Trivia Legend', accent: '#EAB308' },
  { key: 'most_knockouts', icon: '💥', label: 'Ring-Out Champ', accent: '#C026D3' },
];

export function SessionLeaderboardPanel({
  room,
  highlightPlayerId = null,
  compact = false,
  showModeTabs = true,
  showHistory = true,
  defaultTab = 'current',
  refreshNonce = 0,
}: SessionLeaderboardPanelProps) {
  const [tab, setTab] = useState<LeaderboardTab>(defaultTab);
  const [hallOfFame, setHallOfFame] = useState<HallOfFameData | null>(null);
  const [hofLoading, setHofLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (tab !== 'hall_of_fame') return;
    let cancelled = false;
    setHofLoading(true);
    fetch('/api/hall-of-fame')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { ok?: boolean; data?: HallOfFameData } | HallOfFameData | null) => {
        if (!cancelled) {
          const raw =
            payload && typeof payload === 'object' && 'data' in payload && payload.data
              ? payload.data
              : (payload as HallOfFameData | null);
          const safe: HallOfFameData | null = raw
            ? {
                updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
                topPlayers: Array.isArray(raw.topPlayers) ? raw.topPlayers : [],
                records: Array.isArray(raw.records) ? raw.records : [],
              }
            : null;
          setHallOfFame(safe);
          setHofLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setHofLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, room.session.gamesCompleted, refreshNonce]);

  const entries: SessionLeaderboardEntry[] =
    tab === 'hall_of_fame'
      ? []
      : tab === 'current'
        ? room.session.leaderboard
        : room.modeLeaderboards[tab];

  const activeModeLabel =
    tab === 'hall_of_fame'
      ? '🏛️ All-Time Hall of Fame'
      : tab === 'current'
        ? `${getModeEmoji(room.session.mode)} ${GAME_MODE_MAP[room.session.mode].title} Session`
        : `${getModeEmoji(tab)} ${GAME_MODE_MAP[tab].title} Mode Records`;

  const medalForRank = (idx: number) => {
    if (idx === 0) return '🥇';
    if (idx === 1) return '🥈';
    if (idx === 2) return '🥉';
    return `#${idx + 1}`;
  };

  return (
    <div className="w-full flex flex-col gap-3">
      {showModeTabs && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex flex-wrap items-center gap-1.5 rounded-2xl bg-[#15122B] border border-white/10 p-1">
            {(
              [
                { id: 'current', label: 'This Session' },
                { id: 'blitz', label: '⚡ Blitz' },
                { id: 'full', label: '🏆 Full' },
                { id: 'unlimited', label: '♾️ Unlimited' },
                { id: 'hall_of_fame', label: '🏛️ All-Time' },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors border-0 cursor-pointer ${
                    active
                      ? 'bg-[#FFC947] text-[#17122B]'
                      : 'bg-transparent text-[#B9B4D9] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <span className="text-[11px] font-semibold text-[#9A93C2]">
            {tab === 'hall_of_fame' ? 'Saved across party nights' : '1st +100 • 2nd +50 • 3rd +25'}
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#C7C2E6]">
          {activeModeLabel}
        </span>
        {tab === 'current' && (
          <span className="text-xs font-bold text-[#9A93C2]">
            {room.session.targetGames !== null
              ? `${room.session.gamesCompleted} / ${room.session.targetGames} games`
              : `${room.session.gamesCompleted} games played`}
          </span>
        )}
      </div>

      {tab === 'hall_of_fame' ? (
        hofLoading && !hallOfFame ? (
          <div className="rounded-2xl bg-[#15122B]/80 border border-white/10 p-5 text-center text-xs font-semibold text-[#9A93C2]">
            Loading Hall of Fame…
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* All-Time Records Grid */}
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#FFC947] mb-2">
                🌟 All-Time Records
              </div>
              <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3'}`}>
                {RECORD_META.map((meta) => {
                  const rec = hallOfFame?.records?.find((r) => r.key === meta.key) ?? null;
                  return (
                    <div
                      key={meta.key}
                      className="rounded-2xl bg-[#15122B]/90 border border-white/10 p-3 flex items-center gap-2.5"
                    >
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
                        style={{ backgroundColor: `${meta.accent}22` }}
                      >
                        {meta.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A93C2] truncate">
                          {meta.label}
                        </div>
                        {rec ? (
                          <>
                            <div
                              className="font-display text-base font-bold leading-tight truncate"
                              style={{ color: meta.accent }}
                            >
                              {rec.displayValue}
                            </div>
                            <div className="flex items-center gap-1 text-[11px] text-white/85 truncate mt-0.5">
                              <AvatarArt
                                avatarId={rec.avatarId}
                                size={16}
                                className="rounded-full shrink-0"
                              />
                              <span className="truncate font-semibold">{rec.playerName}</span>
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-[#6E6896] font-semibold mt-0.5">
                            Unclaimed
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* All-Time Top Players */}
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#C7C2E6] mb-2">
                👑 All-Time Top Players
              </div>
              {!hallOfFame || !Array.isArray(hallOfFame.topPlayers) || hallOfFame.topPlayers.length === 0 ? (
                <div className="rounded-2xl bg-[#15122B]/80 border border-white/10 p-4 text-center text-xs font-semibold text-[#9A93C2]">
                  Finish any minigame to carve your name into the Hall of Fame!
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {hallOfFame.topPlayers.slice(0, 10).map((p, idx) => (
                    <div
                      key={p.name}
                      className={`rounded-2xl flex items-center justify-between gap-3 border px-3.5 py-2.5 ${
                        idx === 0
                          ? 'bg-[#FFC947]/14 border-[#FFC947]/50'
                          : 'bg-[#171430]/90 border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-display text-base font-bold w-7 text-center text-[#FFC947] shrink-0">
                          {medalForRank(idx)}
                        </span>
                        <AvatarArt
                          avatarId={p.avatarId}
                          size={compact ? 30 : 34}
                          className="rounded-xl shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-white truncate">{p.name}</div>
                          <div className="text-[11px] text-[#A59FCE]">
                            🏆 {p.wins}W • {p.gamesPlayed} played
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-display text-lg font-bold text-[#2CEAA3] leading-none">
                          {p.points.toLocaleString()}
                        </div>
                        <div className="text-[9px] uppercase font-bold text-[#9A93C2]">pts</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )
      ) : entries.length === 0 ? (
        <div className="rounded-2xl bg-[#15122B]/80 border border-white/10 p-5 text-center text-xs font-semibold text-[#9A93C2]">
          No scores recorded yet for this mode — finish a minigame to get on the board!
        </div>
      ) : (() => {
        const isCompactCollapsible = compact && entries.length > 5;
        const isDenseFinaleGrid = !compact && entries.length > 6;
        const visibleEntries =
          isCompactCollapsible && !expanded ? entries.slice(0, 5) : entries;
        const containerClass = isCompactCollapsible
          ? expanded
            ? 'grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[38vh] overflow-y-auto pr-1'
            : 'grid grid-cols-1 sm:grid-cols-2 gap-1.5'
          : isDenseFinaleGrid
            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[38vh] overflow-y-auto pr-1'
            : 'flex flex-col gap-2';
        const isMiniCard = isCompactCollapsible || isDenseFinaleGrid;

        return (
          <div className="flex flex-col gap-2">
            <div className={containerClass}>
              {visibleEntries.map((entry, idx) => {
                const isMe = highlightPlayerId === entry.playerId;
                const isTop = idx === 0 && (entry.points > 0 || entry.wins > 0);
                return (
                  <div
                    key={entry.playerId}
                    className={`rounded-2xl flex items-center justify-between border transition-colors ${
                      isMiniCard
                        ? 'px-2.5 py-1.5 gap-2'
                        : compact
                          ? 'px-3 py-2 gap-3'
                          : 'px-4 py-3 gap-3'
                    } ${
                      isTop
                        ? 'bg-[#FFC947]/14 border-[#FFC947]/50'
                        : isMe
                          ? 'bg-[#4EA8FF]/14 border-[#4EA8FF]/45'
                          : 'bg-[#171430]/90 border-white/10'
                    }`}
                  >
                    <div className={`flex items-center min-w-0 ${isMiniCard ? 'gap-2' : 'gap-3'}`}>
                      <span
                        className={`font-display font-bold shrink-0 text-center ${
                          isMiniCard
                            ? 'w-5 text-xs sm:text-sm'
                            : compact
                              ? 'w-7 text-base'
                              : 'w-8 text-lg'
                        } ${isTop ? 'text-[#FFC947]' : 'text-[#C7C2E6]'}`}
                      >
                        {medalForRank(idx)}
                      </span>
                      <AvatarArt
                        avatarId={entry.avatarId}
                        size={isMiniCard ? 26 : compact ? 32 : 40}
                        className="rounded-xl shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span
                            className={`font-bold text-white truncate ${
                              isMiniCard
                                ? 'text-xs sm:text-sm'
                                : compact
                                  ? 'text-sm'
                                  : 'text-base'
                            }`}
                          >
                            {entry.name}
                          </span>
                          {isMe && (
                            <span className="rounded-full bg-[#4EA8FF]/25 text-[#9FD3FF] px-1.5 py-0.5 text-[9px] font-extrabold uppercase shrink-0">
                              You
                            </span>
                          )}
                        </div>
                        <div
                          className={`flex flex-wrap items-center gap-1 text-[#A59FCE] mt-0.5 ${
                            isMiniCard ? 'text-[10px]' : 'text-[11px] gap-1.5'
                          }`}
                        >
                          <span className="font-bold text-[#FFC947]">
                            🏆 {entry.wins}
                            {isMiniCard ? 'W' : entry.wins === 1 ? ' win' : ' wins'}
                          </span>
                          {!compact && !isDenseFinaleGrid && entry.secondPlaces > 0 && (
                            <span>• 🥈 {entry.secondPlaces}</span>
                          )}
                          {!compact && !isDenseFinaleGrid && entry.thirdPlaces > 0 && (
                            <span>• 🥉 {entry.thirdPlaces}</span>
                          )}
                          {!compact && !isDenseFinaleGrid && entry.wonMinigames.length > 0 && (
                            <span className="inline-flex items-center gap-1 ml-1">
                              {entry.wonMinigames.slice(-5).map((gid, i) => (
                                <span
                                  key={`${gid}-${i}`}
                                  title={`Won ${MINIGAME_MAP[gid]?.title ?? gid}`}
                                  className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-white/10"
                                >
                                  <MinigameIcon id={gid} size={14} />
                                </span>
                              ))}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`font-display font-bold leading-none ${
                          isMiniCard
                            ? 'text-sm sm:text-base'
                            : compact
                              ? 'text-lg'
                              : 'text-2xl'
                        } ${isTop ? 'text-[#FFC947]' : 'text-[#2CEAA3]'}`}
                      >
                        {entry.points.toLocaleString()}
                      </div>
                      <div className="text-[9px] font-bold uppercase tracking-wider text-[#9A93C2] mt-0.5">
                        pts
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {isCompactCollapsible && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="self-center rounded-full bg-white/8 hover:bg-white/15 border border-white/15 px-3.5 py-1 text-[11px] font-extrabold text-[#C7C2E6] hover:text-white transition-colors cursor-pointer"
              >
                {expanded ? 'Show top 5 ▴' : `Show all ${entries.length} players ▾`}
              </button>
            )}
          </div>
        );
      })()}

      {showHistory && tab === 'current' && room.session.history.length > 0 && (
        <div className="mt-1 pt-3 border-t border-white/10">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#9A93C2] mb-2">
            Completed Minigames
          </div>
          <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
            {room.session.history.map((item) => {
              const g = MINIGAME_MAP[item.minigameId];
              return (
                <div
                  key={`${item.gameNumber}-${item.minigameId}`}
                  className="rounded-xl bg-[#15122B]/85 border border-white/8 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-display font-bold text-[#9A93C2] shrink-0">
                      #{item.gameNumber}
                    </span>
                    <span className="shrink-0 inline-flex">
                      <MinigameIcon id={item.minigameId} size={18} />
                    </span>
                    <span className="font-bold text-white truncate">
                      {g?.title ?? item.minigameId}
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-1.5 text-right shrink-0 min-w-0">
                    <span
                      title={item.winnerNames.length > 0 ? item.winnerNames.join(' & ') : undefined}
                      className="font-bold text-[#FFC947] truncate max-w-[115px] sm:max-w-[180px]"
                    >
                      🏆 {item.winnerNames.length > 0 ? item.winnerNames.join(' & ') : '—'}
                    </span>
                    {item.winningDetail && (
                      <span className="text-[#9A93C2] shrink-0">({item.winningDetail})</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface SessionFinaleViewProps {
  room: RoomState;
  canControl: boolean;
  highlightPlayerId?: string | null;
  onPlayModeAgain: () => void;
  onReturnToLobby: () => void;
  compact?: boolean;
}

export function SessionFinaleView({
  room,
  canControl,
  highlightPlayerId = null,
  onPlayModeAgain,
  onReturnToLobby,
  compact = false,
}: SessionFinaleViewProps) {
  const modeDef = GAME_MODE_MAP[room.session.mode];
  const top3 = room.session.leaderboard.slice(0, 3);
  const champions = room.session.leaderboard.filter((e) =>
    room.session.leaderIds.includes(e.playerId)
  );

  // Podium visual order: 2nd (left), 1st (center), 3rd (right)
  const podiumSlots =
    top3.length >= 2
      ? [
          { entry: top3[1], place: 2, height: 'h-24', accent: '#C7C2E6', medal: '🥈' },
          { entry: top3[0], place: 1, height: 'h-32', accent: '#FFC947', medal: '👑' },
          ...(top3[2]
            ? [{ entry: top3[2], place: 3, height: 'h-20', accent: '#FF8A3D', medal: '🥉' }]
            : []),
        ]
      : top3.length === 1
        ? [{ entry: top3[0], place: 1, height: 'h-28', accent: '#FFC947', medal: '👑' }]
        : [];

  // Compute fun party superlative awards from session standings & history
  const superlatives = (() => {
    const awards: Array<{ icon: string; title: string; winner: string; detail: string }> = [];
    const lb = room.session.leaderboard;
    if (lb.length === 0) return awards;

    const casinoIds = new Set<MinigameId>(['blackjack', 'poker', 'mines', 'rocket-crash']);
    const speedIds = new Set<MinigameId>([
      'reaction-time',
      'typing-test',
      'dino-run',
      'captcha-duel',
      'knockout-arena',
    ]);
    const artIds = new Set<MinigameId>(['pictionary', 'gartic-phone', 'color-match']);
    const quizIds = new Set<MinigameId>([
      'word-chain',
      'poke-price',
      'higher-lower',
      'song-blitz',
      'trivia-showdown',
    ]);
    const socialIds = new Set<MinigameId>(['bluff-box', 'vibe-check']);

    const bestBySet = (set: Set<MinigameId>) => {
      let best: { name: string; count: number } | null = null;
      for (const e of lb) {
        const c = e.wonMinigames.filter((id) => set.has(id)).length;
        if (c > 0 && (!best || c > best.count)) best = { name: e.name, count: c };
      }
      return best;
    };

    const highRoller = bestBySet(casinoIds);
    if (highRoller) {
      awards.push({
        icon: '🎰',
        title: 'High Roller',
        winner: highRoller.name,
        detail: `${highRoller.count} casino win${highRoller.count === 1 ? '' : 's'}`,
      });
    }

    const speedDemon = bestBySet(speedIds);
    if (speedDemon) {
      awards.push({
        icon: '⚡',
        title: 'Speed Demon',
        winner: speedDemon.name,
        detail: `${speedDemon.count} speed/arcade win${speedDemon.count === 1 ? '' : 's'}`,
      });
    }

    const socialStar = bestBySet(socialIds);
    if (socialStar) {
      awards.push({
        icon: '🎭',
        title: 'Party Mind-Reader',
        winner: socialStar.name,
        detail: `${socialStar.count} bluff/vibe win${socialStar.count === 1 ? '' : 's'}`,
      });
    }

    const yegWinner = lb.find((e) => e.wonMinigames.includes('edmonton-tap'));
    if (yegWinner) {
      awards.push({
        icon: '📍',
        title: 'Certified YEG Local',
        winner: yegWinner.name,
        detail: 'Won YEG Map Tap',
      });
    }

    const artist = bestBySet(artIds);
    if (artist) {
      awards.push({
        icon: '🎨',
        title: 'Picasso of the Couch',
        winner: artist.name,
        detail: `${artist.count} creative win${artist.count === 1 ? '' : 's'}`,
      });
    }

    const quizWhiz = bestBySet(quizIds);
    if (quizWhiz) {
      awards.push({
        icon: '🧠',
        title: 'Big Brain',
        winner: quizWhiz.name,
        detail: `${quizWhiz.count} trivia/guess win${quizWhiz.count === 1 ? '' : 's'}`,
      });
    }

    const bridesmaid = [...lb]
      .filter((e) => e.secondPlaces > 0)
      .sort((a, b) => b.secondPlaces - a.secondPlaces || a.wins - b.wins)[0];
    if (bridesmaid && awards.length < 4) {
      awards.push({
        icon: '🥈',
        title: 'Always the Bridesmaid',
        winner: bridesmaid.name,
        detail: `${bridesmaid.secondPlaces}× 2nd place`,
      });
    }

    const comeback = [...lb]
      .filter((e) => e.wins === 0 && e.gamesPlayed > 0)
      .sort((a, b) => b.points - a.points)[0];
    if (comeback && awards.length < 4) {
      awards.push({
        icon: '🫶',
        title: 'Good Vibes MVP',
        winner: comeback.name,
        detail: `${comeback.points} pts — pure heart`,
      });
    }

    return awards.slice(0, 4);
  })();

  return (
    <section
      className={`w-full mx-auto flex flex-col gap-5 animate-pop-in ${
        compact ? 'max-w-md' : 'max-w-4xl'
      }`}
    >
      <div className="arcade-panel rounded-3xl p-5 sm:p-7 text-center">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider"
          style={{
            backgroundColor: `${modeDef.accent}24`,
            color: modeDef.accent,
            border: `1px solid ${modeDef.accent}55`,
          }}
        >
          {getModeEmoji(modeDef.id)} {modeDef.title} Session Complete •{' '}
          {room.session.gamesCompleted} {room.session.gamesCompleted === 1 ? 'Game' : 'Games'}
        </span>

        <h1 className="font-display text-3xl sm:text-5xl font-bold text-white mt-3 mb-1">
          {champions.length > 0 ? (
            <>
              <span className="text-[#FFC947]">
                {champions.length > 3
                  ? `${champions
                      .slice(0, 3)
                      .map((c) => c.name)
                      .join(', ')} +${champions.length - 3} more`
                  : champions.map((c) => c.name).join(' & ')}
              </span>{' '}
              {champions.length > 1 ? 'TIE FOR FIRST!' : 'TAKES THE CROWN!'}
            </>
          ) : (
            'FINAL LEADERBOARD'
          )}
        </h1>

        {podiumSlots.length > 0 && (
          <div className="mt-6 flex items-end justify-center gap-3 sm:gap-5">
            {podiumSlots.map((slot) => (
              <div
                key={slot.entry.playerId}
                className="flex flex-col items-center flex-1 max-w-[160px] min-w-0"
              >
                <div className="text-2xl mb-1">{slot.medal}</div>
                <AvatarArt
                  avatarId={slot.entry.avatarId}
                  size={slot.place === 1 ? (compact ? 60 : 76) : compact ? 48 : 60}
                  className="rounded-2xl shadow-lg ring-2"
                />
                <div className="font-bold text-white text-sm sm:text-base mt-2 truncate max-w-full">
                  {slot.entry.name}
                </div>
                <div className="text-xs font-extrabold text-[#FFC947]">
                  {slot.entry.points} pts • {slot.entry.wins}W
                </div>
                <div
                  className={`mt-2 w-full ${slot.height} rounded-t-2xl flex items-center justify-center font-display text-2xl sm:text-3xl font-bold`}
                  style={{
                    background: `linear-gradient(180deg, ${slot.accent}44 0%, rgba(21,18,43,0.9) 100%)`,
                    borderTop: `3px solid ${slot.accent}`,
                    color: slot.accent,
                  }}
                >
                  #{slot.place}
                </div>
              </div>
            ))}
          </div>
        )}

        {superlatives.length > 0 && (
          <div className="mt-6 pt-5 border-t border-white/10">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#FFC947] mb-2.5">
              ✨ Party Superlative Awards
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {superlatives.map((aw) => (
                <div
                  key={aw.title}
                  className="rounded-2xl bg-[#16132E]/90 border border-white/12 p-2.5 text-center"
                >
                  <div className="text-xl">{aw.icon}</div>
                  <div className="text-[11px] font-extrabold text-[#FFC947] leading-tight mt-0.5">
                    {aw.title}
                  </div>
                  <div className="text-xs font-bold text-white truncate mt-0.5">{aw.winner}</div>
                  <div className="text-[10px] text-[#9A93C2]">{aw.detail}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="arcade-panel rounded-3xl p-4 sm:p-6">
        <SessionLeaderboardPanel
          room={room}
          highlightPlayerId={highlightPlayerId}
          compact={compact}
          showModeTabs
          showHistory
        />
      </div>

      {canControl ? (
        <div
          className={`flex gap-3 ${
            compact ? 'flex-col safe-bottom' : 'flex-wrap items-center justify-between'
          }`}
        >
          <button
            id="session-over-lobby-btn"
            type="button"
            onClick={onReturnToLobby}
            className="btn-tactile btn-secondary rounded-2xl px-6 py-3.5 text-sm sm:text-base"
          >
            ← Switch Game Mode (Lobby)
          </button>
          <button
            id="session-over-play-again-btn"
            type="button"
            onClick={onPlayModeAgain}
            className="btn-tactile btn-primary-gold rounded-2xl px-7 py-3.5 text-base sm:text-lg"
          >
            PLAY {modeDef.title.toUpperCase()} AGAIN ▶
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-white/6 border border-white/10 p-3.5 text-center text-xs font-semibold text-[#B9B4D9] safe-bottom">
          Waiting for the Host or VIP to start a new session…
        </div>
      )}
    </section>
  );
}

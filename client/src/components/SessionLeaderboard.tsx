import { useState } from 'react';
import {
  GAME_MODES,
  GAME_MODE_MAP,
  MINIGAME_MAP,
  type GameMode,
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
              className={`text-left rounded-2xl transition-all duration-150 ${
                compact ? 'p-2.5 text-center' : 'p-3.5'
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
                    ? 'flex flex-col items-center gap-1'
                    : 'flex items-center justify-between gap-2'
                }
              >
                <div className="flex items-center gap-1.5">
                  <span className={compact ? 'text-lg' : 'text-xl'}>
                    {getModeEmoji(mode.id)}
                  </span>
                  <span className="font-display text-base sm:text-lg font-bold text-white leading-tight">
                    {mode.title}
                  </span>
                </div>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shrink-0"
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

type LeaderboardTab = 'current' | GameMode;

interface SessionLeaderboardPanelProps {
  room: RoomState;
  highlightPlayerId?: string | null;
  compact?: boolean;
  showModeTabs?: boolean;
  showHistory?: boolean;
  defaultTab?: LeaderboardTab;
}

export function SessionLeaderboardPanel({
  room,
  highlightPlayerId = null,
  compact = false,
  showModeTabs = true,
  showHistory = true,
  defaultTab = 'current',
}: SessionLeaderboardPanelProps) {
  const [tab, setTab] = useState<LeaderboardTab>(defaultTab);

  const entries: SessionLeaderboardEntry[] =
    tab === 'current' ? room.session.leaderboard : room.modeLeaderboards[tab];

  const activeModeLabel =
    tab === 'current'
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
            1st +100 • 2nd +50 • 3rd +25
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

      {entries.length === 0 ? (
        <div className="rounded-2xl bg-[#15122B]/80 border border-white/10 p-5 text-center text-xs font-semibold text-[#9A93C2]">
          No scores recorded yet for this mode — finish a minigame to get on the board!
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {entries.map((entry, idx) => {
            const isMe = highlightPlayerId === entry.playerId;
            const isTop = idx === 0 && (entry.points > 0 || entry.wins > 0);
            return (
              <div
                key={entry.playerId}
                className={`rounded-2xl flex items-center justify-between gap-3 border transition-colors ${
                  compact ? 'px-3 py-2' : 'px-4 py-3'
                } ${
                  isTop
                    ? 'bg-[#FFC947]/14 border-[#FFC947]/50'
                    : isMe
                      ? 'bg-[#4EA8FF]/14 border-[#4EA8FF]/45'
                      : 'bg-[#171430]/90 border-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`font-display font-bold shrink-0 text-center ${
                      compact ? 'w-7 text-base' : 'w-8 text-lg'
                    } ${isTop ? 'text-[#FFC947]' : 'text-[#C7C2E6]'}`}
                  >
                    {medalForRank(idx)}
                  </span>
                  <AvatarArt
                    avatarId={entry.avatarId}
                    size={compact ? 32 : 40}
                    className="rounded-xl shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`font-bold text-white truncate ${
                          compact ? 'text-sm' : 'text-base'
                        }`}
                      >
                        {entry.name}
                      </span>
                      {isMe && (
                        <span className="rounded-full bg-[#4EA8FF]/25 text-[#9FD3FF] px-1.5 py-0.5 text-[9px] font-extrabold uppercase">
                          You
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#A59FCE] mt-0.5">
                      <span className="font-bold text-[#FFC947]">
                        🏆 {entry.wins} {entry.wins === 1 ? 'win' : 'wins'}
                      </span>
                      {!compact && entry.secondPlaces > 0 && (
                        <span>• 🥈 {entry.secondPlaces}</span>
                      )}
                      {!compact && entry.thirdPlaces > 0 && (
                        <span>• 🥉 {entry.thirdPlaces}</span>
                      )}
                      {!compact && entry.wonMinigames.length > 0 && (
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
                      compact ? 'text-lg' : 'text-2xl'
                    } ${isTop ? 'text-[#FFC947]' : 'text-[#2CEAA3]'}`}
                  >
                    {entry.points.toLocaleString()}
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A93C2] mt-0.5">
                    pts
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
                    <MinigameIcon id={item.minigameId} size={18} />
                    <span className="font-bold text-white truncate">
                      {g?.title ?? item.minigameId}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-bold text-[#FFC947]">
                      🏆 {item.winnerNames.length > 0 ? item.winnerNames.join(' & ') : '—'}
                    </span>
                    {item.winningDetail && (
                      <span className="text-[#9A93C2] ml-1.5">({item.winningDetail})</span>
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
                {champions.map((c) => c.name).join(' & ')}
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
                className="flex flex-col items-center flex-1 max-w-[160px]"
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

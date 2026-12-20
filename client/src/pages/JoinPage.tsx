import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AVATARS,
  GAME_MODE_MAP,
  MINIGAMES,
  MINIGAME_MAP,
  ROOM_CODE_LENGTH,
  type AvatarId,
  type GameMode,
  type MinigameId,
  type Player,
  type RoomState,
} from '@friends-box/shared';
import {
  clearPlayerSession,
  getSocket,
  loadPlayerSession,
  savePlayerSession,
} from '../lib/socket';
import { Logo } from '../components/Logo';
import { AvatarArt } from '../components/AvatarArt';
import { MinigameIcon } from '../components/MinigameIcon';
import {
  GameModeSelector,
  SessionFinaleView,
  SessionLeaderboardPanel,
  formatSessionBadge,
  getModeEmoji,
  getNextFullTourGame,
  isActiveMinigameOver,
} from '../components/SessionLeaderboard';
import { MINIGAME_MODULES } from '../minigames/registry';
import { AudioControls } from '../components/AudioControls';
import {
  ConfettiOverlay,
  PhoneReactionBar,
  isPlayerInActiveGame,
  useWakeLock,
} from '../components/PartyEffects';
import {
  CategoryFilterPills,
  filterGamesByCategory,
  type VoteCategoryFilter,
} from '../components/VotingPolish';
import { playSfx, useRoomAudio } from '../lib/audio';

interface JoinPageProps {
  initialCode?: string;
  onNavigate: (path: string) => void;
}

function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, ROOM_CODE_LENGTH);
}

export function JoinPage({ initialCode = '', onNavigate }: JoinPageProps) {
  const savedSession = useMemo(() => loadPlayerSession(), []);
  const prefilledCode = normalizeCode(initialCode || savedSession?.code || '');

  const [codeChars, setCodeChars] = useState<string[]>(() =>
    Array.from({ length: ROOM_CODE_LENGTH }, (_, i) => prefilledCode[i] ?? '')
  );
  const [name, setName] = useState<string>(savedSession?.name ?? '');
  const [avatarId, setAvatarId] = useState<AvatarId>(
    savedSession?.avatarId ?? AVATARS[Math.floor(Math.random() * AVATARS.length)].id
  );
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [room, setRoom] = useState<RoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [connected, setConnected] = useState(true);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);
  const [voteFilter, setVoteFilter] = useState<VoteCategoryFilter>('all');

  useRoomAudio(room, 'player');
  useWakeLock(Boolean(room && playerId));

  const codeRefs = useRef<Array<HTMLInputElement | null>>([]);
  const joinedCodeRef = useRef<string | null>(null);
  const playerIdRef = useRef<string | null>(null);

  const joinedCode = codeChars.join('');

  useEffect(() => {
    const socket = getSocket();

    const attemptAutoReconnect = () => {
      const stored = loadPlayerSession();
      if (!stored) return;
      // Only auto-reconnect if URL either matches stored code or has no code override
      const urlCode = normalizeCode(initialCode);
      if (urlCode && urlCode !== stored.code) return;

      socket.emit(
        'player:join_room',
        {
          code: stored.code,
          name: stored.name,
          avatarId: stored.avatarId,
          playerId: stored.playerId,
        },
        (res) => {
          if (res.ok) {
            joinedCodeRef.current = res.data.room.code;
            playerIdRef.current = res.data.player.id;
            setRoom(res.data.room);
            setPlayerId(res.data.player.id);
            setError(null);
          } else {
            // Room expired or player removed; clear stale session silently
            clearPlayerSession();
          }
        }
      );
    };

    const onConnect = () => {
      setConnected(true);
      if (joinedCodeRef.current && playerIdRef.current) {
        attemptAutoReconnect();
      }
    };
    const onDisconnect = () => {
      setConnected(false);
    };
    const onRoomState = (next: RoomState) => {
      setRoom(next);
    };
    const onKicked = ({ reason }: { reason: string }) => {
      clearPlayerSession();
      joinedCodeRef.current = null;
      playerIdRef.current = null;
      setRoom(null);
      setPlayerId(null);
      setError(reason);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onRoomState);
    socket.on('player:kicked', onKicked);

    if (socket.connected) {
      attemptAutoReconnect();
    } else {
      socket.connect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onRoomState);
      socket.off('player:kicked', onKicked);
    };
  }, [initialCode]);

  const me: Player | null = useMemo(() => {
    if (!room || !playerId) return null;
    return room.players.find((p) => p.id === playerId) ?? null;
  }, [room, playerId]);

  const voteSummary = useMemo(() => {
    const counts = Object.fromEntries(
      MINIGAMES.map((g) => [g.id, 0])
    ) as Record<MinigameId, number>;
    if (!room) return { counts, totalVotes: 0, leaders: [] as MinigameId[] };

    let totalVotes = 0;
    for (const gameId of Object.values(room.votes)) {
      if (gameId in counts) {
        counts[gameId]++;
        totalVotes++;
      }
    }
    const max = Math.max(...Object.values(counts));
    const leaders =
      max > 0
        ? (MINIGAMES.filter((g) => counts[g.id] === max).map((g) => g.id) as MinigameId[])
        : [];
    return { counts, totalVotes, leaders };
  }, [room]);

  function handleCodeChange(index: number, value: string) {
    const cleaned = normalizeCode(value);
    if (!cleaned) {
      setCodeChars((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    // Handle paste of multi-character code
    if (cleaned.length > 1) {
      const next = Array.from({ length: ROOM_CODE_LENGTH }, (_, i) => cleaned[i] ?? '');
      setCodeChars(next);
      const focusIdx = Math.min(cleaned.length, ROOM_CODE_LENGTH - 1);
      codeRefs.current[focusIdx]?.focus();
      return;
    }

    setCodeChars((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (index < ROOM_CODE_LENGTH - 1) {
      codeRefs.current[index + 1]?.focus();
    }
  }

  function handleCodeKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !codeChars[index] && index > 0) {
      codeRefs.current[index - 1]?.focus();
    }
  }

  function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanCode = joinedCode.trim().toUpperCase();
    const cleanName = name.trim();
    if (cleanCode.length !== ROOM_CODE_LENGTH) {
      setError('Enter the 4-letter room code shown on the host screen.');
      return;
    }
    if (!cleanName) {
      setError('Pick a display name so your friends know who you are.');
      return;
    }

    setJoining(true);
    getSocket().emit(
      'player:join_room',
      {
        code: cleanCode,
        name: cleanName,
        avatarId,
      },
      (res) => {
        setJoining(false);
        if (res.ok) {
          savePlayerSession({
            code: res.data.room.code,
            playerId: res.data.player.id,
            name: res.data.player.name,
            avatarId: res.data.player.avatarId,
          });
          joinedCodeRef.current = res.data.room.code;
          playerIdRef.current = res.data.player.id;
          setRoom(res.data.room);
          setPlayerId(res.data.player.id);
        } else {
          setError(res.error);
        }
      }
    );
  }

  function handleLeave() {
    getSocket().emit('player:leave_room', () => {
      clearPlayerSession();
      joinedCodeRef.current = null;
      playerIdRef.current = null;
      setRoom(null);
      setPlayerId(null);
    });
  }

  function handleVote(minigameId: MinigameId) {
    getSocket().emit('player:cast_vote', { minigameId }, (res) => {
      if (res && !res.ok) setError(res.error);
    });
  }

  function handleVipSelectMode(mode: GameMode) {
    getSocket().emit('player:vip_set_game_mode', { mode }, (res) => {
      if (res && !res.ok) setError(res.error);
    });
  }

  function handleVipStartSession(mode?: GameMode) {
    getSocket().emit('player:vip_start_session', { mode }, (res) => {
      if (res && !res.ok) setError(res.error);
    });
  }

  function handleVipAdvanceSession() {
    getSocket().emit('player:vip_advance_session', (res) => {
      if (res && !res.ok) setError(res.error);
    });
  }

  function handleVipEndSession() {
    getSocket().emit('player:vip_end_session', (res) => {
      if (res && !res.ok) setError(res.error);
    });
  }

  function handleVipLaunchWinner() {
    getSocket().emit('player:vip_launch_game', {}, (res) => {
      if (res && !res.ok) setError(res.error);
    });
  }

  function handleVipReturn(toVoting: boolean) {
    getSocket().emit('player:vip_return_to_lobby', { toVoting }, (res) => {
      if (res && !res.ok) setError(res.error);
    });
  }

  function handleShellBuzz() {
    getSocket().emit('player:shell_ping');
  }

  // ---- Screen 1: Join Form ----
  if (!room || !me) {
    return (
      <div className="arcade-backdrop min-h-[100dvh] flex flex-col items-center justify-center px-4 py-6 safe-bottom">
        <div className="w-full max-w-md flex flex-col items-center">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="bg-transparent border-0 p-0 cursor-pointer"
          >
            <Logo size="md" stacked />
          </button>

          <h1 className="font-display text-2xl font-bold text-white mt-3 mb-4">
            Join a Lobby
          </h1>

          <form
            onSubmit={handleJoinSubmit}
            className="arcade-panel rounded-3xl p-5 sm:p-6 w-full flex flex-col gap-5"
          >
            {/* 4-Letter Room Code */}
            <div>
              <label
                htmlFor="join-code-0"
                className="block text-xs font-bold uppercase tracking-[0.16em] text-[#B9B4D9] mb-2"
              >
                Room Code
              </label>
              <div className="grid grid-cols-4 gap-2.5">
                {codeChars.map((ch, idx) => (
                  <input
                    key={idx}
                    id={`join-code-${idx}`}
                    ref={(el) => {
                      codeRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="text"
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={4}
                    value={ch}
                    onChange={(e) => handleCodeChange(idx, e.target.value)}
                    onKeyDown={(e) => handleCodeKeyDown(idx, e)}
                    aria-label={`Room code letter ${idx + 1}`}
                    className="w-full aspect-square rounded-2xl bg-[#16132D] border-2 border-[#4EA8FF]/55 focus:border-[#2CEAA3] focus:outline-none text-center font-display text-3xl font-bold text-white uppercase tracking-wider shadow-inner"
                  />
                ))}
              </div>
            </div>

            {/* Display Name */}
            <div>
              <label
                htmlFor="join-name-input"
                className="block text-xs font-bold uppercase tracking-[0.16em] text-[#B9B4D9] mb-2"
              >
                Your Name
              </label>
              <input
                id="join-name-input"
                type="text"
                maxLength={16}
                autoComplete="nickname"
                placeholder="e.g. Maya"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-2xl bg-[#16132D] border-2 border-white/15 focus:border-[#FFC947] focus:outline-none px-4 py-3.5 text-base font-bold text-white placeholder:text-[#6E6894]"
              />
            </div>

            {/* 16-Avatar Picker */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#B9B4D9]">
                  Pick Your Avatar
                </span>
                <span className="text-xs font-semibold text-[#FFC947]">
                  {AVATARS.find((a) => a.id === avatarId)?.label}
                </span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {AVATARS.map((av) => {
                  const selected = av.id === avatarId;
                  return (
                    <button
                      key={av.id}
                      id={`avatar-pick-${av.id}`}
                      type="button"
                      onClick={() => {
                        playSfx('click');
                        setAvatarId(av.id);
                      }}
                      aria-label={av.label}
                      aria-pressed={selected}
                      className={`p-0.5 rounded-2xl flex items-center justify-center transition-transform cursor-pointer border-2 ${
                        selected
                          ? 'border-[#FFC947] scale-105 shadow-[0_0_16px_rgba(255,201,71,0.45)]'
                          : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                    >
                      <AvatarArt avatarId={av.id} size={44} className="rounded-xl" />
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FF5C8A]/18 border border-[#FF5C8A]/50 px-3.5 py-2.5 text-xs font-semibold text-[#FFC2D3]"
              >
                {error}
              </div>
            )}

            <button
              id="join-submit-btn"
              type="submit"
              disabled={joining}
              className="btn-tactile btn-primary-coral w-full rounded-2xl py-4 text-lg"
            >
              {joining ? 'JOINING…' : 'JOIN LOBBY'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => onNavigate('/host')}
            className="mt-4 text-xs font-semibold text-[#9A93C2] hover:text-white underline underline-offset-4 bg-transparent border-0 cursor-pointer"
          >
            Host a new room instead
          </button>
        </div>
      </div>
    );
  }

  // ---- Screen 2+: Connected Mobile Controller ----
  const myVote = room.votes[me.id] ?? null;
  const ActivePlayerModule =
    room.phase === 'in_game' && room.activeMinigameId
      ? MINIGAME_MODULES[room.activeMinigameId].PlayerView
      : null;

  const modeDef = GAME_MODE_MAP[room.session.mode];
  const activeGameFinished = isActiveMinigameOver(room);
  const nextFullGameId = getNextFullTourGame(room);
  const disabledSet = new Set<MinigameId>(room.settings?.disabledMinigames ?? []);
  const blitzTarget = room.settings?.blitzTargetGames ?? modeDef.targetGames ?? 5;
  const fullTarget = Math.max(1, MINIGAMES.length - disabledSet.size);
  const hasAnyLeaderboardData =
    room.session.gamesCompleted > 0 ||
    room.modeLeaderboards.blitz.length > 0 ||
    room.modeLeaderboards.full.length > 0 ||
    room.modeLeaderboards.unlimited.length > 0;

  return (
    <div className="arcade-backdrop min-h-[100dvh] flex flex-col px-4 pt-3 pb-4 safe-bottom">
      {/* Compact Sticky Mobile Header */}
      <header className="w-full max-w-md mx-auto flex items-center justify-between gap-1.5 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <AvatarArt
            avatarId={me.avatarId}
            size={32}
            className="rounded-full ring-2 ring-white/20 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 min-w-0">
              <span className="font-bold text-sm text-white truncate">{me.name}</span>
              {me.isVip && (
                <span className="rounded-full bg-[#FFC947] text-[#1D132B] px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider shrink-0">
                  VIP
                </span>
              )}
            </div>
            <span className="block truncate text-[11px] text-[#9A93C2]">
              {room.phase === 'lobby'
                ? connected
                  ? 'Connected'
                  : 'Reconnecting…'
                : formatSessionBadge(room)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {room.phase !== 'session_over' && (
            <button
              id="player-leaderboard-btn"
              type="button"
              onClick={() => setShowLeaderboardModal(true)}
              className="rounded-full bg-[#FFC947]/15 border border-[#FFC947]/45 px-2 py-1 text-[11px] font-extrabold text-[#FFC947] cursor-pointer"
              title="Leaderboard & Hall of Fame"
            >
              {hasAnyLeaderboardData ? '🏆' : '🏛️'}
            </button>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-[#242044] border border-white/15 px-2 py-1 text-[11px] font-bold">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                connected ? 'bg-[#2CEAA3]' : 'bg-[#FFC947]'
              }`}
            />
            <span className="hidden sm:inline text-[#9A93C2]">ROOM</span>
            <span className="text-white">{room.code}</span>
          </span>

          <AudioControls compact />

          <button
            id="player-leave-btn"
            type="button"
            onClick={handleLeave}
            className="rounded-full bg-white/8 hover:bg-white/15 border border-white/12 px-2 py-1 text-[11px] font-semibold text-[#C7C2E6] cursor-pointer"
          >
            Leave
          </button>
        </div>
      </header>

      {error && (
        <div className="w-full max-w-md mx-auto mt-3 rounded-xl bg-[#FF5C8A]/18 border border-[#FF5C8A]/50 px-3.5 py-2 text-xs font-semibold text-[#FFC2D3]">
          {error}
        </div>
      )}

      {/* Phase 1: Waiting in Lobby */}
      {room.phase === 'lobby' && (
        <main className="w-full max-w-md mx-auto flex-1 flex flex-col justify-between gap-5 pt-5">
          <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center animate-pop-in">
            <div className="relative">
              <div className="absolute inset-0 rounded-3xl bg-[#2CEAA3]/30 animate-ping-soft" />
              <AvatarArt
                avatarId={me.avatarId}
                size={88}
                className="relative rounded-3xl shadow-lg"
              />
            </div>

            <h1 className="font-display text-3xl font-bold text-white mt-4 mb-1">
              You&apos;re in!
            </h1>
            <p className="text-sm text-[#C7C2E6] m-0">
              Look up at the big screen for room{' '}
              <strong className="text-[#FFC947]">{room.code}</strong>
            </p>

            <div className="mt-5 w-full rounded-2xl bg-[#15122B] border border-white/10 p-3.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#9A93C2] mb-2.5">
                {room.players.length} / {room.maxPlayers} Players Ready
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1.5 max-h-28 overflow-y-auto pr-1">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className={`inline-flex items-center gap-1.5 rounded-full pl-1 pr-2.5 py-0.5 text-xs font-semibold border ${
                      p.id === me.id
                        ? 'bg-[#FFC947]/15 border-[#FFC947]/50 text-white'
                        : 'bg-white/6 border-white/10 text-[#C7C2E6]'
                    }`}
                  >
                    <AvatarArt avatarId={p.avatarId} size={20} className="rounded-full shrink-0" />
                    <span className="max-w-[110px] truncate">{p.name}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 w-full text-left">
              <GameModeSelector
                selectedMode={room.session.mode}
                canSelect={me.isVip}
                onSelect={handleVipSelectMode}
                compact
              />
              <p className="text-[11px] text-[#B9B4D9] text-center mt-2 mb-0">
                {getModeEmoji(modeDef.id)} <strong>{modeDef.title}:</strong> {modeDef.description}
              </p>
            </div>
          </div>

          <div>
            {me.isVip ? (
              <button
                id="vip-open-voting-btn"
                type="button"
                onClick={() => handleVipStartSession()}
                className="btn-tactile btn-primary-gold w-full rounded-2xl py-4 text-lg"
              >
                {room.session.mode === 'full'
                  ? `START FULL TOUR (${fullTarget} GAMES) ▶`
                  : room.session.mode === 'blitz'
                    ? `START BLITZ (${blitzTarget} GAMES) →`
                    : 'START UNLIMITED →'}
              </button>
            ) : (
              <div className="rounded-2xl bg-white/6 border border-white/10 p-3.5 text-center text-xs font-semibold text-[#B9B4D9]">
                Waiting for the Host or VIP to start {modeDef.title} mode…
              </div>
            )}
          </div>
        </main>
      )}

      {/* Phase 2: Minigame Voting */}
      {room.phase === 'voting' && (
        <main className="w-full max-w-md mx-auto flex-1 flex flex-col justify-between gap-4 pt-4">
          <div>
            <div className="text-center mb-4">
              <div
                className="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider mb-1.5"
                style={{
                  backgroundColor: `${modeDef.accent}22`,
                  color: modeDef.accent,
                  border: `1px solid ${modeDef.accent}55`,
                }}
              >
                {room.session.mode === 'blitz'
                  ? `⚡ Blitz • Game ${Math.min(room.session.targetGames ?? 5, room.session.gamesCompleted + 1)}/${room.session.targetGames ?? 5}`
                  : `♾️ Unlimited • ${room.session.gamesCompleted} Played`}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white m-0">
                VOTE FOR A <span className="text-[#FFC947]">MINIGAME</span>
              </h1>
              <p className="text-xs text-[#B9B4D9] mt-1 m-0">
                Tap a game to vote • {voteSummary.totalVotes} / {room.players.length} voted
              </p>
            </div>

            {room.session.gamesCompleted > 0 && (
              <div className="arcade-panel rounded-2xl p-3 mb-3">
                <SessionLeaderboardPanel
                  room={room}
                  highlightPlayerId={me.id}
                  compact
                  showModeTabs={false}
                  showHistory={false}
                />
              </div>
            )}

            <div className="mb-3">
              <CategoryFilterPills value={voteFilter} onChange={setVoteFilter} compact />
            </div>

            <div className="flex flex-col gap-3">
              {filterGamesByCategory(voteFilter)
                .filter((g) => !disabledSet.has(g.id))
                .map((game) => {
                const isSelected = myVote === game.id;
                const count = voteSummary.counts[game.id] ?? 0;
                const alreadyPlayedInBlitz =
                  room.session.mode === 'blitz' &&
                  room.session.playedMinigameIds.includes(game.id);

                return (
                  <button
                    key={game.id}
                    id={`player-vote-${game.id}`}
                    type="button"
                    disabled={alreadyPlayedInBlitz}
                    onClick={() => handleVote(game.id)}
                    aria-pressed={isSelected}
                    className={`w-full text-left rounded-2xl p-3.5 transition-all duration-150 flex items-center justify-between gap-3 ${
                      alreadyPlayedInBlitz
                        ? 'opacity-45 cursor-not-allowed'
                        : 'cursor-pointer active:scale-[0.98]'
                    }`}
                    style={{
                      background: isSelected
                        ? `linear-gradient(135deg, ${game.surface} 0%, #2B2452 100%)`
                        : 'rgba(30, 26, 56, 0.92)',
                      border: isSelected
                        ? `2.5px solid ${game.accent}`
                        : '1.5px solid rgba(255,255,255,0.12)',
                      boxShadow: isSelected
                        ? `0 10px 24px rgba(0,0,0,0.35), 0 0 18px ${game.accent}33`
                        : '0 6px 16px rgba(0,0,0,0.25)',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${game.accent}24` }}
                      >
                        <MinigameIcon id={game.id} size={32} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <div className="font-display text-lg font-bold text-white leading-tight truncate">
                            {game.title}
                          </div>
                          {alreadyPlayedInBlitz ? (
                            <span className="rounded-full bg-white/15 border border-white/25 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white shrink-0">
                              ✓ Played
                            </span>
                          ) : (
                            game.status === 'ready' && (
                              <span className="rounded-full bg-[#2CEAA3]/18 border border-[#2CEAA3]/40 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-[#2CEAA3] shrink-0">
                                Playable
                              </span>
                            )
                          )}
                        </div>
                        <div className="text-xs text-[#B9B4D9] truncate mt-0.5">
                          {game.tagline}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="rounded-full bg-black/30 px-2.5 py-1 text-xs font-bold text-white">
                        {count}
                      </span>
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-extrabold ${
                          isSelected
                            ? 'bg-[#FFC947] text-[#1A1229]'
                            : 'bg-white/8 text-transparent'
                        }`}
                      >
                        ✓
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sticky bottom-2 z-30 rounded-2xl bg-[#161230]/92 backdrop-blur-md border border-white/12 p-3 shadow-[0_10px_28px_rgba(0,0,0,0.55)] flex flex-col gap-2">
            <div className="text-center text-xs font-semibold text-[#C7C2E6]">
              {voteSummary.leaders.length === 1 && (
                <>
                  Leading:{' '}
                  <strong className="text-[#2CEAA3]">
                    {MINIGAME_MAP[voteSummary.leaders[0]].title}
                  </strong>
                </>
              )}
              {voteSummary.leaders.length > 1 && (
                <>
                  Tied ({voteSummary.leaders.length} games) — tie-breaker ready!
                </>
              )}
              {voteSummary.leaders.length === 0 && (
                <>Cast your vote above — you can switch anytime before launch.</>
              )}
            </div>

            {me.isVip && (
              <div className="flex flex-col gap-2">
                <button
                  id="vip-launch-winner-btn"
                  type="button"
                  onClick={handleVipLaunchWinner}
                  className="btn-tactile btn-primary-mint w-full rounded-2xl py-4 text-base"
                >
                  {voteSummary.leaders.length === 1
                    ? `LAUNCH ${MINIGAME_MAP[voteSummary.leaders[0]].title.toUpperCase()}`
                    : voteSummary.leaders.length > 1
                      ? 'BREAK TIE & LAUNCH'
                      : 'RANDOM PICK & LAUNCH'}
                </button>
                {room.session.gamesCompleted > 0 && (
                  <button
                    id="vip-end-session-btn"
                    type="button"
                    onClick={handleVipEndSession}
                    className="btn-tactile btn-secondary w-full rounded-xl py-2.5 text-xs text-[#FFC947]"
                  >
                    Finish Session &amp; View Podium 🏆
                  </button>
                )}
              </div>
            )}
          </div>
        </main>
      )}

      {/* Phase 3: Session Complete Finale */}
      {room.phase === 'session_over' && (
        <main className="w-full max-w-md mx-auto flex-1 flex flex-col pt-4">
          <SessionFinaleView
            room={room}
            canControl={me.isVip}
            highlightPlayerId={me.id}
            compact
            onPlayModeAgain={() => handleVipStartSession(room.session.mode)}
            onReturnToLobby={() => handleVipReturn(false)}
          />
        </main>
      )}

      {/* Phase 4: Active Minigame Shell */}
      {ActivePlayerModule && room.activeMinigameId && (
        <main className="flex-1 flex flex-col pt-3 gap-3">
          {activeGameFinished && (
            <div className="w-full max-w-md mx-auto arcade-panel rounded-2xl p-3 border border-[#FFC947]/45 flex flex-col gap-2 animate-pop-in">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-extrabold uppercase tracking-wider text-[#FFC947]">
                  {formatSessionBadge(room)}
                </span>
                <button
                  type="button"
                  onClick={() => setShowLeaderboardModal(true)}
                  className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white border-0 cursor-pointer"
                >
                  🏆 Standings
                </button>
              </div>
              {me.isVip && (
                <button
                  id="vip-advance-session-btn"
                  type="button"
                  onClick={handleVipAdvanceSession}
                  className={`btn-tactile w-full rounded-xl py-3 text-sm ${
                    room.session.isComplete ? 'btn-primary-gold' : 'btn-primary-mint'
                  }`}
                >
                  {room.session.isComplete
                    ? 'VIEW FINAL LEADERBOARD 🏆'
                    : room.session.mode === 'full' && nextFullGameId
                      ? `NEXT (${room.session.gamesCompleted + 1}/${room.session.targetGames}): ${MINIGAME_MAP[nextFullGameId].title.toUpperCase()} ▶`
                      : room.session.mode === 'blitz'
                        ? `NEXT GAME VOTE (${room.session.gamesCompleted + 1}/${room.session.targetGames}) →`
                        : 'NEXT GAME VOTE →'}
                </button>
              )}
            </div>
          )}

          {isPlayerInActiveGame(room, me.id) ? (
            <ActivePlayerModule
              room={room}
              me={me}
              minigameId={room.activeMinigameId}
              onBuzz={handleShellBuzz}
              onVipBackToVoting={() => handleVipReturn(true)}
              onVipBackToLobby={() => handleVipReturn(false)}
            />
          ) : (
            <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-3 animate-pop-in">
              <span className="rounded-full bg-[#4EA8FF]/20 border border-[#4EA8FF]/45 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#9AD0FF]">
                👀 Spectator Mode
              </span>
              <h2 className="font-display text-2xl font-bold text-white m-0">
                Watching {MINIGAME_MAP[room.activeMinigameId].title}
              </h2>
              <p className="text-xs text-[#C7C2E6] m-0">
                You joined mid-match — you&apos;ll jump right in on the next game! Send live
                reactions to the TV while you watch:
              </p>
              <div className="mt-2 w-full">
                <PhoneReactionBar />
              </div>
            </div>
          )}

          {activeGameFinished && (
            <div className="w-full max-w-md mx-auto">
              <PhoneReactionBar compact />
            </div>
          )}
        </main>
      )}

      {room.phase !== 'in_game' && (
        <div className="w-full max-w-md mx-auto pt-2">
          <PhoneReactionBar compact />
        </div>
      )}

      <ConfettiOverlay active={room.phase === 'session_over' || activeGameFinished} />

      {showLeaderboardModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowLeaderboardModal(false)}
        >
          <div
            className="arcade-panel rounded-3xl p-4 w-full max-w-md max-h-[85dvh] overflow-y-auto animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-xl font-bold text-white m-0">
                🏆 <span className="text-[#FFC947]">LEADERBOARD</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowLeaderboardModal(false)}
                className="btn-tactile btn-secondary rounded-xl px-3 py-1 text-xs"
              >
                Close ✕
              </button>
            </div>
            <SessionLeaderboardPanel
              room={room}
              highlightPlayerId={me.id}
              compact
              showModeTabs
              showHistory
              defaultTab={hasAnyLeaderboardData ? 'current' : 'hall_of_fame'}
            />
          </div>
        </div>
      )}
    </div>
  );
}

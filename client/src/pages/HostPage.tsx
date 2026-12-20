import { useEffect, useMemo, useState } from 'react';
import {
  GAME_MODE_MAP,
  MINIGAMES,
  MINIGAME_MAP,
  type GameMode,
  type MinigameId,
  type Player,
  type RoomState,
} from '@friends-box/shared';
import {
  clearHostSession,
  getSocket,
  loadHostSession,
  saveHostSession,
} from '../lib/socket';
import { Logo } from '../components/Logo';
import { QrCard } from '../components/QrCard';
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
import { useRoomAudio } from '../lib/audio';

interface HostPageProps {
  onNavigate: (path: string) => void;
}

export function HostPage({ onNavigate }: HostPageProps) {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [connected, setConnected] = useState<boolean>(true);
  const [lanIp, setLanIp] = useState<string | null>(null);
  const [creating, setCreating] = useState<boolean>(true);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState<boolean>(false);

  useRoomAudio(room, 'host');

  useEffect(() => {
    fetch('/api/network-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { lanIp?: string | null } | null) => {
        if (data?.lanIp) setLanIp(data.lanIp);
      })
      .catch(() => {
        // Ignore optional LAN helper errors
      });
  }, []);

  useEffect(() => {
    const socket = getSocket();

    function createFreshRoom() {
      setCreating(true);
      socket.emit('host:create_room', (res) => {
        setCreating(false);
        if (res.ok) {
          saveHostSession({ code: res.data.room.code, hostToken: res.data.hostToken });
          setRoom(res.data.room);
          setStatusError(null);
        } else {
          setStatusError(res.error);
        }
      });
    }

    function initOrResume() {
      const saved = loadHostSession();
      if (saved) {
        socket.emit(
          'host:resume_room',
          { code: saved.code, hostToken: saved.hostToken },
          (res) => {
            if (res.ok) {
              setRoom(res.data.room);
              setCreating(false);
              setStatusError(null);
            } else {
              clearHostSession();
              createFreshRoom();
            }
          }
        );
      } else {
        createFreshRoom();
      }
    }

    const onConnect = () => {
      setConnected(true);
      initOrResume();
    };
    const onDisconnect = () => {
      setConnected(false);
    };
    const onRoomState = (next: RoomState) => {
      setRoom(next);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onRoomState);

    if (socket.connected) {
      initOrResume();
    } else {
      socket.connect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onRoomState);
    };
  }, []);

  const voteStats = useMemo(() => {
    const byGame = Object.fromEntries(
      MINIGAMES.map((g) => [g.id, [] as Player[]])
    ) as Record<MinigameId, Player[]>;
    if (!room) {
      return { byGame, totalVotes: 0, maxVotes: 0, leaders: [] as MinigameId[] };
    }

    const playerMap = new Map(room.players.map((p) => [p.id, p]));
    let totalVotes = 0;

    for (const [playerId, gameId] of Object.entries(room.votes)) {
      const player = playerMap.get(playerId);
      if (player && byGame[gameId]) {
        byGame[gameId].push(player);
        totalVotes++;
      }
    }

    let maxVotes = 0;
    for (const list of Object.values(byGame)) {
      if (list.length > maxVotes) maxVotes = list.length;
    }

    const leaders =
      maxVotes > 0
        ? (MINIGAMES.filter((g) => byGame[g.id].length === maxVotes).map(
            (g) => g.id
          ) as MinigameId[])
        : [];

    return { byGame, totalVotes, maxVotes, leaders };
  }, [room]);

  function handleNewRoom() {
    clearHostSession();
    setCreating(true);
    getSocket().emit('host:create_room', (res) => {
      setCreating(false);
      if (res.ok) {
        saveHostSession({ code: res.data.room.code, hostToken: res.data.hostToken });
        setRoom(res.data.room);
        setStatusError(null);
      } else {
        setStatusError(res.error);
      }
    });
  }

  function handleSelectGameMode(mode: GameMode) {
    getSocket().emit('host:set_game_mode', { mode }, (res) => {
      if (res && !res.ok) setStatusError(res.error);
    });
  }

  function handleStartSession(mode?: GameMode) {
    getSocket().emit('host:start_session', { mode }, (res) => {
      if (res && !res.ok) setStatusError(res.error);
    });
  }

  function handleAdvanceSession() {
    getSocket().emit('host:advance_session', (res) => {
      if (res && !res.ok) setStatusError(res.error);
    });
  }

  function handleEndSession() {
    getSocket().emit('host:end_session', (res) => {
      if (res && !res.ok) setStatusError(res.error);
    });
  }

  function handleLaunchGame(minigameId?: MinigameId) {
    getSocket().emit('host:launch_game', { minigameId }, (res) => {
      if (res && !res.ok) setStatusError(res.error);
    });
  }

  function handleReturnToLobby(toVoting = false) {
    getSocket().emit('host:return_to_lobby', { toVoting }, (res) => {
      if (res && !res.ok) setStatusError(res.error);
    });
  }

  function handleResetVotes() {
    getSocket().emit('host:reset_votes');
  }

  function handleKickPlayer(playerId: string) {
    getSocket().emit('host:kick_player', { playerId });
  }

  if (creating || !room) {
    return (
      <div className="arcade-backdrop min-h-[100dvh] flex flex-col items-center justify-center p-6 text-center">
        <Logo size="lg" stacked />
        <p className="mt-6 text-[#C7C2E6] font-semibold">
          {statusError ?? 'Spinning up your party room…'}
        </p>
      </div>
    );
  }

  const totalSlots = room.maxPlayers;
  const openSlotsCount = Math.max(0, totalSlots - room.players.length);
  const vipPlayer = room.players.find((p) => p.isVip) ?? null;

  const launchButtonLabel = (() => {
    if (voteStats.leaders.length === 1) {
      return `LAUNCH ${MINIGAME_MAP[voteStats.leaders[0]].title.toUpperCase()}`;
    }
    if (voteStats.leaders.length > 1) {
      return `BREAK ${voteStats.leaders.length}-WAY TIE & LAUNCH`;
    }
    return 'PICK RANDOM GAME & LAUNCH';
  })();

  const ActiveHostModule =
    room.phase === 'in_game' && room.activeMinigameId
      ? MINIGAME_MODULES[room.activeMinigameId].HostView
      : null;

  const modeDef = GAME_MODE_MAP[room.session.mode];
  const activeGameFinished = isActiveMinigameOver(room);
  const nextFullGameId = getNextFullTourGame(room);
  const latestHistory =
    room.session.history.length > 0
      ? room.session.history[room.session.history.length - 1]
      : null;
  const hasAnyLeaderboardData =
    room.session.gamesCompleted > 0 ||
    room.modeLeaderboards.blitz.length > 0 ||
    room.modeLeaderboards.full.length > 0 ||
    room.modeLeaderboards.unlimited.length > 0;

  return (
    <div className="arcade-backdrop min-h-[100dvh] flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-3 flex flex-wrap items-center justify-between gap-3">
        <button
          id="host-home-logo-btn"
          type="button"
          onClick={() => onNavigate('/')}
          className="bg-transparent border-0 p-0 cursor-pointer text-left"
          title="Back to Home"
        >
          <Logo size="sm" />
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {room.phase !== 'lobby' && (
            <>
              <div
                id="host-session-mode-pill"
                className="rounded-full bg-[#242044] border px-3.5 py-1.5 font-display text-xs sm:text-sm font-bold tracking-wider"
                style={{
                  borderColor: `${modeDef.accent}66`,
                  color: modeDef.accent,
                }}
              >
                {formatSessionBadge(room)}
              </div>
              <div className="rounded-full bg-[#242044] border border-white/15 px-4 py-1.5 font-display text-sm font-bold tracking-wider">
                <span className="text-[#9A93C2] mr-1.5">ROOM</span>
                <span className="text-[#FFC947]">{room.code}</span>
              </div>
            </>
          )}

          {hasAnyLeaderboardData && room.phase !== 'session_over' && (
            <button
              id="host-leaderboard-btn"
              type="button"
              onClick={() => setShowLeaderboardModal(true)}
              className="btn-tactile btn-secondary rounded-full px-3.5 py-1.5 text-xs font-extrabold text-[#FFC947]"
            >
              🏆 Leaderboard
            </button>
          )}

          <div
            id="host-player-count"
            className="inline-flex items-center gap-2 rounded-full bg-[#242044] border border-white/15 px-4 py-1.5 text-sm font-bold"
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                connected ? 'bg-[#2CEAA3]' : 'bg-[#FF6464]'
              }`}
            />
            <span className="text-white">{room.players.length}</span>
            <span className="text-[#9A93C2]">/ {room.maxPlayers} PLAYERS</span>
          </div>

          <AudioControls />

          <button
            id="host-new-room-btn"
            type="button"
            onClick={handleNewRoom}
            className="btn-tactile btn-secondary rounded-full px-3.5 py-1.5 text-xs"
          >
            New Code
          </button>
        </div>
      </header>

      {statusError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 w-full mb-2">
          <div className="rounded-xl bg-[#FF5C8A]/15 border border-[#FF5C8A]/40 px-4 py-2 text-sm text-[#FFB5CA]">
            {statusError}
          </div>
        </div>
      )}

      {/* Main Stage */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pb-6 pt-2 flex flex-col justify-center">
        {room.phase === 'lobby' && (
          <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 items-start">
            <QrCard code={room.code} lanIp={lanIp} />

            {/* 16-Player Roster */}
            <section className="arcade-panel rounded-3xl p-5 sm:p-6 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-3 h-3 rounded-full bg-[#2CEAA3] shadow-[0_0_12px_#2CEAA3]" />
                  <h1 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white m-0">
                    PLAYERS IN LOBBY
                  </h1>
                </div>
                <span className="text-xs font-semibold text-[#A59FCE]">
                  {vipPlayer
                    ? `VIP: ${vipPlayer.name} (can also control from phone)`
                    : 'First phone to join becomes VIP'}
                </span>
              </div>

              {/* 4x4 Grid for up to 16 players */}
              <div
                id="host-player-grid"
                className="grid grid-cols-2 sm:grid-cols-4 gap-3"
              >
                {room.players.map((player) => (
                  <div
                    key={player.id}
                    className={`group relative arcade-card rounded-2xl p-2.5 flex flex-col items-center text-center animate-pop-in transition-transform hover:-translate-y-0.5 ${
                      player.connected ? '' : 'opacity-60'
                    }`}
                  >
                    {player.isVip && (
                      <span
                        title="Lobby VIP"
                        className="absolute -top-2 -right-1.5 z-10 inline-flex items-center gap-0.5 rounded-full bg-[#FFC947] text-[#1D132B] px-2 py-0.5 text-[10px] font-extrabold tracking-wider shadow-md"
                      >
                        ★ VIP
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleKickPlayer(player.id)}
                      title={`Remove ${player.name}`}
                      aria-label={`Remove ${player.name}`}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-black/55 hover:bg-[#FF5C8A] text-white text-xs font-bold flex items-center justify-center border-0 cursor-pointer"
                    >
                      ×
                    </button>

                    <AvatarArt
                      avatarId={player.avatarId}
                      size={58}
                      className="rounded-2xl shadow-sm"
                    />

                    <div className="mt-2 w-full flex items-center justify-center gap-1.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          player.connected ? 'bg-[#2CEAA3]' : 'bg-[#FFC947]'
                        }`}
                      />
                      <span className="text-sm font-bold text-white truncate">
                        {player.name}
                      </span>
                    </div>

                    {!player.connected && (
                      <span className="text-[10px] font-semibold text-[#FFC947] mt-0.5">
                        Reconnecting…
                      </span>
                    )}
                  </div>
                ))}

                {Array.from({ length: openSlotsCount }).map((_, idx) => (
                  <div
                    key={`empty-${idx}`}
                    className="rounded-2xl border border-dashed border-white/12 bg-white/[0.02] min-h-[106px] p-2.5 flex flex-col items-center justify-center text-center"
                  >
                    <div className="w-8 h-8 rounded-full border border-dashed border-white/20 flex items-center justify-center text-white/30 text-sm font-bold">
                      +
                    </div>
                    <span className="text-[11px] font-medium text-[#756F9C] mt-1.5">
                      Slot {room.players.length + idx + 1}
                    </span>
                  </div>
                ))}
              </div>

              {/* Game Mode Selector */}
              <div className="mt-6 pt-5 border-t border-white/10">
                <GameModeSelector
                  selectedMode={room.session.mode}
                  canSelect
                  onSelect={handleSelectGameMode}
                />
              </div>

              {/* Bottom Lobby CTA */}
              <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-[#A59FCE] m-0">
                  {room.players.length === 0
                    ? 'Join on at least 1 phone (or open "Test in New Tab") to start.'
                    : `${getModeEmoji(modeDef.id)} ${modeDef.title}: ${modeDef.description}`}
                </p>

                <button
                  id="host-open-voting-btn"
                  type="button"
                  onClick={() => handleStartSession()}
                  disabled={room.players.length === 0}
                  className="btn-tactile btn-primary-gold rounded-2xl px-7 py-3.5 text-base sm:text-lg"
                >
                  {room.session.mode === 'full'
                    ? `START FULL TOUR (${modeDef.targetGames} GAMES) ▶`
                    : room.session.mode === 'blitz'
                      ? `START BLITZ (${modeDef.targetGames} GAMES) →`
                      : 'START UNLIMITED →'}
                </button>
              </div>
            </section>
          </div>
        )}

        {room.phase === 'voting' && (
          <section className="w-full max-w-5xl mx-auto flex flex-col gap-5 animate-pop-in">
            <div className="text-center">
              <div
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider mb-2"
                style={{
                  backgroundColor: `${modeDef.accent}22`,
                  color: modeDef.accent,
                  border: `1px solid ${modeDef.accent}55`,
                }}
              >
                {room.session.mode === 'blitz'
                  ? `⚡ Blitz Mode • Pick Game ${Math.min(room.session.targetGames ?? 5, room.session.gamesCompleted + 1)} of ${room.session.targetGames ?? 5}`
                  : room.session.mode === 'full'
                    ? `🏆 Full Tour • Game ${room.session.gamesCompleted + 1} of ${room.session.targetGames}`
                    : `♾️ Unlimited Mode • ${room.session.gamesCompleted} Played`}
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-wide text-white m-0">
                VOTE FOR A <span className="text-[#FFC947]">MINIGAME</span>
              </h1>
              <p className="text-[#C7C2E6] text-sm sm:text-base mt-2 m-0">
                Tap a game on your phone to cast or switch your vote —{' '}
                <strong className="text-[#2CEAA3]">
                  {voteStats.totalVotes} / {room.players.length} voted
                </strong>
              </p>
            </div>

            {room.session.gamesCompleted > 0 && (
              <div className="arcade-panel rounded-2xl p-4">
                <SessionLeaderboardPanel
                  room={room}
                  compact
                  showModeTabs={false}
                  showHistory={false}
                />
              </div>
            )}

            {/* Minigame Voting Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
              {MINIGAMES.map((game) => {
                const voters = voteStats.byGame[game.id] ?? [];
                const isLeader = voteStats.leaders.includes(game.id);
                const isTiedLeader = isLeader && voteStats.leaders.length > 1;
                const alreadyPlayedInBlitz =
                  room.session.mode === 'blitz' &&
                  room.session.playedMinigameIds.includes(game.id);
                const pct =
                  room.players.length > 0
                    ? Math.round((voters.length / room.players.length) * 100)
                    : 0;

                return (
                  <button
                    key={game.id}
                    id={`host-vote-card-${game.id}`}
                    type="button"
                    onClick={() => handleLaunchGame(game.id)}
                    title={`Click to launch ${game.title} directly`}
                    className={`group relative text-left rounded-3xl p-5 sm:p-6 transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[178px] ${
                      alreadyPlayedInBlitz ? 'opacity-55' : ''
                    }`}
                    style={{
                      background: `linear-gradient(155deg, ${game.surface} 0%, #1C1838 100%)`,
                      border: isLeader
                        ? `2.5px solid ${game.accent}`
                        : '1.5px solid rgba(255,255,255,0.12)',
                      boxShadow: isLeader
                        ? `0 16px 34px rgba(0,0,0,0.42), 0 0 26px ${game.accent}33`
                        : '0 12px 24px rgba(0,0,0,0.32)',
                    }}
                  >
                    {alreadyPlayedInBlitz && (
                      <span className="absolute top-3 right-3 rounded-full bg-white/15 border border-white/25 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                        ✓ Played
                      </span>
                    )}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-4">
                        <div
                          className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${game.accent}24` }}
                        >
                          <MinigameIcon id={game.id} size={42} />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display text-2xl font-bold text-white m-0 leading-tight">
                              {game.title}
                            </h2>
                            {isLeader && (
                              <span
                                className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                                style={{
                                  backgroundColor: game.accent,
                                  color: '#17122B',
                                }}
                              >
                                {isTiedLeader ? 'Tied' : 'Leading'}
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-[#C7C2E6] mt-1 m-0">
                            {game.tagline}
                          </p>
                          <span
                            className={`inline-block mt-2 text-[11px] font-bold uppercase tracking-wider rounded-full px-2.5 py-0.5 ${
                              game.status === 'ready'
                                ? 'text-[#2CEAA3] bg-[#2CEAA3]/15 border border-[#2CEAA3]/35'
                                : 'text-[#9A93C2] bg-black/25'
                            }`}
                          >
                            {game.minPlayers}–{game.maxPlayers} Players •{' '}
                            {game.status === 'ready' ? 'Playable' : 'Coming Soon'}
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className="font-display text-3xl font-bold leading-none"
                          style={{ color: voters.length > 0 ? game.accent : '#7A74A1' }}
                        >
                          {voters.length}
                        </div>
                        <div className="text-[11px] font-semibold text-[#9A93C2] mt-0.5">
                          {voters.length === 1 ? 'vote' : 'votes'}
                        </div>
                      </div>
                    </div>

                    {/* Vote Progress Bar + Voter Avatars */}
                    <div className="mt-5">
                      <div className="h-2.5 w-full rounded-full bg-black/35 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: game.accent,
                          }}
                        />
                      </div>

                      <div className="mt-3 min-h-[28px] flex items-center justify-between gap-2">
                        <div className="flex items-center -space-x-1.5">
                          {voters.slice(0, 7).map((voter) => (
                            <div
                              key={voter.id}
                              title={voter.name}
                              className="ring-2 ring-[#1C1838] rounded-full animate-pop-in"
                            >
                              <AvatarArt
                                avatarId={voter.avatarId}
                                size={26}
                                className="rounded-full"
                              />
                            </div>
                          ))}
                          {voters.length > 7 && (
                            <span className="ml-2 text-xs font-bold text-white bg-white/15 rounded-full px-2 py-0.5">
                              +{voters.length - 7}
                            </span>
                          )}
                          {voters.length === 0 && (
                            <span className="text-xs text-[#7E78A6]">No votes yet</span>
                          )}
                        </div>

                        <span className="text-[11px] font-semibold text-white/50 group-hover:text-white transition-colors">
                          Click to launch →
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Bottom Voting Controls */}
            <div className="arcade-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <button
                  id="host-back-to-lobby-btn"
                  type="button"
                  onClick={() => handleReturnToLobby(false)}
                  className="btn-tactile btn-secondary rounded-xl px-4 py-2.5 text-sm"
                >
                  ← Back to Lobby
                </button>
                <button
                  id="host-clear-votes-btn"
                  type="button"
                  onClick={handleResetVotes}
                  disabled={voteStats.totalVotes === 0}
                  className="btn-tactile btn-secondary rounded-xl px-4 py-2.5 text-sm"
                >
                  Clear Votes
                </button>
                {room.session.gamesCompleted > 0 && (
                  <button
                    id="host-end-session-btn"
                    type="button"
                    onClick={handleEndSession}
                    className="btn-tactile btn-secondary rounded-xl px-4 py-2.5 text-sm text-[#FFC947]"
                  >
                    Finish &amp; Podium 🏆
                  </button>
                )}
              </div>

              <button
                id="host-launch-winner-btn"
                type="button"
                onClick={() => handleLaunchGame()}
                className="btn-tactile btn-primary-mint rounded-2xl px-7 py-3.5 text-base sm:text-lg"
              >
                {launchButtonLabel} ▶
              </button>
            </div>
          </section>
        )}

        {room.phase === 'session_over' && (
          <SessionFinaleView
            room={room}
            canControl
            onPlayModeAgain={() => handleStartSession(room.session.mode)}
            onReturnToLobby={() => handleReturnToLobby(false)}
          />
        )}

        {ActiveHostModule && room.activeMinigameId && (
          <div className="w-full flex flex-col gap-4">
            {activeGameFinished && (
              <div
                id="host-session-advance-banner"
                className="w-full max-w-5xl mx-auto arcade-panel rounded-2xl p-4 border-2 flex flex-wrap items-center justify-between gap-3 animate-pop-in"
                style={{ borderColor: `${modeDef.accent}88` }}
              >
                <div className="flex flex-col gap-0.5">
                  <span
                    className="text-xs font-extrabold uppercase tracking-wider"
                    style={{ color: modeDef.accent }}
                  >
                    {room.session.isComplete
                      ? `${getModeEmoji(modeDef.id)} ${modeDef.title} Complete (${room.session.gamesCompleted}/${room.session.targetGames})`
                      : formatSessionBadge(room)}
                  </span>
                  <div className="text-sm sm:text-base font-bold text-white">
                    {latestHistory && latestHistory.winnerNames.length > 0
                      ? `🏆 +100 pts to ${latestHistory.winnerNames.join(' & ')}!`
                      : 'Scores updated on the leaderboard!'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowLeaderboardModal(true)}
                    className="btn-tactile btn-secondary rounded-xl px-4 py-2.5 text-sm text-[#FFC947]"
                  >
                    🏆 Standings
                  </button>
                  <button
                    id="host-advance-session-btn"
                    type="button"
                    onClick={handleAdvanceSession}
                    className={`btn-tactile rounded-xl px-5 py-2.5 text-sm sm:text-base ${
                      room.session.isComplete ? 'btn-primary-gold' : 'btn-primary-mint'
                    }`}
                  >
                    {room.session.isComplete
                      ? 'VIEW FINAL LEADERBOARD 🏆'
                      : room.session.mode === 'full' && nextFullGameId
                        ? `NEXT GAME (${room.session.gamesCompleted + 1}/${room.session.targetGames}): ${MINIGAME_MAP[nextFullGameId].title.toUpperCase()} ▶`
                        : room.session.mode === 'blitz'
                          ? `NEXT GAME VOTE (${room.session.gamesCompleted + 1}/${room.session.targetGames}) →`
                          : 'NEXT GAME VOTE →'}
                  </button>
                </div>
              </div>
            )}

            <ActiveHostModule
              room={room}
              minigameId={room.activeMinigameId}
              onBackToVoting={() => handleReturnToLobby(true)}
              onBackToLobby={() => handleReturnToLobby(false)}
            />
          </div>
        )}
      </main>

      {showLeaderboardModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowLeaderboardModal(false)}
        >
          <div
            className="arcade-panel rounded-3xl p-5 sm:p-6 w-full max-w-2xl max-h-[85dvh] overflow-y-auto animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white m-0">
                🏆 <span className="text-[#FFC947]">LEADERBOARD</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowLeaderboardModal(false)}
                className="btn-tactile btn-secondary rounded-xl px-3.5 py-1.5 text-xs"
              >
                Close ✕
              </button>
            </div>
            <SessionLeaderboardPanel room={room} showModeTabs showHistory />
          </div>
        </div>
      )}
    </div>
  );
}

import { MINIGAME_MAP, type MinigameId, type Player, type RoomState } from '@friends-box/shared';
import { AvatarArt } from '../components/AvatarArt';
import { MinigameIcon } from '../components/MinigameIcon';

export interface HostMinigameProps {
  room: RoomState;
  minigameId: MinigameId;
  onBackToVoting: () => void;
  onBackToLobby: () => void;
}

export interface PlayerMinigameProps {
  room: RoomState;
  me: Player;
  minigameId: MinigameId;
  onBuzz: () => void;
  onVipBackToVoting: () => void;
  onVipBackToLobby: () => void;
}

/**
 * Placeholder Host screen for any bootstrapped minigame.
 * Replace this component in minigames/registry.tsx once a minigame is built.
 */
export function EmptyHostMinigameShell({
  room,
  minigameId,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = MINIGAME_MAP[minigameId];
  const connectedCount = room.players.filter((p) => p.connected).length;

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-6 animate-pop-in">
      <div
        className="arcade-panel rounded-3xl p-6 sm:p-8 text-center relative overflow-hidden"
        style={{
          borderColor: `${game.accent}66`,
        }}
      >
        <div
          className="inline-flex items-center justify-center w-20 h-20 rounded-3xl mb-4"
          style={{ backgroundColor: `${game.accent}24` }}
        >
          <MinigameIcon id={minigameId} size={52} />
        </div>

        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-wide text-white">
          {game.title}
        </h1>
        <p className="text-[#C7C2E6] text-base sm:text-lg mt-2 max-w-xl mx-auto">
          {game.tagline}
        </p>

        {room.lastVoteOutcome?.wasTie && (
          <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#FFC947]/15 border border-[#FFC947]/40 px-4 py-1 text-xs font-bold text-[#FFD978]">
            Tie-breaker picked {game.title}!
          </div>
        )}

        <div className="mt-6 rounded-2xl bg-[#141129]/85 border border-white/10 p-5 text-left max-w-2xl mx-auto">
          <div className="flex items-center justify-between gap-3 mb-3">
            <span className="text-xs uppercase tracking-[0.16em] text-[#9A93C2] font-bold">
              Empty Minigame Shell • Live Connection Test
            </span>
            <span className="text-xs font-bold text-[#2CEAA3]">
              {connectedCount} / {room.players.length} phones synced
            </span>
          </div>

          <p className="text-sm text-[#D6D2F0]">
            Everyone in room <strong className="text-white">{room.code}</strong> is
            connected to this minigame shell. Tap{' '}
            <strong className="text-[#2CEAA3]">Send Test Buzz</strong> on any phone to
            verify real-time input below.
          </p>

          <div className="mt-4 min-h-[76px] rounded-xl bg-[#1D1938] border border-white/8 p-3 flex flex-wrap gap-2 items-center">
            {room.shellPings.length === 0 ? (
              <span className="text-xs text-[#847EA8] mx-auto">
                Waiting for players to buzz in from their phones…
              </span>
            ) : (
              room.shellPings.slice(0, 12).map((ping) => (
                <div
                  key={ping.id}
                  className="animate-pop-in inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 pl-1.5 pr-3 py-1"
                >
                  <AvatarArt avatarId={ping.avatarId} size={24} className="rounded-full" />
                  <span className="text-xs font-bold text-white">{ping.playerName}</span>
                  <span className="text-[11px] font-semibold text-[#2CEAA3]">buzzed!</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            id="host-shell-back-voting-btn"
            type="button"
            onClick={onBackToVoting}
            className="btn-tactile btn-primary-gold rounded-2xl px-6 py-3.5 text-base"
          >
            Vote Next Minigame
          </button>
          <button
            id="host-shell-back-lobby-btn"
            type="button"
            onClick={onBackToLobby}
            className="btn-tactile btn-secondary rounded-2xl px-6 py-3.5 text-base"
          >
            Back to Lobby ({room.code})
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Placeholder Phone Controller screen for any bootstrapped minigame.
 */
export function EmptyPlayerMinigameShell({
  room,
  me,
  minigameId,
  onBuzz,
  onVipBackToVoting,
  onVipBackToLobby,
}: PlayerMinigameProps) {
  const game = MINIGAME_MAP[minigameId];
  const myPingCount = room.shellPings.filter((p) => p.playerId === me.id).length;

  return (
    <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-between gap-5 py-2 animate-pop-in">
      <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center mb-3"
          style={{ backgroundColor: `${game.accent}24` }}
        >
          <MinigameIcon id={minigameId} size={42} />
        </div>

        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9A93C2]">
          Minigame Ready
        </span>
        <h1 className="font-display text-3xl font-bold text-white mt-1">
          {game.title}
        </h1>
        <p className="text-sm text-[#C7C2E6] mt-1.5">{game.tagline}</p>

        <div className="mt-5 w-full rounded-2xl bg-[#15122B] border border-white/10 p-4 text-xs text-[#B9B4D9]">
          This minigame is currently an empty shell. Tap the buzzer below to confirm your
          phone is synced live with the host screen!
        </div>

        <button
          id="player-shell-buzz-btn"
          type="button"
          onClick={onBuzz}
          className="btn-tactile btn-primary-mint w-full rounded-2xl py-5 text-xl mt-6"
        >
          SEND TEST BUZZ
        </button>

        {myPingCount > 0 && (
          <p className="text-xs font-bold text-[#2CEAA3] mt-3">
            Signal received on host screen ({myPingCount})
          </p>
        )}
      </div>

      {me.isVip ? (
        <div className="flex flex-col gap-2.5 safe-bottom">
          <button
            id="vip-shell-back-voting-btn"
            type="button"
            onClick={onVipBackToVoting}
            className="btn-tactile btn-primary-gold w-full rounded-2xl py-3.5 text-base"
          >
            VIP: Vote Another Game
          </button>
          <button
            id="vip-shell-back-lobby-btn"
            type="button"
            onClick={onVipBackToLobby}
            className="btn-tactile btn-secondary w-full rounded-2xl py-3 text-sm"
          >
            VIP: Return Everyone to Lobby
          </button>
        </div>
      ) : (
        <p className="text-center text-xs text-[#8D87B5] safe-bottom">
          Waiting for the Host or VIP to start the next round
        </p>
      )}
    </div>
  );
}

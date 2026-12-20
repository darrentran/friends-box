import { MINIGAME_MAP } from '@friends-box/shared';
import { MinigameIcon } from '../../components/MinigameIcon';
import { getSocket } from '../../lib/socket';
import type { PlayerMinigameProps } from '../EmptyMinigameShell';
import {
  formatMetricValue,
  getBenchmarkRulesCopy,
  useBenchmarkClock,
} from './benchmarkHelpers';
import { ReactionTimePhone } from './ReactionTimePhone';
import { TypingSprintPhone } from './TypingSprintPhone';
import { VisualMemoryPhone } from './VisualMemoryPhone';
import { ChimpTestPhone } from './ChimpTestPhone';
import { NumberMemoryPhone } from './NumberMemoryPhone';
import { SequenceMemoryPhone } from './SequenceMemoryPhone';

function Hearts({ lives, maxLives }: { lives: number; maxLives: number }) {
  if (maxLives <= 0) return null;
  return (
    <span className="inline-flex items-center gap-0.5 text-sm" aria-label={`${lives} lives`}>
      {Array.from({ length: maxLives }).map((_, i) => (
        <span
          key={i}
          className={
            i < lives
              ? 'text-[#FF5C8A] drop-shadow-[0_0_5px_rgba(255,92,138,0.65)]'
              : 'text-white/18'
          }
        >
          ♥
        </span>
      ))}
    </span>
  );
}

export function BenchmarkPlayerView({
  room,
  me,
  onVipBackToVoting,
  onVipBackToLobby,
}: PlayerMinigameProps) {
  const game = room.benchmark;
  const { syncedNow, remainingMs, progress } = useBenchmarkClock(game);

  function handleVipPlayAgain() {
    getSocket().emit('benchmark:play_again');
  }

  if (!game) {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-6 text-center">
        <p className="text-sm text-[#C7C2E6]">Syncing game…</p>
      </div>
    );
  }

  const meta = MINIGAME_MAP[game.kind];
  const myState = game.players.find((p) => p.playerId === me.id) ?? null;
  const myRank = game.players.findIndex((p) => p.playerId === me.id) + 1;
  const isWinner = game.winnerIds.includes(me.id);
  const timerSec = Math.ceil(remainingMs / 1000);

  return (
    <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-between gap-3 pb-2 safe-bottom animate-pop-in">
      {/* Compact HUD */}
      <div className="flex flex-col gap-1.5">
        <div className="rounded-2xl bg-[#1D1938]/95 border border-white/12 px-3.5 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0 inline-flex">
              <MinigameIcon id={game.kind} size={22} />
            </span>
            <span className="font-display text-sm text-white truncate">
              {meta.title}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {myState && myState.maxLives > 0 && (
              <Hearts lives={myState.lives} maxLives={myState.maxLives} />
            )}
            {myState && (
              <span className="font-display text-sm text-[#FFC947] tabular-nums">
                {formatMetricValue(game.kind, myState)}
              </span>
            )}
            {game.kind !== 'reaction-time' && game.phase === 'playing' && (
              <span
                className={`text-xs font-extrabold tabular-nums ${
                  remainingMs <= 10_000 ? 'text-[#FF5C8A] animate-pulse' : 'text-[#9A93C2]'
                }`}
              >
                {timerSec}s
              </span>
            )}
          </div>
        </div>

        {game.kind !== 'reaction-time' && game.phase === 'playing' && (
          <div className="h-2 w-full rounded-full bg-[#120F24] overflow-hidden border border-white/10">
            <div
              className="h-full rounded-full"
              style={{
                width: `${progress * 100}%`,
                background:
                  remainingMs <= 10_000
                    ? 'linear-gradient(90deg, #ff3b6b, #ff8a3d)'
                    : `linear-gradient(90deg, ${meta.accent}, #2ceaa3)`,
              }}
            />
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col justify-center">
        {game.phase === 'countdown' && (
          <div
            className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-4"
            style={{ borderColor: `${meta.accent}55` }}
          >
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center"
              style={{ backgroundColor: `${meta.accent}24` }}
            >
              <MinigameIcon id={game.kind} size={42} />
            </div>
            <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#FFC947]">
              Get Ready!
            </span>
            <div className="font-display text-7xl text-white">
              {Math.max(1, Math.ceil(remainingMs / 1000))}
            </div>
            <p className="text-xs text-[#C7C2E6] m-0">
              {getBenchmarkRulesCopy(game.kind)}
            </p>
          </div>
        )}

        {(game.phase === 'playing' || game.phase === 'round_result') && (
          !myState ? (
            <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-2">
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-[#B9B4D9]">
                Spectating Match
              </span>
              <p className="text-xs text-[#9A93C2] m-0">
                You’ll join automatically on the next Play Again!
              </p>
            </div>
          ) : game.kind === 'reaction-time' ? (
            <ReactionTimePhone game={game} me={me} syncedNow={syncedNow} />
          ) : game.kind === 'typing-test' ? (
            <TypingSprintPhone game={game} me={me} />
          ) : game.kind === 'visual-memory' ? (
            <VisualMemoryPhone game={game} me={me} />
          ) : game.kind === 'chimp-test' ? (
            <ChimpTestPhone game={game} me={me} />
          ) : game.kind === 'number-memory' ? (
            <NumberMemoryPhone game={game} me={me} />
          ) : (
            <SequenceMemoryPhone game={game} me={me} />
          )
        )}

        {game.phase === 'game_over' && (
          <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col items-center gap-4 border-[#FFC947]/55">
            <span className="rounded-full bg-[#FFC947]/20 border border-[#FFC947]/50 px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-[#FFD978]">
              {isWinner ? 'Champion!' : `Finished #${myRank || '-'}`}
            </span>
            <h2 className="font-display text-3xl text-white m-0">
              {isWinner ? 'YOU WON!' : 'Good Run!'}
            </h2>

            {myState && (
              <div className="w-full rounded-2xl bg-[#15122C] border border-white/10 p-4 flex flex-col items-center gap-1">
                <span className="text-[11px] uppercase tracking-wider text-[#9A93C2] font-bold">
                  Your Final Result
                </span>
                <span className="font-display text-3xl text-[#FFC947]">
                  {formatMetricValue(game.kind, myState)}
                </span>
                {myState.secondaryMetric && (
                  <span className="text-xs font-bold text-[#9CD1FF]">
                    {myState.secondaryMetric}
                  </span>
                )}
              </div>
            )}

            {me.isVip ? (
              <div className="w-full flex flex-col gap-2.5 mt-1">
                <button
                  id="benchmark-vip-play-again-btn"
                  type="button"
                  onClick={handleVipPlayAgain}
                  className="btn-tactile btn-primary-mint w-full rounded-2xl py-4 text-lg"
                >
                  VIP: PLAY AGAIN
                </button>
                <button
                  type="button"
                  onClick={onVipBackToVoting}
                  className="btn-tactile btn-primary-gold w-full rounded-2xl py-3 text-sm"
                >
                  VIP: Vote Another Game
                </button>
                <button
                  type="button"
                  onClick={onVipBackToLobby}
                  className="btn-tactile btn-secondary w-full rounded-2xl py-2.5 text-xs"
                >
                  VIP: Return to Lobby
                </button>
              </div>
            ) : (
              <p className="text-xs text-[#9A93C2] m-0">
                Waiting for the Host or VIP to start the next match…
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

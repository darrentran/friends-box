import { useEffect, useRef, useState } from 'react';
import type { TriviaCategoryPack } from '@friends-box/shared';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import { playSfx } from '../lib/audio';
import {
  HostGameOverPodium,
  HostGameTopBar,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
} from './newGameShared';

const ACCENT = '#EAB308';

const PACK_OPTIONS: ReadonlyArray<{ id: TriviaCategoryPack; label: string }> = [
  { id: 'mixed', label: '🌍 Mixed' },
  { id: 'entertainment', label: '🎬 Entertainment' },
  { id: 'science', label: '🔬 Science' },
  { id: 'sports', label: '⚽ Sports' },
  { id: 'gaming', label: '🎮 Gaming' },
];

const CHOICE_STYLES = [
  {
    letter: 'A',
    bg: 'bg-[#F43F5E]',
    bgSoft: 'bg-[#F43F5E]/20',
    border: 'border-[#F43F5E]',
    shadow: 'shadow-[0_5px_0_#9F1239]',
    text: 'text-white',
    badgeBg: 'bg-[#881337]/60',
  },
  {
    letter: 'B',
    bg: 'bg-[#3B82F6]',
    bgSoft: 'bg-[#3B82F6]/20',
    border: 'border-[#3B82F6]',
    shadow: 'shadow-[0_5px_0_#1D4ED8]',
    text: 'text-white',
    badgeBg: 'bg-[#1E3A8A]/60',
  },
  {
    letter: 'C',
    bg: 'bg-[#EAB308]',
    bgSoft: 'bg-[#EAB308]/20',
    border: 'border-[#EAB308]',
    shadow: 'shadow-[0_5px_0_#A16207]',
    text: 'text-[#1C1328]',
    badgeBg: 'bg-[#713F12]/25',
  },
  {
    letter: 'D',
    bg: 'bg-[#10B981]',
    bgSoft: 'bg-[#10B981]/20',
    border: 'border-[#10B981]',
    shadow: 'shadow-[0_5px_0_#047857]',
    text: 'text-[#052E16]',
    badgeBg: 'bg-[#064E3B]/25',
  },
] as const;

function difficultyStyle(diff: 'easy' | 'medium' | 'hard'): string {
  if (diff === 'easy') return 'bg-[#2CEAA3]/20 border-[#2CEAA3]/55 text-[#2CEAA3]';
  if (diff === 'hard') return 'bg-[#F43F5E]/20 border-[#F43F5E]/55 text-[#FDA4AF]';
  return 'bg-[#EAB308]/20 border-[#EAB308]/55 text-[#FDE047]';
}

function packLabel(pack: TriviaCategoryPack): string {
  return PACK_OPTIONS.find((p) => p.id === pack)?.label ?? '🌍 Mixed';
}

export function TriviaShowdownHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.triviaShowdown;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const [confirmSwitchOpen, setConfirmSwitchOpen] = useState(false);

  useEffect(() => {
    setConfirmSwitchOpen(false);
  }, [game?.pack, game?.phase === 'countdown', game?.phase === 'game_over']);

  if (!game) return null;

  const isFreeSwitchPhase = game.phase === 'countdown' || game.phase === 'game_over';

  function handlePackClick(packId: TriviaCategoryPack, force = false) {
    if (packId === game?.pack) return;
    emitMinigameAction('set_pack', force ? { pack: packId, force: true } : { pack: packId });
    setConfirmSwitchOpen(false);
  }

  const packSwitcherBar = isFreeSwitchPhase ? (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {PACK_OPTIONS.map((pk) => {
        const active = game.pack === pk.id;
        return (
          <button
            key={pk.id}
            type="button"
            disabled={active}
            onClick={() => handlePackClick(pk.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold border transition-colors ${
              active
                ? 'bg-[#EAB308] text-[#1C1328] border-[#EAB308] cursor-default'
                : 'bg-white/8 text-[#C7C2E6] border-white/15 hover:bg-white/15 cursor-pointer'
            }`}
          >
            {pk.label}
          </button>
        );
      })}
      <span className="rounded-full bg-white/8 border border-white/15 px-3 py-1.5 text-[11px] font-bold text-[#B9B4D9]">
        {game.dataSource === 'opentdb' ? '🌐 Open Trivia DB Live' : '📚 Curated Bank'}
      </span>
    </div>
  ) : (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="rounded-full bg-[#EAB308]/20 border border-[#EAB308]/60 px-3.5 py-1.5 text-xs font-extrabold text-[#FDE047]">
          🔒 {packLabel(game.pack)}
        </span>
        <span className="rounded-full bg-white/8 border border-white/15 px-3 py-1.5 text-[11px] font-bold text-[#B9B4D9]">
          {game.dataSource === 'opentdb' ? '🌐 Open Trivia DB Live' : '📚 Curated Bank'}
        </span>
        <button
          type="button"
          onClick={() => setConfirmSwitchOpen((prev) => !prev)}
          className="rounded-full bg-white/8 hover:bg-white/15 border border-white/20 px-3 py-1.5 text-[11px] font-extrabold text-[#C7C2E6] transition-colors cursor-pointer"
        >
          {confirmSwitchOpen ? '✕ Cancel' : 'Switch Pack'}
        </button>
      </div>

      {confirmSwitchOpen && (
        <div className="rounded-2xl bg-[#16132E]/95 border border-[#F43F5E]/50 px-4 py-2.5 flex flex-wrap items-center justify-center gap-2 animate-pop-in">
          <span className="text-[11px] font-extrabold text-[#FDA4AF]">
            ⚠️ Restart match with:
          </span>
          {PACK_OPTIONS.filter((pk) => pk.id !== game.pack).map((pk) => (
            <button
              key={pk.id}
              type="button"
              onClick={() => handlePackClick(pk.id, true)}
              className="rounded-full bg-[#F43F5E]/20 hover:bg-[#F43F5E]/35 border border-[#F43F5E]/60 px-3 py-1 text-xs font-extrabold text-white transition-colors cursor-pointer"
            >
              {pk.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  if (game.phase === 'game_over') {
    return (
      <div className="w-full max-w-6xl mx-auto flex flex-col gap-4">
        <HostGameOverPodium
          title="TRIVIA SHOWDOWN"
          accent={ACCENT}
          winnerIds={game.winnerIds}
          rows={game.players.map((p) => ({
            playerId: p.playerId,
            name: p.name,
            avatarId: p.avatarId,
            headline: `${p.score.toLocaleString()} pts`,
            subtext: p.bestStreak > 1 ? `🔥 Best streak: ${p.bestStreak}` : undefined,
          }))}
          onBackToVoting={onBackToVoting}
          onBackToLobby={onBackToLobby}
        />
        <div className="arcade-panel rounded-2xl px-4 py-3 flex flex-col items-center gap-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#9A93C2]">
            Switch Pack & Start Fresh Match
          </div>
          {packSwitcherBar}
        </div>
      </div>
    );
  }

  const secs = Math.max(0, Math.ceil(remainingMs / 1000));
  const urgent = secs > 0 && secs <= 5;
  const q = game.currentQuestion;
  const lockedAnswers = game.players.filter((p) => p.lockedAnswerIndex !== null).length;
  const lockedWagers = game.players.filter((p) => p.wager !== null).length;
  const timerPct =
    game.phase === 'question' && game.phaseDurationMs > 0
      ? Math.max(0, Math.min(100, (remainingMs / game.phaseDurationMs) * 100))
      : 0;

  const denseStandings = game.players.length > 8;

  return (
    <section
      className={`w-full ${
        denseStandings ? 'max-w-6xl' : 'max-w-5xl'
      } mx-auto flex flex-col gap-4 animate-pop-in`}
    >
      <HostGameTopBar
        title="TRIVIA SHOWDOWN"
        accent={ACCENT}
        subtitle={`Question ${game.roundNumber}/${game.totalRounds} • Speed + streaks score big, Round 8 is Final All-In Wager!`}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {/* Category Pack Switcher + Data Source Pill */}
      {packSwitcherBar}

      {game.phase === 'countdown' && (
        <div className="arcade-panel rounded-3xl p-10 text-center flex flex-col items-center gap-3">
          <div className="text-6xl">⚡</div>
          <div className="font-display text-7xl font-bold" style={{ color: ACCENT }}>
            {Math.max(1, secs)}
          </div>
          <p className="text-base text-[#C7C2E6] m-0">
            Fastest brains win — Trivia Showdown starting!
          </p>
        </div>
      )}

      {game.phase === 'wager' && (
        <div className="arcade-panel rounded-3xl p-6 sm:p-8 border-2 border-[#EAB308]/65 flex flex-col gap-6 text-center shadow-[0_0_40px_rgba(234,179,8,0.2)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full bg-[#EAB308] text-[#1C1328] px-4 py-1 text-xs font-extrabold uppercase tracking-wider">
              🏆 ROUND {game.roundNumber} • FINAL ALL-IN WAGER
            </span>
            <span
              className={`font-display text-3xl font-bold tabular-nums px-3.5 py-1 rounded-2xl border ${
                urgent
                  ? 'bg-[#F43F5E]/25 border-[#F43F5E] text-[#FDA4AF] animate-pulse'
                  : 'bg-black/30 border-[#EAB308]/45 text-[#FDE047]'
              }`}
            >
              ⏱ {secs}s
            </span>
          </div>

          <div className="rounded-3xl bg-gradient-to-br from-[#EAB308]/20 to-[#F59E0B]/10 border-2 border-[#EAB308]/55 p-6">
            <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#FDE047]">
              Final Question Category
            </div>
            <h2 className="font-display text-3xl sm:text-5xl font-bold text-white mt-2 mb-1">
              {q?.category ?? 'Final Showdown'}
            </h2>
            <p className="text-sm text-[#FEF3C7] m-0">
              Lock your wager on your phone! Right answer wins your wager, wrong answer loses it.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2]">
              Wagers Locked ({lockedWagers}/{game.players.length})
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 text-left">
              {game.players.map((p) => {
                const locked = p.wager !== null;
                return (
                  <div
                    key={p.playerId}
                    className={`rounded-2xl px-3.5 py-2.5 border flex items-center gap-2.5 ${
                      locked
                        ? 'bg-[#EAB308]/18 border-[#EAB308]/60'
                        : 'bg-[#16132E] border-white/10'
                    }`}
                  >
                    <AvatarArt avatarId={p.avatarId} size={32} className="rounded-xl shrink-0" />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-white truncate">{p.name}</div>
                      <div
                        className={`text-[11px] font-extrabold ${
                          locked ? 'text-[#FDE047]' : 'text-[#A59FCE]'
                        }`}
                      >
                        {locked ? '✓ Wager Locked' : `${p.score.toLocaleString()} pts`}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {(game.phase === 'question' || game.phase === 'round_result') && q && (
        <div
          className={
            denseStandings
              ? 'flex flex-col gap-4'
              : 'grid grid-cols-1 lg:grid-cols-[1.5fr_0.85fr] gap-4'
          }
        >
          <div className="arcade-panel rounded-3xl overflow-hidden flex flex-col">
            {/* Smooth draining visual timer bar */}
            <div className="w-full h-2 bg-black/40 overflow-hidden">
              <div
                className="h-full transition-[width] duration-100 ease-linear"
                style={{
                  width: game.phase === 'question' ? `${timerPct}%` : '0%',
                  background: urgent
                    ? 'linear-gradient(90deg, #F43F5E, #FB7185)'
                    : timerPct < 45
                      ? 'linear-gradient(90deg, #F59E0B, #EAB308)'
                      : 'linear-gradient(90deg, #2CEAA3, #EAB308)',
                }}
              />
            </div>

            <div className="p-5 sm:p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#EAB308]/20 border border-[#EAB308]/55 px-3 py-1 text-xs font-extrabold text-[#FDE047]">
                  {q.category}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold uppercase ${difficultyStyle(
                    q.difficulty
                  )}`}
                >
                  {q.difficulty}
                </span>
                {q.isFinalWager && (
                  <span className="rounded-full bg-[#EAB308] text-[#1C1328] px-3 py-1 text-[11px] font-extrabold uppercase">
                    🔥 FINAL WAGER
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                {game.phase === 'question' ? (
                  <>
                    <span className="text-xs font-extrabold text-[#2CEAA3]">
                      {lockedAnswers}/{game.players.length} locked
                    </span>
                    <span
                      className={`font-display text-2xl font-bold tabular-nums px-3 py-0.5 rounded-xl border ${
                        urgent
                          ? 'bg-[#F43F5E]/25 border-[#F43F5E] text-[#FDA4AF] animate-pulse'
                          : 'bg-black/30 border-white/15 text-[#FFC947]'
                      }`}
                    >
                      ⏱ {secs}s
                    </span>
                  </>
                ) : (
                  <span className="text-xs font-extrabold text-[#FFC947]">Next in {secs}s</span>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-[#14102B]/90 border border-white/12 p-5 sm:p-6 text-center">
              <h2 className="font-display text-xl sm:text-3xl leading-snug text-white m-0">
                {q.question}
              </h2>
            </div>

            {/* 4 Kahoot-style Choice Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {q.choices.map((choiceText, idx) => {
                const style = CHOICE_STYLES[idx] ?? CHOICE_STYLES[0];
                const isReveal = game.phase === 'round_result';
                const isCorrect = isReveal && q.correctIndex === idx;
                const pickers = game.players.filter((p) => p.lockedAnswerIndex === idx);

                return (
                  <div
                    key={idx}
                    className={`rounded-2xl p-4 border-2 flex flex-col justify-between gap-2 transition-all ${
                      isReveal
                        ? isCorrect
                          ? 'bg-[#2CEAA3]/25 border-[#2CEAA3] shadow-[0_0_26px_rgba(44,234,163,0.35)] scale-[1.01]'
                          : 'bg-[#16132E]/70 border-white/10 opacity-55'
                        : `${style.bgSoft} ${style.border}`
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`w-9 h-9 rounded-xl font-display text-lg font-bold flex items-center justify-center shrink-0 ${
                          isReveal && isCorrect
                            ? 'bg-[#2CEAA3] text-[#052E16]'
                            : `${style.bg} ${style.text}`
                        }`}
                      >
                        {isReveal && isCorrect ? '✓' : style.letter}
                      </span>
                      <span className="font-display text-lg sm:text-xl font-bold text-white leading-snug break-words min-w-0">
                        {choiceText}
                      </span>
                    </div>

                    {isReveal && (
                      <div className="flex items-center justify-between gap-2 pt-1.5 text-xs font-extrabold">
                        <span className={isCorrect ? 'text-[#2CEAA3]' : 'text-[#A59FCE]'}>
                          {isCorrect ? '✅ Correct Answer' : ''}
                        </span>
                        {pickers.length > 0 ? (
                          <div className="flex flex-wrap items-center justify-end gap-1">
                            {pickers.slice(0, 5).map((picker) => (
                              <span
                                key={picker.playerId}
                                title={picker.name}
                                className="inline-flex items-center gap-1 rounded-full bg-black/45 border border-white/20 pl-0.5 pr-2 py-0.5 text-[11px] font-extrabold text-white"
                              >
                                <AvatarArt
                                  avatarId={picker.avatarId}
                                  size={20}
                                  className="rounded-full shrink-0"
                                />
                                <span className="max-w-[64px] truncate">{picker.name}</span>
                              </span>
                            ))}
                            {pickers.length > 5 && (
                              <span className="rounded-full bg-black/45 border border-white/20 px-2 py-0.5 text-[11px] text-white">
                                +{pickers.length - 5}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#9A93C2]/80">0 picks</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Dramatic Round 8 Final Wager Recap Strip */}
            {game.phase === 'round_result' && q.isFinalWager && (() => {
              const compactRecap = game.players.length > 6;
              return (
                <div
                  className={`rounded-2xl bg-gradient-to-r from-[#EAB308]/20 via-[#F59E0B]/15 to-[#EAB308]/20 border border-[#EAB308]/60 flex flex-col animate-pop-in ${
                    compactRecap ? 'p-3 gap-1.5' : 'p-4 gap-2.5'
                  }`}
                >
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#FDE047]">
                    🏆 Final Wager Recap
                  </div>
                  <div
                    className={`flex flex-wrap ${
                      compactRecap ? 'gap-1.5 max-h-28 overflow-y-auto pr-1' : 'gap-2'
                    }`}
                  >
                    {game.players.map((p) => {
                      const bet = p.wager ?? 0;
                      const delta = p.lastRoundPoints;
                      const won = p.lastCorrect === true;
                      const deltaLabel = won
                        ? `+${delta.toLocaleString()}`
                        : delta < 0
                          ? `${delta.toLocaleString()}`
                          : '0';

                      if (compactRecap) {
                        return (
                          <div
                            key={p.playerId}
                            title={`${p.name} wagered ${bet.toLocaleString()} → ${deltaLabel}`}
                            className={`rounded-lg px-2 py-1 border inline-flex items-center gap-1 text-[11px] font-extrabold ${
                              won
                                ? 'bg-[#2CEAA3]/15 border-[#2CEAA3]/55 text-[#2CEAA3]'
                                : 'bg-[#F43F5E]/15 border-[#F43F5E]/55 text-[#FDA4AF]'
                            }`}
                          >
                            <span className="text-white max-w-[96px] truncate">{p.name}:</span>
                            <span>{deltaLabel}</span>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={p.playerId}
                          className={`rounded-xl px-3 py-1.5 border flex items-center gap-2 text-xs font-extrabold ${
                            won
                              ? 'bg-[#2CEAA3]/15 border-[#2CEAA3]/55 text-[#2CEAA3]'
                              : 'bg-[#F43F5E]/15 border-[#F43F5E]/55 text-[#FDA4AF]'
                          }`}
                        >
                          <AvatarArt avatarId={p.avatarId} size={22} className="rounded-lg shrink-0" />
                          <span className="text-white">{p.name}</span>
                          <span className="text-[#E5E1FA]/85">
                            wagered {bet.toLocaleString()} →
                          </span>
                          <span>{won ? `${deltaLabel}!` : deltaLabel}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
            </div>
          </div>

          <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-2.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2]">
              Standings
            </div>
            <div
              className={
                denseStandings
                  ? 'grid grid-cols-2 lg:grid-cols-4 gap-2'
                  : 'flex flex-col gap-2.5'
              }
            >
              {game.players.map((p, idx) => (
                <div
                  key={p.playerId}
                  className={`rounded-2xl bg-[#16132E] border border-white/10 flex items-center justify-between ${
                    denseStandings ? 'px-3 py-2 gap-2' : 'px-3.5 py-2.5 gap-2'
                  }`}
                >
                  <div
                    className={`flex items-center min-w-0 ${
                      denseStandings ? 'gap-2' : 'gap-2.5'
                    }`}
                  >
                    <span
                      className={`font-display font-bold text-[#FFC947] text-center shrink-0 ${
                        denseStandings ? 'text-xs w-5' : 'text-sm w-5'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <AvatarArt
                      avatarId={p.avatarId}
                      size={denseStandings ? 28 : 32}
                      className="rounded-xl shrink-0"
                    />
                    <div className="min-w-0">
                      <div
                        className={`font-bold text-white truncate flex items-center gap-1 ${
                          denseStandings ? 'text-xs sm:text-sm' : 'text-sm gap-1.5'
                        }`}
                      >
                        <span className="truncate">{p.name}</span>
                        {p.streak >= 2 && (
                          <span className="text-[10px] font-extrabold text-[#FDE047] shrink-0">
                            🔥{p.streak}
                          </span>
                        )}
                      </div>
                      <div
                        className={`font-bold text-[#A59FCE] truncate ${
                          denseStandings ? 'text-[10px]' : 'text-[11px]'
                        }`}
                      >
                        {game.phase === 'round_result' ? (
                          p.lastCorrect ? (
                            <span className="text-[#2CEAA3]">
                              ✓ +{p.lastRoundPoints.toLocaleString()}
                            </span>
                          ) : p.lastRoundPoints < 0 ? (
                            <span className="text-[#FDA4AF]">
                              ✗ {p.lastRoundPoints.toLocaleString()}
                            </span>
                          ) : (
                            <span className="text-[#FDA4AF]">✗ Missed</span>
                          )
                        ) : p.lockedAnswerIndex !== null ? (
                          <span className="text-[#2CEAA3]">✓ Locked in!</span>
                        ) : (
                          'Thinking…'
                        )}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-display font-bold text-[#EAB308] shrink-0 ${
                      denseStandings ? 'text-base' : 'text-lg'
                    }`}
                  >
                    {p.score.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function TriviaShowdownPlayerView({
  room,
  me,
  onVipBackToVoting,
  onVipBackToLobby,
}: PlayerMinigameProps) {
  const game = room.triviaShowdown;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;

  const maxWager = Math.max(500, myState?.score ?? 0);
  const [wagerVal, setWagerVal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastResultSfxRoundRef = useRef<number | null>(null);

  useEffect(() => {
    if (game?.phase === 'wager') {
      setWagerVal(Math.round(maxWager * 0.5));
    }
    setBusy(false);
    setErrorMsg(null);
  }, [game?.phase, game?.roundNumber, maxWager]);

  useEffect(() => {
    if (!errorMsg) return;
    const id = setTimeout(() => setErrorMsg(null), 3500);
    return () => clearTimeout(id);
  }, [errorMsg]);

  useEffect(() => {
    if (
      game?.phase === 'round_result' &&
      myState &&
      lastResultSfxRoundRef.current !== game.roundNumber
    ) {
      lastResultSfxRoundRef.current = game.roundNumber;
      if (myState.lastCorrect === true) {
        playSfx('correct');
      } else if (myState.lastCorrect === false) {
        playSfx('wrong');
      }
    }
    if (game?.phase === 'countdown') {
      lastResultSfxRoundRef.current = null;
    }
  }, [game?.phase, game?.roundNumber, myState?.lastCorrect]);

  if (!game || !myState) return null;

  const secs = Math.max(0, Math.ceil(remainingMs / 1000));
  const urgent = secs > 0 && secs <= 5;
  const q = game.currentQuestion;
  const isFinal = Boolean(q?.isFinalWager || game.phase === 'wager');
  const timerPct =
    game.phase === 'question' && game.phaseDurationMs > 0
      ? Math.max(0, Math.min(100, (remainingMs / game.phaseDurationMs) * 100))
      : 0;

  const vipPackSwitcher = me.isVip && (game.phase === 'countdown' || game.phase === 'game_over') && (
    <div className="rounded-2xl bg-[#16132E]/90 border border-white/12 p-3 flex flex-col gap-2">
      <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A93C2]">
        VIP Pack Switcher
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {PACK_OPTIONS.map((pk) => {
          const active = game.pack === pk.id;
          return (
            <button
              key={pk.id}
              type="button"
              disabled={active}
              onClick={() => {
                if (active) return;
                emitMinigameAction('set_pack', { pack: pk.id }, (res) => {
                  if (!res.ok) setErrorMsg(res.error);
                });
              }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold border transition-colors ${
                active
                  ? 'bg-[#EAB308] text-[#1C1328] border-[#EAB308] cursor-default'
                  : 'bg-white/8 text-[#C7C2E6] border-white/15 hover:bg-white/15 cursor-pointer'
              }`}
            >
              {pk.label}
            </button>
          );
        })}
      </div>
    </div>
  );

  if (game.phase === 'game_over') {
    const rank = game.winnerIds.includes(me.id)
      ? 1
      : game.players.findIndex((p) => p.playerId === me.id) + 1;
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-6 text-center flex flex-col gap-4 animate-pop-in">
        <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: ACCENT }}>
          Trivia Showdown Complete • #{rank} Place
        </div>
        <div className="font-display text-5xl font-bold text-[#FFC947]">
          {myState.score.toLocaleString()} pts
        </div>
        {myState.bestStreak > 1 && (
          <div className="text-sm font-extrabold text-[#FDE047]">
            🔥 Best Streak: {myState.bestStreak} in a row!
          </div>
        )}
        {vipPackSwitcher}
        {me.isVip && (
          <div className="flex flex-col gap-2.5 pt-1 safe-bottom">
            <button
              type="button"
              onClick={emitMinigamePlayAgain}
              className="btn-tactile btn-primary-gold rounded-2xl py-3.5 text-base"
            >
              Play Again ↻
            </button>
            <button
              type="button"
              onClick={onVipBackToVoting}
              className="btn-tactile btn-secondary rounded-2xl py-3 text-sm"
            >
              Pick Another Game
            </button>
            <button
              type="button"
              onClick={onVipBackToLobby}
              className="btn-tactile btn-secondary rounded-2xl py-3 text-sm"
            >
              Lobby
            </button>
          </div>
        )}
      </div>
    );
  }

  const clampedWager = Math.max(0, Math.min(maxWager, Math.round(wagerVal)));
  const wagerStep = maxWager < 100 ? 1 : 10;
  const sliderMax = Math.ceil(maxWager / wagerStep) * wagerStep;

  function handleLockWager() {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    emitMinigameAction('wager', { amount: clampedWager }, (res) => {
      setBusy(false);
      if (!res.ok) setErrorMsg(res.error);
    });
  }

  function handleAnswer(choiceIndex: number) {
    if (busy || myState?.lockedAnswerIndex !== null) return;
    setBusy(true);
    setErrorMsg(null);
    emitMinigameAction('answer', { choiceIndex }, (res) => {
      setBusy(false);
      if (!res.ok) setErrorMsg(res.error);
    });
  }

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      {/* Player HUD */}
      <div className="arcade-panel rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-extrabold">
        <span style={{ color: ACCENT }}>
          {isFinal ? '🏆 FINAL WAGER' : `⚡ Q${game.roundNumber}/${game.totalRounds}`}
        </span>
        <div className="flex items-center gap-2">
          {myState.streak >= 2 && <span className="text-[#FDE047]">🔥{myState.streak}</span>}
          <span className="text-[#FFC947]">{myState.score.toLocaleString()} pts</span>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 tabular-nums border ${
            urgent
              ? 'bg-[#F43F5E]/25 border-[#F43F5E] text-[#FDA4AF] animate-pulse'
              : 'bg-white/10 border-white/15 text-[#FFC947]'
          }`}
        >
          ⏱ {secs}s
        </span>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl bg-[#F43F5E]/20 border border-[#F43F5E]/65 px-3.5 py-2 text-xs font-extrabold text-[#FDA4AF] text-center animate-pop-in"
        >
          ⚠️ {errorMsg}
        </div>
      )}

      {game.phase === 'countdown' && (
        <div className="arcade-panel rounded-3xl p-8 text-center flex flex-col gap-3">
          <div className="text-4xl">⚡</div>
          <div className="font-display text-4xl font-bold" style={{ color: ACCENT }}>
            {Math.max(1, secs)}
          </div>
          <p className="text-xs text-[#B9B4D9] m-0">Get ready to buzz in fast!</p>
          {vipPackSwitcher}
        </div>
      )}

      {game.phase === 'wager' && (
        <div className="arcade-panel rounded-3xl p-5 border-2 border-[#EAB308]/55 flex flex-col gap-4">
          <div className="text-center">
            <span className="inline-block rounded-full bg-[#EAB308] text-[#1C1328] px-3 py-0.5 text-[11px] font-extrabold uppercase">
              🏆 Final Wager Category
            </span>
            <div className="font-display text-2xl font-bold text-white mt-2">
              {q?.category ?? 'Final Question'}
            </div>
            <div className="text-xs text-[#B9B4D9] mt-0.5">
              Max wager: <strong className="text-[#FDE047]">{maxWager.toLocaleString()} pts</strong>
            </div>
          </div>

          {myState.wager === null ? (
            <>
              <div className="rounded-2xl bg-[#14102B] border border-[#EAB308]/40 py-3 text-center">
                <div className="text-[11px] font-bold uppercase text-[#A59FCE]">Your Wager</div>
                <div className="font-display text-4xl font-bold text-[#FDE047] tabular-nums">
                  {clampedWager.toLocaleString()}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: '0', amt: 0 },
                  { label: '25%', amt: Math.round(maxWager * 0.25) },
                  { label: '50%', amt: Math.round(maxWager * 0.5) },
                  { label: 'ALL-IN', amt: maxWager },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setWagerVal(preset.amt)}
                    className={`rounded-xl py-2 text-xs font-extrabold border cursor-pointer transition-colors ${
                      clampedWager === preset.amt
                        ? 'bg-[#EAB308] text-[#1C1328] border-[#EAB308]'
                        : 'bg-white/8 text-white border-white/15 hover:bg-white/15'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <input
                type="range"
                min={0}
                max={sliderMax}
                step={wagerStep}
                value={clampedWager === maxWager ? sliderMax : clampedWager}
                onChange={(e) => setWagerVal(Math.min(maxWager, Number(e.target.value)))}
                aria-label="Final wager amount"
                className="w-full h-3 accent-[#EAB308] cursor-pointer"
              />

              <button
                type="button"
                disabled={busy}
                onClick={handleLockWager}
                className="btn-tactile btn-primary-gold w-full rounded-2xl py-3.5 text-base"
              >
                LOCK WAGER
              </button>
            </>
          ) : (
            <div className="rounded-2xl bg-[#EAB308]/18 border border-[#EAB308]/60 p-5 text-center flex flex-col gap-1">
              <div className="font-display text-xl font-bold text-[#FDE047]">
                ✓ Wager Locked: {myState.wager.toLocaleString()} pts
              </div>
              <div className="text-xs text-[#FEF3C7]">
                Waiting for other players to lock their wagers…
              </div>
            </div>
          )}
        </div>
      )}

      {game.phase === 'question' && q && (
        <div className="flex flex-col gap-2.5">
          <div className="arcade-panel rounded-2xl overflow-hidden flex flex-col">
            <div className="w-full h-1.5 bg-black/40 overflow-hidden">
              <div
                className="h-full transition-[width] duration-100 ease-linear"
                style={{
                  width: `${timerPct}%`,
                  background: urgent
                    ? 'linear-gradient(90deg, #F43F5E, #FB7185)'
                    : 'linear-gradient(90deg, #2CEAA3, #EAB308)',
                }}
              />
            </div>
            <div className="p-3.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
                <span className="text-[#FDE047] truncate">{q.category}</span>
                {q.isFinalWager && myState.wager !== null ? (
                  <span className="rounded-full bg-[#EAB308]/25 border border-[#EAB308]/60 px-2 py-0.5 text-[#FDE047] shrink-0">
                    Wager: {myState.wager.toLocaleString()}
                  </span>
                ) : (
                  <span className="uppercase text-[#A59FCE] shrink-0">{q.difficulty}</span>
                )}
              </div>
              <div className="font-display text-base font-bold text-white leading-snug">
                {q.question}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {q.choices.map((choiceText, idx) => {
              const style = CHOICE_STYLES[idx] ?? CHOICE_STYLES[0];
              const isLocked = myState.lockedAnswerIndex !== null;
              const isPicked = myState.lockedAnswerIndex === idx;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={busy || isLocked}
                  onClick={() => handleAnswer(idx)}
                  className={`btn-tactile w-full rounded-2xl px-4 py-4 justify-start text-left ${style.bg} ${style.text} ${style.shadow} ${
                    isLocked && !isPicked ? 'opacity-40' : ''
                  } ${isPicked ? 'ring-4 ring-white' : ''}`}
                >
                  <span
                    className={`w-8 h-8 rounded-xl ${style.badgeBg} font-display text-base font-bold flex items-center justify-center shrink-0`}
                  >
                    {isPicked ? '✓' : style.letter}
                  </span>
                  <span className="font-display text-base font-bold leading-snug break-words min-w-0">
                    {choiceText}
                  </span>
                </button>
              );
            })}
          </div>

          {myState.lockedAnswerIndex !== null && (
            <div className="text-center text-xs font-extrabold text-[#2CEAA3] pt-1">
              ✓ Answer locked in — waiting for reveal!
            </div>
          )}
        </div>
      )}

      {game.phase === 'round_result' && q && (
        <div className="arcade-panel rounded-3xl p-5 text-center flex flex-col gap-3">
          <div
            className={`font-display text-3xl font-bold ${
              myState.lastCorrect ? 'text-[#2CEAA3]' : 'text-[#FDA4AF]'
            }`}
          >
            {myState.lastCorrect
              ? `✅ CORRECT! (+${myState.lastRoundPoints.toLocaleString()})`
              : myState.lastRoundPoints < 0
                ? `❌ WRONG (${myState.lastRoundPoints.toLocaleString()})`
                : '❌ MISSED!'}
          </div>

          {myState.streak >= 2 && (
            <div className="inline-flex self-center rounded-full bg-[#EAB308]/20 border border-[#EAB308]/55 px-3 py-1 text-xs font-extrabold text-[#FDE047]">
              🔥 {myState.streak} Answer Streak!
            </div>
          )}

          {q.correctIndex !== null && q.choices[q.correctIndex] && (
            <div className="rounded-2xl bg-[#2CEAA3]/15 border border-[#2CEAA3]/50 p-3.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#2CEAA3]">
                Correct Answer
              </div>
              <div className="font-display text-lg font-bold text-white mt-0.5">
                {CHOICE_STYLES[q.correctIndex]?.letter}: {q.choices[q.correctIndex]}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

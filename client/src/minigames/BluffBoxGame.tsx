import { useEffect, useMemo, useState } from 'react';
import type { BluffBoxOption, BluffBoxPrivateState } from '@friends-box/shared';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import {
  HostGameOverPodium,
  HostGameTopBar,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
  usePrivateMinigameState,
} from './newGameShared';

const ACCENT = '#F43F5E';

function normalizeLocal(raw: string): string {
  let s = raw
    .toLowerCase()
    .replace(/['"`“”‘’]/g, '')
    .replace(/[.,!?;:()[\]{}\-—–/\\]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  s = s.replace(/^(?:a|an|the)\s+/, '').trim();
  if (s.length > 3 && s.endsWith('s') && !s.endsWith('ss')) {
    s = s.slice(0, -1);
  }
  return s;
}

function PromptSentence({
  promptText,
  filledTruth,
  compact = false,
}: {
  promptText: string;
  filledTruth?: string | null;
  compact?: boolean;
}) {
  const parts = promptText.split('______');
  if (parts.length < 2) {
    return <span>{promptText}</span>;
  }

  return (
    <>
      {parts.map((part, idx) => (
        <span key={idx}>
          {part}
          {idx < parts.length - 1 &&
            (filledTruth ? (
              <span
                className={`inline-block align-baseline mx-1 rounded-xl bg-[#2CEAA3]/20 border-2 border-[#2CEAA3] text-[#2CEAA3] font-display font-bold shadow-[0_0_20px_rgba(44,234,163,0.35)] ${
                  compact ? 'px-2 py-0.5 text-base' : 'px-3.5 py-0.5'
                }`}
              >
                {filledTruth}
              </span>
            ) : (
              <span
                className={`inline-block align-baseline mx-1 rounded-xl bg-[#F43F5E]/20 border-2 border-[#F43F5E] text-[#FDA4AF] font-display font-bold tracking-widest shadow-[0_0_22px_rgba(244,63,94,0.45)] ${
                  compact ? 'px-2.5 py-0.5 text-sm' : 'px-4 py-0.5'
                }`}
              >
                ______
              </span>
            ))}
        </span>
      ))}
    </>
  );
}

export function BluffBoxHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.bluffBox;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());

  if (!game) return null;

  if (game.phase === 'game_over') {
    return (
      <HostGameOverPodium
        title="BLUFF BOX"
        accent={ACCENT}
        winnerIds={game.winnerIds}
        rows={game.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          avatarId: p.avatarId,
          headline: `${p.score.toLocaleString()} pts`,
          subtext:
            p.fooledCount > 0
              ? `🤡 Fooled ${p.fooledCount} friend${p.fooledCount === 1 ? '' : 's'}`
              : p.score > 0
                ? '🔍 Spotted the truth'
                : '0 fooled',
        }))}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />
    );
  }

  const secs = Math.max(0, Math.ceil(remainingMs / 1000));
  const urgent = secs > 0 && secs <= 5;
  const activePlayers = game.players.filter((p) => p.connected);
  const waitingPool = activePlayers.length > 0 ? activePlayers : game.players;
  const connectedCount = waitingPool.length;
  const readyCount = waitingPool.filter((p) => p.submittedLie).length;
  const votedCount = waitingPool.filter((p) => p.votedOptionId !== null).length;
  const truthPoints = game.isFinalRound ? 2000 : 1000;
  const denseStandings = game.players.length > 8;

  return (
    <section
      className={`w-full ${
        denseStandings ? 'max-w-6xl' : 'max-w-5xl'
      } mx-auto flex flex-col gap-4 animate-pop-in`}
    >
      <HostGameTopBar
        title="BLUFF BOX"
        accent={ACCENT}
        subtitle={`Round ${game.roundNumber}/${game.totalRounds} • ${
          game.isFinalRound
            ? '🔥 2× FINAL BLUFF! Double points for truth (+2,000) & fooled lies (+1,000)!'
            : 'Write believable lies (+500/fooled) & spot the real truth (+1,000)!'
        }`}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {game.phase === 'countdown' && (
        <div className="arcade-panel rounded-3xl p-10 text-center flex flex-col items-center gap-3">
          <div className="text-6xl">🎭</div>
          <div className="font-display text-7xl font-bold" style={{ color: ACCENT }}>
            {Math.max(1, secs)}
          </div>
          <p className="text-base text-[#C7C2E6] m-0">
            Get your poker face ready — Bluff Box is starting!
          </p>
        </div>
      )}

      {game.phase === 'writing' && (
        <div className="arcade-panel rounded-3xl p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-full px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider border"
                style={{
                  backgroundColor: `${ACCENT}24`,
                  borderColor: `${ACCENT}66`,
                  color: '#FDA4AF',
                }}
              >
                🏷️ {game.category}
              </span>
              {game.isFinalRound && (
                <span className="rounded-full px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider bg-gradient-to-r from-[#FF5C8A]/30 to-[#FFC947]/30 border border-[#FFC947] text-[#FFD978] shadow-[0_0_20px_rgba(255,201,71,0.45)] animate-pulse">
                  🔥 2× FINAL BLUFF
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#B9B4D9]">
                {readyCount}/{connectedCount} Bluffs Locked
              </span>
              <span
                className={`font-display text-2xl sm:text-3xl font-bold tabular-nums px-3.5 py-1 rounded-2xl border ${
                  urgent
                    ? 'bg-[#F43F5E]/25 border-[#F43F5E] text-[#FDA4AF] animate-pulse'
                    : 'bg-black/30 border-white/15 text-[#FFC947]'
                }`}
              >
                ⏱ {secs}s
              </span>
            </div>
          </div>

          <div className="rounded-3xl bg-[#14102B]/90 border-2 border-[#F43F5E]/35 p-6 sm:p-8 text-center shadow-inner">
            <div className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#FDA4AF] mb-3">
              Fill in the blank on your phone with a convincing lie!
            </div>
            <h2 className="font-display text-2xl sm:text-4xl leading-snug text-white m-0">
              <PromptSentence promptText={game.promptText} />
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {game.players.map((p) => (
              <div
                key={p.playerId}
                className={`rounded-2xl px-3.5 py-2.5 border flex items-center gap-2.5 transition-all ${
                  p.submittedLie
                    ? 'bg-[#2CEAA3]/15 border-[#2CEAA3]/55'
                    : 'bg-[#16132E]/90 border-white/10'
                }`}
              >
                <AvatarArt avatarId={p.avatarId} size={34} className="rounded-xl shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-sm text-white truncate">{p.name}</div>
                  <div
                    className={`text-[11px] font-extrabold ${
                      p.submittedLie ? 'text-[#2CEAA3]' : 'text-[#A59FCE] animate-pulse'
                    }`}
                  >
                    {p.submittedLie ? '✓ Bluff Ready' : 'Typing…'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {game.phase === 'voting' && (
        <div className="arcade-panel rounded-3xl p-6 sm:p-8 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider border"
                style={{
                  backgroundColor: `${ACCENT}24`,
                  borderColor: `${ACCENT}66`,
                  color: '#FDA4AF',
                }}
              >
                🔍 SPOT THE REAL TRUTH • {game.category}
              </span>
              {game.isFinalRound && (
                <span className="rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wider bg-gradient-to-r from-[#FF5C8A]/30 to-[#FFC947]/30 border border-[#FFC947] text-[#FFD978] shadow-[0_0_20px_rgba(255,201,71,0.45)] animate-pulse">
                  🔥 2× FINAL BLUFF
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-extrabold text-[#2CEAA3]">
                {votedCount}/{connectedCount} Voted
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
            </div>
          </div>

          <div className="rounded-2xl bg-[#14102B]/90 border border-white/12 px-5 py-4 text-center">
            <h2 className="font-display text-xl sm:text-3xl leading-snug text-white m-0">
              <PromptSentence promptText={game.promptText} />
            </h2>
          </div>

          {(() => {
            const denseOptions = game.options.length > 8;
            return (
              <div
                className={
                  denseOptions
                    ? 'grid grid-cols-2 lg:grid-cols-4 gap-2'
                    : 'grid grid-cols-1 sm:grid-cols-2 gap-3.5'
                }
              >
                {game.options.map((opt, idx) => (
                  <div
                    key={opt.id}
                    className={`rounded-2xl bg-[#1A1638] border-2 border-white/15 flex items-center shadow-lg ${
                      denseOptions ? 'px-3 py-2 gap-2.5' : 'px-5 py-4 gap-4'
                    }`}
                  >
                    <span
                      className={`rounded-xl font-display font-bold flex items-center justify-center shrink-0 ${
                        denseOptions ? 'w-7 h-7 text-sm' : 'w-10 h-10 text-xl'
                      }`}
                      style={{ backgroundColor: `${ACCENT}28`, color: '#FDA4AF' }}
                    >
                      {idx + 1}
                    </span>
                    <span
                      className={`font-display font-bold uppercase text-white leading-tight break-words min-w-0 ${
                        denseOptions ? 'text-base' : 'text-xl sm:text-2xl'
                      }`}
                    >
                      {opt.text}
                    </span>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {game.phase === 'round_result' && (
        <div
          className={
            denseStandings
              ? 'flex flex-col gap-4'
              : 'grid grid-cols-1 lg:grid-cols-[1.45fr_0.9fr] gap-4'
          }
        >
          <div className="arcade-panel rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#2CEAA3]">
                  ✨ Round {game.roundNumber} Reveal • {game.category}
                </span>
                {game.isFinalRound && (
                  <span className="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider bg-gradient-to-r from-[#FF5C8A]/30 to-[#FFC947]/30 border border-[#FFC947] text-[#FFD978] shadow-[0_0_16px_rgba(255,201,71,0.4)]">
                    🔥 2× FINAL BLUFF
                  </span>
                )}
              </div>
              <span className="text-xs font-extrabold text-[#FFC947]">Next in {secs}s</span>
            </div>

            <div className="rounded-2xl bg-[#14102B]/90 border border-[#2CEAA3]/40 px-4 py-3.5 text-center">
              <div className="font-display text-lg sm:text-2xl text-white leading-snug">
                <PromptSentence promptText={game.promptText} filledTruth={game.truthText} />
              </div>
            </div>

            {(() => {
              const denseResult = game.options.length > 8;
              return (
                <div
                  className={
                    denseResult
                      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2'
                      : 'grid grid-cols-1 sm:grid-cols-2 gap-3'
                  }
                >
                  {game.options.map((opt: BluffBoxOption) => {
                    const isTruth = Boolean(opt.isTruth);
                    const voters = opt.voterNames ?? [];
                    const authorIds = opt.authorIds ?? [];
                    const authors = opt.authorNames ?? [];
                    const isHouseLie = !isTruth && authorIds.length === 0;
                    const likes = opt.likeCount ?? 0;

                    return (
                      <div
                        key={opt.id}
                        className={`rounded-2xl border-2 flex flex-col transition-all ${
                          denseResult ? 'p-2.5 gap-1.5' : 'p-4 gap-2.5'
                        } ${
                          isTruth
                            ? 'bg-[#2CEAA3]/15 border-[#2CEAA3] shadow-[0_0_24px_rgba(44,234,163,0.2)]'
                            : voters.length > 0
                              ? 'bg-[#F43F5E]/14 border-[#F43F5E]/65'
                              : 'bg-[#171330]/90 border-[#F59E0B]/35'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`font-display font-bold uppercase text-white leading-tight break-words ${
                              denseResult ? 'text-sm sm:text-base' : 'text-lg sm:text-xl'
                            }`}
                          >
                            {opt.text}
                          </span>
                          {likes > 0 && (
                            <span className="rounded-full bg-[#FFC947]/20 border border-[#FFC947]/50 px-2 py-0.5 text-[11px] font-extrabold text-[#FFD978] shrink-0">
                              👍 {likes}
                            </span>
                          )}
                        </div>

                        {isTruth ? (
                          <>
                            <span
                              className={`inline-flex items-center self-start rounded-full bg-[#2CEAA3] text-[#0A2218] font-extrabold uppercase tracking-wider ${
                                denseResult ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-0.5 text-[11px]'
                              }`}
                            >
                              ✅ THE REAL TRUTH!
                            </span>
                            <div className={`${denseResult ? 'text-[11px]' : 'text-xs'} font-bold text-[#D7FBE8]`}>
                              {voters.length > 0
                                ? `🔍 Spotted by: ${voters.join(', ')} (+${truthPoints.toLocaleString()})`
                                : '😱 Nobody spotted the truth!'}
                            </div>
                          </>
                        ) : isHouseLie ? (
                          <>
                            <span
                              className={`inline-flex items-center self-start rounded-full bg-white/10 border border-white/20 text-[#C7C2E6] font-extrabold ${
                                denseResult ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
                              }`}
                            >
                              🤖 House Lie
                            </span>
                            <div className={`${denseResult ? 'text-[11px]' : 'text-xs'} font-bold text-[#B9B4D9]`}>
                              {voters.length > 0
                                ? `🤖 House Lie — Fooled: ${voters.join(', ')} (no points)`
                                : 'Nobody fell for it'}
                            </div>
                          </>
                        ) : (
                          <>
                            <span
                              className={`inline-flex items-center self-start rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/50 text-[#FCD34D] font-extrabold ${
                                denseResult ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
                              }`}
                            >
                              🎭 Written by {authors.join(' & ')}
                            </span>
                            <div className={`${denseResult ? 'text-[11px]' : 'text-xs'} font-bold text-[#FDA4AF]`}>
                              {voters.length > 0
                                ? `🤡 Fooled: ${voters.join(', ')}${game.isFinalRound ? ' (2× pts!)' : ''}`
                                : 'Nobody fell for it'}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            {game.funFact && (
              <div className="rounded-2xl bg-[#FFC947]/12 border border-[#FFC947]/40 px-4 py-3 text-sm text-[#FEF3C7]">
                <span className="font-extrabold text-[#FFC947]">💡 Fun Fact: </span>
                {game.funFact}
              </div>
            )}
          </div>

          <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-2.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2]">
              Live Standings
            </div>
            <div
              className={
                denseStandings
                  ? 'grid grid-cols-2 lg:grid-cols-4 gap-2'
                  : 'flex flex-col gap-2.5 max-h-[64vh] overflow-y-auto pr-1'
              }
            >
              {game.players.map((p, i) => (
                <div
                  key={p.playerId}
                  className={`rounded-2xl bg-[#16132E] border border-white/10 flex items-center justify-between ${
                    denseStandings ? 'px-3 py-2 gap-2' : 'px-3.5 py-2.5 gap-2'
                  }`}
                >
                  <div className={`flex items-center min-w-0 ${denseStandings ? 'gap-2' : 'gap-2.5'}`}>
                    <span
                      className={`font-display font-bold text-[#FFC947] text-center shrink-0 ${
                        denseStandings ? 'text-xs w-5' : 'text-sm w-5'
                      }`}
                    >
                      {i + 1}
                    </span>
                    <AvatarArt
                      avatarId={p.avatarId}
                      size={denseStandings ? 28 : 32}
                      className="rounded-xl shrink-0"
                    />
                    <div className="min-w-0">
                      <div
                        className={`font-bold text-white truncate ${
                          denseStandings ? 'text-xs sm:text-sm' : 'text-sm'
                        }`}
                      >
                        {p.name}
                      </div>
                      <div
                        className={`font-bold text-[#A59FCE] truncate ${
                          denseStandings ? 'text-[10px]' : 'text-[11px]'
                        }`}
                      >
                        {p.lastRoundPoints > 0 ? (
                          <span className="text-[#2CEAA3]">+{p.lastRoundPoints}</span>
                        ) : (
                          '0'
                        )}
                        {' pts'}
                        {p.fooledCount > 0 ? ` • 🤡${p.fooledCount}` : ''}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-display font-bold text-[#F43F5E] shrink-0 ${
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

export function BluffBoxPlayerView({
  room,
  me,
  onVipBackToVoting,
  onVipBackToLobby,
}: PlayerMinigameProps) {
  const game = room.bluffBox;
  const priv = usePrivateMinigameState<BluffBoxPrivateState>('bluff-box');
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;

  const [lieInput, setLieInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [myLiesByRound, setMyLiesByRound] = useState<Record<number, string>>({});

  useEffect(() => {
    setLieInput('');
    setErrorMsg(null);
    setSubmitting(false);
    if (game?.phase === 'countdown') {
      setMyLiesByRound({});
    }
  }, [game?.roundNumber, game?.phase]);

  const validPriv = useMemo(() => {
    if (!game || !priv) return null;
    return priv.roundNumber === game.roundNumber ? priv : null;
  }, [game, priv]);

  const myLieText = useMemo(() => {
    if (!game) return null;
    return validPriv?.myLieText ?? myLiesByRound[game.roundNumber] ?? null;
  }, [game, validPriv, myLiesByRound]);

  const myOptionId = validPriv?.myOptionId ?? null;

  const mySubmittedNorm = useMemo(() => {
    return myLieText ? normalizeLocal(myLieText) : null;
  }, [myLieText]);

  if (!game || !myState) return null;

  const secs = Math.max(0, Math.ceil(remainingMs / 1000));
  const urgent = secs > 0 && secs <= 5;

  if (game.phase === 'game_over') {
    const isWinner = game.winnerIds.includes(me.id);
    const rank = isWinner ? 1 : game.players.findIndex((p) => p.playerId === me.id) + 1;
    const rankLabel = isWinner
      ? game.winnerIds.length > 1
        ? '🏆 TIED #1'
        : '🏆 #1 Place'
      : `#${rank} Place`;
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-6 text-center flex flex-col gap-4 animate-pop-in">
        <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: ACCENT }}>
          Bluff Box Complete • {rankLabel}
        </div>
        <div className="font-display text-5xl font-bold text-[#FFC947]">
          {myState.score.toLocaleString()} pts
        </div>
        <div className="text-sm font-bold text-[#C7C2E6]">
          🤡 You fooled {myState.fooledCount} friend{myState.fooledCount === 1 ? '' : 's'}!
        </div>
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

  function handleSubmitLie(e: React.FormEvent) {
    e.preventDefault();
    if (!game || submitting) return;
    const trimmed = lieInput.trim();
    if (!trimmed) {
      setErrorMsg('Write a believable fake answer first!');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    emitMinigameAction('submit_lie', { text: trimmed }, (res) => {
      setSubmitting(false);
      if (!res.ok) {
        setErrorMsg(res.error);
      } else {
        const accepted = typeof res.data?.text === 'string' ? res.data.text : trimmed;
        setMyLiesByRound((prev) => ({ ...prev, [game.roundNumber]: accepted }));
      }
    });
  }

  function handleFakeForMe() {
    if (!game || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    emitMinigameAction('fake_for_me', undefined, (res) => {
      setSubmitting(false);
      if (!res.ok) {
        setErrorMsg(res.error);
      } else if (typeof res.data?.text === 'string') {
        const chosen = res.data.text;
        setMyLiesByRound((prev) => ({ ...prev, [game.roundNumber]: chosen }));
      }
    });
  }

  function handleVote(optionId: string) {
    setErrorMsg(null);
    emitMinigameAction('vote', { optionId }, (res) => {
      if (!res.ok) {
        setErrorMsg(res.error);
      }
    });
  }

  function handleLike(optionId: string) {
    setErrorMsg(null);
    emitMinigameAction('like', { optionId }, (res) => {
      if (!res.ok) {
        setErrorMsg(res.error);
      }
    });
  }

  const fooledThisRound =
    game.phase === 'round_result'
      ? game.options
          .filter((o) => !o.isTruth && o.authorIds?.includes(me.id))
          .reduce((acc, o) => acc + (o.voterIds?.length ?? 0), 0)
      : 0;

  const likeableOptions =
    game.phase === 'round_result'
      ? game.options.filter(
          (o) => !o.isTruth && (o.authorIds?.length ?? 0) > 0 && !(o.authorIds ?? []).includes(me.id)
        )
      : [];

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      {/* Compact Player HUD (during voting, merged into the sticky voting header to avoid duplicates) */}
      {game.phase !== 'voting' && (
        <div className="arcade-panel rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-extrabold">
          <div className="flex items-center gap-1.5">
            <span style={{ color: ACCENT }}>
              🎭 R{game.roundNumber}/{game.totalRounds}
            </span>
            {game.isFinalRound && (
              <span className="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase bg-gradient-to-r from-[#FF5C8A]/35 to-[#FFC947]/35 border border-[#FFC947] text-[#FFD978] shadow-[0_0_12px_rgba(255,201,71,0.4)]">
                🔥 2×
              </span>
            )}
          </div>
          <span className="text-[#FFC947]">{myState.score.toLocaleString()} pts</span>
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
      )}

      {game.phase === 'countdown' && (
        <div className="arcade-panel rounded-3xl p-8 text-center flex flex-col gap-2">
          <div className="text-4xl">🎭</div>
          <div className="font-display text-4xl font-bold" style={{ color: ACCENT }}>
            {Math.max(1, secs)}
          </div>
          <p className="text-xs text-[#B9B4D9] m-0">Get ready to invent wild lies!</p>
        </div>
      )}

      {game.phase === 'writing' && (
        <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-[#F43F5E]/20 border border-[#F43F5E]/50 px-3 py-0.5 text-[11px] font-extrabold uppercase text-[#FDA4AF]">
              {game.category}
            </span>
            <span className="text-[11px] font-bold text-[#A59FCE]">Write a fake answer</span>
          </div>

          <div className="rounded-2xl bg-[#14102B] border border-white/10 p-3.5 text-sm font-bold text-white leading-relaxed">
            <PromptSentence promptText={game.promptText} compact />
          </div>

          {!myState.submittedLie ? (
            <form onSubmit={handleSubmitLie} className="flex flex-col gap-3">
              <input
                type="text"
                value={lieInput}
                onChange={(e) => {
                  setLieInput(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                maxLength={64}
                placeholder="Type a convincing bluff…"
                autoComplete="off"
                className="w-full rounded-2xl bg-[#14102B] border-2 border-white/15 focus:border-[#F43F5E] focus:outline-none px-4 py-3.5 text-base font-bold text-white placeholder:text-[#7E78A3]"
              />

              {errorMsg && (
                <div className="animate-shake rounded-xl bg-[#F43F5E]/20 border border-[#F43F5E]/70 px-3.5 py-2 text-xs font-extrabold text-[#FDA4AF]">
                  ⚠️ {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !lieInput.trim()}
                className="btn-tactile btn-primary-coral w-full rounded-2xl py-3.5 text-base"
              >
                LOCK IN BLUFF
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={handleFakeForMe}
                className="btn-tactile btn-secondary w-full rounded-2xl py-3 text-sm"
              >
                🎲 Fake It For Me (½ fooled pts)
              </button>
            </form>
          ) : (
            <div className="rounded-2xl bg-[#2CEAA3]/12 border border-[#2CEAA3]/45 p-5 text-center flex flex-col gap-2">
              <div className="font-display text-xl font-bold text-[#2CEAA3]">
                ✓ Bluff Locked In!
              </div>
              {myLieText && (
                <div className="text-sm font-bold text-white uppercase">“{myLieText}”</div>
              )}
              {validPriv?.usedFakeForMe && (
                <div className="text-[11px] font-bold text-[#FCD34D]">
                  🎲 Auto-lie (½ fooled points)
                </div>
              )}
              <div className="text-xs text-[#B9B4D9]">
                Waiting for everyone else to finish writing…
              </div>
            </div>
          )}
        </div>
      )}

      {game.phase === 'voting' && (() => {
        const densePhoneOptions = game.options.length > 8;
        return (
          <div className="arcade-panel rounded-3xl p-4 sm:p-5 flex flex-col gap-3">
            <div className="sticky top-0 z-20 -mx-4 sm:-mx-5 -mt-4 sm:-mt-5 px-4 sm:px-5 pt-3.5 pb-2.5 rounded-t-3xl bg-[#1B1738]/95 backdrop-blur-md border-b border-white/10 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span style={{ color: ACCENT }} className="shrink-0">
                    🎭 R{game.roundNumber}/{game.totalRounds}
                  </span>
                  {game.isFinalRound && (
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase bg-gradient-to-r from-[#FF5C8A]/35 to-[#FFC947]/35 border border-[#FFC947] text-[#FFD978] shrink-0">
                      🔥 2×
                    </span>
                  )}
                </div>
                <span className="text-[#FFC947] shrink-0">{myState.score.toLocaleString()} pts</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums border shrink-0 ${
                    urgent
                      ? 'bg-[#F43F5E]/25 border-[#F43F5E] text-[#FDA4AF] animate-pulse'
                      : 'bg-white/10 border-white/15 text-[#FFC947]'
                  }`}
                >
                  ⏱ {secs}s
                </span>
              </div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#FDA4AF]">
                {myState.votedOptionId === null
                  ? '🔍 Tap the REAL truth!'
                  : '✓ Vote Locked! Waiting for reveal…'}
              </div>

              <div className="rounded-2xl bg-[#14102B] border border-white/10 p-2.5 text-xs font-bold text-[#D6D2F0] leading-relaxed">
                <PromptSentence promptText={game.promptText} compact />
              </div>
            </div>

            {errorMsg && (
              <div className="animate-shake rounded-xl bg-[#F43F5E]/20 border border-[#F43F5E]/70 px-3 py-2 text-xs font-extrabold text-[#FDA4AF]">
                ⚠️ {errorMsg}
              </div>
            )}

            <div className={`flex flex-col ${densePhoneOptions ? 'gap-1.5' : 'gap-2.5'}`}>
              {game.options.map((opt, idx) => {
                const isMine =
                  (myOptionId !== null && opt.id === myOptionId) ||
                  (myOptionId === null &&
                    mySubmittedNorm !== null &&
                    normalizeLocal(opt.text) === mySubmittedNorm);
                const isMyVote = myState.votedOptionId === opt.id;

                if (myState.votedOptionId === null) {
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isMine}
                      onClick={() => handleVote(opt.id)}
                      className={`btn-tactile w-full text-left rounded-2xl border-2 justify-between ${
                        densePhoneOptions ? 'py-2.5 px-3 text-sm' : 'px-4 py-3.5'
                      } ${
                        isMine
                          ? 'bg-[#171330]/60 border-white/10 opacity-60'
                          : 'bg-[#1A1638] hover:bg-[#251F4E] border-white/15 hover:border-[#F43F5E]'
                      }`}
                    >
                      <div className={`flex items-center min-w-0 ${densePhoneOptions ? 'gap-2' : 'gap-3'}`}>
                        <span
                          className={`rounded-lg bg-[#F43F5E]/25 text-[#FDA4AF] font-display font-bold flex items-center justify-center shrink-0 ${
                            densePhoneOptions ? 'w-6 h-6 text-xs' : 'w-7 h-7 text-sm'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span
                          className={`font-display font-bold uppercase text-white break-words ${
                            densePhoneOptions ? 'text-sm' : 'text-base'
                          }`}
                        >
                          {opt.text}
                        </span>
                      </div>
                      {isMine && (
                        <span className="rounded-full bg-[#F59E0B]/20 border border-[#F59E0B]/50 px-2 py-0.5 text-[10px] font-extrabold text-[#FCD34D] shrink-0">
                          Your lie
                        </span>
                      )}
                    </button>
                  );
                }

                return (
                  <div
                    key={opt.id}
                    className={`rounded-2xl border flex items-center justify-between gap-2 ${
                      densePhoneOptions ? 'px-3 py-2' : 'px-3.5 py-3'
                    } ${
                      isMyVote
                        ? 'bg-[#2CEAA3]/15 border-[#2CEAA3]/60'
                        : 'bg-[#171330] border-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm uppercase text-white break-words">
                        {opt.text}
                      </div>
                      {(isMyVote || isMine) && (
                        <div className="text-[11px] font-bold text-[#A59FCE]">
                          {isMyVote ? '✓ Your vote' : '🎭 Your lie'}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {game.phase === 'round_result' && (
        <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-3.5 text-center">
          <div
            className={`font-display text-2xl font-bold ${
              myState.foundTruthLastRound ? 'text-[#2CEAA3]' : 'text-[#FDA4AF]'
            }`}
          >
            {myState.foundTruthLastRound
              ? '✅ You spotted the truth!'
              : myState.votedOptionId
                ? '🤡 You got fooled!'
                : '⏱ Time ran out!'}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="rounded-full bg-[#FFC947]/20 border border-[#FFC947]/50 px-3.5 py-1 text-sm font-extrabold text-[#FFC947]">
              +{myState.lastRoundPoints.toLocaleString()} pts this round
            </span>
            {fooledThisRound > 0 && (
              <span className="rounded-full bg-[#F43F5E]/20 border border-[#F43F5E]/50 px-3.5 py-1 text-sm font-extrabold text-[#FDA4AF]">
                🎭 Fooled {fooledThisRound} friend{fooledThisRound === 1 ? '' : 's'}!
              </span>
            )}
          </div>

          {game.truthText && (
            <div className="rounded-2xl bg-[#2CEAA3]/12 border border-[#2CEAA3]/45 p-3.5 text-left">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#2CEAA3]">
                Real Answer
              </div>
              <div className="font-display text-lg font-bold text-white mt-0.5">
                {game.truthText}
              </div>
              {game.funFact && (
                <p className="text-xs text-[#D7FBE8] mt-1.5 mb-0 leading-relaxed">{game.funFact}</p>
              )}
            </div>
          )}

          {myState.likedOptionId === null && likeableOptions.length > 0 && (
            <div className="text-left flex flex-col gap-2 pt-1">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#FFC947]">
                👍 Give a +100 Funniest bonus!
              </div>
              {errorMsg && (
                <div className="animate-shake rounded-xl bg-[#F43F5E]/20 border border-[#F43F5E]/70 px-3 py-1.5 text-xs font-extrabold text-[#FDA4AF]">
                  ⚠️ {errorMsg}
                </div>
              )}
              <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-1">
                {likeableOptions.map((opt) => (
                  <div
                    key={opt.id}
                    className="rounded-xl bg-[#16132E] border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold uppercase text-white truncate">{opt.text}</div>
                      {opt.authorNames && opt.authorNames.length > 0 && (
                        <div className="text-[10px] font-bold text-[#A59FCE] truncate">
                          by {opt.authorNames.join(' & ')}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleLike(opt.id)}
                      className="rounded-lg bg-[#FFC947]/20 border border-[#FFC947]/50 px-2.5 py-1 text-[11px] font-extrabold text-[#FFD978] shrink-0 cursor-pointer"
                    >
                      👍 Funniest
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {myState.likedOptionId !== null && (
            <div className="rounded-xl bg-[#FFC947]/15 border border-[#FFC947]/45 px-3 py-2 text-xs font-extrabold text-[#FFD978]">
              👍 +100 Funniest bonus awarded!
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import type { DrawStroke, PictionaryPrivateState } from '@friends-box/shared';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import { FullscreenToggleButton } from '../components/PartyEffects';
import {
  HostGameOverPodium,
  HostGameTopBar,
  PhoneTimerPill,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
  usePrivateMinigameState,
} from './newGameShared';

const PALETTE = [
  '#18181B', // Black
  '#52525B', // Charcoal
  '#A1A1AA', // Silver
  '#FFFFFF', // White / Eraser
  '#78350F', // Brown
  '#FDBA74', // Peach / Skin
  '#EF4444', // Red
  '#EC4899', // Hot Pink
  '#F97316', // Orange
  '#EAB308', // Yellow
  '#84CC16', // Lime
  '#16A34A', // Green
  '#14B8A6', // Teal
  '#38BDF8', // Sky Blue
  '#2563EB', // Royal Blue
  '#9333EA', // Purple
];

function SketchCanvas({
  strokes,
  editable,
  brushColor = '#18181B',
  brushSize = 6,
  onStrokeComplete,
}: {
  strokes: DrawStroke[];
  editable: boolean;
  brushColor?: string;
  brushSize?: number;
  onStrokeComplete?: (stroke: DrawStroke) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const activeStrokeRef = useRef<DrawStroke | null>(null);
  const lastEmitRef = useRef(0);

  const renderAll = (extra?: DrawStroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const all = extra ? [...strokes, extra] : strokes;
    for (const s of all) {
      if (s.isFill) {
        ctx.fillStyle = s.color;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        continue;
      }
      if (s.points.length === 0) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const [x0, y0] = s.points[0];
      ctx.moveTo(x0 * canvas.width, y0 * canvas.height);
      if (s.points.length === 1) {
        ctx.lineTo(x0 * canvas.width + 0.5, y0 * canvas.height + 0.5);
      } else {
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i][0] * canvas.width, s.points[i][1] * canvas.height);
        }
      }
      ctx.stroke();
    }
  };

  useEffect(() => {
    renderAll(activeStrokeRef.current);
  }, [strokes]);

  const toNorm = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    ];
  };

  return (
    <canvas
      ref={canvasRef}
      width={640}
      height={420}
      onPointerDown={(e) => {
        if (!editable) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drawingRef.current = true;
        const pt = toNorm(e);
        const stroke: DrawStroke = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          color: brushColor,
          size: brushSize,
          points: [pt],
        };
        activeStrokeRef.current = stroke;
        renderAll(stroke);
      }}
      onPointerMove={(e) => {
        if (!editable || !drawingRef.current || !activeStrokeRef.current) return;
        const pt = toNorm(e);
        const pts = activeStrokeRef.current.points;
        const prev = pts[pts.length - 1];
        if (Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) < 0.008) return;
        pts.push(pt);
        renderAll(activeStrokeRef.current);
        const now = performance.now();
        if (now - lastEmitRef.current > 90 && onStrokeComplete) {
          lastEmitRef.current = now;
          onStrokeComplete({ ...activeStrokeRef.current, points: [...pts] });
        }
      }}
      onPointerUp={() => {
        if (!editable || !drawingRef.current || !activeStrokeRef.current) return;
        drawingRef.current = false;
        const finished = activeStrokeRef.current;
        activeStrokeRef.current = null;
        onStrokeComplete?.(finished);
      }}
      onPointerCancel={() => {
        if (!editable || !drawingRef.current || !activeStrokeRef.current) return;
        drawingRef.current = false;
        const finished = activeStrokeRef.current;
        activeStrokeRef.current = null;
        onStrokeComplete?.(finished);
      }}
      className={`w-full aspect-[640/420] rounded-2xl border-2 border-[#FB923C]/50 bg-[#FFFDF7] touch-none ${
        editable ? 'cursor-crosshair' : ''
      }`}
    />
  );
}

export function PictionaryHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.pictionary;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  if (!game) return null;

  if (game.phase === 'game_over') {
    return (
      <HostGameOverPodium
        title="PICTIONARY"
        accent="#FB923C"
        winnerIds={game.winnerIds}
        rows={game.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          avatarId: p.avatarId,
          headline: `${p.score.toLocaleString()} pts`,
          subtext: `Drew ${p.roundsDrawn}x`,
        }))}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />
    );
  }

  const secs = Math.ceil(remainingMs / 1000);
  const isDense = game.players.length > 8;
  const guessers = game.players.filter((p) => p.playerId !== game.drawerId);
  const solvedGuessers = guessers.filter((p) => p.guessedCurrentRound);

  return (
    <section className="w-full max-w-6xl mx-auto flex flex-col gap-4 animate-pop-in">
      <HostGameTopBar
        title="PICTIONARY"
        accent="#FB923C"
        subtitle={`Round ${game.roundNumber}/${game.totalRounds} • Artist: ${game.drawerName ?? '—'} • Category: ${game.category}`}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1.6fr_1fr] gap-4">
        <div className="arcade-panel rounded-3xl p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="rounded-full bg-[#FB923C]/20 border border-[#FB923C]/50 px-3 py-1 text-xs font-extrabold text-[#FB923C]">
              🎨 {game.drawerName}{' '}
              {game.phase === 'word_select'
                ? 'is picking a word…'
                : `is drawing (${game.category})`}
            </span>
            <span className="font-mono text-xl sm:text-2xl font-black tracking-[0.25em] text-white">
              {game.phase === 'word_select'
                ? 'CHOOSING…'
                : game.revealedWord ?? game.maskedWord}
            </span>
            <span className="font-display text-2xl font-bold text-[#FFC947]">{secs}s</span>
          </div>

          {game.phase === 'word_select' ? (
            <div className="w-full aspect-[640/420] rounded-2xl border-2 border-dashed border-[#FB923C]/45 bg-[#15122B] flex flex-col items-center justify-center text-center p-6 gap-2">
              <div className="text-5xl">🎨</div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-white">
                {game.drawerName} is picking 1 of 3 prompts…
              </div>
              <p className="text-sm text-[#A59FCE] m-0">
                Get ready to guess as fast as you can!
              </p>
            </div>
          ) : (
            <SketchCanvas strokes={game.strokes} editable={false} />
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="arcade-panel rounded-3xl p-4 flex-1 flex flex-col">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2] mb-2">
              Live Guesses
            </div>
            {game.phase !== 'word_select' && (
              <div className="rounded-xl bg-[#2CEAA3]/15 border border-[#2CEAA3]/45 px-2.5 py-1.5 text-[11px] font-extrabold text-[#2CEAA3] mb-2 leading-snug">
                ✓ Guessed ({solvedGuessers.length}/{guessers.length}):{' '}
                <span className="font-bold text-[#D1FAE5]">
                  {solvedGuessers.length > 0
                    ? solvedGuessers.map((p) => p.name).join(', ')
                    : 'Waiting for first solve…'}
                </span>
              </div>
            )}
            <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto">
              {game.guesses.length === 0 ? (
                <p className="text-xs text-[#7E78A6] m-0">Type guesses on your phone…</p>
              ) : (
                game.guesses.map((g) => (
                  <div
                    key={g.id}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                      g.correct
                        ? 'bg-[#2CEAA3]/20 border border-[#2CEAA3]/50 text-[#2CEAA3]'
                        : 'bg-[#16132E] text-[#E5E2F8]'
                    }`}
                  >
                    <span className="text-[#FFC947] mr-1.5">{g.playerName}:</span>
                    {g.text}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="arcade-panel rounded-3xl p-4 flex flex-col gap-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#9A93C2]">
              Scores
            </div>
            <div
              className={
                isDense
                  ? 'grid grid-cols-2 gap-1.5 max-h-[320px] overflow-y-auto pr-0.5'
                  : 'flex flex-col gap-2'
              }
            >
              {game.players.map((p) => (
                <div
                  key={p.playerId}
                  className={`flex items-center justify-between gap-1.5 text-xs bg-[#16132E] rounded-xl ${
                    isDense ? 'px-2 py-1.5' : 'px-3 py-2'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <AvatarArt
                      avatarId={p.avatarId}
                      size={isDense ? 22 : 26}
                      className="rounded-lg shrink-0"
                    />
                    <span className="font-bold text-white truncate">
                      {p.name}
                      {p.playerId === game.drawerId ? ' 🎨' : p.guessedCurrentRound ? ' ✓' : ''}
                    </span>
                  </div>
                  <span className="font-display font-bold text-[#2CEAA3] text-sm shrink-0">
                    {p.score}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PictionaryPlayerView({
  room,
  me,
  onVipBackToVoting,
}: PlayerMinigameProps) {
  const game = room.pictionary;
  const priv = usePrivateMinigameState<PictionaryPrivateState>('pictionary');
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;

  const [color, setColor] = useState('#18181B');
  const [size, setSize] = useState(6);
  const [guessText, setGuessText] = useState('');

  if (!game || !myState) return null;

  if (game.phase === 'game_over') {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-5 text-center flex flex-col gap-4">
        <div className="text-xs font-extrabold uppercase text-[#FB923C]">Pictionary Over</div>
        <div className="font-display text-4xl font-bold text-[#FFC947]">
          {myState.score.toLocaleString()} pts
        </div>
        {me.isVip && (
          <div className="flex flex-col gap-2">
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
          </div>
        )}
      </div>
    );
  }

  const isDrawer = game.drawerId === me.id;
  const activeCanvasBg = (() => {
    for (let i = game.strokes.length - 1; i >= 0; i--) {
      if (game.strokes[i].isFill) return game.strokes[i].color;
    }
    return '#FFFDF7';
  })();

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between text-xs font-extrabold gap-2">
        <span className="text-[#FB923C] truncate">
          Round {game.roundNumber}/{game.totalRounds} • {game.category}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <PhoneTimerPill phaseEndsAt={game.phaseEndsAt} serverNow={game.serverNow} />
          <span className="text-[#2CEAA3]">{myState.score} pts</span>
          <FullscreenToggleButton />
        </div>
      </div>

      {isDrawer ? (
        game.phase === 'word_select' ? (
          <div className="arcade-panel rounded-3xl p-5 flex flex-col gap-3 text-center animate-pop-in">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#FB923C]">
              🎨 Your Turn to Draw!
            </div>
            <div className="font-display text-2xl font-bold text-white">
              Pick 1 of 3 Prompts
            </div>
            <div className="flex flex-col gap-2.5 mt-1">
              {(priv?.wordOptions ?? []).map((opt) => (
                <button
                  key={opt.word}
                  type="button"
                  onClick={() => emitMinigameAction('choose_word', { word: opt.word })}
                  className="btn-tactile w-full rounded-2xl bg-[#1D183C] hover:bg-[#2B2357] border-2 border-[#FB923C]/55 px-4 py-3.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="font-display text-xl font-bold text-white tracking-wide">
                    {opt.word}
                  </span>
                  <span className="rounded-full bg-[#FB923C]/20 border border-[#FB923C]/45 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#FB923C]">
                    {opt.category}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="arcade-panel rounded-3xl p-4 flex flex-col gap-3">
            <div className="rounded-xl bg-[#FB923C]/20 border border-[#FB923C]/50 px-3 py-2 text-center">
              <div className="text-[10px] font-extrabold uppercase text-[#FB923C]">
                YOUR SECRET WORD TO DRAW
              </div>
              <div className="font-display text-2xl font-bold text-white tracking-wider">
                {priv?.secretWord ?? 'Loading…'}
              </div>
            </div>

            <SketchCanvas
              strokes={game.strokes}
              editable={game.phase === 'drawing'}
              brushColor={color}
              brushSize={size}
              onStrokeComplete={(stroke) =>
                emitMinigameAction('stroke', {
                  id: stroke.id,
                  color: stroke.color,
                  size: stroke.size,
                  points: stroke.points,
                })
              }
            />

            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-8 gap-1.5">
                {PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Brush color ${c}`}
                    onClick={() => setColor(c)}
                    className={`w-full aspect-square rounded-full border-2 cursor-pointer transition-transform ${
                      color === c ? 'border-[#FFC947] scale-110 ring-2 ring-[#FFC947]/50' : 'border-white/25'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    {[4, 8, 16].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSize(sz)}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold border cursor-pointer ${
                          size === sz
                            ? 'bg-[#FFC947] text-[#17122B] border-[#FFC947]'
                            : 'bg-white/10 text-white border-white/15'
                        }`}
                      >
                        {sz === 4 ? 'Small' : sz === 8 ? 'Med' : 'Large'}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setColor(activeCanvasBg);
                        setSize(16);
                      }}
                      title="Eraser (matches active canvas background)"
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold border cursor-pointer ${
                        color === activeCanvasBg
                          ? 'bg-[#FFC947] text-[#17122B] border-[#FFC947]'
                          : 'bg-white/10 text-white border-white/15'
                      }`}
                    >
                      🧽 Eraser
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        emitMinigameAction('stroke', {
                          id: `fill-${Date.now()}`,
                          color,
                          size: 6,
                          points: [],
                          isFill: true,
                        })
                      }
                      title="Fill background with active color"
                      className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white border border-white/15 cursor-pointer"
                    >
                      🪣 Fill
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => emitMinigameAction('undo')}
                    className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white border border-white/15 cursor-pointer"
                  >
                    ↩ Undo
                  </button>
                  <button
                    type="button"
                    onClick={() => emitMinigameAction('clear')}
                    className="rounded-lg bg-[#FF5C8A]/25 px-2.5 py-1.5 text-[11px] font-bold text-[#FFC2D3] border border-[#FF5C8A]/45 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      ) : game.phase === 'word_select' ? (
        <div className="arcade-panel rounded-3xl p-8 text-center flex flex-col items-center gap-2">
          <div className="text-4xl">🎨</div>
          <div className="font-display text-xl font-bold text-white">
            {game.drawerName} is picking what to draw…
          </div>
          <p className="text-xs text-[#A59FCE] m-0">Get your keyboard ready!</p>
        </div>
      ) : (
        <div className="arcade-panel rounded-3xl p-4 flex flex-col gap-3">
          <div className="text-center font-mono text-lg font-black tracking-[0.22em] text-[#FFC947]">
            {game.revealedWord ?? game.maskedWord}
          </div>
          <SketchCanvas strokes={game.strokes} editable={false} />

          {myState.guessedCurrentRound ? (
            <div className="rounded-2xl bg-[#2CEAA3]/20 border border-[#2CEAA3]/50 p-3 text-center text-sm font-extrabold text-[#2CEAA3]">
              ✓ You guessed it! Waiting for the round to wrap up…
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!guessText.trim()) return;
                emitMinigameAction('guess', { text: guessText });
                setGuessText('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={guessText}
                onChange={(e) => setGuessText(e.target.value)}
                placeholder="Type your guess…"
                className="flex-1 min-w-0 rounded-2xl bg-[#14112B] border-2 border-white/15 focus:border-[#FB923C] focus:outline-none px-4 py-3 text-base font-bold text-white"
              />
              <button type="submit" className="btn-tactile btn-primary-mint shrink-0 rounded-2xl px-5 py-3 text-sm">
                Guess
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import type { DrawStroke, GarticPrivateState } from '@friends-box/shared';
import type { HostMinigameProps, PlayerMinigameProps } from './EmptyMinigameShell';
import { AvatarArt } from '../components/AvatarArt';
import {
  HostGameOverPodium,
  HostGameTopBar,
  PhoneTimerPill,
  emitMinigameAction,
  emitMinigamePlayAgain,
  useCountdownMs,
  usePrivateMinigameState,
} from './newGameShared';

const GARTIC_PALETTE = [
  '#18181B',
  '#52525B',
  '#A1A1AA',
  '#FFFFFF',
  '#78350F',
  '#FDBA74',
  '#EF4444',
  '#EC4899',
  '#F97316',
  '#EAB308',
  '#84CC16',
  '#16A34A',
  '#14B8A6',
  '#38BDF8',
  '#2563EB',
  '#9333EA',
];

const FUN_RANDOM_PROMPTS = [
  'A raccoon stealing a Costco hot dog',
  'Shrek playing volleyball',
  'Pikachu paying taxes',
  'An astronaut eating ramen in space',
  'A cat driving a Zamboni',
  'A penguin robbing a bank',
  'A wizard doing a kickflip',
  'A frog DJing at a club',
  'A shark at the dentist',
];

function StaticStrokesCanvas({ strokes }: { strokes: DrawStroke[] }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, c.width, c.height);
    for (const s of strokes) {
      if (s.isFill) {
        ctx.fillStyle = s.color;
        ctx.fillRect(0, 0, c.width, c.height);
        continue;
      }
      if (s.points.length === 0) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(s.points[0][0] * c.width, s.points[0][1] * c.height);
      if (s.points.length === 1) {
        ctx.lineTo(s.points[0][0] * c.width + 0.5, s.points[0][1] * c.height + 0.5);
      } else {
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i][0] * c.width, s.points[i][1] * c.height);
        }
      }
      ctx.stroke();
    }
  }, [strokes]);

  return (
    <canvas
      ref={ref}
      width={600}
      height={380}
      className="w-full aspect-[600/380] rounded-2xl border-2 border-[#8B5CF6]/50 bg-[#FFFDF7]"
    />
  );
}

function downloadChainPng(book: {
  ownerName: string;
  steps: Array<{
    kind: string;
    authorName: string;
    text?: string;
    strokes?: DrawStroke[];
  }>;
}) {
  const W = 720;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return;

  // Card backdrop
  ctx.fillStyle = '#181432';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#8B5CF6';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  // Header
  ctx.fillStyle = '#FFC947';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${book.ownerName}'s Gartic Phone Chain`, W / 2, 54);

  // Step 1 Prompt
  const s0 = book.steps[0];
  if (s0) {
    ctx.fillStyle = '#C4B5FD';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`1. ORIGINAL PROMPT (${s0.authorName})`, W / 2, 92);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`"${s0.text ?? ''}"`, W / 2, 122);
  }

  // Step 2 Drawing
  const s1 = book.steps[1];
  const dx = 60;
  const dy = 148;
  const dw = 600;
  const dh = 360;
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(dx, dy, dw, dh);
  if (s1?.strokes) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(dx, dy, dw, dh);
    ctx.clip();
    for (const s of s1.strokes) {
      if (s.isFill) {
        ctx.fillStyle = s.color;
        ctx.fillRect(dx, dy, dw, dh);
        continue;
      }
      if (s.points.length === 0) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(dx + s.points[0][0] * dw, dy + s.points[0][1] * dh);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(dx + s.points[i][0] * dw, dy + s.points[i][1] * dh);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  if (s1) {
    ctx.fillStyle = '#FFC947';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`2. DRAWN BY ${s1.authorName.toUpperCase()}`, W / 2, 530);
  }

  // Step 3 Guess
  const s2 = book.steps[2];
  if (s2) {
    ctx.fillStyle = '#2CEAA3';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`3. GUESSED BY ${s2.authorName.toUpperCase()}`, W / 2, 566);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`"${s2.text ?? ''}"`, W / 2, 598);
  }

  const a = document.createElement('a');
  a.download = `gartic-chain-${book.ownerName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
  a.href = c.toDataURL('image/png');
  a.click();
}

export function GarticPhoneHostView({
  room,
  onBackToVoting,
  onBackToLobby,
}: HostMinigameProps) {
  const game = room.garticPhone;
  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  if (!game) return null;

  if (game.phase === 'game_over') {
    return (
      <HostGameOverPodium
        title="GARTIC PHONE"
        accent="#8B5CF6"
        winnerIds={game.winnerIds}
        rows={game.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          avatarId: p.avatarId,
          headline: `${p.score.toLocaleString()} pts`,
        }))}
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />
    );
  }

  const secs = Math.ceil(remainingMs / 1000);
  const submittedCount = game.players.filter((p) => p.submittedCurrentPhase).length;
  const currentBook = game.books[game.revealBookIndex] ?? null;

  return (
    <section className="w-full max-w-5xl mx-auto flex flex-col gap-4 animate-pop-in">
      <HostGameTopBar
        title="GARTIC PHONE"
        accent="#8B5CF6"
        subtitle={
          game.phase === 'write'
            ? `Step 1/3: Write a funny prompt on your phone! (${secs}s)`
            : game.phase === 'draw'
              ? `Step 2/3: Draw the secret prompt you received! (${secs}s)`
              : game.phase === 'guess'
                ? `Step 3/3: Guess what that chaotic drawing is! (${secs}s)`
                : `Reveal Slideshow — Book ${game.revealBookIndex + 1} of ${game.totalBooks}`
        }
        onBackToVoting={onBackToVoting}
        onBackToLobby={onBackToLobby}
      />

      {game.phase !== 'reveal' ? (
        <div className="arcade-panel rounded-3xl p-6 text-center flex flex-col gap-5">
          <div className="font-display text-4xl sm:text-5xl font-bold text-white">
            {game.phase === 'write'
              ? '✍️ WRITE A CHAOTIC PROMPT'
              : game.phase === 'draw'
                ? '🎨 DRAW WHAT YOU GOT'
                : '🤔 DESCRIBE THE DRAWING'}
          </div>
          <div className="font-display text-3xl font-bold text-[#FFC947]">
            {submittedCount} / {game.players.length} Ready • {secs}s
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            {game.players.map((p) => (
              <div
                key={p.playerId}
                className={`rounded-2xl px-3.5 py-2 border flex items-center gap-2 ${
                  p.submittedCurrentPhase
                    ? 'bg-[#2CEAA3]/18 border-[#2CEAA3]'
                    : 'bg-[#16132E] border-white/10 opacity-70'
                }`}
              >
                <AvatarArt avatarId={p.avatarId} size={28} className="rounded-lg" />
                <span className="font-bold text-sm text-white">{p.name}</span>
                {p.submittedCurrentPhase && <span className="text-[#2CEAA3] font-black">✓</span>}
              </div>
            ))}
          </div>
        </div>
      ) : (
        currentBook && (
          <div className="arcade-panel rounded-3xl p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <AvatarArt avatarId={currentBook.ownerAvatarId} size={36} className="rounded-xl" />
                <div className="font-display text-xl font-bold text-white">
                  {currentBook.ownerName}&apos;s Telephone Chain
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadChainPng(currentBook)}
                  className="btn-tactile btn-secondary rounded-xl px-3 py-1 text-xs font-extrabold text-[#2CEAA3]"
                >
                  📥 Save Chain PNG
                </button>
                <span className="rounded-full bg-[#FFC947]/20 border border-[#FFC947]/50 px-3 py-1 text-xs font-extrabold text-[#FFC947]">
                  😂 {currentBook.votes} {currentBook.votes === 1 ? 'Vote' : 'Votes'}
                </span>
              </div>
            </div>

            {game.totalBooks > 6 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {game.books.map((b, idx) => {
                  const isCurrent = idx === game.revealBookIndex;
                  const isVisited = idx < game.revealBookIndex;
                  return (
                    <button
                      key={b.bookId}
                      type="button"
                      title={`${b.ownerName}'s Chain`}
                      onClick={() => emitMinigameAction('jump_book', { index: idx })}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold border transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-[#FFC947] text-[#17122B] border-[#FFC947] scale-105'
                          : isVisited
                            ? 'bg-[#8B5CF6]/25 border-[#8B5CF6]/55 text-[#E9D5FF] hover:bg-[#8B5CF6]/40'
                            : 'bg-white/6 border-white/15 text-[#9A93C2] hover:bg-white/15'
                      }`}
                    >
                      #{idx + 1}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-[1fr_1.4fr_1fr] gap-4 items-center">
              {/* Step 1: Original Prompt */}
              {currentBook.steps[0] && (
                <div className="rounded-2xl bg-[#16132E] border border-[#8B5CF6]/45 p-4 text-center flex flex-col gap-2">
                  <span className="text-[10px] font-extrabold uppercase text-[#8B5CF6]">
                    1. Original Prompt by {currentBook.steps[0].authorName}
                  </span>
                  <div className="font-display text-xl font-bold text-white">
                    “{currentBook.steps[0].text}”
                  </div>
                </div>
              )}

              {/* Step 2: Drawing */}
              {currentBook.steps[1] && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-center text-[10px] font-extrabold uppercase text-[#FFC947]">
                    2. Drawn by {currentBook.steps[1].authorName}
                  </span>
                  <StaticStrokesCanvas strokes={currentBook.steps[1].strokes ?? []} />
                </div>
              )}

              {/* Step 3: Guess */}
              {currentBook.steps[2] && (
                <div className="rounded-2xl bg-[#16132E] border border-[#2CEAA3]/45 p-4 text-center flex flex-col gap-2">
                  <span className="text-[10px] font-extrabold uppercase text-[#2CEAA3]">
                    3. Guessed by {currentBook.steps[2].authorName}
                  </span>
                  <div className="font-display text-xl font-bold text-[#2CEAA3]">
                    “{currentBook.steps[2].text}”
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={game.revealBookIndex === 0}
                onClick={() => emitMinigameAction('prev_book')}
                className="btn-tactile btn-secondary rounded-xl px-4 py-2.5 text-sm disabled:opacity-40"
              >
                ← Prev Chain
              </button>
              <span className="text-xs font-bold text-[#B9B4D9]">
                Players can vote for the funniest chain on their phones!
              </span>
              <button
                type="button"
                onClick={() => emitMinigameAction('next_book')}
                className="btn-tactile btn-primary-gold rounded-xl px-6 py-2.5 text-sm"
              >
                {game.revealBookIndex + 1 < game.totalBooks
                  ? 'Next Chain →'
                  : 'Crown Funniest Winner 🏆'}
              </button>
            </div>
          </div>
        )
      )}
    </section>
  );
}

export function GarticPhonePlayerView({
  room,
  me,
  onVipBackToVoting,
}: PlayerMinigameProps) {
  const game = room.garticPhone;
  const priv = usePrivateMinigameState<GarticPrivateState>('gartic-phone');
  const myState = game?.players.find((p) => p.playerId === me.id) ?? null;

  const [text, setText] = useState('');
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const [color, setColor] = useState('#18181B');
  const [size, setSize] = useState(6);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const activeStrokeRef = useRef<DrawStroke | null>(null);

  useEffect(() => {
    setText('');
    setStrokes([]);
  }, [game?.phase]);

  const redraw = (list: DrawStroke[], extra?: DrawStroke | null) => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, c.width, c.height);
    const all = extra ? [...list, extra] : list;
    for (const s of all) {
      if (s.isFill) {
        ctx.fillStyle = s.color;
        ctx.fillRect(0, 0, c.width, c.height);
        continue;
      }
      if (s.points.length === 0) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(s.points[0][0] * c.width, s.points[0][1] * c.height);
      if (s.points.length === 1) {
        ctx.lineTo(s.points[0][0] * c.width + 0.5, s.points[0][1] * c.height + 0.5);
      } else {
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i][0] * c.width, s.points[i][1] * c.height);
        }
      }
      ctx.stroke();
    }
  };

  useEffect(() => {
    if (game?.phase === 'draw') redraw(strokes, null);
  }, [strokes, game?.phase]);

  const remainingMs = useCountdownMs(game?.phaseEndsAt ?? 0, game?.serverNow ?? Date.now());
  const autoSubPhaseRef = useRef<string>('');

  // Auto-submit draft text or strokes right before phase timeout so masterpieces are never lost!
  useEffect(() => {
    if (!game || !myState || myState.submittedCurrentPhase) return;
    if (remainingMs <= 0 || remainingMs > 400) return;
    const key = `${game.phase}-${game.phaseStartedAt}`;
    if (autoSubPhaseRef.current === key) return;
    if (game.phase === 'write' && text.trim()) {
      autoSubPhaseRef.current = key;
      emitMinigameAction('submit_prompt', { text });
    } else if (game.phase === 'draw' && strokes.length > 0) {
      autoSubPhaseRef.current = key;
      emitMinigameAction('submit_drawing', { strokes });
    } else if (game.phase === 'guess' && text.trim()) {
      autoSubPhaseRef.current = key;
      emitMinigameAction('submit_guess', { text });
    }
  }, [game?.phase, game?.phaseStartedAt, myState?.submittedCurrentPhase, remainingMs, text, strokes]);

  if (!game || !myState) return null;

  if (game.phase === 'game_over') {
    return (
      <div className="w-full max-w-md mx-auto arcade-panel rounded-3xl p-5 text-center flex flex-col gap-4">
        <div className="text-xs font-extrabold uppercase text-[#8B5CF6]">Gartic Phone Complete</div>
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

  return (
    <div className="w-full max-w-md mx-auto flex flex-col gap-3">
      <div className="arcade-panel rounded-2xl p-3 flex items-center justify-between text-xs font-extrabold gap-2">
        <span className="text-[#8B5CF6]">📞 GARTIC PHONE • {game.phase.toUpperCase()}</span>
        <PhoneTimerPill phaseEndsAt={game.phaseEndsAt} serverNow={game.serverNow} />
      </div>

      {game.phase === 'write' &&
        (myState.submittedCurrentPhase ? (
          <div className="arcade-panel rounded-3xl p-6 text-center font-bold text-[#2CEAA3]">
            ✓ Prompt submitted! Waiting for friends…
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) emitMinigameAction('submit_prompt', { text });
            }}
            className="arcade-panel rounded-3xl p-4 flex flex-col gap-3"
          >
            <div className="font-display text-lg font-bold text-white text-center">
              Write a hilarious prompt for someone to draw!
            </div>
            <input
              type="text"
              maxLength={70}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="e.g. A goose robbing a bank…"
              className="w-full rounded-2xl bg-[#14112B] border-2 border-white/15 focus:border-[#8B5CF6] focus:outline-none px-4 py-3 text-base font-bold text-white"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  emitMinigameAction('random_prompt', {}, (res) => {
                    if (res.ok && typeof res.data?.text === 'string') {
                      setText(res.data.text);
                    } else {
                      setText(
                        FUN_RANDOM_PROMPTS[Math.floor(Math.random() * FUN_RANDOM_PROMPTS.length)]
                      );
                    }
                  })
                }
                className="btn-tactile btn-secondary rounded-2xl px-4 py-3 text-xs"
              >
                🎲 Random
              </button>
              <button type="submit" className="btn-tactile btn-primary-mint flex-1 rounded-2xl py-3 text-base">
                LOCK PROMPT ✓
              </button>
            </div>
          </form>
        ))}

      {game.phase === 'draw' &&
        (myState.submittedCurrentPhase ? (
          <div className="arcade-panel rounded-3xl p-6 text-center font-bold text-[#2CEAA3]">
            ✓ Masterpiece sent! Waiting for other artists…
          </div>
        ) : (
          <div className="arcade-panel rounded-3xl p-4 flex flex-col gap-3">
            <div className="rounded-xl bg-[#8B5CF6]/20 border border-[#8B5CF6]/50 px-3 py-2 text-center">
              <div className="text-[10px] font-extrabold uppercase text-[#C4B5FD]">DRAW THIS:</div>
              <div className="font-display text-lg font-bold text-white">
                {priv?.promptToDraw ?? 'Loading prompt…'}
              </div>
            </div>

            <canvas
              ref={canvasRef}
              width={600}
              height={380}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drawingRef.current = true;
                const rect = e.currentTarget.getBoundingClientRect();
                const pt: [number, number] = [
                  Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
                  Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
                ];
                activeStrokeRef.current = {
                  id: `${Date.now()}`,
                  color,
                  size,
                  points: [pt],
                };
                redraw(strokes, activeStrokeRef.current);
              }}
              onPointerMove={(e) => {
                if (!drawingRef.current || !activeStrokeRef.current) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const pt: [number, number] = [
                  Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
                  Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
                ];
                activeStrokeRef.current.points.push(pt);
                redraw(strokes, activeStrokeRef.current);
              }}
              onPointerUp={() => {
                if (!drawingRef.current || !activeStrokeRef.current) return;
                drawingRef.current = false;
                const done = activeStrokeRef.current;
                activeStrokeRef.current = null;
                setStrokes((prev) => [...prev, done]);
              }}
              onPointerCancel={() => {
                if (!drawingRef.current || !activeStrokeRef.current) return;
                drawingRef.current = false;
                const done = activeStrokeRef.current;
                activeStrokeRef.current = null;
                setStrokes((prev) => [...prev, done]);
              }}
              className="w-full aspect-[600/380] rounded-2xl border-2 border-[#8B5CF6]/50 bg-[#FFFDF7] touch-none cursor-crosshair"
            />

            <div className="grid grid-cols-8 gap-1.5">
              {GARTIC_PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-full aspect-square rounded-full border-2 cursor-pointer ${
                    color === c ? 'border-[#FFC947] scale-110' : 'border-white/25'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  {[4, 8, 16].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSize(sz)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-bold border cursor-pointer ${
                        size === sz
                          ? 'bg-[#FFC947] text-[#17122B] border-[#FFC947]'
                          : 'bg-white/10 text-white border-white/15'
                      }`}
                    >
                      {sz === 4 ? 'S' : sz === 8 ? 'M' : 'L'}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const lastFill = [...strokes].reverse().find((s) => s.isFill);
                      setColor(lastFill?.color ?? '#FFFDF7');
                      setSize(16);
                    }}
                    title="Eraser"
                    className="rounded-lg px-2 py-1 text-[11px] font-bold border cursor-pointer bg-white/10 text-white border-white/15"
                  >
                    🧽
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setStrokes((prev) => [
                        ...prev,
                        { id: `fill-${Date.now()}`, color, size: 6, points: [], isFill: true },
                      ])
                    }
                    title="Fill canvas background"
                    className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white border border-white/15 cursor-pointer"
                  >
                    🪣
                  </button>
                  <button
                    type="button"
                    onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                    className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white border border-white/15 cursor-pointer"
                  >
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={() => setStrokes([])}
                    className="rounded-lg bg-[#FF5C8A]/25 px-2.5 py-1 text-[11px] font-bold text-[#FFC2D3] border border-[#FF5C8A]/45 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => emitMinigameAction('submit_drawing', { strokes })}
                className="btn-tactile btn-primary-mint w-full rounded-xl py-2.5 text-sm"
              >
                DONE ✓
              </button>
            </div>
          </div>
        ))}

      {game.phase === 'guess' &&
        (myState.submittedCurrentPhase ? (
          <div className="arcade-panel rounded-3xl p-6 text-center font-bold text-[#2CEAA3]">
            ✓ Guess locked! Get ready for the reveal slideshow…
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) emitMinigameAction('submit_guess', { text });
            }}
            className="arcade-panel rounded-3xl p-4 flex flex-col gap-3"
          >
            <div className="text-xs font-extrabold uppercase text-[#2CEAA3] text-center">
              What on earth is this drawing?!
            </div>
            <StaticStrokesCanvas strokes={priv?.strokesToGuess ?? []} />
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={70}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Describe what you see…"
                className="flex-1 min-w-0 rounded-2xl bg-[#14112B] border-2 border-white/15 focus:border-[#2CEAA3] focus:outline-none px-4 py-3 text-base font-bold text-white"
              />
              <button type="submit" className="btn-tactile btn-primary-mint shrink-0 rounded-2xl px-5 py-3 text-sm">
                Send
              </button>
            </div>
          </form>
        ))}

      {game.phase === 'reveal' && (
        <div className="arcade-panel rounded-3xl p-4 flex flex-col gap-2.5">
          {me.isVip && (
            <button
              type="button"
              onClick={() => emitMinigameAction('next_book')}
              className="btn-tactile btn-primary-gold w-full rounded-2xl py-3 text-sm"
            >
              {game.revealBookIndex + 1 < game.totalBooks
                ? 'Next Chain →'
                : 'Finish & Crown Winner 🏆'}
            </button>
          )}
          <div className="text-center font-display text-lg font-bold text-white">
            😂 Vote for the Funniest Chain!
          </div>
          <div className="flex flex-col gap-2 max-h-[48dvh] overflow-y-auto pr-1">
            {game.books.map((b, idx) => {
              const voted = myState.votedBookId === b.bookId;
              const revealedYet = idx <= game.revealBookIndex;
              return (
                <button
                  key={b.bookId}
                  type="button"
                  disabled={!revealedYet}
                  onClick={() => {
                    if (!revealedYet) return;
                    emitMinigameAction('vote_book', { bookId: b.bookId });
                  }}
                  className={`w-full text-left rounded-2xl px-4 py-3 border-2 flex items-center justify-between gap-2 ${
                    !revealedYet
                      ? 'bg-[#131026] border-white/8 text-[#7E78A6] opacity-55 cursor-not-allowed'
                      : voted
                        ? 'bg-[#FFC947]/20 border-[#FFC947] text-white cursor-pointer'
                        : 'bg-[#16132E] border-white/10 text-[#C7C2E6] cursor-pointer'
                  }`}
                >
                  <span className="font-bold text-sm truncate">
                    #{idx + 1} {b.ownerName}&apos;s Chain{' '}
                    {revealedYet ? `(${b.steps[0]?.text ?? '…'})` : '(🔒 Reveal on TV)'}
                  </span>
                  <span className="font-display font-bold text-sm text-[#FFC947] shrink-0">
                    {b.votes} {voted ? '✓' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

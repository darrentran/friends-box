import { useState } from 'react';
import { ROOM_CODE_LENGTH } from '@friends-box/shared';
import { Logo } from '../components/Logo';
import { AudioControls } from '../components/AudioControls';
import { playSfx, useRoomAudio } from '../lib/audio';

interface LandingPageProps {
  onNavigate: (path: string) => void;
}

export function LandingPage({ onNavigate }: LandingPageProps) {
  const [quickCode, setQuickCode] = useState('');
  useRoomAudio(null, 'landing');

  function handleQuickJoin(e: React.FormEvent) {
    e.preventDefault();
    playSfx('click');
    const cleaned = quickCode
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, ROOM_CODE_LENGTH);
    onNavigate(cleaned ? `/join/${cleaned}` : '/join');
  }

  return (
    <div className="arcade-backdrop min-h-[100dvh] flex flex-col items-center px-4 py-4 sm:py-8 safe-bottom relative">
      <header className="w-full max-w-5xl flex justify-end mb-4 sm:mb-6 z-20 shrink-0">
        <AudioControls />
      </header>
      <main className="w-full max-w-3xl flex-1 flex flex-col items-center justify-center text-center pb-6">
        <Logo size="lg" stacked />

        <h1 className="font-display text-2xl sm:text-4xl font-bold text-white mt-6 mb-2 leading-tight">
          Couch party lobbies for up to{' '}
          <span className="text-[#FFC947]">16 phones</span>
        </h1>
        <p className="text-sm sm:text-base text-[#C7C2E6] max-w-lg m-0">
          Put the lobby on a TV or laptop, scan the QR code from any phone, and vote
          together on the next minigame.
        </p>

        <div className="mt-8 w-full grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
          {/* Host Card */}
          <div className="arcade-panel rounded-3xl p-6 flex flex-col justify-between text-left">
            <div>
              <span className="inline-block rounded-full bg-[#FFC947]/15 border border-[#FFC947]/35 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FFD86B]">
                TV / Laptop Screen
              </span>
              <h2 className="font-display text-2xl font-bold text-white mt-3 mb-1.5">
                Host a Lobby
              </h2>
              <p className="text-sm text-[#B9B4D9] m-0">
                Generate a 4-letter room code & QR code for up to 16 friends to connect
                and vote live.
              </p>
            </div>

            <button
              id="landing-host-btn"
              type="button"
              onClick={() => {
                playSfx('click');
                onNavigate('/host');
              }}
              className="btn-tactile btn-primary-gold w-full rounded-2xl py-3.5 text-base mt-6"
            >
              HOST A ROOM →
            </button>
          </div>

          {/* Join Card */}
          <form
            onSubmit={handleQuickJoin}
            className="arcade-panel rounded-3xl p-6 flex flex-col justify-between text-left"
          >
            <div>
              <span className="inline-block rounded-full bg-[#FF5C8A]/15 border border-[#FF5C8A]/35 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FF9CB8]">
                Mobile Phone Controller
              </span>
              <h2 className="font-display text-2xl font-bold text-white mt-3 mb-1.5">
                Join with a Code
              </h2>
              <p className="text-sm text-[#B9B4D9] m-0">
                Enter the 4-letter code from the host screen to pick your avatar and vote.
              </p>

              <input
                id="landing-code-input"
                type="text"
                maxLength={ROOM_CODE_LENGTH}
                autoCapitalize="characters"
                autoComplete="off"
                placeholder="ROOM CODE (e.g. KPQR)"
                value={quickCode}
                onChange={(e) =>
                  setQuickCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))
                }
                className="mt-4 w-full rounded-2xl bg-[#16132D] border-2 border-white/15 focus:border-[#4EA8FF] focus:outline-none px-4 py-3 text-center font-display text-lg font-bold tracking-[0.25em] text-white uppercase placeholder:tracking-normal placeholder:font-sans placeholder:text-xs placeholder:text-[#756F9C]"
              />
            </div>

            <button
              id="landing-join-btn"
              type="submit"
              className="btn-tactile btn-primary-coral w-full rounded-2xl py-3.5 text-base mt-4"
            >
              JOIN LOBBY
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

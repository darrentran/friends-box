import { useEffect, useRef, useState } from 'react';
import {
  BGM_THEME_LABELS,
  PLAYABLE_BGM_THEMES,
  playSfx,
  useAudioState,
} from '../lib/audio';

interface AudioControlsProps {
  compact?: boolean;
}

export function AudioControls({ compact = false }: AudioControlsProps) {
  const {
    settings,
    theme,
    previewTheme,
    themeLabel,
    unlocked,
    toggleBgm,
    toggleSfx,
    toggleMuteAll,
    setBgmVolume,
    setSfxVolume,
    setPreviewTheme,
    unlock,
  } = useAudioState();

  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const allMuted = settings.bgmMuted && settings.sfxMuted;
  const needsUnlock = !unlocked && (!settings.bgmMuted || !settings.sfxMuted);

  return (
    <div ref={rootRef} className="relative flex items-center gap-1.5">
      {/* Quick BGM Toggle */}
      <button
        type="button"
        onClick={() => {
          unlock();
          toggleBgm();
        }}
        title={settings.bgmMuted ? 'Unmute Music (BGM)' : `Mute Music (${themeLabel})`}
        aria-label={settings.bgmMuted ? 'Unmute Music' : 'Mute Music'}
        className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors ${compact ? 'hidden sm:flex' : 'flex'} items-center gap-1 cursor-pointer ${
          settings.bgmMuted
            ? 'bg-white/5 border-white/10 text-[#7F79A6] line-through'
            : 'bg-[#4EA8FF]/15 border-[#4EA8FF]/40 text-[#9AD0FF] hover:bg-[#4EA8FF]/25'
        }`}
      >
        <span>{settings.bgmMuted ? '🔇' : '🎵'}</span>
        {!compact && <span className="hidden sm:inline">BGM</span>}
      </button>

      {/* Quick SFX Toggle */}
      <button
        type="button"
        onClick={() => {
          unlock();
          toggleSfx();
        }}
        title={settings.sfxMuted ? 'Unmute Sound Effects (SFX)' : 'Mute Sound Effects (SFX)'}
        aria-label={settings.sfxMuted ? 'Unmute SFX' : 'Mute SFX'}
        className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors ${compact ? 'hidden sm:flex' : 'flex'} items-center gap-1 cursor-pointer ${
          settings.sfxMuted
            ? 'bg-white/5 border-white/10 text-[#7F79A6] line-through'
            : 'bg-[#2CE5A7]/15 border-[#2CE5A7]/40 text-[#7EF5CB] hover:bg-[#2CE5A7]/25'
        }`}
      >
        <span>{settings.sfxMuted ? '🔕' : '🔊'}</span>
        {!compact && <span className="hidden sm:inline">SFX</span>}
      </button>

      {/* Audio Settings Popover Button */}
      <button
        type="button"
        onClick={() => {
          unlock();
          playSfx('click');
          setOpen((v) => !v);
        }}
        title="Audio settings (BGM & SFX)"
        aria-label="Audio settings"
        className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer shrink-0 ${
          open
            ? 'bg-[#FFC947]/20 border-[#FFC947]/50 text-[#FFD86B]'
            : allMuted
              ? 'bg-white/5 border-white/10 text-[#7F79A6]'
              : 'bg-white/8 hover:bg-white/15 border-white/15 text-[#D8D3F5]'
        }`}
      >
        {allMuted ? '🔇' : '🎚️'}
      </button>

      {open && (
        <div className="fixed right-4 top-14 sm:absolute sm:right-0 sm:top-full sm:mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-2xl bg-[#181432] border border-white/15 shadow-2xl p-4 z-50 text-left animate-pop-in">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#9C96C7] m-0">
                Audio Settings
              </p>
              <p className="text-xs text-[#E4E0FF] font-semibold mt-0.5 m-0">
                {theme === 'silent' ? '⏸️ ' : '♪ '}
                {themeLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleMuteAll}
              className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer ${
                allMuted
                  ? 'bg-[#2CE5A7]/20 border-[#2CE5A7]/45 text-[#7EF5CB]'
                  : 'bg-[#FF5C8A]/18 border-[#FF5C8A]/45 text-[#FF9CB8]'
              }`}
            >
              {allMuted ? 'Unmute All' : 'Mute Both'}
            </button>
          </div>

          {needsUnlock && (
            <button
              type="button"
              onClick={() => {
                unlock();
                playSfx('click');
              }}
              className="mt-3 w-full rounded-xl bg-[#FFC947]/20 border border-[#FFC947]/45 px-3 py-2 text-xs font-bold text-[#FFD86B] hover:bg-[#FFC947]/30 transition-colors cursor-pointer"
            >
              ▶ Tap to enable browser audio
            </button>
          )}

          {/* BGM Section */}
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <span>🎵</span> Music (BGM)
              </span>
              <button
                type="button"
                onClick={toggleBgm}
                className={`rounded-lg px-2 py-0.5 text-[11px] font-bold border cursor-pointer ${
                  settings.bgmMuted
                    ? 'bg-white/5 border-white/15 text-[#9C96C7]'
                    : 'bg-[#4EA8FF]/20 border-[#4EA8FF]/45 text-[#9AD0FF]'
                }`}
              >
                {settings.bgmMuted ? 'Muted' : 'On'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.bgmVolume * 100)}
              disabled={settings.bgmMuted}
              onChange={(e) => setBgmVolume(Number(e.target.value) / 100)}
              className="w-full accent-[#4EA8FF] disabled:opacity-40 cursor-pointer"
            />
          </div>

          {/* SFX Section */}
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <span>🔊</span> Sound Effects (SFX)
              </span>
              <button
                type="button"
                onClick={toggleSfx}
                className={`rounded-lg px-2 py-0.5 text-[11px] font-bold border cursor-pointer ${
                  settings.sfxMuted
                    ? 'bg-white/5 border-white/15 text-[#9C96C7]'
                    : 'bg-[#2CE5A7]/20 border-[#2CE5A7]/45 text-[#7EF5CB]'
                }`}
              >
                {settings.sfxMuted ? 'Muted' : 'On'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.sfxVolume * 100)}
              disabled={settings.sfxMuted}
              onChange={(e) => setSfxVolume(Number(e.target.value) / 100)}
              className="w-full accent-[#2CE5A7] disabled:opacity-40 cursor-pointer"
            />
          </div>

          {/* Preview Tracks Switcher */}
          <div className="mt-3 pt-3 border-t border-white/10">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9C96C7]">
                Preview Track
              </span>
              {previewTheme && (
                <button
                  type="button"
                  onClick={() => setPreviewTheme(null)}
                  className="text-[10px] font-bold text-[#FFC947] hover:underline bg-transparent border-0 cursor-pointer p-0"
                >
                  Reset to Auto
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1">
              {PLAYABLE_BGM_THEMES.map((t) => {
                const active = theme === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPreviewTheme(previewTheme === t ? null : t)}
                    title={BGM_THEME_LABELS[t]}
                    className={`rounded-lg px-1.5 py-1 text-[10px] font-bold capitalize border truncate transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#4EA8FF]/25 border-[#4EA8FF]/60 text-white'
                        : 'bg-white/5 border-white/10 text-[#B9B4D9] hover:bg-white/12'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

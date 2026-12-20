import { useEffect, useRef, useState } from 'react';
import type { RoomState } from '@friends-box/shared';

export type BgmTheme =
  | 'silent'
  | 'lobby'
  | 'voting'
  | 'casino'
  | 'rocket'
  | 'arcade'
  | 'focus'
  | 'creative'
  | 'quiz'
  | 'victory';

export type SfxName =
  | 'click'
  | 'join'
  | 'leave'
  | 'vote'
  | 'launch'
  | 'countdown'
  | 'go'
  | 'correct'
  | 'wrong'
  | 'win'
  | 'lose'
  | 'tick'
  | 'card'
  | 'chip'
  | 'gem'
  | 'bomb'
  | 'cashout'
  | 'jump'
  | 'lock'
  | 'reveal';

export type AudioRole = 'host' | 'player' | 'landing';

export interface AudioSettings {
  bgmMuted: boolean;
  sfxMuted: boolean;
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
}

const STORAGE_KEY_PREFIX = 'friends_box_audio_v1_';

function storageKeyForRole(role: AudioRole): string {
  // Separate host TV vs phone preferences so 10 phones don't echo BGM by default,
  // while still letting any phone user unmute BGM with a single tap.
  return role === 'player' ? `${STORAGE_KEY_PREFIX}player` : `${STORAGE_KEY_PREFIX}host`;
}

function defaultSettingsForRole(role: AudioRole): AudioSettings {
  return {
    bgmMuted: role === 'player',
    sfxMuted: false,
    bgmVolume: 0.48,
    sfxVolume: 0.65,
  };
}

function loadSettings(role: AudioRole): AudioSettings {
  const defaults = defaultSettingsForRole(role);
  try {
    const raw = window.localStorage.getItem(storageKeyForRole(role));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      bgmMuted: typeof parsed.bgmMuted === 'boolean' ? parsed.bgmMuted : defaults.bgmMuted,
      sfxMuted: typeof parsed.sfxMuted === 'boolean' ? parsed.sfxMuted : defaults.sfxMuted,
      bgmVolume:
        typeof parsed.bgmVolume === 'number' && parsed.bgmVolume >= 0 && parsed.bgmVolume <= 1
          ? parsed.bgmVolume
          : defaults.bgmVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number' && parsed.sfxVolume >= 0 && parsed.sfxVolume <= 1
          ? parsed.sfxVolume
          : defaults.sfxVolume,
    };
  } catch {
    return defaults;
  }
}

function saveSettings(role: AudioRole, settings: AudioSettings): void {
  try {
    window.localStorage.setItem(storageKeyForRole(role), JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export const BGM_THEME_LABELS: Record<BgmTheme, string> = {
  silent: 'Paused (Game Audio)',
  lobby: 'Bossa Lounge',
  voting: 'Funky Game Show',
  casino: 'Noir Swing Jazz',
  rocket: 'Dark Synthwave',
  arcade: '8-Bit Chiptune',
  focus: 'Ambient Brain Lab',
  creative: 'Lo-Fi Hip-Hop Studio',
  quiz: 'Disco Trivia Funk',
  victory: 'Brass Stadium Fanfare',
};

export const PLAYABLE_BGM_THEMES: Array<Exclude<BgmTheme, 'silent'>> = [
  'lobby',
  'voting',
  'casino',
  'rocket',
  'arcade',
  'focus',
  'creative',
  'quiz',
  'victory',
];

interface ThemeMeta {
  bpm: number;
  stepsPerLoop: number;
  swing: number; // 0..0.33 (triplets ~0.3)
}

const THEME_META: Record<Exclude<BgmTheme, 'silent'>, ThemeMeta> = {
  lobby: { bpm: 96, stepsPerLoop: 64, swing: 0.04 },      // Chill Bossa Nova (Eb Major)
  voting: { bpm: 122, stepsPerLoop: 64, swing: 0.06 },    // Funky TV Game Show (G Mixolydian)
  casino: { bpm: 114, stepsPerLoop: 64, swing: 0.28 },    // Heavy-Swing Noir Jazz (Bb Minor)
  rocket: { bpm: 138, stepsPerLoop: 64, swing: 0.0 },     // Straight 16th Dark Synthwave (F# Minor)
  arcade: { bpm: 152, stepsPerLoop: 64, swing: 0.0 },     // Hyper NES 8-Bit Chiptune (E Major)
  focus: { bpm: 84, stepsPerLoop: 64, swing: 0.0 },       // Serene Ambient Kalimba/Pad (D Lydian)
  creative: { bpm: 82, stepsPerLoop: 64, swing: 0.16 },   // Dusty Lo-Fi Boom-Bap (A Major7)
  quiz: { bpm: 128, stepsPerLoop: 64, swing: 0.03 },      // Punchy Disco Quiz Funk (C Minor)
  victory: { bpm: 132, stepsPerLoop: 64, swing: 0.05 },   // Triumphant Brass Fanfare (D Major)
};

// ---------------------------------------------------------------------------
// Resolve contextual BGM theme from current RoomState
// ---------------------------------------------------------------------------

export function resolveBgmTheme(room: RoomState | null): BgmTheme {
  if (!room) return 'lobby';
  if (room.phase === 'lobby') return 'lobby';
  if (room.phase === 'voting') return 'voting';
  if (room.phase === 'session_over') return 'victory';

  const id = room.activeMinigameId;
  if (!id) return 'lobby';

  if (getActiveMinigameSubphase(room) === 'game_over') return 'victory';

  switch (id) {
    case 'song-blitz':
      // Keep BGM silent during Song Blitz so song previews & melodies shine
      return 'silent';
    case 'perceptle':
      // Silence BGM during Perceptle's Tempo round so metronome ticks are crystal clear
      if (room.perceptle?.currentRound?.kind === 'tempo' && room.perceptle.phase === 'playing') {
        return 'silent';
      }
      return 'focus';
    case 'blackjack':
    case 'poker':
    case 'mines':
      return 'casino';
    case 'rocket-crash':
      return 'rocket';
    case 'dino-run':
    case 'reaction-time':
    case 'typing-test':
    case 'captcha-duel':
    case 'knockout-arena':
      return 'arcade';
    case 'visual-memory':
    case 'chimp-test':
    case 'number-memory':
    case 'sequence-memory':
      return 'focus';
    case 'pictionary':
    case 'gartic-phone':
    case 'color-match':
    case 'bluff-box':
    case 'vibe-check':
      return 'creative';
    case 'word-chain':
    case 'poke-price':
    case 'edmonton-tap':
    case 'higher-lower':
    case 'trivia-showdown':
      return 'quiz';
    default:
      return 'lobby';
  }
}

export function getActiveMinigameSubphase(room: RoomState | null): string | null {
  if (!room || room.phase !== 'in_game' || !room.activeMinigameId) return null;
  switch (room.activeMinigameId) {
    case 'word-chain':
      return room.wordChain?.phase ?? null;
    case 'reaction-time':
    case 'visual-memory':
    case 'typing-test':
    case 'chimp-test':
    case 'number-memory':
    case 'sequence-memory':
      return room.benchmark?.phase ?? null;
    case 'poke-price':
      return room.pokePrice?.phase ?? null;
    case 'edmonton-tap':
      return room.edmontonTap?.phase ?? null;
    case 'perceptle':
      return room.perceptle?.phase ?? null;
    case 'dino-run':
      return room.dinoRun?.phase ?? null;
    case 'captcha-duel':
      return room.captchaDuel?.phase ?? null;
    case 'pictionary':
      return room.pictionary?.phase ?? null;
    case 'blackjack':
      return room.blackjack?.phase ?? null;
    case 'poker':
      return room.poker?.phase ?? null;
    case 'mines':
      return room.mines?.phase ?? null;
    case 'rocket-crash':
      return room.rocketCrash?.phase ?? null;
    case 'song-blitz':
      return room.songBlitz?.phase ?? null;
    case 'higher-lower':
      return room.higherLower?.phase ?? null;
    case 'color-match':
      return room.colorMatch?.phase ?? null;
    case 'gartic-phone':
      return room.garticPhone?.phase ?? null;
    case 'bluff-box':
      return room.bluffBox?.phase ?? null;
    case 'vibe-check':
      return room.vibeCheck?.phase ?? null;
    case 'trivia-showdown':
      return room.triviaShowdown?.phase ?? null;
    case 'knockout-arena':
      return room.knockoutArena?.phase ?? null;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Singleton Web Audio Manager with Distinct Per-Genre Synthesis
// ---------------------------------------------------------------------------

type Listener = () => void;

class FriendsBoxAudioEngine {
  private ctx: AudioContext | null = null;
  private bgmBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private role: AudioRole = 'host';
  private settings: AudioSettings = defaultSettingsForRole('host');
  private autoTheme: BgmTheme = 'silent';
  private previewTheme: Exclude<BgmTheme, 'silent'> | null = null;
  private unlocked = false;

  private schedulerTimer: ReturnType<typeof setInterval> | null = null;
  private nextStepTime = 0;
  private currentStep = 0;
  private listeners = new Set<Listener>();
  private gestureBound = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.bindUnlockGestures();
    }
  }

  private get activeTheme(): BgmTheme {
    return this.previewTheme ?? this.autoTheme;
  }

  private bindUnlockGestures() {
    if (this.gestureBound) return;
    this.gestureBound = true;
    const unlock = () => this.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.bgmBus = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();

      // Gentle master warmth compressor/limiter feel via subtle shelf
      const masterFilter = this.ctx.createBiquadFilter();
      masterFilter.type = 'lowpass';
      masterFilter.frequency.value = 6500;
      masterFilter.Q.value = 0.5;

      this.bgmBus.connect(masterFilter);
      masterFilter.connect(this.ctx.destination);
      this.sfxBus.connect(this.ctx.destination);

      this.applyBusGains();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private applyBusGains() {
    if (!this.ctx || !this.bgmBus || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const targetBgm =
      this.settings.bgmMuted || this.activeTheme === 'silent'
        ? 0
        : this.settings.bgmVolume * 0.44;
    const targetSfx = this.settings.sfxMuted ? 0 : this.settings.sfxVolume * 0.72;

    this.bgmBus.gain.cancelScheduledValues(now);
    this.bgmBus.gain.setTargetAtTime(targetBgm, now, 0.08);
    this.sfxBus.gain.cancelScheduledValues(now);
    this.sfxBus.gain.setTargetAtTime(targetSfx, now, 0.02);
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          this.unlocked = ctx.state === 'running';
          this.syncScheduler();
          this.emitChange();
        })
        .catch(() => {});
    } else if (ctx.state === 'running' && !this.unlocked) {
      this.unlocked = true;
      this.syncScheduler();
      this.emitChange();
    }
  }

  public setRole(role: AudioRole) {
    this.role = role;
    this.settings = loadSettings(role);
    this.applyBusGains();
    this.syncScheduler();
    this.emitChange();
  }

  public getRole(): AudioRole {
    return this.role;
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public getCurrentTheme(): BgmTheme {
    return this.activeTheme;
  }

  public getPreviewTheme(): Exclude<BgmTheme, 'silent'> | null {
    return this.previewTheme;
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public updateSettings(patch: Partial<AudioSettings>) {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.role, this.settings);
    this.unlock();
    this.applyBusGains();
    this.syncScheduler();
    this.emitChange();
  }

  public toggleBgm() {
    this.updateSettings({ bgmMuted: !this.settings.bgmMuted });
  }

  public toggleSfx() {
    const nextMuted = !this.settings.sfxMuted;
    this.updateSettings({ sfxMuted: nextMuted });
    if (!nextMuted) {
      this.playSfx('click');
    }
  }

  public toggleMuteAll() {
    const allMuted = this.settings.bgmMuted && this.settings.sfxMuted;
    if (allMuted) {
      this.updateSettings({ bgmMuted: false, sfxMuted: false });
      this.playSfx('click');
    } else {
      this.updateSettings({ bgmMuted: true, sfxMuted: true });
    }
  }

  public setPreviewTheme(theme: Exclude<BgmTheme, 'silent'> | null) {
    this.previewTheme = theme;
    this.currentStep = 0;
    if (theme && this.settings.bgmMuted) {
      this.settings = { ...this.settings, bgmMuted: false };
      saveSettings(this.role, this.settings);
    }
    this.unlock();
    if (this.ctx) {
      this.nextStepTime = this.ctx.currentTime + 0.06;
    }
    this.applyBusGains();
    this.syncScheduler();
    this.emitChange();
  }

  public setTheme(theme: BgmTheme) {
    if (this.autoTheme === theme) return;
    this.autoTheme = theme;
    // Clear manual audition override when navigating to a new game/screen
    this.previewTheme = null;
    this.currentStep = 0;
    if (this.ctx) {
      this.nextStepTime = this.ctx.currentTime + 0.08;
    }
    this.applyBusGains();
    this.syncScheduler();
    this.emitChange();
  }

  private syncScheduler() {
    const shouldPlay =
      !this.settings.bgmMuted &&
      this.activeTheme !== 'silent' &&
      this.ctx !== null &&
      this.ctx.state === 'running';

    if (shouldPlay && !this.schedulerTimer) {
      this.nextStepTime = this.ctx!.currentTime + 0.06;
      this.schedulerTimer = setInterval(() => this.scheduleAhead(), 40);
    } else if (!shouldPlay && this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private scheduleAhead() {
    const theme = this.activeTheme;
    if (!this.ctx || !this.bgmBus || theme === 'silent' || this.settings.bgmMuted) {
      return;
    }
    const meta = THEME_META[theme];
    const stepDur = 60 / meta.bpm / 4; // 16th note
    const lookahead = 0.16;

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      const step = this.currentStep % meta.stepsPerLoop;
      // Swing offbeat 16ths (or 8ths for jazz swing)
      let swingOffset = 0;
      if (theme === 'casino') {
        // Jazz swings 8th-note offbeats (step % 4 === 2)
        if (step % 4 === 2) swingOffset = stepDur * 0.62;
      } else if (meta.swing > 0 && step % 2 === 1) {
        swingOffset = stepDur * meta.swing;
      }

      const t = this.nextStepTime + swingOffset;
      this.renderThemeStep(theme, step, t, stepDur);

      this.nextStepTime += stepDur;
      this.currentStep = (this.currentStep + 1) % meta.stepsPerLoop;
    }
  }

  // -------------------------------------------------------------------------
  // Specialized Instrument Voices (Give every genre its own sonic DNA!)
  // -------------------------------------------------------------------------

  /** Warm FM Rhodes Electric Piano (Lobby Bossa, Jazz Casino, Lo-Fi Studio) */
  private instRhodes(midi: number, t: number, dur: number, gain: number, detuneCents = 0) {
    if (!this.ctx || !this.bgmBus) return;
    const freq = midiToFreq(midi);
    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const amp = this.ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, t);
    carrier.detune.setValueAtTime(detuneCents, t);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2, t);
    modGain.gain.setValueAtTime(freq * 0.65, t);
    modGain.gain.exponentialRampToValueAtTime(0.5, t + Math.min(0.28, dur));

    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(amp);
    amp.connect(this.bgmBus);

    carrier.start(t);
    mod.start(t);
    carrier.stop(t + dur + 0.03);
    mod.stop(t + dur + 0.03);
  }

  /** Crystalline Kalimba / Marimba Pluck (Focus Brain Lab, Creative, Bossa) */
  private instPluck(midi: number, t: number, dur: number, gain: number, bright = 2600) {
    if (!this.ctx || !this.bgmBus) return;
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const amp = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(bright, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(300, freq * 1.4), t + dur * 0.7);

    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.005);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    filter.connect(amp);
    amp.connect(this.bgmBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Punchy Brass / Funk Horn Stab (Voting Game Show & Victory Fanfare) */
  private instBrass(midi: number, t: number, dur: number, gain: number) {
    if (!this.ctx || !this.bgmBus) return;
    const freq = midiToFreq(midi);
    const filter = this.ctx.createBiquadFilter();
    const amp = this.ctx.createGain();

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.exponentialRampToValueAtTime(2400, t + 0.055);
    filter.frequency.exponentialRampToValueAtTime(900, t + dur);
    filter.Q.value = 1.6;

    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.022);
    amp.gain.setValueAtTime(gain * 0.85, t + dur * 0.65);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    for (const detune of [-7, 7]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.detune.setValueAtTime(detune, t);
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    }

    filter.connect(amp);
    amp.connect(this.bgmBus);
  }

  /** Resonant Synthwave / Funk Bass (Rocket Crash & Disco Quiz) */
  private instSynthBass(midi: number, t: number, dur: number, gain: number, cutoff = 1100) {
    if (!this.ctx || !this.bgmBus) return;
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const amp = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    filter.frequency.exponentialRampToValueAtTime(170, t + dur * 0.85);
    filter.Q.value = 3.2;

    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    filter.connect(amp);
    amp.connect(this.bgmBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Upright / Acoustic Warm Bass (Bossa, Noir Jazz, Lo-Fi) */
  private instWarmBass(midi: number, t: number, dur: number, gain: number) {
    if (!this.ctx || !this.bgmBus) return;
    const freq = midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const amp = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.015, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.025);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, t);

    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    filter.connect(amp);
    amp.connect(this.bgmBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** NES 8-Bit Square Pulse Lead / Arp (Arcade Chiptune) */
  private instChip(midi: number, t: number, dur: number, gain: number, wave: OscillatorType = 'square') {
    if (!this.ctx || !this.bgmBus) return;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(midiToFreq(midi), t);

    amp.gain.setValueAtTime(gain, t);
    amp.gain.setValueAtTime(gain * 0.78, t + dur * 0.6);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(amp);
    amp.connect(this.bgmBus);
    osc.start(t);
    osc.stop(t + dur + 0.015);
  }

  /** Lush Ambient Shimmer Pad (Focus Brain Lab & Synthwave) */
  private instPad(midis: number[], t: number, dur: number, gain: number) {
    if (!this.ctx || !this.bgmBus) return;
    const perNote = gain / Math.max(1, midis.length);
    for (const midi of midis) {
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(midi), t);

      amp.gain.setValueAtTime(0.0001, t);
      amp.gain.linearRampToValueAtTime(perNote, t + Math.min(0.4, dur * 0.3));
      amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(amp);
      amp.connect(this.bgmBus);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  // Distinct Percussion Voices
  private drumKick(t: number, gain: number, startHz = 135, endHz = 40, decay = 0.14) {
    if (!this.ctx || !this.bgmBus) return;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, t);
    osc.frequency.exponentialRampToValueAtTime(endHz, t + decay * 0.7);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(amp);
    amp.connect(this.bgmBus);
    osc.start(t);
    osc.stop(t + decay + 0.02);
  }

  private drumSnare(t: number, gain: number, cutoff = 1800, dur = 0.11) {
    if (!this.ctx || !this.bgmBus || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(this.bgmBus);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private drumHat(t: number, gain: number, dur = 0.04, freq = 7000) {
    if (!this.ctx || !this.bgmBus || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = freq;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(this.bgmBus);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  /** Wooden Bossa Nova Clave / Rimshot */
  private drumRim(t: number, gain: number) {
    if (!this.ctx || !this.bgmBus) return;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.028);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
    osc.connect(amp);
    amp.connect(this.bgmBus);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  // -------------------------------------------------------------------------
  // 9 Radically Distinct Genre Arrangements (64-step 4-bar loops)
  // -------------------------------------------------------------------------

  private renderThemeStep(
    theme: Exclude<BgmTheme, 'silent'>,
    step: number,
    t: number,
    d: number
  ) {
    const bar = Math.floor(step / 16); // 0..3
    const bStep = step % 16;           // 0..15

    switch (theme) {
      // 1. LOBBY: Silky Bossa Nova Lounge (Eb Major, 96 BPM)
      // Syncopated 3-2 clave rimshot, nylon-plucked chords, smooth acoustic bass, airy flute lead
      case 'lobby': {
        const chords = [
          [58, 62, 63, 67], // Ebmaj7
          [57, 60, 63, 67], // Cm7 / F9 feel
          [56, 60, 63, 67], // Abmaj7
          [55, 58, 62, 65], // Gm7 / Bb7
        ];
        const roots = [39, 44, 41, 46]; // Eb2, Ab2, F2, Bb2
        const fifths = [46, 51, 48, 53];
        // Classic Bossa bass: 1 . . a 2 . 3 . . a 4 .
        if (bStep === 0 || bStep === 6 || bStep === 8 || bStep === 14) {
          const isFifth = bStep === 6 || bStep === 8;
          this.instWarmBass(isFifth ? fifths[bar] : roots[bar], t, d * 2.4, 0.25);
        }
        // Bossa Nova Clave Rimshot: steps 0, 3, 6, 10, 12
        if (bStep === 0 || bStep === 3 || bStep === 6 || bStep === 10 || bStep === 12) {
          this.drumRim(t, 0.09);
        }
        // Soft shaker on every 8th
        if (bStep % 2 === 0) {
          this.drumHat(t, bStep % 4 === 0 ? 0.035 : 0.02, 0.03, 8200);
        }
        // Soft low bossa kick on 0, 6, 8, 14
        if (bStep === 0 || bStep === 6 || bStep === 8 || bStep === 14) {
          this.drumKick(t, 0.12, 95, 42, 0.12);
        }
        // Syncopated Rhodes bossa comping
        if (bStep === 0 || bStep === 3 || bStep === 6 || bStep === 10) {
          const chord = chords[bar];
          for (const m of chord) {
            this.instRhodes(m, t, d * 2.6, 0.052);
          }
        }
        // Airy lounge melody (Eb major pentatonic)
        const melody: Array<number | null> = [
          75, null, null, 74, null, null, 70, null, null, 72, null, null, 75, null, null, null,
          79, null, null, 77, null, null, 75, null, 72, null, null, null, null, null, null, null,
          75, null, null, 72, null, null, 70, null, null, 67, null, null, 70, null, 72, null,
          74, null, null, 75, null, null, 77, null, null, null, 74, null, null, null, null, null,
        ];
        const mNote = melody[step];
        if (mNote !== null) {
          this.instPluck(mNote, t, d * 3.5, 0.13, 1800);
        }
        break;
      }

      // 2. VOTING: Funky TV Game Show (G Mixolydian, 122 BPM)
      // Punchy brass horn hits, bouncy disco-funk bass, tight clap/snare
      case 'voting': {
        const bassLine: Array<number | null> = [
          43, null, 43, 55, null, 43, 50, null, 43, null, 53, null, 55, null, 53, 50,
          48, null, 48, 60, null, 48, 55, null, 48, null, 53, null, 55, null, 52, null,
          45, null, 45, 57, null, 45, 52, null, 45, null, 55, null, 57, null, 55, 52,
          50, null, 50, 62, null, 50, 57, null, 50, 53, 55, null, 57, null, 55, null,
        ];
        const bn = bassLine[step];
        if (bn !== null) {
          this.instSynthBass(bn, t, d * 1.4, 0.16, 1300);
        }
        // Four-on-the-floor game-show disco drums
        if (bStep % 4 === 0) this.drumKick(t, 0.17, 145, 44, 0.11);
        if (bStep === 4 || bStep === 12) this.drumSnare(t, 0.11, 2100, 0.1);
        if (bStep % 2 === 1) this.drumHat(t, 0.055, 0.04, 7200);
        // Punchy Game-Show Brass Horn Stabs
        const hornChords = [
          [67, 71, 74], // G
          [60, 64, 67], // C
          [69, 72, 76], // Am
          [62, 66, 69], // D
        ];
        if (bStep === 0 || bStep === 6 || bStep === 11) {
          for (const m of hornChords[bar]) {
            this.instBrass(m, t, d * (bStep === 11 ? 1.6 : 2.1), 0.055);
          }
        }
        // Bright bell game-show hook on bars 1 and 3
        const hook: Array<number | null> = [
          79, null, 81, 83, null, 79, 86, null, 83, null, 79, null, null, null, null, null,
          84, null, 83, 81, null, 79, null, null, 76, null, 79, null, null, null, null, null,
          81, null, 83, 84, null, 81, 88, null, 86, null, 84, 83, 81, null, null, null,
          86, null, null, 83, null, 86, null, null, 91, null, null, null, null, null, null, null,
        ];
        const hn = hook[step];
        if (hn !== null) {
          this.instRhodes(hn, t, d * 2.2, 0.12);
        }
        break;
      }

      // 3. CASINO (Blackjack / Poker / Mines): Smoky Noir Swing Jazz (Bb Minor, 114 BPM)
      // True walking double-bass on every quarter note, swing ride cymbal, sparse Rhodes comping, moody vibraphone
      case 'casino': {
        // Walking upright bass on EVERY beat (bStep 0, 4, 8, 12)
        const walkingBass: Record<number, number> = {
          0: 46, 4: 49, 8: 51, 12: 53,   // Bbm7 walk up
          16: 51, 20: 54, 24: 53, 28: 49, // Ebm7 walk
          32: 48, 36: 51, 40: 54, 44: 53, // Cm7b5
          48: 41, 52: 45, 56: 48, 60: 45, // F7alt turnaround
        };
        const wb = walkingBass[step];
        if (wb !== undefined) {
          this.instWarmBass(wb, t, d * 3.6, 0.27);
        }
        // Classic Jazz Ride Cymbal pattern: "ting - ting - a - ting" (0, 4, 6, 8, 12, 14)
        if (bStep === 0 || bStep === 4 || bStep === 6 || bStep === 8 || bStep === 12 || bStep === 14) {
          const isSkip = bStep === 6 || bStep === 14;
          this.drumHat(t, isSkip ? 0.032 : 0.055, isSkip ? 0.035 : 0.09, 5200);
        }
        // Hi-hat chick on beats 2 and 4 (bStep 4, 12)
        if (bStep === 4 || bStep === 12) {
          this.drumSnare(t, 0.045, 3400, 0.045);
        }
        // Sparse smoky jazz piano comping chords (offbeats!)
        const jazzChords = [
          [58, 61, 65, 68], // Bbm7
          [54, 58, 61, 63], // Ebm9
          [58, 60, 63, 66], // Cm7b5
          [57, 60, 63, 66], // F7b9
        ];
        if (bStep === 2 || bStep === 10) {
          for (const m of jazzChords[bar]) {
            this.instRhodes(m, t, d * 3.0, 0.048);
          }
        }
        // Cool bluesy vibraphone melody
        const vibeLead: Array<number | null> = [
          null, null, 70, null, 73, null, 75, null, 76, null, 75, null, 73, null, null, null,
          null, null, 70, null, 68, null, null, null, null, null, null, null, 65, null, 68, null,
          null, null, 70, null, 73, null, 75, null, 77, null, 75, null, 73, null, 70, null,
          69, null, null, null, 72, null, 75, null, 72, null, null, null, null, null, null, null,
        ];
        const vn = vibeLead[step];
        if (vn !== null) {
          this.instRhodes(vn, t, d * 4.5, 0.13);
        }
        break;
      }

      // 4. ROCKET CRASH: Dark Sci-Fi Synthwave / Launch Tension (F# Minor, 138 BPM)
      // Relentless 16th-note driving synth bass, big gated 80s snare, shimmering high arpeggio
      case 'rocket': {
        const bassRoots = [42, 42, 38, 40]; // F#2, F#2, D2, E2
        const root = bassRoots[bar];
        // Relentless 8th/16th darkwave bassline with filter breathing across the bar
        if (step % 2 === 0) {
          const oct = bStep % 4 === 2 ? 12 : 0;
          const sweep = 650 + (bStep / 16) * 1100;
          this.instSynthBass(root + oct, t, d * 1.4, 0.15, sweep);
        }
        // Driving 80s drums (punchy kick + big gated reverb-like snare)
        if (bStep === 0 || bStep === 8 || (bar === 3 && bStep === 14)) {
          this.drumKick(t, 0.2, 160, 38, 0.15);
        }
        if (bStep === 4 || bStep === 12) {
          this.drumSnare(t, 0.14, 1500, 0.19);
        }
        if (bStep % 2 === 1) {
          this.drumHat(t, 0.04, 0.03, 8500);
        }
        // Tense climbing 16th sci-fi synth arp
        const arpPatterns = [
          [66, 69, 73, 78], // F#m
          [66, 71, 73, 78], // F#sus4
          [62, 66, 69, 74], // D
          [64, 68, 71, 76], // E
        ];
        const arpNote = arpPatterns[bar][bStep % 4];
        this.instPluck(arpNote, t, d * 1.15, 0.075, 3200);
        // Dark atmospheric pad on bar downbeat
        if (bStep === 0) {
          this.instPad([root + 12, root + 19, root + 24], t, d * 15, 0.085);
        }
        break;
      }

      // 5. ARCADE (Dino Run, Reaction, Typing, Captcha): Hyper 8-Bit NES Chiptune (E Major, 152 BPM)
      // Authentic square melody + fast 3-note chip chord arpeggio + bouncy triangle bass + chip noise drums
      case 'arcade': {
        const chipLead: Array<number | null> = [
          76, null, 80, null, 83, null, 88, null, 83, null, 80, null, 76, null, 80, null,
          81, null, 85, null, 88, null, 85, null, 81, null, 76, null, null, null, null, null,
          78, null, 81, null, 83, null, 87, null, 83, null, 81, null, 78, null, 75, null,
          76, 80, 83, 88, null, 83, 88, null, 92, null, null, null, null, null, null, null,
        ];
        const ln = chipLead[step];
        if (ln !== null) {
          this.instChip(ln, t, d * 1.4, 0.085, 'square');
        }
        // Classic NES rapid arpeggio chords every step!
        const chipChords = [
          [64, 68, 71], // E
          [69, 73, 76], // A
          [66, 71, 75], // B
          [64, 68, 71], // E
        ];
        if (step % 2 === 0) {
          const arp = chipChords[bar][(step / 2) % 3];
          this.instChip(arp, t, d * 0.9, 0.032, 'square');
        }
        // Bouncy NES Triangle Bass (classic octave jump!)
        const bassRoots = [40, 45, 47, 40]; // E2, A2, B2, E2
        if (bStep % 2 === 0) {
          const note = bStep % 4 === 2 ? bassRoots[bar] + 12 : bassRoots[bar];
          this.instChip(note, t, d * 1.5, 0.16, 'triangle');
        }
        // Crisp 8-bit chiptune drums
        if (bStep === 0 || bStep === 6 || bStep === 8) this.drumKick(t, 0.15, 170, 50, 0.08);
        if (bStep === 4 || bStep === 12) this.drumSnare(t, 0.09, 2800, 0.07);
        if (bStep % 2 === 1) this.drumHat(t, 0.035, 0.025, 9000);
        break;
      }

      // 6. FOCUS (Memory Benchmarks & Perceptle): Serene Ambient Brain Lab (D Lydian, 84 BPM)
      // Zero harsh drums — crystalline kalimba droplets + dreamy floating pads so players can think!
      case 'focus': {
        const pads = [
          [50, 57, 62, 66], // Dmaj7
          [52, 59, 64, 68], // E / D Lydian lift
          [49, 57, 61, 66], // F#m7 / A
          [47, 54, 59, 64], // Bm7
        ];
        if (bStep === 0) {
          this.instPad(pads[bar], t, d * 15.5, 0.11);
        }
        // Sparse crystalline kalimba / music-box pattern with soft echo repeat
        const kalimba: Array<number | null> = [
          74, null, null, 78, null, null, 81, null, null, null, 78, null, null, null, 74, null,
          76, null, null, 80, null, null, 83, null, null, null, 80, null, null, null, null, null,
          73, null, null, 78, null, null, 81, null, null, null, 85, null, null, null, 81, null,
          71, null, null, 74, null, null, 78, null, null, null, 74, null, null, null, null, null,
        ];
        const kn = kalimba[step];
        if (kn !== null) {
          this.instPluck(kn, t, d * 4.5, 0.12, 3400);
          // Subtle soft rhythmic delay echo 3 steps later
          this.instPluck(kn + 12, t + d * 3, d * 2.5, 0.035, 2200);
        }
        // Very subtle soft heartbeat pulse on beat 1 and 3
        if (bStep === 0 || bStep === 8) {
          this.drumKick(t, 0.075, 78, 38, 0.16);
        }
        break;
      }

      // 7. CREATIVE (Pictionary, Gartic Phone, Color Match): Cozy Lo-Fi Hip-Hop Studio (A Maj7, 82 BPM)
      // Lazy swung boom-bap drums, warm slightly detuned Rhodes jazz chords, cute muted pluck
      case 'creative': {
        const lofiChords = [
          [57, 61, 64, 68], // Amaj7
          [54, 57, 61, 64], // F#m7
          [59, 62, 66, 69], // Bm7
          [52, 56, 59, 62], // E7
        ];
        // Warm detuned lo-fi Rhodes chords on downbeat + lazy anticipation
        if (bStep === 0 || bStep === 10) {
          for (const m of lofiChords[bar]) {
            this.instRhodes(m, t, d * 6.0, 0.062, (bar % 2 === 0 ? -9 : 8));
          }
        }
        // Deep cozy sub-bass
        const subRoots = [45, 42, 47, 40]; // A2, F#2, B2, E2
        if (bStep === 0 || bStep === 10) {
          this.instWarmBass(subRoots[bar], t, d * 5.2, 0.24);
        }
        // Lazy Lo-Fi Boom-Bap drum pattern
        if (bStep === 0 || bStep === 7 || bStep === 10) {
          this.drumKick(t, 0.17, 105, 36, 0.15);
        }
        if (bStep === 4 || bStep === 12) {
          this.drumSnare(t, 0.1, 1200, 0.11); // Darker dusty lo-fi snare
        }
        if (bStep % 2 === 0) {
          this.drumHat(t, bStep % 4 === 2 ? 0.04 : 0.025, 0.035, 6200);
        }
        // Cute mellow Rhodes top-line doodle
        const doodle: Array<number | null> = [
          null, null, 76, null, null, null, 73, 76, null, null, 80, null, null, null, 76, null,
          null, null, 73, null, null, null, 71, 69, null, null, null, null, null, null, null, null,
          null, null, 74, null, null, null, 73, 71, null, null, 69, null, 71, null, 73, null,
          null, null, 76, null, null, null, 73, null, null, null, null, null, null, null, null, null,
        ];
        const dn = doodle[step];
        if (dn !== null) {
          this.instPluck(dn, t, d * 3.0, 0.11, 1600);
        }
        break;
      }

      // 8. QUIZ (Word Chain, PokéPrice, YEG Map Tap, Higher/Lower): Disco Trivia Funk (C Minor, 128 BPM)
      // Rapid octave disco bass, snappy minor clavinet/pluck stabs, urgent countdown energy!
      case 'quiz': {
        const roots = [48, 44, 46, 43]; // C3, Ab2, Bb2, G2
        const r = roots[bar];
        // Classic pumping disco octave bass
        if (bStep % 2 === 0) {
          const isHigh = bStep % 4 === 2;
          this.instSynthBass(isHigh ? r + 12 : r, t, d * 1.35, 0.15, isHigh ? 1600 : 950);
        }
        // Snappy disco-funk groove drums
        if (bStep % 4 === 0) this.drumKick(t, 0.16, 140, 42, 0.1);
        if (bStep === 4 || bStep === 12) this.drumSnare(t, 0.11, 2400, 0.09);
        // Open-hat disco offbeat on 2, 6, 10, 14
        if (bStep % 4 === 2) this.drumHat(t, 0.06, 0.08, 6500);
        else if (bStep % 2 === 1) this.drumHat(t, 0.025, 0.03, 8500);
        // Snappy funky clavinet/pluck rhythm riff
        const quizChords = [
          [60, 63, 67], // Cm
          [56, 60, 63], // Ab
          [58, 62, 65], // Bb
          [55, 59, 62], // G
        ];
        if (bStep === 0 || bStep === 3 || bStep === 6 || bStep === 10 || bStep === 14) {
          for (const m of quizChords[bar]) {
            this.instPluck(m, t, d * 1.1, 0.07, 3600);
          }
        }
        // Urgent quiz melody motif
        const qMel: Array<number | null> = [
          72, null, 75, null, 79, null, 77, 75, 72, null, null, null, 75, null, 74, null,
          72, null, 75, null, 80, null, 79, 75, 72, null, null, null, null, null, null, null,
          74, null, 77, null, 82, null, 80, 77, 74, null, null, null, 77, null, 75, null,
          74, null, 79, null, 83, null, 79, null, 84, null, null, null, 79, null, null, null,
        ];
        const qn = qMel[step];
        if (qn !== null) {
          this.instBrass(qn, t, d * 1.7, 0.075);
        }
        break;
      }

      // 9. VICTORY (Podiums & Grand Finale): Stadium Brass & Confetti Fanfare (D Major, 132 BPM)
      // Big triumphant brass melody, sparkling bell glissando, celebratory marching snare
      case 'victory': {
        const fanfareChords = [
          [62, 66, 69], // D
          [57, 61, 64], // A
          [59, 62, 66], // Bm
          [55, 59, 62], // G -> A lift
        ];
        const bassRoots = [38, 45, 47, 43]; // D2, A2, B2, G2
        if (bStep === 0 || bStep === 6 || bStep === 8 || bStep === 12) {
          this.instWarmBass(bassRoots[bar], t, d * 2.5, 0.24);
        }
        // Celebratory brass hits
        if (bStep === 0 || bStep === 6 || bStep === 12) {
          for (const m of fanfareChords[bar]) {
            this.instBrass(m, t, d * 2.8, 0.07);
          }
        }
        // Triumphant brass fanfare lead
        const vLead: Array<number | null> = [
          74, null, 78, null, 81, null, 86, null, null, null, 81, null, 86, null, null, null,
          85, null, 81, null, 76, null, 81, null, null, null, null, null, 78, null, 81, null,
          83, null, 78, null, 74, null, 78, null, 83, null, 86, null, 85, null, 83, null,
          81, null, 83, null, 86, null, 90, null, 86, null, null, null, null, null, null, null,
        ];
        const vn = vLead[step];
        if (vn !== null) {
          this.instBrass(vn, t, d * 2.4, 0.09);
          this.instRhodes(vn + 12, t, d * 2.0, 0.045); // Sparkling bell octave double!
        }
        // Upbeat celebratory drums + little snare roll at end of bar 4
        if (bStep === 0 || bStep === 8) this.drumKick(t, 0.18, 145, 42, 0.13);
        if (bStep === 4 || bStep === 12 || (bar === 3 && bStep >= 12)) {
          this.drumSnare(t, 0.11, 2200, 0.1);
        }
        if (bStep % 2 === 0) this.drumHat(t, 0.04, 0.04, 7800);
        break;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Crisp Procedural Sound Effects (SFX)
  // -------------------------------------------------------------------------

  public playSfx(name: SfxName) {
    if (this.settings.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;

    switch (name) {
      case 'click':
        this.sfxTone(640, 820, now, 0.055, 'triangle', 0.18);
        break;
      case 'tick':
        this.sfxTone(980, 920, now, 0.035, 'sine', 0.14);
        break;
      case 'join':
        this.sfxTone(523.25, 523.25, now, 0.09, 'triangle', 0.22);
        this.sfxTone(659.25, 659.25, now + 0.075, 0.14, 'triangle', 0.24);
        break;
      case 'leave':
        this.sfxTone(493.88, 392, now, 0.14, 'sine', 0.18);
        break;
      case 'vote':
        this.sfxTone(440, 720, now, 0.08, 'sine', 0.22);
        break;
      case 'launch':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.sfxTone(f, f * 1.02, now + idx * 0.065, 0.16, 'triangle', 0.24);
        });
        break;
      case 'countdown':
        this.sfxTone(587.33, 587.33, now, 0.11, 'sine', 0.24);
        break;
      case 'go':
        this.sfxTone(880, 1174.66, now, 0.22, 'triangle', 0.28);
        break;
      case 'correct':
        this.sfxTone(587.33, 587.33, now, 0.08, 'triangle', 0.24);
        this.sfxTone(880, 880, now + 0.07, 0.18, 'triangle', 0.26);
        break;
      case 'wrong':
        this.sfxTone(220, 175, now, 0.13, 'sawtooth', 0.16);
        this.sfxTone(175, 130, now + 0.11, 0.18, 'sawtooth', 0.15);
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
          this.sfxTone(f, f, now + idx * 0.085, 0.26, 'triangle', 0.24);
        });
        break;
      case 'lose':
        [392, 369.99, 349.23, 293.66].forEach((f, idx) => {
          this.sfxTone(f, f * 0.97, now + idx * 0.13, 0.2, 'triangle', 0.2);
        });
        break;
      case 'card':
        this.sfxNoise(now, 0.055, 2400, 'bandpass', 0.25);
        this.sfxTone(420, 260, now, 0.04, 'triangle', 0.12);
        break;
      case 'chip':
        this.sfxTone(2400, 2650, now, 0.045, 'sine', 0.16);
        this.sfxTone(3100, 2900, now + 0.035, 0.055, 'sine', 0.14);
        break;
      case 'gem':
        this.sfxTone(1046.5, 1046.5, now, 0.08, 'sine', 0.2);
        this.sfxTone(1567.98, 1760, now + 0.055, 0.18, 'sine', 0.22);
        break;
      case 'bomb':
        this.sfxNoise(now, 0.34, 480, 'lowpass', 0.4);
        this.sfxTone(130, 34, now, 0.32, 'sawtooth', 0.28);
        break;
      case 'cashout':
        this.sfxTone(1318.5, 1318.5, now, 0.07, 'triangle', 0.24);
        this.sfxTone(1760, 1760, now + 0.06, 0.22, 'triangle', 0.26);
        break;
      case 'jump':
        this.sfxTone(280, 660, now, 0.11, 'square', 0.12);
        break;
      case 'lock':
        this.sfxTone(520, 740, now, 0.07, 'triangle', 0.2);
        break;
      case 'reveal':
        [523.25, 659.25, 783.99].forEach((f, idx) => {
          this.sfxTone(f, f, now + idx * 0.04, 0.22, 'sine', 0.18);
        });
        break;
    }
  }

  private sfxTone(
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    wave: OscillatorType,
    peakGain: number
  ) {
    if (!this.ctx || !this.sfxBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private sfxNoise(
    startTime: number,
    duration: number,
    freq: number,
    filterType: BiquadFilterType,
    peakGain: number
  ) {
    if (!this.ctx || !this.sfxBus || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitChange() {
    for (const fn of this.listeners) fn();
  }
}

export const audioEngine = new FriendsBoxAudioEngine();

export function playSfx(name: SfxName) {
  audioEngine.playSfx(name);
}

// ---------------------------------------------------------------------------
// React Hooks
// ---------------------------------------------------------------------------

export function useAudioState() {
  const [, setTick] = useState(0);
  useEffect(() => {
    return audioEngine.subscribe(() => setTick((t) => t + 1));
  }, []);

  return {
    settings: audioEngine.getSettings(),
    theme: audioEngine.getCurrentTheme(),
    previewTheme: audioEngine.getPreviewTheme(),
    themeLabel: BGM_THEME_LABELS[audioEngine.getCurrentTheme()],
    unlocked: audioEngine.isUnlocked(),
    role: audioEngine.getRole(),
    toggleBgm: () => audioEngine.toggleBgm(),
    toggleSfx: () => audioEngine.toggleSfx(),
    toggleMuteAll: () => audioEngine.toggleMuteAll(),
    setBgmVolume: (bgmVolume: number) => audioEngine.updateSettings({ bgmVolume }),
    setSfxVolume: (sfxVolume: number) => audioEngine.updateSettings({ sfxVolume }),
    setPreviewTheme: (t: Exclude<BgmTheme, 'silent'> | null) => audioEngine.setPreviewTheme(t),
    unlock: () => audioEngine.unlock(),
  };
}

/**
 * Automatically switches contextual BGM and plays state-transition SFX
 * across Lobby, Voting, Grand Finale, and all 25 minigames.
 */
export function useRoomAudio(room: RoomState | null, role: AudioRole) {
  useEffect(() => {
    audioEngine.setRole(role);
  }, [role]);

  // 1. Contextual BGM selection
  const theme = resolveBgmTheme(room);
  useEffect(() => {
    audioEngine.setTheme(theme);
  }, [theme]);

  // Cleanly pause BGM when leaving a page
  useEffect(() => {
    return () => {
      audioEngine.setTheme('silent');
    };
  }, []);

  // 2. Automatic transition SFX across all screens & all 25 minigames
  const prevRef = useRef<{
    playerCount: number;
    voteSig: string;
    roomPhase: string | null;
    activeGame: string | null;
    subphase: string | null;
    rocketCrashed: boolean;
  } | null>(null);

  useEffect(() => {
    if (!room) {
      prevRef.current = null;
      return;
    }

    const playerCount = room.players.filter((p) => p.connected).length;
    const voteSig = Object.entries(room.votes)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}:${v}`)
      .join('|');
    const subphase = getActiveMinigameSubphase(room);
    const rocketCrashed = room.rocketCrash?.phase === 'crashed';

    const prev = prevRef.current;
    if (prev) {
      if (playerCount > prev.playerCount) {
        playSfx('join');
      } else if (playerCount < prev.playerCount) {
        playSfx('leave');
      }

      if (room.phase === 'voting' && voteSig !== prev.voteSig && voteSig.length > 0) {
        playSfx('vote');
      }

      if (room.phase === 'session_over' && prev.roomPhase !== 'session_over') {
        playSfx('win');
      } else if (room.activeMinigameId && room.activeMinigameId !== prev.activeGame) {
        playSfx('launch');
      } else if (subphase && subphase !== prev.subphase) {
        if (subphase === 'game_over') {
          playSfx('win');
        } else if (subphase === 'crashed' && rocketCrashed) {
          playSfx('bomb');
        } else if (subphase === 'countdown') {
          playSfx('countdown');
        } else if (
          subphase === 'active' ||
          subphase === 'playing' ||
          subphase === 'flying' ||
          subphase === 'mixing' ||
          subphase === 'drawing' ||
          subphase === 'choosing' ||
          subphase === 'guessing' ||
          subphase === 'writing' ||
          subphase === 'voting' ||
          subphase === 'question' ||
          subphase === 'resolving'
        ) {
          playSfx('go');
        } else if (
          subphase === 'round_result' ||
          subphase === 'hand_result' ||
          subphase === 'reveal'
        ) {
          playSfx('reveal');
        } else if (
          subphase === 'memorize' ||
          subphase === 'word_select' ||
          subphase === 'betting' ||
          subphase === 'clue' ||
          subphase === 'wager' ||
          subphase === 'aiming'
        ) {
          playSfx('tick');
        }
      }
    }

    prevRef.current = {
      playerCount,
      voteSig,
      roomPhase: room.phase,
      activeGame: room.activeMinigameId,
      subphase,
      rocketCrashed,
    };
  }, [room]);
}

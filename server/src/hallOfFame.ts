import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  AvatarId,
  HallOfFameData,
  HallOfFamePlayer,
  HallOfFameRecord,
} from '@friends-box/shared';

interface StoredHallOfFame {
  updatedAt: number;
  players: Record<string, HallOfFamePlayer>;
  records: Record<string, HallOfFameRecord>;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_STATS_PATH = path.resolve(__dirname, '../data/stats.json');

export class HallOfFameService {
  private readonly filePath: string;
  private readonly persist: boolean;
  private data: StoredHallOfFame;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: { filePath?: string; persist?: boolean } = {}) {
    this.filePath = options.filePath ?? DEFAULT_STATS_PATH;
    this.persist =
      options.persist ??
      !(process.env.NODE_ENV === 'test' || Boolean(process.env.NODE_TEST_CONTEXT));
    this.data = this.load();
  }

  private load(): StoredHallOfFame {
    const empty: StoredHallOfFame = {
      updatedAt: Date.now(),
      players: {},
      records: {},
    };
    if (!this.persist) return empty;
    try {
      if (!fs.existsSync(this.filePath)) return empty;
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoredHallOfFame>;
      return {
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
        players: parsed.players && typeof parsed.players === 'object' ? parsed.players : {},
        records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      };
    } catch {
      return empty;
    }
  }

  private scheduleSave(): void {
    if (!this.persist) return;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      try {
        const dir = path.dirname(this.filePath);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
      } catch {
        // Ignore non-fatal disk write failures
      }
    }, 350);
  }

  recordMatchPlacements(
    placements: Array<{
      name: string;
      avatarId: AvatarId;
      rank: number;
      pointsAwarded: number;
    }>
  ): void {
    const now = Date.now();
    for (const p of placements) {
      const key = p.name.trim().toLowerCase();
      if (!key) continue;
      const existing = this.data.players[key];
      if (existing) {
        existing.name = p.name;
        existing.avatarId = p.avatarId;
        existing.gamesPlayed += 1;
        existing.points += p.pointsAwarded;
        if (p.rank === 1) existing.wins += 1;
        existing.lastPlayedAt = now;
      } else {
        this.data.players[key] = {
          name: p.name,
          avatarId: p.avatarId,
          wins: p.rank === 1 ? 1 : 0,
          points: p.pointsAwarded,
          gamesPlayed: 1,
          lastPlayedAt: now,
        };
      }
    }
    this.data.updatedAt = now;
    this.scheduleSave();
  }

  maybeUpdateRecord(params: {
    key: string;
    label: string;
    icon: string;
    playerName: string;
    avatarId: AvatarId;
    numericValue: number;
    displayValue: string;
    lowerIsBetter?: boolean;
  }): void {
    if (!Number.isFinite(params.numericValue)) return;
    const prev = this.data.records[params.key];
    const beats =
      !prev ||
      (params.lowerIsBetter
        ? params.numericValue < prev.numericValue
        : params.numericValue > prev.numericValue);
    if (!beats) return;

    this.data.records[params.key] = {
      key: params.key,
      label: params.label,
      icon: params.icon,
      playerName: params.playerName,
      avatarId: params.avatarId,
      numericValue: params.numericValue,
      displayValue: params.displayValue,
      achievedAt: Date.now(),
    };
    this.data.updatedAt = Date.now();
    this.scheduleSave();
  }

  getSnapshot(): HallOfFameData {
    const topPlayers = Object.values(this.data.players)
      .sort(
        (a, b) =>
          b.wins - a.wins ||
          b.points - a.points ||
          b.gamesPlayed - a.gamesPlayed ||
          a.name.localeCompare(b.name)
      )
      .slice(0, 12);

    const recordOrder = [
      'fastest_reaction',
      'highest_typing',
      'closest_yeg_pin',
      'highest_perceptle',
      'longest_dino',
      'biggest_casino',
      'best_color_match',
      'best_bluff_box',
      'best_vibe_check',
      'best_trivia_showdown',
      'most_knockouts',
    ];
    const seen = new Set(recordOrder);
    const records = [
      ...recordOrder.map((k) => this.data.records[k]),
      ...Object.entries(this.data.records)
        .filter(([k]) => !seen.has(k))
        .map(([, v]) => v),
    ].filter((r): r is HallOfFameRecord => Boolean(r));

    return {
      updatedAt: this.data.updatedAt,
      topPlayers,
      records,
    };
  }

  reset(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.data = {
      updatedAt: Date.now(),
      players: {},
      records: {},
    };
    if (!this.persist) return;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch {
      // Ignore non-fatal disk write failures
    }
  }
}

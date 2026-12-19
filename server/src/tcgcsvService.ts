import type { PokePriceItemKind, PokePricePublicItem } from '@friends-box/shared';

export interface PokePriceCatalogItem extends PokePricePublicItem {
  marketPrice: number;
  lowPrice: number | null;
  highPrice: number | null;
  productUrl: string | null;
}

export interface TcgCsvGroup {
  groupId: number;
  name: string;
  abbreviation?: string;
  publishedOn?: string;
}

export interface TcgCsvExtendedDataEntry {
  name: string;
  displayName?: string;
  value: string;
}

export interface TcgCsvProduct {
  productId: number;
  name: string;
  cleanName?: string;
  imageUrl?: string;
  groupId: number;
  url?: string;
  extendedData?: TcgCsvExtendedDataEntry[];
}

export interface TcgCsvPrice {
  productId: number;
  lowPrice: number | null;
  midPrice: number | null;
  highPrice: number | null;
  marketPrice: number | null;
  directLowPrice?: number | null;
  subTypeName?: string;
}

const TCGCSV_BASE = 'https://tcgcsv.com/tcgplayer/3';
const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours (TCGCSV refreshes daily ~20:00 UTC)
const USER_AGENT = 'FriendsBox-PokePrice/1.0';

const FEATURED_SET_PATTERNS: readonly RegExp[] = [
  /151/i,
  /prismatic evolutions/i,
  /surging sparks/i,
  /evolving skies/i,
  /crown zenith/i,
  /paldean fates/i,
  /twilight masquerade/i,
  /silver tempest/i,
  /lost origin/i,
  /obsidian flames/i,
  /celebrations/i,
  /destined rivals/i,
  /journey together/i,
  /stellar crown/i,
  /base set$/i,
];

const SEALED_INCLUDE_RE =
  /(booster box|elite trainer box|booster bundle|booster pack|ultra-premium|ultra premium|collection|tin|build & battle|blister|collector chest|poster collection|binder collection|tech sticker)/i;
const ACCESSORY_EXCLUDE_RE =
  /(sleeve|playmat|deck box|portfolio|divider|coin|dice|code card|empty|bulk|lot of|case of|display case)/i;

/**
 * Curated fallback pool (both raw chase cards & sealed products) so PokéPrice
 * works immediately at startup and even without network access.
 */
export const FALLBACK_CATALOG: readonly PokePriceCatalogItem[] = [
  {
    productId: 517045,
    name: 'Charizard ex',
    setName: 'Scarlet & Violet: 151',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/517045_200w.jpg',
    subtitle: 'Special Illustration Rare • #199/165',
    source: 'fallback',
    marketPrice: 215.0,
    lowPrice: 195.0,
    highPrice: 260.0,
    productUrl: 'https://www.tcgplayer.com/product/517045',
  },
  {
    productId: 246723,
    name: 'Umbreon VMAX (Alternate Art Secret)',
    setName: 'SWSH07: Evolving Skies',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/246723_200w.jpg',
    subtitle: 'Secret Rare • #215/203',
    source: 'fallback',
    marketPrice: 1280.0,
    lowPrice: 1120.0,
    highPrice: 1500.0,
    productUrl: 'https://www.tcgplayer.com/product/246723',
  },
  {
    productId: 451834,
    name: 'Lugia V (Alternate Full Art)',
    setName: 'SWSH12: Silver Tempest',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/451834_200w.jpg',
    subtitle: 'Ultra Rare • #186/195',
    source: 'fallback',
    marketPrice: 235.0,
    lowPrice: 205.0,
    highPrice: 275.0,
    productUrl: 'https://www.tcgplayer.com/product/451834',
  },
  {
    productId: 284137,
    name: 'Giratina V (Alternate Full Art)',
    setName: 'SWSH11: Lost Origin',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/284137_200w.jpg',
    subtitle: 'Ultra Rare • #186/196',
    source: 'fallback',
    marketPrice: 440.0,
    lowPrice: 390.0,
    highPrice: 510.0,
    productUrl: 'https://www.tcgplayer.com/product/284137',
  },
  {
    productId: 589997,
    name: 'Pikachu ex',
    setName: 'SV08: Surging Sparks',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/589997_200w.jpg',
    subtitle: 'Special Illustration Rare • #238/191',
    source: 'fallback',
    marketPrice: 365.0,
    lowPrice: 330.0,
    highPrice: 425.0,
    productUrl: 'https://www.tcgplayer.com/product/589997',
  },
  {
    productId: 550241,
    name: 'Greninja ex',
    setName: 'SV06: Twilight Masquerade',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/550241_200w.jpg',
    subtitle: 'Special Illustration Rare • #214/167',
    source: 'fallback',
    marketPrice: 310.0,
    lowPrice: 275.0,
    highPrice: 360.0,
    productUrl: 'https://www.tcgplayer.com/product/550241',
  },
  {
    productId: 534915,
    name: 'Mew ex',
    setName: 'SV: Paldean Fates',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/534915_200w.jpg',
    subtitle: 'Special Illustration Rare • #232/091',
    source: 'fallback',
    marketPrice: 295.0,
    lowPrice: 260.0,
    highPrice: 340.0,
    productUrl: 'https://www.tcgplayer.com/product/534915',
  },
  {
    productId: 478099,
    name: 'Giratina VSTAR (Secret)',
    setName: 'Crown Zenith: Galarian Gallery',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/478099_200w.jpg',
    subtitle: 'Secret Rare • #GG69/GG70',
    source: 'fallback',
    marketPrice: 148.0,
    lowPrice: 132.0,
    highPrice: 175.0,
    productUrl: 'https://www.tcgplayer.com/product/478099',
  },
  {
    productId: 517033,
    name: 'Zapdos ex',
    setName: 'Scarlet & Violet: 151',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/517033_200w.jpg',
    subtitle: 'Special Illustration Rare • #202/165',
    source: 'fallback',
    marketPrice: 54.0,
    lowPrice: 46.0,
    highPrice: 68.0,
    productUrl: 'https://www.tcgplayer.com/product/517033',
  },
  {
    productId: 517014,
    name: 'Pikachu',
    setName: 'Scarlet & Violet: 151',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/517014_200w.jpg',
    subtitle: 'Illustration Rare • #173/165',
    source: 'fallback',
    marketPrice: 28.5,
    lowPrice: 24.0,
    highPrice: 36.0,
    productUrl: 'https://www.tcgplayer.com/product/517014',
  },
  {
    productId: 502557,
    name: '151 Booster Bundle',
    setName: 'Scarlet & Violet: 151',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/502557_200w.jpg',
    subtitle: 'Sealed Booster Bundle (6 Packs)',
    source: 'fallback',
    marketPrice: 62.0,
    lowPrice: 55.0,
    highPrice: 74.0,
    productUrl: 'https://www.tcgplayer.com/product/502557',
  },
  {
    productId: 502556,
    name: '151 Elite Trainer Box',
    setName: 'Scarlet & Violet: 151',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/502556_200w.jpg',
    subtitle: 'Sealed Elite Trainer Box',
    source: 'fallback',
    marketPrice: 135.0,
    lowPrice: 120.0,
    highPrice: 158.0,
    productUrl: 'https://www.tcgplayer.com/product/502556',
  },
  {
    productId: 502561,
    name: '151 Ultra-Premium Collection',
    setName: 'Scarlet & Violet: 151',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/502561_200w.jpg',
    subtitle: 'Sealed Ultra-Premium Collection',
    source: 'fallback',
    marketPrice: 235.0,
    lowPrice: 210.0,
    highPrice: 270.0,
    productUrl: 'https://www.tcgplayer.com/product/502561',
  },
  {
    productId: 242436,
    name: 'Evolving Skies Booster Box',
    setName: 'SWSH07: Evolving Skies',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/242436_200w.jpg',
    subtitle: 'Sealed Booster Box (36 Packs)',
    source: 'fallback',
    marketPrice: 1050.0,
    lowPrice: 950.0,
    highPrice: 1200.0,
    productUrl: 'https://www.tcgplayer.com/product/242436',
  },
  {
    productId: 242445,
    name: 'Evolving Skies Booster Pack',
    setName: 'SWSH07: Evolving Skies',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/242445_200w.jpg',
    subtitle: 'Sealed Single Booster Pack',
    source: 'fallback',
    marketPrice: 19.5,
    lowPrice: 17.0,
    highPrice: 24.0,
    productUrl: 'https://www.tcgplayer.com/product/242445',
  },
  {
    productId: 565606,
    name: 'Surging Sparks Booster Box',
    setName: 'SV08: Surging Sparks',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/565606_200w.jpg',
    subtitle: 'Sealed Booster Box (36 Packs)',
    source: 'fallback',
    marketPrice: 215.0,
    lowPrice: 195.0,
    highPrice: 245.0,
    productUrl: 'https://www.tcgplayer.com/product/565606',
  },
  {
    productId: 565608,
    name: 'Surging Sparks Elite Trainer Box',
    setName: 'SV08: Surging Sparks',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/565608_200w.jpg',
    subtitle: 'Sealed Elite Trainer Box',
    source: 'fallback',
    marketPrice: 72.0,
    lowPrice: 64.0,
    highPrice: 86.0,
    productUrl: 'https://www.tcgplayer.com/product/565608',
  },
  {
    productId: 453462,
    name: 'Crown Zenith Elite Trainer Box',
    setName: 'Crown Zenith',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/453462_200w.jpg',
    subtitle: 'Sealed Elite Trainer Box',
    source: 'fallback',
    marketPrice: 88.0,
    lowPrice: 78.0,
    highPrice: 105.0,
    productUrl: 'https://www.tcgplayer.com/product/453462',
  },
  {
    productId: 543843,
    name: 'Twilight Masquerade Booster Box',
    setName: 'SV06: Twilight Masquerade',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/543843_200w.jpg',
    subtitle: 'Sealed Booster Box (36 Packs)',
    source: 'fallback',
    marketPrice: 188.0,
    lowPrice: 170.0,
    highPrice: 215.0,
    productUrl: 'https://www.tcgplayer.com/product/543843',
  },
  {
    productId: 593355,
    name: 'Prismatic Evolutions Elite Trainer Box',
    setName: 'SV: Prismatic Evolutions',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/593355_200w.jpg',
    subtitle: 'Sealed Elite Trainer Box',
    source: 'fallback',
    marketPrice: 112.0,
    lowPrice: 98.0,
    highPrice: 135.0,
    productUrl: 'https://www.tcgplayer.com/product/593355',
  },
];

function inferSealedSubtitle(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('ultra-premium') || lower.includes('ultra premium')) {
    return 'Sealed Ultra-Premium Collection';
  }
  if (lower.includes('elite trainer box')) return 'Sealed Elite Trainer Box';
  if (lower.includes('booster box')) return 'Sealed Booster Box';
  if (lower.includes('booster bundle')) return 'Sealed Booster Bundle';
  if (lower.includes('booster pack')) return 'Sealed Booster Pack';
  if (lower.includes('build & battle')) return 'Sealed Build & Battle';
  if (lower.includes('blister')) return 'Sealed Blister Pack';
  if (lower.includes('tin')) return 'Sealed Collector Tin';
  return 'Sealed Product';
}

/**
 * Pure parser joining TCGCSV products + prices for one Pokémon set group into
 * clean raw card & sealed product catalog items.
 */
export function parseTcgCsvGroupProducts(
  groupName: string,
  products: readonly TcgCsvProduct[],
  prices: readonly TcgCsvPrice[]
): PokePriceCatalogItem[] {
  // Choose the highest non-null marketPrice entry per productId
  const bestPriceByProduct = new Map<number, TcgCsvPrice>();
  for (const price of prices) {
    const val = price.marketPrice ?? price.midPrice;
    if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) continue;
    const prev = bestPriceByProduct.get(price.productId);
    const prevVal = prev ? (prev.marketPrice ?? prev.midPrice ?? 0) : 0;
    if (!prev || val > prevVal) {
      bestPriceByProduct.set(price.productId, price);
    }
  }

  const items: PokePriceCatalogItem[] = [];

  for (const prod of products) {
    if (!prod.imageUrl || !prod.name) continue;
    if (ACCESSORY_EXCLUDE_RE.test(prod.name)) continue;

    const priceEntry = bestPriceByProduct.get(prod.productId);
    if (!priceEntry) continue;

    const rawMarket = priceEntry.marketPrice ?? priceEntry.midPrice;
    if (typeof rawMarket !== 'number' || !Number.isFinite(rawMarket)) continue;
    const marketPrice = Math.round(rawMarket * 100) / 100;

    const ext = prod.extendedData ?? [];
    const numberEntry = ext.find((e) => e.name === 'Number')?.value;
    const rarityEntry = ext.find((e) => e.name === 'Rarity')?.value;

    const isRawCard = Boolean(numberEntry || rarityEntry);
    const isSealed = !isRawCard && SEALED_INCLUDE_RE.test(prod.name);

    if (!isRawCard && !isSealed) continue;

    // Filter out bulk pennies and extreme outliers so guessing stays fun
    if (isRawCard && (marketPrice < 6 || marketPrice > 4000)) continue;
    if (isSealed && (marketPrice < 4 || marketPrice > 4000)) continue;

    const kind: PokePriceItemKind = isRawCard ? 'raw' : 'sealed';
    const subtitleParts: string[] = [];
    if (isRawCard) {
      if (rarityEntry) subtitleParts.push(rarityEntry);
      if (numberEntry) subtitleParts.push(`#${numberEntry}`);
      if (subtitleParts.length === 0 && priceEntry.subTypeName) {
        subtitleParts.push(priceEntry.subTypeName);
      }
    } else {
      subtitleParts.push(inferSealedSubtitle(prod.name));
    }

    items.push({
      productId: prod.productId,
      name: prod.name.trim(),
      setName: groupName.trim(),
      kind,
      imageUrl: prod.imageUrl,
      subtitle: subtitleParts.join(' • ') || (isRawCard ? 'Raw Card' : 'Sealed Product'),
      source: 'tcgcsv',
      marketPrice,
      lowPrice:
        typeof priceEntry.lowPrice === 'number'
          ? Math.round(priceEntry.lowPrice * 100) / 100
          : null,
      highPrice:
        typeof priceEntry.highPrice === 'number'
          ? Math.round(priceEntry.highPrice * 100) / 100
          : null,
      productUrl: prod.url ?? null,
    });
  }

  return items;
}

export class TcgCsvCatalogService {
  private liveItems: PokePriceCatalogItem[] = [];
  private lastLoadedAt = 0;
  private inflight: Promise<void> | null = null;
  private lastError: string | null = null;
  private readonly fetchImpl: typeof fetch;

  constructor(fetchImpl: typeof fetch = fetch) {
    this.fetchImpl = fetchImpl;
  }

  private async fetchJson<T>(url: string): Promise<T> {
    const res = await this.fetchImpl(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error(`TCGCSV HTTP ${res.status} for ${url}`);
    }
    return (await res.json()) as T;
  }

  /**
   * Triggers a background refresh if the cache is empty or stale (> 12h).
   * Never throws — falls back gracefully to FALLBACK_CATALOG if offline.
   */
  refreshInBackground(): void {
    const fresh =
      this.liveItems.length > 0 && Date.now() - this.lastLoadedAt < CACHE_TTL_MS;
    if (fresh || this.inflight) return;

    this.inflight = this.refresh()
      .catch((err) => {
        this.lastError = err instanceof Error ? err.message : String(err);
      })
      .finally(() => {
        this.inflight = null;
      });
  }

  async refresh(): Promise<void> {
    const groupsRes = await this.fetchJson<{ results?: TcgCsvGroup[] }>(
      `${TCGCSV_BASE}/groups`
    );
    const allGroups = groupsRes.results ?? [];
    if (allGroups.length === 0) return;

    // Pick iconic featured sets + latest released sets (up to 8 groups to stay fast & polite)
    const chosen: TcgCsvGroup[] = [];
    const seenIds = new Set<number>();

    for (const pattern of FEATURED_SET_PATTERNS) {
      const match = allGroups.find(
        (g) => !seenIds.has(g.groupId) && pattern.test(g.name)
      );
      if (match) {
        chosen.push(match);
        seenIds.add(match.groupId);
      }
      if (chosen.length >= 6) break;
    }

    const newest = [...allGroups]
      .filter((g) => g.publishedOn && !seenIds.has(g.groupId))
      .sort((a, b) => (b.publishedOn ?? '').localeCompare(a.publishedOn ?? ''))
      .slice(0, 3);

    for (const g of newest) {
      chosen.push(g);
      seenIds.add(g.groupId);
    }

    const collected: PokePriceCatalogItem[] = [];
    const results = await Promise.allSettled(
      chosen.map(async (group) => {
        const [productsRes, pricesRes] = await Promise.all([
          this.fetchJson<{ results?: TcgCsvProduct[] }>(
            `${TCGCSV_BASE}/${group.groupId}/products`
          ),
          this.fetchJson<{ results?: TcgCsvPrice[] }>(
            `${TCGCSV_BASE}/${group.groupId}/prices`
          ),
        ]);
        return parseTcgCsvGroupProducts(
          group.name,
          productsRes.results ?? [],
          pricesRes.results ?? []
        );
      })
    );

    for (const r of results) {
      if (r.status === 'fulfilled') {
        collected.push(...r.value);
      }
    }

    if (collected.length >= 10) {
      this.liveItems = collected;
      this.lastLoadedAt = Date.now();
      this.lastError = null;
    }
  }

  getActiveCatalog(): {
    items: readonly PokePriceCatalogItem[];
    source: 'tcgcsv' | 'fallback';
  } {
    this.refreshInBackground();
    if (this.liveItems.length >= 10) {
      return { items: this.liveItems, source: 'tcgcsv' };
    }
    return { items: FALLBACK_CATALOG, source: 'fallback' };
  }

  /**
   * Picks `count` balanced items (mix of raw chase cards & sealed products)
   * without duplicates for a PokéPrice match.
   */
  pickMatchItems(
    count: number,
    rng: () => number = Math.random
  ): { items: PokePriceCatalogItem[]; source: 'tcgcsv' | 'fallback' } {
    const { items, source } = this.getActiveCatalog();

    const raws = items.filter((i) => i.kind === 'raw');
    const sealed = items.filter((i) => i.kind === 'sealed');

    const shuffle = <T,>(arr: T[]): T[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const shuffledRaw = shuffle(raws);
    const shuffledSealed = shuffle(sealed);

    // Interleave raw and sealed so every 5-round game feels varied!
    const picked: PokePriceCatalogItem[] = [];
    const startWithSealed = rng() < 0.5;
    let rIdx = 0;
    let sIdx = 0;

    for (let i = 0; i < count; i++) {
      const wantSealed = startWithSealed ? i % 2 === 0 : i % 2 === 1;
      if (wantSealed && sIdx < shuffledSealed.length) {
        picked.push(shuffledSealed[sIdx++]);
      } else if (!wantSealed && rIdx < shuffledRaw.length) {
        picked.push(shuffledRaw[rIdx++]);
      } else if (rIdx < shuffledRaw.length) {
        picked.push(shuffledRaw[rIdx++]);
      } else if (sIdx < shuffledSealed.length) {
        picked.push(shuffledSealed[sIdx++]);
      }
    }

    return { items: picked, source };
  }

  /**
   * Single-item lookup helper by name/set query (supports optional raw/sealed filter).
   */
  async lookupSingle(
    query: string,
    kind?: PokePriceItemKind
  ): Promise<PokePriceCatalogItem | null> {
    const clean = query.trim().toLowerCase();
    if (!clean) return null;

    if (this.liveItems.length === 0) {
      await this.refresh().catch(() => {
        // Fallback pool remains available
      });
    }

    const pool = this.liveItems.length > 0 ? this.liveItems : FALLBACK_CATALOG;
    const filtered = kind ? pool.filter((i) => i.kind === kind) : pool;

    const terms = clean.split(/\s+/).filter(Boolean);
    let best: PokePriceCatalogItem | null = null;
    let bestScore = 0;

    for (const item of filtered) {
      const haystack = `${item.name} ${item.setName} ${item.subtitle}`.toLowerCase();
      let score = 0;
      if (item.name.toLowerCase() === clean) score += 100;
      else if (item.name.toLowerCase().includes(clean)) score += 50;

      let matchedTerms = 0;
      for (const term of terms) {
        if (haystack.includes(term)) {
          matchedTerms++;
          score += 10;
        }
      }
      if (matchedTerms === terms.length) score += 25;

      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }

    return bestScore > 0 ? best : null;
  }

  getStatus(): {
    source: 'tcgcsv' | 'fallback';
    liveCount: number;
    fallbackCount: number;
    lastLoadedAt: number;
    lastError: string | null;
  } {
    return {
      source: this.liveItems.length >= 10 ? 'tcgcsv' : 'fallback',
      liveCount: this.liveItems.length,
      fallbackCount: FALLBACK_CATALOG.length,
      lastLoadedAt: this.lastLoadedAt,
      lastError: this.lastError,
    };
  }
}

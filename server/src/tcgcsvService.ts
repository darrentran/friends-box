import type { PokePriceItemKind, PokePricePublicItem } from '@friends-box/shared';

export interface PokePriceCatalogItem extends PokePricePublicItem {
  marketPrice: number;
  lowPrice: number | null;
  highPrice: number | null;
  productUrl: string | null;
  currency?: 'USD' | 'CAD';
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

export const POKEMON_ERAS = [
  'Classic WotC',
  'EX & DP Era',
  'BW & XY Era',
  'Sun & Moon',
  'Sword & Shield',
  'Scarlet & Violet',
] as const;

export type PokemonEra = (typeof POKEMON_ERAS)[number];

const TCGCSV_BASE = 'https://tcgcsv.com/tcgplayer/3';
const FX_API_URL = 'https://api.frankfurter.app/latest?from=USD&to=CAD';
export const DEFAULT_USD_TO_CAD = 1.44;
const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours (TCGCSV refreshes daily ~20:00 UTC)
const USER_AGENT = 'FriendsBox-PokePrice/1.0';

export function convertUsdToCad(usd: number, rate: number): number {
  return Math.round(usd * rate * 100) / 100;
}

function convertItemToCad(
  item: PokePriceCatalogItem,
  rate: number
): PokePriceCatalogItem {
  return {
    ...item,
    currency: 'CAD',
    marketPrice: convertUsdToCad(item.marketPrice, rate),
    lowPrice: item.lowPrice !== null ? convertUsdToCad(item.lowPrice, rate) : null,
    highPrice: item.highPrice !== null ? convertUsdToCad(item.highPrice, rate) : null,
  };
}

/** Preferred iconic sets per era when pulling live from TCGCSV. */
const FEATURED_SETS_BY_ERA: Record<PokemonEra, readonly RegExp[]> = {
  'Classic WotC': [/^base set$/i, /^jungle$/i, /^fossil$/i, /^team rocket$/i, /neo genesis/i],
  'EX & DP Era': [/ex dragon frontiers/i, /ex deoxys/i, /ex emerald/i, /heartgold/i, /stormfront/i, /diamond & pearl/i],
  'BW & XY Era': [/xy.*evolutions/i, /xy.*phantom forces/i, /xy.*flashfire/i, /generations/i, /plasma/i],
  'Sun & Moon': [/team up/i, /cosmic eclipse/i, /hidden fates/i, /unified minds/i, /burning shadows/i],
  'Sword & Shield': [/evolving skies/i, /crown zenith/i, /silver tempest/i, /lost origin/i, /celebrations/i],
  'Scarlet & Violet': [/151/i, /prismatic evolutions/i, /surging sparks/i, /twilight masquerade/i, /paldean fates/i],
};

const SEALED_INCLUDE_RE =
  /(booster box|elite trainer box|booster bundle|booster pack|ultra-premium|ultra premium|collection|tin|build & battle|blister|collector chest|poster collection|binder collection|tech sticker)/i;
const ACCESSORY_EXCLUDE_RE =
  /(sleeve|playmat|deck box|portfolio|divider|coin|dice|code card|empty|bulk|lot of|case of|display case)/i;

/**
 * Classifies any Pokémon TCG set into its era using set name patterns
 * and release year fallback.
 */
export function inferPokemonEra(setName: string, publishedOn?: string): PokemonEra {
  const n = setName.trim();

  if (
    /^sv\d*[:\s-]/i.test(n) ||
    /scarlet\s*&\s*violet|151|paldea|obsidian flames|paradox rift|temporal forces|twilight masquerade|shrouded fable|stellar crown|surging sparks|prismatic evolutions|journey together|destined rivals/i.test(n)
  ) {
    return 'Scarlet & Violet';
  }
  if (
    /^swsh\d*[:\s-]/i.test(n) ||
    /sword\s*&\s*shield|evolving skies|crown zenith|silver tempest|lost origin|fusion strike|brilliant stars|astral radiance|chilling reign|vivid voltage|shining fates|celebrations|champion'?s path|darkness ablaze|rebel clash/i.test(n)
  ) {
    return 'Sword & Shield';
  }
  if (
    /^sm\d*[:\s-]/i.test(n) ||
    /sun\s*&\s*moon|team up|cosmic eclipse|hidden fates|unified minds|unbroken bonds|burning shadows|shining legends|celestial storm|dragon majesty|guardians rising|ultra prism|forbidden light|crimson invasion/i.test(n)
  ) {
    return 'Sun & Moon';
  }
  if (
    /^(xy|bw)\d*[:\s-]/i.test(n) ||
    /black\s*&\s*white|generations|evolutions|flashfire|phantom forces|furious fists|roaring skies|ancient origins|breakthrough|breakpoint|fates collide|steam siege|plasma|noble victories|dark explorers|dragons exalted|legendary treasures/i.test(n)
  ) {
    return 'BW & XY Era';
  }
  if (
    /^(ex|dp|pl|hgss)\b/i.test(n) ||
    /diamond\s*&\s*pearl|platinum|heartgold|soulsilver|call of legends|supreme victors|rising rivals|arceus|stormfront|majestic dawn|mysterious treasures|secret wonders|great encounters|ruby\s*&\s*sapphire|sandstorm|dragon|firered|leafgreen|deoxys|emerald|unseen forces|delta species|legend maker|holon phantoms|crystal guardians|power keepers|undaunted|unleashed|triumphant/i.test(n)
  ) {
    return 'EX & DP Era';
  }
  if (
    /base set|jungle|fossil|team rocket|gym heroes|gym challenge|neo\s|legendary collection|expedition|aquapolis|skyridge|southern islands|wizards/i.test(n)
  ) {
    return 'Classic WotC';
  }

  // Fallback to release date year when available
  if (publishedOn) {
    const year = Number.parseInt(publishedOn.slice(0, 4), 10);
    if (Number.isFinite(year)) {
      if (year >= 2023) return 'Scarlet & Violet';
      if (year >= 2020) return 'Sword & Shield';
      if (year >= 2017) return 'Sun & Moon';
      if (year >= 2011) return 'BW & XY Era';
      if (year >= 2003) return 'EX & DP Era';
      return 'Classic WotC';
    }
  }

  return 'Scarlet & Violet';
}

/**
 * Curated fallback pool spanning all 6 Pokémon TCG eras (both raw chase cards
 * & sealed products) so every round of a 5-round match is a different era even offline.
 */
export const FALLBACK_CATALOG: readonly PokePriceCatalogItem[] = [
  // ---- Classic WotC (1999–2002) ----
  {
    productId: 42382,
    name: 'Charizard (Holo)',
    setName: 'Base Set',
    era: 'Classic WotC',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/42382_200w.jpg',
    subtitle: 'Holo Rare • #4/102',
    source: 'fallback',
    marketPrice: 360.0,
    lowPrice: 290.0,
    highPrice: 440.0,
    productUrl: 'https://www.tcgplayer.com/product/42382',
  },
  {
    productId: 86805,
    name: 'Lugia (Holo)',
    setName: 'Neo Genesis',
    era: 'Classic WotC',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/86805_200w.jpg',
    subtitle: 'Holo Rare • #9/111',
    source: 'fallback',
    marketPrice: 245.0,
    lowPrice: 195.0,
    highPrice: 310.0,
    productUrl: 'https://www.tcgplayer.com/product/86805',
  },
  {
    productId: 138130,
    name: 'Base Set Booster Pack (Unlimited)',
    setName: 'Base Set',
    era: 'Classic WotC',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/138130_200w.jpg',
    subtitle: 'Sealed Single Booster Pack',
    source: 'fallback',
    marketPrice: 395.0,
    lowPrice: 350.0,
    highPrice: 460.0,
    productUrl: 'https://www.tcgplayer.com/product/138130',
  },
  {
    productId: 138136,
    name: 'Team Rocket Booster Pack (Unlimited)',
    setName: 'Team Rocket',
    era: 'Classic WotC',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/138136_200w.jpg',
    subtitle: 'Sealed Single Booster Pack',
    source: 'fallback',
    marketPrice: 225.0,
    lowPrice: 195.0,
    highPrice: 265.0,
    productUrl: 'https://www.tcgplayer.com/product/138136',
  },

  // ---- EX & DP Era (2003–2010) ----
  {
    productId: 88642,
    name: 'Rayquaza ex',
    setName: 'EX Deoxys',
    era: 'EX & DP Era',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/88642_200w.jpg',
    subtitle: 'Ultra Rare • #102/107',
    source: 'fallback',
    marketPrice: 275.0,
    lowPrice: 225.0,
    highPrice: 340.0,
    productUrl: 'https://www.tcgplayer.com/product/88642',
  },
  {
    productId: 85686,
    name: 'Gengar LV.X',
    setName: 'Platinum: Arceus',
    era: 'EX & DP Era',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/85686_200w.jpg',
    subtitle: 'Ultra Rare • #97/99',
    source: 'fallback',
    marketPrice: 145.0,
    lowPrice: 118.0,
    highPrice: 180.0,
    productUrl: 'https://www.tcgplayer.com/product/85686',
  },
  {
    productId: 138148,
    name: 'Diamond & Pearl Base Booster Pack',
    setName: 'Diamond & Pearl',
    era: 'EX & DP Era',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/138148_200w.jpg',
    subtitle: 'Sealed Single Booster Pack',
    source: 'fallback',
    marketPrice: 120.0,
    lowPrice: 100.0,
    highPrice: 145.0,
    productUrl: 'https://www.tcgplayer.com/product/138148',
  },
  {
    productId: 138155,
    name: 'HeartGold & SoulSilver Booster Pack',
    setName: 'HeartGold & SoulSilver',
    era: 'EX & DP Era',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/138155_200w.jpg',
    subtitle: 'Sealed Single Booster Pack',
    source: 'fallback',
    marketPrice: 165.0,
    lowPrice: 140.0,
    highPrice: 195.0,
    productUrl: 'https://www.tcgplayer.com/product/138155',
  },

  // ---- BW & XY Era (2011–2016) ----
  {
    productId: 94181,
    name: 'Gengar EX (Full Art)',
    setName: 'XY: Phantom Forces',
    era: 'BW & XY Era',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/94181_200w.jpg',
    subtitle: 'Ultra Rare • #114/119',
    source: 'fallback',
    marketPrice: 168.0,
    lowPrice: 140.0,
    highPrice: 205.0,
    productUrl: 'https://www.tcgplayer.com/product/94181',
  },
  {
    productId: 124024,
    name: 'M Charizard EX (Full Art)',
    setName: 'XY: Evolutions',
    era: 'BW & XY Era',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/124024_200w.jpg',
    subtitle: 'Ultra Rare • #101/108',
    source: 'fallback',
    marketPrice: 74.0,
    lowPrice: 62.0,
    highPrice: 90.0,
    productUrl: 'https://www.tcgplayer.com/product/124024',
  },
  {
    productId: 123438,
    name: 'XY Evolutions Booster Box',
    setName: 'XY: Evolutions',
    era: 'BW & XY Era',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/123438_200w.jpg',
    subtitle: 'Sealed Booster Box (36 Packs)',
    source: 'fallback',
    marketPrice: 920.0,
    lowPrice: 840.0,
    highPrice: 1050.0,
    productUrl: 'https://www.tcgplayer.com/product/123438',
  },
  {
    productId: 123442,
    name: 'XY Evolutions Booster Pack',
    setName: 'XY: Evolutions',
    era: 'BW & XY Era',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/123442_200w.jpg',
    subtitle: 'Sealed Single Booster Pack',
    source: 'fallback',
    marketPrice: 29.0,
    lowPrice: 25.0,
    highPrice: 35.0,
    productUrl: 'https://www.tcgplayer.com/product/123442',
  },

  // ---- Sun & Moon (2017–2019) ----
  {
    productId: 183847,
    name: 'Latias & Latios GX (Alternate Full Art)',
    setName: 'SM: Team Up',
    era: 'Sun & Moon',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/183847_200w.jpg',
    subtitle: 'Ultra Rare • #170/181',
    source: 'fallback',
    marketPrice: 1120.0,
    lowPrice: 980.0,
    highPrice: 1300.0,
    productUrl: 'https://www.tcgplayer.com/product/183847',
  },
  {
    productId: 197848,
    name: 'Charizard GX (Shiny Full Art)',
    setName: 'Hidden Fates: Shiny Vault',
    era: 'Sun & Moon',
    kind: 'raw',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/197848_200w.jpg',
    subtitle: 'Shiny Holo Rare • #SV49/SV94',
    source: 'fallback',
    marketPrice: 430.0,
    lowPrice: 385.0,
    highPrice: 495.0,
    productUrl: 'https://www.tcgplayer.com/product/197848',
  },
  {
    productId: 196600,
    name: 'Hidden Fates Elite Trainer Box',
    setName: 'Hidden Fates',
    era: 'Sun & Moon',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/196600_200w.jpg',
    subtitle: 'Sealed Elite Trainer Box',
    source: 'fallback',
    marketPrice: 215.0,
    lowPrice: 190.0,
    highPrice: 250.0,
    productUrl: 'https://www.tcgplayer.com/product/196600',
  },
  {
    productId: 199253,
    name: 'Cosmic Eclipse Booster Pack',
    setName: 'SM: Cosmic Eclipse',
    era: 'Sun & Moon',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/199253_200w.jpg',
    subtitle: 'Sealed Single Booster Pack',
    source: 'fallback',
    marketPrice: 24.5,
    lowPrice: 21.0,
    highPrice: 30.0,
    productUrl: 'https://www.tcgplayer.com/product/199253',
  },

  // ---- Sword & Shield (2020–2022) ----
  {
    productId: 246723,
    name: 'Umbreon VMAX (Alternate Art Secret)',
    setName: 'SWSH07: Evolving Skies',
    era: 'Sword & Shield',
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
    era: 'Sword & Shield',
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
    productId: 242436,
    name: 'Evolving Skies Booster Box',
    setName: 'SWSH07: Evolving Skies',
    era: 'Sword & Shield',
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
    productId: 453462,
    name: 'Crown Zenith Elite Trainer Box',
    setName: 'Crown Zenith',
    era: 'Sword & Shield',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/453462_200w.jpg',
    subtitle: 'Sealed Elite Trainer Box',
    source: 'fallback',
    marketPrice: 88.0,
    lowPrice: 78.0,
    highPrice: 105.0,
    productUrl: 'https://www.tcgplayer.com/product/453462',
  },

  // ---- Scarlet & Violet (2023–Present) ----
  {
    productId: 517045,
    name: 'Charizard ex',
    setName: 'Scarlet & Violet: 151',
    era: 'Scarlet & Violet',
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
    productId: 589997,
    name: 'Pikachu ex',
    setName: 'SV08: Surging Sparks',
    era: 'Scarlet & Violet',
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
    productId: 502556,
    name: '151 Elite Trainer Box',
    setName: 'Scarlet & Violet: 151',
    era: 'Scarlet & Violet',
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
    productId: 565606,
    name: 'Surging Sparks Booster Box',
    setName: 'SV08: Surging Sparks',
    era: 'Scarlet & Violet',
    kind: 'sealed',
    imageUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/565606_200w.jpg',
    subtitle: 'Sealed Booster Box (36 Packs)',
    source: 'fallback',
    marketPrice: 215.0,
    lowPrice: 195.0,
    highPrice: 245.0,
    productUrl: 'https://www.tcgplayer.com/product/565606',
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
 * clean raw card & sealed product catalog items tagged with their era.
 */
export function parseTcgCsvGroupProducts(
  groupName: string,
  products: readonly TcgCsvProduct[],
  prices: readonly TcgCsvPrice[],
  publishedOn?: string
): PokePriceCatalogItem[] {
  const era = inferPokemonEra(groupName, publishedOn);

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
      era,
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
  private usdToCad = DEFAULT_USD_TO_CAD;
  private lastLoadedAt = 0;
  private inflight: Promise<void> | null = null;
  private lastError: string | null = null;
  private readonly fetchImpl: typeof fetch;

  constructor(fetchImpl: typeof fetch = fetch) {
    this.fetchImpl = fetchImpl;
  }

  getUsdToCadRate(): number {
    return this.usdToCad;
  }

  private async refreshExchangeRate(): Promise<void> {
    try {
      const fx = await this.fetchJson<{ rates?: { CAD?: number } }>(FX_API_URL);
      const rate = fx.rates?.CAD;
      if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0.5 && rate < 3) {
        this.usdToCad = Math.round(rate * 1000) / 1000;
      }
    } catch {
      // Keep current/default USD->CAD rate if FX endpoint is unreachable
    }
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
    await this.refreshExchangeRate();

    const groupsRes = await this.fetchJson<{ results?: TcgCsvGroup[] }>(
      `${TCGCSV_BASE}/groups`
    );
    const allGroups = groupsRes.results ?? [];
    if (allGroups.length === 0) return;

    // Pick up to 4 varied sets from EACH of the 6 Pokémon TCG eras (rotating randomly across refreshes!)
    const shuffleGroups = <T,>(arr: T[]): T[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const chosen: TcgCsvGroup[] = [];
    const seenIds = new Set<number>();
    const SETS_PER_ERA = 4;

    for (const era of POKEMON_ERAS) {
      const patterns = shuffleGroups([...FEATURED_SETS_BY_ERA[era]]);
      let addedForEra = 0;

      for (const pattern of patterns) {
        const match = allGroups.find(
          (g) => !seenIds.has(g.groupId) && pattern.test(g.name)
        );
        if (match) {
          chosen.push(match);
          seenIds.add(match.groupId);
          addedForEra++;
          if (addedForEra >= SETS_PER_ERA) break;
        }
      }

      // Fill remaining era slots with randomized matching sets from the full TCGCSV catalog
      if (addedForEra < SETS_PER_ERA) {
        const eraCandidates = shuffleGroups(
          allGroups.filter(
            (g) => !seenIds.has(g.groupId) && inferPokemonEra(g.name, g.publishedOn) === era
          )
        );
        for (const g of eraCandidates) {
          chosen.push(g);
          seenIds.add(g.groupId);
          addedForEra++;
          if (addedForEra >= SETS_PER_ERA) break;
        }
      }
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
          pricesRes.results ?? [],
          group.publishedOn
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
   * Picks `count` items where EVERY round comes from a distinct Pokémon TCG era,
   * weighted heavily toward raw cards with at most `maxSealed` (default 1) sealed item.
   */
  pickMatchItems(
    count: number,
    rng: () => number = Math.random,
    maxSealed = 1
  ): {
    items: PokePriceCatalogItem[];
    source: 'tcgcsv' | 'fallback';
    currency: 'CAD';
    fxRate: number;
  } {
    const { items, source } = this.getActiveCatalog();

    // Group active items by era, supplementing missing eras from FALLBACK_CATALOG if needed
    const byEra = new Map<string, PokePriceCatalogItem[]>();
    for (const item of items) {
      const bucket = byEra.get(item.era) ?? [];
      bucket.push(item);
      byEra.set(item.era, bucket);
    }

    if (byEra.size < count) {
      for (const fb of FALLBACK_CATALOG) {
        if (!byEra.has(fb.era)) {
          byEra.set(fb.era, [fb]);
        } else if (source === 'fallback') {
          // already present
        } else {
          // only supplement eras that were completely missing from live fetch
          const existing = byEra.get(fb.era)!;
          if (existing.every((e) => e.source === 'fallback')) {
            existing.push(fb);
          }
        }
      }
    }

    const shuffle = <T,>(arr: T[]): T[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    // Shuffle distinct eras so each round gets a different era!
    const distinctEras = shuffle(Array.from(byEra.keys()));
    const picked: PokePriceCatalogItem[] = [];
    const usedIds = new Set<number>();

    // Weight heavily toward raw cards: at most 1 sealed item per match by default (0 or 1)
    const sealedCap = Math.max(0, Math.min(maxSealed, count));
    const roll = rng();
    const desiredSealed = Math.min(
      sealedCap,
      roll < 0.2 ? 0 : 1
    );

    const slotIndices = shuffle(Array.from({ length: count }, (_, idx) => idx));
    const sealedSlots = new Set<number>(slotIndices.slice(0, desiredSealed));
    let sealedCount = 0;

    for (let i = 0; i < count; i++) {
      const era = distinctEras[i % distinctEras.length];
      const pool = (byEra.get(era) ?? []).filter((item) => !usedIds.has(item.productId));
      if (pool.length === 0) continue;

      const wantSealed = sealedSlots.has(i) && sealedCount < sealedCap;
      const preferredKind: PokePriceItemKind = wantSealed ? 'sealed' : 'raw';
      const kindPool = pool.filter((item) => item.kind === preferredKind);
      const candidates = kindPool.length > 0 ? kindPool : pool;

      const chosen = candidates[Math.floor(rng() * candidates.length)];
      if (chosen.kind === 'sealed') sealedCount++;
      picked.push(convertItemToCad(chosen, this.usdToCad));
      usedIds.add(chosen.productId);
    }

    return {
      items: picked,
      source,
      currency: 'CAD',
      fxRate: this.usdToCad,
    };
  }

  /**
   * Single-item lookup helper by name/set/era query (supports optional raw/sealed filter).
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
      const haystack = `${item.name} ${item.setName} ${item.era} ${item.subtitle}`.toLowerCase();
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

    return bestScore > 0 && best ? convertItemToCad(best, this.usdToCad) : null;
  }

  getStatus(): {
    source: 'tcgcsv' | 'fallback';
    currency: 'CAD';
    fxRate: number;
    liveCount: number;
    fallbackCount: number;
    lastLoadedAt: number;
    lastError: string | null;
  } {
    return {
      source: this.liveItems.length >= 10 ? 'tcgcsv' : 'fallback',
      currency: 'CAD',
      fxRate: this.usdToCad,
      liveCount: this.liveItems.length,
      fallbackCount: FALLBACK_CATALOG.length,
      lastLoadedAt: this.lastLoadedAt,
      lastError: this.lastError,
    };
  }
}

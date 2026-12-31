import type {
  RealPricePoint,
  RealPriceSnapshotFile,
  RealPriceSource,
  RealShoePriceRecord,
} from '@/lib/price-history';
import type { RunningShoe, ShoeAvailability } from '@/lib/types';

export type QueueFilterKey =
  | 'priority_shopee'
  | 'tier3_untracked'
  | 'tracked_real'
  | 'all_active';

export interface AdminPriceDraft {
  slug: string;
  date: string;
  priceIdr: number;
  regularPriceIdr?: number;
  source: RealPriceSource;
  inStock: boolean;
  shopeeUrl?: string;
  availability?: ShoeAvailability;
  replacedBySlug?: string;
  note?: string;
  updatedAtIso: string;
}

const SOURCE_PRIORITY: Record<RealPriceSource, number> = {
  official_web: 1,
  shopee_manual: 2,
  shopee_api: 3,
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SHOPEE_URL_RE = /https:\/\/(?:s\.)?shopee\.co\.id\/[^\s<>"')]+/i;
const IDR_PRICE_RE = /rp\s*\.?\s*(\d{1,3}(?:[.,]\d{3})+|\d{6,7})\b/i;

export function getJakartaTodayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function normalizeTokens(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((tok) => tok.length >= 1);
}

export function parseSharedShopeeInput(
  params: { title?: string | null; text?: string | null; url?: string | null },
  shoes: RunningShoe[]
): {
  shopeeUrl?: string;
  priceHintIdr?: number;
  matchedSlug?: string;
  rawTitle?: string;
} {
  const title = (params.title ?? '').trim();
  const text = (params.text ?? '').trim();
  const url = (params.url ?? '').trim();
  const combined = [title, text, url].filter(Boolean).join(' ');
  if (!combined) return {};

  // Extract Shopee URL from url param first, then fallback to text/title
  let shopeeUrl: string | undefined;
  const directMatch = SHOPEE_URL_RE.exec(url) || SHOPEE_URL_RE.exec(combined);
  if (directMatch) {
    shopeeUrl = directMatch[0].replace(/[.,;:!?]+$/, '');
  }

  // Extract realistic running-shoe IDR price hint
  let priceHintIdr: number | undefined;
  const priceMatch = IDR_PRICE_RE.exec(combined);
  if (priceMatch) {
    const digits = priceMatch[1].replace(/[.,]/g, '');
    const parsed = Number(digits);
    if (Number.isInteger(parsed) && parsed >= 100_000 && parsed <= 6_000_000) {
      priceHintIdr = parsed;
    }
  }

  // Match best shoe by brand + model token overlap
  const cleanSearch = combined
    .replace(SHOPEE_URL_RE, ' ')
    .replace(IDR_PRICE_RE, ' ')
    .toLowerCase();
  const searchNorm = ` ${normalizeTokens(cleanSearch).join(' ')} `;

  let bestSlug: string | undefined;
  let bestScore = 0;

  for (const shoe of shoes) {
    const brandTokens = normalizeTokens(shoe.brand);
    const nameTokens = normalizeTokens(shoe.name);
    if (nameTokens.length === 0) continue;

    let nameHits = 0;
    for (const tok of nameTokens) {
      if (searchNorm.includes(` ${tok} `)) {
        nameHits += 1;
      } else if (tok.endsWith('.0') && searchNorm.includes(` ${tok.slice(0, -2)} `)) {
        nameHits += 1;
      }
    }
    const nameCoverage = nameHits / nameTokens.length;
    if (nameCoverage < 0.75) continue;

    let brandHits = 0;
    for (const bt of brandTokens) {
      if (searchNorm.includes(` ${bt} `)) brandHits += 1;
    }
    const brandBonus = brandHits > 0 ? 1.5 : 0;
    // Slight preference for exact longer model names (e.g. Hyperblast 2.1 vs Hyperblast 2.0)
    const score = nameCoverage * 10 + nameHits * 1.2 + brandBonus + (shoe.availability === 'discontinued' ? -0.5 : 0);

    if (score > bestScore && (nameCoverage === 1 || (nameCoverage >= 0.75 && brandHits > 0))) {
      bestScore = score;
      bestSlug = shoe.slug;
    }
  }

  const rawTitle = title || text.replace(SHOPEE_URL_RE, '').trim().slice(0, 80) || undefined;

  return {
    ...(shopeeUrl ? { shopeeUrl } : {}),
    ...(priceHintIdr ? { priceHintIdr } : {}),
    ...(bestSlug ? { matchedSlug: bestSlug } : {}),
    ...(rawTitle ? { rawTitle } : {}),
  };
}

export function getPriorityQueueShoes(
  shoes: RunningShoe[],
  snapshotsBySlug: Record<string, RealShoePriceRecord>,
  filter: QueueFilterKey
): RunningShoe[] {
  const active = shoes.filter((s) => s.availability !== 'discontinued');

  if (filter === 'priority_shopee') {
    return active
      .filter((shoe) => {
        const hasDirectShopee = Boolean(shoe.buyLinks?.shopeeUrl);
        const hasShopeeSnapshot = Boolean(
          snapshotsBySlug[shoe.slug]?.history?.some(
            (pt) => pt.source === 'shopee_manual' || pt.source === 'shopee_api'
          )
        );
        return !hasDirectShopee || !hasShopeeSnapshot;
      })
      .sort((a, b) => b.popularityScore - a.popularityScore);
  }

  if (filter === 'tier3_untracked') {
    return active
      .filter((shoe) => !snapshotsBySlug[shoe.slug])
      .sort((a, b) => b.popularityScore - a.popularityScore);
  }

  if (filter === 'tracked_real') {
    return active
      .filter((shoe) => Boolean(snapshotsBySlug[shoe.slug]))
      .sort((a, b) => {
        const dateA = snapshotsBySlug[a.slug]?.latest.date ?? '';
        const dateB = snapshotsBySlug[b.slug]?.latest.date ?? '';
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        return b.popularityScore - a.popularityScore;
      });
  }

  return [...active].sort((a, b) => b.popularityScore - a.popularityScore);
}

function pickLatestPoint(history: RealPricePoint[]): RealPricePoint {
  const sorted = [...history].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return (SOURCE_PRIORITY[a.source] ?? 0) - (SOURCE_PRIORITY[b.source] ?? 0);
  });
  return sorted[sorted.length - 1];
}

export function mergeAdminDrafts(
  shoes: RunningShoe[],
  snapshotsFile: RealPriceSnapshotFile,
  drafts: AdminPriceDraft[]
): {
  nextShoes: RunningShoe[];
  nextSnapshots: RealPriceSnapshotFile;
  appliedCount: number;
} {
  const nextShoes: RunningShoe[] = shoes.map((s) => ({
    ...s,
    buyLinks: { ...s.buyLinks },
  }));
  const shoeBySlug = new Map(nextShoes.map((s) => [s.slug, s]));

  const nextBySlug: Record<string, RealShoePriceRecord> = {};
  for (const [slug, rec] of Object.entries(snapshotsFile.bySlug ?? {})) {
    nextBySlug[slug] = {
      latest: { ...rec.latest },
      history: (rec.history ?? []).map((pt) => ({ ...pt })),
    };
  }

  let appliedCount = 0;

  for (const draft of drafts) {
    const shoe = shoeBySlug.get(draft.slug);
    if (!shoe) continue;
    if (!ISO_DATE_RE.test(draft.date)) continue;
    const priceIdr = Math.round(draft.priceIdr);
    if (!Number.isInteger(priceIdr) || priceIdr <= 0) continue;

    const regularPrice =
      draft.regularPriceIdr && Math.round(draft.regularPriceIdr) > priceIdr
        ? Math.round(draft.regularPriceIdr)
        : undefined;
    const shopeeUrl =
      draft.shopeeUrl && draft.shopeeUrl.startsWith('https://')
        ? draft.shopeeUrl.trim()
        : undefined;
    const note = draft.note?.trim() || undefined;

    const point: RealPricePoint = {
      date: draft.date,
      priceIdr,
      ...(regularPrice ? { regularPriceIdr: regularPrice } : {}),
      source: draft.source,
      inStock: Boolean(draft.inStock),
      ...(shopeeUrl ? { productUrl: shopeeUrl } : {}),
      ...(draft.source === 'shopee_manual'
        ? { storeName: 'Shopee Official (Manual)' }
        : draft.source === 'shopee_api'
        ? { storeName: 'Shopee Official API' }
        : {}),
      ...(note ? { note } : {}),
    };

    const existing = nextBySlug[shoe.slug];
    const filteredHistory = (existing?.history ?? []).filter(
      (pt) => !(pt.date === point.date && pt.source === point.source)
    );
    filteredHistory.push(point);
    filteredHistory.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (SOURCE_PRIORITY[a.source] ?? 0) - (SOURCE_PRIORITY[b.source] ?? 0);
    });

    const latest = pickLatestPoint(filteredHistory);
    nextBySlug[shoe.slug] = { latest, history: filteredHistory };

    // Update shoe metadata safely while preserving schema invariants
    if (!shoe.priceUpdatedAt || draft.date >= shoe.priceUpdatedAt) {
      shoe.priceUpdatedAt = draft.date;
      shoe.priceSource = draft.source;
    }

    if (shopeeUrl) {
      shoe.buyLinks.shopeeUrl = shopeeUrl;
    }

    if (draft.availability) {
      shoe.availability = draft.availability;
      if (draft.availability === 'available') {
        delete shoe.replacedBySlug;
      }
    }

    if (
      draft.replacedBySlug &&
      draft.replacedBySlug !== shoe.slug &&
      shoeBySlug.has(draft.replacedBySlug) &&
      draft.availability !== 'available'
    ) {
      shoe.replacedBySlug = draft.replacedBySlug;
    }

    if (draft.inStock) {
      if (shoe.priceMinIdr !== undefined && priceIdr < shoe.priceMinIdr) {
        shoe.priceMinIdr = Math.min(priceIdr, shoe.priceIdr);
      }
      const upperCandidate = regularPrice ?? priceIdr;
      if (shoe.priceMaxIdr !== undefined && upperCandidate > shoe.priceMaxIdr) {
        shoe.priceMaxIdr = Math.max(upperCandidate, shoe.priceIdr);
      }
      // Guarantee invariant priceMinIdr <= shoe.priceIdr <= priceMaxIdr
      if (shoe.priceMinIdr !== undefined && shoe.priceIdr < shoe.priceMinIdr) {
        shoe.priceMinIdr = shoe.priceIdr;
      }
      if (shoe.priceMaxIdr !== undefined && shoe.priceIdr > shoe.priceMaxIdr) {
        shoe.priceMaxIdr = shoe.priceIdr;
      }
    }

    appliedCount += 1;
  }

  return {
    nextShoes,
    nextSnapshots: {
      schemaVersion: snapshotsFile.schemaVersion || 1,
      lastRunAt: new Date().toISOString(),
      bySlug: nextBySlug,
    },
    appliedCount,
  };
}

function escapeCsvCell(value: string | number | boolean | undefined): string {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function draftsToCsv(drafts: AdminPriceDraft[]): string {
  const header =
    'slug,date,priceIdr,regularPriceIdr,source,inStock,shopeeUrl,availability,replacedBySlug,note';
  const rows = drafts.map((d) =>
    [
      d.slug,
      d.date,
      d.priceIdr,
      d.regularPriceIdr ?? '',
      d.source,
      d.inStock ? 'true' : 'false',
      d.shopeeUrl ?? '',
      d.availability ?? '',
      d.replacedBySlug ?? '',
      d.note ?? '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

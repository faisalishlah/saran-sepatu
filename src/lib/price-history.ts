import { formatIdrShort, getEstimatedPriceRange } from '@/lib/format';
import type { RunningShoe } from '@/lib/types';

export const PRICE_HISTORY_ANCHOR_DATE = '2026-12-28';
export const PRICE_HISTORY_ENABLED: boolean = false;

const ANCHOR_UTC_MS = Date.UTC(2026, 11, 28);
const DAY_MS = 86_400_000;
const ID_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export type PriceRangeWindow = '30d' | '90d' | '180d';
export type BuyVerdictKind = 'great_deal' | 'fair_price' | 'wait_promo';

export interface PriceSnapshot {
  date: string;
  label: string;
  fullDateLabel: string;
  priceIdr: number;
  event?: string;
  isFlashDip?: boolean;
}

export interface PriceHistoryAnalysis {
  window: PriceRangeWindow;
  points: PriceSnapshot[];
  currentPrice: number;
  lowestPrice: number;
  lowestDateLabel: string;
  lowestIndex: number;
  highestPrice: number;
  highestDateLabel: string;
  highestIndex: number;
  averagePrice: number;
  deltaFromAvgPct: number;
  deltaFromLowPct: number;
  percentilePosition: number;
  verdict: BuyVerdictKind;
  verdictLabel: string;
  verdictShort: string;
  isSimulated: true;
  sourceLabel: string;
}

export interface TargetPriceEvaluation {
  targetPrice: number;
  alreadyReached: boolean;
  historicalHits: number;
  lastHitDateLabel: string | null;
  status: 'reached' | 'realistic' | 'aggressive';
  statusText: string;
}

export const WINDOW_DAYS: Record<PriceRangeWindow, number> = {
  '30d': 30,
  '90d': 90,
  '180d': 180,
};

export const WINDOW_SHORT_LABELS: Record<PriceRangeWindow, string> = {
  '30d': '30H',
  '90d': '90H',
  '180d': '6B',
};

function hashSlugFnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getPriceRoundStep(shoe: Pick<RunningShoe, 'priceIdr'>): number {
  return shoe.priceIdr < 1_000_000 ? 5_000 : 10_000;
}

function roundToStep(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatUtcDateParts(utcMs: number): {
  iso: string;
  label: string;
  fullDateLabel: string;
  month: number;
  day: number;
  year: number;
} {
  const date = new Date(utcMs);
  const year = date.getUTCFullYear();
  const monthIdx = date.getUTCMonth();
  const month = monthIdx + 1;
  const day = date.getUTCDate();
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const monthName = ID_MONTHS[monthIdx];
  return {
    iso,
    label: `${day} ${monthName}`,
    fullDateLabel: `${day} ${monthName} ${year}`,
    month,
    day,
    year,
  };
}

/**
 * Generates deterministic daily price snapshots ending at PRICE_HISTORY_ANCHOR_DATE.
 * Output mirrors the contract expected from future Shopee Affiliate API daily snapshots.
 */
export function generateSimulatedPriceHistory(
  shoe: RunningShoe,
  totalDays = 180
): PriceSnapshot[] {
  const seed = hashSlugFnv1a(shoe.slug);
  const rng = createMulberry32(seed);
  const { min, max } = getEstimatedPriceRange(shoe);
  const rangeSpan = Math.max(50_000, max - min);
  const step = getPriceRoundStep(shoe);

  const endingBucket = seed % 10;
  let endingRatio: number;
  if (endingBucket <= 3) {
    // 40%: year-end promo dip (great_deal)
    endingRatio = 0.04 + rng() * 0.18;
  } else if (endingBucket <= 7) {
    // 40%: normal steady range (fair_price)
    endingRatio = 0.42 + rng() * 0.22;
  } else {
    // 20%: full retail rebound (wait_promo)
    endingRatio = 0.78 + rng() * 0.18;
  }

  let plateauRatio = 0.64 + rng() * 0.26;
  let plateauDaysLeft = 14 + Math.floor(rng() * 13);

  const points: PriceSnapshot[] = [];

  for (let i = 0; i < totalDays; i += 1) {
    const offsetDays = totalDays - 1 - i;
    const utcMs = ANCHOR_UTC_MS - offsetDays * DAY_MS;
    const parts = formatUtcDateParts(utcMs);

    if (plateauDaysLeft <= 0) {
      plateauRatio = 0.64 + rng() * 0.26;
      plateauDaysLeft = 14 + Math.floor(rng() * 13);
    } else {
      plateauDaysLeft -= 1;
    }

    let ratio = plateauRatio + (rng() - 0.5) * 0.04;
    let event: string | undefined;
    let isFlashDip: boolean | undefined;

    const isDecEndWindow = parts.month === 12 && parts.day >= 25 && parts.day <= 28;

    // Campaign & twin-date marketplace dips
    if (parts.month === 12 && parts.day >= 11 && parts.day <= 13) {
      const dipStrength = parts.day === 12 ? 0.0 + rng() * 0.07 : 0.16 + rng() * 0.14;
      ratio = Math.min(ratio, dipStrength);
      if (parts.day === 12) {
        event = 'Harbolnas 12.12';
        isFlashDip = true;
      } else {
        event = 'Harbolnas 12.12';
      }
    } else if (parts.month === 11 && parts.day >= 10 && parts.day <= 12) {
      const dipStrength = parts.day === 11 ? 0.03 + rng() * 0.1 : 0.2 + rng() * 0.16;
      ratio = Math.min(ratio, dipStrength);
      if (parts.day === 11) {
        event = 'Promo 11.11';
        isFlashDip = true;
      } else {
        event = 'Promo 11.11';
      }
    } else if (
      (parts.month === 10 && (parts.day === 10 || parts.day === 11)) ||
      (parts.month === 9 && (parts.day === 9 || parts.day === 10)) ||
      (parts.month === 8 && (parts.day === 8 || parts.day === 9)) ||
      (parts.month === 7 && (parts.day === 7 || parts.day === 8))
    ) {
      const isExactTwin = parts.day === parts.month;
      const dipStrength = isExactTwin ? 0.14 + rng() * 0.18 : 0.34 + rng() * 0.18;
      ratio = Math.min(ratio, dipStrength);
      event = `Promo ${parts.month}.${parts.month}`;
      if (isExactTwin) {
        isFlashDip = true;
      }
    } else if (!isDecEndWindow && (parts.day === 25 || parts.day === 26)) {
      const dipStrength = parts.day === 25 ? 0.28 + rng() * 0.2 : 0.42 + rng() * 0.16;
      ratio = Math.min(ratio, dipStrength);
      if (parts.day === 25) {
        event = 'Payday Sale';
        isFlashDip = true;
      } else {
        event = 'Payday Sale';
      }
    } else if (isDecEndWindow) {
      // Smooth approach into the shoe's ending profile bucket
      if (parts.day === 25) {
        ratio = endingRatio * 0.7 + plateauRatio * 0.3;
      } else {
        ratio = endingRatio + (rng() - 0.5) * (parts.day === 28 ? 0.0 : 0.03);
      }
      if (parts.day === 28 && endingBucket <= 3) {
        event = 'Promo Akhir Tahun';
        isFlashDip = true;
      }
    }

    const rawPrice = min + rangeSpan * clamp(ratio, 0, 1);
    const priceIdr = clamp(roundToStep(rawPrice, step), min, max);

    points.push({
      date: parts.iso,
      label: parts.label,
      fullDateLabel: parts.fullDateLabel,
      priceIdr,
      ...(event ? { event } : {}),
      ...(isFlashDip ? { isFlashDip } : {}),
    });
  }

  return points;
}

export function analyzePriceHistory(
  allPoints: PriceSnapshot[],
  window: PriceRangeWindow,
  overrideLatestPrice?: number
): PriceHistoryAnalysis {
  const days = WINDOW_DAYS[window];
  const sliced = allPoints.slice(-days).map((point) => ({ ...point }));

  if (sliced.length === 0) {
    return {
      window,
      points: [],
      currentPrice: 0,
      lowestPrice: 0,
      lowestDateLabel: '-',
      lowestIndex: 0,
      highestPrice: 0,
      highestDateLabel: '-',
      highestIndex: 0,
      averagePrice: 0,
      deltaFromAvgPct: 0,
      deltaFromLowPct: 0,
      percentilePosition: 50,
      verdict: 'fair_price',
      verdictLabel: 'Harga Wajar',
      verdictShort: 'Data belum tersedia',
      isSimulated: true,
      sourceLabel: 'Simulasi · Shopee Official',
    };
  }

  if (overrideLatestPrice !== undefined) {
    const lastIdx = sliced.length - 1;
    sliced[lastIdx] = {
      ...sliced[lastIdx],
      priceIdr: Math.max(0, Math.round(overrideLatestPrice)),
      event: 'Simulasi Drop',
      isFlashDip: true,
    };
  }

  let lowestPrice = sliced[0].priceIdr;
  let lowestIndex = 0;
  let highestPrice = sliced[0].priceIdr;
  let highestIndex = 0;
  let sum = 0;

  for (let i = 0; i < sliced.length; i += 1) {
    const price = sliced[i].priceIdr;
    sum += price;
    if (price < lowestPrice) {
      lowestPrice = price;
      lowestIndex = i;
    }
    if (price > highestPrice) {
      highestPrice = price;
      highestIndex = i;
    }
  }

  const averagePrice = Math.round(sum / sliced.length);
  const currentPrice = sliced[sliced.length - 1].priceIdr;
  const span = highestPrice - lowestPrice;

  const deltaFromAvgPct =
    averagePrice > 0 ? Math.round(((currentPrice - averagePrice) / averagePrice) * 100) : 0;
  const deltaFromLowPct =
    lowestPrice > 0 ? Math.max(0, Math.round(((currentPrice - lowestPrice) / lowestPrice) * 100)) : 0;
  const percentilePosition =
    span > 0 ? Math.round(clamp(((currentPrice - lowestPrice) / span) * 100, 0, 100)) : 50;

  let verdict: BuyVerdictKind;
  let verdictLabel: string;
  let verdictShort: string;

  if (percentilePosition <= 30 || deltaFromAvgPct <= -6) {
    verdict = 'great_deal';
    verdictLabel = 'Harga Bagus';
    verdictShort =
      deltaFromAvgPct <= -1
        ? `${Math.abs(deltaFromAvgPct)}% di bawah rata-rata`
        : 'Dekat harga terendah';
  } else if (percentilePosition >= 72 || deltaFromAvgPct >= 5) {
    verdict = 'wait_promo';
    verdictLabel = 'Tunggu Promo';
    verdictShort =
      deltaFromAvgPct >= 1
        ? `${deltaFromAvgPct}% di atas rata-rata`
        : 'Dekat harga tertinggi';
  } else {
    verdict = 'fair_price';
    verdictLabel = 'Harga Wajar';
    verdictShort =
      deltaFromAvgPct === 0
        ? 'Sejalan rata-rata'
        : deltaFromAvgPct < 0
        ? `${Math.abs(deltaFromAvgPct)}% di bawah rata-rata`
        : `${deltaFromAvgPct}% di atas rata-rata`;
  }

  return {
    window,
    points: sliced,
    currentPrice,
    lowestPrice,
    lowestDateLabel: sliced[lowestIndex].label,
    lowestIndex,
    highestPrice,
    highestDateLabel: sliced[highestIndex].label,
    highestIndex,
    averagePrice,
    deltaFromAvgPct,
    deltaFromLowPct,
    percentilePosition,
    verdict,
    verdictLabel,
    verdictShort,
    isSimulated: true,
    sourceLabel: 'Simulasi · Shopee Official',
  };
}

export function getShoePriceHistory(
  shoe: RunningShoe,
  window: PriceRangeWindow = '90d',
  overrideLatestPrice?: number
): PriceHistoryAnalysis {
  const allPoints = generateSimulatedPriceHistory(shoe, 180);
  return analyzePriceHistory(allPoints, window, overrideLatestPrice);
}

export function getDefaultTargetPrice(
  shoe: RunningShoe,
  analysis: PriceHistoryAnalysis
): number {
  const step = getPriceRoundStep(shoe);
  const { min } = getEstimatedPriceRange(shoe);
  const sliderMin = Math.max(step, roundToStep(min * 0.9, step));
  const raw = analysis.lowestPrice + (analysis.averagePrice - analysis.lowestPrice) * 0.25;
  const rounded = roundToStep(raw, step);
  return clamp(rounded, sliderMin, Math.max(sliderMin, analysis.highestPrice));
}

export function evaluateTargetPrice(
  analysis: PriceHistoryAnalysis,
  targetPrice: number
): TargetPriceEvaluation {
  const windowLabel = WINDOW_SHORT_LABELS[analysis.window];
  const alreadyReached = analysis.currentPrice <= targetPrice;

  let historicalHits = 0;
  let lastHitDateLabel: string | null = null;
  for (const point of analysis.points) {
    if (point.priceIdr <= targetPrice) {
      historicalHits += 1;
      lastHitDateLabel = point.label;
    }
  }

  if (alreadyReached) {
    return {
      targetPrice,
      alreadyReached: true,
      historicalHits,
      lastHitDateLabel,
      status: 'reached',
      statusText: `Target tercapai · harga kini ${formatIdrShort(analysis.currentPrice)}`,
    };
  }

  if (historicalHits > 0) {
    return {
      targetPrice,
      alreadyReached: false,
      historicalHits,
      lastHitDateLabel,
      status: 'realistic',
      statusText: `Pernah tercapai ${historicalHits}x (${windowLabel}) · terakhir ${lastHitDateLabel}`,
    };
  }

  return {
    targetPrice,
    alreadyReached: false,
    historicalHits: 0,
    lastHitDateLabel: null,
    status: 'aggressive',
    statusText: `Di bawah rekor terendah ${windowLabel} (${formatIdrShort(analysis.lowestPrice)})`,
  };
}

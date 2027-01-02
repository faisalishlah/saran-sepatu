import type { MatchResult, RunningShoe } from '../types';

export type MapMode =
  | 'price-weight'
  | 'price-stack'
  | 'weight-stack'
  | 'price-score'
  | 'drop-stack';

export interface AxisTick {
  value: number;
  label: string;
  pct: number;
  hideOnMobile?: boolean;
}

export interface HighlightZoneConfig {
  label: string;
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
  tone: 'emerald' | 'blaze' | 'slate';
}

export interface MapModeConfig {
  id: MapMode;
  tier: 'primary' | 'advanced';
  label: string;
  shortLabel: string;
  description: string;
  axisHint: string;
  xAxisTitle: string;
  yTopLabel: string;
  yBottomLabel: string;
  xTicks: AxisTick[];
  yTicks: AxisTick[];
  usesPriceX: boolean;
  highlightZone: HighlightZoneConfig;
}

export type MapDisplayMode = 'hero' | 'sprite' | 'compact-dot' | 'filtered-out';

export interface MapNode {
  shoe: RunningShoe;
  isMatched: boolean;
  rank: number; // 0-based within matchResults, -1 if filtered out
  score: number;
  badges: MatchResult['badges'];
  reasons: string[];
  rawXPct: number;
  rawYPct: number;
  xPct: number;
  yPct: number;
  displayMode: MapDisplayMode;
  calloutSide: 'left' | 'right';
}

const PRICE_STOPS: Array<{ value: number; label: string; pct: number; hideOnMobile?: boolean }> = [
  { value: 250_000, label: '~250rb', pct: 6 },
  { value: 750_000, label: '~750rb', pct: 20 },
  { value: 1_500_000, label: '~1,5 jt', pct: 37, hideOnMobile: true },
  { value: 2_200_000, label: '~2,2 jt', pct: 53 },
  { value: 3_000_000, label: '~3 jt', pct: 68 },
  { value: 3_800_000, label: '~3,8 jt', pct: 81, hideOnMobile: true },
  { value: 4_500_000, label: '~4,5 jt', pct: 94 },
];

export const PRICE_TICKS: AxisTick[] = PRICE_STOPS;
export const LOCAL_VALUE_ZONE_MAX_PRICE = 1_050_000;

export interface PriceAxisDomain {
  ticks: AxisTick[];
  mapPriceToXPct: (priceIdr: number) => number;
  minPrice: number;
  maxPrice: number;
  isFocused: boolean;
}

function interpolatePriceStops(
  priceIdr: number,
  stops: Array<{ value: number; pct: number }>,
  extrapolateHigh = false
): number {
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (priceIdr <= first.value) return first.pct;
  if (priceIdr >= last.value) {
    if (!extrapolateHigh || stops.length < 2) return last.pct;
    const prev = stops[stops.length - 2];
    const slope = (last.pct - prev.pct) / (last.value - prev.value);
    return last.pct + (priceIdr - last.value) * slope;
  }

  for (let i = 0; i < stops.length - 1; i += 1) {
    const a = stops[i];
    const b = stops[i + 1];
    if (priceIdr >= a.value && priceIdr <= b.value) {
      const t = (priceIdr - a.value) / (b.value - a.value);
      return a.pct + t * (b.pct - a.pct);
    }
  }
  return 50;
}

export function priceToXPct(priceIdr: number): number {
  return interpolatePriceStops(priceIdr, PRICE_STOPS, false);
}

const FOCUSED_PRICE_STOPS_350K: AxisTick[] = [
  { value: 200_000, label: '~200rb', pct: 8 },
  { value: 300_000, label: '~300rb', pct: 44 },
  { value: 400_000, label: '~400rb', pct: 72 },
  { value: 500_000, label: '~500rb', pct: 92 },
];

const FOCUSED_PRICE_STOPS_550K: AxisTick[] = [
  { value: 250_000, label: '~250rb', pct: 8 },
  { value: 400_000, label: '~400rb', pct: 34 },
  { value: 550_000, label: '~550rb', pct: 60 },
  { value: 700_000, label: '~700rb', pct: 78, hideOnMobile: true },
  { value: 850_000, label: '~850rb', pct: 92 },
];

const FOCUSED_PRICE_STOPS_1200K: AxisTick[] = [
  { value: 250_000, label: '~250rb', pct: 8 },
  { value: 500_000, label: '~500rb', pct: 28 },
  { value: 750_000, label: '~750rb', pct: 48, hideOnMobile: true },
  { value: 1_000_000, label: '~1 jt', pct: 68 },
  { value: 1_250_000, label: '~1,25 jt', pct: 82, hideOnMobile: true },
  { value: 1_500_000, label: '~1,5 jt', pct: 93 },
];

const FOCUSED_PRICE_STOPS_2500K: AxisTick[] = [
  { value: 250_000, label: '~250rb', pct: 7 },
  { value: 750_000, label: '~750rb', pct: 26 },
  { value: 1_250_000, label: '~1,25 jt', pct: 46, hideOnMobile: true },
  { value: 1_800_000, label: '~1,8 jt', pct: 66 },
  { value: 2_200_000, label: '~2,2 jt', pct: 80, hideOnMobile: true },
  { value: 2_600_000, label: '~2,6 jt', pct: 93 },
];

export function getPriceAxisDomain(budgetMax?: number | null): PriceAxisDomain {
  if (budgetMax == null || budgetMax <= 0 || budgetMax >= 2_500_000) {
    return {
      ticks: PRICE_TICKS,
      mapPriceToXPct: priceToXPct,
      minPrice: PRICE_STOPS[0].value,
      maxPrice: PRICE_STOPS[PRICE_STOPS.length - 1].value,
      isFocused: false,
    };
  }

  const stops =
    budgetMax <= 350_000
      ? FOCUSED_PRICE_STOPS_350K
      : budgetMax <= 550_000
      ? FOCUSED_PRICE_STOPS_550K
      : budgetMax <= 1_200_000
      ? FOCUSED_PRICE_STOPS_1200K
      : FOCUSED_PRICE_STOPS_2500K;

  return {
    ticks: stops,
    mapPriceToXPct: (priceIdr: number) => interpolatePriceStops(priceIdr, stops, true),
    minPrice: stops[0].value,
    maxPrice: stops[stops.length - 1].value,
    isFocused: true,
  };
}

function weightToPct(weightGrams: number, axis: 'x' | 'y'): number {
  const min = 180;
  const max = 310;
  const clamped = Math.max(min, Math.min(max, weightGrams));
  const t = (clamped - min) / (max - min);
  // On Y-axis: 180g at top (12%) -> 310g at bottom (84%)
  // On X-axis: 180g at left (8%) -> 310g at right (92%)
  return axis === 'y' ? 12 + t * 72 : 8 + t * 84;
}

function stackToYPct(stackHeelMm: number): number {
  // 46mm at top (12%) -> 30mm at bottom (84%)
  const min = 30;
  const max = 46;
  const clamped = Math.max(min, Math.min(max, stackHeelMm));
  const t = (max - clamped) / (max - min);
  return 12 + t * 72;
}

function dropToXPct(dropMm: number): number {
  // 0mm at left (8%) -> 12mm at right (92%)
  const clamped = Math.max(0, Math.min(12, dropMm));
  return 8 + (clamped / 12) * 84;
}

function scoreToYPct(score: number): number {
  // 100% at top (12%) -> 35% at bottom (84%)
  const clamped = Math.max(35, Math.min(100, score));
  const t = (100 - clamped) / (100 - 35);
  return 12 + t * 72;
}

const WEIGHT_Y_TICKS: AxisTick[] = [180, 210, 240, 270, 310].map((v) => ({
  value: v,
  label: `${v}g`,
  pct: weightToPct(v, 'y'),
}));

const WEIGHT_X_TICKS: AxisTick[] = [180, 210, 240, 270, 310].map((v) => ({
  value: v,
  label: `${v}g`,
  pct: weightToPct(v, 'x'),
  hideOnMobile: v === 210 || v === 270,
}));

const STACK_Y_TICKS: AxisTick[] = [46, 42, 38, 34, 30].map((v) => ({
  value: v,
  label: `${v}mm`,
  pct: stackToYPct(v),
}));

const DROP_X_TICKS: AxisTick[] = [0, 4, 6, 8, 10, 12].map((v) => ({
  value: v,
  label: `${v}mm`,
  pct: dropToXPct(v),
  hideOnMobile: v === 6 || v === 10,
}));

const SCORE_Y_TICKS: AxisTick[] = [100, 85, 70, 55, 40].map((v) => ({
  value: v,
  label: `${v}%`,
  pct: scoreToYPct(v),
}));

export const MAP_MODES: MapModeConfig[] = [
  {
    id: 'price-weight',
    tier: 'primary',
    label: 'Harga × Ringan',
    shortLabel: 'Ringan',
    description: 'Cari sepatu paling ringan di budget kamu',
    axisHint: '↑ Lebih ringan · → Lebih mahal',
    xAxisTitle: 'KISARAN HARGA: ~Rp 250rb → ~Rp 4,5 jt',
    yTopLabel: 'LEBIH RINGAN ↑',
    yBottomLabel: '↓ LEBIH BERAT',
    xTicks: PRICE_TICKS,
    yTicks: WEIGHT_Y_TICKS,
    usesPriceX: true,
    highlightZone: {
      label: 'Zona Lokal & Hemat',
      leftPct: 3.5,
      topPct: 4,
      widthPct: Math.max(12, priceToXPct(LOCAL_VALUE_ZONE_MAX_PRICE) - 3.5),
      heightPct: 92,
      tone: 'emerald',
    },
  },
  {
    id: 'price-stack',
    tier: 'primary',
    label: 'Harga × Empuk',
    shortLabel: 'Empuk',
    description: 'Cari bantalan paling tebal & empuk di budget kamu',
    axisHint: '↑ Lebih empuk · → Lebih mahal',
    xAxisTitle: 'KISARAN HARGA: ~Rp 250rb → ~Rp 4,5 jt',
    yTopLabel: 'LEBIH EMPUK ↑',
    yBottomLabel: '↓ SOL TIPIS',
    xTicks: PRICE_TICKS,
    yTicks: STACK_Y_TICKS,
    usesPriceX: true,
    highlightZone: {
      label: 'Zona Lokal & Hemat',
      leftPct: 3.5,
      topPct: 4,
      widthPct: Math.max(12, priceToXPct(LOCAL_VALUE_ZONE_MAX_PRICE) - 3.5),
      heightPct: 92,
      tone: 'emerald',
    },
  },
  {
    id: 'price-score',
    tier: 'primary',
    label: 'Paling Cocok',
    shortLabel: 'Paling Cocok',
    description: 'Lihat sepatu paling cocok dengan harga paling masuk akal',
    axisHint: '↑ Paling cocok · → Lebih mahal',
    xAxisTitle: 'KISARAN HARGA: ~Rp 250rb → ~Rp 4,5 jt',
    yTopLabel: 'PALING COCOK ↑',
    yBottomLabel: '↓ KURANG COCOK',
    xTicks: PRICE_TICKS,
    yTicks: SCORE_Y_TICKS,
    usesPriceX: true,
    highlightZone: {
      label: 'Sweet Spot Value',
      leftPct: 3.5,
      topPct: 4,
      widthPct: priceToXPct(1_500_000) - 3.5,
      heightPct: scoreToYPct(78) - 4,
      tone: 'emerald',
    },
  },
  {
    id: 'weight-stack',
    tier: 'advanced',
    label: 'Ringan × Empuk',
    shortLabel: 'Berat×Empuk',
    description: 'Cari sepatu ringan yang solnya tetap tebal & empuk',
    axisHint: '↑ Lebih empuk · → Lebih berat',
    xAxisTitle: 'BERAT: 180g (Sangat Ringan) → 310g (Max Proteksi)',
    yTopLabel: 'LEBIH EMPUK (46mm) ↑',
    yBottomLabel: '↓ SOL TIPIS',
    xTicks: WEIGHT_X_TICKS,
    yTicks: STACK_Y_TICKS,
    usesPriceX: false,
    highlightZone: {
      label: 'Super-Light Max Zone',
      leftPct: 5,
      topPct: 4,
      widthPct: weightToPct(238, 'x') - 5,
      heightPct: stackToYPct(37) - 4,
      tone: 'blaze',
    },
  },
  {
    id: 'drop-stack',
    tier: 'advanced',
    label: 'Drop × Empuk',
    shortLabel: 'Drop×Empuk',
    description: 'Bandingkan beda tinggi tumit (drop) & tebal bantalan',
    axisHint: '↑ Lebih empuk · → Drop tinggi',
    xAxisTitle: 'HEEL-TO-TOE DROP: 0mm (Natural) → 12mm (Heel Strike)',
    yTopLabel: 'LEBIH EMPUK (46mm) ↑',
    yBottomLabel: '↓ SOL TIPIS',
    xTicks: DROP_X_TICKS,
    yTicks: STACK_Y_TICKS,
    usesPriceX: false,
    highlightZone: {
      label: 'Zona Drop Rendah (≤ 6mm)',
      leftPct: 5,
      topPct: 4,
      widthPct: dropToXPct(6.2) - 5,
      heightPct: 92,
      tone: 'slate',
    },
  },
];

export const PRIMARY_MAP_MODES = MAP_MODES.filter((m) => m.tier === 'primary');
export const ADVANCED_MAP_MODES = MAP_MODES.filter((m) => m.tier === 'advanced');

export function getMapModeConfig(mode: MapMode): MapModeConfig {
  return MAP_MODES.find((m) => m.id === mode) ?? MAP_MODES[0];
}

export function getXCoordinate(shoe: RunningShoe, mode: MapMode): number {
  switch (mode) {
    case 'weight-stack':
      return weightToPct(shoe.weightGrams, 'x');
    case 'drop-stack':
      return dropToXPct(shoe.dropMm);
    case 'price-weight':
    case 'price-stack':
    case 'price-score':
    default:
      return priceToXPct(shoe.priceIdr);
  }
}

export function getYCoordinate(shoe: RunningShoe, score: number, mode: MapMode): number {
  switch (mode) {
    case 'price-weight':
      return weightToPct(shoe.weightGrams, 'y');
    case 'price-score':
      return scoreToYPct(score);
    case 'price-stack':
    case 'weight-stack':
    case 'drop-stack':
    default:
      return stackToYPct(shoe.stackHeelMm);
  }
}

export function computeMapLayout(
  allShoes: RunningShoe[],
  matchResults: MatchResult[],
  mode: MapMode,
  budgetMax?: number | null
): MapNode[] {
  const matchMap = new Map<string, { result: MatchResult; rank: number }>();
  matchResults.forEach((result, rank) => {
    matchMap.set(result.shoe.id, { result, rank });
  });

  const modeConfig = getMapModeConfig(mode);
  const priceDomain = modeConfig.usesPriceX ? getPriceAxisDomain(budgetMax) : null;
  const showAllAsSprites = matchResults.length <= 16;

  const nodes: MapNode[] = allShoes.map((shoe) => {
    const entry = matchMap.get(shoe.id);
    const rawXPct =
      priceDomain && priceDomain.isFocused
        ? priceDomain.mapPriceToXPct(shoe.priceIdr)
        : getXCoordinate(shoe, mode);
    const rawYPct = getYCoordinate(shoe, entry?.result.score ?? 50, mode);

    if (!entry) {
      return {
        shoe,
        isMatched: false,
        rank: -1,
        score: 0,
        badges: [],
        reasons: [],
        rawXPct,
        rawYPct,
        xPct: rawXPct,
        yPct: rawYPct,
        displayMode: 'filtered-out' as const,
        calloutSide: rawXPct > 58 ? 'left' : 'right',
      };
    }

    const { result, rank } = entry;
    let displayMode: MapDisplayMode = 'sprite';
    if (rank < 3) {
      displayMode = 'hero';
    } else if (!showAllAsSprites && rank >= 16) {
      displayMode = 'compact-dot';
    }

    return {
      shoe,
      isMatched: true,
      rank,
      score: result.score,
      badges: result.badges,
      reasons: result.reasons,
      rawXPct,
      rawYPct,
      xPct: rawXPct,
      yPct: rawYPct,
      displayMode,
      calloutSide: rawXPct > 58 ? 'left' : 'right',
    };
  });

  // Deterministic relaxation only on visible sprites & heroes to eliminate harsh overlaps
  const activeIndices = nodes
    .map((n, i) => (n.displayMode === 'hero' || n.displayMode === 'sprite' ? i : -1))
    .filter((i) => i >= 0);

  const ITERATIONS = 44;
  for (let iter = 0; iter < ITERATIONS; iter += 1) {
    for (let a = 0; a < activeIndices.length; a += 1) {
      for (let b = a + 1; b < activeIndices.length; b += 1) {
        const na = nodes[activeIndices[a]];
        const nb = nodes[activeIndices[b]];

        const aIsHero = na.displayMode === 'hero';
        const bIsHero = nb.displayMode === 'hero';

        // Account for horizontal floating callout card footprint on hero nodes
        const offsetAx = aIsHero ? (na.xPct > 58 ? -9 : 9) : 0;
        const offsetBx = bIsHero ? (nb.xPct > 58 ? -9 : 9) : 0;

        const dx = na.xPct + offsetAx - (nb.xPct + offsetBx);
        const dy = na.yPct - nb.yPct;

        const eitherHero = aIsHero || bIsHero;
        const bothHero = aIsHero && bIsHero;

        const minX = bothHero ? 28 : eitherHero ? 24 : 12;
        const minY = bothHero ? 20 : eitherHero ? 16 : 12.5;

        const nx = dx / minX;
        const ny = dy / minY;
        const distSq = nx * nx + ny * ny;

        if (distSq < 1) {
          const dist = Math.sqrt(Math.max(distSq, 0.0001));
          const overlap = (1 - dist) * 0.48;

          let ux = dx / (Math.abs(dx) + Math.abs(dy) + 0.001);
          let uy = dy / (Math.abs(dx) + Math.abs(dy) + 0.001);
          if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) {
            const angle = ((a * 13 + b * 7) % 12) * ((Math.PI * 2) / 12);
            ux = Math.cos(angle);
            uy = Math.sin(angle);
          }

          const weightA = aIsHero ? (bIsHero ? 0.5 : 0.24) : bIsHero ? 0.78 : 0.5;
          const weightB = bIsHero ? (aIsHero ? 0.5 : 0.24) : aIsHero ? 0.78 : 0.5;

          na.xPct += ux * minX * overlap * weightA;
          na.yPct += uy * minY * overlap * weightA;
          nb.xPct -= ux * minX * overlap * weightB;
          nb.yPct -= uy * minY * overlap * weightB;
        }
      }
    }

    for (const idx of activeIndices) {
      const n = nodes[idx];
      const pull = n.displayMode === 'hero' ? 0.07 : 0.035;
      n.xPct += (n.rawXPct - n.xPct) * pull;
      n.yPct += (n.rawYPct - n.yPct) * pull;

      if (n.displayMode === 'hero') {
        n.xPct = Math.max(10, Math.min(89, n.xPct));
        n.yPct = Math.max(13, Math.min(76, n.yPct));
      } else {
        n.xPct = Math.max(8, Math.min(91, n.xPct));
        n.yPct = Math.max(13, Math.min(82, n.yPct));
      }
    }
  }

  for (const n of nodes) {
    if (n.isMatched && n.displayMode === 'compact-dot') {
      n.xPct = Math.max(8, Math.min(91, n.xPct));
      n.yPct = Math.max(13, Math.min(82, n.yPct));
    }
    n.calloutSide = n.xPct > 58 ? 'left' : 'right';
  }

  return nodes;
}

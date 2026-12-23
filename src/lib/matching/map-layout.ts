import type { MatchResult, RunningShoe } from '../types';

export type MapYAxis = 'weight' | 'stack';

export interface AxisTick {
  value: number;
  label: string;
  pct: number;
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

const PRICE_STOPS: Array<{ value: number; label: string; pct: number }> = [
  { value: 300_000, label: 'Rp 300rb', pct: 6 },
  { value: 750_000, label: 'Rp 750rb', pct: 20 },
  { value: 1_500_000, label: 'Rp 1,5 jt', pct: 37 },
  { value: 2_200_000, label: 'Rp 2,2 jt', pct: 53 },
  { value: 3_000_000, label: 'Rp 3 jt', pct: 68 },
  { value: 3_800_000, label: 'Rp 3,8 jt', pct: 81 },
  { value: 4_500_000, label: 'Rp 4,5 jt', pct: 94 },
];

export const PRICE_TICKS: AxisTick[] = PRICE_STOPS;

export function priceToXPct(priceIdr: number): number {
  const first = PRICE_STOPS[0];
  const last = PRICE_STOPS[PRICE_STOPS.length - 1];
  if (priceIdr <= first.value) return first.pct;
  if (priceIdr >= last.value) return last.pct;

  for (let i = 0; i < PRICE_STOPS.length - 1; i += 1) {
    const a = PRICE_STOPS[i];
    const b = PRICE_STOPS[i + 1];
    if (priceIdr >= a.value && priceIdr <= b.value) {
      const t = (priceIdr - a.value) / (b.value - a.value);
      return a.pct + t * (b.pct - a.pct);
    }
  }
  return 50;
}

export function metricToYPct(shoe: RunningShoe, yAxis: MapYAxis): number {
  if (yAxis === 'weight') {
    // 180g (top, 12%) -> 310g (bottom, 84%)
    const min = 180;
    const max = 310;
    const clamped = Math.max(min, Math.min(max, shoe.weightGrams));
    const t = (clamped - min) / (max - min);
    return 12 + t * 72;
  }

  // 'stack': 46mm (top, 12%) -> 30mm (bottom, 84%)
  const min = 30;
  const max = 46;
  const clamped = Math.max(min, Math.min(max, shoe.stackHeelMm));
  const t = (max - clamped) / (max - min);
  return 12 + t * 72;
}

export function getYTicks(yAxis: MapYAxis): AxisTick[] {
  if (yAxis === 'weight') {
    return [180, 210, 240, 270, 310].map((v) => ({
      value: v,
      label: `${v}g`,
      pct: 12 + ((v - 180) / (310 - 180)) * 72,
    }));
  }
  return [46, 42, 38, 34, 30].map((v) => ({
    value: v,
    label: `${v}mm`,
    pct: 12 + ((46 - v) / (46 - 30)) * 72,
  }));
}

export const LOCAL_VALUE_ZONE_MAX_PRICE = 1_050_000;

export function computeMapLayout(
  allShoes: RunningShoe[],
  matchResults: MatchResult[],
  yAxis: MapYAxis
): MapNode[] {
  const matchMap = new Map<string, { result: MatchResult; rank: number }>();
  matchResults.forEach((result, rank) => {
    matchMap.set(result.shoe.id, { result, rank });
  });

  const showAllAsSprites = matchResults.length <= 22;

  const nodes: MapNode[] = allShoes.map((shoe) => {
    const entry = matchMap.get(shoe.id);
    const rawXPct = priceToXPct(shoe.priceIdr);
    const rawYPct = metricToYPct(shoe, yAxis);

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
        calloutSide: rawXPct > 64 ? 'left' : 'right',
      };
    }

    const { result, rank } = entry;
    let displayMode: MapDisplayMode = 'sprite';
    if (rank < 3) {
      displayMode = 'hero';
    } else if (!showAllAsSprites && rank >= 20) {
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
      calloutSide: rawXPct > 64 ? 'left' : 'right',
    };
  });

  // Deterministic relaxation only on visible sprites & heroes to eliminate harsh overlaps
  const activeIndices = nodes
    .map((n, i) => (n.displayMode === 'hero' || n.displayMode === 'sprite' ? i : -1))
    .filter((i) => i >= 0);

  const ITERATIONS = 38;
  for (let iter = 0; iter < ITERATIONS; iter += 1) {
    // Pairwise repulsion in aspect-adjusted percentage space (16:9ish viewport)
    for (let a = 0; a < activeIndices.length; a += 1) {
      for (let b = a + 1; b < activeIndices.length; b += 1) {
        const na = nodes[activeIndices[a]];
        const nb = nodes[activeIndices[b]];

        const dx = na.xPct - nb.xPct;
        const dy = na.yPct - nb.yPct;

        const eitherHero = na.displayMode === 'hero' || nb.displayMode === 'hero';
        const bothHero = na.displayMode === 'hero' && nb.displayMode === 'hero';

        // Desired minimum horizontal & vertical separation in percentage units
        // Account for the hero callout card width extending laterally
        const minX = bothHero ? 21 : eitherHero ? 17.5 : 10.5;
        const minY = bothHero ? 19 : eitherHero ? 15 : 11.5;

        const nx = dx / minX;
        const ny = dy / minY;
        const distSq = nx * nx + ny * ny;

        if (distSq < 1) {
          const dist = Math.sqrt(Math.max(distSq, 0.0001));
          const overlap = (1 - dist) * 0.45;

          // Deterministic tie-break when two shoes share exact same coordinates
          let ux = dx / (Math.abs(dx) + Math.abs(dy) + 0.001);
          let uy = dy / (Math.abs(dx) + Math.abs(dy) + 0.001);
          if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) {
            const angle = ((a * 13 + b * 7) % 12) * ((Math.PI * 2) / 12);
            ux = Math.cos(angle);
            uy = Math.sin(angle);
          }

          // Hero nodes resist being pushed slightly more than runner-up sprites
          const weightA = na.displayMode === 'hero' ? 0.28 : 0.72;
          const weightB = nb.displayMode === 'hero' ? 0.28 : 0.72;

          na.xPct += ux * minX * overlap * weightA;
          na.yPct += uy * minY * overlap * weightA;
          nb.xPct -= ux * minX * overlap * weightB;
          nb.yPct -= uy * minY * overlap * weightB;
        }
      }
    }

    // Gentle spring tether toward true spec coordinates + viewport clamp
    for (const idx of activeIndices) {
      const n = nodes[idx];
      const pull = n.displayMode === 'hero' ? 0.08 : 0.04;
      n.xPct += (n.rawXPct - n.xPct) * pull;
      n.yPct += (n.rawYPct - n.yPct) * pull;

      n.xPct = Math.max(8, Math.min(91, n.xPct));
      n.yPct = Math.max(13, Math.min(82, n.yPct));
    }
  }

  // Finalize callout side after relaxation
  for (const n of nodes) {
    n.calloutSide = n.xPct > 62 ? 'left' : 'right';
  }

  return nodes;
}

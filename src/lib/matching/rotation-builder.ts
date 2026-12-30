import type { RunningShoe } from '../types';
import { formatIdrShort, getEstimatedPriceRange } from '../format';

export type RotationPreset = 'daily-speed' | 'recovery-tempo' | 'road-trail';
export type RotationBrandMix = 'any' | 'local' | 'hybrid';

export interface RotationPresetConfig {
  id: RotationPreset;
  label: string;
  shortLabel: string;
  description: string;
  slotALabel: string;
  slotBLabel: string;
}

export const ROTATION_PRESETS: RotationPresetConfig[] = [
  {
    id: 'daily-speed',
    label: 'Harian + Tempo / Race',
    shortLabel: 'Harian + Cepat',
    description: 'Satu sepatu awet untuk mileage rutin, satu sepatu ringan/berplat untuk sesi cepat & lomba.',
    slotALabel: 'Sepatu Harian',
    slotBLabel: 'Tempo / Race',
  },
  {
    id: 'recovery-tempo',
    label: 'Easy / Recovery + Tempo',
    shortLabel: 'Empuk + Tempo',
    description: 'Bantalan ekstra lembut untuk kaki lelah, dipasangkan dengan sepatu lincah untuk kecepatan.',
    slotALabel: 'Recovery Empuk',
    slotBLabel: 'Tempo Lincah',
  },
  {
    id: 'road-trail',
    label: 'Aspal + Trail',
    shortLabel: 'Aspal + Trail',
    description: 'Kombinasi lengkap bagi pelari kota yang juga rutin menjajal jalur tanah, bukit, atau gunung.',
    slotALabel: 'Jalan Raya',
    slotBLabel: 'Trail / Alam',
  },
];

export interface RotationOptions {
  totalBudget: number;
  preset: RotationPreset;
  brandMix: RotationBrandMix;
  wideFoot?: boolean;
  stabilityNeeded?: boolean;
  heavyRunner?: boolean;
  limit?: number;
}

export interface RotationSlot {
  roleLabel: string;
  shoe: RunningShoe;
}

export interface RotationPair {
  id: string;
  slotA: RotationSlot;
  slotB: RotationSlot;
  totalAnchorPrice: number;
  totalMinPrice: number;
  totalMaxPrice: number;
  promoInBudget: boolean;
  overBudget: boolean;
  synergyScore: number;
  savingsVsGlobalAvg: number;
  rationaleId: string;
  badges: string[];
}

export interface RotationOutput {
  pairs: RotationPair[];
  overBudgetFallback: boolean;
  minPossibleBudget: number;
}

const GLOBAL_ROTATION_BENCHMARK = 4_800_000;

function fitsPreferences(shoe: RunningShoe, opts: RotationOptions, isPrimarySlot: boolean): number {
  let bonus = 0;
  if (opts.wideFoot) {
    bonus += shoe.footWidth.includes('wide') ? 10 : -8;
  }
  if (opts.stabilityNeeded && isPrimarySlot) {
    bonus += shoe.archSupport === 'stability' ? 12 : -4;
  }
  if (opts.heavyRunner && isPrimarySlot) {
    bonus += shoe.heavyRunnerFriendly ? 12 : -10;
  } else if (opts.heavyRunner && shoe.heavyRunnerFriendly) {
    bonus += 6;
  }
  return bonus;
}

function getSlotCandidates(
  shoes: RunningShoe[],
  preset: RotationPreset
): { slotA: RunningShoe[]; slotB: RunningShoe[]; slotALabel: string; slotBLabel: string } {
  const cfg = ROTATION_PRESETS.find((p) => p.id === preset) ?? ROTATION_PRESETS[0];

  if (preset === 'recovery-tempo') {
    const slotA = shoes.filter(
      (s) =>
        s.terrain.includes('road') &&
        (s.useCases.includes('recovery') || (s.cushioning === 'plush' && s.plate === 'none'))
    );
    const slotB = shoes.filter(
      (s) =>
        s.terrain.includes('road') &&
        (s.useCases.includes('tempo') || s.useCases.includes('race') || s.plate !== 'none')
    );
    return { slotA, slotB, slotALabel: cfg.slotALabel, slotBLabel: cfg.slotBLabel };
  }

  if (preset === 'road-trail') {
    const slotA = shoes.filter((s) => s.terrain.includes('road') && !s.terrain.includes('trail'));
    const slotB = shoes.filter((s) => s.terrain.includes('trail'));
    return { slotA, slotB, slotALabel: cfg.slotALabel, slotBLabel: cfg.slotBLabel };
  }

  // daily-speed
  const slotA = shoes.filter(
    (s) =>
      s.terrain.includes('road') &&
      (s.useCases.includes('daily') || s.useCases.includes('allrounder')) &&
      s.plate !== 'carbon'
  );
  const slotB = shoes.filter(
    (s) =>
      s.terrain.includes('road') &&
      (s.useCases.includes('tempo') || s.useCases.includes('race') || s.plate !== 'none')
  );
  return { slotA, slotB, slotALabel: cfg.slotALabel, slotBLabel: cfg.slotBLabel };
}

function matchesBrandMix(a: RunningShoe, b: RunningShoe, mix: RotationBrandMix): boolean {
  if (mix === 'local') return a.brandOrigin === 'local' && b.brandOrigin === 'local';
  if (mix === 'hybrid') return a.brandOrigin !== b.brandOrigin;
  return true;
}

function buildRationale(
  a: RunningShoe,
  b: RunningShoe,
  preset: RotationPreset,
  weightDiff: number,
  promoInBudget: boolean
): string {
  const lead =
    preset === 'road-trail'
      ? `${a.name} menangani aspal harian dengan mulus, sementara ${b.name} siap mencengkeram jalur tanah & bukit.`
      : preset === 'recovery-tempo'
      ? `${a.name} (${a.stackHeelMm} mm) menjaga kaki tetap segar saat easy run, dan ${b.name} (${b.weightGrams} g) membawa dorongan saat tempo.`
      : `${a.name} menyerap beban latihan rutin agar ${b.name} lebih awet untuk hari kecepatan & lomba.`;

  const extras: string[] = [];
  if (weightDiff >= 25 && preset !== 'road-trail') {
    extras.push(`Selisih bobot ${weightDiff} g terasa kontras.`);
  }
  if (a.brandOrigin === 'local' && b.brandOrigin === 'local') {
    extras.push('Full brand lokal dengan value tinggi.');
  } else if (a.brandOrigin !== b.brandOrigin) {
    extras.push('Kombinasi hemat lokal + performa global.');
  }
  if (promoInBudget) {
    extras.push('Pas total budget saat promo marketplace.');
  }

  return [lead, ...extras.slice(0, 2)].join(' ');
}

export function buildShoeRotations(
  shoes: RunningShoe[],
  options: RotationOptions
): RotationOutput {
  const limit = options.limit ?? 5;
  const activeShoes = shoes.filter((s) => s.availability !== 'discontinued');
  const workingShoes = activeShoes.length > 0 ? activeShoes : shoes;
  const { slotA, slotB, slotALabel, slotBLabel } = getSlotCandidates(workingShoes, options.preset);

  // Limit candidate pool by quality to keep Cartesian pairing blazing fast
  const rankPool = (pool: RunningShoe[], isPrimary: boolean) =>
    [...pool]
      .sort(
        (x, y) =>
          y.popularityScore +
          fitsPreferences(y, options, isPrimary) -
          (x.popularityScore + fitsPreferences(x, options, isPrimary))
      )
      .slice(0, 42);

  const poolA = rankPool(slotA, true);
  const poolB = rankPool(slotB, false);

  const seenPairIds = new Set<string>();
  const allCandidates: RotationPair[] = [];
  let minPossibleBudget = Infinity;

  for (const a of poolA) {
    const rangeA = getEstimatedPriceRange(a);
    for (const b of poolB) {
      if (a.id === b.id) continue;
      if (!matchesBrandMix(a, b, options.brandMix)) continue;

      const pairId = [a.slug, b.slug].sort().join('__');
      if (seenPairIds.has(pairId)) continue;
      seenPairIds.add(pairId);

      const rangeB = getEstimatedPriceRange(b);
      const totalAnchorPrice = a.priceIdr + b.priceIdr;
      const totalMinPrice = rangeA.min + rangeB.min;
      const totalMaxPrice = rangeA.max + rangeB.max;
      minPossibleBudget = Math.min(minPossibleBudget, totalMinPrice);

      const overBudget = totalMinPrice > options.totalBudget;
      const promoInBudget = !overBudget && totalAnchorPrice > options.totalBudget;

      // Synergy scoring
      let synergy = 60;
      const weightDiff = Math.max(0, a.weightGrams - b.weightGrams);

      if (options.preset === 'road-trail') {
        synergy += !a.terrain.includes('trail') && b.terrain.includes('trail') ? 16 : 6;
        synergy += a.plate !== 'carbon' ? 4 : 0;
      } else {
        if (weightDiff >= 45) synergy += 14;
        else if (weightDiff >= 25) synergy += 10;
        else if (weightDiff >= 12) synergy += 5;

        if (b.plate === 'carbon') synergy += 10;
        else if (b.plate === 'nylon') synergy += 7;

        if (a.plate === 'none') synergy += 6;
        if (options.preset === 'recovery-tempo' && a.cushioning === 'plush') synergy += 6;
      }

      // Preference fit
      synergy += fitsPreferences(a, options, true) * 0.65;
      synergy += fitsPreferences(b, options, false) * 0.45;

      // Popularity / value blend
      synergy += ((a.popularityScore + b.popularityScore) / 2 - 70) * 0.35;
      if (promoInBudget) synergy -= 3.5;

      const clampedScore = Math.max(52, Math.min(99, Math.round(synergy)));
      const savingsVsGlobalAvg = Math.max(0, GLOBAL_ROTATION_BENCHMARK - totalAnchorPrice);

      const badges: string[] = [];
      if (a.brandOrigin === 'local' && b.brandOrigin === 'local') badges.push('Full Lokal ID');
      else if (a.brandOrigin !== b.brandOrigin) badges.push('Hybrid Lokal + Global');
      if (promoInBudget) badges.push('Masuk saat Promo');
      if (options.heavyRunner && a.heavyRunnerFriendly) badges.push('Ramah BB >80kg');

      allCandidates.push({
        id: pairId,
        slotA: { roleLabel: slotALabel, shoe: a },
        slotB: { roleLabel: slotBLabel, shoe: b },
        totalAnchorPrice,
        totalMinPrice,
        totalMaxPrice,
        promoInBudget,
        overBudget,
        synergyScore: clampedScore,
        savingsVsGlobalAvg,
        rationaleId: buildRationale(a, b, options.preset, weightDiff, promoInBudget),
        badges,
      });
    }
  }

  const inBudget = allCandidates.filter((p) => !p.overBudget);
  const overBudgetFallback = inBudget.length === 0;
  const sortable = overBudgetFallback ? allCandidates : inBudget;

  sortable.sort((x, y) => {
    if (overBudgetFallback) {
      if (x.totalMinPrice !== y.totalMinPrice) return x.totalMinPrice - y.totalMinPrice;
      return y.synergyScore - x.synergyScore;
    }
    if (y.synergyScore !== x.synergyScore) return y.synergyScore - x.synergyScore;
    return x.totalAnchorPrice - y.totalAnchorPrice;
  });

  // Ensure diverse results: each individual shoe appears at most 2 times
  const usageCount = new Map<string, number>();
  const picked: RotationPair[] = [];
  for (const pair of sortable) {
    const countA = usageCount.get(pair.slotA.shoe.id) ?? 0;
    const countB = usageCount.get(pair.slotB.shoe.id) ?? 0;
    if (countA >= 2 || countB >= 2) continue;
    picked.push(pair);
    usageCount.set(pair.slotA.shoe.id, countA + 1);
    usageCount.set(pair.slotB.shoe.id, countB + 1);
    if (picked.length >= limit) break;
  }

  // Fallback fill if strict diversity gave fewer than limit
  if (picked.length < limit) {
    const pickedIds = new Set(picked.map((p) => p.id));
    for (const pair of sortable) {
      if (pickedIds.has(pair.id)) continue;
      picked.push(pair);
      if (picked.length >= limit) break;
    }
  }

  return {
    pairs: picked,
    overBudgetFallback,
    minPossibleBudget: Number.isFinite(minPossibleBudget) ? minPossibleBudget : 0,
  };
}

export function formatPairBudgetSummary(pair: RotationPair): string {
  return `${formatIdrShort(pair.totalMinPrice)} – ${formatIdrShort(pair.totalMaxPrice)}`;
}

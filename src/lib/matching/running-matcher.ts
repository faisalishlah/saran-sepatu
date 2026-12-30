import type {
  FinderAnswers,
  FinderStepId,
  MatchBadge,
  MatchOutput,
  MatchResult,
  RunningShoe,
} from '../types';
import {
  ARCH_SUPPORT_LABELS,
  CUSHIONING_LABELS,
  FOOT_WIDTH_LABELS,
  PLATE_LABELS,
  SIZING_FIT_SHORT,
  TERRAIN_LABELS,
  USE_CASE_LABELS,
  formatIdrShort,
  formatPriceApprox,
  getEstimatedPriceRange,
} from '../format';
import { isDarkColorway, isStandingGymFriendly } from '../shoe-insights';

const WEIGHTS = {
  use: 28,
  archSupport: 18,
  runnerWeight: 16,
  footWidth: 16,
  cushioning: 16,
  plate: 12,
  brandOrigin: 10,
} as const;

const CUSHION_ORDER: Record<RunningShoe['cushioning'], number> = {
  plush: 0,
  balanced: 1,
  firm: 2,
};

export function getBudgetMatchStatus(
  shoe: RunningShoe,
  budgetMax: number
): 'normal' | 'promo' | 'over' {
  if (shoe.priceIdr <= budgetMax) return 'normal';
  if (getEstimatedPriceRange(shoe).min <= budgetMax) return 'promo';
  return 'over';
}

function cushioningSimilarity(a: RunningShoe['cushioning'], b: RunningShoe['cushioning']): number {
  const diff = Math.abs(CUSHION_ORDER[a] - CUSHION_ORDER[b]);
  if (diff === 0) return 1;
  if (diff === 1) return 0.45;
  return 0.1;
}

function plateSimilarity(a: RunningShoe['plate'], b: RunningShoe['plate']): number {
  if (a === b) return 1;
  if (a === 'nylon' || b === 'nylon') return 0.45;
  return 0.1;
}

function buildReasons(
  shoe: RunningShoe,
  answers: FinderAnswers,
  overBudget: boolean,
  promoInBudget: boolean
): string[] {
  const reasons: string[] = [];

  if (answers.use && answers.use !== 'any' && shoe.useCases.includes(answers.use)) {
    reasons.push(`Cocok untuk ${USE_CASE_LABELS[answers.use].toLowerCase()}`);
  } else if (answers.terrain && answers.terrain !== 'any' && shoe.terrain.includes(answers.terrain)) {
    reasons.push(`Dirancang untuk medan ${TERRAIN_LABELS[answers.terrain].toLowerCase()}`);
  }

  if (answers.runnerWeight === 'heavy' && shoe.heavyRunnerFriendly) {
    reasons.push('Bantalan tebal & stabil, aman untuk BB > 80 kg');
  }

  if (answers.standingGymOnly && isStandingGymFriendly(shoe)) {
    reasons.push('Nyaman untuk berdiri lama, jalan jauh & gym');
  }

  if (answers.darkColorOnly && isDarkColorway(shoe)) {
    reasons.push('Warna gelap / mudah dipadu untuk kuliah & harian');
  }

  if (reasons.length < 2 && answers.brands && answers.brands.length > 0 && answers.brands.includes(shoe.brand)) {
    reasons.push(`Sesuai pilihan brand ${shoe.brand}`);
  }

  if (promoInBudget && answers.budgetMax) {
    const { min } = getEstimatedPriceRange(shoe);
    reasons.push(`Masuk budget saat promo (mulai ${formatIdrShort(min)})`);
  } else if (
    reasons.length < 2 &&
    answers.budgetMax &&
    answers.budgetMax > 0 &&
    !overBudget
  ) {
    reasons.push(`Masuk budget (${formatPriceApprox(shoe)})`);
  }

  if (
    reasons.length < 2 &&
    answers.archSupport &&
    answers.archSupport !== 'any' &&
    shoe.archSupport === answers.archSupport
  ) {
    reasons.push(
      answers.archSupport === 'stability'
        ? 'Memberi dukungan stabilitas kaki datar'
        : 'Karakter netral yang fleksibel'
    );
  }

  if (
    reasons.length < 2 &&
    answers.footWidth &&
    answers.footWidth !== 'any' &&
    shoe.footWidth.includes(answers.footWidth)
  ) {
    reasons.push(`Ramah untuk kaki ${FOOT_WIDTH_LABELS[answers.footWidth].toLowerCase()}`);
  }

  if (
    reasons.length < 2 &&
    answers.cushioning &&
    answers.cushioning !== 'any' &&
    shoe.cushioning === answers.cushioning
  ) {
    reasons.push(`Bantalan ${CUSHIONING_LABELS[answers.cushioning].toLowerCase()}`);
  }

  if (reasons.length < 2 && answers.nonCarbonOnly && shoe.plate !== 'carbon') {
    reasons.push(
      shoe.plate === 'nylon'
        ? 'Non-karbon (plat nilon fleksibel)'
        : 'Tanpa plat karbon, nyaman untuk harian'
    );
  } else if (
    reasons.length < 2 &&
    answers.plate &&
    answers.plate !== 'any' &&
    shoe.plate === answers.plate
  ) {
    reasons.push(PLATE_LABELS[answers.plate]);
  }

  if (reasons.length < 3) {
    if (overBudget && answers.budgetMax) {
      reasons.push(`Sedikit di atas kisaran ${formatIdrShort(answers.budgetMax)}`);
    } else if (shoe.sizingAdvice.fit !== 'tts') {
      reasons.push(`${shoe.weightGrams} g · Drop ${shoe.dropMm} mm · ${SIZING_FIT_SHORT[shoe.sizingAdvice.fit]}`);
    } else {
      reasons.push(`${shoe.foamTech} · ${shoe.weightGrams} g · Drop ${shoe.dropMm} mm`);
    }
  }

  return reasons.slice(0, 3);
}

export function scoreShoe(
  shoe: RunningShoe,
  answers: FinderAnswers,
  options?: { budgetStatus?: 'normal' | 'promo' | 'over' }
): number {
  let earned = 0;
  let totalWeight = 0;

  if (answers.use && answers.use !== 'any') {
    totalWeight += WEIGHTS.use;
    if (shoe.useCases.includes(answers.use)) {
      earned += WEIGHTS.use;
    } else if (shoe.useCases.includes('allrounder') || answers.use === 'allrounder') {
      earned += WEIGHTS.use * 0.65;
    } else if (
      (answers.use === 'daily' && shoe.useCases.includes('recovery')) ||
      (answers.use === 'recovery' && shoe.useCases.includes('daily')) ||
      (answers.use === 'tempo' && shoe.useCases.includes('race')) ||
      (answers.use === 'race' && shoe.useCases.includes('tempo'))
    ) {
      earned += WEIGHTS.use * 0.55;
    } else {
      earned += WEIGHTS.use * 0.1;
    }
  }

  if (answers.runnerWeight && answers.runnerWeight !== 'any') {
    totalWeight += WEIGHTS.runnerWeight;
    if (answers.runnerWeight === 'heavy') {
      if (shoe.heavyRunnerFriendly) {
        earned += WEIGHTS.runnerWeight;
      } else if (shoe.stackHeelMm >= 37 && shoe.plate !== 'carbon') {
        earned += WEIGHTS.runnerWeight * 0.45;
      } else {
        earned += WEIGHTS.runnerWeight * 0.1;
      }
    } else {
      earned += shoe.weightGrams <= 295 ? WEIGHTS.runnerWeight : WEIGHTS.runnerWeight * 0.8;
    }
  }

  if (answers.archSupport && answers.archSupport !== 'any') {
    totalWeight += WEIGHTS.archSupport;
    if (shoe.archSupport === answers.archSupport) {
      earned += WEIGHTS.archSupport;
    } else {
      earned += WEIGHTS.archSupport * 0.2;
    }
  }

  if (answers.footWidth && answers.footWidth !== 'any') {
    totalWeight += WEIGHTS.footWidth;
    if (shoe.footWidth.includes(answers.footWidth)) {
      earned += WEIGHTS.footWidth;
    } else if (shoe.footWidth.includes('normal')) {
      earned += WEIGHTS.footWidth * 0.35;
    }
  }

  if (answers.cushioning && answers.cushioning !== 'any') {
    totalWeight += WEIGHTS.cushioning;
    earned += WEIGHTS.cushioning * cushioningSimilarity(shoe.cushioning, answers.cushioning);
  }

  if (answers.plate && answers.plate !== 'any') {
    totalWeight += WEIGHTS.plate;
    earned += WEIGHTS.plate * plateSimilarity(shoe.plate, answers.plate);
  } else if (answers.nonCarbonOnly) {
    totalWeight += WEIGHTS.plate;
    earned += shoe.plate !== 'carbon' ? WEIGHTS.plate : WEIGHTS.plate * 0.1;
  }

  if (answers.brandOrigin && answers.brandOrigin !== 'any') {
    totalWeight += WEIGHTS.brandOrigin;
    if (shoe.brandOrigin === answers.brandOrigin) {
      earned += WEIGHTS.brandOrigin;
    }
  }

  const budgetStatus =
    options?.budgetStatus ??
    (answers.budgetMax && answers.budgetMax > 0
      ? getBudgetMatchStatus(shoe, answers.budgetMax)
      : 'normal');

  const popBonus = Math.max(0, Math.min(8, ((shoe.popularityScore - 60) / 40) * 8));

  let specBonus: number;
  if (answers.use === 'race' || answers.use === 'tempo') {
    specBonus = Math.max(0, Math.min(3.5, ((280 - shoe.weightGrams) / 90) * 3.5));
  } else if (answers.use === 'recovery' || answers.runnerWeight === 'heavy') {
    specBonus = Math.max(0, Math.min(3.5, ((shoe.stackHeelMm - 30) / 14) * 3.5));
  } else {
    specBonus = Math.max(
      0,
      Math.min(
        3.5,
        ((305 - shoe.weightGrams) / 100) * 2 + ((shoe.stackHeelMm - 28) / 16) * 1.5
      )
    );
  }

  const availabilityPenalty = shoe.availability === 'limited' ? -5 : 0;

  if (totalWeight === 0) {
    const budgetPenalty = budgetStatus === 'promo' ? -6 : budgetStatus === 'over' ? -12 : 0;
    const raw =
      72 + (shoe.popularityScore / 100) * 20 + specBonus + budgetPenalty + availabilityPenalty;
    return Math.max(20, Math.min(98, Math.round(raw)));
  }

  const budgetBonus =
    answers.budgetMax && answers.budgetMax > 0
      ? budgetStatus === 'normal'
        ? 3.5
        : budgetStatus === 'promo'
        ? -5
        : -12
      : 3.5;

  const prefScore = (earned / totalWeight) * 84;
  const raw = prefScore + popBonus + specBonus + budgetBonus + availabilityPenalty;
  return Math.max(20, Math.min(99, Math.round(raw)));
}

export function matchRunningShoes(shoes: RunningShoe[], answers: FinderAnswers): MatchOutput {
  const activeShoes = shoes.filter((s) => s.availability !== 'discontinued');
  const workingShoes = activeShoes.length > 0 ? activeShoes : shoes;

  // 1. Hard filter: terrain
  const terrainFiltered =
    answers.terrain && answers.terrain !== 'any'
      ? workingShoes.filter((s) =>
          s.terrain.includes(answers.terrain as RunningShoe['terrain'][number])
        )
      : workingShoes;

  // 1b. Hard filter: specific brands before budget so tight budgets fall back within chosen brand(s)
  const brandFiltered =
    answers.brands && answers.brands.length > 0
      ? terrainFiltered.filter((s) => answers.brands!.includes(s.brand))
      : terrainFiltered;
  const basePool = brandFiltered.length > 0 ? brandFiltered : terrainFiltered;

  // 2. Hard filter: budgetMax including promo minimum (graceful fallback if 0 results)
  let pool = basePool;
  let overBudgetFallback = false;

  if (answers.budgetMax && answers.budgetMax > 0) {
    const budgetMax = answers.budgetMax;
    const withinBudgetOrPromo = basePool.filter(
      (s) => getBudgetMatchStatus(s, budgetMax) !== 'over'
    );
    if (withinBudgetOrPromo.length > 0) {
      pool = withinBudgetOrPromo;
    } else {
      overBudgetFallback = true;
      pool = [...basePool].sort((a, b) => a.priceIdr - b.priceIdr);
    }
  }

  // 2b. Graceful filters for daily wear / standing / gym, dark colorway, non-carbon, carbon, and local origin
  if (answers.standingGymOnly) {
    const standingFiltered = pool.filter(isStandingGymFriendly);
    if (standingFiltered.length > 0) {
      pool = standingFiltered;
    }
  }

  if (answers.darkColorOnly) {
    const darkFiltered = pool.filter(isDarkColorway);
    if (darkFiltered.length > 0) {
      pool = darkFiltered;
    }
  }

  if (answers.nonCarbonOnly) {
    const nonCarbonFiltered = pool.filter((s) => s.plate !== 'carbon');
    if (nonCarbonFiltered.length > 0) {
      pool = nonCarbonFiltered;
    }
  }

  if (answers.plate === 'carbon') {
    const carbonFiltered = pool.filter((s) => s.plate === 'carbon');
    if (carbonFiltered.length > 0) {
      pool = carbonFiltered;
    }
  }

  if (answers.brandOrigin === 'local' && !(answers.brands && answers.brands.length > 0)) {
    const localFiltered = pool.filter((s) => s.brandOrigin === 'local');
    if (localFiltered.length > 0) {
      pool = localFiltered;
    }
  }

  // 3. Soft score & rank (promo/over-budget penalties already baked into displayed score)
  const scored: MatchResult[] = pool
    .map((shoe) => {
      const budgetStatus =
        answers.budgetMax && answers.budgetMax > 0
          ? getBudgetMatchStatus(shoe, answers.budgetMax)
          : 'normal';
      const overBudget = budgetStatus === 'over';
      const promoInBudget = budgetStatus === 'promo';
      const badges: MatchBadge[] = [];

      if (promoInBudget) {
        badges.push('Masuk saat Promo');
      }
      if (answers.runnerWeight === 'heavy' && shoe.heavyRunnerFriendly) {
        badges.push('Ramah BB >80kg');
      }

      return {
        shoe,
        score: scoreShoe(shoe, answers, { budgetStatus }),
        badges,
        reasons: buildReasons(shoe, answers, overBudget, promoInBudget),
        overBudget,
        promoInBudget,
      };
    })
    .sort((a, b) => {
      if (overBudgetFallback && a.shoe.priceIdr !== b.shoe.priceIdr) {
        if (Math.abs(a.score - b.score) >= 12) return b.score - a.score;
        return a.shoe.priceIdr - b.shoe.priceIdr;
      }
      if (b.score !== a.score) return b.score - a.score;
      if (a.promoInBudget !== b.promoInBudget) return a.promoInBudget ? 1 : -1;
      if (b.shoe.popularityScore !== a.shoe.popularityScore) {
        return b.shoe.popularityScore - a.shoe.popularityScore;
      }
      return a.shoe.priceIdr - b.shoe.priceIdr;
    });

  // 4. Assign smart badges across top 10
  if (scored.length > 0) {
    scored[0].badges.unshift('Paling Cocok');

    const topSlice = scored.slice(0, Math.min(10, scored.length));

    // Best Local Alternative
    const localCandidate =
      topSlice.find((r) => r.shoe.brandOrigin === 'local' && r.shoe.id !== scored[0].shoe.id) ??
      scored.find((r) => r.shoe.brandOrigin === 'local' && r.shoe.id !== scored[0].shoe.id);

    if (
      localCandidate &&
      answers.brandOrigin !== 'local' &&
      localCandidate.score >= 55 &&
      !localCandidate.badges.includes('Alternatif Lokal')
    ) {
      localCandidate.badges.push('Alternatif Lokal');
    }

    // Best Value in Budget (highest score per million IDR)
    const valueCandidate = [...topSlice].sort((a, b) => {
      const valA = a.score / Math.max(0.3, a.shoe.priceIdr / 1_000_000);
      const valB = b.score / Math.max(0.3, b.shoe.priceIdr / 1_000_000);
      return valB - valA;
    })[0];
    if (
      valueCandidate &&
      !valueCandidate.badges.includes('Paling Cocok') &&
      !valueCandidate.badges.includes('Terbaik di Budget')
    ) {
      valueCandidate.badges.push('Terbaik di Budget');
    }

    // Lightest in top 10
    const lightestCandidate = [...topSlice].sort(
      (a, b) => a.shoe.weightGrams - b.shoe.weightGrams
    )[0];
    if (lightestCandidate && !lightestCandidate.badges.includes('Teringan')) {
      lightestCandidate.badges.push('Teringan');
    }
  }

  return {
    results: scored,
    totalMatched: overBudgetFallback ? 0 : scored.length,
    overBudgetFallback,
  };
}

/**
 * Counts how many shoes match each of the 6 simplified Finder activities
 * given current budgetMax and brand filter selections.
 */
export function getActivityAvailability(
  answers: FinderAnswers,
  shoes: RunningShoe[]
): Record<string, number> {
  const pool = shoes.filter((s) => {
    if (s.availability === 'discontinued') return false;
    if (answers.brands && answers.brands.length > 0 && !answers.brands.includes(s.brand)) {
      return false;
    }
    if (
      answers.budgetMax &&
      answers.budgetMax > 0 &&
      getBudgetMatchStatus(s, answers.budgetMax) === 'over'
    ) {
      return false;
    }
    return true;
  });

  return {
    daily: pool.filter((s) => s.terrain.includes('road') && s.useCases.includes('daily')).length,
    recovery: pool.filter((s) => s.terrain.includes('road') && s.useCases.includes('recovery')).length,
    allrounder: pool.filter((s) => s.terrain.includes('road') && s.useCases.includes('allrounder')).length,
    dailywear: pool.filter((s) => s.terrain.includes('road') && isStandingGymFriendly(s)).length,
    speed: pool.filter(
      (s) => s.terrain.includes('road') && (s.useCases.includes('tempo') || s.useCases.includes('race'))
    ).length,
    trail: pool.filter((s) => s.terrain.includes('trail')).length,
  };
}

/**
 * Counts how many shoes match each option of `stepId` given current answers
 * (including promo-eligible shoes within budget), allowing FinderDock to auto-disable impossible combinations.
 */
export function getOptionAvailability(
  stepId: FinderStepId,
  answers: FinderAnswers,
  shoes: RunningShoe[],
  optionValues: string[]
): Record<string, number> {
  const activeShoes = shoes.filter((s) => s.availability !== 'discontinued');
  const workingShoes = activeShoes.length > 0 ? activeShoes : shoes;
  const counts: Record<string, number> = {};

  for (const val of optionValues) {
    if (val === 'any') {
      counts[val] = workingShoes.length;
      continue;
    }

    const candidateAnswers: FinderAnswers = { ...answers };
    if (stepId === 'terrain') candidateAnswers.terrain = val as FinderAnswers['terrain'];
    if (stepId === 'use') candidateAnswers.use = val as FinderAnswers['use'];
    if (stepId === 'runnerWeight') candidateAnswers.runnerWeight = val as FinderAnswers['runnerWeight'];
    if (stepId === 'footWidth') candidateAnswers.footWidth = val as FinderAnswers['footWidth'];
    if (stepId === 'archSupport') candidateAnswers.archSupport = val as FinderAnswers['archSupport'];
    if (stepId === 'cushioning') candidateAnswers.cushioning = val as FinderAnswers['cushioning'];
    if (stepId === 'plate') candidateAnswers.plate = val as FinderAnswers['plate'];
    if (stepId === 'brandOrigin') candidateAnswers.brandOrigin = val as FinderAnswers['brandOrigin'];

    const filtered = workingShoes.filter((shoe) => {
      if (
        candidateAnswers.terrain &&
        candidateAnswers.terrain !== 'any' &&
        !shoe.terrain.includes(candidateAnswers.terrain)
      ) {
        return false;
      }
      if (
        candidateAnswers.budgetMax &&
        candidateAnswers.budgetMax > 0 &&
        getBudgetMatchStatus(shoe, candidateAnswers.budgetMax) === 'over'
      ) {
        return false;
      }
      if (stepId === 'use' && !shoe.useCases.includes(val as RunningShoe['useCases'][number])) {
        return false;
      }
      if (stepId === 'runnerWeight' && val === 'heavy' && !shoe.heavyRunnerFriendly) {
        return false;
      }
      if (
        stepId === 'footWidth' &&
        !shoe.footWidth.includes(val as RunningShoe['footWidth'][number])
      ) {
        return false;
      }
      if (stepId === 'archSupport' && shoe.archSupport !== val) {
        return false;
      }
      if (stepId === 'cushioning' && shoe.cushioning !== val) {
        return false;
      }
      if (stepId === 'plate' && shoe.plate !== val) {
        return false;
      }
      if (stepId === 'brandOrigin' && shoe.brandOrigin !== val) {
        return false;
      }
      return true;
    });

    counts[val] = filtered.length;
  }

  return counts;
}

export function getRecommendedOption(stepId: FinderStepId, answers: FinderAnswers): string | null {
  if (stepId === 'plate') {
    if (answers.use === 'race') return 'carbon';
    if (answers.runnerWeight === 'heavy') return 'none';
    if (answers.use === 'tempo') return 'nylon';
    if (answers.use === 'daily' || answers.use === 'recovery') return 'none';
  }
  if (stepId === 'cushioning') {
    if (answers.runnerWeight === 'heavy' && answers.use !== 'tempo' && answers.use !== 'race') {
      return 'plush';
    }
    if (answers.use === 'recovery') return 'plush';
    if (answers.use === 'daily' || answers.use === 'allrounder') return 'balanced';
    if (answers.use === 'tempo') return 'firm';
  }
  if (stepId === 'archSupport' && answers.use === 'race') {
    return 'neutral';
  }
  if (stepId === 'brandOrigin' && answers.budgetMax && answers.budgetMax <= 1_300_000) {
    return 'local';
  }
  return null;
}

export { ARCH_SUPPORT_LABELS };

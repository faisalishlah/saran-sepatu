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
  TERRAIN_LABELS,
  USE_CASE_LABELS,
  formatIdrShort,
  formatPriceApprox,
} from '../format';

const WEIGHTS = {
  use: 28,
  archSupport: 18,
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

function buildReasons(shoe: RunningShoe, answers: FinderAnswers, overBudget: boolean): string[] {
  const reasons: string[] = [];

  if (answers.use && answers.use !== 'any' && shoe.useCases.includes(answers.use)) {
    reasons.push(`Cocok untuk ${USE_CASE_LABELS[answers.use].toLowerCase()}`);
  } else if (answers.terrain && answers.terrain !== 'any' && shoe.terrain.includes(answers.terrain)) {
    reasons.push(`Dirancang untuk medan ${TERRAIN_LABELS[answers.terrain].toLowerCase()}`);
  }

  if (answers.archSupport && answers.archSupport !== 'any' && shoe.archSupport === answers.archSupport) {
    reasons.push(
      answers.archSupport === 'stability'
        ? 'Memberi dukungan stabilitas kaki datar'
        : 'Karakter netral yang fleksibel'
    );
  }

  if (answers.footWidth && answers.footWidth !== 'any' && shoe.footWidth.includes(answers.footWidth)) {
    reasons.push(`Ramah untuk kaki ${FOOT_WIDTH_LABELS[answers.footWidth].toLowerCase()}`);
  }

  if (reasons.length < 3 && answers.cushioning && answers.cushioning !== 'any' && shoe.cushioning === answers.cushioning) {
    reasons.push(`Bantalan ${CUSHIONING_LABELS[answers.cushioning].toLowerCase()}`);
  }

  if (reasons.length < 3 && answers.plate && answers.plate !== 'any' && shoe.plate === answers.plate) {
    reasons.push(PLATE_LABELS[answers.plate]);
  }

  if (reasons.length < 3) {
    if (overBudget && answers.budgetMax) {
      reasons.push(`Sedikit di atas kisaran ${formatIdrShort(answers.budgetMax)}`);
    } else if (shoe.brandOrigin === 'local') {
      reasons.push(`Brand lokal bernilai tinggi (${formatPriceApprox(shoe)})`);
    } else {
      reasons.push(`Bobot ${shoe.weightGrams} g · Drop ${shoe.dropMm} mm`);
    }
  }

  return reasons.slice(0, 3);
}

export function scoreShoe(shoe: RunningShoe, answers: FinderAnswers): number {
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
  }

  if (answers.brandOrigin && answers.brandOrigin !== 'any') {
    totalWeight += WEIGHTS.brandOrigin;
    if (shoe.brandOrigin === answers.brandOrigin) {
      earned += WEIGHTS.brandOrigin;
    }
  }

  if (totalWeight === 0) {
    return Math.min(98, Math.round(70 + (shoe.popularityScore / 100) * 28));
  }

  const raw = (earned / totalWeight) * 100;
  return Math.max(20, Math.min(99, Math.round(raw)));
}

export function matchRunningShoes(shoes: RunningShoe[], answers: FinderAnswers): MatchOutput {
  // 1. Hard filter: terrain
  const terrainFiltered =
    answers.terrain && answers.terrain !== 'any'
      ? shoes.filter((s) => s.terrain.includes(answers.terrain as RunningShoe['terrain'][number]))
      : shoes;

  // 2. Hard filter: budgetMax (with graceful fallback if 0 results)
  let pool = terrainFiltered;
  let overBudgetFallback = false;

  if (answers.budgetMax && answers.budgetMax > 0) {
    const withinBudget = terrainFiltered.filter((s) => s.priceIdr <= (answers.budgetMax as number));
    if (withinBudget.length > 0) {
      pool = withinBudget;
    } else {
      overBudgetFallback = true;
      pool = [...terrainFiltered].sort((a, b) => a.priceIdr - b.priceIdr);
    }
  }

  // 3. Soft score & rank
  const scored: MatchResult[] = pool
    .map((shoe) => {
      const overBudget = Boolean(
        answers.budgetMax && answers.budgetMax > 0 && shoe.priceIdr > answers.budgetMax
      );
      return {
        shoe,
        score: scoreShoe(shoe, answers),
        badges: [] as MatchBadge[],
        reasons: buildReasons(shoe, answers, overBudget),
        overBudget,
      };
    })
    .sort((a, b) => {
      if (overBudgetFallback && a.shoe.priceIdr !== b.shoe.priceIdr) {
        // When over budget fallback triggers, prioritize closest price then highest score
        if (Math.abs(a.score - b.score) >= 12) return b.score - a.score;
        return a.shoe.priceIdr - b.shoe.priceIdr;
      }
      if (b.score !== a.score) return b.score - a.score;
      if (b.shoe.popularityScore !== a.shoe.popularityScore) {
        return b.shoe.popularityScore - a.shoe.popularityScore;
      }
      return a.shoe.priceIdr - b.shoe.priceIdr;
    });

  // 4. Assign smart badges across top 10
  if (scored.length > 0) {
    scored[0].badges.push('Paling Cocok');

    const topSlice = scored.slice(0, Math.min(10, scored.length));

    // Best Local Alternative
    const localCandidate = topSlice.find(
      (r) => r.shoe.brandOrigin === 'local' && r.shoe.id !== scored[0].shoe.id
    ) ?? scored.find((r) => r.shoe.brandOrigin === 'local' && r.shoe.id !== scored[0].shoe.id);

    if (localCandidate && answers.brandOrigin !== 'local' && localCandidate.score >= 55) {
      localCandidate.badges.push('Alternatif Lokal');
    }

    // Best Value in Budget (highest score per million IDR)
    const valueCandidate = [...topSlice].sort((a, b) => {
      const valA = a.score / Math.max(0.3, a.shoe.priceIdr / 1_000_000);
      const valB = b.score / Math.max(0.3, b.shoe.priceIdr / 1_000_000);
      return valB - valA;
    })[0];
    if (valueCandidate && !valueCandidate.badges.includes('Paling Cocok')) {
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
 * Counts how many shoes strictly match each option of `stepId` given current answers,
 * allowing FinderDock to auto-disable impossible combinations.
 */
export function getOptionAvailability(
  stepId: FinderStepId,
  answers: FinderAnswers,
  shoes: RunningShoe[],
  optionValues: string[]
): Record<string, number> {
  const counts: Record<string, number> = {};

  for (const val of optionValues) {
    if (val === 'any') {
      counts[val] = shoes.length;
      continue;
    }

    const candidateAnswers: FinderAnswers = { ...answers };
    if (stepId === 'terrain') candidateAnswers.terrain = val as FinderAnswers['terrain'];
    if (stepId === 'use') candidateAnswers.use = val as FinderAnswers['use'];
    if (stepId === 'footWidth') candidateAnswers.footWidth = val as FinderAnswers['footWidth'];
    if (stepId === 'archSupport') candidateAnswers.archSupport = val as FinderAnswers['archSupport'];
    if (stepId === 'cushioning') candidateAnswers.cushioning = val as FinderAnswers['cushioning'];
    if (stepId === 'plate') candidateAnswers.plate = val as FinderAnswers['plate'];
    if (stepId === 'brandOrigin') candidateAnswers.brandOrigin = val as FinderAnswers['brandOrigin'];

    const filtered = shoes.filter((shoe) => {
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
        shoe.priceIdr > candidateAnswers.budgetMax
      ) {
        return false;
      }
      if (stepId === 'use' && !shoe.useCases.includes(val as RunningShoe['useCases'][number])) {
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
    if (answers.use === 'tempo') return 'nylon';
    if (answers.use === 'daily' || answers.use === 'recovery') return 'none';
  }
  if (stepId === 'cushioning') {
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

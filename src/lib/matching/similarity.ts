import type { RunningShoe, SimilarOptions, SimilarResult } from '../types';
import { CUSHIONING_LABELS, formatIdrShort } from '../format';

const CUSHION_ORDER: Record<RunningShoe['cushioning'], number> = {
  plush: 0,
  balanced: 1,
  firm: 2,
};

function jaccard<T>(a: T[], b: T[]): number {
  const setA = new Set(a);
  const setB = new Set(b);
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function computeSimilarityScore(base: RunningShoe, candidate: RunningShoe): number {
  // Terrain: 22%
  const terrainScore = jaccard(base.terrain, candidate.terrain) * 22;

  // Use cases: 22%
  const useCaseScore = jaccard(base.useCases, candidate.useCases) * 22;

  // Cushioning: 14%
  const cushionDiff = Math.abs(CUSHION_ORDER[base.cushioning] - CUSHION_ORDER[candidate.cushioning]);
  const cushionScore = (cushionDiff === 0 ? 1 : cushionDiff === 1 ? 0.5 : 0.1) * 14;

  // Plate: 12%
  let plateFactor = 0.15;
  if (base.plate === candidate.plate) plateFactor = 1;
  else if (base.plate === 'nylon' || candidate.plate === 'nylon') plateFactor = 0.45;
  const plateScore = plateFactor * 12;

  // Arch support: 10%
  const archScore = (base.archSupport === candidate.archSupport ? 1 : 0.15) * 10;

  // Foot width overlap: 8%
  const widthScore = jaccard(base.footWidth, candidate.footWidth) * 8;

  // Weight closeness: 6% (0 diff = 1, >=90g diff = 0)
  const weightDiff = Math.abs(base.weightGrams - candidate.weightGrams);
  const weightScore = Math.max(0, 1 - weightDiff / 90) * 6;

  // Drop & stack geometry closeness: 6%
  const dropDiff = Math.abs(base.dropMm - candidate.dropMm);
  const stackDiff = Math.abs(base.stackHeelMm - candidate.stackHeelMm);
  const dropFactor = Math.max(0, 1 - dropDiff / 8);
  const stackFactor = Math.max(0, 1 - stackDiff / 14);
  const geoScore = ((dropFactor + stackFactor) / 2) * 6;

  const total =
    terrainScore +
    useCaseScore +
    cushionScore +
    plateScore +
    archScore +
    widthScore +
    weightScore +
    geoScore;

  return Math.max(15, Math.min(99, Math.round(total)));
}

function buildDeltas(base: RunningShoe, candidate: RunningShoe): string[] {
  const deltas: string[] = [];

  const priceDiff = base.priceIdr - candidate.priceIdr;
  if (priceDiff >= 50_000) {
    deltas.push(`Hemat ~${formatIdrShort(priceDiff)}`);
  } else if (priceDiff <= -50_000) {
    deltas.push(`+~${formatIdrShort(Math.abs(priceDiff))} lebih mahal`);
  }

  if (candidate.brandOrigin === 'local' && base.brandOrigin === 'global') {
    deltas.push('Brand Lokal');
  }

  const weightDiff = candidate.weightGrams - base.weightGrams;
  if (weightDiff <= -8) {
    deltas.push(`${weightDiff} g lebih ringan`);
  } else if (weightDiff >= 10) {
    deltas.push(`+${weightDiff} g lebih berat`);
  }

  if (candidate.cushioning === base.cushioning) {
    deltas.push(`Sama-sama ${CUSHIONING_LABELS[candidate.cushioning].split(' ')[0]}`);
  }

  if (candidate.dropMm === base.dropMm) {
    deltas.push(`Drop sama ${candidate.dropMm} mm`);
  } else if (candidate.plate === base.plate && base.plate !== 'none') {
    deltas.push(`Sama-sama berplat ${base.plate === 'carbon' ? 'karbon' : 'nylon'}`);
  }

  return deltas.slice(0, 4);
}

export function findSimilarShoes(
  baseShoe: RunningShoe,
  allShoes: RunningShoe[],
  options: SimilarOptions = {}
): SimilarResult[] {
  const { cheaperOnly, localOnly, lighterOnly, widerOnly, limit = 12 } = options;

  const candidates = allShoes.filter((candidate) => {
    if (candidate.id === baseShoe.id) return false;
    if (candidate.availability === 'discontinued') return false;
    if (cheaperOnly && candidate.priceIdr >= baseShoe.priceIdr) return false;
    if (localOnly && candidate.brandOrigin !== 'local') return false;
    if (lighterOnly && candidate.weightGrams >= baseShoe.weightGrams) return false;
    if (widerOnly && !candidate.footWidth.includes('wide')) return false;
    return true;
  });

  return candidates
    .map((shoe) => ({
      shoe,
      similarity: computeSimilarityScore(baseShoe, shoe),
      deltas: buildDeltas(baseShoe, shoe),
    }))
    .sort((a, b) => {
      if (b.similarity !== a.similarity) return b.similarity - a.similarity;
      return a.shoe.priceIdr - b.shoe.priceIdr;
    })
    .slice(0, limit);
}

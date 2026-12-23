import { describe, expect, it } from 'vitest';
import { RUNNING_SHOES, getShoeBySlug } from '@/data/categories/running';
import { RunningShoesArraySchema } from '@/lib/schema';
import {
  getOptionAvailability,
  getRecommendedOption,
  matchRunningShoes,
} from '@/lib/matching/running-matcher';
import { findSimilarShoes } from '@/lib/matching/similarity';
import { getShopeeLink, getTikTokShopLink } from '@/lib/affiliate';
import {
  answersToCatalogQuery,
  parseAnswersFromHash,
  serializeAnswersToHash,
} from '@/lib/url-state';
import {
  MAP_MODES,
  computeMapLayout,
  getXCoordinate,
  getYCoordinate,
  priceToXPct,
} from '@/lib/matching/map-layout';

describe('Dataset integrity', () => {
  it('validates all 56 running shoes against Zod schema with unique slugs', () => {
    const parsed = RunningShoesArraySchema.parse(RUNNING_SHOES);
    expect(parsed.length).toBe(56);

    const localCount = parsed.filter((s) => s.brandOrigin === 'local').length;
    const globalCount = parsed.filter((s) => s.brandOrigin === 'global').length;
    expect(localCount).toBeGreaterThanOrEqual(20);
    expect(globalCount).toBeGreaterThanOrEqual(30);

    // Ensure rich coverage for key filter axes
    expect(parsed.filter((s) => s.terrain.includes('trail')).length).toBeGreaterThanOrEqual(5);
    expect(parsed.filter((s) => s.archSupport === 'stability').length).toBeGreaterThanOrEqual(5);
    expect(parsed.filter((s) => s.plate === 'carbon').length).toBeGreaterThanOrEqual(8);
  });
});

describe('Hybrid running shoe matcher', () => {
  it('strictly filters trail shoes when terrain is trail', () => {
    const output = matchRunningShoes(RUNNING_SHOES, { terrain: 'trail' });
    expect(output.results.length).toBeGreaterThanOrEqual(5);
    expect(output.results.every((r) => r.shoe.terrain.includes('trail'))).toBe(true);
    expect(output.overBudgetFallback).toBe(false);
  });

  it('gracefully falls back when budget is extremely tight without returning empty results', () => {
    const output = matchRunningShoes(RUNNING_SHOES, {
      terrain: 'trail',
      budgetMax: 400_000,
    });
    expect(output.results.length).toBeGreaterThan(0);
    expect(output.overBudgetFallback).toBe(true);
    expect(output.totalMatched).toBe(0);
    expect(output.results.every((r) => r.shoe.terrain.includes('trail'))).toBe(true);
  });

  it('assigns smart badges and Indonesian reasons for multi-answer queries', () => {
    const output = matchRunningShoes(RUNNING_SHOES, {
      terrain: 'road',
      use: 'daily',
      budgetMax: 2_500_000,
      footWidth: 'wide',
      archSupport: 'neutral',
      cushioning: 'plush',
      plate: 'none',
      brandOrigin: 'any',
    });

    expect(output.results.length).toBeGreaterThan(5);
    expect(output.results[0].badges).toContain('Paling Cocok');
    expect(output.results[0].score).toBeGreaterThanOrEqual(85);
    expect(output.results[0].reasons.length).toBeGreaterThanOrEqual(2);

    const hasLocalAlt = output.results.some((r) => r.badges.includes('Alternatif Lokal'));
    expect(hasLocalAlt).toBe(true);
  });

  it('auto-disables impossible quiz options via getOptionAvailability', () => {
    const plateCounts = getOptionAvailability(
      'plate',
      { terrain: 'trail' },
      RUNNING_SHOES,
      ['none', 'nylon', 'carbon', 'any']
    );
    expect(plateCounts.none).toBeGreaterThan(0);
    expect(plateCounts.carbon).toBe(0);
    expect(plateCounts.any).toBe(RUNNING_SHOES.length);
  });

  it('returns contextual recommendations for quiz steps', () => {
    expect(getRecommendedOption('plate', { use: 'race' })).toBe('carbon');
    expect(getRecommendedOption('plate', { use: 'daily' })).toBe('none');
    expect(getRecommendedOption('brandOrigin', { budgetMax: 900_000 })).toBe('local');
  });
});

describe('Similarity engine (Cari Sepatu Mirip)', () => {
  it('excludes reference shoe and prioritizes similar carbon racers', () => {
    const vaporfly = getShoeBySlug('nike-vaporfly-3');
    expect(vaporfly).toBeDefined();

    const similar = findSimilarShoes(vaporfly!, RUNNING_SHOES, { limit: 8 });
    expect(similar.length).toBe(8);
    expect(similar.some((s) => s.shoe.slug === 'nike-vaporfly-3')).toBe(false);
    expect(similar[0].shoe.plate).toBe('carbon');
    expect(similar[0].similarity).toBeGreaterThanOrEqual(75);
  });

  it('filters strictly cheaper local alternatives to ASICS Novablast 5 with Hemat Rp deltas', () => {
    const novablast = getShoeBySlug('asics-novablast-5');
    expect(novablast).toBeDefined();

    const alts = findSimilarShoes(novablast!, RUNNING_SHOES, {
      cheaperOnly: true,
      localOnly: true,
      limit: 6,
    });
    expect(alts.length).toBeGreaterThan(0);
    for (const alt of alts) {
      expect(alt.shoe.brandOrigin).toBe('local');
      expect(alt.shoe.priceIdr).toBeLessThan(novablast!.priceIdr);
      expect(alt.deltas.some((d) => d.startsWith('Hemat Rp'))).toBe(true);
      expect(alt.deltas).toContain('Brand Lokal');
    }
  });
});

describe('Affiliate & URL state helpers', () => {
  it('builds valid Shopee and TikTok Shop search fallback URLs', () => {
    const shoe = getShoeBySlug('ortuseight-hyperblast-2-0')!;
    expect(getShopeeLink(shoe)).toContain('https://shopee.co.id/search?keyword=');
    expect(getTikTokShopLink(shoe)).toContain('https://www.tiktok.com/search?q=');
  });

  it('round-trips finder answers through URL hash and catalog query', () => {
    const answers = {
      terrain: 'road' as const,
      use: 'daily' as const,
      budgetMax: 1_500_000,
      footWidth: 'wide' as const,
      archSupport: 'neutral' as const,
      cushioning: 'plush' as const,
      plate: 'none' as const,
      brandOrigin: 'local' as const,
    };

    const hash = serializeAnswersToHash(answers);
    expect(parseAnswersFromHash(hash)).toEqual(answers);

    const query = answersToCatalogQuery(answers);
    expect(query).toContain('terrain=road');
    expect(query).toContain('maxPrice=1500000');
    expect(query).toContain('origin=local');
  });
});

describe('Spatial Value Map layout engine', () => {
  it('maps prices, weights, stacks, drops, and scores monotonically within safe bounds', () => {
    expect(priceToXPct(300_000)).toBeLessThan(priceToXPct(1_500_000));
    expect(priceToXPct(1_500_000)).toBeLessThan(priceToXPct(4_500_000));

    const light = getShoeBySlug('asics-metaspeed-sky-paris')!;
    const heavy = getShoeBySlug('asics-gel-kayano-31')!;
    expect(getYCoordinate(light, 80, 'price-weight')).toBeLessThan(
      getYCoordinate(heavy, 80, 'price-weight')
    );
    expect(getXCoordinate(light, 'weight-stack')).toBeLessThan(
      getXCoordinate(heavy, 'weight-stack')
    );

    const highStack = getShoeBySlug('nike-vomero-18')!;
    const lowStack = getShoeBySlug('new-balance-fuelcell-rebel-v4')!;
    expect(getYCoordinate(highStack, 80, 'price-stack')).toBeLessThan(
      getYCoordinate(lowStack, 80, 'price-stack')
    );
    expect(getXCoordinate(lowStack, 'drop-stack')).toBeLessThanOrEqual(
      getXCoordinate(highStack, 'drop-stack')
    );

    expect(getYCoordinate(light, 96, 'price-score')).toBeLessThan(
      getYCoordinate(light, 62, 'price-score')
    );
  });

  it('assigns exactly 3 hero nodes and keeps all coordinates valid across all 5 map modes', () => {
    expect(MAP_MODES.length).toBe(5);
    const output = matchRunningShoes(RUNNING_SHOES, { terrain: 'road', budgetMax: 2_200_000 });
    for (const modeConfig of MAP_MODES) {
      const nodes = computeMapLayout(RUNNING_SHOES, output.results, modeConfig.id);
      expect(nodes.length).toBe(RUNNING_SHOES.length);
      expect(nodes.filter((n) => n.displayMode === 'hero').length).toBe(3);
      expect(nodes.filter((n) => n.displayMode === 'filtered-out').length).toBeGreaterThan(0);

      for (const n of nodes) {
        expect(Number.isFinite(n.xPct)).toBe(true);
        expect(Number.isFinite(n.yPct)).toBe(true);
        expect(n.xPct).toBeGreaterThanOrEqual(6);
        expect(n.xPct).toBeLessThanOrEqual(94);
        expect(n.yPct).toBeGreaterThanOrEqual(11);
        expect(n.yPct).toBeLessThanOrEqual(85);
      }
    }
  });
});

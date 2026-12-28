import { describe, expect, it } from 'vitest';
import { RUNNING_SHOES, getShoeBySlug } from '@/data/categories/running';
import { RunningShoesArraySchema } from '@/lib/schema';
import {
  getOptionAvailability,
  getRecommendedOption,
  matchRunningShoes,
} from '@/lib/matching/running-matcher';
import { findSimilarShoes } from '@/lib/matching/similarity';
import { buildShoeRotations } from '@/lib/matching/rotation-builder';
import {
  getBlibliLink,
  getOfficialStoreLink,
  getShopeeLink,
  getTikTokShopLink,
  getTokopediaLink,
} from '@/lib/affiliate';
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

import {
  formatPriceApprox,
  formatPriceRange,
  getEstimatedPriceRange,
  getPriceTier,
} from '@/lib/format';
import { buildWhatsAppShareUrl } from '@/lib/share-card';
import { RUNNING_GUIDES, getGuideCuratedShoes } from '@/data/guides';

describe('Dataset integrity', () => {
  it('validates 120+ running shoes with consId, sizingAdvice, heavyRunnerFriendly, and explicit price ranges', () => {
    const parsed = RunningShoesArraySchema.parse(RUNNING_SHOES);
    expect(parsed.length).toBeGreaterThanOrEqual(120);

    const localCount = parsed.filter((s) => s.brandOrigin === 'local').length;
    const globalCount = parsed.filter((s) => s.brandOrigin === 'global').length;
    expect(localCount).toBeGreaterThanOrEqual(55);
    expect(globalCount).toBeGreaterThanOrEqual(60);

    // Rich budget & category coverage
    expect(parsed.filter((s) => s.priceIdr <= 400_000).length).toBeGreaterThanOrEqual(14);
    expect(parsed.filter((s) => s.priceIdr <= 550_000).length).toBeGreaterThanOrEqual(25);
    expect(parsed.filter((s) => s.terrain.includes('trail')).length).toBeGreaterThanOrEqual(12);
    expect(parsed.filter((s) => s.archSupport === 'stability').length).toBeGreaterThanOrEqual(9);
    expect(parsed.filter((s) => s.plate === 'carbon').length).toBeGreaterThanOrEqual(18);
    expect(parsed.filter((s) => s.heavyRunnerFriendly).length).toBeGreaterThanOrEqual(45);
    expect(parsed.filter((s) => Boolean(s.buyLinks.officialStoreUrl)).length).toBeGreaterThanOrEqual(30);

    for (const s of parsed) {
      expect(s.priceMinIdr).toBeDefined();
      expect(s.priceMaxIdr).toBeDefined();
      expect(s.consId.length).toBeGreaterThanOrEqual(2);
      expect(s.sizingAdvice.noteId.length).toBeGreaterThanOrEqual(5);
    }
  });
});

describe('Estimated pricing helpers', () => {
  it('derives clean rounded ranges for budget, mid, and premium anchors when overrides are omitted', () => {
    const budget = getEstimatedPriceRange({ priceIdr: 420_000 });
    expect(budget.min).toBeGreaterThanOrEqual(250_000);
    expect(budget.max).toBeGreaterThan(budget.min);
    expect(formatPriceRange({ priceIdr: 420_000 })).toMatch(/^Rp \d+rb – \d+rb$/);
    expect(formatPriceApprox({ priceIdr: 420_000 })).toMatch(/^~Rp \d+rb$/);

    const mixed = getEstimatedPriceRange({ priceIdr: 999_000 });
    expect(mixed.min).toBeLessThan(1_000_000);
    expect(mixed.max).toBeGreaterThanOrEqual(1_000_000);
    expect(formatPriceRange({ priceIdr: 999_000 })).toContain('rb – ');
    expect(formatPriceRange({ priceIdr: 999_000 })).toContain('jt');

    const superShoe = getEstimatedPriceRange({ priceIdr: 3_999_000 });
    expect(superShoe.max).toBeGreaterThan(superShoe.min);
    expect(formatPriceRange({ priceIdr: 3_999_000 })).toMatch(/^Rp [\d,]+ – [\d,]+ jt$/);
    expect(formatPriceApprox({ priceIdr: 3_999_000 })).toBe('~Rp 4 jt');
  });

  it('respects explicit priceMinIdr/priceMaxIdr overrides and classifies price tiers', () => {
    const overridden = getEstimatedPriceRange({
      priceIdr: 699_000,
      priceMinIdr: 550_000,
      priceMaxIdr: 720_000,
    });
    expect(overridden).toEqual({ min: 550_000, max: 720_000 });
    expect(formatPriceRange({ priceIdr: 699_000, priceMinIdr: 550_000, priceMaxIdr: 720_000 })).toBe(
      'Rp 550rb – 720rb'
    );

    expect(getPriceTier(450_000).id).toBe('budget');
    expect(getPriceTier(850_000).id).toBe('value');
    expect(getPriceTier(1_800_000).id).toBe('mid');
    expect(getPriceTier(2_700_000).id).toBe('premium');
    expect(getPriceTier(3_900_000).id).toBe('super');
  });
});

describe('Hybrid running shoe matcher', () => {
  it('strictly filters trail shoes when terrain is trail', () => {
    const output = matchRunningShoes(RUNNING_SHOES, { terrain: 'trail' });
    expect(output.results.length).toBeGreaterThanOrEqual(12);
    expect(output.results.every((r) => r.shoe.terrain.includes('trail'))).toBe(true);
    expect(output.overBudgetFallback).toBe(false);
  });

  it('gracefully falls back when budget is extremely tight (below cheapest promo min)', () => {
    const output = matchRunningShoes(RUNNING_SHOES, {
      terrain: 'trail',
      budgetMax: 250_000,
    });
    expect(output.results.length).toBeGreaterThan(0);
    expect(output.overBudgetFallback).toBe(true);
    expect(output.totalMatched).toBe(0);
    expect(output.results.every((r) => r.shoe.terrain.includes('trail'))).toBe(true);
  });

  it('includes promo-eligible shoes with Masuk saat Promo badge when priceMinIdr <= budgetMax < priceIdr', () => {
    const output = matchRunningShoes(RUNNING_SHOES, {
      terrain: 'road',
      budgetMax: 500_000,
    });
    const promoItems = output.results.filter((r) => r.promoInBudget);
    expect(promoItems.length).toBeGreaterThan(0);
    expect(promoItems.every((r) => r.badges.includes('Masuk saat Promo'))).toBe(true);
    expect(promoItems.every((r) => r.shoe.priceIdr > 500_000)).toBe(true);
    expect(promoItems.every((r) => getEstimatedPriceRange(r.shoe).min <= 500_000)).toBe(true);
  });

  it('prioritizes heavyRunnerFriendly models and badges when runnerWeight is heavy', () => {
    const output = matchRunningShoes(RUNNING_SHOES, {
      terrain: 'road',
      use: 'daily',
      runnerWeight: 'heavy',
    });
    expect(output.results.length).toBeGreaterThan(10);
    expect(output.results[0].shoe.heavyRunnerFriendly).toBe(true);
    expect(output.results[0].badges).toContain('Ramah BB >80kg');
    expect(output.results[0].reasons.some((r) => r.includes('BB > 80 kg'))).toBe(true);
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
    expect(getRecommendedOption('plate', { runnerWeight: 'heavy', use: 'daily' })).toBe('none');
    expect(getRecommendedOption('cushioning', { runnerWeight: 'heavy', use: 'daily' })).toBe('plush');
    expect(getRecommendedOption('brandOrigin', { budgetMax: 900_000 })).toBe('local');
  });
});

describe('Rotation builder engine', () => {
  it('builds complementary pairs for all 3 presets including local and hybrid mixes', () => {
    const dailySpeed = buildShoeRotations(RUNNING_SHOES, {
      totalBudget: 1_500_000,
      preset: 'daily-speed',
      brandMix: 'local',
      heavyRunner: true,
    });
    expect(dailySpeed.pairs.length).toBe(5);
    expect(dailySpeed.overBudgetFallback).toBe(false);
    for (const pair of dailySpeed.pairs) {
      expect(pair.slotA.shoe.brandOrigin).toBe('local');
      expect(pair.slotB.shoe.brandOrigin).toBe('local');
      expect(pair.slotA.shoe.id).not.toBe(pair.slotB.shoe.id);
      expect(pair.totalMinPrice).toBeLessThanOrEqual(1_500_000);
    }

    const recoveryTempo = buildShoeRotations(RUNNING_SHOES, {
      totalBudget: 3_500_000,
      preset: 'recovery-tempo',
      brandMix: 'hybrid',
      wideFoot: true,
      stabilityNeeded: true,
    });
    expect(recoveryTempo.pairs.length).toBe(5);
    for (const pair of recoveryTempo.pairs) {
      expect(pair.slotA.shoe.brandOrigin).not.toBe(pair.slotB.shoe.brandOrigin);
    }

    const roadTrail = buildShoeRotations(RUNNING_SHOES, {
      totalBudget: 1_500_000,
      preset: 'road-trail',
      brandMix: 'local',
    });
    expect(roadTrail.pairs.length).toBeGreaterThan(0);
    for (const pair of roadTrail.pairs) {
      expect(pair.slotA.shoe.terrain).toContain('road');
      expect(pair.slotB.shoe.terrain).toContain('trail');
    }
  });

  it('falls back gracefully when total budget is below cheapest pair', () => {
    const output = buildShoeRotations(RUNNING_SHOES, {
      totalBudget: 400_000,
      preset: 'road-trail',
      brandMix: 'any',
    });
    expect(output.overBudgetFallback).toBe(true);
    expect(output.pairs.length).toBeGreaterThan(0);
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

  it('filters strictly cheaper local alternatives to ASICS Novablast 5 with Hemat ~Rp deltas', () => {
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
      expect(alt.deltas.some((d) => d.startsWith('Hemat ~Rp'))).toBe(true);
      expect(alt.deltas).toContain('Brand Lokal');
    }
  });
});

describe('Affiliate & URL state helpers', () => {
  it('builds Official/Mall-filtered Shopee, Tokopedia, Blibli, TikTok, and Official Web links', () => {
    const shoe = getShoeBySlug('ortuseight-hyperblast-2-0')!;
    expect(getShopeeLink(shoe)).toContain('official_mall=1');
    expect(getTokopediaLink(shoe)).toContain('shop_tier=2');
    expect(getBlibliLink(shoe)).toContain('official=true');
    expect(getTikTokShopLink(shoe)).toContain('https://www.tiktok.com/search?q=');
    expect(getOfficialStoreLink(shoe)).toContain('https://ortuseight.com');
  });

  it('round-trips finder answers including runnerWeight through URL hash and catalog query', () => {
    const answers = {
      terrain: 'road' as const,
      use: 'daily' as const,
      budgetMax: 1_500_000,
      runnerWeight: 'heavy' as const,
      footWidth: 'wide' as const,
      archSupport: 'neutral' as const,
      cushioning: 'plush' as const,
      plate: 'none' as const,
      brandOrigin: 'local' as const,
    };

    const hash = serializeAnswersToHash(answers);
    expect(hash).toContain('rw=heavy');
    expect(parseAnswersFromHash(hash)).toEqual(answers);

    const query = answersToCatalogQuery(answers);
    expect(query).toContain('terrain=road');
    expect(query).toContain('maxPrice=1500000');
    expect(query).toContain('heavy=1');
    expect(query).toContain('origin=local');
  });
});

describe('Spatial Value Map layout engine', () => {
  it('maps prices, weights, stacks, drops, and scores monotonically within safe bounds', () => {
    expect(priceToXPct(250_000)).toBeLessThan(priceToXPct(1_500_000));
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

describe('Score differentiation, WhatsApp sharing, and SEO guides', () => {
  it('differentiates top 10 scores for Pemula <= 500rb and keeps scores monotonically non-increasing', () => {
    const output = matchRunningShoes(RUNNING_SHOES, {
      budgetMax: 500_000,
      use: 'daily',
      terrain: 'road',
      plate: 'none',
    });
    const top10 = output.results.slice(0, 10);
    expect(top10.length).toBe(10);

    const uniqueScores = new Set(top10.map((r) => r.score));
    expect(uniqueScores.size).toBeGreaterThanOrEqual(3);

    for (let i = 1; i < output.results.length; i += 1) {
      expect(output.results[i].score).toBeLessThanOrEqual(output.results[i - 1].score);
    }
  });

  it('penalizes promo-only shoes directly in displayed score compared to #1 strictly-in-budget shoe', () => {
    const output = matchRunningShoes(RUNNING_SHOES, {
      budgetMax: 500_000,
      terrain: 'road',
    });
    const firstNormal = output.results.find((r) => !r.promoInBudget);
    const firstPromo = output.results.find((r) => r.promoInBudget);
    expect(firstNormal).toBeDefined();
    expect(firstPromo).toBeDefined();
    expect(firstPromo!.score).toBeLessThan(firstNormal!.score);
  });

  it('builds a valid wa.me WhatsApp share URL containing top shoe names and criteria', () => {
    const answers = { budgetMax: 500_000, use: 'daily' as const, terrain: 'road' as const };
    const output = matchRunningShoes(RUNNING_SHOES, answers);
    const url = buildWhatsAppShareUrl(output.results, answers);
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    const decoded = decodeURIComponent(url.replace('https://wa.me/?text=', ''));
    expect(decoded).toContain(output.results[0].shoe.name);
    expect(decoded).toContain('Budget ≤ Rp 500rb');
    expect(decoded).toContain('Lari Harian');
  });

  it('validates all 5 SEO guides and enforces strict budget cap on budget 500rb guide', () => {
    expect(RUNNING_GUIDES.length).toBe(5);
    const slugs = new Set(RUNNING_GUIDES.map((g) => g.slug));
    expect(slugs.size).toBe(5);

    for (const guide of RUNNING_GUIDES) {
      expect(guide.buyingTips.length).toBeGreaterThanOrEqual(3);
      expect(guide.faqs.length).toBeGreaterThanOrEqual(3);
      const curated = getGuideCuratedShoes(guide, RUNNING_SHOES);
      expect(curated.length).toBeGreaterThanOrEqual(5);
    }

    const budgetGuide = RUNNING_GUIDES.find((g) => g.slug === 'sepatu-lari-budget-500-ribu')!;
    const budgetShoes = getGuideCuratedShoes(budgetGuide, RUNNING_SHOES);
    expect(budgetShoes.every((item) => item.shoe.priceIdr <= 500_000)).toBe(true);
  });
});

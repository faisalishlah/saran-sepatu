import { describe, expect, it } from 'vitest';
import {
  ACTIVE_RUNNING_SHOES,
  RUNNING_SHOES,
  getShoeBySlug,
} from '@/data/categories/running';
import { BUDGET_PRESETS, RUNNING_FINDER_STEPS } from '@/data/categories/running/config';
import { RunningShoesArraySchema } from '@/lib/schema';
import {
  getActivityAvailability,
  getOptionAvailability,
  getRecommendedOption,
  matchRunningShoes,
} from '@/lib/matching/running-matcher';
import { buildDuelPool, computeDuelAdvantages } from '@/components/ShoeDuelView';
import { findSimilarShoes } from '@/lib/matching/similarity';
import { buildShoeRotations } from '@/lib/matching/rotation-builder';
import {
  getBlibliLink,
  getOfficialStoreLink,
  getShopeeAuthorizedStoreLink,
  getShopeeLink,
  getShopeeOfficialStoreLink,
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
  getPriceAxisDomain,
  getXCoordinate,
  getYCoordinate,
  priceToXPct,
} from '@/lib/matching/map-layout';
import {
  DEFAULT_MAP_CAMERA,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  clampCamera,
  computeHoverPopoverPosition,
  panCamera,
  pinchCamera,
  projectPercentToPx,
  zoomCameraAtPoint,
} from '@/lib/matching/map-camera';

import {
  formatPriceApprox,
  formatPriceRange,
  getEstimatedPriceRange,
  getPriceTier,
} from '@/lib/format';
import { buildWhatsAppShareUrl } from '@/lib/share-card';
import { RUNNING_GUIDES, getGuideCuratedShoes } from '@/data/guides';
import {
  analyzePriceHistory,
  evaluateTargetPrice,
  generateSimulatedPriceHistory,
  getRealPriceHistoryPoints,
  getRealPriceRecord,
  getShoePriceHistory,
  hasRealPriceHistory,
} from '@/lib/price-history';
import {
  buildBraveBookmarkletCode,
  draftsToCsv,
  getPriorityQueueShoes,
  isPlainShopeeProductUrl,
  isShopeeAffiliateUrl,
  mergeAdminDrafts,
  parseSharedShopeeInput,
} from '@/lib/admin-price-logger';
import {
  getBeginnerPaceSummary,
  isDarkColorway,
  isStandingGymFriendly,
} from '@/lib/shoe-insights';
import {
  BRAND_MARK_LOWER_PATHS,
  BRAND_MARK_UPPER_PATHS,
  BRAND_NAME,
} from '@/lib/brand-mark';

describe('Dataset integrity', () => {
  it('validates 150+ running shoes with consId, sizingAdvice, heavyRunnerFriendly, and explicit price ranges', () => {
    const parsed = RunningShoesArraySchema.parse(RUNNING_SHOES);
    expect(parsed.length).toBeGreaterThanOrEqual(150);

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
    expect(plateCounts.any).toBe(ACTIVE_RUNNING_SHOES.length);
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
  it('builds clean Shopee search fallback without official_mall=1 or original, plus other marketplace links', () => {
    const shoe = getShoeBySlug('ortuseight-hyperblast-2-0')!;
    const shopee = getShopeeLink(shoe);
    expect(shopee).toContain('https://shopee.co.id/search?keyword=');
    expect(shopee).not.toContain('official_mall=1');
    expect(shopee.toLowerCase()).not.toContain('original');
    expect(getTokopediaLink(shoe)).toContain('shop_tier=2');
    expect(getBlibliLink(shoe)).toContain('official=true');
    expect(getTikTokShopLink(shoe)).toContain('https://www.tiktok.com/search?q=');
    expect(getOfficialStoreLink(shoe)).toContain('https://ortuseight.com');
  });

  it('maps 147+ shoes to s.shopee.co.id Official Store affiliate URLs and routes Brooks/On to Sport Station', () => {
    const mapped = RUNNING_SHOES.filter((s) =>
      getShopeeOfficialStoreLink(s)?.startsWith('https://s.shopee.co.id/')
    );
    expect(mapped.length).toBeGreaterThanOrEqual(147);

    expect(getShopeeOfficialStoreLink(getShoeBySlug('ortuseight-hyperblast-2-1')!)).toBe(
      'https://s.shopee.co.id/AKdGqB5vSV'
    );
    expect(getShopeeOfficialStoreLink(getShoeBySlug('asics-novablast-5')!)).toBe(
      'https://s.shopee.co.id/3VmwhOXXSX'
    );
    expect(getShopeeOfficialStoreLink(getShoeBySlug('kanky-story-honjo')!)).toBe(
      'https://s.shopee.co.id/20y8ui1kyO'
    );
    expect(getShopeeOfficialStoreLink(getShoeBySlug('kiprun-jogflow-190-1')!)).toBe(
      'https://s.shopee.co.id/3qPn8I9h7A'
    );

    const brooks = getShoeBySlug('brooks-ghost-16')!;
    const onShoe = getShoeBySlug('on-cloudmonster-2')!;
    expect(getShopeeOfficialStoreLink(brooks)).toBeNull();
    expect(getShopeeOfficialStoreLink(onShoe)).toBeNull();
    expect(getShopeeAuthorizedStoreLink(brooks)).toEqual({
      url: 'https://s.shopee.co.id/6VQYH2N0l6',
      storeName: 'Sport Station Shopee',
    });
    expect(getShopeeAuthorizedStoreLink(onShoe)).toEqual({
      url: 'https://s.shopee.co.id/6VQYH2N0l6',
      storeName: 'Sport Station Shopee',
    });
    expect(getShopeeAuthorizedStoreLink(getShoeBySlug('asics-novablast-5')!)).toBeNull();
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

describe('Map camera zoom, pan, and pinch math', () => {
  const width = 1000;
  const height = 600;

  it('clamps scale and translation within viewport bounds', () => {
    expect(clampCamera({ scale: 0.5, tx: 50, ty: 50 }, width, height)).toEqual(DEFAULT_MAP_CAMERA);
    expect(clampCamera({ scale: 1, tx: -120, ty: -80 }, width, height)).toEqual(DEFAULT_MAP_CAMERA);

    const overZoom = clampCamera({ scale: MAP_MAX_ZOOM + 5, tx: 200, ty: -20000 }, width, height);
    expect(MAP_MAX_ZOOM).toBeGreaterThanOrEqual(10);
    expect(overZoom.scale).toBe(MAP_MAX_ZOOM);
    expect(overZoom.tx).toBe(0);
    expect(overZoom.ty).toBe(height * (1 - MAP_MAX_ZOOM));

    expect(clampCamera({ scale: -2, tx: 0, ty: 0 }, width, height).scale).toBe(MAP_MIN_ZOOM);
  });

  it('keeps the focal world coordinate invariant when zooming at a point', () => {
    const focalX = 320;
    const focalY = 210;
    const start = { scale: 1, tx: 0, ty: 0 };
    const zoomed = zoomCameraAtPoint(start, 2, focalX, focalY, width, height);

    const wxBefore = (focalX - start.tx) / start.scale;
    const wyBefore = (focalY - start.ty) / start.scale;
    const wxAfter = (focalX - zoomed.tx) / zoomed.scale;
    const wyAfter = (focalY - zoomed.ty) / zoomed.scale;

    expect(wxAfter).toBeCloseTo(wxBefore, 6);
    expect(wyAfter).toBeCloseTo(wyBefore, 6);
  });

  it('pans safely and clamps at edges', () => {
    const zoomed = zoomCameraAtPoint(DEFAULT_MAP_CAMERA, 2, 500, 300, width, height);
    const panned = panCamera(zoomed, 100, -50, width, height);
    expect(panned.tx).toBeCloseTo(zoomed.tx + 100, 6);
    expect(panned.ty).toBeCloseTo(zoomed.ty - 50, 6);

    const clampedRight = panCamera(zoomed, 5000, 5000, width, height);
    expect(clampedRight.tx).toBe(0);
    expect(clampedRight.ty).toBe(0);
  });

  it('handles simultaneous pinch zoom and two-finger pan with midpoint invariance', () => {
    const startMidX = 400;
    const startMidY = 250;
    const currMidX = 450;
    const currMidY = 290;
    const pinched = pinchCamera(
      DEFAULT_MAP_CAMERA,
      startMidX,
      startMidY,
      100,
      currMidX,
      currMidY,
      200,
      width,
      height
    );

    expect(pinched.scale).toBeCloseTo(2, 6);
    const projected = projectPercentToPx(
      (startMidX / width) * 100,
      (startMidY / height) * 100,
      width,
      height,
      pinched
    );
    expect(projected.x).toBeCloseTo(currMidX, 4);
    expect(projected.y).toBeCloseTo(currMidY, 4);

    // Clamps extreme pinch
    const extreme = pinchCamera(DEFAULT_MAP_CAMERA, 500, 300, 50, 500, 300, 1000, width, height);
    expect(extreme.scale).toBe(MAP_MAX_ZOOM);
  });

  it('projects percentage coordinates accurately into screen pixels', () => {
    const cam = { scale: 2, tx: -300, ty: -150 };
    const p = projectPercentToPx(50, 50, width, height, cam);
    expect(p.x).toBeCloseTo(700, 6);
    expect(p.y).toBeCloseTo(450, 6);
  });
});

describe('Price history simulator & analyzer', () => {
  it('generates deterministic histories across repeated calls', () => {
    const shoe = getShoeBySlug('ortuseight-hyperblast-2-1')!;
    const first = generateSimulatedPriceHistory(shoe, 180);
    const second = generateSimulatedPriceHistory(shoe, 180);
    expect(first).toEqual(second);
    expect(first.length).toBe(180);
    expect(first[first.length - 1].date).toBe('2026-12-28');
  });

  it('respects window sizes, price clamping, and invariant ordering across all 125 shoes', () => {
    const windows = [
      { key: '30d' as const, days: 30 },
      { key: '90d' as const, days: 90 },
      { key: '180d' as const, days: 180 },
    ];

    for (const shoe of RUNNING_SHOES) {
      const { min, max } = getEstimatedPriceRange(shoe);
      for (const win of windows) {
        const analysis = getShoePriceHistory(shoe, win.key);
        expect(analysis.points.length).toBe(win.days);
        expect(analysis.lowestPrice).toBeGreaterThanOrEqual(min);
        expect(analysis.highestPrice).toBeLessThanOrEqual(max);
        expect(analysis.lowestPrice).toBeLessThanOrEqual(analysis.averagePrice);
        expect(analysis.averagePrice).toBeLessThanOrEqual(analysis.highestPrice);
        expect(analysis.points.every((p) => p.priceIdr >= min && p.priceIdr <= max)).toBe(true);
      }
    }
  });

  it('produces all 3 verdict types across catalog and includes key Indonesian promo events in 90d', () => {
    const verdicts = new Set(RUNNING_SHOES.map((shoe) => getShoePriceHistory(shoe, '90d').verdict));
    expect(verdicts.has('great_deal')).toBe(true);
    expect(verdicts.has('fair_price')).toBe(true);
    expect(verdicts.has('wait_promo')).toBe(true);

    const sample90 = getShoePriceHistory(getShoeBySlug('ortuseight-hyperblast-2-1')!, '90d');
    const events = new Set(sample90.points.map((p) => p.event).filter(Boolean));
    expect(events.has('Harbolnas 12.12')).toBe(true);
    expect(events.has('Promo 11.11')).toBe(true);
  });

  it('flips verdict to great_deal on simulated drop and flags aggressive below-low targets', () => {
    const shoe = getShoeBySlug('asics-novablast-5')!;
    const base = getShoePriceHistory(shoe, '90d');

    const droppedTarget = Math.max(100_000, base.lowestPrice - 50_000);
    const simulated = getShoePriceHistory(shoe, '90d', droppedTarget);
    expect(simulated.verdict).toBe('great_deal');
    expect(simulated.currentPrice).toBe(droppedTarget);

    const reachedEval = evaluateTargetPrice(simulated, droppedTarget);
    expect(reachedEval.status).toBe('reached');
    expect(reachedEval.alreadyReached).toBe(true);

    const aggressiveEval = evaluateTargetPrice(base, Math.max(50_000, base.lowestPrice - 100_000));
    expect(aggressiveEval.status).toBe('aggressive');
    expect(aggressiveEval.historicalHits).toBe(0);
    expect(aggressiveEval.lastHitDateLabel).toBeNull();
  });
});

describe('Threads-inspired filters & beginner pace insights', () => {
  it('detects dark colorways and standing/gym friendly shoes accurately', () => {
    const skechers = getShoeBySlug('skechers-max-cushioning-elite-2-0')!;
    const kanky = getShoeBySlug('kanky-story-nobeta')!;
    const fuuto = getShoeBySlug('910-nineten-fuuto-revenge')!;
    const sombra = getShoeBySlug('unerd-sombra')!;
    const anta = getShoeBySlug('anta-zone-2-90')!;

    expect(skechers).toBeDefined();
    expect(kanky).toBeDefined();
    expect(fuuto).toBeDefined();
    expect(sombra).toBeDefined();
    expect(anta).toBeDefined();

    expect(isDarkColorway(skechers)).toBe(true);
    expect(isDarkColorway(kanky)).toBe(true);
    expect(isDarkColorway(sombra)).toBe(true);

    expect(isStandingGymFriendly(skechers)).toBe(true);
    expect(isStandingGymFriendly(kanky)).toBe(true);
    expect(isStandingGymFriendly(fuuto)).toBe(true);
    expect(isStandingGymFriendly(sombra)).toBe(true);

    const lightShoe = RUNNING_SHOES.find((s) =>
      /^white/i.test(s.colorway.label)
    );
    if (lightShoe) {
      expect(isDarkColorway(lightShoe)).toBe(false);
    }
  });

  it('produces beginner-friendly pace, distance, and activity summaries for all shoes', () => {
    for (const shoe of RUNNING_SHOES) {
      const summary = getBeginnerPaceSummary(shoe);
      expect(summary.paceLabel.length).toBeGreaterThan(5);
      expect(summary.distanceLabel.length).toBeGreaterThan(3);
      expect(summary.activityLabel.length).toBeGreaterThan(5);
      expect(summary.shortLine).toBe(`${summary.paceLabel} · ${summary.activityLabel}`);
    }
  });

  it('filters and explains darkColorOnly and standingGymOnly in matchRunningShoes', () => {
    const darkRes = matchRunningShoes(RUNNING_SHOES, {
      terrain: 'road',
      darkColorOnly: true,
    });
    expect(darkRes.results.length).toBeGreaterThan(0);
    expect(darkRes.results.every((r) => isDarkColorway(r.shoe))).toBe(true);
    expect(
      darkRes.results[0].reasons.some((r) => r.toLowerCase().includes('warna gelap'))
    ).toBe(true);

    const standingRes = matchRunningShoes(RUNNING_SHOES, {
      terrain: 'road',
      plate: 'none',
      standingGymOnly: true,
      budgetMax: 1_500_000,
    });
    expect(standingRes.results.length).toBeGreaterThan(0);
    expect(standingRes.results.every((r) => isStandingGymFriendly(r.shoe))).toBe(true);
    expect(
      standingRes.results[0].reasons.some((r) => r.toLowerCase().includes('berdiri lama'))
    ).toBe(true);
  });

  it('round-trips darkColorOnly and standingGymOnly through URL hash and catalog query', () => {
    const answers = {
      terrain: 'road' as const,
      darkColorOnly: true,
      standingGymOnly: true,
    };
    const hash = serializeAnswersToHash(answers);
    expect(hash).toContain('dark=1');
    expect(hash).toContain('dailywear=1');

    const parsed = parseAnswersFromHash(hash);
    expect(parsed.darkColorOnly).toBe(true);
    expect(parsed.standingGymOnly).toBe(true);

    const catalogQuery = answersToCatalogQuery(answers);
    expect(catalogQuery).toContain('dark=1');
    expect(catalogQuery).toContain('dailywear=1');
  });

  it('honors isDarkPhoto, enforces price bounds, and keeps guide local count in sync', () => {
    expect(isDarkColorway(getShoeBySlug('hoka-clifton-9')!)).toBe(false);
    expect(isDarkColorway(getShoeBySlug('adidas-adizero-evo-sl')!)).toBe(false);
    expect(isDarkColorway(getShoeBySlug('asics-gel-nimbus-27')!)).toBe(true);
    expect(isDarkColorway(getShoeBySlug('saucony-triumph-22')!)).toBe(true);
    expect(isDarkColorway(getShoeBySlug('kanky-story-nobeta')!)).toBe(true);
    expect(isDarkColorway(getShoeBySlug('unerd-sombra')!)).toBe(true);
    expect(isDarkColorway(getShoeBySlug('skechers-max-cushioning-elite-2-0')!)).toBe(true);
    expect(isDarkColorway(getShoeBySlug('910-nineten-fuuto-revenge')!)).toBe(true);

    for (const shoe of RUNNING_SHOES) {
      expect(shoe.priceMinIdr).toBeDefined();
      expect(shoe.priceMaxIdr).toBeDefined();
      expect(shoe.priceMinIdr!).toBeLessThanOrEqual(shoe.priceIdr);
      expect(shoe.priceIdr).toBeLessThanOrEqual(shoe.priceMaxIdr!);
    }

    expect(getShoeBySlug('specs-airglide')!.priceIdr).toBeLessThanOrEqual(500_000);

    const localGuide = RUNNING_GUIDES.find((g) => g.slug === 'sepatu-lari-lokal-terbaik')!;
    const localCount = RUNNING_SHOES.filter((s) => s.brandOrigin === 'local').length;
    expect(localGuide).toBeDefined();
    expect(localGuide.heroLead).toContain(`${localCount} model lokal`);
  });

  it('exports valid 1B brand mark paths and spaced brand name', () => {
    expect(BRAND_NAME).toBe('Saran Sepatu');
    expect(BRAND_MARK_UPPER_PATHS.length).toBe(2);
    expect(BRAND_MARK_LOWER_PATHS.length).toBe(2);
    for (const d of [...BRAND_MARK_UPPER_PATHS, ...BRAND_MARK_LOWER_PATHS]) {
      expect(d.trim().startsWith('M ')).toBe(true);
      expect(d.trim().endsWith('Z')).toBe(true);
    }
  });
});

describe('3-step Finder, survey filters, and Mode Adu helpers', () => {
  it('exposes exactly 3 clean Finder steps starting with <= Rp 300rb preset', () => {
    expect(RUNNING_FINDER_STEPS.map((s) => s.id)).toEqual([
      'budgetMax',
      'activity',
      'preferences',
    ]);
    expect(BUDGET_PRESETS[0].value).toBe(300_000);
    expect(BUDGET_PRESETS[0].label).toContain('300rb');
  });

  it('strictly filters by brands (keeping fallback within chosen brand), nonCarbonOnly, and local origin', () => {
    const asicsTight = matchRunningShoes(RUNNING_SHOES, {
      brands: ['ASICS'],
      budgetMax: 500_000,
    });
    expect(asicsTight.results.length).toBeGreaterThan(0);
    expect(asicsTight.results.every((r) => r.shoe.brand === 'ASICS')).toBe(true);
    expect(asicsTight.overBudgetFallback).toBe(true);

    const nonCarbon = matchRunningShoes(RUNNING_SHOES, {
      nonCarbonOnly: true,
      use: 'daily',
      terrain: 'road',
    });
    expect(nonCarbon.results.length).toBeGreaterThan(10);
    expect(nonCarbon.results.every((r) => r.shoe.plate !== 'carbon')).toBe(true);

    const localOnly = matchRunningShoes(RUNNING_SHOES, {
      brandOrigin: 'local',
      budgetMax: 1_000_000,
    });
    expect(localOnly.results.length).toBeGreaterThan(10);
    expect(localOnly.results.every((r) => r.shoe.brandOrigin === 'local')).toBe(true);
  });

  it('round-trips nonCarbonOnly and brands through URL hash and catalog query', () => {
    const answers = {
      budgetMax: 1_000_000,
      nonCarbonOnly: true,
      brands: ['ASICS', 'Ortuseight'],
    };
    const hash = serializeAnswersToHash(answers);
    expect(hash).toContain('noncarbon=1');
    expect(hash).toContain('brands=ASICS%2COrtuseight');

    const parsed = parseAnswersFromHash(hash);
    expect(parsed.nonCarbonOnly).toBe(true);
    expect(parsed.brands).toEqual(['ASICS', 'Ortuseight']);

    const catalogQuery = answersToCatalogQuery(answers);
    expect(catalogQuery).toContain('noncarbon=1');
    expect(catalogQuery).toContain('brand=ASICS%2COrtuseight');
  });

  it('computes activity counts including trail and dailywear', () => {
    const counts = getActivityAvailability({}, RUNNING_SHOES);
    expect(counts.daily).toBeGreaterThan(10);
    expect(counts.recovery).toBeGreaterThan(5);
    expect(counts.allrounder).toBeGreaterThan(10);
    expect(counts.dailywear).toBeGreaterThan(5);
    expect(counts.speed).toBeGreaterThan(10);
    expect(counts.trail).toBeGreaterThanOrEqual(12);
  });

  it('builds diverse Mode Adu pool and computes readable spec advantages', () => {
    const output = matchRunningShoes(RUNNING_SHOES, { terrain: 'road' });
    const pool = buildDuelPool(output.results, 6);
    expect(pool.length).toBe(6);
    const uniqueBrands = new Set(pool.map((p) => p.shoe.brand));
    expect(uniqueBrands.size).toBeGreaterThanOrEqual(5);

    const budgetLocal = getShoeBySlug('ortuseight-hyperblast-2-0')!;
    const premiumGlobal = getShoeBySlug('nike-vaporfly-3')!;
    const localAdv = computeDuelAdvantages(budgetLocal, premiumGlobal);
    expect(localAdv.some((a) => a.label.startsWith('Hemat '))).toBe(true);
    expect(localAdv.length).toBeLessThanOrEqual(2);

    const racerAdv = computeDuelAdvantages(premiumGlobal, budgetLocal);
    expect(racerAdv.some((a) => a.label.includes('Lebih Ringan'))).toBe(true);
  });
});

describe('Availability filtering & real price tracker', () => {
  it('excludes discontinued shoes from ACTIVE_RUNNING_SHOES, Finder, Similarity, and Rotation', () => {
    const nanoknit = getShoeBySlug('mills-enermax-nanoknit')!;
    expect(nanoknit.availability).toBe('discontinued');
    expect(nanoknit.replacedBySlug).toBe('mills-enermax-stream');
    expect(ACTIVE_RUNNING_SHOES.some((s) => s.slug === 'mills-enermax-nanoknit')).toBe(false);

    const finderRes = matchRunningShoes(RUNNING_SHOES, { budgetMax: 500_000, use: 'daily' });
    expect(finderRes.results.some((r) => r.shoe.slug === 'mills-enermax-nanoknit')).toBe(false);

    const similarRes = findSimilarShoes(getShoeBySlug('mills-enermax-stream')!, RUNNING_SHOES, {
      limit: 50,
    });
    expect(similarRes.some((r) => r.shoe.slug === 'mills-enermax-nanoknit')).toBe(false);

    const rotationRes = buildShoeRotations(RUNNING_SHOES, {
      totalBudget: 900_000,
      preset: 'daily-speed',
      brandMix: 'local',
      limit: 20,
    });
    expect(
      rotationRes.pairs.some(
        (p) =>
          p.slotA.shoe.slug === 'mills-enermax-nanoknit' ||
          p.slotB.shoe.slug === 'mills-enermax-nanoknit'
      )
    ).toBe(false);
  });

  it('keeps limited shoes in results with lower score than an equivalent available shoe', () => {
    const haze15 = getShoeBySlug('910-nineten-haze-1-5')!;
    expect(haze15.availability).toBe('limited');
    expect(haze15.replacedBySlug).toBe('910-nineten-haze-2-0');

    const cloneAvailable = { ...haze15, id: 'clone-avail', slug: 'clone-avail', availability: 'available' as const };
    const matched = matchRunningShoes([haze15, cloneAvailable], { use: 'daily', terrain: 'road' });
    const limitedEntry = matched.results.find((r) => r.shoe.slug === haze15.slug)!;
    const availEntry = matched.results.find((r) => r.shoe.slug === cloneAvailable.slug)!;
    expect(limitedEntry).toBeDefined();
    expect(limitedEntry.score).toBeLessThan(availEntry.score);
  });

  it('loads verified real price snapshots and analyzes multi-day real series accurately', () => {
    const trackedCount = RUNNING_SHOES.filter((s) => getRealPriceRecord(s.slug) !== null).length;
    expect(trackedCount).toBeGreaterThan(20);

    // Mizuno Neo Vista must not false-match Neo Vista 2
    expect(getRealPriceRecord('mizuno-neo-vista')).toBeNull();

    // Single snapshot should not claim chart history; 2+ distinct dates enable real charts
    const omega = getShoeBySlug('mills-treximo-omega')!;
    expect(getRealPriceRecord(omega.slug)).not.toBeNull();
    const omegaPoints = getRealPriceHistoryPoints(omega.slug);
    expect(omegaPoints.length).toBeGreaterThanOrEqual(1);
    expect(hasRealPriceHistory(omega.slug)).toBe(omegaPoints.length >= 2);
    expect(hasRealPriceHistory('non-existent-slug')).toBe(false);

    const syntheticRealSeries = [
      { date: '2026-12-20', label: '20 Des', fullDateLabel: '20 Des 2026', priceIdr: 550_000 },
      { date: '2026-12-25', label: '25 Des', fullDateLabel: '25 Des 2026', priceIdr: 499_000 },
      { date: '2026-12-30', label: '30 Des', fullDateLabel: '30 Des 2026', priceIdr: 449_000 },
    ];
    const analysis = analyzePriceHistory(syntheticRealSeries, '30d', undefined, {
      isSimulated: false,
      sourceLabel: 'Web Resmi Brand',
    });
    expect(analysis.isSimulated).toBe(false);
    expect(analysis.sourceLabel).toBe('Web Resmi Brand');
    expect(analysis.lowestPrice).toBe(449_000);
    expect(analysis.highestPrice).toBe(550_000);
    expect(analysis.averagePrice).toBe(499_333);
    expect(analysis.verdict).toBe('great_deal');
  });
});

describe('Admin price logger pure helpers', () => {
  it('parses Android Web Share Target Shopee payload into URL, price hint, and matched slug', () => {
    const parsed = parseSharedShopeeInput(
      {
        title: 'Cek Ortuseight Hyperblast 2.1 Original',
        text: 'Promo hari ini cuma Rp 549.000! https://s.shopee.co.id/abc123XYZ.',
        url: '',
      },
      RUNNING_SHOES
    );
    expect(parsed.shopeeUrl).toBe('https://s.shopee.co.id/abc123XYZ');
    expect(parsed.priceHintIdr).toBe(549_000);
    expect(parsed.matchedSlug).toBe('ortuseight-hyperblast-2-1');
  });

  it('merges admin drafts cleanly, preserving older history, preferring shopee_manual, and keeping price invariants', () => {
    const shoe = getShoeBySlug('mills-treximo-omega')!;
    const testDate = shoe.priceUpdatedAt ?? '2026-12-31';
    const baseSnapshots = {
      schemaVersion: 1,
      lastRunAt: `${testDate}T00:00:00Z`,
      bySlug: {
        [shoe.slug]: {
          latest: {
            date: testDate,
            priceIdr: 244_300,
            regularPriceIdr: 349_000,
            source: 'official_web' as const,
            inStock: true,
          },
          history: [
            {
              date: testDate,
              priceIdr: 244_300,
              regularPriceIdr: 349_000,
              source: 'official_web' as const,
              inStock: true,
            },
          ],
        },
      },
    };

    const { nextShoes, nextSnapshots, appliedCount } = mergeAdminDrafts(
      RUNNING_SHOES,
      baseSnapshots,
      [
        {
          slug: shoe.slug,
          date: testDate,
          priceIdr: 229_000,
          regularPriceIdr: 349_000,
          source: 'shopee_manual',
          inStock: true,
          shopeeUrl: 'https://s.shopee.co.id/testOmega123',
          availability: 'available',
          note: 'Flash Sale',
          updatedAtIso: `${testDate}T10:00:00Z`,
        },
      ]
    );

    expect(appliedCount).toBe(1);
    const updatedShoe = nextShoes.find((s) => s.slug === shoe.slug)!;
    expect(updatedShoe.buyLinks.shopeeUrl).toBe('https://s.shopee.co.id/testOmega123');
    expect(updatedShoe.priceSource).toBe('shopee_manual');
    if (updatedShoe.priceMinIdr !== undefined) {
      expect(updatedShoe.priceMinIdr).toBeLessThanOrEqual(updatedShoe.priceIdr);
    }
    if (updatedShoe.priceMaxIdr !== undefined) {
      expect(updatedShoe.priceMaxIdr).toBeGreaterThanOrEqual(updatedShoe.priceIdr);
    }

    const updatedRec = nextSnapshots.bySlug[shoe.slug];
    expect(updatedRec.history.length).toBe(2);
    expect(updatedRec.latest.source).toBe('shopee_manual');
    expect(updatedRec.latest.priceIdr).toBe(229_000);
  });

  it('exports RFC-4180 escaped CSV and builds active Shopee priority queue excluding discontinued', () => {
    const csv = draftsToCsv([
      {
        slug: 'ortuseight-hyperblast-2-1',
        date: '2026-12-31',
        priceIdr: 549_000,
        regularPriceIdr: 649_000,
        source: 'shopee_manual',
        inStock: true,
        shopeeUrl: 'https://s.shopee.co.id/xyz',
        availability: 'available',
        note: 'Payday, "Live" Promo',
        updatedAtIso: '2026-12-31T00:00:00Z',
      },
    ]);
    const lines = csv.split('\n');
    expect(lines[0]).toBe(
      'slug,date,priceIdr,regularPriceIdr,source,inStock,shopeeUrl,availability,replacedBySlug,note'
    );
    expect(lines[1]).toContain('"Payday, ""Live"" Promo"');

    const queue = getPriorityQueueShoes(RUNNING_SHOES, {}, 'priority_shopee');
    expect(queue.some((s) => s.slug === 'mills-enermax-nanoknit')).toBe(false);
    expect(queue.length).toBeGreaterThan(100);
  });

  it('classifies Shopee affiliate links separately from plain Shopee product URLs', () => {
    expect(isShopeeAffiliateUrl('https://s.shopee.co.id/abc123')).toBe(true);
    expect(isShopeeAffiliateUrl('https://shope.ee/xyz789')).toBe(true);
    expect(
      isShopeeAffiliateUrl('https://shopee.co.id/item-i.1.2?utm_medium=affiliates&af_siteid=1')
    ).toBe(true);
    expect(
      isShopeeAffiliateUrl('https://shopee.co.id/Ortuseight-Hyperblast-2.1-i.123.456?sp_atk=abc')
    ).toBe(false);

    expect(
      isPlainShopeeProductUrl('https://shopee.co.id/Ortuseight-Hyperblast-2.1-i.123.456?sp_atk=abc')
    ).toBe(true);
    expect(isPlainShopeeProductUrl('https://m.shopee.co.id/product-i.12.34')).toBe(true);
    expect(isPlainShopeeProductUrl('https://s.shopee.co.id/abc123')).toBe(false);
    expect(isPlainShopeeProductUrl('https://www.kanky.com/products/123')).toBe(false);
  });

  it('parses Brave Bookmarklet params, strips tracking noise, and matches via URL slug fallback', () => {
    const parsed = parseSharedShopeeInput(
      {
        from: 'bookmarklet',
        title: 'Jual Sepatu Lari Terbaik | Shopee Indonesia',
        price: '549000',
        regularPrice: '699000',
        stock: 'out',
        url: 'https://shopee.co.id/Ortuseight-Hyperblast-2.1-i.12345.67890?sp_atk=noise&xptdk=123',
      },
      RUNNING_SHOES
    );
    expect(parsed.matchedSlug).toBe('ortuseight-hyperblast-2-1');
    expect(parsed.priceHintIdr).toBe(549_000);
    expect(parsed.regularPriceHintIdr).toBe(699_000);
    expect(parsed.availabilityHint).toBe('discontinued');
    expect(parsed.sourceHint).toBe('shopee_manual');
    expect(parsed.shopeeUrl).toBeUndefined();
    expect(parsed.productUrl).toBe(
      'https://shopee.co.id/Ortuseight-Hyperblast-2.1-i.12345.67890'
    );
  });

  it('never overwrites an existing s.shopee.co.id affiliate link with a plain Shopee URL', () => {
    const target = getShoeBySlug('ortuseight-hyperblast-2-1')!;
    const shoesWithAffiliate = RUNNING_SHOES.map((s) =>
      s.slug === target.slug
        ? { ...s, buyLinks: { ...s.buyLinks, shopeeUrl: 'https://s.shopee.co.id/KEEP_ME' } }
        : s
    );
    const { nextShoes, nextSnapshots, appliedCount } = mergeAdminDrafts(
      shoesWithAffiliate,
      { schemaVersion: 1, lastRunAt: '2026-12-30T00:00:00Z', bySlug: {} },
      [
        {
          slug: target.slug,
          date: '2026-12-31',
          priceIdr: 549_000,
          regularPriceIdr: 649_000,
          source: 'shopee_manual',
          inStock: true,
          productUrl: 'https://shopee.co.id/Ortuseight-Hyperblast-2.1-i.11.22?sp_atk=x',
          shopeeUrl: 'https://shopee.co.id/Ortuseight-Hyperblast-2.1-i.11.22?sp_atk=y',
          availability: 'available',
          updatedAtIso: '2026-12-31T08:00:00Z',
        },
      ]
    );
    expect(appliedCount).toBe(1);
    const updatedShoe = nextShoes.find((s) => s.slug === target.slug)!;
    expect(updatedShoe.buyLinks.shopeeUrl).toBe('https://s.shopee.co.id/KEEP_ME');
    expect(nextSnapshots.bySlug[target.slug].latest.productUrl).toBe(
      'https://shopee.co.id/Ortuseight-Hyperblast-2.1-i.11.22'
    );
  });

  it('builds a compact, safe, parseable Brave Mobile bookmarklet URL', () => {
    const code = buildBraveBookmarkletCode('https://saransepatu.id');
    expect(code.startsWith('javascript:')).toBe(true);
    expect(code.includes('\n')).toBe(false);
    expect(code.includes('//')).toBe(false);
    expect(code.includes('%')).toBe(false);
    expect(code.includes('[.,]0+$')).toBe(false);
    expect(code.includes('[|-–—]')).toBe(false);
    expect(Buffer.byteLength(code, 'utf8')).toBeLessThan(2048);
    expect(() => new Function(code.slice('javascript:'.length))).not.toThrow();
  });
});

describe('Floating dock hover anchoring & dynamic budget price domain', () => {
  it('anchors hover popover near left/right edges and strictly clamps vertically inside effectiveHeight', () => {
    const leftShoe = computeHoverPopoverPosition({
      anchorX: 180,
      anchorY: 300,
      stageWidth: 1440,
      effectiveHeight: 620,
      cardWidth: 272,
      cardHeight: 168,
      gap: 22,
      margin: 12,
    });
    expect(leftShoe.side).toBe('right');
    expect(leftShoe.left).toBe(202);
    expect(leftShoe.top).toBeGreaterThanOrEqual(12);
    expect(leftShoe.top + 168).toBeLessThanOrEqual(620 - 12);

    const rightShoe = computeHoverPopoverPosition({
      anchorX: 1320,
      anchorY: 590,
      stageWidth: 1440,
      effectiveHeight: 620,
      cardWidth: 272,
      cardHeight: 168,
      gap: 22,
      margin: 12,
    });
    expect(rightShoe.side).toBe('left');
    expect(rightShoe.left + 272).toBeLessThan(1320);
    expect(rightShoe.top).toBe(620 - 168 - 12);

    const topShoe = computeHoverPopoverPosition({
      anchorX: 400,
      anchorY: 20,
      stageWidth: 1440,
      effectiveHeight: 620,
      cardWidth: 272,
      cardHeight: 168,
      gap: 54,
      margin: 12,
    });
    expect(topShoe.side).toBe('right');
    expect(topShoe.left).toBe(454);
    expect(topShoe.top).toBe(12);
  });

  it('focuses price axis domain when budgetMax <= 300k and spreads matched shoes horizontally', () => {
    const defaultDomain = getPriceAxisDomain(null);
    expect(defaultDomain.isFocused).toBe(false);
    expect(defaultDomain.ticks[0].label).toBe('~250rb');
    expect(defaultDomain.ticks[defaultDomain.ticks.length - 1].label).toBe('~4,5 jt');

    const focused300k = getPriceAxisDomain(300_000);
    expect(focused300k.isFocused).toBe(true);
    expect(focused300k.ticks.map((t) => t.label)).toEqual([
      '~200rb',
      '~300rb',
      '~400rb',
      '~500rb',
    ]);

    const output = matchRunningShoes(ACTIVE_RUNNING_SHOES, { budgetMax: 300_000 });
    const nodes = computeMapLayout(ACTIVE_RUNNING_SHOES, output.results, 'price-weight', 300_000);
    const matched = nodes.filter((n) => n.isMatched);
    expect(matched.length).toBeGreaterThan(2);
    const xs = matched.map((n) => n.xPct);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    expect(maxX - minX).toBeGreaterThan(25);
    for (const n of matched) {
      if (n.displayMode === 'compact-dot') {
        expect(n.xPct).toBeGreaterThanOrEqual(8);
        expect(n.xPct).toBeLessThanOrEqual(91);
        expect(n.yPct).toBeGreaterThanOrEqual(13);
        expect(n.yPct).toBeLessThanOrEqual(82);
      }
    }
  });
});






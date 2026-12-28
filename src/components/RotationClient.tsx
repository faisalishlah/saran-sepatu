'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Scale,
  Share2,
  Check,
  Sparkles,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { RUNNING_SHOES } from '@/data/categories/running';
import {
  ROTATION_PRESETS,
  buildShoeRotations,
  formatPairBudgetSummary,
  type RotationBrandMix,
  type RotationPreset,
} from '@/lib/matching/rotation-builder';
import {
  formatIdrShort,
  formatMm,
  formatPriceRange,
  formatWeight,
} from '@/lib/format';
import { getShopeeLink } from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import { useCompare } from '@/context/CompareContext';
import type { RunningShoe } from '@/lib/types';
import { ShoeVisual } from './ShoeVisual';
import { ShoeDetailModal } from './ShoeDetailModal';

const TOTAL_BUDGET_PRESETS = [1_000_000, 1_500_000, 2_500_000, 4_000_000, 6_000_000];

export function RotationClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setCompareList } = useCompare();

  const [totalBudget, setTotalBudget] = useState<number>(2_000_000);
  const [preset, setPreset] = useState<RotationPreset>('daily-speed');
  const [brandMix, setBrandMix] = useState<RotationBrandMix>('any');
  const [wideFoot, setWideFoot] = useState(false);
  const [stabilityNeeded, setStabilityNeeded] = useState(false);
  const [heavyRunner, setHeavyRunner] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activeShoe, setActiveShoe] = useState<RunningShoe | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from URL params (reset absent params to defaults on navigation)
  useEffect(() => {
    const b = searchParams.get('budget');
    const p = searchParams.get('preset');
    const m = searchParams.get('mix');
    const parsedBudget = b ? Number(b) : Number.NaN;
    setTotalBudget(
      Number.isFinite(parsedBudget)
        ? Math.max(600_000, Math.min(6_000_000, parsedBudget))
        : 2_000_000
    );
    setPreset(
      p && ['daily-speed', 'recovery-tempo', 'road-trail'].includes(p)
        ? (p as RotationPreset)
        : 'daily-speed'
    );
    setBrandMix(
      m && ['any', 'local', 'hybrid'].includes(m)
        ? (m as RotationBrandMix)
        : 'any'
    );
    setWideFoot(searchParams.get('wide') === '1');
    setStabilityNeeded(searchParams.get('stable') === '1');
    setHeavyRunner(searchParams.get('heavy') === '1');
    setHydrated(true);
  }, [searchParams]);

  const rotationOutput = useMemo(
    () =>
      buildShoeRotations(RUNNING_SHOES, {
        totalBudget,
        preset,
        brandMix,
        wideFoot,
        stabilityNeeded,
        heavyRunner,
        limit: 5,
      }),
    [totalBudget, preset, brandMix, wideFoot, stabilityNeeded, heavyRunner]
  );

  useEffect(() => {
    if (!hydrated) return;
    trackEvent('rotation_build', {
      totalBudget,
      preset,
      brandMix,
      wideFoot,
      stabilityNeeded,
      heavyRunner,
      pairs: rotationOutput.pairs.length,
    });
  }, [hydrated, totalBudget, preset, brandMix, wideFoot, stabilityNeeded, heavyRunner, rotationOutput.pairs.length]);

  const handleCopyRotationLink = async () => {
    const params = new URLSearchParams();
    params.set('budget', String(totalBudget));
    params.set('preset', preset);
    params.set('mix', brandMix);
    if (wideFoot) params.set('wide', '1');
    if (stabilityNeeded) params.set('stable', '1');
    if (heavyRunner) params.set('heavy', '1');
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      trackEvent('share_link', { source: 'rotation_builder' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleComparePair = (a: RunningShoe, b: RunningShoe) => {
    setCompareList([a.slug, b.slug]);
    trackEvent('compare_open', { count: 2, source: 'rotation_builder' });
    router.push(`/bandingkan/?ids=${a.slug},${b.slug}`);
  };

  return (
    <main className="mx-auto max-w-6xl bg-white px-4 pb-28 pt-6 sm:px-6 md:pb-24">
      {/* Clean Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-black/[0.06] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            Rotasi 2 Sepatu
          </h1>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            href="/panduan/sepatu-marathon-pemula"
            className="inline-flex h-9 items-center justify-center rounded-full bg-[#F5F5F7] px-4 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
          >
            Panduan
          </Link>
          <button
            type="button"
            onClick={handleCopyRotationLink}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#1D1D1F] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#FF4D1C]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#34D399]" /> : <Share2 className="h-3.5 w-3.5" />}
            {copied ? 'Tersalin' : 'Salin Link'}
          </button>
        </div>
      </div>

      {/* Controls Studio Panel */}
      <section className="mt-6 rounded-[28px] bg-[#F5F5F7] p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Total Budget */}
          <div className="lg:col-span-5">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="rotation-budget" className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                Total Budget
              </label>
              <span className="font-mono-nums text-lg font-bold text-[#FF4D1C]">
                ≤ ~{formatIdrShort(totalBudget)}
              </span>
            </div>
            <input
              id="rotation-budget"
              type="range"
              min={600_000}
              max={6_000_000}
              step={100_000}
              value={totalBudget}
              onChange={(e) => setTotalBudget(Number(e.target.value))}
              className="budget-slider mt-3 w-full"
            />
            <div className="mt-3 grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap">
              {TOTAL_BUDGET_PRESETS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTotalBudget(val)}
                  className={`inline-flex min-h-[34px] items-center justify-center whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-colors sm:px-3 ${
                    totalBudget === val
                      ? 'bg-[#1D1D1F] text-white'
                      : 'bg-white text-[#424245] hover:bg-black/[0.06]'
                  }`}
                >
                  ≤ {formatIdrShort(val)}
                </button>
              ))}
            </div>
          </div>

          {/* Preset Selector */}
          <div className="lg:col-span-7">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
              Jenis Rotasi
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {ROTATION_PRESETS.map((p) => {
                const active = preset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p.id)}
                    className={`rounded-[20px] p-3.5 text-left transition-all ${
                      active
                        ? 'bg-white ring-[1.5px] ring-[#FF4D1C] shadow-[0_6px_20px_rgba(255,77,28,0.1)]'
                        : 'bg-white/75 hover:bg-white'
                    }`}
                  >
                    <div className={`text-xs font-bold ${active ? 'text-[#FF4D1C]' : 'text-[#1D1D1F]'}`}>
                      {p.label}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#6E6E73]">
                      {p.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Brand Mix & Posture Toggles */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-black/[0.06] pt-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'any', label: 'Semua' },
              { id: 'local', label: 'Full Lokal' },
              { id: 'hybrid', label: 'Hybrid' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setBrandMix(m.id as RotationBrandMix)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  brandMix === m.id
                    ? 'bg-[#FF4D1C] text-white'
                    : 'bg-white text-[#424245] hover:bg-black/[0.05]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-[#1D1D1F]">
              <input
                type="checkbox"
                checked={wideFoot}
                onChange={(e) => setWideFoot(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#FF4D1C]"
              />
              Lebar
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-[#1D1D1F]">
              <input
                type="checkbox"
                checked={stabilityNeeded}
                onChange={(e) => setStabilityNeeded(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#FF4D1C]"
              />
              Stabil
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-[#1D1D1F]">
              <input
                type="checkbox"
                checked={heavyRunner}
                onChange={(e) => setHeavyRunner(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#FF4D1C]"
              />
              BB &gt; 80kg
            </label>
          </div>
        </div>
      </section>

      {/* Over-budget notice */}
      {rotationOutput.overBudgetFallback && (
        <div className="mt-5 flex items-center gap-2.5 rounded-[20px] bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
          <div>
            Opsi termurah mulai <strong>{formatIdrShort(rotationOutput.minPossibleBudget)}</strong>. Menampilkan pasangan terdekat.
          </div>
        </div>
      )}

      {/* Results List */}
      <div className="mt-6 space-y-4">
        {rotationOutput.pairs.length === 0 ? (
          <div className="rounded-[28px] bg-[#F5F5F7] px-6 py-12 text-center">
            <p className="font-display text-base font-bold text-[#1D1D1F]">
              Tidak ada kombinasi rotasi yang cocok dengan filter ini.
            </p>
            <button
              type="button"
              onClick={() => {
                setTotalBudget(2_000_000);
                setBrandMix('any');
                setWideFoot(false);
                setStabilityNeeded(false);
                setHeavyRunner(false);
                router.replace('/rotasi/', { scroll: false });
              }}
              className="mt-4 rounded-full bg-[#1D1D1F] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#FF4D1C]"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          rotationOutput.pairs.map((pair, idx) => (
            <article
              key={pair.id}
              className={`overflow-hidden rounded-[28px] bg-white p-4 transition-all hover:shadow-[0_14px_34px_rgba(0,0,0,0.08)] sm:p-5 ${
                idx === 0 ? 'ring-[1.5px] ring-[#FF4D1C]/50' : 'ring-1 ring-black/[0.06]'
              }`}
            >
              {/* Card Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.05] pb-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-0.5 font-mono-nums text-xs font-bold ${
                      idx === 0 ? 'bg-[#FF4D1C] text-white' : 'bg-[#F5F5F7] text-[#1D1D1F]'
                    }`}
                  >
                    #{idx + 1} · {pair.synergyScore}%
                  </span>
                  {pair.badges.slice(0, 2).map((b) => (
                    <span
                      key={b}
                      className="rounded-full bg-[#F5F5F7] px-2.5 py-0.5 text-[10.5px] font-medium text-[#424245]"
                    >
                      {b}
                    </span>
                  ))}
                </div>

                <div className="text-left sm:text-right">
                  <div className="font-mono-nums text-base font-bold text-[#1D1D1F]">
                    {formatPairBudgetSummary(pair)}
                  </div>
                  {pair.savingsVsGlobalAvg >= 500_000 && (
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#047857]">
                      <Sparkles className="h-3 w-3" />
                      Hemat ~{formatIdrShort(pair.savingsVsGlobalAvg)}
                    </div>
                  )}
                </div>
              </div>

              {/* 2 Shoe Slots */}
              <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {[pair.slotA, pair.slotB].map((slot) => (
                  <div
                    key={slot.shoe.id}
                    className="flex items-center gap-3 rounded-[22px] bg-[#F5F5F7] p-3 sm:gap-3.5 sm:p-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveShoe(slot.shoe)}
                      aria-label={`Detail ${slot.shoe.brand} ${slot.shoe.name}`}
                      className="flex h-[72px] w-24 shrink-0 items-center justify-center rounded-2xl bg-white p-2 transition-transform hover:scale-105 sm:h-20 sm:w-28"
                    >
                      <ShoeVisual shoe={slot.shoe} showShadow={false} className="h-full w-full" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                        <span className="truncate">{slot.roleLabel}</span>
                        {slot.shoe.brandOrigin === 'local' && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#059669]" />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveShoe(slot.shoe)}
                        title={`${slot.shoe.brand} ${slot.shoe.name}`}
                        className="mt-0.5 block max-w-full truncate text-left font-display text-sm font-bold text-[#1D1D1F] hover:text-[#FF4D1C]"
                      >
                        {slot.shoe.brand} {slot.shoe.name}
                      </button>
                      <div className="font-mono-nums text-xs font-bold text-[#FF4D1C]">
                        {formatPriceRange(slot.shoe)}
                      </div>
                      <div className="mt-0.5 font-mono-nums text-[10.5px] text-[#6E6E73]">
                        {formatWeight(slot.shoe.weightGrams)} · {formatMm(slot.shoe.dropMm)} ·{' '}
                        {formatMm(slot.shoe.stackHeelMm)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Rationale + Actions */}
              <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <p className="text-xs leading-relaxed text-[#6E6E73]">{pair.rationaleId}</p>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleComparePair(pair.slotA.shoe, pair.slotB.shoe)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D1D1F] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#FF4D1C]"
                  >
                    <Scale className="h-3.5 w-3.5" />
                    Bandingkan
                  </button>
                  <a
                    href={getShopeeLink(pair.slotA.shoe)}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    onClick={() =>
                      trackEvent('affiliate_click', {
                        marketplace: 'shopee',
                        slug: pair.slotA.shoe.slug,
                        source: 'rotation_builder',
                      })
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-full bg-[#F5F5F7] px-3.5 text-xs font-semibold text-[#1D1D1F] hover:bg-[#E8E8ED]"
                  >
                    Shopee · {pair.slotA.shoe.brand}
                    <ExternalLink className="h-3 w-3 text-[#6E6E73]" />
                  </a>
                  <a
                    href={getShopeeLink(pair.slotB.shoe)}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    onClick={() =>
                      trackEvent('affiliate_click', {
                        marketplace: 'shopee',
                        slug: pair.slotB.shoe.slug,
                        source: 'rotation_builder',
                      })
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-full bg-[#F5F5F7] px-3.5 text-xs font-semibold text-[#1D1D1F] hover:bg-[#E8E8ED]"
                  >
                    Shopee · {pair.slotB.shoe.brand}
                    <ExternalLink className="h-3 w-3 text-[#6E6E73]" />
                  </a>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      <ShoeDetailModal shoe={activeShoe} onClose={() => setActiveShoe(null)} />
    </main>
  );
}

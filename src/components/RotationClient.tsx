'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Repeat2,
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
  PRICE_DISCLAIMER_SHORT,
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

  // Hydrate from URL params
  useEffect(() => {
    const b = searchParams.get('budget');
    const p = searchParams.get('preset');
    const m = searchParams.get('mix');
    if (b && !Number.isNaN(Number(b))) {
      setTotalBudget(Math.max(600_000, Math.min(6_000_000, Number(b))));
    }
    if (p && ['daily-speed', 'recovery-tempo', 'road-trail'].includes(p)) {
      setPreset(p as RotationPreset);
    }
    if (m && ['any', 'local', 'hybrid'].includes(m)) {
      setBrandMix(m as RotationBrandMix);
    }
    if (searchParams.get('wide') === '1') setWideFoot(true);
    if (searchParams.get('stable') === '1') setStabilityNeeded(true);
    if (searchParams.get('heavy') === '1') setHeavyRunner(true);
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
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-5 md:flex-row md:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF4D1C]/25 bg-[#FFF1ED] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF4D1C]">
            <Repeat2 className="h-3 w-3" />
            Builder Rotasi 2 Sepatu
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#111318] sm:text-3xl">
            Susun 2 Sepatu Sesuai Total Budget
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#64748B]">
            Dapatkan kombinasi 2 sepatu yang saling melengkapi agar sepatu lomba lebih awet dan kaki terhindar dari cedera. {PRICE_DISCLAIMER_SHORT}.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            href="/panduan/sepatu-marathon-pemula"
            className="inline-flex items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] px-3.5 py-2.5 text-xs font-semibold text-[#334155] transition-colors hover:bg-white hover:text-[#FF4D1C]"
          >
            Panduan Pemula
          </Link>
          <button
            type="button"
            onClick={handleCopyRotationLink}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-bold text-[#111318] transition-colors hover:bg-[#F1F5F9]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#047857]" /> : <Share2 className="h-3.5 w-3.5" />}
            {copied ? 'Link Rotasi Disalin' : 'Salin Link Rotasi'}
          </button>
        </div>
      </div>

      {/* Interactive Controls Panel */}
      <section className="mt-6 rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_28px_rgba(15,23,42,0.04)] sm:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Total Budget */}
          <div className="lg:col-span-5">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="rotation-budget" className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Total Budget (2 Sepatu)
              </label>
              <span className="font-mono-nums text-lg font-extrabold text-[#FF4D1C]">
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
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {TOTAL_BUDGET_PRESETS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTotalBudget(val)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    totalBudget === val
                      ? 'border-[#111318] bg-[#111318] text-white'
                      : 'border-[#E5E7EB] bg-[#F8F9FB] text-[#334155] hover:border-[#CBD5E1]'
                  }`}
                >
                  ≤ {formatIdrShort(val)}
                </button>
              ))}
            </div>
          </div>

          {/* Preset Selector */}
          <div className="lg:col-span-7">
            <div className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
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
                    className={`rounded-2xl border p-3 text-left transition-all ${
                      active
                        ? 'border-[#FF4D1C] bg-[#FFF1ED]/70 ring-1 ring-[#FF4D1C]/20'
                        : 'border-[#E5E7EB] bg-[#F8F9FB] hover:bg-white'
                    }`}
                  >
                    <div className={`text-xs font-extrabold ${active ? 'text-[#FF4D1C]' : 'text-[#111318]'}`}>
                      {p.label}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#64748B]">
                      {p.slotALabel} + {p.slotBLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Brand Mix & Posture Toggles */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#F1F5F9] pt-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Kombinasi Brand:
            </span>
            {[
              { id: 'any', label: 'Semua' },
              { id: 'local', label: 'Full Lokal ID' },
              { id: 'hybrid', label: 'Hybrid (1 Lokal + 1 Global)' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setBrandMix(m.id as RotationBrandMix)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  brandMix === m.id
                    ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                    : 'border-[#E5E7EB] bg-white text-[#334155] hover:bg-[#F8F9FB]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FB] px-3 py-1 text-xs font-semibold text-[#334155]">
              <input
                type="checkbox"
                checked={wideFoot}
                onChange={(e) => setWideFoot(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#FF4D1C]"
              />
              Kaki Lebar
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FB] px-3 py-1 text-xs font-semibold text-[#334155]">
              <input
                type="checkbox"
                checked={stabilityNeeded}
                onChange={(e) => setStabilityNeeded(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#FF4D1C]"
              />
              Flat Foot / Stabil
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FB] px-3 py-1 text-xs font-semibold text-[#334155]">
              <input
                type="checkbox"
                checked={heavyRunner}
                onChange={(e) => setHeavyRunner(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#0284C7]"
              />
              BB &gt; 80 kg
            </label>
          </div>
        </div>
      </section>

      {/* Over-budget notice */}
      {rotationOutput.overBudgetFallback && (
        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            Belum ada pasangan yang masuk total budget <strong>{formatIdrShort(totalBudget)}</strong> untuk kombinasi ini (opsi termurah mulai sekitar{' '}
            <strong>{formatIdrShort(rotationOutput.minPossibleBudget)}</strong>). Menampilkan kombinasi terdekat di bawah ini.
          </div>
        </div>
      )}

      {/* Results List */}
      <div className="mt-6 space-y-4">
        {rotationOutput.pairs.map((pair, idx) => (
          <article
            key={pair.id}
            className={`overflow-hidden rounded-3xl border bg-white p-5 transition-all hover:shadow-[0_12px_32px_rgba(15,23,42,0.06)] ${
              idx === 0 ? 'border-[#FF4D1C]/50 ring-1 ring-[#FF4D1C]/15' : 'border-[#E5E7EB]'
            }`}
          >
            {/* Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono-nums text-xs font-extrabold ${
                    idx === 0 ? 'bg-[#FF4D1C] text-white' : 'bg-[#111318] text-white'
                  }`}
                >
                  Paket #{idx + 1} · Sinergi {pair.synergyScore}%
                </span>
                {pair.badges.map((b) => (
                  <span
                    key={b}
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      b === 'Masuk saat Promo'
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : b === 'Full Lokal ID'
                        ? 'border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                        : b === 'Ramah BB >80kg'
                        ? 'border-sky-300 bg-sky-50 text-sky-800'
                        : 'border-[#E5E7EB] bg-[#F8F9FB] text-[#334155]'
                    }`}
                  >
                    {b}
                  </span>
                ))}
              </div>

              <div className="text-left sm:text-right">
                <div className="font-mono-nums text-base font-extrabold text-[#111318]">
                  Total: {formatPairBudgetSummary(pair)}
                </div>
                {pair.savingsVsGlobalAvg >= 500_000 && (
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold text-[#047857]">
                    <Sparkles className="h-3 w-3" />
                    Hemat ~{formatIdrShort(pair.savingsVsGlobalAvg)} vs 2 sepatu global
                  </div>
                )}
              </div>
            </div>

            {/* 2 Shoe Slots */}
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              {[pair.slotA, pair.slotB].map((slot) => (
                <div
                  key={slot.shoe.id}
                  className="flex items-center gap-3.5 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FB] p-3.5"
                >
                  <button
                    type="button"
                    onClick={() => setActiveShoe(slot.shoe)}
                    className="flex h-20 w-28 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 transition-transform hover:scale-105"
                  >
                    <ShoeVisual shoe={slot.shoe} showShadow={false} className="h-full w-full" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-[#111318] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-white">
                        {slot.roleLabel}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                          slot.shoe.brandOrigin === 'local'
                            ? 'bg-[#ECFDF5] text-[#047857]'
                            : 'bg-white text-[#64748B]'
                        }`}
                      >
                        {slot.shoe.brandOrigin === 'local' ? 'Lokal' : 'Global'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveShoe(slot.shoe)}
                      className="mt-1 block max-w-full truncate text-left font-display text-sm font-extrabold text-[#111318] hover:text-[#FF4D1C]"
                    >
                      {slot.shoe.brand} {slot.shoe.name}
                    </button>
                    <div className="font-mono-nums text-xs font-bold text-[#FF4D1C]">
                      {formatPriceRange(slot.shoe)}
                    </div>
                    <div className="mt-0.5 font-mono-nums text-[10.5px] text-[#64748B]">
                      {formatWeight(slot.shoe.weightGrams)} · Drop {formatMm(slot.shoe.dropMm)} · Stack{' '}
                      {formatMm(slot.shoe.stackHeelMm)}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Rationale + Actions */}
            <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <p className="text-xs leading-relaxed text-[#475569]">{pair.rationaleId}</p>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleComparePair(pair.slotA.shoe, pair.slotB.shoe)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#111318] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#FF4D1C]"
                >
                  <Scale className="h-3.5 w-3.5" />
                  Adu di Bandingkan
                </button>
                <a
                  href={getShopeeLink(pair.slotA.shoe)}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9]"
                >
                  Cek {pair.slotA.shoe.brand}
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={getShopeeLink(pair.slotB.shoe)}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9]"
                >
                  Cek {pair.slotB.shoe.brand}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </article>
        ))}
      </div>

      <ShoeDetailModal shoe={activeShoe} onClose={() => setActiveShoe(null)} />
    </main>
  );
}

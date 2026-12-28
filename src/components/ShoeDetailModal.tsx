'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  X,
  ExternalLink,
  Scale,
  Check,
  Shuffle,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  Ruler,
  ShieldCheck,
  Globe,
} from 'lucide-react';
import type { MatchBadge, RunningShoe } from '@/lib/types';
import { ShoeVisual } from './ShoeVisual';
import { ShoeSpecMeters } from './ShoeSpecMeters';
import { PriceHistoryCard } from './PriceHistoryCard';
import { PRICE_HISTORY_ENABLED } from '@/lib/price-history';
import { getBeginnerPaceSummary } from '@/lib/shoe-insights';
import { useCompare } from '@/context/CompareContext';
import {
  getOfficialStoreLink,
  getShopeeLink,
  getTikTokShopLink,
  getTokopediaLink,
} from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import {
  ARCH_SUPPORT_LABELS,
  CUSHIONING_LABELS,
  DATA_LAST_UPDATED_ID,
  FOOT_WIDTH_LABELS,
  PLATE_LABELS,
  PRICE_DISCLAIMER_SHORT,
  SIZING_FIT_LABELS,
  TERRAIN_LABELS,
  USE_CASE_LABELS,
  formatMm,
  formatPriceRange,
  formatWeight,
  getPriceTier,
} from '@/lib/format';

interface ShoeDetailModalProps {
  shoe: RunningShoe | null;
  matchScore?: number;
  matchBadges?: MatchBadge[];
  matchReasons?: string[];
  onClose: () => void;
}

export function ShoeDetailModal({
  shoe,
  matchScore,
  matchBadges,
  matchReasons,
  onClose,
}: ShoeDetailModalProps) {
  const { isInCompare, toggleCompare } = useCompare();
  const [activeTab, setActiveTab] = useState<'overview' | 'specs'>('overview');

  useEffect(() => {
    setActiveTab('overview');
  }, [shoe?.id]);

  useEffect(() => {
    if (!shoe) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onEsc);
    };
  }, [shoe, onClose]);

  if (!shoe) return null;

  const compared = isInCompare(shoe.slug);
  const shopeeUrl = getShopeeLink(shoe);
  const tokopediaUrl = getTokopediaLink(shoe);
  const tiktokUrl = getTikTokShopLink(shoe);
  const officialUrl = getOfficialStoreLink(shoe);
  const priceTier = getPriceTier(shoe.priceIdr);

  const specs = [
    { label: 'Kelas Harga', value: `${priceTier.label} (${formatPriceRange(shoe)})` },
    { label: 'Acuan Berat', value: 'US 9 / EU 42,5 pria' },
    { label: 'Medan', value: shoe.terrain.map((t) => TERRAIN_LABELS[t]).join(', ') },
    { label: 'Tujuan Lari', value: shoe.useCases.map((u) => USE_CASE_LABELS[u]).join(', ') },
    { label: 'Lebar Kaki', value: shoe.footWidth.map((w) => FOOT_WIDTH_LABELS[w]).join(', ') },
    { label: 'Stabilitas', value: ARCH_SUPPORT_LABELS[shoe.archSupport] },
    { label: 'Ramah BB > 80 kg', value: shoe.heavyRunnerFriendly ? 'Ya (Direkomendasikan)' : 'Kurang disarankan' },
    { label: 'Tipe Plat', value: PLATE_LABELS[shoe.plate] },
    { label: 'Midsole / Busa', value: shoe.foamTech },
    { label: 'Material Upper', value: shoe.upperMaterial },
    { label: 'Colorway', value: shoe.colorway.label },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 backdrop-blur-md animate-backdrop-in sm:items-center sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Detail ${shoe.brand} ${shoe.name}`}
    >
      <div
        className="relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] bg-white shadow-[0_24px_80px_rgba(0,0,0,0.24)] ring-1 ring-black/[0.06] animate-sheet-up sm:max-h-[90dvh] sm:rounded-[28px] sm:animate-modal-in subtle-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="apple-glass sticky top-0 z-20">
          <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-3">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#86868B]">
              <span className="inline-flex items-center gap-1.5 text-[#1D1D1F]">
                {shoe.brandOrigin === 'local' && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                )}
                {shoe.brandOrigin === 'local' ? 'Lokal ID' : 'Global'}
              </span>
              <span>·</span>
              <span>{priceTier.label}</span>
              {matchScore !== undefined && (
                <span className="rounded-full bg-[#FF4D1C] px-2 py-0.5 font-mono-nums text-[10.5px] font-bold text-white">
                  {matchScore}%
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#424245] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F]"
              aria-label="Tutup detail sepatu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Mobile-only sticky segmented switcher */}
          <div className="border-b border-black/[0.06] px-4 py-2 sm:hidden">
            <div
              className="grid grid-cols-2 gap-1 rounded-full bg-[#F5F5F7] p-1"
              role="tablist"
              aria-label="Tab detail sepatu"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'overview'}
                onClick={() => setActiveTab('overview')}
                className={`inline-flex h-8 items-center justify-center rounded-full text-xs font-semibold transition-all ${
                  activeTab === 'overview'
                    ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                Ringkasan
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'specs'}
                onClick={() => setActiveTab('specs')}
                className={`inline-flex h-8 items-center justify-center rounded-full text-xs font-semibold transition-all ${
                  activeTab === 'specs'
                    ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                Spek
              </button>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {/* Apple Studio Hero Pedestal */}
          <div className="relative flex items-center justify-center rounded-[28px] bg-[#F5F5F7] px-6 pb-9 pt-8 sm:py-9">
            <div className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-1 font-mono-nums text-[10px] font-semibold text-[#424245] backdrop-blur-xs">
              <span>{shoe.weightGrams}g</span>
              <span className="opacity-35">·</span>
              <span>{shoe.dropMm}mm</span>
              <span className="opacity-35">·</span>
              <span>{shoe.stackHeelMm}mm</span>
            </div>
            {matchBadges?.includes('Masuk saat Promo') && (
              <span className="absolute right-3.5 top-3.5 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-semibold text-amber-800">
                Promo
              </span>
            )}
            <ShoeVisual shoe={shoe} priority className="h-36 w-full max-w-sm sm:h-48" />
            <div className="absolute bottom-3 right-3.5 inline-flex max-w-[calc(100%-1.75rem)] items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-1 backdrop-blur-xs">
              <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                <span
                  className="h-2 w-2 rounded-full ring-1 ring-black/10"
                  style={{ backgroundColor: shoe.colorway.primary }}
                />
                <span
                  className="h-2 w-2 rounded-full ring-1 ring-black/10"
                  style={{ backgroundColor: shoe.colorway.accent }}
                />
                <span
                  className="h-2 w-2 rounded-full ring-1 ring-black/10"
                  style={{ backgroundColor: shoe.colorway.outsole }}
                />
              </span>
              <span className="truncate text-[10px] font-medium text-[#424245]">
                {shoe.colorway.label}
              </span>
            </div>
          </div>

          {/* Title & price */}
          <div className="mt-5 flex flex-col justify-between gap-1.5 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
                {shoe.brand}
              </p>
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F]">
                {shoe.name}
              </h2>
            </div>
            <div className="font-mono-nums text-xl font-bold text-[#1D1D1F] sm:text-right">
              {formatPriceRange(shoe)}
            </div>
          </div>

          {/* OVERVIEW TAB */}
          <div className={activeTab === 'overview' ? 'block' : 'hidden sm:block'}>
            <p className="mt-2.5 text-sm leading-relaxed text-[#424245]">{shoe.summaryId}</p>
            {(() => {
              const paceSummary = getBeginnerPaceSummary(shoe);
              return (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-semibold text-[#1D1D1F]">
                    {paceSummary.paceLabel}
                  </span>
                  <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-medium text-[#424245]">
                    {paceSummary.distanceLabel}
                  </span>
                  <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-medium text-[#424245]">
                    {paceSummary.activityLabel}
                  </span>
                </div>
              );
            })()}

            {/* Match reasons */}
            {matchReasons && matchReasons.length > 0 && (
              <div className="mt-4 rounded-[20px] bg-[#FFF4F0] p-3.5">
                <ul className="space-y-1.5">
                  {matchReasons.map((reason) => (
                    <li key={reason} className="flex items-start gap-2 text-xs font-medium text-[#1D1D1F]">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF4D1C]" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Price History Simulation (gated until live API data is connected) */}
            {PRICE_HISTORY_ENABLED && (
              <div className="mt-4">
                <PriceHistoryCard shoe={shoe} variant="compact" />
              </div>
            )}

            {/* Primary Affiliate Buy CTAs */}
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <a
                href={shopeeUrl}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={() =>
                  trackEvent('affiliate_click', {
                    marketplace: 'shopee',
                    slug: shoe.slug,
                    brand: shoe.brand,
                    priceIdr: shoe.priceIdr,
                  })
                }
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
              >
                Shopee
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={tokopediaUrl}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={() =>
                  trackEvent('affiliate_click', {
                    marketplace: 'tokopedia',
                    slug: shoe.slug,
                    brand: shoe.brand,
                    priceIdr: shoe.priceIdr,
                  })
                }
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#F5F5F7] px-4 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
              >
                Tokopedia
                <ExternalLink className="h-3.5 w-3.5 text-[#86868B]" />
              </a>
              <a
                href={tiktokUrl}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={() =>
                  trackEvent('affiliate_click', {
                    marketplace: 'tiktok',
                    slug: shoe.slug,
                    brand: shoe.brand,
                    priceIdr: shoe.priceIdr,
                  })
                }
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#1D1D1F] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              >
                TikTok Shop
                <ExternalLink className="h-3.5 w-3.5 opacity-80" />
              </a>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[10.5px] text-[#86868B]">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 shrink-0 text-[#059669]" />
                {PRICE_DISCLAIMER_SHORT} · {DATA_LAST_UPDATED_ID}
              </span>
              {officialUrl && (
                <a
                  href={officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackEvent('affiliate_click', {
                      marketplace: 'official_web',
                      slug: shoe.slug,
                      brand: shoe.brand,
                    })
                  }
                  className="inline-flex items-center gap-1 font-medium text-[#1D1D1F] hover:text-[#FF4D1C] hover:underline"
                >
                  <Globe className="h-3 w-3" />
                  Official Web
                </a>
              )}
            </div>

            {/* Action buttons */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleCompare(shoe.slug)}
                className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
                  compared
                    ? 'bg-[#1D1D1F] text-white'
                    : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E8E8ED]'
                }`}
              >
                {compared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
                {compared ? 'Di Bandingkan' : 'Bandingkan'}
              </button>
              <Link
                href={`/mirip/?shoe=${shoe.slug}`}
                onClick={onClose}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#F5F5F7] px-3 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Cari Mirip
              </Link>
              <Link
                href={`/sepatu/${shoe.slug}`}
                onClick={onClose}
                className="inline-flex h-9 items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold text-[#FF4D1C] transition-colors hover:bg-[#FFF1ED]"
              >
                Detail
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Sizing Advice */}
            <div className="mt-4 flex items-start gap-2.5 rounded-[20px] bg-[#F5F5F7] p-3.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#1D1D1F] shadow-xs">
                <Ruler className="h-3.5 w-3.5" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-[#1D1D1F]">
                    {SIZING_FIT_LABELS[shoe.sizingAdvice.fit]}
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#6E6E73]">
                  {shoe.sizingAdvice.noteId}
                </p>
              </div>
            </div>

            {/* Pros & Cons */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-[20px] bg-[#F5F5F7] p-4">
                <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#047857]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Kelebihan
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {shoe.prosId.map((pro) => (
                    <li key={pro} className="flex items-start gap-2 text-xs leading-relaxed text-[#1D1D1F]">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#059669]" />
                      <span>{pro}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[20px] bg-[#F5F5F7] p-4">
                <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Catatan
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {shoe.consId.map((con) => (
                    <li key={con} className="flex items-start gap-2 text-xs leading-relaxed text-[#1D1D1F]">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                      <span>{con}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* TECH SPECS TAB */}
          <div className={activeTab === 'specs' ? 'mt-4 block' : 'mt-5 hidden sm:block'}>
            <ShoeSpecMeters shoe={shoe} />

            {/* 4 highlight spec tiles */}
            <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-[18px] bg-[#F5F5F7] p-3">
                <div className="text-[10.5px] font-medium text-[#86868B]">Berat</div>
                <div className="mt-0.5 font-mono-nums text-sm font-bold text-[#1D1D1F]">
                  {formatWeight(shoe.weightGrams)}
                </div>
              </div>
              <div className="rounded-[18px] bg-[#F5F5F7] p-3">
                <div className="text-[10.5px] font-medium text-[#86868B]">Drop</div>
                <div className="mt-0.5 font-mono-nums text-sm font-bold text-[#1D1D1F]">
                  {formatMm(shoe.dropMm)}
                </div>
              </div>
              <div className="rounded-[18px] bg-[#F5F5F7] p-3">
                <div className="text-[10.5px] font-medium text-[#86868B]">Stack</div>
                <div className="mt-0.5 font-mono-nums text-sm font-bold text-[#1D1D1F]">
                  {formatMm(shoe.stackHeelMm)}
                </div>
              </div>
              <div className="rounded-[18px] bg-[#F5F5F7] p-3">
                <div className="text-[10.5px] font-medium text-[#86868B]">Bantalan</div>
                <div className="mt-0.5 text-sm font-bold text-[#1D1D1F]">
                  {CUSHIONING_LABELS[shoe.cushioning].split(' ')[0]}
                </div>
              </div>
            </div>

            {/* Spec table */}
            <div className="mt-5">
              <dl className="divide-y divide-black/[0.05] rounded-[20px] bg-[#F5F5F7] px-4">
                {specs.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-4 py-2.5 text-xs">
                    <dt className="font-medium text-[#86868B]">{row.label}</dt>
                    <dd className="text-right font-semibold text-[#1D1D1F]">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="mt-4 sm:hidden">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className="inline-flex h-10 w-full items-center justify-center rounded-full bg-[#FF4D1C] px-4 text-xs font-semibold text-white"
              >
                Cek Harga →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

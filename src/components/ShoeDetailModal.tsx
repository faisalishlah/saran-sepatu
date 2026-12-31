'use client';

import React, { useEffect, useRef, useState } from 'react';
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
  Bell,
  BellRing,
} from 'lucide-react';
import type { MatchBadge, RunningShoe } from '@/lib/types';
import { ShoeVisual } from './ShoeVisual';
import { ShoeSpecMeters } from './ShoeSpecMeters';
import { PriceHistoryCard } from './PriceHistoryCard';
import {
  PRICE_HISTORY_ENABLED,
  formatIsoDateId,
  getRealPriceRecord,
} from '@/lib/price-history';
import { getShoeBySlug } from '@/data/categories/running';
import { getBeginnerPaceSummary } from '@/lib/shoe-insights';
import { useCompare } from '@/context/CompareContext';
import { useWatchlist } from '@/context/WatchlistContext';
import {
  getShopeeAuthorizedStoreLink,
  getShopeeLink,
  getShopeeOfficialStoreLink,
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
  const { isWatched, toggleWatch } = useWatchlist();
  const [activeTab, setActiveTab] = useState<'overview' | 'specs'>('overview');
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveTab('overview');
    scrollBodyRef.current?.scrollTo({ top: 0 });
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

  const handleTabChange = (tab: 'overview' | 'specs') => {
    setActiveTab(tab);
    scrollBodyRef.current?.scrollTo({ top: 0 });
  };

  if (!shoe) return null;

  const compared = isInCompare(shoe.slug);
  const watched = isWatched(shoe.slug);
  const shopeeUrl = getShopeeLink(shoe);
  const hasDirectShopeeProduct = Boolean(shoe.buyLinks.shopeeUrl);
  const shopeeOfficialStoreUrl = hasDirectShopeeProduct
    ? null
    : getShopeeOfficialStoreLink(shoe);
  const authorizedStore =
    hasDirectShopeeProduct || shopeeOfficialStoreUrl
      ? null
      : getShopeeAuthorizedStoreLink(shoe);
  const primaryStoreCta = shopeeOfficialStoreUrl
    ? { url: shopeeOfficialStoreUrl, label: 'Official Store Shopee', marketplace: 'shopee_official_store' }
    : authorizedStore
    ? { url: authorizedStore.url, label: authorizedStore.storeName, marketplace: 'shopee_authorized_store' }
    : null;
  const realRecord = getRealPriceRecord(shoe.slug);
  const hasRealOrSimPriceCard = Boolean(realRecord) || PRICE_HISTORY_ENABLED;
  const replacementShoe = shoe.replacedBySlug ? getShoeBySlug(shoe.replacedBySlug) : undefined;
  const updatedLabel = realRecord
    ? formatIsoDateId(realRecord.latest.date).fullDateLabel
    : shoe.priceUpdatedAt
    ? formatIsoDateId(shoe.priceUpdatedAt).fullDateLabel
    : DATA_LAST_UPDATED_ID;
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
        className="relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] bg-white shadow-[0_24px_80px_rgba(0,0,0,0.24)] ring-1 ring-black/[0.06] animate-sheet-up sm:rounded-[28px] sm:animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed top bar (prevents iOS Safari sticky/rounded-corner clipping bugs) */}
        <div className="apple-glass shrink-0">
          <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-2.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#6E6E73]">
              <span className="inline-flex items-center gap-1.5 text-[#1D1D1F]">
                {shoe.brandOrigin === 'local' && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                )}
                {shoe.brandOrigin === 'local' ? 'Lokal ID' : 'Global'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{priceTier.label}</span>
              {shoe.availability === 'discontinued' && (
                <span className="rounded-full bg-[#E8E8ED] px-2 py-0.5 text-[10px] font-semibold text-[#424245]">
                  Stok Habis
                </span>
              )}
              {shoe.availability === 'limited' && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                  Stok Terbatas
                </span>
              )}
              {matchScore !== undefined && (
                <span className="rounded-full bg-[#FF4D1C] px-2 py-0.5 font-mono-nums text-[10.5px] font-bold text-white">
                  {matchScore}%
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="-mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#424245] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F]"
              aria-label="Tutup detail sepatu"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Mobile-only segmented switcher */}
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
                onClick={() => handleTabChange('overview')}
                className={`inline-flex h-9 items-center justify-center rounded-full text-xs font-semibold transition-all ${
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
                onClick={() => handleTabChange('specs')}
                className={`inline-flex h-9 items-center justify-center rounded-full text-xs font-semibold transition-all ${
                  activeTab === 'specs'
                    ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                Spesifikasi
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable body */}
        <div
          ref={scrollBodyRef}
          className="flex-1 overflow-y-auto overscroll-contain p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 subtle-scroll"
        >
          {/* Apple Studio Hero Pedestal */}
          <div className="relative flex items-center justify-center rounded-[28px] bg-[#F5F5F7] px-6 pb-9 pt-8 sm:py-9">
            <div className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 font-mono-nums text-[10px] font-semibold text-[#424245] backdrop-blur-xs">
              <span>{shoe.weightGrams}g</span>
              <span className="opacity-35" aria-hidden="true">·</span>
              <span>{shoe.dropMm}mm</span>
              <span className="opacity-35" aria-hidden="true">·</span>
              <span>{shoe.stackHeelMm}mm</span>
            </div>
            {matchBadges?.includes('Masuk saat Promo') && (
              <span className="absolute right-3.5 top-3.5 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-semibold text-amber-800">
                Promo
              </span>
            )}
            <ShoeVisual shoe={shoe} priority className="h-36 w-full max-w-sm sm:h-48" />
            <div className="absolute bottom-3 right-3.5 inline-flex max-w-[calc(100%-1.75rem)] items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 backdrop-blur-xs">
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
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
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
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF4D1C]" aria-hidden="true" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Discontinued / Limited stock callout */}
            {shoe.availability === 'discontinued' && (
              <div className="mt-4 flex flex-col gap-2 rounded-[20px] bg-amber-50 p-3.5 ring-1 ring-amber-200/70">
                <div className="flex items-start gap-2 text-xs font-medium text-amber-900">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                  <span>
                    Stok Official Store habis / seri lama — model ini sulit ditemukan di Shopee Official Store.
                  </span>
                </div>
                {replacementShoe ? (
                  <Link
                    href={`/sepatu/${replacementShoe.slug}`}
                    onClick={onClose}
                    className="inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1D1D1F] ring-1 ring-amber-200 transition-colors hover:bg-[#FFF4F0] hover:text-[#FF4D1C]"
                  >
                    Lihat Pengganti: {replacementShoe.brand} {replacementShoe.name} →
                  </Link>
                ) : (
                  <Link
                    href={`/mirip/?shoe=${shoe.slug}`}
                    onClick={onClose}
                    className="inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1D1D1F] ring-1 ring-amber-200 transition-colors hover:bg-[#FFF4F0] hover:text-[#FF4D1C]"
                  >
                    Cari Alternatif Mirip →
                  </Link>
                )}
              </div>
            )}

            {/* Real Price Tracker Card (shows live data when tracked; simulated stays gated off) */}
            {hasRealOrSimPriceCard && (
              <div className="mt-4">
                <PriceHistoryCard
                  shoe={shoe}
                  variant="compact"
                  mode={realRecord ? 'real' : 'simulated'}
                />
              </div>
            )}

            {/* Primary Affiliate Buy CTAs */}
            {primaryStoreCta ? (
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <a
                  href={primaryStoreCta.url}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  onClick={() =>
                    trackEvent('affiliate_click', {
                      marketplace: primaryStoreCta.marketplace,
                      slug: shoe.slug,
                      brand: shoe.brand,
                      priceIdr: shoe.priceIdr,
                    })
                  }
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
                >
                  {primaryStoreCta.label}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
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
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#F5F5F7] px-4 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
                >
                  Cari Model di Shopee
                  <ExternalLink className="h-3.5 w-3.5 text-[#6E6E73]" aria-hidden="true" />
                </a>
              </div>
            ) : (
              <div className="mt-4">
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
                  className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
                >
                  {hasDirectShopeeProduct ? 'Beli di Shopee' : 'Cari di Shopee'}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            )}

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[10.5px] text-[#6E6E73]">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 shrink-0 text-[#059669]" aria-hidden="true" />
                {realRecord ? 'Harga terpantau real' : PRICE_DISCLAIMER_SHORT} · {updatedLabel}
              </span>
            </div>

            {/* Action buttons */}
            <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <button
                type="button"
                onClick={() => toggleWatch(shoe.slug)}
                className={`inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors sm:flex-1 ${
                  watched
                    ? 'bg-[#ECFDF5] text-[#047857] ring-1 ring-[#059669]/25'
                    : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E8E8ED]'
                }`}
              >
                {watched ? (
                  <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {watched ? 'Dipantau' : 'Pantau'}
              </button>
              <button
                type="button"
                onClick={() => toggleCompare(shoe.slug)}
                className={`inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors sm:flex-1 ${
                  compared
                    ? 'bg-[#1D1D1F] text-white'
                    : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E8E8ED]'
                }`}
              >
                {compared ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {compared ? 'Banding' : 'Bandingkan'}
              </button>
              <Link
                href={`/mirip/?shoe=${shoe.slug}`}
                onClick={onClose}
                className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#F5F5F7] px-3 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED] sm:flex-1"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                Mirip
              </Link>
              <Link
                href={`/sepatu/${shoe.slug}`}
                onClick={onClose}
                className="inline-flex h-10 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-[#FFF4F0] px-3.5 text-xs font-semibold text-[#FF4D1C] transition-colors hover:bg-[#FFE9E1] sm:bg-transparent sm:hover:bg-[#FFF1ED]"
              >
                <span className="sm:hidden">Detail</span>
                <span className="hidden sm:inline">Detail</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {/* Sizing Advice */}
            <div className="mt-4 flex items-start gap-2.5 rounded-[20px] bg-[#F5F5F7] p-3.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#1D1D1F] shadow-xs">
                <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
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
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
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
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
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
                <div className="text-[10.5px] font-medium text-[#6E6E73]">Berat</div>
                <div className="mt-0.5 font-mono-nums text-sm font-bold text-[#1D1D1F]">
                  {formatWeight(shoe.weightGrams)}
                </div>
              </div>
              <div className="rounded-[18px] bg-[#F5F5F7] p-3">
                <div className="text-[10.5px] font-medium text-[#6E6E73]">Drop</div>
                <div className="mt-0.5 font-mono-nums text-sm font-bold text-[#1D1D1F]">
                  {formatMm(shoe.dropMm)}
                </div>
              </div>
              <div className="rounded-[18px] bg-[#F5F5F7] p-3">
                <div className="text-[10.5px] font-medium text-[#6E6E73]">Stack</div>
                <div className="mt-0.5 font-mono-nums text-sm font-bold text-[#1D1D1F]">
                  {formatMm(shoe.stackHeelMm)}
                </div>
              </div>
              <div className="rounded-[18px] bg-[#F5F5F7] p-3">
                <div className="text-[10.5px] font-medium text-[#6E6E73]">Bantalan</div>
                <div className="mt-0.5 text-sm font-bold text-[#1D1D1F]">
                  {CUSHIONING_LABELS[shoe.cushioning].split(' ')[0]}
                </div>
              </div>
            </div>

            {/* Spec table */}
            <div className="mt-5">
              <dl className="divide-y divide-black/[0.05] rounded-[20px] bg-[#F5F5F7] px-4">
                {specs.map((row) => (
                  <div key={row.label} className="flex items-start justify-between gap-4 py-2.5 text-xs">
                    <dt className="shrink-0 font-medium text-[#6E6E73]">{row.label}</dt>
                    <dd className="text-right font-semibold text-[#1D1D1F]">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="mt-4 sm:hidden">
              <button
                type="button"
                onClick={() => handleTabChange('overview')}
                className="inline-flex h-11 w-full items-center justify-center rounded-full bg-[#FF4D1C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
              >
                Lihat Harga & Beli →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

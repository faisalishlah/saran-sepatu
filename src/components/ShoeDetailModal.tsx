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
import { useCompare } from '@/context/CompareContext';
import {
  MARKETPLACE_SAFETY_TIP,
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
  PRICE_SOURCE_LABEL,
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#111318]/45 p-0 backdrop-blur-sm animate-backdrop-in sm:items-center sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Detail ${shoe.brand} ${shoe.name}`}
    >
      <div
        className="relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[#E5E7EB] bg-white shadow-[0_24px_72px_rgba(15,23,42,0.28)] animate-sheet-up sm:max-h-[90dvh] sm:rounded-3xl sm:animate-modal-in subtle-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                  shoe.brandOrigin === 'local'
                    ? 'border border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                    : 'bg-[#F1F5F9] text-[#334155]'
                }`}
              >
                {shoe.brandOrigin === 'local' ? 'Brand Lokal ID' : 'Brand Global'}
              </span>
              <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-semibold text-[#334155]">
                {priceTier.label}
              </span>
              {shoe.heavyRunnerFriendly && (
                <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
                  Ramah BB &gt;80kg
                </span>
              )}
              {matchScore !== undefined && (
                <span className="rounded-full bg-[#FF4D1C] px-2.5 py-0.5 text-[11px] font-bold text-white font-mono-nums">
                  {matchScore}% Cocok
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[#334155] transition-colors hover:bg-[#E2E8F0] hover:text-[#111318]"
              aria-label="Tutup detail sepatu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Mobile-only sticky segmented switcher */}
          <div className="border-b border-[#E5E7EB] px-4 py-2 sm:hidden">
            <div
              className="grid grid-cols-2 gap-1 rounded-xl bg-[#F1F5F9] p-1"
              role="tablist"
              aria-label="Tab detail sepatu"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'overview'}
                onClick={() => setActiveTab('overview')}
                className={`inline-flex h-9 items-center justify-center rounded-lg text-xs font-bold transition-colors ${
                  activeTab === 'overview'
                    ? 'bg-[#111318] text-white shadow-xs'
                    : 'text-[#64748B] hover:text-[#111318]'
                }`}
              >
                Ringkasan
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'specs'}
                onClick={() => setActiveTab('specs')}
                className={`inline-flex h-9 items-center justify-center rounded-lg text-xs font-bold transition-colors ${
                  activeTab === 'specs'
                    ? 'bg-[#111318] text-white shadow-xs'
                    : 'text-[#64748B] hover:text-[#111318]'
                }`}
              >
                Spek Teknis
              </button>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {/* Hero visual */}
          <div className="relative flex items-center justify-center rounded-2xl border border-[#E5E7EB]/70 bg-[#F8F9FB] px-6 pb-8 pt-6 lab-grid-bg sm:py-7">
            {matchBadges && matchBadges.length > 0 && (
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                {matchBadges.map((badge) => (
                  <span
                    key={badge}
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      badge === 'Masuk saat Promo'
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : badge === 'Ramah BB >80kg'
                        ? 'border-sky-300 bg-sky-50 text-sky-800'
                        : 'border-[#10B981]/30 bg-[#10B981]/15 text-[#047857]'
                    }`}
                  >
                    {badge}
                  </span>
                ))}
              </div>
            )}
            <ShoeVisual shoe={shoe} priority className="h-36 w-full max-w-sm sm:h-48" />
            <div className="absolute bottom-2.5 right-2.5 inline-flex max-w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white/92 px-2.5 py-1 backdrop-blur-xs">
              <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                <span
                  className="h-2 w-2 rounded-full border border-black/15"
                  style={{ backgroundColor: shoe.colorway.primary }}
                />
                <span
                  className="h-2 w-2 rounded-full border border-black/15"
                  style={{ backgroundColor: shoe.colorway.accent }}
                />
                <span
                  className="h-2 w-2 rounded-full border border-black/15"
                  style={{ backgroundColor: shoe.colorway.outsole }}
                />
              </span>
              <span className="truncate text-[10px] font-semibold text-[#334155]">
                {shoe.colorway.label}
              </span>
            </div>
          </div>

          {/* Title & price */}
          <div className="mt-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                {shoe.brand}
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#111318]">
                {shoe.name}
              </h2>
            </div>
            <div className="sm:text-right">
              <div className="text-[11px] font-medium text-[#64748B]">Kisaran harga pasaran</div>
              <div className="font-mono-nums text-xl font-bold text-[#111318]">
                {formatPriceRange(shoe)}
              </div>
            </div>
          </div>

          {/* OVERVIEW TAB (Always visible on sm+, toggled on mobile) */}
          <div className={activeTab === 'overview' ? 'block' : 'hidden sm:block'}>
            <p className="mt-3 text-sm leading-relaxed text-[#334155]">{shoe.summaryId}</p>

            {/* Match reasons if coming from Finder */}
            {matchReasons && matchReasons.length > 0 && (
              <div className="mt-4 rounded-2xl bg-[#FFF1ED] p-3.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF4D1C]">
                  Alasan Cocok Dengan Jawabanmu
                </div>
                <ul className="mt-2 space-y-1.5">
                  {matchReasons.map((reason) => (
                    <li key={reason} className="flex items-start gap-2 text-xs font-medium text-[#111318]">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF4D1C]" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Sizing Advice */}
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FB] p-3.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#111318] shadow-xs">
                <Ruler className="h-4 w-4" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Panduan Ukuran
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                      shoe.sizingAdvice.fit === 'tts'
                        ? 'bg-[#ECFDF5] text-[#047857]'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {SIZING_FIT_LABELS[shoe.sizingAdvice.fit]}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#334155]">
                  {shoe.sizingAdvice.noteId}
                </p>
              </div>
            </div>

            {/* Daily price volatility disclaimer + Official Store safety tip */}
            <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] px-3 py-2 text-[11px] leading-snug text-[#64748B]">
              <strong className="font-semibold text-[#334155]">{PRICE_DISCLAIMER_SHORT}.</strong>{' '}
              Harga promo &amp; ukuran berbeda tiap hari — cek harga live di marketplace resmi di bawah.
              <div className="mt-1 font-mono text-[9.5px] text-[#64748B]">
                Update {DATA_LAST_UPDATED_ID} · {PRICE_SOURCE_LABEL}
              </div>
            </div>

            {/* Primary Affiliate Buy CTAs */}
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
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
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FF4D1C] px-3 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-92"
              >
                Shopee (Mall/Ori)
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
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-3 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#047857]"
              >
                Tokopedia Official
                <ExternalLink className="h-3.5 w-3.5" />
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
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#111318] px-3 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#1E222B]"
              >
                TikTok Shop
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                {MARKETPLACE_SAFETY_TIP}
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
                  className="inline-flex items-center gap-1 font-semibold text-[#111318] hover:text-[#FF4D1C] hover:underline"
                >
                  <Globe className="h-3 w-3" />
                  Web Resmi Brand
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
            </div>

            {/* Action buttons */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleCompare(shoe.slug)}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                  compared
                    ? 'border-[#FF4D1C] bg-[#FFF1ED] text-[#FF4D1C]'
                    : 'border-[#E5E7EB] bg-white text-[#334155] hover:bg-[#F1F5F9]'
                }`}
              >
                {compared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
                {compared ? 'Ada di Bandingkan' : 'Tambah Bandingkan'}
              </button>
              <Link
                href={`/mirip/?shoe=${shoe.slug}`}
                onClick={onClose}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F1F5F9]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Cari yang Mirip
              </Link>
              <Link
                href={`/sepatu/${shoe.slug}`}
                onClick={onClose}
                className="inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2.5 text-xs font-semibold text-[#FF4D1C] transition-colors hover:bg-[#FFF1ED]"
              >
                Halaman Lengkap
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Pros & Cons (Honest Trade-offs!) */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#10B981]/25 bg-[#ECFDF5]/45 p-4">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#047857]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Kelebihan Utama
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {shoe.prosId.map((pro) => (
                    <li key={pro} className="flex items-start gap-2 text-xs leading-relaxed text-[#1E293B]">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#10B981]" />
                      <span>{pro}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50/55 p-4">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Perlu Diperhatikan
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {shoe.consId.map((con) => (
                    <li key={con} className="flex items-start gap-2 text-xs leading-relaxed text-[#1E293B]">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                      <span>{con}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* TECH SPECS TAB (Always visible on sm+, toggled on mobile) */}
          <div className={activeTab === 'specs' ? 'mt-4 block' : 'mt-6 hidden sm:block'}>
            <ShoeSpecMeters shoe={shoe} />

            {/* 4 highlight spec tiles */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl bg-[#F1F5F9] p-3">
                <div className="text-[11px] font-medium text-[#64748B]">Berat</div>
                <div className="mt-0.5 font-mono-nums text-sm font-bold text-[#111318]">
                  {formatWeight(shoe.weightGrams)}
                </div>
              </div>
              <div className="rounded-xl bg-[#F1F5F9] p-3">
                <div className="text-[11px] font-medium text-[#64748B]">Heel Drop</div>
                <div className="mt-0.5 font-mono-nums text-sm font-bold text-[#111318]">
                  {formatMm(shoe.dropMm)}
                </div>
              </div>
              <div className="rounded-xl bg-[#F1F5F9] p-3">
                <div className="text-[11px] font-medium text-[#64748B]">Stack Tumit</div>
                <div className="mt-0.5 font-mono-nums text-sm font-bold text-[#111318]">
                  {formatMm(shoe.stackHeelMm)}
                </div>
              </div>
              <div className="rounded-xl bg-[#F1F5F9] p-3">
                <div className="text-[11px] font-medium text-[#64748B]">Bantalan</div>
                <div className="mt-0.5 text-sm font-bold text-[#111318]">
                  {CUSHIONING_LABELS[shoe.cushioning].split(' ')[0]}
                </div>
              </div>
            </div>

            {/* Spec table */}
            <div className="mt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Spesifikasi Teknis
              </h3>
              <dl className="mt-2 divide-y divide-[#F1F5F9] rounded-2xl border border-[#E5E7EB] bg-[#F8F9FB]">
                {specs.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs">
                    <dt className="font-medium text-[#64748B]">{row.label}</dt>
                    <dd className="text-right font-semibold text-[#111318]">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Mobile-only quick CTA back to marketplace links */}
            <div className="mt-4 sm:hidden">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#FF4D1C] px-4 text-xs font-bold text-white transition-opacity hover:opacity-92"
              >
                Cek Harga di Marketplace →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import {
  X,
  ExternalLink,
  Scale,
  Check,
  Shuffle,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react';
import type { MatchBadge, RunningShoe } from '@/lib/types';
import { ShoeVisual } from './ShoeVisual';
import { useCompare } from '@/context/CompareContext';
import { getShopeeLink, getTikTokShopLink } from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import {
  ARCH_SUPPORT_LABELS,
  CUSHIONING_LABELS,
  FOOT_WIDTH_LABELS,
  PLATE_LABELS,
  PRICE_DISCLAIMER_SHORT,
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
  const tiktokUrl = getTikTokShopLink(shoe);
  const priceTier = getPriceTier(shoe.priceIdr);

  const specs = [
    { label: 'Kelas Harga', value: `${priceTier.label} (${formatPriceRange(shoe)})` },
    { label: 'Medan', value: shoe.terrain.map((t) => TERRAIN_LABELS[t]).join(', ') },
    { label: 'Tujuan Lari', value: shoe.useCases.map((u) => USE_CASE_LABELS[u]).join(', ') },
    { label: 'Lebar Kaki', value: shoe.footWidth.map((w) => FOOT_WIDTH_LABELS[w]).join(', ') },
    { label: 'Stabilitas', value: ARCH_SUPPORT_LABELS[shoe.archSupport] },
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
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E5E7EB] bg-white/95 px-5 py-3.5 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-2">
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
            {matchScore !== undefined && (
              <span className="rounded-full bg-[#FF4D1C] px-2.5 py-0.5 text-[11px] font-bold text-white font-mono-nums">
                {matchScore}% Cocok
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F5F9] text-[#334155] transition-colors hover:bg-[#E2E8F0] hover:text-[#111318]"
            aria-label="Tutup detail sepatu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {/* Hero visual */}
          <div className="relative flex items-center justify-center rounded-2xl bg-[#F1F5F9] px-6 py-6">
            {matchBadges && matchBadges.length > 0 && (
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                {matchBadges.map((badge) => (
                  <span
                    key={badge}
                    className="rounded-full border border-[#10B981]/30 bg-[#10B981]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#047857]"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            )}
            <ShoeVisual shoe={shoe} priority className="h-40 w-full max-w-sm sm:h-48" />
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

          {/* 4 highlight spec tiles */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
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

          {/* Daily price volatility disclaimer */}
          <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] px-3 py-2 text-[11px] leading-snug text-[#64748B]">
            <strong className="font-semibold text-[#334155]">{PRICE_DISCLAIMER_SHORT}.</strong>{' '}
            Harga promo &amp; ukuran berbeda tiap hari — klik tombol di bawah untuk cek harga live.
          </div>

          {/* Primary Affiliate Buy CTAs */}
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D1C] px-4 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-92"
            >
              Cek Harga Live · Shopee
              <ExternalLink className="h-4 w-4" />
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
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#111318] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E222B]"
            >
              Cek Harga Live · TikTok Shop
              <ExternalLink className="h-4 w-4" />
            </a>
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
              href={`/mirip?shoe=${shoe.slug}`}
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

          {/* Pros */}
          <div className="mt-6">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Kelebihan Utama
            </h3>
            <ul className="mt-2.5 space-y-2">
              {shoe.prosId.map((pro) => (
                <li key={pro} className="flex items-start gap-2 text-sm text-[#334155]">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF4D1C]" />
                  <span>{pro}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Spec table */}
          <div className="mt-6">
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
        </div>
      </div>
    </div>
  );
}

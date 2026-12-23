'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  X,
  ExternalLink,
  Scale,
  Check,
  Shuffle,
  CheckCircle2,
  Grid2X2,
} from 'lucide-react';
import type { FinderAnswers, MatchResult } from '@/lib/types';
import { ShoeVisual } from './ShoeVisual';
import { useCompare } from '@/context/CompareContext';
import { getShopeeLink, getTikTokShopLink } from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import { answersToCatalogQuery } from '@/lib/url-state';
import {
  CUSHIONING_LABELS,
  PLATE_LABELS,
  formatIdr,
  formatIdrShort,
  formatMm,
  formatWeight,
} from '@/lib/format';

interface MatchesModalProps {
  open: boolean;
  results: MatchResult[];
  answers: FinderAnswers;
  overBudgetFallback: boolean;
  onClose: () => void;
}

export function MatchesModal({
  open,
  results,
  answers,
  overBudgetFallback,
  onClose,
}: MatchesModalProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const { isInCompare, toggleCompare } = useCompare();

  useEffect(() => {
    if (open) {
      setSelectedIndex(0);
    }
  }, [open, results.length]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  if (!open || results.length === 0) return null;

  const active = results[selectedIndex] ?? results[0];
  const activeShoe = active.shoe;
  const compared = isInCompare(activeShoe.slug);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 p-3 sm:p-5 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Hasil rekomendasi sepatu lari"
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-[0_24px_72px_rgba(15,23,42,0.3)] animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-[#0F172A]">
              Rekomendasi Sepatu Lari Untukmu
            </h2>
            <p className="text-xs text-zinc-500">
              {overBudgetFallback
                ? 'Menampilkan alternatif terdekat di atas batas budget yang kamu pilih.'
                : `${results.length} sepatu diurutkan berdasarkan tingkat kecocokan.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 transition-colors hover:bg-zinc-200 hover:text-[#0F172A]"
            aria-label="Tutup hasil rekomendasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Split-screen body */}
        <div className="grid flex-1 grid-cols-1 overflow-hidden md:grid-cols-12">
          {/* Left: Selected Match Detail */}
          <div className="overflow-y-auto border-b border-zinc-100 p-5 md:col-span-7 md:border-b-0 md:border-r subtle-scroll">
            <div className="relative flex items-center justify-center rounded-2xl bg-[#F7F7F5] px-6 py-5">
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                {active.badges.map((badge) => (
                  <span
                    key={badge}
                    className="rounded-full bg-[#B8F200] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#0F172A]"
                  >
                    {badge}
                  </span>
                ))}
                <span className="rounded-full bg-[#2563EB] px-2.5 py-0.5 text-[10px] font-bold text-white font-mono-nums">
                  {active.score}% Cocok
                </span>
              </div>
              <ShoeVisual shoe={activeShoe} priority className="h-40 w-full max-w-xs sm:h-48" />
            </div>

            <div className="mt-4 flex items-end justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    {activeShoe.brand}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                      activeShoe.brandOrigin === 'local'
                        ? 'bg-zinc-900 text-white'
                        : 'bg-zinc-100 text-zinc-600'
                    }`}
                  >
                    {activeShoe.brandOrigin === 'local' ? 'Lokal' : 'Global'}
                  </span>
                </div>
                <h3 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
                  {activeShoe.name}
                </h3>
              </div>
              <div className="text-right">
                <div className="font-mono-nums text-lg font-bold text-[#0F172A]">
                  {formatIdr(activeShoe.priceIdr)}
                </div>
                <div className="text-[11px] text-zinc-500">Estimasi retail</div>
              </div>
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-zinc-600">{activeShoe.summaryId}</p>

            {/* Reasons */}
            <div className="mt-4 rounded-2xl bg-[#2563EB]/6 p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                Kenapa cocok
              </div>
              <ul className="mt-1.5 space-y-1">
                {active.reasons.map((r) => (
                  <li key={r} className="flex items-center gap-2 text-xs font-medium text-[#0F172A]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Quick specs */}
            <div className="mt-4 grid grid-cols-4 gap-2">
              <div className="rounded-xl bg-[#F7F7F5] p-2.5">
                <div className="text-[10px] text-zinc-500">Berat</div>
                <div className="font-mono-nums text-xs font-bold text-[#0F172A]">
                  {formatWeight(activeShoe.weightGrams)}
                </div>
              </div>
              <div className="rounded-xl bg-[#F7F7F5] p-2.5">
                <div className="text-[10px] text-zinc-500">Drop</div>
                <div className="font-mono-nums text-xs font-bold text-[#0F172A]">
                  {formatMm(activeShoe.dropMm)}
                </div>
              </div>
              <div className="rounded-xl bg-[#F7F7F5] p-2.5">
                <div className="text-[10px] text-zinc-500">Bantalan</div>
                <div className="truncate text-xs font-bold text-[#0F172A]">
                  {CUSHIONING_LABELS[activeShoe.cushioning].split(' ')[0]}
                </div>
              </div>
              <div className="rounded-xl bg-[#F7F7F5] p-2.5">
                <div className="text-[10px] text-zinc-500">Plat</div>
                <div className="truncate text-xs font-bold text-[#0F172A]">
                  {activeShoe.plate === 'none'
                    ? 'Non-Plat'
                    : PLATE_LABELS[activeShoe.plate].replace('Plat ', '')}
                </div>
              </div>
            </div>

            {/* Marketplace CTAs */}
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <a
                href={getShopeeLink(activeShoe)}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={() =>
                  trackEvent('affiliate_click', {
                    marketplace: 'shopee',
                    slug: activeShoe.slug,
                    source: 'matches_modal',
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#EE4D2D] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-92"
              >
                Beli di Shopee
                <ExternalLink className="h-4 w-4" />
              </a>
              <a
                href={getTikTokShopLink(activeShoe)}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={() =>
                  trackEvent('affiliate_click', {
                    marketplace: 'tiktok',
                    slug: activeShoe.slug,
                    source: 'matches_modal',
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
              >
                Beli di TikTok Shop
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleCompare(activeShoe.slug)}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  compared
                    ? 'border-[#2563EB] bg-[#2563EB]/8 text-[#2563EB]'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                }`}
              >
                {compared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
                {compared ? 'Di Bandingkan' : 'Bandingkan'}
              </button>
              <Link
                href={`/mirip?shoe=${activeShoe.slug}`}
                onClick={onClose}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Cari yang Mirip
              </Link>
              <Link
                href={`/sepatu/${activeShoe.slug}`}
                onClick={onClose}
                className="inline-flex items-center justify-center rounded-xl px-3 py-2 text-xs font-semibold text-[#2563EB] hover:bg-[#2563EB]/8"
              >
                Detail Lengkap →
              </Link>
            </div>
          </div>

          {/* Right: Ranked Match List */}
          <div className="flex flex-col overflow-hidden md:col-span-5">
            <div className="flex-1 overflow-y-auto p-3 subtle-scroll">
              <div className="space-y-1.5">
                {results.slice(0, 15).map((item, idx) => {
                  const isSelected = idx === selectedIndex;
                  return (
                    <button
                      key={item.shoe.id}
                      type="button"
                      onClick={() => setSelectedIndex(idx)}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-all ${
                        isSelected
                          ? 'border-[#2563EB] bg-[#2563EB]/6'
                          : 'border-transparent bg-[#F7F7F5]/60 hover:border-zinc-200 hover:bg-[#F7F7F5]'
                      }`}
                    >
                      <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-xl bg-white p-1">
                        <ShoeVisual shoe={item.shoe} showShadow={false} className="h-full w-full" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-[#0F172A]">
                            {item.shoe.brand} {item.shoe.name}
                          </span>
                          <span className="ml-auto shrink-0 font-mono-nums text-[11px] font-bold text-[#2563EB]">
                            {item.score}%
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-500 font-mono-nums">
                          <span>{formatIdrShort(item.shoe.priceIdr)}</span>
                          <span>·</span>
                          <span>{formatWeight(item.shoe.weightGrams)}</span>
                          <span>·</span>
                          <span>{item.shoe.brandOrigin === 'local' ? 'Lokal' : 'Global'}</span>
                        </div>
                        {item.badges.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {item.badges.map((badge) => (
                              <span
                                key={badge}
                                className="rounded-full bg-[#B8F200] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-[#0F172A]"
                              >
                                {badge}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-zinc-100 bg-zinc-50 p-3">
              <Link
                href={`/katalog${answersToCatalogQuery(answers)}`}
                onClick={onClose}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-zinc-100"
              >
                <Grid2X2 className="h-3.5 w-3.5" />
                Buka di Katalog dengan Filter Ini
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

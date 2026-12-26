'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Search,
  ExternalLink,
  Scale,
  ArrowDownRight,
  MapPin,
  Feather,
  Maximize2,
} from 'lucide-react';
import { POPULAR_SHOE_SLUGS, RUNNING_SHOES, getShoeBySlug } from '@/data/categories/running';
import { findSimilarShoes } from '@/lib/matching/similarity';
import { getShopeeLink, getTikTokShopLink } from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import {
  CUSHIONING_LABELS,
  PLATE_LABELS,
  PRICE_DISCLAIMER_SHORT,
  formatMm,
  formatPriceApprox,
  formatPriceRange,
  formatWeight,
} from '@/lib/format';
import { ShoeVisual } from './ShoeVisual';
import { ShoeDetailModal } from './ShoeDetailModal';
import type { RunningShoe } from '@/lib/types';

export function SimilarClient() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialSlug = searchParams.get('shoe') ?? 'asics-novablast-5';
  const [selectedSlug, setSelectedSlug] = useState(
    getShoeBySlug(initialSlug) ? initialSlug : 'asics-novablast-5'
  );
  const [searchText, setSearchText] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const [cheaperOnly, setCheaperOnly] = useState(false);
  const [localOnly, setLocalOnly] = useState(false);
  const [lighterOnly, setLighterOnly] = useState(false);
  const [widerOnly, setWiderOnly] = useState(false);

  const [activeDetail, setActiveDetail] = useState<RunningShoe | null>(null);

  useEffect(() => {
    const paramSlug = searchParams.get('shoe');
    if (paramSlug && getShoeBySlug(paramSlug)) {
      setSelectedSlug(paramSlug);
    }
  }, [searchParams]);

  const baseShoe = useMemo(
    () => getShoeBySlug(selectedSlug) ?? RUNNING_SHOES[0],
    [selectedSlug]
  );

  const pickerMatches = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return RUNNING_SHOES.slice(0, 10);
    return RUNNING_SHOES.filter((s) =>
      `${s.brand} ${s.name}`.toLowerCase().includes(q)
    ).slice(0, 10);
  }, [searchText]);

  const similarResults = useMemo(
    () =>
      findSimilarShoes(baseShoe, RUNNING_SHOES, {
        cheaperOnly,
        localOnly,
        lighterOnly,
        widerOnly,
        limit: 12,
      }),
    [baseShoe, cheaperOnly, localOnly, lighterOnly, widerOnly]
  );

  const handleChooseShoe = (slug: string) => {
    setSelectedSlug(slug);
    setDropdownOpen(false);
    setSearchText('');
    router.replace(`/mirip?shoe=${slug}`, { scroll: false });
    trackEvent('similar_search', { baseSlug: slug });
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#111318] sm:text-3xl">
          Cari Sepatu Mirip
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#64748B]">
          Sudah cocok dengan sepatu yang sekarang dipakai? Pilih model acuan untuk menemukan pengganti serupa, opsi lebih hemat, atau alternatif brand lokal.
        </p>
      </div>

      {/* Reference Shoe Picker */}
      <div className="mt-6 rounded-3xl border border-[#E5E7EB] bg-white p-4 shadow-[0_8px_28px_rgba(15,23,42,0.05)] sm:p-6">
        <div className="relative max-w-xl">
          <label htmlFor="similar-picker" className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Sepatu Acuan
          </label>
          <div className="relative mt-1.5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              id="similar-picker"
              type="text"
              value={searchText}
              onFocus={() => setDropdownOpen(true)}
              onBlur={() => setTimeout(() => setDropdownOpen(false), 180)}
              onChange={(e) => {
                setSearchText(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder={`Cari sepatu lain (saat ini: ${baseShoe.brand} ${baseShoe.name})`}
              className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F1F5F9] py-2.5 pl-10 pr-4 text-sm text-[#111318] placeholder:text-[#94A3B8] focus:border-[#FF4D1C] focus:bg-white focus:outline-none"
            />
          </div>

          {dropdownOpen && (
            <div className="absolute inset-x-0 top-full z-20 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-1.5 shadow-xl subtle-scroll">
              {pickerMatches.map((shoe) => (
                <button
                  key={shoe.slug}
                  type="button"
                  onMouseDown={() => handleChooseShoe(shoe.slug)}
                  className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#F1F5F9]"
                >
                  <ShoeVisual shoe={shoe} showShadow={false} className="h-8 w-14 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-[#111318]">
                      {shoe.brand} {shoe.name}
                    </div>
                    <div className="font-mono-nums text-[11px] text-[#64748B]">
                      {formatPriceApprox(shoe)} · {formatWeight(shoe.weightGrams)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Popular shortcuts */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium text-[#64748B]">Populer:</span>
          {POPULAR_SHOE_SLUGS.map((slug) => {
            const s = getShoeBySlug(slug);
            if (!s) return null;
            const active = slug === baseShoe.slug;
            return (
              <button
                key={slug}
                type="button"
                onClick={() => handleChooseShoe(slug)}
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                    : 'border-[#E5E7EB] bg-[#F1F5F9] text-[#334155] hover:bg-[#F1F5F9] hover:text-[#111318]'
                }`}
              >
                {s.brand} {s.name}
              </button>
            );
          })}
        </div>

        {/* Active Reference Card */}
        <div className="mt-5 flex flex-col items-center gap-5 rounded-2xl bg-[#F1F5F9] p-4 sm:flex-row sm:p-5">
          <div className="h-28 w-52 shrink-0">
            <ShoeVisual shoe={baseShoe} priority className="h-full w-full" />
          </div>
          <div className="w-full flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Acuan · {baseShoe.brand}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                  baseShoe.brandOrigin === 'local'
                    ? 'border border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                    : 'bg-white text-[#334155]'
                }`}
              >
                {baseShoe.brandOrigin === 'local' ? 'Lokal ID' : 'Global'}
              </span>
            </div>
            <h2 className="mt-0.5 font-display text-xl font-extrabold text-[#111318]">
              {baseShoe.name}
            </h2>
            <div className="mt-2 flex flex-wrap justify-center gap-2 text-xs text-[#334155] font-mono-nums sm:justify-start">
              <span className="rounded-lg bg-white px-2.5 py-1 font-bold text-[#111318]">
                {formatPriceRange(baseShoe)}
              </span>
              <span className="rounded-lg bg-white px-2.5 py-1">
                {formatWeight(baseShoe.weightGrams)}
              </span>
              <span className="rounded-lg bg-white px-2.5 py-1">
                Drop {formatMm(baseShoe.dropMm)}
              </span>
              <span className="rounded-lg bg-white px-2.5 py-1 font-sans">
                {CUSHIONING_LABELS[baseShoe.cushioning].split(' ')[0]}
              </span>
              <span className="rounded-lg bg-white px-2.5 py-1 font-sans">
                {PLATE_LABELS[baseShoe.plate]}
              </span>
            </div>
          </div>
        </div>

        {/* Quick modifier toggles */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold text-[#64748B]">Filter cepat:</span>
          <button
            type="button"
            onClick={() => setCheaperOnly((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              cheaperOnly
                ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                : 'border-[#E5E7EB] bg-white text-[#334155] hover:bg-[#F1F5F9]'
            }`}
          >
            <ArrowDownRight className="h-3.5 w-3.5" />
            Lebih Murah
          </button>
          <button
            type="button"
            onClick={() => setLocalOnly((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              localOnly
                ? 'border-[#141413] border border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                : 'border-[#E5E7EB] bg-white text-[#334155] hover:bg-[#F1F5F9]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            Alternatif Brand Lokal
          </button>
          <button
            type="button"
            onClick={() => setLighterOnly((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              lighterOnly
                ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                : 'border-[#E5E7EB] bg-white text-[#334155] hover:bg-[#F1F5F9]'
            }`}
          >
            <Feather className="h-3.5 w-3.5" />
            Lebih Ringan
          </button>
          <button
            type="button"
            onClick={() => setWiderOnly((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              widerOnly
                ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                : 'border-[#E5E7EB] bg-white text-[#334155] hover:bg-[#F1F5F9]'
            }`}
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Lebih Lebar
          </button>
        </div>
      </div>

      {/* Results Grid */}
      <div className="mt-8">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#111318]">
            {similarResults.length} Alternatif Paling Mirip
          </h2>
          <span className="text-[11px] font-medium text-[#64748B]">
            {PRICE_DISCLAIMER_SHORT}
          </span>
        </div>

        {similarResults.length === 0 ? (
          <div className="rounded-3xl border border-[#E5E7EB] bg-white px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#111318]">
              Belum ada sepatu yang memenuhi semua toggle sekaligus.
            </p>
            <button
              type="button"
              onClick={() => {
                setCheaperOnly(false);
                setLocalOnly(false);
                setLighterOnly(false);
                setWiderOnly(false);
              }}
              className="mt-3 rounded-xl bg-[#111318] px-4 py-2 text-xs font-semibold text-white"
            >
              Reset Filter Cepat
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {similarResults.map(({ shoe, similarity, deltas }) => (
              <article
                key={shoe.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white transition-all hover:border-[#CBD5E1] hover:shadow-[0_12px_32px_rgba(15,23,42,0.08)]"
              >
                <button
                  type="button"
                  onClick={() => setActiveDetail(shoe)}
                  className="relative flex h-40 w-full items-center justify-center bg-[#F1F5F9] p-4 focus:outline-none"
                >
                  <span className="absolute left-3 top-3 rounded-full bg-[#FF4D1C] px-2.5 py-0.5 font-mono-nums text-[11px] font-bold text-white">
                    {similarity}% Mirip
                  </span>
                  <span
                    className={`absolute right-3 top-3 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      shoe.brandOrigin === 'local'
                        ? 'border border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                        : 'bg-white text-[#334155]'
                    }`}
                  >
                    {shoe.brandOrigin === 'local' ? 'Lokal ID' : 'Global'}
                  </span>
                  <ShoeVisual shoe={shoe} className="h-28 w-full" />
                </button>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        {shoe.brand}
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveDetail(shoe)}
                        className="truncate text-left font-display text-base font-bold text-[#111318] hover:text-[#FF4D1C]"
                      >
                        {shoe.name}
                      </button>
                    </div>
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="font-mono-nums text-xs font-bold text-[#111318]">
                      {formatPriceRange(shoe)}
                    </span>
                    <span className="text-[10px] text-[#64748B]">kisaran</span>
                  </div>

                  {/* Delta pills */}
                  {deltas.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {deltas.map((delta) => (
                        <span
                          key={delta}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            delta.startsWith('Hemat')
                              ? 'border border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                              : delta === 'Brand Lokal'
                              ? 'border border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                              : delta.includes('lebih ringan')
                              ? 'bg-[#FFF1ED] text-[#FF4D1C]'
                              : 'bg-[#F1F5F9] text-[#334155]'
                          }`}
                        >
                          {delta}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-auto space-y-2 pt-4">
                    <Link
                      href={`/bandingkan/?ids=${baseShoe.slug},${shoe.slug}`}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F1F5F9] px-3 py-2 text-xs font-semibold text-[#111318] transition-colors hover:bg-[#E2E8F0]/70"
                    >
                      <Scale className="h-3.5 w-3.5" />
                      Bandingkan dengan {baseShoe.name}
                    </Link>

                    <div className="grid grid-cols-2 gap-1.5">
                      <a
                        href={getShopeeLink(shoe)}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() =>
                          trackEvent('affiliate_click', {
                            marketplace: 'shopee',
                            slug: shoe.slug,
                            source: 'similar_page',
                          })
                        }
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#FF4D1C] px-2.5 py-2 text-[11px] font-semibold text-white hover:opacity-92"
                      >
                        Cek Shopee
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <a
                        href={getTikTokShopLink(shoe)}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() =>
                          trackEvent('affiliate_click', {
                            marketplace: 'tiktok',
                            slug: shoe.slug,
                            source: 'similar_page',
                          })
                        }
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#111318] px-2.5 py-2 text-[11px] font-semibold text-white hover:bg-[#1E222B]"
                      >
                        Cek TikTok
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <ShoeDetailModal shoe={activeDetail} onClose={() => setActiveDetail(null)} />
    </main>
  );
}

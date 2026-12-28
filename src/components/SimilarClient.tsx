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
import { getShopeeLink } from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import {
  CUSHIONING_LABELS,
  PLATE_LABELS,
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
  const pickerRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const paramSlug = searchParams.get('shoe');
    if (paramSlug && getShoeBySlug(paramSlug)) {
      setSelectedSlug(paramSlug);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!dropdownOpen) return;
    function handlePointerDown(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [dropdownOpen]);

  const baseShoe = useMemo(
    () => getShoeBySlug(selectedSlug) ?? RUNNING_SHOES[0],
    [selectedSlug]
  );

  const pickerMatches = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return RUNNING_SHOES.slice(0, 10);
    return RUNNING_SHOES.filter((s) =>
      `${s.brand} ${s.name} ${s.colorway.label} ${s.brandOrigin === 'local' ? 'lokal indonesia' : 'global'}`
        .toLowerCase()
        .includes(q)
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
    router.replace(`/mirip/?shoe=${slug}`, { scroll: false });
    trackEvent('similar_search', { baseSlug: slug });
  };

  return (
    <main className="mx-auto max-w-6xl bg-white px-4 pb-28 pt-6 sm:px-6 md:pb-24">
      {/* Clean Header */}
      <div>
        <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
          Cari Mirip
        </h1>
      </div>

      {/* Reference Shoe Picker Studio Panel */}
      <div className="mt-5 rounded-[28px] bg-[#F5F5F7] p-5 sm:p-6">
        <div ref={pickerRef} className="relative max-w-xl">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E73]" />
            <input
              id="similar-picker"
              type="text"
              role="combobox"
              aria-autocomplete="list"
              aria-controls="similar-shoe-listbox"
              value={searchText}
              onFocus={() => setDropdownOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setDropdownOpen(false);
                  (e.currentTarget as HTMLInputElement).blur();
                } else if (e.key === 'Enter' && dropdownOpen && pickerMatches[0]) {
                  e.preventDefault();
                  handleChooseShoe(pickerMatches[0].slug);
                }
              }}
              onChange={(e) => {
                setSearchText(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder={`Ganti acuan (${baseShoe.brand} ${baseShoe.name})`}
              aria-label="Cari sepatu acuan"
              aria-expanded={dropdownOpen}
              className="h-11 w-full rounded-full bg-white pl-10 pr-10 text-sm text-[#1D1D1F] placeholder:text-[#6E6E73] shadow-xs focus:outline-none focus:ring-2 focus:ring-[#FF4D1C]/25"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]"
              >
                <span className="sr-only">Hapus</span>
                ×
              </button>
            )}
          </div>

          {dropdownOpen && (
            <div
              id="similar-shoe-listbox"
              role="listbox"
              aria-label="Pilih sepatu acuan"
              className="absolute inset-x-0 top-full z-50 mt-2 max-h-[min(18rem,45dvh)] overflow-y-auto rounded-[22px] bg-white p-1.5 shadow-[0_16px_44px_rgba(0,0,0,0.14)] ring-1 ring-black/[0.06] subtle-scroll"
            >
              {pickerMatches.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-[#6E6E73]">
                  Tidak ada sepatu yang cocok
                </div>
              ) : (
                pickerMatches.map((shoe) => (
                  <button
                    key={shoe.slug}
                    type="button"
                    role="option"
                    aria-selected={shoe.slug === baseShoe.slug}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleChooseShoe(shoe.slug);
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition-colors hover:bg-[#F5F5F7]"
                  >
                    <ShoeVisual shoe={shoe} showShadow={false} className="h-8 w-14 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-[#1D1D1F]">
                        {shoe.brand} {shoe.name}
                      </div>
                      <div className="font-mono-nums text-[11px] text-[#6E6E73]">
                        {formatPriceApprox(shoe)} · {formatWeight(shoe.weightGrams)}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Popular shortcuts */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {POPULAR_SHOE_SLUGS.map((slug) => {
            const s = getShoeBySlug(slug);
            if (!s) return null;
            const active = slug === baseShoe.slug;
            return (
              <button
                key={slug}
                type="button"
                onClick={() => handleChooseShoe(slug)}
                className={`inline-flex min-h-[34px] items-center rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#1D1D1F] text-white'
                    : 'bg-white text-[#424245] hover:bg-black/[0.06]'
                }`}
              >
                {s.brand} {s.name}
              </button>
            );
          })}
        </div>

        {/* Active Reference Card */}
        <div className="mt-5 flex flex-col items-center gap-5 rounded-[24px] bg-white p-5 sm:flex-row">
          <div className="h-28 w-52 shrink-0">
            <ShoeVisual shoe={baseShoe} priority className="h-full w-full" />
          </div>
          <div className="w-full flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] sm:justify-start">
              <span>{baseShoe.brand}</span>
              {baseShoe.brandOrigin === 'local' && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
              )}
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-[#1D1D1F]">
              {baseShoe.name}
            </h2>
            <div className="mt-2 font-mono-nums text-sm font-bold text-[#1D1D1F]">
              {formatPriceRange(baseShoe)}
              <span className="ml-2 text-xs font-medium text-[#6E6E73]">
                · {formatWeight(baseShoe.weightGrams)} · {formatMm(baseShoe.dropMm)} ·{' '}
                {CUSHIONING_LABELS[baseShoe.cushioning].split(' ')[0]} · {PLATE_LABELS[baseShoe.plate]}
              </span>
            </div>
          </div>
        </div>

        {/* Quick modifier toggles */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCheaperOnly((p) => !p)}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              cheaperOnly
                ? 'bg-[#FF4D1C] text-white'
                : 'bg-white text-[#424245] hover:bg-black/[0.06]'
            }`}
          >
            <ArrowDownRight className="h-3.5 w-3.5" />
            Lebih Murah
          </button>
          <button
            type="button"
            onClick={() => setLocalOnly((p) => !p)}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              localOnly
                ? 'bg-[#059669] text-white'
                : 'bg-white text-[#424245] hover:bg-black/[0.06]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            Lokal ID
          </button>
          <button
            type="button"
            onClick={() => setLighterOnly((p) => !p)}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              lighterOnly
                ? 'bg-[#FF4D1C] text-white'
                : 'bg-white text-[#424245] hover:bg-black/[0.06]'
            }`}
          >
            <Feather className="h-3.5 w-3.5" />
            Lebih Ringan
          </button>
          <button
            type="button"
            onClick={() => setWiderOnly((p) => !p)}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              widerOnly
                ? 'bg-[#FF4D1C] text-white'
                : 'bg-white text-[#424245] hover:bg-black/[0.06]'
            }`}
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Lebih Lebar
          </button>
        </div>
      </div>

      {/* Results Grid */}
      <div className="mt-8">
        <div className="mb-4 flex items-baseline gap-2">
          <h2 className="font-display text-xl font-bold tracking-tight text-[#1D1D1F]">
            Alternatif
          </h2>
          <span className="font-mono-nums text-sm font-medium text-[#6E6E73]">
            {similarResults.length}
          </span>
        </div>

        {similarResults.length === 0 ? (
          <div className="rounded-[28px] bg-[#F5F5F7] px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#1D1D1F]">
              Tidak ada alternatif yang memenuhi semua filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setCheaperOnly(false);
                setLocalOnly(false);
                setLighterOnly(false);
                setWiderOnly(false);
              }}
              className="mt-4 rounded-full bg-[#1D1D1F] px-5 py-2 text-xs font-semibold text-white hover:bg-[#FF4D1C]"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {similarResults.map(({ shoe, similarity, deltas }) => (
              <article
                key={shoe.id}
                className="group flex min-w-0 flex-col overflow-hidden rounded-[24px] bg-white ring-1 ring-black/[0.06] transition-all hover:shadow-[0_14px_34px_rgba(0,0,0,0.08)]"
              >
                <button
                  type="button"
                  onClick={() => setActiveDetail(shoe)}
                  aria-label={`Lihat detail ${shoe.brand} ${shoe.name}`}
                  className="relative flex h-44 w-full items-center justify-center bg-[#F5F5F7] p-5 focus:outline-none"
                >
                  <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 font-mono-nums text-[10.5px] font-bold text-[#FF4D1C] shadow-xs">
                    {similarity}%
                  </span>
                  <ShoeVisual
                    shoe={shoe}
                    className="h-28 w-full transition-transform duration-300 group-hover:scale-105"
                  />
                </button>

                <div className="flex min-w-0 flex-1 flex-col p-4">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                    <span className="truncate">{shoe.brand}</span>
                    {shoe.brandOrigin === 'local' && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#059669]" />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveDetail(shoe)}
                    className="truncate text-left font-display text-base font-bold tracking-tight text-[#1D1D1F] hover:text-[#FF4D1C]"
                  >
                    {shoe.name}
                  </button>
                  <div className="mt-1 font-mono-nums text-xs font-bold text-[#1D1D1F]">
                    {formatPriceRange(shoe)}
                  </div>

                  {deltas.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {deltas.slice(0, 2).map((delta) => (
                        <span
                          key={delta}
                          className="rounded-full bg-[#F5F5F7] px-2.5 py-0.5 text-[10px] font-semibold text-[#424245]"
                        >
                          {delta}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-auto space-y-1.5 pt-4">
                    <Link
                      href={`/bandingkan/?ids=${baseShoe.slug},${shoe.slug}`}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-[#F5F5F7] px-3 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
                    >
                      <Scale className="h-3.5 w-3.5" />
                      Bandingkan
                    </Link>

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
                      className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-full bg-[#FF4D1C] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#E53E10]"
                    >
                      Cek di Shopee
                      <ExternalLink className="h-3 w-3" />
                    </a>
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

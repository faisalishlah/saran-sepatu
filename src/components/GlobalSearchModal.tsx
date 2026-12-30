'use client';

import React, { useMemo, useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, X, ArrowRight } from 'lucide-react';
import { useCompare } from '@/context/CompareContext';
import { RUNNING_SHOES, getPopularShoes } from '@/data/categories/running';
import { ShoeVisual } from './ShoeVisual';
import { formatPriceRange, formatWeight, PLATE_LABELS, USE_CASE_LABELS } from '@/lib/format';
import {
  getBeginnerPaceSummary,
  isDarkColorway,
  isStandingGymFriendly,
} from '@/lib/shoe-insights';

export function GlobalSearchModal() {
  const router = useRouter();
  const { isSearchOpen, closeSearch } = useCompare();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    if (!isSearchOpen) return;
    setQuery('');
    setActiveIndex(0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => {
      document.body.style.overflow = prevOverflow;
      clearTimeout(timer);
    };
  }, [isSearchOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return getPopularShoes(8);

    const tokens = q.split(/\s+/).filter(Boolean);

    return RUNNING_SHOES.filter((shoe) => {
      const paceSummary = getBeginnerPaceSummary(shoe);
      const isBeginnerFriendly =
        shoe.useCases.includes('daily') || shoe.useCases.includes('recovery');
      const haystack = [
        shoe.brand,
        shoe.name,
        shoe.brandOrigin === 'local' ? 'lokal indonesia' : 'global impor',
        shoe.foamTech,
        shoe.upperMaterial,
        shoe.summaryId,
        ...shoe.prosId,
        shoe.colorway.label,
        isDarkColorway(shoe) ? 'hitam full black gelap' : '',
        isStandingGymFriendly(shoe) ? 'berdiri lama jalan jauh gym kuliah sekolah kerja kantoran harian' : '',
        isBeginnerFriendly ? 'pemula' : '',
        shoe.terrain.includes('trail') ? 'hiking gunung muncak' : '',
        shoe.stackHeelMm >= 38 ? 'sol tebal empuk max cushion' : '',
        shoe.plate !== 'carbon' ? 'non carbon non-carbon tanpa karbon' : '',
        paceSummary.shortLine,
        shoe.plate === 'carbon'
          ? 'karbon carbon'
          : shoe.plate === 'nylon'
          ? 'nylon tpu'
          : 'non plat tanpa plat',
        ...shoe.terrain,
        ...shoe.useCases.map((u) => `${u} ${USE_CASE_LABELS[u]}`),
      ]
        .join(' ')
        .toLowerCase();

      return tokens.every((token) => haystack.includes(token));
    }).slice(0, 12);
  }, [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isSearchOpen) return;
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isSearchOpen, results.length]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSearch();
      return;
    }

    if (results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      const selected = results[activeIndex];
      if (selected) {
        e.preventDefault();
        closeSearch();
        router.push(`/sepatu/${selected.slug}`);
      }
    }
  };

  if (!isSearchOpen) return null;

  const activeShoe = results[activeIndex];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/25 px-4 pt-[6dvh] backdrop-blur-md animate-backdrop-in sm:pt-[10vh]"
      onClick={closeSearch}
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian sepatu"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-[28px] bg-white/95 shadow-[0_24px_70px_rgba(0,0,0,0.2)] ring-1 ring-black/[0.08] backdrop-blur-xl animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-black/[0.06] px-4 py-3 sm:px-5 sm:py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[#6E6E73]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls="global-search-results"
            aria-activedescendant={
              activeShoe ? `global-search-option-${activeShoe.slug}` : undefined
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Cari model, brand, vibram, full black, hiking..."
            className="w-full bg-transparent text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none"
          />
          <button
            type="button"
            onClick={closeSearch}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#424245] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F]"
            aria-label="Tutup pencarian"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[60dvh] overflow-y-auto overscroll-contain p-3 subtle-scroll">
          <div className="mb-2 px-2 text-[10.5px] font-semibold uppercase tracking-wider text-[#6E6E73]">
            {query.trim() ? `${results.length} Hasil` : 'Populer'}
          </div>

          {results.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-[#424245]">
                Tidak ada hasil untuk &ldquo;{query}&rdquo;.
              </p>
              <p className="mt-1 text-xs text-[#6E6E73]">
                Coba kata kunci seperti &ldquo;hitam&rdquo;, &ldquo;pemula&rdquo;, &ldquo;berdiri lama&rdquo;, atau &ldquo;karbon&rdquo;.
              </p>
            </div>
          ) : (
            <ul id="global-search-results" role="listbox" className="space-y-1">
              {results.map((shoe, idx) => {
                const isHighlighted = idx === activeIndex;
                return (
                  <li
                    key={shoe.slug}
                    id={`global-search-option-${shoe.slug}`}
                    role="option"
                    aria-selected={isHighlighted}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    onMouseEnter={() => setActiveIndex(idx)}
                  >
                    <Link
                      href={`/sepatu/${shoe.slug}`}
                      onClick={closeSearch}
                      className={`group flex items-center gap-3 rounded-2xl p-2 transition-colors ${
                        isHighlighted ? 'bg-[#F5F5F7]' : 'hover:bg-[#F5F5F7]'
                      }`}
                    >
                      <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-2xl bg-[#F5F5F7] p-1">
                        <ShoeVisual shoe={shoe} showShadow={false} className="h-full w-full" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-[#1D1D1F]">
                            {shoe.brand} {shoe.name}
                          </span>
                          {shoe.brandOrigin === 'local' && (
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#059669]"
                              title="Brand Lokal"
                            />
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono-nums text-xs text-[#6E6E73]">
                          <span className="font-semibold text-[#1D1D1F]">{formatPriceRange(shoe)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatWeight(shoe.weightGrams)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{PLATE_LABELS[shoe.plate]}</span>
                        </div>
                      </div>
                      <ArrowRight
                        className={`h-4 w-4 shrink-0 transition-transform ${
                          isHighlighted
                            ? 'translate-x-0.5 text-[#FF4D1C]'
                            : 'text-[#86868B] group-hover:translate-x-0.5 group-hover:text-[#FF4D1C]'
                        }`}
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-black/[0.06] bg-[#F5F5F7]/70 px-5 py-2.5 text-[11px]">
          <span className="hidden text-[#6E6E73] sm:inline">
            <kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] ring-1 ring-black/[0.08]">↑↓</kbd>{' '}
            pilih ·{' '}
            <kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] ring-1 ring-black/[0.08]">Enter</kbd>{' '}
            buka ·{' '}
            <kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] ring-1 ring-black/[0.08]">Esc</kbd>{' '}
            tutup
          </span>
          <Link
            href="/katalog"
            onClick={closeSearch}
            className="ml-auto font-semibold text-[#FF4D1C] hover:underline"
          >
            Semua {RUNNING_SHOES.length} sepatu →
          </Link>
        </div>
      </div>
    </div>
  );
}

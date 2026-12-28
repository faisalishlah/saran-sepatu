'use client';

import React, { useMemo, useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Search, X, ArrowRight } from 'lucide-react';
import { useCompare } from '@/context/CompareContext';
import { RUNNING_SHOES, getPopularShoes } from '@/data/categories/running';
import { ShoeVisual } from './ShoeVisual';
import { formatPriceRange, formatWeight, PLATE_LABELS, USE_CASE_LABELS } from '@/lib/format';

export function GlobalSearchModal() {
  const { isSearchOpen, closeSearch } = useCompare();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isSearchOpen) return;
    setQuery('');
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

    return RUNNING_SHOES.filter((shoe) => {
      const haystack = [
        shoe.brand,
        shoe.name,
        shoe.brandOrigin === 'local' ? 'lokal indonesia' : 'global impor',
        shoe.foamTech,
        shoe.plate === 'carbon' ? 'karbon carbon' : shoe.plate === 'nylon' ? 'nylon tpu' : 'non plat',
        ...shoe.terrain,
        ...shoe.useCases.map((u) => `${u} ${USE_CASE_LABELS[u]}`),
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    }).slice(0, 12);
  }, [query]);

  if (!isSearchOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/25 px-4 pt-[10vh] backdrop-blur-md animate-backdrop-in"
      onClick={closeSearch}
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian sepatu"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-[28px] bg-white/95 shadow-[0_24px_70px_rgba(0,0,0,0.2)] ring-1 ring-black/[0.08] backdrop-blur-xl animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-black/[0.06] px-5 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[#86868B]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari model, brand, lokal, karbon..."
            className="w-full bg-transparent text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none"
          />
          <button
            type="button"
            onClick={closeSearch}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#6E6E73] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F]"
            aria-label="Tutup pencarian"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-3 subtle-scroll">
          <div className="mb-2 px-2 text-[10.5px] font-semibold uppercase tracking-wider text-[#86868B]">
            {query.trim() ? `${results.length} Hasil` : 'Populer'}
          </div>

          {results.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-[#424245]">
                Tidak ada hasil untuk &ldquo;{query}&rdquo;.
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((shoe) => (
                <li key={shoe.slug}>
                  <Link
                    href={`/sepatu/${shoe.slug}`}
                    onClick={closeSearch}
                    className="group flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-[#F5F5F7]"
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
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono-nums text-xs text-[#86868B]">
                        <span className="font-semibold text-[#1D1D1F]">{formatPriceRange(shoe)}</span>
                        <span>·</span>
                        <span>{formatWeight(shoe.weightGrams)}</span>
                        <span>·</span>
                        <span>{PLATE_LABELS[shoe.plate]}</span>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#86868B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#FF4D1C]" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-end border-t border-black/[0.06] bg-[#F5F5F7]/70 px-5 py-2.5 text-[11px]">
          <Link
            href="/katalog"
            onClick={closeSearch}
            className="font-semibold text-[#FF4D1C] hover:underline"
          >
            Semua {RUNNING_SHOES.length} sepatu →
          </Link>
        </div>
      </div>
    </div>
  );
}

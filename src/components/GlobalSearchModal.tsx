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
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#111318]/40 px-4 pt-[10vh] backdrop-blur-sm animate-backdrop-in"
      onClick={closeSearch}
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian sepatu"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-[0_24px_64px_rgba(15,23,42,0.22)] animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#E5E7EB] px-5 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-[#64748B]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari model, brand, 'lokal', 'karbon', 'trail'..."
            className="w-full bg-transparent text-sm text-[#111318] placeholder:text-[#94A3B8] focus:outline-none"
          />
          <button
            type="button"
            onClick={closeSearch}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[#64748B] transition-colors hover:bg-[#E2E8F0] hover:text-[#111318]"
            aria-label="Tutup pencarian"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-3 subtle-scroll">
          <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            {query.trim() ? `Hasil pencarian (${results.length})` : 'Sepatu Lari Populer'}
          </div>

          {results.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-[#334155]">
                Tidak ada sepatu yang cocok dengan &ldquo;{query}&rdquo;.
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Coba kata kunci seperti Novablast, Hyperblast, Pegasus, Lokal, atau Trail.
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((shoe) => (
                <li key={shoe.slug}>
                  <Link
                    href={`/sepatu/${shoe.slug}`}
                    onClick={closeSearch}
                    className="group flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-[#F1F5F9]"
                  >
                    <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] p-1">
                      <ShoeVisual shoe={shoe} showShadow={false} className="h-full w-full" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[#111318]">
                          {shoe.brand} {shoe.name}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            shoe.brandOrigin === 'local'
                              ? 'border border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                              : 'bg-[#E2E8F0] text-[#334155]'
                          }`}
                        >
                          {shoe.brandOrigin === 'local' ? 'Lokal' : 'Global'}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#64748B] font-mono-nums">
                        <span className="font-semibold text-[#111318]">{formatPriceRange(shoe)}</span>
                        <span>·</span>
                        <span>{formatWeight(shoe.weightGrams)}</span>
                        <span>·</span>
                        <span>{PLATE_LABELS[shoe.plate]}</span>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#64748B] transition-transform group-hover:translate-x-0.5 group-hover:text-[#FF4D1C]" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#E5E7EB] bg-[#F1F5F9] px-5 py-2.5 text-[11px] text-[#64748B]">
          <span>Tekan ESC untuk menutup</span>
          <Link
            href="/katalog"
            onClick={closeSearch}
            className="font-semibold text-[#FF4D1C] hover:underline"
          >
            Lihat semua {RUNNING_SHOES.length} sepatu →
          </Link>
        </div>
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, X, Scale } from 'lucide-react';
import { useCompare } from '@/context/CompareContext';
import { ShoeVisual } from './ShoeVisual';
import { trackEvent } from '@/lib/analytics';

export function CompareTray() {
  const pathname = usePathname();
  const { compareShoes, removeCompare, clearCompare } = useCompare();

  // Hide on compare page itself or finder root so the bottom Finder console is never overlapped
  if (compareShoes.length === 0 || pathname === '/' || pathname.startsWith('/bandingkan')) {
    return null;
  }

  const compareHref = `/bandingkan/?ids=${compareShoes.map((s) => s.slug).join(',')}`;

  return (
    <div
      className="fixed bottom-4 left-1/2 z-40 hidden w-[calc(100%-1.5rem)] max-w-4xl -translate-x-1/2 animate-modal-in md:block"
      role="region"
      aria-label="Daftar perbandingan sepatu"
    >
      <div className="apple-glass flex items-center justify-between gap-3 rounded-full px-3 py-2 shadow-[0_14px_40px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.08]">
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto no-scrollbar">
          <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] sm:flex">
            <Scale className="h-3.5 w-3.5" />
          </div>
          {compareShoes.map((shoe) => (
            <div
              key={shoe.slug}
              className="group relative flex shrink-0 items-center gap-1.5 rounded-full bg-[#F5F5F7] py-1 pl-1.5 pr-2.5 lg:gap-2"
            >
              <ShoeVisual shoe={shoe} showShadow={false} className="h-6 w-10 lg:w-11" />
              <div className="max-w-[78px] truncate text-xs font-medium text-[#1D1D1F] lg:max-w-[96px]">
                {shoe.name}
              </div>
              <button
                type="button"
                onClick={() => removeCompare(shoe.slug)}
                className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full text-[#86868B] transition-colors hover:bg-black/10 hover:text-[#1D1D1F]"
                aria-label={`Hapus ${shoe.name} dari perbandingan`}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={clearCompare}
            className="hidden rounded-full px-2.5 py-1.5 text-xs font-medium text-[#86868B] transition-colors hover:bg-black/[0.05] hover:text-[#1D1D1F] lg:inline-flex"
          >
            Reset
          </button>
          <Link
            href={compareHref}
            onClick={() => trackEvent('compare_open', { count: compareShoes.length, source: 'tray' })}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FF4D1C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
          >
            Adu ({compareShoes.length})
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

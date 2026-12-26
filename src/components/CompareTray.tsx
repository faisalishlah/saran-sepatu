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
      className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-4xl -translate-x-1/2 animate-modal-in md:bottom-4"
      role="region"
      aria-label="Daftar perbandingan sepatu"
    >
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-white/95 px-3 py-2 shadow-[0_14px_36px_rgba(15,23,42,0.14)] backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto subtle-scroll">
          <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#334155] sm:flex">
            <Scale className="h-4 w-4" />
          </div>
          {compareShoes.map((shoe) => (
            <div
              key={shoe.slug}
              className="group relative flex shrink-0 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F1F5F9] py-1 pl-1.5 pr-2"
            >
              <ShoeVisual shoe={shoe} showShadow={false} className="h-7 w-11" />
              <div className="max-w-[92px] truncate text-xs font-medium text-[#111318]">
                {shoe.name}
              </div>
              <button
                type="button"
                onClick={() => removeCompare(shoe.slug)}
                className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full text-[#64748B] transition-colors hover:bg-[#E2E8F0] hover:text-[#111318]"
                aria-label={`Hapus ${shoe.name} dari perbandingan`}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={clearCompare}
            className="hidden rounded-lg px-2 py-1.5 text-xs font-medium text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#111318] sm:inline-flex"
          >
            Reset
          </button>
          <Link
            href={compareHref}
            onClick={() => trackEvent('compare_open', { count: compareShoes.length, source: 'tray' })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#111318] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#FF4D1C] hover:text-white"
          >
            Bandingkan ({compareShoes.length})
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

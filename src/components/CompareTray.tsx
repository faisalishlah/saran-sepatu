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
  const previewShoes = compareShoes.slice(0, 2);
  const extraCount = compareShoes.length - previewShoes.length;

  return (
    <div
      className="fixed bottom-[calc(3.5rem+env(safe-area-inset-bottom)+0.6rem)] left-1/2 z-30 w-auto max-w-[calc(100%-1.5rem)] -translate-x-1/2 animate-modal-in md:bottom-4 md:w-[calc(100%-1.5rem)] md:max-w-4xl"
      role="region"
      aria-label="Daftar perbandingan sepatu"
    >
      {/* Mobile compact floating pill */}
      <div className="apple-glass flex items-center gap-2 rounded-full py-1.5 pl-2 pr-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.14)] ring-1 ring-black/[0.08] md:hidden">
        <div className="flex shrink-0 items-center -space-x-2" aria-hidden="true">
          {previewShoes.map((shoe) => (
            <div
              key={shoe.slug}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F7] p-0.5 ring-2 ring-white"
            >
              <ShoeVisual shoe={shoe} showShadow={false} className="h-full w-full" />
            </div>
          ))}
          {extraCount > 0 && (
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1D1D1F] font-mono text-[10px] font-bold text-white ring-2 ring-white">
              +{extraCount}
            </span>
          )}
        </div>

        <Link
          href={compareHref}
          onClick={() => trackEvent('compare_open', { count: compareShoes.length, source: 'tray_mobile' })}
          className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FF4D1C] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
        >
          Bandingkan ({compareShoes.length})
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>

        <button
          type="button"
          onClick={clearCompare}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#6E6E73] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F]"
          aria-label="Reset daftar perbandingan"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Desktop expanded tray */}
      <div className="apple-glass hidden items-center justify-between gap-3 rounded-full px-3 py-2 shadow-[0_14px_40px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.08] md:flex">
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto no-scrollbar">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F]">
            <Scale className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          {compareShoes.map((shoe) => (
            <div
              key={shoe.slug}
              className="group relative flex shrink-0 items-center gap-1.5 rounded-full bg-[#F5F5F7] py-1 pl-1.5 pr-2 lg:gap-2"
            >
              <ShoeVisual shoe={shoe} showShadow={false} className="h-6 w-10 lg:w-11" />
              <div className="max-w-[84px] truncate text-xs font-medium text-[#1D1D1F] lg:max-w-[104px]">
                {shoe.name}
              </div>
              <button
                type="button"
                onClick={() => removeCompare(shoe.slug)}
                className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-full text-[#6E6E73] transition-colors hover:bg-black/10 hover:text-[#1D1D1F]"
                aria-label={`Hapus ${shoe.name} dari perbandingan`}
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={clearCompare}
            className="inline-flex rounded-full px-2.5 py-1.5 text-xs font-medium text-[#6E6E73] transition-colors hover:bg-black/[0.05] hover:text-[#1D1D1F]"
          >
            Reset
          </button>
          <Link
            href={compareHref}
            onClick={() => trackEvent('compare_open', { count: compareShoes.length, source: 'tray' })}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FF4D1C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
          >
            Bandingkan ({compareShoes.length})
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

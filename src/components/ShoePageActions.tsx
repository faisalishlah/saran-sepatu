'use client';

import React from 'react';
import Link from 'next/link';
import { ExternalLink, Scale, Check, Shuffle } from 'lucide-react';
import type { RunningShoe } from '@/lib/types';
import { getShopeeLink, getTikTokShopLink } from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import { useCompare } from '@/context/CompareContext';

export function ShoePageActions({ shoe }: { shoe: RunningShoe }) {
  const { isInCompare, toggleCompare } = useCompare();
  const compared = isInCompare(shoe.slug);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <a
          href={getShopeeLink(shoe)}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() =>
            trackEvent('affiliate_click', {
              marketplace: 'shopee',
              slug: shoe.slug,
              source: 'detail_page',
            })
          }
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EE4D2D] px-5 py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-92"
        >
          Beli di Shopee
          <ExternalLink className="h-4 w-4" />
        </a>
        <a
          href={getTikTokShopLink(shoe)}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() =>
            trackEvent('affiliate_click', {
              marketplace: 'tiktok',
              slug: shoe.slug,
              source: 'detail_page',
            })
          }
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
        >
          Beli di TikTok Shop
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => toggleCompare(shoe.slug)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors ${
            compared
              ? 'border-[#2563EB] bg-[#2563EB]/8 text-[#2563EB]'
              : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
          }`}
        >
          {compared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
          {compared ? 'Ada di Bandingkan' : 'Tambah ke Bandingkan'}
        </button>
        <Link
          href={`/mirip?shoe=${shoe.slug}`}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
        >
          <Shuffle className="h-3.5 w-3.5" />
          Cari Alternatif Mirip
        </Link>
      </div>
    </div>
  );
}

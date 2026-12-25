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
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D1C] px-5 py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-92"
        >
          Cek Harga Live · Shopee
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
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#111318] px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E222B]"
        >
          Cek Harga Live · TikTok Shop
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => toggleCompare(shoe.slug)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors ${
            compared
              ? 'border-[#FF4D1C] bg-[#FFF1ED] text-[#FF4D1C]'
              : 'border-[#E5E7EB] bg-white text-[#334155] hover:bg-[#F1F5F9]'
          }`}
        >
          {compared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
          {compared ? 'Ada di Bandingkan' : 'Tambah ke Bandingkan'}
        </button>
        <Link
          href={`/mirip?shoe=${shoe.slug}`}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F1F5F9]"
        >
          <Shuffle className="h-3.5 w-3.5" />
          Cari Alternatif Mirip
        </Link>
      </div>
    </div>
  );
}

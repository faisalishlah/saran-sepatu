'use client';

import React from 'react';
import Link from 'next/link';
import { ExternalLink, Scale, Check, Shuffle, ShieldCheck, Globe } from 'lucide-react';
import type { RunningShoe } from '@/lib/types';
import {
  MARKETPLACE_SAFETY_TIP,
  getOfficialStoreLink,
  getShopeeLink,
  getTikTokShopLink,
  getTokopediaLink,
} from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import { useCompare } from '@/context/CompareContext';

export function ShoePageActions({ shoe }: { shoe: RunningShoe }) {
  const { isInCompare, toggleCompare } = useCompare();
  const compared = isInCompare(shoe.slug);
  const officialUrl = getOfficialStoreLink(shoe);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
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
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FF4D1C] px-3 py-3 text-xs font-bold text-white transition-opacity hover:opacity-92"
        >
          Shopee (Mall/Ori)
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
        <a
          href={getTokopediaLink(shoe)}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() =>
            trackEvent('affiliate_click', {
              marketplace: 'tokopedia',
              slug: shoe.slug,
              source: 'detail_page',
            })
          }
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-3 py-3 text-xs font-bold text-white transition-colors hover:bg-[#047857]"
        >
          Tokopedia Official
          <ExternalLink className="h-3.5 w-3.5" />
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
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#111318] px-3 py-3 text-xs font-bold text-white transition-colors hover:bg-[#1E222B]"
        >
          TikTok Shop
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
          {MARKETPLACE_SAFETY_TIP}
        </span>
        {officialUrl && (
          <a
            href={officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackEvent('affiliate_click', {
                marketplace: 'official_web',
                slug: shoe.slug,
                source: 'detail_page',
              })
            }
            className="inline-flex items-center gap-1 font-semibold text-[#111318] hover:text-[#FF4D1C] hover:underline"
          >
            <Globe className="h-3 w-3" />
            Web Resmi Brand
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        )}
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

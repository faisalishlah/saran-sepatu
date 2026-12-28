'use client';

import React from 'react';
import Link from 'next/link';
import { ExternalLink, Scale, Check, Shuffle, ShieldCheck } from 'lucide-react';
import type { RunningShoe } from '@/lib/types';
import {
  MARKETPLACE_SAFETY_TIP,
  getShopeeLink,
  getShopeeOfficialStoreLink,
} from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import { useCompare } from '@/context/CompareContext';

export function ShoePageActions({ shoe }: { shoe: RunningShoe }) {
  const { isInCompare, toggleCompare } = useCompare();
  const compared = isInCompare(shoe.slug);
  const shopeeUrl = getShopeeLink(shoe);
  const hasDirectShopeeProduct = Boolean(shoe.buyLinks.shopeeUrl);
  const shopeeOfficialStoreUrl = hasDirectShopeeProduct
    ? null
    : getShopeeOfficialStoreLink(shoe);

  return (
    <div className="space-y-2.5">
      {shopeeOfficialStoreUrl ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <a
            href={shopeeOfficialStoreUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() =>
              trackEvent('affiliate_click', {
                marketplace: 'shopee_official_store',
                slug: shoe.slug,
                source: 'detail_page',
              })
            }
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
          >
            Official Store Shopee
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href={shopeeUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() =>
              trackEvent('affiliate_click', {
                marketplace: 'shopee',
                slug: shoe.slug,
                source: 'detail_page',
              })
            }
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#F5F5F7] px-4 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
          >
            Cari Model di Shopee
            <ExternalLink className="h-3.5 w-3.5 text-[#86868B]" />
          </a>
        </div>
      ) : (
        <a
          href={shopeeUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() =>
            trackEvent('affiliate_click', {
              marketplace: 'shopee',
              slug: shoe.slug,
              source: 'detail_page',
            })
          }
          className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
        >
          {hasDirectShopeeProduct ? 'Beli di Shopee' : 'Cari di Shopee'}
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#86868B]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
          {MARKETPLACE_SAFETY_TIP}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => toggleCompare(shoe.slug)}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors ${
            compared
              ? 'bg-[#1D1D1F] text-white'
              : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E8E8ED]'
          }`}
        >
          {compared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
          {compared ? 'Di Bandingkan' : 'Bandingkan'}
        </button>
        <Link
          href={`/mirip?shoe=${shoe.slug}`}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#F5F5F7] px-4 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
        >
          <Shuffle className="h-3.5 w-3.5" />
          Cari Mirip
        </Link>
      </div>
    </div>
  );
}

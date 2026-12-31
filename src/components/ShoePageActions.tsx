'use client';

import React from 'react';
import Link from 'next/link';
import { ExternalLink, Scale, Check, Shuffle, ShieldCheck, Bell, BellRing } from 'lucide-react';
import type { RunningShoe } from '@/lib/types';
import {
  MARKETPLACE_SAFETY_TIP,
  getShopeeAuthorizedStoreLink,
  getShopeeLink,
  getShopeeOfficialStoreLink,
} from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import { useCompare } from '@/context/CompareContext';
import { useWatchlist } from '@/context/WatchlistContext';

export function TrackedShopeeLink({
  href,
  slug,
  source,
  marketplace = 'shopee',
  className,
  ariaLabel,
  children,
}: {
  href: string;
  slug: string;
  source: string;
  marketplace?: 'shopee' | 'shopee_official_store' | 'shopee_authorized_store';
  className?: string;
  ariaLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer sponsored"
      aria-label={ariaLabel}
      onClick={() =>
        trackEvent('affiliate_click', {
          marketplace,
          slug,
          source,
        })
      }
      className={className}
    >
      {children}
    </a>
  );
}

export function ShoePageActions({ shoe }: { shoe: RunningShoe }) {
  const { isInCompare, toggleCompare } = useCompare();
  const { isWatched, toggleWatch } = useWatchlist();
  const compared = isInCompare(shoe.slug);
  const watched = isWatched(shoe.slug);
  const shopeeUrl = getShopeeLink(shoe);
  const hasDirectShopeeProduct = Boolean(shoe.buyLinks.shopeeUrl);
  const shopeeOfficialStoreUrl = hasDirectShopeeProduct
    ? null
    : getShopeeOfficialStoreLink(shoe);
  const authorizedStore =
    hasDirectShopeeProduct || shopeeOfficialStoreUrl
      ? null
      : getShopeeAuthorizedStoreLink(shoe);
  const primaryStoreCta = shopeeOfficialStoreUrl
    ? {
        url: shopeeOfficialStoreUrl,
        label: 'Official Store Shopee',
        marketplace: 'shopee_official_store' as const,
      }
    : authorizedStore
    ? {
        url: authorizedStore.url,
        label: authorizedStore.storeName,
        marketplace: 'shopee_authorized_store' as const,
      }
    : null;

  return (
    <div className="space-y-2.5">
      {primaryStoreCta ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <TrackedShopeeLink
            href={primaryStoreCta.url}
            slug={shoe.slug}
            source="detail_page"
            marketplace={primaryStoreCta.marketplace}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
          >
            {primaryStoreCta.label}
            <ExternalLink className="h-3.5 w-3.5" />
          </TrackedShopeeLink>
          <TrackedShopeeLink
            href={shopeeUrl}
            slug={shoe.slug}
            source="detail_page"
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#F5F5F7] px-4 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
          >
            Cari Model di Shopee
            <ExternalLink className="h-3.5 w-3.5 text-[#6E6E73]" />
          </TrackedShopeeLink>
        </div>
      ) : (
        <TrackedShopeeLink
          href={shopeeUrl}
          slug={shoe.slug}
          source="detail_page"
          className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
        >
          {hasDirectShopeeProduct ? 'Beli di Shopee' : 'Cari di Shopee'}
          <ExternalLink className="h-3.5 w-3.5" />
        </TrackedShopeeLink>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#6E6E73]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
          {MARKETPLACE_SAFETY_TIP}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-1">
        <button
          type="button"
          onClick={() => toggleWatch(shoe.slug)}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
            watched
              ? 'bg-[#ECFDF5] text-[#047857] ring-1 ring-[#059669]/25'
              : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E8E8ED]'
          }`}
        >
          {watched ? <BellRing className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
          {watched ? 'Dipantau' : 'Pantau'}
        </button>
        <button
          type="button"
          onClick={() => toggleCompare(shoe.slug)}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
            compared
              ? 'bg-[#1D1D1F] text-white'
              : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E8E8ED]'
          }`}
        >
          {compared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
          {compared ? 'Banding' : 'Bandingkan'}
        </button>
        <Link
          href={`/mirip/?shoe=${shoe.slug}`}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#F5F5F7] px-3 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
        >
          <Shuffle className="h-3.5 w-3.5" />
          Mirip
        </Link>
      </div>
    </div>
  );
}

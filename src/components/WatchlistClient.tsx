'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Minus,
  Plus,
  Share,
  Trash2,
} from 'lucide-react';
import { RUNNING_SHOES, getShoeBySlug } from '@/data/categories/running';
import { useWatchlist, getEffectiveShoePrice } from '@/context/WatchlistContext';
import { usePwa } from '@/context/PwaContext';
import { formatIsoDateId, getRealPriceRecord } from '@/lib/price-history';
import {
  getShopeeAuthorizedStoreLink,
  getShopeeLink,
  getShopeeOfficialStoreLink,
} from '@/lib/affiliate';
import { formatIdr, formatIdrShort } from '@/lib/format';
import { trackEvent } from '@/lib/analytics';
import { ShoeVisual } from '@/components/ShoeVisual';
import { PriceHistoryCard } from '@/components/PriceHistoryCard';

const QUICK_ADD_SLUGS = [
  'mills-treximo-omega',
  '910-nineten-haze-2-0',
  'kanky-story-honjo',
  'specs-coanda-sv',
  'ardiles-nfinity-helios',
  'mills-enermax-dynaplate',
];

function getBestShopeeHref(shoeSlug: string): {
  href: string;
  label: string;
} {
  const shoe = getShoeBySlug(shoeSlug);
  if (!shoe) return { href: 'https://shopee.co.id', label: 'Shopee' };
  if (shoe.buyLinks.shopeeUrl) {
    return { href: shoe.buyLinks.shopeeUrl, label: 'Beli Shopee' };
  }
  const official = getShopeeOfficialStoreLink(shoe);
  if (official) return { href: official, label: 'Official Shopee' };
  const auth = getShopeeAuthorizedStoreLink(shoe);
  if (auth) return { href: auth.url, label: auth.storeName };
  return { href: getShopeeLink(shoe), label: 'Cari Shopee' };
}

export function WatchlistClient() {
  const {
    items,
    reachedCount,
    hydrated,
    isWatched,
    saveWatch,
    toggleWatch,
    updateTargetPrice,
    removeWatch,
  } = useWatchlist();
  const { canInstall, isIos, isStandalone, promptInstall } = usePwa();

  const [tab, setTab] = useState<'watchlist' | 'deals'>('watchlist');
  const [dealsFilter, setDealsFilter] = useState<'all' | 'discounted'>('all');
  const [expandedCharts, setExpandedCharts] = useState<Record<string, boolean>>({});
  const [showIosTip, setShowIosTip] = useState(false);

  const realTrackedList = useMemo(() => {
    return RUNNING_SHOES.filter(
      (shoe) => shoe.availability !== 'discontinued' && getRealPriceRecord(shoe.slug) !== null
    )
      .map((shoe) => {
        const record = getRealPriceRecord(shoe.slug)!;
        const latest = record.latest;
        const hasDiscount =
          typeof latest.regularPriceIdr === 'number' &&
          latest.regularPriceIdr > latest.priceIdr;
        const discountPct = hasDiscount
          ? Math.round(
              ((latest.regularPriceIdr! - latest.priceIdr) / latest.regularPriceIdr!) * 100
            )
          : 0;
        return { shoe, record, latest, hasDiscount, discountPct };
      })
      .sort((a, b) => {
        if (b.discountPct !== a.discountPct) return b.discountPct - a.discountPct;
        return a.latest.priceIdr - b.latest.priceIdr;
      });
  }, []);

  const discountedCount = useMemo(
    () => realTrackedList.filter((entry) => entry.hasDiscount).length,
    [realTrackedList]
  );

  const filteredDeals = useMemo(() => {
    if (dealsFilter === 'discounted') {
      return realTrackedList.filter((entry) => entry.hasDiscount);
    }
    return realTrackedList;
  }, [dealsFilter, realTrackedList]);

  const quickAddShoes = useMemo(
    () =>
      QUICK_ADD_SLUGS.map((slug) => getShoeBySlug(slug)).filter(
        (s): s is NonNullable<typeof s> => Boolean(s && s.availability !== 'discontinued')
      ),
    []
  );

  const toggleChart = (slug: string) => {
    setExpandedCharts((prev) => ({ ...prev, [slug]: !prev[slug] }));
  };

  return (
    <main className="mx-auto max-w-4xl bg-white px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 md:pb-24">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-black/[0.06] pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            Pantauan Harga
          </h1>
          <p className="mt-1 text-xs font-medium text-[#6E6E73] sm:text-sm">
            Simpan sepatu incaran &amp; cek promo real harian di HP.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canInstall && (
            <button
              type="button"
              onClick={() => {
                promptInstall().then((accepted) => {
                  trackEvent('pwa_install_click', { accepted });
                });
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D1D1F] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#FF4D1C]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Install App HP
            </button>
          )}
          {!canInstall && isIos && !isStandalone && (
            <button
              type="button"
              onClick={() => setShowIosTip((prev) => !prev)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3.5 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
            >
              <Share className="h-3.5 w-3.5" aria-hidden="true" />
              Install iPhone
            </button>
          )}
        </div>
      </div>

      {showIosTip && (
        <div className="mt-3 rounded-[18px] bg-[#F5F5F7] px-4 py-3 text-xs text-[#424245]">
          Di Safari iPhone: ketuk tombol <span className="font-semibold text-[#1D1D1F]">Bagikan (Share)</span> lalu pilih{' '}
          <span className="font-semibold text-[#1D1D1F]">Tambah ke Layar Utama</span> agar terbuka seperti aplikasi.
        </div>
      )}

      {/* Summary Stats Strip */}
      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-[20px] bg-[#F5F5F7] px-3.5 py-3">
          <div className="text-[10.5px] font-medium text-[#6E6E73]">Incaran Saya</div>
          <div className="mt-0.5 font-mono-nums text-xl font-bold text-[#1D1D1F]">
            {hydrated ? items.length : '–'}
          </div>
        </div>
        <div className="rounded-[20px] bg-[#ECFDF5] px-3.5 py-3">
          <div className="text-[10.5px] font-medium text-[#047857]">Target Tercapai</div>
          <div className="mt-0.5 font-mono-nums text-xl font-bold text-[#047857]">
            {hydrated ? reachedCount : '–'}
          </div>
        </div>
        <div className="rounded-[20px] bg-[#FFF4F0] px-3.5 py-3">
          <div className="text-[10.5px] font-medium text-[#D9380E]">Promo Real</div>
          <div className="mt-0.5 font-mono-nums text-xl font-bold text-[#D9380E]">
            {discountedCount}
          </div>
        </div>
      </div>

      {/* 2-Tab Segmented Switcher */}
      <div
        className="mt-5 grid grid-cols-2 gap-1 rounded-full bg-[#F5F5F7] p-1"
        role="tablist"
        aria-label="Tab pantauan harga"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'watchlist'}
          onClick={() => setTab('watchlist')}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-all ${
            tab === 'watchlist'
              ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
              : 'text-[#6E6E73] hover:text-[#1D1D1F]'
          }`}
        >
          <Bell className="h-3.5 w-3.5" aria-hidden="true" />
          Incaran {hydrated && items.length > 0 ? `(${items.length})` : ''}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'deals'}
          onClick={() => setTab('deals')}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-all ${
            tab === 'deals'
              ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
              : 'text-[#6E6E73] hover:text-[#1D1D1F]'
          }`}
        >
          Promo Real ({realTrackedList.length})
        </button>
      </div>

      {/* WATCHLIST TAB */}
      {tab === 'watchlist' && (
        <div className="mt-5 space-y-3.5">
          {hydrated && items.length === 0 ? (
            <div className="rounded-[24px] bg-[#F5F5F7] p-5 sm:p-6">
              <div className="text-center">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#FF4D1C] shadow-xs">
                  <Bell className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-3 font-display text-lg font-bold text-[#1D1D1F]">
                  Belum ada sepatu incaran
                </h2>
                <p className="mx-auto mt-1 max-w-sm text-xs text-[#6E6E73]">
                  Tap tombol <span className="font-semibold text-[#1D1D1F]">+ Pantau</span> pada sepatu di bawah agar target hargamu tersimpan otomatis di HP ini.
                </p>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {quickAddShoes.map((shoe) => {
                  const rec = getRealPriceRecord(shoe.slug);
                  const current = rec?.latest.priceIdr ?? shoe.priceIdr;
                  return (
                    <div
                      key={shoe.slug}
                      className="flex items-center gap-3 rounded-[18px] bg-white p-3 ring-1 ring-black/[0.05]"
                    >
                      <ShoeVisual
                        shoe={shoe}
                        showShadow={false}
                        className="h-12 w-16 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                          {shoe.brand}
                        </div>
                        <div className="truncate font-display text-xs font-bold text-[#1D1D1F]">
                          {shoe.name}
                        </div>
                        <div className="font-mono-nums text-[11px] font-semibold text-[#424245]">
                          {formatIdr(current)}
                          {rec && (
                            <span className="ml-1 rounded-full bg-[#ECFDF5] px-1.5 py-0.5 font-sans text-[9px] font-semibold text-[#047857]">
                              Real
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => saveWatch(shoe.slug)}
                        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#1D1D1F] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#FF4D1C]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Pantau
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            items.map((item) => {
              const shoe = getShoeBySlug(item.slug);
              if (!shoe) return null;
              const record = getRealPriceRecord(shoe.slug);
              const currentPrice = getEffectiveShoePrice(shoe);
              const isReached = currentPrice <= item.targetPriceIdr;
              const gap = currentPrice - item.targetPriceIdr;
              const step = currentPrice < 1_000_000 ? 25_000 : 50_000;
              const sliderMin = Math.max(50_000, Math.round((currentPrice * 0.6) / 10_000) * 10_000);
              const sliderMax = Math.max(sliderMin + step * 2, Math.round((currentPrice * 1.15) / 10_000) * 10_000);
              const progressPct =
                sliderMax > sliderMin
                  ? Math.max(0, Math.min(100, ((item.targetPriceIdr - sliderMin) / (sliderMax - sliderMin)) * 100))
                  : 50;
              const shopeeCta = getBestShopeeHref(shoe.slug);
              const chartOpen = Boolean(expandedCharts[shoe.slug]);
              const updatedText = record
                ? formatIsoDateId(record.latest.date).fullDateLabel
                : null;

              return (
                <article
                  key={shoe.slug}
                  className="rounded-[24px] bg-[#F5F5F7] p-4 sm:p-5"
                >
                  <div className="flex items-start gap-3">
                    <Link
                      href={`/sepatu/${shoe.slug}`}
                      className="flex h-16 w-20 shrink-0 items-center justify-center rounded-[16px] bg-white p-1.5 ring-1 ring-black/[0.04]"
                    >
                      <ShoeVisual shoe={shoe} showShadow={false} className="h-full w-full" />
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                        <span>{shoe.brand}</span>
                        {record && (
                          <span className="rounded-full bg-[#ECFDF5] px-1.5 py-0.5 font-sans text-[9px] font-semibold normal-case tracking-normal text-[#047857]">
                            Real{updatedText ? ` · ${updatedText}` : ''}
                          </span>
                        )}
                        {shoe.availability === 'limited' && (
                          <span className="rounded-full bg-amber-100 px-1.5 py-0.5 font-sans text-[9px] font-semibold normal-case tracking-normal text-amber-800">
                            Terbatas
                          </span>
                        )}
                        {shoe.availability === 'discontinued' && (
                          <span className="rounded-full bg-[#E8E8ED] px-1.5 py-0.5 font-sans text-[9px] font-semibold normal-case tracking-normal text-[#424245]">
                            Stok Habis
                          </span>
                        )}
                      </div>

                      <Link
                        href={`/sepatu/${shoe.slug}`}
                        className="mt-0.5 block truncate font-display text-base font-bold text-[#1D1D1F] hover:text-[#FF4D1C]"
                      >
                        {shoe.name}
                      </Link>

                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="font-mono-nums text-sm font-bold text-[#1D1D1F]">
                          {formatIdr(currentPrice)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            isReached
                              ? 'bg-[#ECFDF5] text-[#047857]'
                              : 'bg-white text-[#6E6E73] ring-1 ring-black/[0.06]'
                          }`}
                        >
                          {isReached ? (
                            <>
                              <BellRing className="h-3 w-3" aria-hidden="true" />
                              Target Tercapai!
                            </>
                          ) : (
                            `Selisih ${formatIdrShort(gap)}`
                          )}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeWatch(shoe.slug)}
                      aria-label={`Hapus ${shoe.brand} ${shoe.name} dari incaran`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#6E6E73] ring-1 ring-black/[0.05] transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Target Harga Controls */}
                  <div className="mt-3.5 rounded-[18px] bg-white p-3.5 ring-1 ring-black/[0.04]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#6E6E73]">
                        Target Harga
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateTargetPrice(shoe.slug, item.targetPriceIdr - step)}
                          aria-label={`Kurangi target ${shoe.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={item.targetPriceIdr}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (Number.isFinite(val) && val >= 50_000) {
                              updateTargetPrice(shoe.slug, val);
                            }
                          }}
                          aria-label={`Input target harga ${shoe.name}`}
                          className="h-9 w-28 rounded-full bg-[#F5F5F7] px-3 text-center font-mono-nums text-xs font-bold text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#FF4D1C]/30"
                        />
                        <button
                          type="button"
                          onClick={() => updateTargetPrice(shoe.slug, item.targetPriceIdr + step)}
                          aria-label={`Naikkan target ${shoe.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3">
                      <input
                        type="range"
                        min={sliderMin}
                        max={sliderMax}
                        step={10_000}
                        value={Math.min(sliderMax, Math.max(sliderMin, item.targetPriceIdr))}
                        onChange={(e) => updateTargetPrice(shoe.slug, Number(e.target.value))}
                        aria-label={`Geser target harga ${shoe.name}`}
                        className="budget-slider w-full"
                        style={{
                          background: `linear-gradient(to right, #FF4D1C 0%, #FF4D1C ${progressPct}%, #E5E5EA ${progressPct}%, #E5E5EA 100%)`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <a
                      href={shopeeCta.href}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      onClick={() =>
                        trackEvent('affiliate_click', {
                          marketplace: 'shopee_watchlist',
                          slug: shoe.slug,
                          priceIdr: currentPrice,
                        })
                      }
                      className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
                    >
                      {shopeeCta.label}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    {record && (
                      <button
                        type="button"
                        onClick={() => toggleChart(shoe.slug)}
                        className="inline-flex h-10 items-center justify-center gap-1 rounded-full bg-white px-3.5 text-xs font-semibold text-[#1D1D1F] ring-1 ring-black/[0.06] transition-colors hover:bg-[#E8E8ED]"
                      >
                        Grafik
                        {chartOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>

                  {chartOpen && record && (
                    <div className="mt-3">
                      <PriceHistoryCard shoe={shoe} variant="compact" mode="real" />
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* PROMO REAL TAB */}
      {tab === 'deals' && (
        <div className="mt-5">
          <div className="mb-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDealsFilter('all')}
              className={`h-9 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                dealsFilter === 'all'
                  ? 'bg-[#1D1D1F] text-white'
                  : 'bg-[#F5F5F7] text-[#424245] hover:bg-[#E8E8ED]'
              }`}
            >
              Semua Real ({realTrackedList.length})
            </button>
            <button
              type="button"
              onClick={() => setDealsFilter('discounted')}
              className={`h-9 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                dealsFilter === 'discounted'
                  ? 'bg-[#059669] text-white'
                  : 'bg-[#F5F5F7] text-[#424245] hover:bg-[#E8E8ED]'
              }`}
            >
              Sedang Diskon ({discountedCount})
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filteredDeals.map(({ shoe, latest, hasDiscount, discountPct }) => {
              const watched = isWatched(shoe.slug);
              const shopeeCta = getBestShopeeHref(shoe.slug);
              const hasSizeCounts =
                typeof latest.availableSizes === 'number' &&
                typeof latest.totalSizes === 'number' &&
                latest.totalSizes > 0;

              return (
                <article
                  key={shoe.slug}
                  className="flex flex-col rounded-[22px] bg-[#F5F5F7] p-4"
                >
                  <div className="flex items-start gap-3">
                    <Link
                      href={`/sepatu/${shoe.slug}`}
                      className="flex h-16 w-20 shrink-0 items-center justify-center rounded-[14px] bg-white p-1.5 ring-1 ring-black/[0.04]"
                    >
                      <ShoeVisual shoe={shoe} showShadow={false} className="h-full w-full" />
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                          {shoe.brand}
                        </span>
                        {hasDiscount && (
                          <span className="rounded-full bg-[#ECFDF5] px-1.5 py-0.5 font-mono-nums text-[9.5px] font-bold text-[#047857]">
                            -{discountPct}%
                          </span>
                        )}
                      </div>
                      <Link
                        href={`/sepatu/${shoe.slug}`}
                        className="mt-0.5 block truncate font-display text-sm font-bold text-[#1D1D1F] hover:text-[#FF4D1C]"
                      >
                        {shoe.name}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
                        <span className="font-mono-nums text-sm font-bold text-[#1D1D1F]">
                          {formatIdr(latest.priceIdr)}
                        </span>
                        {hasDiscount && (
                          <span className="font-mono-nums text-[10.5px] text-[#86868B] line-through">
                            {formatIdr(latest.regularPriceIdr!)}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-[10.5px] text-[#6E6E73]">
                        {latest.inStock
                          ? hasSizeCounts
                            ? `Tersedia · ${latest.availableSizes}/${latest.totalSizes} ukuran`
                            : 'Tersedia di Web Resmi'
                          : 'Stok web resmi habis'}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleWatch(shoe.slug)}
                      className={`inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors ${
                        watched
                          ? 'bg-[#1D1D1F] text-white'
                          : 'bg-white text-[#1D1D1F] ring-1 ring-black/[0.06] hover:bg-[#E8E8ED]'
                      }`}
                    >
                      {watched ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Dipantau
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          Pantau
                        </>
                      )}
                    </button>
                    <Link
                      href={`/sepatu/${shoe.slug}`}
                      className="inline-flex h-9 items-center justify-center rounded-full bg-white px-3 text-xs font-semibold text-[#1D1D1F] ring-1 ring-black/[0.06] transition-colors hover:bg-[#E8E8ED]"
                    >
                      Detail
                    </Link>
                    <a
                      href={shopeeCta.href}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-full bg-[#FF4D1C] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
                    >
                      Shopee
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </main>
  );
}

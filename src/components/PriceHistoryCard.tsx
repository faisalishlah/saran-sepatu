'use client';

import React, { useId, useMemo, useRef, useState } from 'react';
import { Bell, BellRing, ChevronDown, ChevronUp, ExternalLink, RotateCcw } from 'lucide-react';
import type { RunningShoe } from '@/lib/types';
import { formatIdr, formatIdrShort, getEstimatedPriceRange } from '@/lib/format';
import { trackEvent } from '@/lib/analytics';
import { useWatchlist } from '@/context/WatchlistContext';
import {
  PRICE_SOURCE_DISPLAY,
  WINDOW_SHORT_LABELS,
  analyzePriceHistory,
  evaluateTargetPrice,
  formatIsoDateId,
  generateSimulatedPriceHistory,
  getDefaultTargetPrice,
  getPriceRoundStep,
  getRealPriceHistoryPoints,
  getRealPriceRecord,
  type BuyVerdictKind,
  type PriceRangeWindow,
  type RealPricePoint,
} from '@/lib/price-history';

export interface PriceHistoryCardProps {
  shoe: RunningShoe;
  variant?: 'compact' | 'full';
  mode?: 'real' | 'simulated';
}

const WINDOW_OPTIONS: PriceRangeWindow[] = ['30d', '90d', '180d'];
const SVG_WIDTH = 600;
const SVG_HEIGHT = 180;

const VERDICT_STYLES: Record<
  BuyVerdictKind,
  {
    stroke: string;
    gradientTop: string;
    badgeBg: string;
    badgeText: string;
    dotBg: string;
  }
> = {
  great_deal: {
    stroke: '#059669',
    gradientTop: '#059669',
    badgeBg: 'bg-[#ECFDF5]',
    badgeText: 'text-[#047857]',
    dotBg: 'bg-[#059669]',
  },
  fair_price: {
    stroke: '#1D1D1F',
    gradientTop: '#1D1D1F',
    badgeBg: 'bg-white ring-1 ring-black/[0.06]',
    badgeText: 'text-[#424245]',
    dotBg: 'bg-[#1D1D1F]',
  },
  wait_promo: {
    stroke: '#FF4D1C',
    gradientTop: '#FF4D1C',
    badgeBg: 'bg-[#FFF1ED]',
    badgeText: 'text-[#D9380E]',
    dotBg: 'bg-[#FF4D1C]',
  },
};

export function PriceHistoryCard({
  shoe,
  variant = 'compact',
  mode = 'real',
}: PriceHistoryCardProps) {
  if (mode === 'real') {
    const realRecord = getRealPriceRecord(shoe.slug);
    const realPoints = getRealPriceHistoryPoints(shoe.slug);
    if (!realRecord || realPoints.length === 0) {
      return null;
    }
    if (realPoints.length === 1) {
      return (
        <RealPriceDayOneCard
          shoe={shoe}
          latest={realRecord.latest}
          variant={variant}
        />
      );
    }
  }

  return (
    <PriceHistoryCardInner
      key={`${shoe.slug}-${mode}`}
      shoe={shoe}
      variant={variant}
      mode={mode}
    />
  );
}

function RealPriceDayOneCard({
  shoe,
  latest,
  variant,
}: {
  shoe: RunningShoe;
  latest: RealPricePoint;
  variant: 'compact' | 'full';
}) {
  const isFull = variant === 'full';
  const dateInfo = formatIsoDateId(latest.date);
  const sourceShort =
    latest.source === 'official_web'
      ? 'Web Resmi'
      : latest.source === 'shopee_api'
      ? 'Shopee API'
      : 'Shopee Official';
  const hasDiscount =
    typeof latest.regularPriceIdr === 'number' && latest.regularPriceIdr > latest.priceIdr;
  const discountPct = hasDiscount
    ? Math.round(((latest.regularPriceIdr! - latest.priceIdr) / latest.regularPriceIdr!) * 100)
    : 0;
  const hasSizeCounts =
    typeof latest.availableSizes === 'number' && typeof latest.totalSizes === 'number' && latest.totalSizes > 0;

  return (
    <div
      className={
        isFull
          ? 'rounded-[24px] bg-[#F5F5F7] p-5 sm:p-6'
          : 'rounded-[20px] bg-[#F5F5F7] p-3.5 sm:p-4'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
            Harga Terpantau
          </h3>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#047857]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
            Real · {sourceShort}
          </span>
        </div>
        <span className="font-mono-nums text-[10.5px] font-medium text-[#86868B]">
          {dateInfo.fullDateLabel}
        </span>
      </div>

      <div className="mt-2.5 flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-mono-nums text-xl font-bold tracking-[-0.02em] text-[#1D1D1F] sm:text-2xl">
            {formatIdr(latest.priceIdr)}
          </span>
          {hasDiscount && (
            <>
              <span className="font-mono-nums text-xs text-[#86868B] line-through">
                {formatIdr(latest.regularPriceIdr!)}
              </span>
              <span className="rounded-full bg-[#ECFDF5] px-1.5 py-0.5 font-mono-nums text-[10px] font-bold text-[#047857]">
                -{discountPct}%
              </span>
            </>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
            latest.inStock
              ? 'bg-white text-[#047857] ring-1 ring-[#059669]/20'
              : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
          }`}
        >
          {latest.inStock
            ? hasSizeCounts
              ? `Tersedia · ${latest.availableSizes}/${latest.totalSizes} ukuran`
              : latest.source === 'official_web'
              ? 'Tersedia di Web Resmi'
              : 'Tersedia di Shopee'
            : latest.source === 'official_web'
            ? 'Stok web resmi habis'
            : 'Stok Shopee habis'}
        </span>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6E6E73]">
        <span>Grafik tren harga otomatis muncul mulai hari ke-2 pantauan.</span>
        {latest.source === 'official_web' && latest.productUrl && (
          <a
            href={latest.productUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackEvent('affiliate_click', {
                marketplace: 'official_web_price_check',
                slug: shoe.slug,
                brand: shoe.brand,
              })
            }
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#1D1D1F] transition-colors hover:text-[#FF4D1C]"
          >
            Lihat di Web Resmi
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  );
}

function PriceHistoryCardInner({
  shoe,
  variant = 'compact',
  mode = 'real',
}: {
  shoe: RunningShoe;
  variant: 'compact' | 'full';
  mode: 'real' | 'simulated';
}) {
  const isFull = variant === 'full';
  const isSimulated = mode === 'simulated';
  const { getWatchItem, saveWatch } = useWatchlist();
  const watchItem = getWatchItem(shoe.slug);
  const rawId = useId();
  const gradientId = `price-hist-grad-${rawId.replace(/:/g, '')}`;
  const plotRef = useRef<HTMLDivElement | null>(null);

  const realRecord = useMemo(
    () => (isSimulated ? null : getRealPriceRecord(shoe.slug)),
    [isSimulated, shoe.slug]
  );
  const allPoints = useMemo(
    () =>
      isSimulated
        ? generateSimulatedPriceHistory(shoe, 180)
        : getRealPriceHistoryPoints(shoe.slug),
    [isSimulated, shoe]
  );
  const sourceLabel = useMemo(() => {
    if (isSimulated) return 'Simulasi · Shopee Official';
    return realRecord ? PRICE_SOURCE_DISPLAY[realRecord.latest.source] : 'Pantauan Real';
  }, [isSimulated, realRecord]);

  const roundStep = useMemo(() => getPriceRoundStep(shoe), [shoe]);
  const { min: rangeMin, max: rangeMax } = useMemo(() => getEstimatedPriceRange(shoe), [shoe]);

  const sliderMin = useMemo(
    () => Math.max(roundStep, Math.round((Math.min(rangeMin, allPoints[0]?.priceIdr ?? rangeMin) * 0.9) / roundStep) * roundStep),
    [rangeMin, allPoints, roundStep]
  );
  const sliderMax = useMemo(
    () =>
      Math.max(
        sliderMin + roundStep,
        Math.round(Math.max(rangeMax, allPoints[allPoints.length - 1]?.priceIdr ?? rangeMax) / roundStep) * roundStep
      ),
    [rangeMax, allPoints, roundStep, sliderMin]
  );

  const baseline90 = useMemo(
    () =>
      analyzePriceHistory(allPoints, '90d', undefined, {
        isSimulated,
        sourceLabel,
      }),
    [allPoints, isSimulated, sourceLabel]
  );

  const [windowKey, setWindowKey] = useState<PriceRangeWindow>('90d');
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [showTargetPanel, setShowTargetPanel] = useState<boolean>(isFull);
  const [targetPrice, setTargetPrice] = useState<number>(() =>
    getDefaultTargetPrice(shoe, baseline90)
  );
  const [simulatedDropActive, setSimulatedDropActive] = useState<boolean>(false);

  const baselineAnalysis = useMemo(
    () =>
      analyzePriceHistory(allPoints, windowKey, undefined, {
        isSimulated,
        sourceLabel,
      }),
    [allPoints, windowKey, isSimulated, sourceLabel]
  );

  const analysis = useMemo(
    () =>
      analyzePriceHistory(
        allPoints,
        windowKey,
        isSimulated && simulatedDropActive ? targetPrice : undefined,
        { isSimulated, sourceLabel }
      ),
    [allPoints, windowKey, isSimulated, simulatedDropActive, targetPrice, sourceLabel]
  );

  const isPriceDrop = targetPrice < baselineAnalysis.currentPrice;

  const evaluation = useMemo(
    () => evaluateTargetPrice(analysis, targetPrice),
    [analysis, targetPrice]
  );

  const points = analysis.points;
  const lastIndex = Math.max(0, points.length - 1);
  const clampedHover =
    hoverIndex !== null ? Math.max(0, Math.min(lastIndex, hoverIndex)) : null;
  const activePoint = clampedHover !== null ? points[clampedHover] : points[lastIndex];
  const isScrubbing = clampedHover !== null;

  const verdictStyle = VERDICT_STYLES[analysis.verdict];

  const { minScale, maxScale } = useMemo(() => {
    let lo = analysis.lowestPrice;
    let hi = analysis.highestPrice;
    if (showTargetPanel) {
      lo = Math.min(lo, targetPrice);
      hi = Math.max(hi, targetPrice);
    }
    const span = hi - lo;
    const pad = span > 0 ? span * 0.1 : Math.max(25_000, hi * 0.05);
    return { minScale: Math.max(0, lo - pad), maxScale: hi + pad };
  }, [analysis.lowestPrice, analysis.highestPrice, showTargetPanel, targetPrice]);

  const xPct = (index: number): number => {
    if (lastIndex <= 0) return 50;
    return (index / lastIndex) * 100;
  };

  const yPct = (price: number): number => {
    const span = maxScale - minScale;
    if (span <= 0) return 50;
    const norm = (price - minScale) / span;
    return 92 - norm * 84;
  };

  const { linePath, areaPath } = useMemo(() => {
    if (points.length === 0) return { linePath: '', areaPath: '' };
    const coords = points.map((pt, idx) => {
      const x = lastIndex > 0 ? (idx / lastIndex) * SVG_WIDTH : SVG_WIDTH / 2;
      const span = maxScale - minScale;
      const norm = span > 0 ? (pt.priceIdr - minScale) / span : 0.5;
      const y = ((92 - norm * 84) / 100) * SVG_HEIGHT;
      return { x, y };
    });

    const line = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const last = coords[coords.length - 1];
    const first = coords[0];
    const area = `${line} L ${last.x.toFixed(1)} ${SVG_HEIGHT} L ${first.x.toFixed(
      1
    )} ${SVG_HEIGHT} Z`;

    return { linePath: line, areaPath: area };
  }, [points, lastIndex, minScale, maxScale]);

  const avgYPct = yPct(analysis.averagePrice);
  const targetYPct = yPct(targetPrice);
  const lowXPct = xPct(analysis.lowestIndex);
  const lowYPct = yPct(analysis.lowestPrice);
  const currentYPct = yPct(analysis.currentPrice);
  const activeXPct = clampedHover !== null ? xPct(clampedHover) : 100;
  const activeYPct = activePoint ? yPct(activePoint.priceIdr) : currentYPct;

  const midIndex = Math.floor(lastIndex / 2);
  const firstLabel = points[0]?.label ?? '';
  const midLabel = points.length >= 3 ? points[midIndex]?.label ?? '' : '';
  const lastLabel = points[lastIndex]?.label ?? '';

  const updateIndexFromClientX = (clientX: number) => {
    const el = plotRef.current;
    if (!el || lastIndex <= 0) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setHoverIndex(Math.round(ratio * lastIndex));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    updateIndexFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' || e.buttons > 0 || e.pressure > 0) {
      updateIndexFromClientX(e.clientX);
    }
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      setHoverIndex(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (points.length === 0) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setHoverIndex((prev) => Math.max(0, (prev ?? lastIndex) - 1));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setHoverIndex((prev) => Math.min(lastIndex, (prev ?? lastIndex) + 1));
    } else if (e.key === 'Escape') {
      setHoverIndex(null);
    }
  };

  const handleWindowChange = (nextWindow: PriceRangeWindow) => {
    setWindowKey(nextWindow);
    setHoverIndex(null);
    trackEvent('price_history_window', {
      slug: shoe.slug,
      window: nextWindow,
    });
  };

  const handleSimulateDrop = () => {
    setSimulatedDropActive(true);
    setHoverIndex(null);
    trackEvent('price_target_simulate', {
      slug: shoe.slug,
      targetPrice,
      window: windowKey,
    });
  };

  const handleResetSimulation = () => {
    setSimulatedDropActive(false);
    setHoverIndex(null);
  };

  const lowestBadgeAlign =
    lowXPct < 18 ? 'left-0' : lowXPct > 82 ? 'right-0' : 'left-1/2 -translate-x-1/2';

  const statusColorClass =
    evaluation.status === 'reached'
      ? 'text-[#047857]'
      : evaluation.status === 'realistic'
      ? 'text-[#424245]'
      : 'text-[#B45309]';

  const sliderProgressPct =
    sliderMax > sliderMin
      ? Math.max(0, Math.min(100, ((targetPrice - sliderMin) / (sliderMax - sliderMin)) * 100))
      : 50;

  const latestDateLabel = realRecord ? formatIsoDateId(realRecord.latest.date).fullDateLabel : '';

  return (
    <div
      className={
        isFull
          ? 'rounded-[28px] bg-[#F5F5F7] p-5 sm:p-6'
          : 'rounded-[22px] bg-[#F5F5F7] p-4 sm:p-5'
      }
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
            Riwayat Harga
          </h3>
          {isSimulated ? (
            <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#6E6E73] ring-1 ring-black/[0.05]">
              Simulasi
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#047857]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
              Terpantau Real
            </span>
          )}
        </div>

        <div
          className="inline-flex shrink-0 items-center rounded-full bg-black/[0.05] p-0.5"
          role="tablist"
          aria-label="Rentang waktu riwayat harga"
        >
          {WINDOW_OPTIONS.map((win) => {
            const active = windowKey === win;
            return (
              <button
                key={win}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleWindowChange(win)}
                className={`rounded-full px-2.5 py-1 font-mono-nums text-[10.5px] font-semibold transition-all ${
                  active
                    ? 'bg-white text-[#1D1D1F] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {WINDOW_SHORT_LABELS[win]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live readout & verdict */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <div className="font-mono-nums text-xl font-bold tracking-[-0.02em] text-[#1D1D1F] sm:text-2xl">
          {activePoint ? formatIdr(activePoint.priceIdr) : '-'}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px]">
          {isScrubbing && activePoint ? (
            <>
              <span className="font-mono-nums font-semibold text-[#424245]">
                {activePoint.fullDateLabel}
              </span>
              {activePoint.event && (
                <span className="rounded-full bg-[#FFF1ED] px-2 py-0.5 text-[10px] font-semibold text-[#D9380E]">
                  {activePoint.event}
                </span>
              )}
            </>
          ) : (
            <>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${verdictStyle.badgeBg} ${verdictStyle.badgeText}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${verdictStyle.dotBg}`} />
                {analysis.verdictLabel}
              </span>
              <span className="text-[11px] font-medium text-[#6E6E73]">
                · {analysis.verdictShort}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Hybrid SVG + HTML overlay chart */}
      <div className="mt-3 rounded-[18px] bg-white px-3 pb-2.5 pt-3.5 ring-1 ring-black/[0.04]">
        <div
          ref={plotRef}
          className={`relative w-full select-none outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D1C]/40 focus-visible:ring-offset-2 ${
            isFull ? 'h-[184px]' : 'h-[136px]'
          }`}
          style={{ touchAction: 'pan-y' }}
          tabIndex={0}
          role="img"
          aria-label={`Grafik ${isSimulated ? 'simulasi ' : ''}riwayat harga ${shoe.brand} ${shoe.name} ${WINDOW_SHORT_LABELS[windowKey]}, terendah ${formatIdr(analysis.lowestPrice)}, rata-rata ${formatIdr(analysis.averagePrice)}, tertinggi ${formatIdr(analysis.highestPrice)}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onKeyDown={handleKeyDown}
        >
          <svg
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            preserveAspectRatio="none"
            className="h-full w-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={verdictStyle.gradientTop} stopOpacity="0.18" />
                <stop offset="100%" stopColor={verdictStyle.gradientTop} stopOpacity="0" />
              </linearGradient>
            </defs>

            <line
              x1={0}
              y1={SVG_HEIGHT * 0.28}
              x2={SVG_WIDTH}
              y2={SVG_HEIGHT * 0.28}
              stroke="#1D1D1F"
              strokeOpacity="0.05"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={0}
              y1={SVG_HEIGHT * 0.68}
              x2={SVG_WIDTH}
              y2={SVG_HEIGHT * 0.68}
              stroke="#1D1D1F"
              strokeOpacity="0.05"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />

            <line
              x1={0}
              y1={(avgYPct / 100) * SVG_HEIGHT}
              x2={SVG_WIDTH}
              y2={(avgYPct / 100) * SVG_HEIGHT}
              stroke="#86868B"
              strokeOpacity="0.35"
              strokeWidth={1}
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />

            {showTargetPanel && (
              <line
                x1={0}
                y1={(targetYPct / 100) * SVG_HEIGHT}
                x2={SVG_WIDTH}
                y2={(targetYPct / 100) * SVG_HEIGHT}
                stroke="#FF4D1C"
                strokeOpacity="0.85"
                strokeWidth={1.25}
                strokeDasharray="4 3"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke={verdictStyle.stroke}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          <span
            className="pointer-events-none absolute right-0 -translate-y-1/2 rounded-full bg-[#F5F5F7]/95 px-1.5 py-0.5 font-mono-nums text-[9.5px] font-medium text-[#6E6E73] backdrop-blur-xs"
            style={{ top: `${Math.max(8, Math.min(90, avgYPct))}%` }}
          >
            Avg {formatIdrShort(analysis.averagePrice)}
          </span>

          {showTargetPanel && (
            <span
              className="pointer-events-none absolute left-0 -translate-y-1/2 rounded-full bg-[#FF4D1C] px-1.5 py-0.5 font-mono-nums text-[9.5px] font-semibold text-white shadow-xs"
              style={{ top: `${Math.max(8, Math.min(90, targetYPct))}%` }}
            >
              Target {formatIdrShort(targetPrice)}
            </span>
          )}

          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${lowXPct}%`, top: `${lowYPct}%` }}
          >
            <span className="block h-2.5 w-2.5 rounded-full bg-[#059669] ring-2 ring-white shadow-xs" />
            {!isScrubbing && (
              <span
                className={`absolute whitespace-nowrap rounded-full bg-[#ECFDF5] px-1.5 py-0.5 text-[9px] font-semibold text-[#047857] ${lowestBadgeAlign} ${
                  lowYPct > 76 ? 'bottom-3.5' : 'top-3.5'
                }`}
              >
                Terendah
              </span>
            )}
          </div>

          {!isScrubbing && (
            <span
              className={`pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white shadow-xs ${verdictStyle.dotBg}`}
              style={{ left: '100%', top: `${currentYPct}%` }}
            />
          )}

          {isScrubbing && (
            <>
              <div
                className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-[#1D1D1F]/20"
                style={{ left: `${activeXPct}%` }}
              />
              <span
                className={`pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white shadow-md ${verdictStyle.dotBg}`}
                style={{ left: `${activeXPct}%`, top: `${activeYPct}%` }}
              />
            </>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between font-mono-nums text-[10px] text-[#86868B]">
          <span>{firstLabel}</span>
          <span>{midLabel}</span>
          <span>{lastLabel}</span>
        </div>
      </div>

      {/* 3 Compact Stat Tiles */}
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        <div className="min-w-0 rounded-[16px] bg-white px-2.5 py-2 ring-1 ring-black/[0.04] sm:px-3">
          <div className="text-[10px] font-medium text-[#86868B]">Terendah</div>
          <div className="mt-0.5 truncate font-mono-nums text-[11.5px] font-bold text-[#047857] sm:text-xs">
            {formatIdrShort(analysis.lowestPrice)}
          </div>
          <div className="truncate font-mono-nums text-[10px] text-[#86868B]">
            {analysis.lowestDateLabel}
          </div>
        </div>
        <div className="min-w-0 rounded-[16px] bg-white px-2.5 py-2 ring-1 ring-black/[0.04] sm:px-3">
          <div className="text-[10px] font-medium text-[#86868B]">Rata-rata</div>
          <div className="mt-0.5 truncate font-mono-nums text-[11.5px] font-bold text-[#1D1D1F] sm:text-xs">
            {formatIdrShort(analysis.averagePrice)}
          </div>
          <div className="truncate font-mono-nums text-[10px] text-[#86868B]">
            {WINDOW_SHORT_LABELS[windowKey]}
          </div>
        </div>
        <div className="min-w-0 rounded-[16px] bg-white px-2.5 py-2 ring-1 ring-black/[0.04] sm:px-3">
          <div className="text-[10px] font-medium text-[#86868B]">Tertinggi</div>
          <div className="mt-0.5 truncate font-mono-nums text-[11.5px] font-bold text-[#1D1D1F] sm:text-xs">
            {formatIdrShort(analysis.highestPrice)}
          </div>
          <div className="truncate font-mono-nums text-[10px] text-[#86868B]">
            {analysis.highestDateLabel}
          </div>
        </div>
      </div>

      {/* Simulated Price-Drop Alert Banner (only in simulated mode) */}
      {isSimulated && simulatedDropActive && (
        <div className="mt-2.5 flex items-center justify-between gap-2.5 rounded-[18px] bg-[#161618] px-3.5 py-2.5 text-white shadow-sm sm:rounded-full sm:py-2">
          <div className="flex min-w-0 items-center gap-2 text-[11px] font-medium leading-snug">
            <BellRing className="h-3.5 w-3.5 shrink-0 text-[#34D399]" />
            <span className="min-w-0">
              Simulasi Notif · {isPriceDrop ? 'Turun ke' : 'Mencapai'}{' '}
              <span className="whitespace-nowrap font-mono-nums font-semibold text-white">
                {formatIdr(targetPrice)}
              </span>{' '}
              <span className="text-white/70">· Shopee Official</span>
            </span>
          </div>
          <button
            type="button"
            onClick={handleResetSimulation}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-semibold text-white transition-colors hover:bg-white/20 sm:py-0.5"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            Reset
          </button>
        </div>
      )}

      {/* Interactive Target Harga Evaluator */}
      <div className="mt-2.5">
        {!showTargetPanel ? (
          <button
            type="button"
            onClick={() => setShowTargetPanel(true)}
            className="flex w-full items-center justify-between gap-2 rounded-[16px] bg-white px-3.5 py-2.5 text-left ring-1 ring-black/[0.04] transition-colors hover:bg-white/90"
          >
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#1D1D1F]">
              <Bell className="h-3.5 w-3.5 text-[#FF4D1C]" />
              Target Harga
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono-nums text-xs font-semibold text-[#6E6E73]">
              {formatIdrShort(targetPrice)}
              <ChevronDown className="h-3.5 w-3.5" />
            </span>
          </button>
        ) : (
          <div className="rounded-[18px] bg-white px-3.5 py-3 ring-1 ring-black/[0.04]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="h-3.5 w-3.5 shrink-0 text-[#FF4D1C]" />
                <span className="text-xs font-semibold text-[#1D1D1F]">Target Harga</span>
                <span className="font-mono-nums text-xs font-bold text-[#FF4D1C]">
                  {formatIdr(targetPrice)}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {!isSimulated && (
                  <button
                    type="button"
                    onClick={() => {
                      saveWatch(shoe.slug, targetPrice);
                      trackEvent('watchlist_save_target', {
                        slug: shoe.slug,
                        targetPrice,
                      });
                    }}
                    className={`inline-flex h-7 items-center gap-1 rounded-full px-3 text-[11px] font-semibold transition-colors ${
                      watchItem && watchItem.targetPriceIdr === targetPrice
                        ? 'bg-[#ECFDF5] text-[#047857] ring-1 ring-[#059669]/25'
                        : 'bg-[#1D1D1F] text-white hover:bg-[#FF4D1C]'
                    }`}
                  >
                    {watchItem && watchItem.targetPriceIdr === targetPrice
                      ? 'Dipantau ✓'
                      : watchItem
                      ? 'Update Target'
                      : 'Simpan Target'}
                  </button>
                )}
                {isSimulated &&
                  (simulatedDropActive ? (
                    <button
                      type="button"
                      onClick={handleResetSimulation}
                      className="inline-flex h-7 items-center gap-1 rounded-full bg-[#F5F5F7] px-3 text-[11px] font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSimulateDrop}
                      className="inline-flex h-7 items-center gap-1 rounded-full bg-[#1D1D1F] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#FF4D1C]"
                    >
                      {isPriceDrop ? 'Tes Harga Turun' : 'Tes Notifikasi'}
                    </button>
                  ))}
                {!isFull && (
                  <button
                    type="button"
                    onClick={() => setShowTargetPanel(false)}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F5F7] text-[#6E6E73] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F]"
                    aria-label="Sembunyikan Target Harga"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3">
              <input
                type="range"
                min={sliderMin}
                max={sliderMax}
                step={roundStep}
                value={targetPrice}
                onChange={(e) => setTargetPrice(Number(e.target.value))}
                aria-label="Atur target harga"
                className="budget-slider w-full"
                style={{
                  background: `linear-gradient(to right, #FF4D1C 0%, #FF4D1C ${sliderProgressPct}%, #E5E5EA ${sliderProgressPct}%, #E5E5EA 100%)`,
                }}
              />
            </div>

            <p className={`mt-2 text-[11px] font-medium ${statusColorClass}`}>
              {evaluation.statusText}
            </p>
          </div>
        )}
      </div>

      {/* Micro footer */}
      <p className="mt-2.5 text-center font-mono text-[10px] text-[#86868B]">
        {isSimulated
          ? 'Simulasi · siap API Shopee Affiliate'
          : `Pantauan ${sourceLabel}${latestDateLabel ? ` · Update ${latestDateLabel}` : ''}`}
      </p>
    </div>
  );
}

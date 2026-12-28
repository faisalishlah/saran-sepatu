'use client';

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Map as MapIcon,
  List,
  Scale,
  Check,
  Shuffle,
  ExternalLink,
  Share2,
  Download,
  CheckCircle2,
  Loader2,
  MessageCircle,
} from 'lucide-react';
import type { FinderAnswers, MatchResult, RunningShoe } from '@/lib/types';
import {
  MAP_MODES,
  computeMapLayout,
  getMapModeConfig,
  priceToXPct,
  type MapMode,
  type MapNode,
} from '@/lib/matching/map-layout';
import { answersToCatalogQuery } from '@/lib/url-state';
import { getShopeeLink, getTikTokShopLink, getTokopediaLink } from '@/lib/affiliate';
import {
  buildWhatsAppShareUrl,
  copyFinderResultLink,
  shareOrDownloadTop3Card,
} from '@/lib/share-card';
import { trackEvent } from '@/lib/analytics';
import { useCompare } from '@/context/CompareContext';
import {
  ARCH_SUPPORT_LABELS,
  CUSHIONING_LABELS,
  FOOT_WIDTH_LABELS,
  PLATE_LABELS,
  PRICE_DISCLAIMER_SHORT,
  TERRAIN_LABELS,
  USE_CASE_LABELS,
  formatIdrShort,
  formatMm,
  formatPriceApprox,
  formatPriceRange,
  formatWeight,
  getPriceTier,
} from '@/lib/format';
import { ShoeVisual } from './ShoeVisual';

interface SpatialValueMapProps {
  allShoes: RunningShoe[];
  results: MatchResult[];
  totalMatched: number;
  overBudgetFallback: boolean;
  answers: FinderAnswers;
  hasAnyAnswer: boolean;
  mapMode: MapMode;
  onChangeMapMode: (mode: MapMode) => void;
  onSelectShoe: (shoe: RunningShoe, match?: MatchResult) => void;
  onListScrollCollapse?: () => void;
}

const LIST_PAGE_SIZE = 24;

function getBadgeStyle(badge: string): string {
  if (badge === 'Masuk saat Promo') return 'border-amber-300 bg-amber-50 text-amber-800';
  if (badge === 'Ramah BB >80kg') return 'border-sky-300 bg-sky-50 text-sky-800';
  if (badge === 'Alternatif Lokal') return 'border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]';
  if (badge === 'Paling Cocok') return 'border-[#FF4D1C]/30 bg-[#FFF1ED] text-[#FF4D1C]';
  return 'border-[#E5E7EB] bg-[#F1F5F9] text-[#334155]';
}

export function SpatialValueMap({
  allShoes,
  results,
  totalMatched,
  overBudgetFallback,
  answers,
  hasAnyAnswer,
  mapMode,
  onChangeMapMode,
  onSelectShoe,
  onListScrollCollapse,
}: SpatialValueMapProps) {
  const { isInCompare, toggleCompare } = useCompare();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [listVisibleCount, setListVisibleCount] = useState(LIST_PAGE_SIZE);
  const [copiedLink, setCopiedLink] = useState(false);
  const [generatingCard, setGeneratingCard] = useState(false);
  const lastScrollTopRef = useRef(0);

  // Mobile-first default: start on Peringkat list view for < 640px viewports
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches) {
      setViewMode('list');
    }
  }, []);

  const switchViewMode = (mode: 'map' | 'list') => {
    if (mode !== viewMode) {
      setHoveredId(null);
      setViewMode(mode);
      trackEvent('view_mode_switch', { mode });
    }
  };

  const handleCopyShareLink = async () => {
    const ok = await copyFinderResultLink(answers);
    if (ok) {
      setCopiedLink(true);
      trackEvent('share_link', { source: 'ranking_header' });
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleDownloadShareCard = async () => {
    if (results.length === 0 || generatingCard) return;
    setGeneratingCard(true);
    try {
      const outcome = await shareOrDownloadTop3Card(results, answers);
      trackEvent('share_card_download', { source: 'ranking_header', outcome });
    } catch {
      // Ignore canvas error gracefully
    } finally {
      setGeneratingCard(false);
    }
  };

  // Measure the 2D playground for GPU-composited translate3d positioning
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number } | null>(null);
  const [motionReady, setMotionReady] = useState(false);

  // Defer expensive layout recalculations while dragging budget slider rapidly
  const deferredResults = useDeferredValue(results);
  const deferredBudgetMax = useDeferredValue(answers.budgetMax);

  useEffect(() => {
    if (viewMode !== 'map') return;
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode]);

  useEffect(() => {
    if (!stageSize || motionReady) return;
    const raf = requestAnimationFrame(() => setMotionReady(true));
    return () => cancelAnimationFrame(raf);
  }, [stageSize, motionReady]);

  // Reset list pagination when match set changes
  const firstResultId = results[0]?.shoe.id ?? '';
  useEffect(() => {
    setListVisibleCount(LIST_PAGE_SIZE);
  }, [results.length, firstResultId]);

  const modeConfig = useMemo(() => getMapModeConfig(mapMode), [mapMode]);

  const nodes = useMemo(
    () => computeMapLayout(allShoes, deferredResults, mapMode),
    [allShoes, deferredResults, mapMode]
  );

  const matchById = useMemo(() => {
    const map = new Map<string, MatchResult>();
    results.forEach((r) => map.set(r.shoe.id, r));
    return map;
  }, [results]);

  const budgetLinePct =
    modeConfig.usesPriceX && deferredBudgetMax && deferredBudgetMax > 0
      ? priceToXPct(deferredBudgetMax)
      : null;

  const hoveredNode: MapNode | null = useMemo(
    () => (hoveredId ? nodes.find((n) => n.shoe.id === hoveredId) ?? null : null),
    [hoveredId, nodes]
  );

  const catalogHref = `/katalog${answersToCatalogQuery(answers)}`;

  const handleOpenNode = (node: MapNode) => {
    onSelectShoe(node.shoe, matchById.get(node.shoe.id));
  };

  const getNodeStyle = (xPct: number, yPct: number, scale = 1): React.CSSProperties => {
    if (!stageSize) {
      return {
        left: `${xPct}%`,
        top: `${yPct}%`,
        transform: `translate(-50%, -50%) scale(${scale})`,
      };
    }
    const px = (xPct / 100) * stageSize.width;
    const py = (yPct / 100) * stageSize.height;
    return {
      left: 0,
      top: 0,
      transform: `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale})`,
    };
  };

  const nodeMotionClass = motionReady ? 'map-node' : 'map-node map-node-instant';

  const zone = modeConfig.highlightZone;
  const zoneStyles =
    zone.tone === 'emerald'
      ? {
          box: 'border-[#10B981]/35 bg-[#ECFDF5]/65',
          badge: 'bg-white/90 text-[#047857]',
        }
      : zone.tone === 'blaze'
      ? {
          box: 'border-[#FF4D1C]/35 bg-[#FFF1ED]/65',
          badge: 'bg-white/90 text-[#FF4D1C]',
        }
      : {
          box: 'border-slate-400/35 bg-slate-100/65',
          badge: 'bg-white/90 text-[#334155]',
        };

  const visibleListResults = useMemo(
    () => results.slice(0, listVisibleCount),
    [results, listVisibleCount]
  );

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#F8F9FB]">
      {/* Compact Top Map Toolbar with 5 Interactive Modes + Desktop/Mobile Peta|Peringkat */}
      <div className="relative z-30 flex items-center justify-between gap-2 border-b border-[#E5E7EB]/80 bg-[#F8F9FB]/95 px-3 py-2 backdrop-blur-sm sm:flex-wrap sm:px-6">
        <div className="relative min-w-0 flex-1">
          <div className="flex items-center gap-2 overflow-x-auto pr-4 no-scrollbar sm:pr-0">
            {/* Mobile match count badge when in Peringkat list view */}
            {viewMode === 'list' && (
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-nums text-[11px] font-bold sm:hidden ${
                  overBudgetFallback
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    overBudgetFallback ? 'bg-amber-500' : 'bg-[#10B981]'
                  }`}
                />
                {overBudgetFallback ? 'Opsi terdekat' : `${totalMatched} Cocok`}
              </span>
            )}

            {/* 5-Mode Selector (hidden on mobile while in Peringkat list view) */}
            <div
              className={`${
                viewMode === 'list' ? 'hidden sm:inline-flex' : 'inline-flex'
              } shrink-0 items-center rounded-xl border border-[#E5E7EB] bg-white p-0.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]`}
              role="tablist"
              aria-label="Mode visualisasi peta"
            >
              {MAP_MODES.map((m) => {
                const active = m.id === mapMode && viewMode === 'map';
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      onChangeMapMode(m.id);
                      switchViewMode('map');
                    }}
                    title={m.description}
                    className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors sm:py-1 ${
                      active
                        ? 'bg-[#111318] text-white'
                        : 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#111318]'
                    }`}
                  >
                    <span className="hidden lg:inline">{m.label}</span>
                    <span className="lg:hidden">{m.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
          {viewMode === 'map' && (
            <div className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#F8F9FB] via-[#F8F9FB]/85 to-transparent sm:hidden" />
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Desktop & Mobile Peta / Peringkat View Switcher */}
          <div className="inline-flex shrink-0 items-center rounded-xl border border-[#E5E7EB] bg-white p-0.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <button
              type="button"
              onClick={() => switchViewMode('map')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors sm:px-2 sm:py-1 ${
                viewMode === 'map'
                  ? 'bg-[#FF4D1C] text-white'
                  : 'text-[#64748B] hover:text-[#111318]'
              }`}
              aria-label="Mode peta koordinat"
            >
              <MapIcon className="h-3 w-3" />
              <span>Peta</span>
            </button>
            <button
              type="button"
              onClick={() => switchViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors sm:px-2 sm:py-1 ${
                viewMode === 'list'
                  ? 'bg-[#FF4D1C] text-white'
                  : 'text-[#64748B] hover:text-[#111318]'
              }`}
              aria-label="Mode peringkat rekomendasi"
            >
              <List className="h-3 w-3" />
              <span>Peringkat</span>
            </button>
          </div>

          <span
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold font-mono-nums sm:inline-flex ${
              overBudgetFallback
                ? 'border-amber-300 bg-amber-50 text-amber-800'
                : 'border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                overBudgetFallback ? 'bg-amber-500' : 'bg-[#10B981]'
              }`}
            />
            {overBudgetFallback ? 'Opsi terdekat' : `${totalMatched} Cocok`}
          </span>

          <Link
            href={catalogHref}
            className="hidden items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#334155] transition-colors hover:bg-[#E2E8F0]/70 hover:text-[#111318] md:inline-flex"
          >
            Katalog
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* RANKED VIEW (Peringkat — Mobile Default & Desktop Option!) */}
      {viewMode === 'list' ? (
        <div
          onScroll={(e) => {
            const top = e.currentTarget.scrollTop;
            if (top > 48 && top > lastScrollTopRef.current) {
              onListScrollCollapse?.();
            }
            lastScrollTopRef.current = top;
          }}
          className="flex-1 overflow-y-auto px-3 pb-6 pt-3 sm:px-6 sm:py-4 subtle-scroll animate-step-in"
        >
          <div className="mx-auto max-w-6xl">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 sm:mb-3">
              <div className="min-w-0">
                <h2 className="font-display text-sm font-extrabold text-[#111318] sm:text-base">
                  Peringkat {results.length} Sepatu Lari Cocok
                </h2>
                <p className="text-[10.5px] text-[#64748B] sm:text-[11px]">
                  {PRICE_DISCLAIMER_SHORT}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {results.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-semibold text-[#111318] hover:bg-[#F1F5F9] sm:h-auto sm:py-1.5"
                    >
                      {copiedLink ? <Check className="h-3 w-3 text-[#047857]" /> : <Share2 className="h-3 w-3" />}
                      {copiedLink ? 'Tersalin' : 'Salin Link'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadShareCard}
                      disabled={generatingCard}
                      className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#111318] px-2.5 text-[11px] font-semibold text-white hover:bg-[#FF4D1C] disabled:opacity-60 sm:h-auto sm:py-1.5"
                    >
                      {generatingCard ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
                      Kartu Top 3
                    </button>
                    {hasAnyAnswer && (
                      <a
                        href={buildWhatsAppShareUrl(results, answers)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackEvent('share_whatsapp', { source: 'ranking_header' })}
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#10B981]/35 bg-[#ECFDF5] px-2.5 text-[11px] font-semibold text-[#047857] hover:bg-[#D1FAE5] sm:h-auto sm:py-1.5"
                      >
                        <MessageCircle className="h-3 w-3" />
                        <span>Simpan WA</span>
                      </a>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => switchViewMode('map')}
                  className="ml-1 hidden text-xs font-semibold text-[#FF4D1C] hover:underline sm:inline"
                >
                  Lihat Peta →
                </button>
              </div>
            </div>

            {/* Active Finder criteria chips (Vitra smart-filter clarity when pill dock is collapsed) */}
            {hasAnyAnswer && (() => {
              const activeChips: string[] = [];
              if (answers.budgetMax) activeChips.push(`≤ ~${formatIdrShort(answers.budgetMax)}`);
              if (answers.use && answers.use !== 'any') activeChips.push(USE_CASE_LABELS[answers.use]);
              if (answers.terrain && answers.terrain !== 'any') activeChips.push(TERRAIN_LABELS[answers.terrain]);
              if (answers.runnerWeight === 'heavy') activeChips.push('BB > 80 kg');
              if (answers.footWidth && answers.footWidth !== 'any') activeChips.push(FOOT_WIDTH_LABELS[answers.footWidth]);
              if (answers.archSupport && answers.archSupport !== 'any') activeChips.push(ARCH_SUPPORT_LABELS[answers.archSupport]);
              if (answers.cushioning && answers.cushioning !== 'any') activeChips.push(CUSHIONING_LABELS[answers.cushioning].split(' ')[0]);
              if (answers.plate && answers.plate !== 'any') activeChips.push(PLATE_LABELS[answers.plate]);
              if (answers.brandOrigin && answers.brandOrigin !== 'any') {
                activeChips.push(answers.brandOrigin === 'local' ? 'Brand Lokal ID' : 'Brand Global');
              }
              if (activeChips.length === 0) return null;
              return (
                <div className="mb-3 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar sm:flex-wrap">
                  <span className="shrink-0 font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#94A3B8]">
                    Filter:
                  </span>
                  {activeChips.map((chip) => (
                    <span
                      key={chip}
                      className="inline-flex shrink-0 items-center rounded-full border border-[#E5E7EB] bg-white px-2.5 py-0.5 text-[10.5px] font-semibold text-[#334155]"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              );
            })()}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
              {visibleListResults.map((item, idx) => {
                const compared = isInCompare(item.shoe.slug);
                const tier = getPriceTier(item.shoe.priceIdr);
                const showReasons = hasAnyAnswer && item.reasons.length > 0;
                return (
                  <article
                    key={item.shoe.id}
                    className={`flex flex-col overflow-hidden rounded-2xl border bg-white transition-all hover:shadow-md ${
                      idx === 0 ? 'border-[#FF4D1C]/50 ring-1 ring-[#FF4D1C]/20' : 'border-[#E5E7EB]'
                    }`}
                  >
                    <div className="flex flex-row sm:flex-col">
                      <button
                        type="button"
                        onClick={() => onSelectShoe(item.shoe, item)}
                        className="relative flex h-24 w-[104px] shrink-0 items-center justify-center bg-[#F8F9FB] p-2 focus:outline-none sm:h-32 sm:w-full sm:p-3"
                      >
                        <span
                          className={`sticker-tilt absolute left-1.5 top-1.5 rounded-full px-1.5 py-0.5 font-mono-nums text-[9px] font-bold sm:left-2.5 sm:top-2.5 sm:px-2 sm:text-[10px] ${
                            idx === 0
                              ? 'bg-[#FF4D1C] text-white'
                              : 'border border-[#E5E7EB] bg-white text-[#111318]'
                          }`}
                        >
                          #{idx + 1}
                          {hasAnyAnswer ? ` · ${item.score}%` : ''}
                        </span>
                        <span
                          className={`sticker-tilt absolute bottom-1.5 left-1.5 rounded-full px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase sm:bottom-auto sm:left-auto sm:right-2.5 sm:top-2.5 sm:px-2 sm:text-[9px] ${
                            item.shoe.brandOrigin === 'local'
                              ? 'border border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                              : 'bg-white text-[#64748B]'
                          }`}
                        >
                          {item.shoe.brandOrigin === 'local' ? 'Lokal ID' : 'Global'}
                        </span>
                        <ShoeVisual shoe={item.shoe} showShadow={false} className="h-16 w-full sm:h-24" />
                      </button>

                      <div className="flex min-w-0 flex-1 flex-col justify-center p-2.5 sm:justify-start sm:p-3.5 sm:pb-0">
                        <div className="min-w-0">
                          <div className="text-[9.5px] font-bold uppercase tracking-wider text-[#64748B] sm:text-[10px]">
                            {item.shoe.brand}
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectShoe(item.shoe, item)}
                            className="block max-w-full truncate text-left text-[13px] font-extrabold text-[#111318] hover:text-[#FF4D1C] sm:text-sm"
                          >
                            {item.shoe.name}
                          </button>
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-1">
                          <span className="font-mono-nums text-[11.5px] font-bold text-[#111318] sm:text-xs">
                            {formatPriceRange(item.shoe)}
                          </span>
                          <span className="hidden text-[10px] text-[#64748B] sm:inline">{tier.label}</span>
                        </div>

                        {/* Smart Badges (Promo, Heavy Runner, Local Alt, etc.) */}
                        {hasAnyAnswer && item.badges.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1 sm:mt-2">
                            {item.badges.slice(0, 3).map((b, badgeIdx) => (
                              <span
                                key={b}
                                className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold sm:text-[9.5px] ${
                                  badgeIdx >= 2 ? 'hidden sm:inline-flex' : 'inline-flex'
                                } ${getBadgeStyle(b)}`}
                              >
                                {b}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Direct Match Reasons on Card (clear 2-line wrap on mobile, 2 reasons on sm+) */}
                        {showReasons && (
                          <ul className="mt-1 space-y-0.5 rounded-lg bg-[#F8F9FB] px-2 py-1 text-[10px] text-[#334155] sm:mt-2 sm:space-y-1 sm:rounded-xl sm:px-2.5 sm:py-2 sm:text-[10.5px]">
                            {item.reasons.slice(0, 2).map((reason, rIdx) => (
                              <li
                                key={reason}
                                className={`${rIdx > 0 ? 'hidden sm:flex' : 'flex'} items-start gap-1`}
                              >
                                <CheckCircle2 className="mt-0.5 h-2.5 w-2.5 shrink-0 text-[#10B981] sm:h-3 sm:w-3" />
                                <span className="line-clamp-2 leading-snug">{reason}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="mt-1.5 flex flex-wrap gap-1 text-[9.5px] font-medium text-[#334155] sm:mt-2 sm:text-[10px]">
                          <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono-nums">
                            {formatWeight(item.shoe.weightGrams)}
                          </span>
                          <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono-nums">
                            Drop {formatMm(item.shoe.dropMm)}
                          </span>
                          <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5">
                            {CUSHIONING_LABELS[item.shoe.cushioning].split(' ')[0]}
                          </span>
                          <span className="hidden rounded bg-[#F1F5F9] px-1.5 py-0.5 sm:inline">
                            {item.shoe.plate === 'none'
                              ? 'Non-Plat'
                              : PLATE_LABELS[item.shoe.plate].replace('Plat ', '')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-auto flex items-center gap-1.5 border-t border-[#F1F5F9] px-2.5 py-1.5 sm:border-t-0 sm:px-3.5 sm:pb-3.5 sm:pt-3">
                      <a
                        href={getShopeeLink(item.shoe)}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() =>
                          trackEvent('affiliate_click', {
                            marketplace: 'shopee',
                            slug: item.shoe.slug,
                            source: 'map_list_view',
                          })
                        }
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg bg-[#FF4D1C] px-2 text-[10.5px] font-semibold text-white hover:bg-[#E53E10] sm:h-8"
                      >
                        Shopee
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      <a
                        href={getTokopediaLink(item.shoe)}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() =>
                          trackEvent('affiliate_click', {
                            marketplace: 'tokopedia',
                            slug: item.shoe.slug,
                            source: 'map_list_view',
                          })
                        }
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg bg-[#059669] px-2 text-[10.5px] font-semibold text-white hover:bg-[#047857] sm:h-8"
                      >
                        Tokped
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      <a
                        href={getTikTokShopLink(item.shoe)}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() =>
                          trackEvent('affiliate_click', {
                            marketplace: 'tiktok',
                            slug: item.shoe.slug,
                            source: 'map_list_view',
                          })
                        }
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-lg bg-[#111318] px-2 text-[10.5px] font-semibold text-white hover:bg-[#1E222B] sm:h-8"
                      >
                        TikTok
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => toggleCompare(item.shoe.slug)}
                        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors sm:h-7 sm:w-7 ${
                          compared
                            ? 'border-[#10B981]/40 bg-[#ECFDF5] text-[#047857]'
                            : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#111318]'
                        }`}
                        aria-label={`Bandingkan ${item.shoe.name}`}
                      >
                        {compared ? <Check className="h-3.5 w-3.5 sm:h-3 sm:w-3" /> : <Scale className="h-3.5 w-3.5 sm:h-3 sm:w-3" />}
                      </button>
                      <Link
                        href={`/mirip/?shoe=${item.shoe.slug}`}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#FF4D1C] sm:h-7 sm:w-7"
                        aria-label={`Cari mirip ${item.shoe.name}`}
                      >
                        <Shuffle className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            {listVisibleCount < results.length && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setListVisibleCount((prev) => prev + LIST_PAGE_SIZE)}
                  className="rounded-xl bg-[#111318] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#FF4D1C]"
                >
                  Tampilkan {Math.min(LIST_PAGE_SIZE, results.length - listVisibleCount)} lagi (sisa{' '}
                  {results.length - listVisibleCount})
                </button>
                <button
                  type="button"
                  onClick={() => setListVisibleCount(results.length)}
                  className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F1F5F9]"
                >
                  Tampilkan semua
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* 2D SPATIAL COORDINATE PLAYGROUND */
        <div className="relative min-h-0 flex-1 select-none overflow-hidden pb-9 pl-9 pr-2 pt-2 sm:px-6 sm:pb-11 lab-grid-bg">
          <div ref={stageRef} className="relative h-full w-full">
            {/* Y-Axis Edge Labels */}
            <div className="pointer-events-none absolute left-0 top-3 z-20 hidden -rotate-180 items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#64748B] [writing-mode:vertical-rl] sm:flex">
              {modeConfig.yTopLabel}
            </div>
            <div className="pointer-events-none absolute bottom-5 left-0 z-20 hidden -rotate-180 items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#64748B] [writing-mode:vertical-rl] sm:flex">
              {modeConfig.yBottomLabel}
            </div>

            {/* Horizontal Hairline Grid & Y Ticks */}
            {modeConfig.yTicks.map((tick) => (
              <div
                key={`${mapMode}-y-${tick.value}`}
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#CBD5E1]/70 transition-all duration-300"
                style={{ top: `${tick.pct}%` }}
              >
                <span className="absolute -left-9 top-0 w-8 -translate-y-1/2 bg-transparent pr-1 text-right font-mono-nums text-[9px] font-semibold text-[#64748B] sm:left-4 sm:w-auto sm:rounded sm:bg-[#F8F9FB]/90 sm:px-1 sm:pr-1 sm:text-left sm:text-[10px]">
                  {tick.label}
                </span>
              </div>
            ))}

            {/* Vertical Hairline Grid & X Ticks */}
            {modeConfig.xTicks.map((tick) => (
              <div
                key={`${mapMode}-x-${tick.value}`}
                className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#CBD5E1]/60 transition-all duration-300"
                style={{ left: `${tick.pct}%` }}
              >
                <span
                  className={`absolute -bottom-5 -translate-x-1/2 whitespace-nowrap font-mono-nums text-[9px] font-semibold text-[#64748B] sm:text-[10px] ${
                    tick.hideOnMobile ? 'hidden sm:inline' : ''
                  }`}
                >
                  {tick.label}
                </span>
              </div>
            ))}

            {/* X-Axis Title */}
            <div className="pointer-events-none absolute -bottom-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#94A3B8] sm:block">
              {modeConfig.xAxisTitle}
            </div>

            {/* Unobtrusive editorial status pill (Vitra + day one Run) */}
            <div className="pointer-events-none absolute bottom-1 left-6 z-20 hidden items-center gap-1.5 rounded-full border border-[#E5E7EB]/85 bg-white/90 px-2.5 py-0.5 text-[9.5px] font-medium text-[#334155] backdrop-blur-xs lg:inline-flex">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#10B981] animate-pulse" />
              <span>
                {!hasAnyAnswer
                  ? 'Run Lab ID · 63 Lokal & 62 Global · Pilih filter di bawah'
                  : `${totalMatched} sepatu cocok · Klik titik mana saja untuk spek & harga`}
              </span>
            </div>

            {/* Unobtrusive Kisaran Harga footnote */}
            <div className="pointer-events-none absolute bottom-1 right-1 z-20 hidden rounded-full border border-[#E5E7EB]/80 bg-white/88 px-2.5 py-0.5 text-[9.5px] font-medium text-[#64748B] backdrop-blur-xs sm:block">
              {PRICE_DISCLAIMER_SHORT}
            </div>

            {/* Mode-Specific Highlight Zone */}
            <div
              className={`pointer-events-none absolute rounded-2xl border border-dashed transition-all duration-500 ${zoneStyles.box}`}
              style={{
                left: `${zone.leftPct}%`,
                top: `${zone.topPct}%`,
                width: `${zone.widthPct}%`,
                height: `${zone.heightPct}%`,
              }}
            >
              <div className="p-2 sm:p-2.5">
                <span
                  className={`inline-block rounded-md px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase tracking-[0.1em] shadow-xs sm:text-[9px] ${zoneStyles.badge}`}
                >
                  {zone.label}
                </span>
              </div>
            </div>

            {/* Dynamic Budget Cutoff Overlay (only on price-X modes) */}
            {budgetLinePct !== null && (
              <>
                <div
                  className="pointer-events-none absolute bottom-1 top-3 bg-slate-900/[0.03] transition-all duration-300"
                  style={{
                    left: `${budgetLinePct}%`,
                    right: '0%',
                  }}
                />
                <div
                  className="pointer-events-none absolute bottom-1 top-3 z-10 border-l-2 border-dashed border-[#FF4D1C]/65 transition-all duration-300"
                  style={{ left: `${budgetLinePct}%` }}
                >
                  <span className="absolute -top-0.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#FF4D1C] px-2 py-0.5 font-mono-nums text-[9px] font-bold text-white shadow-sm">
                    Kisaran ≤ {formatIdrShort(deferredBudgetMax as number)}
                  </span>
                </div>
              </>
            )}

            {/* Hover Crosshair Guides */}
            {hoveredNode && (
              <>
                <div
                  className="pointer-events-none absolute inset-x-0 z-[18] border-t border-dashed border-[#FF4D1C]/45"
                  style={{ top: `${hoveredNode.yPct}%` }}
                />
                <div
                  className="pointer-events-none absolute inset-y-0 z-[18] border-l border-dashed border-[#FF4D1C]/45"
                  style={{ left: `${hoveredNode.xPct}%` }}
                />
              </>
            )}

            {/* Auto-flipping Hover Preview Card */}
            {hoveredNode && hoveredNode.displayMode !== 'hero' && (
              <div
                className={`pointer-events-none absolute top-3 z-40 hidden w-72 rounded-2xl border border-[#E5E7EB] bg-white/96 p-3 shadow-[0_14px_36px_rgba(15,23,42,0.14)] backdrop-blur-md animate-modal-in sm:block ${
                  hoveredNode.xPct > 55 ? 'left-3' : 'right-3'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ShoeVisual
                    shoe={hoveredNode.shoe}
                    showShadow={false}
                    className="h-14 w-24 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      {hoveredNode.shoe.brand}
                    </div>
                    <div className="truncate text-xs font-extrabold text-[#111318]">
                      {hoveredNode.shoe.name}
                    </div>
                    {hoveredNode.isMatched ? (
                      <span className="font-mono-nums text-[10px] font-bold text-[#FF4D1C]">
                        #{hoveredNode.rank + 1} · {hoveredNode.score}% cocok
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-[#94A3B8]">
                        Di luar filter aktif
                      </span>
                    )}
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-[#F1F5F9] pt-2 text-[10px]">
                  <span className="text-[#64748B]">Kisaran pasaran</span>
                  <span className="font-mono-nums font-bold text-[#111318]">
                    {formatPriceRange(hoveredNode.shoe)}
                  </span>
                </div>
                {hasAnyAnswer && hoveredNode.isMatched && hoveredNode.reasons.length > 0 && (
                  <div className="mt-1.5 rounded-lg bg-[#FFF1ED]/80 px-2 py-1 text-[10px] leading-snug text-[#334155]">
                    {hoveredNode.reasons.slice(0, 2).join(' · ')}
                  </div>
                )}
                <div className="mt-1.5 grid grid-cols-3 gap-1 border-t border-[#F1F5F9] pt-1.5 text-center font-mono-nums text-[10px]">
                  <div>
                    <div className="text-[#94A3B8]">Berat</div>
                    <div className="font-bold text-[#111318]">
                      {hoveredNode.shoe.weightGrams}g
                    </div>
                  </div>
                  <div>
                    <div className="text-[#94A3B8]">Drop</div>
                    <div className="font-bold text-[#111318]">
                      {hoveredNode.shoe.dropMm}mm
                    </div>
                  </div>
                  <div>
                    <div className="text-[#94A3B8]">Stack</div>
                    <div className="font-bold text-[#111318]">
                      {hoveredNode.shoe.stackHeelMm}mm
                    </div>
                  </div>
                </div>
                <div className="mt-1.5 text-center text-[10px] font-medium text-[#64748B]">
                  Klik untuk detail &amp; cek harga live
                </div>
              </div>
            )}

            {/* ALL SHOE NODES (GPU-composited translate3d + hover focus dimming) */}
            {nodes.map((node) => {
              const { shoe, isMatched, rank, score, displayMode, xPct, yPct, calloutSide } = node;
              const isHovered = hoveredId === shoe.id;
              const isDimmed = hoveredId !== null && !isHovered;

              if (displayMode === 'filtered-out') {
                return (
                  <button
                    key={shoe.id}
                    type="button"
                    onClick={() => handleOpenNode(node)}
                    onMouseEnter={() => setHoveredId(shoe.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === shoe.id ? null : prev))}
                    style={getNodeStyle(xPct, yPct, isHovered ? 1.8 : 1)}
                    className={`${nodeMotionClass} absolute h-2 w-2 rounded-full ${
                      hasAnyAnswer ? 'hidden sm:block' : ''
                    } ${
                      isHovered
                        ? 'z-40 bg-slate-600 opacity-100 ring-2 ring-white'
                        : isDimmed
                        ? 'z-[5] bg-slate-300/80 opacity-20'
                        : 'z-[5] bg-slate-300/80 opacity-65'
                    }`}
                    aria-label={`${shoe.brand} ${shoe.name} (di luar filter)`}
                    title={`${shoe.brand} ${shoe.name} · ${formatPriceApprox(shoe)}`}
                  />
                );
              }

              if (displayMode === 'compact-dot') {
                return (
                  <button
                    key={shoe.id}
                    type="button"
                    onClick={() => handleOpenNode(node)}
                    onMouseEnter={() => setHoveredId(shoe.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === shoe.id ? null : prev))}
                    style={getNodeStyle(xPct, yPct, isHovered ? 1.65 : 1)}
                    className={`${nodeMotionClass} absolute h-2.5 w-2.5 rounded-full border-[1.5px] border-white shadow-xs sm:h-3 sm:w-3 sm:border-2 sm:shadow-sm ${
                      isHovered
                        ? 'z-40 bg-[#FF4D1C] opacity-100 ring-2 ring-[#FF4D1C]/30'
                        : shoe.brandOrigin === 'local'
                        ? isDimmed
                          ? 'z-10 bg-[#059669] opacity-30'
                          : 'z-10 bg-[#059669] opacity-95'
                        : isDimmed
                        ? 'z-10 bg-[#111318]/55 opacity-25'
                        : 'z-10 bg-[#111318]/60 opacity-90'
                    }`}
                    aria-label={`${shoe.brand} ${shoe.name} (${score}% cocok)`}
                  />
                );
              }

              if (displayMode === 'sprite') {
                return (
                  <button
                    key={shoe.id}
                    type="button"
                    onClick={() => handleOpenNode(node)}
                    onMouseEnter={() => setHoveredId(shoe.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === shoe.id ? null : prev))}
                    style={getNodeStyle(xPct, yPct, isHovered ? 1.14 : 1)}
                    className={`${nodeMotionClass} group absolute flex flex-col items-center focus:outline-none ${
                      isHovered
                        ? 'z-40 opacity-100'
                        : isDimmed
                        ? 'z-15 opacity-35'
                        : 'z-15 opacity-100'
                    }`}
                    aria-label={`${shoe.brand} ${shoe.name} — ${score}% cocok, ${formatPriceApprox(shoe)}`}
                  >
                    {/* Crisp compact dot on mobile so Top-3 heroes remain uncluttered */}
                    <span
                      className={`block h-2.5 w-2.5 rounded-full border-[1.5px] border-white shadow-xs sm:hidden ${
                        shoe.brandOrigin === 'local' ? 'bg-[#059669]' : 'bg-[#111318]/70'
                      }`}
                    />
                    <div className="hidden h-11 w-[82px] sm:block">
                      <ShoeVisual shoe={shoe} showShadow={false} className="h-full w-full" />
                    </div>
                    <div className="mt-0.5 hidden items-center gap-1 whitespace-nowrap rounded-md border border-[#E5E7EB]/90 bg-white/92 px-1.5 py-0.5 shadow-[0_1px_4px_rgba(15,23,42,0.06)] backdrop-blur-xs sm:flex">
                      {shoe.brandOrigin === 'local' && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                      )}
                      <span className="text-[9px] font-bold text-[#111318]">
                        {hasAnyAnswer ? `${score}% · ` : ''}
                        {shoe.name.split(' ').slice(0, 2).join(' ')}
                      </span>
                    </div>
                  </button>
                );
              }

              // TOP 3 HERO MATCHES (#1, #2, #3)
              const isFirst = rank === 0;
              const ringClass = isFirst
                ? 'ring-[2.5px] ring-[#FF4D1C] shadow-[0_12px_34px_rgba(255,77,28,0.34)]'
                : 'ring-2 ring-[#FF4D1C]/70 shadow-[0_8px_24px_rgba(255,77,28,0.18)]';

              return (
                <div
                  key={shoe.id}
                  style={getNodeStyle(xPct, yPct, 1)}
                  className={`${nodeMotionClass} absolute ${
                    isHovered
                      ? 'z-40 opacity-100'
                      : isDimmed
                      ? 'z-[24] opacity-45'
                      : isFirst
                      ? 'z-[28] opacity-100'
                      : isMatched
                      ? 'z-[25] opacity-100'
                      : 'z-20 opacity-100'
                  }`}
                  onMouseEnter={() => setHoveredId(shoe.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === shoe.id ? null : prev))}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenNode(node)}
                    className={`group relative flex items-center justify-center rounded-full bg-white transition-transform duration-200 hover:scale-106 focus:outline-none ${ringClass} ${
                      isFirst
                        ? 'h-12 w-12 p-1 sm:h-[78px] sm:w-[78px] sm:p-2'
                        : 'h-10 w-10 p-1 sm:h-[66px] sm:w-[66px] sm:p-2'
                    }`}
                    aria-label={`#${rank + 1} ${shoe.brand} ${shoe.name} — ${score}% cocok`}
                  >
                    <ShoeVisual shoe={shoe} priority showShadow={false} className="h-full w-full" />
                  </button>

                  {/* Crisp floating callout card */}
                  <button
                    type="button"
                    onClick={() => handleOpenNode(node)}
                    className={`absolute top-1/2 hidden -translate-y-1/2 flex-col items-start whitespace-nowrap rounded-xl px-2 py-1 text-left transition-transform duration-200 hover:scale-[1.03] focus:outline-none sm:flex ${
                      calloutSide === 'right' ? 'left-[calc(100%+7px)]' : 'right-[calc(100%+7px)]'
                    } ${
                      isFirst
                        ? 'bg-[#FF4D1C] text-white shadow-[0_8px_22px_rgba(255,77,28,0.28)]'
                        : 'border border-[#E5E7EB] bg-white/95 text-[#111318] shadow-[0_6px_18px_rgba(15,23,42,0.08)] backdrop-blur-xs'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono-nums text-[8.5px] font-bold ${
                          isFirst ? 'bg-white/20 text-white' : 'bg-[#FF4D1C] text-white'
                        }`}
                      >
                        #{rank + 1}
                        {hasAnyAnswer ? ` · ${score}%` : ''}
                      </span>
                      {shoe.brandOrigin === 'local' && (
                        <span
                          className={`rounded px-1 py-0.5 font-mono text-[8px] font-bold uppercase ${
                            isFirst ? 'bg-[#111318]/25 text-white' : 'bg-[#ECFDF5] text-[#047857]'
                          }`}
                        >
                          Lokal
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[10px] font-extrabold leading-tight">
                      {shoe.name.split(' ').slice(0, 2).join(' ')} ·{' '}
                      <span className="font-mono-nums font-bold">
                        {formatPriceApprox(shoe)}
                      </span>
                    </div>
                  </button>

                  {/* Mobile compact rank badge */}
                  <div
                    className={`pointer-events-none absolute left-1/2 top-[calc(100%+3px)] -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 py-0.5 font-mono-nums text-[8px] font-bold shadow-sm sm:hidden ${
                      isFirst
                        ? 'bg-[#FF4D1C] text-white'
                        : 'border border-[#E5E7EB] bg-white text-[#111318]'
                    }`}
                  >
                    #{rank + 1} {shoe.name.split(' ')[0]}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

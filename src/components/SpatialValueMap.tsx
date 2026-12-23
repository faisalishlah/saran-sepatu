'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Map as MapIcon,
  List,
  Scale,
  Check,
  Shuffle,
  ExternalLink,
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
import { getShopeeLink, getTikTokShopLink } from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import { useCompare } from '@/context/CompareContext';
import {
  CUSHIONING_LABELS,
  PLATE_LABELS,
  formatIdr,
  formatIdrShort,
  formatMm,
  formatWeight,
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
}: SpatialValueMapProps) {
  const { isInCompare, toggleCompare } = useCompare();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');

  const modeConfig = useMemo(() => getMapModeConfig(mapMode), [mapMode]);

  const nodes = useMemo(
    () => computeMapLayout(allShoes, results, mapMode),
    [allShoes, results, mapMode]
  );

  const matchById = useMemo(() => {
    const map = new Map<string, MatchResult>();
    results.forEach((r) => map.set(r.shoe.id, r));
    return map;
  }, [results]);

  const budgetLinePct =
    modeConfig.usesPriceX && answers.budgetMax && answers.budgetMax > 0
      ? priceToXPct(answers.budgetMax)
      : null;

  const hoveredNode: MapNode | null = useMemo(
    () => (hoveredId ? nodes.find((n) => n.shoe.id === hoveredId) ?? null : null),
    [hoveredId, nodes]
  );

  const catalogHref = `/katalog${answersToCatalogQuery(answers)}`;

  const handleOpenNode = (node: MapNode) => {
    onSelectShoe(node.shoe, matchById.get(node.shoe.id));
  };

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

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#F8F9FB]">
      {/* Compact Top Map Toolbar with 5 Interactive Modes + Desktop/Mobile Peta|Daftar */}
      <div className="relative z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB]/80 bg-[#F8F9FB]/95 px-3 py-2 backdrop-blur-sm sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto subtle-scroll">
          {/* 5-Mode Selector */}
          <div
            className="inline-flex shrink-0 items-center rounded-xl border border-[#E5E7EB] bg-white p-0.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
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
                    setViewMode('map');
                  }}
                  title={m.description}
                  className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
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

        <div className="flex shrink-0 items-center gap-2">
          {/* Desktop & Mobile Peta / Daftar View Switcher (always visible) */}
          <div className="inline-flex shrink-0 items-center rounded-xl border border-[#E5E7EB] bg-white p-0.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                viewMode === 'map'
                  ? 'bg-[#FF4D1C] text-white'
                  : 'text-[#64748B] hover:text-[#111318]'
              }`}
              aria-label="Mode peta koordinat"
            >
              <MapIcon className="h-3 w-3" />
              <span className="hidden sm:inline">Peta</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#FF4D1C] text-white'
                  : 'text-[#64748B] hover:text-[#111318]'
              }`}
              aria-label="Mode daftar peringkat"
            >
              <List className="h-3 w-3" />
              <span className="hidden sm:inline">Daftar</span>
            </button>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold font-mono-nums ${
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
            className="hidden items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#334155] transition-colors hover:bg-[#E2E8F0]/70 hover:text-[#111318] sm:inline-flex"
          >
            Katalog
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* RANKED LIST / GRID VIEW (Desktop & Mobile!) */}
      {viewMode === 'list' ? (
        <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6 subtle-scroll">
          <div className="mx-auto max-w-6xl">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-[#111318]">
                Peringkat {results.length} Sepatu Lari Cocok
              </h2>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className="text-xs font-semibold text-[#FF4D1C] hover:underline"
              >
                Kembali ke Peta →
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((item, idx) => {
                const compared = isInCompare(item.shoe.slug);
                return (
                  <article
                    key={item.shoe.id}
                    className={`flex flex-col overflow-hidden rounded-2xl border bg-white transition-all hover:shadow-md ${
                      idx === 0 ? 'border-[#FF4D1C]/50 ring-1 ring-[#FF4D1C]/20' : 'border-[#E5E7EB]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectShoe(item.shoe, item)}
                      className="relative flex h-32 items-center justify-center bg-[#F8F9FB] p-3 focus:outline-none"
                    >
                      <span
                        className={`absolute left-2.5 top-2.5 rounded-full px-2 py-0.5 font-mono-nums text-[10px] font-bold ${
                          idx === 0
                            ? 'bg-[#FF4D1C] text-white'
                            : 'bg-white text-[#111318] border border-[#E5E7EB]'
                        }`}
                      >
                        #{idx + 1}
                        {hasAnyAnswer ? ` · ${item.score}%` : ''}
                      </span>
                      <span
                        className={`absolute right-2.5 top-2.5 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                          item.shoe.brandOrigin === 'local'
                            ? 'border border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                            : 'bg-white text-[#64748B]'
                        }`}
                      >
                        {item.shoe.brandOrigin === 'local' ? 'Lokal ID' : 'Global'}
                      </span>
                      <ShoeVisual shoe={item.shoe} showShadow={false} className="h-24 w-full" />
                    </button>

                    <div className="flex flex-1 flex-col p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                            {item.shoe.brand}
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectShoe(item.shoe, item)}
                            className="truncate text-left text-sm font-extrabold text-[#111318] hover:text-[#FF4D1C]"
                          >
                            {item.shoe.name}
                          </button>
                        </div>
                        <span className="shrink-0 font-mono-nums text-xs font-bold text-[#111318]">
                          {formatIdrShort(item.shoe.priceIdr)}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-medium text-[#334155]">
                        <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono-nums">
                          {formatWeight(item.shoe.weightGrams)}
                        </span>
                        <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono-nums">
                          Drop {formatMm(item.shoe.dropMm)}
                        </span>
                        <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5">
                          {CUSHIONING_LABELS[item.shoe.cushioning].split(' ')[0]}
                        </span>
                        <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5">
                          {item.shoe.plate === 'none'
                            ? 'Non-Plat'
                            : PLATE_LABELS[item.shoe.plate].replace('Plat ', '')}
                        </span>
                      </div>

                      <div className="mt-auto flex items-center gap-1.5 pt-3">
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
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#FF4D1C] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#E53E10]"
                        >
                          Shopee
                          <ExternalLink className="h-3 w-3" />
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
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#111318] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1E222B]"
                        >
                          TikTok
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => toggleCompare(item.shoe.slug)}
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                            compared
                              ? 'border-[#10B981]/40 bg-[#ECFDF5] text-[#047857]'
                              : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#111318]'
                          }`}
                          aria-label={`Bandingkan ${item.shoe.name}`}
                        >
                          {compared ? <Check className="h-3 w-3" /> : <Scale className="h-3 w-3" />}
                        </button>
                        <Link
                          href={`/mirip?shoe=${item.shoe.slug}`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#FF4D1C]"
                          aria-label={`Cari mirip ${item.shoe.name}`}
                        >
                          <Shuffle className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* 2D SPATIAL COORDINATE PLAYGROUND */
        <div className="relative min-h-0 flex-1 select-none overflow-hidden px-2 pb-10 pt-2 sm:px-6 sm:pb-11">
          <div className="relative h-full w-full">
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
                <span className="ml-1 -translate-y-1/2 rounded bg-[#F8F9FB]/90 px-1 font-mono-nums text-[9px] font-semibold text-[#64748B] sm:ml-4 sm:text-[10px]">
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
                    Batas ≤ {formatIdrShort(answers.budgetMax as number)}
                  </span>
                </div>
              </>
            )}

            {/* Hover Preview Card */}
            {hoveredNode && hoveredNode.displayMode !== 'hero' && (
              <div className="pointer-events-none absolute right-2 top-3 z-40 hidden w-64 rounded-2xl border border-[#E5E7EB] bg-white/96 p-3 shadow-[0_14px_36px_rgba(15,23,42,0.12)] backdrop-blur-md animate-modal-in sm:block">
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
                <div className="mt-2 grid grid-cols-4 gap-1 border-t border-[#F1F5F9] pt-2 text-center font-mono-nums text-[10px]">
                  <div>
                    <div className="text-[#94A3B8]">Harga</div>
                    <div className="font-bold text-[#111318]">
                      {formatIdrShort(hoveredNode.shoe.priceIdr).replace('Rp ', '')}
                    </div>
                  </div>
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
                      {hoveredNode.shoe.stackHeelMm}
                    </div>
                  </div>
                </div>
                <div className="mt-1.5 text-center text-[10px] font-medium text-[#64748B]">
                  Klik untuk detail &amp; link Shopee/TikTok
                </div>
              </div>
            )}

            {/* ALL SHOE NODES */}
            {nodes.map((node) => {
              const { shoe, isMatched, rank, score, displayMode, xPct, yPct, calloutSide } = node;
              const isHovered = hoveredId === shoe.id;

              if (displayMode === 'filtered-out') {
                return (
                  <button
                    key={shoe.id}
                    type="button"
                    onClick={() => handleOpenNode(node)}
                    onMouseEnter={() => setHoveredId(shoe.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === shoe.id ? null : prev))}
                    style={{ left: `${xPct}%`, top: `${yPct}%` }}
                    className="map-node absolute z-[5] h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-300/80 opacity-65 transition-all hover:z-30 hover:scale-150 hover:bg-slate-500"
                    aria-label={`${shoe.brand} ${shoe.name} (di luar filter)`}
                    title={`${shoe.brand} ${shoe.name} · ${formatIdr(shoe.priceIdr)}`}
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
                    style={{ left: `${xPct}%`, top: `${yPct}%` }}
                    className={`map-node absolute z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm hover:z-30 hover:scale-150 ${
                      shoe.brandOrigin === 'local'
                        ? 'bg-[#059669]'
                        : 'bg-[#111318]/55 hover:bg-[#FF4D1C]'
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
                    style={{ left: `${xPct}%`, top: `${yPct}%` }}
                    className={`map-node group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center focus:outline-none ${
                      isHovered ? 'z-30 scale-115' : 'z-15 hover:z-30 hover:scale-115'
                    }`}
                    aria-label={`${shoe.brand} ${shoe.name} — ${score}% cocok, ${formatIdr(shoe.priceIdr)}`}
                  >
                    <div className="h-9 w-16 sm:h-11 sm:w-[82px]">
                      <ShoeVisual shoe={shoe} showShadow={false} className="h-full w-full" />
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 whitespace-nowrap rounded-md border border-[#E5E7EB]/90 bg-white/92 px-1.5 py-0.5 shadow-[0_1px_4px_rgba(15,23,42,0.06)] backdrop-blur-xs">
                      {shoe.brandOrigin === 'local' && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                      )}
                      <span className="hidden text-[9px] font-bold text-[#111318] sm:inline">
                        {hasAnyAnswer ? `${score}% · ` : ''}
                        {shoe.name.split(' ').slice(0, 2).join(' ')}
                      </span>
                      <span className="font-mono-nums text-[8px] font-bold text-[#64748B] sm:hidden">
                        {formatIdrShort(shoe.priceIdr).replace('Rp ', '')}
                      </span>
                    </div>
                  </button>
                );
              }

              // TOP 3 HERO MATCHES (#1, #2, #3)
              const isFirst = rank === 0;
              const ringClass = isFirst
                ? 'ring-[2.5px] ring-[#FF4D1C] shadow-[0_10px_30px_rgba(255,77,28,0.28)]'
                : 'ring-2 ring-[#FF4D1C]/70 shadow-[0_8px_24px_rgba(255,77,28,0.18)]';

              return (
                <div
                  key={shoe.id}
                  style={{ left: `${xPct}%`, top: `${yPct}%` }}
                  className={`map-node absolute -translate-x-1/2 -translate-y-1/2 hover:z-40 ${
                    isFirst ? 'z-[28]' : isMatched ? 'z-[25]' : 'z-20'
                  }`}
                  onMouseEnter={() => setHoveredId(shoe.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === shoe.id ? null : prev))}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenNode(node)}
                    className={`group relative flex items-center justify-center rounded-full bg-white transition-transform duration-200 hover:scale-105 focus:outline-none ${ringClass} ${
                      isFirst
                        ? 'h-16 w-16 p-1.5 sm:h-[78px] sm:w-[78px] sm:p-2'
                        : 'h-13 w-13 p-1.5 sm:h-[66px] sm:w-[66px] sm:p-2'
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
                        {formatIdrShort(shoe.priceIdr)}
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

'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Map as MapIcon, List } from 'lucide-react';
import type { FinderAnswers, MatchResult, RunningShoe } from '@/lib/types';
import {
  LOCAL_VALUE_ZONE_MAX_PRICE,
  PRICE_TICKS,
  computeMapLayout,
  getYTicks,
  priceToXPct,
  type MapNode,
  type MapYAxis,
} from '@/lib/matching/map-layout';
import { answersToCatalogQuery } from '@/lib/url-state';
import { formatIdr, formatIdrShort, formatMm, formatWeight } from '@/lib/format';
import { ShoeVisual } from './ShoeVisual';

interface SpatialValueMapProps {
  allShoes: RunningShoe[];
  results: MatchResult[];
  totalMatched: number;
  overBudgetFallback: boolean;
  answers: FinderAnswers;
  hasAnyAnswer: boolean;
  yAxis: MapYAxis;
  onChangeYAxis: (axis: MapYAxis) => void;
  onSelectShoe: (shoe: RunningShoe, match?: MatchResult) => void;
}

export function SpatialValueMap({
  allShoes,
  results,
  totalMatched,
  overBudgetFallback,
  answers,
  hasAnyAnswer,
  yAxis,
  onChangeYAxis,
  onSelectShoe,
}: SpatialValueMapProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<'map' | 'list'>('map');

  const nodes = useMemo(
    () => computeMapLayout(allShoes, results, yAxis),
    [allShoes, results, yAxis]
  );

  const matchById = useMemo(() => {
    const map = new Map<string, MatchResult>();
    results.forEach((r) => map.set(r.shoe.id, r));
    return map;
  }, [results]);

  const yTicks = useMemo(() => getYTicks(yAxis), [yAxis]);
  const localZoneRightPct = priceToXPct(LOCAL_VALUE_ZONE_MAX_PRICE);
  const budgetLinePct =
    answers.budgetMax && answers.budgetMax > 0 ? priceToXPct(answers.budgetMax) : null;

  const hoveredNode: MapNode | null = useMemo(
    () => (hoveredId ? nodes.find((n) => n.shoe.id === hoveredId) ?? null : null),
    [hoveredId, nodes]
  );

  const catalogHref = `/katalog${answersToCatalogQuery(answers)}`;

  const handleOpenNode = (node: MapNode) => {
    onSelectShoe(node.shoe, matchById.get(node.shoe.id));
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#F8F9FB]">
      {/* Compact Top Map Toolbar */}
      <div className="relative z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB]/80 bg-[#F8F9FB]/92 px-3 py-2 backdrop-blur-sm sm:px-6">
        <div className="flex items-center gap-2">
          {/* Axis Switcher */}
          <div className="inline-flex items-center rounded-xl border border-[#E5E7EB] bg-white p-0.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <button
              type="button"
              onClick={() => onChangeYAxis('weight')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                yAxis === 'weight'
                  ? 'bg-[#111318] text-white'
                  : 'text-[#64748B] hover:text-[#111318]'
              }`}
            >
              Harga × Berat
            </button>
            <button
              type="button"
              onClick={() => onChangeYAxis('stack')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                yAxis === 'stack'
                  ? 'bg-[#111318] text-white'
                  : 'text-[#64748B] hover:text-[#111318]'
              }`}
            >
              Harga × Bantalan
            </button>
          </div>

          {/* Mobile Peta / Daftar switcher */}
          <div className="inline-flex items-center rounded-xl border border-[#E5E7EB] bg-white p-0.5 md:hidden">
            <button
              type="button"
              onClick={() => setMobileView('map')}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                mobileView === 'map' ? 'bg-[#FF4D1C] text-white' : 'text-[#64748B]'
              }`}
              aria-label="Tampilan peta"
            >
              <MapIcon className="h-3 w-3" />
              Peta
            </button>
            <button
              type="button"
              onClick={() => setMobileView('list')}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                mobileView === 'list' ? 'bg-[#FF4D1C] text-white' : 'text-[#64748B]'
              }`}
              aria-label="Tampilan daftar"
            >
              <List className="h-3 w-3" />
              Daftar
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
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
            {overBudgetFallback ? 'Opsi terdekat' : `${totalMatched} Sepatu Cocok`}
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

      {/* MOBILE LIST VIEW (optional toggle on <md) */}
      {mobileView === 'list' && (
        <div className="flex-1 overflow-y-auto px-3 py-3 md:hidden subtle-scroll">
          <div className="space-y-2">
            {results.map((item, idx) => (
              <button
                key={item.shoe.id}
                type="button"
                onClick={() => onSelectShoe(item.shoe, item)}
                className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-colors ${
                  idx === 0
                    ? 'border-[#FF4D1C]/50 bg-[#FFF5F2]'
                    : 'border-[#E5E7EB] bg-white'
                }`}
              >
                <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-xl bg-[#F8F9FB] p-1">
                  <ShoeVisual shoe={item.shoe} showShadow={false} className="h-full w-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] font-bold text-[#FF4D1C]">
                      #{idx + 1}
                    </span>
                    <span className="truncate text-xs font-bold text-[#111318]">
                      {item.shoe.brand} {item.shoe.name}
                    </span>
                    {hasAnyAnswer && (
                      <span className="ml-auto shrink-0 font-mono-nums text-[11px] font-bold text-[#FF4D1C]">
                        {item.score}%
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B] font-mono-nums">
                    <span className="font-semibold text-[#111318]">
                      {formatIdrShort(item.shoe.priceIdr)}
                    </span>
                    <span>·</span>
                    <span>{formatWeight(item.shoe.weightGrams)}</span>
                    {item.shoe.brandOrigin === 'local' && (
                      <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-sans text-[9px] font-bold text-[#047857]">
                        LOKAL
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 2D SPATIAL COORDINATE PLAYGROUND */}
      <div
        className={`relative min-h-0 flex-1 select-none overflow-hidden px-2 pb-10 pt-2 sm:px-6 sm:pb-11 ${
          mobileView === 'list' ? 'hidden md:block' : 'block'
        }`}
      >
        <div className="relative h-full w-full">
          {/* Y-Axis Edge Labels */}
          <div className="pointer-events-none absolute left-0 top-3 z-20 hidden -rotate-180 items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#64748B] [writing-mode:vertical-rl] sm:flex">
            {yAxis === 'weight' ? 'RINGAN & CEPAT ↑' : 'STACK MAX & EMPUK ↑'}
          </div>
          <div className="pointer-events-none absolute bottom-5 left-0 z-20 hidden -rotate-180 items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#64748B] [writing-mode:vertical-rl] sm:flex">
            {yAxis === 'weight' ? '↓ EMPUK & MAX' : '↓ RENDAH & LINCAH'}
          </div>

          {/* Horizontal Hairline Grid & Y Ticks */}
          {yTicks.map((tick) => (
            <div
              key={tick.value}
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#CBD5E1]/70"
              style={{ top: `${tick.pct}%` }}
            >
              <span className="ml-1 -translate-y-1/2 rounded bg-[#F8F9FB]/90 px-1 font-mono-nums text-[9px] font-semibold text-[#64748B] sm:ml-4 sm:text-[10px]">
                {tick.label}
              </span>
            </div>
          ))}

          {/* Vertical Hairline Grid & X Price Ticks */}
          {PRICE_TICKS.map((tick) => {
            const hideOnMobile = tick.value === 1_500_000 || tick.value === 3_800_000;
            return (
              <div
                key={tick.value}
                className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#CBD5E1]/60"
                style={{ left: `${tick.pct}%` }}
              >
                <span
                  className={`absolute -bottom-5 -translate-x-1/2 whitespace-nowrap font-mono-nums text-[9px] font-semibold text-[#64748B] sm:text-[10px] ${
                    hideOnMobile ? 'hidden sm:inline' : ''
                  }`}
                >
                  {tick.label}
                </span>
              </div>
            );
          })}

          {/* X-Axis Title */}
          <div className="pointer-events-none absolute -bottom-9 left-1/2 hidden -translate-x-1/2 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#94A3B8] sm:block">
            HARGA: Rp 300rb → Rp 4,5 jt
          </div>

          {/* ZONA LOKAL & HEMAT shaded emerald band */}
          <div
            className="pointer-events-none absolute bottom-1 top-3 rounded-2xl border border-dashed border-[#10B981]/35 bg-[#ECFDF5]/65"
            style={{
              left: '3.5%',
              width: `${Math.max(12, localZoneRightPct - 3.5)}%`,
            }}
          >
            <div className="p-2 sm:p-2.5">
              <span className="inline-block rounded-md bg-white/85 px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase tracking-[0.1em] text-[#047857] shadow-xs sm:text-[9px]">
                Zona Lokal &amp; Hemat
              </span>
            </div>
          </div>

          {/* Dynamic Budget Cutoff Overlay */}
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

          {/* Hover Preview Card (Top-right anchor inside map when hovering #4+ or dots) */}
          {hoveredNode && hoveredNode.displayMode !== 'hero' && (
            <div className="pointer-events-none absolute right-2 top-3 z-40 hidden w-60 rounded-2xl border border-[#E5E7EB] bg-white/96 p-3 shadow-[0_14px_36px_rgba(15,23,42,0.12)] backdrop-blur-md animate-modal-in sm:block">
              <div className="flex items-center gap-2">
                <ShoeVisual shoe={hoveredNode.shoe} showShadow={false} className="h-12 w-20 shrink-0" />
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
              <div className="mt-2 grid grid-cols-3 gap-1 border-t border-[#F1F5F9] pt-2 text-center font-mono-nums text-[10px]">
                <div>
                  <div className="text-[#94A3B8]">Harga</div>
                  <div className="font-bold text-[#111318]">
                    {formatIdrShort(hoveredNode.shoe.priceIdr)}
                  </div>
                </div>
                <div>
                  <div className="text-[#94A3B8]">Berat</div>
                  <div className="font-bold text-[#111318]">
                    {formatWeight(hoveredNode.shoe.weightGrams)}
                  </div>
                </div>
                <div>
                  <div className="text-[#94A3B8]">Stack</div>
                  <div className="font-bold text-[#111318]">
                    {formatMm(hoveredNode.shoe.stackHeelMm)}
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

            // 1. Filtered-out tiny muted dot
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

            // 2. Compact matched dot (ranks #21+ when >22 match)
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
                    shoe.brandOrigin === 'local' ? 'bg-[#059669]' : 'bg-[#111318]/55 hover:bg-[#FF4D1C]'
                  }`}
                  aria-label={`${shoe.brand} ${shoe.name} (${score}% cocok)`}
                />
              );
            }

            // 3. Regular matched shoe sprite (#4..#20)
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
                    isHovered ? 'z-30 scale-110' : 'z-15 hover:z-30 hover:scale-110'
                  }`}
                  aria-label={`${shoe.brand} ${shoe.name} — ${score}% cocok, ${formatIdr(shoe.priceIdr)}`}
                >
                  <div className="h-8 w-14 sm:h-10 sm:w-[74px]">
                    <ShoeVisual shoe={shoe} showShadow={false} className="h-full w-full drop-shadow-[0_4px_8px_rgba(15,23,42,0.12)]" />
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 whitespace-nowrap rounded-md border border-[#E5E7EB]/90 bg-white/90 px-1.5 py-0.5 shadow-[0_1px_4px_rgba(15,23,42,0.06)] backdrop-blur-xs">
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

            // 4. TOP 3 HERO MATCHES (#1, #2, #3) with Vermilion ring & crisp callout card
            const isFirst = rank === 0;
            const ringClass = isFirst
              ? 'ring-[2.5px] ring-[#FF4D1C] shadow-[0_10px_30px_rgba(255,77,28,0.28)]'
              : 'ring-2 ring-[#FF4D1C]/70 shadow-[0_8px_24px_rgba(255,77,28,0.18)]';

            return (
              <div
                key={shoe.id}
                style={{ left: `${xPct}%`, top: `${yPct}%` }}
                className={`map-node absolute -translate-x-1/2 -translate-y-1/2 ${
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
                      ? 'h-14 w-14 p-1.5 sm:h-[72px] sm:w-[72px] sm:p-2'
                      : 'h-12 w-12 p-1.5 sm:h-[60px] sm:w-[60px] sm:p-2'
                  }`}
                  aria-label={`#${rank + 1} ${shoe.brand} ${shoe.name} — ${score}% cocok`}
                >
                  <ShoeVisual shoe={shoe} priority showShadow={false} className="h-full w-full" />
                </button>

                {/* Crisp floating callout card (hidden on tiny <sm only if needed? No — show compact on sm+ and mini pill on mobile!) */}
                <button
                  type="button"
                  onClick={() => handleOpenNode(node)}
                  className={`absolute top-1/2 hidden -translate-y-1/2 flex-col items-start whitespace-nowrap rounded-xl px-2.5 py-1.5 text-left transition-transform duration-200 hover:scale-[1.03] focus:outline-none sm:flex ${
                    calloutSide === 'right' ? 'left-[calc(100%+10px)]' : 'right-[calc(100%+10px)]'
                  } ${
                    isFirst
                      ? 'bg-[#FF4D1C] text-white shadow-[0_8px_24px_rgba(255,77,28,0.32)]'
                      : 'border border-[#E5E7EB] bg-white text-[#111318] shadow-[0_8px_24px_rgba(15,23,42,0.1)]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono-nums text-[9px] font-bold ${
                        isFirst
                          ? 'bg-white/20 text-white'
                          : 'bg-[#FF4D1C] text-white'
                      }`}
                    >
                      #{rank + 1}{hasAnyAnswer ? ` · ${score}%` : ''}
                    </span>
                    {shoe.brandOrigin === 'local' && (
                      <span
                        className={`rounded px-1 py-0.5 font-mono text-[8px] font-bold uppercase ${
                          isFirst
                            ? 'bg-[#111318]/25 text-white'
                            : 'bg-[#ECFDF5] text-[#047857]'
                        }`}
                      >
                        Lokal
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] font-extrabold leading-tight">
                    {shoe.name} ·{' '}
                    <span className="font-mono-nums font-bold">
                      {formatIdrShort(shoe.priceIdr)}
                    </span>
                  </div>
                </button>

                {/* Mobile compact rank badge directly underneath hero circle */}
                <div
                  className={`pointer-events-none absolute left-1/2 top-[calc(100%+3px)] -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 py-0.5 font-mono-nums text-[8px] font-bold shadow-sm sm:hidden ${
                    isFirst ? 'bg-[#FF4D1C] text-white' : 'border border-[#E5E7EB] bg-white text-[#111318]'
                  }`}
                >
                  #{rank + 1} {shoe.name.split(' ')[0]}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

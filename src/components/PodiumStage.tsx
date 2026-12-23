'use client';

import React from 'react';
import type { MatchResult } from '@/lib/types';
import { ShoeVisual } from './ShoeVisual';
import { formatIdrShort, formatWeight } from '@/lib/format';

interface PodiumStageProps {
  results: MatchResult[];
  showScores: boolean;
  onSelectShoe: (result: MatchResult) => void;
}

interface SlotPos {
  x: string;
  y: string;
  scale: number;
  opacity: number;
  z: number;
  rotate: number;
}

// Desktop symmetric orbit (3 hero podium items + flanking background items)
const DESKTOP_SLOTS: SlotPos[] = [
  // Top 3 hero podium
  { x: '50%', y: '44%', scale: 1.08, opacity: 1, z: 30, rotate: -2 },
  { x: '24%', y: '52%', scale: 0.9, opacity: 0.97, z: 25, rotate: -4 },
  { x: '76%', y: '52%', scale: 0.9, opacity: 0.97, z: 25, rotate: 2 },
  // Second tier flanking
  { x: '11%', y: '34%', scale: 0.62, opacity: 0.56, z: 12, rotate: -6 },
  { x: '89%', y: '34%', scale: 0.62, opacity: 0.56, z: 12, rotate: 5 },
  { x: '34%', y: '20%', scale: 0.58, opacity: 0.45, z: 10, rotate: -3 },
  { x: '66%', y: '20%', scale: 0.58, opacity: 0.45, z: 10, rotate: 4 },
  // Outer faint ambient scatter
  { x: '13%', y: '74%', scale: 0.52, opacity: 0.34, z: 6, rotate: 3 },
  { x: '87%', y: '74%', scale: 0.52, opacity: 0.34, z: 6, rotate: -3 },
  { x: '50%', y: '14%', scale: 0.46, opacity: 0.28, z: 4, rotate: 0 },
  { x: '2%', y: '56%', scale: 0.44, opacity: 0.22, z: 3, rotate: -5 },
  { x: '98%', y: '56%', scale: 0.44, opacity: 0.22, z: 3, rotate: 5 },
];

export function PodiumStage({ results, showScores, onSelectShoe }: PodiumStageProps) {
  const desktopItems = results.slice(0, DESKTOP_SLOTS.length);
  const mobileTop = results[0];
  const mobileSides = results.slice(1, 3);
  const mobileAmbient = results.slice(3, 5);

  if (results.length === 0) {
    return (
      <div className="flex h-full items-center justify-center px-6 text-center">
        <p className="text-sm font-medium text-zinc-500">
          Tidak ada sepatu untuk kombinasi filter ini.
        </p>
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      role="group"
      aria-label="Sepatu lari yang cocok dengan jawabanmu"
    >
      {/* Subtle radial studio lighting */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(255,255,255,0.92) 0%, rgba(247,247,245,0) 72%)',
        }}
      />

      {/* Desktop scatter podium stage */}
      <div className="relative hidden h-full w-full md:block">
        {desktopItems.map((item, idx) => {
          const slot = DESKTOP_SLOTS[idx];
          const isHero = idx < 3;
          const isPrimary = idx === 0;

          return (
            <button
              key={item.shoe.id}
              type="button"
              onClick={() => onSelectShoe(item)}
              style={{
                left: slot.x,
                top: slot.y,
                opacity: slot.opacity,
                zIndex: slot.z,
                transform: `translate(-50%, -50%) scale(${slot.scale}) rotate(${slot.rotate}deg)`,
              }}
              className={`podium-item group absolute flex flex-col items-center focus:outline-none ${
                isHero ? 'cursor-pointer hover:z-40' : 'cursor-pointer hover:opacity-90'
              }`}
              aria-label={`Lihat detail ${item.shoe.brand} ${item.shoe.name}`}
            >
              <div
                className={`relative transition-transform duration-300 group-hover:-translate-y-1.5 group-hover:scale-105 ${
                  isPrimary
                    ? 'h-[158px] w-[280px] lg:h-[186px] lg:w-[330px]'
                    : isHero
                    ? 'h-[132px] w-[232px] lg:h-[148px] lg:w-[260px]'
                    : 'h-[104px] w-[184px]'
                }`}
              >
                <ShoeVisual shoe={item.shoe} priority={isHero} className="h-full w-full" />
              </div>

              {isHero && (
                <div
                  className={`mt-1.5 flex flex-col items-center rounded-2xl border bg-white/92 px-3.5 py-2 shadow-[0_6px_20px_rgba(15,23,42,0.08)] backdrop-blur-sm transition-colors group-hover:border-[#2563EB]/40 ${
                    isPrimary ? 'border-zinc-200/90' : 'border-zinc-200/70'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    {isPrimary && (
                      <span className="rounded-full bg-[#B8F200] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-[#0F172A]">
                        {item.badges[0] ?? 'Teratas'}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                        item.shoe.brandOrigin === 'local'
                          ? 'bg-zinc-900 text-white'
                          : 'bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      {item.shoe.brandOrigin === 'local' ? 'Lokal' : 'Global'}
                    </span>
                    {showScores && (
                      <span className="font-mono-nums text-[10px] font-bold text-[#2563EB]">
                        {item.score}%
                      </span>
                    )}
                  </div>
                  <div
                    className={`mt-0.5 whitespace-nowrap font-display font-bold tracking-tight text-[#0F172A] ${
                      isPrimary ? 'text-sm' : 'text-xs'
                    }`}
                  >
                    {item.shoe.brand} {item.shoe.name}
                  </div>
                  <div className="font-mono-nums text-[11px] font-medium text-zinc-500">
                    {formatIdrShort(item.shoe.priceIdr)} · {formatWeight(item.shoe.weightGrams)}
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Mobile clean non-overlapping pyramid stage */}
      <div className="relative flex h-full w-full flex-col items-center justify-center px-3 pb-3 pt-2 md:hidden">
        {/* Ambient tiny shoes top left/right */}
        {mobileAmbient[0] && (
          <div className="pointer-events-none absolute left-1 top-3 h-14 w-24 opacity-30 -rotate-6">
            <ShoeVisual shoe={mobileAmbient[0].shoe} showShadow={false} className="h-full w-full" />
          </div>
        )}
        {mobileAmbient[1] && (
          <div className="pointer-events-none absolute right-1 top-3 h-14 w-24 opacity-30 rotate-6">
            <ShoeVisual shoe={mobileAmbient[1].shoe} showShadow={false} className="h-full w-full" />
          </div>
        )}

        {/* Primary hero */}
        {mobileTop && (
          <button
            type="button"
            onClick={() => onSelectShoe(mobileTop)}
            className="relative z-20 flex flex-col items-center focus:outline-none"
          >
            <div className="h-[104px] w-[198px]">
              <ShoeVisual shoe={mobileTop.shoe} priority className="h-full w-full" />
            </div>
            <div className="mt-1 flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white/95 px-3 py-1 shadow-sm">
              <span className="rounded-full bg-[#B8F200] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-[#0F172A]">
                #1
              </span>
              <span className="max-w-[140px] truncate text-xs font-bold text-[#0F172A]">
                {mobileTop.shoe.name}
              </span>
              <span className="font-mono-nums text-[10px] font-semibold text-zinc-500">
                {formatIdrShort(mobileTop.shoe.priceIdr)}
              </span>
              {showScores && (
                <span className="font-mono-nums text-[10px] font-bold text-[#2563EB]">
                  {mobileTop.score}%
                </span>
              )}
            </div>
          </button>
        )}

        {/* Secondary pair */}
        {mobileSides.length > 0 && (
          <div className="relative z-10 mt-2.5 grid w-full max-w-[340px] grid-cols-2 gap-2">
            {mobileSides.map((item) => (
              <button
                key={item.shoe.id}
                type="button"
                onClick={() => onSelectShoe(item)}
                className="flex flex-col items-center rounded-2xl bg-white/70 px-2 py-1.5 backdrop-blur-sm focus:outline-none"
              >
                <div className="h-14 w-28">
                  <ShoeVisual shoe={item.shoe} showShadow={false} className="h-full w-full" />
                </div>
                <div className="mt-0.5 max-w-full truncate text-[11px] font-semibold text-[#0F172A]">
                  {item.shoe.name}
                </div>
                <div className="font-mono-nums text-[10px] text-zinc-500">
                  {formatIdrShort(item.shoe.priceIdr)} · {formatWeight(item.shoe.weightGrams)}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

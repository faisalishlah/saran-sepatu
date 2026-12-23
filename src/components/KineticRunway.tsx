'use client';

import React from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Scale,
  Check,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import type { MatchResult } from '@/lib/types';
import { ShoeVisual } from './ShoeVisual';
import { useCompare } from '@/context/CompareContext';
import { formatIdr, formatMm, formatWeight } from '@/lib/format';

interface KineticRunwayProps {
  results: MatchResult[];
  activeIndex: number;
  totalMatched: number;
  totalCatalog: number;
  hasAnyAnswer: boolean;
  onChangeIndex: (nextIndex: number) => void;
  onInspectShoe: (result: MatchResult) => void;
}

export function KineticRunway({
  results,
  activeIndex,
  totalMatched,
  totalCatalog,
  hasAnyAnswer,
  onChangeIndex,
  onInspectShoe,
}: KineticRunwayProps) {
  const { isInCompare, toggleCompare } = useCompare();

  if (results.length === 0) {
    return (
      <div className="flex h-full items-center justify-center px-6 text-center">
        <div>
          <p className="font-display text-xl font-bold text-[#F8FAFC]">
            Tidak ada sepatu di kombinasi ini
          </p>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Ubah salah satu filter di bar bawah untuk menampilkan rekomendasi kembali.
          </p>
        </div>
      </div>
    );
  }

  const safeIdx = Math.max(0, Math.min(results.length - 1, activeIndex));
  const active = results[safeIdx];
  const activeShoe = active.shoe;
  const compared = isInCompare(activeShoe.slug);

  // Subtle ambient spotlight tint derived from the active shoe colorway accent
  const glowColor =
    activeShoe.colorway.accent.toUpperCase() === '#0F172A' ||
    activeShoe.colorway.accent.toUpperCase() === '#111827'
      ? '#FF4D1C'
      : activeShoe.colorway.accent;

  // Render up to 5 shoes centered around activeIndex (-2, -1, 0, +1, +2)
  const visibleEntries = results
    .map((item, idx) => ({ item, idx, diff: idx - safeIdx }))
    .filter(({ diff }) => Math.abs(diff) <= 2);

  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden px-3 pb-2 pt-3 sm:px-6 sm:pt-4"
      role="region"
      aria-label="Showroom sepatu lari interaktif"
    >
      {/* Dynamic colorway radial studio spotlight */}
      <div
        className="pointer-events-none absolute inset-0 transition-all duration-700"
        style={{
          background: `radial-gradient(ellipse 52% 48% at 50% 48%, ${glowColor}24 0%, rgba(9,10,13,0) 72%)`,
        }}
      />

      {/* Top minimal telemetry HUD */}
      <div className="relative z-20 mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-white/12 bg-[#12141A]/90 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#F8FAFC] backdrop-blur-md">
            #{safeIdx + 1} {active.badges[0] ?? (hasAnyAnswer ? 'Kecocokan' : 'Populer')}
          </span>

          {hasAnyAnswer && (
            <span className="rounded-full bg-[#FF4D1C] px-2.5 py-1 font-mono-nums text-[10px] font-bold text-white">
              {active.score}% Cocok
            </span>
          )}

          <span
            className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wide ${
              activeShoe.brandOrigin === 'local'
                ? 'border border-[#10B981]/30 bg-[#10B981]/15 text-[#34D399]'
                : 'border border-white/10 bg-white/5 text-[#CBD5E1]'
            }`}
          >
            {activeShoe.brandOrigin === 'local' ? 'Lokal ID' : 'Global'}
          </span>

          {active.badges
            .slice(1)
            .filter((b) => b !== 'Paling Cocok')
            .map((badge) => (
              <span
                key={badge}
                className="hidden rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-[#CBD5E1] sm:inline-flex"
              >
                {badge}
              </span>
            ))}
        </div>

        <div className="font-mono-nums text-[11px] font-medium text-[#94A3B8]">
          {safeIdx + 1} / {results.length}
          <span className="hidden text-[#64748B] sm:inline">
            {' '}
            · {totalMatched} dari {totalCatalog} model
          </span>
        </div>
      </div>

      {/* Horizontal 3D-perspective shoe runway */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        {/* Left Arrow */}
        <button
          type="button"
          onClick={() => onChangeIndex(Math.max(0, safeIdx - 1))}
          disabled={safeIdx === 0}
          className="absolute left-0 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-white/12 bg-[#12141A]/85 text-[#F8FAFC] backdrop-blur-md transition-all hover:border-white/30 hover:bg-[#181B22] disabled:cursor-not-allowed disabled:opacity-25 sm:left-2 sm:h-11 sm:w-11"
          aria-label="Sepatu sebelumnya"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        {/* Perspective Runway Cards */}
        <div className="relative h-full w-full max-w-6xl overflow-hidden">
          {visibleEntries.map(({ item, idx, diff }) => {
            const isCenter = diff === 0;
            const isOuter = Math.abs(diff) === 2;

            // Horizontal deck coordinates
            const tx =
              diff === 0
                ? '0px'
                : diff === -1
                ? 'clamp(-330px, -28vw, -220px)'
                : diff === 1
                ? 'clamp(220px, 28vw, 330px)'
                : diff === -2
                ? '-540px'
                : '540px';

            const scale = isCenter ? 1 : Math.abs(diff) === 1 ? 0.64 : 0.42;
            const opacity = isCenter ? 1 : Math.abs(diff) === 1 ? 0.48 : 0.18;
            const rotateDeg = isCenter ? -6 : diff < 0 ? -3 : -9;
            const zIndex = isCenter ? 30 : Math.abs(diff) === 1 ? 20 : 10;

            return (
              <button
                key={item.shoe.id}
                type="button"
                onClick={() => {
                  if (isCenter) {
                    onInspectShoe(item);
                  } else {
                    onChangeIndex(idx);
                  }
                }}
                style={{
                  left: '50%',
                  top: '50%',
                  opacity,
                  zIndex,
                  transform: `translate3d(calc(-50% + ${tx}), -50%, 0) scale(${scale}) rotate(${rotateDeg}deg)`,
                  filter: isCenter ? 'none' : 'brightness(0.75)',
                }}
                className={`runway-card group absolute flex flex-col items-center focus:outline-none ${
                  isOuter ? 'hidden lg:flex' : 'flex'
                }`}
                aria-label={
                  isCenter
                    ? `Lihat detail ${item.shoe.brand} ${item.shoe.name}`
                    : `Geser ke ${item.shoe.brand} ${item.shoe.name}`
                }
              >
                <div
                  className={`transition-transform duration-300 ${
                    isCenter
                      ? 'h-[156px] w-[290px] group-hover:-translate-y-1.5 sm:h-[205px] sm:w-[395px] lg:h-[238px] lg:w-[465px]'
                      : 'h-[140px] w-[260px] sm:h-[180px] sm:w-[340px]'
                  }`}
                >
                  <ShoeVisual
                    shoe={item.shoe}
                    priority={Math.abs(diff) <= 1}
                    className="h-full w-full"
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Arrow */}
        <button
          type="button"
          onClick={() => onChangeIndex(Math.min(results.length - 1, safeIdx + 1))}
          disabled={safeIdx >= results.length - 1}
          className="absolute right-0 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-white/12 bg-[#12141A]/85 text-[#F8FAFC] backdrop-blur-md transition-all hover:border-white/30 hover:bg-[#181B22] disabled:cursor-not-allowed disabled:opacity-25 sm:right-2 sm:h-11 sm:w-11"
          aria-label="Sepatu berikutnya"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Bottom Center Shoe Readout & Quick Actions */}
      <div className="relative z-20 mx-auto flex w-full max-w-3xl flex-col items-center pb-1 text-center">
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#94A3B8]">
          {activeShoe.brand} · {activeShoe.colorway.label}
        </div>
        <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-[32px]">
          {activeShoe.name}
        </h1>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 font-mono-nums text-xs text-[#CBD5E1] sm:text-[13px]">
          <span className="font-bold text-[#F8FAFC]">{formatIdr(activeShoe.priceIdr)}</span>
          <span className="text-white/25">·</span>
          <span>{formatWeight(activeShoe.weightGrams)}</span>
          <span className="text-white/25">·</span>
          <span>Drop {formatMm(activeShoe.dropMm)}</span>
          <span className="hidden text-white/25 sm:inline">·</span>
          <span className="hidden sm:inline">Stack {formatMm(activeShoe.stackHeelMm)}</span>
        </div>

        {/* Clean micro-action row */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => onInspectShoe(active)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#12141A] px-3 py-1.5 text-[11px] font-semibold text-[#F8FAFC] transition-colors hover:border-white/25 hover:bg-[#181B22]"
          >
            <SlidersHorizontal className="h-3 w-3 text-[#FF4D1C]" />
            Spesifikasi
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(activeShoe.slug)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
              compared
                ? 'border-[#10B981]/40 bg-[#10B981]/15 text-[#34D399]'
                : 'border-white/12 bg-[#12141A] text-[#CBD5E1] hover:border-white/25 hover:text-[#F8FAFC]'
            }`}
          >
            {compared ? <Check className="h-3 w-3" /> : <Scale className="h-3 w-3" />}
            {compared ? 'Di Bandingkan' : 'Bandingkan'}
          </button>
          <Link
            href={`/mirip?shoe=${activeShoe.slug}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#12141A] px-3 py-1.5 text-[11px] font-semibold text-[#CBD5E1] transition-colors hover:border-white/25 hover:text-[#F8FAFC]"
          >
            <Shuffle className="h-3 w-3" />
            Cari Mirip
          </Link>
        </div>
      </div>
    </div>
  );
}

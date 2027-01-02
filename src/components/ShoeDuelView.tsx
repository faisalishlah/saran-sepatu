'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, RotateCcw, Scale, Trophy } from 'lucide-react';
import type { MatchResult, RunningShoe } from '@/lib/types';
import { getShopeeLink } from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import { formatIdrShort, formatPriceRange } from '@/lib/format';
import { ShoeVisual } from './ShoeVisual';

export interface DuelAdvantage {
  label: string;
  tone: 'emerald' | 'neutral';
}

export function buildDuelPool(results: MatchResult[], maxCount = 6): MatchResult[] {
  if (results.length <= 1) return results;
  const limit = Math.min(maxCount, results.length);
  const picked: MatchResult[] = [results[0]];
  const usedIds = new Set<string>([results[0].shoe.id]);
  const usedBrands = new Set<string>([results[0].shoe.brand]);

  // First pass: maximize brand diversity across top matches
  for (const item of results.slice(1)) {
    if (picked.length >= limit) break;
    if (!usedBrands.has(item.shoe.brand)) {
      picked.push(item);
      usedIds.add(item.shoe.id);
      usedBrands.add(item.shoe.brand);
    }
  }

  // Second pass: backfill with highest remaining scores
  if (picked.length < limit) {
    for (const item of results.slice(1)) {
      if (picked.length >= limit) break;
      if (!usedIds.has(item.shoe.id)) {
        picked.push(item);
        usedIds.add(item.shoe.id);
      }
    }
  }

  return picked;
}

export function computeDuelAdvantages(shoe: RunningShoe, opponent: RunningShoe): DuelAdvantage[] {
  const advantages: DuelAdvantage[] = [];

  const priceDiff = opponent.priceIdr - shoe.priceIdr;
  if (priceDiff >= 50_000) {
    advantages.push({ label: `Hemat ${formatIdrShort(priceDiff)}`, tone: 'emerald' });
  }

  const weightDiff = opponent.weightGrams - shoe.weightGrams;
  if (weightDiff >= 10) {
    advantages.push({ label: `−${weightDiff}g Lebih Ringan`, tone: 'emerald' });
  }

  const stackDiff = shoe.stackHeelMm - opponent.stackHeelMm;
  if (stackDiff >= 2) {
    advantages.push({ label: `+${stackDiff}mm Lebih Empuk`, tone: 'emerald' });
  }

  if (shoe.brandOrigin === 'local' && opponent.brandOrigin !== 'local') {
    advantages.push({ label: 'Brand Lokal', tone: 'neutral' });
  }

  return advantages.slice(0, 2);
}

interface ShoeDuelViewProps {
  results: MatchResult[];
  hasAnyAnswer: boolean;
  bottomSafeInsetPx?: number;
  onSelectShoe: (shoe: RunningShoe, match?: MatchResult) => void;
  onCompareSlugs: (slugs: string[]) => void;
}

export function ShoeDuelView({
  results,
  hasAnyAnswer,
  bottomSafeInsetPx = 0,
  onSelectShoe,
  onCompareSlugs,
}: ShoeDuelViewProps) {
  const pool = useMemo(() => buildDuelPool(results, 6), [results]);
  const poolKey = useMemo(() => pool.map((p) => p.shoe.slug).join('|'), [pool]);

  const [championIdx, setChampionIdx] = useState(0);
  const [challengerIdx, setChallengerIdx] = useState(1);
  const [beatenIndices, setBeatenIndices] = useState<number[]>([]);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    setChampionIdx(0);
    setChallengerIdx(1);
    setBeatenIndices([]);
    setFinished(false);
  }, [poolKey]);

  const handleRestart = () => {
    setChampionIdx(0);
    setChallengerIdx(1);
    setBeatenIndices([]);
    setFinished(false);
  };

  if (pool.length === 0) {
    return (
      <div
        className="flex flex-1 items-center justify-center bg-white px-6 pt-12 text-center"
        style={{ paddingBottom: `${bottomSafeInsetPx + 24}px` }}
      >
        <div className="max-w-sm rounded-[24px] bg-[#F5F5F7] px-6 py-10">
          <p className="font-display text-base font-bold text-[#1D1D1F]">
            Belum ada sepatu untuk diadu
          </p>
          <p className="mt-1 text-xs text-[#6E6E73]">
            Ubah filter atau batas budget di panel bawah untuk memunculkan kandidat.
          </p>
        </div>
      </div>
    );
  }

  const totalRounds = Math.max(1, pool.length - 1);
  const round = Math.min(totalRounds, beatenIndices.length + 1);
  const showWinner = finished || pool.length === 1;

  if (showWinner) {
    const winner = pool[championIdx] ?? pool[0];
    const runnerUpIdx = beatenIndices[beatenIndices.length - 1];
    const runnerUp = runnerUpIdx !== undefined ? pool[runnerUpIdx] : null;
    const otherCandidates = [...beatenIndices]
      .reverse()
      .map((i) => pool[i])
      .filter((item): item is MatchResult => Boolean(item));

    return (
      <div
        className="flex-1 overflow-y-auto bg-white px-3 pt-4 sm:px-6 sm:pt-6 subtle-scroll animate-step-in"
        style={{ paddingBottom: `${bottomSafeInsetPx + 24}px` }}
      >
        <div className="mx-auto max-w-2xl">
          <div className="overflow-hidden rounded-[28px] bg-white shadow-[0_14px_44px_rgba(0,0,0,0.08)] ring-[1.5px] ring-[#FF4D1C]/40">
            <div className="flex flex-col items-center bg-[#F5F5F7] px-5 pb-5 pt-5 text-center sm:px-8 sm:pt-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF4D1C] px-3 py-1 text-[11px] font-bold text-white shadow-xs">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                Pilihan Terbaikmu
              </span>
              <div className="mt-3 flex h-32 w-full max-w-[260px] items-center justify-center sm:h-40">
                <ShoeVisual shoe={winner.shoe} priority className="h-full w-full" />
              </div>
            </div>

            <div className="p-4 sm:p-6">
              <div className="text-center">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
                  {winner.shoe.brand}
                  {winner.shoe.brandOrigin === 'local' ? ' · Brand Lokal' : ''}
                </div>
                <h2 className="mt-0.5 font-display text-xl font-bold tracking-tight text-[#1D1D1F] sm:text-2xl">
                  {winner.shoe.name}
                </h2>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 font-mono-nums text-xs">
                  <span className="font-bold text-[#1D1D1F]">{formatPriceRange(winner.shoe)}</span>
                  <span className="text-[#86868B]">
                    {winner.shoe.weightGrams}g · {winner.shoe.stackHeelMm}mm · drop {winner.shoe.dropMm}mm
                  </span>
                </div>
                {winner.reasons.length > 0 && (
                  <p className="mx-auto mt-2.5 max-w-md text-xs leading-relaxed text-[#6E6E73]">
                    {winner.reasons.slice(0, 2).join(' · ')}
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <a
                  href={getShopeeLink(winner.shoe)}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  onClick={() =>
                    trackEvent('affiliate_click', {
                      marketplace: 'shopee',
                      slug: winner.shoe.slug,
                      source: 'duel_winner',
                    })
                  }
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10] sm:flex-none"
                >
                  Cek di Shopee
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => onSelectShoe(winner.shoe, winner)}
                  className="inline-flex h-10 items-center justify-center rounded-full bg-[#F5F5F7] px-4 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
                >
                  Detail
                </button>
                {runnerUp && (
                  <button
                    type="button"
                    onClick={() => onCompareSlugs([winner.shoe.slug, runnerUp.shoe.slug])}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#1D1D1F] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#3A3A3D]"
                  >
                    <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                    Bandingkan Finalis
                  </button>
                )}
                {pool.length > 1 && (
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#F5F5F7] px-4 text-xs font-semibold text-[#424245] transition-colors hover:bg-[#E8E8ED]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Adu Ulang
                  </button>
                )}
              </div>
            </div>
          </div>

          {otherCandidates.length > 0 && (
            <div className="mt-4">
              <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                Kandidat Lainnya
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                {otherCandidates.map((item, idx) => (
                  <button
                    key={item.shoe.id}
                    type="button"
                    onClick={() => onSelectShoe(item.shoe, item)}
                    className="flex w-44 shrink-0 items-center gap-2.5 rounded-2xl bg-[#F5F5F7] p-2.5 text-left transition-colors hover:bg-[#E8E8ED]"
                  >
                    <div className="flex h-11 w-14 shrink-0 items-center justify-center rounded-xl bg-white p-1">
                      <ShoeVisual shoe={item.shoe} showShadow={false} className="h-full w-full" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[9.5px] font-semibold text-[#86868B]">
                        {idx === 0 ? 'Finalis' : item.shoe.brand}
                      </div>
                      <div className="truncate text-[11.5px] font-bold text-[#1D1D1F]">
                        {item.shoe.name}
                      </div>
                      <div className="font-mono-nums text-[10px] font-medium text-[#6E6E73]">
                        {formatIdrShort(item.shoe.priceIdr)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const leftItem = pool[championIdx] ?? pool[0];
  const rightItem = pool[challengerIdx] ?? pool[1];
  const leftRank = results.findIndex((r) => r.shoe.id === leftItem.shoe.id);
  const rightRank = results.findIndex((r) => r.shoe.id === rightItem.shoe.id);
  const leftAdvantages = computeDuelAdvantages(leftItem.shoe, rightItem.shoe);
  const rightAdvantages = computeDuelAdvantages(rightItem.shoe, leftItem.shoe);

  const handlePick = (winnerIdx: number, loserIdx: number) => {
    const nextBeaten = [...beatenIndices, loserIdx];
    const nextChallenger = challengerIdx + 1;
    setChampionIdx(winnerIdx);
    setBeatenIndices(nextBeaten);
    if (nextChallenger >= pool.length) {
      setFinished(true);
      trackEvent('duel_complete', {
        winnerSlug: pool[winnerIdx].shoe.slug,
        rounds: nextBeaten.length,
        poolSize: pool.length,
      });
    } else {
      setChallengerIdx(nextChallenger);
    }
  };

  const renderCard = (
    item: MatchResult,
    rank: number,
    advantages: DuelAdvantage[],
    onPick: () => void,
    isPrimary: boolean
  ) => (
    <article
      className={`flex flex-col justify-between rounded-[24px] bg-white p-3.5 shadow-[0_6px_24px_rgba(0,0,0,0.06)] ring-1 transition-all sm:p-5 ${
        isPrimary ? 'ring-[#FF4D1C]/25' : 'ring-black/[0.08]'
      }`}
    >
      <div className="flex items-center gap-3 md:flex-col md:items-stretch md:gap-3">
        <div className="min-w-0 flex-1 md:order-2">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
              {item.shoe.brand}
            </span>
            {hasAnyAnswer && rank >= 0 && (
              <span className="shrink-0 rounded-full bg-[#F5F5F7] px-1.5 py-0.5 font-mono-nums text-[9.5px] font-bold text-[#FF4D1C]">
                #{rank + 1} · {item.score}%
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onSelectShoe(item.shoe, item)}
            className="mt-0.5 block max-w-full truncate text-left font-display text-[17px] font-bold tracking-tight text-[#1D1D1F] transition-colors hover:text-[#FF4D1C] sm:text-xl"
          >
            {item.shoe.name}
          </button>
          <div className="mt-1 font-mono-nums text-xs font-bold text-[#1D1D1F] sm:text-[13px]">
            {formatPriceRange(item.shoe)}
          </div>
          <div className="mt-0.5 font-mono-nums text-[10px] font-medium text-[#86868B]">
            {item.shoe.weightGrams}g · {item.shoe.stackHeelMm}mm · drop {item.shoe.dropMm}mm
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectShoe(item.shoe, item)}
          aria-label={`Lihat detail ${item.shoe.brand} ${item.shoe.name}`}
          className="flex h-[88px] w-[122px] shrink-0 items-center justify-center rounded-2xl bg-[#F5F5F7] p-2 transition-transform hover:scale-[1.02] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D1C] sm:h-36 sm:w-full md:order-1 md:h-40 md:w-full"
        >
          <ShoeVisual shoe={item.shoe} priority showShadow={false} className="h-full w-full" />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 pt-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {advantages.map((adv) => (
            <span
              key={adv.label}
              className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                adv.tone === 'emerald'
                  ? 'bg-[#ECFDF5] text-[#047857]'
                  : 'bg-[#F5F5F7] text-[#424245]'
              }`}
            >
              {adv.label}
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={onPick}
          className={`inline-flex h-9 shrink-0 items-center justify-center rounded-full px-4 text-xs font-semibold transition-colors ${
            isPrimary
              ? 'bg-[#FF4D1C] text-white hover:bg-[#E53E10]'
              : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#1D1D1F] hover:text-white'
          }`}
        >
          Pilih Ini
        </button>
      </div>
    </article>
  );

  return (
    <div
      className="flex-1 overflow-y-auto bg-white px-3 pt-3 sm:px-6 sm:pt-5 subtle-scroll animate-step-in"
      style={{ paddingBottom: `${bottomSafeInsetPx + 24}px` }}
    >
      <div className="mx-auto max-w-4xl">
        <div className="mb-3 flex items-center justify-center gap-2 sm:mb-4">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3 py-1 text-[11px] font-semibold text-[#424245]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF4D1C]" />
            <span>
              Ronde {round} dari {totalRounds} · Pilih yang kamu suka
            </span>
          </div>
          {round > 1 && (
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-[#F5F5F7] px-2.5 text-[11px] font-medium text-[#6E6E73] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Ulangi
            </button>
          )}
        </div>

        <div className="relative flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-5">
          {renderCard(
            leftItem,
            leftRank,
            leftAdvantages,
            () => handlePick(championIdx, challengerIdx),
            true
          )}

          {/* Floating Blaze Orange VS Badge */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#FF4D1C] font-display text-[11px] font-extrabold tracking-tight text-white shadow-[0_6px_18px_rgba(255,77,28,0.35)] ring-4 ring-white"
          >
            VS
          </div>

          {renderCard(
            rightItem,
            rightRank,
            rightAdvantages,
            () => handlePick(challengerIdx, championIdx),
            false
          )}
        </div>
      </div>
    </div>
  );
}

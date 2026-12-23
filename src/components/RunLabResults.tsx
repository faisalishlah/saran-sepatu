'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ExternalLink,
  Scale,
  Check,
  Shuffle,
  CheckCircle2,
  Copy,
  ArrowRight,
  Grid2X2,
} from 'lucide-react';
import type { FinderAnswers, MatchResult, RunningShoe } from '@/lib/types';
import { ShoeVisual } from './ShoeVisual';
import { useCompare } from '@/context/CompareContext';
import { getShopeeLink, getTikTokShopLink } from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import { answersToCatalogQuery } from '@/lib/url-state';
import {
  CUSHIONING_LABELS,
  PLATE_LABELS,
  formatIdr,
  formatIdrShort,
  formatMm,
  formatWeight,
} from '@/lib/format';

interface RunLabResultsProps {
  results: MatchResult[];
  totalMatched: number;
  overBudgetFallback: boolean;
  answers: FinderAnswers;
  hasAnyAnswer: boolean;
  onInspectShoe: (result: MatchResult) => void;
}

function getTelemetryBars(shoe: RunningShoe) {
  // Cushioning level from stackHeelMm + cushioning feel (20..98)
  const stackNorm = Math.max(0, Math.min(1, (shoe.stackHeelMm - 28) / 18));
  const cushionBonus = shoe.cushioning === 'plush' ? 14 : shoe.cushioning === 'balanced' ? 6 : 0;
  const cushionPct = Math.max(25, Math.min(98, Math.round(44 + stackNorm * 40 + cushionBonus)));

  // Lightness score (lower grams = higher bar)
  const lightNorm = Math.max(0, Math.min(1, (315 - shoe.weightGrams) / 135));
  const lightPct = Math.max(22, Math.min(98, Math.round(28 + lightNorm * 70)));

  // Propulsion / Speed score from plate + cushioning firmness
  const plateBase = shoe.plate === 'carbon' ? 92 : shoe.plate === 'nylon' ? 74 : 46;
  const speedAdj = shoe.useCases.includes('race')
    ? 6
    : shoe.useCases.includes('tempo')
    ? 4
    : shoe.cushioning === 'firm'
    ? 6
    : 0;
  const speedPct = Math.max(30, Math.min(98, plateBase + speedAdj));

  return [
    { label: 'Bantalan', value: cushionPct, detail: formatMm(shoe.stackHeelMm) },
    { label: 'Keringanan', value: lightPct, detail: formatWeight(shoe.weightGrams) },
    {
      label: 'Dorongan',
      value: speedPct,
      detail: shoe.plate === 'none' ? 'Natural' : shoe.plate === 'nylon' ? 'Nylon' : 'Karbon',
    },
  ];
}

export function RunLabResults({
  results,
  totalMatched,
  overBudgetFallback,
  answers,
  hasAnyAnswer,
  onInspectShoe,
}: RunLabResultsProps) {
  const { isInCompare, toggleCompare } = useCompare();
  const [copied, setCopied] = useState(false);

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (results.length === 0) {
    return (
      <div className="rounded-3xl border border-[#DFD9CC] bg-[#FFFDF9] p-12 text-center">
        <p className="font-display text-xl font-bold text-[#141413]">
          Belum ada sepatu untuk kombinasi ini
        </p>
        <p className="mt-1 text-sm text-[#706B60]">
          Longgarkan batas budget atau ubah salah satu parameter di panel kiri.
        </p>
      </div>
    );
  }

  const spotlight = results[0];
  const spotlightShoe = spotlight.shoe;
  const spotlightBars = getTelemetryBars(spotlightShoe);
  const spotlightCompared = isInCompare(spotlightShoe.slug);

  // Best Indonesian local alternative strip when #1 is Global
  const localSpotlight =
    spotlightShoe.brandOrigin === 'global'
      ? results.find((r) => r.shoe.brandOrigin === 'local' && r.shoe.id !== spotlightShoe.id)
      : null;

  const runnerUps = results
    .filter((r) => r.shoe.id !== spotlightShoe.id && r.shoe.id !== localSpotlight?.shoe.id)
    .slice(0, 6);

  const catalogHref = `/katalog${answersToCatalogQuery(answers)}`;

  return (
    <div className="space-y-5">
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFD9CC] bg-[#FFFDF9] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              overBudgetFallback ? 'bg-amber-500' : 'bg-[#D94E28]'
            }`}
          />
          <span className="text-xs font-semibold text-[#141413]">
            {overBudgetFallback ? (
              'Opsi terdekat di atas budget'
            ) : (
              <>
                <span className="font-mono-nums font-bold">{totalMatched}</span> sepatu cocok
                {hasAnyAnswer ? ' dengan profilmu' : ' di katalog'}
              </>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyShare}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFD9CC] bg-[#F4F1EA] px-2.5 py-1.5 text-[11px] font-semibold text-[#3D3A34] transition-colors hover:bg-[#EAE4D8] hover:text-[#141413]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#1B4332]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? 'Disalin' : 'Salin Link'}
          </button>
          <Link
            href={catalogHref}
            className="inline-flex items-center gap-1 rounded-lg bg-[#141413] px-3 py-1.5 text-[11px] font-semibold text-[#F4F1EA] transition-colors hover:bg-[#D94E28]"
          >
            <Grid2X2 className="h-3 w-3" />
            Katalog Penuh
          </Link>
        </div>
      </div>

      {/* #01 Spotlight Hero Card */}
      <article className="overflow-hidden rounded-3xl border border-[#DFD9CC] bg-[#FFFDF9] shadow-[0_14px_40px_rgba(20,20,19,0.06)]">
        {/* Card header strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE4D8] bg-[#EAE4D8]/35 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#141413]">
              #01 {hasAnyAnswer ? 'Rekomendasi Utama' : 'Sorotan Populer'}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                spotlightShoe.brandOrigin === 'local'
                  ? 'bg-[#1B4332] text-[#F4F1EA]'
                  : 'bg-[#FFFDF9] text-[#3D3A34] border border-[#DFD9CC]'
              }`}
            >
              {spotlightShoe.brandOrigin === 'local' ? 'Lokal ID' : 'Global'}
            </span>
            {spotlight.badges
              .filter((b) => b !== 'Paling Cocok')
              .map((badge) => (
                <span
                  key={badge}
                  className="rounded-full bg-[#FCECE6] px-2 py-0.5 text-[10px] font-bold text-[#D94E28]"
                >
                  {badge}
                </span>
              ))}
          </div>

          {hasAnyAnswer && (
            <span className="rounded-full bg-[#D94E28] px-3 py-0.5 font-mono-nums text-xs font-bold text-white">
              {spotlight.score}% Cocok
            </span>
          )}
        </div>

        {/* Main split body */}
        <div className="p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-12 sm:items-center">
            {/* Left studio plinth */}
            <div className="sm:col-span-5">
              <button
                type="button"
                onClick={() => onInspectShoe(spotlight)}
                className="group flex w-full flex-col items-center justify-center rounded-2xl border border-[#DFD9CC]/80 bg-[#EAE4D8]/65 px-4 py-6 transition-colors hover:border-[#D94E28]/40 focus:outline-none"
              >
                <ShoeVisual
                  shoe={spotlightShoe}
                  priority
                  className="h-32 w-full max-w-[260px] transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105 sm:h-36"
                />
                <span className="mt-2 font-mono text-[10px] font-medium uppercase tracking-wider text-[#706B60]">
                  {spotlightShoe.colorway.label}
                </span>
              </button>

              <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded-xl bg-[#F4F1EA] py-2">
                  <div className="text-[10px] text-[#706B60]">Berat</div>
                  <div className="font-mono-nums text-xs font-bold text-[#141413]">
                    {formatWeight(spotlightShoe.weightGrams)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F4F1EA] py-2">
                  <div className="text-[10px] text-[#706B60]">Drop</div>
                  <div className="font-mono-nums text-xs font-bold text-[#141413]">
                    {formatMm(spotlightShoe.dropMm)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F4F1EA] py-2">
                  <div className="text-[10px] text-[#706B60]">Stack</div>
                  <div className="font-mono-nums text-xs font-bold text-[#141413]">
                    {formatMm(spotlightShoe.stackHeelMm)}
                  </div>
                </div>
              </div>
            </div>

            {/* Right editorial specs & bars */}
            <div className="sm:col-span-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#706B60]">
                    {spotlightShoe.brand}
                  </div>
                  <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#141413] sm:text-[28px]">
                    {spotlightShoe.name}
                  </h2>
                </div>
                <div className="font-mono-nums text-lg font-extrabold text-[#141413]">
                  {formatIdr(spotlightShoe.priceIdr)}
                </div>
              </div>

              <p className="mt-2 text-sm leading-relaxed text-[#3D3A34]">
                {spotlightShoe.summaryId}
              </p>

              {/* Visual Spec Telemetry Bars */}
              <div className="mt-4 space-y-2.5 rounded-2xl bg-[#F4F1EA]/85 p-3.5">
                {spotlightBars.map((bar) => (
                  <div key={bar.label}>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#3D3A34]">{bar.label}</span>
                      <span className="font-mono-nums font-bold text-[#141413]">{bar.detail}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DFD9CC]">
                      <div
                        className="h-full rounded-full bg-[#141413] transition-all duration-500 ease-out"
                        style={{ width: `${bar.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Match reasons */}
              {hasAnyAnswer && spotlight.reasons.length > 0 && (
                <ul className="mt-3.5 space-y-1">
                  {spotlight.reasons.map((reason) => (
                    <li
                      key={reason}
                      className="flex items-center gap-2 text-xs font-medium text-[#3D3A34]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1B4332]" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Direct Action Row */}
          <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <a
              href={getShopeeLink(spotlightShoe)}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={() =>
                trackEvent('affiliate_click', {
                  marketplace: 'shopee',
                  slug: spotlightShoe.slug,
                  source: 'run_lab_spotlight',
                })
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D94E28] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#BF3F1D]"
            >
              Beli di Shopee
              <ExternalLink className="h-4 w-4" />
            </a>
            <a
              href={getTikTokShopLink(spotlightShoe)}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={() =>
                trackEvent('affiliate_click', {
                  marketplace: 'tiktok',
                  slug: spotlightShoe.slug,
                  source: 'run_lab_spotlight',
                })
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 py-3 text-sm font-semibold text-[#F4F1EA] transition-colors hover:bg-[#3D3A34]"
            >
              Beli di TikTok Shop
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleCompare(spotlightShoe.slug)}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                spotlightCompared
                  ? 'border-[#1B4332] bg-[#E3EFE8] text-[#1B4332]'
                  : 'border-[#DFD9CC] bg-[#FFFDF9] text-[#3D3A34] hover:bg-[#F4F1EA]'
              }`}
            >
              {spotlightCompared ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Scale className="h-3.5 w-3.5" />
              )}
              {spotlightCompared ? 'Ada di Bandingkan' : 'Bandingkan'}
            </button>
            <Link
              href={`/mirip?shoe=${spotlightShoe.slug}`}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DFD9CC] bg-[#FFFDF9] px-3 py-2 text-xs font-semibold text-[#3D3A34] transition-colors hover:bg-[#F4F1EA]"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Cari Mirip
            </Link>
            <button
              type="button"
              onClick={() => onInspectShoe(spotlight)}
              className="inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-[#D94E28] transition-colors hover:bg-[#FCECE6]"
            >
              Spesifikasi Lengkap
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </article>

      {/* Deep Forest Local Alternative Banner */}
      {localSpotlight && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#1B4332]/20 bg-[#E3EFE8] p-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-24 shrink-0 items-center justify-center rounded-xl bg-[#FFFDF9] p-1.5">
              <ShoeVisual shoe={localSpotlight.shoe} showShadow={false} className="h-full w-full" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-[#1B4332] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wide text-[#F4F1EA]">
                  Alternatif Lokal ID
                </span>
                {spotlightShoe.priceIdr > localSpotlight.shoe.priceIdr && (
                  <span className="font-mono-nums text-[11px] font-bold text-[#1B4332]">
                    Hemat {formatIdrShort(spotlightShoe.priceIdr - localSpotlight.shoe.priceIdr)}
                  </span>
                )}
              </div>
              <div className="mt-0.5 font-display text-base font-bold text-[#141413]">
                {localSpotlight.shoe.brand} {localSpotlight.shoe.name}
              </div>
              <div className="font-mono-nums text-xs text-[#3D3A34]">
                {formatIdr(localSpotlight.shoe.priceIdr)} · {formatWeight(localSpotlight.shoe.weightGrams)}
                {hasAnyAnswer ? ` · ${localSpotlight.score}% cocok` : ''}
              </div>
            </div>
          </div>

          <div className="flex w-full shrink-0 gap-2 sm:w-auto">
            <Link
              href={`/bandingkan?ids=${spotlightShoe.slug},${localSpotlight.shoe.slug}`}
              className="flex-1 rounded-xl border border-[#1B4332]/25 bg-[#FFFDF9] px-3 py-2 text-center text-xs font-semibold text-[#1B4332] transition-colors hover:bg-[#1B4332] hover:text-[#F4F1EA] sm:flex-none"
            >
              Adu vs #01
            </Link>
            <button
              type="button"
              onClick={() => onInspectShoe(localSpotlight)}
              className="flex-1 rounded-xl bg-[#1B4332] px-3 py-2 text-xs font-semibold text-[#F4F1EA] transition-opacity hover:opacity-90 sm:flex-none"
            >
              Detail
            </button>
          </div>
        </div>
      )}

      {/* Runner-Up Shortlist Grid */}
      {runnerUps.length > 0 && (
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="font-display text-lg font-extrabold tracking-tight text-[#141413]">
              Kandidat Kuat Lainnya
            </h3>
            <span className="font-mono text-[11px] text-[#706B60]">
              Menampilkan {runnerUps.length} runner-up teratas
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {runnerUps.map((item, i) => {
              const rankNum = i + 2;
              const compared = isInCompare(item.shoe.slug);
              return (
                <article
                  key={item.shoe.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#DFD9CC] bg-[#FFFDF9] transition-all hover:border-[#C9C1B0] hover:shadow-[0_10px_28px_rgba(20,20,19,0.06)]"
                >
                  <button
                    type="button"
                    onClick={() => onInspectShoe(item)}
                    className="relative flex h-32 w-full items-center justify-center bg-[#EAE4D8]/50 p-3 focus:outline-none"
                  >
                    <span className="absolute left-3 top-2.5 font-mono text-[11px] font-bold text-[#706B60]">
                      #0{rankNum}
                    </span>
                    <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                          item.shoe.brandOrigin === 'local'
                            ? 'bg-[#1B4332] text-[#F4F1EA]'
                            : 'bg-[#FFFDF9] text-[#3D3A34]'
                        }`}
                      >
                        {item.shoe.brandOrigin === 'local' ? 'Lokal' : 'Global'}
                      </span>
                      {hasAnyAnswer && (
                        <span className="rounded-full bg-[#FCECE6] px-2 py-0.5 font-mono-nums text-[10px] font-bold text-[#D94E28]">
                          {item.score}%
                        </span>
                      )}
                    </div>
                    <ShoeVisual
                      shoe={item.shoe}
                      className="h-24 w-full transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105"
                    />
                  </button>

                  <div className="flex flex-1 flex-col p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#706B60]">
                          {item.shoe.brand}
                        </div>
                        <button
                          type="button"
                          onClick={() => onInspectShoe(item)}
                          className="truncate text-left font-display text-sm font-bold text-[#141413] hover:text-[#D94E28]"
                        >
                          {item.shoe.name}
                        </button>
                      </div>
                      <span className="shrink-0 font-mono-nums text-xs font-bold text-[#141413]">
                        {formatIdrShort(item.shoe.priceIdr)}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-medium text-[#3D3A34]">
                      <span className="rounded bg-[#F4F1EA] px-1.5 py-0.5 font-mono-nums">
                        {formatWeight(item.shoe.weightGrams)}
                      </span>
                      <span className="rounded bg-[#F4F1EA] px-1.5 py-0.5">
                        {CUSHIONING_LABELS[item.shoe.cushioning].split(' ')[0]}
                      </span>
                      <span className="rounded bg-[#F4F1EA] px-1.5 py-0.5">
                        {item.shoe.plate === 'none'
                          ? 'Non-Plat'
                          : PLATE_LABELS[item.shoe.plate].replace('Plat ', '')}
                      </span>
                    </div>

                    <div className="mt-auto flex items-center gap-1.5 pt-3">
                      <button
                        type="button"
                        onClick={() => onInspectShoe(item)}
                        className="flex-1 rounded-lg bg-[#141413] px-2.5 py-1.5 text-[11px] font-semibold text-[#F4F1EA] transition-colors hover:bg-[#D94E28]"
                      >
                        Detail
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCompare(item.shoe.slug)}
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                          compared
                            ? 'border-[#1B4332] bg-[#1B4332] text-[#F4F1EA]'
                            : 'border-[#DFD9CC] bg-[#FFFDF9] text-[#3D3A34] hover:bg-[#F4F1EA]'
                        }`}
                        aria-label={`Bandingkan ${item.shoe.name}`}
                      >
                        {compared ? <Check className="h-3 w-3" /> : <Scale className="h-3 w-3" />}
                      </button>
                      <Link
                        href={`/mirip?shoe=${item.shoe.slug}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#DFD9CC] bg-[#FFFDF9] text-[#3D3A34] transition-colors hover:bg-[#F4F1EA] hover:text-[#D94E28]"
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

          <Link
            href={catalogHref}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-[#DFD9CC] bg-[#FFFDF9] px-4 py-3 text-xs font-bold text-[#141413] transition-colors hover:border-[#141413] hover:bg-[#EAE4D8]/40"
          >
            Lihat Semua {totalMatched} Sepatu Cocok di Katalog
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      )}
    </div>
  );
}

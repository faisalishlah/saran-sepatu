'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Info,
  ExternalLink,
  Scale,
  Grid2X2,
  Route,
  Mountain,
  Timer,
  Footprints,
  Heart,
  Flame,
  Trophy,
  Compass,
  SlidersHorizontal,
  ShieldCheck,
  Layers,
  Zap,
  Feather,
  MapPin,
  Globe2,
  Sparkles,
} from 'lucide-react';
import {
  BUDGET_MAX,
  BUDGET_MIN,
  BUDGET_PRESETS,
  BUDGET_STEP,
  RUNNING_FINDER_STEPS,
} from '@/data/categories/running/config';
import type { FinderAnswers, FinderStepId, MatchResult } from '@/lib/types';
import { formatIdrShort } from '@/lib/format';
import { answersToCatalogQuery } from '@/lib/url-state';
import { getShopeeLink, getTikTokShopLink } from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import { useCompare } from '@/context/CompareContext';

interface KineticQuizBarProps {
  stepIndex: number;
  answers: FinderAnswers;
  activeResult: MatchResult | null;
  topResults: MatchResult[];
  totalMatched: number;
  overBudgetFallback: boolean;
  availability: Record<string, number>;
  recommendedValue: string | null;
  onJumpToStep: (idx: number) => void;
  onSelectChoice: (stepId: FinderStepId, value: string) => void;
  onBudgetChange: (value: number | null) => void;
  onNext: () => void;
  onBack: () => void;
  onReset: () => void;
}

const SHORT_LABELS: Record<FinderStepId, string> = {
  terrain: 'Medan',
  use: 'Tujuan',
  budgetMax: 'Budget',
  footWidth: 'Lebar',
  archSupport: 'Stabilitas',
  cushioning: 'Bantalan',
  plate: 'Plat',
  brandOrigin: 'Brand',
};

function OptionIcon({ icon }: { icon: string }) {
  const cls = 'h-3.5 w-3.5 shrink-0';
  switch (icon) {
    case 'road':
      return <Route className={cls} />;
    case 'trail':
      return <Mountain className={cls} />;
    case 'track':
      return <Timer className={cls} />;
    case 'daily':
      return <Footprints className={cls} />;
    case 'recovery':
      return <Heart className={cls} />;
    case 'tempo':
      return <Flame className={cls} />;
    case 'race':
      return <Trophy className={cls} />;
    case 'allrounder':
      return <Compass className={cls} />;
    case 'narrow':
    case 'normal':
    case 'wide':
      return <SlidersHorizontal className={cls} />;
    case 'stability':
      return <ShieldCheck className={cls} />;
    case 'plush':
      return <Layers className={cls} />;
    case 'firm':
      return <Zap className={cls} />;
    case 'plate-none':
      return <Feather className={cls} />;
    case 'plate-nylon':
      return <Zap className={cls} />;
    case 'plate-carbon':
      return <Trophy className={cls} />;
    case 'origin-local':
      return <MapPin className={cls} />;
    case 'origin-global':
      return <Globe2 className={cls} />;
    default:
      return <Sparkles className={cls} />;
  }
}

export function KineticQuizBar({
  stepIndex,
  answers,
  activeResult,
  topResults,
  totalMatched,
  overBudgetFallback,
  availability,
  recommendedValue,
  onJumpToStep,
  onSelectChoice,
  onBudgetChange,
  onNext,
  onBack,
  onReset,
}: KineticQuizBarProps) {
  const router = useRouter();
  const { setCompareList } = useCompare();
  const [showInfo, setShowInfo] = useState(false);

  const isComplete = stepIndex >= RUNNING_FINDER_STEPS.length;
  const currentStep = isComplete ? null : RUNNING_FINDER_STEPS[stepIndex];
  const activeBudget = answers.budgetMax === undefined ? null : answers.budgetMax;
  const sliderValue = activeBudget ?? BUDGET_MAX;

  const isStepAnswered = (stepId: FinderStepId) => {
    if (stepId === 'budgetMax') return answers.budgetMax !== undefined;
    return answers[stepId] !== undefined;
  };

  const handleCompareTop3 = () => {
    const slugs = topResults.slice(0, 3).map((r) => r.shoe.slug);
    setCompareList(slugs);
    trackEvent('compare_open', { count: slugs.length, source: 'kinetic_bar_top3' });
    router.push(`/bandingkan?ids=${slugs.join(',')}`);
  };

  const catalogHref = `/katalog${answersToCatalogQuery(answers)}`;

  return (
    <section
      aria-label="Kontrol pencari sepatu lari"
      className="mx-auto w-full max-w-5xl px-3 pb-3 sm:px-6 sm:pb-4"
    >
      <div className="rounded-2xl border border-black/10 bg-[#111318]/96 p-3.5 shadow-[0_18px_48px_rgba(15,23,42,0.22)] backdrop-blur-xl sm:rounded-3xl sm:p-4">
        {/* Top Interactive Step Breadcrumb Strip */}
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto subtle-scroll">
            {RUNNING_FINDER_STEPS.map((step, idx) => {
              const active = idx === stepIndex;
              const answered = isStepAnswered(step.id);
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    setShowInfo(false);
                    onJumpToStep(idx);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-[#FF4D1C] font-semibold text-white'
                      : answered
                      ? 'bg-white/[0.07] text-[#F8FAFC] hover:bg-white/[0.12]'
                      : 'text-[#64748B] hover:bg-white/[0.05] hover:text-[#CBD5E1]'
                  }`}
                >
                  <span className="font-mono text-[10px]">0{idx + 1}</span>
                  <span className="hidden sm:inline">{SHORT_LABELS[step.id]}</span>
                  {answered && !active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setShowInfo(false);
                onBack();
              }}
              disabled={stepIndex === 0}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#181B22] text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Langkah sebelumnya"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowInfo(false);
                onReset();
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/10 bg-[#181B22] px-2 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Ulangi dari awal"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>

        <div key={isComplete ? 'done' : currentStep?.id} className="animate-step-in">
          {/* Completed Summary Console */}
          {isComplete && activeResult ? (
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#10B981]">
                    {overBudgetFallback ? 'Alternatif Terdekat' : 'Rekomendasi Siap'}
                  </span>
                  <span className="font-mono-nums text-[11px] text-[#94A3B8]">
                    {totalMatched} model cocok
                  </span>
                </div>
                <div className="mt-0.5 truncate font-display text-base font-bold text-[#F8FAFC] sm:text-lg">
                  {activeResult.shoe.brand} {activeResult.shoe.name}
                  <span className="ml-2 font-mono-nums text-xs font-semibold text-[#FF4D1C]">
                    {activeResult.score}% cocok
                  </span>
                </div>
                {activeResult.reasons[0] && (
                  <p className="truncate text-xs text-[#94A3B8]">
                    {activeResult.reasons.slice(0, 2).join(' · ')}
                  </p>
                )}
              </div>

              <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                <a
                  href={getShopeeLink(activeResult.shoe)}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  onClick={() =>
                    trackEvent('affiliate_click', {
                      marketplace: 'shopee',
                      slug: activeResult.shoe.slug,
                      source: 'kinetic_complete',
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FF4D1C] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#E53E10]"
                >
                  Cek Shopee
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href={getTikTokShopLink(activeResult.shoe)}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  onClick={() =>
                    trackEvent('affiliate_click', {
                      marketplace: 'tiktok',
                      slug: activeResult.shoe.slug,
                      source: 'kinetic_complete',
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F8FAFC] px-4 py-2.5 text-xs font-bold text-[#090A0D] transition-opacity hover:opacity-90"
                >
                  Cek TikTok
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={handleCompareTop3}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#181B22] px-3 py-2.5 text-xs font-semibold text-[#F8FAFC] transition-colors hover:bg-white/10"
                >
                  <Scale className="h-3.5 w-3.5" />
                  Adu Top 3
                </button>
                <Link
                  href={catalogHref}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#181B22] px-3 py-2.5 text-xs font-semibold text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white"
                >
                  <Grid2X2 className="h-3.5 w-3.5" />
                  Katalog
                </Link>
              </div>
            </div>
          ) : currentStep?.type === 'budget' ? (
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-bold text-[#F8FAFC] sm:text-base">
                  {currentStep.question}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono-nums text-[10px] font-bold ${
                      overBudgetFallback
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-[#10B981]/20 text-[#34D399]'
                    }`}
                  >
                    {overBudgetFallback ? 'Opsi terdekat' : `${totalMatched} model cocok`}
                  </span>
                  <div className="font-mono-nums text-sm font-bold text-[#FF4D1C] sm:text-base">
                    {activeBudget === null ? 'Tanpa Batas' : `≤ ~${formatIdrShort(activeBudget)}`}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <div className="flex-1">
                  <input
                    type="range"
                    min={BUDGET_MIN}
                    max={BUDGET_MAX}
                    step={BUDGET_STEP}
                    value={sliderValue}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      onBudgetChange(val >= BUDGET_MAX ? null : val);
                    }}
                    className="budget-slider-dark w-full"
                    aria-label="Batas kisaran budget maksimal dalam Rupiah"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {BUDGET_PRESETS.map((preset) => {
                        const selected = activeBudget === preset.value;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => onBudgetChange(preset.value)}
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              selected
                                ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                                : 'border-white/10 bg-[#181B22] text-[#CBD5E1] hover:border-white/25 hover:text-white'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <p className="mt-2 text-[10px] text-[#94A3B8]">
                    Filter memakai kisaran harga normal · harga promo bisa lebih hemat
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#FF4D1C] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#E53E10] sm:text-sm"
                >
                  Lanjut
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            currentStep && (
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#F8FAFC] sm:text-base">
                      {currentStep.question}
                    </span>
                    {currentStep.infoText && (
                      <button
                        type="button"
                        onClick={() => setShowInfo((p) => !p)}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/8 text-[#94A3B8] transition-colors hover:bg-white/15 hover:text-white"
                        aria-label="Penjelasan"
                      >
                        <Info className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <span className="hidden font-mono-nums text-[11px] text-[#64748B] sm:inline">
                    {totalMatched} cocok
                  </span>
                </div>

                {showInfo && currentStep.infoText && (
                  <div className="mb-2.5 rounded-xl border border-[#10B981]/25 bg-[#10B981]/10 px-3 py-2 text-[11px] leading-relaxed text-[#A7F3D0]">
                    {currentStep.infoText}
                  </div>
                )}

                <div
                  className={`grid gap-2 ${
                    (currentStep.options?.length ?? 0) === 5
                      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
                      : (currentStep.options?.length ?? 0) === 3
                      ? 'grid-cols-1 sm:grid-cols-3'
                      : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                  {currentStep.options?.map((option) => {
                    const selected = answers[currentStep.id] === option.value;
                    const count = availability[option.value] ?? 1;
                    const disabled = option.value !== 'any' && count === 0;
                    const isSuggested = recommendedValue === option.value && !disabled;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setShowInfo(false);
                          onSelectChoice(currentStep.id, option.value);
                        }}
                        className={`group relative flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all sm:gap-2.5 sm:px-3 sm:py-2.5 ${
                          disabled
                            ? 'cursor-not-allowed border-white/5 bg-white/[0.02] opacity-35'
                            : selected
                            ? 'border-[#FF4D1C] bg-[#FF4D1C]/15 text-white'
                            : 'border-white/10 bg-[#181B22] text-[#F8FAFC] hover:border-white/25 hover:bg-[#1E222B]'
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                            selected
                              ? 'bg-[#FF4D1C] text-white'
                              : 'bg-white/[0.06] text-[#CBD5E1] group-hover:text-white'
                          }`}
                        >
                          <OptionIcon icon={option.icon} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="line-clamp-2 text-[11px] font-bold leading-snug sm:text-xs">
                              {option.label}
                            </span>
                            {isSuggested && (
                              <span className="shrink-0 rounded bg-[#10B981]/20 px-1 py-0.5 font-mono text-[8px] font-bold uppercase text-[#34D399]">
                                Saran
                              </span>
                            )}
                          </div>
                          <div className="truncate text-[10px] text-[#94A3B8]">
                            {disabled
                              ? '0 model cocok'
                              : option.value === 'any'
                              ? option.description
                              : `${count} model`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </section>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Info,
  Sparkles,
  Grid2X2,
  Mountain,
  Route,
  Timer,
  Flame,
  Trophy,
  Heart,
  Layers,
  Footprints,
  Globe2,
  MapPin,
  ShieldCheck,
  Zap,
  Feather,
  Compass,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BUDGET_MAX,
  BUDGET_MIN,
  BUDGET_PRESETS,
  BUDGET_STEP,
  RUNNING_FINDER_STEPS,
} from '@/data/categories/running/config';
import type { FinderAnswers, FinderStepId } from '@/lib/types';
import { formatIdr, formatIdrShort } from '@/lib/format';
import { answersToCatalogQuery } from '@/lib/url-state';

interface FinderDockProps {
  stepIndex: number;
  answers: FinderAnswers;
  totalMatched: number;
  overBudgetFallback: boolean;
  availability: Record<string, number>;
  recommendedValue: string | null;
  onSelectChoice: (stepId: FinderStepId, value: string) => void;
  onBudgetChange: (value: number | null) => void;
  onNext: () => void;
  onBack: () => void;
  onReset: () => void;
  onViewMatches: () => void;
}

function StepOptionIcon({ icon }: { icon: string }) {
  const cls = 'h-4 w-4';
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
    case 'neutral':
      return <Footprints className={cls} />;
    case 'stability':
      return <ShieldCheck className={cls} />;
    case 'plush':
      return <Layers className={cls} />;
    case 'balanced':
      return <Compass className={cls} />;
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
    case 'origin-all':
    default:
      return <Sparkles className={cls} />;
  }
}

export function FinderDock({
  stepIndex,
  answers,
  totalMatched,
  overBudgetFallback,
  availability,
  recommendedValue,
  onSelectChoice,
  onBudgetChange,
  onNext,
  onBack,
  onReset,
  onViewMatches,
}: FinderDockProps) {
  const [showInfo, setShowInfo] = useState(false);

  const isComplete = stepIndex >= RUNNING_FINDER_STEPS.length;
  const currentStep = isComplete ? null : RUNNING_FINDER_STEPS[stepIndex];
  const progressPct = Math.min(100, Math.round((stepIndex / RUNNING_FINDER_STEPS.length) * 100));

  const activeBudget = answers.budgetMax === undefined ? null : answers.budgetMax;
  const sliderValue = activeBudget ?? BUDGET_MAX;

  const getCurrentAnswer = (stepId: FinderStepId): string | undefined => {
    const val = answers[stepId];
    if (val === undefined || val === null) return undefined;
    return String(val);
  };

  return (
    <section
      aria-label="Kuis pencari sepatu lari"
      className="mx-auto w-full max-w-4xl px-3 pb-3 sm:px-6 sm:pb-5"
    >
      <div className="overflow-hidden rounded-[26px] border border-zinc-200/90 bg-white shadow-[0_14px_48px_rgba(15,23,42,0.1)]">
        {/* Progress bar */}
        <div className="h-1 w-full bg-zinc-100">
          <div
            className="h-full bg-[#2563EB] transition-all duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-4 sm:p-5">
          {/* Header controls */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onBack}
                disabled={stepIndex === 0}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-35"
                aria-label="Pertanyaan sebelumnya"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onReset}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-[#0F172A]"
                aria-label="Ulangi kuis"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Ulangi</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {!isComplete && (
                <span className="font-mono-nums text-[11px] font-semibold text-zinc-400">
                  {stepIndex + 1} / {RUNNING_FINDER_STEPS.length}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold font-mono-nums ${
                  overBudgetFallback
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-[#F0F0ED] text-[#0F172A]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    overBudgetFallback ? 'bg-amber-500' : 'bg-[#2563EB]'
                  }`}
                />
                {overBudgetFallback ? 'Opsi terdekat ditampilkan' : `${totalMatched} sepatu`}
              </span>
            </div>
          </div>

          {/* Complete Summary State */}
          {isComplete ? (
            <div className="py-1 text-center sm:text-left">
              <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
                <div>
                  <h1 className="font-display text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
                    Rekomendasimu sudah siap
                  </h1>
                  <p className="mt-1 text-xs text-zinc-500 sm:text-sm">
                    {overBudgetFallback
                      ? 'Budget terlalu ketat untuk kombinasi ini — kami siapkan opsi terdekat yang paling cocok.'
                      : `Kami menyaring ${totalMatched} sepatu lari yang paling sesuai dengan profil dan budgetmu.`}
                  </p>
                </div>

                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                  <button
                    type="button"
                    onClick={onViewMatches}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2563EB]"
                  >
                    <Sparkles className="h-4 w-4 text-[#B8F200]" />
                    Lihat Hasil Rekomendasi
                  </button>
                  <Link
                    href={`/katalog${answersToCatalogQuery(answers)}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-zinc-100"
                  >
                    <Grid2X2 className="h-4 w-4" />
                    Buka di Katalog
                  </Link>
                </div>
              </div>
            </div>
          ) : currentStep?.type === 'budget' ? (
            <div>
              <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <h1 className="font-display text-lg font-bold tracking-tight text-[#0F172A] sm:text-xl">
                    {currentStep.question}
                  </h1>
                  <p className="text-xs text-zinc-500">{currentStep.subtitle}</p>
                </div>
                <div className="font-mono-nums text-lg font-bold text-[#2563EB]">
                  {activeBudget === null ? 'Tanpa Batas' : `≤ ${formatIdr(activeBudget)}`}
                </div>
              </div>

              <div className="rounded-2xl bg-[#F7F7F5] p-3.5 sm:p-4">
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
                  className="budget-slider w-full"
                  aria-label="Batas budget maksimal dalam Rupiah"
                />
                <div className="mt-1.5 flex justify-between font-mono-nums text-[10px] font-medium text-zinc-400">
                  <span>{formatIdrShort(BUDGET_MIN)}</span>
                  <span>Rp 1,5 jt</span>
                  <span>Rp 3 jt</span>
                  <span>{formatIdrShort(BUDGET_MAX)}+</span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {BUDGET_PRESETS.map((preset) => {
                    const selected = activeBudget === preset.value;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => onBudgetChange(preset.value)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          selected
                            ? 'border-[#0F172A] bg-[#0F172A] text-white'
                            : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2563EB] sm:w-auto"
                >
                  Lanjutkan
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            currentStep && (
              <div>
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="font-display text-lg font-bold tracking-tight text-[#0F172A] sm:text-xl">
                        {currentStep.question}
                      </h1>
                      {currentStep.infoText && (
                        <button
                          type="button"
                          onClick={() => setShowInfo((prev) => !prev)}
                          className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-[#0F172A]"
                          aria-label="Penjelasan pertanyaan"
                        >
                          <Info className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-500">{currentStep.subtitle}</p>
                  </div>
                </div>

                {showInfo && currentStep.infoText && (
                  <div className="mb-3 rounded-xl border border-[#2563EB]/20 bg-[#2563EB]/6 px-3.5 py-2 text-xs leading-relaxed text-[#0F172A]">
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
                    const selected = getCurrentAnswer(currentStep.id) === option.value;
                    const count = availability[option.value] ?? 1;
                    const disabled = option.value !== 'any' && count === 0;
                    const isRecommended = recommendedValue === option.value && !disabled;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={disabled}
                        onClick={() => onSelectChoice(currentStep.id, option.value)}
                        className={`group relative flex flex-col items-start rounded-2xl border p-3 text-left transition-all ${
                          disabled
                            ? 'cursor-not-allowed border-zinc-100 bg-zinc-50 opacity-45'
                            : selected
                            ? 'border-[#2563EB] bg-[#2563EB]/6 shadow-[0_0_0_1px_#2563EB]'
                            : 'border-zinc-200 bg-[#F7F7F5]/75 hover:border-zinc-300 hover:bg-white'
                        }`}
                      >
                        {isRecommended && (
                          <span className="absolute right-2 top-2 rounded-full bg-[#B8F200] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-[#0F172A]">
                            Saran
                          </span>
                        )}

                        <div
                          className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                            selected
                              ? 'bg-[#2563EB] text-white'
                              : 'bg-white text-zinc-700 shadow-xs group-hover:text-[#2563EB]'
                          }`}
                        >
                          <StepOptionIcon icon={option.icon} />
                        </div>

                        <div className="mt-2 text-xs font-bold leading-snug text-[#0F172A] sm:text-[13px]">
                          {option.label}
                        </div>
                        <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-zinc-500">
                          {disabled ? 'Tidak ada kombinasi cocok' : option.description}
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

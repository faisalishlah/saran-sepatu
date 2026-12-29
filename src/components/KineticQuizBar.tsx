'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  Share2,
  Check,
  Repeat2,
  Shield,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  MessageCircle,
  X,
} from 'lucide-react';
import {
  BUDGET_MAX,
  BUDGET_MIN,
  BUDGET_PRESETS,
  BUDGET_STEP,
  CORE_STEPS_COUNT,
  QUICK_PRESETS,
  RUNNING_FINDER_STEPS,
  type QuickPreset,
} from '@/data/categories/running/config';
import type { FinderAnswers, FinderStepId, MatchResult } from '@/lib/types';
import { formatIdrShort } from '@/lib/format';
import { answersToCatalogQuery } from '@/lib/url-state';
import { getShopeeLink } from '@/lib/affiliate';
import {
  buildWhatsAppShareUrl,
  copyFinderResultLink,
} from '@/lib/share-card';
import { trackEvent } from '@/lib/analytics';
import { useCompare } from '@/context/CompareContext';
import { ShoeVisual } from './ShoeVisual';

interface KineticQuizBarProps {
  stepIndex: number;
  answers: FinderAnswers;
  hasAnyAnswer: boolean;
  activeResult: MatchResult | null;
  topResults: MatchResult[];
  totalMatched: number;
  overBudgetFallback: boolean;
  availability: Record<string, number>;
  recommendedValue: string | null;
  mobileCollapsed: boolean;
  onToggleMobileCollapse: () => void;
  onJumpToStep: (idx: number) => void;
  onSelectChoice: (stepId: FinderStepId, value: string) => void;
  onBudgetChange: (value: number | null) => void;
  onRemoveExtraFilter?: (filter: 'darkColorOnly' | 'standingGymOnly') => void;
  onApplyPreset: (preset: QuickPreset) => void;
  onFinishEarly: () => void;
  onNext: () => void;
  onBack: () => void;
  onReset: () => void;
}

const SHORT_LABELS: Record<FinderStepId, string> = {
  budgetMax: 'Budget',
  use: 'Tujuan',
  terrain: 'Medan',
  runnerWeight: 'Postur',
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
    case 'heavy':
      return <Shield className={cls} />;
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

function getHorizontalMaskStyle(
  canLeft: boolean,
  canRight: boolean
): React.CSSProperties | undefined {
  if (!canLeft && !canRight) return undefined;
  const grad =
    canLeft && canRight
      ? 'linear-gradient(to right, transparent 0px, black 22px, black calc(100% - 22px), transparent 100%)'
      : canLeft
      ? 'linear-gradient(to right, transparent 0px, black 22px, black 100%)'
      : 'linear-gradient(to right, black 0px, black calc(100% - 22px), transparent 100%)';
  return { maskImage: grad, WebkitMaskImage: grad };
}

export function KineticQuizBar({
  stepIndex,
  answers,
  hasAnyAnswer,
  activeResult,
  topResults,
  totalMatched,
  overBudgetFallback,
  availability,
  recommendedValue,
  mobileCollapsed,
  onToggleMobileCollapse,
  onJumpToStep,
  onSelectChoice,
  onBudgetChange,
  onRemoveExtraFilter,
  onApplyPreset,
  onFinishEarly,
  onNext,
  onBack,
  onReset,
}: KineticQuizBarProps) {
  const router = useRouter();
  const { setCompareList } = useCompare();
  const [showInfo, setShowInfo] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const presetScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollPresetsLeft, setCanScrollPresetsLeft] = useState(false);
  const [canScrollPresetsRight, setCanScrollPresetsRight] = useState(false);
  const budgetScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollBudgetLeft, setCanScrollBudgetLeft] = useState(false);
  const [canScrollBudgetRight, setCanScrollBudgetRight] = useState(false);
  const utilityScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollUtilityLeft, setCanScrollUtilityLeft] = useState(false);
  const [canScrollUtilityRight, setCanScrollUtilityRight] = useState(false);

  const isComplete = stepIndex >= RUNNING_FINDER_STEPS.length;
  const currentStep = isComplete ? null : RUNNING_FINDER_STEPS[stepIndex];
  const activeBudget = answers.budgetMax === undefined ? null : answers.budgetMax;
  const sliderValue = activeBudget ?? BUDGET_MAX;
  const budgetFillPct = Math.max(
    0,
    Math.min(100, ((sliderValue - BUDGET_MIN) / (BUDGET_MAX - BUDGET_MIN)) * 100)
  );
  const mobileStepTotal = stepIndex < CORE_STEPS_COUNT ? CORE_STEPS_COUNT : RUNNING_FINDER_STEPS.length;
  const progressPct = isComplete ? 100 : Math.min(100, Math.round(((stepIndex + 1) / mobileStepTotal) * 100));

  const extraFilters: Array<{ key: 'darkColorOnly' | 'standingGymOnly'; label: string }> = [];
  if (answers.standingGymOnly) {
    extraFilters.push({ key: 'standingGymOnly', label: 'Berdiri Lama / Gym' });
  }
  if (answers.darkColorOnly) {
    extraFilters.push({ key: 'darkColorOnly', label: 'Warna Gelap / Hitam' });
  }
  const showPresets = stepIndex === 0 && !hasAnyAnswer;

  const updateScrollState = useCallback(
    (
      el: HTMLDivElement | null,
      setLeft: (v: boolean) => void,
      setRight: (v: boolean) => void
    ) => {
      if (!el) {
        setLeft(false);
        setRight(false);
        return;
      }
      setLeft(el.scrollLeft > 4);
      setRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    },
    []
  );

  const updatePresetScrollState = useCallback(() => {
    updateScrollState(presetScrollRef.current, setCanScrollPresetsLeft, setCanScrollPresetsRight);
  }, [updateScrollState]);

  const updateBudgetScrollState = useCallback(() => {
    updateScrollState(budgetScrollRef.current, setCanScrollBudgetLeft, setCanScrollBudgetRight);
  }, [updateScrollState]);

  const updateUtilityScrollState = useCallback(() => {
    updateScrollState(utilityScrollRef.current, setCanScrollUtilityLeft, setCanScrollUtilityRight);
  }, [updateScrollState]);

  useEffect(() => {
    if (!showPresets) return;
    const el = presetScrollRef.current;
    if (!el) return;
    updatePresetScrollState();
    const ro = new ResizeObserver(updatePresetScrollState);
    ro.observe(el);
    return () => ro.disconnect();
  }, [showPresets, mobileCollapsed, updatePresetScrollState]);

  useEffect(() => {
    if (currentStep?.type !== 'budget') return;
    const el = budgetScrollRef.current;
    if (!el) return;
    updateBudgetScrollState();
    const ro = new ResizeObserver(updateBudgetScrollState);
    ro.observe(el);
    return () => ro.disconnect();
  }, [currentStep?.type, mobileCollapsed, updateBudgetScrollState]);

  useEffect(() => {
    if (!isComplete) return;
    const el = utilityScrollRef.current;
    if (!el) return;
    updateUtilityScrollState();
    const ro = new ResizeObserver(updateUtilityScrollState);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isComplete, mobileCollapsed, updateUtilityScrollState]);

  const scrollPresetsBy = (delta: number) => {
    presetScrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const isStepAnswered = (stepId: FinderStepId) => {
    if (stepId === 'budgetMax') return answers.budgetMax !== undefined;
    return answers[stepId] !== undefined;
  };

  const handleCompareTop3 = () => {
    const slugs = topResults.slice(0, 3).map((r) => r.shoe.slug);
    setCompareList(slugs);
    trackEvent('compare_open', { count: slugs.length, source: 'kinetic_bar_top3' });
    router.push(`/bandingkan/?ids=${slugs.join(',')}`);
  };

  const handleCopyShareLink = async () => {
    const ok = await copyFinderResultLink(answers);
    if (ok) {
      setCopiedLink(true);
      trackEvent('share_link', { source: 'kinetic_complete' });
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const catalogHref = `/katalog${answersToCatalogQuery(answers)}`;
  const rotationHref = activeBudget && activeBudget > 0
    ? `/rotasi/?budget=${Math.min(6_000_000, Math.max(700_000, activeBudget * 2))}`
    : '/rotasi';

  return (
    <section
      aria-label="Kontrol pencari sepatu lari"
      className="mx-auto w-full max-w-5xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-4"
    >
      {/* Mobile Collapsed Compact Pill Dock */}
      {mobileCollapsed && (
        <div className="apple-dark-glass flex items-center justify-between gap-2 rounded-full p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.22)] ring-1 ring-white/[0.1] sm:hidden">
          <button
            type="button"
            onClick={onToggleMobileCollapse}
            className={`flex min-w-0 flex-1 items-center gap-2 text-left ${
              hasAnyAnswer && activeResult ? '' : 'pl-2.5'
            }`}
          >
            {hasAnyAnswer && activeResult ? (
              <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded-full bg-white px-1.5">
                <ShoeVisual shoe={activeResult.shoe} showShadow={false} className="h-5 w-full" />
              </div>
            ) : (
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  overBudgetFallback ? 'bg-amber-400' : 'bg-[#059669]'
                }`}
              />
            )}
            <span className="truncate text-xs font-semibold text-white">
              {hasAnyAnswer && activeResult
                ? `#1 ${activeResult.shoe.name}`
                : `${totalMatched} Sepatu`}
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleMobileCollapse}
              className="relative inline-flex h-9 items-center gap-1 rounded-full bg-[#FF4D1C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
            >
              <span>Filter</span>
              {extraFilters.length > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white/25 px-1 font-mono-nums text-[9.5px] font-bold text-white">
                  {extraFilters.length}
                </span>
              )}
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div
        className={`apple-dark-glass relative overflow-hidden rounded-[24px] p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.22)] ring-1 ring-white/[0.1] sm:rounded-[28px] sm:p-4 ${
          mobileCollapsed ? 'hidden sm:block' : 'block'
        }`}
      >
        {/* Whisper-thin desktop top progress hairline */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 hidden h-[2px] bg-white/[0.06] sm:block"
          aria-hidden="true"
        >
          <div
            className="h-full bg-[#FF4D1C] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Mobile Step Header */}
        <div className="mb-2.5 sm:hidden">
          <div className="flex items-center justify-between gap-2 pb-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="font-mono-nums text-[11px] font-bold text-[#FF4D1C]">
                {isComplete
                  ? 'Hasil'
                  : `${String(stepIndex + 1).padStart(2, '0')}/${String(mobileStepTotal).padStart(2, '0')}`}
              </span>
              {isComplete ? (
                <>
                  <span className="text-white/25">·</span>
                  <span className="truncate text-xs font-semibold text-white">
                    {overBudgetFallback ? 'Terdekat' : `${totalMatched} cocok`}
                  </span>
                </>
              ) : (
                currentStep && (
                  <>
                    <span className="text-white/25">·</span>
                    <span className="truncate text-xs font-semibold text-white">
                      {SHORT_LABELS[currentStep.id]}
                    </span>
                  </>
                )
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {stepIndex >= 2 && !isComplete && (
                <button
                  type="button"
                  onClick={onFinishEarly}
                  className="inline-flex h-9 items-center gap-1 rounded-full bg-white/[0.12] px-3 text-[11px] font-semibold text-white"
                >
                  <span>Hasil</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowInfo(false);
                  onBack();
                }}
                disabled={stepIndex === 0}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] text-white/80 disabled:cursor-not-allowed disabled:opacity-30"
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
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] text-white/80"
                aria-label="Ulangi dari awal"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleMobileCollapse}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.14] text-white"
                aria-label="Sembunyikan filter"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="h-[2.5px] w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#FF4D1C] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Desktop Interactive Step Breadcrumb Strip */}
        <div className="mb-2.5 hidden items-center justify-between gap-2 border-b border-white/[0.08] pb-2 sm:flex">
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto pr-2 no-scrollbar">
            {RUNNING_FINDER_STEPS.map((step, idx) => {
              const active = idx === stepIndex;
              const answered = isStepAnswered(step.id);
              const showCoreDivider = idx === CORE_STEPS_COUNT;
              return (
                <React.Fragment key={step.id}>
                  {showCoreDivider && (
                    <span
                      className="mx-1 hidden h-3.5 w-px shrink-0 bg-white/15 sm:inline-block"
                      aria-hidden="true"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowInfo(false);
                      onJumpToStep(idx);
                    }}
                    title={SHORT_LABELS[step.id]}
                    aria-label={`Langkah ${idx + 1}: ${SHORT_LABELS[step.id]}`}
                    aria-current={active ? 'step' : undefined}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-[#FF4D1C] font-semibold text-white'
                        : answered
                        ? 'bg-white/[0.09] text-white hover:bg-white/[0.14]'
                        : idx >= CORE_STEPS_COUNT
                        ? 'text-white/40 hover:bg-white/[0.06] hover:text-white/80'
                        : 'text-white/60 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <span className="font-mono text-[9.5px] opacity-80">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="hidden lg:inline">{SHORT_LABELS[step.id]}</span>
                    {answered && !active && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {stepIndex >= 2 && !isComplete && (
              <button
                type="button"
                onClick={onFinishEarly}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-white/[0.12] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-white/[0.2]"
              >
                <span>Hasil</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowInfo(false);
                onBack();
              }}
              disabled={stepIndex === 0}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.08] text-white/80 transition-colors hover:bg-white/[0.16] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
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
              className="inline-flex h-7 items-center gap-1 rounded-full bg-white/[0.08] px-2.5 text-[11px] font-medium text-white/80 transition-colors hover:bg-white/[0.16] hover:text-white"
              aria-label="Ulangi dari awal"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>

        {/* Active Non-Step Filter Chips (darkColorOnly / standingGymOnly) */}
        {extraFilters.length > 0 && (
          <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-medium text-white/50">Filter aktif:</span>
            {extraFilters.map((filter) => (
              <span
                key={filter.key}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-[#FF4D1C]/20 pl-2.5 pr-1 text-[11px] font-semibold text-[#FFD7CC] ring-1 ring-[#FF4D1C]/45 sm:h-6"
              >
                <span>{filter.label}</span>
                {onRemoveExtraFilter ? (
                  <button
                    type="button"
                    onClick={() => onRemoveExtraFilter(filter.key)}
                    aria-label={`Hapus filter ${filter.label}`}
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-[#FF4D1C] hover:text-white sm:h-4 sm:w-4"
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
              </span>
            ))}
          </div>
        )}

        {/* One-Click Quick Presets Strip with Horizontal Scroll Affordances */}
        {showPresets && (
          <div className="relative mb-2.5">
            <div
              ref={presetScrollRef}
              onScroll={updatePresetScrollState}
              style={getHorizontalMaskStyle(canScrollPresetsLeft, canScrollPresetsRight)}
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar"
            >
              {QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-white/[0.07] px-3 text-[11px] font-medium text-white/90 transition-colors hover:bg-[#FF4D1C] hover:text-white sm:h-auto sm:py-1"
                >
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>

            {canScrollPresetsLeft && (
              <button
                type="button"
                onClick={() => scrollPresetsBy(-220)}
                aria-label="Geser preset ke kiri"
                className="absolute left-0 top-1/2 hidden h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[#2A2A2D]/90 text-white shadow-sm ring-1 ring-white/15 backdrop-blur-md transition-colors hover:bg-[#3A3A3D] sm:inline-flex"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            )}

            {canScrollPresetsRight && (
              <button
                type="button"
                onClick={() => scrollPresetsBy(220)}
                aria-label="Geser preset ke kanan"
                className="absolute right-0 top-1/2 hidden h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-[#2A2A2D]/90 text-white shadow-sm ring-1 ring-white/15 backdrop-blur-md transition-colors hover:bg-[#3A3A3D] sm:inline-flex"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        <div key={isComplete ? 'done' : currentStep?.id} className="animate-step-in">
          {/* Completed Summary Console */}
          {isComplete ? (
            activeResult ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col justify-between gap-2.5 md:flex-row md:items-center">
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-1.5 font-display text-base font-bold tracking-tight text-white sm:text-lg">
                      <span className="shrink-0 font-mono-nums text-xs font-bold text-[#FF4D1C]">
                        #1
                      </span>
                      <span className="min-w-0 truncate">
                        {activeResult.shoe.brand} {activeResult.shoe.name}
                      </span>
                      <span className="shrink-0 font-mono-nums text-xs font-semibold text-[#FF4D1C]">
                        {activeResult.score}%
                      </span>
                      {overBudgetFallback && (
                        <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-amber-300">
                          Terdekat
                        </span>
                      )}
                      {activeResult.promoInBudget && (
                        <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-amber-300">
                          Promo
                        </span>
                      )}
                    </div>
                    {activeResult.reasons[0] && (
                      <p className="mt-0.5 truncate text-xs text-white/60">
                        {activeResult.reasons[0]}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center">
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
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-4 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#E53E10] sm:h-8 sm:w-auto"
                    >
                      Cek di Shopee
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                {/* Secondary Utility Row */}
                <div className="relative border-t border-white/[0.08] pt-2.5">
                  <div
                    ref={utilityScrollRef}
                    onScroll={updateUtilityScrollState}
                    style={getHorizontalMaskStyle(canScrollUtilityLeft, canScrollUtilityRight)}
                    className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap"
                  >
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white/[0.08] px-3 text-[11px] font-medium text-white/90 transition-colors hover:bg-white/[0.15]"
                    >
                      {copiedLink ? <Check className="h-3 w-3 text-[#34D399]" /> : <Share2 className="h-3 w-3" />}
                      {copiedLink ? 'Tersalin' : 'Salin'}
                    </button>
                    <a
                      href={buildWhatsAppShareUrl(topResults, answers)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackEvent('share_whatsapp', { source: 'kinetic_complete' })}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white/[0.08] px-3 text-[11px] font-medium text-white/90 transition-colors hover:bg-white/[0.15]"
                    >
                      <MessageCircle className="h-3 w-3 text-[#34D399]" />
                      WA
                    </a>
                    <button
                      type="button"
                      onClick={handleCompareTop3}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white/[0.08] px-3 text-[11px] font-medium text-white/80 transition-colors hover:bg-white/[0.15] hover:text-white"
                    >
                      <Scale className="h-3 w-3" />
                      Bandingkan
                    </button>
                    <Link
                      href={rotationHref}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white/[0.08] px-3 text-[11px] font-medium text-white/80 transition-colors hover:bg-white/[0.15] hover:text-white"
                    >
                      <Repeat2 className="h-3 w-3" />
                      Rotasi
                    </Link>
                    <Link
                      href={catalogHref}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white/[0.08] px-3 text-[11px] font-medium text-white/80 transition-colors hover:bg-white/[0.15] hover:text-white"
                    >
                      <Grid2X2 className="h-3 w-3" />
                      Katalog
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-white/75">
                  Belum ada sepatu yang cocok dengan kombinasi filter ini.
                </p>
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#FF4D1C] px-4 text-xs font-semibold text-white hover:bg-[#E53E10]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Filter
                </button>
              </div>
            )
          ) : currentStep?.type === 'budget' ? (
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="font-display text-sm font-bold tracking-tight text-white sm:text-base">
                  {currentStep.question}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono-nums text-[10.5px] font-semibold ${
                      overBudgetFallback
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-white/[0.1] text-white/80'
                    }`}
                  >
                    {overBudgetFallback ? 'Terdekat' : `${totalMatched}`}
                  </span>
                  <div className="font-mono-nums text-sm font-bold text-[#FF4D1C] sm:text-base">
                    {activeBudget === null ? 'Bebas' : `≤ ~${formatIdrShort(activeBudget)}`}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="min-w-0 flex-1">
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
                    style={{
                      background: `linear-gradient(to right, #FF4D1C 0%, #FF4D1C ${budgetFillPct}%, rgba(255,255,255,0.18) ${budgetFillPct}%, rgba(255,255,255,0.18) 100%)`,
                    }}
                    className="budget-slider-dark w-full"
                    aria-label="Batas kisaran budget maksimal dalam Rupiah"
                  />
                  <div className="relative mt-2.5 min-w-0">
                    <div
                      ref={budgetScrollRef}
                      onScroll={updateBudgetScrollState}
                      style={getHorizontalMaskStyle(canScrollBudgetLeft, canScrollBudgetRight)}
                      className="flex flex-nowrap gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap"
                    >
                      {BUDGET_PRESETS.map((preset) => {
                        const selected = activeBudget === preset.value;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => onBudgetChange(preset.value)}
                            className={`h-8 shrink-0 rounded-full px-2.5 text-[11px] font-semibold transition-colors sm:h-auto sm:py-1 lg:px-3 ${
                              selected
                                ? 'bg-[#FF4D1C] text-white'
                                : 'bg-white/[0.08] text-white/80 hover:bg-white/[0.16] hover:text-white'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10] sm:min-h-0 sm:text-sm"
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
                    <span className="font-display text-sm font-bold tracking-tight text-white sm:text-base">
                      {currentStep.question}
                    </span>
                    {stepIndex >= CORE_STEPS_COUNT && (
                      <span className="hidden rounded-full bg-white/[0.1] px-2 py-0.5 text-[9.5px] font-medium text-white/60 sm:inline">
                        Opsional
                      </span>
                    )}
                    {currentStep.infoText && (
                      <button
                        type="button"
                        onClick={() => setShowInfo((p) => !p)}
                        aria-expanded={showInfo}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.08] text-white/60 transition-colors hover:bg-white/[0.16] hover:text-white sm:h-5 sm:w-5"
                        aria-label="Penjelasan"
                      >
                        <Info className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                      </button>
                    )}
                  </div>
                  <span className="hidden font-mono-nums text-[11px] text-white/45 sm:inline">
                    {totalMatched}
                  </span>
                </div>

                {showInfo && currentStep.infoText && (
                  <div className="mb-2.5 rounded-2xl bg-white/[0.08] px-3.5 py-2 text-[11px] leading-relaxed text-white/80">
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
                  {currentStep.options?.map((option, optIdx) => {
                    const selected = answers[currentStep.id] === option.value;
                    const count = availability[option.value] ?? 1;
                    const disabled = option.value !== 'any' && count === 0;
                    const isSuggested = recommendedValue === option.value && !disabled;
                    const spanFullLastMobile =
                      currentStep.options?.length === 5 && optIdx === 4
                        ? 'col-span-2 sm:col-span-1'
                        : '';

                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setShowInfo(false);
                          onSelectChoice(currentStep.id, option.value);
                        }}
                        className={`group relative flex min-h-[44px] items-center gap-2 rounded-2xl px-3 py-2 text-left transition-all sm:gap-2.5 sm:py-2.5 ${spanFullLastMobile} ${
                          disabled
                            ? 'cursor-not-allowed bg-white/[0.03] opacity-30'
                            : selected
                            ? 'bg-[#FF4D1C]/20 text-white ring-1 ring-[#FF4D1C]'
                            : 'bg-white/[0.07] text-white hover:bg-white/[0.13]'
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
                            selected
                              ? 'bg-[#FF4D1C] text-white'
                              : 'bg-white/[0.08] text-white/80 group-hover:text-white'
                          }`}
                        >
                          <OptionIcon icon={option.icon} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="line-clamp-2 text-[11px] font-semibold leading-snug sm:text-xs">
                              {option.label}
                            </span>
                            {isSuggested && (
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34D399]" title="Direkomendasikan" />
                            )}
                          </div>
                          <div className="truncate font-mono-nums text-[10px] text-white/50">
                            {disabled
                              ? '0'
                              : option.value === 'any'
                              ? 'Semua'
                              : `${count}`}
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

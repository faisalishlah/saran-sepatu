'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  ExternalLink,
  Scale,
  Grid2X2,
  Mountain,
  Footprints,
  Heart,
  Trophy,
  Compass,
  Shield,
  Share2,
  Check,
  Repeat2,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import {
  BUDGET_MAX,
  BUDGET_MIN,
  BUDGET_PRESETS,
  BUDGET_STEP,
  RUNNING_FINDER_STEPS,
  getSelectedActivity,
} from '@/data/categories/running/config';
import type { FinderAnswers, FinderStepId, MatchResult } from '@/lib/types';
import { formatIdrShort } from '@/lib/format';
import { answersToCatalogQuery } from '@/lib/url-state';
import { getShopeeLink } from '@/lib/affiliate';
import { buildWhatsAppShareUrl, copyFinderResultLink } from '@/lib/share-card';
import { trackEvent } from '@/lib/analytics';
import { useCompare } from '@/context/CompareContext';
import { ShoeVisual } from './ShoeVisual';

type RemovableFilterKey =
  | 'darkColorOnly'
  | 'standingGymOnly'
  | 'nonCarbonOnly'
  | 'brandOrigin'
  | 'brands';

interface KineticQuizBarProps {
  stepIndex: number;
  answers: FinderAnswers;
  allBrands: string[];
  hasAnyAnswer: boolean;
  activeResult: MatchResult | null;
  topResults: MatchResult[];
  totalMatched: number;
  overBudgetFallback: boolean;
  activityAvailability: Record<string, number>;
  mobileCollapsed: boolean;
  onToggleMobileCollapse: () => void;
  onJumpToStep: (idx: number) => void;
  onSelectActivity: (activity: string) => void;
  onUpdateAnswers: (updater: (prev: FinderAnswers) => FinderAnswers) => void;
  onBudgetChange: (value: number | null) => void;
  onRemoveExtraFilter?: (filter: RemovableFilterKey) => void;
  onFinishEarly: () => void;
  onNext: () => void;
  onBack: () => void;
  onReset: () => void;
}

const SHORT_LABELS: Partial<Record<FinderStepId, string>> = {
  budgetMax: 'Budget',
  activity: 'Aktivitas',
  preferences: 'Preferensi',
};

function OptionIcon({ icon }: { icon: string }) {
  const cls = 'h-3.5 w-3.5 shrink-0';
  switch (icon) {
    case 'trail':
      return <Mountain className={cls} />;
    case 'daily':
      return <Footprints className={cls} />;
    case 'recovery':
      return <Heart className={cls} />;
    case 'race':
      return <Trophy className={cls} />;
    case 'allrounder':
      return <Compass className={cls} />;
    case 'heavy':
      return <Shield className={cls} />;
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
  allBrands,
  hasAnyAnswer,
  activeResult,
  topResults,
  totalMatched,
  overBudgetFallback,
  activityAvailability,
  mobileCollapsed,
  onToggleMobileCollapse,
  onJumpToStep,
  onSelectActivity,
  onUpdateAnswers,
  onBudgetChange,
  onRemoveExtraFilter,
  onFinishEarly,
  onNext,
  onBack,
  onReset,
}: KineticQuizBarProps) {
  const router = useRouter();
  const { setCompareList } = useCompare();
  const [copiedLink, setCopiedLink] = useState(false);
  const [brandPickerOpen, setBrandPickerOpen] = useState(false);

  const budgetScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollBudgetLeft, setCanScrollBudgetLeft] = useState(false);
  const [canScrollBudgetRight, setCanScrollBudgetRight] = useState(false);
  const utilityScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollUtilityLeft, setCanScrollUtilityLeft] = useState(false);
  const [canScrollUtilityRight, setCanScrollUtilityRight] = useState(false);

  const totalSteps = RUNNING_FINDER_STEPS.length;
  const isComplete = stepIndex >= totalSteps;
  const currentStep = isComplete ? null : RUNNING_FINDER_STEPS[stepIndex];
  const activeBudget = answers.budgetMax === undefined ? null : answers.budgetMax;
  const sliderValue = activeBudget ?? BUDGET_MAX;
  const budgetFillPct = Math.max(
    0,
    Math.min(100, ((sliderValue - BUDGET_MIN) / (BUDGET_MAX - BUDGET_MIN)) * 100)
  );
  const progressPct = isComplete
    ? 100
    : Math.min(100, Math.round(((stepIndex + 1) / totalSteps) * 100));

  const selectedActivity = getSelectedActivity(answers);
  const selectedBrands = answers.brands ?? [];

  const activePreferencesCount =
    (answers.brandOrigin === 'local' ? 1 : 0) +
    (selectedBrands.length > 0 ? 1 : 0) +
    (answers.cushioning === 'plush' ? 1 : 0) +
    (answers.footWidth === 'wide' ? 1 : 0) +
    (answers.archSupport === 'stability' ? 1 : 0) +
    (answers.runnerWeight === 'heavy' ? 1 : 0) +
    (answers.darkColorOnly ? 1 : 0) +
    (answers.nonCarbonOnly ? 1 : 0) +
    (answers.plate === 'carbon' ? 1 : 0);

  const badgeFilterCount =
    (answers.standingGymOnly ? 1 : 0) + activePreferencesCount;

  const extraFilters: Array<{ key: RemovableFilterKey; label: string }> = [];
  if (selectedBrands.length > 0) {
    extraFilters.push({
      key: 'brands',
      label:
        selectedBrands.length <= 2
          ? selectedBrands.join(', ')
          : `${selectedBrands.length} Brand`,
    });
  } else if (answers.brandOrigin === 'local') {
    extraFilters.push({ key: 'brandOrigin', label: 'Brand Lokal' });
  }
  if (answers.standingGymOnly) {
    extraFilters.push({ key: 'standingGymOnly', label: 'Kerja / Sekolah / Gym' });
  }
  if (answers.darkColorOnly) {
    extraFilters.push({ key: 'darkColorOnly', label: 'Warna Gelap' });
  }
  if (answers.nonCarbonOnly) {
    extraFilters.push({ key: 'nonCarbonOnly', label: 'Non-Karbon' });
  }

  // Collapse inline brand tray when leaving Step 3
  useEffect(() => {
    if (currentStep?.type !== 'preferences') {
      setBrandPickerOpen(false);
    }
  }, [currentStep?.type]);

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

  const updateBudgetScrollState = useCallback(() => {
    updateScrollState(budgetScrollRef.current, setCanScrollBudgetLeft, setCanScrollBudgetRight);
  }, [updateScrollState]);

  const updateUtilityScrollState = useCallback(() => {
    updateScrollState(utilityScrollRef.current, setCanScrollUtilityLeft, setCanScrollUtilityRight);
  }, [updateScrollState]);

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

  const isStepAnswered = (stepId: FinderStepId) => {
    if (stepId === 'budgetMax') return answers.budgetMax !== undefined;
    if (stepId === 'activity') return selectedActivity !== null;
    if (stepId === 'preferences') return activePreferencesCount > 0;
    return false;
  };

  const handleToggleBrand = (brand: string) => {
    onUpdateAnswers((prev) => {
      const current = prev.brands ?? [];
      const exists = current.includes(brand);
      const nextBrands = exists ? current.filter((b) => b !== brand) : [...current, brand];
      const next: FinderAnswers = { ...prev };
      if (nextBrands.length > 0) {
        next.brands = nextBrands;
        delete next.brandOrigin;
      } else {
        delete next.brands;
      }
      return next;
    });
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
  const rotationHref =
    activeBudget && activeBudget > 0
      ? `/rotasi/?budget=${Math.min(6_000_000, Math.max(700_000, activeBudget * 2))}`
      : '/rotasi';

  const preferenceChips: Array<{
    id: string;
    label: string;
    active: boolean;
    onToggle: () => void;
  }> = [
    {
      id: 'local',
      label: 'Brand Lokal',
      active: answers.brandOrigin === 'local',
      onToggle: () =>
        onUpdateAnswers((prev) => {
          const next = { ...prev };
          if (prev.brandOrigin === 'local') {
            delete next.brandOrigin;
          } else {
            next.brandOrigin = 'local';
            delete next.brands;
          }
          return next;
        }),
    },
    {
      id: 'plush',
      label: 'Sol Tebal / Empuk',
      active: answers.cushioning === 'plush',
      onToggle: () =>
        onUpdateAnswers((prev) => {
          const next = { ...prev };
          if (prev.cushioning === 'plush') delete next.cushioning;
          else next.cushioning = 'plush';
          return next;
        }),
    },
    {
      id: 'wide',
      label: 'Kaki Lebar',
      active: answers.footWidth === 'wide',
      onToggle: () =>
        onUpdateAnswers((prev) => {
          const next = { ...prev };
          if (prev.footWidth === 'wide') delete next.footWidth;
          else next.footWidth = 'wide';
          return next;
        }),
    },
    {
      id: 'stability',
      label: 'Flat Foot / Stabil',
      active: answers.archSupport === 'stability',
      onToggle: () =>
        onUpdateAnswers((prev) => {
          const next = { ...prev };
          if (prev.archSupport === 'stability') delete next.archSupport;
          else next.archSupport = 'stability';
          return next;
        }),
    },
    {
      id: 'heavy',
      label: 'BB > 80 kg',
      active: answers.runnerWeight === 'heavy',
      onToggle: () =>
        onUpdateAnswers((prev) => {
          const next = { ...prev };
          if (prev.runnerWeight === 'heavy') delete next.runnerWeight;
          else next.runnerWeight = 'heavy';
          return next;
        }),
    },
    {
      id: 'dark',
      label: 'Warna Gelap',
      active: Boolean(answers.darkColorOnly),
      onToggle: () =>
        onUpdateAnswers((prev) => {
          const next = { ...prev };
          if (prev.darkColorOnly) delete next.darkColorOnly;
          else next.darkColorOnly = true;
          return next;
        }),
    },
    {
      id: 'noncarbon',
      label: 'Non-Karbon',
      active: Boolean(answers.nonCarbonOnly),
      onToggle: () =>
        onUpdateAnswers((prev) => {
          const next = { ...prev };
          if (prev.nonCarbonOnly) {
            delete next.nonCarbonOnly;
          } else {
            next.nonCarbonOnly = true;
            if (next.plate === 'carbon') delete next.plate;
          }
          return next;
        }),
    },
    {
      id: 'carbon',
      label: 'Plat Karbon',
      active: answers.plate === 'carbon',
      onToggle: () =>
        onUpdateAnswers((prev) => {
          const next = { ...prev };
          if (prev.plate === 'carbon') {
            delete next.plate;
          } else {
            next.plate = 'carbon';
            delete next.nonCarbonOnly;
          }
          return next;
        }),
    },
  ];

  return (
    <section
      aria-label="Kontrol pencari sepatu lari"
      className="pointer-events-none mx-auto w-full max-w-4xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-4"
    >
      {/* Collapsed Compact Floating Pill Dock (Mobile & Desktop) */}
      {mobileCollapsed && (
        <div className="apple-dark-glass pointer-events-auto mx-auto flex items-center justify-between gap-2 rounded-full p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.22)] ring-1 ring-white/[0.1] sm:max-w-md">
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
              {badgeFilterCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white/25 px-1 font-mono-nums text-[9.5px] font-bold text-white">
                  {badgeFilterCount}
                </span>
              )}
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div
        className={`apple-dark-glass pointer-events-auto relative overflow-hidden rounded-[24px] p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.22)] ring-1 ring-white/[0.1] sm:rounded-[28px] sm:p-4 ${
          mobileCollapsed ? 'hidden' : 'block'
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
                  : `${String(stepIndex + 1).padStart(2, '0')}/${String(totalSteps).padStart(2, '0')}`}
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
                      {SHORT_LABELS[currentStep.id] ?? currentStep.question}
                    </span>
                  </>
                )
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {stepIndex === 1 && (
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
                onClick={onBack}
                disabled={stepIndex === 0}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] text-white/80 disabled:cursor-not-allowed disabled:opacity-30"
                aria-label="Langkah sebelumnya"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onReset}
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

        {/* Desktop Interactive 3-Step Breadcrumb Strip */}
        <div className="mb-2.5 hidden items-center justify-between gap-2 border-b border-white/[0.08] pb-2 sm:flex">
          <div className="flex min-w-0 items-center gap-1.5">
            {RUNNING_FINDER_STEPS.map((step, idx) => {
              const active = idx === stepIndex;
              const answered = isStepAnswered(step.id);
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onJumpToStep(idx)}
                  aria-label={`Langkah ${idx + 1}: ${SHORT_LABELS[step.id] ?? step.question}`}
                  aria-current={active ? 'step' : undefined}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-[#FF4D1C] font-semibold text-white'
                      : answered
                      ? 'bg-white/[0.1] text-white hover:bg-white/[0.16]'
                      : 'text-white/60 hover:bg-white/[0.07] hover:text-white'
                  }`}
                >
                  <span className="font-mono text-[9.5px] opacity-80">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{SHORT_LABELS[step.id] ?? step.question}</span>
                  {answered && !active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {stepIndex === 1 && (
              <button
                type="button"
                onClick={onFinishEarly}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-white/[0.12] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-white/[0.2]"
              >
                <span>Lihat Hasil</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={onBack}
              disabled={stepIndex === 0}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.08] text-white/80 transition-colors hover:bg-white/[0.16] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Langkah sebelumnya"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-white/[0.08] px-2.5 text-[11px] font-medium text-white/80 transition-colors hover:bg-white/[0.16] hover:text-white"
              aria-label="Ulangi dari awal"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={onToggleMobileCollapse}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-white/[0.12] px-2.5 text-[11px] font-medium text-white/90 transition-colors hover:bg-white/[0.2] hover:text-white"
              aria-label="Sembunyikan filter"
              title="Sembunyikan filter"
            >
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Sembunyikan</span>
            </button>
          </div>
        </div>

        {/* Active Filter Chips inside Completed Console */}
        {isComplete && extraFilters.length > 0 && (
          <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-medium text-white/50">Filter aktif:</span>
            {extraFilters.map((filter) => (
              <span
                key={filter.key}
                className="inline-flex h-6 items-center gap-1 rounded-full bg-[#FF4D1C]/20 pl-2.5 pr-1 text-[10.5px] font-semibold text-[#FFD7CC] ring-1 ring-[#FF4D1C]/45"
              >
                <span>{filter.label}</span>
                {onRemoveExtraFilter ? (
                  <button
                    type="button"
                    onClick={() => onRemoveExtraFilter(filter.key)}
                    aria-label={`Hapus filter ${filter.label}`}
                    className="inline-flex h-4 w-4 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-[#FF4D1C] hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
              </span>
            ))}
          </div>
        )}

        <div key={isComplete ? 'done' : currentStep?.id} className="animate-step-in">
          {/* COMPLETED SUMMARY CONSOLE */}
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
            /* STEP 1: PURE BUDGET (No confusing shortcut row) */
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
          ) : currentStep?.type === 'preferences' ? (
            /* STEP 3: MULTI-SELECT PREFERENCES + INLINE BRAND PICKER */
            <div>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-display text-sm font-bold tracking-tight text-white sm:text-base">
                    {currentStep.question}
                  </span>
                  <span className="text-[11px] text-white/50">Opsional · boleh pilih lebih dari 1</span>
                </div>
                <span className="hidden font-mono-nums text-[11px] text-white/50 sm:inline">
                  {overBudgetFallback ? 'Terdekat' : `${totalMatched} cocok`}
                </span>
              </div>

              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-end lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap gap-1.5">
                    {preferenceChips.map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        aria-pressed={chip.active}
                        onClick={chip.onToggle}
                        className={`inline-flex h-8 items-center gap-1 rounded-full px-3 text-[11px] font-semibold transition-colors ${
                          chip.active
                            ? 'bg-[#FF4D1C] text-white'
                            : 'bg-white/[0.08] text-white/85 hover:bg-white/[0.16] hover:text-white'
                        }`}
                      >
                        {chip.active && <Check className="h-3 w-3 shrink-0" />}
                        <span>{chip.label}</span>
                      </button>
                    ))}

                    <button
                      type="button"
                      aria-expanded={brandPickerOpen}
                      onClick={() => setBrandPickerOpen((prev) => !prev)}
                      className={`inline-flex h-8 items-center gap-1 rounded-full px-3 text-[11px] font-semibold transition-colors ${
                        selectedBrands.length > 0
                          ? 'bg-[#FF4D1C] text-white'
                          : brandPickerOpen
                          ? 'bg-white/[0.2] text-white'
                          : 'bg-white/[0.1] text-white/90 hover:bg-white/[0.18]'
                      }`}
                    >
                      <Tag className="h-3 w-3 shrink-0" />
                      <span>
                        {selectedBrands.length > 0
                          ? `Brand (${selectedBrands.length})`
                          : 'Pilih Brand'}
                      </span>
                      <ChevronDown
                        className={`h-3 w-3 transition-transform ${brandPickerOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                  </div>

                  {brandPickerOpen && (
                    <div className="mt-2 rounded-2xl bg-white/[0.06] p-2 ring-1 ring-white/[0.08]">
                      <div className="mb-1.5 flex items-center justify-between px-1">
                        <span className="text-[10px] font-medium text-white/55">
                          Pilih satu atau beberapa brand ({allBrands.length})
                        </span>
                        {selectedBrands.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateAnswers((prev) => {
                                const next = { ...prev };
                                delete next.brands;
                                return next;
                              })
                            }
                            className="text-[10px] font-semibold text-[#FF8A65] hover:text-white"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                      <div className="flex max-h-[104px] flex-wrap gap-1.5 overflow-y-auto pr-1 no-scrollbar">
                        {allBrands.map((brand) => {
                          const picked = selectedBrands.includes(brand);
                          return (
                            <button
                              key={brand}
                              type="button"
                              aria-pressed={picked}
                              onClick={() => handleToggleBrand(brand)}
                              className={`inline-flex h-7 items-center rounded-full px-2.5 text-[10.5px] font-medium transition-colors ${
                                picked
                                  ? 'bg-[#FF4D1C] font-semibold text-white'
                                  : 'bg-white/[0.08] text-white/80 hover:bg-white/[0.16] hover:text-white'
                              }`}
                            >
                              {brand}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10] sm:min-h-0 sm:py-2 sm:text-[13px]"
                >
                  <span>
                    Lihat Hasil ({overBudgetFallback ? 'Terdekat' : totalMatched})
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            /* STEP 2: ACTIVITY (6 Plain-Indonesian Options) */
            currentStep && (
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold tracking-tight text-white sm:text-base">
                    {currentStep.question}
                  </span>
                  <span className="hidden font-mono-nums text-[11px] text-white/45 sm:inline">
                    {overBudgetFallback ? 'Terdekat' : `${totalMatched} cocok`}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2">
                  {currentStep.options?.map((option) => {
                    const selected = selectedActivity === option.value;
                    const count = activityAvailability[option.value] ?? 0;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => onSelectActivity(option.value)}
                        className={`group flex min-h-[42px] items-center gap-2 rounded-2xl px-2.5 py-1.5 text-left transition-all sm:min-h-[48px] sm:gap-2.5 sm:px-3 sm:py-2 ${
                          selected
                            ? 'bg-[#FF4D1C]/20 text-white ring-1 ring-[#FF4D1C]'
                            : count === 0
                            ? 'bg-white/[0.04] text-white/60 hover:bg-white/[0.1]'
                            : 'bg-white/[0.07] text-white hover:bg-white/[0.13]'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors sm:h-7 sm:w-7 ${
                            selected
                              ? 'bg-[#FF4D1C] text-white'
                              : 'bg-white/[0.08] text-white/80 group-hover:text-white'
                          }`}
                        >
                          <OptionIcon icon={option.icon} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[11px] font-semibold leading-tight sm:text-xs">
                            {option.label}
                          </div>
                          <div className="truncate text-[9.5px] text-white/50 sm:text-[10px]">
                            <span className="font-mono-nums">{count}</span> · {option.description}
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

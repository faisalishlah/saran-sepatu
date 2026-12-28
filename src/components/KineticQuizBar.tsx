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
  Share2,
  Download,
  Check,
  Repeat2,
  Loader2,
  Shield,
  ChevronDown,
  ChevronUp,
  MessageCircle,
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
import { getShopeeLink, getTikTokShopLink, getTokopediaLink } from '@/lib/affiliate';
import {
  buildWhatsAppShareUrl,
  copyFinderResultLink,
  shareOrDownloadTop3Card,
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
  const [generatingCard, setGeneratingCard] = useState(false);

  const isComplete = stepIndex >= RUNNING_FINDER_STEPS.length;
  const currentStep = isComplete ? null : RUNNING_FINDER_STEPS[stepIndex];
  const activeBudget = answers.budgetMax === undefined ? null : answers.budgetMax;
  const sliderValue = activeBudget ?? BUDGET_MAX;
  const mobileStepTotal = stepIndex < CORE_STEPS_COUNT ? CORE_STEPS_COUNT : RUNNING_FINDER_STEPS.length;
  const progressPct = isComplete ? 100 : Math.min(100, Math.round(((stepIndex + 1) / mobileStepTotal) * 100));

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

  const handleDownloadShareCard = async () => {
    if (topResults.length === 0 || generatingCard) return;
    setGeneratingCard(true);
    try {
      const outcome = await shareOrDownloadTop3Card(topResults, answers);
      trackEvent('share_card_download', { source: 'kinetic_complete', outcome });
    } catch {
      // Silently ignore canvas failures on restricted environments
    } finally {
      setGeneratingCard(false);
    }
  };

  const catalogHref = `/katalog${answersToCatalogQuery(answers)}`;
  const rotationHref = activeBudget && activeBudget > 0
    ? `/rotasi/?budget=${Math.min(6_000_000, Math.max(700_000, activeBudget * 2))}`
    : '/rotasi';

  return (
    <section
      aria-label="Kontrol pencari sepatu lari"
      className="mx-auto w-full max-w-5xl px-3 pb-2.5 sm:px-6 sm:pb-4"
    >
      {/* Mobile Collapsed Compact Pill Dock (~52px) */}
      {mobileCollapsed && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-black/10 bg-[#111318]/96 px-3 py-2 shadow-[0_14px_36px_rgba(15,23,42,0.26)] ring-1 ring-white/[0.08] backdrop-blur-xl sm:hidden">
          <button
            type="button"
            onClick={onToggleMobileCollapse}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            {hasAnyAnswer && activeResult ? (
              <div className="flex h-8 w-12 shrink-0 items-center justify-center rounded-lg bg-white/95 px-1">
                <ShoeVisual shoe={activeResult.shoe} showShadow={false} className="h-6 w-full" />
              </div>
            ) : (
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  overBudgetFallback ? 'bg-amber-400' : 'bg-[#10B981]'
                }`}
              />
            )}
            <span className="truncate text-xs font-bold text-[#F8FAFC]">
              {hasAnyAnswer
                ? `${totalMatched} cocok · #1 ${activeResult?.shoe.name ?? ''}`
                : `${totalMatched} sepatu · Pilih budget & gaya lari`}
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            {hasAnyAnswer && topResults.length > 0 && (
              <button
                type="button"
                onClick={handleDownloadShareCard}
                disabled={generatingCard}
                aria-label="Unduh Kartu Top 3"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-[#181B22] text-[#FFD2C6] transition-colors hover:bg-white/10 disabled:opacity-60"
              >
                {generatingCard ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onToggleMobileCollapse}
              className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#FF4D1C] px-3 text-xs font-bold text-white transition-colors hover:bg-[#E53E10]"
            >
              <span>Filter</span>
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div
        className={`relative overflow-hidden rounded-2xl border border-black/10 bg-[#111318]/96 p-3 shadow-[0_20px_56px_rgba(15,23,42,0.28)] ring-1 ring-white/[0.08] backdrop-blur-xl sm:rounded-3xl sm:p-4 ${
          mobileCollapsed ? 'hidden sm:block' : 'block'
        }`}
      >
        {/* Whisper-thin desktop top progress hairline (day one Run accent) */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 hidden h-[2.5px] bg-white/[0.06] sm:block"
          aria-hidden="true"
        >
          <div
            className="h-full bg-[#FF4D1C] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Mobile-Only Clean Step Header + Thin Progress Bar + Collapse Chevron */}
        <div className="mb-2.5 sm:hidden">
          <div className="flex items-center justify-between gap-2 pb-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="font-mono-nums text-[11px] font-bold text-[#FF4D1C]">
                {isComplete ? 'Selesai' : `0${stepIndex + 1}/0${mobileStepTotal}`}
              </span>
              {!isComplete && currentStep && (
                <>
                  <span className="text-[#475569]">·</span>
                  <span className="truncate text-xs font-bold text-[#F8FAFC]">
                    {SHORT_LABELS[currentStep.id]}
                  </span>
                </>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {stepIndex >= 2 && !isComplete && (
                <button
                  type="button"
                  onClick={onFinishEarly}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#10B981]/20 px-2.5 text-[11px] font-bold text-[#34D399]"
                >
                  <span>Lihat Hasil</span>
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#181B22] text-[#CBD5E1] disabled:cursor-not-allowed disabled:opacity-30"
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#181B22] text-[#CBD5E1]"
                aria-label="Ulangi dari awal"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleMobileCollapse}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-[#F8FAFC]"
                aria-label="Sembunyikan filter"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#FF4D1C] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Desktop Interactive Step Breadcrumb Strip */}
        <div className="mb-2.5 hidden items-center justify-between gap-2 border-b border-white/[0.08] pb-2 sm:flex">
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto no-scrollbar">
            {RUNNING_FINDER_STEPS.map((step, idx) => {
              const active = idx === stepIndex;
              const answered = isStepAnswered(step.id);
              const showCoreDivider = idx === CORE_STEPS_COUNT;
              return (
                <React.Fragment key={step.id}>
                  {showCoreDivider && (
                    <span
                      className="mx-1 hidden h-4 w-px shrink-0 bg-white/15 sm:inline-block"
                      title="Detail lanjutan (opsional)"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowInfo(false);
                      onJumpToStep(idx);
                    }}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-medium transition-colors sm:px-2 ${
                      active
                        ? 'bg-[#FF4D1C] font-semibold text-white'
                        : answered
                        ? 'bg-white/[0.07] text-[#F8FAFC] hover:bg-white/[0.12]'
                        : idx >= CORE_STEPS_COUNT
                        ? 'text-[#475569] hover:bg-white/[0.05] hover:text-[#CBD5E1]'
                        : 'text-[#64748B] hover:bg-white/[0.05] hover:text-[#CBD5E1]'
                    }`}
                  >
                    <span className="font-mono text-[10px]">0{idx + 1}</span>
                    <span className="hidden md:inline">{SHORT_LABELS[step.id]}</span>
                    {answered && !active && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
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
                className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#10B981]/20 px-2.5 text-[11px] font-bold text-[#34D399] transition-colors hover:bg-[#10B981]/30"
              >
                <span>Lihat Hasil</span>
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

        {/* One-Click Quick Presets Strip (shown on Step 01 when fresh) */}
        {stepIndex === 0 && !hasAnyAnswer && (
          <div className="mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            <span className="shrink-0 font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#64748B]">
              Pintasan:
            </span>
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset)}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-white/12 bg-white/[0.06] px-3 text-[10.5px] font-semibold text-[#E2E8F0] transition-colors hover:border-[#FF4D1C]/60 hover:bg-[#FF4D1C]/15 hover:text-white sm:h-auto sm:px-2.5 sm:py-1"
              >
                <span>{preset.label}</span>
                {preset.badge && (
                  <span className="rounded bg-[#FF4D1C] px-1 py-0.2 text-[8px] font-bold uppercase text-white">
                    {preset.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        <div key={isComplete ? 'done' : currentStep?.id} className="animate-step-in">
          {/* Completed Summary Console */}
          {isComplete && activeResult ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col justify-between gap-2.5 md:flex-row md:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#10B981]">
                      {overBudgetFallback ? 'Alternatif Terdekat' : 'Rekomendasi Siap'}
                    </span>
                    <span className="font-mono-nums text-[11px] text-[#94A3B8]">
                      {totalMatched} model cocok
                    </span>
                    {activeResult.promoInBudget && (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-amber-300">
                        Masuk saat Promo
                      </span>
                    )}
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

                <div className="grid shrink-0 grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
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
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#FF4D1C] px-3 py-2 text-[11px] font-bold text-white transition-colors hover:bg-[#E53E10] sm:px-3.5 sm:text-xs"
                  >
                    Shopee
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={getTokopediaLink(activeResult.shoe)}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    onClick={() =>
                      trackEvent('affiliate_click', {
                        marketplace: 'tokopedia',
                        slug: activeResult.shoe.slug,
                        source: 'kinetic_complete',
                      })
                    }
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#10B981] px-3 py-2 text-[11px] font-bold text-white transition-colors hover:bg-[#059669] sm:px-3.5 sm:text-xs"
                  >
                    Tokped
                    <ExternalLink className="h-3 w-3" />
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
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#F8FAFC] px-3 py-2 text-[11px] font-bold text-[#090A0D] transition-opacity hover:opacity-90 sm:px-3.5 sm:text-xs"
                  >
                    TikTok
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* Secondary Utility Row: Share Link, Top-3 Card PNG, Compare, Rotasi, Katalog */}
              <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto border-t border-white/[0.08] pt-2.5 no-scrollbar sm:flex-wrap">
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/12 bg-[#181B22] px-2.5 text-[11px] font-semibold text-[#F8FAFC] transition-colors hover:bg-white/10 sm:h-auto sm:py-1.5"
                >
                  {copiedLink ? <Check className="h-3 w-3 text-[#34D399]" /> : <Share2 className="h-3 w-3" />}
                  {copiedLink ? 'Link Disalin' : 'Salin Link'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadShareCard}
                  disabled={generatingCard}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#FF4D1C]/40 bg-[#FF4D1C]/15 px-2.5 text-[11px] font-semibold text-[#FFD2C6] transition-colors hover:bg-[#FF4D1C]/25 disabled:opacity-60 sm:h-auto sm:py-1.5"
                >
                  {generatingCard ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
                  Kartu Top 3
                </button>
                <a
                  href={buildWhatsAppShareUrl(topResults, answers)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('share_whatsapp', { source: 'kinetic_complete' })}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#10B981]/40 bg-[#10B981]/15 px-2.5 text-[11px] font-semibold text-[#A7F3D0] transition-colors hover:bg-[#10B981]/25 sm:h-auto sm:py-1.5"
                >
                  <MessageCircle className="h-3 w-3" />
                  Simpan ke WA
                </a>
                <button
                  type="button"
                  onClick={handleCompareTop3}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/12 bg-[#181B22] px-2.5 text-[11px] font-semibold text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white sm:h-auto sm:py-1.5"
                >
                  <Scale className="h-3 w-3" />
                  Adu Top 3
                </button>
                <Link
                  href={rotationHref}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/12 bg-[#181B22] px-2.5 text-[11px] font-semibold text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white sm:h-auto sm:py-1.5"
                >
                  <Repeat2 className="h-3 w-3" />
                  Rotasi 2 Sepatu
                </Link>
                <Link
                  href={catalogHref}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/12 bg-[#181B22] px-2.5 text-[11px] font-semibold text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white sm:h-auto sm:py-1.5"
                >
                  <Grid2X2 className="h-3 w-3" />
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
                    className="budget-slider-dark w-full"
                    aria-label="Batas kisaran budget maksimal dalam Rupiah"
                  />
                  <div className="mt-2 min-w-0">
                    <div className="flex flex-nowrap gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap">
                      {BUDGET_PRESETS.map((preset) => {
                        const selected = activeBudget === preset.value;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => onBudgetChange(preset.value)}
                            className={`h-8 shrink-0 rounded-full border px-3 text-[11px] font-semibold transition-colors sm:h-auto sm:px-2.5 sm:py-1 ${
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
                  <p className="mt-1.5 text-[10px] text-[#94A3B8]">
                    Sepatu yang bisa masuk budget saat promo ikut ditampilkan berlabel &ldquo;Masuk saat Promo&rdquo;
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#FF4D1C] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#E53E10] sm:min-h-0 sm:text-sm"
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
                    {stepIndex >= CORE_STEPS_COUNT && (
                      <span className="hidden rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-[#CBD5E1] sm:inline">
                        Opsional
                      </span>
                    )}
                    {currentStep.infoText && (
                      <button
                        type="button"
                        onClick={() => setShowInfo((p) => !p)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/8 text-[#94A3B8] transition-colors hover:bg-white/15 hover:text-white sm:h-5 sm:w-5"
                        aria-label="Penjelasan"
                      >
                        <Info className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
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
                        className={`group relative flex min-h-[44px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all sm:gap-2.5 sm:px-3 sm:py-2.5 ${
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

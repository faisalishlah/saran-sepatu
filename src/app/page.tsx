'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { RUNNING_SHOES } from '@/data/categories/running';
import { RUNNING_FINDER_STEPS, type QuickPreset } from '@/data/categories/running/config';
import {
  getOptionAvailability,
  getRecommendedOption,
  matchRunningShoes,
} from '@/lib/matching/running-matcher';
import type { MapMode } from '@/lib/matching/map-layout';
import { parseAnswersFromHash, serializeAnswersToHash } from '@/lib/url-state';
import { trackEvent } from '@/lib/analytics';
import type { FinderAnswers, FinderStepId, MatchResult, RunningShoe } from '@/lib/types';
import { SpatialValueMap } from '@/components/SpatialValueMap';
import { KineticQuizBar } from '@/components/KineticQuizBar';
import { ShoeDetailModal } from '@/components/ShoeDetailModal';

export default function FinderPage() {
  const [answers, setAnswers] = useState<FinderAnswers>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [mapMode, setMapMode] = useState<MapMode>('price-weight');
  const [hydrated, setHydrated] = useState(false);
  const [mobileBarCollapsed, setMobileBarCollapsed] = useState(false);
  const [activeDetail, setActiveDetail] = useState<{
    shoe: RunningShoe;
    match?: MatchResult;
  } | null>(null);

  const isMobileViewport = () =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches;

  // Hydrate answers from URL hash (supports presets, shared links, and extra non-step filters)
  useEffect(() => {
    const hydrateFromHash = (resetIfEmpty: boolean) => {
      const parsed = parseAnswersFromHash(window.location.hash);
      const keys = Object.keys(parsed);
      if (keys.length === 0) {
        if (resetIfEmpty) {
          setAnswers({});
          setStepIndex(0);
          setMobileBarCollapsed(false);
        }
        return;
      }

      setAnswers(parsed);
      const hasExtraFilter = Boolean(parsed.darkColorOnly || parsed.standingGymOnly);
      const firstUnanswered = RUNNING_FINDER_STEPS.findIndex((step) => {
        if (step.id === 'budgetMax') return parsed.budgetMax === undefined;
        return parsed[step.id] === undefined;
      });
      const shouldOpenResults =
        hasExtraFilter || firstUnanswered === -1 || keys.length >= 2;
      setStepIndex(shouldOpenResults ? RUNNING_FINDER_STEPS.length : firstUnanswered);
      if (shouldOpenResults && isMobileViewport()) {
        setMobileBarCollapsed(true);
      }
    };

    hydrateFromHash(false);
    setHydrated(true);

    const onHashChange = () => hydrateFromHash(true);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Sync answers to URL hash
  useEffect(() => {
    if (!hydrated) return;
    const hash = serializeAnswersToHash(answers);
    const nextUrl = `${window.location.pathname}${window.location.search}${hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, [answers, hydrated]);

  const matchOutput = useMemo(
    () => matchRunningShoes(RUNNING_SHOES, answers),
    [answers]
  );

  const currentStep =
    stepIndex < RUNNING_FINDER_STEPS.length ? RUNNING_FINDER_STEPS[stepIndex] : null;

  const availability = useMemo(() => {
    if (!currentStep || currentStep.type !== 'choice' || !currentStep.options) return {};
    return getOptionAvailability(
      currentStep.id,
      answers,
      RUNNING_SHOES,
      currentStep.options.map((o) => o.value)
    );
  }, [currentStep, answers]);

  const recommendedValue = useMemo(() => {
    if (!currentStep) return null;
    return getRecommendedOption(currentStep.id, answers);
  }, [currentStep, answers]);

  const hasAnyAnswer = Object.keys(answers).length > 0;
  const topResult = matchOutput.results[0] ?? null;

  const handleSelectChoice = (stepId: FinderStepId, value: string) => {
    const nextAnswers: FinderAnswers = { ...answers, [stepId]: value };
    setAnswers(nextAnswers);
    trackEvent('quiz_step', { stepId, value, stepIndex: stepIndex + 1 });

    const nextIdx = Math.min(RUNNING_FINDER_STEPS.length, stepIndex + 1);
    setStepIndex(nextIdx);
    if (nextIdx === RUNNING_FINDER_STEPS.length) {
      const finalMatch = matchRunningShoes(RUNNING_SHOES, nextAnswers);
      trackEvent('quiz_complete', {
        matched: finalMatch.totalMatched,
        topSlug: finalMatch.results[0]?.shoe.slug,
      });
      if (isMobileViewport()) {
        setMobileBarCollapsed(true);
      }
    }
  };

  const handleBudgetChange = (value: number | null) => {
    setAnswers((prev) => ({ ...prev, budgetMax: value }));
  };

  const handleRemoveExtraFilter = (filter: 'darkColorOnly' | 'standingGymOnly') => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[filter];
      return next;
    });
  };

  const handleApplyPreset = (preset: QuickPreset) => {
    setAnswers(preset.answers);
    setStepIndex(RUNNING_FINDER_STEPS.length);
    if (isMobileViewport()) {
      setMobileBarCollapsed(true);
    }
    trackEvent('preset_click', { presetId: preset.id });
    const finalMatch = matchRunningShoes(RUNNING_SHOES, preset.answers);
    trackEvent('quiz_complete', {
      matched: finalMatch.totalMatched,
      topSlug: finalMatch.results[0]?.shoe.slug,
      presetId: preset.id,
    });
  };

  const handleFinishEarly = () => {
    setStepIndex(RUNNING_FINDER_STEPS.length);
    if (isMobileViewport()) {
      setMobileBarCollapsed(true);
    }
    trackEvent('quiz_complete', {
      matched: matchOutput.totalMatched,
      topSlug: matchOutput.results[0]?.shoe.slug,
      fastMode: true,
    });
  };

  const handleNext = () => {
    if (currentStep?.id === 'budgetMax' && answers.budgetMax === undefined) {
      setAnswers((prev) => ({ ...prev, budgetMax: null }));
    }
    const nextIdx = Math.min(RUNNING_FINDER_STEPS.length, stepIndex + 1);
    setStepIndex(nextIdx);
    if (nextIdx === RUNNING_FINDER_STEPS.length) {
      if (isMobileViewport()) {
        setMobileBarCollapsed(true);
      }
      trackEvent('quiz_complete', {
        matched: matchOutput.totalMatched,
        topSlug: matchOutput.results[0]?.shoe.slug,
      });
    }
  };

  const handleBack = () => {
    setStepIndex((prev) => Math.max(0, prev - 1));
  };

  const handleReset = () => {
    setAnswers({});
    setStepIndex(0);
    setMobileBarCollapsed(false);
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  };

  useEffect(() => {
    if (activeDetail) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          target.closest('[role="dialog"]'))
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        setStepIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'ArrowRight') {
        setStepIndex((prev) => Math.min(RUNNING_FINDER_STEPS.length, prev + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDetail]);

  return (
    <main className="relative flex h-[calc(100dvh-3.5rem-3.5rem-1px-env(safe-area-inset-bottom))] flex-col overflow-hidden bg-white md:h-[calc(100dvh-3.5rem)] md:min-h-[620px]">
      {/* Interactive 2D Spatial Value Map */}
      <div className="relative min-h-0 flex-1">
        <SpatialValueMap
          allShoes={RUNNING_SHOES}
          results={matchOutput.results}
          totalMatched={matchOutput.totalMatched}
          overBudgetFallback={matchOutput.overBudgetFallback}
          answers={answers}
          hasAnyAnswer={hasAnyAnswer}
          mapMode={mapMode}
          onChangeMapMode={setMapMode}
          onSelectShoe={(shoe, match) => setActiveDetail({ shoe, match })}
          onRemoveExtraFilter={handleRemoveExtraFilter}
          onListScrollCollapse={() => {
            if (isMobileViewport()) setMobileBarCollapsed(true);
          }}
        />
      </div>

      {/* Sleek Dark Floating Command Console */}
      <div className="relative z-20 shrink-0">
        <KineticQuizBar
          stepIndex={stepIndex}
          answers={answers}
          hasAnyAnswer={hasAnyAnswer}
          activeResult={topResult}
          topResults={matchOutput.results}
          totalMatched={matchOutput.totalMatched}
          overBudgetFallback={matchOutput.overBudgetFallback}
          availability={availability}
          recommendedValue={recommendedValue}
          mobileCollapsed={mobileBarCollapsed}
          onToggleMobileCollapse={() => setMobileBarCollapsed((prev) => !prev)}
          onJumpToStep={setStepIndex}
          onSelectChoice={handleSelectChoice}
          onBudgetChange={handleBudgetChange}
          onRemoveExtraFilter={handleRemoveExtraFilter}
          onApplyPreset={handleApplyPreset}
          onFinishEarly={handleFinishEarly}
          onNext={handleNext}
          onBack={handleBack}
          onReset={handleReset}
        />
      </div>

      {/* Spec Sheet Modal */}
      <ShoeDetailModal
        shoe={activeDetail?.shoe ?? null}
        matchScore={hasAnyAnswer ? activeDetail?.match?.score : undefined}
        matchBadges={hasAnyAnswer ? activeDetail?.match?.badges : undefined}
        matchReasons={hasAnyAnswer ? activeDetail?.match?.reasons : undefined}
        onClose={() => setActiveDetail(null)}
      />
    </main>
  );
}

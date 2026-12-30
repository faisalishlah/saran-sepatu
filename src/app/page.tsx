'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ACTIVE_RUNNING_SHOES, getAllBrands } from '@/data/categories/running';
import { RUNNING_FINDER_STEPS, applyActivityChoice } from '@/data/categories/running/config';
import { getActivityAvailability, matchRunningShoes } from '@/lib/matching/running-matcher';
import type { MapMode } from '@/lib/matching/map-layout';
import { parseAnswersFromHash, serializeAnswersToHash } from '@/lib/url-state';
import { trackEvent } from '@/lib/analytics';
import type { FinderAnswers, MatchResult, RunningShoe } from '@/lib/types';
import { SpatialValueMap } from '@/components/SpatialValueMap';
import { KineticQuizBar } from '@/components/KineticQuizBar';
import { ShoeDetailModal } from '@/components/ShoeDetailModal';

const ALL_BRANDS = getAllBrands();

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

  // Hydrate answers from URL hash (supports shared links and legacy guide hashes)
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
      const hasExtraFilter = Boolean(
        parsed.darkColorOnly ||
          parsed.standingGymOnly ||
          parsed.nonCarbonOnly ||
          (parsed.brands && parsed.brands.length > 0)
      );
      const shouldOpenResults = hasExtraFilter || keys.length >= 2;
      if (shouldOpenResults) {
        setStepIndex(RUNNING_FINDER_STEPS.length);
        if (isMobileViewport()) setMobileBarCollapsed(true);
      } else if (parsed.budgetMax !== undefined) {
        setStepIndex(1);
      } else {
        setStepIndex(0);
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
    () => matchRunningShoes(ACTIVE_RUNNING_SHOES, answers),
    [answers]
  );

  const activityAvailability = useMemo(
    () => getActivityAvailability(answers, ACTIVE_RUNNING_SHOES),
    [answers]
  );

  const hasAnyAnswer = Object.entries(answers).some(
    ([, val]) => val !== undefined && (!Array.isArray(val) || val.length > 0)
  );
  const topResult = matchOutput.results[0] ?? null;

  const handleSelectActivity = (activityValue: string) => {
    const nextAnswers = applyActivityChoice(answers, activityValue);
    setAnswers(nextAnswers);
    trackEvent('quiz_step', { stepId: 'activity', value: activityValue, stepIndex: 2 });
    setStepIndex(2);
  };

  const handleUpdateAnswers = (updater: (prev: FinderAnswers) => FinderAnswers) => {
    setAnswers((prev) => updater(prev));
  };

  const handleBudgetChange = (value: number | null) => {
    setAnswers((prev) => ({ ...prev, budgetMax: value }));
  };

  const handleRemoveExtraFilter = (
    filter: 'darkColorOnly' | 'standingGymOnly' | 'nonCarbonOnly' | 'brandOrigin' | 'brands'
  ) => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[filter];
      return next;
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
    const currentStep =
      stepIndex < RUNNING_FINDER_STEPS.length ? RUNNING_FINDER_STEPS[stepIndex] : null;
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
    <main className="relative flex h-[calc(100dvh-3.5rem)] flex-col overflow-hidden bg-white md:min-h-[620px]">
      {/* Interactive 2D Spatial Value Map + Peringkat + Mode Adu */}
      <div className="relative min-h-0 flex-1">
        <SpatialValueMap
          allShoes={ACTIVE_RUNNING_SHOES}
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
          allBrands={ALL_BRANDS}
          hasAnyAnswer={hasAnyAnswer}
          activeResult={topResult}
          topResults={matchOutput.results}
          totalMatched={matchOutput.totalMatched}
          overBudgetFallback={matchOutput.overBudgetFallback}
          activityAvailability={activityAvailability}
          mobileCollapsed={mobileBarCollapsed}
          onToggleMobileCollapse={() => setMobileBarCollapsed((prev) => !prev)}
          onJumpToStep={setStepIndex}
          onSelectActivity={handleSelectActivity}
          onUpdateAnswers={handleUpdateAnswers}
          onBudgetChange={handleBudgetChange}
          onRemoveExtraFilter={handleRemoveExtraFilter}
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

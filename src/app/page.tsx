'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { RUNNING_SHOES } from '@/data/categories/running';
import { RUNNING_FINDER_STEPS } from '@/data/categories/running/config';
import {
  getOptionAvailability,
  getRecommendedOption,
  matchRunningShoes,
} from '@/lib/matching/running-matcher';
import { parseAnswersFromHash, serializeAnswersToHash } from '@/lib/url-state';
import { trackEvent } from '@/lib/analytics';
import type { FinderAnswers, FinderStepId, MatchResult } from '@/lib/types';
import { KineticRunway } from '@/components/KineticRunway';
import { KineticQuizBar } from '@/components/KineticQuizBar';
import { ShoeDetailModal } from '@/components/ShoeDetailModal';

export default function FinderPage() {
  const [answers, setAnswers] = useState<FinderAnswers>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [activeDetail, setActiveDetail] = useState<MatchResult | null>(null);

  // Hydrate answers from URL hash
  useEffect(() => {
    const parsed = parseAnswersFromHash(window.location.hash);
    if (Object.keys(parsed).length > 0) {
      setAnswers(parsed);
      const firstUnanswered = RUNNING_FINDER_STEPS.findIndex((step) => {
        if (step.id === 'budgetMax') return parsed.budgetMax === undefined;
        return parsed[step.id] === undefined;
      });
      setStepIndex(firstUnanswered === -1 ? RUNNING_FINDER_STEPS.length : firstUnanswered);
    }
    setHydrated(true);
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

  // Reset runway focus back to #1 whenever filters change
  useEffect(() => {
    setActiveIndex(0);
  }, [answers]);

  // Keyboard ArrowLeft / ArrowRight runway gliding
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (activeDetail) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => Math.min(Math.max(0, matchOutput.results.length - 1), prev + 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDetail, matchOutput.results.length]);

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
  const activeResult = matchOutput.results[activeIndex] ?? matchOutput.results[0] ?? null;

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
    }
  };

  const handleBudgetChange = (value: number | null) => {
    setAnswers((prev) => ({ ...prev, budgetMax: value }));
  };

  const handleNext = () => {
    if (currentStep?.id === 'budgetMax' && answers.budgetMax === undefined) {
      setAnswers((prev) => ({ ...prev, budgetMax: null }));
    }
    const nextIdx = Math.min(RUNNING_FINDER_STEPS.length, stepIndex + 1);
    setStepIndex(nextIdx);
    if (nextIdx === RUNNING_FINDER_STEPS.length) {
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
    setActiveIndex(0);
    window.history.replaceState(null, '', window.location.pathname);
  };

  return (
    <main className="relative flex h-[calc(100dvh-3.5rem)] min-h-[600px] flex-col overflow-hidden bg-[#090A0D]">
      {/* Horizontal 3D-perspective shoe runway */}
      <div className="relative min-h-0 flex-1">
        <KineticRunway
          results={matchOutput.results}
          activeIndex={activeIndex}
          totalMatched={matchOutput.totalMatched}
          totalCatalog={RUNNING_SHOES.length}
          hasAnyAnswer={hasAnyAnswer}
          onChangeIndex={setActiveIndex}
          onInspectShoe={(result) => setActiveDetail(result)}
        />
      </div>

      {/* Bottom dark command console */}
      <div className="relative z-20 shrink-0">
        <KineticQuizBar
          stepIndex={stepIndex}
          answers={answers}
          activeResult={activeResult}
          topResults={matchOutput.results}
          totalMatched={matchOutput.totalMatched}
          overBudgetFallback={matchOutput.overBudgetFallback}
          availability={availability}
          recommendedValue={recommendedValue}
          onJumpToStep={setStepIndex}
          onSelectChoice={handleSelectChoice}
          onBudgetChange={handleBudgetChange}
          onNext={handleNext}
          onBack={handleBack}
          onReset={handleReset}
        />
      </div>

      {/* Spec sheet modal */}
      <ShoeDetailModal
        shoe={activeDetail?.shoe ?? null}
        matchScore={hasAnyAnswer ? activeDetail?.score : undefined}
        matchBadges={hasAnyAnswer ? activeDetail?.badges : undefined}
        matchReasons={hasAnyAnswer ? activeDetail?.reasons : undefined}
        onClose={() => setActiveDetail(null)}
      />
    </main>
  );
}

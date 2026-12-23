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
import { PodiumStage } from '@/components/PodiumStage';
import { FinderDock } from '@/components/FinderDock';
import { MatchesModal } from '@/components/MatchesModal';
import { ShoeDetailModal } from '@/components/ShoeDetailModal';

export default function FinderPage() {
  const [answers, setAnswers] = useState<FinderAnswers>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [matchesOpen, setMatchesOpen] = useState(false);
  const [activeDetail, setActiveDetail] = useState<MatchResult | null>(null);

  // Hydrate answers from URL hash on mount
  useEffect(() => {
    const parsed = parseAnswersFromHash(window.location.hash);
    if (Object.keys(parsed).length > 0) {
      setAnswers(parsed);
      // Determine first unanswered step or jump to complete summary
      const firstUnanswered = RUNNING_FINDER_STEPS.findIndex((step) => {
        if (step.id === 'budgetMax') return parsed.budgetMax === undefined;
        return parsed[step.id] === undefined;
      });
      setStepIndex(firstUnanswered === -1 ? RUNNING_FINDER_STEPS.length : firstUnanswered);
    }
    setHydrated(true);
  }, []);

  // Sync answers back to URL hash cleanly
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
    setMatchesOpen(false);
    window.history.replaceState(null, '', window.location.pathname);
  };

  return (
    <main className="relative flex h-[calc(100dvh-3.5rem)] min-h-[600px] flex-col overflow-hidden bg-[#F7F7F5]">
      {/* Live-adapting visual podium stage */}
      <div className="relative min-h-0 flex-1">
        <PodiumStage
          results={matchOutput.results}
          showScores={hasAnyAnswer}
          onSelectShoe={(result) => setActiveDetail(result)}
        />
      </div>

      {/* Floating bottom quiz dock */}
      <div className="relative z-20 shrink-0">
        <FinderDock
          stepIndex={stepIndex}
          answers={answers}
          totalMatched={matchOutput.totalMatched}
          overBudgetFallback={matchOutput.overBudgetFallback}
          availability={availability}
          recommendedValue={recommendedValue}
          onSelectChoice={handleSelectChoice}
          onBudgetChange={handleBudgetChange}
          onNext={handleNext}
          onBack={handleBack}
          onReset={handleReset}
          onViewMatches={() => setMatchesOpen(true)}
        />
      </div>

      {/* Split-screen matches modal */}
      <MatchesModal
        open={matchesOpen}
        results={matchOutput.results}
        answers={answers}
        overBudgetFallback={matchOutput.overBudgetFallback}
        onClose={() => setMatchesOpen(false)}
      />

      {/* Quick detail modal when clicking any shoe on the podium */}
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

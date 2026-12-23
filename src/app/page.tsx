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
import { RunLabSidebar } from '@/components/RunLabSidebar';
import { RunLabResults } from '@/components/RunLabResults';
import { ShoeDetailModal } from '@/components/ShoeDetailModal';

export default function RunLabPage() {
  const [answers, setAnswers] = useState<FinderAnswers>({});
  const [activeStepId, setActiveStepId] = useState<FinderStepId>('terrain');
  const [hydrated, setHydrated] = useState(false);
  const [activeDetail, setActiveDetail] = useState<MatchResult | null>(null);

  useEffect(() => {
    const parsed = parseAnswersFromHash(window.location.hash);
    if (Object.keys(parsed).length > 0) {
      setAnswers(parsed);
      const firstUnanswered = RUNNING_FINDER_STEPS.find((step) => {
        if (step.id === 'budgetMax') return parsed.budgetMax === undefined;
        return parsed[step.id] === undefined;
      });
      if (firstUnanswered) {
        setActiveStepId(firstUnanswered.id);
      }
    }
    setHydrated(true);
  }, []);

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

  const availabilityByStep = useMemo(() => {
    const map = {} as Record<FinderStepId, Record<string, number>>;
    for (const step of RUNNING_FINDER_STEPS) {
      if (step.type === 'choice' && step.options) {
        map[step.id] = getOptionAvailability(
          step.id,
          answers,
          RUNNING_SHOES,
          step.options.map((o) => o.value)
        );
      } else {
        map[step.id] = {};
      }
    }
    return map;
  }, [answers]);

  const recommendedByStep = useMemo(() => {
    const map = {} as Record<FinderStepId, string | null>;
    for (const step of RUNNING_FINDER_STEPS) {
      map[step.id] = getRecommendedOption(step.id, answers);
    }
    return map;
  }, [answers]);

  const hasAnyAnswer = Object.keys(answers).length > 0;

  const handleSelectChoice = (stepId: FinderStepId, value: string, advanceNext: boolean) => {
    const nextAnswers: FinderAnswers = { ...answers, [stepId]: value };
    setAnswers(nextAnswers);
    trackEvent('quiz_step', { stepId, value });

    const currentIdx = RUNNING_FINDER_STEPS.findIndex((s) => s.id === stepId);
    if (advanceNext && currentIdx >= 0 && currentIdx < RUNNING_FINDER_STEPS.length - 1) {
      setActiveStepId(RUNNING_FINDER_STEPS[currentIdx + 1].id);
    } else if (currentIdx === RUNNING_FINDER_STEPS.length - 1) {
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

  const handleReset = () => {
    setAnswers({});
    setActiveStepId('terrain');
    window.history.replaceState(null, '', window.location.pathname);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8">
      {/* Compact Editorial Intro Strip */}
      <header className="mb-6 flex flex-col justify-between gap-3 border-b border-[#DFD9CC] pb-5 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#D94E28]">
            SaranSepatu Run Lab · {RUNNING_SHOES.length} Model Terkurasi
          </div>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#141413] sm:text-4xl">
            Racik profil larimu, lihat peringkat sepatu secara langsung.
          </h1>
        </div>
        <p className="max-w-sm text-xs leading-relaxed text-[#706B60] sm:text-sm">
          Pilih atau ubah parameter kapan saja di panel kiri. Peringkat utama, alternatif lokal, dan tautan harga menyesuaikan otomatis.
        </p>
      </header>

      {/* Original 2-Column Split-Studio Layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:sticky lg:top-22 lg:col-span-5">
          <RunLabSidebar
            answers={answers}
            activeStepId={activeStepId}
            availabilityByStep={availabilityByStep}
            recommendedByStep={recommendedByStep}
            onSelectStep={setActiveStepId}
            onSelectChoice={handleSelectChoice}
            onBudgetChange={handleBudgetChange}
            onReset={handleReset}
          />
        </div>

        <div className="lg:col-span-7">
          <RunLabResults
            results={matchOutput.results}
            totalMatched={matchOutput.totalMatched}
            overBudgetFallback={matchOutput.overBudgetFallback}
            answers={answers}
            hasAnyAnswer={hasAnyAnswer}
            onInspectShoe={(result) => setActiveDetail(result)}
          />
        </div>
      </div>

      {/* Detailed Spec Sheet Modal */}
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

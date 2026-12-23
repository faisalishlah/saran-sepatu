'use client';

import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  RotateCcw,
  ArrowRight,
  Info,
  Check,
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

interface RunLabSidebarProps {
  answers: FinderAnswers;
  activeStepId: FinderStepId;
  availabilityByStep: Record<FinderStepId, Record<string, number>>;
  recommendedByStep: Record<FinderStepId, string | null>;
  onSelectStep: (stepId: FinderStepId) => void;
  onSelectChoice: (stepId: FinderStepId, value: string, advanceNext: boolean) => void;
  onBudgetChange: (value: number | null) => void;
  onReset: () => void;
}

const SHORT_TITLES: Record<FinderStepId, string> = {
  terrain: 'Medan Lari',
  use: 'Tujuan Lari',
  budgetMax: 'Budget IDR',
  footWidth: 'Lebar Kaki',
  archSupport: 'Stabilitas',
  cushioning: 'Sensasi Bantalan',
  plate: 'Tipe Plat',
  brandOrigin: 'Asal Brand',
};

function getSelectedLabel(stepId: FinderStepId, answers: FinderAnswers): string | null {
  if (stepId === 'budgetMax') {
    if (answers.budgetMax === undefined) return null;
    return answers.budgetMax === null ? 'Tanpa batas' : `≤ ${formatIdrShort(answers.budgetMax)}`;
  }
  const val = answers[stepId];
  if (!val) return null;
  const step = RUNNING_FINDER_STEPS.find((s) => s.id === stepId);
  const opt = step?.options?.find((o) => o.value === val);
  return opt?.label ?? String(val);
}

export function RunLabSidebar({
  answers,
  activeStepId,
  availabilityByStep,
  recommendedByStep,
  onSelectStep,
  onSelectChoice,
  onBudgetChange,
  onReset,
}: RunLabSidebarProps) {
  const [openInfoStep, setOpenInfoStep] = useState<FinderStepId | null>(null);

  const answeredCount = RUNNING_FINDER_STEPS.filter((step) => {
    if (step.id === 'budgetMax') return answers.budgetMax !== undefined;
    return answers[step.id] !== undefined;
  }).length;

  const progressPct = Math.round((answeredCount / RUNNING_FINDER_STEPS.length) * 100);
  const activeBudget = answers.budgetMax === undefined ? null : answers.budgetMax;
  const sliderValue = activeBudget ?? BUDGET_MAX;

  return (
    <aside
      aria-label="Panel konfigurasi profil pelari"
      className="overflow-hidden rounded-3xl border border-[#DFD9CC] bg-[#FFFDF9] shadow-[0_10px_32px_rgba(20,20,19,0.05)]"
    >
      {/* Header */}
      <div className="border-b border-[#DFD9CC] bg-[#EAE4D8]/45 px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#D94E28]">
              Profil Pelari
            </span>
            <h2 className="font-display text-lg font-extrabold tracking-tight text-[#141413]">
              Sesuaikan 8 Parameter
            </h2>
          </div>
          <span className="rounded-full bg-[#141413] px-2.5 py-1 font-mono-nums text-[11px] font-bold text-[#F4F1EA]">
            {answeredCount}/8
          </span>
        </div>

        {/* Slim progress track */}
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#DFD9CC]">
          <div
            className="h-full rounded-full bg-[#D94E28] transition-all duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Quick horizontal step chips for fast jumping (especially handy on mobile) */}
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5 subtle-scroll lg:hidden">
          {RUNNING_FINDER_STEPS.map((step, idx) => {
            const isActive = step.id === activeStepId;
            const label = getSelectedLabel(step.id, answers);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onSelectStep(step.id)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? 'border-[#D94E28] bg-[#D94E28] text-white'
                    : label
                    ? 'border-[#1B4332]/30 bg-[#E3EFE8] text-[#1B4332]'
                    : 'border-[#DFD9CC] bg-[#FFFDF9] text-[#706B60]'
                }`}
              >
                <span className="font-mono text-[10px]">0{idx + 1}</span>
                <span>{SHORT_TITLES[step.id]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Numbered Vertical Accordion Stepper */}
      <div className="divide-y divide-[#DFD9CC]">
        {RUNNING_FINDER_STEPS.map((step, idx) => {
          const isOpen = step.id === activeStepId;
          const selectedLabel = getSelectedLabel(step.id, answers);
          const nextStep = RUNNING_FINDER_STEPS[idx + 1];
          const availability = availabilityByStep[step.id] ?? {};
          const recommended = recommendedByStep[step.id] ?? null;

          return (
            <div key={step.id} className={isOpen ? 'bg-[#FFFDF9]' : 'bg-[#FFFDF9]/60'}>
              <button
                type="button"
                onClick={() => onSelectStep(step.id)}
                className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[#EAE4D8]/35"
                aria-expanded={isOpen}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-bold transition-colors ${
                      isOpen
                        ? 'bg-[#D94E28] text-white'
                        : selectedLabel
                        ? 'bg-[#1B4332] text-[#F4F1EA]'
                        : 'bg-[#EAE4D8] text-[#706B60]'
                    }`}
                  >
                    {selectedLabel && !isOpen ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      `0${idx + 1}`
                    )}
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`truncate text-sm font-bold ${
                        isOpen ? 'text-[#141413]' : 'text-[#3D3A34]'
                      }`}
                    >
                      {SHORT_TITLES[step.id]}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {selectedLabel && (
                    <span className="max-w-[125px] truncate rounded-full bg-[#EAE4D8]/80 px-2.5 py-0.5 text-[11px] font-semibold text-[#141413]">
                      {selectedLabel}
                    </span>
                  )}
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 text-[#D94E28]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#706B60]" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-[#EAE4D8] px-5 pb-4 pt-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#141413]">{step.question}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[#706B60]">
                        {step.subtitle}
                      </p>
                    </div>
                    {step.infoText && (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenInfoStep((prev) => (prev === step.id ? null : step.id))
                        }
                        className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EAE4D8] text-[#3D3A34] transition-colors hover:bg-[#DFD9CC]"
                        aria-label="Info pertanyaan"
                      >
                        <Info className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {openInfoStep === step.id && step.infoText && (
                    <div className="mt-2.5 rounded-xl border border-[#1B4332]/20 bg-[#E3EFE8] px-3 py-2 text-[11px] leading-relaxed text-[#1B4332]">
                      {step.infoText}
                    </div>
                  )}

                  {step.type === 'budget' ? (
                    <div className="mt-3">
                      <div className="rounded-2xl border border-[#DFD9CC] bg-[#F4F1EA] p-3.5">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-[11px] font-medium text-[#706B60]">
                            Batas maksimal
                          </span>
                          <span className="font-mono-nums text-sm font-bold text-[#D94E28]">
                            {activeBudget === null ? 'Tanpa Batas' : `≤ ${formatIdr(activeBudget)}`}
                          </span>
                        </div>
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
                        <div className="mt-1 flex justify-between font-mono-nums text-[10px] text-[#706B60]">
                          <span>{formatIdrShort(BUDGET_MIN)}</span>
                          <span>Rp 2 jt</span>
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
                                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                  selected
                                    ? 'border-[#141413] bg-[#141413] text-[#F4F1EA]'
                                    : 'border-[#DFD9CC] bg-[#FFFDF9] text-[#3D3A34] hover:border-[#C9C1B0]'
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {nextStep && (
                        <button
                          type="button"
                          onClick={() => onSelectStep(nextStep.id)}
                          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#141413] px-4 py-2.5 text-xs font-semibold text-[#F4F1EA] transition-colors hover:bg-[#D94E28]"
                        >
                          Lanjut ke 0{idx + 2} {SHORT_TITLES[nextStep.id]}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {step.options?.map((option) => {
                        const selected = answers[step.id] === option.value;
                        const count = availability[option.value] ?? 1;
                        const disabled = option.value !== 'any' && count === 0;
                        const isSuggested = recommended === option.value && !disabled;

                        return (
                          <button
                            key={option.value}
                            type="button"
                            disabled={disabled}
                            onClick={() => onSelectChoice(step.id, option.value, Boolean(nextStep))}
                            className={`relative flex flex-col items-start rounded-xl border p-2.5 text-left transition-all ${
                              disabled
                                ? 'cursor-not-allowed border-[#EAE4D8] bg-[#F4F1EA]/60 opacity-45'
                                : selected
                                ? 'border-[#D94E28] bg-[#FCECE6]/70 ring-1 ring-[#D94E28]'
                                : 'border-[#DFD9CC] bg-[#F4F1EA]/55 hover:border-[#C9C1B0] hover:bg-[#FFFDF9]'
                            }`}
                          >
                            {isSuggested && (
                              <span className="mb-1 rounded bg-[#1B4332] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wide text-[#F4F1EA]">
                                Saran
                              </span>
                            )}
                            <span className="text-xs font-bold leading-snug text-[#141413]">
                              {option.label}
                            </span>
                            <span className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[#706B60]">
                              {disabled ? '0 kombinasi cocok' : option.description}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer reset bar */}
      <div className="flex items-center justify-between border-t border-[#DFD9CC] bg-[#EAE4D8]/35 px-5 py-3">
        <span className="text-[11px] font-medium text-[#706B60]">
          {answeredCount === 0
            ? 'Klik langkah mana saja untuk mulai'
            : `${answeredCount} dari 8 parameter aktif`}
        </span>
        <button
          type="button"
          onClick={onReset}
          disabled={answeredCount === 0}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#3D3A34] transition-colors hover:bg-[#EAE4D8] hover:text-[#D94E28] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>
    </aside>
  );
}

import React from 'react';
import type { RunningShoe } from '@/lib/types';
import {
  CUSHIONING_LABELS,
  DATA_LAST_UPDATED_ID,
  WEIGHT_REFERENCE_SIZE,
  getPriceTier,
} from '@/lib/format';

interface ShoeSpecMetersProps {
  shoe: RunningShoe;
}

export function ShoeSpecMeters({ shoe }: ShoeSpecMetersProps) {
  const plateLabel =
    shoe.plate === 'carbon'
      ? 'PLAT KARBON'
      : shoe.plate === 'nylon'
      ? 'PLAT NYLON'
      : 'NON-PLAT';

  const weightDescriptor =
    shoe.weightGrams <= 215
      ? 'Sangat Ringan'
      : shoe.weightGrams <= 255
      ? 'Ringan'
      : shoe.weightGrams <= 290
      ? 'Seimbang'
      : 'Kokoh';
  const weightPct = Math.round(
    Math.max(15, Math.min(100, ((340 - shoe.weightGrams) / (340 - 170)) * 100))
  );

  const stackDescriptor = CUSHIONING_LABELS[shoe.cushioning].split(' ')[0];
  const stackPct = Math.round(
    Math.max(18, Math.min(100, ((shoe.stackHeelMm - 20) / (46 - 20)) * 100))
  );

  const dropDescriptor =
    shoe.dropMm <= 4 ? 'Low Drop' : shoe.dropMm <= 8 ? 'Mid Drop' : 'High Drop';
  const dropPct = Math.round(
    Math.max(12, Math.min(100, (shoe.dropMm / 12) * 100))
  );

  const priceTier = getPriceTier(shoe.priceIdr);
  const originDescriptor = shoe.brandOrigin === 'local' ? 'Lokal ID' : 'Global';
  const pricePct = Math.round(
    Math.max(12, Math.min(100, (shoe.priceIdr / 4_500_000) * 100))
  );

  const meters = [
    {
      label: 'Bobot',
      value: `${shoe.weightGrams} g`,
      descriptor: weightDescriptor,
      pct: weightPct,
      barClass: 'bg-[#FF4D1C]',
    },
    {
      label: 'Stack',
      value: `${shoe.stackHeelMm} mm`,
      descriptor: stackDescriptor,
      pct: stackPct,
      barClass: 'bg-[#34D399]',
    },
    {
      label: 'Drop',
      value: `${shoe.dropMm} mm`,
      descriptor: dropDescriptor,
      pct: dropPct,
      barClass: 'bg-[#38BDF8]',
    },
    {
      label: 'Harga',
      value: priceTier.label,
      descriptor: originDescriptor,
      pct: pricePct,
      barClass: 'bg-[#FBBF24]',
    },
  ];

  return (
    <div className="rounded-[24px] bg-[#161618] p-5 text-white ring-1 ring-white/[0.08]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-white/60">
          Telemetri
        </span>
        <span
          className={`rounded-full px-2.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider ${
            shoe.plate === 'carbon'
              ? 'bg-[#FF4D1C]/20 text-[#FF8A66]'
              : shoe.plate === 'nylon'
              ? 'bg-[#38BDF8]/15 text-[#7DD3FC]'
              : 'bg-white/[0.08] text-white/80'
          }`}
        >
          {plateLabel}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {meters.map((meter) => (
          <div key={meter.label}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-medium text-white/75">
                {meter.label}
              </span>
              <span className="shrink-0 font-mono-nums text-xs font-bold text-white">
                {meter.value}
              </span>
            </div>
            <div
              className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10"
              aria-hidden="true"
            >
              <div
                className={`h-full rounded-full ${meter.barClass}`}
                style={{ width: `${meter.pct}%` }}
              />
            </div>
            <div className="mt-1 text-[10px] text-white/60">
              {meter.descriptor}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-1.5 border-t border-white/[0.08] pt-3 text-[11px] text-white/70 sm:grid-cols-2 sm:gap-3">
        <div className="sm:truncate" title={shoe.foamTech}>
          <span className="text-white/50">Busa · </span>
          <span className="font-medium text-white/95">{shoe.foamTech}</span>
        </div>
        <div className="sm:truncate sm:text-right" title={shoe.upperMaterial}>
          <span className="text-white/50">Upper · </span>
          <span className="font-medium text-white/95">{shoe.upperMaterial}</span>
        </div>
      </div>

      <div className="mt-2 font-mono text-[9.5px] text-white/50">
        {WEIGHT_REFERENCE_SIZE} · {DATA_LAST_UPDATED_ID}
      </div>
    </div>
  );
}

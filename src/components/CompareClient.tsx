'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, X, Copy, Check, RotateCcw, Search, ArrowLeftRight } from 'lucide-react';
import { RUNNING_SHOES, getShoeBySlug } from '@/data/categories/running';
import { useCompare } from '@/context/CompareContext';
import { getShopeeLink } from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import {
  ARCH_SUPPORT_LABELS,
  CUSHIONING_LABELS,
  FOOT_WIDTH_LABELS,
  PLATE_LABELS,
  SIZING_FIT_SHORT,
  TERRAIN_LABELS,
  USE_CASE_LABELS,
  formatMm,
  formatPriceApprox,
  formatPriceRange,
  formatWeight,
} from '@/lib/format';
import { ShoeVisual } from './ShoeVisual';
import type { RunningShoe } from '@/lib/types';

interface SpecRow {
  key: string;
  label: string;
  getValue: (shoe: RunningShoe) => string;
  getNumeric?: (shoe: RunningShoe) => number;
  lowerIsBetter?: boolean;
}

const COMPARE_ROWS: SpecRow[] = [
  {
    key: 'price',
    label: 'Kisaran Harga',
    getValue: (s) => formatPriceRange(s),
    getNumeric: (s) => s.priceIdr,
    lowerIsBetter: true,
  },
  {
    key: 'origin',
    label: 'Asal Brand',
    getValue: (s) => (s.brandOrigin === 'local' ? 'Lokal Indonesia' : 'Global'),
  },
  {
    key: 'weight',
    label: 'Berat',
    getValue: (s) => formatWeight(s.weightGrams),
    getNumeric: (s) => s.weightGrams,
    lowerIsBetter: true,
  },
  {
    key: 'drop',
    label: 'Heel-to-Toe Drop',
    getValue: (s) => formatMm(s.dropMm),
  },
  {
    key: 'stack',
    label: 'Stack Tumit',
    getValue: (s) => formatMm(s.stackHeelMm),
  },
  {
    key: 'cushion',
    label: 'Bantalan',
    getValue: (s) => CUSHIONING_LABELS[s.cushioning],
  },
  {
    key: 'plate',
    label: 'Tipe Plat',
    getValue: (s) => PLATE_LABELS[s.plate],
  },
  {
    key: 'arch',
    label: 'Stabilitas',
    getValue: (s) => ARCH_SUPPORT_LABELS[s.archSupport],
  },
  {
    key: 'heavyRunner',
    label: 'Ramah BB > 80 kg',
    getValue: (s) => (s.heavyRunnerFriendly ? 'Ya (Direkomendasikan)' : 'Kurang disarankan'),
  },
  {
    key: 'sizing',
    label: 'Panduan Ukuran',
    getValue: (s) => `${SIZING_FIT_SHORT[s.sizingAdvice.fit]} — ${s.sizingAdvice.noteId}`,
  },
  {
    key: 'width',
    label: 'Lebar Kaki',
    getValue: (s) => s.footWidth.map((w) => FOOT_WIDTH_LABELS[w]).join(', '),
  },
  {
    key: 'terrain',
    label: 'Medan',
    getValue: (s) => s.terrain.map((t) => TERRAIN_LABELS[t]).join(', '),
  },
  {
    key: 'useCases',
    label: 'Tujuan Lari',
    getValue: (s) => s.useCases.map((u) => USE_CASE_LABELS[u]).join(', '),
  },
  {
    key: 'foam',
    label: 'Teknologi Busa',
    getValue: (s) => s.foamTech,
  },
  {
    key: 'upper',
    label: 'Material Upper',
    getValue: (s) => s.upperMaterial,
  },
];

export function CompareClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { compareSlugs, setCompareList, addCompare, removeCompare, clearCompare } = useCompare();

  const [onlyDiff, setOnlyDiff] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);

  const pickerRef = useRef<HTMLDivElement | null>(null);
  const lastIdsParamRef = useRef<string | null | undefined>(undefined);
  const pendingUrlSlugsRef = useRef<string[] | null>(null);

  // Sync external URL ?ids=slug1,slug2 into CompareContext without resurrecting removed shoes
  useEffect(() => {
    const idsParam = searchParams.get('ids');
    if (idsParam === lastIdsParamRef.current) return;
    lastIdsParamRef.current = idsParam;

    if (!idsParam) {
      pendingUrlSlugsRef.current = null;
      return;
    }

    const slugs = Array.from(
      new Set(
        idsParam
          .split(',')
          .map((s) => s.trim())
          .filter((s) => Boolean(getShoeBySlug(s)))
      )
    ).slice(0, 6);

    if (slugs.length > 0) {
      pendingUrlSlugsRef.current = slugs;
      setCompareList(slugs);
    }
  }, [searchParams, setCompareList]);

  // Re-apply initial URL ?ids= once if parent CompareProvider's mount localStorage effect overwrote it
  useEffect(() => {
    const pending = pendingUrlSlugsRef.current;
    if (!pending) return;
    const matches =
      pending.length === compareSlugs.length &&
      pending.every((slug, idx) => compareSlugs[idx] === slug);
    pendingUrlSlugsRef.current = null;
    if (!matches) {
      setCompareList(pending);
    }
  }, [compareSlugs, setCompareList]);

  // Close picker on outside click
  useEffect(() => {
    if (!pickerOpen) return;
    function handlePointerDown(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [pickerOpen]);

  const shoes = useMemo(
    () =>
      compareSlugs
        .map((slug) => getShoeBySlug(slug))
        .filter((s): s is RunningShoe => Boolean(s)),
    [compareSlugs]
  );

  const availableToAdd = useMemo(
    () => RUNNING_SHOES.filter((s) => !compareSlugs.includes(s.slug)),
    [compareSlugs]
  );

  const filteredPickerShoes = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return availableToAdd.slice(0, 12);
    return availableToAdd
      .filter((s) =>
        `${s.brand} ${s.name} ${s.colorway.label} ${
          s.brandOrigin === 'local' ? 'lokal indonesia' : 'global'
        }`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 12);
  }, [availableToAdd, pickerQuery]);

  const syncUrlFromSlugs = (next: string[]) => {
    pendingUrlSlugsRef.current = null;
    const nextIds = next.length > 0 ? next.join(',') : null;
    lastIdsParamRef.current = nextIds;
    router.replace(nextIds ? `/bandingkan/?ids=${nextIds}` : '/bandingkan/', {
      scroll: false,
    });
  };

  const handleAddFromPicker = (slug: string) => {
    if (!slug) return;
    addCompare(slug);
    setPickerQuery('');
    setPickerOpen(false);
    const next = Array.from(new Set([...compareSlugs, slug])).slice(0, 6);
    syncUrlFromSlugs(next);
  };

  const handleRemove = (slug: string) => {
    removeCompare(slug);
    const next = compareSlugs.filter((s) => s !== slug);
    syncUrlFromSlugs(next);
  };

  const handleReset = () => {
    clearCompare();
    syncUrlFromSlugs([]);
  };

  const handleLoadSample = () => {
    const sample = ['asics-novablast-5', 'ortuseight-hyperblast-2-0', 'nike-pegasus-41'];
    setCompareList(sample);
    syncUrlFromSlugs(sample);
  };

  const handleCopyLink = async () => {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
    const url = `${window.location.origin}${basePath}/bandingkan/?ids=${compareSlugs.join(',')}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      trackEvent('share_link', { source: 'compare_page', count: compareSlugs.length });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback no-op
    }
  };

  const visibleRows = useMemo(() => {
    if (!onlyDiff || shoes.length < 2) return COMPARE_ROWS;
    return COMPARE_ROWS.filter((row) => {
      const values = new Set(shoes.map((s) => row.getValue(s)));
      return values.size > 1;
    });
  }, [onlyDiff, shoes]);

  return (
    <main className="mx-auto max-w-7xl bg-white px-4 pb-28 pt-6 sm:px-6 md:pb-24">
      <div className="flex flex-col justify-between gap-4 border-b border-black/[0.06] pb-5 md:flex-row md:items-end">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            Bandingkan
          </h1>
          <span className="font-mono-nums text-lg font-medium text-[#6E6E73]">
            {shoes.length}/6
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`inline-flex h-9 items-center gap-2 rounded-full bg-[#F5F5F7] px-3.5 text-xs font-medium text-[#1D1D1F] ${
              shoes.length < 2 ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
            }`}
          >
            <input
              type="checkbox"
              checked={onlyDiff}
              disabled={shoes.length < 2}
              onChange={(e) => setOnlyDiff(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#FF4D1C] disabled:cursor-not-allowed"
            />
            Perbedaan saja
          </label>

          {shoes.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3.5 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Tersalin' : 'Salin'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-medium text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </>
          )}
        </div>
      </div>

      {/* Searchable shoe combobox */}
      {shoes.length < 6 && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <div ref={pickerRef} className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6E73]" />
            <input
              type="text"
              role="combobox"
              aria-autocomplete="list"
              aria-controls="compare-shoe-listbox"
              value={pickerQuery}
              onFocus={() => setPickerOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setPickerOpen(false);
                  (e.currentTarget as HTMLInputElement).blur();
                } else if (e.key === 'Enter' && pickerOpen && filteredPickerShoes[0]) {
                  e.preventDefault();
                  handleAddFromPicker(filteredPickerShoes[0].slug);
                }
              }}
              onChange={(e) => {
                setPickerQuery(e.target.value);
                setPickerOpen(true);
              }}
              placeholder="Tambah sepatu..."
              aria-label="Cari dan tambah sepatu untuk dibandingkan"
              aria-expanded={pickerOpen}
              className="h-10 w-full rounded-full bg-[#F5F5F7] pl-10 pr-10 text-sm font-medium text-[#1D1D1F] placeholder:text-[#6E6E73] focus:bg-[#EFEFF2] focus:outline-none focus:ring-2 focus:ring-[#FF4D1C]/25"
            />
            {pickerQuery && (
              <button
                type="button"
                onClick={() => setPickerQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#6E6E73] hover:bg-black/[0.06] hover:text-[#1D1D1F]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            {pickerOpen && (
              <div
                id="compare-shoe-listbox"
                role="listbox"
                aria-label="Pilih sepatu untuk dibandingkan"
                className="absolute inset-x-0 top-full z-50 mt-2 max-h-[min(18rem,45dvh)] overflow-y-auto rounded-[22px] bg-white p-1.5 shadow-[0_16px_44px_rgba(0,0,0,0.14)] ring-1 ring-black/[0.06] subtle-scroll"
              >
                {filteredPickerShoes.length === 0 ? (
                  <div className="px-3 py-4 text-center text-xs text-[#6E6E73]">
                    Tidak ada hasil
                  </div>
                ) : (
                  filteredPickerShoes.map((s) => (
                    <button
                      key={s.slug}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleAddFromPicker(s.slug);
                      }}
                      className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition-colors hover:bg-[#F5F5F7]"
                    >
                      <ShoeVisual shoe={s} showShadow={false} className="h-8 w-14 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-[#1D1D1F]">
                            {s.brand} {s.name}
                          </span>
                          {s.brandOrigin === 'local' && (
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#059669]" />
                          )}
                        </div>
                        <div className="font-mono-nums text-[11px] text-[#6E6E73]">
                          {formatPriceApprox(s)} · {formatWeight(s.weightGrams)}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
          {shoes.length === 0 && (
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1D1D1F] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#FF4D1C]"
            >
              <Plus className="h-3.5 w-3.5" />
              Contoh
            </button>
          )}
        </div>
      )}

      {shoes.length === 0 ? (
        <div className="mt-8 rounded-[28px] bg-[#F5F5F7] px-6 py-16 text-center">
          <p className="font-display text-lg font-bold text-[#1D1D1F]">
            Belum ada sepatu dipilih
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link
              href="/katalog"
              className="rounded-full bg-[#1D1D1F] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#FF4D1C]"
            >
              Katalog
            </Link>
            <Link
              href="/mirip"
              className="rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] hover:bg-black/[0.05]"
            >
              Cari Mirip
            </Link>
          </div>
        </div>
      ) : (
        <>
          {shoes.length >= 2 && (
            <div
              className={`mt-4 flex items-center gap-1.5 text-[11px] font-medium text-[#6E6E73] ${
                shoes.length <= 3 ? 'md:hidden' : ''
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-[#86868B]" />
              <span>Geser tabel ke samping untuk membandingkan semua kolom</span>
            </div>
          )}
          <div
            className={`${
              shoes.length >= 2 ? 'mt-2' : 'mt-5'
            } overflow-x-auto rounded-[24px] bg-white ring-1 ring-black/[0.06] subtle-scroll sm:mt-3`}
          >
            <table className="w-full min-w-[440px] border-collapse text-left sm:min-w-[640px]">
              <thead>
                <tr className="border-b border-black/[0.06] bg-[#F5F5F7]/70">
                  <th className="sticky left-0 z-20 w-[108px] min-w-[108px] max-w-[108px] border-r border-black/[0.06] bg-[#F5F5F7] p-3 align-bottom text-[10.5px] font-semibold uppercase tracking-wider text-[#6E6E73] shadow-[6px_0_14px_-4px_rgba(0,0,0,0.08)] sm:w-44 sm:min-w-[176px] sm:max-w-[176px] sm:p-4 sm:text-[11px]">
                    Spek
                  </th>
                  {shoes.map((shoe) => (
                    <th key={shoe.slug} className="min-w-[156px] p-2.5 align-top sm:min-w-[180px] sm:p-4">
                      <div className="relative rounded-[20px] bg-white p-3 ring-1 ring-black/[0.05]">
                        <button
                          type="button"
                          onClick={() => handleRemove(shoe.slug)}
                          className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F7] text-[#6E6E73] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F] sm:h-7 sm:w-7"
                          aria-label={`Hapus ${shoe.name}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        <Link href={`/sepatu/${shoe.slug}`} className="block pt-7 sm:pt-6">
                          <ShoeVisual shoe={shoe} showShadow={false} className="h-20 w-full sm:h-24" />
                          <div className="mt-2 truncate text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                            {shoe.brand}
                          </div>
                          <div className="font-display text-xs font-bold leading-snug text-[#1D1D1F] hover:text-[#FF4D1C] sm:text-sm">
                            {shoe.name}
                          </div>
                        </Link>
                        <div className="mt-2.5">
                          <a
                            href={getShopeeLink(shoe)}
                            target="_blank"
                            rel="noopener noreferrer sponsored"
                            onClick={() =>
                              trackEvent('affiliate_click', {
                                marketplace: 'shopee',
                                slug: shoe.slug,
                                source: 'compare_page',
                              })
                            }
                            className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-full bg-[#FF4D1C] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#E53E10] sm:h-8"
                          >
                            Cek di Shopee
                          </a>
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05]">
                {visibleRows.map((row) => {
                  const numericValues = row.getNumeric ? shoes.map(row.getNumeric) : [];
                  const bestVal =
                    row.getNumeric && shoes.length > 1
                      ? row.lowerIsBetter
                        ? Math.min(...numericValues)
                        : Math.max(...numericValues)
                      : null;

                  return (
                    <tr key={row.key} className="group hover:bg-[#F5F5F7]/60">
                      <td className="sticky left-0 z-10 w-[108px] min-w-[108px] max-w-[108px] border-r border-black/[0.06] bg-white p-3 text-[11px] font-semibold text-[#424245] shadow-[6px_0_14px_-4px_rgba(0,0,0,0.06)] group-hover:bg-[#F5F5F7] sm:w-44 sm:min-w-[176px] sm:max-w-[176px] sm:p-4 sm:text-xs">
                        {row.label}
                      </td>
                      {shoes.map((shoe) => {
                        const val = row.getValue(shoe);
                        const isBest =
                          bestVal !== null &&
                          row.getNumeric &&
                          row.getNumeric(shoe) === bestVal &&
                          new Set(numericValues).size > 1;
                        return (
                          <td
                            key={shoe.slug}
                            className={`p-3 text-xs sm:p-4 ${
                              row.getNumeric ? 'font-mono-nums' : ''
                            } ${isBest ? 'font-bold text-[#FF4D1C]' : 'font-medium text-[#1D1D1F]'}`}
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}

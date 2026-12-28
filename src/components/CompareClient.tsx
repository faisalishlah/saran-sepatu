'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, X, Copy, Check, RotateCcw, Search } from 'lucide-react';
import { RUNNING_SHOES, getShoeBySlug } from '@/data/categories/running';
import { useCompare } from '@/context/CompareContext';
import { getShopeeLink, getTikTokShopLink, getTokopediaLink } from '@/lib/affiliate';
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

  // Sync URL ?ids=slug1,slug2 into CompareContext once mounted
  useEffect(() => {
    const idsParam = searchParams.get('ids');
    if (idsParam) {
      const slugs = idsParam
        .split(',')
        .map((s) => s.trim())
        .filter((s) => Boolean(getShoeBySlug(s)));
      if (slugs.length > 0) {
        setCompareList(slugs);
      }
    }
  }, [searchParams, setCompareList]);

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
        `${s.brand} ${s.name} ${s.brandOrigin === 'local' ? 'lokal indonesia' : 'global'}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 12);
  }, [availableToAdd, pickerQuery]);

  const handleAddFromPicker = (slug: string) => {
    if (!slug) return;
    addCompare(slug);
    setPickerQuery('');
    setPickerOpen(false);
    const next = Array.from(new Set([...compareSlugs, slug])).slice(0, 6);
    router.replace(`/bandingkan/?ids=${next.join(',')}`, { scroll: false });
  };

  const handleRemove = (slug: string) => {
    removeCompare(slug);
    const next = compareSlugs.filter((s) => s !== slug);
    router.replace(next.length > 0 ? `/bandingkan/?ids=${next.join(',')}` : '/bandingkan', {
      scroll: false,
    });
  };

  const handleCopyLink = async () => {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
    const url = `${window.location.origin}${basePath}/bandingkan/?ids=${compareSlugs.join(',')}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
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
    <main className="mx-auto max-w-7xl bg-white px-4 pb-24 pt-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-black/[0.06] pb-5 md:flex-row md:items-end">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            Bandingkan
          </h1>
          <span className="font-mono-nums text-lg font-medium text-[#86868B]">
            {shoes.length}/6
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-[#F5F5F7] px-3.5 text-xs font-medium text-[#1D1D1F]">
            <input
              type="checkbox"
              checked={onlyDiff}
              onChange={(e) => setOnlyDiff(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#FF4D1C]"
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
                onClick={() => {
                  clearCompare();
                  router.replace('/bandingkan', { scroll: false });
                }}
                className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-medium text-[#86868B] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]"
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
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]" />
            <input
              type="text"
              value={pickerQuery}
              onFocus={() => setPickerOpen(true)}
              onBlur={() => setTimeout(() => setPickerOpen(false), 180)}
              onChange={(e) => {
                setPickerQuery(e.target.value);
                setPickerOpen(true);
              }}
              placeholder="Tambah sepatu..."
              aria-label="Cari dan tambah sepatu untuk dibandingkan"
              className="h-10 w-full rounded-full bg-[#F5F5F7] pl-10 pr-4 text-sm font-medium text-[#1D1D1F] placeholder:text-[#86868B] focus:bg-[#EFEFF2] focus:outline-none focus:ring-2 focus:ring-[#FF4D1C]/25"
            />
            {pickerOpen && (
              <div className="absolute inset-x-0 top-full z-20 mt-2 max-h-72 overflow-y-auto rounded-[22px] bg-white p-1.5 shadow-[0_16px_44px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.06] subtle-scroll">
                {filteredPickerShoes.length === 0 ? (
                  <div className="px-3 py-4 text-center text-xs text-[#86868B]">
                    Tidak ada hasil
                  </div>
                ) : (
                  filteredPickerShoes.map((s) => (
                    <button
                      key={s.slug}
                      type="button"
                      onMouseDown={() => handleAddFromPicker(s.slug)}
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
                        <div className="font-mono-nums text-[11px] text-[#86868B]">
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
              onClick={() => {
                const sample = ['asics-novablast-5', 'ortuseight-hyperblast-2-0', 'nike-pegasus-41'];
                setCompareList(sample);
                router.replace(`/bandingkan/?ids=${sample.join(',')}`, { scroll: false });
              }}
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
              className="rounded-full bg-[#1D1D1F] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#FF4D1C]"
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
          <div className="mt-5 overflow-x-auto rounded-[24px] bg-white ring-1 ring-black/[0.06] subtle-scroll sm:mt-6">
            <table className="w-full min-w-[480px] border-collapse text-left sm:min-w-[640px]">
              <thead>
                <tr className="border-b border-black/[0.06] bg-[#F5F5F7]/70">
                  <th className="sticky left-0 z-20 w-28 bg-[#F5F5F7] p-3 align-bottom text-[10.5px] font-semibold uppercase tracking-wider text-[#86868B] shadow-[4px_0_10px_rgba(0,0,0,0.04)] sm:static sm:w-44 sm:p-4 sm:text-[11px] sm:shadow-none">
                    Spek
                  </th>
                  {shoes.map((shoe) => (
                    <th key={shoe.slug} className="min-w-[165px] p-3 align-top sm:min-w-[180px] sm:p-4">
                      <div className="relative rounded-[20px] bg-white p-3 ring-1 ring-black/[0.05]">
                        <button
                          type="button"
                          onClick={() => handleRemove(shoe.slug)}
                          className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#F5F5F7] text-[#86868B] hover:bg-[#E8E8ED] hover:text-[#1D1D1F]"
                          aria-label={`Hapus ${shoe.name}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        <Link href={`/sepatu/${shoe.slug}`} className="block">
                          <ShoeVisual shoe={shoe} showShadow={false} className="h-20 w-full sm:h-24" />
                          <div className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                            {shoe.brand}
                          </div>
                          <div className="font-display text-xs font-bold text-[#1D1D1F] hover:text-[#FF4D1C] sm:text-sm">
                            {shoe.name}
                          </div>
                        </Link>
                        <div className="mt-2.5 grid grid-cols-3 gap-1">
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
                            className="inline-flex h-7 items-center justify-center gap-0.5 rounded-full bg-[#FF4D1C] px-1.5 text-[9.5px] font-semibold text-white"
                          >
                            Shopee
                          </a>
                          <a
                            href={getTokopediaLink(shoe)}
                            target="_blank"
                            rel="noopener noreferrer sponsored"
                            onClick={() =>
                              trackEvent('affiliate_click', {
                                marketplace: 'tokopedia',
                                slug: shoe.slug,
                                source: 'compare_page',
                              })
                            }
                            className="inline-flex h-7 items-center justify-center rounded-full bg-[#F5F5F7] px-1.5 text-[9.5px] font-semibold text-[#1D1D1F]"
                          >
                            Tokped
                          </a>
                          <a
                            href={getTikTokShopLink(shoe)}
                            target="_blank"
                            rel="noopener noreferrer sponsored"
                            onClick={() =>
                              trackEvent('affiliate_click', {
                                marketplace: 'tiktok',
                                slug: shoe.slug,
                                source: 'compare_page',
                              })
                            }
                            className="inline-flex h-7 items-center justify-center rounded-full bg-[#1D1D1F] px-1.5 text-[9.5px] font-semibold text-white"
                          >
                            TikTok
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
                      <td className="sticky left-0 z-10 bg-white p-3 text-[11px] font-medium text-[#86868B] shadow-[4px_0_10px_rgba(0,0,0,0.03)] group-hover:bg-[#F5F5F7] sm:static sm:p-4 sm:text-xs sm:shadow-none">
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

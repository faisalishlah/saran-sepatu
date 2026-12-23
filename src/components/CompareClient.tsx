'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, X, Copy, Check, ExternalLink, RotateCcw } from 'lucide-react';
import { RUNNING_SHOES, getShoeBySlug } from '@/data/categories/running';
import { useCompare } from '@/context/CompareContext';
import { getShopeeLink, getTikTokShopLink } from '@/lib/affiliate';
import { trackEvent } from '@/lib/analytics';
import {
  ARCH_SUPPORT_LABELS,
  CUSHIONING_LABELS,
  FOOT_WIDTH_LABELS,
  PLATE_LABELS,
  TERRAIN_LABELS,
  USE_CASE_LABELS,
  formatIdr,
  formatMm,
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
    label: 'Estimasi Harga',
    getValue: (s) => formatIdr(s.priceIdr),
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
  const [pickerValue, setPickerValue] = useState('');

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

  const handleAddFromPicker = (slug: string) => {
    if (!slug) return;
    addCompare(slug);
    setPickerValue('');
    const next = Array.from(new Set([...compareSlugs, slug])).slice(0, 6);
    router.replace(`/bandingkan?ids=${next.join(',')}`, { scroll: false });
  };

  const handleRemove = (slug: string) => {
    removeCompare(slug);
    const next = compareSlugs.filter((s) => s !== slug);
    router.replace(next.length > 0 ? `/bandingkan?ids=${next.join(',')}` : '/bandingkan', {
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
    <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-5 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#111318] sm:text-3xl">
            Bandingkan Sepatu
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Bandingkan hingga 6 sepatu lari secara berdampingan lengkap dengan harga dan spesifikasi teknis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#334155]">
            <input
              type="checkbox"
              checked={onlyDiff}
              onChange={(e) => setOnlyDiff(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#FF4D1C]"
            />
            Hanya tampilkan perbedaan
          </label>

          {shoes.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#111318] transition-colors hover:bg-[#F1F5F9]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#047857]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Tautan Disalin' : 'Salin Tautan'}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearCompare();
                  router.replace('/bandingkan', { scroll: false });
                }}
                className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold text-[#64748B] hover:bg-[#E2E8F0]/60 hover:text-[#111318]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Bersihkan
              </button>
            </>
          )}
        </div>
      </div>

      {/* Add shoe inline control */}
      {shoes.length < 6 && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:max-w-sm">
            <select
              value={pickerValue}
              onChange={(e) => handleAddFromPicker(e.target.value)}
              className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-sm font-medium text-[#111318] focus:border-[#FF4D1C] focus:outline-none"
              aria-label="Tambah sepatu untuk dibandingkan"
            >
              <option value="">+ Tambah sepatu ke tabel perbandingan...</option>
              {availableToAdd.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.brand} {s.name} ({s.brandOrigin === 'local' ? 'Lokal' : 'Global'})
                </option>
              ))}
            </select>
          </div>
          {shoes.length === 0 && (
            <button
              type="button"
              onClick={() => {
                const sample = ['asics-novablast-5', 'ortuseight-hyperblast-2-0', 'nike-pegasus-41'];
                setCompareList(sample);
                router.replace(`/bandingkan?ids=${sample.join(',')}`, { scroll: false });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#111318] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#FF4D1C] hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Coba Contoh Perbandingan
            </button>
          )}
        </div>
      )}

      {shoes.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-[#E5E7EB] bg-white px-6 py-16 text-center">
          <p className="font-display text-lg font-bold text-[#111318]">
            Belum ada sepatu yang dipilih untuk dibandingkan
          </p>
          <p className="mt-1 text-sm text-[#64748B]">
            Pilih dari menu dropdown di atas atau tambahkan sepatu dari halaman Katalog &amp; Cari Mirip.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link
              href="/katalog"
              className="rounded-xl bg-[#111318] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#FF4D1C] hover:text-white"
            >
              Jelajahi Katalog
            </Link>
            <Link
              href="/mirip"
              className="rounded-xl border border-[#E5E7EB] bg-white px-5 py-2.5 text-sm font-semibold text-[#111318] hover:bg-[#F1F5F9]"
            >
              Cari Sepatu Mirip
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-3xl border border-[#E5E7EB] bg-white shadow-[0_8px_28px_rgba(15,23,42,0.04)] subtle-scroll">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F8F9FB]">
                <th className="w-44 p-4 align-bottom text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Spesifikasi
                </th>
                {shoes.map((shoe) => (
                  <th key={shoe.slug} className="min-w-[180px] p-4 align-top">
                    <div className="relative rounded-2xl border border-[#E5E7EB] bg-white p-3">
                      <button
                        type="button"
                        onClick={() => handleRemove(shoe.slug)}
                        className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#F1F5F9] text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#111318]"
                        aria-label={`Hapus ${shoe.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                      <Link href={`/sepatu/${shoe.slug}`} className="block">
                        <ShoeVisual shoe={shoe} showShadow={false} className="h-24 w-full" />
                        <div className="mt-2 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                          {shoe.brand}
                        </div>
                        <div className="font-display text-sm font-bold text-[#111318] hover:text-[#FF4D1C]">
                          {shoe.name}
                        </div>
                      </Link>
                      <div className="mt-2.5 grid grid-cols-2 gap-1">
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
                          className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#FF4D1C] px-2 py-1.5 text-[10px] font-semibold text-white"
                        >
                          Shopee
                          <ExternalLink className="h-2.5 w-2.5" />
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
                          className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#111318] px-2 py-1.5 text-[10px] font-semibold text-white"
                        >
                          TikTok
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {visibleRows.map((row) => {
                const numericValues = row.getNumeric ? shoes.map(row.getNumeric) : [];
                const bestVal =
                  row.getNumeric && shoes.length > 1
                    ? row.lowerIsBetter
                      ? Math.min(...numericValues)
                      : Math.max(...numericValues)
                    : null;

                return (
                  <tr key={row.key} className="hover:bg-[#F1F5F9]/75">
                    <td className="p-4 text-xs font-semibold text-[#64748B]">{row.label}</td>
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
                          className={`p-4 text-xs ${
                            row.getNumeric ? 'font-mono-nums' : ''
                          } ${isBest ? 'font-bold text-[#111318]' : 'font-medium text-[#334155]'}`}
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{val}</span>
                            {isBest && (
                              <span className="rounded-full border border-[#10B981]/30 bg-[#10B981]/15 px-1.5 py-0.5 font-sans text-[9px] font-extrabold uppercase text-[#047857]">
                                {row.key === 'price' ? 'Termurah' : 'Teringan'}
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

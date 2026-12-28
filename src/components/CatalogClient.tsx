'use client';

import React, { useMemo, useState, useEffect, useDeferredValue } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Search,
  SlidersHorizontal,
  X,
  Scale,
  Check,
  Shuffle,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  List,
} from 'lucide-react';
import { RUNNING_SHOES, getAllBrands } from '@/data/categories/running';
import { RUNNING_GUIDES } from '@/data/guides';
import type {
  ArchSupport,
  BrandOrigin,
  Cushioning,
  FootWidth,
  PlateType,
  RunningShoe,
  Terrain,
  UseCase,
} from '@/lib/types';
import {
  ARCH_SUPPORT_LABELS,
  CUSHIONING_LABELS,
  DATA_LAST_UPDATED_ID,
  FOOT_WIDTH_LABELS,
  PLATE_LABELS,
  PRICE_DISCLAIMER_SHORT,
  SIZING_FIT_SHORT,
  TERRAIN_LABELS,
  USE_CASE_LABELS,
  formatIdrShort,
  formatMm,
  formatPriceApprox,
  formatPriceRange,
  formatWeight,
  getPriceTier,
} from '@/lib/format';
import { trackEvent } from '@/lib/analytics';
import { ShoeVisual } from './ShoeVisual';
import { ShoeDetailModal } from './ShoeDetailModal';
import { useCompare } from '@/context/CompareContext';

type SortKey = 'popular' | 'price_asc' | 'price_desc' | 'weight_asc' | 'drop_asc' | 'stack_desc';
const PAGE_SIZE = 24;

interface FilterGroupProps {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

function FilterGroup({ title, defaultOpen = true, children }: FilterGroupProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[#E5E7EB] py-3.5 first:pt-0 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="flex w-full items-center justify-between text-left text-xs font-bold uppercase tracking-wider text-[#334155]"
      >
        <span>{title}</span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 text-[#64748B]" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
        )}
      </button>
      {open && <div className="mt-2.5">{children}</div>}
    </div>
  );
}

export function CatalogClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isInCompare, toggleCompare } = useCompare();

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('popular');
  const [origin, setOrigin] = useState<BrandOrigin | ''>('');
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [terrain, setTerrain] = useState<Terrain | ''>('');
  const [useCase, setUseCase] = useState<UseCase | ''>('');
  const [maxPrice, setMaxPrice] = useState<number>(4_500_000);
  const [heavyOnly, setHeavyOnly] = useState<boolean>(false);
  const [footWidth, setFootWidth] = useState<FootWidth | ''>('');
  const [archSupport, setArchSupport] = useState<ArchSupport | ''>('');
  const [cushioning, setCushioning] = useState<Cushioning | ''>('');
  const [plate, setPlate] = useState<PlateType | ''>('');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [viewMode, setViewMode] = useState<'grid' | 'index'>('grid');

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [activeShoe, setActiveShoe] = useState<RunningShoe | null>(null);

  const deferredQuery = useDeferredValue(query);
  const deferredMaxPrice = useDeferredValue(maxPrice);

  const allBrands = useMemo(() => getAllBrands(), []);

  useEffect(() => {
    if (!mobileFilterOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileFilterOpen]);

  // Initialize filters from URL search params (handoff from Finder)
  useEffect(() => {
    const t = searchParams.get('terrain') as Terrain | null;
    const u = searchParams.get('use') as UseCase | null;
    const mp = searchParams.get('maxPrice');
    const hv = searchParams.get('heavy');
    const w = searchParams.get('width') as FootWidth | null;
    const a = searchParams.get('arch') as ArchSupport | null;
    const c = searchParams.get('cushion') as Cushioning | null;
    const p = searchParams.get('plate') as PlateType | null;
    const o = searchParams.get('origin') as BrandOrigin | null;
    const b = searchParams.get('brand');
    const q = searchParams.get('q');
    const v = searchParams.get('view');

    if (t && ['road', 'trail', 'track'].includes(t)) setTerrain(t);
    if (u && ['daily', 'recovery', 'tempo', 'race', 'allrounder'].includes(u)) setUseCase(u);
    if (mp && !Number.isNaN(Number(mp))) setMaxPrice(Number(mp));
    if (hv === '1' || hv === 'true') setHeavyOnly(true);
    if (w && ['narrow', 'normal', 'wide'].includes(w)) setFootWidth(w);
    if (a && ['neutral', 'stability'].includes(a)) setArchSupport(a);
    if (c && ['plush', 'balanced', 'firm'].includes(c)) setCushioning(c);
    if (p && ['none', 'nylon', 'carbon'].includes(p)) setPlate(p);
    if (o && ['local', 'global'].includes(o)) setOrigin(o);
    if (b) setSelectedBrands([b]);
    if (q) setQuery(q);
    if (v === 'index') setViewMode('index');
  }, [searchParams]);

  // Reset pagination whenever active filters/sort/query change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [deferredQuery, sortBy, origin, selectedBrands, terrain, useCase, deferredMaxPrice, heavyOnly, footWidth, archSupport, cushioning, plate]);

  const toggleBrand = (brand: string) => {
    setSelectedBrands((prev) =>
      prev.includes(brand) ? prev.filter((item) => item !== brand) : [...prev, brand]
    );
  };

  const resetAllFilters = () => {
    setQuery('');
    setOrigin('');
    setSelectedBrands([]);
    setTerrain('');
    setUseCase('');
    setMaxPrice(4_500_000);
    setHeavyOnly(false);
    setFootWidth('');
    setArchSupport('');
    setCushioning('');
    setPlate('');
    setSortBy('popular');
    setVisibleCount(PAGE_SIZE);
    router.replace('/katalog');
  };

  const filteredShoes = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();

    const list = RUNNING_SHOES.filter((shoe) => {
      if (origin && shoe.brandOrigin !== origin) return false;
      if (selectedBrands.length > 0 && !selectedBrands.includes(shoe.brand)) return false;
      if (terrain && !shoe.terrain.includes(terrain)) return false;
      if (useCase && !shoe.useCases.includes(useCase)) return false;
      if (shoe.priceIdr > deferredMaxPrice) return false;
      if (heavyOnly && !shoe.heavyRunnerFriendly) return false;
      if (footWidth && !shoe.footWidth.includes(footWidth)) return false;
      if (archSupport && shoe.archSupport !== archSupport) return false;
      if (cushioning && shoe.cushioning !== cushioning) return false;
      if (plate && shoe.plate !== plate) return false;

      if (q) {
        const hay = `${shoe.brand} ${shoe.name} ${shoe.foamTech} ${
          shoe.brandOrigin === 'local' ? 'lokal indonesia' : 'global'
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      switch (sortBy) {
        case 'price_asc':
          return a.priceIdr - b.priceIdr;
        case 'price_desc':
          return b.priceIdr - a.priceIdr;
        case 'weight_asc':
          return a.weightGrams - b.weightGrams;
        case 'drop_asc':
          return a.dropMm - b.dropMm;
        case 'stack_desc':
          return b.stackHeelMm - a.stackHeelMm;
        case 'popular':
        default:
          return b.popularityScore - a.popularityScore;
      }
    });
  }, [deferredQuery, origin, selectedBrands, terrain, useCase, deferredMaxPrice, heavyOnly, footWidth, archSupport, cushioning, plate, sortBy]);

  const visibleShoes = useMemo(
    () => filteredShoes.slice(0, visibleCount),
    [filteredShoes, visibleCount]
  );

  const activeFilterCount =
    (origin ? 1 : 0) +
    selectedBrands.length +
    (terrain ? 1 : 0) +
    (useCase ? 1 : 0) +
    (maxPrice < 4_500_000 ? 1 : 0) +
    (heavyOnly ? 1 : 0) +
    (footWidth ? 1 : 0) +
    (archSupport ? 1 : 0) +
    (cushioning ? 1 : 0) +
    (plate ? 1 : 0);

  const renderFilterSidebarContent = () => (
    <div>
      {/* 1. Asal Brand */}
      <FilterGroup title="Asal Brand">
        <div className="flex flex-wrap gap-1.5">
          {[
            { value: '', label: 'Semua' },
            { value: 'local', label: 'Lokal ID' },
            { value: 'global', label: 'Global' },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => setOrigin(opt.value as BrandOrigin | '')}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                origin === opt.value
                  ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                  : 'border-[#E5E7EB] bg-white text-[#334155] hover:border-[#CBD5E1]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* 2. Medan */}
      <FilterGroup title="Medan Lari">
        <div className="flex flex-wrap gap-1.5">
          {(['', 'road', 'trail', 'track'] as const).map((t) => (
            <button
              key={t || 'all'}
              type="button"
              onClick={() => setTerrain(t)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                terrain === t
                  ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                  : 'border-[#E5E7EB] bg-white text-[#334155] hover:border-[#CBD5E1]'
              }`}
            >
              {t ? TERRAIN_LABELS[t].split(' / ')[0] : 'Semua'}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* 3. Tujuan Lari */}
      <FilterGroup title="Tujuan Lari">
        <div className="flex flex-wrap gap-1.5">
          {(['', 'daily', 'recovery', 'tempo', 'race', 'allrounder'] as const).map((u) => (
            <button
              key={u || 'all'}
              type="button"
              onClick={() => setUseCase(u)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                useCase === u
                  ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                  : 'border-[#E5E7EB] bg-white text-[#334155] hover:border-[#CBD5E1]'
              }`}
            >
              {u ? USE_CASE_LABELS[u] : 'Semua'}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* 4. Rentang Harga */}
      <FilterGroup title="Kisaran Harga Maksimal">
        <div className="flex items-center justify-between text-xs font-mono-nums">
          <span className="text-[#64748B]">Batas</span>
          <span className="font-bold text-[#FF4D1C]">
            {maxPrice >= 4_500_000 ? 'Tanpa batas' : `≤ ~${formatIdrShort(maxPrice)}`}
          </span>
        </div>
        <input
          type="range"
          min={250_000}
          max={4_500_000}
          step={50_000}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="budget-slider mt-2 w-full"
          aria-label="Filter kisaran harga maksimal"
        />
      </FilterGroup>

      {/* 4b. Postur & Sendi */}
      <FilterGroup title="Postur & Sendi">
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] px-3 py-2 text-xs font-semibold text-[#111318] transition-colors hover:border-sky-300">
          <input
            type="checkbox"
            checked={heavyOnly}
            onChange={(e) => setHeavyOnly(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-[#CBD5E1] accent-[#0284C7]"
          />
          <span>Ramah BB &gt; 80 kg / Aman Lutut</span>
        </label>
      </FilterGroup>

      {/* 5. Tipe Plat */}
      <FilterGroup title="Tipe Plat">
        <div className="flex flex-wrap gap-1.5">
          {(['', 'none', 'nylon', 'carbon'] as const).map((p) => (
            <button
              key={p || 'all'}
              type="button"
              onClick={() => setPlate(p)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                plate === p
                  ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                  : 'border-[#E5E7EB] bg-white text-[#334155] hover:border-[#CBD5E1]'
              }`}
            >
              {p ? PLATE_LABELS[p] : 'Semua'}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* 6. Bantalan */}
      <FilterGroup title="Sensasi Bantalan" defaultOpen={false}>
        <div className="flex flex-wrap gap-1.5">
          {(['', 'plush', 'balanced', 'firm'] as const).map((c) => (
            <button
              key={c || 'all'}
              type="button"
              onClick={() => setCushioning(c)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                cushioning === c
                  ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                  : 'border-[#E5E7EB] bg-white text-[#334155] hover:border-[#CBD5E1]'
              }`}
            >
              {c ? CUSHIONING_LABELS[c].split(' ')[0] : 'Semua'}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* 7. Lebar Kaki */}
      <FilterGroup title="Lebar Kaki" defaultOpen={false}>
        <div className="flex flex-wrap gap-1.5">
          {(['', 'narrow', 'normal', 'wide'] as const).map((w) => (
            <button
              key={w || 'all'}
              type="button"
              onClick={() => setFootWidth(w)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                footWidth === w
                  ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                  : 'border-[#E5E7EB] bg-white text-[#334155] hover:border-[#CBD5E1]'
              }`}
            >
              {w ? FOOT_WIDTH_LABELS[w] : 'Semua'}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* 8. Stabilitas */}
      <FilterGroup title="Stabilitas Kaki" defaultOpen={false}>
        <div className="flex flex-wrap gap-1.5">
          {(['', 'neutral', 'stability'] as const).map((a) => (
            <button
              key={a || 'all'}
              type="button"
              onClick={() => setArchSupport(a)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                archSupport === a
                  ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                  : 'border-[#E5E7EB] bg-white text-[#334155] hover:border-[#CBD5E1]'
              }`}
            >
              {a ? ARCH_SUPPORT_LABELS[a] : 'Semua'}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* 9. Brand */}
      <FilterGroup title="Brand" defaultOpen={false}>
        <div className="max-h-52 space-y-1 overflow-y-auto pr-1 subtle-scroll">
          {allBrands.map((brand) => {
            const checked = selectedBrands.includes(brand);
            return (
              <label
                key={brand}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs text-[#334155] hover:bg-[#F1F5F9]"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleBrand(brand)}
                  className="h-3.5 w-3.5 rounded border-[#CBD5E1] accent-[#FF4D1C]"
                />
                <span className={checked ? 'font-semibold text-[#111318]' : ''}>{brand}</span>
              </label>
            );
          })}
        </div>
      </FilterGroup>
    </div>
  );

  return (
    <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6">
      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-1.5 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#10B981]" />
            <span className="leading-snug">
              Kurasi Run Lab ID · {RUNNING_SHOES.length} Model · {allBrands.length} Brand · Update {DATA_LAST_UPDATED_ID}
            </span>
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#111318] sm:text-3xl">
            Katalog Sepatu Lari
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Menampilkan <strong className="font-mono-nums text-[#111318]">{filteredShoes.length}</strong> dari{' '}
            {RUNNING_SHOES.length} sepatu terkurasi · {PRICE_DISCLAIMER_SHORT}.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, brand, busa..."
              className="w-full rounded-xl border border-[#E5E7EB] bg-white py-2 pl-9 pr-3 text-sm text-[#111318] placeholder:text-[#94A3B8] focus:border-[#FF4D1C] focus:outline-none"
            />
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-9 min-w-[140px] flex-1 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#111318] focus:border-[#FF4D1C] focus:outline-none sm:flex-none"
              aria-label="Urutkan katalog"
            >
              <option value="popular">Urutkan: Terpopuler</option>
              <option value="price_asc">Harga Termurah</option>
              <option value="price_desc">Harga Termahal</option>
              <option value="weight_asc">Paling Ringan</option>
              <option value="drop_asc">Drop Terendah</option>
              <option value="stack_desc">Stack Tertinggi</option>
            </select>

            <div
              className="inline-flex h-9 shrink-0 items-center rounded-xl border border-[#E5E7EB] bg-white p-0.5"
              role="group"
              aria-label="Mode tampilan katalog"
            >
              <button
                type="button"
                onClick={() => {
                  setViewMode('grid');
                  trackEvent('catalog_view_mode', { mode: 'grid' });
                }}
                aria-pressed={viewMode === 'grid'}
                className={`inline-flex h-full items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[#111318] text-white'
                    : 'text-[#64748B] hover:text-[#111318]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Kartu</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('index');
                  trackEvent('catalog_view_mode', { mode: 'index' });
                }}
                aria-pressed={viewMode === 'index'}
                className={`inline-flex h-full items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-colors ${
                  viewMode === 'index'
                    ? 'bg-[#111318] text-white'
                    : 'text-[#64748B] hover:text-[#111318]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>Indeks</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-xs font-semibold text-[#111318] lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
          </div>
        </div>
      </div>

      {/* Quick SEO Guide Links Strip */}
      <div className="mt-3 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar sm:flex-wrap">
        <span className="shrink-0 font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#64748B]">
          Panduan:
        </span>
        {RUNNING_GUIDES.map((guide) => (
          <Link
            key={guide.slug}
            href={`/panduan/${guide.slug}`}
            className="inline-flex shrink-0 items-center rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155] transition-colors hover:border-[#FF4D1C]/50 hover:bg-[#FFF1ED] hover:text-[#FF4D1C]"
          >
            {guide.shortTitle}
          </Link>
        ))}
      </div>

      {/* Active filter pills */}
      {activeFilterCount > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {origin && (
            <button
              type="button"
              onClick={() => setOrigin('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#111318] px-2.5 py-1 text-xs font-semibold text-white"
            >
              {origin === 'local' ? 'Brand Lokal' : 'Brand Global'}
              <X className="h-3 w-3" />
            </button>
          )}
          {terrain && (
            <button
              type="button"
              onClick={() => setTerrain('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#FF4D1C]/10 px-2.5 py-1 text-xs font-semibold text-[#FF4D1C]"
            >
              {TERRAIN_LABELS[terrain]}
              <X className="h-3 w-3" />
            </button>
          )}
          {useCase && (
            <button
              type="button"
              onClick={() => setUseCase('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#FF4D1C]/10 px-2.5 py-1 text-xs font-semibold text-[#FF4D1C]"
            >
              {USE_CASE_LABELS[useCase]}
              <X className="h-3 w-3" />
            </button>
          )}
          {plate && (
            <button
              type="button"
              onClick={() => setPlate('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#111318] px-2.5 py-1 text-xs font-semibold text-white"
            >
              {PLATE_LABELS[plate]}
              <X className="h-3 w-3" />
            </button>
          )}
          {maxPrice < 4_500_000 && (
            <button
              type="button"
              onClick={() => setMaxPrice(4_500_000)}
              className="inline-flex items-center gap-1 rounded-full bg-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#111318]"
            >
              ≤ ~{formatIdrShort(maxPrice)}
              <X className="h-3 w-3" />
            </button>
          )}
          {heavyOnly && (
            <button
              type="button"
              onClick={() => setHeavyOnly(false)}
              className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800"
            >
              Ramah BB &gt;80kg
              <X className="h-3 w-3" />
            </button>
          )}
          {footWidth && (
            <button
              type="button"
              onClick={() => setFootWidth('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#111318]"
            >
              Lebar: {FOOT_WIDTH_LABELS[footWidth]}
              <X className="h-3 w-3" />
            </button>
          )}
          {archSupport && (
            <button
              type="button"
              onClick={() => setArchSupport('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#111318]"
            >
              {ARCH_SUPPORT_LABELS[archSupport]}
              <X className="h-3 w-3" />
            </button>
          )}
          {cushioning && (
            <button
              type="button"
              onClick={() => setCushioning('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#111318]"
            >
              {CUSHIONING_LABELS[cushioning]}
              <X className="h-3 w-3" />
            </button>
          )}
          {selectedBrands.map((brand) => (
            <button
              key={brand}
              type="button"
              onClick={() => toggleBrand(brand)}
              className="inline-flex items-center gap-1 rounded-full bg-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#111318]"
            >
              {brand}
              <X className="h-3 w-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={resetAllFilters}
            className="ml-1 text-xs font-semibold text-[#64748B] hover:text-[#111318] hover:underline"
          >
            Reset semua
          </button>
        </div>
      )}

      {/* Main layout: Sidebar + Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-20 rounded-2xl border border-[#E5E7EB] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-bold text-[#111318]">Filter</span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs font-semibold text-[#FF4D1C] hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
            {renderFilterSidebarContent()}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {filteredShoes.length === 0 ? (
            <div className="rounded-3xl border border-[#E5E7EB] bg-white px-6 py-16 text-center">
              <p className="font-display text-lg font-bold text-[#111318]">
                Tidak ada sepatu yang sesuai filter ini
              </p>
              <p className="mt-1 text-sm text-[#64748B]">
                Longgarkan batas harga atau reset salah satu filter untuk melihat opsi lain.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-5 rounded-xl bg-[#111318] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#FF4D1C] hover:text-white"
              >
                Reset Semua Filter
              </button>
            </div>
          ) : (
            <>
              {viewMode === 'index' ? (
                <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_6px_24px_rgba(15,23,42,0.04)]">
                  {/* Desktop column header */}
                  <div className="hidden border-b border-[#E5E7EB] bg-[#F8F9FB] px-4 py-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#64748B] md:grid md:grid-cols-12 md:gap-3">
                    <div className="col-span-4">Model &amp; Brand</div>
                    <div className="col-span-2">Kisaran Harga</div>
                    <div className="col-span-1">Bobot</div>
                    <div className="col-span-2">Drop / Stack</div>
                    <div className="col-span-2">Karakter</div>
                    <div className="col-span-1 text-right">Aksi</div>
                  </div>

                  <div className="divide-y divide-[#F1F5F9]">
                    {visibleShoes.map((shoe) => {
                      const compared = isInCompare(shoe.slug);
                      const tier = getPriceTier(shoe.priceIdr);
                      return (
                        <div
                          key={shoe.id}
                          className="group relative flex items-center gap-2.5 border-l-2 border-l-transparent px-3 py-2.5 transition-colors hover:border-l-[#FF4D1C] hover:bg-[#F8F9FB] md:grid md:grid-cols-12 md:gap-3 md:px-4"
                        >
                          {/* Model & Brand */}
                          <button
                            type="button"
                            onClick={() => setActiveShoe(shoe)}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus:outline-none md:col-span-4"
                          >
                            <ShoeVisual
                              shoe={shoe}
                              showShadow={false}
                              className="h-9 w-14 shrink-0 transition-transform duration-200 group-hover:scale-108 md:h-10 md:w-16"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                                  {shoe.brand}
                                </span>
                                {shoe.brandOrigin === 'local' && (
                                  <span
                                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#10B981]"
                                    title="Brand Lokal Indonesia"
                                  />
                                )}
                                {shoe.plate !== 'none' && (
                                  <span className="shrink-0 rounded bg-[#111318] px-1 py-0.2 text-[8.5px] font-bold uppercase text-white">
                                    {shoe.plate === 'carbon' ? 'Karbon' : 'Nylon'}
                                  </span>
                                )}
                              </div>
                              <div className="truncate font-display text-[13px] font-bold text-[#111318] group-hover:text-[#FF4D1C] md:text-sm">
                                {shoe.name}
                              </div>
                              <div className="mt-0.5 truncate font-mono-nums text-[10.5px] text-[#64748B] md:hidden">
                                {formatPriceApprox(shoe)} · {shoe.weightGrams}g · {shoe.dropMm}mm
                              </div>
                            </div>
                          </button>

                          {/* Desktop: Price */}
                          <div className="hidden flex-col justify-center md:col-span-2 md:flex">
                            <span className="font-mono-nums text-xs font-bold text-[#111318]">
                              {formatPriceRange(shoe)}
                            </span>
                            <span className="text-[10px] text-[#64748B]">{tier.label}</span>
                          </div>

                          {/* Desktop: Weight */}
                          <div className="hidden items-center font-mono-nums text-xs font-semibold text-[#111318] md:col-span-1 md:flex">
                            {formatWeight(shoe.weightGrams)}
                          </div>

                          {/* Desktop: Drop / Stack */}
                          <div className="hidden items-center font-mono-nums text-xs text-[#334155] md:col-span-2 md:flex">
                            {shoe.dropMm}mm / {shoe.stackHeelMm}mm
                          </div>

                          {/* Desktop: Character */}
                          <div className="hidden flex-wrap items-center gap-1 md:col-span-2 md:flex">
                            <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#334155]">
                              {CUSHIONING_LABELS[shoe.cushioning].split(' ')[0]}
                            </span>
                            <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-medium text-[#475569]">
                              {shoe.plate === 'none'
                                ? 'Non-Plat'
                                : shoe.plate === 'carbon'
                                ? 'Karbon'
                                : 'Nylon'}
                            </span>
                            {shoe.sizingAdvice.fit !== 'tts' && (
                              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-800">
                                {SIZING_FIT_SHORT[shoe.sizingAdvice.fit]}
                              </span>
                            )}
                          </div>

                          {/* Action Cell */}
                          <div className="flex shrink-0 items-center justify-end gap-1 md:col-span-1">
                            <button
                              type="button"
                              onClick={() => toggleCompare(shoe.slug)}
                              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors md:h-7 md:w-7 ${
                                compared
                                  ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                                  : 'border-[#E5E7EB] bg-white text-[#334155] hover:bg-[#F1F5F9] hover:text-[#111318]'
                              }`}
                              title={compared ? 'Hapus dari perbandingan' : 'Tambah ke perbandingan'}
                              aria-label={`Bandingkan ${shoe.name}`}
                            >
                              {compared ? (
                                <Check className="h-3.5 w-3.5 md:h-3 md:w-3" />
                              ) : (
                                <Scale className="h-3.5 w-3.5 md:h-3 md:w-3" />
                              )}
                            </button>
                            <Link
                              href={`/mirip/?shoe=${shoe.slug}`}
                              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#334155] transition-colors hover:bg-[#F1F5F9] hover:text-[#FF4D1C] md:h-7 md:w-7"
                              title="Cari sepatu mirip"
                              aria-label={`Cari yang mirip ${shoe.name}`}
                            >
                              <Shuffle className="h-3.5 w-3.5 md:h-3 md:w-3" />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {visibleShoes.map((shoe) => {
                    const compared = isInCompare(shoe.slug);
                    const tier = getPriceTier(shoe.priceIdr);
                    return (
                      <article
                        key={shoe.id}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white transition-all hover:border-[#CBD5E1] hover:shadow-[0_12px_32px_rgba(15,23,42,0.08)]"
                      >
                        <div className="flex flex-row sm:flex-col">
                          <button
                            type="button"
                            onClick={() => setActiveShoe(shoe)}
                            className="relative flex h-28 w-[112px] shrink-0 items-center justify-center bg-[#F1F5F9] p-2.5 focus:outline-none sm:h-44 sm:w-full sm:p-4"
                          >
                            <span
                              className={`sticker-tilt absolute left-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wide sm:left-3 sm:top-3 sm:px-2 sm:text-[10px] ${
                                shoe.brandOrigin === 'local'
                                  ? 'border border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                                  : 'bg-white text-[#334155] shadow-xs'
                              }`}
                            >
                              {shoe.brandOrigin === 'local' ? 'Lokal ID' : 'Global'}
                            </span>
                            {shoe.plate !== 'none' && (
                              <span className="sticker-tilt absolute bottom-1.5 left-1.5 rounded-full bg-[#111318] px-1.5 py-0.5 text-[8.5px] font-semibold text-white sm:bottom-auto sm:left-auto sm:right-3 sm:top-3 sm:px-2 sm:text-[10px]">
                                {shoe.plate === 'carbon' ? 'Karbon' : 'Nylon'}
                              </span>
                            )}
                            <ShoeVisual
                              shoe={shoe}
                              className="h-20 w-full transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105 sm:h-32"
                            />
                          </button>

                          <div className="flex min-w-0 flex-1 flex-col justify-center p-3 sm:justify-start sm:p-4 sm:pb-0">
                            <div className="min-w-0">
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] sm:text-[11px]">
                                {shoe.brand}
                              </div>
                              <button
                                type="button"
                                onClick={() => setActiveShoe(shoe)}
                                className="block max-w-full truncate text-left font-display text-sm font-bold text-[#111318] transition-colors hover:text-[#FF4D1C] sm:text-base"
                              >
                                {shoe.name}
                              </button>
                            </div>

                            <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-1 sm:mt-1 sm:gap-1.5">
                              <span className="font-mono-nums text-xs font-bold text-[#111318]">
                                {formatPriceRange(shoe)}
                              </span>
                              <span className="hidden text-[10px] font-medium text-[#64748B] sm:inline">
                                {tier.label}
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-medium text-[#334155] font-mono-nums sm:mt-2.5 sm:gap-1.5 sm:text-[11px]">
                              <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 sm:rounded-lg sm:px-2">
                                {formatWeight(shoe.weightGrams)}
                              </span>
                              <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 sm:rounded-lg sm:px-2">
                                Drop {formatMm(shoe.dropMm)}
                              </span>
                              <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 font-sans sm:rounded-lg sm:px-2">
                                {CUSHIONING_LABELS[shoe.cushioning].split(' ')[0]}
                              </span>
                              {shoe.heavyRunnerFriendly && heavyOnly && (
                                <span className="rounded-md bg-sky-50 px-1.5 py-0.5 font-sans text-[10px] font-bold text-sky-800 sm:rounded-lg sm:px-2">
                                  BB &gt;80kg
                                </span>
                              )}
                              {shoe.sizingAdvice.fit !== 'tts' && (
                                <span className="rounded-md bg-amber-50 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-amber-800 sm:rounded-lg sm:px-2">
                                  {SIZING_FIT_SHORT[shoe.sizingAdvice.fit]}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="mt-auto flex items-center gap-1.5 border-t border-[#F1F5F9] px-3 py-2 sm:border-t-0 sm:px-4 sm:pb-4 sm:pt-4">
                          <button
                            type="button"
                            onClick={() => setActiveShoe(shoe)}
                            className="inline-flex h-9 flex-1 items-center justify-center rounded-xl bg-[#111318] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#FF4D1C] hover:text-white sm:h-auto sm:py-2"
                          >
                            Detail &amp; Cek Harga
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCompare(shoe.slug)}
                            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors sm:h-8 sm:w-8 ${
                              compared
                                ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                                : 'border-[#E5E7EB] bg-white text-[#334155] hover:bg-[#F1F5F9] hover:text-[#111318]'
                            }`}
                            title={compared ? 'Hapus dari perbandingan' : 'Tambah ke perbandingan'}
                            aria-label={`Bandingkan ${shoe.name}`}
                          >
                            {compared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
                          </button>
                          <Link
                            href={`/mirip/?shoe=${shoe.slug}`}
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#334155] transition-colors hover:bg-[#F1F5F9] hover:text-[#FF4D1C] sm:h-8 sm:w-8"
                            title="Cari sepatu mirip"
                            aria-label={`Cari yang mirip ${shoe.name}`}
                          >
                            <Shuffle className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {visibleCount < filteredShoes.length && (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="rounded-xl bg-[#111318] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#FF4D1C]"
                  >
                    Tampilkan {Math.min(PAGE_SIZE, filteredShoes.length - visibleCount)} lagi (sisa{' '}
                    {filteredShoes.length - visibleCount} sepatu)
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredShoes.length)}
                    className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F1F5F9] hover:text-[#111318]"
                  >
                    Tampilkan semua
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#111318]/40 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileFilterOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-xs flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3.5">
              <span className="font-display text-base font-bold text-[#111318]">Filter Katalog</span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F5F9] text-[#334155]"
                aria-label="Tutup filter"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4 subtle-scroll">
              {renderFilterSidebarContent()}
            </div>
            <div className="flex gap-2 border-t border-[#E5E7EB] p-4">
              <button
                type="button"
                onClick={resetAllFilters}
                className="flex-1 rounded-xl border border-[#E5E7EB] py-2.5 text-xs font-semibold text-[#334155]"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 rounded-xl bg-[#111318] py-2.5 text-xs font-semibold text-white"
              >
                Lihat {filteredShoes.length} Sepatu
              </button>
            </div>
          </div>
        </div>
      )}

      <ShoeDetailModal shoe={activeShoe} onClose={() => setActiveShoe(null)} />
    </main>
  );
}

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
  FOOT_WIDTH_LABELS,
  PLATE_LABELS,
  SIZING_FIT_SHORT,
  TERRAIN_LABELS,
  USE_CASE_LABELS,
  formatIdrShort,
  formatMm,
  formatPriceApprox,
  formatPriceRange,
  formatWeight,
} from '@/lib/format';
import { trackEvent } from '@/lib/analytics';
import {
  getBeginnerPaceSummary,
  isDarkColorway,
  isStandingGymFriendly,
} from '@/lib/shoe-insights';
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
    <div className="border-b border-black/[0.06] py-3.5 first:pt-0 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="flex w-full items-center justify-between text-left text-[11px] font-semibold uppercase tracking-wider text-[#424245]"
      >
        <span>{title}</span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 text-[#86868B]" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-[#86868B]" />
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
  const [standingGymOnly, setStandingGymOnly] = useState<boolean>(false);
  const [darkOnly, setDarkOnly] = useState<boolean>(false);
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
    const dw = searchParams.get('dailywear');
    const dk = searchParams.get('dark');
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
    if (dw === '1' || dw === 'true') setStandingGymOnly(true);
    if (dk === '1' || dk === 'true') setDarkOnly(true);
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
  }, [
    deferredQuery,
    sortBy,
    origin,
    selectedBrands,
    terrain,
    useCase,
    deferredMaxPrice,
    heavyOnly,
    standingGymOnly,
    darkOnly,
    footWidth,
    archSupport,
    cushioning,
    plate,
  ]);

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
    setStandingGymOnly(false);
    setDarkOnly(false);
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
      if (standingGymOnly && !isStandingGymFriendly(shoe)) return false;
      if (darkOnly && !isDarkColorway(shoe)) return false;
      if (footWidth && !shoe.footWidth.includes(footWidth)) return false;
      if (archSupport && shoe.archSupport !== archSupport) return false;
      if (cushioning && shoe.cushioning !== cushioning) return false;
      if (plate && shoe.plate !== plate) return false;

      if (q) {
        const hay = `${shoe.brand} ${shoe.name} ${shoe.foamTech} ${shoe.colorway.label} ${
          isDarkColorway(shoe) ? 'hitam full black gelap' : ''
        } ${
          isStandingGymFriendly(shoe) ? 'berdiri lama jalan jauh gym kuliah harian' : ''
        } ${shoe.brandOrigin === 'local' ? 'lokal indonesia' : 'global'}`.toLowerCase();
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
  }, [
    deferredQuery,
    origin,
    selectedBrands,
    terrain,
    useCase,
    deferredMaxPrice,
    heavyOnly,
    standingGymOnly,
    darkOnly,
    footWidth,
    archSupport,
    cushioning,
    plate,
    sortBy,
  ]);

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
    (standingGymOnly ? 1 : 0) +
    (darkOnly ? 1 : 0) +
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
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                origin === opt.value
                  ? 'bg-[#FF4D1C] font-semibold text-white'
                  : 'bg-white text-[#424245] hover:bg-black/[0.05]'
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
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                terrain === t
                  ? 'bg-[#FF4D1C] font-semibold text-white'
                  : 'bg-white text-[#424245] hover:bg-black/[0.05]'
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
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                useCase === u
                  ? 'bg-[#FF4D1C] font-semibold text-white'
                  : 'bg-white text-[#424245] hover:bg-black/[0.05]'
              }`}
            >
              {u ? USE_CASE_LABELS[u] : 'Semua'}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* 4. Rentang Harga */}
      <FilterGroup title="Harga Maksimal">
        <div className="flex items-center justify-between font-mono-nums text-xs">
          <span className="text-[#86868B]">Batas</span>
          <span className="font-bold text-[#FF4D1C]">
            {maxPrice >= 4_500_000 ? 'Bebas' : `≤ ~${formatIdrShort(maxPrice)}`}
          </span>
        </div>
        <input
          type="range"
          min={250_000}
          max={4_500_000}
          step={50_000}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="budget-slider mt-2.5 w-full"
          aria-label="Filter kisaran harga maksimal"
        />
      </FilterGroup>

      {/* 4b. Aktivitas, Postur & Warna */}
      <FilterGroup title="Aktivitas & Warna">
        <div className="space-y-1.5">
          <label className="flex cursor-pointer items-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-xs font-medium text-[#1D1D1F] transition-colors hover:bg-black/[0.03]">
            <input
              type="checkbox"
              checked={heavyOnly}
              onChange={(e) => setHeavyOnly(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#FF4D1C]"
            />
            <span>BB &gt; 80 kg / Aman Lutut</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-xs font-medium text-[#1D1D1F] transition-colors hover:bg-black/[0.03]">
            <input
              type="checkbox"
              checked={standingGymOnly}
              onChange={(e) => setStandingGymOnly(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#FF4D1C]"
            />
            <span>Berdiri Lama, Jalan &amp; Gym</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-xs font-medium text-[#1D1D1F] transition-colors hover:bg-black/[0.03]">
            <input
              type="checkbox"
              checked={darkOnly}
              onChange={(e) => setDarkOnly(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#FF4D1C]"
            />
            <span>Warna Gelap / Full Black</span>
          </label>
        </div>
      </FilterGroup>

      {/* 5. Tipe Plat */}
      <FilterGroup title="Tipe Plat">
        <div className="flex flex-wrap gap-1.5">
          {(['', 'none', 'nylon', 'carbon'] as const).map((p) => (
            <button
              key={p || 'all'}
              type="button"
              onClick={() => setPlate(p)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                plate === p
                  ? 'bg-[#FF4D1C] font-semibold text-white'
                  : 'bg-white text-[#424245] hover:bg-black/[0.05]'
              }`}
            >
              {p ? PLATE_LABELS[p] : 'Semua'}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* 6. Bantalan */}
      <FilterGroup title="Bantalan" defaultOpen={false}>
        <div className="flex flex-wrap gap-1.5">
          {(['', 'plush', 'balanced', 'firm'] as const).map((c) => (
            <button
              key={c || 'all'}
              type="button"
              onClick={() => setCushioning(c)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                cushioning === c
                  ? 'bg-[#FF4D1C] font-semibold text-white'
                  : 'bg-white text-[#424245] hover:bg-black/[0.05]'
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
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                footWidth === w
                  ? 'bg-[#FF4D1C] font-semibold text-white'
                  : 'bg-white text-[#424245] hover:bg-black/[0.05]'
              }`}
            >
              {w ? FOOT_WIDTH_LABELS[w] : 'Semua'}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* 8. Stabilitas */}
      <FilterGroup title="Stabilitas" defaultOpen={false}>
        <div className="flex flex-wrap gap-1.5">
          {(['', 'neutral', 'stability'] as const).map((a) => (
            <button
              key={a || 'all'}
              type="button"
              onClick={() => setArchSupport(a)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                archSupport === a
                  ? 'bg-[#FF4D1C] font-semibold text-white'
                  : 'bg-white text-[#424245] hover:bg-black/[0.05]'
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
                className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-xs text-[#424245] hover:bg-white"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleBrand(brand)}
                  className="h-3.5 w-3.5 rounded accent-[#FF4D1C]"
                />
                <span className={checked ? 'font-semibold text-[#1D1D1F]' : ''}>{brand}</span>
              </label>
            );
          })}
        </div>
      </FilterGroup>
    </div>
  );

  return (
    <main className="mx-auto max-w-7xl bg-white px-4 pb-24 pt-6 sm:px-6">
      {/* Clean Apple-style Page Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-black/[0.06] pb-5 sm:flex-row sm:items-end">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            Katalog
          </h1>
          <span className="font-mono-nums text-lg font-medium text-[#86868B] sm:text-xl">
            {filteredShoes.length}
          </span>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari sepatu..."
              className="h-9 w-full rounded-full bg-[#F5F5F7] pl-9 pr-4 text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:bg-[#EFEFF2] focus:outline-none focus:ring-2 focus:ring-[#FF4D1C]/25"
            />
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-9 min-w-[132px] flex-1 rounded-full bg-[#F5F5F7] px-3.5 text-xs font-semibold text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#FF4D1C]/25 sm:flex-none"
              aria-label="Urutkan katalog"
            >
              <option value="popular">Terpopuler</option>
              <option value="price_asc">Termurah</option>
              <option value="price_desc">Termahal</option>
              <option value="weight_asc">Teringan</option>
              <option value="drop_asc">Drop Terendah</option>
              <option value="stack_desc">Stack Tertinggi</option>
            </select>

            <div
              className="inline-flex h-9 shrink-0 items-center rounded-full bg-[#F5F5F7] p-0.5"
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
                className={`inline-flex h-full items-center gap-1 rounded-full px-3 text-xs font-semibold transition-all ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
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
                className={`inline-flex h-full items-center gap-1 rounded-full px-3 text-xs font-semibold transition-all ${
                  viewMode === 'index'
                    ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>Indeks</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#1D1D1F] px-4 text-xs font-semibold text-white lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
          </div>
        </div>
      </div>

      {/* Quick SEO Guide Links Strip */}
      <div className="mt-3.5 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar sm:flex-wrap">
        {RUNNING_GUIDES.map((guide) => (
          <Link
            key={guide.slug}
            href={`/panduan/${guide.slug}`}
            className="inline-flex shrink-0 items-center rounded-full bg-[#F5F5F7] px-3 py-1 text-[11px] font-medium text-[#424245] transition-colors hover:bg-[#1D1D1F] hover:text-white"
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
              className="inline-flex items-center gap-1 rounded-full bg-[#1D1D1F] px-3 py-1 text-xs font-semibold text-white"
            >
              {origin === 'local' ? 'Lokal ID' : 'Global'}
              <X className="h-3 w-3" />
            </button>
          )}
          {terrain && (
            <button
              type="button"
              onClick={() => setTerrain('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#FF4D1C]/10 px-3 py-1 text-xs font-semibold text-[#FF4D1C]"
            >
              {TERRAIN_LABELS[terrain]}
              <X className="h-3 w-3" />
            </button>
          )}
          {useCase && (
            <button
              type="button"
              onClick={() => setUseCase('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#FF4D1C]/10 px-3 py-1 text-xs font-semibold text-[#FF4D1C]"
            >
              {USE_CASE_LABELS[useCase]}
              <X className="h-3 w-3" />
            </button>
          )}
          {plate && (
            <button
              type="button"
              onClick={() => setPlate('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#1D1D1F] px-3 py-1 text-xs font-semibold text-white"
            >
              {PLATE_LABELS[plate]}
              <X className="h-3 w-3" />
            </button>
          )}
          {maxPrice < 4_500_000 && (
            <button
              type="button"
              onClick={() => setMaxPrice(4_500_000)}
              className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-semibold text-[#1D1D1F]"
            >
              ≤ ~{formatIdrShort(maxPrice)}
              <X className="h-3 w-3" />
            </button>
          )}
          {heavyOnly && (
            <button
              type="button"
              onClick={() => setHeavyOnly(false)}
              className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-semibold text-[#1D1D1F]"
            >
              BB &gt;80kg
              <X className="h-3 w-3" />
            </button>
          )}
          {standingGymOnly && (
            <button
              type="button"
              onClick={() => setStandingGymOnly(false)}
              className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-semibold text-[#1D1D1F]"
            >
              Berdiri Lama / Gym
              <X className="h-3 w-3" />
            </button>
          )}
          {darkOnly && (
            <button
              type="button"
              onClick={() => setDarkOnly(false)}
              className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-semibold text-[#1D1D1F]"
            >
              Warna Gelap / Hitam
              <X className="h-3 w-3" />
            </button>
          )}
          {footWidth && (
            <button
              type="button"
              onClick={() => setFootWidth('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-semibold text-[#1D1D1F]"
            >
              {FOOT_WIDTH_LABELS[footWidth]}
              <X className="h-3 w-3" />
            </button>
          )}
          {archSupport && (
            <button
              type="button"
              onClick={() => setArchSupport('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-semibold text-[#1D1D1F]"
            >
              {ARCH_SUPPORT_LABELS[archSupport]}
              <X className="h-3 w-3" />
            </button>
          )}
          {cushioning && (
            <button
              type="button"
              onClick={() => setCushioning('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-semibold text-[#1D1D1F]"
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
              className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-semibold text-[#1D1D1F]"
            >
              {brand}
              <X className="h-3 w-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={resetAllFilters}
            className="ml-1 text-xs font-semibold text-[#86868B] hover:text-[#1D1D1F] hover:underline"
          >
            Reset
          </button>
        </div>
      )}

      {/* Main layout: Sidebar + Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Desktop Borderless Studio Sidebar */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-20 rounded-[24px] bg-[#F5F5F7] p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-bold text-[#1D1D1F]">Filter</span>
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
            <div className="rounded-[28px] bg-[#F5F5F7] px-6 py-16 text-center">
              <p className="font-display text-lg font-bold text-[#1D1D1F]">
                Tidak ada sepatu yang cocok
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-5 rounded-full bg-[#1D1D1F] px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#FF4D1C]"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <>
              {viewMode === 'index' ? (
                <div className="overflow-hidden rounded-[24px] bg-white ring-1 ring-black/[0.06]">
                  {/* Desktop column header */}
                  <div className="hidden border-b border-black/[0.06] bg-[#F5F5F7]/70 px-4 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#86868B] md:grid md:grid-cols-12 md:gap-3">
                    <div className="col-span-4">Model</div>
                    <div className="col-span-2">Harga</div>
                    <div className="col-span-1">Berat</div>
                    <div className="col-span-2">Drop / Stack</div>
                    <div className="col-span-2">Karakter</div>
                    <div className="col-span-1 text-right">Aksi</div>
                  </div>

                  <div className="divide-y divide-black/[0.05]">
                    {visibleShoes.map((shoe) => {
                      const compared = isInCompare(shoe.slug);
                      return (
                        <div
                          key={shoe.id}
                          className="group relative flex items-center gap-2.5 px-3 py-3 transition-colors hover:bg-[#F5F5F7]/70 md:grid md:grid-cols-12 md:gap-3 md:px-4"
                        >
                          <button
                            type="button"
                            onClick={() => setActiveShoe(shoe)}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus:outline-none md:col-span-4"
                          >
                            <ShoeVisual
                              shoe={shoe}
                              showShadow={false}
                              className="h-9 w-14 shrink-0 transition-transform duration-200 group-hover:scale-105 md:h-10 md:w-16"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                                  {shoe.brand}
                                </span>
                                {shoe.brandOrigin === 'local' && (
                                  <span
                                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#059669]"
                                    title="Brand Lokal Indonesia"
                                  />
                                )}
                              </div>
                              <div className="truncate font-display text-[13px] font-bold text-[#1D1D1F] group-hover:text-[#FF4D1C] md:text-sm">
                                {shoe.name}
                              </div>
                              <div className="mt-0.5 truncate font-mono-nums text-[10.5px] text-[#86868B] md:hidden">
                                {formatPriceApprox(shoe)} · {shoe.weightGrams}g · {shoe.dropMm}mm
                              </div>
                            </div>
                          </button>

                          <div className="hidden items-center font-mono-nums text-xs font-bold text-[#1D1D1F] md:col-span-2 md:flex">
                            {formatPriceRange(shoe)}
                          </div>

                          <div className="hidden items-center font-mono-nums text-xs font-medium text-[#424245] md:col-span-1 md:flex">
                            {formatWeight(shoe.weightGrams)}
                          </div>

                          <div className="hidden items-center font-mono-nums text-xs text-[#6E6E73] md:col-span-2 md:flex">
                            {shoe.dropMm}mm / {shoe.stackHeelMm}mm
                          </div>

                          <div className="hidden items-center gap-1 text-xs text-[#424245] md:col-span-2 md:flex">
                            <span>{CUSHIONING_LABELS[shoe.cushioning].split(' ')[0]}</span>
                            <span className="text-[#86868B]">·</span>
                            <span className="text-[#86868B]">
                              {shoe.plate === 'none'
                                ? 'Non-Plat'
                                : shoe.plate === 'carbon'
                                ? 'Karbon'
                                : 'Nylon'}
                            </span>
                          </div>

                          <div className="flex shrink-0 items-center justify-end gap-1 md:col-span-1">
                            <button
                              type="button"
                              onClick={() => toggleCompare(shoe.slug)}
                              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors md:h-7 md:w-7 ${
                                compared
                                  ? 'bg-[#1D1D1F] text-white'
                                  : 'bg-[#F5F5F7] text-[#424245] hover:bg-[#E8E8ED]'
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
                              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#424245] transition-colors hover:bg-[#E8E8ED] hover:text-[#FF4D1C] md:h-7 md:w-7"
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
                    return (
                      <article
                        key={shoe.id}
                        className="group flex flex-col overflow-hidden rounded-[24px] bg-white ring-1 ring-black/[0.06] transition-all hover:shadow-[0_14px_34px_rgba(0,0,0,0.08)]"
                      >
                        <div className="flex flex-row sm:flex-col">
                          <button
                            type="button"
                            onClick={() => setActiveShoe(shoe)}
                            className="relative flex h-28 w-[116px] shrink-0 flex-col items-center justify-center bg-[#F5F5F7] p-3 focus:outline-none sm:h-48 sm:w-full sm:p-5"
                          >
                            {shoe.plate !== 'none' && (
                              <span className="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-semibold text-[#1D1D1F] shadow-xs sm:right-3 sm:top-3 sm:text-[9.5px]">
                                {shoe.plate === 'carbon' ? 'Karbon' : 'Nylon'}
                              </span>
                            )}
                            <ShoeVisual
                              shoe={shoe}
                              className="h-20 w-full transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105 sm:h-32"
                            />
                            {/* Apple Store colorway dots */}
                            <div className="mt-2 hidden items-center gap-1.5 sm:flex" aria-hidden="true">
                              <span
                                className="h-2 w-2 rounded-full ring-1 ring-black/15"
                                style={{ backgroundColor: shoe.colorway.primary }}
                              />
                              <span
                                className="h-2 w-2 rounded-full ring-1 ring-black/15"
                                style={{ backgroundColor: shoe.colorway.accent }}
                              />
                              <span
                                className="h-2 w-2 rounded-full ring-1 ring-black/15"
                                style={{ backgroundColor: shoe.colorway.outsole }}
                              />
                            </div>
                          </button>

                          <div className="flex min-w-0 flex-1 flex-col justify-center p-3.5 sm:justify-start sm:p-4 sm:pb-0">
                            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                              <span className="truncate">{shoe.brand}</span>
                              {shoe.brandOrigin === 'local' && (
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#059669]"
                                  title="Brand Lokal Indonesia"
                                />
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveShoe(shoe)}
                              className="block max-w-full truncate text-left font-display text-[15px] font-bold tracking-tight text-[#1D1D1F] transition-colors hover:text-[#FF4D1C]"
                            >
                              {shoe.name}
                            </button>

                            <div className="mt-1 font-mono-nums text-[12.5px] font-bold text-[#1D1D1F]">
                              {formatPriceRange(shoe)}
                            </div>

                            <div className="mt-1.5 font-mono-nums text-[11px] font-medium text-[#86868B]">
                              {formatWeight(shoe.weightGrams)} · {formatMm(shoe.dropMm)} ·{' '}
                              {CUSHIONING_LABELS[shoe.cushioning].split(' ')[0]}
                              {shoe.sizingAdvice.fit !== 'tts'
                                ? ` · ${SIZING_FIT_SHORT[shoe.sizingAdvice.fit]}`
                                : ''}
                            </div>
                            <p className="mt-1 truncate text-[11px] text-[#6E6E73]">
                              {getBeginnerPaceSummary(shoe).shortLine}
                            </p>
                          </div>
                        </div>

                        <div className="mt-auto flex items-center gap-1.5 px-3.5 pb-3.5 pt-2 sm:px-4 sm:pb-4 sm:pt-4">
                          <button
                            type="button"
                            onClick={() => setActiveShoe(shoe)}
                            className="inline-flex h-9 flex-1 items-center justify-center rounded-full bg-[#F5F5F7] px-4 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#FF4D1C] hover:text-white"
                          >
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCompare(shoe.slug)}
                            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${
                              compared
                                ? 'bg-[#1D1D1F] text-white'
                                : 'bg-[#F5F5F7] text-[#424245] hover:bg-[#E8E8ED]'
                            }`}
                            title={compared ? 'Hapus dari perbandingan' : 'Tambah ke perbandingan'}
                            aria-label={`Bandingkan ${shoe.name}`}
                          >
                            {compared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
                          </button>
                          <Link
                            href={`/mirip/?shoe=${shoe.slug}`}
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#424245] transition-colors hover:bg-[#E8E8ED] hover:text-[#FF4D1C]"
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
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="rounded-full bg-[#1D1D1F] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#FF4D1C]"
                  >
                    +{Math.min(PAGE_SIZE, filteredShoes.length - visibleCount)} Sepatu
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredShoes.length)}
                    className="rounded-full bg-[#F5F5F7] px-5 py-2.5 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
                  >
                    Semua ({filteredShoes.length})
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
          className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-md lg:hidden"
          onClick={() => setMobileFilterOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-xs flex-col bg-[#F5F5F7] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-black/[0.06] bg-white px-4 py-3.5">
              <span className="font-display text-base font-bold text-[#1D1D1F]">Filter</span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F7] text-[#424245]"
                aria-label="Tutup filter"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4 subtle-scroll">
              {renderFilterSidebarContent()}
            </div>
            <div className="flex gap-2 border-t border-black/[0.06] bg-white p-4">
              <button
                type="button"
                onClick={resetAllFilters}
                className="flex-1 rounded-full bg-[#F5F5F7] py-2.5 text-xs font-semibold text-[#1D1D1F]"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 rounded-full bg-[#FF4D1C] py-2.5 text-xs font-semibold text-white"
              >
                Lihat ({filteredShoes.length})
              </button>
            </div>
          </div>
        </div>
      )}

      <ShoeDetailModal shoe={activeShoe} onClose={() => setActiveShoe(null)} />
    </main>
  );
}

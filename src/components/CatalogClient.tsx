'use client';

import React, { useMemo, useState, useEffect } from 'react';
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
} from 'lucide-react';
import { RUNNING_SHOES, getAllBrands } from '@/data/categories/running';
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
  TERRAIN_LABELS,
  USE_CASE_LABELS,
  formatIdr,
  formatIdrShort,
  formatMm,
  formatWeight,
} from '@/lib/format';
import { ShoeVisual } from './ShoeVisual';
import { ShoeDetailModal } from './ShoeDetailModal';
import { useCompare } from '@/context/CompareContext';

type SortKey = 'popular' | 'price_asc' | 'price_desc' | 'weight_asc' | 'drop_asc' | 'stack_desc';

interface FilterGroupProps {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

function FilterGroup({ title, defaultOpen = true, children }: FilterGroupProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-white/10 py-3.5 first:pt-0 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="flex w-full items-center justify-between text-left text-xs font-bold uppercase tracking-wider text-[#CBD5E1]"
      >
        <span>{title}</span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 text-[#94A3B8]" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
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
  const [footWidth, setFootWidth] = useState<FootWidth | ''>('');
  const [archSupport, setArchSupport] = useState<ArchSupport | ''>('');
  const [cushioning, setCushioning] = useState<Cushioning | ''>('');
  const [plate, setPlate] = useState<PlateType | ''>('');

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [activeShoe, setActiveShoe] = useState<RunningShoe | null>(null);

  const allBrands = useMemo(() => getAllBrands(), []);

  // Initialize filters from URL search params (handoff from Finder)
  useEffect(() => {
    const t = searchParams.get('terrain') as Terrain | null;
    const u = searchParams.get('use') as UseCase | null;
    const mp = searchParams.get('maxPrice');
    const w = searchParams.get('width') as FootWidth | null;
    const a = searchParams.get('arch') as ArchSupport | null;
    const c = searchParams.get('cushion') as Cushioning | null;
    const p = searchParams.get('plate') as PlateType | null;
    const o = searchParams.get('origin') as BrandOrigin | null;
    const b = searchParams.get('brand');
    const q = searchParams.get('q');

    if (t && ['road', 'trail', 'track'].includes(t)) setTerrain(t);
    if (u && ['daily', 'recovery', 'tempo', 'race', 'allrounder'].includes(u)) setUseCase(u);
    if (mp && !Number.isNaN(Number(mp))) setMaxPrice(Number(mp));
    if (w && ['narrow', 'normal', 'wide'].includes(w)) setFootWidth(w);
    if (a && ['neutral', 'stability'].includes(a)) setArchSupport(a);
    if (c && ['plush', 'balanced', 'firm'].includes(c)) setCushioning(c);
    if (p && ['none', 'nylon', 'carbon'].includes(p)) setPlate(p);
    if (o && ['local', 'global'].includes(o)) setOrigin(o);
    if (b) setSelectedBrands([b]);
    if (q) setQuery(q);
  }, [searchParams]);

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
    setFootWidth('');
    setArchSupport('');
    setCushioning('');
    setPlate('');
    setSortBy('popular');
    router.replace('/katalog');
  };

  const filteredShoes = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = RUNNING_SHOES.filter((shoe) => {
      if (origin && shoe.brandOrigin !== origin) return false;
      if (selectedBrands.length > 0 && !selectedBrands.includes(shoe.brand)) return false;
      if (terrain && !shoe.terrain.includes(terrain)) return false;
      if (useCase && !shoe.useCases.includes(useCase)) return false;
      if (shoe.priceIdr > maxPrice) return false;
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
  }, [query, origin, selectedBrands, terrain, useCase, maxPrice, footWidth, archSupport, cushioning, plate, sortBy]);

  const activeFilterCount =
    (origin ? 1 : 0) +
    selectedBrands.length +
    (terrain ? 1 : 0) +
    (useCase ? 1 : 0) +
    (maxPrice < 4_500_000 ? 1 : 0) +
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
                  : 'border-white/10 bg-[#12141A] text-[#CBD5E1] hover:border-white/25'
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
                  : 'border-white/10 bg-[#12141A] text-[#CBD5E1] hover:border-white/25'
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
                  : 'border-white/10 bg-[#12141A] text-[#CBD5E1] hover:border-white/25'
              }`}
            >
              {u ? USE_CASE_LABELS[u] : 'Semua'}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* 4. Rentang Harga */}
      <FilterGroup title="Harga Maksimal">
        <div className="flex items-center justify-between text-xs font-mono-nums">
          <span className="text-[#94A3B8]">Batas</span>
          <span className="font-bold text-[#FF4D1C]">
            {maxPrice >= 4_500_000 ? 'Tanpa batas' : formatIdr(maxPrice)}
          </span>
        </div>
        <input
          type="range"
          min={350_000}
          max={4_500_000}
          step={100_000}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="budget-slider mt-2 w-full"
          aria-label="Filter harga maksimal"
        />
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
                  : 'border-white/10 bg-[#12141A] text-[#CBD5E1] hover:border-white/25'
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
                  : 'border-white/10 bg-[#12141A] text-[#CBD5E1] hover:border-white/25'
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
                  : 'border-white/10 bg-[#12141A] text-[#CBD5E1] hover:border-white/25'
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
                  : 'border-white/10 bg-[#12141A] text-[#CBD5E1] hover:border-white/25'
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
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs text-[#CBD5E1] hover:bg-white/[0.07]"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleBrand(brand)}
                  className="h-3.5 w-3.5 rounded border-white/20 accent-[#FF4D1C]"
                />
                <span className={checked ? 'font-semibold text-[#F8FAFC]' : ''}>{brand}</span>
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
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Katalog Sepatu Lari
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Menampilkan <strong className="font-mono-nums text-[#F8FAFC]">{filteredShoes.length}</strong> dari{' '}
            {RUNNING_SHOES.length} sepatu terkurasi (Lokal Indonesia &amp; Global).
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, brand, busa..."
              className="w-full rounded-xl border border-white/10 bg-[#12141A] py-2 pl-9 pr-3 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#FF4D1C] focus:outline-none"
            />
          </div>

          <div className="flex w-full items-center gap-2 sm:w-auto">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="flex-1 rounded-xl border border-white/10 bg-[#12141A] px-3 py-2 text-xs font-semibold text-[#F8FAFC] focus:border-[#FF4D1C] focus:outline-none sm:flex-none"
              aria-label="Urutkan katalog"
            >
              <option value="popular">Urutkan: Terpopuler</option>
              <option value="price_asc">Harga Termurah</option>
              <option value="price_desc">Harga Termahal</option>
              <option value="weight_asc">Paling Ringan</option>
              <option value="drop_asc">Drop Terendah</option>
              <option value="stack_desc">Stack Tertinggi</option>
            </select>

            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-[#12141A] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
          </div>
        </div>
      </div>

      {/* Active filter pills */}
      {activeFilterCount > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {origin && (
            <button
              type="button"
              onClick={() => setOrigin('')}
              className="inline-flex items-center gap-1 rounded-full bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#090A0D]"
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
              className="inline-flex items-center gap-1 rounded-full bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#090A0D]"
            >
              {PLATE_LABELS[plate]}
              <X className="h-3 w-3" />
            </button>
          )}
          {maxPrice < 4_500_000 && (
            <button
              type="button"
              onClick={() => setMaxPrice(4_500_000)}
              className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-xs font-semibold text-[#F8FAFC]"
            >
              ≤ {formatIdrShort(maxPrice)}
              <X className="h-3 w-3" />
            </button>
          )}
          {footWidth && (
            <button
              type="button"
              onClick={() => setFootWidth('')}
              className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-xs font-semibold text-[#F8FAFC]"
            >
              Lebar: {FOOT_WIDTH_LABELS[footWidth]}
              <X className="h-3 w-3" />
            </button>
          )}
          {archSupport && (
            <button
              type="button"
              onClick={() => setArchSupport('')}
              className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-xs font-semibold text-[#F8FAFC]"
            >
              {ARCH_SUPPORT_LABELS[archSupport]}
              <X className="h-3 w-3" />
            </button>
          )}
          {cushioning && (
            <button
              type="button"
              onClick={() => setCushioning('')}
              className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-xs font-semibold text-[#F8FAFC]"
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
              className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-xs font-semibold text-[#F8FAFC]"
            >
              {brand}
              <X className="h-3 w-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={resetAllFilters}
            className="ml-1 text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] hover:underline"
          >
            Reset semua
          </button>
        </div>
      )}

      {/* Main layout: Sidebar + Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-20 rounded-2xl border border-white/10 bg-[#12141A] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-bold text-[#F8FAFC]">Filter</span>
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
            <div className="rounded-3xl border border-white/10 bg-[#12141A] px-6 py-16 text-center">
              <p className="font-display text-lg font-bold text-[#F8FAFC]">
                Tidak ada sepatu yang sesuai filter ini
              </p>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Longgarkan batas harga atau reset salah satu filter untuk melihat opsi lain.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-5 rounded-xl bg-[#F8FAFC] px-5 py-2.5 text-sm font-semibold text-[#090A0D] transition-colors hover:bg-[#FF4D1C] hover:text-white"
              >
                Reset Semua Filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredShoes.map((shoe) => {
                const compared = isInCompare(shoe.slug);
                return (
                  <article
                    key={shoe.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#12141A] transition-all hover:border-white/25 hover:shadow-[0_12px_32px_rgba(15,23,42,0.08)]"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveShoe(shoe)}
                      className="relative flex h-44 w-full items-center justify-center bg-[#181B22] p-4 focus:outline-none"
                    >
                      <span
                        className={`absolute left-3 top-3 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          shoe.brandOrigin === 'local'
                            ? 'border border-[#10B981]/30 bg-[#10B981]/15 text-[#34D399]'
                            : 'bg-[#12141A] text-[#CBD5E1] shadow-xs'
                        }`}
                      >
                        {shoe.brandOrigin === 'local' ? 'Lokal ID' : 'Global'}
                      </span>
                      {shoe.plate !== 'none' && (
                        <span className="absolute right-3 top-3 rounded-full bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-semibold text-[#090A0D]">
                          {shoe.plate === 'carbon' ? 'Karbon' : 'Nylon'}
                        </span>
                      )}
                      <ShoeVisual
                        shoe={shoe}
                        className="h-32 w-full transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105"
                      />
                    </button>

                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                            {shoe.brand}
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveShoe(shoe)}
                            className="truncate text-left font-display text-base font-bold text-[#F8FAFC] transition-colors hover:text-[#FF4D1C]"
                          >
                            {shoe.name}
                          </button>
                        </div>
                        <div className="shrink-0 text-right font-mono-nums text-sm font-bold text-[#F8FAFC]">
                          {formatIdrShort(shoe.priceIdr)}
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-medium text-[#CBD5E1] font-mono-nums">
                        <span className="rounded-lg bg-white/[0.07] px-2 py-0.5">
                          {formatWeight(shoe.weightGrams)}
                        </span>
                        <span className="rounded-lg bg-white/[0.07] px-2 py-0.5">
                          Drop {formatMm(shoe.dropMm)}
                        </span>
                        <span className="rounded-lg bg-white/[0.07] px-2 py-0.5 font-sans">
                          {CUSHIONING_LABELS[shoe.cushioning].split(' ')[0]}
                        </span>
                      </div>

                      <div className="mt-auto flex items-center gap-1.5 pt-4">
                        <button
                          type="button"
                          onClick={() => setActiveShoe(shoe)}
                          className="flex-1 rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#090A0D] transition-colors hover:bg-[#FF4D1C] hover:text-white"
                        >
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCompare(shoe.slug)}
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                            compared
                              ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                              : 'border-white/10 bg-[#12141A] text-[#CBD5E1] hover:bg-[#181B22] hover:text-[#F8FAFC]'
                          }`}
                          title={compared ? 'Hapus dari perbandingan' : 'Tambah ke perbandingan'}
                          aria-label={`Bandingkan ${shoe.name}`}
                        >
                          {compared ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
                        </button>
                        <Link
                          href={`/mirip?shoe=${shoe.slug}`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#12141A] text-[#CBD5E1] transition-colors hover:bg-[#181B22] hover:text-[#FF4D1C]"
                          title="Cari sepatu mirip"
                          aria-label={`Cari yang mirip ${shoe.name}`}
                        >
                          <Shuffle className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileFilterOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-xs flex-col bg-[#12141A] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
              <span className="font-display text-base font-bold text-[#F8FAFC]">Filter Katalog</span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.07] text-[#CBD5E1]"
                aria-label="Tutup filter"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4 subtle-scroll">
              {renderFilterSidebarContent()}
            </div>
            <div className="flex gap-2 border-t border-white/10 p-4">
              <button
                type="button"
                onClick={resetAllFilters}
                className="flex-1 rounded-xl border border-white/10 py-2.5 text-xs font-semibold text-[#CBD5E1]"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 rounded-xl bg-[#F8FAFC] py-2.5 text-xs font-semibold text-[#090A0D]"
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

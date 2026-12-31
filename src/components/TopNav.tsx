'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Search,
  ChevronDown,
  Repeat2,
  Shuffle,
  Info,
  Check,
  Menu,
  X,
  Compass,
  Grid2X2,
  BookOpen,
  Scale,
  Bell,
} from 'lucide-react';
import { useCompare } from '@/context/CompareContext';
import { useWatchlist } from '@/context/WatchlistContext';
import { getEnabledCategories } from '@/data/categories/registry';
import { BrandLogo } from '@/components/BrandLogo';

const TOOL_ITEMS = [
  {
    href: '/pantauan',
    matchPath: '/pantauan',
    label: 'Pantauan Harga',
    description: 'Watchlist, target & promo real',
    icon: Bell,
  },
  {
    href: '/rotasi',
    matchPath: '/rotasi',
    label: 'Rotasi 2 Sepatu',
    description: 'Pasangkan daily & tempo/race',
    icon: Repeat2,
  },
  {
    href: '/mirip',
    matchPath: '/mirip',
    label: 'Cari Sepatu Mirip',
    description: 'Alternatif lokal & setara spek',
    icon: Shuffle,
  },
  {
    href: '/tentang',
    matchPath: '/tentang',
    label: 'Tentang & Data',
    description: 'Metodologi, sumber & afiliasi',
    icon: Info,
  },
] as const;

export function TopNav() {
  const pathname = usePathname();
  const { compareSlugs, openSearch, isSearchOpen } = useCompare();
  const { items: watchItems, reachedCount } = useWatchlist();
  const [toolsOpen, setToolsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const toolsContainerRef = useRef<HTMLDivElement>(null);
  const toolsButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);

  const enabledCategories = getEnabledCategories();
  const showCategorySwitcher = enabledCategories.length > 1;

  const isActive = (matchPath: string) => {
    if (matchPath === '/') return pathname === '/';
    return pathname.startsWith(matchPath);
  };

  const isToolsActive = TOOL_ITEMS.some((item) => isActive(item.matchPath));

  // Close popover & mobile menu on route change
  useEffect(() => {
    setToolsOpen(false);
    setMobileMenuOpen(false);
  }, [pathname]);

  // Close mobile menu when global search opens
  useEffect(() => {
    if (isSearchOpen) setMobileMenuOpen(false);
  }, [isSearchOpen]);

  // Lock body scroll and close on Escape while mobile menu is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMobileMenuOpen(false);
        mobileMenuButtonRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  // Close desktop popover on outside click or Escape key
  useEffect(() => {
    if (!toolsOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        toolsContainerRef.current &&
        !toolsContainerRef.current.contains(e.target as Node)
      ) {
        setToolsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setToolsOpen(false);
        toolsButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [toolsOpen]);

  const navItems = [
    {
      href: '/',
      label: 'Finder',
      description: 'Peta interaktif & kuis',
      matchPath: '/',
      icon: Compass,
    },
    {
      href: '/katalog',
      label: 'Katalog',
      description: 'Jelajah semua sepatu',
      matchPath: '/katalog',
      icon: Grid2X2,
    },
    {
      href: '/panduan',
      label: 'Panduan',
      description: 'Rekomendasi pilihan',
      matchPath: '/panduan',
      icon: BookOpen,
    },
    {
      href: compareSlugs.length > 0 ? `/bandingkan/?ids=${compareSlugs.join(',')}` : '/bandingkan',
      label: 'Bandingkan',
      description: 'Adu spek head-to-head',
      badge: compareSlugs.length > 0 ? compareSlugs.length : undefined,
      matchPath: '/bandingkan',
      icon: Scale,
    },
  ];

  const handleOpenSearch = () => {
    setToolsOpen(false);
    setMobileMenuOpen(false);
    openSearch();
  };

  return (
    <>
      <header
        className={`apple-glass fixed inset-x-0 top-0 h-14 border-b border-black/[0.06] ${
          mobileMenuOpen ? 'z-[47]' : 'z-40'
        }`}
      >
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3 px-4 sm:gap-4 sm:px-6">
        {/* Left: Brand Mark + Optional Category Switcher + Primary Nav */}
        <div className="flex h-full min-w-0 items-center gap-3 sm:gap-5 lg:gap-8">
          <Link
            href="/"
            className="flex shrink-0 items-center transition-opacity hover:opacity-80"
            aria-label="Saran Sepatu Beranda"
          >
            <BrandLogo variant="light" size="sm" />
          </Link>

          {showCategorySwitcher && (
            <div
              className="flex min-w-0 items-center gap-1 overflow-x-auto border-l border-black/[0.08] pl-2.5 no-scrollbar sm:pl-3 lg:pl-4"
              aria-label="Pilih kategori sepatu"
            >
              {enabledCategories.map((cat) => {
                const catActive =
                  cat.finderPath === '/'
                    ? pathname === '/' || pathname.startsWith(cat.catalogPath)
                    : pathname.startsWith(cat.finderPath) ||
                      pathname.startsWith(cat.catalogPath);
                return (
                  <Link
                    key={cat.id}
                    href={cat.finderPath}
                    aria-current={catActive ? 'true' : undefined}
                    className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors sm:text-xs ${
                      catActive
                        ? 'bg-[#1D1D1F] text-white'
                        : 'text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {cat.shortName}
                  </Link>
                );
              })}
            </div>
          )}

          <nav
            aria-label="Navigasi utama"
            className="hidden h-full items-stretch gap-5 md:flex lg:gap-7"
          >
            {navItems.map((item) => {
              const active = isActive(item.matchPath);
              return (
                <Link
                  key={item.matchPath}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-0.5 text-[13px] transition-colors ${
                    active
                      ? 'border-[#FF4D1C] font-semibold text-[#1D1D1F]'
                      : 'border-transparent font-medium text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF4D1C] px-1 font-mono text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}

            {/* Apple-style "Alat" popover */}
            <div ref={toolsContainerRef} className="relative flex items-stretch">
              <button
                ref={toolsButtonRef}
                type="button"
                onClick={() => setToolsOpen((prev) => !prev)}
                aria-expanded={toolsOpen}
                aria-controls="desktop-tools-popover"
                className={`relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap border-b-2 px-0.5 text-[13px] transition-colors ${
                  isToolsActive || toolsOpen
                    ? isToolsActive
                      ? 'border-[#FF4D1C] font-semibold text-[#1D1D1F]'
                      : 'border-black/20 font-semibold text-[#1D1D1F]'
                    : 'border-transparent font-medium text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                <span>Alat</span>
                {reachedCount > 0 && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" aria-label="Ada target harga tercapai" />
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    toolsOpen ? 'rotate-180 text-[#1D1D1F]' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {toolsOpen && (
                <div
                  id="desktop-tools-popover"
                  aria-label="Alat dan informasi lainnya"
                  className="absolute right-0 top-[calc(100%+8px)] z-50 w-72 rounded-[22px] bg-white/95 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.14)] ring-1 ring-black/[0.08] backdrop-blur-xl animate-modal-in"
                >
                  {TOOL_ITEMS.map((item) => {
                    const active = isActive(item.matchPath);
                    const Icon = item.icon;
                    const isWatch = item.matchPath === '/pantauan' && watchItems.length > 0;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setToolsOpen(false)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex items-center gap-3 rounded-[16px] px-3 py-2.5 transition-colors ${
                          active
                            ? 'bg-[#FFF4F0] text-[#1D1D1F]'
                            : 'text-[#1D1D1F] hover:bg-[#F5F5F7]'
                        }`}
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                            active
                              ? 'bg-[#FF4D1C] text-white'
                              : 'bg-[#F5F5F7] text-[#424245]'
                          }`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-semibold leading-tight text-[#1D1D1F]">
                            {item.label}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-[#6E6E73]">
                            {item.description}
                          </span>
                        </span>
                        {isWatch && (
                          <span
                            className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[10px] font-bold text-white ${
                              reachedCount > 0 ? 'bg-[#059669]' : 'bg-[#1D1D1F]'
                            }`}
                          >
                            {watchItems.length}
                          </span>
                        )}
                        {active && (
                          <Check
                            className="h-4 w-4 shrink-0 text-[#FF4D1C]"
                            aria-hidden="true"
                          />
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>
        </div>

        {/* Right utility: accessible Search pill + Mobile menu toggle */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleOpenSearch}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-full bg-[#F5F5F7] px-2.5 text-xs font-medium text-[#424245] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F] max-[350px]:w-9 max-[350px]:px-0 sm:px-3"
            aria-label="Cari sepatu (Ctrl+K)"
            aria-haspopup="dialog"
          >
            <Search className="h-3.5 w-3.5 shrink-0 text-[#6E6E73]" aria-hidden="true" />
            <span className="hidden whitespace-nowrap min-[351px]:inline">Cari...</span>
            <kbd className="hidden rounded-full bg-white/90 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#6E6E73] ring-1 ring-black/[0.06] lg:inline">
              ⌘K
            </kbd>
          </button>

          <button
            ref={mobileMenuButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            className={`relative inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors md:hidden ${
              mobileMenuOpen
                ? 'bg-[#1D1D1F] text-white'
                : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E8E8ED]'
            }`}
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
            {!mobileMenuOpen && (compareSlugs.length > 0 || reachedCount > 0) && (
              <span
                className={`absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[9.5px] font-bold text-white ring-2 ring-white ${
                  compareSlugs.length > 0 ? 'bg-[#FF4D1C]' : 'bg-[#059669]'
                }`}
              >
                {compareSlugs.length > 0 ? compareSlugs.length : reachedCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>

      {/* Mobile Apple-Glass Navigation Drawer */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 top-14 z-[45] bg-black/25 backdrop-blur-[2px] animate-backdrop-in md:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <nav
            id="mobile-nav-drawer"
            aria-label="Menu navigasi mobile"
            className="fixed inset-x-3 top-[calc(3.5rem+0.5rem)] z-[46] max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-[24px] bg-white/95 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.2)] ring-1 ring-black/[0.08] backdrop-blur-xl animate-modal-in md:hidden"
          >
            <div className="px-3 pb-1.5 pt-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#6E6E73]">
              Navigasi
            </div>
            <div className="space-y-0.5">
              {navItems.map((item) => {
                const active = isActive(item.matchPath);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.matchPath}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-3 rounded-[16px] px-3 py-2.5 transition-colors ${
                      active
                        ? 'bg-[#FFF4F0] text-[#1D1D1F]'
                        : 'text-[#1D1D1F] hover:bg-[#F5F5F7]'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        active
                          ? 'bg-[#FF4D1C] text-white'
                          : 'bg-[#F5F5F7] text-[#424245]'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold leading-tight text-[#1D1D1F]">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-[#6E6E73]">
                        {item.description}
                      </span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF4D1C] px-1.5 font-mono text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    )}
                    {active && (
                      <Check
                        className="h-4 w-4 shrink-0 text-[#FF4D1C]"
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                );
              })}
            </div>

            <div className="mx-3 my-2 border-t border-black/[0.06]" />
            <div className="px-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#6E6E73]">
              Alat & Informasi
            </div>
            <div className="space-y-0.5">
              {TOOL_ITEMS.map((item) => {
                const active = isActive(item.matchPath);
                const Icon = item.icon;
                const isWatch = item.matchPath === '/pantauan' && watchItems.length > 0;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-3 rounded-[16px] px-3 py-2.5 transition-colors ${
                      active
                        ? 'bg-[#FFF4F0] text-[#1D1D1F]'
                        : 'text-[#1D1D1F] hover:bg-[#F5F5F7]'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        active
                          ? 'bg-[#FF4D1C] text-white'
                          : 'bg-[#F5F5F7] text-[#424245]'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold leading-tight text-[#1D1D1F]">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-[#6E6E73]">
                        {item.description}
                      </span>
                    </span>
                    {isWatch && (
                      <span
                        className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[10px] font-bold text-white ${
                          reachedCount > 0 ? 'bg-[#059669]' : 'bg-[#1D1D1F]'
                        }`}
                      >
                        {watchItems.length}
                      </span>
                    )}
                    {active && (
                      <Check
                        className="h-4 w-4 shrink-0 text-[#FF4D1C]"
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          </nav>
        </>
      )}
    </>
  );
}

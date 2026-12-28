'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search, Info } from 'lucide-react';
import { useCompare } from '@/context/CompareContext';
import { getEnabledCategories } from '@/data/categories/registry';

export function TopNav() {
  const pathname = usePathname();
  const { compareSlugs, openSearch } = useCompare();

  const enabledCategories = getEnabledCategories();
  const showCategorySwitcher = enabledCategories.length > 1;

  const navItems = [
    { href: '/', label: 'Finder', matchPath: '/' },
    { href: '/katalog', label: 'Katalog', matchPath: '/katalog' },
    { href: '/rotasi', label: 'Rotasi', matchPath: '/rotasi' },
    { href: '/mirip', label: 'Cari Mirip', matchPath: '/mirip' },
    { href: '/panduan', label: 'Panduan', matchPath: '/panduan' },
    {
      href: compareSlugs.length > 0 ? `/bandingkan/?ids=${compareSlugs.join(',')}` : '/bandingkan',
      label: 'Bandingkan',
      badge: compareSlugs.length > 0 ? compareSlugs.length : undefined,
      matchPath: '/bandingkan',
    },
  ];

  const isActive = (matchPath: string) => {
    if (matchPath === '/') return pathname === '/';
    return pathname.startsWith(matchPath);
  };

  return (
    <header className="apple-glass fixed inset-x-0 top-0 z-40 border-b border-black/[0.06]">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Brand Mark + Nav */}
        <div className="flex min-w-0 items-center gap-5 lg:gap-8">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 text-[#1D1D1F] transition-opacity hover:opacity-75"
            aria-label="SaranSepatu Beranda"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1D1D1F]">
              <svg
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M17 6.5C15.5 5 13 4.5 10.5 5C8 5.5 6.5 7 6.5 8.8C6.5 11.8 11 11.6 14 12.6C16.8 13.5 17.8 15 17.5 16.8C17.1 18.8 14.5 20 11.2 19.6C8.5 19.3 6.8 18 5.8 16.5" />
                <circle cx="17.5" cy="6.2" r="1.6" fill="#FF4D1C" stroke="none" />
              </svg>
            </span>
            <span className="font-display text-[15px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
              SaranSepatu
            </span>
          </Link>

          {showCategorySwitcher && (
            <div className="hidden items-center gap-1 border-l border-black/[0.08] pl-4 lg:flex">
              {enabledCategories.map((cat) => (
                <Link
                  key={cat.id}
                  href={cat.finderPath}
                  className="rounded-full px-2.5 py-1 text-xs font-medium text-[#6E6E73] transition-colors hover:bg-[#F5F5F7] hover:text-[#1D1D1F]"
                >
                  {cat.shortName}
                </Link>
              ))}
            </div>
          )}

          <nav
            aria-label="Navigasi utama"
            className="hidden h-14 items-stretch gap-4 md:flex lg:gap-6"
          >
            {navItems.map((item) => {
              const active = isActive(item.matchPath);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-0.5 text-[12.5px] font-medium transition-colors lg:text-[13px] ${
                    active
                      ? 'border-[#FF4D1C] font-semibold text-[#1D1D1F]'
                      : 'border-transparent text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  <span>
                    {item.matchPath === '/mirip' ? (
                      <>
                        <span className="hidden lg:inline">Cari </span>Mirip
                      </>
                    ) : (
                      item.label
                    )}
                  </span>
                  {item.badge !== undefined && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF4D1C] px-1 font-mono text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right utilities */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={openSearch}
            className="inline-flex h-8 w-8 items-center justify-center gap-2 rounded-full bg-[#F5F5F7] text-xs font-medium text-[#424245] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F] lg:w-auto lg:px-3"
            aria-label="Cari sepatu (Ctrl+K)"
          >
            <Search className="h-3.5 w-3.5 text-[#6E6E73]" />
            <span className="hidden lg:inline">Cari</span>
            <kbd className="hidden rounded-full bg-white/80 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#86868B] lg:inline">
              ⌘K
            </kbd>
          </button>

          <Link
            href="/tentang"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors md:w-auto md:px-2.5 md:text-xs md:font-medium ${
              pathname.startsWith('/tentang')
                ? 'bg-[#FFF1ED] text-[#FF4D1C] md:bg-transparent'
                : 'bg-[#F5F5F7] text-[#6E6E73] hover:bg-[#E8E8ED] hover:text-[#1D1D1F] md:bg-transparent md:hover:bg-[#F5F5F7]'
            }`}
            aria-label="Tentang SaranSepatu"
          >
            <Info className="h-4 w-4 md:hidden" />
            <span className="hidden md:inline">Tentang</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

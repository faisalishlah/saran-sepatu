'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Search, X, Info } from 'lucide-react';
import { useCompare } from '@/context/CompareContext';
import { getEnabledCategories } from '@/data/categories/registry';

export function TopNav() {
  const pathname = usePathname();
  const { compareSlugs, openSearch } = useCompare();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const enabledCategories = getEnabledCategories();
  const showCategorySwitcher = enabledCategories.length > 1;

  const navItems = [
    { href: '/', label: 'Finder', matchPath: '/' },
    { href: '/katalog', label: 'Katalog', matchPath: '/katalog' },
    { href: '/rotasi', label: 'Rotasi', matchPath: '/rotasi' },
    { href: '/mirip', label: 'Cari Mirip', matchPath: '/mirip' },
    {
      href: compareSlugs.length > 0 ? `/bandingkan?ids=${compareSlugs.join(',')}` : '/bandingkan',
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
    <>
      <header className="fixed inset-x-0 top-0 z-40 border-b border-[#E5E7EB] bg-white/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Left: Brand Mark + Nav */}
          <div className="flex min-w-0 items-center gap-7">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 text-[#111318] transition-opacity hover:opacity-80"
              aria-label="SaranSepatu Beranda"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111318]">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M17 6.5C15.5 5 13 4.5 10.5 5C8 5.5 6.5 7 6.5 8.8C6.5 11.8 11 11.6 14 12.6C16.8 13.5 17.8 15 17.5 16.8C17.1 18.8 14.5 20 11.2 19.6C8.5 19.3 6.8 18 5.8 16.5" />
                  <circle cx="17.5" cy="6.2" r="1.5" fill="#FF4D1C" stroke="none" />
                </svg>
              </span>
              <span className="font-display text-[16px] font-extrabold tracking-tight text-[#111318]">
                SaranSepatu
              </span>
            </Link>

            {showCategorySwitcher && (
              <div className="hidden items-center gap-1 border-l border-[#E5E7EB] pl-4 lg:flex">
                {enabledCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={cat.finderPath}
                    className="rounded-md px-2.5 py-1 text-xs font-semibold text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#111318]"
                  >
                    {cat.shortName}
                  </Link>
                ))}
              </div>
            )}

            <nav
              aria-label="Navigasi utama"
              className="hidden h-14 items-stretch gap-5 md:flex"
            >
              {navItems.map((item) => {
                const active = isActive(item.matchPath);
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={`relative inline-flex items-center gap-1.5 border-b-2 px-0.5 text-[13px] font-semibold transition-colors ${
                      active
                        ? 'border-[#FF4D1C] text-[#111318]'
                        : 'border-transparent text-[#64748B] hover:text-[#111318]'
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
            </nav>
          </div>

          {/* Right utilities */}
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={openSearch}
              className="inline-flex h-8 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F8F9FB] px-3 text-xs font-medium text-[#334155] transition-colors hover:border-[#CBD5E1] hover:bg-white hover:text-[#111318]"
              aria-label="Cari sepatu (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5 text-[#64748B]" />
              <span className="hidden sm:inline">Cari...</span>
              <kbd className="hidden rounded bg-[#E2E8F0] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#475569] lg:inline">
                ⌘K
              </kbd>
            </button>

            <Link
              href="/tentang"
              className={`hidden h-8 items-center rounded-lg px-2 text-xs font-semibold transition-colors lg:inline-flex ${
                pathname.startsWith('/tentang')
                  ? 'text-[#FF4D1C]'
                  : 'text-[#64748B] hover:text-[#111318]'
              }`}
            >
              Tentang
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#111318] transition-colors hover:bg-[#F1F5F9] md:hidden"
              aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile slide-down menu */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-x-0 top-14 z-30 border-b border-[#E5E7EB] bg-white p-4 shadow-lg md:hidden"
          role="dialog"
          aria-label="Menu navigasi mobile"
        >
          <div className="grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const active = isActive(item.matchPath);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'border-[#111318] bg-[#111318] text-white'
                      : 'border-[#E5E7EB] bg-[#F8F9FB] text-[#334155] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF4D1C] px-1.5 font-mono text-[11px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
          <Link
            href="/tentang"
            onClick={() => setMobileMenuOpen(false)}
            className="mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#64748B] hover:bg-[#F8F9FB] hover:text-[#111318]"
          >
            <Info className="h-3.5 w-3.5" />
            Tentang SaranSepatu &amp; Transparansi Afiliasi
          </Link>
        </div>
      )}
    </>
  );
}

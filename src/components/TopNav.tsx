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
      <header className="fixed inset-x-0 top-0 z-40 border-b border-white/[0.08] bg-[#090A0D]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Left: Brand Mark */}
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 text-[#F8FAFC] transition-opacity hover:opacity-85"
            aria-label="SaranSepatu Beranda"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#181B22]">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="#F8FAFC"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M17 6.5C15.5 5 13 4.5 10.5 5C8 5.5 6.5 7 6.5 8.8C6.5 11.8 11 11.6 14 12.6C16.8 13.5 17.8 15 17.5 16.8C17.1 18.8 14.5 20 11.2 19.6C8.5 19.3 6.8 18 5.8 16.5" />
                <circle cx="17.5" cy="6.2" r="1.5" fill="#FF4D1C" stroke="none" />
              </svg>
            </span>
            <span className="font-display text-[16px] font-bold tracking-tight">
              SaranSepatu
            </span>
          </Link>

          {showCategorySwitcher && (
            <div className="hidden items-center gap-1 border-l border-white/10 pl-4 lg:flex">
              {enabledCategories.map((cat) => (
                <Link
                  key={cat.id}
                  href={cat.finderPath}
                  className="rounded-md px-2.5 py-1 text-xs font-medium text-[#94A3B8] transition-colors hover:bg-white/5 hover:text-[#F8FAFC]"
                >
                  {cat.shortName}
                </Link>
              ))}
            </div>
          )}

          {/* Center minimal links */}
          <nav
            aria-label="Navigasi utama"
            className="hidden h-14 items-stretch gap-6 md:flex"
          >
            {navItems.map((item) => {
              const active = isActive(item.matchPath);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`relative inline-flex items-center gap-1.5 border-b-2 px-0.5 text-[13px] font-medium transition-colors ${
                    active
                      ? 'border-[#FF4D1C] text-[#F8FAFC]'
                      : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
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

          {/* Right utilities */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={openSearch}
              className="inline-flex h-8 items-center gap-2 rounded-lg border border-white/10 bg-[#12141A] px-2.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-white/20 hover:bg-[#181B22] hover:text-[#F8FAFC]"
              aria-label="Cari sepatu (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5 text-[#94A3B8]" />
              <span className="hidden sm:inline">Cari</span>
              <kbd className="hidden rounded bg-white/8 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#94A3B8] lg:inline">
                ⌘K
              </kbd>
            </button>

            <Link
              href="/tentang"
              className={`hidden h-8 items-center rounded-lg px-2 text-xs font-medium transition-colors lg:inline-flex ${
                pathname.startsWith('/tentang')
                  ? 'text-[#FF4D1C]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Tentang
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#12141A] text-[#F8FAFC] transition-colors hover:bg-[#181B22] md:hidden"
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
          className="fixed inset-x-0 top-14 z-30 border-b border-white/10 bg-[#12141A]/98 p-4 shadow-2xl backdrop-blur-xl md:hidden"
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
                      ? 'border-[#FF4D1C] bg-[#FF4D1C] text-white'
                      : 'border-white/10 bg-[#181B22] text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-bold ${
                        active ? 'bg-white text-[#090A0D]' : 'bg-[#FF4D1C] text-white'
                      }`}
                    >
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
            className="mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#94A3B8] hover:bg-white/5 hover:text-[#F8FAFC]"
          >
            <Info className="h-3.5 w-3.5" />
            Tentang SaranSepatu &amp; Transparansi Afiliasi
          </Link>
        </div>
      )}
    </>
  );
}

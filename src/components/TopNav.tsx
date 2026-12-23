'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Search, X, Sparkles, Grid2X2, Shuffle, Scale, Info } from 'lucide-react';
import { useCompare } from '@/context/CompareContext';
import { getEnabledCategories } from '@/data/categories/registry';

export function TopNav() {
  const pathname = usePathname();
  const { compareSlugs, openSearch } = useCompare();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const enabledCategories = getEnabledCategories();
  const showCategorySwitcher = enabledCategories.length > 1;

  const navItems = [
    { href: '/', label: 'Finder', icon: Sparkles },
    { href: '/katalog', label: 'Katalog', icon: Grid2X2 },
    { href: '/mirip', label: 'Cari Mirip', icon: Shuffle },
    {
      href: compareSlugs.length > 0 ? `/bandingkan?ids=${compareSlugs.join(',')}` : '/bandingkan',
      label: 'Bandingkan',
      icon: Scale,
      badge: compareSlugs.length > 0 ? compareSlugs.length : undefined,
      matchPath: '/bandingkan',
    },
  ];

  const isActive = (href: string, matchPath?: string) => {
    const target = matchPath ?? href;
    if (target === '/') return pathname === '/';
    return pathname.startsWith(target);
  };

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 border-b border-zinc-200/70 bg-[#F7F7F5]/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand mark */}
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 text-[#0F172A] transition-opacity hover:opacity-80"
            aria-label="SaranSepatu Beranda"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F172A] text-white">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 6.5C15.5 5 13 4.5 10.5 5C8 5.5 6.5 7 6.5 8.8C6.5 11.8 11 11.6 14 12.6C16.8 13.5 17.8 15 17.5 16.8C17.1 18.8 14.5 20 11.2 19.6C8.5 19.3 6.8 18 5.8 16.5" />
                <circle cx="17.5" cy="6.2" r="1.4" fill="#B8F200" stroke="none" />
              </svg>
            </span>
            <span className="font-display text-[15px] font-bold tracking-tight">
              SaranSepatu
            </span>
          </Link>

          {/* Optional multi-category switcher (hidden in V1 while only running is enabled) */}
          {showCategorySwitcher && (
            <div className="hidden items-center gap-1 rounded-full bg-zinc-200/70 p-1 lg:flex">
              {enabledCategories.map((cat) => (
                <Link
                  key={cat.id}
                  href={cat.finderPath}
                  className="rounded-full px-3 py-1 text-xs font-semibold text-zinc-700 transition-colors hover:text-[#0F172A]"
                >
                  {cat.shortName}
                </Link>
              ))}
            </div>
          )}

          {/* Primary center pill nav (desktop) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-0.5 rounded-full border border-zinc-200/80 bg-white/90 p-1 shadow-[0_2px_8px_rgba(15,23,42,0.04)] md:flex"
          >
            {navItems.map((item) => {
              const active = isActive(item.href, item.matchPath);
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#0F172A] text-white shadow-sm'
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-[#0F172A]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                        active ? 'bg-[#B8F200] text-[#0F172A]' : 'bg-[#2563EB] text-white'
                      }`}
                    >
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
              className="inline-flex h-9 items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-600 shadow-[0_1px_4px_rgba(15,23,42,0.04)] transition-colors hover:border-zinc-300 hover:text-[#0F172A]"
              aria-label="Cari sepatu (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cari</span>
              <kbd className="hidden rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-500 lg:inline">
                ⌘K
              </kbd>
            </button>

            <Link
              href="/tentang"
              className="hidden h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-200/60 hover:text-[#0F172A] lg:inline-flex"
            >
              Tentang
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 md:hidden"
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
          className="fixed inset-x-0 top-14 z-30 border-b border-zinc-200 bg-white/98 p-3 shadow-lg backdrop-blur-md md:hidden"
          role="dialog"
          aria-label="Menu navigasi mobile"
        >
          <div className="grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const active = isActive(item.href, item.matchPath);
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                        active ? 'bg-[#B8F200] text-[#0F172A]' : 'bg-[#2563EB] text-white'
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
            className="mt-2 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <Info className="h-3.5 w-3.5" />
            Tentang SaranSepatu & Transparansi Afiliasi
          </Link>
        </div>
      )}
    </>
  );
}

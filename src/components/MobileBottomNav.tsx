'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Compass,
  Grid2X2,
  BookOpen,
  Scale,
  Wrench,
  Repeat2,
  Shuffle,
  Info,
  X,
  Check,
} from 'lucide-react';
import { useCompare } from '@/context/CompareContext';

const TOOL_ITEMS = [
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

export function MobileBottomNav() {
  const pathname = usePathname();
  const { compareSlugs, isSearchOpen } = useCompare();
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsButtonRef = useRef<HTMLButtonElement>(null);

  const isActive = (matchPath: string) => {
    if (matchPath === '/') return pathname === '/';
    return pathname.startsWith(matchPath);
  };

  const isToolsActive = TOOL_ITEMS.some((item) => isActive(item.matchPath));

  // Close sheet on route change
  useEffect(() => {
    setToolsOpen(false);
  }, [pathname]);

  // Close sheet if global search opens
  useEffect(() => {
    if (isSearchOpen) setToolsOpen(false);
  }, [isSearchOpen]);

  // Handle Escape close and body scroll lock while sheet is open
  useEffect(() => {
    if (!toolsOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setToolsOpen(false);
        toolsButtonRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [toolsOpen]);

  const primaryTabs = [
    { href: '/', label: 'Finder', matchPath: '/', icon: Compass },
    { href: '/katalog', label: 'Katalog', matchPath: '/katalog', icon: Grid2X2 },
    { href: '/panduan', label: 'Panduan', matchPath: '/panduan', icon: BookOpen },
    {
      href: compareSlugs.length > 0 ? `/bandingkan/?ids=${compareSlugs.join(',')}` : '/bandingkan',
      label: 'Bandingkan',
      matchPath: '/bandingkan',
      icon: Scale,
      badge: compareSlugs.length > 0 ? compareSlugs.length : undefined,
    },
  ];

  return (
    <>
      {toolsOpen && (
        <>
          {/* Backdrop stops right above the bottom bar so tapping any tab or Alat still works */}
          <div
            className="fixed inset-x-0 bottom-[calc(56px+1px+env(safe-area-inset-bottom))] top-0 z-[45] bg-black/25 backdrop-blur-[2px] animate-backdrop-in md:hidden"
            onClick={() => setToolsOpen(false)}
            aria-hidden="true"
          />
          <div
            id="mobile-tools-sheet"
            role="dialog"
            aria-modal="false"
            aria-label="Alat dan informasi lainnya"
            className="fixed inset-x-3 bottom-[calc(56px+1px+env(safe-area-inset-bottom)+0.6rem)] z-[46] rounded-[24px] bg-white/95 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.2)] ring-1 ring-black/[0.08] backdrop-blur-xl animate-sheet-up md:hidden"
          >
            <div className="flex items-center justify-between px-3 pb-1.5 pt-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                Alat & Informasi
              </span>
              <button
                type="button"
                onClick={() => setToolsOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F7] text-[#424245] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F]"
                aria-label="Tutup menu alat"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-1">
              {TOOL_ITEMS.map((item) => {
                const active = isActive(item.matchPath);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setToolsOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[54px] items-center gap-3 rounded-[16px] px-3 py-2 transition-colors ${
                      active
                        ? 'bg-[#FFF4F0] text-[#1D1D1F]'
                        : 'text-[#1D1D1F] hover:bg-[#F5F5F7] active:bg-[#E8E8ED]'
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
                      <span className="block text-[13.5px] font-semibold leading-tight text-[#1D1D1F]">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block truncate text-[11.5px] text-[#6E6E73]">
                        {item.description}
                      </span>
                    </span>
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
          </div>
        </>
      )}

      <nav
        aria-label="Navigasi bawah mobile"
        className="apple-glass fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.06] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid h-[56px] grid-cols-5">
          {primaryTabs.map((item) => {
            const active = isActive(item.matchPath);
            const Icon = item.icon;
            return (
              <Link
                key={item.matchPath}
                href={item.href}
                onClick={() => setToolsOpen(false)}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] transition-colors ${
                  active ? 'font-semibold text-[#FF4D1C]' : 'font-medium text-[#6E6E73]'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Icon className="h-[20px] w-[20px]" strokeWidth={active ? 2.2 : 1.75} aria-hidden="true" />
                  {item.badge !== undefined && (
                    <span className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF4D1C] px-1 font-mono text-[9px] font-bold text-white ring-2 ring-white">
                      {item.badge}
                    </span>
                  )}
                </span>
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            );
          })}

          <button
            ref={toolsButtonRef}
            type="button"
            onClick={() => setToolsOpen((prev) => !prev)}
            aria-expanded={toolsOpen}
            aria-controls="mobile-tools-sheet"
            className={`relative flex flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] transition-colors ${
              isToolsActive || toolsOpen
                ? 'font-semibold text-[#FF4D1C]'
                : 'font-medium text-[#6E6E73]'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <Wrench
                className="h-[20px] w-[20px]"
                strokeWidth={isToolsActive || toolsOpen ? 2.2 : 1.75}
                aria-hidden="true"
              />
              {isToolsActive && !toolsOpen && (
                <span
                  className="absolute -right-1 -top-0.5 h-1.5 w-1.5 rounded-full bg-[#FF4D1C] ring-2 ring-white"
                  aria-hidden="true"
                />
              )}
            </span>
            <span className="whitespace-nowrap">Alat</span>
          </button>
        </div>
      </nav>
    </>
  );
}

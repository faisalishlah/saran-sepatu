'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Compass, Grid2X2, Repeat2, Shuffle, Scale } from 'lucide-react';
import { useCompare } from '@/context/CompareContext';

export function MobileBottomNav() {
  const pathname = usePathname();
  const { compareSlugs } = useCompare();

  const items = [
    { href: '/', label: 'Finder', matchPath: '/', icon: Compass },
    { href: '/katalog', label: 'Katalog', matchPath: '/katalog', icon: Grid2X2 },
    { href: '/rotasi', label: 'Rotasi', matchPath: '/rotasi', icon: Repeat2 },
    { href: '/mirip', label: 'Mirip', matchPath: '/mirip', icon: Shuffle },
    {
      href: compareSlugs.length > 0 ? `/bandingkan/?ids=${compareSlugs.join(',')}` : '/bandingkan',
      label: 'Adu',
      matchPath: '/bandingkan',
      icon: Scale,
      badge: compareSlugs.length > 0 ? compareSlugs.length : undefined,
    },
  ];

  const isActive = (matchPath: string) => {
    if (matchPath === '/') return pathname === '/';
    return pathname.startsWith(matchPath);
  };

  return (
    <nav
      aria-label="Navigasi bawah mobile"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E7EB] bg-white/96 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <div className="grid h-[58px] grid-cols-5">
        {items.map((item) => {
          const active = isActive(item.matchPath);
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] transition-colors ${
                active ? 'font-extrabold text-[#FF4D1C]' : 'font-semibold text-[#64748B]'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              {active && (
                <span className="absolute top-0 h-[2.5px] w-8 rounded-b-full bg-[#FF4D1C]" />
              )}
              <span className="relative inline-flex items-center justify-center">
                <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.4 : 2} />
                {item.badge !== undefined && (
                  <span className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF4D1C] px-1 font-mono text-[9px] font-bold text-white ring-2 ring-white">
                    {item.badge}
                  </span>
                )}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

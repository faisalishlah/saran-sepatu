'use client';

import React, { useState } from 'react';

interface ShoeDetailTabsProps {
  overview: React.ReactNode;
  specs: React.ReactNode;
}

export function ShoeDetailTabs({ overview, specs }: ShoeDetailTabsProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'specs'>('overview');

  return (
    <div className="mt-8 sm:mt-10">
      {/* Mobile-only sticky segmented switcher */}
      <div className="apple-glass sticky top-14 z-20 -mx-4 mb-5 border-y border-black/[0.06] px-4 py-2 sm:hidden">
        <div
          className="grid grid-cols-2 gap-1 rounded-full bg-[#F5F5F7] p-1"
          role="tablist"
          aria-label="Bagian detail sepatu"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
            className={`inline-flex h-9 items-center justify-center rounded-full text-xs font-semibold transition-all ${
              activeTab === 'overview'
                ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            Ringkasan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'specs'}
            onClick={() => setActiveTab('specs')}
            className={`inline-flex h-9 items-center justify-center rounded-full text-xs font-semibold transition-all ${
              activeTab === 'specs'
                ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            Spesifikasi
          </button>
        </div>
      </div>

      {/* Both sections stay mounted in DOM for SSR/SEO; desktop renders balanced 12-col layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div
          className={`${
            activeTab === 'overview' ? 'block' : 'hidden sm:block'
          } lg:col-span-5`}
        >
          {overview}
        </div>
        <div
          className={`${
            activeTab === 'specs' ? 'block' : 'hidden sm:block'
          } lg:col-span-7`}
        >
          {specs}
        </div>
      </div>
    </div>
  );
}

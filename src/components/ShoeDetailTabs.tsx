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
      {/* Mobile-only sticky segmented switcher (X-BIONIC micro-pattern) */}
      <div className="sticky top-14 z-20 -mx-4 mb-5 border-y border-[#E5E7EB] bg-white/95 px-4 py-2 backdrop-blur-md sm:hidden">
        <div
          className="grid grid-cols-2 gap-1 rounded-xl bg-[#F1F5F9] p-1"
          role="tablist"
          aria-label="Bagian detail sepatu"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
            className={`inline-flex h-9 items-center justify-center rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'overview'
                ? 'bg-[#111318] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[#111318]'
            }`}
          >
            Ringkasan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'specs'}
            onClick={() => setActiveTab('specs')}
            className={`inline-flex h-9 items-center justify-center rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'specs'
                ? 'bg-[#111318] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[#111318]'
            }`}
          >
            Spek Teknis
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

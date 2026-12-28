import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, Compass, Repeat2 } from 'lucide-react';
import { RUNNING_SHOES } from '@/data/categories/running';
import { RUNNING_GUIDES, getGuideCuratedShoes } from '@/data/guides';
import { DATA_LAST_UPDATED_ID } from '@/lib/format';
import { serializeAnswersToHash } from '@/lib/url-state';

export const metadata: Metadata = {
  title: 'Panduan Memilih Sepatu Lari Indonesia',
  description:
    'Kumpulan panduan kurasi sepatu lari untuk pelari Indonesia: brand lokal terbaik, budget 300rb–500rb, kaki lebar, BB > 80 kg, dan pemula hingga marathon.',
  alternates: {
    canonical: 'https://saransepatu.id/panduan',
  },
};

export default function GuidesHubPage() {
  return (
    <main className="mx-auto max-w-6xl bg-white px-4 pb-28 pt-6 sm:px-6 md:pb-24">
      {/* Header */}
      <div className="flex items-baseline gap-3 border-b border-black/[0.06] pb-5">
        <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
          Panduan
        </h1>
        <span className="font-mono-nums text-sm font-medium text-[#6E6E73]">
          {DATA_LAST_UPDATED_ID}
        </span>
      </div>

      {/* Guide Grid */}
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {RUNNING_GUIDES.map((guide) => {
          const curated = getGuideCuratedShoes(guide, RUNNING_SHOES);
          const finderHref = `/${serializeAnswersToHash(guide.finderAnswers)}`;
          return (
            <article
              key={guide.slug}
              className="group flex flex-col rounded-[28px] bg-[#F5F5F7] p-6 transition-all hover:bg-white hover:shadow-[0_14px_34px_rgba(0,0,0,0.08)] hover:ring-1 hover:ring-black/[0.06]"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                <span className="text-[#FF4D1C]">{guide.badge}</span>
                <span className="font-mono-nums text-[#6E6E73]">
                  Top {curated.length}
                </span>
              </div>

              <h2 className="mt-2.5 font-display text-lg font-bold leading-snug tracking-tight text-[#1D1D1F] group-hover:text-[#FF4D1C] sm:text-xl">
                <Link href={`/panduan/${guide.slug}`}>{guide.title}</Link>
              </h2>

              <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#6E6E73]">
                {guide.heroLead}
              </p>

              <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                <Link
                  href={`/panduan/${guide.slug}`}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#1D1D1F] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#FF4D1C]"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Baca</span>
                </Link>
                <Link
                  href={finderHref}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-full bg-white px-4 text-xs font-semibold text-[#1D1D1F] ring-1 ring-black/[0.06] transition-colors hover:bg-black/[0.04]"
                >
                  <span>Finder</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {/* Bottom CTA */}
      <section className="mt-8 rounded-[28px] bg-[#161618] p-6 text-white sm:p-8">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <h2 className="font-display text-xl font-bold tracking-tight sm:text-2xl">
            Cari sesuai kaki &amp; budgetmu.
          </h2>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link
              href="/"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#FF4D1C] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
            >
              <Compass className="h-4 w-4" />
              <span>Buka Finder</span>
            </Link>
            <Link
              href="/rotasi"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/[0.12] px-5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.2]"
            >
              <Repeat2 className="h-4 w-4" />
              <span>Rotasi</span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

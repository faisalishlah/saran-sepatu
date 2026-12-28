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
    canonical: 'https://saransepatu.com/panduan',
  },
};

export default function GuidesHubPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6">
      {/* Header */}
      <div className="border-b border-[#E5E7EB] pb-6">
        <div className="mb-2 inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
          <span>Panduan Kurasi · Update {DATA_LAST_UPDATED_ID}</span>
        </div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#111318] sm:text-4xl">
          Panduan Sepatu Lari Indonesia
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#64748B] sm:text-base">
          Mulai dari pertanyaan yang paling sering ditanyakan pelari Indonesia — tiap panduan otomatis mengambil data terbaru dari {RUNNING_SHOES.length} sepatu di database SaranSepatu, lengkap dengan panduan ukuran, kekurangan jujur, dan tautan filter langsung ke Finder.
        </p>
      </div>

      {/* Guide Grid */}
      <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-2">
        {RUNNING_GUIDES.map((guide) => {
          const curated = getGuideCuratedShoes(guide, RUNNING_SHOES);
          const finderHref = `/${serializeAnswersToHash(guide.finderAnswers)}`;
          return (
            <article
              key={guide.slug}
              className="group flex flex-col rounded-3xl border border-[#E5E7EB] bg-white p-5 transition-all hover:border-[#FF4D1C]/40 hover:shadow-[0_12px_32px_rgba(15,23,42,0.06)] sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full border border-[#FF4D1C]/25 bg-[#FFF1ED] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF4D1C]">
                  {guide.badge}
                </span>
                <span className="font-mono-nums text-[11px] font-semibold text-[#64748B]">
                  Top {curated.length} kurasi
                </span>
              </div>

              <h2 className="mt-3 font-display text-lg font-extrabold leading-snug text-[#111318] group-hover:text-[#FF4D1C] sm:text-xl">
                <Link href={`/panduan/${guide.slug}`}>{guide.title}</Link>
              </h2>

              <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                {guide.heroLead}
              </p>

              <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                <Link
                  href={`/panduan/${guide.slug}`}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#111318] px-4 text-xs font-bold text-white transition-colors hover:bg-[#FF4D1C] sm:flex-none"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Baca Panduan</span>
                </Link>
                <Link
                  href={finderHref}
                  className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] px-3.5 text-xs font-semibold text-[#334155] transition-colors hover:border-[#CBD5E1] hover:bg-white hover:text-[#111318]"
                >
                  <span>Buka di Finder</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {/* Bottom CTA */}
      <section className="mt-10 rounded-3xl border border-[#E5E7EB] bg-[#111318] p-6 text-white sm:p-8">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div className="max-w-xl">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#FF8A66]">
              Rekomendasi Personal
            </span>
            <h2 className="mt-1.5 font-display text-xl font-extrabold sm:text-2xl">
              Punya kombinasi kaki, tujuan, dan budget spesifik?
            </h2>
            <p className="mt-1.5 text-sm text-[#CBD5E1]">
              Gunakan Finder interaktif 2D untuk menyaring 125 model sekaligus, atau susun kombinasi 2 sepatu agar sepatu latihan dan race lebih awet.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Link
              href="/"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FF4D1C] px-4 text-xs font-bold text-white transition-colors hover:bg-[#E53E10]"
            >
              <Compass className="h-4 w-4" />
              <span>Buka Finder</span>
            </Link>
            <Link
              href="/rotasi"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 text-xs font-bold text-white transition-colors hover:bg-white/15"
            >
              <Repeat2 className="h-4 w-4" />
              <span>Rotasi 2 Sepatu</span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

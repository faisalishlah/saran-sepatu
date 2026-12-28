import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import {
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Compass,
  ExternalLink,
  Grid2X2,
  Repeat2,
} from 'lucide-react';
import { RUNNING_SHOES } from '@/data/categories/running';
import {
  RUNNING_GUIDES,
  getGuideBySlug,
  getGuideCuratedShoes,
} from '@/data/guides';
import {
  CUSHIONING_LABELS,
  DATA_LAST_UPDATED_ID,
  PRICE_DISCLAIMER_SHORT,
  PRICE_SOURCE_LABEL,
  SIZING_FIT_SHORT,
  WEIGHT_REFERENCE_SIZE,
  formatMm,
  formatPriceRange,
  formatWeight,
} from '@/lib/format';
import {
  getShopeeLink,
  getTikTokShopLink,
  getTokopediaLink,
} from '@/lib/affiliate';
import { answersToCatalogQuery, serializeAnswersToHash } from '@/lib/url-state';
import { ShoeVisual } from '@/components/ShoeVisual';

export function generateStaticParams() {
  return RUNNING_GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) {
    return { title: 'Panduan tidak ditemukan' };
  }
  return {
    title: guide.metaTitle,
    description: guide.metaDescription,
    alternates: {
      canonical: `https://saransepatu.com/panduan/${guide.slug}`,
    },
  };
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) {
    notFound();
  }

  const curated = getGuideCuratedShoes(guide, RUNNING_SHOES);
  const otherGuides = RUNNING_GUIDES.filter((g) => g.slug !== guide.slug);
  const finderHref = `/${serializeAnswersToHash(guide.finderAnswers)}`;
  const catalogHref = `/katalog/${answersToCatalogQuery(guide.finderAnswers)}`;

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: guide.title,
    description: guide.metaDescription,
    itemListElement: curated.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: `${item.shoe.brand} ${item.shoe.name}`,
      url: `https://saransepatu.com/sepatu/${item.shoe.slug}`,
    })),
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: guide.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B]">
        <Link
          href="/panduan"
          className="inline-flex items-center gap-1 font-semibold hover:text-[#111318]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Panduan
        </Link>
        <span>/</span>
        <span className="font-semibold text-[#111318]">{guide.shortTitle}</span>
      </nav>

      {/* Hero */}
      <header className="mt-4 border-b border-[#E5E7EB] pb-6">
        <div className="mb-2 inline-flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#64748B]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
          <span>Panduan Kurasi · Update {DATA_LAST_UPDATED_ID}</span>
          <span>·</span>
          <span className="text-[#FF4D1C]">{guide.badge}</span>
        </div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#111318] sm:text-4xl">
          {guide.title}
        </h1>
        <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-[#334155] sm:text-base">
          {guide.heroLead}
        </p>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <Link
            href={finderHref}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#FF4D1C] px-4 text-xs font-bold text-white transition-colors hover:bg-[#E53E10]"
          >
            <Compass className="h-4 w-4" />
            <span>Buka di Finder (Filter Terisi)</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href={catalogHref}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 text-xs font-bold text-[#111318] transition-colors hover:bg-[#F1F5F9]"
          >
            <Grid2X2 className="h-4 w-4" />
            <span>Lihat di Katalog</span>
          </Link>
        </div>

        <p className="mt-3 text-[11px] text-[#64748B]">
          {PRICE_DISCLAIMER_SHORT} · {PRICE_SOURCE_LABEL} · {WEIGHT_REFERENCE_SIZE}.
        </p>
      </header>

      {/* Quick 30-Second Buying Checklist */}
      <section className="mt-6 rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
        <h2 className="font-display text-base font-extrabold text-[#111318] sm:text-lg">
          Cara Memilih dalam 30 Detik
        </h2>
        <ul className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
          {guide.buyingTips.map((tip) => (
            <li
              key={tip}
              className="flex items-start gap-2 rounded-2xl bg-[#F8F9FB] p-3.5 text-xs leading-relaxed text-[#334155]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Top Curated Shoes */}
      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#111318]">
              Top {curated.length} Rekomendasi Terkurasi
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Diurutkan oleh mesin pencocokan SaranSepatu dengan variasi brand agar pilihan seimbang.
            </p>
          </div>
          <Link
            href={catalogHref}
            className="text-xs font-semibold text-[#FF4D1C] hover:underline"
          >
            Lihat semua opsi →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {curated.map((item, idx) => {
            const { shoe, score, reasons } = item;
            return (
              <article
                key={shoe.id}
                className={`flex flex-col overflow-hidden rounded-3xl border bg-white ${
                  idx === 0 ? 'border-[#FF4D1C]/50 ring-1 ring-[#FF4D1C]/15' : 'border-[#E5E7EB]'
                }`}
              >
                <div className="flex flex-col sm:flex-row">
                  <Link
                    href={`/sepatu/${shoe.slug}`}
                    className="relative flex h-36 w-full shrink-0 items-center justify-center bg-[#F8F9FB] p-4 lab-grid-bg sm:h-auto sm:w-44"
                  >
                    <span
                      className={`absolute left-2.5 top-2.5 rounded-full px-2 py-0.5 font-mono-nums text-[10px] font-bold ${
                        idx === 0
                          ? 'bg-[#FF4D1C] text-white'
                          : 'border border-[#E5E7EB] bg-white text-[#111318]'
                      }`}
                    >
                      #{idx + 1} · {score}%
                    </span>
                    <span
                      className={`absolute bottom-2.5 left-2.5 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                        shoe.brandOrigin === 'local'
                          ? 'border border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                          : 'bg-white text-[#64748B]'
                      }`}
                    >
                      {shoe.brandOrigin === 'local' ? 'Lokal ID' : 'Global'}
                    </span>
                    <ShoeVisual shoe={shoe} showShadow={false} className="h-24 w-full" />
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col p-4">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      {shoe.brand}
                    </div>
                    <h3 className="truncate font-display text-base font-extrabold text-[#111318]">
                      <Link href={`/sepatu/${shoe.slug}`} className="hover:text-[#FF4D1C]">
                        {shoe.name}
                      </Link>
                    </h3>
                    <div className="mt-0.5 font-mono-nums text-xs font-bold text-[#111318]">
                      {formatPriceRange(shoe)}
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-medium text-[#334155]">
                      <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono-nums">
                        {formatWeight(shoe.weightGrams)}
                      </span>
                      <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono-nums">
                        Drop {formatMm(shoe.dropMm)}
                      </span>
                      <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono-nums">
                        Stack {formatMm(shoe.stackHeelMm)}
                      </span>
                      <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5">
                        {CUSHIONING_LABELS[shoe.cushioning].split(' ')[0]}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-semibold ${
                          shoe.sizingAdvice.fit === 'tts'
                            ? 'bg-[#ECFDF5] text-[#047857]'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {SIZING_FIT_SHORT[shoe.sizingAdvice.fit]}
                      </span>
                    </div>

                    {reasons.length > 0 && (
                      <p className="mt-2 text-[11px] leading-snug text-[#475569]">
                        {reasons.slice(0, 2).join(' · ')}
                      </p>
                    )}

                    <div className="mt-2.5 space-y-1 text-[11px]">
                      <div className="flex items-start gap-1.5 text-[#047857]">
                        <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0" />
                        <span className="line-clamp-1">{shoe.prosId[0]}</span>
                      </div>
                      <div className="flex items-start gap-1.5 text-amber-800">
                        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                        <span className="line-clamp-1">{shoe.consId[0]}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-auto grid grid-cols-4 gap-1.5 border-t border-[#F1F5F9] bg-[#F8F9FB]/60 px-3 py-2">
                  <Link
                    href={`/sepatu/${shoe.slug}`}
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white px-2 text-[11px] font-semibold text-[#111318] hover:bg-[#F1F5F9]"
                  >
                    Detail
                  </Link>
                  <a
                    href={getShopeeLink(shoe)}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    className="inline-flex h-9 items-center justify-center gap-0.5 rounded-lg bg-[#FF4D1C] px-2 text-[10.5px] font-bold text-white hover:bg-[#E53E10]"
                  >
                    Shopee
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                  <a
                    href={getTokopediaLink(shoe)}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    className="inline-flex h-9 items-center justify-center gap-0.5 rounded-lg bg-[#059669] px-2 text-[10.5px] font-bold text-white hover:bg-[#047857]"
                  >
                    Tokped
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                  <a
                    href={getTikTokShopLink(shoe)}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    className="inline-flex h-9 items-center justify-center gap-0.5 rounded-lg bg-[#111318] px-2 text-[10.5px] font-bold text-white hover:bg-[#1E222B]"
                  >
                    TikTok
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* FAQ Section */}
      <section className="mt-10 rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-extrabold text-[#111318] sm:text-xl">
          Pertanyaan yang Sering Ditanyakan
        </h2>
        <div className="mt-4 divide-y divide-[#F1F5F9]">
          {guide.faqs.map((faq) => (
            <details key={faq.q} className="group py-3.5 first:pt-0 last:pb-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-[#111318] hover:text-[#FF4D1C]">
                <span>{faq.q}</span>
                <span className="shrink-0 font-mono text-base text-[#64748B] transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Other Guides */}
      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-extrabold text-[#111318]">
            Panduan Lainnya
          </h2>
          <Link
            href="/rotasi"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF4D1C] hover:underline"
          >
            <Repeat2 className="h-3.5 w-3.5" />
            <span>Builder Rotasi 2 Sepatu</span>
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {otherGuides.map((other) => (
            <Link
              key={other.slug}
              href={`/panduan/${other.slug}`}
              className="rounded-2xl border border-[#E5E7EB] bg-white p-4 transition-colors hover:border-[#FF4D1C]/40 hover:bg-[#FFF8F6]"
            >
              <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#FF4D1C]">
                {other.badge}
              </span>
              <div className="mt-1 font-display text-sm font-bold leading-snug text-[#111318]">
                {other.shortTitle}
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">Baca panduan →</div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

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
    <main className="mx-auto max-w-6xl bg-white px-4 pb-24 pt-6 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#86868B]">
        <Link
          href="/panduan"
          className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-3 py-1 font-medium text-[#424245] hover:bg-[#E8E8ED] hover:text-[#1D1D1F]"
        >
          <ArrowLeft className="h-3 w-3" />
          Panduan
        </Link>
        <span>/</span>
        <span className="font-medium text-[#1D1D1F]">{guide.shortTitle}</span>
      </nav>

      {/* Hero */}
      <header className="mt-4 border-b border-black/[0.06] pb-6">
        <div className="mb-2 text-[11px] font-semibold text-[#FF4D1C]">
          {guide.badge} · <span className="text-[#86868B]">{DATA_LAST_UPDATED_ID}</span>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
          {guide.title}
        </h1>
        <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-[#6E6E73] sm:text-base">
          {guide.heroLead}
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href={finderHref}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#FF4D1C] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#E53E10]"
          >
            <Compass className="h-4 w-4" />
            <span>Buka di Finder</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href={catalogHref}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#F5F5F7] px-5 text-xs font-semibold text-[#1D1D1F] transition-colors hover:bg-[#E8E8ED]"
          >
            <Grid2X2 className="h-4 w-4" />
            <span>Katalog</span>
          </Link>
        </div>

        <p className="mt-3 text-[11px] text-[#86868B]">
          {PRICE_DISCLAIMER_SHORT} · {PRICE_SOURCE_LABEL} · {WEIGHT_REFERENCE_SIZE}.
        </p>
      </header>

      {/* Quick 30-Second Buying Checklist */}
      <section className="mt-6 rounded-[28px] bg-[#F5F5F7] p-5 sm:p-6">
        <h2 className="font-display text-base font-bold text-[#1D1D1F] sm:text-lg">
          Checklist Cepat
        </h2>
        <ul className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
          {guide.buyingTips.map((tip) => (
            <li
              key={tip}
              className="flex items-start gap-2 rounded-[20px] bg-white p-3.5 text-xs leading-relaxed text-[#424245]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Top Curated Shoes */}
      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-display text-xl font-bold tracking-tight text-[#1D1D1F]">
            Top {curated.length}
          </h2>
          <Link
            href={catalogHref}
            className="text-xs font-semibold text-[#FF4D1C] hover:underline"
          >
            Semua →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {curated.map((item, idx) => {
            const { shoe, score, reasons } = item;
            return (
              <article
                key={shoe.id}
                className={`flex flex-col overflow-hidden rounded-[24px] bg-white ${
                  idx === 0 ? 'ring-[1.5px] ring-[#FF4D1C]/50' : 'ring-1 ring-black/[0.06]'
                }`}
              >
                <div className="flex flex-col sm:flex-row">
                  <Link
                    href={`/sepatu/${shoe.slug}`}
                    className="relative flex h-36 w-full shrink-0 items-center justify-center bg-[#F5F5F7] p-4 sm:h-auto sm:w-44"
                  >
                    <span
                      className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 font-mono-nums text-[10px] font-bold ${
                        idx === 0
                          ? 'bg-[#FF4D1C] text-white'
                          : 'bg-white/90 text-[#1D1D1F] shadow-xs'
                      }`}
                    >
                      #{idx + 1} · {score}%
                    </span>
                    <ShoeVisual shoe={shoe} className="h-24 w-full" />
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col p-4">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                      <span>{shoe.brand}</span>
                      {shoe.brandOrigin === 'local' && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                      )}
                    </div>
                    <h3 className="truncate font-display text-base font-bold tracking-tight text-[#1D1D1F]">
                      <Link href={`/sepatu/${shoe.slug}`} className="hover:text-[#FF4D1C]">
                        {shoe.name}
                      </Link>
                    </h3>
                    <div className="mt-0.5 font-mono-nums text-xs font-bold text-[#1D1D1F]">
                      {formatPriceRange(shoe)}
                    </div>

                    <div className="mt-1.5 font-mono-nums text-[10.5px] text-[#86868B]">
                      {formatWeight(shoe.weightGrams)} · {formatMm(shoe.dropMm)} ·{' '}
                      {formatMm(shoe.stackHeelMm)} · {CUSHIONING_LABELS[shoe.cushioning].split(' ')[0]} ·{' '}
                      {SIZING_FIT_SHORT[shoe.sizingAdvice.fit]}
                    </div>

                    {reasons[0] && (
                      <p className="mt-2 line-clamp-1 text-[11px] leading-snug text-[#6E6E73]">
                        {reasons[0]}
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

                <div className="mt-auto grid grid-cols-4 gap-1.5 border-t border-black/[0.05] px-3 py-2.5">
                  <Link
                    href={`/sepatu/${shoe.slug}`}
                    className="inline-flex h-8 items-center justify-center rounded-full bg-[#F5F5F7] px-2 text-[11px] font-semibold text-[#1D1D1F] hover:bg-[#E8E8ED]"
                  >
                    Detail
                  </Link>
                  <a
                    href={getShopeeLink(shoe)}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    className="inline-flex h-8 items-center justify-center gap-0.5 rounded-full bg-[#FF4D1C] px-2 text-[10.5px] font-semibold text-white hover:bg-[#E53E10]"
                  >
                    Shopee
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                  <a
                    href={getTokopediaLink(shoe)}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    className="inline-flex h-8 items-center justify-center rounded-full bg-[#F5F5F7] px-2 text-[10.5px] font-semibold text-[#1D1D1F] hover:bg-[#E8E8ED]"
                  >
                    Tokped
                  </a>
                  <a
                    href={getTikTokShopLink(shoe)}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    className="inline-flex h-8 items-center justify-center rounded-full bg-[#1D1D1F] px-2 text-[10.5px] font-semibold text-white hover:opacity-90"
                  >
                    TikTok
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* FAQ Section */}
      <section className="mt-10 rounded-[28px] bg-[#F5F5F7] p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold text-[#1D1D1F] sm:text-xl">
          FAQ
        </h2>
        <div className="mt-3 divide-y divide-black/[0.06]">
          {guide.faqs.map((faq) => (
            <details key={faq.q} className="group py-3.5 first:pt-1 last:pb-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-[#1D1D1F] hover:text-[#FF4D1C]">
                <span>{faq.q}</span>
                <span className="shrink-0 font-mono text-base text-[#86868B] transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-[#6E6E73]">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Other Guides */}
      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#1D1D1F]">
            Panduan Lainnya
          </h2>
          <Link
            href="/rotasi"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF4D1C] hover:underline"
          >
            <Repeat2 className="h-3.5 w-3.5" />
            <span>Rotasi</span>
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {otherGuides.map((other) => (
            <Link
              key={other.slug}
              href={`/panduan/${other.slug}`}
              className="rounded-[22px] bg-[#F5F5F7] p-4 transition-all hover:bg-white hover:shadow-[0_10px_28px_rgba(0,0,0,0.06)] hover:ring-1 hover:ring-black/[0.06]"
            >
              <span className="text-[10px] font-semibold text-[#FF4D1C]">
                {other.badge}
              </span>
              <div className="mt-1 font-display text-sm font-bold leading-snug text-[#1D1D1F]">
                {other.shortTitle}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

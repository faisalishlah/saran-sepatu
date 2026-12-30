import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft, CheckCircle2, AlertTriangle, Ruler } from 'lucide-react';
import { RUNNING_SHOES, getShoeBySlug } from '@/data/categories/running';
import { findSimilarShoes } from '@/lib/matching/similarity';
import {
  ARCH_SUPPORT_LABELS,
  CUSHIONING_LABELS,
  DATA_LAST_UPDATED_ID,
  FOOT_WIDTH_LABELS,
  PLATE_LABELS,
  PRICE_SOURCE_LABEL,
  SIZING_FIT_LABELS,
  TERRAIN_LABELS,
  USE_CASE_LABELS,
  formatMm,
  formatPriceRange,
  formatWeight,
  getEstimatedPriceRange,
  getPriceTier,
} from '@/lib/format';
import { ShoeVisual } from '@/components/ShoeVisual';
import { ShoePageActions } from '@/components/ShoePageActions';
import { ShoeSpecMeters } from '@/components/ShoeSpecMeters';
import { ShoeDetailTabs } from '@/components/ShoeDetailTabs';
import { PriceHistoryCard } from '@/components/PriceHistoryCard';
import {
  PRICE_HISTORY_ENABLED,
  PRICE_SOURCE_DISPLAY,
  formatIsoDateId,
  getRealPriceRecord,
} from '@/lib/price-history';
import { getBeginnerPaceSummary } from '@/lib/shoe-insights';

export function generateStaticParams() {
  return RUNNING_SHOES.map((shoe) => ({ slug: shoe.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const shoe = getShoeBySlug(slug);
  if (!shoe) {
    return { title: 'Sepatu tidak ditemukan' };
  }
  return {
    title: `${shoe.brand} ${shoe.name} — Spesifikasi & Kisaran Harga Indonesia`,
    description: `${shoe.summaryId} Berat ${shoe.weightGrams} g, drop ${shoe.dropMm} mm, kisaran harga ${formatPriceRange(
      shoe
    )}. Bandingkan dan cek harga live di Shopee.`,
    alternates: {
      canonical: `https://saransepatu.id/sepatu/${shoe.slug}`,
    },
  };
}

export default async function ShoeDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shoe = getShoeBySlug(slug);
  if (!shoe) {
    notFound();
  }

  const similar = findSimilarShoes(shoe, RUNNING_SHOES, { limit: 4 });
  const localAlt =
    shoe.brandOrigin === 'global'
      ? findSimilarShoes(shoe, RUNNING_SHOES, { localOnly: true, cheaperOnly: true, limit: 2 })
      : [];
  const priceRange = getEstimatedPriceRange(shoe);
  const priceTier = getPriceTier(shoe.priceIdr);
  const realRecord = getRealPriceRecord(shoe.slug);
  const hasRealOrSimPriceCard = Boolean(realRecord) || PRICE_HISTORY_ENABLED;
  const replacementShoe = shoe.replacedBySlug ? getShoeBySlug(shoe.replacedBySlug) : undefined;
  const priceSourceLabel = realRecord
    ? PRICE_SOURCE_DISPLAY[realRecord.latest.source]
    : PRICE_SOURCE_LABEL;
  const priceDateLabel = realRecord
    ? formatIsoDateId(realRecord.latest.date).fullDateLabel
    : shoe.priceUpdatedAt
    ? formatIsoDateId(shoe.priceUpdatedAt).fullDateLabel
    : DATA_LAST_UPDATED_ID;
  const schemaAvailability =
    shoe.availability === 'discontinued'
      ? 'https://schema.org/OutOfStock'
      : shoe.availability === 'limited'
      ? 'https://schema.org/LimitedAvailability'
      : 'https://schema.org/InStock';

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${shoe.brand} ${shoe.name}`,
    brand: { '@type': 'Brand', name: shoe.brand },
    description: shoe.summaryId,
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'IDR',
      lowPrice: priceRange.min,
      highPrice: priceRange.max,
      availability: schemaAvailability,
      url: `https://saransepatu.id/sepatu/${shoe.slug}`,
    },
  };

  const specs = [
    { label: 'Asal Brand', value: shoe.brandOrigin === 'local' ? 'Brand Lokal Indonesia' : 'Brand Global' },
    { label: 'Kelas Harga', value: `${priceTier.label} (${formatPriceRange(shoe)})` },
    { label: 'Acuan Bobot', value: 'Ukuran standar US 9 / EU 42,5 pria' },
    { label: 'Medan', value: shoe.terrain.map((t) => TERRAIN_LABELS[t]).join(', ') },
    { label: 'Tujuan Lari', value: shoe.useCases.map((u) => USE_CASE_LABELS[u]).join(', ') },
    { label: 'Lebar Kaki', value: shoe.footWidth.map((w) => FOOT_WIDTH_LABELS[w]).join(', ') },
    { label: 'Stabilitas', value: ARCH_SUPPORT_LABELS[shoe.archSupport] },
    { label: 'Ramah BB > 80 kg', value: shoe.heavyRunnerFriendly ? 'Ya (Direkomendasikan)' : 'Kurang disarankan' },
    { label: 'Panduan Ukuran', value: SIZING_FIT_LABELS[shoe.sizingAdvice.fit] },
    { label: 'Sensasi Bantalan', value: CUSHIONING_LABELS[shoe.cushioning] },
    { label: 'Tipe Plat', value: PLATE_LABELS[shoe.plate] },
    { label: 'Teknologi Busa', value: shoe.foamTech },
    { label: 'Material Upper', value: shoe.upperMaterial },
    { label: 'Colorway', value: shoe.colorway.label },
  ];

  return (
    <main className="mx-auto max-w-6xl bg-white px-4 pb-28 pt-6 sm:px-6 md:pb-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />

      <Link
        href="/katalog"
        className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3 py-1.5 text-xs font-medium text-[#424245] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Katalog
      </Link>

      {/* Hero Split */}
      <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="relative flex items-center justify-center rounded-[28px] bg-[#F5F5F7] px-6 pb-12 pt-12 sm:p-12 lg:col-span-7">
          <div className="absolute left-4 top-4 inline-flex max-w-[calc(100%-2rem)] flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-full bg-white/85 px-3 py-1 font-mono-nums text-[10.5px] font-semibold text-[#424245] backdrop-blur-xs">
            <span>{shoe.weightGrams}g</span>
            <span className="opacity-35">·</span>
            <span>Drop {shoe.dropMm}mm</span>
            <span className="opacity-35">·</span>
            <span>Stack {shoe.stackHeelMm}mm</span>
          </div>
          <ShoeVisual shoe={shoe} priority className="h-52 w-full max-w-md sm:h-72" />
          <div className="absolute bottom-4 right-4 inline-flex max-w-[calc(100%-2rem)] items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 backdrop-blur-xs">
            <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
              <span
                className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10"
                style={{ backgroundColor: shoe.colorway.primary }}
              />
              <span
                className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10"
                style={{ backgroundColor: shoe.colorway.accent }}
              />
              <span
                className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10"
                style={{ backgroundColor: shoe.colorway.outsole }}
              />
            </span>
            <span className="truncate text-[10.5px] font-medium text-[#424245]">
              {shoe.colorway.label}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-center lg:col-span-5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#86868B]">
            <span className="font-semibold uppercase tracking-wider text-[#1D1D1F]">
              {shoe.brand}
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              {shoe.brandOrigin === 'local' && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
              )}
              {shoe.brandOrigin === 'local' ? 'Lokal ID' : 'Global'}
            </span>
            <span>·</span>
            <span>{priceTier.label}</span>
            {shoe.availability === 'discontinued' && (
              <span className="rounded-full bg-[#E8E8ED] px-2 py-0.5 text-[10.5px] font-semibold text-[#424245]">
                Stok Habis
              </span>
            )}
            {shoe.availability === 'limited' && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800">
                Stok Terbatas
              </span>
            )}
          </div>

          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            {shoe.name}
          </h1>

          {shoe.availability === 'discontinued' && (
            <div className="mt-3 flex flex-col gap-2 rounded-[20px] bg-amber-50 p-3.5 ring-1 ring-amber-200/70">
              <div className="flex items-start gap-2 text-xs font-medium text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  Stok Official Store habis / seri lama — model ini sulit ditemukan di Shopee Official Store.
                </span>
              </div>
              {replacementShoe ? (
                <Link
                  href={`/sepatu/${replacementShoe.slug}`}
                  className="inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1D1D1F] ring-1 ring-amber-200 transition-colors hover:bg-[#FFF4F0] hover:text-[#FF4D1C]"
                >
                  Lihat Pengganti: {replacementShoe.brand} {replacementShoe.name} →
                </Link>
              ) : (
                <Link
                  href={`/mirip/?shoe=${shoe.slug}`}
                  className="inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1D1D1F] ring-1 ring-amber-200 transition-colors hover:bg-[#FFF4F0] hover:text-[#FF4D1C]"
                >
                  Cari Alternatif Mirip →
                </Link>
              )}
            </div>
          )}

          <div className="mt-3">
            <div className="font-mono-nums text-2xl font-bold text-[#1D1D1F]">
              {formatPriceRange(shoe)}
            </div>
            <p className="mt-1 text-[11px] text-[#86868B]">
              {priceSourceLabel} · Update {priceDateLabel}
            </p>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#424245]">{shoe.summaryId}</p>
          {(() => {
            const paceSummary = getBeginnerPaceSummary(shoe);
            return (
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-semibold text-[#1D1D1F]">
                  {paceSummary.paceLabel}
                </span>
                <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-medium text-[#424245]">
                  {paceSummary.distanceLabel}
                </span>
                <span className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-medium text-[#424245]">
                  {paceSummary.activityLabel}
                </span>
              </div>
            );
          })()}

          {/* Sizing Advice */}
          <div className="mt-4 flex items-start gap-2.5 rounded-[20px] bg-[#F5F5F7] p-3.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#1D1D1F] shadow-xs">
              <Ruler className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold text-[#1D1D1F]">
                {SIZING_FIT_LABELS[shoe.sizingAdvice.fit]}
              </div>
              <p className="mt-0.5 text-xs text-[#6E6E73]">{shoe.sizingAdvice.noteId}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-[18px] bg-[#F5F5F7] p-3">
              <div className="text-[10.5px] text-[#6E6E73]">Berat</div>
              <div className="font-mono-nums text-sm font-bold text-[#1D1D1F]">
                {formatWeight(shoe.weightGrams)}
              </div>
            </div>
            <div className="rounded-[18px] bg-[#F5F5F7] p-3">
              <div className="text-[10.5px] text-[#6E6E73]">Drop</div>
              <div className="font-mono-nums text-sm font-bold text-[#1D1D1F]">
                {formatMm(shoe.dropMm)}
              </div>
            </div>
            <div className="rounded-[18px] bg-[#F5F5F7] p-3">
              <div className="text-[10.5px] text-[#6E6E73]">Stack</div>
              <div className="font-mono-nums text-sm font-bold text-[#1D1D1F]">
                {formatMm(shoe.stackHeelMm)}
              </div>
            </div>
          </div>

          <div className="mt-5">
            <ShoePageActions shoe={shoe} />
          </div>
        </div>
      </div>

      {/* Real Price Tracker Card (shows live data when tracked; simulated stays gated off) */}
      {hasRealOrSimPriceCard && (
        <section className="mt-8">
          <PriceHistoryCard
            shoe={shoe}
            variant="full"
            mode={realRecord ? 'real' : 'simulated'}
          />
        </section>
      )}

      {/* Specs, Telemetry, Pros & Cons */}
      <ShoeDetailTabs
        overview={
          <div className="space-y-4">
            <section className="rounded-[24px] bg-[#F5F5F7] p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#047857]">
                <CheckCircle2 className="h-4 w-4" />
                Kelebihan
              </h2>
              <ul className="mt-3.5 space-y-2.5">
                {shoe.prosId.map((pro) => (
                  <li key={pro} className="flex items-start gap-2.5 text-sm text-[#1D1D1F]">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#059669]" />
                    <span>{pro}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-[24px] bg-[#F5F5F7] p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-amber-800">
                <AlertTriangle className="h-4 w-4" />
                Catatan
              </h2>
              <ul className="mt-3.5 space-y-2.5">
                {shoe.consId.map((con) => (
                  <li key={con} className="flex items-start gap-2.5 text-sm text-[#1D1D1F]">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    <span>{con}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        }
        specs={
          <div className="space-y-4">
            <ShoeSpecMeters shoe={shoe} />
            <section className="rounded-[24px] bg-[#F5F5F7] p-5 sm:p-6">
              <h2 className="font-display text-base font-bold text-[#1D1D1F]">Spesifikasi</h2>
              <dl className="mt-3 divide-y divide-black/[0.06]">
                {specs.map((row) => (
                  <div key={row.label} className="flex items-start justify-between gap-4 py-2.5 text-sm">
                    <dt className="shrink-0 text-[#6E6E73]">{row.label}</dt>
                    <dd className="min-w-0 text-right font-semibold text-[#1D1D1F]">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        }
      />

      {/* Local Alternative Spotlight */}
      {localAlt.length > 0 && (
        <section className="mt-10 rounded-[28px] bg-[#F5F5F7] p-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-[#1D1D1F]">
                Alternatif Lokal Mirip {shoe.name}
              </h2>
            </div>
            <Link
              href={`/mirip/?shoe=${shoe.slug}`}
              className="text-xs font-semibold text-[#FF4D1C] hover:underline"
            >
              Semua alternatif →
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {localAlt.map(({ shoe: alt, similarity, deltas }) => (
              <Link
                key={alt.slug}
                href={`/sepatu/${alt.slug}`}
                className="flex items-center gap-4 rounded-[22px] bg-white p-4 ring-1 ring-black/[0.06] transition-all hover:shadow-[0_10px_28px_rgba(0,0,0,0.07)]"
              >
                <ShoeVisual shoe={alt} showShadow={false} className="h-16 w-28 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-display text-sm font-bold text-[#1D1D1F]">
                      {alt.brand} {alt.name}
                    </span>
                    <span className="font-mono-nums text-xs font-bold text-[#FF4D1C]">
                      {similarity}%
                    </span>
                  </div>
                  <div className="font-mono-nums text-xs font-semibold text-[#424245]">
                    {formatPriceRange(alt)}
                  </div>
                  {deltas[0] && (
                    <div className="mt-1 text-[10.5px] font-medium text-[#047857]">
                      {deltas[0]}
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Similar Shoes */}
      <section className="mt-10">
        <div className="flex items-end justify-between gap-2">
          <h2 className="font-display text-xl font-bold tracking-tight text-[#1D1D1F]">Mirip Lainnya</h2>
          <Link
            href={`/mirip/?shoe=${shoe.slug}`}
            className="text-xs font-semibold text-[#FF4D1C] hover:underline"
          >
            Cari Mirip →
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {similar.map(({ shoe: item, similarity }) => (
            <Link
              key={item.slug}
              href={`/sepatu/${item.slug}`}
              className="group flex flex-col overflow-hidden rounded-[24px] bg-white ring-1 ring-black/[0.06] transition-all hover:shadow-[0_12px_30px_rgba(0,0,0,0.08)]"
            >
              <div className="relative flex h-36 items-center justify-center bg-[#F5F5F7] p-4">
                <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 font-mono-nums text-[10px] font-bold text-[#FF4D1C] shadow-xs">
                  {similarity}%
                </span>
                <ShoeVisual shoe={item} className="h-24 w-full transition-transform duration-300 group-hover:scale-105" />
              </div>
              <div className="min-w-0 p-4">
                <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                  {item.brand}
                </div>
                <div className="truncate font-display text-sm font-bold text-[#1D1D1F] group-hover:text-[#FF4D1C]">
                  {item.name}
                </div>
                <div className="mt-1 font-mono-nums text-xs font-medium text-[#424245]">
                  {formatPriceRange(item)} · {formatWeight(item.weightGrams)}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

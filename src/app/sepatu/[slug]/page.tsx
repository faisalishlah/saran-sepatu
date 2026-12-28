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
  PRICE_DISCLAIMER_FULL,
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
    )}. Bandingkan dan cek harga live di Shopee, Tokopedia & TikTok Shop.`,
    alternates: {
      canonical: `https://saransepatu.com/sepatu/${shoe.slug}`,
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
      availability: 'https://schema.org/InStock',
      url: `https://saransepatu.com/sepatu/${shoe.slug}`,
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
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />

      <Link
        href="/katalog"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] transition-colors hover:text-[#111318]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Kembali ke Katalog
      </Link>

      {/* Hero Split */}
      <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="relative flex items-center justify-center rounded-3xl border border-[#E5E7EB] bg-[#F8F9FB] px-6 pb-12 pt-12 lab-grid-bg sm:p-10 lg:col-span-7">
          <div className="absolute left-3.5 top-3.5 inline-flex max-w-[calc(100%-1.75rem)] items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white/92 px-2.5 py-1 font-mono-nums text-[10px] font-bold uppercase tracking-wider text-[#334155] backdrop-blur-xs">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF4D1C]" />
            <span className="truncate">
              {shoe.weightGrams}g · DROP {shoe.dropMm}mm · STACK {shoe.stackHeelMm}mm
            </span>
          </div>
          <ShoeVisual shoe={shoe} priority className="h-52 w-full max-w-md sm:h-72" />
          <div className="absolute bottom-3.5 right-3.5 inline-flex max-w-[calc(100%-1.75rem)] items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white/92 px-3 py-1 backdrop-blur-xs">
            <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
              <span
                className="h-2.5 w-2.5 rounded-full border border-black/15"
                style={{ backgroundColor: shoe.colorway.primary }}
              />
              <span
                className="h-2.5 w-2.5 rounded-full border border-black/15"
                style={{ backgroundColor: shoe.colorway.accent }}
              />
              <span
                className="h-2.5 w-2.5 rounded-full border border-black/15"
                style={{ backgroundColor: shoe.colorway.outsole }}
              />
            </span>
            <span className="truncate text-[10.5px] font-semibold text-[#334155]">
              {shoe.colorway.label}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-center lg:col-span-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              {shoe.brand}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                shoe.brandOrigin === 'local'
                  ? 'border border-[#10B981]/30 bg-[#ECFDF5] text-[#047857]'
                  : 'bg-[#E2E8F0] text-[#334155]'
              }`}
            >
              {shoe.brandOrigin === 'local' ? 'Brand Lokal ID' : 'Brand Global'}
            </span>
            <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[10px] font-bold text-[#334155]">
              {priceTier.label}
            </span>
            {shoe.heavyRunnerFriendly && (
              <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[10px] font-bold text-sky-800">
                Ramah BB &gt;80kg
              </span>
            )}
          </div>

          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#111318] sm:text-4xl">
            {shoe.name}
          </h1>

          <div className="mt-3">
            <span className="text-xs font-medium text-[#64748B]">Kisaran harga pasaran Indonesia</span>
            <div className="font-mono-nums text-2xl font-bold text-[#111318]">
              {formatPriceRange(shoe)}
            </div>
            <div className="mt-1.5 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] px-3 py-2 text-[11px] leading-relaxed text-[#64748B]">
              <p>{PRICE_DISCLAIMER_FULL}</p>
              <p className="mt-1 font-mono text-[10px] text-[#475569]">
                Update {DATA_LAST_UPDATED_ID} · {PRICE_SOURCE_LABEL}
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#334155]">{shoe.summaryId}</p>

          {/* Sizing Advice Box */}
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5">
            <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-[#111318]" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Panduan Ukuran
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    shoe.sizingAdvice.fit === 'tts'
                      ? 'bg-[#ECFDF5] text-[#047857]'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {SIZING_FIT_LABELS[shoe.sizingAdvice.fit]}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#334155]">{shoe.sizingAdvice.noteId}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
              <div className="text-[11px] text-[#64748B]">Berat</div>
              <div className="font-mono-nums text-sm font-bold text-[#111318]">
                {formatWeight(shoe.weightGrams)}
              </div>
            </div>
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
              <div className="text-[11px] text-[#64748B]">Drop</div>
              <div className="font-mono-nums text-sm font-bold text-[#111318]">
                {formatMm(shoe.dropMm)}
              </div>
            </div>
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
              <div className="text-[11px] text-[#64748B]">Stack</div>
              <div className="font-mono-nums text-sm font-bold text-[#111318]">
                {formatMm(shoe.stackHeelMm)}
              </div>
            </div>
          </div>

          <div className="mt-6">
            <ShoePageActions shoe={shoe} />
          </div>
        </div>
      </div>

      {/* Specs, Telemetry, Pros & Cons with mobile-only sticky Ringkasan | Spek Teknis tabs */}
      <ShoeDetailTabs
        overview={
          <div className="space-y-5">
            <section className="rounded-3xl border border-[#10B981]/25 bg-[#ECFDF5]/40 p-6">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#047857]">
                <CheckCircle2 className="h-5 w-5" />
                Kelebihan Utama
              </h2>
              <ul className="mt-4 space-y-3">
                {shoe.prosId.map((pro) => (
                  <li key={pro} className="flex items-start gap-2.5 text-sm text-[#1E293B]">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#10B981]" />
                    <span>{pro}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-3xl border border-amber-200 bg-amber-50/55 p-6">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-amber-800">
                <AlertTriangle className="h-5 w-5" />
                Perlu Diperhatikan
              </h2>
              <ul className="mt-4 space-y-3">
                {shoe.consId.map((con) => (
                  <li key={con} className="flex items-start gap-2.5 text-sm text-[#1E293B]">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    <span>{con}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        }
        specs={
          <div className="space-y-5">
            <ShoeSpecMeters shoe={shoe} />
            <section className="rounded-3xl border border-[#E5E7EB] bg-white p-6">
              <h2 className="font-display text-lg font-bold text-[#111318]">Spesifikasi Lengkap</h2>
              <dl className="mt-4 divide-y divide-[#F1F5F9]">
                {specs.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <dt className="text-[#64748B]">{row.label}</dt>
                    <dd className="text-right font-semibold text-[#111318]">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        }
      />

      {/* Local Alternative Spotlight (for Global shoes) */}
      {localAlt.length > 0 && (
        <section className="mt-10 rounded-3xl border border-[#E5E7EB] bg-white p-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <span className="rounded-full border border-[#10B981]/30 bg-[#10B981]/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#047857]">
                Alternatif Lokal Lebih Hemat
              </span>
              <h2 className="mt-2 font-display text-xl font-bold text-[#111318]">
                Opsi Brand Indonesia Mirip {shoe.name}
              </h2>
            </div>
            <Link
              href={`/mirip/?shoe=${shoe.slug}`}
              className="text-xs font-semibold text-[#FF4D1C] hover:underline"
            >
              Lihat semua alternatif →
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {localAlt.map(({ shoe: alt, similarity, deltas }) => (
              <Link
                key={alt.slug}
                href={`/sepatu/${alt.slug}`}
                className="flex items-center gap-4 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FB] p-4 transition-colors hover:border-[#FF4D1C]/40 hover:bg-white"
              >
                <ShoeVisual shoe={alt} showShadow={false} className="h-16 w-28 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-display text-sm font-bold text-[#111318]">
                      {alt.brand} {alt.name}
                    </span>
                    <span className="font-mono-nums text-xs font-bold text-[#FF4D1C]">
                      {similarity}%
                    </span>
                  </div>
                  <div className="font-mono-nums text-xs font-semibold text-[#334155]">
                    {formatPriceRange(alt)}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {deltas.slice(0, 2).map((d) => (
                      <span
                        key={d}
                        className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Similar Shoes */}
      <section className="mt-10">
        <div className="flex items-end justify-between gap-2">
          <h2 className="font-display text-xl font-bold text-[#111318]">Sepatu Mirip Lainnya</h2>
          <Link
            href={`/mirip/?shoe=${shoe.slug}`}
            className="text-xs font-semibold text-[#FF4D1C] hover:underline"
          >
            Buka Cari Mirip →
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {similar.map(({ shoe: item, similarity }) => (
            <Link
              key={item.slug}
              href={`/sepatu/${item.slug}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white transition-all hover:border-[#CBD5E1] hover:shadow-md"
            >
              <div className="relative flex h-32 items-center justify-center bg-[#F1F5F9] p-3">
                <span className="absolute left-2.5 top-2.5 rounded-full bg-[#FF4D1C] px-2 py-0.5 font-mono-nums text-[10px] font-bold text-white">
                  {similarity}% mirip
                </span>
                <ShoeVisual shoe={item} showShadow={false} className="h-24 w-full" />
              </div>
              <div className="p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  {item.brand}
                </div>
                <div className="truncate font-display text-sm font-bold text-[#111318] group-hover:text-[#FF4D1C]">
                  {item.name}
                </div>
                <div className="mt-1 font-mono-nums text-xs font-semibold text-[#334155]">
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

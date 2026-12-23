import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { RUNNING_SHOES, getShoeBySlug } from '@/data/categories/running';
import { findSimilarShoes } from '@/lib/matching/similarity';
import {
  ARCH_SUPPORT_LABELS,
  CUSHIONING_LABELS,
  FOOT_WIDTH_LABELS,
  PLATE_LABELS,
  TERRAIN_LABELS,
  USE_CASE_LABELS,
  formatIdr,
  formatIdrShort,
  formatMm,
  formatWeight,
} from '@/lib/format';
import { ShoeVisual } from '@/components/ShoeVisual';
import { ShoePageActions } from '@/components/ShoePageActions';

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
    title: `${shoe.brand} ${shoe.name} — Spesifikasi & Harga Indonesia`,
    description: `${shoe.summaryId} Berat ${shoe.weightGrams} g, drop ${shoe.dropMm} mm, estimasi harga ${formatIdr(
      shoe.priceIdr
    )}. Bandingkan dan cek di Shopee & TikTok Shop.`,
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

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${shoe.brand} ${shoe.name}`,
    brand: { '@type': 'Brand', name: shoe.brand },
    description: shoe.summaryId,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'IDR',
      price: shoe.priceIdr,
      availability: 'https://schema.org/InStock',
      url: `https://saransepatu.com/sepatu/${shoe.slug}`,
    },
  };

  const specs = [
    { label: 'Asal Brand', value: shoe.brandOrigin === 'local' ? 'Brand Lokal Indonesia' : 'Brand Global' },
    { label: 'Medan', value: shoe.terrain.map((t) => TERRAIN_LABELS[t]).join(', ') },
    { label: 'Tujuan Lari', value: shoe.useCases.map((u) => USE_CASE_LABELS[u]).join(', ') },
    { label: 'Lebar Kaki', value: shoe.footWidth.map((w) => FOOT_WIDTH_LABELS[w]).join(', ') },
    { label: 'Stabilitas', value: ARCH_SUPPORT_LABELS[shoe.archSupport] },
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
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8] transition-colors hover:text-[#F8FAFC]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Kembali ke Katalog
      </Link>

      {/* Hero Split */}
      <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="flex items-center justify-center rounded-3xl border border-white/10 bg-[#12141A] p-8 lg:col-span-7">
          <ShoeVisual shoe={shoe} priority className="h-56 w-full max-w-md sm:h-72" />
        </div>

        <div className="flex flex-col justify-center lg:col-span-5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
              {shoe.brand}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                shoe.brandOrigin === 'local'
                  ? 'border border-[#10B981]/30 bg-[#10B981]/15 text-[#34D399]'
                  : 'bg-white/12 text-[#CBD5E1]'
              }`}
            >
              {shoe.brandOrigin === 'local' ? 'Brand Lokal ID' : 'Brand Global'}
            </span>
          </div>

          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-4xl">
            {shoe.name}
          </h1>

          <div className="mt-3">
            <span className="text-xs font-medium text-[#94A3B8]">Estimasi harga retail Indonesia</span>
            <div className="font-mono-nums text-2xl font-bold text-[#F8FAFC]">
              {formatIdr(shoe.priceIdr)}
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#CBD5E1]">{shoe.summaryId}</p>

          <div className="mt-5 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-white/10 bg-[#12141A] p-3">
              <div className="text-[11px] text-[#94A3B8]">Berat</div>
              <div className="font-mono-nums text-sm font-bold text-[#F8FAFC]">
                {formatWeight(shoe.weightGrams)}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#12141A] p-3">
              <div className="text-[11px] text-[#94A3B8]">Drop</div>
              <div className="font-mono-nums text-sm font-bold text-[#F8FAFC]">
                {formatMm(shoe.dropMm)}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#12141A] p-3">
              <div className="text-[11px] text-[#94A3B8]">Stack</div>
              <div className="font-mono-nums text-sm font-bold text-[#F8FAFC]">
                {formatMm(shoe.stackHeelMm)}
              </div>
            </div>
          </div>

          <div className="mt-6">
            <ShoePageActions shoe={shoe} />
          </div>
        </div>
      </div>

      {/* Specs & Pros */}
      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-white/10 bg-[#12141A] p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-bold text-[#F8FAFC]">Kelebihan Utama</h2>
          <ul className="mt-4 space-y-3">
            {shoe.prosId.map((pro) => (
              <li key={pro} className="flex items-start gap-2.5 text-sm text-[#CBD5E1]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4D1C]" />
                <span>{pro}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#12141A] p-6 lg:col-span-7">
          <h2 className="font-display text-lg font-bold text-[#F8FAFC]">Spesifikasi Lengkap</h2>
          <dl className="mt-4 divide-y divide-white/[0.08]">
            {specs.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <dt className="text-[#94A3B8]">{row.label}</dt>
                <dd className="text-right font-semibold text-[#F8FAFC]">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {/* Local Alternative Spotlight (for Global shoes) */}
      {localAlt.length > 0 && (
        <section className="mt-10 rounded-3xl border border-white/10 bg-[#12141A] p-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <span className="rounded-full border border-[#10B981]/30 bg-[#10B981]/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#34D399]">
                Alternatif Lokal Lebih Hemat
              </span>
              <h2 className="mt-2 font-display text-xl font-bold text-[#F8FAFC]">
                Opsi Brand Indonesia Mirip {shoe.name}
              </h2>
            </div>
            <Link
              href={`/mirip?shoe=${shoe.slug}`}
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
                className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#181B22]/60 p-4 transition-colors hover:border-[#FF4D1C]/40 hover:bg-[#12141A]"
              >
                <ShoeVisual shoe={alt} showShadow={false} className="h-16 w-28 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-display text-sm font-bold text-[#F8FAFC]">
                      {alt.brand} {alt.name}
                    </span>
                    <span className="font-mono-nums text-xs font-bold text-[#FF4D1C]">
                      {similarity}%
                    </span>
                  </div>
                  <div className="font-mono-nums text-xs font-semibold text-[#CBD5E1]">
                    {formatIdr(alt.priceIdr)}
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
          <h2 className="font-display text-xl font-bold text-[#F8FAFC]">Sepatu Mirip Lainnya</h2>
          <Link
            href={`/mirip?shoe=${shoe.slug}`}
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
              className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#12141A] transition-all hover:border-white/25 hover:shadow-md"
            >
              <div className="relative flex h-32 items-center justify-center bg-[#181B22] p-3">
                <span className="absolute left-2.5 top-2.5 rounded-full bg-[#FF4D1C] px-2 py-0.5 font-mono-nums text-[10px] font-bold text-white">
                  {similarity}% mirip
                </span>
                <ShoeVisual shoe={item} showShadow={false} className="h-24 w-full" />
              </div>
              <div className="p-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  {item.brand}
                </div>
                <div className="truncate font-display text-sm font-bold text-[#F8FAFC] group-hover:text-[#FF4D1C]">
                  {item.name}
                </div>
                <div className="mt-1 font-mono-nums text-xs font-semibold text-[#CBD5E1]">
                  {formatIdrShort(item.priceIdr)} · {formatWeight(item.weightGrams)}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { CatalogClient } from '@/components/CatalogClient';
import { RUNNING_SHOES, getAllBrands } from '@/data/categories/running';

const TOTAL_SHOES = RUNNING_SHOES.length;
const TOTAL_BRANDS = getAllBrands().length;

export const metadata: Metadata = {
  title: 'Katalog Sepatu Lari',
  description: `Jelajahi dan filter ${TOTAL_SHOES} sepatu lari dari ${TOTAL_BRANDS} brand lokal Indonesia dan global berdasarkan harga, warna gelap/full black, berdiri lama/gym, plat, bantalan, dan lebar kaki.`,
  alternates: {
    canonical: 'https://saransepatu.id/katalog',
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: 'Saran Sepatu',
    title: 'Katalog Sepatu Lari · Saran Sepatu',
    description: `Jelajahi dan filter ${TOTAL_SHOES} sepatu lari dari ${TOTAL_BRANDS} brand lokal Indonesia dan global berdasarkan harga, warna gelap/full black, berdiri lama/gym, plat, bantalan, dan lebar kaki.`,
    url: 'https://saransepatu.id/katalog',
  },
};

export default function CatalogPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl bg-white px-4 py-16 text-center text-sm text-[#6E6E73]">
          Memuat katalog sepatu lari...
        </div>
      }
    >
      <CatalogClient />
    </Suspense>
  );
}

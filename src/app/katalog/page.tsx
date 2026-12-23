import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { CatalogClient } from '@/components/CatalogClient';

export const metadata: Metadata = {
  title: 'Katalog Sepatu Lari',
  description:
    'Jelajahi dan filter 56+ sepatu lari dari brand lokal Indonesia (Ortuseight, 910, Mills, Specs, Ardiles, Kanky) dan brand global berdasarkan harga, plat, bantalan, dan lebar kaki.',
};

export default function CatalogPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-[#94A3B8]">
          Memuat katalog sepatu lari...
        </div>
      }
    >
      <CatalogClient />
    </Suspense>
  );
}

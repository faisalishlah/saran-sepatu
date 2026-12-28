import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { SimilarClient } from '@/components/SimilarClient';

export const metadata: Metadata = {
  title: 'Cari Sepatu Mirip & Alternatif Lokal',
  description:
    'Temukan sepatu lari alternatif dengan karakter serupa, harga lebih murah, atau pilihan brand lokal Indonesia.',
};

export default function SimilarPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl bg-white px-4 py-16 text-center text-sm text-[#6E6E73]">
          Memuat pencari sepatu mirip...
        </div>
      }
    >
      <SimilarClient />
    </Suspense>
  );
}

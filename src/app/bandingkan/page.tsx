import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { CompareClient } from '@/components/CompareClient';

export const metadata: Metadata = {
  title: 'Bandingkan Sepatu Lari',
  description:
    'Bandingkan spesifikasi, berat, drop, stack height, tipe plat, dan estimasi harga hingga 6 sepatu lari secara berdampingan.',
};

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-[#94A3B8]">
          Memuat tabel perbandingan...
        </div>
      }
    >
      <CompareClient />
    </Suspense>
  );
}

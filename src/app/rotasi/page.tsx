import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { RotationClient } from '@/components/RotationClient';

export const metadata: Metadata = {
  title: 'Builder Rotasi 2 Sepatu Lari Sesuai Budget',
  description:
    'Susun kombinasi 2 sepatu lari yang saling melengkapi (Harian + Tempo/Race, Recovery + Tempo, atau Aspal + Trail) sesuai total budget Rupiah.',
  alternates: {
    canonical: 'https://saransepatu.com/rotasi',
  },
};

export default function RotationPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-[#64748B]">
          Memuat Builder Rotasi Sepatu...
        </main>
      }
    >
      <RotationClient />
    </Suspense>
  );
}

import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { AdminPriceLoggerClient } from '@/components/AdminPriceLoggerClient';

export const metadata: Metadata = {
  title: 'Admin Price Logger · Saran Sepatu',
  description: 'Alat mobile internal untuk mencatat harga & stok Shopee Official.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminPriceLoggerPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 py-12 text-center text-sm text-[#6E6E73]">
          Memuat Price Logger...
        </div>
      }
    >
      <AdminPriceLoggerClient />
    </Suspense>
  );
}

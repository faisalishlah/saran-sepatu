import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck, Layers, HeartHandshake } from 'lucide-react';
import { DATA_LAST_UPDATED_ID, WEIGHT_REFERENCE_SIZE } from '@/lib/format';
import { BrandLogo } from '@/components/BrandLogo';

export const metadata: Metadata = {
  title: 'Tentang & Transparansi Afiliasi',
  description:
    'Cara kerja algoritma rekomendasi Saran Sepatu, sumber spesifikasi, kebijakan privasi tanpa cookie, dan transparansi tautan afiliasi Shopee.',
};

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl bg-white px-4 pb-28 pt-8 sm:px-6 md:pb-24">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3 py-1.5 text-xs font-medium text-[#424245] transition-colors hover:bg-[#E8E8ED] hover:text-[#1D1D1F]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Finder
      </Link>

      <div className="mt-5">
        <BrandLogo size="md" className="mb-3" />
        <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
          Tentang Saran Sepatu
        </h1>
      </div>
      <p className="mt-3 text-base leading-relaxed text-[#424245]">
        <strong>Saran Sepatu</strong> adalah panduan independen untuk membantu pelari Indonesia memilih sepatu sesuai kaki, tujuan latihan, dan budget.
      </p>

      <div className="mt-8 space-y-4">
        <section className="rounded-[24px] bg-[#F5F5F7] p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#FF4D1C] shadow-xs">
              <Layers className="h-4 w-4" />
            </span>
            <h2 className="font-display text-lg font-bold text-[#1D1D1F]">
              Penilaian &amp; Sumber Data
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#424245]">
            Spesifikasi teknis (berat, drop, stack, tipe plat, busa, panduan ukuran, dan catatan jujur) dikurasi dari publikasi resmi brand dan pengujian komunitas lari. <strong>{WEIGHT_REFERENCE_SIZE}.</strong> Update terakhir: <strong>{DATA_LAST_UPDATED_ID}</strong>.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#424245]">
            Mesin pencocokan menggabungkan filter wajib (medan dan anggaran) dengan skor tertimbang pada tujuan lari, proteksi sendi (BB &gt; 80 kg), stabilitas, lebar kaki, bantalan, tipe plat, dan asal brand. Karena harga berubah setiap hari, Saran Sepatu menampilkan <strong>Kisaran Harga Pasaran</strong>. Lihat <Link href="/panduan" className="font-semibold text-[#FF4D1C] hover:underline">Panduan</Link> atau <Link href="/rotasi" className="font-semibold text-[#FF4D1C] hover:underline">Rotasi</Link>.
          </p>
        </section>

        <section className="rounded-[24px] bg-[#F5F5F7] p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#059669] shadow-xs">
              <HeartHandshake className="h-4 w-4" />
            </span>
            <h2 className="font-display text-lg font-bold text-[#1D1D1F]">
              Official Store &amp; Afiliasi
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#424245]">
            Tautan pembelian saat ini difokuskan ke <strong>Shopee</strong> melalui <strong>Official Store / Shopee Mall</strong> untuk meminimalkan risiko produk KW.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#424245]">
            Beberapa tautan pembelian dapat menggunakan tautan afiliasi tanpa biaya tambahan. Urutan rekomendasi dihitung murni oleh algoritma spesifikasi.
          </p>
        </section>

        <section className="rounded-[24px] bg-[#F5F5F7] p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1D1D1F] shadow-xs">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <h2 className="font-display text-lg font-bold text-[#1D1D1F]">
              Privasi &amp; Kontak
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#424245]">
            Tanpa login dan tanpa cookie iklan. Jawaban kuis disimpan di URL hash browser; daftar perbandingan disimpan lokal di perangkatmu (<code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-[#1D1D1F]">localStorage</code>).
          </p>
          <p className="mt-3 text-sm text-[#424245]">
            Koreksi data atau usulan sepatu baru:{' '}
            <a href="mailto:halo@saransepatu.id" className="font-semibold text-[#FF4D1C] hover:underline">
              halo@saransepatu.id
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}

import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck, Layers, HeartHandshake } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Tentang & Transparansi Afiliasi',
  description:
    'Cara kerja algoritma rekomendasi SaranSepatu, sumber spesifikasi, kebijakan privasi tanpa cookie, dan transparansi tautan afiliasi Shopee & TikTok Shop.',
};

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8] transition-colors hover:text-[#F8FAFC]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Kembali ke Finder
      </Link>

      <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#F8FAFC]">
        Tentang SaranSepatu
      </h1>
      <p className="mt-3 text-base leading-relaxed text-[#CBD5E1]">
        <strong>SaranSepatu (saransepatu.com)</strong> adalah panduan independen untuk membantu pelari Indonesia memilih sepatu yang benar-benar cocok dengan bentuk kaki, tujuan latihan, dan anggaran — tanpa tersesat di ratusan ulasan yang saling bertolak belakang.
      </p>

      <div className="mt-8 space-y-5">
        <section className="rounded-3xl border border-white/10 bg-[#12141A] p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF4D1C]/15 text-[#FF4D1C]">
              <Layers className="h-4 w-4" />
            </span>
            <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
              Cara Kerja Penilaian &amp; Sumber Data
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
            Spesifikasi teknis (berat, heel-to-toe drop, stack height, tipe plat, dan karakter busa) dikurasi dari publikasi resmi brand serta pengujian komunitas lari. Mesin pencocokan kami menggabungkan <strong>filter wajib</strong> (medan lari dan anggaran) dengan <strong>skor tertimbang</strong> pada tujuan lari, stabilitas, lebar kaki, bantalan, tipe plat, dan asal brand.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
            Estimasi harga ditampilkan dalam Rupiah (IDR) berdasarkan kisaran harga retail pasar Indonesia dan dapat berubah sewaktu-waktu sesuai promo marketplace.
          </p>
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#12141A] p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#10B981]/30 bg-[#10B981]/15 text-[#34D399]">
              <HeartHandshake className="h-4 w-4" />
            </span>
            <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
              Transparansi Afiliasi (Shopee &amp; TikTok Shop)
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
            Beberapa tautan pembelian menuju <strong>Shopee</strong> dan <strong>TikTok Shop</strong> di situs ini dapat menggunakan tautan afiliasi. Jika kamu membeli melalui tautan tersebut, SaranSepatu dapat memperoleh komisi kecil tanpa biaya tambahan apa pun bagi kamu.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
            Urutan rekomendasi dan skor kecocokan dihitung murni oleh algoritma spesifikasi — brand atau toko tidak bisa membayar untuk menaikkan peringkat.
          </p>
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#12141A] p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.07] text-[#F8FAFC]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
              Privasi Tanpa Cookie &amp; Kontak
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
            SaranSepatu tidak memerlukan login dan tidak menanam cookie pelacak iklan. Jawaban kuis disimpan langsung di URL hash browser agar mudah dibagikan, sedangkan daftar perbandingan disimpan lokal di perangkatmu (`localStorage`).
          </p>
          <p className="mt-3 text-sm text-[#CBD5E1]">
            Menemukan kesalahan spesifikasi atau ingin mengusulkan sepatu baru? Hubungi kami di{' '}
            <a href="mailto:halo@saransepatu.com" className="font-semibold text-[#FF4D1C] hover:underline">
              halo@saransepatu.com
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}

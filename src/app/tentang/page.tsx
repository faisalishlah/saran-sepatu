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
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#706B60] transition-colors hover:text-[#141413]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Kembali ke Finder
      </Link>

      <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#141413]">
        Tentang SaranSepatu
      </h1>
      <p className="mt-3 text-base leading-relaxed text-[#3D3A34]">
        <strong>SaranSepatu (saransepatu.com)</strong> adalah panduan independen untuk membantu pelari Indonesia memilih sepatu yang benar-benar cocok dengan bentuk kaki, tujuan latihan, dan anggaran — tanpa tersesat di ratusan ulasan yang saling bertolak belakang.
      </p>

      <div className="mt-8 space-y-5">
        <section className="rounded-3xl border border-[#DFD9CC] bg-[#FFFDF9] p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCECE6] text-[#D94E28]">
              <Layers className="h-4 w-4" />
            </span>
            <h2 className="font-display text-lg font-bold text-[#141413]">
              Cara Kerja Penilaian &amp; Sumber Data
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#3D3A34]">
            Spesifikasi teknis (berat, heel-to-toe drop, stack height, tipe plat, dan karakter busa) dikurasi dari publikasi resmi brand serta pengujian komunitas lari. Mesin pencocokan kami menggabungkan <strong>filter wajib</strong> (medan lari dan anggaran) dengan <strong>skor tertimbang</strong> pada tujuan lari, stabilitas, lebar kaki, bantalan, tipe plat, dan asal brand.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#3D3A34]">
            Estimasi harga ditampilkan dalam Rupiah (IDR) berdasarkan kisaran harga retail pasar Indonesia dan dapat berubah sewaktu-waktu sesuai promo marketplace.
          </p>
        </section>

        <section className="rounded-3xl border border-[#DFD9CC] bg-[#FFFDF9] p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E3EFE8] text-[#1B4332]">
              <HeartHandshake className="h-4 w-4" />
            </span>
            <h2 className="font-display text-lg font-bold text-[#141413]">
              Transparansi Afiliasi (Shopee &amp; TikTok Shop)
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#3D3A34]">
            Beberapa tautan pembelian menuju <strong>Shopee</strong> dan <strong>TikTok Shop</strong> di situs ini dapat menggunakan tautan afiliasi. Jika kamu membeli melalui tautan tersebut, SaranSepatu dapat memperoleh komisi kecil tanpa biaya tambahan apa pun bagi kamu.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#3D3A34]">
            Urutan rekomendasi dan skor kecocokan dihitung murni oleh algoritma spesifikasi — brand atau toko tidak bisa membayar untuk menaikkan peringkat.
          </p>
        </section>

        <section className="rounded-3xl border border-[#DFD9CC] bg-[#FFFDF9] p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAE4D8]/80 text-[#141413]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <h2 className="font-display text-lg font-bold text-[#141413]">
              Privasi Tanpa Cookie &amp; Kontak
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#3D3A34]">
            SaranSepatu tidak memerlukan login dan tidak menanam cookie pelacak iklan. Jawaban kuis disimpan langsung di URL hash browser agar mudah dibagikan, sedangkan daftar perbandingan disimpan lokal di perangkatmu (`localStorage`).
          </p>
          <p className="mt-3 text-sm text-[#3D3A34]">
            Menemukan kesalahan spesifikasi atau ingin mengusulkan sepatu baru? Hubungi kami di{' '}
            <a href="mailto:halo@saransepatu.com" className="font-semibold text-[#D94E28] hover:underline">
              halo@saransepatu.com
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}

import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { CompareProvider } from '@/context/CompareContext';
import { TopNav } from '@/components/TopNav';
import { GlobalSearchModal } from '@/components/GlobalSearchModal';
import { CompareTray } from '@/components/CompareTray';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://saransepatu.com'),
  title: {
    default: 'SaranSepatu — Cari Sepatu Lari yang Cocok dengan Kaki & Budget',
    template: '%s · SaranSepatu',
  },
  description:
    'Jawab 8 pertanyaan singkat untuk menemukan sepatu lari terbaik dari 56+ model brand lokal Indonesia dan global. Bandingkan spesifikasi, cari alternatif lebih murah, dan cek harga di Shopee & TikTok Shop.',
  keywords: [
    'sepatu lari',
    'rekomendasi sepatu lari',
    'sepatu lari lokal',
    'ortuseight',
    '910 nineten',
    'asics novablast',
    'nike pegasus',
    'bandingkan sepatu lari',
    'saransepatu',
  ],
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: 'SaranSepatu',
    title: 'SaranSepatu — Cari Sepatu Lari yang Cocok dengan Kaki & Budget',
    description:
      'Kuis interaktif, katalog spesifikasi lengkap, perbandingan side-by-side, dan fitur Cari Sepatu Mirip untuk pelari Indonesia.',
    url: 'https://saransepatu.com',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SaranSepatu — Pencari Sepatu Lari Indonesia',
    description:
      'Temukan sepatu lari lokal & global yang paling pas dengan bentuk kaki, tujuan lari, dan budget Rupiah.',
  },
  alternates: {
    canonical: 'https://saransepatu.com',
  },
};

export const viewport: Viewport = {
  themeColor: '#F7F7F5',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: 'SaranSepatu',
        url: 'https://saransepatu.com',
        inLanguage: 'id-ID',
        description:
          'Platform rekomendasi, katalog spesifikasi, dan perbandingan sepatu lari untuk pasar Indonesia.',
      },
      {
        '@type': 'Organization',
        name: 'SaranSepatu',
        url: 'https://saransepatu.com',
        email: 'halo@saransepatu.com',
      },
    ],
  };

  return (
    <html
      lang="id"
      className={`${inter.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh bg-[#F7F7F5] text-[#0F172A] antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <CompareProvider>
          <TopNav />
          <div className="pt-14">{children}</div>
          <GlobalSearchModal />
          <CompareTray />
        </CompareProvider>
      </body>
    </html>
  );
}

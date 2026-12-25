import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { CompareProvider } from '@/context/CompareContext';
import { TopNav } from '@/components/TopNav';
import { GlobalSearchModal } from '@/components/GlobalSearchModal';
import { CompareTray } from '@/components/CompareTray';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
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
    default: 'SaranSepatu — Peta Interaktif Pencari Sepatu Lari Indonesia',
    template: '%s · SaranSepatu',
  },
  description:
    'Temukan sepatu lari terbaik lewat peta koordinat Harga × Berat & Bantalan dari 100+ model brand lokal Indonesia dan global. Bandingkan spesifikasi dan cek harga live di Shopee & TikTok Shop.',
  keywords: [
    'sepatu lari',
    'rekomendasi sepatu lari',
    'sepatu lari lokal',
    'ortuseight',
    '910 nineten',
    'mills running',
    'asics novablast',
    'nike pegasus',
    'puma nitro',
    'on cloudmonster',
    'bandingkan sepatu lari',
    'saransepatu',
  ],
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: 'SaranSepatu',
    title: 'SaranSepatu — Peta Interaktif Pencari Sepatu Lari Indonesia',
    description:
      'Spatial Value Map, katalog spesifikasi lengkap, perbandingan side-by-side, dan fitur Cari Sepatu Mirip untuk pelari Indonesia.',
    url: 'https://saransepatu.com',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SaranSepatu — Peta Sepatu Lari Indonesia',
    description:
      'Temukan sepatu lari lokal & global yang paling pas dengan bentuk kaki, tujuan lari, dan budget Rupiah.',
  },
  alternates: {
    canonical: 'https://saransepatu.com',
  },
};

export const viewport: Viewport = {
  themeColor: '#F8F9FB',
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
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh bg-[#F8F9FB] text-[#111318] antialiased">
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

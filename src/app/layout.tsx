import type { Metadata, Viewport } from 'next';
import { Space_Grotesk, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { CompareProvider } from '@/context/CompareContext';
import { TopNav } from '@/components/TopNav';
import { GlobalSearchModal } from '@/components/GlobalSearchModal';
import { CompareTray } from '@/components/CompareTray';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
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
    default: 'SaranSepatu — Kinetic Shoe Finder Sepatu Lari Indonesia',
    template: '%s · SaranSepatu',
  },
  description:
    'Temukan sepatu lari yang paling cocok dengan kaki dan budget lewat showroom interaktif dari 56+ model lokal Indonesia & global. Bandingkan spesifikasi dan cek harga di Shopee & TikTok Shop.',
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
    title: 'SaranSepatu — Kinetic Shoe Finder Sepatu Lari Indonesia',
    description:
      'Showroom interaktif pencocokan sepatu lari, katalog spesifikasi lengkap, perbandingan side-by-side, dan fitur Cari Sepatu Mirip.',
    url: 'https://saransepatu.com',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SaranSepatu — Showroom Sepatu Lari Indonesia',
    description:
      'Temukan sepatu lari lokal & global yang paling pas dengan bentuk kaki, tujuan lari, dan budget Rupiah.',
  },
  alternates: {
    canonical: 'https://saransepatu.com',
  },
};

export const viewport: Viewport = {
  themeColor: '#090A0D',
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
      className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh bg-[#090A0D] text-[#F8FAFC] antialiased">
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

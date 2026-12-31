import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { CompareProvider } from '@/context/CompareContext';
import { PwaProvider } from '@/context/PwaContext';
import { WatchlistProvider } from '@/context/WatchlistContext';
import { TopNav } from '@/components/TopNav';
import { GlobalSearchModal } from '@/components/GlobalSearchModal';
import { CompareTray } from '@/components/CompareTray';
import { RUNNING_SHOES, getAllBrands } from '@/data/categories/running';

const TOTAL_SHOES = RUNNING_SHOES.length;
const TOTAL_BRANDS = getAllBrands().length;

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  style: ['normal', 'italic'],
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
  metadataBase: new URL('https://saransepatu.id'),
  title: {
    default: 'Saran Sepatu — Peta Interaktif Pencari Sepatu Lari Indonesia',
    template: '%s · Saran Sepatu',
  },
  description: `Temukan sepatu lari terbaik lewat peta koordinat Harga × Berat & Bantalan dari ${TOTAL_SHOES} model di ${TOTAL_BRANDS} brand lokal Indonesia (Ortuseight, 910, Mills, Kanky, Ardiles, Specs, League, Eagle, Spotec, Unerd) dan global. Lengkap untuk budget Rp 300rb–Rp 500rb, kaki lebar, berdiri lama, panduan ukuran, dan tautan Official Store.`,
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Saran Sepatu',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/icons/apple-touch-icon.png',
  },
  keywords: [
    'sepatu lari',
    'rekomendasi sepatu lari',
    'sepatu lari lokal',
    'sepatu lari 300rb',
    'ortuseight',
    '910 nineten',
    'mills running',
    'league running',
    'eagle fury',
    'spotec',
    'rotasi sepatu lari',
    'asics novablast',
    'nike pegasus',
    'bandingkan sepatu lari',
    'saransepatu',
  ],
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: 'Saran Sepatu',
    title: 'Saran Sepatu — Peta Interaktif Pencari Sepatu Lari Indonesia',
    description: `Bandingkan ${TOTAL_SHOES} sepatu lari dari ${TOTAL_BRANDS} brand lokal & global lewat peta interaktif, filter budget Rp 300rb–Rp 500rb, kaki lebar, berdiri lama, warna gelap, dan tautan Official Store.`,
    url: 'https://saransepatu.id',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Saran Sepatu — Peta Sepatu Lari Indonesia',
    description: `Temukan sepatu lari lokal & global dari ${TOTAL_SHOES} model (${TOTAL_BRANDS} brand) sesuai bentuk kaki, budget Rp 300rb–Rp 500rb, aktivitas harian, dan pace santai.`,
  },
  alternates: {
    canonical: 'https://saransepatu.id',
  },
};

export const viewport: Viewport = {
  themeColor: '#FFFFFF',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const analyticsProvider = process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER;
  const analyticsId = process.env.NEXT_PUBLIC_ANALYTICS_ID;
  const umamiScriptUrl =
    process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL || 'https://cloud.umami.is/script.js';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: 'Saran Sepatu',
        url: 'https://saransepatu.id',
        inLanguage: 'id-ID',
        description: `Platform rekomendasi, katalog spesifikasi ${TOTAL_SHOES} sepatu lari dari ${TOTAL_BRANDS} brand, builder rotasi 2 sepatu, dan perbandingan sepatu lari untuk pasar Indonesia.`,
      },
      {
        '@type': 'Organization',
        name: 'Saran Sepatu',
        url: 'https://saransepatu.id',
        logo: 'https://saransepatu.id/brand/logo-icon.svg',
        email: 'halo@saransepatu.id',
      },
    ],
  };

  return (
    <html
      lang="id"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh overflow-x-clip bg-white text-[#1D1D1F] antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        {analyticsProvider === 'umami' && analyticsId && (
          <Script
            defer
            src={umamiScriptUrl}
            data-website-id={analyticsId}
            strategy="afterInteractive"
          />
        )}

        {analyticsProvider === 'plausible' && analyticsId && (
          <Script
            defer
            data-domain={analyticsId}
            src="https://plausible.io/js/script.js"
            strategy="afterInteractive"
          />
        )}

        {analyticsProvider === 'ga4' && analyticsId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${analyticsId}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${analyticsId}',{anonymize_ip:true});`}
            </Script>
          </>
        )}

        <PwaProvider>
          <WatchlistProvider>
            <CompareProvider>
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-[#1D1D1F] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg focus:outline-none"
              >
                Langsung ke konten utama
              </a>
              <TopNav />
              <div id="main-content" className="pt-14">{children}</div>
              <GlobalSearchModal />
              <CompareTray />
            </CompareProvider>
          </WatchlistProvider>
        </PwaProvider>
      </body>
    </html>
  );
}

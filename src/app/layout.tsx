import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { CompareProvider } from '@/context/CompareContext';
import { TopNav } from '@/components/TopNav';
import { MobileBottomNav } from '@/components/MobileBottomNav';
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
    'Temukan sepatu lari terbaik lewat peta koordinat Harga × Berat & Bantalan dari 120+ model brand lokal Indonesia (Ortuseight, 910, Mills, Kanky, Ardiles, Specs, League, Eagle, Spotec) dan global. Lengkap dengan panduan ukuran, kekurangan jujur, dan builder rotasi 2 sepatu.',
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
    siteName: 'SaranSepatu',
    title: 'SaranSepatu — Peta Interaktif Pencari Sepatu Lari Indonesia',
    description:
      'Spatial Value Map, panduan ukuran & kekurangan jujur, builder rotasi 2 sepatu, dan fitur Cari Sepatu Mirip untuk pelari Indonesia.',
    url: 'https://saransepatu.com',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SaranSepatu — Peta Sepatu Lari Indonesia',
    description:
      'Temukan sepatu lari lokal & global dari 120+ model sesuai bentuk kaki, berat badan, tujuan lari, dan budget Rupiah.',
  },
  alternates: {
    canonical: 'https://saransepatu.com',
  },
};

export const viewport: Viewport = {
  themeColor: '#F8F9FB',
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
        name: 'SaranSepatu',
        url: 'https://saransepatu.com',
        inLanguage: 'id-ID',
        description:
          'Platform rekomendasi, katalog spesifikasi, builder rotasi 2 sepatu, dan perbandingan sepatu lari untuk pasar Indonesia.',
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

        <CompareProvider>
          <TopNav />
          <div className="pt-14">{children}</div>
          <GlobalSearchModal />
          <CompareTray />
          <MobileBottomNav />
        </CompareProvider>
      </body>
    </html>
  );
}

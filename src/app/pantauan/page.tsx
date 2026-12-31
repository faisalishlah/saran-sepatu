import type { Metadata } from 'next';
import { WatchlistClient } from '@/components/WatchlistClient';

export const metadata: Metadata = {
  title: 'Pantauan Harga Real & Watchlist Sepatu Lari',
  description:
    'Simpan sepatu lari incaranmu, atur target harga promo, dan pantau daftar sepatu yang sedang diskon berdasarkan data harga real harian di Indonesia.',
  alternates: {
    canonical: 'https://saransepatu.id/pantauan',
  },
};

export default function PantauanPage() {
  return <WatchlistClient />;
}

import type { FinderStepConfig } from '@/lib/types';

export const BUDGET_MIN = 300_000;
export const BUDGET_MAX = 4_500_000;
export const BUDGET_STEP = 100_000;

export const BUDGET_PRESETS: Array<{ label: string; value: number | null }> = [
  { label: '≤ Rp 600rb', value: 600_000 },
  { label: '≤ Rp 1,2 jt', value: 1_200_000 },
  { label: '≤ Rp 2 jt', value: 2_000_000 },
  { label: '≤ Rp 3 jt', value: 3_000_000 },
  { label: 'Bebas', value: null },
];

export const RUNNING_FINDER_STEPS: FinderStepConfig[] = [
  {
    id: 'terrain',
    question: 'Di mana kamu paling sering berlari?',
    subtitle: 'Medan menentukan pola grip outsole dan proteksi telapak kaki.',
    type: 'choice',
    options: [
      {
        value: 'road',
        label: 'Aspal / Jalan Raya',
        description: 'Trotoar, CFD, perumahan & rute kota',
        icon: 'road',
      },
      {
        value: 'trail',
        label: 'Trail / Alam',
        description: 'Tanah, bebatuan, jalur bukit & basah',
        icon: 'trail',
      },
      {
        value: 'track',
        label: 'Track / Treadmill',
        description: 'Lintasan stadion & indoor gym',
        icon: 'track',
      },
      {
        value: 'any',
        label: 'Bebas',
        description: 'Tampilkan semua jenis medan',
        icon: 'any',
      },
    ],
  },
  {
    id: 'use',
    question: 'Apa tujuan utama lari kamu?',
    subtitle: 'Membantu mencocokkan karakter busa, bobot, dan responsivitas.',
    type: 'choice',
    options: [
      {
        value: 'daily',
        label: 'Harian / Pemula',
        description: 'Nyaman & awet untuk lari rutin',
        icon: 'daily',
      },
      {
        value: 'recovery',
        label: 'Easy / Recovery',
        description: 'Bantalan ekstra lembut untuk kaki lelah',
        icon: 'recovery',
      },
      {
        value: 'tempo',
        label: 'Tempo / Cepat',
        description: 'Ringan & lincah untuk latihan kecepatan',
        icon: 'tempo',
      },
      {
        value: 'race',
        label: 'Race Day / Lomba',
        description: 'Performa maksimal di 5K hingga Marathon',
        icon: 'race',
      },
      {
        value: 'allrounder',
        label: 'Serba Bisa',
        description: 'Satu sepatu untuk lari santai & cepat',
        icon: 'allrounder',
      },
    ],
  },
  {
    id: 'budgetMax',
    question: 'Berapa budget maksimalmu?',
    subtitle: 'Geser slider atau pilih batas cepat dalam Rupiah (IDR).',
    type: 'budget',
  },
  {
    id: 'footWidth',
    question: 'Bagaimana lebar telapak kakimu?',
    subtitle: 'Mencegah jari kaki terjepit atau lecet saat lari jarak jauh.',
    infoText:
      'Jika kaki depan sering terasa sesak atau jari kelingking menekan dinding sepatu, pilih Lebar (Wide). Banyak brand lokal Indonesia memiliki potongan yang ramah kaki lebar.',
    type: 'choice',
    options: [
      {
        value: 'narrow',
        label: 'Sempit',
        description: 'Telapak ramping & fit rapat',
        icon: 'narrow',
      },
      {
        value: 'normal',
        label: 'Normal',
        description: 'Proporsi kaki standar (D/B)',
        icon: 'normal',
      },
      {
        value: 'wide',
        label: 'Lebar (Wide)',
        description: 'Butuh toe-box lebih lega',
        icon: 'wide',
      },
      {
        value: 'any',
        label: 'Tidak Yakin',
        description: 'Tampilkan semua ukuran lebar',
        icon: 'any',
      },
    ],
  },
  {
    id: 'archSupport',
    question: 'Bagaimana lengkungan & stabilitas kaki?',
    subtitle: 'Menentukan apakah kamu butuh dukungan anti-overpronation.',
    infoText:
      'Uji basah sederhana: injak kertas dengan kaki basah. Jika hampir seluruh telapak terlihat rata (flat foot) atau pergelangan kaki mudah miring ke dalam, pilih Stabilitas.',
    type: 'choice',
    options: [
      {
        value: 'neutral',
        label: 'Netral',
        description: 'Lengkungan normal hingga tinggi',
        icon: 'neutral',
      },
      {
        value: 'stability',
        label: 'Butuh Stabilitas',
        description: 'Flat foot / overpronation ringan-sedang',
        icon: 'stability',
      },
      {
        value: 'any',
        label: 'Tidak Yakin',
        description: 'Tampilkan opsi netral & stabilitas',
        icon: 'any',
      },
    ],
  },
  {
    id: 'cushioning',
    question: 'Sensasi bantalan apa yang kamu suka?',
    subtitle: 'Mempengaruhi rasa pijakan di bawah kaki saat mendarat.',
    type: 'choice',
    options: [
      {
        value: 'plush',
        label: 'Empuk (Plush)',
        description: 'Lembut, meredam benturan maksimal',
        icon: 'plush',
      },
      {
        value: 'balanced',
        label: 'Seimbang',
        description: 'Nyaman namun tetap terasa stabil',
        icon: 'balanced',
      },
      {
        value: 'firm',
        label: 'Responsif (Firm)',
        description: 'Padat, lincah & cepat memantul',
        icon: 'firm',
      },
      {
        value: 'any',
        label: 'Bebas',
        description: 'Cocok dengan semua tipe bantalan',
        icon: 'any',
      },
    ],
  },
  {
    id: 'plate',
    question: 'Ingin pakai plat di dalam midsole?',
    subtitle: 'Plat membantu dorongan langkah, namun mengubah fleksibilitas.',
    infoText:
      'Tanpa plat paling nyaman untuk lari harian. Plat nylon/TPU memberi dorongan halus untuk latihan cepat. Plat karbon dirancang untuk pace tinggi dan lomba.',
    type: 'choice',
    options: [
      {
        value: 'none',
        label: 'Tanpa Plat',
        description: 'Fleksibel & natural untuk harian',
        icon: 'plate-none',
      },
      {
        value: 'nylon',
        label: 'Plat Nylon / TPU',
        description: 'Dorongan ringan, nyaman untuk tempo',
        icon: 'plate-nylon',
      },
      {
        value: 'carbon',
        label: 'Plat Karbon',
        description: 'Pantulan agresif untuk pace cepat/lomba',
        icon: 'plate-carbon',
      },
      {
        value: 'any',
        label: 'Bebas',
        description: 'Tampilkan semua konstruksi midsole',
        icon: 'any',
      },
    ],
  },
  {
    id: 'brandOrigin',
    question: 'Punya preferensi asal brand?',
    subtitle: 'Bandingkan keunggulan harga lokal dengan inovasi global.',
    type: 'choice',
    options: [
      {
        value: 'any',
        label: 'Semua Brand',
        description: 'Gabungan lokal & global terbaik',
        icon: 'origin-all',
      },
      {
        value: 'local',
        label: 'Brand Lokal',
        description: 'Ortuseight, 910, Mills, Specs, Ardiles, Kanky',
        icon: 'origin-local',
      },
      {
        value: 'global',
        label: 'Brand Global',
        description: 'Nike, Adidas, ASICS, Hoka, NB, Puma, On, dll.',
        icon: 'origin-global',
      },
    ],
  },
];

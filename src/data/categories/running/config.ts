import type { FinderAnswers, FinderStepConfig } from '@/lib/types';

export const BUDGET_MIN = 250_000;
export const BUDGET_MAX = 4_500_000;
export const BUDGET_STEP = 50_000;
export const CORE_STEPS_COUNT = 3;

export const BUDGET_PRESETS: Array<{ label: string; value: number | null }> = [
  { label: '≤ Rp 350rb', value: 350_000 },
  { label: '≤ Rp 500rb', value: 500_000 },
  { label: '≤ Rp 1 jt', value: 1_000_000 },
  { label: '≤ Rp 2 jt', value: 2_000_000 },
  { label: '≤ Rp 3 jt', value: 3_000_000 },
  { label: 'Bebas', value: null },
];

export interface QuickPreset {
  id: string;
  label: string;
  badge?: string;
  answers: FinderAnswers;
}

export const QUICK_PRESETS: QuickPreset[] = [
  {
    id: 'pemula-500k',
    label: 'Pemula ≤ 500rb',
    badge: 'Populer',
    answers: { budgetMax: 500_000, use: 'daily', terrain: 'road', plate: 'none' },
  },
  {
    id: 'harian-empuk-1jt',
    label: 'Harian Empuk ≤ 1 jt',
    answers: { budgetMax: 1_000_000, use: 'daily', terrain: 'road', cushioning: 'plush' },
  },
  {
    id: 'bb-80-lutut',
    label: 'BB > 80kg / Aman Lutut',
    answers: { runnerWeight: 'heavy', terrain: 'road', cushioning: 'plush' },
  },
  {
    id: 'lebar-flatfoot',
    label: 'Kaki Lebar & Flat Foot',
    answers: { footWidth: 'wide', archSupport: 'stability', terrain: 'road' },
  },
  {
    id: 'karbon-lokal',
    label: 'Karbon Lokal',
    answers: { plate: 'carbon', brandOrigin: 'local', terrain: 'road' },
  },
  {
    id: 'trail-hemat',
    label: 'Trail Hemat',
    answers: { terrain: 'trail', budgetMax: 1_200_000 },
  },
];

export const RUNNING_FINDER_STEPS: FinderStepConfig[] = [
  {
    id: 'budgetMax',
    question: 'Berapa budget maksimalmu?',
    subtitle: 'Geser slider atau pilih batas cepat. Sepatu yang masuk saat promo ikut ditampilkan.',
    type: 'budget',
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
        description: 'Nyaman & awet rutin',
        icon: 'daily',
      },
      {
        value: 'recovery',
        label: 'Easy / Recovery',
        description: 'Ekstra lembut kaki lelah',
        icon: 'recovery',
      },
      {
        value: 'tempo',
        label: 'Tempo / Cepat',
        description: 'Ringan latihan kecepatan',
        icon: 'tempo',
      },
      {
        value: 'race',
        label: 'Race Day / Lomba',
        description: 'Performa 5K–Marathon',
        icon: 'race',
      },
      {
        value: 'allrounder',
        label: 'Serba Bisa',
        description: 'Lari santai & cepat',
        icon: 'allrounder',
      },
    ],
  },
  {
    id: 'terrain',
    question: 'Di mana kamu paling sering berlari?',
    subtitle: 'Medan menentukan pola grip outsole dan proteksi telapak kaki.',
    type: 'choice',
    options: [
      {
        value: 'road',
        label: 'Aspal / Jalan Raya',
        description: 'Trotoar, CFD & rute kota',
        icon: 'road',
      },
      {
        value: 'trail',
        label: 'Trail / Alam',
        description: 'Tanah, batu & jalur bukit',
        icon: 'trail',
      },
      {
        value: 'track',
        label: 'Track / Treadmill',
        description: 'Stadion & indoor gym',
        icon: 'track',
      },
      {
        value: 'any',
        label: 'Bebas',
        description: 'Semua medan',
        icon: 'any',
      },
    ],
  },
  {
    id: 'runnerWeight',
    question: 'Bagaimana kebutuhan proteksi sendi / berat badan?',
    subtitle: 'Membantu memilih bantalan lebih kokoh agar tidak cepat amblas untuk BB ≥ 80 kg.',
    infoText:
      'Pelari dengan berat badan di atas 80 kg (atau yang sedang menjaga lutut) umumnya lebih nyaman dengan midsole tebal ≥ 36 mm, platform stabil, dan busa padat/seimbang yang tidak mudah kempis.',
    type: 'choice',
    options: [
      {
        value: 'standard',
        label: 'Standar (< 80 kg)',
        description: 'Mayoritas bobot pelari',
        icon: 'daily',
      },
      {
        value: 'heavy',
        label: 'BB ≥ 80 kg / Aman Lutut',
        description: 'Prioritas bantalan kokoh',
        icon: 'heavy',
      },
      {
        value: 'any',
        label: 'Bebas',
        description: 'Semua postur',
        icon: 'any',
      },
    ],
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
        description: 'Telapak ramping & rapat',
        icon: 'narrow',
      },
      {
        value: 'normal',
        label: 'Normal',
        description: 'Proporsi standar (D/B)',
        icon: 'normal',
      },
      {
        value: 'wide',
        label: 'Lebar (Wide)',
        description: 'Toe-box lebih lega',
        icon: 'wide',
      },
      {
        value: 'any',
        label: 'Tidak Yakin',
        description: 'Semua lebar',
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
        description: 'Lengkungan normal–tinggi',
        icon: 'neutral',
      },
      {
        value: 'stability',
        label: 'Butuh Stabilitas',
        description: 'Flat foot / overpronation',
        icon: 'stability',
      },
      {
        value: 'any',
        label: 'Tidak Yakin',
        description: 'Netral & stabil',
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
        description: 'Lembut redam benturan',
        icon: 'plush',
      },
      {
        value: 'balanced',
        label: 'Seimbang',
        description: 'Nyaman & tetap stabil',
        icon: 'balanced',
      },
      {
        value: 'firm',
        label: 'Responsif (Firm)',
        description: 'Padat & cepat memantul',
        icon: 'firm',
      },
      {
        value: 'any',
        label: 'Bebas',
        description: 'Semua bantalan',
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
        description: 'Fleksibel & natural',
        icon: 'plate-none',
      },
      {
        value: 'nylon',
        label: 'Plat Nylon / TPU',
        description: 'Dorongan halus tempo',
        icon: 'plate-nylon',
      },
      {
        value: 'carbon',
        label: 'Plat Karbon',
        description: 'Pantulan agresif lomba',
        icon: 'plate-carbon',
      },
      {
        value: 'any',
        label: 'Bebas',
        description: 'Semua konstruksi',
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
        description: 'Lokal & global terbaik',
        icon: 'origin-all',
      },
      {
        value: 'local',
        label: 'Brand Lokal',
        description: 'Ortuseight, 910, Mills, Specs, Ardiles, Kanky, League, Eagle, Spotec',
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

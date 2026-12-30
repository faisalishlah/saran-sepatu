import type { FinderAnswers, FinderStepConfig } from '@/lib/types';

export const BUDGET_MIN = 250_000;
export const BUDGET_MAX = 4_500_000;
export const BUDGET_STEP = 50_000;
export const CORE_STEPS_COUNT = 3;

export const BUDGET_PRESETS: Array<{ label: string; value: number | null }> = [
  { label: '≤ Rp 300rb', value: 300_000 },
  { label: '≤ Rp 400rb', value: 400_000 },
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
    id: 'pemula-400k',
    label: 'Pemula ≤ 400rb',
    answers: { budgetMax: 400_000, use: 'daily', terrain: 'road', plate: 'none' },
  },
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
    id: 'pace-santai',
    label: 'Pace Santai / Recovery',
    answers: { use: 'recovery', terrain: 'road', cushioning: 'plush', plate: 'none' },
  },
  {
    id: 'berdiri-gym',
    label: 'Berdiri Lama / Gym',
    answers: { terrain: 'road', plate: 'none', standingGymOnly: true, budgetMax: 1_500_000 },
  },
  {
    id: 'warna-gelap',
    label: 'Warna Gelap / Hitam',
    answers: { terrain: 'road', darkColorOnly: true },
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
    question: 'Budget Maksimal',
    subtitle: 'Geser atau pilih cepat.',
    type: 'budget',
  },
  {
    id: 'activity',
    question: 'Dipakai untuk Apa?',
    subtitle: 'Pilih kebutuhan utama kamu.',
    type: 'choice',
    options: [
      {
        value: 'daily',
        label: 'Pemula / Santai',
        description: 'Lari tipis-tipis, 2–10K, pace 6–10',
        icon: 'daily',
      },
      {
        value: 'recovery',
        label: 'Empuk / Jarak Jauh',
        description: 'Recovery, long run, kaki pegal',
        icon: 'recovery',
      },
      {
        value: 'allrounder',
        label: 'Serba Bisa',
        description: '1 sepatu buat harian + cepat',
        icon: 'allrounder',
      },
      {
        value: 'dailywear',
        label: 'Kerja / Sekolah / Gym',
        description: 'Berdiri lama, jalan jauh, kantoran',
        icon: 'heavy',
      },
      {
        value: 'speed',
        label: 'Cepat / Interval / Lomba',
        description: 'Sprint, tes 12 menit, 5K–FM',
        icon: 'race',
      },
      {
        value: 'trail',
        label: 'Trail / Hiking',
        description: 'Tanah, bukit, muncak',
        icon: 'trail',
      },
    ],
  },
  {
    id: 'preferences',
    question: 'Preferensi Khusus',
    subtitle: 'Opsional — pilih satu atau lebih, lalu lihat hasil.',
    type: 'preferences',
  },
];

export function getSelectedActivity(answers: FinderAnswers): string | null {
  if (answers.terrain === 'trail') return 'trail';
  if (answers.standingGymOnly) return 'dailywear';
  if (answers.use === 'daily') return 'daily';
  if (answers.use === 'recovery') return 'recovery';
  if (answers.use === 'allrounder') return 'allrounder';
  if (answers.use === 'tempo' || answers.use === 'race') return 'speed';
  return null;
}

export function applyActivityChoice(answers: FinderAnswers, activity: string): FinderAnswers {
  const next: FinderAnswers = { ...answers };
  delete next.standingGymOnly;

  switch (activity) {
    case 'daily':
      next.terrain = 'road';
      next.use = 'daily';
      break;
    case 'recovery':
      next.terrain = 'road';
      next.use = 'recovery';
      break;
    case 'allrounder':
      next.terrain = 'road';
      next.use = 'allrounder';
      break;
    case 'dailywear':
      next.terrain = 'road';
      next.use = 'daily';
      next.standingGymOnly = true;
      break;
    case 'speed':
      next.terrain = 'road';
      next.use = 'tempo';
      break;
    case 'trail':
      next.terrain = 'trail';
      next.use = 'any';
      break;
    default:
      break;
  }

  return next;
}

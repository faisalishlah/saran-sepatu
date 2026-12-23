import type { CategoryConfig, ShoeCategory } from '@/lib/types';

export const CATEGORY_REGISTRY: CategoryConfig[] = [
  {
    id: 'running',
    name: 'Sepatu Lari',
    shortName: 'Lari',
    description: 'Temukan sepatu lari harian, tempo, race day, hingga trail sesuai bentuk kaki dan budget.',
    enabled: true,
    finderPath: '/',
    catalogPath: '/katalog',
  },
  {
    id: 'badminton',
    name: 'Sepatu Badminton',
    shortName: 'Badminton',
    description: 'Siap diaktifkan pada rilis ekspansi kategori berikutnya.',
    enabled: false,
    finderPath: '/badminton',
    catalogPath: '/katalog-badminton',
  },
  {
    id: 'futsal',
    name: 'Sepatu Futsal',
    shortName: 'Futsal',
    description: 'Siap diaktifkan pada rilis ekspansi kategori berikutnya.',
    enabled: false,
    finderPath: '/futsal',
    catalogPath: '/katalog-futsal',
  },
];

export function getEnabledCategories(): CategoryConfig[] {
  return CATEGORY_REGISTRY.filter((cat) => cat.enabled);
}

export function getCategoryById(id: ShoeCategory): CategoryConfig | undefined {
  return CATEGORY_REGISTRY.find((cat) => cat.id === id);
}

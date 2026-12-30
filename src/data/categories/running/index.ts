import rawShoes from './shoes.json';
import { RunningShoesArraySchema } from '@/lib/schema';
import type { RunningShoe } from '@/lib/types';

export const RUNNING_SHOES: RunningShoe[] = RunningShoesArraySchema.parse(rawShoes);

export const ACTIVE_RUNNING_SHOES: RunningShoe[] = RUNNING_SHOES.filter(
  (shoe) => shoe.availability !== 'discontinued'
);

export const POPULAR_SHOE_SLUGS = [
  'nike-pegasus-41',
  'asics-novablast-5',
  'hoka-clifton-9',
  'adidas-adizero-boston-12',
  'ortuseight-hyperblast-2-0',
  '910-nineten-haze-2-0',
];

export function getShoeBySlug(slug: string): RunningShoe | undefined {
  return RUNNING_SHOES.find((shoe) => shoe.slug === slug);
}

export function getAllBrands(): string[] {
  return Array.from(new Set(RUNNING_SHOES.map((shoe) => shoe.brand))).sort((a, b) =>
    a.localeCompare(b, 'id')
  );
}

export function getPopularShoes(limit = 6): RunningShoe[] {
  return [...ACTIVE_RUNNING_SHOES]
    .sort((a, b) => b.popularityScore - a.popularityScore)
    .slice(0, limit);
}

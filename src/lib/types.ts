export type ShoeCategory = 'running' | 'badminton' | 'futsal';

export type BrandOrigin = 'local' | 'global';
export type Terrain = 'road' | 'trail' | 'track';
export type UseCase = 'daily' | 'recovery' | 'tempo' | 'race' | 'allrounder';
export type FootWidth = 'narrow' | 'normal' | 'wide';
export type ArchSupport = 'neutral' | 'stability';
export type Cushioning = 'plush' | 'balanced' | 'firm';
export type PlateType = 'none' | 'nylon' | 'carbon';

export interface ShoeColorway {
  primary: string;
  secondary: string;
  accent: string;
  outsole: string;
  label: string;
}

export interface ShoeBuyLinks {
  shopeeUrl?: string;
  tiktokUrl?: string;
  shopeeQuery?: string;
  tiktokQuery?: string;
}

export interface RunningShoe {
  id: string;
  slug: string;
  category: 'running';
  name: string;
  brand: string;
  brandOrigin: BrandOrigin;
  priceIdr: number;
  priceMinIdr?: number;
  priceMaxIdr?: number;
  terrain: Terrain[];
  useCases: UseCase[];
  footWidth: FootWidth[];
  archSupport: ArchSupport;
  cushioning: Cushioning;
  plate: PlateType;
  weightGrams: number;
  dropMm: number;
  stackHeelMm: number;
  foamTech: string;
  upperMaterial: string;
  summaryId: string;
  prosId: string[];
  colorway: ShoeColorway;
  image?: string;
  popularityScore: number;
  buyLinks: ShoeBuyLinks;
}

export interface CategoryConfig {
  id: ShoeCategory;
  name: string;
  shortName: string;
  description: string;
  enabled: boolean;
  finderPath: string;
  catalogPath: string;
}

export interface FinderAnswers {
  terrain?: Terrain | 'any';
  use?: UseCase | 'any';
  budgetMax?: number | null;
  footWidth?: FootWidth | 'any';
  archSupport?: ArchSupport | 'any';
  cushioning?: Cushioning | 'any';
  plate?: PlateType | 'any';
  brandOrigin?: BrandOrigin | 'any';
}

export type FinderStepId =
  | 'terrain'
  | 'use'
  | 'budgetMax'
  | 'footWidth'
  | 'archSupport'
  | 'cushioning'
  | 'plate'
  | 'brandOrigin';

export interface FinderOption {
  value: string;
  label: string;
  description: string;
  icon: string;
}

export interface FinderStepConfig {
  id: FinderStepId;
  question: string;
  subtitle: string;
  infoText?: string;
  type: 'choice' | 'budget';
  options?: FinderOption[];
}

export type MatchBadge =
  | 'Paling Cocok'
  | 'Alternatif Lokal'
  | 'Terbaik di Budget'
  | 'Teringan';

export interface MatchResult {
  shoe: RunningShoe;
  score: number;
  badges: MatchBadge[];
  reasons: string[];
  overBudget: boolean;
}

export interface MatchOutput {
  results: MatchResult[];
  totalMatched: number;
  overBudgetFallback: boolean;
}

export interface SimilarOptions {
  cheaperOnly?: boolean;
  localOnly?: boolean;
  lighterOnly?: boolean;
  widerOnly?: boolean;
  limit?: number;
}

export interface SimilarResult {
  shoe: RunningShoe;
  similarity: number;
  deltas: string[];
}

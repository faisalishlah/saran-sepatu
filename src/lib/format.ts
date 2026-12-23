import type {
  ArchSupport,
  BrandOrigin,
  Cushioning,
  FootWidth,
  PlateType,
  Terrain,
  UseCase,
} from './types';

export function formatIdr(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function formatIdrShort(amount: number): string {
  if (amount >= 1_000_000) {
    const jt = amount / 1_000_000;
    const formatted = Number.isInteger(jt)
      ? jt.toString()
      : jt.toFixed(1).replace('.', ',');
    return `Rp ${formatted} jt`;
  }
  return `Rp ${Math.round(amount / 1000)}rb`;
}

export function formatWeight(grams: number): string {
  return `${grams} g`;
}

export function formatMm(mm: number): string {
  const formatted = Number.isInteger(mm) ? mm.toString() : mm.toFixed(1).replace('.', ',');
  return `${formatted} mm`;
}

export const TERRAIN_LABELS: Record<Terrain, string> = {
  road: 'Aspal / Jalan Raya',
  trail: 'Trail / Alam',
  track: 'Track / Treadmill',
};

export const USE_CASE_LABELS: Record<UseCase, string> = {
  daily: 'Lari Harian',
  recovery: 'Easy / Recovery',
  tempo: 'Tempo / Cepat',
  race: 'Race Day / Lomba',
  allrounder: 'Serba Bisa',
};

export const FOOT_WIDTH_LABELS: Record<FootWidth, string> = {
  narrow: 'Sempit',
  normal: 'Normal',
  wide: 'Lebar (Wide)',
};

export const ARCH_SUPPORT_LABELS: Record<ArchSupport, string> = {
  neutral: 'Netral',
  stability: 'Stabilitas',
};

export const CUSHIONING_LABELS: Record<Cushioning, string> = {
  plush: 'Empuk (Plush)',
  balanced: 'Seimbang',
  firm: 'Responsif (Firm)',
};

export const PLATE_LABELS: Record<PlateType, string> = {
  none: 'Tanpa Plat',
  nylon: 'Plat Nylon / TPU',
  carbon: 'Plat Karbon',
};

export const BRAND_ORIGIN_LABELS: Record<BrandOrigin, string> = {
  local: 'Lokal ID',
  global: 'Global',
};

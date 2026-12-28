import type {
  ArchSupport,
  BrandOrigin,
  Cushioning,
  FootWidth,
  PlateType,
  RunningShoe,
  SizingFit,
  Terrain,
  UseCase,
} from './types';

export const PRICE_DISCLAIMER_SHORT = 'Kisaran pasaran · harga promo berubah tiap hari';
export const PRICE_DISCLAIMER_FULL =
  'Kisaran harga berdasarkan pantauan ritel & marketplace Indonesia. Harga bisa berubah setiap hari tergantung promo, voucher, dan ukuran — cek harga live di Shopee, Tokopedia, atau TikTok Shop.';
export const DATA_LAST_UPDATED_ID = 'Desember 2026';
export const PRICE_SOURCE_LABEL = 'Pantauan Official Store & Ritel ID';
export const WEIGHT_REFERENCE_SIZE = 'Acuan bobot: US 9 / EU 42,5 pria';

type PriceInput = Pick<RunningShoe, 'priceIdr' | 'priceMinIdr' | 'priceMaxIdr'>;

function floorToStep(value: number, step: number): number {
  return Math.floor(value / step) * step;
}

function ceilToStep(value: number, step: number): number {
  return Math.ceil(value / step) * step;
}

function formatJtNumber(amount: number): string {
  const jt = amount / 1_000_000;
  return Number.isInteger(jt) ? jt.toString() : jt.toFixed(1).replace('.', ',');
}

export function formatIdr(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function formatIdrShort(amount: number): string {
  if (amount >= 1_000_000) {
    return `Rp ${formatJtNumber(amount)} jt`;
  }
  return `Rp ${Math.round(amount / 1000)}rb`;
}

export function getEstimatedPriceRange(shoe: PriceInput): { min: number; max: number } {
  if (shoe.priceMinIdr !== undefined && shoe.priceMaxIdr !== undefined) {
    return { min: shoe.priceMinIdr, max: shoe.priceMaxIdr };
  }

  const anchor = shoe.priceIdr;
  let min: number;
  let max: number;

  if (anchor < 600_000) {
    const step = 50_000;
    min = Math.max(200_000, floorToStep(anchor * 0.85, step));
    max = Math.max(min + 100_000, ceilToStep(anchor * 1.08, step));
  } else if (anchor < 1_500_000) {
    const step = 50_000;
    min = floorToStep(anchor * 0.83, step);
    max = Math.max(min + 100_000, ceilToStep(anchor * 1.05, step));
  } else {
    const step = 100_000;
    min = floorToStep(anchor * 0.85, step);
    max = Math.max(min + 200_000, ceilToStep(anchor * 1.05, step));
  }

  if (shoe.priceMinIdr !== undefined) min = shoe.priceMinIdr;
  if (shoe.priceMaxIdr !== undefined) max = shoe.priceMaxIdr;

  return { min: Math.min(min, max), max: Math.max(min, max) };
}

export function formatPriceRange(shoe: PriceInput): string {
  const { min, max } = getEstimatedPriceRange(shoe);
  if (min < 1_000_000 && max < 1_000_000) {
    return `Rp ${Math.round(min / 1000)}rb – ${Math.round(max / 1000)}rb`;
  }
  if (min < 1_000_000 && max >= 1_000_000) {
    return `Rp ${Math.round(min / 1000)}rb – ${formatJtNumber(max)} jt`;
  }
  return `Rp ${formatJtNumber(min)} – ${formatJtNumber(max)} jt`;
}

export function formatPriceApprox(shoe: PriceInput): string {
  const anchor = shoe.priceIdr;
  if (anchor >= 1_000_000) {
    const rounded = Math.round(anchor / 100_000) * 100_000;
    return `~Rp ${formatJtNumber(rounded)} jt`;
  }
  const rounded = Math.round(anchor / 50_000) * 50_000;
  return `~Rp ${Math.round(rounded / 1000)}rb`;
}

export function getPriceTier(priceIdr: number): {
  id: 'budget' | 'value' | 'mid' | 'premium' | 'super';
  label: string;
  shortLabel: string;
} {
  if (priceIdr < 600_000) {
    return { id: 'budget', label: 'Kelas Ekonomis', shortLabel: '< 600rb' };
  }
  if (priceIdr < 1_200_000) {
    return { id: 'value', label: 'Value Lokal', shortLabel: '600rb–1,2 jt' };
  }
  if (priceIdr < 2_200_000) {
    return { id: 'mid', label: 'Kelas Menengah', shortLabel: '1,2–2,2 jt' };
  }
  if (priceIdr < 3_200_000) {
    return { id: 'premium', label: 'Kelas Premium', shortLabel: '2,2–3,2 jt' };
  }
  return { id: 'super', label: 'Super / Race', shortLabel: '> 3,2 jt' };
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

export const SIZING_FIT_LABELS: Record<SizingFit, string> = {
  tts: 'Sesuai Ukuran (True to Size)',
  upsize_half: 'Naik +0,5 Ukuran',
  upsize_full: 'Naik +1 Ukuran',
  downsize_half: 'Turun -0,5 Ukuran',
};

export const SIZING_FIT_SHORT: Record<SizingFit, string> = {
  tts: 'True to Size',
  upsize_half: 'Upsize +0,5',
  upsize_full: 'Upsize +1',
  downsize_half: 'Downsize -0,5',
};

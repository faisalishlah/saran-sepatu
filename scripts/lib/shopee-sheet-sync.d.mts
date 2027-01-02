import type { RealPriceSnapshotFile } from '../../src/lib/price-history';
import type { RunningShoe } from '../../src/lib/types';

export type ShopeeRow = Record<string, string | undefined>;

export interface ModelTokenExtraction {
  tokens: string[];
  detectedBrand: string;
  hasWomenMarker: boolean;
}

export type MatchType =
  | 'exact_slug'
  | 'auto_matched'
  | 'version_mismatch'
  | 'new_model'
  | 'filtered_non_running'
  | 'invalid_row';

export interface CatalogMatchResult {
  matchType: 'exact_slug' | 'auto_matched' | 'version_mismatch' | 'new_model';
  slug: string | null;
  confidence: 'exact' | 'high' | 'medium' | 'ambiguous' | 'none';
  suggestedCandidate: string | null;
  reason: string;
}

export interface MatchedModelSummary {
  slug: string;
  name: string;
  brand: string;
  oldPriceIdr: number;
  newPriceIdr: number;
  priceMinIdr: number;
  priceMaxIdr: number;
  observedMinIdr: number;
  observedMaxIdr: number;
  colorwayCount: number;
  matchSource: 'exact_slug' | 'auto_matched';
  priceSource: RunningShoe['priceSource'];
  priceUpdatedAt: RunningShoe['priceUpdatedAt'];
  affiliateUpdated: boolean;
}

export interface UnmatchedModelGroup {
  brand: string;
  modelTokens: string;
  suggestedCandidate?: string | null;
  reason: string;
  count: number;
  minPrice: number;
  maxPrice: number;
  sampleTitle: string;
}

export interface MappingCsvRow {
  tanggal: string;
  item_id: string;
  shop_id: string;
  merek: string;
  judul: string;
  harga_idr: string;
  status: string;
  original_catalog_slug: string;
  resolved_slug: string;
  match_type: MatchType;
  suggested_candidate: string;
  reason: string;
  url: string;
}

export interface SyncShopeeReport {
  totalLatestRows: number;
  totalHistoryRows: number;
  matchedListingCount: number;
  exactSlugListings: number;
  autoMatchedListings: number;
  matchedModels: MatchedModelSummary[];
  versionMismatches: UnmatchedModelGroup[];
  newModels: UnmatchedModelGroup[];
  filteredRows: Array<{
    itemId: string;
    judul: string;
    kategori: string;
    status: string;
    reason: string;
  }>;
  invalidRows: Array<{
    itemId: string;
    judul: string;
    reason: string;
  }>;
  mappingRows: MappingCsvRow[];
  shoesUpdated: number;
  snapshotsUpserted: number;
}

export const SOURCE_PRIORITY: Record<'official_web' | 'shopee_manual' | 'shopee_api', number>;

export function extractGoogleSheetId(input: string): string | null;
export function buildGoogleSheetCsvUrl(sheetId: string, tabName?: string): string;
export function parseCsv(csvText: string): Array<Record<string, string>>;
export function readXlsxTabs(
  buffer: Buffer | Uint8Array,
  tabNames?: string[]
): Record<string, Array<Record<string, string>>>;
export function parseIdrPrice(raw: unknown): number | null;
export function parseIsoDate(raw: unknown): string | null;
export function isShopeeAffiliateUrl(url: string): boolean;
export function isPlainShopeeProductUrl(url: string): boolean;
export function buildCanonicalShopeeUrl(
  shopId: string | number,
  itemId: string | number,
  fallbackUrl?: string
): string;
export function isRunningShoeRow(row: ShopeeRow): boolean;
export function normalizeBrand(raw: string): string;
export function extractModelTokens(title: string, brand?: string): ModelTokenExtraction;
export function resolveCatalogMatch(
  row: ShopeeRow,
  shoes: RunningShoe[],
  options?: { autoMatch?: boolean }
): CatalogMatchResult;
export function syncShopeeRows(params: {
  latestRows?: ShopeeRow[];
  historyRows?: ShopeeRow[];
  shoes: RunningShoe[];
  snapshots: RealPriceSnapshotFile;
  autoMatch?: boolean;
}): {
  nextShoes: RunningShoe[];
  nextSnapshots: RealPriceSnapshotFile;
  report: SyncShopeeReport;
};
export function formatMappingCsv(mappingRows: MappingCsvRow[]): string;

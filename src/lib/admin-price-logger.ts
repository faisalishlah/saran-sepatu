import type {
  RealPricePoint,
  RealPriceSnapshotFile,
  RealPriceSource,
  RealShoePriceRecord,
} from '@/lib/price-history';
import type { RunningShoe, ShoeAvailability } from '@/lib/types';

export type QueueFilterKey =
  | 'priority_shopee'
  | 'tier3_untracked'
  | 'tracked_real'
  | 'all_active';

export interface AdminPriceDraft {
  slug: string;
  date: string;
  priceIdr: number;
  regularPriceIdr?: number;
  source: RealPriceSource;
  inStock: boolean;
  productUrl?: string;
  shopeeUrl?: string;
  availability?: ShoeAvailability;
  replacedBySlug?: string;
  note?: string;
  updatedAtIso: string;
}

const SOURCE_PRIORITY: Record<RealPriceSource, number> = {
  official_web: 1,
  shopee_manual: 2,
  shopee_api: 3,
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SHOPEE_URL_RE = /https:\/\/(?:(?:m|www|s)\.)?shopee\.co\.id\/[^\s<>"')]+|https:\/\/shope\.ee\/[^\s<>"')]+/i;
const ANY_HTTPS_URL_RE = /https:\/\/[^\s<>"')]+/i;
const IDR_PRICE_RE = /rp\s*\.?\s*(\d{1,3}(?:[.,]\d{3})+|\d{6,7})\b/i;

export function getJakartaTodayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function isShopeeAffiliateUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === 's.shopee.co.id' || host === 'shope.ee') return true;
    if (host === 'shopee.co.id' || host.endsWith('.shopee.co.id')) {
      const sp = parsed.searchParams;
      if (
        sp.get('utm_medium')?.toLowerCase() === 'affiliates' ||
        sp.has('af_siteid') ||
        sp.has('mmp_pid')
      ) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function isPlainShopeeProductUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith('https://')) return false;
  if (isShopeeAffiliateUrl(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    return host === 'shopee.co.id' || host === 'm.shopee.co.id' || host === 'www.shopee.co.id';
  } catch {
    return false;
  }
}

export function cleanTrackingUrl(url: string): string {
  const trimmed = url.trim().replace(/[.,;:!?]+$/, '');
  if (!trimmed.startsWith('https://')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (isPlainShopeeProductUrl(trimmed)) {
      return `${parsed.origin}${parsed.pathname}`;
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

function isShopeeHost(url?: string | null): boolean {
  if (!url) return false;
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    return host === 'shope.ee' || host === 'shopee.co.id' || host.endsWith('.shopee.co.id');
  } catch {
    return false;
  }
}

function cleanShopeeTitle(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/^jual\s+/i, '')
    .replace(/\s*[|\-–—]\s*shopee(?:\s+indonesia)?\s*$/i, '')
    .trim();
}

function parseExplicitPrice(raw?: string | null): number | undefined {
  if (!raw) return undefined;
  const digits = String(raw).replace(/[^0-9]/g, '');
  if (!digits) return undefined;
  const parsed = Number(digits);
  if (Number.isInteger(parsed) && parsed >= 50_000 && parsed <= 15_000_000) {
    return parsed;
  }
  return undefined;
}

function extractUrlSearchSlugText(urlStr: string): string {
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname.toLowerCase();
    if (host === 's.shopee.co.id' || host === 'shope.ee') return '';
    if (host === 'shopee.co.id' || host === 'm.shopee.co.id' || host === 'www.shopee.co.id') {
      const pathPart = decodeURIComponent(parsed.pathname)
        .replace(/^\/+/, '')
        .replace(/-i\.\d+\.\d+.*$/i, '')
        .replace(/[-_]+/g, ' ');
      return pathPart;
    }
    return '';
  } catch {
    return '';
  }
}

function normalizeTokens(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((tok) => tok.length >= 1);
}

export function parseSharedShopeeInput(
  params: {
    title?: string | null;
    text?: string | null;
    url?: string | null;
    price?: string | null;
    regularPrice?: string | null;
    stock?: string | null;
    slug?: string | null;
    from?: string | null;
  },
  shoes: RunningShoe[]
): {
  shopeeUrl?: string;
  productUrl?: string;
  priceHintIdr?: number;
  regularPriceHintIdr?: number;
  availabilityHint?: ShoeAvailability;
  matchedSlug?: string;
  rawTitle?: string;
  sourceHint?: RealPriceSource;
} {
  const title = cleanShopeeTitle((params.title ?? '').trim());
  const text = (params.text ?? '').trim();
  const urlParam = (params.url ?? '').trim();
  const directSlug = (params.slug ?? '').trim();
  const combined = [title, text, urlParam].filter(Boolean).join(' ');
  const hasExplicitFields = Boolean(
    params.price || params.regularPrice || params.stock || directSlug
  );
  if (!combined && !hasExplicitFields) return {};

  // Extract URL from url param first (any https://...), else Shopee URL in combined text
  let extractedUrl: string | undefined;
  const directUrlMatch = ANY_HTTPS_URL_RE.exec(urlParam);
  if (directUrlMatch) {
    extractedUrl = directUrlMatch[0].replace(/[.,;:!?]+$/, '');
  } else {
    const shopeeMatch = SHOPEE_URL_RE.exec(combined);
    if (shopeeMatch) {
      extractedUrl = shopeeMatch[0].replace(/[.,;:!?]+$/, '');
    }
  }

  let shopeeUrl: string | undefined;
  let productUrl: string | undefined;
  if (extractedUrl && extractedUrl.startsWith('https://')) {
    if (isShopeeAffiliateUrl(extractedUrl)) {
      shopeeUrl = extractedUrl;
    } else {
      productUrl = cleanTrackingUrl(extractedUrl);
    }
  }

  // Determine source hint from extracted URL
  let sourceHint: RealPriceSource | undefined;
  if (shopeeUrl || (productUrl && isShopeeHost(productUrl))) {
    sourceHint = 'shopee_manual';
  } else if (productUrl) {
    sourceHint = 'official_web';
  }

  // Parse explicit price first, then fallback to Rp text extraction
  let priceHintIdr = parseExplicitPrice(params.price);
  if (!priceHintIdr) {
    const priceMatch = IDR_PRICE_RE.exec(combined);
    if (priceMatch) {
      const digits = priceMatch[1].replace(/[.,]/g, '');
      const parsed = Number(digits);
      if (Number.isInteger(parsed) && parsed >= 50_000 && parsed <= 15_000_000) {
        priceHintIdr = parsed;
      }
    }
  }

  // Parse explicit regularPrice strictly greater than priceHintIdr when known
  const parsedRegular = parseExplicitPrice(params.regularPrice);
  const regularPriceHintIdr =
    parsedRegular && (!priceHintIdr || parsedRegular > priceHintIdr)
      ? parsedRegular
      : undefined;

  // Parse stock hint
  let availabilityHint: ShoeAvailability | undefined;
  const stockNorm = (params.stock ?? '').trim().toLowerCase();
  if (['out', '0', 'false', 'discontinued'].includes(stockNorm)) {
    availabilityHint = 'discontinued';
  } else if (stockNorm === 'limited') {
    availabilityHint = 'limited';
  } else if (['in', '1', 'true', 'available'].includes(stockNorm)) {
    availabilityHint = 'available';
  }

  // Match shoe: direct slug first, else brand + model token overlap
  let bestSlug: string | undefined;
  if (directSlug && shoes.some((s) => s.slug === directSlug)) {
    bestSlug = directSlug;
  } else {
    const urlSlugText = extractedUrl ? extractUrlSearchSlugText(extractedUrl) : '';
    const cleanSearch = [title, text, urlSlugText]
      .join(' ')
      .replace(SHOPEE_URL_RE, ' ')
      .replace(ANY_HTTPS_URL_RE, ' ')
      .replace(IDR_PRICE_RE, ' ')
      .toLowerCase();
    const searchNorm = ` ${normalizeTokens(cleanSearch).join(' ')} `;

    let bestScore = 0;

    for (const shoe of shoes) {
      const brandTokens = normalizeTokens(shoe.brand);
      const nameTokens = normalizeTokens(shoe.name);
      if (nameTokens.length === 0) continue;

      let nameHits = 0;
      for (const tok of nameTokens) {
        if (searchNorm.includes(` ${tok} `)) {
          nameHits += 1;
        } else if (tok.endsWith('.0') && searchNorm.includes(` ${tok.slice(0, -2)} `)) {
          nameHits += 1;
        }
      }
      const nameCoverage = nameHits / nameTokens.length;
      if (nameCoverage < 0.75) continue;

      let brandHits = 0;
      for (const bt of brandTokens) {
        if (searchNorm.includes(` ${bt} `)) brandHits += 1;
      }
      const brandBonus = brandHits > 0 ? 1.5 : 0;
      // Slight preference for exact longer model names (e.g. Hyperblast 2.1 vs Hyperblast 2.0)
      const score =
        nameCoverage * 10 +
        nameHits * 1.2 +
        brandBonus +
        (shoe.availability === 'discontinued' ? -0.5 : 0);

      if (score > bestScore && (nameCoverage === 1 || (nameCoverage >= 0.75 && brandHits > 0))) {
        bestScore = score;
        bestSlug = shoe.slug;
      }
    }
  }

  const rawTitle =
    title ||
    cleanShopeeTitle(text.replace(SHOPEE_URL_RE, '').replace(ANY_HTTPS_URL_RE, '')).slice(0, 80) ||
    undefined;

  return {
    ...(shopeeUrl ? { shopeeUrl } : {}),
    ...(productUrl ? { productUrl } : {}),
    ...(priceHintIdr ? { priceHintIdr } : {}),
    ...(regularPriceHintIdr ? { regularPriceHintIdr } : {}),
    ...(availabilityHint ? { availabilityHint } : {}),
    ...(bestSlug ? { matchedSlug: bestSlug } : {}),
    ...(rawTitle ? { rawTitle } : {}),
    ...(sourceHint ? { sourceHint } : {}),
  };
}

export function getPriorityQueueShoes(
  shoes: RunningShoe[],
  snapshotsBySlug: Record<string, RealShoePriceRecord>,
  filter: QueueFilterKey
): RunningShoe[] {
  const active = shoes.filter((s) => s.availability !== 'discontinued');

  if (filter === 'priority_shopee') {
    return active
      .filter((shoe) => {
        const hasDirectShopee = Boolean(shoe.buyLinks?.shopeeUrl);
        const hasShopeeSnapshot = Boolean(
          snapshotsBySlug[shoe.slug]?.history?.some(
            (pt) => pt.source === 'shopee_manual' || pt.source === 'shopee_api'
          )
        );
        return !hasDirectShopee || !hasShopeeSnapshot;
      })
      .sort((a, b) => b.popularityScore - a.popularityScore);
  }

  if (filter === 'tier3_untracked') {
    return active
      .filter((shoe) => !snapshotsBySlug[shoe.slug])
      .sort((a, b) => b.popularityScore - a.popularityScore);
  }

  if (filter === 'tracked_real') {
    return active
      .filter((shoe) => Boolean(snapshotsBySlug[shoe.slug]))
      .sort((a, b) => {
        const dateA = snapshotsBySlug[a.slug]?.latest.date ?? '';
        const dateB = snapshotsBySlug[b.slug]?.latest.date ?? '';
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        return b.popularityScore - a.popularityScore;
      });
  }

  return [...active].sort((a, b) => b.popularityScore - a.popularityScore);
}

function pickLatestPoint(history: RealPricePoint[]): RealPricePoint {
  const sorted = [...history].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return (SOURCE_PRIORITY[a.source] ?? 0) - (SOURCE_PRIORITY[b.source] ?? 0);
  });
  return sorted[sorted.length - 1];
}

export function mergeAdminDrafts(
  shoes: RunningShoe[],
  snapshotsFile: RealPriceSnapshotFile,
  drafts: AdminPriceDraft[]
): {
  nextShoes: RunningShoe[];
  nextSnapshots: RealPriceSnapshotFile;
  appliedCount: number;
} {
  const nextShoes: RunningShoe[] = shoes.map((s) => ({
    ...s,
    buyLinks: { ...s.buyLinks },
  }));
  const shoeBySlug = new Map(nextShoes.map((s) => [s.slug, s]));

  const nextBySlug: Record<string, RealShoePriceRecord> = {};
  for (const [slug, rec] of Object.entries(snapshotsFile.bySlug ?? {})) {
    nextBySlug[slug] = {
      latest: { ...rec.latest },
      history: (rec.history ?? []).map((pt) => ({ ...pt })),
    };
  }

  let appliedCount = 0;

  for (const draft of drafts) {
    const shoe = shoeBySlug.get(draft.slug);
    if (!shoe) continue;
    if (!ISO_DATE_RE.test(draft.date)) continue;
    const priceIdr = Math.round(draft.priceIdr);
    if (!Number.isInteger(priceIdr) || priceIdr <= 0) continue;

    const regularPrice =
      draft.regularPriceIdr && Math.round(draft.regularPriceIdr) > priceIdr
        ? Math.round(draft.regularPriceIdr)
        : undefined;
    const trackingUrl =
      draft.productUrl && draft.productUrl.startsWith('https://')
        ? cleanTrackingUrl(draft.productUrl)
        : undefined;
    const affiliateUrl =
      draft.shopeeUrl && draft.shopeeUrl.startsWith('https://')
        ? draft.shopeeUrl.trim()
        : undefined;
    const pointUrl = trackingUrl || (affiliateUrl ? cleanTrackingUrl(affiliateUrl) : undefined);
    const note = draft.note?.trim() || undefined;

    const point: RealPricePoint = {
      date: draft.date,
      priceIdr,
      ...(regularPrice ? { regularPriceIdr: regularPrice } : {}),
      source: draft.source,
      inStock: Boolean(draft.inStock),
      ...(pointUrl ? { productUrl: pointUrl } : {}),
      ...(draft.source === 'shopee_manual'
        ? { storeName: 'Shopee Official (Manual)' }
        : draft.source === 'shopee_api'
        ? { storeName: 'Shopee Official API' }
        : {}),
      ...(note ? { note } : {}),
    };

    const existing = nextBySlug[shoe.slug];
    const filteredHistory = (existing?.history ?? []).filter(
      (pt) => !(pt.date === point.date && pt.source === point.source)
    );
    filteredHistory.push(point);
    filteredHistory.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (SOURCE_PRIORITY[a.source] ?? 0) - (SOURCE_PRIORITY[b.source] ?? 0);
    });

    const latest = pickLatestPoint(filteredHistory);
    nextBySlug[shoe.slug] = { latest, history: filteredHistory };

    // Update shoe metadata safely while preserving schema invariants
    if (!shoe.priceUpdatedAt || draft.date >= shoe.priceUpdatedAt) {
      shoe.priceUpdatedAt = draft.date;
      shoe.priceSource = draft.source;
    }

    // Never overwrite affiliate links with plain shopee.co.id product tracking URLs
    if (affiliateUrl && !isPlainShopeeProductUrl(affiliateUrl)) {
      shoe.buyLinks.shopeeUrl = affiliateUrl;
    }

    if (draft.availability) {
      shoe.availability = draft.availability;
      if (draft.availability === 'available') {
        delete shoe.replacedBySlug;
      }
    }

    if (
      draft.replacedBySlug &&
      draft.replacedBySlug !== shoe.slug &&
      shoeBySlug.has(draft.replacedBySlug) &&
      draft.availability !== 'available'
    ) {
      shoe.replacedBySlug = draft.replacedBySlug;
    }

    if (draft.inStock) {
      if (shoe.priceMinIdr !== undefined && priceIdr < shoe.priceMinIdr) {
        shoe.priceMinIdr = Math.min(priceIdr, shoe.priceIdr);
      }
      const upperCandidate = regularPrice ?? priceIdr;
      if (shoe.priceMaxIdr !== undefined && upperCandidate > shoe.priceMaxIdr) {
        shoe.priceMaxIdr = Math.max(upperCandidate, shoe.priceIdr);
      }
      // Guarantee invariant priceMinIdr <= shoe.priceIdr <= priceMaxIdr
      if (shoe.priceMinIdr !== undefined && shoe.priceIdr < shoe.priceMinIdr) {
        shoe.priceMinIdr = shoe.priceIdr;
      }
      if (shoe.priceMaxIdr !== undefined && shoe.priceIdr > shoe.priceMaxIdr) {
        shoe.priceMaxIdr = shoe.priceIdr;
      }
    }

    appliedCount += 1;
  }

  return {
    nextShoes,
    nextSnapshots: {
      schemaVersion: snapshotsFile.schemaVersion || 1,
      lastRunAt: new Date().toISOString(),
      bySlug: nextBySlug,
    },
    appliedCount,
  };
}

export function getSavedTrackingUrl(
  slug: string,
  snapshotsBySlug: Record<string, RealShoePriceRecord>
): string | undefined {
  const history = snapshotsBySlug[slug]?.history ?? [];
  const shopeePoints = history
    .filter(
      (pt) =>
        pt.productUrl &&
        isShopeeHost(pt.productUrl) &&
        (pt.source === 'shopee_manual' || pt.source === 'shopee_api')
    )
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (SOURCE_PRIORITY[b.source] ?? 0) - (SOURCE_PRIORITY[a.source] ?? 0);
    });
  if (shopeePoints[0]?.productUrl) return shopeePoints[0].productUrl;

  const fallbackShopee = history
    .filter((pt) => pt.productUrl && isShopeeHost(pt.productUrl))
    .sort((a, b) => b.date.localeCompare(a.date));
  return fallbackShopee[0]?.productUrl;
}

export function buildBraveBookmarkletCode(origin = 'https://saransepatu.id'): string {
  const safeOrigin = origin.replace(/\/+$/, '').replace(/['"]/g, '').replace(/:\/\//g, ':\\/\\/');
  const body = String.raw`(function(){let d=document,l=location,cs=getComputedStyle,qa=s=>d.querySelectorAll(s),qs=s=>d.querySelector(s),rx=/rp\s*\.?\s*(\d{1,3}(?:[.,]\d{3})+|\d{6,8})\b/gi,ct=s=>s?(s+"").replace(/\s+/g," ").replace(/^jual /i,"").replace(/\s*[|–—-]\s*shopee.*$/i,"").trim().slice(0,120):"",pv=s=>{let v=+(s+"").replace(/[.,]\d{1,2}$/,"").replace(/\D/g,"");return v>=1e5&&v<=15e6?v:0},L=0,N="",o=0,wk=x=>{if(Array.isArray(x))x.forEach(wk);else if(x){x["@type"]=="Product"&&(N=N||x.name,[].concat(x.offers||[]).forEach(f=>{let p=pv(f.lowPrice||f.price);p&&(!L||p<L)&&(L=p);/OutOfStock/i.test(f.availability)&&(o=1)}));x["@graph"]&&wk(x["@graph"])}};qa('script[type$="ld+json"]').forEach(s=>{try{wk(JSON.parse(s.textContent))}catch{}});let h=ct(qs("h1")?.textContent),T=h.length>5&&h.length<161?h:ct(N)||ct(qs('[property="og:title"]')?.content)||ct(d.title),bd=/\/bln|\/bulan|cicilan|spaylater|ongkir|gratis|voucher|hemat|cashback|diskon\s*rp|min\.?\s*blj/i,A=[],S=[],st=e=>e&&(/^(DEL|S)$/.test(e.tagName)||/line-through/.test(cs(e).textDecoration));qa("div,span,p,strong,b,del,s,ins").forEach(e=>{if(e.children.length>2)return;let tx=(e.innerText||"").trim();if(!tx||tx.length>48||bd.test(tx))return;let r=e.getBoundingClientRect(),y=r.top+scrollY;if(!r.width||!r.height||y>1600)return;let vs=(tx.match(rx)||[]).map(pv).filter(Boolean);vs.length&&(st(e)||st(e.parentNode)?S:A).push({v:Math.min(...vs),f:parseInt(cs(e).fontSize)|0,y})});A.sort((a,b)=>b.f-a.f||a.y-b.y);let m=A[0],P=m?m.v:L,R=0;m&&P&&S.forEach(s=>{Math.abs(s.y-m.y)<141&&s.v>P&&s.v<=P*3.5&&s.v>R&&(R=s.v)});P||d.body.innerText.slice(0,4e3).split("\n").some(z=>!bd.test(z)&&(P=(z.match(rx)||[]).map(pv).find(Boolean)));o||qa("button,span,div").forEach(e=>{e.children.length||!/^(stok|produk) habis$|^habis terjual$/i.test(e.textContent.trim())||(o=1)});let q=new URLSearchParams({from:"bookmarklet",url:l.origin+l.pathname});T&&q.set("title",T);P&&q.set("price",P);R>P&&q.set("regularPrice",R);o&&q.set("stock","out");l.href="${safeOrigin}/admin/lacak/?"+q})()`;
  return `javascript:${body};`;
}

function escapeCsvCell(value: string | number | boolean | undefined): string {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function draftsToCsv(drafts: AdminPriceDraft[]): string {
  const header =
    'slug,date,priceIdr,regularPriceIdr,source,inStock,shopeeUrl,availability,replacedBySlug,note';
  const rows = drafts.map((d) =>
    [
      d.slug,
      d.date,
      d.priceIdr,
      d.regularPriceIdr ?? '',
      d.source,
      d.inStock ? 'true' : 'false',
      d.shopeeUrl ?? '',
      d.availability ?? '',
      d.replacedBySlug ?? '',
      d.note ?? '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

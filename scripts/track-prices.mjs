import fs from 'node:fs';
import path from 'node:path';

const SHOES_PATH = path.resolve(process.cwd(), 'src/data/categories/running/shoes.json');
const SNAPSHOTS_PATH = path.resolve(process.cwd(), 'src/data/categories/running/price-snapshots.json');
const SOURCES_PATH = path.resolve(process.cwd(), 'scripts/tracker-sources.json');

const USER_AGENT = 'SaranSepatuPriceTracker/1.0 (+https://saransepatu.id)';
const REQUEST_DELAY_MS = 250;
const REQUEST_TIMEOUT_MS = 12_000;

const SOURCE_PRIORITY = {
  official_web: 1,
  shopee_manual: 2,
  shopee_api: 3,
};

const SHOPIFY_STORES = {
  '910 Nineten': { origin: 'https://910.id', storeName: '910 Nineten Official Web' },
  Mills: { origin: 'https://mills.co.id', storeName: 'Mills Official Web' },
  League: { origin: 'https://league-world.com', storeName: 'League Official Web' },
  Skechers: { origin: 'https://www.skechers.id', storeName: 'Skechers ID Official Web' },
  Reebok: { origin: 'https://www.reebok.id', storeName: 'Reebok ID Official Web' },
  Spotec: { origin: 'https://www.spotec.co.id', storeName: 'Spotec Official Web' },
};

const MAGENTO_GRAPHQL_STORES = {
  'New Balance': {
    endpoint: 'https://www.newbalance.co.id/graphql',
    origin: 'https://www.newbalance.co.id',
    storeName: 'New Balance ID Official Web',
  },
  Specs: {
    endpoint: 'https://www.fisik.id/graphql',
    origin: 'https://www.fisik.id',
    storeName: 'Fisik Sport (Distributor Resmi)',
    brandPrefix: 'Specs',
  },
  Mizuno: {
    endpoint: 'https://www.fisik.id/graphql',
    origin: 'https://www.fisik.id',
    storeName: 'Fisik Sport (Distributor Resmi)',
    brandPrefix: 'Mizuno',
  },
};

const NON_RUNNING_RE =
  /\b(football|sepak\s*bola|futsal|fg|tf|ic|ag|basketball|basket|badminton|tennis|tenis|volleyball|sandal|slide|kaos|t-shirt|shirt|polo|tee|jersey|singlet|celana|short|shorts|pant|pants|jaket|jacket|hoodie|topi|cap|tas|bag|backpack|kaus\s*kaki|sock|socks|insole|lace|tali|tight|legging|bra|kids|junior|jr|toddler|infant|baby|youth)\b/i;

const TIER_MODIFIERS = [
  'pro',
  'elite',
  'max',
  'trail',
  'gtx',
  'gore-tex',
  'carbon',
  'hyper',
  'tempo',
  'nitro',
  'se',
  'evo',
  'mars',
  'jezero',
  'noverra',
  'matterhorn',
  'hikehero',
  'speedgoth',
  'hyperpulse',
  'elevate',
  'mid',
];

const VERSION_TOKEN_RE = /^(?:v\d+(?:\.\d+)?|m\d+|r\d+|x\d+|\d+(?:\.\d+)?)$/;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getJakartaDateIso() {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

async function politeFetch(url, options = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...options,
      signal: ctrl.signal,
      headers: {
        'User-Agent': USER_AGENT,
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/['’"“”|()[\]{},:_/\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text) {
  return normalizeText(text)
    .split(/\s+/)
    .filter(Boolean);
}

function normalizeVersionToken(tok) {
  return tok.replace(/\.0$/, '');
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholeToken(haystack, token) {
  const re = new RegExp(`(^|[^a-z0-9.])${escapeRegExp(token)}([^a-z0-9.]|$)`, 'i');
  return re.test(haystack);
}

function extractVersionTokens(tokens) {
  const out = new Set();
  for (const tok of tokens) {
    if (VERSION_TOKEN_RE.test(tok)) {
      out.add(normalizeVersionToken(tok));
    }
  }
  return out;
}

function isPriceSane(candidatePrice, shoePrice) {
  if (!Number.isFinite(candidatePrice) || candidatePrice < 100_000 || candidatePrice > 6_000_000) {
    return false;
  }
  return candidatePrice >= shoePrice * 0.45 && candidatePrice <= shoePrice * 1.85;
}

function matchScoreForCandidate(shoe, candidateTitle, candidateHandle = '') {
  const rawCombined = `${candidateTitle} ${candidateHandle}`.replace(/[-_]/g, ' ');
  const combinedNorm = normalizeText(rawCombined);
  const titleTokens = tokenize(candidateTitle);

  if (NON_RUNNING_RE.test(combinedNorm)) {
    return { ok: false, reason: 'non_running' };
  }

  const nameTokens = tokenize(shoe.name);
  if (nameTokens.length === 0) return { ok: false, reason: 'empty_name' };

  for (const tok of nameTokens) {
    const okExact = containsWholeToken(combinedNorm, tok);
    const okNoZero = tok.endsWith('.0') && containsWholeToken(combinedNorm, tok.slice(0, -2));
    if (!okExact && !okNoZero) {
      return { ok: false, reason: `missing_token:${tok}` };
    }
  }

  const nameTokenSet = new Set(nameTokens);
  for (const mod of TIER_MODIFIERS) {
    if (!nameTokenSet.has(mod) && containsWholeToken(normalizeText(candidateTitle), mod)) {
      return { ok: false, reason: `unexpected_modifier:${mod}` };
    }
  }

  // Reject trailing generation integer immediately after shoe name (e.g. "Neo Vista 2" for "Neo Vista")
  const lastNameToken = nameTokens[nameTokens.length - 1];
  const lastIdxInTitle = titleTokens.lastIndexOf(lastNameToken);
  if (lastIdxInTitle !== -1 && lastIdxInTitle + 1 < titleTokens.length) {
    const nextTok = titleTokens[lastIdxInTitle + 1];
    if (/^\d+(?:\.\d+)?$/.test(nextTok)) {
      const n = Number(nextTok);
      if (n >= 1 && n <= 34) {
        return { ok: false, reason: `trailing_generation:${nextTok}` };
      }
    }
  }

  // Strict generation/version guard
  const shoeVersions = extractVersionTokens(nameTokens);
  const titleVersions = extractVersionTokens(titleTokens);
  for (const candVer of titleVersions) {
    if (shoeVersions.has(candVer)) continue;
    if (/^\d{4,}$/.test(candVer)) continue;
    if (/^\d+$/.test(candVer)) {
      const n = Number(candVer);
      if (n >= 35 && n <= 48) continue;
      if (shoeVersions.size > 0 && n <= 34) {
        return { ok: false, reason: `version_drift:${candVer}` };
      }
      continue;
    }
    if (/^(?:v\d|m\d|r\d|x\d|\d+\.\d+)/.test(candVer)) {
      return { ok: false, reason: `unexpected_version:${candVer}` };
    }
  }

  const extraTokens = Math.max(0, titleTokens.length - nameTokens.length);
  return { ok: true, score: 100 - extraTokens };
}

async function fetchShopifyAll(origin) {
  const all = [];
  for (let page = 1; page <= 12; page += 1) {
    const res = await politeFetch(`${origin}/products.json?limit=250&page=${page}`);
    if (!res.ok) {
      if (page === 1) throw new Error(`HTTP ${res.status} dari ${origin}/products.json`);
      break;
    }
    const data = await res.json();
    const list = data?.products;
    if (!Array.isArray(list) || list.length === 0) break;
    all.push(...list);
    if (list.length < 250) break;
    await sleep(REQUEST_DELAY_MS);
  }
  return all;
}

function resolveShopifyMatch(shoe, products, storeInfo, overrideQuery) {
  const matchShoe = overrideQuery ? { ...shoe, name: overrideQuery } : shoe;
  const matched = [];

  for (const prod of products) {
    const check = matchScoreForCandidate(matchShoe, prod.title || '', prod.handle || '');
    if (!check.ok) continue;

    const variants = Array.isArray(prod.variants) ? prod.variants : [];
    if (variants.length === 0) continue;

    const parsedVariants = variants
      .map((v) => ({
        price: Math.round(Number(v.price)),
        compareAt: v.compare_at_price ? Math.round(Number(v.compare_at_price)) : null,
        available: Boolean(v.available),
      }))
      .filter((v) => isPriceSane(v.price, shoe.priceIdr));

    if (parsedVariants.length === 0) continue;

    const availVariants = parsedVariants.filter((v) => v.available);
    const pool = availVariants.length > 0 ? availVariants : parsedVariants;
    const bestVar = [...pool].sort((a, b) => a.price - b.price)[0];

    matched.push({
      title: prod.title,
      url: `${storeInfo.origin}/products/${prod.handle}`,
      priceIdr: bestVar.price,
      regularPriceIdr:
        bestVar.compareAt && bestVar.compareAt > bestVar.price ? bestVar.compareAt : undefined,
      inStock: availVariants.length > 0,
      availableSizes: availVariants.length,
      totalSizes: parsedVariants.length,
      score: check.score,
    });
  }

  if (matched.length === 0) return null;

  // Prefer in-stock, then lowest price (within tight titles)
  matched.sort((a, b) => {
    if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
    if (a.priceIdr !== b.priceIdr) return a.priceIdr - b.priceIdr;
    return b.score - a.score;
  });

  const best = matched[0];
  return {
    priceIdr: best.priceIdr,
    ...(best.regularPriceIdr ? { regularPriceIdr: best.regularPriceIdr } : {}),
    source: 'official_web',
    inStock: best.inStock,
    availableSizes: best.availableSizes,
    totalSizes: best.totalSizes,
    productUrl: best.url,
    storeName: storeInfo.storeName,
    matchedTitle: best.title,
  };
}

async function resolveMagentoMatch(shoe, storeInfo, overrideQuery) {
  const term = overrideQuery || `${storeInfo.brandPrefix ? `${storeInfo.brandPrefix} ` : ''}${shoe.name}`;
  const query = `{ products(search: ${JSON.stringify(term)}, pageSize: 20) { items { name url_key stock_status price_range { minimum_price { final_price { value currency } regular_price { value currency } } } } } }`;

  const res = await politeFetch(storeInfo.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} dari ${storeInfo.endpoint}`);
  }
  const data = await res.json();
  const items = data?.data?.products?.items;
  if (!Array.isArray(items) || items.length === 0) return null;

  const matched = [];
  for (const item of items) {
    const minPrice = item?.price_range?.minimum_price;
    const finalVal = Math.round(Number(minPrice?.final_price?.value));
    const regularVal = Math.round(Number(minPrice?.regular_price?.value));
    const currency = minPrice?.final_price?.currency || 'IDR';
    if (currency !== 'IDR') continue;
    if (!isPriceSane(finalVal, shoe.priceIdr)) continue;

    const check = matchScoreForCandidate(shoe, item.name || '', item.url_key || '');
    if (!check.ok) continue;

    matched.push({
      title: item.name,
      url: item.url_key ? `${storeInfo.origin}/${item.url_key}.html` : storeInfo.origin,
      priceIdr: finalVal,
      regularPriceIdr: regularVal > finalVal ? regularVal : undefined,
      inStock: item.stock_status === 'IN_STOCK',
      score: check.score,
    });
  }

  if (matched.length === 0) return null;

  matched.sort((a, b) => {
    if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
    if (a.priceIdr !== b.priceIdr) return a.priceIdr - b.priceIdr;
    return b.score - a.score;
  });

  const best = matched[0];
  return {
    priceIdr: best.priceIdr,
    ...(best.regularPriceIdr ? { regularPriceIdr: best.regularPriceIdr } : {}),
    source: 'official_web',
    inStock: best.inStock,
    productUrl: best.url,
    storeName: storeInfo.storeName,
    matchedTitle: best.title,
  };
}

function getJsonLdStoreName(url) {
  try {
    const host = new URL(url).hostname;
    if (host.includes('kanky.com')) return 'Kanky Official Web';
    if (host.includes('ardiles.co.id')) return 'Ardiles Official Web';
    if (host.includes('bro.do')) return 'Brodo Official Web';
    return host;
  } catch {
    return 'Web Resmi Brand';
  }
}

async function resolveJsonLdMatch(shoe, productUrl) {
  const res = await politeFetch(productUrl);
  if (!res.ok) return null;
  const html = await res.text();
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];

  let product = null;
  for (const match of blocks) {
    try {
      const parsed = JSON.parse(match[1]);
      if (parsed?.['@type'] === 'Product') {
        product = parsed;
        break;
      }
      if (Array.isArray(parsed?.['@graph'])) {
        const found = parsed['@graph'].find((node) => node?.['@type'] === 'Product');
        if (found) {
          product = found;
          break;
        }
      }
    } catch {
      // Ignore malformed unrelated JSON-LD blocks
    }
  }
  if (!product) return null;

  const rawOffers = Array.isArray(product.offers)
    ? product.offers
    : product.offers
    ? [product.offers]
    : [];

  const parsedOffers = rawOffers
    .filter((o) => o && (o.priceCurrency === 'IDR' || !o.priceCurrency))
    .map((o) => ({
      price: Math.round(Number(o.price ?? o.lowPrice)),
      highPrice: o.highPrice ? Math.round(Number(o.highPrice)) : null,
      inStock: String(o.availability || '').includes('InStock'),
    }))
    .filter((o) => isPriceSane(o.price, shoe.priceIdr));

  if (parsedOffers.length === 0) return null;

  const inStockOffers = parsedOffers.filter((o) => o.inStock);
  const pool = inStockOffers.length > 0 ? inStockOffers : parsedOffers;
  const lowest = [...pool].sort((a, b) => a.price - b.price)[0];

  return {
    priceIdr: lowest.price,
    ...(lowest.highPrice && lowest.highPrice > lowest.price ? { regularPriceIdr: lowest.highPrice } : {}),
    source: 'official_web',
    inStock: inStockOffers.length > 0,
    ...(parsedOffers.length > 1
      ? { availableSizes: inStockOffers.length, totalSizes: parsedOffers.length }
      : {}),
    productUrl,
    storeName: getJsonLdStoreName(productUrl),
    matchedTitle: product.name || `${shoe.brand} ${shoe.name}`,
  };
}

function pickLatest(history) {
  const sorted = [...history].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return (SOURCE_PRIORITY[a.source] ?? 0) - (SOURCE_PRIORITY[b.source] ?? 0);
  });
  return sorted[sorted.length - 1] ?? null;
}

function upsertSnapshot(snapshots, slug, point) {
  const existing = snapshots.bySlug[slug] ?? { latest: point, history: [] };
  const nextHistory = (existing.history || []).filter(
    (entry) => !(entry.date === point.date && entry.source === point.source)
  );
  nextHistory.push(point);
  nextHistory.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return (SOURCE_PRIORITY[a.source] ?? 0) - (SOURCE_PRIORITY[b.source] ?? 0);
  });
  snapshots.bySlug[slug] = {
    latest: pickLatest(nextHistory),
    history: nextHistory,
  };
}

function shouldSyncOfficialMetadata(shoe, today) {
  if (!shoe.priceUpdatedAt) return true;
  if (today > shoe.priceUpdatedAt) return true;
  return (SOURCE_PRIORITY[shoe.priceSource] ?? 0) <= SOURCE_PRIORITY.official_web;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const syncShoes = args.includes('--sync-shoes');
  const brandFlagIdx = args.indexOf('--brand');
  const onlyBrand = brandFlagIdx !== -1 ? args[brandFlagIdx + 1]?.toLowerCase() : null;

  const today = getJakartaDateIso();
  const shoes = JSON.parse(fs.readFileSync(SHOES_PATH, 'utf8'));
  const sourcesConfig = fs.existsSync(SOURCES_PATH)
    ? JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf8'))
    : { jsonLdUrls: {}, searchOverrides: {} };

  const snapshots = fs.existsSync(SNAPSHOTS_PATH)
    ? JSON.parse(fs.readFileSync(SNAPSHOTS_PATH, 'utf8'))
    : { schemaVersion: 1, lastRunAt: null, bySlug: {} };
  if (!snapshots.bySlug || typeof snapshots.bySlug !== 'object') {
    snapshots.bySlug = {};
  }

  const resultsByBrand = new Map();
  const recordStat = (brand, kind, line) => {
    if (!resultsByBrand.has(brand)) {
      resultsByBrand.set(brand, { matched: 0, inStock: 0, oos: 0, unmatched: [], lines: [] });
    }
    const stat = resultsByBrand.get(brand);
    if (kind === 'matched') {
      stat.matched += 1;
      if (line.inStock) stat.inStock += 1;
      else stat.oos += 1;
      stat.lines.push(line);
    } else {
      stat.unmatched.push(line);
    }
  };

  let totalMatched = 0;
  let totalInStock = 0;
  let totalOos = 0;
  let totalShoesUpdated = 0;

  // 1. Shopify JSON stores
  for (const [brand, storeInfo] of Object.entries(SHOPIFY_STORES)) {
    if (onlyBrand && brand.toLowerCase() !== onlyBrand) continue;
    const brandShoes = shoes.filter((s) => s.brand === brand);
    if (brandShoes.length === 0) continue;

    console.log(`\n[Shopify] Memuat katalog ${brand} (${storeInfo.origin})...`);
    let products = [];
    try {
      products = await fetchShopifyAll(storeInfo.origin);
      console.log(`  -> ${products.length} produk diterima`);
    } catch (err) {
      console.warn(`  ! Gagal memuat ${brand}: ${err.message}`);
      continue;
    }

    for (const shoe of brandShoes) {
      const override = sourcesConfig.searchOverrides?.[shoe.slug];
      const match = resolveShopifyMatch(shoe, products, storeInfo, override);
      if (!match) {
        recordStat(brand, 'unmatched', shoe.slug);
        continue;
      }

      const point = {
        date: today,
        priceIdr: match.priceIdr,
        ...(match.regularPriceIdr ? { regularPriceIdr: match.regularPriceIdr } : {}),
        source: match.source,
        inStock: match.inStock,
        ...(match.availableSizes !== undefined ? { availableSizes: match.availableSizes } : {}),
        ...(match.totalSizes !== undefined ? { totalSizes: match.totalSizes } : {}),
        productUrl: match.productUrl,
        storeName: match.storeName,
      };
      upsertSnapshot(snapshots, shoe.slug, point);
      recordStat(brand, 'matched', {
        slug: shoe.slug,
        priceIdr: match.priceIdr,
        regularPriceIdr: match.regularPriceIdr,
        inStock: match.inStock,
        sizes: `${match.availableSizes}/${match.totalSizes}`,
        title: match.matchedTitle,
      });
      totalMatched += 1;
      if (match.inStock) totalInStock += 1;
      else totalOos += 1;

      if (syncShoes && shouldSyncOfficialMetadata(shoe, today)) {
        shoe.priceUpdatedAt = today;
        shoe.priceSource = 'official_web';
        if (match.inStock) {
          if (shoe.priceMinIdr !== undefined && match.priceIdr < shoe.priceMinIdr) {
            shoe.priceMinIdr = Math.min(match.priceIdr, shoe.priceIdr);
          }
          if (shoe.priceMaxIdr !== undefined && match.priceIdr > shoe.priceMaxIdr) {
            shoe.priceMaxIdr = Math.max(match.priceIdr, shoe.priceIdr);
          }
        }
        totalShoesUpdated += 1;
      }
    }
  }

  // 2. Magento GraphQL stores
  for (const [brand, storeInfo] of Object.entries(MAGENTO_GRAPHQL_STORES)) {
    if (onlyBrand && brand.toLowerCase() !== onlyBrand) continue;
    const brandShoes = shoes.filter((s) => s.brand === brand);
    if (brandShoes.length === 0) continue;

    console.log(`\n[Magento GraphQL] Memeriksa ${brand} (${storeInfo.origin})...`);
    for (const shoe of brandShoes) {
      await sleep(REQUEST_DELAY_MS);
      const override = sourcesConfig.searchOverrides?.[shoe.slug];
      try {
        const match = await resolveMagentoMatch(shoe, storeInfo, override);
        if (!match) {
          recordStat(brand, 'unmatched', shoe.slug);
          continue;
        }
        const point = {
          date: today,
          priceIdr: match.priceIdr,
          ...(match.regularPriceIdr ? { regularPriceIdr: match.regularPriceIdr } : {}),
          source: match.source,
          inStock: match.inStock,
          productUrl: match.productUrl,
          storeName: match.storeName,
        };
        upsertSnapshot(snapshots, shoe.slug, point);
        recordStat(brand, 'matched', {
          slug: shoe.slug,
          priceIdr: match.priceIdr,
          regularPriceIdr: match.regularPriceIdr,
          inStock: match.inStock,
          sizes: match.inStock ? 'IN_STOCK' : 'OOS',
          title: match.matchedTitle,
        });
        totalMatched += 1;
        if (match.inStock) totalInStock += 1;
        else totalOos += 1;

        if (syncShoes && shouldSyncOfficialMetadata(shoe, today)) {
          shoe.priceUpdatedAt = today;
          shoe.priceSource = 'official_web';
          if (match.inStock) {
            if (shoe.priceMinIdr !== undefined && match.priceIdr < shoe.priceMinIdr) {
              shoe.priceMinIdr = Math.min(match.priceIdr, shoe.priceIdr);
            }
            if (shoe.priceMaxIdr !== undefined && match.priceIdr > shoe.priceMaxIdr) {
              shoe.priceMaxIdr = Math.max(match.priceIdr, shoe.priceIdr);
            }
          }
          totalShoesUpdated += 1;
        }
      } catch (err) {
        console.warn(`  ! Gagal memeriksa ${shoe.slug}: ${err.message}`);
        recordStat(brand, 'unmatched', `${shoe.slug} (ERR)`);
      }
    }
  }

  // 3. Schema.org Product JSON-LD URLs (Kanky, Ardiles, Brodo)
  const jsonLdMap = sourcesConfig.jsonLdUrls || {};
  const jsonLdSlugs = Object.keys(jsonLdMap);
  if (jsonLdSlugs.length > 0) {
    console.log(`\n[JSON-LD] Memeriksa ${jsonLdSlugs.length} URL produk langsung...`);
    for (const slug of jsonLdSlugs) {
      const shoe = shoes.find((s) => s.slug === slug);
      if (!shoe) continue;
      if (onlyBrand && shoe.brand.toLowerCase() !== onlyBrand) continue;

      const productUrl = jsonLdMap[slug];
      await sleep(REQUEST_DELAY_MS);
      try {
        const match = await resolveJsonLdMatch(shoe, productUrl);
        if (!match) {
          recordStat(shoe.brand, 'unmatched', slug);
          continue;
        }
        const point = {
          date: today,
          priceIdr: match.priceIdr,
          ...(match.regularPriceIdr ? { regularPriceIdr: match.regularPriceIdr } : {}),
          source: match.source,
          inStock: match.inStock,
          ...(match.availableSizes !== undefined ? { availableSizes: match.availableSizes } : {}),
          ...(match.totalSizes !== undefined ? { totalSizes: match.totalSizes } : {}),
          productUrl: match.productUrl,
          storeName: match.storeName,
        };
        upsertSnapshot(snapshots, shoe.slug, point);
        recordStat(shoe.brand, 'matched', {
          slug: shoe.slug,
          priceIdr: match.priceIdr,
          regularPriceIdr: match.regularPriceIdr,
          inStock: match.inStock,
          sizes:
            match.availableSizes !== undefined ? `${match.availableSizes}/${match.totalSizes}` : '-',
          title: match.matchedTitle,
        });
        totalMatched += 1;
        if (match.inStock) totalInStock += 1;
        else totalOos += 1;

        if (syncShoes && shouldSyncOfficialMetadata(shoe, today)) {
          shoe.priceUpdatedAt = today;
          shoe.priceSource = 'official_web';
          if (match.inStock) {
            if (shoe.priceMinIdr !== undefined && match.priceIdr < shoe.priceMinIdr) {
              shoe.priceMinIdr = Math.min(match.priceIdr, shoe.priceIdr);
            }
            if (shoe.priceMaxIdr !== undefined && match.priceIdr > shoe.priceMaxIdr) {
              shoe.priceMaxIdr = Math.max(match.priceIdr, shoe.priceIdr);
            }
          }
          totalShoesUpdated += 1;
        }
      } catch (err) {
        console.warn(`  ! Gagal memeriksa ${slug}: ${err.message}`);
        recordStat(shoe.brand, 'unmatched', `${slug} (ERR)`);
      }
    }
  }

  console.log('\n=== RINGKASAN MATCHING HARGA REAL ===');
  for (const [brand, stat] of resultsByBrand.entries()) {
    console.log(
      `\n${brand}: ${stat.matched} cocok (${stat.inStock} tersedia, ${stat.oos} habis) | ${stat.unmatched.length} tidak cocok`
    );
    for (const line of stat.lines) {
      const reg = line.regularPriceIdr ? ` (normal ${line.regularPriceIdr.toLocaleString('id-ID')})` : '';
      console.log(
        `  + ${line.slug.padEnd(32)} | Rp ${line.priceIdr.toLocaleString('id-ID').padStart(9)}${reg} | ${
          line.inStock ? 'OK ' : 'OOS'
        } | ${String(line.sizes).padEnd(8)} | ${String(line.title).slice(0, 52)}`
      );
    }
    if (stat.unmatched.length > 0) {
      console.log(`  - tidak cocok: ${stat.unmatched.join(', ')}`);
    }
  }

  console.log(
    `\nTOTAL (${today}): ${totalMatched} sepatu terpantau real (${totalInStock} in-stock, ${totalOos} OOS)`
  );

  if (dryRun) {
    console.log('Mode --dry-run: tidak ada file yang diubah.');
    return;
  }

  snapshots.lastRunAt = new Date().toISOString();
  fs.writeFileSync(SNAPSHOTS_PATH, JSON.stringify(snapshots, null, 2) + '\n', 'utf8');
  console.log(`Snapshot tersimpan ke ${SNAPSHOTS_PATH}`);

  if (syncShoes) {
    fs.writeFileSync(SHOES_PATH, JSON.stringify(shoes, null, 2) + '\n', 'utf8');
    console.log(`Metadata harga disinkronkan ke ${SHOES_PATH} (${totalShoesUpdated} sepatu).`);
  }
}

main().catch((err) => {
  console.error('Tracker gagal:', err);
  process.exit(1);
});

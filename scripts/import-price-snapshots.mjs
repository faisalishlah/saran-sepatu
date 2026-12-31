import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SHOES_PATH = path.resolve(process.cwd(), 'src/data/categories/running/shoes.json');
const SNAPSHOTS_PATH = path.resolve(process.cwd(), 'src/data/categories/running/price-snapshots.json');

const VALID_SOURCES = new Set(['official_web', 'shopee_manual', 'shopee_api']);
const VALID_AVAILABILITY = new Set(['available', 'limited', 'discontinued']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const SOURCE_PRIORITY = {
  official_web: 1,
  shopee_manual: 2,
  shopee_api: 3,
};

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function parseBool(value, fallback = true) {
  if (value === undefined || value === null || value === '') return fallback;
  const v = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'ya', 'tersedia', 'ready', 'in_stock', 'instock'].includes(v)) return true;
  if (['false', '0', 'no', 'tidak', 'habis', 'kosong', 'out_of_stock', 'oos'].includes(v)) return false;
  return fallback;
}

function parsePositiveInt(value) {
  if (value === undefined || value === null || value === '') return null;
  const cleaned = String(value).replace(/[^0-9]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function isShopeeAffiliateUrl(url) {
  if (!url || !url.startsWith('https://')) return false;
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.toLowerCase();
    if (host === 's.shopee.co.id' || host === 'shope.ee') return true;
    if (host === 'shopee.co.id' || host.endsWith('.shopee.co.id')) {
      const sp = parsed.searchParams;
      return (
        sp.get('utm_medium')?.toLowerCase() === 'affiliates' ||
        sp.has('af_siteid') ||
        sp.has('mmp_pid')
      );
    }
    return false;
  } catch {
    return false;
  }
}

function isPlainShopeeProductUrl(url) {
  if (!url || !url.startsWith('https://') || isShopeeAffiliateUrl(url)) return false;
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    return host === 'shopee.co.id' || host === 'm.shopee.co.id' || host === 'www.shopee.co.id';
  } catch {
    return false;
  }
}

function pickLatest(history) {
  const sorted = [...history].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return (SOURCE_PRIORITY[a.source] ?? 0) - (SOURCE_PRIORITY[b.source] ?? 0);
  });
  return sorted[sorted.length - 1] ?? null;
}

async function readCsvContent(args) {
  const urlFlagIdx = args.indexOf('--url');
  if (urlFlagIdx !== -1) {
    const url = args[urlFlagIdx + 1];
    if (!url || !url.startsWith('http')) {
      console.error('Gunakan: npm run prices:import -- --url <https-csv-url>');
      process.exit(1);
    }
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SaranSepatuPriceImporter/1.0 (+https://saransepatu.id)' },
    });
    if (!res.ok) {
      console.error(`Gagal mengunduh CSV (${res.status}): ${url}`);
      process.exit(1);
    }
    return res.text();
  }

  const fileArg = args.find((a) => !a.startsWith('--'));
  if (!fileArg) {
    console.error('Gunakan: npm run prices:import -- <path/to/file.csv> [--dry-run]');
    console.error('   atau: npm run prices:import -- --url <google-sheet-csv-url> [--dry-run]');
    process.exit(1);
  }
  const resolved = path.resolve(process.cwd(), fileArg);
  if (!fs.existsSync(resolved)) {
    console.error(`File CSV tidak ditemukan: ${resolved}`);
    process.exit(1);
  }
  return fs.readFileSync(resolved, 'utf8');
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const csvText = await readCsvContent(args);

  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);

  if (lines.length < 2) {
    console.error('CSV harus memiliki header dan minimal 1 baris data.');
    process.exit(1);
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  const shoes = JSON.parse(fs.readFileSync(SHOES_PATH, 'utf8'));
  const shoeBySlug = new Map(shoes.map((s) => [s.slug, s]));

  const snapshots = fs.existsSync(SNAPSHOTS_PATH)
    ? JSON.parse(fs.readFileSync(SNAPSHOTS_PATH, 'utf8'))
    : { schemaVersion: 1, lastRunAt: null, bySlug: {} };
  if (!snapshots.bySlug || typeof snapshots.bySlug !== 'object') {
    snapshots.bySlug = {};
  }

  const errors = [];
  let importedSnapshots = 0;
  let updatedShoes = 0;

  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]);
    const row = Object.fromEntries(headers.map((h, idx) => [h, cols[idx] ?? '']));
    const lineLabel = `Baris ${i + 1} (${row.slug || 'tanpa-slug'})`;

    const shoe = shoeBySlug.get(row.slug);
    if (!shoe) {
      errors.push(`${lineLabel}: slug tidak ditemukan di shoes.json`);
      continue;
    }

    let shoeMutated = false;

    let trackingUrl = '';
    if (row.productUrl) {
      if (!row.productUrl.startsWith('https://')) {
        errors.push(`${lineLabel}: productUrl harus diawali https://`);
        continue;
      }
      trackingUrl = row.productUrl.trim();
    }

    if (row.shopeeUrl) {
      if (!row.shopeeUrl.startsWith('https://')) {
        errors.push(`${lineLabel}: shopeeUrl harus diawali https://`);
        continue;
      }
      if (!isPlainShopeeProductUrl(row.shopeeUrl)) {
        shoe.buyLinks = { ...(shoe.buyLinks || {}), shopeeUrl: row.shopeeUrl };
        shoeMutated = true;
      }
      if (!trackingUrl) {
        trackingUrl = row.shopeeUrl.trim();
      }
    }

    if (row.availability) {
      if (!VALID_AVAILABILITY.has(row.availability)) {
        errors.push(`${lineLabel}: availability tidak valid (${row.availability})`);
        continue;
      }
      shoe.availability = row.availability;
      shoeMutated = true;
    }

    if (row.replacedBySlug) {
      if (!shoeBySlug.has(row.replacedBySlug) || row.replacedBySlug === shoe.slug) {
        errors.push(`${lineLabel}: replacedBySlug tidak valid (${row.replacedBySlug})`);
        continue;
      }
      shoe.replacedBySlug = row.replacedBySlug;
      shoeMutated = true;
    }

    const priceIdr = parsePositiveInt(row.priceIdr);
    const hasSnapshotData = Boolean(row.date || priceIdr !== null);
    if (hasSnapshotData) {
      if (!ISO_DATE_RE.test(row.date || '')) {
        errors.push(`${lineLabel}: date harus format YYYY-MM-DD`);
        continue;
      }
      if (!priceIdr) {
        errors.push(`${lineLabel}: priceIdr harus angka positif`);
        continue;
      }
      const source = VALID_SOURCES.has(row.source) ? row.source : 'shopee_manual';
      const regularPriceIdr = parsePositiveInt(row.regularPriceIdr);
      const inStock = parseBool(row.inStock, true);

      const point = {
        date: row.date,
        priceIdr,
        ...(regularPriceIdr && regularPriceIdr > priceIdr ? { regularPriceIdr } : {}),
        source,
        inStock,
        ...(trackingUrl ? { productUrl: trackingUrl } : {}),
        ...(row.note ? { note: row.note } : {}),
      };

      const existing = snapshots.bySlug[shoe.slug] ?? { latest: point, history: [] };
      const nextHistory = (existing.history || []).filter(
        (pt) => !(pt.date === point.date && pt.source === point.source)
      );
      nextHistory.push(point);
      nextHistory.sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return (SOURCE_PRIORITY[a.source] ?? 0) - (SOURCE_PRIORITY[b.source] ?? 0);
      });

      const latest = pickLatest(nextHistory);
      snapshots.bySlug[shoe.slug] = { latest, history: nextHistory };
      importedSnapshots += 1;

      if (!shoe.priceUpdatedAt || point.date >= shoe.priceUpdatedAt) {
        shoe.priceUpdatedAt = point.date;
        shoe.priceSource = source;
        shoeMutated = true;
      }
    }

    if (shoeMutated) updatedShoes += 1;
  }

  if (errors.length > 0) {
    console.error('Impor GAGAL:\n' + errors.map((e) => ` - ${e}`).join('\n'));
    process.exit(1);
  }

  if (dryRun) {
    console.log(
      `Dry run OK: ${importedSnapshots} snapshot siap diimpor, ${updatedShoes} data sepatu diperbarui.`
    );
    return;
  }

  snapshots.lastRunAt = new Date().toISOString();
  fs.writeFileSync(SNAPSHOTS_PATH, JSON.stringify(snapshots, null, 2) + '\n', 'utf8');
  fs.writeFileSync(SHOES_PATH, JSON.stringify(shoes, null, 2) + '\n', 'utf8');

  console.log(
    `Impor selesai: ${importedSnapshots} snapshot masuk ke price-snapshots.json, ${updatedShoes} sepatu diperbarui.`
  );
  execFileSync('node', [path.resolve(process.cwd(), 'scripts/validate-data.mjs')], {
    stdio: 'inherit',
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

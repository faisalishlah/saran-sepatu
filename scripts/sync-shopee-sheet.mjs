import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  buildGoogleSheetCsvUrl,
  extractGoogleSheetId,
  formatMappingCsv,
  parseCsv,
  readXlsxTabs,
  syncShopeeRows,
} from './lib/shopee-sheet-sync.mjs';

const SHOES_PATH = path.resolve(process.cwd(), 'src/data/categories/running/shoes.json');
const SNAPSHOTS_PATH = path.resolve(process.cwd(), 'src/data/categories/running/price-snapshots.json');

function printHelp() {
  console.log(`
Penggunaan:
  npm run prices:sync-shopee -- [opsi]

Sumber Data (pilih salah satu):
  --sheet-id <id-atau-url>   ID atau URL Google Sheets (fallback env SHOPEE_SHEET_ID)
  --latest-tab <nama>        Nama tab latest di Google Sheets/XLSX (default: Shopee_Latest)
  --history-tab <nama>       Nama tab history di Google Sheets/XLSX (default: Shopee_History)
  --xlsx <path>              File .xlsx lokal hasil ekspor ekstensi Shopee
  --latest-csv <path|url>    File CSV lokal atau URL CSV untuk Shopee_Latest
  --history-csv <path|url>   File CSV lokal atau URL CSV untuk Shopee_History (opsional)

Opsi Tambahan:
  --dry-run                  Pratinjau perubahan tanpa menulis shoes.json / price-snapshots.json
  --strict-slug-only         Matikan auto-matching judul; hanya terima exact catalog_slug
  --write-mapping <path.csv> Simpan hasil mapping lengkap ke file CSV
  --help                     Tampilkan panduan ini
`.trim());
}

function parseArgs(argv) {
  const opts = {
    sheetId: process.env.SHOPEE_SHEET_ID || '',
    latestTab: 'Shopee_Latest',
    historyTab: 'Shopee_History',
    xlsx: '',
    latestCsv: '',
    historyCsv: '',
    dryRun: false,
    strictSlugOnly: false,
    writeMapping: '',
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case '--sheet-id':
        opts.sheetId = argv[++i] ?? '';
        break;
      case '--latest-tab':
        opts.latestTab = argv[++i] ?? opts.latestTab;
        break;
      case '--history-tab':
        opts.historyTab = argv[++i] ?? opts.historyTab;
        break;
      case '--xlsx':
        opts.xlsx = argv[++i] ?? '';
        break;
      case '--latest-csv':
        opts.latestCsv = argv[++i] ?? '';
        break;
      case '--history-csv':
        opts.historyCsv = argv[++i] ?? '';
        break;
      case '--dry-run':
        opts.dryRun = true;
        break;
      case '--strict-slug-only':
        opts.strictSlugOnly = true;
        break;
      case '--write-mapping':
        opts.writeMapping = argv[++i] ?? '';
        break;
      case '--help':
      case '-h':
        opts.help = true;
        break;
      default:
        throw new Error(`Argumen tidak dikenal: ${arg}. Jalankan dengan --help untuk bantuan.`);
    }
  }

  return opts;
}

async function loadTextFromPathOrUrl(source, { optional = false } = {}) {
  if (!source) return '';
  if (/^https?:\/\//i.test(source)) {
    const res = await fetch(source, {
      headers: { 'User-Agent': 'SaranSepatuShopeeSync/1.0 (+https://saransepatu.id)' },
    });
    if (!res.ok) {
      if (optional && res.status === 404) return '';
      throw new Error(`Gagal mengunduh CSV (${res.status}): ${source}`);
    }
    return res.text();
  }
  const resolved = path.resolve(process.cwd(), source);
  if (!fs.existsSync(resolved)) {
    if (optional) return '';
    throw new Error(`File CSV tidak ditemukan: ${resolved}`);
  }
  return fs.readFileSync(resolved, 'utf8');
}

async function loadInputRows(opts) {
  if (opts.xlsx) {
    const resolved = path.resolve(process.cwd(), opts.xlsx);
    if (!fs.existsSync(resolved)) {
      throw new Error(`File XLSX tidak ditemukan: ${resolved}`);
    }
    const buf = fs.readFileSync(resolved);
    const tabs = readXlsxTabs(buf, [opts.latestTab, opts.historyTab]);
    return {
      sourceLabel: `XLSX (${resolved})`,
      latestRows: tabs[opts.latestTab] ?? [],
      historyRows: tabs[opts.historyTab] ?? [],
    };
  }

  if (opts.latestCsv) {
    const latestText = await loadTextFromPathOrUrl(opts.latestCsv);
    const historyText = opts.historyCsv
      ? await loadTextFromPathOrUrl(opts.historyCsv, { optional: true })
      : '';
    return {
      sourceLabel: `CSV (${opts.latestCsv})`,
      latestRows: parseCsv(latestText),
      historyRows: historyText ? parseCsv(historyText) : [],
    };
  }

  if (opts.sheetId) {
    const sheetId = extractGoogleSheetId(opts.sheetId);
    if (!sheetId) {
      throw new Error(`Format --sheet-id tidak valid: ${opts.sheetId}`);
    }
    const latestUrl = buildGoogleSheetCsvUrl(sheetId, opts.latestTab);
    const historyUrl = buildGoogleSheetCsvUrl(sheetId, opts.historyTab);
    const latestText = await loadTextFromPathOrUrl(latestUrl);
    let historyText = '';
    try {
      historyText = await loadTextFromPathOrUrl(historyUrl, { optional: true });
    } catch (err) {
      console.warn(`! Tab ${opts.historyTab} tidak bisa diunduh (${err.message}), lanjut hanya dari ${opts.latestTab}.`);
    }
    return {
      sourceLabel: `Google Sheet (${sheetId}) [${opts.latestTab} + ${opts.historyTab}]`,
      latestRows: parseCsv(latestText),
      historyRows: historyText ? parseCsv(historyText) : [],
    };
  }

  throw new Error(
    'Sumber data belum ditentukan. Gunakan --sheet-id, --xlsx, atau --latest-csv (lihat --help).'
  );
}

function formatRp(amount) {
  return `Rp ${Number(amount).toLocaleString('id-ID')}`;
}

function printReport(sourceLabel, report, opts) {
  console.log(`\n=== SINKRONISASI SHOPEE SHEET ===`);
  console.log(`Sumber data         : ${sourceLabel}`);
  console.log(`Mode                : ${opts.dryRun ? 'DRY-RUN (pratinjau)' : 'WRITE'} | ${opts.strictSlugOnly ? 'strict-slug-only' : 'auto-match aktif'}`);
  console.log(
    `Baris Latest        : ${report.totalLatestRows} (${report.matchedListingCount} listing cocok: ${report.exactSlugListings} exact slug, ${report.autoMatchedListings} auto-match)`
  );
  console.log(`Baris History       : ${report.totalHistoryRows}`);
  console.log(
    `Ringkasan           : ${report.matchedModels.length} model cocok | ${report.versionMismatches.length} beda generasi | ${report.newModels.length} model baru | ${report.filteredRows.length} non-lari tersaring | ${report.invalidRows.length} baris invalid`
  );

  if (report.matchedModels.length > 0) {
    console.log('\n--- MODEL COCOK & PERUBAHAN HARGA ---');
    console.log(
      `${'Slug'.padEnd(30)} | ${'Harga Lama -> Baru'.padEnd(28)} | ${'Rentang'.padEnd(22)} | ${'Warna'.padEnd(5)} | Sumber`
    );
    console.log('-'.repeat(108));
    for (const m of report.matchedModels) {
      const priceDiff = `${formatRp(m.oldPriceIdr)} -> ${formatRp(m.newPriceIdr)}`;
      const rangeStr = `${formatRp(m.priceMinIdr)}–${formatRp(m.priceMaxIdr)}`;
      const affNote = m.affiliateUpdated ? ' +aff' : '';
      console.log(
        `${m.slug.padEnd(30)} | ${priceDiff.padEnd(28)} | ${rangeStr.padEnd(22)} | ${String(m.colorwayCount).padStart(2)}x   | ${m.matchSource}${affNote}`
      );
    }
  }

  if (report.versionMismatches.length > 0) {
    console.log('\n--- KANDIDAT BEDA GENERASI / VERSI (TIDAK AUTO-MATCH) ---');
    for (const v of report.versionMismatches) {
      const pRange = v.minPrice === v.maxPrice
        ? formatRp(v.minPrice)
        : `${formatRp(v.minPrice)}–${formatRp(v.maxPrice)}`;
      console.log(
        `  ~ ${v.brand} "${v.modelTokens}" (${v.count}x, ${pRange}) -> mirip ${v.suggestedCandidate} (${v.reason})`
      );
    }
  }

  if (report.newModels.length > 0) {
    console.log('\n--- MODEL BARU (BELUM ADA DI KATALOG) ---');
    for (const n of report.newModels) {
      const pRange = n.minPrice === n.maxPrice
        ? formatRp(n.minPrice)
        : `${formatRp(n.minPrice)}–${formatRp(n.maxPrice)}`;
      console.log(`  + ${n.brand} "${n.modelTokens}" (${n.count}x, ${pRange}) | contoh: ${n.sampleTitle.slice(0, 65)}`);
    }
  }

  if (report.filteredRows.length > 0) {
    console.log('\n--- TERSARING NON-LARI ---');
    for (const f of report.filteredRows) {
      console.log(`  x [${f.itemId || '-'}] ${f.judul.slice(0, 58)} (${f.reason})`);
    }
  }

  if (report.invalidRows.length > 0) {
    console.log('\n--- BARIS INVALID ---');
    for (const inv of report.invalidRows) {
      console.log(`  ! [${inv.itemId || '-'}] ${inv.judul.slice(0, 58)} (${inv.reason})`);
    }
  }

  console.log(
    `\nOutput: ${report.shoesUpdated} sepatu diperbarui, ${report.snapshotsUpserted} snapshot harian di-upsert.`
  );
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const { sourceLabel, latestRows, historyRows } = await loadInputRows(opts);
  if (latestRows.length === 0) {
    throw new Error('Data Shopee_Latest kosong atau tidak ditemukan.');
  }

  const shoes = JSON.parse(fs.readFileSync(SHOES_PATH, 'utf8'));
  const snapshots = fs.existsSync(SNAPSHOTS_PATH)
    ? JSON.parse(fs.readFileSync(SNAPSHOTS_PATH, 'utf8'))
    : { schemaVersion: 1, lastRunAt: null, bySlug: {} };

  const { nextShoes, nextSnapshots, report } = syncShopeeRows({
    latestRows,
    historyRows,
    shoes,
    snapshots,
    autoMatch: !opts.strictSlugOnly,
  });

  printReport(sourceLabel, report, opts);

  if (opts.writeMapping) {
    const mapPath = path.resolve(process.cwd(), opts.writeMapping);
    fs.mkdirSync(path.dirname(mapPath), { recursive: true });
    fs.writeFileSync(mapPath, formatMappingCsv(report.mappingRows), 'utf8');
    console.log(`File mapping CSV disimpan ke: ${mapPath}`);
  }

  if (opts.dryRun) {
    console.log('Mode --dry-run selesai: tidak ada file dataset yang diubah.');
    return;
  }

  fs.writeFileSync(SHOES_PATH, JSON.stringify(nextShoes, null, 2) + '\n', 'utf8');
  fs.writeFileSync(SNAPSHOTS_PATH, JSON.stringify(nextSnapshots, null, 2) + '\n', 'utf8');
  console.log(`\nBerhasil menulis:\n  - ${SHOES_PATH}\n  - ${SNAPSHOTS_PATH}\n`);

  execFileSync('node', [path.resolve(process.cwd(), 'scripts/validate-data.mjs')], {
    stdio: 'inherit',
  });
}

main().catch((err) => {
  console.error(`\n[GAGAL] ${err.message}`);
  process.exit(1);
});

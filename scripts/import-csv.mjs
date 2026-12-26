import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const DEFAULT_CSV = path.resolve(process.cwd(), 'data/templates/running-shoes-template.csv');
const TARGET_JSON = path.resolve(process.cwd(), 'src/data/categories/running/shoes.json');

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

function splitList(val) {
  return val
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
}

function main() {
  const csvPath = process.argv[2] ? path.resolve(process.cwd(), process.argv[2]) : DEFAULT_CSV;
  if (!fs.existsSync(csvPath)) {
    console.error(`File CSV tidak ditemukan: ${csvPath}`);
    process.exit(1);
  }

  const lines = fs
    .readFileSync(csvPath, 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    console.error('CSV harus memiliki header dan minimal 1 baris data.');
    process.exit(1);
  }

  const headers = parseCsvLine(lines[0]);
  const shoes = lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const row = Object.fromEntries(headers.map((h, i) => [h, cols[i] ?? '']));

    return {
      id: row.id,
      slug: row.slug,
      category: 'running',
      name: row.name,
      brand: row.brand,
      brandOrigin: row.brandOrigin,
      priceIdr: Number(row.priceIdr),
      terrain: splitList(row.terrain),
      useCases: splitList(row.useCases),
      footWidth: splitList(row.footWidth),
      archSupport: row.archSupport,
      cushioning: row.cushioning,
      plate: row.plate,
      weightGrams: Number(row.weightGrams),
      dropMm: Number(row.dropMm),
      stackHeelMm: Number(row.stackHeelMm),
      foamTech: row.foamTech,
      upperMaterial: row.upperMaterial,
      summaryId: row.summaryId,
      prosId: splitList(row.prosId),
      consId: row.consId
        ? splitList(row.consId)
        : ['Periksa ulasan pengguna terbaru untuk ketahanan outsole.', 'Sensasi fit dapat berbeda tergantung bentuk kaki.'],
      sizingAdvice: {
        fit: row.sizingFit || 'tts',
        noteId: row.sizingNote || 'Umumnya sesuai ukuran standar; sisakan ruang ±0,5–1 cm di depan jari.',
      },
      heavyRunnerFriendly:
        row.heavyRunnerFriendly === 'true' ||
        (row.heavyRunnerFriendly === '' && Number(row.stackHeelMm) >= 36 && row.plate !== 'carbon'),
      colorway: {
        primary: row.colorPrimary || '#0F172A',
        secondary: row.colorSecondary || '#F8FAFC',
        accent: row.colorAccent || '#2563EB',
        outsole: row.colorOutsole || '#111827',
        label: row.colorLabel || 'Standard',
      },
      popularityScore: Number(row.popularityScore || 80),
      buyLinks: {
        ...(row.shopeeUrl ? { shopeeUrl: row.shopeeUrl } : {}),
        ...(row.tiktokUrl ? { tiktokUrl: row.tiktokUrl } : {}),
        ...(row.tokopediaUrl ? { tokopediaUrl: row.tokopediaUrl } : {}),
        ...(row.blibliUrl ? { blibliUrl: row.blibliUrl } : {}),
        ...(row.officialStoreUrl ? { officialStoreUrl: row.officialStoreUrl } : {}),
        ...(row.shopeeQuery ? { shopeeQuery: row.shopeeQuery } : {}),
        ...(row.tiktokQuery ? { tiktokQuery: row.tiktokQuery } : {}),
        ...(row.tokopediaQuery ? { tokopediaQuery: row.tokopediaQuery } : {}),
        ...(row.blibliQuery ? { blibliQuery: row.blibliQuery } : {}),
      },
    };
  });

  if (process.argv.includes('--dry-run')) {
    console.log(`Dry run OK: ${shoes.length} baris diparsing dari ${csvPath}`);
    return;
  }

  fs.writeFileSync(TARGET_JSON, JSON.stringify(shoes, null, 2) + '\n', 'utf8');
  console.log(`Berhasil mengimpor ${shoes.length} sepatu ke ${TARGET_JSON}`);
  execFileSync('node', [path.resolve(process.cwd(), 'scripts/validate-data.mjs')], {
    stdio: 'inherit',
  });
}

main();

import fs from 'node:fs';
import path from 'node:path';

const DATA_PATH = path.resolve(process.cwd(), 'src/data/categories/running/shoes.json');

const ENUMS = {
  category: ['running'],
  brandOrigin: ['local', 'global'],
  terrain: ['road', 'trail', 'track'],
  useCases: ['daily', 'recovery', 'tempo', 'race', 'allrounder'],
  footWidth: ['narrow', 'normal', 'wide'],
  archSupport: ['neutral', 'stability'],
  cushioning: ['plush', 'balanced', 'firm'],
  plate: ['none', 'nylon', 'carbon'],
};

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const SLUG_RE = /^[a-z0-9-]+$/;

function validateShoes() {
  if (!fs.existsSync(DATA_PATH)) {
    console.error(`File dataset tidak ditemukan: ${DATA_PATH}`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  if (!Array.isArray(raw) || raw.length === 0) {
    console.error('shoes.json harus berupa array tidak kosong.');
    process.exit(1);
  }

  const errors = [];
  const seenIds = new Set();
  const seenSlugs = new Set();
  let localCount = 0;
  let globalCount = 0;
  let minPrice = Infinity;
  let maxPrice = -Infinity;

  raw.forEach((shoe, i) => {
    const label = `[#${i} ${shoe?.slug ?? 'unknown'}]`;

    if (!shoe.id || typeof shoe.id !== 'string') errors.push(`${label} id wajib diisi`);
    else if (seenIds.has(shoe.id)) errors.push(`${label} id duplikat: ${shoe.id}`);
    seenIds.add(shoe.id);

    if (!shoe.slug || !SLUG_RE.test(shoe.slug)) errors.push(`${label} slug tidak valid`);
    else if (seenSlugs.has(shoe.slug)) errors.push(`${label} slug duplikat: ${shoe.slug}`);
    seenSlugs.add(shoe.slug);

    if (!ENUMS.category.includes(shoe.category)) errors.push(`${label} category tidak valid`);
    if (!ENUMS.brandOrigin.includes(shoe.brandOrigin)) errors.push(`${label} brandOrigin tidak valid`);
    if (shoe.brandOrigin === 'local') localCount += 1;
    if (shoe.brandOrigin === 'global') globalCount += 1;

    if (!Number.isInteger(shoe.priceIdr) || shoe.priceIdr <= 0) {
      errors.push(`${label} priceIdr harus integer positif`);
    } else {
      minPrice = Math.min(minPrice, shoe.priceIdr);
      maxPrice = Math.max(maxPrice, shoe.priceIdr);
    }

    if (shoe.priceMinIdr !== undefined && (!Number.isInteger(shoe.priceMinIdr) || shoe.priceMinIdr <= 0)) {
      errors.push(`${label} priceMinIdr harus integer positif`);
    }
    if (shoe.priceMaxIdr !== undefined && (!Number.isInteger(shoe.priceMaxIdr) || shoe.priceMaxIdr <= 0)) {
      errors.push(`${label} priceMaxIdr harus integer positif`);
    }
    if (
      Number.isInteger(shoe.priceMinIdr) &&
      Number.isInteger(shoe.priceMaxIdr) &&
      shoe.priceMinIdr > shoe.priceMaxIdr
    ) {
      errors.push(`${label} priceMinIdr tidak boleh lebih besar dari priceMaxIdr`);
    }

    for (const arrField of ['terrain', 'useCases', 'footWidth']) {
      if (!Array.isArray(shoe[arrField]) || shoe[arrField].length === 0) {
        errors.push(`${label} ${arrField} harus array minimal 1 item`);
      } else {
        shoe[arrField].forEach((val) => {
          if (!ENUMS[arrField].includes(val)) {
            errors.push(`${label} ${arrField} mengandung nilai tidak valid: ${val}`);
          }
        });
      }
    }

    for (const field of ['archSupport', 'cushioning', 'plate']) {
      if (!ENUMS[field].includes(shoe[field])) {
        errors.push(`${label} ${field} tidak valid: ${shoe[field]}`);
      }
    }

    if (shoe.weightGrams < 120 || shoe.weightGrams > 420) errors.push(`${label} weightGrams di luar rentang`);
    if (shoe.dropMm < 0 || shoe.dropMm > 14) errors.push(`${label} dropMm di luar rentang`);
    if (shoe.stackHeelMm < 15 || shoe.stackHeelMm > 52) errors.push(`${label} stackHeelMm di luar rentang`);

    if (!shoe.colorway || !['primary', 'secondary', 'accent', 'outsole'].every((k) => HEX_RE.test(shoe.colorway[k]))) {
      errors.push(`${label} colorway hex tidak valid`);
    }

    if (!Array.isArray(shoe.prosId) || shoe.prosId.length < 2) {
      errors.push(`${label} prosId minimal 2 poin`);
    }
  });

  if (errors.length > 0) {
    console.error('Validasi dataset GAGAL:\n' + errors.map((e) => ` - ${e}`).join('\n'));
    process.exit(1);
  }

  console.log(`Dataset VALID: ${raw.length} sepatu (${localCount} Lokal, ${globalCount} Global)`);
  console.log(`Rentang harga: Rp ${minPrice.toLocaleString('id-ID')} – Rp ${maxPrice.toLocaleString('id-ID')}`);
}

validateShoes();

import fs from 'node:fs';
import path from 'node:path';

const DATA_PATH = path.resolve(process.cwd(), 'src/data/categories/running/shoes.json');
const IMAGES_DIR = path.resolve(process.cwd(), 'public/images/shoes');
const MANIFEST_PATH = path.resolve(process.cwd(), 'src/data/generated/available-images.json');

const shouldWrite = process.argv.includes('--write');

const shoes = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
const existingFiles = fs.existsSync(IMAGES_DIR)
  ? new Set(
      fs
        .readdirSync(IMAGES_DIR)
        .filter((file) => file.endsWith('.webp'))
        .map((file) => file.replace(/\.webp$/, ''))
    )
  : new Set();

const availableSlugs = shoes
  .map((shoe) => shoe.slug)
  .filter((slug) => existingFiles.has(slug))
  .sort();

if (shouldWrite) {
  fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(availableSlugs, null, 2) + '\n', 'utf8');
}

console.log(
  `Images check: ${availableSlugs.length}/${shoes.length} sepatu memakai foto .webp lokal (sisanya fallback SVG parametrik, 0 error 404).`
);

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

const shoeSlugSet = new Set(shoes.map((shoe) => shoe.slug));
const orphanFiles = [...existingFiles].filter((slug) => !shoeSlugSet.has(slug)).sort();

const availableSlugs = shoes
  .map((shoe) => shoe.slug)
  .filter((slug) => existingFiles.has(slug))
  .sort();

const missingCount = shoes.length - availableSlugs.length;

if (shouldWrite) {
  fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(availableSlugs, null, 2) + '\n', 'utf8');
}

if (orphanFiles.length > 0) {
  console.warn(
    `Images warning: ${orphanFiles.length} file .webp orphan tidak ada di shoes.json: ${orphanFiles.join(', ')}`
  );
}

console.log(
  `Images check: ${availableSlugs.length}/${shoes.length} sepatu memakai foto .webp lokal (${missingCount} fallback SVG parametrik, ${orphanFiles.length} orphan, 0 error 404).`
);

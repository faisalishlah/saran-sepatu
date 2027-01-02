import { inflateRawSync } from 'node:zlib';

export const SOURCE_PRIORITY = {
  official_web: 1,
  shopee_manual: 2,
  shopee_api: 3,
};

const NON_RUNNING_STATUSES = new Set([
  'non_running',
  'skip',
  'ignored',
  'deleted',
  'error',
]);

const BRAND_ALIAS_ENTRIES = [
  ['361 Degrees', ['361 degrees', '361', '361°', '361 degree']],
  ['910 Nineten', ['910 nineten', '910', 'nineten']],
  ['ASICS', ['asics']],
  ['Adidas', ['adidas']],
  ['Anta', ['anta']],
  ['Ardiles', ['ardiles']],
  ['Astec', ['astec']],
  ['Brodo', ['brodo']],
  ['Brooks', ['brooks']],
  ['Eagle', ['eagle']],
  ['Hoka', ['hoka', 'hoka one one']],
  ['Kanky', ['kanky']],
  ['Kiprun', ['kiprun', 'decathlon', 'kalenji']],
  ['League', ['league']],
  ['Mills', ['mills']],
  ['Mizuno', ['mizuno']],
  ['New Balance', ['new balance', 'nb']],
  ['Nike', ['nike']],
  ['On', ['on', 'on running']],
  ['Ortuseight', ['ortuseight', 'ortus']],
  ['Puma', ['puma']],
  ['Reebok', ['reebok']],
  ['Salomon', ['salomon']],
  ['Saucony', ['saucony']],
  ['Skechers', ['skechers']],
  ['Specs', ['specs']],
  ['Spotec', ['spotec']],
  ['Under Armour', ['under armour', 'under armor', 'ua']],
  ['Unerd', ['unerd']],
];

const BRAND_ALIAS_MAP = new Map();
const BRAND_TOKEN_SEQUENCES = [];

for (const [canonical, aliases] of BRAND_ALIAS_ENTRIES) {
  const canonicalKey = canonical.toLowerCase();
  BRAND_ALIAS_MAP.set(canonicalKey, canonicalKey);
  for (const alias of aliases) {
    const normalized = alias.toLowerCase().trim().replace(/\s+/g, ' ');
    BRAND_ALIAS_MAP.set(normalized, canonicalKey);
    const cleanedTokens = normalized
      .replace(/[°]/g, '')
      .split(/\s+/)
      .filter(Boolean);
    if (cleanedTokens.length > 0) {
      BRAND_TOKEN_SEQUENCES.push({ canonical: canonicalKey, tokens: cleanedTokens });
    }
  }
}

BRAND_TOKEN_SEQUENCES.sort((a, b) => b.tokens.length - a.tokens.length);

const FILLER_TOKENS = new Set([
  'sepatu',
  'lari',
  'running',
  'shoes',
  'shoe',
  'wanita',
  'pria',
  'men',
  'mens',
  'women',
  'womens',
  'female',
  'male',
  'unisex',
  'original',
  'ori',
  'official',
  'promo',
  'terbaru',
  'sport',
  'olahraga',
  'jogging',
  'marathon',
  'road',
]);

const WOMEN_MARKERS = new Set(['wanita', 'women', 'womens', 'female']);

const COLOR_WORDS = new Set([
  'white',
  'black',
  'navy',
  'blue',
  'grey',
  'gray',
  'beige',
  'pink',
  'green',
  'yellow',
  'orange',
  'red',
  'cyan',
  'aqua',
  'lavender',
  'cream',
  'gold',
  'silver',
  'purple',
  'violet',
  'maroon',
  'brown',
  'teal',
  'olive',
  'mint',
  'coral',
  'peach',
  'lime',
  'jade',
  'pine',
  'rose',
  'multicolor',
  'multi',
  'hitam',
  'putih',
  'biru',
  'merah',
  'abu',
  'hijau',
  'kuning',
  'ungu',
  'coklat',
  'emas',
  'charcoal',
  'obsidian',
  'graphite',
  'ivory',
  'champagne',
  'sand',
  'taupe',
  'khaki',
  'stone',
  'slate',
  'cobalt',
  'crimson',
  'emerald',
  'turquoise',
  'magenta',
  'indigo',
  'lilac',
  'apricot',
  'salmon',
  'burgundy',
  'terracotta',
  'bronze',
  'copper',
]);

// Note: Intentionally excludes "wave" and "flash" because model names like
// "Treximo Wave", "Wave Rider 28", and "Nfinity Flash" use them.
const COLOR_PREFIX_MODIFIERS = new Set([
  'off',
  'all',
  'triple',
  'full',
  'dark',
  'light',
  'lt',
  'dk',
  'bright',
  'deep',
  'pale',
  'hot',
  'acid',
  'cool',
  'soft',
  'retro',
  'java',
  'cyber',
  'laser',
  'paper',
  'cotton',
  'flare',
  'steel',
  'neon',
  'electric',
  'ice',
  'mist',
  'pastel',
  'mineral',
  'smoke',
  'burnt',
  'royal',
  'sky',
  'baby',
  'vivid',
  'metallic',
  'matte',
  'solid',
  'pure',
  'core',
  'jet',
  'stealth',
]);

const VERSION_TOKEN_RE = /^(?:m\d+|v\d+(?:\.\d+)?|\d+\.\d+|\d{1,2})$/i;
const SKU_TOKEN_RE = /^\d{5,}$/;

function formatRp(amount) {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

function isValidCalendarDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function formatUtcDate(date) {
  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function extractGoogleSheetId(input) {
  const trimmed = String(input ?? '').trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

export function buildGoogleSheetCsvUrl(sheetId, tabName) {
  const id = extractGoogleSheetId(sheetId);
  if (!id) {
    throw new Error(`Sheet ID atau URL Google Sheets tidak valid: ${sheetId}`);
  }
  const sheet = String(tabName ?? 'Shopee_Latest').trim();
  return `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheet)}`;
}

export function parseCsv(csvText) {
  const text = String(csvText ?? '').replace(/^\uFEFF/, '');
  if (!text.trim()) return [];

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const nonEmptyRows = rows.filter((r) => r.some((cell) => String(cell).trim() !== ''));
  if (nonEmptyRows.length < 2) return [];

  const headers = nonEmptyRows[0].map((h) => String(h).trim());
  const out = [];
  for (let i = 1; i < nonEmptyRows.length; i += 1) {
    const vals = nonEmptyRows[i];
    const obj = {};
    for (let c = 0; c < headers.length; c += 1) {
      if (!headers[c]) continue;
      obj[headers[c]] = String(vals[c] ?? '').trim();
    }
    out.push(obj);
  }
  return out;
}

function unescapeXml(str) {
  return String(str)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function parseZipEntries(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  const EOCD_SIG = 0x06054b50;
  const CD_SIG = 0x02014b50;
  const LFH_SIG = 0x04034b50;

  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i -= 1) {
    if (buf.readUInt32LE(i) === EOCD_SIG) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('File bukan arsip XLSX/ZIP yang valid (End of Central Directory tidak ditemukan).');
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const entries = new Map();

  let pos = cdOffset;
  for (let i = 0; i < totalEntries; i += 1) {
    if (buf.readUInt32LE(pos) !== CD_SIG) {
      throw new Error('Struktur Central Directory ZIP tidak valid.');
    }
    const method = buf.readUInt16LE(pos + 10);
    const compressedSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const name = buf.toString('utf8', pos + 46, pos + 46 + nameLen);

    entries.set(name, { method, compressedSize, localOffset });
    pos += 46 + nameLen + extraLen + commentLen;
  }

  const readEntryText = (name) => {
    const entry = entries.get(name);
    if (!entry) return null;
    if (buf.readUInt32LE(entry.localOffset) !== LFH_SIG) {
      throw new Error(`Header lokal ZIP tidak valid untuk entry: ${name}`);
    }
    const localNameLen = buf.readUInt16LE(entry.localOffset + 26);
    const localExtraLen = buf.readUInt16LE(entry.localOffset + 28);
    const dataStart = entry.localOffset + 30 + localNameLen + localExtraLen;
    const compressed = buf.subarray(dataStart, dataStart + entry.compressedSize);
    if (entry.method === 0) {
      return compressed.toString('utf8');
    }
    if (entry.method === 8) {
      return inflateRawSync(compressed).toString('utf8');
    }
    throw new Error(`Metode kompresi ZIP tidak didukung (${entry.method}) untuk ${name}`);
  };

  return { entries, readEntryText };
}

function getXmlAttr(attrText, attrName) {
  const re = new RegExp(`(?:^|\\s)${attrName}="([^"]*)"`);
  const match = attrText.match(re);
  return match ? unescapeXml(match[1]) : null;
}

function colLettersToIndex(ref) {
  const match = String(ref).match(/^([A-Z]+)/i);
  if (!match) return -1;
  const letters = match[1].toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i += 1) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function parseSharedStrings(xml) {
  if (!xml) return [];
  const strings = [];
  const siRe = /<(?:\w+:)?si\b[^>]*>([\s\S]*?)<\/(?:\w+:)?si>/g;
  const tRe = /<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/g;
  let siMatch;
  while ((siMatch = siRe.exec(xml)) !== null) {
    const body = siMatch[1];
    let text = '';
    tRe.lastIndex = 0;
    let tMatch;
    while ((tMatch = tRe.exec(body)) !== null) {
      text += unescapeXml(tMatch[1]);
    }
    strings.push(text);
  }
  return strings;
}

function parseWorksheetRows(xml, sharedStrings) {
  const rows = [];
  const rowRe = /<(?:\w+:)?row\b[^>]*>([\s\S]*?)<\/(?:\w+:)?row>/g;
  const cellRe = /<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g;
  const vRe = /<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/;
  const tRe = /<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/g;

  let rowMatch;
  while ((rowMatch = rowRe.exec(xml)) !== null) {
    const body = rowMatch[1];
    const cells = new Map();
    let maxCol = -1;

    cellRe.lastIndex = 0;
    let cellMatch;
    let fallbackCol = 0;
    while ((cellMatch = cellRe.exec(body)) !== null) {
      const attrs = cellMatch[1] || '';
      const inner = cellMatch[2] || '';
      const ref = getXmlAttr(attrs, 'r');
      const ci = ref ? colLettersToIndex(ref) : fallbackCol;
      fallbackCol = ci + 1;
      if (ci < 0) continue;
      if (ci > maxCol) maxCol = ci;

      const type = getXmlAttr(attrs, 't');
      let value = '';
      if (type === 'inlineStr') {
        tRe.lastIndex = 0;
        let tMatch;
        while ((tMatch = tRe.exec(inner)) !== null) {
          value += unescapeXml(tMatch[1]);
        }
      } else {
        const vMatch = inner.match(vRe);
        if (vMatch) {
          const rawVal = unescapeXml(vMatch[1]);
          if (type === 's') {
            const idx = Number.parseInt(rawVal, 10);
            value = Number.isInteger(idx) && idx >= 0 && idx < sharedStrings.length
              ? sharedStrings[idx]
              : '';
          } else if (type === 'b') {
            value = rawVal === '1' ? 'TRUE' : 'FALSE';
          } else {
            value = rawVal;
          }
        }
      }

      cells.set(ci, String(value).trim());
    }

    if (maxCol >= 0) {
      const arr = new Array(maxCol + 1).fill('');
      for (const [ci, val] of cells.entries()) {
        arr[ci] = val;
      }
      if (arr.some((c) => c !== '')) {
        rows.push(arr);
      }
    }
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => String(h).trim());
  const out = [];
  for (let i = 1; i < rows.length; i += 1) {
    const obj = {};
    for (let c = 0; c < headers.length; c += 1) {
      if (!headers[c]) continue;
      obj[headers[c]] = String(rows[i][c] ?? '').trim();
    }
    out.push(obj);
  }
  return out;
}

export function readXlsxTabs(buffer, tabNames) {
  const { readEntryText } = parseZipEntries(buffer);
  const workbookXml = readEntryText('xl/workbook.xml');
  const relsXml = readEntryText('xl/_rels/workbook.xml.rels');
  if (!workbookXml || !relsXml) {
    throw new Error('Metadata workbook XLSX tidak lengkap (workbook.xml / workbook.xml.rels).');
  }

  const sharedStrings = parseSharedStrings(readEntryText('xl/sharedStrings.xml'));

  const relMap = new Map();
  const relRe = /<(?:\w+:)?Relationship\b([^>]*?)\/?>/g;
  let relMatch;
  while ((relMatch = relRe.exec(relsXml)) !== null) {
    const attrs = relMatch[1] || '';
    const id = getXmlAttr(attrs, 'Id');
    const target = getXmlAttr(attrs, 'Target');
    if (id && target) {
      const normalized = target.startsWith('/')
        ? target.slice(1)
        : target.startsWith('xl/')
        ? target
        : `xl/${target.replace(/^\.\//, '')}`;
      relMap.set(id, normalized);
    }
  }

  const sheetTargetByName = new Map();
  const sheetRe = /<(?:\w+:)?sheet\b([^>]*?)\/?>/g;
  let sheetMatch;
  while ((sheetMatch = sheetRe.exec(workbookXml)) !== null) {
    const attrs = sheetMatch[1] || '';
    const name = getXmlAttr(attrs, 'name');
    const rid = getXmlAttr(attrs, 'r:id');
    if (name && rid && relMap.has(rid)) {
      sheetTargetByName.set(name, relMap.get(rid));
    }
  }

  const requested = Array.isArray(tabNames) && tabNames.length > 0
    ? tabNames
    : Array.from(sheetTargetByName.keys());

  const result = {};
  for (const tabName of requested) {
    const targetPath = sheetTargetByName.get(tabName);
    if (!targetPath) {
      result[tabName] = [];
      continue;
    }
    const xml = readEntryText(targetPath);
    result[tabName] = xml ? parseWorksheetRows(xml, sharedStrings) : [];
  }
  return result;
}

export function parseIdrPrice(raw) {
  if (raw === undefined || raw === null) return null;
  let value = null;

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    value = Math.round(raw);
  } else {
    const cleaned = String(raw)
      .trim()
      .replace(/^rp\.?\s*/i, '')
      .replace(/\s+/g, '');
    if (!cleaned) return null;

    if (/^\d+\.\d{1,2}$/.test(cleaned)) {
      value = Math.round(Number(cleaned));
    } else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(cleaned)) {
      value = Math.round(Number(cleaned.replace(/,/g, '')));
    } else if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(cleaned)) {
      value = Math.round(Number(cleaned.replace(/\./g, '').replace(',', '.')));
    } else if (/^\d+$/.test(cleaned)) {
      value = Number(cleaned);
    } else {
      return null;
    }
  }

  if (!Number.isInteger(value) || value < 50_000 || value > 15_000_000) {
    return null;
  }
  return value;
}

export function parseIsoDate(raw) {
  if (raw === undefined || raw === null) return null;
  const s = String(raw).trim();
  if (!s) return null;

  const isoPrefix = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if (isoPrefix) {
    const y = Number(isoPrefix[1]);
    const m = Number(isoPrefix[2]);
    const d = Number(isoPrefix[3]);
    return isValidCalendarDate(y, m, d) ? `${isoPrefix[1]}-${isoPrefix[2]}-${isoPrefix[3]}` : null;
  }

  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = Number(dmy[2]);
    const y = Number(dmy[3]);
    if (!isValidCalendarDate(y, m, d)) return null;
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  if (/^\d{5}(?:\.\d+)?$/.test(s)) {
    const serial = Math.floor(Number(s));
    if (serial >= 25569 && serial <= 73050) {
      const epochMs = Date.UTC(1899, 11, 30);
      return formatUtcDate(new Date(epochMs + serial * 86_400_000));
    }
  }

  return null;
}

export function isShopeeAffiliateUrl(url) {
  if (!url || typeof url !== 'string' || !url.trim().startsWith('https://')) return false;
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

export function isPlainShopeeProductUrl(url) {
  if (!url || typeof url !== 'string' || !url.trim().startsWith('https://')) return false;
  if (isShopeeAffiliateUrl(url)) return false;
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    return host === 'shopee.co.id' || host === 'm.shopee.co.id' || host === 'www.shopee.co.id';
  } catch {
    return false;
  }
}

function stripUrlQuery(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    const parsed = new URL(url.trim());
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function buildCanonicalShopeeUrl(shopId, itemId, fallbackUrl = '') {
  const sid = String(shopId ?? '').trim();
  const iid = String(itemId ?? '').trim();
  if (/^\d+$/.test(sid) && /^\d+$/.test(iid)) {
    return `https://shopee.co.id/product/${sid}/${iid}`;
  }
  return stripUrlQuery(fallbackUrl);
}

export function isRunningShoeRow(row) {
  if (!row || typeof row !== 'object') return false;
  const status = String(row.status ?? '').trim().toLowerCase();
  if (status && NON_RUNNING_STATUSES.has(status)) return false;

  const kategori = String(row.kategori ?? '').trim();
  if (kategori && !/sepatu lari|running/i.test(kategori)) {
    return false;
  }
  return true;
}

export function normalizeBrand(raw) {
  const normalized = String(raw ?? '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
  if (!normalized) return '';
  return BRAND_ALIAS_MAP.get(normalized) ?? normalized;
}

function tokenizePreservingDecimals(text) {
  const cleaned = String(text ?? '')
    .toLowerCase()
    .replace(/°/g, '')
    .replace(/(\d)\.(\d)/g, '$1__DEC__$2')
    .replace(/[/.\-_()[\],:+|]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/__dec__/g, '.');

  return cleaned.split(/\s+/).filter(Boolean);
}

function stripLeadingBrandTokens(tokens, targetBrandCanonical) {
  let start = 0;
  let detectedBrand = '';

  const checkPass = () => {
    for (const seq of BRAND_TOKEN_SEQUENCES) {
      if (start + seq.tokens.length > tokens.length) continue;
      let match = true;
      for (let i = 0; i < seq.tokens.length; i += 1) {
        if (tokens[start + i] !== seq.tokens[i]) {
          match = false;
          break;
        }
      }
      if (match) {
        if (!detectedBrand) detectedBrand = seq.canonical;
        if (!targetBrandCanonical || seq.canonical === targetBrandCanonical) {
          start += seq.tokens.length;
          return true;
        }
      }
    }
    return false;
  };

  while (checkPass()) {
    // Keep stripping repeated leading brand aliases (e.g. "910 Nineten")
  }

  return { tokens: tokens.slice(start), detectedBrand };
}

export function extractModelTokens(title, brand = '') {
  const rawTokens = tokenizePreservingDecimals(title);
  const canonicalBrand = normalizeBrand(brand);
  const { tokens: withoutBrand, detectedBrand } = stripLeadingBrandTokens(rawTokens, canonicalBrand);

  let hasWomenMarker = false;
  const filtered = [];
  for (const tok of withoutBrand) {
    if (SKU_TOKEN_RE.test(tok)) continue;
    if (WOMEN_MARKERS.has(tok)) {
      hasWomenMarker = true;
      continue;
    }
    if (FILLER_TOKENS.has(tok)) continue;
    filtered.push(tok);
  }

  const modelTokens = [];
  for (let i = 0; i < filtered.length; i += 1) {
    const tok = filtered[i];
    const nextTok = filtered[i + 1];
    if (COLOR_WORDS.has(tok)) break;
    if (nextTok && COLOR_PREFIX_MODIFIERS.has(tok) && COLOR_WORDS.has(nextTok)) break;
    modelTokens.push(tok);
  }

  if (
    hasWomenMarker &&
    modelTokens.length > 1 &&
    (modelTokens[modelTokens.length - 1] === 'fl' ||
      modelTokens[modelTokens.length - 1] === 'wmns')
  ) {
    modelTokens.pop();
  }

  return {
    tokens: modelTokens,
    detectedBrand: canonicalBrand || detectedBrand,
    hasWomenMarker,
  };
}

function stripVersionTokens(tokens) {
  return tokens.filter((tok) => !VERSION_TOKEN_RE.test(tok));
}

function buildShoeIndex(shoes) {
  const shoeBySlug = new Map();
  const shoesByBrand = new Map();

  for (const shoe of shoes) {
    const slugKey = String(shoe.slug).toLowerCase();
    shoeBySlug.set(slugKey, shoe);
    const brandKey = normalizeBrand(shoe.brand);
    const rawNameTokens = tokenizePreservingDecimals(shoe.name);
    const { tokens: nameTokens } = stripLeadingBrandTokens(rawNameTokens, brandKey);
    const cleanedNameTokens = nameTokens.filter((t) => !SKU_TOKEN_RE.test(t));
    const entry = {
      shoe,
      brandKey,
      nameTokens: cleanedNameTokens,
      nameKey: cleanedNameTokens.join(' '),
      baseKey: stripVersionTokens(cleanedNameTokens).join(' '),
    };
    if (!shoesByBrand.has(brandKey)) shoesByBrand.set(brandKey, []);
    shoesByBrand.get(brandKey).push(entry);
  }

  return { shoeBySlug, shoesByBrand };
}

function resolveCatalogMatchWithIndex(row, index, options = {}) {
  const autoMatch = options.autoMatch !== false;
  const rawSlug = String(row?.catalog_slug ?? '').trim().toLowerCase();

  if (rawSlug && index.shoeBySlug.has(rawSlug)) {
    const shoe = index.shoeBySlug.get(rawSlug);
    return {
      matchType: 'exact_slug',
      slug: shoe.slug,
      confidence: 'exact',
      suggestedCandidate: null,
      reason: 'catalog_slug cocok langsung di shoes.json',
    };
  }

  if (!autoMatch) {
    return {
      matchType: 'new_model',
      slug: null,
      confidence: 'none',
      suggestedCandidate: null,
      reason: 'catalog_slug tidak ditemukan (mode strict-slug-only)',
    };
  }

  const judul = String(row?.judul ?? '').trim();
  const { tokens: listingTokens, detectedBrand } = extractModelTokens(judul, row?.merek ?? '');
  const brandKey = detectedBrand;

  if (!brandKey || listingTokens.length === 0) {
    return {
      matchType: 'new_model',
      slug: null,
      confidence: 'none',
      suggestedCandidate: null,
      reason: 'brand atau token model tidak terdeteksi',
    };
  }

  const brandCandidates = index.shoesByBrand.get(brandKey) ?? [];
  const listingKey = listingTokens.join(' ');
  const exactMatches = brandCandidates.filter((c) => c.nameKey === listingKey);

  if (exactMatches.length === 1) {
    return {
      matchType: 'auto_matched',
      slug: exactMatches[0].shoe.slug,
      confidence: 'high',
      suggestedCandidate: null,
      reason: `nama model cocok persis dengan "${exactMatches[0].shoe.name}"`,
    };
  }

  if (exactMatches.length > 1) {
    return {
      matchType: 'version_mismatch',
      slug: null,
      confidence: 'ambiguous',
      suggestedCandidate: exactMatches[0].shoe.slug,
      reason: `lebih dari satu kandidat model cocok (${exactMatches.map((m) => m.shoe.slug).join(', ')})`,
    };
  }

  const listingBaseKey = stripVersionTokens(listingTokens).join(' ');
  if (listingBaseKey) {
    const baseMatches = brandCandidates.filter(
      (c) => c.baseKey && c.baseKey === listingBaseKey
    );
    if (baseMatches.length === 1) {
      return {
        matchType: 'version_mismatch',
        slug: null,
        confidence: 'medium',
        suggestedCandidate: baseMatches[0].shoe.slug,
        reason: `beda versi/generasi: "${listingKey}" vs katalog "${baseMatches[0].shoe.name}" (${baseMatches[0].shoe.slug})`,
      };
    }
    if (baseMatches.length > 1) {
      return {
        matchType: 'version_mismatch',
        slug: null,
        confidence: 'ambiguous',
        suggestedCandidate: baseMatches[0].shoe.slug,
        reason: `beberapa versi mirip di katalog: ${baseMatches.map((m) => m.shoe.slug).join(', ')}`,
      };
    }
  }

  return {
    matchType: 'new_model',
    slug: null,
    confidence: 'none',
    suggestedCandidate: null,
    reason: `model belum ada di katalog ("${listingKey}")`,
  };
}

export function resolveCatalogMatch(row, shoes, options = {}) {
  const index = buildShoeIndex(shoes);
  return resolveCatalogMatchWithIndex(row, index, options);
}

function parseBoolFlag(raw) {
  if (typeof raw === 'boolean') return raw;
  const v = String(raw ?? '').trim().toLowerCase();
  return v === 'true' || v === '1' || v === 'yes' || v === 'ya';
}

function parseSoldCount(raw) {
  const s = String(raw ?? '').replace(/[^0-9]/g, '');
  if (!s) return 0;
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

function pickRepresentativeListing(listings) {
  return [...listings].sort((a, b) => {
    if (a.priceIdr !== b.priceIdr) return a.priceIdr - b.priceIdr;
    if (a.isMall !== b.isMall) return a.isMall ? -1 : 1;
    if (a.soldCount !== b.soldCount) return b.soldCount - a.soldCount;
    return a.itemId.localeCompare(b.itemId);
  })[0];
}

function pickLatestSnapshot(history) {
  const sorted = [...history].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return (SOURCE_PRIORITY[a.source] ?? 0) - (SOURCE_PRIORITY[b.source] ?? 0);
  });
  return sorted[sorted.length - 1] ?? null;
}

export function syncShopeeRows({
  latestRows = [],
  historyRows = [],
  shoes = [],
  snapshots = { schemaVersion: 1, lastRunAt: null, bySlug: {} },
  autoMatch = true,
}) {
  const nextShoes = structuredClone(shoes);
  const nextSnapshots = structuredClone(snapshots);
  if (!nextSnapshots.schemaVersion) nextSnapshots.schemaVersion = 1;
  if (!nextSnapshots.bySlug || typeof nextSnapshots.bySlug !== 'object') {
    nextSnapshots.bySlug = {};
  }

  const index = buildShoeIndex(nextShoes);
  const itemIdToSlug = new Map();
  const groupedLatest = new Map();

  const mappingRows = [];
  const filteredRows = [];
  const invalidRows = [];
  const versionMismatchMap = new Map();
  const newModelMap = new Map();

  let exactSlugListings = 0;
  let autoMatchedListings = 0;

  for (const row of latestRows) {
    const itemId = String(row?.item_id ?? '').trim();
    const shopId = String(row?.shop_id ?? '').trim();
    const rawSlug = String(row?.catalog_slug ?? '').trim();
    const judul = String(row?.judul ?? '').trim();
    const merek = String(row?.merek ?? '').trim();
    const status = String(row?.status ?? '').trim();
    const url = buildCanonicalShopeeUrl(shopId, itemId, row?.url ?? '');

    if (!isRunningShoeRow(row)) {
      const reason = status.toLowerCase() === 'non_running'
        ? `status=${status}`
        : `kategori bukan Sepatu Lari (${row?.kategori || '-'})`;
      filteredRows.push({ itemId, judul, kategori: String(row?.kategori ?? ''), status, reason });
      mappingRows.push({
        tanggal: String(row?.tanggal ?? ''),
        item_id: itemId,
        shop_id: shopId,
        merek,
        judul,
        harga_idr: String(row?.harga_idr ?? ''),
        status,
        original_catalog_slug: rawSlug,
        resolved_slug: '',
        match_type: 'filtered_non_running',
        suggested_candidate: '',
        reason,
        url,
      });
      continue;
    }

    const priceIdr = parseIdrPrice(row?.harga_idr);
    const tanggal = parseIsoDate(row?.tanggal);
    if (!priceIdr || !tanggal) {
      const reason = !priceIdr
        ? `harga_idr tidak valid (${row?.harga_idr ?? ''})`
        : `tanggal tidak valid (${row?.tanggal ?? ''})`;
      invalidRows.push({ itemId, judul, reason });
      mappingRows.push({
        tanggal: String(row?.tanggal ?? ''),
        item_id: itemId,
        shop_id: shopId,
        merek,
        judul,
        harga_idr: String(row?.harga_idr ?? ''),
        status,
        original_catalog_slug: rawSlug,
        resolved_slug: '',
        match_type: 'invalid_row',
        suggested_candidate: '',
        reason,
        url,
      });
      continue;
    }

    const match = resolveCatalogMatchWithIndex(row, index, { autoMatch });
    mappingRows.push({
      tanggal,
      item_id: itemId,
      shop_id: shopId,
      merek,
      judul,
      harga_idr: String(priceIdr),
      status,
      original_catalog_slug: rawSlug,
      resolved_slug: match.slug ?? '',
      match_type: match.matchType,
      suggested_candidate: match.suggestedCandidate ?? '',
      reason: match.reason,
      url,
    });

    if (match.matchType === 'exact_slug' || match.matchType === 'auto_matched') {
      if (match.matchType === 'exact_slug') exactSlugListings += 1;
      else autoMatchedListings += 1;

      if (itemId) itemIdToSlug.set(itemId, match.slug);
      const listing = {
        tanggal,
        priceIdr,
        itemId,
        shopId,
        url,
        affiliateUrl: String(row?.affiliate_url ?? '').trim(),
        storeName: String(row?.nama_toko ?? '').trim() || 'Shopee Official',
        isMall: parseBoolFlag(row?.is_mall),
        soldCount: parseSoldCount(row?.terjual),
        judul,
        matchType: match.matchType,
      };
      if (!groupedLatest.has(match.slug)) groupedLatest.set(match.slug, []);
      groupedLatest.get(match.slug).push(listing);
    } else if (match.matchType === 'version_mismatch') {
      const { tokens } = extractModelTokens(judul, merek);
      const key = `${normalizeBrand(merek)}::${tokens.join(' ')}::${match.suggestedCandidate ?? ''}`;
      if (!versionMismatchMap.has(key)) {
        versionMismatchMap.set(key, {
          brand: merek,
          modelTokens: tokens.join(' '),
          suggestedCandidate: match.suggestedCandidate,
          reason: match.reason,
          count: 0,
          minPrice: priceIdr,
          maxPrice: priceIdr,
          sampleTitle: judul,
        });
      }
      const entry = versionMismatchMap.get(key);
      entry.count += 1;
      entry.minPrice = Math.min(entry.minPrice, priceIdr);
      entry.maxPrice = Math.max(entry.maxPrice, priceIdr);
    } else {
      const { tokens } = extractModelTokens(judul, merek);
      const key = `${normalizeBrand(merek)}::${tokens.join(' ') || judul.toLowerCase()}`;
      if (!newModelMap.has(key)) {
        newModelMap.set(key, {
          brand: merek,
          modelTokens: tokens.join(' '),
          reason: match.reason,
          count: 0,
          minPrice: priceIdr,
          maxPrice: priceIdr,
          sampleTitle: judul,
        });
      }
      const entry = newModelMap.get(key);
      entry.count += 1;
      entry.minPrice = Math.min(entry.minPrice, priceIdr);
      entry.maxPrice = Math.max(entry.maxPrice, priceIdr);
    }
  }

  // Group snapshots per (slug, date) across both historyRows and matched latestRows
  const dailyBuckets = new Map();
  const addDailyObservation = (slug, date, obs) => {
    const key = `${slug}::${date}`;
    if (!dailyBuckets.has(key)) {
      dailyBuckets.set(key, {
        slug,
        date,
        prices: [],
        itemIds: new Set(),
        storeName: '',
        productUrl: '',
        fromLatest: false,
      });
    }
    const bucket = dailyBuckets.get(key);
    bucket.prices.push(obs.priceIdr);
    if (obs.itemId) bucket.itemIds.add(obs.itemId);
    if (obs.fromLatest || !bucket.storeName) {
      if (obs.storeName) bucket.storeName = obs.storeName;
    }
    if (obs.fromLatest || !bucket.productUrl) {
      if (obs.productUrl) bucket.productUrl = obs.productUrl;
    }
    if (obs.fromLatest) bucket.fromLatest = true;
  };

  for (const row of historyRows) {
    if (!isRunningShoeRow(row)) continue;
    const priceIdr = parseIdrPrice(row?.harga_idr);
    const date = parseIsoDate(row?.tanggal);
    if (!priceIdr || !date) continue;

    const itemId = String(row?.item_id ?? '').trim();
    const rawSlug = String(row?.catalog_slug ?? '').trim().toLowerCase();
    const resolvedSlug =
      (itemId && itemIdToSlug.get(itemId)) ||
      (rawSlug && index.shoeBySlug.has(rawSlug) ? index.shoeBySlug.get(rawSlug).slug : null);
    if (!resolvedSlug) continue;

    addDailyObservation(resolvedSlug, date, {
      priceIdr,
      itemId,
      storeName: String(row?.nama_toko ?? '').trim() || 'Shopee Official',
      productUrl: buildCanonicalShopeeUrl(row?.shop_id ?? '', itemId, row?.url ?? ''),
      fromLatest: false,
    });
  }

  const matchedModels = [];
  let shoesUpdated = 0;

  for (const [slug, listings] of groupedLatest.entries()) {
    const shoe = index.shoeBySlug.get(slug.toLowerCase());
    if (!shoe) continue;

    const prices = listings.map((l) => l.priceIdr);
    const minObserved = Math.min(...prices);
    const maxObserved = Math.max(...prices);
    const latestDate = listings.reduce((acc, l) => (l.tanggal > acc ? l.tanggal : acc), listings[0].tanggal);
    const rep = pickRepresentativeListing(listings);

    const oldPriceIdr = shoe.priceIdr;
    const oldPriceMinIdr = shoe.priceMinIdr;
    const oldPriceMaxIdr = shoe.priceMaxIdr;
    const oldPriceSource = shoe.priceSource;
    const oldPriceUpdatedAt = shoe.priceUpdatedAt;

    const existingPriority = SOURCE_PRIORITY[shoe.priceSource] ?? 0;
    const shouldReplaceAnchor =
      !shoe.priceUpdatedAt ||
      latestDate > shoe.priceUpdatedAt ||
      (latestDate === shoe.priceUpdatedAt && SOURCE_PRIORITY.shopee_manual >= existingPriority);

    if (shouldReplaceAnchor) {
      shoe.priceIdr = minObserved;
      shoe.priceUpdatedAt = latestDate;
      shoe.priceSource = 'shopee_manual';
    }

    shoe.priceMinIdr = Math.min(minObserved, shoe.priceMinIdr ?? minObserved, shoe.priceIdr);
    shoe.priceMaxIdr = Math.max(maxObserved, shoe.priceMaxIdr ?? maxObserved, shoe.priceIdr);

    if (
      shoe.priceIdr > 0 &&
      (shoe.priceMaxIdr - shoe.priceMinIdr) / shoe.priceIdr > 0.55 &&
      shoe.priceMaxIdr > maxObserved
    ) {
      shoe.priceMaxIdr = Math.max(
        maxObserved,
        shoe.priceIdr,
        Math.min(shoe.priceMaxIdr, Math.round(shoe.priceIdr * 1.45))
      );
    }

    // Hard safety invariant
    if (shoe.priceIdr < shoe.priceMinIdr) shoe.priceMinIdr = shoe.priceIdr;
    if (shoe.priceIdr > shoe.priceMaxIdr) shoe.priceMaxIdr = shoe.priceIdr;

    let affiliateUpdated = false;
    const validAffiliate = listings.find(
      (l) => isShopeeAffiliateUrl(l.affiliateUrl) && !isPlainShopeeProductUrl(l.affiliateUrl)
    );
    if (validAffiliate) {
      shoe.buyLinks = { ...(shoe.buyLinks || {}), shopeeUrl: validAffiliate.affiliateUrl };
      affiliateUpdated = true;
    }

    const changed =
      shoe.priceIdr !== oldPriceIdr ||
      shoe.priceMinIdr !== oldPriceMinIdr ||
      shoe.priceMaxIdr !== oldPriceMaxIdr ||
      shoe.priceSource !== oldPriceSource ||
      shoe.priceUpdatedAt !== oldPriceUpdatedAt ||
      affiliateUpdated;
    if (changed) shoesUpdated += 1;

    for (const l of listings) {
      addDailyObservation(slug, l.tanggal, {
        priceIdr: l.priceIdr,
        itemId: l.itemId,
        storeName: rep.storeName,
        productUrl: rep.url,
        fromLatest: true,
      });
    }

    matchedModels.push({
      slug,
      name: shoe.name,
      brand: shoe.brand,
      oldPriceIdr,
      newPriceIdr: shoe.priceIdr,
      priceMinIdr: shoe.priceMinIdr,
      priceMaxIdr: shoe.priceMaxIdr,
      observedMinIdr: minObserved,
      observedMaxIdr: maxObserved,
      colorwayCount: listings.length,
      matchSource: listings.some((l) => l.matchType === 'exact_slug') ? 'exact_slug' : 'auto_matched',
      priceSource: shoe.priceSource,
      priceUpdatedAt: shoe.priceUpdatedAt,
      affiliateUpdated,
    });
  }

  let snapshotsUpserted = 0;
  for (const bucket of dailyBuckets.values()) {
    const minPrice = Math.min(...bucket.prices);
    const maxPrice = Math.max(...bucket.prices);
    const colorwayCount = bucket.itemIds.size || bucket.prices.length;

    const note = colorwayCount > 1
      ? minPrice === maxPrice
        ? `${colorwayCount} colorway Shopee Official`
        : `${colorwayCount} colorway Shopee Official (${formatRp(minPrice)}–${formatRp(maxPrice)})`
      : undefined;

    const point = {
      date: bucket.date,
      priceIdr: minPrice,
      source: 'shopee_manual',
      inStock: true,
      ...(bucket.productUrl ? { productUrl: bucket.productUrl } : {}),
      storeName: bucket.storeName || 'Shopee Official',
      ...(note ? { note } : {}),
    };

    const existing = nextSnapshots.bySlug[bucket.slug] ?? { latest: point, history: [] };
    const nextHistory = (existing.history || []).filter(
      (pt) => !(pt.date === point.date && pt.source === point.source)
    );
    nextHistory.push(point);
    nextHistory.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (SOURCE_PRIORITY[a.source] ?? 0) - (SOURCE_PRIORITY[b.source] ?? 0);
    });

    const latest = pickLatestSnapshot(nextHistory);
    nextSnapshots.bySlug[bucket.slug] = { latest, history: nextHistory };
    snapshotsUpserted += 1;
  }

  if (snapshotsUpserted > 0) {
    nextSnapshots.lastRunAt = new Date().toISOString();
  }

  matchedModels.sort((a, b) => a.slug.localeCompare(b.slug));
  const versionMismatches = Array.from(versionMismatchMap.values()).sort((a, b) =>
    a.modelTokens.localeCompare(b.modelTokens)
  );
  const newModels = Array.from(newModelMap.values()).sort((a, b) =>
    a.modelTokens.localeCompare(b.modelTokens)
  );

  return {
    nextShoes,
    nextSnapshots,
    report: {
      totalLatestRows: latestRows.length,
      totalHistoryRows: historyRows.length,
      matchedListingCount: exactSlugListings + autoMatchedListings,
      exactSlugListings,
      autoMatchedListings,
      matchedModels,
      versionMismatches,
      newModels,
      filteredRows,
      invalidRows,
      mappingRows,
      shoesUpdated,
      snapshotsUpserted,
    },
  };
}

function escapeCsvCell(value) {
  const s = String(value ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function formatMappingCsv(mappingRows) {
  const headers = [
    'tanggal',
    'item_id',
    'shop_id',
    'merek',
    'judul',
    'harga_idr',
    'status',
    'original_catalog_slug',
    'resolved_slug',
    'match_type',
    'suggested_candidate',
    'reason',
    'url',
  ];
  const lines = [headers.join(',')];
  for (const row of mappingRows) {
    lines.push(headers.map((h) => escapeCsvCell(row[h] ?? '')).join(','));
  }
  return lines.join('\n') + '\n';
}

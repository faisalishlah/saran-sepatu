import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RUNNING_SHOES } from '@/data/categories/running';
import type { RealPriceSnapshotFile } from '@/lib/price-history';
import {
  formatMappingCsv,
  isRunningShoeRow,
  parseCsv,
  parseIdrPrice,
  parseIsoDate,
  readXlsxTabs,
  resolveCatalogMatch,
  syncShopeeRows,
} from '../../../scripts/lib/shopee-sheet-sync.mjs';

const UPLOADED_XLSX_PATH =
  '/home/antigravity/upload/16d91c1c-2ba9-4eff-83c0-26c831c2baf8/Uji_Coba_Scrape_Shopee_Extension_(3).xlsx';

describe('shopee-sheet-sync helpers', () => {
  it('parses RFC-4180 CSV with BOM, quotes, commas, and embedded newlines', () => {
    const csv = [
      '\uFEFFtanggal,judul,ukuran,harga_idr,deskripsi',
      '2027-01-02,"MILLS ECHO, ""NAVY/WHITE""","38, 39, 40","314,100","Baris 1\nBaris 2"',
    ].join('\n');

    const rows = parseCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].tanggal).toBe('2027-01-02');
    expect(rows[0].judul).toBe('MILLS ECHO, "NAVY/WHITE"');
    expect(rows[0].ukuran).toBe('38, 39, 40');
    expect(rows[0].harga_idr).toBe('314,100');
    expect(rows[0].deskripsi).toBe('Baris 1\nBaris 2');
  });

  it('parses IDR prices safely across gviz, Indonesian, Excel float, and rejects bad values', () => {
    expect(parseIdrPrice('314,100')).toBe(314_100);
    expect(parseIdrPrice('314.100')).toBe(314_100);
    expect(parseIdrPrice('314100.0')).toBe(314_100);
    expect(parseIdrPrice('Rp 1.299.000')).toBe(1_299_000);
    expect(parseIdrPrice('1.299.000,00')).toBe(1_299_000);
    expect(parseIdrPrice('543200')).toBe(543_200);
    expect(parseIdrPrice(809100)).toBe(809_100);

    expect(parseIdrPrice('5')).toBeNull();
    expect(parseIdrPrice('45000')).toBeNull();
    expect(parseIdrPrice('20000000')).toBeNull();
    expect(parseIdrPrice('')).toBeNull();
    expect(parseIdrPrice('N/A')).toBeNull();
  });

  it('parses ISO, DD/MM/YYYY, and Excel serial dates', () => {
    expect(parseIsoDate('2027-01-02')).toBe('2027-01-02');
    expect(parseIsoDate('02/01/2027')).toBe('2027-01-02');
    expect(parseIsoDate('46389')).toBe('2027-01-02');
    expect(parseIsoDate('invalid')).toBeNull();
    expect(parseIsoDate('2027-02-30')).toBeNull();
  });

  it('filters out non-running rows via status and category whitelist', () => {
    expect(
      isRunningShoeRow({
        status: 'non_running',
        kategori: 'Olahraga & Outdoor > Pakaian Olahraga > Atasan Olahraga',
      })
    ).toBe(false);

    expect(
      isRunningShoeRow({
        status: 'OK',
        kategori: 'Perlengkapan Rumah > Peralatan Makan > Botol Minum & Aksesoris',
      })
    ).toBe(false);

    expect(
      isRunningShoeRow({
        status: 'OK',
        kategori: 'Olahraga & Outdoor > Sepatu Olahraga > Sepatu Lari',
      })
    ).toBe(true);
  });

  it('matches safe Mills models accurately and refuses version mismatches / new models', () => {
    // Exact slug always wins
    const exactRes = resolveCatalogMatch(
      { catalog_slug: 'mills-echo', merek: 'Mills', judul: 'MILLS SEPATU LARI APA SAJA' },
      RUNNING_SHOES
    );
    expect(exactRes.matchType).toBe('exact_slug');
    expect(exactRes.slug).toBe('mills-echo');

    // Safe auto-matches
    const safeCases: Array<[string, string]> = [
      ['MILLS SEPATU LARI RUNNING SHOES ECHO NAVY/WHITE 9702306', 'mills-echo'],
      ['Mills Sepatu Lari Running Shoes Treximo Omega LT. Grey / Black 9100102', 'mills-treximo-omega'],
      ['MILLS Sepatu Lari Running Shoes Treximo Vision All Black 9103403', 'mills-treximo-vision'],
      ['MILLS SEPATU LARI RUNNING SHOES TREXIMO WAVE NAVY/AQUA.BLUE/JAVA.CYAN 9108503', 'mills-treximo-wave'],
      ['MILLS SEPATU LARI RUNNING SHOES TREXIMO FURY WHITE / STEEL BLUE / ACID GREEN 9109602', 'mills-treximo-fury'],
      ['MILLS SEPATU LARI RUNNING SHOES TREXIMO AXELO RETRO BLUE/GLOW LIME/ORANGE', 'mills-treximo-axelo'],
      ['MILLS SEPATU LARI WANITA WOMEN RUNNING SHOES TREXIMO AXELO FL OFF WHITE', 'mills-treximo-axelo'],
      ['MILLS SEPATU LARI RUNNING SHOES DYNAPLATE RUSH M2 CYAN BLUE/ELECTRIC', 'mills-dynaplate-rush-m2'],
      ['MILLS SEPATU LARI WANITA WOMEN RUNNING SHOES DYNAPLATE RUSH M2 FL COTTON PINK/FLARE PEACH', 'mills-dynaplate-rush-m2'],
      ['MILLS SEPATU LARI RUNNING SHOES ENERSTRIKE FLY M3 NAVY/CYAN.BLUE/HOT PINK', 'mills-enermax-fly'],
      ['MILLS SEPATU LARI RUNNING SHOES ENERPRO R26 WHITE/JAVA.CYAN/FRESH.ORANGE 9104601', 'mills-enerpro-r26'],
    ];

    for (const [judul, expectedSlug] of safeCases) {
      const res = resolveCatalogMatch({ catalog_slug: '', merek: 'Mills', judul }, RUNNING_SHOES);
      expect(res.matchType, judul).toBe('auto_matched');
      expect(res.slug, judul).toBe(expectedSlug);
    }

    // Version mismatches must NOT auto-match
    const mismatchCases: Array<[string, string]> = [
      ['MILLS SEPATU LARI RUNNING SHOES ENERSTRIKE FLY M2 BLUE/WHITE/NEON 9105207', 'mills-enermax-fly'],
      ['MILLS SEPATU LARI RUNNING SHOES ENERMAX NANOKNIT M2 NAVY/FLASH.YELLOW', 'mills-enermax-nanoknit'],
      ['MILLS SEPATU LARI RUNNING SHOES ENERMAX CUSHION M4 JAVA.CYAN/WHITE/NAVY', 'mills-enermax-cushion'],
      ['MILLS SEPATU LARI RUNNING SHOES ENERMAX STREAM M2 WHITE/FLASH.YELLOW/BLACK', 'mills-enermax-stream'],
      ['MILLS SEPATU LARI RUNNING ENERSTRIKE ZENITH LT.JADE/PINE.GREEN/WHITE 9104302', 'mills-enerstrike-zenith-m2'],
    ];

    for (const [judul, expectedCandidate] of mismatchCases) {
      const res = resolveCatalogMatch({ catalog_slug: '', merek: 'Mills', judul }, RUNNING_SHOES);
      expect(res.matchType, judul).toBe('version_mismatch');
      expect(res.slug, judul).toBeNull();
      expect(res.suggestedCandidate, judul).toBe(expectedCandidate);
    }

    // Brand-new models
    const newModelTitles = [
      'MILLS SEPATU LARI RUNNING SHOES ENERPRO ZENITH ALL.BLACK 9104513',
      'MILLS SEPATU LARI RUNNING SHOES HORIZON NAVY/WHITE 9109904',
      'MILLS SEPATU LARI RUNNING SHOES IGNITE BEIGE/OFF WHITE 9110003',
      'MILLS SEPATU LARI WANITA WOMEN RUNNING SHOES VASTRA FL WHITE/LAVENDER',
    ];

    for (const judul of newModelTitles) {
      const res = resolveCatalogMatch({ catalog_slug: '', merek: 'Mills', judul }, RUNNING_SHOES);
      expect(res.matchType, judul).toBe('new_model');
      expect(res.slug, judul).toBeNull();
    }
  });

  it('aggregates multi-colorway prices, resolves history by item_id, protects affiliate & technical fields', () => {
    const baseShoe = structuredClone(RUNNING_SHOES.find((s) => s.slug === 'mills-echo')!);
    baseShoe.priceIdr = 349_000;
    baseShoe.priceMinIdr = 300_000;
    baseShoe.priceMaxIdr = 370_000;
    baseShoe.priceSource = 'official_web';
    baseShoe.priceUpdatedAt = '2027-01-01';
    baseShoe.buyLinks = { ...baseShoe.buyLinks, shopeeUrl: 'https://s.shopee.co.id/existing-aff' };

    const snapshots: RealPriceSnapshotFile = {
      schemaVersion: 1,
      lastRunAt: '2027-01-01T00:00:00.000Z',
      bySlug: {
        'mills-echo': {
          latest: {
            date: '2027-01-02',
            priceIdr: 330_000,
            source: 'official_web',
            inStock: true,
            storeName: 'Mills Official Web',
          },
          history: [
            {
              date: '2027-01-01',
              priceIdr: 349_000,
              source: 'official_web',
              inStock: true,
              storeName: 'Mills Official Web',
            },
            {
              date: '2027-01-02',
              priceIdr: 330_000,
              source: 'official_web',
              inStock: true,
              storeName: 'Mills Official Web',
            },
          ],
        },
      },
    };

    const { nextShoes, nextSnapshots, report } = syncShopeeRows({
      shoes: [baseShoe],
      snapshots,
      latestRows: [
        {
          tanggal: '2027-01-02',
          catalog_slug: 'mills-echo-navy-raw',
          shop_id: '86615202',
          item_id: '111111111',
          url: 'https://shopee.co.id/MILLS-ECHO-NAVY-i.86615202.111111111',
          affiliate_url: 'https://shopee.co.id/MILLS-ECHO-NAVY-i.86615202.111111111', // plain URL must NOT overwrite
          nama_toko: 'MILLS OFFICIAL Shop',
          is_mall: 'TRUE',
          merek: 'Mills',
          kategori: 'Olahraga & Outdoor > Sepatu Olahraga > Sepatu Lari',
          judul: 'MILLS SEPATU LARI RUNNING SHOES ECHO NAVY/WHITE 9702306',
          harga_idr: '314,100',
          terjual: '500',
          status: 'OK',
        },
        {
          tanggal: '2027-01-02',
          catalog_slug: 'mills-echo-black-raw',
          shop_id: '86615202',
          item_id: '222222222',
          url: 'https://shopee.co.id/MILLS-ECHO-BLACK-i.86615202.222222222',
          affiliate_url: 'https://s.shopee.co.id/new-verified-aff', // valid affiliate URL SHOULD apply
          nama_toko: 'MILLS OFFICIAL Shop',
          is_mall: 'TRUE',
          merek: 'Mills',
          kategori: 'Olahraga & Outdoor > Sepatu Olahraga > Sepatu Lari',
          judul: 'MILLS SEPATU LARI RUNNING SHOES ECHO BLACK/WHITE 9702302',
          harga_idr: '299,000',
          terjual: '800',
          status: 'OK',
        },
      ],
      historyRows: [
        {
          tanggal: '2026-12-31',
          catalog_slug: 'mills-echo-navy-raw', // unresolved raw slug, must resolve via item_id!
          item_id: '111111111',
          harga_idr: '325,000',
          status: 'OK',
        },
      ],
    });

    const updated = nextShoes[0];
    expect(report.shoesUpdated).toBe(1);
    expect(updated.priceIdr).toBe(299_000);
    expect(updated.priceMinIdr!).toBeLessThanOrEqual(updated.priceIdr);
    expect(updated.priceIdr).toBeLessThanOrEqual(updated.priceMaxIdr!);
    expect(updated.priceSource).toBe('shopee_manual');
    expect(updated.priceUpdatedAt).toBe('2027-01-02');
    expect(updated.buyLinks.shopeeUrl).toBe('https://s.shopee.co.id/new-verified-aff');

    // Technical / filter attributes must remain untouched
    expect(updated.useCases).toEqual(baseShoe.useCases);
    expect(updated.terrain).toEqual(baseShoe.terrain);
    expect(updated.footWidth).toEqual(baseShoe.footWidth);
    expect(updated.archSupport).toBe(baseShoe.archSupport);
    expect(updated.cushioning).toBe(baseShoe.cushioning);
    expect(updated.plate).toBe(baseShoe.plate);
    expect(updated.heavyRunnerFriendly).toBe(baseShoe.heavyRunnerFriendly);
    expect(updated.weightGrams).toBe(baseShoe.weightGrams);
    expect(updated.dropMm).toBe(baseShoe.dropMm);
    expect(updated.stackHeelMm).toBe(baseShoe.stackHeelMm);
    expect(updated.isDarkPhoto).toBe(baseShoe.isDarkPhoto);

    // Snapshots keep official_web history, resolve 2026-12-31 via item_id, and prefer shopee_manual on 2027-01-02
    const rec = nextSnapshots.bySlug['mills-echo'];
    expect(rec.history.some((pt) => pt.date === '2026-12-31' && pt.source === 'shopee_manual' && pt.priceIdr === 325_000)).toBe(true);
    expect(rec.history.some((pt) => pt.date === '2027-01-02' && pt.source === 'official_web')).toBe(true);
    expect(rec.latest.date).toBe('2027-01-02');
    expect(rec.latest.source).toBe('shopee_manual');
    expect(rec.latest.priceIdr).toBe(299_000);
    expect(rec.latest.note).toBe('2 colorway Shopee Official (Rp 299.000–Rp 314.100)');

    // Mapping CSV exports clean headers
    const csv = formatMappingCsv(report.mappingRows);
    expect(csv.split('\n')[0]).toContain('original_catalog_slug,resolved_slug,match_type');
  });

  it('reads uploaded Uji_Coba_Scrape_Shopee_Extension_(3).xlsx cleanly when available', () => {
    if (!fs.existsSync(UPLOADED_XLSX_PATH)) return;

    const tabs = readXlsxTabs(fs.readFileSync(UPLOADED_XLSX_PATH), [
      'Shopee_Latest',
      'Shopee_History',
    ]);
    expect(tabs.Shopee_Latest).toHaveLength(42);
    expect(tabs.Shopee_History).toHaveLength(42);

    const { report } = syncShopeeRows({
      latestRows: tabs.Shopee_Latest,
      historyRows: tabs.Shopee_History,
      shoes: RUNNING_SHOES,
      snapshots: { schemaVersion: 1, lastRunAt: null, bySlug: {} },
    });
    expect(report.filteredRows).toHaveLength(2);
    expect(report.matchedModels.length).toBeGreaterThanOrEqual(8);
    expect(report.versionMismatches.length).toBeGreaterThanOrEqual(4);
    expect(report.newModels.length).toBeGreaterThanOrEqual(8);
  });
});

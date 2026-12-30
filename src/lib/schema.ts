import { z } from 'zod';

const HexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Warna harus format hex 6 digit (#RRGGBB)');

export const ShoeColorwaySchema = z.object({
  primary: HexColorSchema,
  secondary: HexColorSchema,
  accent: HexColorSchema,
  outsole: HexColorSchema,
  label: z.string().min(1),
});

export const ShoeBuyLinksSchema = z.object({
  shopeeUrl: z.string().url().optional(),
  tiktokUrl: z.string().url().optional(),
  tokopediaUrl: z.string().url().optional(),
  blibliUrl: z.string().url().optional(),
  officialStoreUrl: z.string().url().optional(),
  shopeeQuery: z.string().min(1).optional(),
  tiktokQuery: z.string().min(1).optional(),
  tokopediaQuery: z.string().min(1).optional(),
  blibliQuery: z.string().min(1).optional(),
});

export const SizingAdviceSchema = z.object({
  fit: z.enum(['tts', 'upsize_half', 'upsize_full', 'downsize_half']),
  noteId: z.string().min(5),
});

export const RunningShoeSchema = z.object({
  id: z.string().min(1),
  slug: z
    .string()
    .min(2)
    .regex(/^[a-z0-9-]+$/, 'Slug hanya boleh huruf kecil, angka, dan tanda hubung'),
  category: z.literal('running'),
  name: z.string().min(2),
  brand: z.string().min(2),
  brandOrigin: z.enum(['local', 'global']),
  priceIdr: z.number().int().positive(),
  priceMinIdr: z.number().int().positive().optional(),
  priceMaxIdr: z.number().int().positive().optional(),
  priceUpdatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD').optional(),
  priceSource: z.enum(['shopee_api', 'shopee_manual', 'official_web', 'estimated']).optional(),
  availability: z.enum(['available', 'limited', 'discontinued']).optional(),
  replacedBySlug: z.string().regex(/^[a-z0-9-]+$/, 'replacedBySlug hanya boleh huruf kecil, angka, dan tanda hubung').optional(),
  terrain: z.array(z.enum(['road', 'trail', 'track'])).min(1),
  useCases: z
    .array(z.enum(['daily', 'recovery', 'tempo', 'race', 'allrounder']))
    .min(1),
  footWidth: z.array(z.enum(['narrow', 'normal', 'wide'])).min(1),
  archSupport: z.enum(['neutral', 'stability']),
  cushioning: z.enum(['plush', 'balanced', 'firm']),
  plate: z.enum(['none', 'nylon', 'carbon']),
  weightGrams: z.number().int().min(120).max(420),
  dropMm: z.number().min(0).max(14),
  stackHeelMm: z.number().min(15).max(52),
  foamTech: z.string().min(1),
  upperMaterial: z.string().min(1),
  summaryId: z.string().min(10),
  prosId: z.array(z.string().min(3)).min(2),
  consId: z.array(z.string().min(3)).min(2),
  sizingAdvice: SizingAdviceSchema,
  heavyRunnerFriendly: z.boolean(),
  colorway: ShoeColorwaySchema,
  isDarkPhoto: z.boolean().optional(),
  image: z.string().optional(),
  popularityScore: z.number().min(1).max(100),
  buyLinks: ShoeBuyLinksSchema,
}).refine(
  (shoe) =>
    shoe.priceMinIdr === undefined ||
    shoe.priceMaxIdr === undefined ||
    shoe.priceMinIdr <= shoe.priceMaxIdr,
  {
    message: 'priceMinIdr tidak boleh lebih besar dari priceMaxIdr',
    path: ['priceMinIdr'],
  }
);

export const RunningShoesArraySchema = z.array(RunningShoeSchema).superRefine((shoes, ctx) => {
  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();

  shoes.forEach((shoe, index) => {
    if (seenIds.has(shoe.id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Duplikat id ditemukan: ${shoe.id}`,
        path: [index, 'id'],
      });
    }
    seenIds.add(shoe.id);

    if (seenSlugs.has(shoe.slug)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Duplikat slug ditemukan: ${shoe.slug}`,
        path: [index, 'slug'],
      });
    }
    seenSlugs.add(shoe.slug);
  });

  shoes.forEach((shoe, index) => {
    if (!shoe.replacedBySlug) return;
    if (shoe.replacedBySlug === shoe.slug) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `replacedBySlug tidak boleh merujuk ke dirinya sendiri: ${shoe.slug}`,
        path: [index, 'replacedBySlug'],
      });
    } else if (!seenSlugs.has(shoe.replacedBySlug)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `replacedBySlug tidak ditemukan di dataset: ${shoe.replacedBySlug}`,
        path: [index, 'replacedBySlug'],
      });
    }
  });
});

export type ValidatedRunningShoe = z.infer<typeof RunningShoeSchema>;

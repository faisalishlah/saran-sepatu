import type { RunningShoe } from './types';

export const MARKETPLACE_SAFETY_TIP =
  'Utamakan Official Store / Mall agar terhindar dari produk KW.';

export function getShopeeLink(shoe: RunningShoe): string {
  if (shoe.buyLinks.shopeeUrl) {
    return shoe.buyLinks.shopeeUrl;
  }
  const keyword = shoe.buyLinks.shopeeQuery ?? `${shoe.brand} ${shoe.name} original`;
  return `https://shopee.co.id/search?keyword=${encodeURIComponent(keyword)}&official_mall=1`;
}

export function getTikTokShopLink(shoe: RunningShoe): string {
  if (shoe.buyLinks.tiktokUrl) {
    return shoe.buyLinks.tiktokUrl;
  }
  const keyword = shoe.buyLinks.tiktokQuery ?? `${shoe.brand} ${shoe.name} sepatu lari`;
  return `https://www.tiktok.com/search?q=${encodeURIComponent(keyword)}`;
}

export function getTokopediaLink(shoe: RunningShoe): string {
  if (shoe.buyLinks.tokopediaUrl) {
    return shoe.buyLinks.tokopediaUrl;
  }
  const keyword = shoe.buyLinks.tokopediaQuery ?? `${shoe.brand} ${shoe.name} original`;
  return `https://www.tokopedia.com/search?st=product&shop_tier=2&q=${encodeURIComponent(keyword)}`;
}

export function getBlibliLink(shoe: RunningShoe): string {
  if (shoe.buyLinks.blibliUrl) {
    return shoe.buyLinks.blibliUrl;
  }
  const keyword = shoe.buyLinks.blibliQuery ?? `${shoe.brand} ${shoe.name} original`;
  return `https://www.blibli.com/cari/${encodeURIComponent(keyword)}?official=true`;
}

export function getOfficialStoreLink(shoe: RunningShoe): string | null {
  return shoe.buyLinks.officialStoreUrl ?? null;
}

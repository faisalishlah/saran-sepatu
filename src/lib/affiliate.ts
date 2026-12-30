import type { RunningShoe } from './types';

export const MARKETPLACE_SAFETY_TIP =
  'Utamakan Shopee Mall / Official Store agar terhindar dari produk KW.';

export const SHOPEE_OFFICIAL_STORE_LINKS: Record<string, string> = {
  '361 Degrees': 'https://s.shopee.co.id/6q3OhhEiI1',
  '910 Nineten': 'https://s.shopee.co.id/9ph0F4dtqP',
  ASICS: 'https://s.shopee.co.id/3VmwhOXXSX',
  Adidas: 'https://s.shopee.co.id/1gLIWaClh1',
  Anta: 'https://s.shopee.co.id/8fV2rWKjVB',
  Ardiles: 'https://s.shopee.co.id/1LiS7atd7H',
  Astec: 'https://s.shopee.co.id/8AYmGMWTc4',
  Brodo: 'https://s.shopee.co.id/BWUjm2IWj',
  Eagle: 'https://s.shopee.co.id/1gLIVqR1EK',
  Hoka: 'https://s.shopee.co.id/9ARJShq6LA',
  Kanky: 'https://s.shopee.co.id/20y8ui1kyO',
  Kiprun: 'https://s.shopee.co.id/3qPn8I9h7A',
  League: 'https://s.shopee.co.id/4fyu61DTNI',
  Mills: 'https://s.shopee.co.id/W9L7lQGmw',
  Mizuno: 'https://s.shopee.co.id/6L785INfXa',
  'New Balance': 'https://s.shopee.co.id/3g6Muzrrn9',
  Nike: 'https://s.shopee.co.id/2qXFumH5DO',
  Ortuseight: 'https://s.shopee.co.id/AKdGqB5vSV',
  Puma: 'https://s.shopee.co.id/A00QRUZxLU',
  Reebok: 'https://s.shopee.co.id/qmBY5q62y',
  Salomon: 'https://s.shopee.co.id/3g6MuYTmVC',
  Saucony: 'https://s.shopee.co.id/3LTWWXXZ80',
  Skechers: 'https://s.shopee.co.id/60UHgijRPv',
  Specs: 'https://s.shopee.co.id/AKdGq2xCBK',
  Spotec: 'https://s.shopee.co.id/AAJqdVGsjw',
  'Under Armour': 'https://s.shopee.co.id/9ph0Fp7vAU',
  Unerd: 'https://s.shopee.co.id/AKdGqGdztT',
};

export const SHOPEE_SPORT_STATION_LINK = 'https://s.shopee.co.id/6VQYH2N0l6';

export const SHOPEE_AUTHORIZED_STORE_LINKS: Record<
  string,
  { url: string; storeName: string }
> = {
  Brooks: {
    url: SHOPEE_SPORT_STATION_LINK,
    storeName: 'Sport Station Shopee',
  },
  On: {
    url: SHOPEE_SPORT_STATION_LINK,
    storeName: 'Sport Station Shopee',
  },
};

export function getShopeeOfficialStoreLink(shoe: RunningShoe): string | null {
  const official = shoe.buyLinks.officialStoreUrl;
  if (
    official &&
    (official.startsWith('https://s.shopee.co.id/') ||
      official.startsWith('https://shopee.co.id/'))
  ) {
    return official;
  }
  return SHOPEE_OFFICIAL_STORE_LINKS[shoe.brand] ?? null;
}

export function getShopeeAuthorizedStoreLink(
  shoe: RunningShoe
): { url: string; storeName: string } | null {
  if (getShopeeOfficialStoreLink(shoe)) return null;
  return SHOPEE_AUTHORIZED_STORE_LINKS[shoe.brand] ?? null;
}

export function getShopeeLink(shoe: RunningShoe): string {
  if (shoe.buyLinks.shopeeUrl) {
    return shoe.buyLinks.shopeeUrl;
  }
  const rawKeyword = shoe.buyLinks.shopeeQuery ?? `${shoe.brand} ${shoe.name}`;
  const cleanKeyword = rawKeyword
    .replace(/\boriginal\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  const keyword = cleanKeyword || `${shoe.brand} ${shoe.name}`;
  return `https://shopee.co.id/search?keyword=${encodeURIComponent(keyword)}`;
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

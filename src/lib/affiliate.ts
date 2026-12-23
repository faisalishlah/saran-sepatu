import type { RunningShoe } from './types';

export function getShopeeLink(shoe: RunningShoe): string {
  if (shoe.buyLinks.shopeeUrl) {
    return shoe.buyLinks.shopeeUrl;
  }
  const keyword = shoe.buyLinks.shopeeQuery ?? `${shoe.brand} ${shoe.name} original`;
  return `https://shopee.co.id/search?keyword=${encodeURIComponent(keyword)}`;
}

export function getTikTokShopLink(shoe: RunningShoe): string {
  if (shoe.buyLinks.tiktokUrl) {
    return shoe.buyLinks.tiktokUrl;
  }
  const keyword = shoe.buyLinks.tiktokQuery ?? `${shoe.brand} ${shoe.name} sepatu lari`;
  return `https://www.tiktok.com/search?q=${encodeURIComponent(keyword)}`;
}

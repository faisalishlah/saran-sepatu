import type { MetadataRoute } from 'next';
import { RUNNING_SHOES } from '@/data/categories/running';
import { RUNNING_GUIDES } from '@/data/guides';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://saransepatu.id';
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${baseUrl}/katalog`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/pantauan`, lastModified: now, changeFrequency: 'daily', priority: 0.85 },
    { url: `${baseUrl}/panduan`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/rotasi`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${baseUrl}/mirip`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${baseUrl}/bandingkan`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/tentang`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
  ];

  const guideRoutes: MetadataRoute.Sitemap = RUNNING_GUIDES.map((guide) => ({
    url: `${baseUrl}/panduan/${guide.slug}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.88,
  }));

  const shoeRoutes: MetadataRoute.Sitemap = RUNNING_SHOES.map((shoe) => ({
    url: `${baseUrl}/sepatu/${shoe.slug}`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  return [...staticRoutes, ...guideRoutes, ...shoeRoutes];
}

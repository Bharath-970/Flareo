import type { MetadataRoute } from 'next';

const SITE_URL = 'https://www.flareo.in';

export default function sitemap(): MetadataRoute.Sitemap {
  const publicRoutes = [
    '',
    '/how-it-works',
    '/use-cases',
    '/capabilities',
    '/pricing',
    '/contact',
    '/demo',
    '/results',
    '/privacy',
    '/terms',
  ];

  return publicRoutes.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' ? 'daily' : 'weekly',
    priority: route === '' ? 1 : 0.7,
  }));
}

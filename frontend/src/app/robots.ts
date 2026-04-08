import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/how-it-works',
          '/use-cases',
          '/capabilities',
          '/pricing',
          '/contact',
          '/demo',
          '/results',
          '/privacy',
          '/terms',
        ],
        disallow: ['/dashboard', '/analytics', '/cloud-accounts', '/recommendations', '/actions', '/alerts', '/budgets', '/reports', '/settings', '/onboarding', '/autopilot', '/login', '/register', '/verify-email', '/join'],
      },
    ],
    sitemap: 'https://www.flareo.in/sitemap.xml',
  };
}

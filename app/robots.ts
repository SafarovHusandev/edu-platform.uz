import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/config';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Kirish talab qiladigan bo'limlar (proxy.ts) va Telegram Mini App
      disallow: [
        '/dashboard',
        '/profile',
        '/notifications',
        '/payment',
        '/library',
        '/student',
        '/teacher',
        '/admin',
        '/super-teacher',
        '/parent',
        '/director',
        '/tg',
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

import { locales } from '@/i18n/localized-collections';
import { runtime } from '@/lib/server/runtime';
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    if (runtime.target !== 'production') return { rules: { userAgent: '*', disallow: '/' } };
    const baseUrl = runtime.origin;

    return {
        rules: [
            {
                userAgent: '*',
                disallow: ['*?_rsc=*', '*?*%2C*', '*%2C*', '*,*', '/admin', '/api/*', '/next/*'],
            },
        ],
        sitemap: [
            ...locales.map((locale) => `${baseUrl}/sitemaps/${locale}/pages.xml`),
            ...locales.map((locale) => `${baseUrl}/sitemaps/${locale}/posts.xml`),
        ],
    };
}

import type { Locale, RoutedCollectionSlug } from '@/i18n/localized-collections';
import { initPayload } from '@/lib/config';
import { environmentCache } from '@/lib/data/environment-cache';
import { runtime } from '@/lib/server/runtime';
import { formatLinkByCollection } from '@/lib/utilities/format-link';

export const getCachedSitemap = async (collection: RoutedCollectionSlug, locale: Locale) => {
    if (runtime.target !== 'production') return [];
    const payload = await initPayload();

    return environmentCache(
        async () => {
            const results = await payload.find({
                collection,
                overrideAccess: false,
                draft: false,
                depth: 0,
                limit: 1000,
                pagination: false,
                locale,
                where: {
                    publishStatus: {
                        equals: 'public',
                    },
                },
                select: {
                    slug: true,
                    updatedAt: true,
                },
            });

            const dateFallback = new Date().toISOString();

            const sitemap = results.docs
                ? results.docs.map((post) => {
                      const link = formatLinkByCollection(post.slug, collection, locale);
                      return {
                          loc: `${runtime.origin}${link}`,
                          lastmod: post.updatedAt || dateFallback,
                      };
                  })
                : [];

            return sitemap;
        },
        [`${collection}-sitemap`, locale],
        {
            tags: [`${collection}-sitemap`, locale],
        },
    )();
};

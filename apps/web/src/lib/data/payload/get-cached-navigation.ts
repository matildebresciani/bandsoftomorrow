import type { Locale } from '@/i18n/localized-collections';
import { initPayload } from '@/lib/config';
import { environmentCache } from '@/lib/data/environment-cache';

export const getCachedNavigation = (navigationKey: string, locale: Locale) => {
    return environmentCache(
        async () => {
            const payload = await initPayload();
            const nav = await payload.find({
                collection: 'navigation',
                draft: false,
                limit: 1,
                overrideAccess: false,
                pagination: false,
                locale,
                where: {
                    [navigationKey]: {
                        equals: true,
                    },
                },
            });

            return nav.docs?.[0]?.navItems;
        },
        ['navigation', navigationKey, locale],
        {
            tags: ['navigation'],
        },
    )();
};

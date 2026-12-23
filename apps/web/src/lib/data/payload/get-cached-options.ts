import type { Locale } from '@/i18n/localized-collections';
import { initPayload } from '@/lib/config';
import { environmentCache } from '@/lib/data/environment-cache';

export const getCachedOptions = (locale: Locale, depth = 0) => {
    return environmentCache(
        async () => {
            const payload = await initPayload();

            const options = await payload.findGlobal({
                slug: 'options',
                depth,
                locale,
            });

            return options;
        },
        ['global_options', locale],
        {
            tags: ['global_options'],
        },
    )();
};

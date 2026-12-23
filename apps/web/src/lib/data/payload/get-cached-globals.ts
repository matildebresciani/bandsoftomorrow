import type { Locale } from '@/i18n/localized-collections';
import { initPayload } from '@/lib/config';
import { environmentCache } from '@/lib/data/environment-cache';
import type { Config } from 'src/payload-types';

type Global = keyof Config['globals'];

async function getGlobal(slug: Global, locale: Locale, depth = 0) {
    const payload = await initPayload();

    const global = await payload.findGlobal({
        slug,
        depth,
        locale,
    });

    return global;
}

/**
 * Cache the result within this deployment and preserve the existing invalidation tag.
 */
export const getCachedGlobal = (slug: Global, locale: Locale, depth = 0) =>
    environmentCache(async () => getGlobal(slug, locale, depth), [slug, locale, depth.toString()], {
        tags: ['global_options'],
    })();

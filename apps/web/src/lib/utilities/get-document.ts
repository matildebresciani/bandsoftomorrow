import { environmentCache } from '@/lib/data/environment-cache';
import type { Config } from 'src/payload-types';
import { initPayload } from '../config';

type Collection = keyof Config['collections'];

async function getDocument(collection: Collection, slug: string, depth = 0) {
    const payload = await initPayload();

    const page = await payload.find({
        collection,
        depth,
        where: {
            slug: {
                equals: slug,
            },
        },
    });

    return page.docs[0];
}

/**
 * Cache the result within this deployment and preserve the existing invalidation tag.
 */
export const getCachedDocument = (collection: Collection, slug: string) =>
    environmentCache(async () => getDocument(collection, slug), [collection, slug], {
        tags: [`${collection}_${slug}`],
    });

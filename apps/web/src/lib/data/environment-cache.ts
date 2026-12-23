import { unstable_cache } from 'next/cache';
import { runtime } from '../server/runtime';

/** Keep cached Payload responses separate even when Next reuses a previous deployment's cache. */
export const environmentCache: typeof unstable_cache = (read, keys, options) =>
    unstable_cache(read, [runtime.target, runtime.origin, ...(keys ?? [])], options);

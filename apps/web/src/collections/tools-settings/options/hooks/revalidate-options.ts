import { revalidateTag } from 'next/cache';
import type { GlobalAfterChangeHook } from 'payload';

export const revalidateGlobalOptions: GlobalAfterChangeHook = ({ req: { context } }) => {
    if (context.disableRevalidate) return;
    revalidateTag('global_options', { expire: 0 });
};

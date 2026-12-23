import { isLocale } from '@/i18n/localized-collections';
import type { CollectionSlug, PayloadRequest } from 'payload';
import { runtime } from '../server/runtime';

const articleTypePrefix = {
    review: '/anmeldelser',
    interview: '/interviews',
    'weekly-releases': '/ugens-udgivelser',
};

const collectionPrefixMap: Partial<Record<CollectionSlug, string>> = {
    articles: '',
    pages: '',
};

type Props = {
    collection: keyof typeof collectionPrefixMap;
    slug: string;
    req: PayloadRequest;
    locale?: string;
    articleType?: 'review' | 'interview' | 'weekly-releases';
};

export const generatePreviewPath = ({ collection, slug, req, locale, articleType }: Props) => {
    const validatedLocale = isLocale(locale) ? locale : 'da';

    const prefix =
        collection === 'articles'
            ? articleType
                ? articleTypePrefix[articleType]
                : '/artikel'
            : (collectionPrefixMap[collection] ?? '');

    // Build actual frontend path
    const path = `/${validatedLocale}${prefix}/${slug}`;

    // Send params to /next/preview route
    const params = new URLSearchParams({
        slug,
        collection,
        path,
        locale: validatedLocale,
    });

    const origin = runtime.origins.find((value) => new URL(value).host === req.host) ?? runtime.origin;
    return `${origin}/next/preview?${params.toString()}`;
};

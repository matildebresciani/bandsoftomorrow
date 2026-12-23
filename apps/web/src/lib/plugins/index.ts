import { runtime } from '@/lib/server/runtime';
import { seoPlugin } from '@payloadcms/plugin-seo';
import type { GenerateTitle, GenerateURL } from '@payloadcms/plugin-seo/types';
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob';
import type { Plugin } from 'payload';

import { isLocale } from '@/i18n/localized-collections';
import type { Article, Page } from '@/payload-types';

const generateTitle: GenerateTitle<Article | Page> = ({ doc }) => {
    return doc?.title ? `${doc.title} | Bands of Tomorrow` : 'Bands of Tomorrow';
};

const generateURL: GenerateURL<Article | Page> = ({ doc, locale }) => {
    const url = runtime.origin;
    const validatedLocale = isLocale(locale) ? locale : undefined;

    // TODO: Skal vi også exclude default locale hvis det er det som er valgt?
    return doc?.slug ? `${url}${validatedLocale ? `/${validatedLocale}` : ''}/${doc.slug}` : url;
};

export const plugins: Plugin[] = [
    seoPlugin({
        generateTitle,
        generateURL,
    }),
    vercelBlobStorage({
        enabled: runtime.target !== 'local',
        collections: { media: true },
        token: runtime.blobToken,
    }),
];

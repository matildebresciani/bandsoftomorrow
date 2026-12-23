import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { adminOnlyCollectionAccess } from '@/access/presets';
import { runtime } from '@/lib/server/runtime';
import type { CollectionConfig } from 'payload';

import { anyone } from '../../../access/anyone';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

export const Icons: CollectionConfig = {
    slug: 'icons',
    admin: {
        group: 'Assets',
    },
    access: {
        ...adminOnlyCollectionAccess,
        read: anyone,
    },
    fields: [
        {
            name: 'alt',
            type: 'text',
            localized: true,
        },
    ],
    upload: {
        staticDir:
            runtime.target === 'local'
                ? path.resolve(process.cwd(), '.local/uploads/icons')
                : path.resolve(dirname, '../../public/icons'),
        adminThumbnail: 'thumbnail',
        focalPoint: true,
        imageSizes: [
            {
                name: 'thumbnail',
                width: 300,
            },
            {
                name: 'square',
                width: 500,
                height: 500,
            },
        ],
    },
};

import { withPayload } from '@payloadcms/next/withPayload';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import redirects from './redirects.js';

import { resolveEnvironment } from './src/lib/server/environment';

const { origin, origins, target } = resolveEnvironment(process.env);
const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
    // Keep the repository instructions under manual review when starting Next locally.
    agentRules: false,
    env: { NEXT_PUBLIC_SERVER_URL: origin },
    async headers() {
        if (target === 'production') return [];
        return [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }];
    },
    images: {
        qualities: [25, 50, 75, 100],
        remotePatterns: origins.map((value) => {
            const url = new URL(value);
            return {
                hostname: url.hostname,
                port: url.port,
                protocol: url.protocol === 'https:' ? 'https' : 'http',
            };
        }),
    },
    reactStrictMode: true,
    redirects,
    experimental: {
        agentUpgrade: false,
        serverActions: {
            bodySizeLimit: '5mb',
        },
    },
};

export default withPayload(withNextIntl(nextConfig), { devBundleServerPackages: false });

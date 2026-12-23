type Settings = Readonly<Record<string, string | undefined>>;
type Target = 'local' | 'staging' | 'preview' | 'production';

function reject(field: string): never {
    // Next and Payload must stop before creating any adapters. Never include a supplied value in errors.
    throw new Error(`Invalid or missing ${field} for this environment`);
}

function getTarget(env: Settings): Target {
    const target = env.VERCEL_TARGET_ENV;
    if (
        !env.VERCEL &&
        !target &&
        !env.VERCEL_ENV &&
        !env.VERCEL_URL &&
        !env.VERCEL_BRANCH_URL &&
        !env.VERCEL_GIT_COMMIT_REF &&
        !env.VERCEL_PROJECT_PRODUCTION_URL
    ) {
        return 'local';
    }
    if (env.VERCEL !== '1' || (target !== 'production' && target !== 'staging' && target !== 'preview')) {
        return reject('Vercel target');
    }
    const branch = env.VERCEL_GIT_COMMIT_REF;
    if (!branch?.trim() || env.VERCEL_ENV !== (target === 'production' ? 'production' : 'preview')) {
        return reject('deployment metadata');
    }
    const expected = branch === 'main' ? 'production' : branch === 'staging' ? 'staging' : 'preview';
    if (target !== expected) return reject('Git branch');
    return target;
}

function getOrigins(env: Settings, target: Target) {
    const configured = env.NEXT_PUBLIC_SERVER_URL;
    if (target === 'local') {
        const origin = configured || 'http://localhost:3000';
        if (!/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin) || !URL.canParse(origin)) {
            return reject('local origin');
        }
        return [origin];
    }

    const production = env.VERCEL_PROJECT_PRODUCTION_URL;
    if (!production || !/^[a-z0-9.-]+$/.test(production)) return reject('production hostname');
    if (target === 'production') {
        const origin = configured || `https://${production}`;
        if (origin !== `https://${production}`) return reject('production origin');
        return [origin];
    }

    const hosts = [env.VERCEL_URL];
    if (target === 'staging' || env.VERCEL_BRANCH_URL) hosts.push(env.VERCEL_BRANCH_URL);
    const origins = hosts.map((host) => {
        if (!host || !/^[a-z0-9-]+\.vercel\.app$/.test(host) || host === production) {
            return reject('nonproduction hostname');
        }
        return `https://${host}`;
    });
    if (target === 'staging') origins.reverse();
    if (configured && configured !== origins[0]) return reject('public origin');
    return origins;
}

function checkDatabase(uri: string, env: Settings, target: Target) {
    // Match the raw authority and database path. URL normalization must not hide another seed or path.
    if (/\s|#/.test(uri)) return reject('database URI');
    const [base, query, extra] = uri.split('?');
    if (!base || extra !== undefined) return reject('database URI');
    const options = new URLSearchParams(query);
    if (target === 'local') {
        if (!/^mongodb:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/[\w-]*)?$/.test(base)) {
            return reject('loopback database');
        }
        for (const [key, value] of options) {
            if (key === 'directConnection' && value === 'true') continue;
            if (key === 'serverSelectionTimeoutMS' && /^\d+$/.test(value)) continue;
            return reject('local database options');
        }
        return;
    }

    const host = env[`BOT_${target.toUpperCase()}_ATLAS_HOST`];
    const match = /^mongodb\+srv:\/\/[^:@/?]+:[^@/?]+@([a-z0-9.-]+)(?:\/([\w-]*))?$/.exec(base);
    const database = target === 'production' ? 'test' : `bot_${target}`;
    if (!host || !host.endsWith('.mongodb.net') || !match || match[1] !== host || (match[2] || 'test') !== database) {
        return reject('Atlas destination');
    }
    for (const [key, value] of options) {
        if (key === 'appName' || (key === 'w' && value === 'majority')) continue;
        if (key === 'authSource' && value === 'admin') continue;
        if ((key === 'retryWrites' || key === 'tls') && value === 'true') continue;
        return reject('Atlas connection options');
    }
}

function checkStorage(env: Settings, target: Target) {
    const token = env.BLOB_READ_WRITE_TOKEN;
    if (target === 'local') {
        if (token || env.BLOB_STORE_ID) return reject('local Blob configuration');
        return;
    }
    const expected = env[`BOT_${target.toUpperCase()}_BLOB_STORE_ID`];
    const id = token?.match(/^vercel_blob_rw_([a-z0-9]+)_[a-z0-9]+$/i)?.[1];
    if (!id || !expected || expected.toLowerCase() !== `store_${id.toLowerCase()}`) return reject('Blob token');
    // The original production connection predates the managed store ID variable.
    if ((target !== 'production' || env.BLOB_STORE_ID) && env.BLOB_STORE_ID !== expected) return reject('Blob store');
}

/** Validate the full target at Next build time and again when Payload starts. */
export function resolveEnvironment(env: Settings) {
    if (env.PAYLOAD_DROP_DATABASE === 'true') return reject('database reset flag');
    const target = getTarget(env);
    const origins = getOrigins(env, target);
    const origin = origins[0];
    if (!origin) return reject('origin');
    const databaseURI = env.DATABASE_URI;
    if (!databaseURI) return reject('database URI');
    checkDatabase(databaseURI, env, target);
    checkStorage(env, target);
    const secret = env.PAYLOAD_SECRET;
    if (!secret?.trim()) return reject('Payload secret');
    if (target !== 'production' && env.RESEND_API_KEY) return reject('external email credentials');
    if (target === 'preview' || target === 'staging') {
        if (!env.CRON_SECRET?.trim() || secret === env.CRON_SECRET) return reject('job secret');
    }
    return { target, origin, origins, databaseURI, secret, blobToken: env.BLOB_READ_WRITE_TOKEN };
}

/** Payload users may run jobs. Anonymous requests need an explicitly configured bearer secret. */
export function canRunJobs(hasUser: boolean, authorization: string | null, secret: string | undefined) {
    return hasUser || (Boolean(secret?.trim()) && authorization === `Bearer ${secret}`);
}

/** Bootstrap and seed must never target another local database, a hosted deployment or a replica set. */
export function requireLocalDatabase(env: Settings) {
    const runtime = resolveEnvironment(env);
    if (
        runtime.target !== 'local' ||
        runtime.databaseURI !==
            'mongodb://127.0.0.1:27028/bot_local?directConnection=true&serverSelectionTimeoutMS=5000' ||
        runtime.origin !== 'http://localhost:3000' ||
        !/^[a-f0-9]{64}$/.test(runtime.secret) ||
        env.CRON_SECRET ||
        env.BOT_LOCAL_CAPTURE_MAIL !== '1'
    ) {
        return reject('dedicated local configuration');
    }
}

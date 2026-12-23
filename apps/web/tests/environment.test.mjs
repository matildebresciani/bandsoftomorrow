import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GET as product } from '../src/app/api/medusa/product/route.ts';
import { GET as search } from '../src/app/api/medusa/search/route.ts';
import { canRunJobs, requireLocalDatabase, resolveEnvironment } from '../src/lib/server/environment.ts';

const local = {
    DATABASE_URI: 'mongodb://127.0.0.1:27017/fixture?directConnection=true',
    PAYLOAD_SECRET: 'fixture-only',
};

function deployment(target) {
    const isProduction = target === 'production';
    const host = `fixture-${target}.example.mongodb.net`;
    const store = `store_${target}`;
    const branch = { production: 'main', staging: 'staging', preview: 'feat/example' }[target];
    return {
        VERCEL: '1',
        VERCEL_ENV: isProduction ? 'production' : 'preview',
        VERCEL_TARGET_ENV: target,
        VERCEL_GIT_COMMIT_REF: branch,
        VERCEL_URL: `deploy-${target}.vercel.app`,
        VERCEL_BRANCH_URL: `branch-${target}.vercel.app`,
        VERCEL_PROJECT_PRODUCTION_URL: 'production.vercel.app',
        [`BOT_${target.toUpperCase()}_ATLAS_HOST`]: host,
        [`BOT_${target.toUpperCase()}_BLOB_STORE_ID`]: store,
        DATABASE_URI: `mongodb+srv://fixture:p%40ss@${host}/${isProduction ? '' : `bot_${target}`}?appName=fixture`,
        BLOB_STORE_ID: isProduction ? undefined : store,
        BLOB_READ_WRITE_TOKEN: ['vercel', 'blob', 'rw', target, 'fixture'].join('_'),
        PAYLOAD_SECRET: 'payload-fixture',
        CRON_SECRET: isProduction ? undefined : 'job-fixture',
    };
}

function refuse(env, changes) {
    for (const patch of changes) {
        assert.throws(
            () => resolveEnvironment({ ...env, ...patch }),
            (error) => {
                assert.match(error.message, /^Invalid or missing /);
                assert.doesNotMatch(error.message, /fixture|mongodb|@|vercel_blob/i);
                return true;
            },
            Object.keys(patch).join(','),
        );
    }
}

test('local requires a single loopback host and no live service keys', () => {
    assert.equal(resolveEnvironment(local).target, 'local');
    refuse(local, [
        { DATABASE_URI: deployment('production').DATABASE_URI },
        { DATABASE_URI: 'mongodb://localhost,other.invalid/fixture' },
        { DATABASE_URI: 'mongodb://localhost.example.invalid/fixture' },
        { DATABASE_URI: 'mongodb://localhost/fixture?directConnection=false' },
        { DATABASE_URI: 'mongodb://localhost/fixture?replicaSet=cloud' },
        { NEXT_PUBLIC_SERVER_URL: 'https://other.invalid' },
        { BLOB_READ_WRITE_TOKEN: 'fixture' },
        { VERCEL_BRANCH_URL: 'branch.vercel.app' },
        { RESEND_API_KEY: 'fixture' },
        { PAYLOAD_DROP_DATABASE: 'true' },
    ]);
});

for (const target of ['staging', 'preview', 'production']) {
    const env = deployment(target);
    test(`${target} validates the branch, origin, database and independent Blob destination`, () => {
        const config = resolveEnvironment(env);
        assert.equal(config.target, target);
        assert.equal(
            config.origin,
            {
                production: 'https://production.vercel.app',
                staging: 'https://branch-staging.vercel.app',
                preview: 'https://deploy-preview.vercel.app',
            }[target],
        );
        refuse(env, [
            { VERCEL_TARGET_ENV: undefined },
            { VERCEL_TARGET_ENV: 'unknown' },
            { VERCEL_GIT_COMMIT_REF: '' },
            { VERCEL_ENV: 'development' },
            { NEXT_PUBLIC_SERVER_URL: 'https://different.invalid' },
            { PAYLOAD_SECRET: ' ' },
            { DATABASE_URI: undefined },
            { DATABASE_URI: env.DATABASE_URI.replace('.mongodb.net/', '.mongodb.net.other.invalid/') },
            { DATABASE_URI: env.DATABASE_URI.replace('?', 'wrong?') },
            { DATABASE_URI: `${env.DATABASE_URI}&tls=false` },
            { [`BOT_${target.toUpperCase()}_ATLAS_HOST`]: undefined },
            { [`BOT_${target.toUpperCase()}_BLOB_STORE_ID`]: undefined },
            { BLOB_READ_WRITE_TOKEN: undefined },
            { BLOB_STORE_ID: 'store_wrong' },
        ]);
        for (const other of ['production', 'preview', 'staging'].filter((value) => value !== target)) {
            const wrong = deployment(other);
            refuse(env, [
                { DATABASE_URI: wrong.DATABASE_URI },
                { VERCEL_GIT_COMMIT_REF: wrong.VERCEL_GIT_COMMIT_REF },
                { BLOB_READ_WRITE_TOKEN: wrong.BLOB_READ_WRITE_TOKEN, BLOB_STORE_ID: wrong.BLOB_STORE_ID },
            ]);
        }
    });
    if (target === 'production') continue;
    test(`${target} rejects production origins, outbound email and missing secrets`, () => {
        assert.ok(!resolveEnvironment(env).origins.includes('https://production.vercel.app'));
        refuse(env, [
            { VERCEL_URL: undefined },
            { VERCEL_URL: env.VERCEL_PROJECT_PRODUCTION_URL },
            { VERCEL_BRANCH_URL: env.VERCEL_PROJECT_PRODUCTION_URL },
            { VERCEL_URL: 'example.vercel.app/redirect' },
            { NEXT_PUBLIC_SERVER_URL: 'https://production.vercel.app' },
            { RESEND_API_KEY: 'fixture' },
            { BLOB_STORE_ID: undefined },
            { CRON_SECRET: undefined },
            { CRON_SECRET: env.PAYLOAD_SECRET },
        ]);
    });
}

test('staging requires a stable branch URL and production accepts only its own public origin', () => {
    refuse(deployment('staging'), [{ VERCEL_BRANCH_URL: undefined }]);
    const env = deployment('production');
    const origin = 'https://production.vercel.app';
    assert.equal(resolveEnvironment({ ...env, NEXT_PUBLIC_SERVER_URL: origin }).origin, origin);
    assert.equal(
        resolveEnvironment({ ...env, DATABASE_URI: env.DATABASE_URI.replace('/?', '/test?') }).target,
        'production',
    );
    assert.equal(resolveEnvironment({ ...deployment('preview'), VERCEL_BRANCH_URL: undefined }).origins.length, 1);
});

test('job authorization never accepts an empty or missing shared secret', () => {
    for (const secret of [undefined, '', '  ']) {
        assert.equal(canRunJobs(false, `Bearer ${secret}`, secret), false);
    }
    assert.equal(canRunJobs(false, null, 'fixture'), false);
    assert.equal(canRunJobs(false, 'Bearer wrong', 'fixture'), false);
    assert.equal(canRunJobs(false, 'Bearer fixture', 'fixture'), true);
    assert.equal(canRunJobs(true, null, undefined), true);
});

test('both retired routes return 404 without a network call', async (t) => {
    const fetch = t.mock.method(globalThis, 'fetch', async () => assert.fail('Unexpected outbound request'));
    const original = process.env.MEDUSA_API_KEY;
    try {
        for (const key of ['', 'fixture']) {
            process.env.MEDUSA_API_KEY = key;
            for (const handler of [product, search]) {
                assert.equal((await handler(new Request('https://test.invalid/?q=sample&id=example'))).status, 404);
            }
        }
        assert.equal(fetch.mock.callCount(), 0);
    } finally {
        if (original === undefined) Reflect.deleteProperty(process.env, 'MEDUSA_API_KEY');
        else process.env.MEDUSA_API_KEY = original;
    }
});

test('bootstrap and seed accept only the dedicated local database and a fresh local secret', () => {
    const settings = {
        DATABASE_URI: 'mongodb://127.0.0.1:27028/bot_local?directConnection=true&serverSelectionTimeoutMS=5000',
        NEXT_PUBLIC_SERVER_URL: 'http://localhost:3000',
        PAYLOAD_SECRET: 'a'.repeat(64),
        BOT_LOCAL_CAPTURE_MAIL: '1',
    };
    assert.doesNotThrow(() => requireLocalDatabase(settings));
    for (const patch of [
        ...['production', 'staging', 'preview'].map(deployment),
        { DATABASE_URI: local.DATABASE_URI },
        { DATABASE_URI: settings.DATABASE_URI.replace('bot_local', 'test') },
        { DATABASE_URI: settings.DATABASE_URI.replace('27028', '27017') },
        { CRON_SECRET: 'fixture' },
        { PAYLOAD_SECRET: 'fixture' },
        { BOT_LOCAL_CAPTURE_MAIL: undefined },
        { RESEND_API_KEY: 'fixture' },
        { BLOB_READ_WRITE_TOKEN: 'fixture' },
        { PAYLOAD_DROP_DATABASE: 'true' },
    ]) {
        assert.throws(() => requireLocalDatabase({ ...settings, ...patch }), /Invalid or missing/);
    }
});

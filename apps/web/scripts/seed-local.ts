import { requireLocalDatabase } from '../src/lib/server/environment';

// Validate the effective Payload CLI environment before importing the database adapter.
requireLocalDatabase(process.env);
const { initPayload } = await import('../src/lib/config');
const payload = await initPayload();
const context = { disableRevalidate: true };
try {
    const options = await payload.findGlobal({ slug: 'options', locale: 'da', depth: 0 });
    const pages = await payload.count({ collection: 'pages' });
    if (options.defaultPages?.homepage || pages.totalDocs > 0) {
        console.log('Pages or a homepage already exist. Nothing changed.');
    } else {
        const title = 'Bands of Tomorrow · Lokal test';
        const page = await payload.create({
            collection: 'pages',
            locale: 'da',
            context,
            data: {
                name: 'Local test homepage',
                title,
                slug: 'local-home',
                publishStatus: 'public',
                _status: 'published',
                layout: [{ blockType: 'heading-block', headingType: '1', heading: title }],
            },
        });
        await payload.updateGlobal({
            slug: 'options',
            depth: 0,
            locale: 'da',
            context,
            data: { defaultPages: { homepage: page.id } },
        });
        console.log('Created one synthetic Danish homepage. No user or password was created.');
    }
} finally {
    await payload.destroy();
}

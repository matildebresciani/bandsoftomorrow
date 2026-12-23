import { isLocale, isRoutedCollection } from '@/i18n/localized-collections';
import { initPayload } from '@/lib/config';
import { draftMode } from 'next/headers';
import { redirect } from 'next/navigation';

export async function GET(req: Request): Promise<Response> {
    const { searchParams } = new URL(req.url);
    const path = searchParams.get('path');
    const collection = searchParams.get('collection');
    const slug = searchParams.get('slug');
    const locale = searchParams.get('locale');
    const validatedLocale = locale && isLocale(locale) ? locale : undefined;

    const previewSecret = searchParams.get('previewSecret');

    if (previewSecret) {
        return new Response('You are not allowed to preview this page', { status: 403 });
    }

    if (!path) {
        return new Response('No path provided', { status: 404 });
    }

    if (!collection || !isRoutedCollection(collection)) {
        return new Response('No path provided', { status: 404 });
    }

    if (!slug) {
        return new Response('No path provided', { status: 404 });
    }

    const destination = URL.canParse(path, req.url) ? new URL(path, req.url) : null;
    if (
        !path.startsWith('/') ||
        path.startsWith('//') ||
        /[\r\n\t]/.test(path) ||
        path.includes('\\') ||
        destination?.origin !== new URL(req.url).origin
    ) {
        return new Response('Invalid preview path', { status: 400 });
    }

    const payload = await initPayload();
    try {
        const { user } = await payload.auth({ headers: req.headers });
        if (!user) return new Response('You are not allowed to preview this page', { status: 403 });

        const docs = await payload.find({
            collection,
            user,
            overrideAccess: false,
            draft: true,
            limit: 1,
            // pagination: false reduces overhead if you don't need totalDocs
            pagination: false,
            depth: 0,
            locale: validatedLocale,
            select: {},
            where: {
                slug: {
                    equals: slug,
                },
            },
        });

        if (!docs.docs.length) {
            return new Response('Document not found', { status: 404 });
        }
    } catch {
        return new Response('Preview unavailable', { status: 403 });
    }

    const draft = await draftMode();
    draft.enable();

    redirect(path);
}

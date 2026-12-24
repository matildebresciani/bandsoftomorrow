import assert from 'node:assert/strict';
import { adminOrPublished } from '../src/access/adminOrPublished.ts';

export const records = [
    { id: 'a', question: 'First question', publishStatus: 'public' },
    {
        id: 'b',
        question: 'Private question',
        publishStatus: 'draft',
        answer: {
            root: {
                type: 'root',
                children: [{ type: 'paragraph', children: [{ type: 'text', text: 'Private answer' }] }],
            },
        },
    },
    { id: 'c', question: 'Last question', publishStatus: 'public' },
];
export const request = { locale: 'da', previewUser: undefined };

export const draftMode = async () => ({ isEnabled: request.previewUser !== undefined });
export const headers = async () => new Headers();
export const initPayload = async () => ({
    auth: async () => ({ user: request.previewUser }),
    async find({ collection, locale, where, user, overrideAccess, pagination }) {
        assert.equal(collection, 'faqs');
        assert.equal(locale, request.locale);
        assert.equal(overrideAccess, false);
        assert.equal(pagination, false);
        const access = adminOrPublished({ req: { user } });
        const docs = records.filter(
            (faq) =>
                where.id.in.includes(faq.id) && (access === true || faq.publishStatus === access.publishStatus.equals),
        );
        return { docs };
    },
});

import assert from 'node:assert/strict';
import { mock } from 'node:test';

// In-memory replacements for the server action's CMS, runtime and mail dependencies.
export const defaultLocale = 'da';
export const runtime = { target: 'local' };
export let shouldCaptureMail = true;
export const sendEmail = mock.fn();
export const initPayload = async () => ({ sendEmail });
export const settings = {};
export const getCachedOptions = async () => ({ companyDetails: { email: settings.companyEmail } });
export const getCachedEntryById = async ({ collection, id }) => {
    assert.equal(collection, 'dynamic-forms');
    assert.equal(id, 'fixture');
    return settings.form;
};

export function setCapture(isEnabled) {
    shouldCaptureMail = isEnabled;
}

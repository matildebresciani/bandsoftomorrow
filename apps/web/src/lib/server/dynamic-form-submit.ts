'use server';

import { defaultLocale } from '@/i18n/localized-collections';
import { generateZodFromForm } from '@/lib/schemas/forms';
import type { DynamicForm } from '@/payload-types';
import { initPayload } from '../config';
import { getCachedEntryById } from '../data/payload/get-cached-entry-by-id';
import { getCachedOptions } from '../data/payload/get-cached-options';
import { formatFormEmail } from './form-email';
import { runtime, shouldCaptureMail } from './runtime';

function validateSubmission(formData: FormData, sections: DynamicForm['sections']) {
    const labels = new Map<string, string>();
    const fields = new Map<string, FormDataEntryValue[] | string>();

    for (const section of sections ?? []) {
        for (const { inputName, inputLabel, inputType } of section.inputs ?? []) {
            labels.set(inputName, inputLabel || inputName);
            const values = formData.getAll(inputName);
            if (inputType === 'file') {
                fields.set(inputName, values);
                continue;
            }

            // Only uploads allow multiple entries. Never validate just the last value.
            if (!values.length) continue;
            const [value] = values;
            if (values.length !== 1 || typeof value !== 'string') throw new Error('Validering fejlede');
            fields.set(inputName, inputType === 'select' || inputType === 'email' ? value : value.trim());
        }
    }

    const parsed = generateZodFromForm(sections).safeParse(Object.fromEntries(fields));
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const key = issue?.path[0];
        const field = typeof key === 'string' ? fields.get(key) : undefined;
        // File validation messages can include private filenames in server action errors.
        if (Array.isArray(field) && field.length) throw new Error('Ugyldig filtype eller filstørrelse.');
        throw new Error(issue?.message || 'Validering fejlede');
    }

    return { labels, data: parsed.data };
}

export async function submitForm(formData: FormData, formId: DynamicForm['id']) {
    if (runtime.target !== 'production' && !shouldCaptureMail) throw new Error('Email delivery is disabled');

    if (!formId) {
        throw new Error('Form ID mangler');
    }

    const payload = await initPayload();
    const options = await getCachedOptions(defaultLocale);
    const companyEmail = options?.companyDetails?.email;

    const formConfig = await getCachedEntryById({
        collection: 'dynamic-forms',
        id: formId,
    });

    if (!formConfig) {
        throw new Error('Form config mangler');
    }

    const recipientEmail = formConfig.recipientEmail || companyEmail;
    if (!recipientEmail?.trim()) {
        throw new Error('Modtager mangler');
    }
    const emailSubject = formConfig.emailSubject || 'Ny henvendelse fra kontaktformular';

    const { labels, data } = validateSubmission(formData, formConfig.sections);
    const rows = new Map<string, string[]>();
    const attachments: { filename: string; content: Buffer }[] = [];

    for (const [key, value] of Object.entries<unknown>(data)) {
        const label = labels.get(key);
        if (!label || !value) continue;
        const values = rows.get(label) ?? [];
        if (typeof value === 'string') {
            values.push(value);
        } else if (Array.isArray(value)) {
            for (const file of value) {
                if (!(file instanceof File)) throw new Error('Validering fejlede');
                attachments.push({ filename: file.name, content: Buffer.from(await file.arrayBuffer()) });
                values.push(file.name);
            }
        }
        if (values.length) rows.set(label, values);
    }

    try {
        await payload.sendEmail({
            to: recipientEmail,
            subject: emailSubject,
            html: formatFormEmail(emailSubject, rows),
            attachments,
        });

        return { success: true };
    } catch {
        throw new Error('Kunne ikke sende e-mail.');
    }
}

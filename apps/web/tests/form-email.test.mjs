import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { before, beforeEach, test } from 'node:test';
import { sendEmail, setCapture, settings } from './form-email-fixture.mjs';

let submitForm;

before(async () => {
    const action = new URL('../src/lib/server/dynamic-form-submit.ts', import.meta.url);
    const fixture = new URL('./form-email-fixture.mjs', import.meta.url).href;
    const imports = new Map([
        ['@/lib/schemas/forms', new URL('../src/lib/schemas/forms.ts', import.meta.url).href],
        ['./form-email', new URL('../src/lib/server/form-email.ts', import.meta.url).href],
        ['@/i18n/localized-collections', fixture],
        ['../config', fixture],
        ['../data/payload/get-cached-options', fixture],
        ['../data/payload/get-cached-entry-by-id', fixture],
        ['./runtime', fixture],
    ]);
    const hooks = registerHooks({
        resolve(specifier, context, next) {
            const url = context.parentURL === action.href && imports.get(specifier);
            return url ? { url, shortCircuit: true } : next(specifier, context);
        },
    });
    try {
        ({ submitForm } = await import(action));
    } finally {
        hooks.deregister();
    }
});

beforeEach(() => {
    sendEmail.mock.resetCalls();
    setCapture(true);
    settings.companyEmail = 'fallback@example.invalid';
    settings.form = {
        recipientEmail: 'form@example.invalid',
        emailSubject: 'Blå & <nyt> "æ" \'ø\'',
        sections: [
            {
                inputs: [
                    { inputName: 'name', inputLabel: 'Navn <b> & "ø"', inputType: 'text', isRequired: true },
                    { inputName: 'contact', inputLabel: 'E-mail', inputType: 'email' },
                    { inputName: 'phone', inputType: 'tel' },
                    { inputName: 'message', inputLabel: 'Besked', inputType: 'textarea' },
                    { inputName: 'topic', inputType: 'select', selectOptions: [{ value: 'music' }] },
                ],
            },
            { inputs: [{ inputName: 'files', inputLabel: 'Bilag', inputType: 'file', fileType: ['pdf'] }] },
        ],
    };
});

function submission() {
    const data = new FormData();
    data.set('name', '  Åse <br> & "æ" \'ø\'  ');
    return data;
}

const pdf = (name) => new File([name], name, { type: 'application/pdf' });

test('escapes the HTML body once and preserves the subject, file bytes and template separators', async () => {
    const data = submission();
    data.set('contact', 'test@example.invalid');
    data.set('phone', '+45 00000000');
    data.set('message', '<img src=x> Rød & grøn');
    data.set('topic', 'music');
    const names = ['<A>&.pdf', '"Blå".pdf'];
    for (const name of names) data.append('files', pdf(name));

    assert.deepEqual(await submitForm(data, 'fixture'), { success: true });
    assert.equal(sendEmail.mock.callCount(), 1);
    const [mail] = sendEmail.mock.calls[0].arguments;
    assert.equal(mail.to, settings.form.recipientEmail);
    assert.equal(mail.subject, settings.form.emailSubject);
    assert.match(mail.html, />Blå &amp; &lt;nyt&gt; &quot;æ&quot; &#39;ø&#39;<\/h1>/);
    assert.match(mail.html, /Navn &lt;b&gt; &amp; &quot;ø&quot;/);
    assert.match(mail.html, /Åse &lt;br&gt; &amp; &quot;æ&quot; &#39;ø&#39;/);
    assert.match(mail.html, /&lt;img src=x&gt; Rød &amp; grøn/);
    assert.match(mail.html, /&lt;A&gt;&amp;\.pdf<br>&quot;Blå&quot;\.pdf/);
    assert.equal(mail.html.match(/<br>/g).length, 1);
    for (const text of ['test@example.invalid', 'phone', '+45 00000000', 'music']) assert.ok(mail.html.includes(text));
    assert.deepEqual(
        mail.attachments,
        names.map((filename) => ({ filename, content: Buffer.from(filename) })),
    );
});

test('omits empty and unexpected fields and uploads, using only the server fallback', async (t) => {
    settings.form.recipientEmail = null;
    settings.form.emailSubject = '';
    const data = submission();
    data.set('contact', '');
    data.set('message', '   ');
    data.set('recipientEmail', 'other@example.invalid');
    data.set('emailSubject', 'other');
    data.set('__proto__', 'other');
    const extra = pdf('unknown.pdf');
    const read = t.mock.method(extra, 'arrayBuffer');
    data.set('extra', extra);
    await submitForm(data, 'fixture');
    const [mail] = sendEmail.mock.calls[0].arguments;
    assert.equal(read.mock.callCount(), 0);
    assert.equal(mail.to, settings.companyEmail);
    assert.equal(mail.subject, 'Ny henvendelse fra kontaktformular');
    assert.equal(mail.html.match(/<tr>/g).length, 1);
    assert.doesNotMatch(mail.html, /other|unknown|extra|__proto__|E-mail|Besked|Bilag/);
    assert.deepEqual(mail.attachments, []);
});

test('rejects invalid values, duplicate scalars and mixed or disallowed uploads before delivery', async () => {
    for (const [field, ...values] of [
        ['name', ''],
        ['name', '   '],
        ['contact', 'invalid'],
        ['contact', 'invalid', 'valid@example.invalid'],
        ['topic', 'unknown'],
        ['topic', ' music '],
        ['phone', pdf('private.pdf'), '123'],
        ['files', 'text'],
        ['files', pdf('ok.pdf'), 'text'],
        ['files', pdf('ok.pdf'), new File(['x'], 'private.txt', { type: 'text/plain' })],
        ['files', new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'private.pdf', { type: 'application/pdf' })],
    ]) {
        const data = submission();
        data.delete(field);
        for (const value of values) data.append(field, value);
        await assert.rejects(submitForm(data, 'fixture'), (error) => !error.message.includes('private.'));
    }
    settings.form.sections[1].inputs[0].isRequired = true;
    settings.form.sections[1].inputs[0].inputErrorMessage = 'Vælg en fil';
    await assert.rejects(submitForm(submission(), 'fixture'), /Vælg en fil/);
    assert.equal(sendEmail.mock.callCount(), 0);
});

test('validates the whole submission before reading any attachment', async (t) => {
    const data = submission();
    const first = pdf('ok.pdf');
    const read = t.mock.method(first, 'arrayBuffer');
    data.append('files', first);
    data.append('files', new File(['x'], 'invalid.txt', { type: 'text/plain' }));
    await assert.rejects(submitForm(data, 'fixture'), /Ugyldig filtype/);
    assert.equal(read.mock.callCount(), 0);
    assert.equal(sendEmail.mock.callCount(), 0);
});

test('missing recipient, missing form and disabled capture prevent delivery', async () => {
    settings.form.recipientEmail = null;
    settings.companyEmail = null;
    await assert.rejects(submitForm(submission(), 'fixture'), /Modtager mangler/);
    settings.form = null;
    await assert.rejects(submitForm(submission(), 'fixture'), /Form config mangler/);
    setCapture(false);
    await assert.rejects(submitForm(submission(), 'fixture'), /Email delivery is disabled/);
    assert.equal(sendEmail.mock.callCount(), 0);
});

test('a failed delivery returns only the Danish error and allows an explicit retry', async () => {
    sendEmail.mock.mockImplementationOnce(async () => {
        throw new Error('private delivery details');
    });
    const data = submission();
    await assert.rejects(submitForm(data, 'fixture'), { message: 'Kunne ikke sende e-mail.' });
    assert.equal(sendEmail.mock.callCount(), 1);
    assert.deepEqual(await submitForm(data, 'fixture'), { success: true });
    assert.equal(sendEmail.mock.callCount(), 2);
});

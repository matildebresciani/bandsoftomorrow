import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateZodFromForm } from '../src/lib/schemas/forms.ts';

function formWith(input) {
    return generateZodFromForm([{ inputs: [{ inputName: 'field', ...input }] }]);
}

test('required and optional uploads preserve file type, size and editor messages', () => {
    const input = { inputType: 'file', fileType: ['pdf'], inputErrorMessage: 'Required file' };
    const required = formWith({ ...input, isRequired: true });
    const optional = formWith({ ...input, isRequired: false });
    assert.equal(optional.safeParse({}).success, true);
    assert.equal(optional.safeParse({ field: [] }).success, true);
    assert.equal(required.safeParse({ field: [] }).error.issues[0].message, 'Required file');
    const pdf = new File(['test'], 'sample.pdf', { type: 'application/pdf' });
    const text = new File(['test'], 'sample.txt', { type: 'text/plain' });
    const large = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.pdf', { type: 'application/pdf' });
    assert.deepEqual(required.parse({ field: [pdf] }).field, [pdf]);
    assert.match(optional.safeParse({ field: [pdf, text] }).error.issues[0].message, /sample.txt/);
    assert.match(required.safeParse({ field: [large] }).error.issues[0].message, /5 MB/);
});

test('form values keep required text, optional email and configured choices', () => {
    const schema = generateZodFromForm([
        {
            inputs: [
                { inputName: 'name', inputType: 'text', isRequired: true },
                { inputName: 'email', inputType: 'email', isRequired: false },
                { inputName: 'topic', inputType: 'select', isRequired: true, selectOptions: [{ value: 'music' }] },
            ],
        },
    ]);
    const valid = { name: 'Test', email: '', topic: 'music' };
    assert.deepEqual(schema.parse(valid), valid);
    for (const invalid of [{ name: '' }, { email: 'invalid' }, { topic: 'other' }]) {
        assert.equal(schema.safeParse({ ...valid, ...invalid }).success, false);
    }
});

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

// Load the real components without starting Next, connecting to MongoDB or loading local credentials.
const fixture = new URL('./faq-fixture.mjs', import.meta.url).href;
const source = new URL('../src/', import.meta.url);
const hooks = registerHooks({
    resolve(specifier, context, next) {
        if (specifier === '@/lib/config' || specifier === 'next/headers') {
            return { url: fixture, shortCircuit: true };
        }
        if (specifier.startsWith('@/') || (specifier.startsWith('.') && context.parentURL?.startsWith(source.href))) {
            const base = specifier.startsWith('@/')
                ? new URL(specifier.slice(2), source)
                : new URL(specifier, context.parentURL);
            for (const suffix of ['.ts', '.tsx', '/index.tsx']) {
                const url = new URL(base.href + suffix);
                if (existsSync(url)) return next(url.href, context);
            }
        }
        return next(specifier, context);
    },
    load(url, context, next) {
        if (!url.endsWith('.tsx')) return next(url, context);
        const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
            compilerOptions: {
                jsx: ts.JsxEmit.ReactJSX,
                module: ts.ModuleKind.ESNext,
                target: ts.ScriptTarget.ES2022,
            },
        });
        return { format: 'module', source: outputText, shortCircuit: true };
    },
});
const { records, request } = await import('./faq-fixture.mjs');
const { default: FaqBlock } = await import('../src/components/organisms/blocks/faq/Faq.tsx');
const { default: Accordion } = await import('../src/components/molecules/frontend/Accordion.tsx');
hooks.deregister();

async function render(faqs, locale, user) {
    request.locale = locale ?? 'da';
    request.previewUser = user;
    return renderToStaticMarkup(await FaqBlock({ block: { heading: 'FAQ', faqs }, locale }));
}

test('FAQ uses saved order and fresh, readable records for mixed references', async () => {
    const html = await render([{ id: 'c', question: 'Stale' }, 'missing', records[1], 'a'], 'en');
    assert.match(html, /Last question.*First question/);
    assert.doesNotMatch(html, /Private|Stale/);
});

test('only an authorized preview shows private FAQs', async () => {
    assert.equal(await render(['b'], 'da', null), '');
    assert.equal(await render(['b'], 'da', { userRole: 'editor' }), '');
    assert.match(await render(['b'], 'da', { userRole: 'admin' }), /Private question.*Private answer/);
});

test('an empty or inaccessible selection leaves no heading or wrapper', async () => {
    for (const refs of [undefined, [], [null], ['missing'], [records[1]]]) assert.equal(await render(refs), '');
});

test('accordion exposes the linked panel only when open', () => {
    for (const defaultOpen of [false, true]) {
        const link = createElement('a', { href: '#example' }, 'Example');
        const html = renderToStaticMarkup(createElement(Accordion, { title: 'Question', defaultOpen }, link));
        assert.ok(html.includes(`aria-expanded="${defaultOpen}"`));
        assert.match(html, /aria-controls="([^"]+)".*id="\1"/);
        assert.equal(html.includes(' inert='), !defaultOpen);
        assert.match(html, /<a href="#example">Example<\/a>/);
    }
});

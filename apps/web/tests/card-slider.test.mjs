import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
import { NextIntlClientProvider } from 'next-intl';
import React, { act, createElement } from 'react';
import { register } from 'tsx/esm/api';

// Load the client component without Next's CSS loader. Swiper measures the viewport in lieu of DOM layout.
const unregister = register({ tsconfig: fileURLToPath(new URL('../tsconfig.json', import.meta.url)) });
const hooks = registerHooks({
    load(url, context, next) {
        if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
        return next(url, context);
    },
});
const window = new Window({ width: 768, height: 600 });
Object.assign(globalThis, { window, self: window, React, IS_REACT_ACT_ENVIRONMENT: true });
for (const name of [
    'document',
    'HTMLElement',
    'Element',
    'SVGElement',
    'HTMLSlotElement',
    'ResizeObserver',
    'getComputedStyle',
    'requestAnimationFrame',
    'cancelAnimationFrame',
]) {
    globalThis[name] = window[name];
}
for (const key of ['clientWidth', 'offsetWidth']) {
    Object.defineProperty(HTMLElement.prototype, key, { get: () => window.innerWidth });
}
const { createRoot } = await import('react-dom/client');
const { default: CardSlider } = await import('../src/components/molecules/frontend/CardSlider.tsx');
hooks.deregister();
await unregister();
after(() => window.happyDOM.close());

async function renderSlider(t, count, width, locale = 'da') {
    window.happyDOM.setInnerWidth(width);
    const root = createRoot(document.body);
    t.after(() => act(() => root.unmount()));
    const articles = Array.from({ length: count }, (_, index) => ({
        id: String(index),
        slug: `test-${index}`,
        title: `Test ${index}`,
        articleType: 'interview',
    }));
    await act(() =>
        root.render(
            createElement(
                NextIntlClientProvider,
                { locale, messages: {}, timeZone: 'Europe/Copenhagen' },
                createElement(CardSlider, { articles }),
            ),
        ),
    );
    assert.deepEqual(
        Array.from(document.links, (link) => link.getAttribute('href')),
        articles.map((article) => `/interviews/${article.slug}`),
    );
    return document.querySelector('.swiper')?.swiper;
}

const buttons = () => Array.from(document.querySelectorAll('button'));
const disabledStates = () => buttons().map((button) => button.getAttribute('aria-disabled'));

for (const [width, perView] of [
    [390, 1.3],
    [768, 3],
    [1024, 4],
]) {
    for (const count of [0, 1, 3, 4, 10]) {
        test(`${count} articles at ${width}px preserve links and follow Swiper overflow`, async (t) => {
            const swiper = await renderSlider(t, count, width);
            if (count === 0) {
                assert.equal(swiper, undefined);
            } else {
                assert.equal(swiper.params.slidesPerView, perView);
                assert.equal(swiper.isLocked, count <= perView);
            }
            // Mobile uses CSS to hide the controls and keeps touch navigation enabled.
            assert.deepEqual(disabledStates(), count > perView ? ['true', 'false'] : []);
        });
    }
}

test('tablet navigation reaches article four and recovers after a desktop resize', async (t) => {
    const swiper = await renderSlider(t, 4, 768);
    const [prev, next] = buttons();
    assert.deepEqual(
        buttons().map((button) => button.getAttribute('aria-label')),
        ['Forrige artikel', 'Næste artikel'],
    );
    await act(() => next.click());
    assert.equal(swiper.activeIndex, 1);
    assert.deepEqual(disabledStates(), ['false', 'true']);
    await act(() => prev.click());
    assert.equal(swiper.activeIndex, 0);
    assert.deepEqual(disabledStates(), ['true', 'false']);

    for (const width of [1024, 768]) {
        await act(() => {
            window.happyDOM.setInnerWidth(width);
            swiper.emit('resize');
        });
        assert.deepEqual(disabledStates(), width === 1024 ? [] : ['true', 'false']);
    }
    await act(() => buttons()[1].click());
    assert.equal(swiper.isEnd, true);
});

test('English controls follow Swiper when movement starts outside the buttons', async (t) => {
    const swiper = await renderSlider(t, 10, 1024, 'en');
    assert.deepEqual(
        buttons().map((button) => button.getAttribute('aria-label')),
        ['Previous article', 'Next article'],
    );
    await act(() => {
        swiper.slideTo(2, 0);
    });
    assert.deepEqual(disabledStates(), ['false', 'false']);
    await act(() => {
        swiper.slideTo(9, 0);
    });
    assert.deepEqual(disabledStates(), ['false', 'true']);
});

test('a focused fourth article stays in view when the viewport narrows', async (t) => {
    const swiper = await renderSlider(t, 4, 1024);
    // Happy DOM reports zero for every offset. Use Swiper's own layout for the fourth slide.
    Object.defineProperty(swiper.slides[3], 'offsetLeft', { get: () => swiper.slidesGrid[3] });
    const fourth = document.links[3];
    await act(() => fourth.focus());
    await act(() => {
        window.happyDOM.setInnerWidth(768);
        swiper.emit('resize');
    });
    assert.equal(document.activeElement, fourth);
    assert.equal(swiper.activeIndex, 1);
    assert.deepEqual(disabledStates(), ['false', 'true']);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { concertDate, getUpcomingConcerts } from '../src/lib/data/payload/concerts.ts';
import { concertTicketUrl } from '../src/lib/utilities/concert-ticket.ts';

test('the cutoff is inclusive Copenhagen midnight in winter, summer and across DST changes', async () => {
    for (const [instant, start] of [
        ['2026-12-24T22:59:59.999Z', '2026-12-23T23:00:00.000Z'],
        ['2026-12-24T23:00:00.000Z', '2026-12-24T23:00:00.000Z'],
        ['2027-07-02T21:59:59.999Z', '2027-07-01T22:00:00.000Z'],
        ['2027-07-02T22:00:00.000Z', '2027-07-02T22:00:00.000Z'],
        ['2027-03-28T21:59:59.999Z', '2027-03-27T23:00:00.000Z'],
        ['2027-10-31T22:59:59.999Z', '2027-10-30T22:00:00.000Z'],
    ]) {
        const payload = {
            find(query) {
                assert.deepEqual(query.where.date, { greater_than_equal: start });
                return { docs: [] };
            },
        };
        await getUpcomingConcerts(payload, 'da', 0, new Date(instant));
    }
});

test('both views use the same public query with stable ties and different limits', async () => {
    const now = new Date('2026-12-24T20:00:00Z');
    const queries = [];
    const payload = {
        find(query) {
            queries.push(query);
            return { docs: [] };
        },
    };
    await getUpcomingConcerts(payload, 'en', undefined, now);
    await getUpcomingConcerts(payload, 'en', 4, now);
    const [calendar, featured] = queries;
    assert.equal(calendar.collection, 'concerts');
    assert.equal(calendar.locale, 'en');
    assert.equal(calendar.overrideAccess, false);
    assert.deepEqual(calendar.sort, ['date', 'id']);
    assert.equal(calendar.limit, 0);
    assert.deepEqual(featured, { ...calendar, limit: 4 });
});

test('card day and localized month agree around midnight, year and summer month boundaries', () => {
    for (const [input, date, da, en] of [
        ['2026-12-24T12:00:00Z', '24.12.2026', 'december 2026', 'December 2026'],
        ['2026-12-31T23:00:00Z', '01.01.2027', 'januar 2027', 'January 2027'],
        ['2027-06-30T22:00:00Z', '01.07.2027', 'juli 2027', 'July 2027'],
    ]) {
        const day = concertDate(input);
        assert.equal(day.toFormat('dd.MM.yyyy'), date);
        assert.equal(day.setLocale('da').toFormat('LLLL yyyy'), da);
        assert.equal(day.setLocale('en').toFormat('LLLL yyyy'), en);
    }
});

test('only absolute HTTP(S) ticket URLs enable a link', () => {
    for (const invalid of [
        undefined,
        null,
        '',
        '  ',
        '#',
        '/tickets',
        '//example.org',
        'mailto:test@example.org',
        'javascript:alert(1)',
        'https://',
        'https:example.org',
        'https:///example.org',
        'https://a b',
        'https://a:bad',
    ]) {
        assert.equal(concertTicketUrl(invalid), null);
    }
    for (const valid of ['http://example.org', 'HTTPS://example.org/show?id=2#tickets', 'https://ø.example/show']) {
        assert.equal(concertTicketUrl(`  ${valid}  `), valid);
    }
});

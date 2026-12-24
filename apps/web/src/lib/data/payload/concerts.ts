import type { Locale } from '@/i18n/localized-collections';
import { DateTime } from 'luxon';
import type { Payload } from 'payload';

const zone = 'Europe/Copenhagen';

/** Interpret the Payload day in the same zone as the calendar cutoff, even on UTC servers. */
export function concertDate(value: string) {
    return DateTime.fromISO(value, { zone });
}

/** Payload treats a zero limit as unpaginated. Both views use the same order for tied dates. */
export async function getUpcomingConcerts(payload: Payload, locale: Locale, limit = 0, now = new Date()) {
    const start = DateTime.fromJSDate(now, { zone }).startOf('day').toJSDate();
    const result = await payload.find({
        collection: 'concerts',
        locale,
        overrideAccess: false,
        depth: 1,
        where: { date: { greater_than_equal: start.toISOString() } },
        sort: ['date', 'id'],
        limit,
    });
    return result.docs;
}

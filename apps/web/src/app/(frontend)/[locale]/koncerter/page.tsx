import { Heading } from '@/components/atoms/frontend/heading/Heading';
import BaseBlock from '@/components/organisms/blocks/base-block/BaseBlock';
import ConcertsList from '@/components/organisms/concerts-list/ConcertsList';
import { defaultLocale, isLocale } from '@/i18n/localized-collections';
import { initPayload } from '@/lib/config';
import { getUpcomingConcerts } from '@/lib/data/payload/concerts';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

type Props = {
    params: Promise<{ locale: string }>;
};

export default async function Page({ params }: Props) {
    const { locale } = await params;

    const validatedLocale = locale && isLocale(locale) ? locale : defaultLocale;

    setRequestLocale(validatedLocale);

    const t = await getTranslations('concerts');
    const concerts = await getUpcomingConcerts(await initPayload(), validatedLocale);

    return (
        <article className="pt-section-xs md:pt-section-m pb-spacing-l">
            <BaseBlock>
                <div className="oakgrid gap-y-section-xxs">
                    <Heading className="col-span-12 min-w-0 [&>span]:hyphens-manual [overflow-wrap:anywhere]">
                        {t('heading')}
                    </Heading>
                    <p className="md:justify-center col-span-12 md:col-start-3 md:col-span-8">{t('intro')}</p>
                    {concerts.length ? (
                        <ConcertsList concerts={concerts} locale={validatedLocale} className="col-span-12" />
                    ) : (
                        <p className="col-span-12 text-center">{t('empty')}</p>
                    )}
                </div>
            </BaseBlock>
        </article>
    );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale: isLocale(locale) ? locale : defaultLocale, namespace: 'concerts' });
    return { title: t('title') };
}

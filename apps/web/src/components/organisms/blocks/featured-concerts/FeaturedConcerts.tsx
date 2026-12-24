import DynamicButton from '@/components/atoms/frontend/buttons/DynamicButton';
import { Heading } from '@/components/atoms/frontend/heading/Heading';
import ConcertCard from '@/components/molecules/frontend/ConcertCard';
import { defaultLocale } from '@/i18n/localized-collections';
import { initPayload } from '@/lib/config';
import { getUpcomingConcerts } from '@/lib/data/payload/concerts';
import type { BC } from '@/lib/types/block-props';
import type { FeaturedConcerts as FeaturedConcertsProps } from '@/payload-types';
import BaseBlock from '../base-block/BaseBlock';

const FeaturedConcertsBlock: BC<FeaturedConcertsProps> = async ({ block, locale = defaultLocale }) => {
    const { heading, addLink, link } = block;

    const concerts = await getUpcomingConcerts(await initPayload(), locale, 4);
    if (!concerts.length) return null;

    return (
        <BaseBlock>
            <div className="oakgrid">
                <div className="col-span-12 min-w-0 [overflow-wrap:anywhere]">
                    <Heading level={2} className="mb-section-xxs">
                        {heading}
                    </Heading>
                    <div className="w-full mb-l">
                        {concerts.map((concert, i) => (
                            <ConcertCard key={concert.id} concert={concert} index={i} />
                        ))}
                    </div>
                    <div className="flex justify-center">
                        {addLink && link && <DynamicButton locale={locale} link={link} variant="tertiary" />}
                    </div>
                </div>
            </div>
        </BaseBlock>
    );
};

export default FeaturedConcertsBlock;

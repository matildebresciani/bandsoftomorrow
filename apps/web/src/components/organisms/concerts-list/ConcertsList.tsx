import ConcertCard from '@/components/molecules/frontend/ConcertCard';
import type { Locale } from '@/i18n/localized-collections';
import { concertDate } from '@/lib/data/payload/concerts';
import type { Concert } from '@/payload-types';

type Props = {
    concerts: Concert[];
    locale: Locale;
    className?: string;
};

const ConcertsList = ({ concerts, locale, className }: Props) => {
    const groupedByMonth = new Map<string, { concert: Concert; index: number }[]>();
    for (const [index, concert] of concerts.entries()) {
        const month = concertDate(concert.date).setLocale(locale).toFormat('LLLL yyyy');
        const group = groupedByMonth.get(month);
        if (group) group.push({ concert, index });
        else groupedByMonth.set(month, [{ concert, index }]);
    }

    return (
        <div className={className}>
            {Array.from(groupedByMonth).map(([month, entries]) => (
                <div key={month} className="oakgrid auto-rows-max">
                    <h2 className="heading-xl max-[360px]:text-3xl md:max-lg:text-2xl lg:max-xl:text-3xl h-fit col-span-12 md:col-span-4 xl:col-span-3 md:sticky top-[var(--header-height)] md:top-[var(--header-height-desktop)] text-center uppercase md:text-start mb-section-xs md:mb-0 w-fit max-w-full z-10">
                        {month}
                    </h2>

                    <div className="col-span-12 md:col-start-5 md:col-span-8 min-w-0 flex flex-col">
                        {entries.map(({ concert, index }) => (
                            <ConcertCard key={concert.id} concert={concert} index={index} />
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
};

export default ConcertsList;

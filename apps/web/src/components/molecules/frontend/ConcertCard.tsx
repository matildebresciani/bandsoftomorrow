import BaseButton from '@/components/atoms/frontend/buttons/BaseButton';
import { ImageMedia } from '@/components/atoms/frontend/media/ImageMedia';
import { concertDate } from '@/lib/data/payload/concerts';
import { concertTicketUrl } from '@/lib/utilities/concert-ticket';
import { cn } from '@/lib/utilities/ui';
import type { Concert } from '@/payload-types';
import { useTranslations } from 'next-intl';

type Props = {
    concert: Concert;
    index?: number;
};

const ConcertCard = ({ concert, index = 0 }: Props) => {
    const t = useTranslations('concerts');
    const href = concertTicketUrl(concert.ticketLink);
    const date = concertDate(concert.date);
    const className = cn(
        '@container flex flex-col md:flex-row md:first:border-t md:border-b md:border-base md:border-x-1',
        'w-full mb-section-xxs md:mb-0',
        href &&
            'group active:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg-highlight scroll-mt-(--header-height) md:scroll-mt-(--header-height-desktop)',
    );

    const content = (
        <>
            {typeof concert.featuredImage === 'object' && concert.featuredImage?.url && (
                <div className="relative overflow-hidden aspect-[4/2] md:aspect-square border border-base border-b-0 md:border-none md:border-r w-full md:w-46 shrink-0">
                    <ImageMedia
                        fill
                        fallbackAlt={concert.artist}
                        resource={concert.featuredImage}
                        imgClassName="object-cover w-full h-full filter grayscale group-hover:grayscale-0 motion-safe:transition-transform motion-safe:duration-500 ease-out motion-safe:group-hover:scale-120"
                        size="(min-width: 768px) 184px, 100vw"
                    />
                    <div
                        className={cn(
                            'absolute inset-0 pointer-events-none mix-blend-screen opacity-100 motion-safe:transition-opacity motion-safe:duration-300 group-hover:opacity-0',
                            index % 2 === 0 ? 'bg-overlay-blue' : 'bg-overlay-red',
                        )}
                    />
                </div>
            )}

            <div className="min-w-0 flex flex-col md:p-m md:items-start md:justify-center md:@min-[600px]:flex-row md:@min-[600px]:items-center md:@min-[600px]:justify-between gap-s md:w-full bg-transparent motion-safe:transition-colors motion-safe:duration-300 ease-in-out group-hover:bg-black/10">
                <div className="min-w-0 flex flex-col gap-1 md:gap-s [overflow-wrap:anywhere] border border-base md:border-0 py-m px-s md:py-0 md:px-0">
                    <time dateTime={date.toISODate() ?? undefined}>{date.toFormat('dd.MM.yyyy')}</time>
                    <div>
                        <h3 className="pb-xs body-lg uppercase">{concert.artist}</h3>
                        {concert.support && <p className="italic font-light">+ Support: {concert.support}</p>}
                    </div>
                    <p>
                        {concert.venue}, {concert.city}
                    </p>
                </div>
                {href && (
                    <>
                        <BaseButton
                            type="span"
                            className="h-fit hidden md:block shrink-0 motion-safe:hover:scale-108 motion-safe:active:scale-90 motion-safe:transition motion-reduce:transition-none"
                            variant="secondary"
                            title={t('event')}
                        />
                        <span className="sr-only">{t('newTab')}</span>
                    </>
                )}
            </div>
        </>
    );

    if (!href) return <div className={className}>{content}</div>;

    return (
        <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
            {content}
        </a>
    );
};

export default ConcertCard;

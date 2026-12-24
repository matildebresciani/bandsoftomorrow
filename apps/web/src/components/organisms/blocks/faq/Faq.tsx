import RichText from '@/components/molecules/admin/RichText';
import Accordion from '@/components/molecules/frontend/Accordion';
import { defaultLocale } from '@/i18n/localized-collections';
import { initPayload } from '@/lib/config';
import type { BC } from '@/lib/types/block-props';
import type { FAQ as FaqBlockProps } from '@/payload-types';
import { draftMode, headers } from 'next/headers';
import BaseBlock from '../base-block/BaseBlock';

const FaqBlock: BC<FaqBlockProps> = async ({ block, locale = defaultLocale }) => {
    const { heading, faqs } = block;
    const faqIds = faqs?.map((faq) => (typeof faq === 'string' ? faq : faq?.id)).filter(Boolean);
    if (!faqIds?.length) return null;

    const payload = await initPayload();
    const { isEnabled: isPreview } = await draftMode();
    const user = isPreview ? (await payload.auth({ headers: await headers() })).user : null;
    const { docs } = await payload.find({
        collection: 'faqs',
        locale,
        overrideAccess: false,
        user,
        where: { id: { in: faqIds } },
        pagination: false,
    });

    // Populated references can be stale or private. Only render records returned by this access-checked query.
    const byId = new Map(docs.map((faq) => [faq.id, faq]));
    const orderedFaqs = faqIds.flatMap((id) => byId.get(id) ?? []);
    if (!orderedFaqs.length) return null;

    return (
        <BaseBlock>
            <div className="oakgrid">
                <div className="col-span-12 lg:col-span-8 lg:col-start-3">
                    <h2 className="text-center uppercase heading-3">{heading}</h2>

                    {orderedFaqs.map((faq) => (
                        <Accordion title={faq.question} key={faq.id}>
                            {faq.answer && <RichText data={faq.answer} />}
                        </Accordion>
                    ))}
                </div>
            </div>
        </BaseBlock>
    );
};

export default FaqBlock;

'use client';

import PaginationButton from '@/components/atoms/frontend/buttons/PaginationButton';
import ArticleCard from '@/components/molecules/frontend/article-cards/ArticleCard';
import { defaultLocale, isLocale } from '@/i18n/localized-collections';
import type { Article } from '@/payload-types';
import { useReducedMotion } from 'motion/react';
import { useLocale } from 'next-intl';
import { useRef, useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import type { Swiper as SwiperType } from 'swiper/types';
import 'swiper/css';

type Props = {
    articles: Article[];
};

const labels = {
    da: { prev: 'Forrige artikel', next: 'Næste artikel' },
    en: { prev: 'Previous article', next: 'Next article' },
};

const breakpoints = {
    0: { slidesPerView: 1.3 },
    768: { slidesPerView: 3 },
    1024: { slidesPerView: 4 },
};

// A focused link can move outside the viewport both on Tab and when fewer cards fit after a resize.
function revealFocusedCard(swiper: SwiperType) {
    const focused = document.activeElement;
    if (!focused?.matches(':focus-visible')) return;

    const index = swiper.slides.findIndex(
        (slide) => slide.contains(focused) && !slide.classList.contains('swiper-slide-fully-visible'),
    );
    if (index !== -1) swiper.slideTo(index, 0);
}

const CardSlider = ({ articles }: Props) => {
    const locale = useLocale();
    const label = labels[isLocale(locale) ? locale : defaultLocale];
    const shouldReduceMotion = useReducedMotion();
    const swiperRef = useRef<SwiperType | null>(null);
    const [navigation, setNavigation] = useState({ canGoBack: false, canGoForward: false });

    function syncNavigation(swiper: SwiperType) {
        setNavigation({
            canGoBack: !swiper.isLocked && !swiper.isBeginning,
            canGoForward: !swiper.isLocked && !swiper.isEnd,
        });
    }

    if (!articles.length) return null;

    return (
        <div onFocus={() => swiperRef.current && revealFocusedCard(swiperRef.current)}>
            {(navigation.canGoBack || navigation.canGoForward) && (
                <>
                    <div className="hidden md:block absolute left-0 top-1/3 -translate-x-1 xl:-translate-x-1/2 z-10">
                        <PaginationButton
                            action="prev"
                            ariaLabel={label.prev}
                            isDisabled={!navigation.canGoBack}
                            onClick={() => swiperRef.current?.slidePrev()}
                        />
                    </div>
                    <div className="hidden md:block absolute right-0 top-1/3 translate-x-1 xl:translate-x-1/2 z-10">
                        <PaginationButton
                            action="next"
                            ariaLabel={label.next}
                            isDisabled={!navigation.canGoForward}
                            onClick={() => swiperRef.current?.slideNext()}
                        />
                    </div>
                </>
            )}

            <Swiper
                spaceBetween={16}
                breakpoints={breakpoints}
                speed={shouldReduceMotion ? 0 : 300}
                watchOverflow
                watchSlidesProgress
                onSwiper={(swiper) => {
                    swiperRef.current = swiper;
                    syncNavigation(swiper);
                }}
                onResize={revealFocusedCard}
                onLock={syncNavigation}
                onUnlock={syncNavigation}
                onToEdge={syncNavigation}
                onFromEdge={syncNavigation}
                className="!overflow-visible md:!overflow-clip"
            >
                {articles.map((article) => (
                    <SwiperSlide
                        key={article.id}
                        className="w-full !h-auto focus-within:outline-2 focus-within:-outline-offset-2"
                    >
                        <ArticleCard article={article} className="flex-grow" />
                    </SwiperSlide>
                ))}
            </Swiper>
        </div>
    );
};

export default CardSlider;

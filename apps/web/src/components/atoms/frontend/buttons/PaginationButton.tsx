'use client';
import { cn } from '@/lib/utilities/ui';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

type Props = {
    action: 'prev' | 'next';
    ariaLabel?: string;
    className?: string;
    isDisabled?: boolean;
    onClick?: () => void;
};

const PaginationButton = ({ action, ariaLabel, className, isDisabled = false, onClick }: Props) => {
    const shouldReduceMotion = useReducedMotion();
    const canAnimate = !isDisabled && !shouldReduceMotion;
    const style = cn(
        'size-[50px] flex justify-center items-center bg-button-secondary text-fg-on-color border border-bg-base focus-visible:outline-2 focus-visible:outline-fg-base focus-visible:outline-offset-2',
        isDisabled ? 'cursor-default opacity-70' : 'cursor-pointer hover:bg-button-secondary-hover',
        className,
    );

    return (
        <motion.button
            whileHover={canAnimate ? { scale: 1.08, transition: { duration: 0.2 } } : undefined}
            whileTap={canAnimate ? { scale: 0.9 } : undefined}
            type="button"
            aria-label={ariaLabel ?? (action === 'prev' ? 'Previous' : 'Next')}
            aria-disabled={isDisabled}
            tabIndex={isDisabled ? -1 : 0}
            className={style}
            onClick={isDisabled ? undefined : onClick}
        >
            {action === 'prev' && <ArrowLeft />}
            {action === 'next' && <ArrowRight />}
        </motion.button>
    );
};

export default PaginationButton;

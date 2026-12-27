import { motion } from 'framer-motion';
import { DURATION_EDITORIAL, EASE_EDITORIAL, VIEWPORT_ONCE } from '@/lib/motion';
import { cn } from '@/lib/utils';

export interface GoldRuleProps {
  delay?: number;
  className?: string;
}

/**
 * Thin 1px brushed-gold hairline rule that draws smoothly from left to right.
 */
export function GoldRule({ delay = 0, className }: GoldRuleProps) {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ scaleX: 0, opacity: 0.6 }}
      whileInView={{ scaleX: 1, opacity: 1 }}
      viewport={VIEWPORT_ONCE}
      transition={{
        duration: DURATION_EDITORIAL,
        delay,
        ease: EASE_EDITORIAL,
      }}
      style={{ transformOrigin: '0% 50%' }}
      className={cn('h-px w-full bg-[#C6A255]/55', className)}
    />
  );
}

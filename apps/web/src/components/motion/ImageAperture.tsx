import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { DURATION_IMAGE, EASE_EDITORIAL, VIEWPORT_ONCE } from '@/lib/motion';
import { cn } from '@/lib/utils';

export interface ImageApertureProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

/**
 * Soft vertical clip-path & scale aperture reveal for architectural photography.
 */
export function ImageAperture({ children, delay = 0, className }: ImageApertureProps) {
  return (
    <div className={cn('overflow-hidden', className)}>
      <motion.div
        initial={{
          opacity: 0,
          scale: 1.06,
          clipPath: 'inset(6% 0% 0% 0%)',
        }}
        whileInView={{
          opacity: 1,
          scale: 1,
          clipPath: 'inset(0% 0% 0% 0%)',
        }}
        viewport={VIEWPORT_ONCE}
        transition={{
          duration: DURATION_IMAGE,
          delay,
          ease: EASE_EDITORIAL,
        }}
        className="h-full w-full"
      >
        {children}
      </motion.div>
    </div>
  );
}

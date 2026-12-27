import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { DURATION_EDITORIAL, EASE_EDITORIAL, VIEWPORT_ONCE } from '@/lib/motion';

export interface RevealLineProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

/**
 * Restrained architectural reveal for headings and supporting copy (GPU-composited only).
 */
export function RevealLine({ children, delay = 0, className }: RevealLineProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT_ONCE}
      transition={{
        duration: DURATION_EDITORIAL,
        delay,
        ease: EASE_EDITORIAL,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

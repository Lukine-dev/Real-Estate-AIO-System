import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { DURATION_UI, EASE_EDITORIAL } from '@/lib/motion';
import { cn } from '@/lib/utils';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: ModalProps) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0A0A0A]/45 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            className={cn(
              'relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E6E8EC] bg-white p-6 text-[#0A0A0A] shadow-2xl',
              className,
            )}
          >
            <div className="mb-5 flex items-start justify-between gap-4 border-b border-[#EFEFEF] pb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#111318]">{title}</h2>
                {description && (
                  <p className="mt-1 text-xs text-[#6B7280]">{description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1.5 text-[#6B7280] hover:bg-[#F1F2F5] hover:text-[#111318]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
  hideHeader?: boolean;
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  className,
  hideHeader = false,
}: DrawerProps) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DURATION_UI, ease: EASE_EDITORIAL }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0A0A0A]/45 backdrop-blur-sm"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            initial={prefersReduced ? { opacity: 0 } : { x: '100%' }}
            animate={prefersReduced ? { opacity: 1 } : { x: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { x: '100%' }}
            transition={{ duration: 0.25, ease: EASE_EDITORIAL }}
            className={cn(
              'relative z-10 flex h-full w-full max-w-lg flex-col overflow-hidden border-l border-[#0A0A0A]/10 bg-white text-[#0A0A0A] shadow-2xl',
              className,
            )}
          >
            {!hideHeader ? (
              <>
                <div className="flex items-start justify-between gap-4 border-b border-[#EFEFEF] px-6 py-5">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#111318]">
                      {title}
                    </h2>
                    {description && (
                      <p className="mt-1 text-xs text-[#6B7280]">{description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-full p-1.5 text-[#6B7280] hover:bg-[#F1F2F5] hover:text-[#111318]"
                    aria-label="Close drawer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-6">{children}</div>
              </>
            ) : (
              children
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

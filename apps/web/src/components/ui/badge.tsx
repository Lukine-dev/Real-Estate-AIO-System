import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'secondary' | 'success' | 'warning' | 'destructive';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
    default: 'bg-[#111318] text-white border-[#111318]',
    secondary: 'bg-[#F1F2F5] text-[#4B5563] border-[#E5E7EB]',
    success: 'bg-[#E6F9ED] text-[#15803D] border-[#BBF7D0]',
    warning: 'bg-[#FFF3E0] text-[#C2410C] border-[#FED7AA]',
    destructive: 'bg-[#FEECEC] text-[#DC2626] border-[#FECACA]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize',
        styles[variant],
        className,
      )}
      {...props}
    />
  );
}

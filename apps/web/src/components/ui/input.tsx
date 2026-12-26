import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3.5 py-2 text-sm text-[#111318] placeholder:text-[#9AA1AE] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111318]/15 focus-visible:border-[#111318]/40 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'flex min-h-[88px] w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3.5 py-2.5 text-sm text-[#111318] placeholder:text-[#9AA1AE] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111318]/15 focus-visible:border-[#111318]/40 disabled:cursor-not-allowed disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

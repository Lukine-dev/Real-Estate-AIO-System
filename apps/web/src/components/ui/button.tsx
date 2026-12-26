import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111318]/25 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'bg-[#111318] text-white shadow-[0_6px_18px_rgba(17,19,24,0.16)] hover:bg-[#1E222B]',
        accent:
          'bg-[#D99B66] text-[#111318] font-semibold shadow-[0_6px_18px_rgba(217,155,102,0.28)] hover:bg-[#CE8C54]',
        destructive:
          'bg-[#E5484D] text-white hover:bg-[#D4383D]',
        outline:
          'border border-[#E4E6EB] bg-white text-[#111318] hover:bg-[#F6F7F9] hover:border-[#D0D4DC]',
        secondary:
          'bg-[#F1F2F5] text-[#111318] hover:bg-[#E7E9EE]',
        ghost: 'text-[#525866] hover:bg-[#F1F2F5] hover:text-[#111318]',
      },
      size: {
        default: 'h-10 px-5 py-2',
        sm: 'h-8 px-3.5 text-xs',
        lg: 'h-12 px-7 text-sm',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);
Button.displayName = 'Button';

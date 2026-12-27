import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A255] focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'bg-[#0A0A0A] text-white shadow-[0_6px_18px_rgba(10,10,10,0.14)] hover:bg-[#1E1E1E]',
        accent:
          'bg-[#C6A255] text-[#0A0A0A] font-semibold shadow-[0_6px_18px_rgba(198,162,85,0.24)] hover:bg-[#B8933F]',
        destructive:
          'bg-[#E5484D] text-white hover:bg-[#D4383D]',
        outline:
          'border border-[#0A0A0A]/15 bg-white text-[#0A0A0A] hover:border-[#C6A255] hover:bg-[#FAF9F6]',
        secondary:
          'bg-[#F1F2F5] text-[#0A0A0A] hover:bg-[#E7E9EE]',
        ghost: 'text-[#525866] hover:bg-[#FAF9F6] hover:text-[#0A0A0A]',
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

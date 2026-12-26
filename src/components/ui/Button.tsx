import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'emerald' | 'amber' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#0F172A] hover:bg-[#1E293B] text-white border border-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.08)]',
  secondary:
    'bg-white hover:bg-[#F8FAFC] text-[#0F172A] border border-[#CBD5E1] shadow-[0_1px_2px_rgba(15,23,42,0.04)]',
  emerald:
    'bg-[#059669] hover:bg-[#047857] text-white border border-[#059669] shadow-[0_1px_2px_rgba(5,150,105,0.18)]',
  amber:
    'bg-[#D97706] hover:bg-[#B45309] text-white border border-[#D97706] shadow-[0_1px_2px_rgba(217,119,6,0.18)]',
  danger:
    'bg-[#DC2626] hover:bg-[#B91C1C] text-white border border-[#DC2626] shadow-[0_1px_2px_rgba(220,38,38,0.18)]',
  ghost:
    'bg-transparent hover:bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A] border border-transparent',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-9 px-3.5 text-sm rounded-lg gap-2',
  lg: 'h-10 px-4 text-sm rounded-lg gap-2',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...rest
}) => (
  <button
    type={type}
    className={[
      'inline-flex items-center justify-center font-medium select-none cursor-pointer whitespace-nowrap',
      'transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.99]',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1',
      'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
      VARIANT_CLASSES[variant],
      SIZE_CLASSES[size],
      fullWidth ? 'w-full' : '',
      className,
    ]
      .filter(Boolean)
      .join(' ')}
    {...rest}
  >
    {children}
  </button>
);

import React from 'react';

export type BadgeTone = 'emerald' | 'rose' | 'amber' | 'blue' | 'slate';

interface StatusBadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  dot?: boolean;
}

const STYLES: Record<BadgeTone, { wrap: string; dot: string }> = {
  emerald: { wrap: 'bg-[#ECFDF5] text-[#065F46] ring-1 ring-inset ring-[#A7F3D0]', dot: 'bg-[#059669]' },
  rose: { wrap: 'bg-[#FEF2F2] text-[#991B1B] ring-1 ring-inset ring-[#FECACA]', dot: 'bg-[#DC2626]' },
  amber: { wrap: 'bg-[#FFFBEB] text-[#92400E] ring-1 ring-inset ring-[#FDE68A]', dot: 'bg-[#D97706]' },
  blue: { wrap: 'bg-[#EFF6FF] text-[#1E40AF] ring-1 ring-inset ring-[#BFDBFE]', dot: 'bg-[#2563EB]' },
  slate: { wrap: 'bg-[#F1F5F9] text-[#334155] ring-1 ring-inset ring-[#E2E8F0]', dot: 'bg-[#64748B]' },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ tone = 'slate', dot = true, children }) => (
  <span
    className={[
      'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium whitespace-nowrap',
      STYLES[tone].wrap,
    ].join(' ')}
  >
    {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STYLES[tone].dot}`} />}
    {children}
  </span>
);
